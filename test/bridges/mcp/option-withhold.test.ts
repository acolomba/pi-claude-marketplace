import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { describe, type TestContext } from "node:test";

import {
  syncWithheldOptionServers,
  withHeldBackState,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts";
import {
  commitPreparedMcp,
  prepareStageMcpServers,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/stage.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { OwnerServerFacts } from "../../../extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts";
import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

// The process variables of the options `token` and `note` of `demo@mp` in the
// user scope.
const OPTION = "${PI_CLAUDE_MARKETPLACE_OPTION_ba42b922c8bbcda5}";
const NOTE = "${PI_CLAUDE_MARKETPLACE_OPTION_d8247000dddc38d2}";
const MARKER = { plugin: "demo", marketplace: "mp" };

const TOKEN = {
  type: "string",
  title: "Token",
  description: "The token.",
  required: true,
} as const;
const NOTE_OPTION = {
  type: "string",
  title: "Note",
  description: "The note.",
  default: "n",
} as const;

/** The options `token` and `note` of `demo`, with what the user saved for `token`. */
function tokenOptions(token?: unknown): ResolvedOptions {
  return resolveOptions(
    { token: TOKEN, note: NOTE_OPTION },
    token === undefined ? undefined : { kind: "values", values: new Map([["token", token]]) },
  );
}

/** The facts of `demo`, whose servers `keyed`, `noted`, and `plain` name an option or none. */
function factsWith(options: ResolvedOptions): OwnerServerFacts {
  return {
    servers: {
      kind: "recorded",
      servers: [
        { name: "keyed", config: { command: "srv", args: ["${user_config.token}"] } },
        { name: "noted", config: { command: "srv", args: ["${user_config.note}"] } },
        { name: "plain", config: { command: "srv" } },
      ],
      bundle: false,
    },
    options,
  };
}

/** One scope's file in the shape the sync takes, with one answer for every owner. */
function userScope(
  filePath: string,
  facts: OwnerServerFacts | undefined,
): Parameters<typeof syncWithheldOptionServers>[0] {
  return { scope: "user", filePath, env: {}, factsOf: () => facts };
}

async function adapterFile(t: TestContext, text?: string): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "mcp-option-withhold-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const filePath = path.join(dir, "mcp-adapter.json");
  if (text !== undefined) {
    await writeFile(filePath, text);
  }

  return filePath;
}

function configText(servers: Record<string, unknown>): string {
  return `${JSON.stringify({ mcpServers: servers }, null, 2)}\n`;
}

async function fileIdentity(filePath: string): Promise<readonly bigint[]> {
  const stats = await stat(filePath, { bigint: true });
  return [stats.ino, stats.mtimeNs];
}

const HELD = { ...MARKER, withheld: {} };

describe("withHeldBackState", () => {
  for (const { title, entry, heldBack, state } of [
    {
      title: "holds back an entry with pi-mcp-adapter's own disabled field",
      entry: { command: "srv", _piClaudeMarketplace: MARKER },
      heldBack: true,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: HELD },
    },
    {
      title: "keeps the entry's own disabled false in its marker",
      entry: { command: "srv", disabled: false, url: "u", _piClaudeMarketplace: MARKER },
      heldBack: true,
      state: {
        command: "srv",
        url: "u",
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, withheld: { disabled: false } },
      },
    },
    {
      title: "holds back again an entry that the user enabled",
      entry: { command: "srv", _piClaudeMarketplace: HELD },
      heldBack: true,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: HELD },
    },
    {
      title: "keeps the form of an entry that the user disabled",
      entry: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
      heldBack: true,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
    },
    {
      title: "leaves disabled an entry that the user disabled",
      entry: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
      heldBack: false,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
    },
    {
      title: "releases an entry and keeps the other members of its marker",
      entry: {
        command: "srv",
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, defaultFields: { lifecycle: "lazy" }, withheld: {} },
      },
      heldBack: false,
      state: {
        command: "srv",
        _piClaudeMarketplace: { ...MARKER, defaultFields: { lifecycle: "lazy" } },
      },
    },
    {
      title: "puts back the entry's own disabled false",
      entry: {
        command: "srv",
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, withheld: { disabled: false } },
      },
      heldBack: false,
      state: { command: "srv", disabled: false, _piClaudeMarketplace: MARKER },
    },
    {
      title: "leaves a value that is not an object",
      entry: "text",
      heldBack: true,
      state: "text",
    },
    {
      title: "leaves an entry with no marker",
      entry: { command: "srv" },
      heldBack: true,
      state: { command: "srv" },
    },
    {
      title: "leaves an entry whose marker holds a withheld member of another shape",
      entry: { command: "srv", _piClaudeMarketplace: { ...MARKER, withheld: [] } },
      heldBack: true,
      state: { command: "srv", _piClaudeMarketplace: { ...MARKER, withheld: [] } },
    },
  ]) {
    test(`D-PO1-05: ${title}`, () => {
      // arrange
      const expectedText = JSON.stringify(state);

      // act
      const next = withHeldBackState(entry, heldBack);

      // assert
      assert.strictEqual(JSON.stringify(next), expectedText);
    });
  }
});

/** The entry of a server of `demo` whose argument is `arg`. */
function entry(arg: string, held = false): Record<string, unknown> {
  return {
    command: "srv",
    args: [arg],
    ...(held && { disabled: true }),
    _piClaudeMarketplace: held ? HELD : MARKER,
  };
}

const UNREADABLE_SERVERS: OwnerServerFacts["servers"] = { kind: "unreadable" };

describe("syncWithheldOptionServers", () => {
  test("D-PO1-05: holds back the server whose option lost its value and leaves the plugin's others", async (t) => {
    // arrange
    const filePath = await adapterFile(
      t,
      configText({
        plugin_demo_keyed_: entry(OPTION),
        plugin_demo_noted_: entry(NOTE),
        plugin_demo_plain_: entry("--x"),
      }),
    );

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(
      await readFile(filePath, "utf8"),
      configText({
        plugin_demo_keyed_: entry(OPTION, true),
        plugin_demo_noted_: entry(NOTE),
        plugin_demo_plain_: entry("--x"),
      }),
    );
  });

  for (const { title, facts, env } of [
    {
      title: "holds a value that does not fit",
      facts: factsWith(tokenOptions({ a: 1 })),
      env: {},
    },
    {
      title: "holds a home path at the start of an argument",
      facts: factsWith(tokenOptions("~/tool")),
      env: {},
    },
    {
      title: "holds a variable that is set to a home path",
      facts: factsWith(tokenOptions("${PI_CM_TOOLS}")),
      env: { PI_CM_TOOLS: "~/tools" },
    },
    {
      title: "belongs to a record that does not parse",
      facts: factsWith({ ...resolveOptions({}), unreadable: true }),
      env: {},
    },
  ]) {
    test(`D-PO1-05: holds back a server whose option ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ plugin_demo_keyed_: entry(OPTION) }));

      // act
      await syncWithheldOptionServers({ ...userScope(filePath, facts), env });

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ plugin_demo_keyed_: entry(OPTION, true) }),
      );
    });
  }

  test("D-PO1-05: releases a server whose option got a value, and writes nothing when it runs again", async (t) => {
    // arrange
    const filePath = await adapterFile(t, configText({ plugin_demo_keyed_: entry(OPTION, true) }));
    const scope = userScope(filePath, factsWith(tokenOptions("abc")));

    // act
    await syncWithheldOptionServers(scope);
    const released = { text: await readFile(filePath, "utf8"), file: await fileIdentity(filePath) };
    await syncWithheldOptionServers(scope);

    // assert
    assert.strictEqual(released.text, configText({ plugin_demo_keyed_: entry(OPTION) }));
    assert.deepStrictEqual(await fileIdentity(filePath), released.file);
  });

  for (const { title, servers, facts } of [
    {
      title: "a server that it already holds back",
      servers: { plugin_demo_keyed_: entry(OPTION, true) },
      facts: factsWith(tokenOptions()),
    },
    {
      title: "a held-back entry whose owner has no record",
      servers: { plugin_demo_keyed_: entry(OPTION, true) },
      facts: undefined,
    },
    {
      title: "an entry with no marker and an entry that is not an object",
      servers: { plugin_demo_keyed_: { command: "srv", args: [OPTION] }, odd: "text" },
      facts: factsWith(tokenOptions()),
    },
    {
      title: "a plugin that declares no options",
      servers: { plugin_demo_keyed_: entry("${user_config.token}") },
      facts: factsWith(resolveOptions(undefined)),
    },
  ]) {
    test(`D-PO1-05: writes nothing for ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText(servers));
      const before = await fileIdentity(filePath);

      // act
      const notices = await syncWithheldOptionServers(userScope(filePath, facts));

      // assert
      assert.deepStrictEqual(notices, []);
      assert.deepStrictEqual(await fileIdentity(filePath), before);
    });
  }

  for (const { title, key, facts, arg, heldBefore, heldAfter } of [
    {
      title: "holds back an entry that names an option while a required one has no value",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions() },
      arg: NOTE,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names an option while a saved value does not fit",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions({ a: 1 }) },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names an option of a record that does not parse",
      key: "plugin_demo_keyed_",
      facts: {
        servers: UNREADABLE_SERVERS,
        options: { ...resolveOptions({}), unreadable: true as const },
      },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names an option that the plugin does not declare",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: resolveOptions({ note: NOTE_OPTION }) },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "leaves an entry that names no option",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions() },
      arg: "--x",
      heldBefore: false,
      heldAfter: false,
    },
    {
      title: "releases an entry once every option has a value",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions("abc") },
      arg: OPTION,
      heldBefore: true,
      heldAfter: false,
    },
    {
      title: "holds back an entry of a server that the record does not name",
      key: "plugin_demo_other_",
      facts: factsWith(tokenOptions()),
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
  ]) {
    test(`UF-1 / D-PO1-05: with no declared server to judge, ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ [key]: entry(arg, heldBefore) }));

      // act
      await syncWithheldOptionServers(userScope(filePath, facts));

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ [key]: entry(arg, heldAfter) }),
      );
    });
  }

  test("D-PO1-05: a value that arrives or is lost gives the bytes that a stage with it or without it writes", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-option-withhold-stage-");
    const locations = locationsFor("user", cwd);
    const stagedBytes = async (options: ResolvedOptions): Promise<string> => {
      await rm(locations.mcpAdapterJsonPath, { force: true });
      await commitPreparedMcp(
        await prepareStageMcpServers({
          locations,
          cwd,
          marketplaceName: "mp",
          pluginName: "demo",
          pluginRoot: path.join(cwd, "demo"),
          pluginData: path.join(cwd, "data"),
          env: {},
          options,
          servers: { keyed: { command: "srv", args: ["${user_config.token}"] } },
        }),
      );
      return readFile(locations.mcpAdapterJsonPath, "utf8");
    };

    const syncedBytes = async (options: ResolvedOptions): Promise<string> => {
      await syncWithheldOptionServers(userScope(locations.mcpAdapterJsonPath, factsWith(options)));
      return readFile(locations.mcpAdapterJsonPath, "utf8");
    };

    const running = await stagedBytes(tokenOptions("abc"));
    const heldBack = await stagedBytes(tokenOptions());

    // act
    const arrived = await syncedBytes(tokenOptions("abc"));
    const lost = await syncedBytes(tokenOptions());

    // assert
    assert.notStrictEqual(heldBack, running);
    assert.deepStrictEqual({ arrived, lost }, { arrived: running, lost: heldBack });
  });

  test("AFILE-04: reports dropped comments when it rewrites a commented file", async (t) => {
    // arrange
    const filePath = await adapterFile(
      t,
      `{\n  // mine\n  "mcp-servers": {"plugin_demo_keyed_": ${JSON.stringify(entry(OPTION))}}\n}\n`,
    );

    // act
    const notices = await syncWithheldOptionServers({
      ...userScope(filePath, factsWith(tokenOptions())),
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
    ]);
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), {
      "mcp-servers": { plugin_demo_keyed_: entry(OPTION, true) },
    });
  });

  test("AFILE-04: leaves a commented file unwritten for a caller that keeps commented files", async (t) => {
    // arrange
    const text = `// mine\n${configText({ plugin_demo_keyed_: entry(OPTION) })}`;
    const filePath = await adapterFile(t, text);

    // act
    const notices = await syncWithheldOptionServers({
      ...userScope(filePath, factsWith(tokenOptions())),
      keepCommentedFile: true,
    });

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(filePath, "utf8"), text);
  });

  test("D-PO1-05: gives no notice and writes nothing for a missing file", async (t) => {
    // arrange
    const filePath = await adapterFile(t);

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
    await assert.rejects(stat(filePath), { code: "ENOENT" });
  });

  test("AFILE-02: leaves a file that does not parse as it is", async (t) => {
    // arrange
    const filePath = await adapterFile(t, "{ not json");

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(filePath, "utf8"), "{ not json");
  });

  test("AFILE-02: gives no notice for a path that is not a file", async (t) => {
    // arrange
    const filePath = await adapterFile(t);
    await mkdir(filePath);

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
  });
});
