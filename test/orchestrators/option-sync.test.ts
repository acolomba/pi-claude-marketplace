import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import { mock, verify, when } from "strong-mock";

import { createOptionSync } from "../../extensions/pi-claude-marketplace/orchestrators/option-sync.ts";
import { createPluginOptionVariables } from "../../extensions/pi-claude-marketplace/orchestrators/plugin-options.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { readSavedOptions } from "../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import {
  loadState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, savedKey, seedState, stateFor } from "./scope-state-seeds.ts";
import { whileStateLockHeld } from "./state-lock.ts";

import type { OptionSync } from "../../extensions/pi-claude-marketplace/orchestrators/option-sync.ts";
import type { ScopeRootsRelation } from "../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";
import type { ScopedLocations } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { PluginInstallRecord } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

type Relate = (cwd: string) => Promise<ScopeRootsRelation>;

/** The process variable of the option `token` of `demo@catalog` in each scope. */
const VARIABLE = {
  project: "PI_CLAUDE_MARKETPLACE_OPTION_69922594f1cacce2",
  user: "PI_CLAUDE_MARKETPLACE_OPTION_0b3d295a5e34a575",
} as const satisfies Record<Scope, string>;

const LEDGER = "PI_CLAUDE_MARKETPLACE_OPTIONS";

const DISTINCT = (): Promise<ScopeRootsRelation> => Promise.resolve({ kind: "distinct" });

function entryText(scope: Scope, held: boolean): string {
  const entry = {
    command: "srv",
    args: [`\${${VARIABLE[scope]}}`],
    ...(held && { disabled: true }),
    _piClaudeMarketplace: {
      plugin: "demo",
      marketplace: "catalog",
      ...(held && { withheld: {} }),
    },
  };
  return `${JSON.stringify({ mcpServers: { plugin_demo_keyed_: entry } }, null, 2)}\n`;
}

/** `demo`, whose server names the required option `token` in an argument. */
function demoRecord(source: string): PluginInstallRecord {
  return {
    ...pluginRecord(source, true),
    userConfig: {
      token: { type: "string", title: "Token", description: "The token.", required: true },
    },
    mcpServerConfigs: [
      { name: "keyed", config: { command: "srv", args: ["${user_config.token}"] } },
    ],
  };
}

interface Session {
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
  readonly sync: OptionSync;
  readonly user: ScopedLocations;
  readonly project: ScopedLocations;
}

/**
 * `demo@catalog` in both scopes, each with its server held back, and a value
 * that the user saved since.
 */
async function createSession(
  t: TestContext,
  {
    env = {},
    relate = DISTINCT,
  }: { readonly env?: NodeJS.ProcessEnv; readonly relate?: Relate } = {},
): Promise<Session> {
  const { cwd } = await createHermeticEnvironment(t, "option-sync-");
  const source = path.join(cwd, "catalog");
  await mkdir(path.join(source, "demo"), { recursive: true });
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  for (const { scope, extensionRoot, mcpAdapterJsonPath } of [user, project]) {
    await seedState(
      extensionRoot,
      stateFor(scope, source, { demo: demoRecord(path.join(source, "demo")) }),
    );
    await writeFile(mcpAdapterJsonPath, entryText(scope, true));
  }

  await writeFile(
    user.baseConfigJsonPath,
    JSON.stringify({
      pluginConfigs: { [savedKey("demo@catalog", source)]: { options: { token: "dummy-secret" } } },
    }),
  );
  const variables = createPluginOptionVariables({ loadState, readSavedOptions, env });
  return { cwd, env, user, project, sync: createOptionSync({ variables, env, relate }) };
}

/** The bytes of both scopes' `mcp-adapter.json`, the user scope first. */
function adapterFiles({ user, project }: Session): Promise<string[]> {
  return Promise.all(
    [user, project].map(({ mcpAdapterJsonPath }) => readFile(mcpAdapterJsonPath, "utf8")),
  );
}

const BOTH_VARIABLES = {
  [VARIABLE.user]: "dummy-secret",
  [VARIABLE.project]: "dummy-secret",
  [LEDGER]: `user:${VARIABLE.user},project:${VARIABLE.project}`,
};

const USER_VARIABLE = {
  [VARIABLE.user]: "dummy-secret",
  [LEDGER]: `user:${VARIABLE.user}`,
};

describe("atExtensionStart", () => {
  test("D-PO1-06: sets the user scope's variables, releases its server and leaves the project alone", async (t) => {
    // arrange
    const session = await createSession(t);

    // act
    await session.sync.atExtensionStart(session.cwd);

    // assert
    assert.deepStrictEqual(session.env, USER_VARIABLE);
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", false),
      entryText("project", true),
    ]);
  });
});

/** Marks `token` as a secret of `demo` and gives each entry a field that a move drops. */
async function seedLosingEntries({ cwd, user, project }: Session): Promise<void> {
  const source = path.join(cwd, "catalog");
  const record = demoRecord(path.join(source, "demo"));
  const userConfig = {
    token: { type: "string", title: "Token", description: "The token.", sensitive: true },
  };
  for (const { scope, extensionRoot, mcpAdapterJsonPath } of [user, project]) {
    await seedState(extensionRoot, stateFor(scope, source, { demo: { ...record, userConfig } }));
    await writeFile(mcpAdapterJsonPath, losingEntryText(scope, false));
  }
}

/** The text of a file whose one entry keeps an override field that applies to no server in memory. */
function losingEntryText(scope: Scope, held: boolean): string {
  const text = entryText(scope, held);
  return text.replace(
    `"marketplace": "catalog"`,
    `"marketplace": "catalog",\n        "keptOverride": {\n          "directTools": true\n        }`,
  );
}

describe("atExtensionStart: a server that moves into memory", () => {
  test("D-PO5-03: holds back an entry whose move drops a field, and leaves the move to the load", async (t) => {
    // arrange
    const session = await createSession(t);
    await seedLosingEntries(session);

    // act
    await session.sync.atExtensionStart(session.cwd);

    // assert
    assert.deepStrictEqual(await adapterFiles(session), [
      losingEntryText("user", true),
      losingEntryText("project", false),
    ]);
  });
});

describe("atSessionPoint: a server that moves into memory", () => {
  test("D-PO5-03: holds back an entry whose move drops a field in each scope", async (t) => {
    // arrange
    const session = await createSession(t);
    await seedLosingEntries(session);

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(await adapterFiles(session), [
      losingEntryText("user", true),
      losingEntryText("project", true),
    ]);
  });

  test("D-PO5-03 / NFR-2: a held lock keeps the entry as it is with one line", async (t) => {
    // arrange
    const session = await createSession(t);
    await seedLosingEntries(session);
    const debugLines = captureDebugLog(t);

    // act
    await whileStateLockHeld(session.user, () => session.sync.atSessionPoint(session.cwd, false));

    // assert
    assert.deepStrictEqual(debugLines, [
      "[mcp] plugin options: held-back servers of the user scope not synced: Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.",
    ]);
    assert.deepStrictEqual(await adapterFiles(session), [
      losingEntryText("user", false),
      losingEntryText("project", false),
    ]);
  });
});

describe("atSessionPoint", () => {
  test("D-PO1-06: sets the variables of both scopes and releases both servers in a trusted project", async (t) => {
    // arrange
    const session = await createSession(t);

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(session.env, BOTH_VARIABLES);
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", false),
      entryText("project", false),
    ]);
  });

  test("D-PO1-05: holds back a server whose option lost its value", async (t) => {
    // arrange
    const session = await createSession(t);
    await writeFile(session.user.baseConfigJsonPath, "{}");
    await writeFile(session.user.mcpAdapterJsonPath, entryText("user", false));
    await writeFile(session.project.mcpAdapterJsonPath, entryText("project", false));

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", true),
      entryText("project", true),
    ]);
  });

  test("D-PG10-23: removes the variables of an untrusted project and keeps its file", async (t) => {
    // arrange
    const session = await createSession(t);
    session.env[VARIABLE.project] = "dummy-secret";
    session.env[LEDGER] = `project:${VARIABLE.project}`;

    // act
    await session.sync.atSessionPoint(session.cwd, false);

    // assert
    assert.deepStrictEqual(session.env, USER_VARIABLE);
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", false),
      entryText("project", true),
    ]);
  });

  test("NFR-2: skips a user scope whose lock is held with one line, and still brings the project up to date", async (t) => {
    // arrange
    const session = await createSession(t);
    const debugLines = captureDebugLog(t);

    // act
    await whileStateLockHeld(session.user, () => session.sync.atSessionPoint(session.cwd, true));

    // assert
    assert.deepStrictEqual(debugLines, [
      "[mcp] plugin options: held-back servers of the user scope not synced: Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.",
    ]);
    assert.deepStrictEqual(session.env, BOTH_VARIABLES);
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", true),
      entryText("project", false),
    ]);
  });

  test("AFILE-04: leaves a commented file to the load", async (t) => {
    // arrange
    const session = await createSession(t);
    const commented = `// mine\n${entryText("user", true)}`;
    await writeFile(session.user.mcpAdapterJsonPath, commented);

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(await adapterFiles(session), [commented, entryText("project", false)]);
  });

  test("GEN-02: skips a scope of another generation and brings the other one up to date", async (t) => {
    // arrange
    const session = await createSession(t);
    await writeFile(
      path.join(session.user.extensionRoot, "state.json"),
      JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION + 1, marketplaces: {} }),
    );
    const debugLines = captureDebugLog(t);

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(
      debugLines.filter((line) => line.startsWith("[mcp]")),
      ["[mcp] plugin options of the user scope skipped: its state.json is of another generation"],
    );
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", true),
      entryText("project", false),
    ]);
  });

  for (const relation of [
    { kind: "shared" },
    { kind: "uncertain", reason: "project scope root: ELOOP" },
  ] satisfies ScopeRootsRelation[]) {
    test(`ISO-04: reads the user scope only and changes no entry while the scope roots are ${relation.kind}`, async (t) => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const session = await createSession(t, { relate });
      when(() => relate(session.cwd)).thenResolve(relation);
      const debugLines = captureDebugLog(t);

      // act
      await session.sync.atSessionPoint(session.cwd, true);

      // assert
      assert.deepStrictEqual(session.env, USER_VARIABLE);
      assert.deepStrictEqual(
        debugLines.filter((line) => line.startsWith("[mcp]")),
        [
          "[mcp] plugin options: held-back servers not synced: this project's .pi folder is, or may be, the Pi agent folder",
        ],
      );
      assert.deepStrictEqual(await adapterFiles(session), [
        entryText("user", true),
        entryText("project", true),
      ]);
      verify(relate);
    });
  }

  test("ISO-04 / NFR-2: takes scope roots that cannot be compared as not distinct", async (t) => {
    // arrange
    const session = await createSession(t, {
      relate: () => Promise.reject(new Error("roots refused")),
    });
    const debugLines = captureDebugLog(t);

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(debugLines, [
      "[state] scope roots uncertain: roots refused",
      "[mcp] plugin options: held-back servers not synced: this project's .pi folder is, or may be, the Pi agent folder",
    ]);
    assert.deepStrictEqual(session.env, USER_VARIABLE);
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", true),
      entryText("project", true),
    ]);
  });

  test("D-MB-12: sets the variables and changes no entry in a pi-subagents child", async (t) => {
    // arrange
    const session = await createSession(t, { env: { PI_SUBAGENT_CHILD: "1" } });

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(session.env, { PI_SUBAGENT_CHILD: "1", ...BOTH_VARIABLES });
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", true),
      entryText("project", true),
    ]);
  });

  test("NFR-2: logs variables that cannot be set and still brings the entries up to date", async (t) => {
    // arrange
    const session = await createSession(t);
    const refuse = (): Promise<void> => Promise.reject(new Error("variables refused"));
    const sync = createOptionSync({
      variables: { applyUserScope: refuse, applyForLoad: refuse },
      env: session.env,
      relate: DISTINCT,
    });
    const debugLines = captureDebugLog(t);

    // act
    await sync.atSessionPoint(session.cwd, true);

    // assert
    assert.deepStrictEqual(debugLines, [
      "[env] plugin option variables skipped: variables refused",
    ]);
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", false),
      entryText("project", false),
    ]);
  });

  test("NFR-2 / D-PO1-09: logs a scope whose state cannot be read with no option value, and goes on", async (t) => {
    // arrange
    const session = await createSession(t);
    await writeFile(path.join(session.user.extensionRoot, "state.json"), "{ not json");
    const debugLines = captureDebugLog(t);

    // act
    await session.sync.atSessionPoint(session.cwd, true);

    // assert
    assert.strictEqual(
      debugLines.filter((line) =>
        line.startsWith("[mcp] plugin options: held-back servers of the user scope not synced: "),
      ).length,
      1,
    );
    assert.deepStrictEqual(
      debugLines.filter((line) => line.includes("dummy-secret")),
      [],
    );
    assert.deepStrictEqual(await adapterFiles(session), [
      entryText("user", true),
      entryText("project", false),
    ]);
  });
});
