// Owner suite for orchestrators/reset/sweep.ts.
//
// RST-02 / RST-04 / RST-08 / D-NBC-05: each case seeds a project scope under
// a hermetic Pi home and sweeps it. The refusal cases compare every byte of
// the scope root before and after the sweep.

import assert from "node:assert/strict";
import { chmod, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { sweepScope } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { pathExists } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { pluginRecord } from "../scope-state-seeds.ts";
import { whileStateLockHeld } from "../state-lock.ts";

import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type Tree = Readonly<Record<string, Buffer | "directory">>;

async function createScope(t: TestContext, label: string): Promise<ScopedLocations> {
  const { cwd } = await createHermeticEnvironment(t, `reset-sweep-${label}-`);
  return locationsFor("project", cwd);
}

function recordedState(cwd: string): ExtensionState {
  return {
    schemaVersion: 3,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource("./mp-src"),
        addedFromCwd: cwd,
        manifestPath: path.join(cwd, "mp-src", ".claude-plugin", "marketplace.json"),
        marketplaceRoot: path.join(cwd, "mp-src"),
        plugins: { p: pluginRecord(path.join(cwd, "mp-src", "p"), true) },
      },
    },
  };
}

async function writeUnder(root: string, files: Readonly<Record<string, string>>): Promise<void> {
  for (const [relative, text] of Object.entries(files)) {
    const target = path.join(root, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, text, "utf8");
  }
}

/** A recorded scope with one file in each child the sweep removes or keeps. */
async function seedPopulatedScope(locations: ScopedLocations): Promise<ExtensionState> {
  const state = recordedState(path.dirname(locations.scopeRoot));
  await writeUnder(locations.extensionRoot, {
    "state.json": JSON.stringify(state),
    "sources/mp/marketplace.txt": "clone",
    "plugin-clones/k/plugin.txt": "clone",
    "resources/skills/s/SKILL.md": "skill",
    "cache/plugins/mp.json": "{}",
    "agents-index.json": "{}",
    "data/mp/p/f": "plugin data",
    "data/_shared/claude-env-x.env": "X=1",
  });
  await mkdir(path.join(locations.extensionRoot, "git-neutral"));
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

function sweepOptions(keepData = false): {
  readonly keepData: boolean;
  readonly outcomes: PerEntryOutcome[];
  readonly mcpConfigNotices: McpConfigNotice[];
} {
  return { keepData, outcomes: [], mcpConfigNotices: [] };
}

/** A row without its cause, whose text quotes a runtime message. */
function rowsWithoutCause(outcomes: readonly PerEntryOutcome[]): readonly object[] {
  return outcomes.map((outcome) => {
    const { cause: _cause, ...row } = outcome as PerEntryOutcome & { readonly cause?: Error };
    return row;
  });
}

test("RST-02: clears the extension root, keeps the neutral directory and the shared data, and returns the swept state", async (t) => {
  // arrange
  const locations = await createScope(t, "populated");
  const expectedState = await seedPopulatedScope(locations);
  const options = sweepOptions();

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, expectedState);
  assert.deepStrictEqual(await treeOf(locations.extensionRoot), {
    data: "directory",
    "data/_shared": "directory",
    "data/_shared/claude-env-x.env": Buffer.from("X=1"),
    "git-neutral": "directory",
  });
  assert.deepStrictEqual(options.outcomes, []);
});

test("RST-04: keepData keeps every byte of the data tree, the data of a plugin no record names included", async (t) => {
  // arrange
  const locations = await createScope(t, "keep-data");
  const expectedState = await seedPopulatedScope(locations);
  await writeUnder(locations.dataRoot, { "orphan/q/g": "orphan data" });
  const expectedData = await treeOf(locations.dataRoot);
  const options = sweepOptions(true);

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, expectedState);
  assert.deepStrictEqual(await treeOf(locations.dataRoot), expectedData);
  assert.deepStrictEqual((await readdir(locations.extensionRoot)).sort(), ["data", "git-neutral"]);
  assert.deepStrictEqual(options.outcomes, []);
});

test("RST-08: a held lock refuses the scope with one lock-held row and changes no byte", async (t) => {
  // arrange
  const locations = await createScope(t, "lock-held");
  await seedPopulatedScope(locations);
  const options = sweepOptions();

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
  const options = sweepOptions();

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.strictEqual(sweptState, undefined);
  assert.deepStrictEqual(await treeOf(locations.scopeRoot), before);
  assert.deepStrictEqual(rowsWithoutCause(options.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "state.json", reason: "unparseable" },
  ]);
});

test("a scope with no extension root returns an empty state and creates no root", async (t) => {
  // arrange
  const locations = await createScope(t, "empty");
  const options = sweepOptions();

  // act
  const sweptState = await sweepScope(locations, options);

  // assert
  assert.deepStrictEqual(sweptState, { schemaVersion: 3, marketplaces: {} });
  assert.strictEqual(await pathExists(locations.extensionRoot), false);
  assert.deepStrictEqual(options.outcomes, []);
});

test("D-NBC-05: a failed removal stops the sweep with one row and keeps state.json, and the next sweep completes", async (t) => {
  // arrange
  assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
  const locations = await createScope(t, "partial");
  const expectedState = await seedPopulatedScope(locations);
  const stateBytes = await readFile(locations.stateJsonPath);
  const sourcesDir = path.join(locations.extensionRoot, "sources");
  await chmod(sourcesDir, 0o555);
  t.after(() => chmod(sourcesDir, 0o755).catch(() => undefined));
  const firstOptions = sweepOptions();

  // act
  const stoppedState = await sweepScope(locations, firstOptions);
  const stateBytesAfterStop = await readFile(locations.stateJsonPath);
  await chmod(sourcesDir, 0o755);
  const secondOptions = sweepOptions();
  const sweptState = await sweepScope(locations, secondOptions);

  // assert
  assert.strictEqual(stoppedState, undefined);
  assert.deepStrictEqual(rowsWithoutCause(firstOptions.outcomes), [
    { kind: "invalid-block", scope: "project", basename: "sources", reason: "permission denied" },
  ]);
  assert.deepStrictEqual(stateBytesAfterStop, stateBytes);
  assert.deepStrictEqual(sweptState, expectedState);
  assert.deepStrictEqual(secondOptions.outcomes, []);
  assert.deepStrictEqual((await readdir(locations.extensionRoot)).sort(), ["data", "git-neutral"]);
});
