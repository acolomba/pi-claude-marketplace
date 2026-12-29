import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import lockfile from "proper-lockfile";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  planCatalogChanges,
  applyCatalogChanges,
  writeCatalogChanges,
  withCatalogChanges,
  type CatalogChange,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts";
import { emptyReconcilePlan } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import {
  loadMergedScopeConfig,
  mergeScopeConfigs,
} from "../../../extensions/pi-claude-marketplace/persistence/config-merge.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  STATE_SCHEMA_VERSION,
  type ExtensionState,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

const plan = emptyReconcilePlan("project");
const removal: CatalogChange = {
  marketplace: "mp",
  from: "gone",
  key: "gone@mp",
  installed: true,
  reasons: ["removed from marketplace"],
};

async function setup(t: TestContext, fields: object = {}, holder?: boolean) {
  const { cwd } = await createHermeticEnvironment(t, "catalog-changes-");
  const locations = locationsFor("project", cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  const manifestPath = path.join(cwd, "marketplace.json");
  const manifest = JSON.stringify({
    name: "mp",
    owner: { name: "owner" },
    plugins: [],
    renames: { gone: null },
    ...fields,
  });
  await writeFile(manifestPath, manifest);
  const plugins: Record<string, ExtensionState["marketplaces"][string]["plugins"][string]> = {};
  for (const name of holder === undefined ? ["gone"] : ["gone", "app"]) {
    const resolvedSource = path.join(cwd, name);
    await mkdir(path.join(resolvedSource, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(resolvedSource, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name, dependencies: name === "app" ? ["gone"] : [] }),
    );
    plugins[name] = {
      version: "1.0.0",
      resolvedSource,
      enabled: name === "gone" || holder === true,
      provenance: "dependency",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], agents: [], hooks: [], mcpServers: [], workflows: [], prompts: [] },
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: false,
      userConfig: null,
      compatibilityBasis: "neutral",
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
  }

  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource(cwd),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: cwd,
        plugins,
        lastSuccessfulManifest: manifest,
      },
    },
  } satisfies ExtensionState;
  const merged = mergeScopeConfigs(
    { marketplaces: { mp: { source: cwd } }, plugins: { "gone@mp": {} } },
    {},
  );
  return { locations, state, merged, plan };
}

test("a configured dependency follows a chain to null, while another marketplace keeps its key", async (t) => {
  // arrange
  const scope = await setup(t, { renames: { gone: "old", old: null, other: null } });
  const mp = scope.state.marketplaces.mp;
  const state = {
    ...scope.state,
    marketplaces: {
      mp,
      second: {
        ...mp,
        name: "second",
        source: pathSource("/second"),
        manifestPath: path.join(mp.marketplaceRoot, "second.json"),
        plugins: {},
      },
    },
  };
  await writeFile(
    state.marketplaces.second.manifestPath,
    JSON.stringify({ name: "second", owner: { name: "owner" }, plugins: [] }),
  );
  const merged = mergeScopeConfigs(
    {
      marketplaces: { alias: { source: mp.marketplaceRoot }, second: { source: "/second" } },
      plugins: {
        "gone@alias": {},
        "other@alias": {},
        "other@second": {},
        bad: {},
        "gone@unknown": {},
      },
    },
    {},
  );

  // act
  const changes = await planCatalogChanges({ ...scope, state, merged });
  const changed = withCatalogChanges(plan, changes, scope);

  // assert
  const keyOnly = { ...removal, key: "other@alias", from: "other", installed: false };
  assert.deepEqual(changes, [{ ...removal, key: "gone@alias" }, keyOnly]);
  assert.deepEqual(changed, {
    ...plan,
    keysToChange: [keyOnly],
    pluginsToUninstall: [
      {
        scope: "project",
        marketplace: "mp",
        plugin: "gone",
        keepData: true,
        reasons: ["removed from marketplace"],
      },
    ],
  });
});

for (const enabled of [true, false]) {
  test(`a holder with enabled=${enabled} ${enabled ? "protects" : "releases"} its dependency`, async (t) => {
    // arrange
    const scope = await setup(t, {}, enabled);

    // act
    const changes = await planCatalogChanges(scope);

    // assert
    assert.deepEqual(
      changes,
      enabled
        ? [
            {
              marketplace: "mp",
              from: "gone",
              installed: true,
              reasons: ["removed from marketplace"],
              neededBy: "app@mp",
            },
          ]
        : [removal],
    );
    assert.equal(
      withCatalogChanges(plan, changes, scope).pluginsToUninstall.length,
      enabled ? 0 : 1,
    );
  });
}

test("an unreadable installed copy prevents a declared removal but leaves ordinary uninstalls alone", async (t) => {
  // arrange
  const scope = await setup(t);
  await writeFile(
    path.join(scope.state.marketplaces.mp.marketplaceRoot, "gone", ".claude-plugin", "plugin.json"),
    "{",
  );
  const merged = mergeScopeConfigs({}, {});
  const op = { scope: "project", marketplace: "mp", plugin: "gone" } as const;

  // act
  const protectedChanges = await planCatalogChanges(scope);
  const changes = await planCatalogChanges({
    ...scope,
    merged,
    plan: { ...plan, pluginsToUninstall: [op] },
  });

  // assert
  assert.deepEqual(protectedChanges, []);
  assert.deepEqual(changes, [
    { marketplace: "mp", from: "gone", installed: true, reasons: ["removed from marketplace"] },
  ]);
  assert.deepEqual(
    withCatalogChanges({ ...plan, pluginsToUninstall: [op] }, changes, { ...scope, merged })
      .pluginsToUninstall,
    [{ ...op, keepData: true, reasons: ["removed from marketplace"] }],
  );
});

test("a new or mismatched source cannot use the recorded catalog", async (t) => {
  // arrange
  const scope = await setup(t);
  const addition = {
    scope: "project",
    marketplace: "mp",
    source: "new",
    configSource: "base",
  } as const;
  const mismatch = {
    scope: "project",
    marketplace: "mp",
    cause: "source-mismatch",
    declaredSource: "new",
    recordedSource: "old",
  } as const;

  // act
  const added = await planCatalogChanges({
    ...scope,
    plan: { ...plan, marketplacesToAdd: [addition] },
  });
  const mismatched = await planCatalogChanges({
    ...scope,
    plan: { ...plan, sourceMismatches: [mismatch] },
  });

  // assert
  assert.deepEqual(added, []);
  assert.deepEqual(mismatched, []);
});

for (const name of ["claude-plugins-v2", "unreadable"]) {
  test(`the ${name} catalog cannot remove a plugin`, async (t) => {
    // arrange
    const scope = await setup(t, { name });
    if (name === "unreadable") {
      await writeFile(scope.state.marketplaces.mp.manifestPath, "{");
    }

    // act
    const changes = await planCatalogChanges(scope);

    // assert
    assert.deepEqual(changes, []);
    assert.equal(withCatalogChanges(plan, changes, scope), plan);
  });
}

for (const layer of ["base", "local", "both"]) {
  test(`preview and write remove the key from ${layer} and preserve other fields`, async (t) => {
    // arrange
    const { locations } = await setup(t);
    const untouched = '{"schemaVersion":1, "other":true}';
    const bytes = JSON.stringify({
      schemaVersion: 1,
      other: true,
      plugins: { "gone@mp": { enabled: false }, "keep@mp": { enabled: true } },
    });
    await writeFile(locations.baseConfigJsonPath, layer === "local" ? untouched : bytes);
    await writeFile(locations.localConfigJsonPath, layer === "base" ? untouched : bytes);
    const config = await loadMergedScopeConfig(locations);

    // act
    const preview = applyCatalogChanges(config, [removal]);
    const failure = await writeCatalogChanges(locations, [removal]);

    // assert
    assert.deepEqual(Object.keys(preview.plugins), ["keep@mp"]);
    assert.equal(failure, undefined);
    for (const [file, skip] of [
      [locations.baseConfigJsonPath, layer === "local"],
      [locations.localConfigJsonPath, layer === "base"],
    ] as const) {
      const written = await readFile(file, "utf8");
      if (skip) {
        assert.equal(written, untouched);
      } else {
        assert.deepEqual(JSON.parse(written), {
          schemaVersion: 1,
          other: true,
          plugins: { "keep@mp": { enabled: true } },
        });
      }
    }
  });
}

test("a concurrent edit that already removed the key keeps its bytes", async (t) => {
  // arrange
  const { locations } = await setup(t);
  const bytes = '{"schemaVersion":1, "plugins":{}}';
  await writeFile(locations.baseConfigJsonPath, bytes);

  // act
  const failure = await writeCatalogChanges(locations, [removal]);

  // assert
  assert.equal(failure, undefined);
  assert.equal(await readFile(locations.baseConfigJsonPath, "utf8"), bytes);
});

test("a busy lock stops a write but a change without a key needs no lock", async (t) => {
  // arrange
  const { locations } = await setup(t);
  const release = await lockfile.lock(locations.extensionRoot, {
    lockfilePath: path.join(locations.extensionRoot, ".state-lock"),
    realpath: false,
  });
  t.after(() => release());

  // act
  const failure = await writeCatalogChanges(locations, [removal]);
  const noWrite = await writeCatalogChanges(locations, [
    { from: "gone", marketplace: "mp", installed: true, reasons: [] },
  ]);

  // assert
  assert.equal(failure?.basename, "state.json");
  assert.equal(noWrite, undefined);
});

test("an invalid local file stays intact and the failure names it", async (t) => {
  // arrange
  const { locations } = await setup(t);
  await writeFile(locations.localConfigJsonPath, "{");

  // act
  const failure = await writeCatalogChanges(locations, [removal]);

  // assert
  assert.equal(failure?.basename, "claude-plugins.local.json");
  assert.equal(await readFile(locations.localConfigJsonPath, "utf8"), "{");
});

test("a removal carries the stated cause and drops the only base key", async (t) => {
  // arrange
  const { locations, state } = await setup(t);
  await writeFile(
    locations.baseConfigJsonPath,
    JSON.stringify({ schemaVersion: 1, plugins: { "gone@mp": {} } }),
  );
  const config = await loadMergedScopeConfig(locations);
  const cause = new Error("catalog policy");

  // act
  const preview = applyCatalogChanges(config, [removal]);
  const changed = withCatalogChanges(plan, [{ ...removal, cause }], { merged: preview, state });

  // assert
  assert.deepEqual(preview.plugins, {});
  assert.equal(changed.pluginsToUninstall[0]?.cause, cause);
});

const forcePolicy = { renames: {}, forceRemoveDeletedPlugins: true };

test("the flag removes an installed plugin and explains the policy", async (t) => {
  // arrange
  const scope = await setup(t, forcePolicy);
  const cause = new Error(
    'the marketplace "mp" sets "forceRemoveDeletedPlugins" and no longer lists the plugin',
  );

  // act
  const changes = await planCatalogChanges(scope);

  // assert
  assert.deepEqual(changes, [{ ...removal, cause }]);
  assert.deepEqual(withCatalogChanges(plan, changes, scope).pluginsToUninstall, [
    {
      marketplace: "mp",
      scope: "project",
      plugin: "gone",
      keepData: true,
      reasons: ["removed from marketplace"],
      cause,
    },
  ]);
});

for (const [condition, fields] of [
  ["an entry without a name", { plugins: [{ source: "./gone" }] }],
  ["a listed entry with an invalid source", { plugins: [{ name: "gone", source: 7 }] }],
  ["an unresolved rename", { renames: { gone: "missing" } }],
] as const) {
  test(`the flag respects ${condition}`, async (t) => {
    // arrange
    const scope = await setup(t, { ...forcePolicy, ...fields });

    // act
    const changes = await planCatalogChanges(scope);

    // assert
    assert.deepEqual(changes, []);
  });
}

test("the flag leaves a misspelled key and an undeclared dependency alone", async (t) => {
  // arrange
  const scope = await setup(t, forcePolicy);
  const merged = mergeScopeConfigs(
    {
      marketplaces: { mp: { source: scope.state.marketplaces.mp.marketplaceRoot } },
      plugins: { "gonne@mp": {} },
    },
    {},
  );

  // act
  const changes = await planCatalogChanges({ ...scope, merged });

  // assert
  assert.deepEqual(changes, []);
});

test("the flag explains an ordinary uninstall and preserves the data folder", async (t) => {
  // arrange
  const scope = await setup(t, forcePolicy);
  const written = {
    ...plan,
    pluginsToUninstall: [{ marketplace: "mp", scope: "project", plugin: "gone" }],
  } as const;

  // act
  const changes = await planCatalogChanges({
    ...scope,
    merged: mergeScopeConfigs({}, {}),
    plan: written,
  });

  // assert
  assert.deepEqual(withCatalogChanges(written, changes, scope).pluginsToUninstall, [
    {
      marketplace: "mp",
      scope: "project",
      plugin: "gone",
      keepData: true,
      reasons: ["removed from marketplace"],
      cause: new Error(
        'the marketplace "mp" sets "forceRemoveDeletedPlugins" and no longer lists the plugin',
      ),
    },
  ]);
});

test("a listed successor takes the old key and previews the installed plugin's replacement", async (t) => {
  // arrange
  const scope = await setup(t, {
    plugins: [{ name: "next", source: "./next" }],
    renames: { gone: "next" },
  });

  // act
  const changes = await planCatalogChanges(scope);

  // assert
  assert.equal(changes[0]?.reasons[0], "renamed");
});

const successor = { plugins: [{ name: "next", source: "./next" }], renames: { gone: "next" } };
const nextInstall = {
  scope: "project",
  marketplace: "mp",
  plugin: "next",
  configSource: "base",
} as const;

test("a refused successor preserves its alias key and cancels only the proposed pair", async (t) => {
  // arrange
  const scope = await setup(t, successor);
  const merged = mergeScopeConfigs(
    {
      marketplaces: { alias: { source: scope.state.marketplaces.mp.marketplaceRoot } },
      plugins: { "gone@alias": {} },
    },
    {},
  );
  const input = { ...scope, merged };
  const other = { ...nextInstall, plugin: "other" };
  const initial = { ...plan, pluginsToInstall: [nextInstall, other] };

  // act
  const moves = await planCatalogChanges(input);
  const accepted = withCatalogChanges(initial, moves, input);
  const refused = await planCatalogChanges(input, { refused: new Set(["gone@mp"]) });
  const after = withCatalogChanges(accepted, refused, input);

  // assert
  assert.equal(moves[0]?.newKey, "next@alias");
  assert.deepEqual(accepted.pluginsToInstall, [{ ...nextInstall, replaces: "gone" }, other]);
  assert.deepEqual(after.pluginsToUninstall, []);
  assert.deepEqual(after.pluginsToInstall, [other]);
  assert.deepEqual(
    applyCatalogChanges(
      {
        merged,
        base: {
          status: "valid",
          filePath: scope.locations.baseConfigJsonPath,
          config: { plugins: { "gone@alias": {} } },
        },
        local: { status: "absent" },
      },
      refused,
    ).plugins,
    merged.plugins,
  );
});

test("a written destination resumes the uninstall while an absent declaration authorizes no move", async (t) => {
  // arrange
  const scope = await setup(t, successor);
  const pending = {
    ...plan,
    pluginsToUninstall: [{ scope: plan.scope, marketplace: "mp", plugin: "gone" }],
    pluginsToInstall: [nextInstall],
  };
  const input = { ...scope, plan: pending };
  const merged = mergeScopeConfigs(
    {
      marketplaces: { alias: { source: scope.state.marketplaces.mp.marketplaceRoot } },
      plugins: { "next@alias": {} },
    },
    {},
  );

  // act
  const moves = await planCatalogChanges({ ...input, merged });
  const resumed = withCatalogChanges(pending, moves, { ...scope, merged });

  // assert
  assert.equal(moves[0]?.newKey, "next@alias");
  assert.equal(resumed.pluginsToUninstall[0]?.keepData, true);
  assert.equal(resumed.pluginsToInstall[0]?.replaces, "gone");
  assert.deepEqual(await planCatalogChanges({ ...input, merged: mergeScopeConfigs({}, {}) }), []);
});

for (const layer of ["base", "local"] as const) {
  test(`a disabled replacement keeps the ${layer} declaration through a marketplace alias`, async (t) => {
    // arrange
    const scope = await setup(t, successor);
    const plugins = { "gone@alias": { enabled: false } };
    const base = {
      marketplaces: { alias: { source: scope.state.marketplaces.mp.marketplaceRoot } },
      plugins: layer === "base" ? plugins : {},
    };
    const local = layer === "local" ? { plugins } : {};
    const merged = mergeScopeConfigs(base, local);
    const config = {
      merged,
      base: { status: "valid", filePath: "base", config: base },
      local: { status: "valid", filePath: "local", config: local },
    } as const;

    // act
    const changes = await planCatalogChanges({ ...scope, merged });
    const preview = applyCatalogChanges(config, changes);
    const input = { ...scope, merged: preview };
    const replacementPlan = withCatalogChanges(plan, changes, input);

    // assert
    assert.deepEqual(preview.plugins, {
      "next@alias": { entry: { enabled: false }, source: layer },
    });
    assert.deepEqual(replacementPlan.pluginsToInstall, [
      { ...nextInstall, configSource: layer, disabledKey: "next@alias", replaces: "gone" },
    ]);
    for (const reason of [
      { installed: false },
      { refused: true },
      { neededBy: "app@mp" },
    ] as const) {
      assert.deepEqual(
        withCatalogChanges(
          plan,
          changes.map((change) => ({ ...change, ...reason })),
          input,
        ).pluginsToInstall,
        [],
      );
    }

    const records = scope.state.marketplaces.mp.plugins;
    assert.ok(records.gone);
    records.next = { ...records.gone, enabled: false };
    assert.deepEqual(withCatalogChanges(plan, changes, input).pluginsToInstall, []);
  });
}

test("a rename writes the successor in the existing file", async (t) => {
  // arrange
  const scope = await setup(t, successor);
  await writeFile(
    scope.locations.baseConfigJsonPath,
    JSON.stringify({ plugins: { "gone@mp": { enabled: true } } }),
  );

  // act
  const failure = await writeCatalogChanges(scope.locations, await planCatalogChanges(scope));

  // assert
  assert.equal(failure, undefined);
  assert.deepEqual(
    (JSON.parse(await readFile(scope.locations.baseConfigJsonPath, "utf8")) as { plugins: unknown })
      .plugins,
    {
      "next@mp": { enabled: true },
    },
  );
});

test("an installed disabled destination keeps its setting when the old key is enabled", async (t) => {
  // arrange
  const scope = await setup(t, successor);
  const plugins = scope.state.marketplaces.mp.plugins;
  assert.ok(plugins.gone);
  plugins.next = { ...plugins.gone, enabled: false };
  // act
  const changes = await planCatalogChanges(scope);
  // assert
  assert.equal(changes[0]?.newKey, undefined);
  assert.equal(changes[0]?.to, "next");
});

for (const layer of ["base", "local", "split"] as const) {
  test(`two declarations moving to one name respect the first key in each layer (${layer})`, async (t) => {
    // arrange
    const scope = await setup(t, { ...successor, renames: { gone: "next", other: "next" } });
    const first = { "gone@mp": { enabled: true } };
    const second = { "other@mp": {} };
    const both = { ...first, ...second };
    const base = {
      marketplaces: { mp: { source: scope.state.marketplaces.mp.marketplaceRoot } },
      plugins: { base: both, local: {}, split: first }[layer],
    };
    const local = { plugins: { base: {}, local: both, split: second }[layer] };
    const merged = mergeScopeConfigs(base, local);
    const config = {
      merged,
      base: { status: "valid", filePath: "base", config: base },
      local: { status: "valid", filePath: "local", config: local },
    } as const;
    // act
    const moves = await planCatalogChanges({ ...scope, merged });
    const result = applyCatalogChanges(config, moves);
    const pair = withCatalogChanges(
      { ...plan, pluginsToInstall: [nextInstall] },
      moves.map((move) => ({ ...move, installed: true })),
      { ...scope, merged: result },
    );
    assert.equal(pair.pluginsToInstall[0]?.replaces, "gone");
    // assert
    assert.deepEqual(result.plugins["next@mp"]?.entry, { enabled: true });
    assert.deepEqual(Object.keys(result.plugins), ["next@mp"]);
    assert.equal(
      withCatalogChanges(
        plan,
        moves.map((m) => ({ ...m, refused: true })),
        { ...scope, merged },
      ).keysToChange,
      undefined,
    );
    const plugins = scope.state.marketplaces.mp.plugins;
    assert.ok(plugins.gone);
    plugins.next = { ...plugins.gone, enabled: false };
    const changes = await planCatalogChanges({ ...scope, merged });
    assert.deepEqual(applyCatalogChanges(config, changes).plugins, {});
  });
}

test("a forced removal needs a swept record from the same marketplace", async (t) => {
  // arrange
  const scope = await setup(t, forcePolicy);
  const merged = mergeScopeConfigs(
    {
      marketplaces: { mp: { source: scope.state.marketplaces.mp.marketplaceRoot } },
      plugins: { "old@mp": {} },
    },
    {},
  );
  const input = { ...scope, merged };

  // act
  const absent = await planCatalogChanges(input);
  const other = await planCatalogChanges(input, { swept: new Set(["old@other"]) });
  const swept = await planCatalogChanges(input, { swept: new Set(["old@mp"]) });

  // assert
  assert.deepEqual(absent, []);
  assert.deepEqual(other, []);
  assert.partialDeepStrictEqual(swept, [
    { installed: false, key: "old@mp", reasons: ["removed from marketplace"] },
  ]);
});
