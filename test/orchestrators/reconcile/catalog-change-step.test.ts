import assert from "node:assert/strict";
import { chmod, mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { defaultPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import {
  type CatalogChangeStepOptions,
  installsAfterAdds,
  settleCatalogChanges,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts";
import { emptyReconcilePlan } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { InvalidGitHubBaseUrlError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { seedCatalogScope } from "../plugin/install-flow-fixture.ts";
import { pluginRecord } from "../scope-state-seeds.ts";

import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";

function options(cwd: string) {
  return {
    cwd,
    ctx: createNotificationBoundary(0).ctx,
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    transportContext: defaultPluginTransportContext(),
  };
}

const plan = emptyReconcilePlan("project");
const change = {
  marketplace: "mp",
  from: "gone",
  installed: false,
  key: "gone@mp",
  reasons: ["removed from marketplace"],
} as const;

for (const read of [
  { plan: undefined, invalidOutcomes: [] },
  { plan, invalidOutcomes: [] },
  {
    plan,
    catalogChanges: [{ marketplace: "mp", from: "gone", installed: true, reasons: [] }],
    invalidOutcomes: [],
  },
]) {
  test(`no config edits with ${read.plan === undefined ? "no plan" : "catalogChanges" in read ? "only an uninstall" : "no changes"}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "settle-");
    const outcomes: PerEntryOutcome[] = [];

    // act
    const settled = await settleCatalogChanges(
      { loadState },
      options(cwd),
      "project",
      read,
      outcomes,
    );

    // assert
    assert.equal(settled, read);
    assert.deepEqual(outcomes, []);
  });
}

test("a key-only outcome follows the write and carries the catalog cause", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "settle-");
  const loc = locationsFor("project", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  await writeFile(
    loc.baseConfigJsonPath,
    JSON.stringify({ schemaVersion: 1, plugins: { "gone@mp": {} } }),
  );
  const cause = new Error("policy");
  const changes = [change, { ...change, from: "old", key: "old@mp", cause }];
  const read = {
    plan: { ...plan, keysToChange: changes },
    catalogChanges: changes,
    invalidOutcomes: [],
  };
  const outcomes: PerEntryOutcome[] = [];

  // act
  const settled = await settleCatalogChanges(
    { loadState },
    options(cwd),
    "project",
    read,
    outcomes,
  );

  // assert
  assert.equal(settled, read);
  assert.deepEqual(JSON.parse(await readFile(loc.baseConfigJsonPath, "utf8")), {
    schemaVersion: 1,
    plugins: {},
  });
  const row = {
    kind: "plugin-key-changed",
    scope: "project",
    marketplace: "mp",
    plugin: "gone",
    reasons: ["removed from marketplace"],
  };
  assert.deepEqual(outcomes, [row, { ...row, plugin: "old", cause }]);
});

test("a file that became invalid stops the scope before the plan runs", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "settle-");
  const loc = locationsFor("project", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  await writeFile(loc.baseConfigJsonPath, "{");
  const outcomes: PerEntryOutcome[] = [];

  // act
  const settled = await settleCatalogChanges(
    { loadState },
    options(cwd),
    "project",
    { plan, catalogChanges: [change], invalidOutcomes: [] },
    outcomes,
  );

  // assert
  assert.equal(settled.plan, undefined);
  assert.equal(outcomes.length, 1);
  assert.partialDeepStrictEqual(outcomes, [
    { kind: "invalid-block", basename: "claude-plugins.json", scope: "project" },
  ]);
});

const replacement = {
  scope: "project",
  marketplace: "mp",
  plugin: "next",
  configSource: "base",
  replaces: "gone",
} as const;
const proposed = {
  plan: { ...plan, pluginsToInstall: [replacement] },
  invalidOutcomes: [],
  catalogChanges: [change],
};

test("a refused preview and failed second read each report once and stop the scope", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "refused-");
  const loc = locationsFor("project", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  await writeFile(loc.baseConfigJsonPath, JSON.stringify({ plugins: { "gone@mp": {} } }));
  const outcomes: PerEntryOutcome[] = [];
  const reader = {
    loadState: () => Promise.reject(new Error("unreadable")),
  };

  // act
  const result = await settleCatalogChanges(
    reader,
    { ...options(cwd), review: { scopes: new Map(), onReviewNeeded: () => {} } },
    "project",
    { plan: proposed.plan, invalidOutcomes: [] },
    outcomes,
  );

  // assert
  assert.equal(result.plan, undefined);
  assert.equal(outcomes.length, 2);
  assert.equal(outcomes[0]?.kind, "plugin-install-failed");
  assert.equal(
    await readFile(loc.baseConfigJsonPath, "utf8"),
    JSON.stringify({ plugins: { "gone@mp": {} } }),
  );
});

for (const missing of [true, false]) {
  test(`a replacement with a ${missing ? "missing" : "satisfied"} dependency graph`, async (t) => {
    // arrange
    const env = await createHermeticEnvironment(t, "catalog-preview-");
    const { cwd } = await seedCatalogScope(env.cwd, {
      next: { version: "1.0.0", dependencies: missing ? ["absent"] : [] },
    });
    const loc = locationsFor("project", cwd);
    const bytes = JSON.stringify({
      marketplaces: { mp: { source: "./mp-src" } },
      plugins: { "gone@mp": {} },
    });
    await writeFile(loc.baseConfigJsonPath, bytes);
    const outcomes: PerEntryOutcome[] = [];
    const opts = {
      ...options(cwd),
      cloneCandidates: new Set<string>(),
      previewTransports: new Map<string, ReturnType<typeof defaultPluginTransportContext>>(),
      readWorkflowClaims: () =>
        Promise.resolve({ kind: "read" as const, names: new Set<string>() }),
    };
    // act
    await settleCatalogChanges(
      { loadState },
      opts,
      "project",
      {
        ...proposed,
        catalogChanges: [{ ...change, installed: true, to: "next", newKey: "next@mp" }],
      },
      outcomes,
    );
    // assert
    assert.equal(opts.previewTransports.has("next@mp"), !missing);
    const after = await readFile(loc.baseConfigJsonPath, "utf8");
    if (missing) {
      assert.equal(after, bytes);
      assert.equal(outcomes[0]?.kind, "plugin-install-failed");
    } else {
      assert.deepEqual((JSON.parse(after) as { plugins: unknown }).plugins, { "next@mp": {} });
      assert.deepEqual(outcomes, []);
    }
  });
}

test("an invalid GitHub base ends the replacement check", async (t) => {
  const { cwd } = await createHermeticEnvironment(t, "rename-base-");
  const error = new InvalidGitHubBaseUrlError("GITHUB_BASE_URL", "scheme");
  await assert.rejects(
    settleCatalogChanges(
      { loadState: () => Promise.reject(error) },
      options(cwd),
      "project",
      proposed,
      [],
    ),
    error,
  );
});

const firstInstall = {
  scope: "project",
  marketplace: "mp",
  plugin: "gone",
  configSource: "base",
} as const;
const adding = {
  ...plan,
  pluginsToInstall: [firstInstall],
  marketplacesToAdd: [
    { scope: "project", marketplace: "mp", source: "./mp-src", configSource: "base" },
  ],
} as const;

test("without a marketplace add the original installs need no read", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "no-add-");
  const original = { ...adding, marketplacesToAdd: [] };
  const outcomes: PerEntryOutcome[] = [];

  // act
  const installs = await installsAfterAdds(
    { loadState: () => assert.fail("unexpected read") },
    options(cwd),
    original,
    outcomes,
  );

  // assert
  assert.equal(installs, original.pluginsToInstall);
  assert.deepEqual(outcomes, []);
});

for (const fail of [true, false]) {
  test(
    fail ? "a failed read stops the scope" : "a missing marketplace keeps the first installs",
    async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "missing-market-");
      const loc = locationsFor("project", cwd);
      await mkdir(loc.extensionRoot, { recursive: true });
      await writeFile(
        loc.baseConfigJsonPath,
        JSON.stringify({
          marketplaces: { mp: { source: "./mp-src" } },
          plugins: { "gone@mp": {} },
        }),
      );
      const reader = { loadState: fail ? () => Promise.reject(new Error("bad state")) : loadState };
      const outcomes: PerEntryOutcome[] = [];

      // act
      const installs = await installsAfterAdds(reader, options(cwd), adding, outcomes);

      // assert
      assert.equal(installs, fail ? undefined : adding.pluginsToInstall);
      assert.deepEqual(
        outcomes.map((row) => row.kind),
        fail ? ["invalid-block"] : [],
      );
    },
  );
}

test("a config that became invalid after the add cancels every install", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "invalid-after-add-");
  const loc = locationsFor("project", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  await writeFile(loc.baseConfigJsonPath, "{");
  const outcomes: PerEntryOutcome[] = [];

  // act
  const installs = await installsAfterAdds({ loadState }, options(cwd), adding, outcomes);

  // assert
  assert.equal(installs, undefined);
  assert.deepEqual(
    outcomes.map((row) => row.kind),
    ["invalid-block"],
  );
});

for (const mode of ["on", "off", "unwritable", "installed"]) {
  test(`the second read handles a rename and both removals with the destination scope ${mode}`, async (t) => {
    // arrange
    const env = await createHermeticEnvironment(t, "after-add-");
    const { cwd, marketplaceRoot } = await seedCatalogScope(env.cwd, {
      next: { version: "1.0.0" },
      gone: { version: "1.0.0" },
    });
    const loc = locationsFor("project", cwd);
    await writeFile(
      path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [{ name: "next", source: "./plugins/next" }],
        renames: { gone: "next", removed: null },
        forceRemoveDeletedPlugins: true,
      }),
    );
    const entry = { enabled: mode !== "off" };
    const bytes = JSON.stringify({
      marketplaces: { mp: { source: "./mp-src" } },
      plugins: { "gone@mp": entry, "removed@mp": {}, "dropped@mp": {} },
    });
    await writeFile(loc.baseConfigJsonPath, bytes);
    if (mode === "installed") {
      const state = await loadState(loc.extensionRoot);
      const mp = state.marketplaces.mp;
      assert.ok(mp);
      await saveState(loc.extensionRoot, {
        ...state,
        marketplaces: {
          mp: {
            ...mp,
            plugins: { gone: pluginRecord(path.join(marketplaceRoot, "plugins", "gone"), true) },
          },
        },
      });
    }

    if (mode === "unwritable") {
      await chmod(loc.scopeRoot, 0o555);
    }

    const outcomes: PerEntryOutcome[] = [];
    const opts = { ...options(cwd), sweptPlugins: new Set(["dropped@mp"]) };
    const prior = { ...replacement, plugin: "prior", disabledKey: "prior@mp" } as const;
    const original = { ...adding, pluginsToInstall: [firstInstall, prior] };

    // act
    const installs = await installsAfterAdds({ loadState }, opts, original, outcomes).finally(
      async () => {
        if (mode === "unwritable") {
          await chmod(loc.scopeRoot, 0o755);
        }
      },
    );

    // assert
    const after = await readFile(loc.baseConfigJsonPath, "utf8");
    if (mode === "unwritable") {
      assert.equal(after, bytes);
      assert.equal(installs, undefined);
      assert.partialDeepStrictEqual(outcomes, [
        { kind: "invalid-block", basename: "claude-plugins.json" },
      ]);
      return;
    }

    assert.deepEqual(
      installs,
      mode === "on" ? [prior, { ...firstInstall, plugin: "next" }] : [prior],
    );
    assert.deepEqual((JSON.parse(after) as { plugins: unknown }).plugins, {
      [mode === "installed" ? "gone@mp" : "next@mp"]: entry,
    });
    assert.deepEqual(
      outcomes.map((row) => (row.kind === "plugin-key-changed" ? row.plugin : row.kind)),
      mode === "installed" ? ["removed", "dropped"] : ["gone", "removed", "dropped"],
    );
  });
}

test("a plan that needs another review stops before catalog writes", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "catalog-review-");
  const opts: CatalogChangeStepOptions = options(cwd);
  const outcomes: PerEntryOutcome[] = [];
  const read = { plan: undefined, invalidOutcomes: [], reviewNeeded: true } as const;

  // act
  const result = await settleCatalogChanges({ loadState }, opts, "project", read, outcomes);

  // assert
  assert.equal(result, read);
  assert.equal(opts.reviewNeeded, "project");
  assert.deepEqual(outcomes, []);
});
