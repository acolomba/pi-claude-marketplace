import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  checkMarketplaceRemoval,
  RemovalChangedError,
  readNeeders,
  DeclarationIndexStop,
  LayerGateStop,
  readMarketplaceRemoval,
  previewMarketplaceRemoval,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { marketplaceRecord, pluginRecord } from "../scope-state-seeds.ts";

interface Seed {
  readonly needs?: string[];
  readonly disabled?: boolean;
  readonly dependency?: boolean;
}

async function fixture(t: TestContext, plugins: Record<string, Seed> = {}) {
  const { cwd } = await createHermeticEnvironment(t, "market-removal-");
  const locations = locationsFor("project", cwd);
  const records = Object.fromEntries(
    Object.entries(plugins).map(([plugin, value]) => {
      const row = pluginRecord(path.join(cwd, plugin), !value.disabled);
      return [plugin, value.dependency ? { ...row, provenance: "dependency" as const } : row];
    }),
  );
  const record = marketplaceRecord("tools", "project", cwd, records);
  const manifest = {
    name: "tools",
    plugins: Object.entries(plugins).map(([name, value]) => ({
      name,
      source: "./" + name,
      dependencies: value.needs ?? [],
    })),
  };
  await mkdir(path.dirname(record.manifestPath), { recursive: true });
  await writeFile(record.manifestPath, JSON.stringify(manifest));
  await mkdir(locations.scopeRoot, { recursive: true });
  const state = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: { tools: record } } as const;
  return {
    locations,
    record,
    state,
    targetIsLocal: false,
    orchestrated: false,
    marketplace: "tools",
    target: { schemaVersion: 1 },
  } as const;
}

function config(...plugins: string[]) {
  return {
    schemaVersion: 1,
    marketplaces: { tools: { source: "./tools" } },
    plugins: Object.fromEntries(plugins.map((name) => [name + "@tools", { enabled: true }])),
  } as const;
}

describe("readMarketplaceRemoval", () => {
  test("an undeclared record and a reconcile both take every explicit plugin", async (t) => {
    const args = await fixture(t, { app: {} });
    for (const orchestrated of [true, false]) {
      const plan = await readMarketplaceRemoval({ ...args, orchestrated });
      assert.equal(plan.layerOnly, false);
      assert.deepEqual(
        plan.entries.map(([name]) => name),
        ["app"],
      );
      assert.deepEqual(plan.dependencies, []);
    }
  });
  test("a local command still reads Base and stops when only Base declares it", async (t) => {
    const args = await fixture(t);
    await writeFile(args.locations.baseConfigJsonPath, JSON.stringify(config()));
    await assert.rejects(readMarketplaceRemoval({ ...args, targetIsLocal: true }), LayerGateStop);
  });
  test("an invalid second configuration stops the calculation", async (t) => {
    const args = await fixture(t);
    await writeFile(args.locations.localConfigJsonPath, "{");
    await assert.rejects(readMarketplaceRemoval(args), LayerGateStop);
  });
  test("the index must be readable to decide about a dependency", async (t) => {
    const args = await fixture(t, { lib: { dependency: true } });
    await writeFile(args.record.manifestPath, "{");
    await assert.rejects(readMarketplaceRemoval(args), DeclarationIndexStop);
  });
  test("a full removal takes the chain in order and leaves a dependency cycle", async (t) => {
    const args = await fixture(t, {
      app: { needs: ["lib"] },
      lib: { dependency: true, needs: ["last"] },
      last: { dependency: true },
      a: { dependency: true, needs: ["b"] },
      b: { dependency: true, needs: ["a"] },
    });
    const plan = await readMarketplaceRemoval({ ...args, target: config("app") });
    assert.deepEqual(
      plan.dependencies.map(([name]) => name),
      ["lib", "last"],
    );
  });
  for (const disabled of [true, false]) {
    test(
      "a layer drops only its own keys and respects holders with disabled = " + String(disabled),
      async (t) => {
        const args = await fixture(t, {
          app: { needs: ["lib"] },
          lib: {},
          shared: { needs: ["lib", "kept"], disabled },
          other: {},
          neither: {},
          kept: { dependency: true },
          orphan: { dependency: true },
        });
        await writeFile(
          args.locations.localConfigJsonPath,
          JSON.stringify(config("shared", "other")),
        );
        const plan = await readMarketplaceRemoval({
          ...args,
          target: config("app", "lib", "shared", "kept"),
        });
        assert.equal(plan.layerOnly, true);
        assert.deepEqual(
          plan.entries.map(([name]) => name),
          ["app", "lib"],
        );
        assert.deepEqual(plan.dependencies, []);
        assert.deepEqual(
          plan.held,
          disabled ? [] : [{ plugin: "lib", dependents: ["shared@tools"] }],
        );
      },
    );
  }

  test("both declare an empty marketplace", async (t) => {
    const args = await fixture(t);
    await writeFile(args.locations.localConfigJsonPath, JSON.stringify(config()));
    const plan = await readMarketplaceRemoval({ ...args, target: config() });
    assert.equal(plan.layerOnly, true);
    assert.deepEqual(plan.entries, []);
  });
});

describe("previewMarketplaceRemoval", () => {
  test("a missing record is an unknown answer", async (t) => {
    const { cwd } = await createHermeticEnvironment(t, "market-missing-");
    assert.deepEqual(
      await previewMarketplaceRemoval({ name: "tools", scope: "project", cwd, local: false }),
      { kind: "blocked" },
    );
  });
  test("a final declaration uninstalls an explicit plugin and its unused dependency", async (t) => {
    const { record, locations, state } = await fixture(t, {
      app: { needs: ["lib"] },
      lib: { dependency: true },
    });
    await saveState(locations.extensionRoot, state);
    await writeFile(locations.localConfigJsonPath, JSON.stringify(config("app")));
    const query = {
      name: "tools",
      scope: "project",
      cwd: record.marketplaceRoot,
      local: true,
    } as const;
    assert.deepEqual(await previewMarketplaceRemoval(query), {
      kind: "known",
      layerOnly: false,
      removed: ["app@tools", "lib@tools"],
      unused: ["lib@tools"],
      held: [],
      kept: [],
    });
    await writeFile(record.manifestPath, "{");
    assert.deepEqual(await previewMarketplaceRemoval(query), {
      kind: "blocked",
      declarer: "app@tools",
    });
    await writeFile(locations.localConfigJsonPath, "{");
    assert.deepEqual(await previewMarketplaceRemoval(query), { kind: "blocked" });
  });
  test("an undeclared broken record with no dependencies is still removable", async (t) => {
    const { record, locations, state } = await fixture(t, { app: {} });
    await saveState(locations.extensionRoot, state);
    await writeFile(record.manifestPath, "{");
    const query = {
      name: "tools",
      scope: "project",
      cwd: record.marketplaceRoot,
      local: false,
    } as const;
    assert.deepEqual(await previewMarketplaceRemoval(query), {
      kind: "known",
      layerOnly: false,
      removed: ["app@tools"],
      undeclared: true,
      unused: [],
      held: [],
      kept: [],
    });
    await writeFile(locations.localConfigJsonPath, "{");
    assert.deepEqual(await previewMarketplaceRemoval(query), { kind: "blocked" });
  });
});

describe("checkMarketplaceRemoval", () => {
  for (const [reason, layerOnly, removed, expectedLayer, accepted] of [
    ["a new plugin", false, ["extra@tools"], false, false],
    ["an extra dependency in a layer", true, ["app@tools", "extra@tools"], true, false],
    ["a whole record in place of one layer", false, ["app@tools"], true, false],
    ["a narrower removal", true, ["app@tools"], false, true],
    ["one fewer plugin", false, ["app@tools"], false, true],
    ["a different order", true, ["lib@tools", "app@tools"], true, true],
  ] as const) {
    test((accepted ? "allows " : "refuses ") + reason, () => {
      // arrange
      const expected = { layerOnly: expectedLayer, removed: ["app@tools", "lib@tools"] };
      const check = () => {
        checkMarketplaceRemoval({ layerOnly, removed, kept: [] }, expected);
      };

      // act & assert
      if (accepted) {
        assert.doesNotThrow(check);
      } else {
        assert.throws(check, RemovalChangedError);
      }
    });
  }
});

describe("readNeeders", () => {
  test("uses the remaining records and marks disabled holders without duplicates", async (t) => {
    // arrange
    const { locations, state, record } = await fixture(t, {
      lib: {},
      app: { needs: ["lib"] },
      top: { needs: ["app", "lib"] },
      off: { needs: ["lib"], disabled: true },
    });
    await saveState(locations.extensionRoot, state);
    const query = {
      cwd: record.marketplaceRoot,
      scope: "project",
      names: ["lib@tools", "app@tools"],
    } as const;

    // act & assert
    assert.deepStrictEqual(await readNeeders(query), {
      kind: "known",
      needers: [
        { key: "off@tools", enabled: false },
        { key: "top@tools", enabled: true },
      ],
    });
    await saveState(locations.extensionRoot, { ...state, marketplaces: {} });
    assert.deepStrictEqual(await readNeeders(query), { kind: "known", needers: [] });
    await writeFile(locations.stateJsonPath, "{");
    assert.deepStrictEqual(await readNeeders(query), { kind: "unknown" });
    assert.deepStrictEqual(await readNeeders({ ...query, names: [] }), {
      kind: "known",
      needers: [],
    });
  });
  test("an unreadable holder warns when the command needs no index", async (t) => {
    // arrange
    const { locations, state, record } = await fixture(t, { app: {} });
    const other = marketplaceRecord("spare", "project", record.marketplaceRoot, {
      one: pluginRecord("one", true),
    });
    await saveState(locations.extensionRoot, {
      ...state,
      marketplaces: {
        ...state.marketplaces,
        spare: { ...other, manifestPath: path.join(record.marketplaceRoot, "absent") },
      },
    });

    // act
    const preview = await previewMarketplaceRemoval({
      name: "tools",
      scope: "project",
      local: false,
      cwd: record.marketplaceRoot,
    });

    // assert
    assert.deepStrictEqual(preview, {
      kind: "known",
      layerOnly: false,
      undeclared: true,
      held: [],
      removed: ["app@tools"],
      kept: [],
      unused: [],
      unsure: { kind: "unknown", declarer: "one@spare" },
    });
  });
  for (const disabled of [true, false]) {
    test(
      "a layer holder blocks the removal only when enabled, disabled = " + String(disabled),
      async (t) => {
        // arrange
        const { locations, state, record } = await fixture(t, {
          lib: {},
          off: { needs: ["lib"], disabled },
        });
        await saveState(locations.extensionRoot, state);
        await writeFile(locations.baseConfigJsonPath, JSON.stringify(config("lib")));
        await writeFile(locations.localConfigJsonPath, JSON.stringify(config("off")));

        // act
        const preview = await previewMarketplaceRemoval({
          name: "tools",
          scope: "project",
          local: false,
          cwd: record.marketplaceRoot,
        });

        // assert
        assert.deepStrictEqual(preview, {
          kind: "known",
          held: disabled ? [] : [{ plugin: "lib", dependents: ["off@tools"] }],
          layerOnly: true,
          removed: ["lib@tools"],
          unused: [],
          kept: [{ key: "off@tools", neededBy: [] }],
          ...(disabled && { needers: [{ key: "off@tools", enabled: false }] }),
        });
      },
    );
  }
});
