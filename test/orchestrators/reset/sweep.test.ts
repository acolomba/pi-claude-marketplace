// Owner suite for orchestrators/reset/sweep.ts.
//
// RST-02 / RST-04 / RST-08 / D-NBC-05: each case seeds a project scope under
// a hermetic Pi home and sweeps it. The refusal cases compare every byte of
// the scope root before and after the sweep.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { constants } from "node:fs";
import { chmod, mkdir, open, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { workflowProjectKey } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key.ts";
import { sweepScope } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { pathExists } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { FIFO_SKIP } from "../plugin/state-fifo.ts";
import { pluginRecord } from "../scope-state-seeds.ts";
import { whileStateLockHeld } from "../state-lock.ts";

import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type { EarlierStateView } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts";
import type { SweepEffect } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts";
import type {
  SweepResult,
  SweepReview,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ScopeRootsRelation } from "../../../extensions/pi-claude-marketplace/persistence/scope-roots.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { workflowDirsRelation } from "../../../extensions/pi-claude-marketplace/persistence/workflow-dirs.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type Tree = Readonly<Record<string, Buffer | "directory">>;

const DECLARING_CONFIG = '{"marketplaces":{"mp":{"source":"./mp-src"}},"plugins":{"p@mp":{}}}\n';

async function createScope(t: TestContext, label: string): Promise<ScopedLocations> {
  const { cwd } = await createHermeticEnvironment(t, `reset-sweep-${label}-`);
  return locationsFor("project", cwd);
}

/** One marketplace `mp` whose plugins record the given workflow names. */
function recordedState(
  cwd: string,
  workflowsByPlugin: Readonly<Record<string, readonly string[]>> = { p: [] },
): ExtensionState {
  const plugins = Object.fromEntries(
    Object.entries(workflowsByPlugin).map(([plugin, workflows]) => {
      const record = pluginRecord(path.join(cwd, "mp-src", plugin), true);
      return [plugin, { ...record, resources: { ...record.resources, workflows: [...workflows] } }];
    }),
  );
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource("./mp-src"),
        addedFromCwd: cwd,
        manifestPath: path.join(cwd, "mp-src", ".claude-plugin", "marketplace.json"),
        marketplaceRoot: path.join(cwd, "mp-src"),
        lastSuccessfulManifest: JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [],
        }),
        plugins,
      },
    },
  };
}

/** The view the reader gives a `recordedState` seed with the same workflow names. */
function recordedView(
  workflowsByPlugin: Readonly<Record<string, readonly string[]>> = { p: [] },
): EarlierStateView {
  return {
    marketplaces: [
      {
        name: "mp",
        sourceText: "./mp-src",
        plugins: Object.entries(workflowsByPlugin).map(([name, workflows]) => ({
          name,
          enabled: true,
          provenance: "explicit",
          dependencyDisabled: false,
          workflows,
          version: "1.0.0",
        })),
      },
    ],
    workflowNames: [...new Set(Object.values(workflowsByPlugin).flat())],
  };
}

const EMPTY_VIEW: EarlierStateView = { marketplaces: [], workflowNames: [] };

test("a review leaves a missing base file and the installation record alone", async (t) => {
  // arrange
  const locations = await createScope(t, "review");
  await seedScopeWithoutBaseConfig(locations);
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  await sweepScope(locations, { ...options, review: { kind: "preview", accept: () => undefined } });

  // assert
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(options.outcomes, []);
});

for (const file of [
  "state.json",
  "claude-plugins.local.json",
  "claude-plugins.json",
  "mcp-adapter.json",
  "mcp.json",
]) {
  test("a Reset preview names the unreadable file " + file, async (t) => {
    // arrange
    const locations = await createScope(t, "preview");
    const root = file === "state.json" ? locations.extensionRoot : locations.scopeRoot;
    await writeUnder(root, { [file]: '{"PRIVATE8":' });
    const options = sweepOptions(locations);

    // act
    await sweepScope(locations, {
      ...options,
      review: { kind: "preview", accept: () => assert.fail() },
    });

    // assert
    assert.deepStrictEqual(
      options.outcomes.map((row) => row.kind === "invalid-block" && row.basename),
      [file],
    );
  });
}

for (const file of ["claude-plugins.json", "claude-plugins.local.json"]) {
  test("a Reset preview names the layer missing its marketplace in " + file, async (t) => {
    // arrange
    const locations = await createScope(t, "preview-gap");
    const other =
      file === "claude-plugins.json" ? "claude-plugins.local.json" : "claude-plugins.json";
    await writeUnder(locations.scopeRoot, {
      [file]: '{"plugins":{"app@tools":{}}}',
      [other]: '{"marketplaces":{"tools":{"source":"./tools"}}}',
    });
    const options = sweepOptions(locations);

    // act
    await sweepScope(locations, {
      ...options,
      review: { kind: "preview", accept: () => assert.fail() },
    });

    // assert
    assert.deepStrictEqual(
      options.outcomes.map((row) => row.kind === "invalid-block" && row.basename),
      [file],
    );
  });
}

/** A finished sweep of `view` that kept the given workflow names. */
function sweptWith(view: EarlierStateView, kept: readonly string[] = []): SweepResult {
  return { kind: "swept", view, keptWorkflows: new Set(kept) };
}

async function writeUnder(root: string, files: Readonly<Record<string, string>>): Promise<void> {
  for (const [relative, text] of Object.entries(files)) {
    const target = path.join(root, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, text, "utf8");
  }
}

/** A recorded scope with one file in each child the sweep removes or keeps. */
async function seedPopulatedScope(
  locations: ScopedLocations,
  state = recordedState(path.dirname(locations.scopeRoot)),
): Promise<ExtensionState> {
  await writeUnder(locations.extensionRoot, {
    "state.json": JSON.stringify(state),
    "sources/mp/marketplace.txt": "clone",
    "plugin-clones/k/plugin.txt": "clone",
    "resources/skills/s/SKILL.md": "skill",
    "cache/plugins/mp.json": "{}",
    "cache/search/mp.json": "{}",
    "agents-index.json": "{}",
    "data/mp/p/f": "plugin data",
    "data/_shared/claude-env-x.env": "X=1",
  });
  await mkdir(path.join(locations.extensionRoot, "git-neutral"));
  await writeFile(locations.baseConfigJsonPath, DECLARING_CONFIG, "utf8");
  return state;
}

/** Every entry under `root`, with each file's bytes. */
async function treeOf(root: string): Promise<Tree> {
  const tree: Record<string, Buffer | "directory"> = {};
  const visit = async (directory: string): Promise<void> => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(root, absolute);
      if (entry.isDirectory()) {
        tree[relative] = "directory";
        await visit(absolute);
      } else {
        tree[relative] = await readFile(absolute);
      }
    }
  };

  await visit(root);
  return tree;
}

/**
 * The options of a sweep of `locations`. The working folder is the parent of
 * the scope root: for a project scope, the folder whose `.pi` it is.
 */
function sweepOptions(
  locations: ScopedLocations,
  keepData = false,
): {
  readonly cwd: string;
  readonly keepData: boolean;
  readonly outcomes: PerEntryOutcome[];
  readonly mcpConfigNotices: McpConfigNotice[];
} {
  return { cwd: path.dirname(locations.scopeRoot), keepData, outcomes: [], mcpConfigNotices: [] };
}

/** A row without its cause, whose text quotes a runtime message. */
function rowsWithoutCause(outcomes: readonly PerEntryOutcome[]): readonly object[] {
  return outcomes.map((outcome) => {
    const { cause: _cause, ...row } = outcome as PerEntryOutcome & { readonly cause?: Error };
    return row;
  });
}

test("RST-02: clears the extension root, keeps the neutral directory and the shared data, and returns the swept records", async (t) => {
  // arrange
  const locations = await createScope(t, "populated");
  await seedPopulatedScope(locations);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(await treeOf(locations.extensionRoot), {
    data: "directory",
    "data/_shared": "directory",
    "data/_shared/claude-env-x.env": Buffer.from("X=1"),
    "git-neutral": "directory",
  });
  assert.deepStrictEqual(options.outcomes, []);
  assert.strictEqual(await readFile(locations.baseConfigJsonPath, "utf8"), DECLARING_CONFIG);
  assert.strictEqual(await pathExists(locations.localConfigJsonPath), false);
});

test("the sweep clears the installed plugins but keeps the optional dependencies the user declined", async (t) => {
  // arrange
  const locations = await createScope(t, "declines");
  await seedPopulatedScope(locations, {
    ...recordedState(path.dirname(locations.scopeRoot)),
    declinedOptionalDependencies: ["lib@mp"],
  });

  // act
  const result = await sweepScope(locations, sweepOptions(locations));

  // assert
  assert.equal(result?.kind, "swept");
  assert.deepStrictEqual(JSON.parse(await readFile(locations.stateJsonPath, "utf8")), {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
    declinedOptionalDependencies: ["lib@mp"],
  });
});

test("RST-04: keepData keeps every byte of the data tree, the data of a plugin no record names included", async (t) => {
  // arrange
  const locations = await createScope(t, "keep-data");
  await seedPopulatedScope(locations);
  await writeUnder(locations.dataRoot, { "orphan/q/g": "orphan data" });
  const expectedData = await treeOf(locations.dataRoot);
  const options = sweepOptions(locations, true);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(await treeOf(locations.dataRoot), expectedData);
  assert.deepStrictEqual((await readdir(locations.extensionRoot)).sort(), ["data", "git-neutral"]);
  assert.deepStrictEqual(options.outcomes, []);
});

test("RST-08: a held lock refuses the scope with one lock-held row and changes no byte", async (t) => {
  // arrange
  const locations = await createScope(t, "lock-held");
  await seedPopulatedScope(locations);
  const options = sweepOptions(locations);

  // act
  const { before, sweptState, after } = await whileStateLockHeld(locations, async () => ({
    before: await treeOf(locations.scopeRoot),
    sweptState: await sweepScope(locations, options),
    after: await treeOf(locations.scopeRoot),
  }));

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(after, before);
  assert.deepStrictEqual(options.outcomes, [
    {
      kind: "invalid-block",
      scope: "project",
      basename: "state.json",
      reason: "lock held",
      cause: new Error(
        "Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes.",
      ),
    },
  ]);
});

test("D-NBC-05: an unparseable state.json refuses the scope with one row and changes no byte", async (t) => {
  // arrange
  const locations = await createScope(t, "unparseable");
  await seedPopulatedScope(locations);
  await writeFile(locations.stateJsonPath, "{not json", "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "state.json", reason: "unparseable" },
  ]);
});

test("a scope with no extension root returns an empty view and creates no root", async (t) => {
  // arrange
  const locations = await createScope(t, "empty");
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(EMPTY_VIEW));
  assert.strictEqual(await pathExists(locations.extensionRoot), false);
  assert.deepStrictEqual(options.outcomes, []);
});

const OWNED_AGENT = "---\nprovenance:\n  generatedBy: pi-claude-marketplace\n---\n";

/** A marked server entry of plugin `p` beside the user's own `mine`. */
const ADAPTER_WITH_OWNED_ENTRY =
  '{"mcpServers":{"srv":{"command":"srv","_piClaudeMarketplace":{"plugin":"p","marketplace":"mp"}},"mine":{"command":"mine"}}}\n';

test("RST-02: a scope whose extension root was deleted still loses its marked agent files and mcp-adapter.json entries", async (t) => {
  // arrange
  const locations = await createScope(t, "root-deleted");
  await seedPopulatedScope(locations);
  await writeUnder(locations.agentsDir, {
    "pi-claude-marketplace-a.md": OWNED_AGENT,
    "mine.md": "---\nname: mine\n---\n",
  });
  await writeFile(locations.mcpAdapterJsonPath, ADAPTER_WITH_OWNED_ENTRY, "utf8");
  await rm(locations.extensionRoot, { recursive: true });
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(EMPTY_VIEW));
  assert.deepStrictEqual(await treeOf(locations.agentsDir), {
    "mine.md": Buffer.from("---\nname: mine\n---\n"),
  });
  assert.strictEqual(
    await readFile(locations.mcpAdapterJsonPath, "utf8"),
    '{\n  "mcpServers": {\n    "mine": {\n      "command": "mine"\n    }\n  }\n}\n',
  );
  assert.strictEqual(await pathExists(locations.extensionRoot), false);
  assert.deepStrictEqual(options.outcomes, []);
});

test("AFILE-02: a scope with no extension root and an unparseable mcp-adapter.json refuses with one row and removes nothing", async (t) => {
  // arrange
  const locations = await createScope(t, "root-deleted-adapter-unparseable");
  await writeUnder(locations.agentsDir, { "pi-claude-marketplace-a.md": OWNED_AGENT });
  await writeFile(locations.mcpAdapterJsonPath, '{"mcpServers":', "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "mcp-adapter.json", reason: "unreadable" },
  ]);
});

test("a scope with no extension root and an unparseable claude-plugins.json removes nothing", async (t) => {
  // arrange
  const locations = await createScope(t, "root-deleted-config-stops");
  await writeUnder(locations.agentsDir, { "pi-claude-marketplace-a.md": OWNED_AGENT });
  await writeFile(locations.mcpAdapterJsonPath, ADAPTER_WITH_OWNED_ENTRY, "utf8");
  await writeFile(locations.baseConfigJsonPath, "{not json", "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, { kind: "untouched" });
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(options.outcomes, []);
});

/** A folder beside the scope that a link points at, holding a file and a `.git` folder. */
async function seedLinkTarget(target: string): Promise<Tree> {
  await writeUnder(target, { "important.txt": "keep me", ".git/HEAD": "ref: refs/heads/main\n" });
  return treeOf(target);
}

for (const { label, scope } of [
  { label: "a project extension root", scope: "project" },
  { label: "a user extension root", scope: "user" },
] as const) {
  test(`NFR-10: ${label} that is a symbolic link refuses the scope and keeps every byte of its target`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "reset-sweep-linked-root-");
    const locations = locationsFor(scope, environment.cwd);
    const target = path.join(environment.root, "victim");
    const expectedTarget = await seedLinkTarget(target);
    await mkdir(locations.scopeRoot, { recursive: true });
    await symlink(target, locations.extensionRoot);
    const options = sweepOptions(locations);

    // act
    const sweptState = await sweepScope(locations, options);

    // assert
    assert.strictEqual(sweptState, undefined);
    assert.deepStrictEqual(await treeOf(target), expectedTarget);
    assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
      { kind: "invalid-block", scope, basename: "state.json", reason: "unreadable" },
    ]);
  });
}

test("NFR-10: a project .pi that is a symbolic link refuses the scope and keeps every byte of its target", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-sweep-linked-pi-");
  const locations = locationsFor("project", environment.cwd);
  const target = path.join(environment.root, "victim");
  const expectedTarget = await seedLinkTarget(path.join(target, "pi-claude-marketplace"));
  await symlink(target, locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(await treeOf(path.join(target, "pi-claude-marketplace")), expectedTarget);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "state.json", reason: "unreadable" },
  ]);
});

test("D-NBC-05: a failed removal stops the sweep with one row and keeps state.json, and the next sweep completes", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "partial");
  await seedPopulatedScope(locations);
  const stateBytes = await readFile(locations.stateJsonPath);
  const sourcesDir = path.join(locations.extensionRoot, "sources");
  await chmod(sourcesDir, 0o555);
  t.after(() => chmod(sourcesDir, 0o755).catch(() => undefined));
  const firstOptions = sweepOptions(locations);

  // act
  const stoppedState = await sweepScope(locations, firstOptions);
  const stateBytesAfterStop = await readFile(locations.stateJsonPath);
  await chmod(sourcesDir, 0o755);
  const secondOptions = sweepOptions(locations);
  const sweptState = await sweepScope(locations, secondOptions);

  // assert
  assert.strictEqual(stoppedState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(firstOptions.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "sources", reason: "permission denied" },
  ]);
  assert.deepStrictEqual(stateBytesAfterStop, stateBytes);
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(secondOptions.outcomes, []);
  assert.deepStrictEqual((await readdir(locations.extensionRoot)).sort(), ["data", "git-neutral"]);
});

const CONFIG_WRITTEN = {
  kind: "config-written",
  scope: "project",
  basename: "claude-plugins.json",
} as const satisfies PerEntryOutcome;

/** A populated scope whose base config the user deleted. */
async function seedScopeWithoutBaseConfig(locations: ScopedLocations): Promise<void> {
  await seedPopulatedScope(locations);
  await rm(locations.baseConfigJsonPath);
}

async function readJson(filePath: string): Promise<unknown> {
  return JSON.parse(await readFile(filePath, "utf8")) as unknown;
}

test("RST-06: records with no claude-plugins.json get it written from them, then the scope sweeps", async (t) => {
  // arrange
  const locations = await createScope(t, "missing-config");
  await seedScopeWithoutBaseConfig(locations);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(options.outcomes, [CONFIG_WRITTEN]);
  assert.deepStrictEqual(await readJson(locations.baseConfigJsonPath), {
    schemaVersion: 1,
    marketplaces: { mp: { source: "./mp-src" } },
    plugins: { "p@mp": {} },
  });
  assert.strictEqual(await pathExists(locations.localConfigJsonPath), false);
  assert.deepStrictEqual(await treeOf(locations.extensionRoot), {
    data: "directory",
    "data/_shared": "directory",
    "data/_shared/claude-env-x.env": Buffer.from("X=1"),
    "git-neutral": "directory",
  });
});

test("RST-06 / D-NBC-05: a state.json the reader refuses names the remedy, writes no config, and changes no byte", async (t) => {
  // arrange
  const locations = await createScope(t, "newer-schema");
  await seedScopeWithoutBaseConfig(locations);
  await writeFile(
    locations.stateJsonPath,
    JSON.stringify({ ...recordedState(path.dirname(locations.scopeRoot)), schemaVersion: 99 }),
    "utf8",
  );
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "state.json", reason: "unreadable" },
  ]);
  const [row] = options.outcomes as readonly (PerEntryOutcome & { readonly cause?: Error })[];
  assert.ok(row?.cause?.message.endsWith("then run /claude:plugin reset again with --keep-data"));
});

test("an invalid claude-plugins.local.json with no base config writes no config and removes nothing", async (t) => {
  // arrange
  const locations = await createScope(t, "invalid-local");
  await seedScopeWithoutBaseConfig(locations);
  await writeFile(locations.localConfigJsonPath, "{not json", "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, { kind: "untouched" });
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(options.outcomes, []);
});

test("FIX-02: records the local config already declares write no base config, and the scope sweeps", async (t) => {
  // arrange
  const locations = await createScope(t, "local-declares");
  await seedScopeWithoutBaseConfig(locations);
  await writeFile(locations.localConfigJsonPath, DECLARING_CONFIG, "utf8");
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
  assert.strictEqual(await readFile(locations.localConfigJsonPath, "utf8"), DECLARING_CONFIG);
  assert.deepStrictEqual(options.outcomes, []);
});

test("RST-06: a config write that fails refuses the scope with one claude-plugins.json row and changes no byte", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "write-denied");
  await seedScopeWithoutBaseConfig(locations);
  const before = await treeOf(locations.scopeRoot);
  await chmod(locations.scopeRoot, 0o555);
  t.after(() => chmod(locations.scopeRoot, 0o755).catch(() => undefined));
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);
  await chmod(locations.scopeRoot, 0o755);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    {
      kind: "invalid-block",
      scope: "project",
      basename: "claude-plugins.json",
      reason: "permission denied",
    },
  ]);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
});

test(
  "RST-07: a claude-plugins.json that appears before the write is kept, and the scope sweeps as for an existing config",
  { skip: FIFO_SKIP, timeout: 30_000 },
  async (t) => {
    // arrange
    const locations = await createScope(t, "config-appears");
    await seedScopeWithoutBaseConfig(locations);
    const userConfig =
      '{"marketplaces":{"mp":{"source":"./mp-src"}},"plugins":{"p@mp":{"enabled":false}}}\n';
    // The sweep reads mcp.json after it reads the configs and before the
    // write, so a FIFO there holds it in that window until this case writes.
    execFileSync("mkfifo", [locations.mcpJsonPath]);
    const options = sweepOptions(locations);

    // act
    const sweeping = sweepScope(locations, options);
    const legacyMcp = await open(locations.mcpJsonPath, constants.O_WRONLY);
    await writeFile(locations.baseConfigJsonPath, userConfig, "utf8");
    await legacyMcp.writeFile("{}\n");
    await legacyMcp.close();
    const sweptState = await sweeping;

    // assert
    assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
    assert.deepStrictEqual(options.outcomes, []);
    assert.strictEqual(await readFile(locations.baseConfigJsonPath, "utf8"), userConfig);
    assert.strictEqual(await pathExists(locations.stateJsonPath), false);
  },
);

test("LAYER-06 / RST-07: a layer gap the written config leaves keeps the config and removes nothing else", async (t) => {
  // arrange
  const locations = await createScope(t, "gap-after-write");
  await seedScopeWithoutBaseConfig(locations);
  await writeFile(locations.localConfigJsonPath, '{"plugins":{"p@mp":{}}}\n', "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, { kind: "untouched" });
  assert.deepStrictEqual(options.outcomes, [CONFIG_WRITTEN]);
  assert.deepStrictEqual(await readJson(locations.baseConfigJsonPath), {
    schemaVersion: 1,
    marketplaces: { mp: { source: "./mp-src" } },
    plugins: {},
  });
  const { "claude-plugins.json": _written, ...after } = await treeOf(locations.scopeRoot);
  assert.deepStrictEqual(after, before);
});

test("D-NBC-05 / RST-07: a removal that fails after the write keeps the written config and reports both rows", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "write-then-fail");
  await seedScopeWithoutBaseConfig(locations);
  const stateBytes = await readFile(locations.stateJsonPath);
  await mkdir(locations.agentsDir);
  await chmod(locations.agentsDir, 0o000);
  t.after(() => chmod(locations.agentsDir, 0o755).catch(() => undefined));
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);
  await chmod(locations.agentsDir, 0o755);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    CONFIG_WRITTEN,
    { kind: "invalid-block", scope: "project", basename: "agents", reason: "permission denied" },
  ]);
  assert.deepStrictEqual(await readJson(locations.baseConfigJsonPath), {
    schemaVersion: 1,
    marketplaces: { mp: { source: "./mp-src" } },
    plugins: { "p@mp": {} },
  });
  assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBytes);
});

for (const { label, slug, adapterText } of [
  { label: "does not parse", slug: "unparseable", adapterText: '{"mcpServers":' },
  {
    label: "holds a malformed marker",
    slug: "malformed-marker",
    adapterText:
      '{"mcpServers":{"srv":{"command":"srv","_piClaudeMarketplace":{"plugin":"p","marketplace":"mp","keptOverride":"stub"}}}}\n',
  },
]) {
  test(`AFILE-02 / D-NBC-05: an mcp-adapter.json that ${label} refuses the scope before the config write and changes no byte`, async (t) => {
    // arrange
    const locations = await createScope(t, `adapter-before-write-${slug}`);
    await seedScopeWithoutBaseConfig(locations);
    await writeFile(locations.mcpAdapterJsonPath, adapterText, "utf8");
    const before = await treeOf(locations.scopeRoot);
    const options = sweepOptions(locations);

    // act
    const sweptState = await sweepScope(locations, options);

    // assert
    assert.strictEqual(sweptState, undefined);
    assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "mcp-adapter.json",
        reason: "unreadable",
      },
    ]);
    assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
    assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
  });
}

for (const { label, files } of [
  { label: "an unparseable claude-plugins.json", files: { "claude-plugins.json": "{not json" } },
  {
    label: "a local layer that declares a plugin of a marketplace only the base layer declares",
    files: { "claude-plugins.local.json": '{"plugins":{"p@mp":{}}}\n' },
  },
]) {
  test(`${label} removes nothing and leaves the config to the rebuild's read pass`, async (t) => {
    // arrange
    const locations = await createScope(t, "config-stops");
    await seedPopulatedScope(locations);
    await writeUnder(locations.scopeRoot, files);
    const before = await treeOf(locations.scopeRoot);
    const options = sweepOptions(locations);

    // act
    const sweptState = await sweepScope(locations, options);

    // assert
    assert.deepStrictEqual(sweptState, { kind: "untouched" });
    assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
    assert.deepStrictEqual(options.outcomes, []);
  });
}

test("a scope that records nothing sweeps with no claude-plugins.json", async (t) => {
  // arrange
  const locations = await createScope(t, "nothing-recorded");
  const state: ExtensionState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };
  await writeUnder(locations.extensionRoot, {
    "state.json": JSON.stringify(state),
    "cache/plugins/mp.json": "{}",
  });
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(EMPTY_VIEW));
  assert.deepStrictEqual(await readdir(locations.extensionRoot), []);
  assert.deepStrictEqual(options.outcomes, []);
  assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
});

test("an extension root with no state.json sweeps with an empty view and writes no config", async (t) => {
  // arrange
  const locations = await createScope(t, "no-state");
  await writeUnder(locations.extensionRoot, { "cache/plugins/mp.json": "{}" });
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(EMPTY_VIEW));
  assert.deepStrictEqual(await readdir(locations.extensionRoot), []);
  assert.deepStrictEqual(options.outcomes, []);
  assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
});

test("WLIF-01: removes each recorded workflow once and keeps a workflow no record names", async (t) => {
  // arrange
  const locations = await createScope(t, "workflows");
  const state = recordedState(path.dirname(locations.scopeRoot), {
    p: ["acme:deploy", "acme:status"],
    q: ["acme:deploy"],
  });
  await seedPopulatedScope(locations, state);
  await writeUnder(locations.workflowsSavedDir, {
    "acme:deploy.json": '{"name":"acme:deploy"}\n',
    "acme:status.json": '{"name":"acme:status"}\n',
    "other:keep.json": '{"name":"other:keep"}\n',
  });
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(
    sweptState,
    sweptWith(recordedView({ p: ["acme:deploy", "acme:status"], q: ["acme:deploy"] })),
  );
  assert.deepStrictEqual(await treeOf(locations.workflowsSavedDir), {
    "other:keep.json": Buffer.from('{"name":"other:keep"}\n'),
  });
  assert.deepStrictEqual(options.outcomes, []);
});

test("WLIF-01: a recorded workflow that cannot be removed stops the sweep with one row and keeps state.json", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "workflow-stuck");
  await seedPopulatedScope(
    locations,
    recordedState(path.dirname(locations.scopeRoot), { p: ["acme:deploy"] }),
  );
  await writeUnder(locations.workflowsSavedDir, { "acme:deploy.json": "{}" });
  const before = await treeOf(locations.extensionRoot);
  await chmod(locations.workflowsSavedDir, 0o555);
  t.after(() => chmod(locations.workflowsSavedDir, 0o755).catch(() => undefined));
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);
  await chmod(locations.workflowsSavedDir, 0o755);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "acme:deploy", reason: "unreadable" },
  ]);
  assert.deepStrictEqual(await treeOf(locations.extensionRoot), before);
});

test("AG-5: removes only the generated agent files that carry the marker", async (t) => {
  // arrange
  const locations = await createScope(t, "agents");
  await seedPopulatedScope(locations);
  await writeUnder(locations.agentsDir, {
    "pi-claude-marketplace-a.md": "---\nprovenance:\n  generatedBy: pi-claude-marketplace\n---\n",
    "pi-claude-marketplace-mine.md": "---\nname: mine\n---\n",
    "mine.md": "---\nname: mine\n---\n",
    "pi-claude-marketplace-dir.md/inner.md": "generatedBy: pi-claude-marketplace\n",
  });
  const options = sweepOptions(locations);

  // act
  await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(await treeOf(locations.agentsDir), {
    "mine.md": Buffer.from("---\nname: mine\n---\n"),
    "pi-claude-marketplace-dir.md": "directory",
    "pi-claude-marketplace-dir.md/inner.md": Buffer.from("generatedBy: pi-claude-marketplace\n"),
    "pi-claude-marketplace-mine.md": Buffer.from("---\nname: mine\n---\n"),
  });
  assert.deepStrictEqual(options.outcomes, []);
});

test("D-NBC-05: an agents directory that cannot be listed stops the sweep before any root child goes", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "agents-unlistable");
  await seedPopulatedScope(locations);
  await mkdir(locations.agentsDir);
  const before = await treeOf(locations.extensionRoot);
  await chmod(locations.agentsDir, 0o000);
  t.after(() => chmod(locations.agentsDir, 0o755).catch(() => undefined));
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);
  await chmod(locations.agentsDir, 0o755);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "agents", reason: "permission denied" },
  ]);
  assert.deepStrictEqual(await treeOf(locations.extensionRoot), before);
});

test("AFILE-02: an unreadable mcp-adapter.json refuses the scope before any other file changes", async (t) => {
  // arrange
  const locations = await createScope(t, "adapter-unreadable");
  await seedPopulatedScope(
    locations,
    recordedState(path.dirname(locations.scopeRoot), { p: ["acme:deploy"] }),
  );
  await writeUnder(locations.workflowsSavedDir, { "acme:deploy.json": "{}" });
  await writeUnder(locations.agentsDir, {
    "pi-claude-marketplace-a.md": "generatedBy: pi-claude-marketplace\n",
  });
  await writeFile(locations.mcpAdapterJsonPath, '{"mcpServers":', "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(options.outcomes, [
    {
      kind: "invalid-block",
      scope: "project",
      basename: "mcp-adapter.json",
      reason: "unreadable",
      cause: new Error("MCP config mcp-adapter.json is not valid JSONC; it was left unchanged."),
    },
  ]);
});

test("AFILE-04: a sweep that rewrites mcp-adapter.json reports its notices and keeps the user's entry", async (t) => {
  // arrange
  const locations = await createScope(t, "adapter-notices");
  await seedPopulatedScope(locations);
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{\n  // user note\n  "mcpServers": {"srv":{"command":"srv","_piClaudeMarketplace":{"plugin":"p","marketplace":"mp"}},"mine":{"command":"mine"}}\n}\n',
    "utf8",
  );
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(options.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
  ]);
  assert.strictEqual(
    await readFile(locations.mcpAdapterJsonPath, "utf8"),
    '{\n  "mcpServers": {\n    "mine": {\n      "command": "mine"\n    }\n  }\n}\n',
  );
  assert.deepStrictEqual(options.outcomes, []);
});

/** The marked entry of plugin `gone` of `mp`, which no record names, beside the user's `mine`. */
const LEGACY_MCP_JSON =
  '{"mcpServers":{"gone":{"command":"gone","_piClaudeMarketplace":{"plugin":"gone","marketplace":"mp"}},"mine":{"command":"mine","args":["--port","1"]}}}\n';

const USER_MCP_JSON = { mcpServers: { mine: { command: "mine", args: ["--port", "1"] } } };

test("RST-05: removes the marked mcp.json entries and keeps the user's entry with its value", async (t) => {
  // arrange
  const locations = await createScope(t, "legacy-mcp");
  await seedPopulatedScope(locations);
  await writeFile(locations.mcpJsonPath, LEGACY_MCP_JSON, "utf8");
  await writeFile(locations.mcpAdapterJsonPath, ADAPTER_WITH_OWNED_ENTRY, "utf8");
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(await readJson(locations.mcpJsonPath), USER_MCP_JSON);
  assert.deepStrictEqual(await readJson(locations.mcpAdapterJsonPath), {
    mcpServers: { mine: { command: "mine" } },
  });
  assert.deepStrictEqual(options.outcomes, []);
});

test("RST-05 / D-NBC-05: an mcp.json that does not parse refuses the scope before the config write and changes no byte", async (t) => {
  // arrange
  const locations = await createScope(t, "legacy-mcp-unparseable");
  await seedScopeWithoutBaseConfig(locations);
  await writeFile(locations.mcpJsonPath, '{"mcpServers":', "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "mcp.json", reason: "unreadable" },
  ]);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.strictEqual(await pathExists(locations.baseConfigJsonPath), false);
});

test("RST-02 / RST-05: a scope with no extension root still loses its marked mcp.json entries", async (t) => {
  // arrange
  const locations = await createScope(t, "legacy-mcp-no-root");
  await mkdir(locations.scopeRoot, { recursive: true });
  await writeFile(locations.mcpJsonPath, LEGACY_MCP_JSON, "utf8");
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(EMPTY_VIEW));
  assert.deepStrictEqual(await readJson(locations.mcpJsonPath), USER_MCP_JSON);
  assert.strictEqual(await pathExists(locations.extensionRoot), false);
  assert.deepStrictEqual(options.outcomes, []);
});

test("RST-05: a scope with no extension root and an mcp.json that does not parse removes nothing", async (t) => {
  // arrange
  const locations = await createScope(t, "legacy-mcp-no-root-unparseable");
  await writeUnder(locations.agentsDir, { "pi-claude-marketplace-a.md": OWNED_AGENT });
  await writeFile(locations.mcpJsonPath, '{"mcpServers":', "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "mcp.json", reason: "unreadable" },
  ]);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
});

test("AFILE-04: a sweep that rewrites mcp.json reports that it dropped the comments", async (t) => {
  // arrange
  const locations = await createScope(t, "legacy-mcp-comments");
  await seedPopulatedScope(locations);
  await writeFile(
    locations.mcpJsonPath,
    '{\n  // user note\n  "mcpServers": {"gone":{"command":"gone","_piClaudeMarketplace":{"plugin":"gone","marketplace":"mp"}},"mine":{"command":"mine"}}\n}\n',
    "utf8",
  );
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual(options.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp.json" },
  ]);
  assert.deepStrictEqual(await readJson(locations.mcpJsonPath), {
    mcpServers: { mine: { command: "mine" } },
  });
});

test("D-NBC-05: an mcp.json that cannot be rewritten stops the sweep with one row and keeps state.json", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "legacy-mcp-stuck");
  await seedPopulatedScope(locations);
  await writeFile(locations.mcpJsonPath, LEGACY_MCP_JSON, "utf8");
  const stateBytes = await readFile(locations.stateJsonPath);
  await chmod(locations.scopeRoot, 0o555);
  t.after(() => chmod(locations.scopeRoot, 0o755).catch(() => undefined));
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);
  await chmod(locations.scopeRoot, 0o755);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "mcp.json", reason: "permission denied" },
  ]);
  assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), LEGACY_MCP_JSON);
  assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBytes);
});

test("RST-05: removes the recorded envelopes from the former saved directory and keeps the user's file", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "reset-sweep-former-workflows-");
  const locations = locationsFor("project", cwd);
  const formerDirectory = path.join(
    agentDir,
    "workflows",
    "projects",
    workflowProjectKey(cwd),
    "saved",
  );
  await seedPopulatedScope(
    locations,
    recordedState(path.dirname(locations.scopeRoot), { p: ["mp-p-hello"] }),
  );
  await writeUnder(formerDirectory, {
    "mp-p-hello.json": '{"name":"mp-p-hello"}\n',
    "mine.json": '{"name":"mine"}\n',
  });
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView({ p: ["mp-p-hello"] })));
  assert.deepStrictEqual(await treeOf(formerDirectory), {
    "mine.json": Buffer.from('{"name":"mine"}\n'),
  });
  assert.deepStrictEqual(options.outcomes, []);
});

const DISTINCT: ScopeRootsRelation = { kind: "distinct" };

async function reviewedOptions(locations: ScopedLocations, keepData = false) {
  const options = sweepOptions(locations, keepData);
  const reviews: SweepReview[] = [];
  await sweepScope(locations, {
    ...options,
    review: {
      kind: "preview",
      accept: (review) => {
        reviews.push(review);
      },
    },
  });
  const [expected] = reviews;
  assert.ok(expected);
  return {
    ...options,
    review: {
      kind: "confirm",
      expected,
      effects: new Set<SweepEffect>(),
      removedLinks: new Map<string, string>(),
    } as const,
  };
}

test("a user review includes disabled plugins and excludes former project envelopes", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "review-user-");
  const locations = locationsFor("user", cwd);
  await writeUnder(locations.extensionRoot, {
    "state.json": JSON.stringify({
      schemaVersion: 2,
      marketplaces: { mp: { source: "./mp", plugins: { p: { enabled: false } } } },
    }),
  });
  const reviews: SweepReview[] = [];

  // act
  await sweepScope(locations, {
    cwd,
    keepData: true,
    outcomes: [],
    mcpConfigNotices: [],
    review: {
      kind: "preview",
      accept: (review) => {
        reviews.push(review);
      },
    },
  });

  // assert
  assert.deepStrictEqual(reviews[0]?.summary, {
    writesBase: true,
    installed: [{ id: "p@mp", enabled: false }],
    marketplaces: ["mp"],
    plugins: [{ id: "p@mp", enabled: false }],
    generated: 0,
    data: 0,
    agents: 0,
    servers: 0,
    keptWorkflows: [],
    workflows: 0,
  });
  assert.deepStrictEqual(reviews[0]?.former, []);
});

test("confirmation writes the reviewed base, removes generated files and keeps the shared data", async (t) => {
  // arrange
  const locations = await createScope(t, "confirmed");
  await seedScopeWithoutBaseConfig(locations);
  const options = await reviewedOptions(locations);

  // act
  const result = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(options.review.expected.summary, {
    writesBase: true,
    installed: [{ id: "p@mp", enabled: true, version: "1.0.0" }],
    marketplaces: ["mp"],
    plugins: [{ id: "p@mp", enabled: true }],
    generated: 5,
    data: 1,
    agents: 0,
    servers: 0,
    keptWorkflows: [],
    workflows: 0,
  });
  assert.deepStrictEqual(options.outcomes, [CONFIG_WRITTEN]);
  assert.deepStrictEqual(result, sweptWith(recordedView()));
  assert.deepStrictEqual(options.review.effects, new Set(["base", "generated", "data", "state"]));
  assert.deepStrictEqual(await readJson(locations.baseConfigJsonPath), {
    schemaVersion: 1,
    marketplaces: { mp: { source: "./mp-src" } },
    plugins: { "p@mp": {} },
  });
  assert.deepStrictEqual(await treeOf(locations.dataRoot), {
    _shared: "directory",
    "_shared/claude-env-x.env": Buffer.from("X=1"),
  });
});

for (const change of ["generation", "version", "base", "local", "data", "agent"]) {
  test(`a changed ${change} under the lock stops Reset before it writes the base or deletes anything`, async (t) => {
    // arrange
    const locations = await createScope(t, "lock-" + change);
    await seedScopeWithoutBaseConfig(locations);
    const options = await reviewedOptions(locations);
    const before = await treeOf(locations.scopeRoot);
    let expected = before;
    const relate = async () => {
      if (change === "generation" || change === "version") {
        const state = await readFile(locations.stateJsonPath, "utf8");
        await writeFile(
          locations.stateJsonPath,
          change === "generation"
            ? state.replace(`"schemaVersion":${STATE_SCHEMA_VERSION}`, '"schemaVersion":3')
            : state.replace("1.0.0", "2.0.0"),
        );
      } else if (change === "base") {
        await writeFile(locations.baseConfigJsonPath, DECLARING_CONFIG);
      } else if (change === "local") {
        await writeFile(locations.localConfigJsonPath, "{");
      } else if (change === "data") {
        await writeUnder(locations.dataRoot, { "new/file": "new" });
      } else {
        await writeUnder(locations.agentsDir, { "pi-claude-marketplace-new.md": OWNED_AGENT });
      }

      const lock = path.relative(locations.scopeRoot, locations.stateLockFile);
      expected = Object.fromEntries(
        Object.entries(await treeOf(locations.scopeRoot)).filter(([name]) => name !== lock),
      );
      return DISTINCT;
    };

    // act
    const result = await sweepScope(locations, options, relate);

    // assert
    assert.strictEqual(result, undefined);
    assert.notDeepStrictEqual(expected, before);
    assert.deepStrictEqual(await treeOf(locations.scopeRoot), expected);
    assert.deepStrictEqual(options.review.effects, new Set());
    assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
      { kind: "invalid-block", scope: "project", basename: "state.json", reason: "unreadable" },
    ]);
  });
}

test("new data before the base write cancels reconstruction and the sweep", async (t) => {
  // arrange
  const locations = await createScope(t, "late-data");
  await seedScopeWithoutBaseConfig(locations);
  const options = await reviewedOptions(locations);
  const before = await treeOf(locations.scopeRoot);
  let checks = 0;
  const relate = async () => {
    checks += 1;
    if (checks === 2) {
      await writeUnder(locations.dataRoot, { added: "new" });
    }

    return DISTINCT;
  };

  // act
  const result = await sweepScope(locations, options, relate);

  // assert
  assert.strictEqual(result, undefined);
  assert.deepStrictEqual(options.review.effects, new Set());
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), {
    ...before,
    "pi-claude-marketplace/data/added": Buffer.from("new"),
  });
});

test("a base write failure leaves the approved records in place", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "write-denied");
  await seedScopeWithoutBaseConfig(locations);
  await chmod(locations.scopeRoot, 0o555);
  t.after(() => chmod(locations.scopeRoot, 0o755).catch(() => undefined));
  const options = await reviewedOptions(locations);
  const before = await treeOf(locations.scopeRoot);

  // act
  const result = await sweepScope(locations, options);
  await chmod(locations.scopeRoot, 0o755);

  // assert
  assert.strictEqual(result, undefined);
  assert.deepStrictEqual(options.review.effects, new Set());
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    {
      kind: "invalid-block",
      scope: "project",
      basename: "claude-plugins.json",
      reason: "permission denied",
    },
  ]);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
});

test("a workflow failure reports the earlier removals and leaves the record for retry", async (t) => {
  // arrange
  const locations = await createScope(t, "workflow-failure");
  const names = ["first", "missing", "stuck"];
  const state = await seedPopulatedScope(locations, recordedState(locations.cwd, { p: names }));
  await writeUnder(locations.workflowsSavedDir, { "first.json": "{}", "stuck.json/child": "keep" });
  const options = await reviewedOptions(locations);

  // act
  const result = await sweepScope(locations, options);

  // assert
  assert.strictEqual(result, undefined);
  assert.deepStrictEqual(options.review.effects, new Set(["workflow"]));
  assert.deepStrictEqual(await readJson(locations.stateJsonPath), state);
  assert.deepStrictEqual(await treeOf(locations.workflowsSavedDir), {
    "stuck.json": "directory",
    "stuck.json/child": Buffer.from("keep"),
  });
});

test("a review covers former envelopes and keeps the user's workflows and plugin data", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "review-former-");
  const locations = locationsFor("project", cwd);
  const former = path.join(agentDir, "workflows", "projects", workflowProjectKey(cwd), "saved");
  await seedPopulatedScope(locations, recordedState(cwd, { p: ["hello"] }));
  await writeUnder(former, { "hello.json": "{}", "mine.json": "user" });
  const data = await treeOf(locations.dataRoot);
  const options = await reviewedOptions(locations, true);

  // act
  const result = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(result, sweptWith(recordedView({ p: ["hello"] })));
  assert.deepStrictEqual(options.review.effects, new Set(["workflow", "generated", "state"]));
  assert.deepStrictEqual(await treeOf(former), { "mine.json": Buffer.from("user") });
  assert.deepStrictEqual(await treeOf(locations.dataRoot), data);
});

/** A relation stub that answers `relation` for `cwd` and distinct for any other folder. */
function relationFor(
  cwd: string,
  relation: ScopeRootsRelation,
): (asked: string) => Promise<ScopeRootsRelation> {
  return (asked) => Promise.resolve(asked === cwd ? relation : DISTINCT);
}

const ROOTS_CHANGED_ROW = {
  kind: "invalid-block",
  scope: "project",
  basename: "state.json",
  reason: "unreadable",
  cause: new Error(
    "the project and user scopes became one store while the reset ran, so nothing was changed",
  ),
} as const satisfies PerEntryOutcome;

test("ISO-05: a locked sweep whose scope roots became one folder refuses with one row and changes no byte", async (t) => {
  // arrange
  const locations = await createScope(t, "roots-shared-locked");
  await seedScopeWithoutBaseConfig(locations);
  await writeUnder(locations.agentsDir, { "pi-claude-marketplace-a.md": OWNED_AGENT });
  await writeFile(locations.mcpAdapterJsonPath, ADAPTER_WITH_OWNED_ENTRY, "utf8");
  const before = await treeOf(locations.scopeRoot);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(
    locations,
    options,
    relationFor(options.cwd, { kind: "shared" }),
  );

  // assert
  assert.deepStrictEqual(sweptState, { kind: "roots-changed" });
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(options.outcomes, [ROOTS_CHANGED_ROW]);
});

test("ISO-05: a locked sweep whose scope roots are two folders sweeps as before", async (t) => {
  // arrange
  const locations = await createScope(t, "roots-distinct-locked");
  await seedPopulatedScope(locations);
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options, relationFor(options.cwd, DISTINCT));

  // assert
  assert.deepStrictEqual(sweptState, sweptWith(recordedView()));
  assert.deepStrictEqual((await readdir(locations.extensionRoot)).sort(), ["data", "git-neutral"]);
  assert.deepStrictEqual(options.outcomes, []);
});

/** A scope with no extension root that holds a marked agent file and marked `mcp-adapter.json` and `mcp.json` entries. */
async function seedRootlessMarkedScope(t: TestContext, label: string): Promise<ScopedLocations> {
  const locations = await createScope(t, label);
  await writeUnder(locations.agentsDir, { "pi-claude-marketplace-a.md": OWNED_AGENT });
  await writeFile(locations.mcpAdapterJsonPath, ADAPTER_WITH_OWNED_ENTRY, "utf8");
  await writeFile(locations.mcpJsonPath, LEGACY_MCP_JSON, "utf8");
  return locations;
}

test("a rootless confirmation removes reviewed markers without creating a lock root", async (t) => {
  // arrange
  const locations = await seedRootlessMarkedScope(t, "confirm-rootless");
  const options = await reviewedOptions(locations);

  // act
  const result = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(result, sweptWith(EMPTY_VIEW));
  assert.deepStrictEqual(options.review.effects, new Set(["server", "agent"]));
  assert.strictEqual(await pathExists(locations.extensionRoot), false);
  assert.deepStrictEqual(await treeOf(locations.agentsDir), {});
  assert.deepStrictEqual(await readJson(locations.mcpJsonPath), USER_MCP_JSON);
  assert.deepStrictEqual(await readJson(locations.mcpAdapterJsonPath), {
    mcpServers: { mine: { command: "mine" } },
  });
});

for (const change of ["root", "adapter", "agent"]) {
  test(`a changed ${change} blocks rootless removal`, async (t) => {
    // arrange
    const locations = await seedRootlessMarkedScope(t, "rootless-" + change);
    const options = await reviewedOptions(locations);
    if (change === "root") {
      await mkdir(locations.extensionRoot);
    } else if (change === "adapter") {
      await writeFile(locations.mcpAdapterJsonPath, ADAPTER_WITH_OWNED_ENTRY.replace("srv", "new"));
    } else {
      await writeUnder(locations.agentsDir, { "pi-claude-marketplace-a.md": "personal" });
    }

    const before = await treeOf(locations.scopeRoot);

    // act
    const result = await sweepScope(locations, options);

    // assert
    assert.strictEqual(result, undefined);
    assert.deepStrictEqual(options.review.effects, new Set());
    assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  });
}

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "dangling link" },
] as const satisfies readonly ScopeRootsRelation[]) {
  test(`ISO-05 / RST-02: a scope with no extension root whose scope roots are ${relation.kind} refuses with one row and keeps its marked entries and agent files`, async (t) => {
    // arrange
    const locations = await seedRootlessMarkedScope(t, `roots-${relation.kind}-rootless`);
    const before = await treeOf(locations.scopeRoot);
    const options = sweepOptions(locations);

    // act
    const sweptState = await sweepScope(locations, options, relationFor(options.cwd, relation));

    // assert
    assert.deepStrictEqual(sweptState, { kind: "roots-changed" });
    assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
    assert.deepStrictEqual(options.outcomes, [ROOTS_CHANGED_ROW]);
  });
}

test("ISO-05: a sweep the recheck refused, retried once the scope roots are two folders, sweeps", async (t) => {
  // arrange
  const locations = await seedRootlessMarkedScope(t, "roots-retry");
  const refusedOptions = sweepOptions(locations);
  const refusedState = await sweepScope(
    locations,
    refusedOptions,
    relationFor(refusedOptions.cwd, { kind: "shared" }),
  );
  const options = sweepOptions(locations);

  // act
  const sweptState = await sweepScope(locations, options, relationFor(options.cwd, DISTINCT));

  // assert
  assert.deepStrictEqual(refusedState, { kind: "roots-changed" });
  assert.deepStrictEqual(sweptState, sweptWith(EMPTY_VIEW));
  assert.deepStrictEqual(await treeOf(locations.agentsDir), {});
  assert.deepStrictEqual(await readJson(locations.mcpJsonPath), USER_MCP_JSON);
  assert.deepStrictEqual(options.outcomes, []);
});

/** Answers that the workflow folders of the swept folder are one (D-SI-02). */
const sharedWorkflowDirs: typeof workflowDirsRelation = () => Promise.resolve({ kind: "shared" });

/** Seeds a scope whose plugin `p` records two workflows with files. */
async function seedTwoWorkflows(locations: ScopedLocations): Promise<void> {
  const cwd = path.dirname(locations.scopeRoot);
  await seedPopulatedScope(locations, recordedState(cwd, { p: ["p:deploy", "p:status"] }));
  await writeUnder(locations.workflowsSavedDir, {
    "p:deploy.json": "deploy",
    "p:status.json": "status",
  });
}

for (const { other, text, kept } of [
  {
    other: "claims one of the names in a record of an earlier release",
    text: `{ "marketplaces": { "old": { "source": "./old", "plugins": { "q": { "resources": { "workflows": ["p:status"] } } } } } }`,
    kept: ["p:status"],
  },
  {
    other: "names them only in a disabled record",
    text: `{ "marketplaces": { "old": { "source": "./old", "plugins": { "q": { "enabled": false, "resources": { "workflows": ["p:status"] } } } } } }`,
    kept: [],
  },
  { other: "has no state.json", text: undefined, kept: [] },
]) {
  test(`WISO-04: in one workflow folder, a user sweep keeps ${kept.length} of 2 workflows when the project scope ${other}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "reset-sweep-claims-");
    const locations = locationsFor("user", cwd);
    await seedTwoWorkflows(locations);
    if (text !== undefined) {
      await writeUnder(locationsFor("project", cwd).extensionRoot, { "state.json": text });
    }

    const options = { ...sweepOptions(locations), cwd, relateWorkflowDirs: sharedWorkflowDirs };

    // act
    const result = await sweepScope(locations, options);

    // assert
    assert.deepStrictEqual(result, sweptWith(recordedView({ p: ["p:deploy", "p:status"] }), kept));
    assert.deepStrictEqual(
      (await readdir(locations.workflowsSavedDir)).sort(),
      kept.map((name) => `${name}.json`),
    );
    assert.deepStrictEqual(options.outcomes, []);
  });
}

for (const { scope, other, again } of [
  { scope: "project", other: "user", again: "reset --scope user --keep-data" },
  { scope: "user", other: "project", again: "reset --scope project --keep-data" },
] as const) {
  test(`D-SI-02 / RST-06: in one workflow folder, a ${scope} sweep of an enabled workflow refuses with one row and changes no byte while the ${other} scope's state.json cannot be read`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "reset-sweep-claims-unreadable-");
    const locations = locationsFor(scope, cwd);
    await seedTwoWorkflows(locations);
    await rm(locations.baseConfigJsonPath);
    await writeUnder(locationsFor(other, cwd).extensionRoot, { "state.json": "{not json" });
    const before = await treeOf(locations.scopeRoot);
    const options = { ...sweepOptions(locations), cwd, relateWorkflowDirs: sharedWorkflowDirs };

    // act
    const result = await sweepScope(locations, options);

    // assert
    assert.strictEqual(result, undefined);
    assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
    assert.deepStrictEqual(options.outcomes, [
      {
        kind: "invalid-block",
        scope,
        basename: "state.json",
        reason: "unreadable",
        cause: new Error(
          `the state.json of the ${other} scope cannot be read, so it is not clear which workflows it installed, and this scope was not changed. Run /claude:plugin ${again}, which repairs it or says what stops it. Then reset this scope again.`,
        ),
      },
    ]);
  });
}

for (const { holding, seed } of [
  { holding: "no workflow", seed: (cwd: string) => recordedState(cwd) },
  {
    holding: "a disabled workflow only",
    seed: (cwd: string) => {
      const state = recordedState(cwd, { p: ["p:deploy"] });
      state.marketplaces.mp!.plugins.p!.enabled = false;
      return state;
    },
  },
]) {
  test(`D-SI-02: in one workflow folder, a user scope that holds ${holding} sweeps although the project scope's state.json cannot be read`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "reset-sweep-claims-unreadable-swept-");
    const locations = locationsFor("user", cwd);
    await seedPopulatedScope(locations, seed(cwd));
    await writeUnder(locationsFor("project", cwd).extensionRoot, { "state.json": "{not json" });
    const options = { ...sweepOptions(locations), cwd, relateWorkflowDirs: sharedWorkflowDirs };

    // act
    const result = await sweepScope(locations, options);

    // assert
    assert.strictEqual(result?.kind, "swept");
    assert.strictEqual(await pathExists(locations.stateJsonPath), false);
    assert.deepStrictEqual(options.outcomes, []);
  });
}

for (const { user, stateJson } of [
  { user: "is of an earlier release", stateJson: '{"schemaVersion":3,"marketplaces":{}}' },
  { user: "does not parse", stateJson: "{not json" },
]) {
  for (const { declares, removeConfig } of [
    { declares: "its config declares", removeConfig: false },
    { declares: "only its records name", removeConfig: true },
  ]) {
    test(`D-NBC-01: a project sweep of a plugin that ${declares} refuses with one row and changes no byte while the user scope's state.json ${user}`, async (t) => {
      // arrange
      const locations = await createScope(t, "user-unreadable");
      const cwd = path.dirname(locations.scopeRoot);
      await seedPopulatedScope(locations);
      if (removeConfig) {
        await rm(locations.baseConfigJsonPath);
      }

      await writeUnder(locationsFor("user", cwd).extensionRoot, { "state.json": stateJson });
      const before = await treeOf(locations.scopeRoot);
      const options = sweepOptions(locations);

      // act
      const result = await sweepScope(locations, options);

      // assert
      assert.strictEqual(result, undefined);
      assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
      assert.deepStrictEqual(options.outcomes, [
        {
          kind: "invalid-block",
          scope: "project",
          basename: "state.json",
          reason: "unreadable",
          cause: new Error(
            "the state.json of the user scope cannot be read, and a project reset needs the marketplaces it records, so this scope was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it. Then reset this scope again.",
          ),
        },
      ]);
    });
  }
}

test("D-NBC-01: a project scope that declares no plugin sweeps although the user scope's state.json cannot be read", async (t) => {
  // arrange
  const locations = await createScope(t, "user-unreadable-no-plugin");
  const cwd = path.dirname(locations.scopeRoot);
  await seedPopulatedScope(locations, recordedState(cwd, {}));
  await writeFile(
    locations.baseConfigJsonPath,
    '{"marketplaces":{"mp":{"source":"./mp-src"}}}\n',
    "utf8",
  );
  await writeUnder(locationsFor("user", cwd).extensionRoot, { "state.json": "{not json" });
  const options = sweepOptions(locations);

  // act
  const result = await sweepScope(locations, options);

  // assert
  assert.strictEqual(result?.kind, "swept");
  assert.deepStrictEqual(options.outcomes, []);
});

for (const { folders, relateWorkflowDirs, left } of [
  { folders: "two workflow folders", relateWorkflowDirs: undefined, left: [] },
  {
    folders: "one workflow folder",
    relateWorkflowDirs: sharedWorkflowDirs,
    left: ["p:deploy.json"],
  },
]) {
  test(`WISO-06 / RST-05: in ${folders}, a sweep leaves ${left.length} of 1 file at the name of a disabled record, and none in the former folder`, async (t) => {
    // arrange
    const { agentDir, cwd } = await createHermeticEnvironment(t, "reset-sweep-disabled-");
    const locations = locationsFor("project", cwd);
    const state = recordedState(cwd, { p: ["p:deploy"] });
    state.marketplaces.mp!.plugins.p!.enabled = false;
    await seedPopulatedScope(locations, state);
    await writeUnder(locations.workflowsSavedDir, { "p:deploy.json": "deploy" });
    const formerDirectory = path.join(
      agentDir,
      "workflows",
      "projects",
      workflowProjectKey(cwd),
      "saved",
    );
    await writeUnder(formerDirectory, { "p:deploy.json": "deploy", "mine.json": "mine" });
    const options = {
      ...sweepOptions(locations),
      ...(relateWorkflowDirs !== undefined && { relateWorkflowDirs }),
    };

    // act
    const result = await sweepScope(locations, options);

    // assert
    assert.strictEqual(result?.kind, "swept");
    assert.deepStrictEqual(await readdir(locations.workflowsSavedDir), left);
    assert.deepStrictEqual(await readdir(formerDirectory), ["mine.json"]);
    assert.deepStrictEqual(options.outcomes, []);
  });
}

test("WISO-04: in one workflow folder, a user sweep keeps the workflow the project scope claims", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "reset-sweep-user-claims-");
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  await seedTwoWorkflows(user);
  await writeUnder(project.extensionRoot, {
    "state.json": JSON.stringify(recordedState(cwd, { p: ["p:deploy"] })),
  });
  const options = { ...sweepOptions(user), cwd, relateWorkflowDirs: sharedWorkflowDirs };

  // act
  const result = await sweepScope(user, options);

  // assert
  assert.deepStrictEqual(
    result,
    sweptWith(recordedView({ p: ["p:deploy", "p:status"] }), ["p:deploy"]),
  );
  assert.deepStrictEqual(await readdir(user.workflowsSavedDir), ["p:deploy.json"]);
});

test("WISO-04: in two workflow folders, a user sweep removes its workflows although the project scope's state.json cannot be read", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "reset-sweep-claims-distinct-");
  const locations = locationsFor("user", cwd);
  await seedTwoWorkflows(locations);
  await writeUnder(locationsFor("project", cwd).extensionRoot, { "state.json": "{not json" });

  // act
  const result = await sweepScope(locations, { ...sweepOptions(locations), cwd });

  // assert
  assert.deepStrictEqual(result, sweptWith(recordedView({ p: ["p:deploy", "p:status"] })));
  assert.deepStrictEqual(await readdir(locations.workflowsSavedDir), []);
});

test("WISO-04 / ISO-05: a sweep whose scope roots became one folder refuses before it compares the workflow folders", async (t) => {
  // arrange
  const locations = await createScope(t, "claims-roots-changed");
  await seedTwoWorkflows(locations);
  const options = {
    ...sweepOptions(locations),
    relateWorkflowDirs: () => Promise.reject(new Error("the workflow folders were compared")),
  };

  // act
  const result = await sweepScope(locations, options, () => Promise.resolve({ kind: "shared" }));

  // assert
  assert.deepStrictEqual(result, { kind: "roots-changed" });
  assert.deepStrictEqual(options.outcomes, [ROOTS_CHANGED_ROW]);
});
