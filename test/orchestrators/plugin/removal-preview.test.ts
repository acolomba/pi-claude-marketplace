import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  disableTargets,
  hasNewDependents,
  readDependents,
  type InstalledDependents,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type Marketplaces = ExtensionState["marketplaces"];

interface Seed {
  readonly dependencies?: readonly string[];
  readonly enabled?: boolean;
  readonly dependencyDisabled?: boolean;
  readonly provenance?: "explicit" | "dependency";
}

/** Records the plugins of one scope. The catalogs of `broken` are no JSON. */
async function seed(
  cwd: string,
  marketplaces: Readonly<Record<string, Readonly<Record<string, Seed>>>>,
  broken: readonly string[] = [],
  scope: Scope = "project",
): Promise<string> {
  const locations = locationsFor(scope, cwd);
  const state: { schemaVersion: typeof STATE_SCHEMA_VERSION; marketplaces: Marketplaces } = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
  };
  for (const [name, plugins] of Object.entries(marketplaces)) {
    const marketplaceRoot = path.join(cwd, "sources", scope, name);
    const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
    const catalog = JSON.stringify({
      name,
      owner: { name: "fixtures" },
      plugins: Object.entries(plugins).map(([plugin, { dependencies = [] }]) => ({
        name: plugin,
        source: `./plugins/${plugin}`,
        dependencies,
      })),
    });
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, broken.includes(name) ? "{" : catalog);
    const records: Marketplaces[string]["plugins"] = {};
    for (const [plugin, seeded] of Object.entries(plugins)) {
      const { enabled = true, dependencyDisabled = false, provenance = "explicit" } = seeded;
      records[plugin] = {
        version: "1.0.0",
        resolvedSource: path.join(marketplaceRoot, "plugins", plugin),
        compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
        resources: {
          workflows: [],
          skills: [],
          prompts: [],
          agents: [],
          mcpServers: [],
          hooks: [],
        },
        enabled,
        provenance,
        installedAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        hookEntries: [],
        mcpServerConfigs: [],
        mcpBundle: false,
        dependencyDisabled,
        userConfig: null,
        compatibilityBasis: "neutral",
      };
    }

    state.marketplaces[name] = {
      name,
      scope,
      source: pathSource(`./${name}`),
      addedFromCwd: cwd,
      manifestPath,
      lastSuccessfulManifest: catalog,
      marketplaceRoot,
      plugins: records,
    };
  }

  await saveState(locations.extensionRoot, state);
  return locations.stateJsonPath;
}

/** Collects the lines of the debug log of one test. */
function debugLines(t: TestContext): () => readonly unknown[] {
  const before = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const { mock } = t.mock.method(console, "error", () => undefined);
  t.after(() => {
    if (before === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = before;
    }
  });
  return () => mock.calls.flatMap(({ arguments: written }): unknown[] => written);
}

const lib = { scope: "project", plugin: "lib", marketplace: "tools" } as const;
const needsLib = { dependencies: ["lib"] };
/** Came with a plugin that needs it. */
const brought = { provenance: "dependency" } as const;

function configOf(plugins: readonly string[]): string {
  const declared = Object.fromEntries(plugins.map((key) => [key, {}]));
  return JSON.stringify({ schemaVersion: 1, plugins: declared });
}

describe("readDependents", () => {
  for (const { title, marketplaces, expected } of [
    {
      title: "nobody, for a plugin that no other one declares",
      marketplaces: { tools: { lib: {}, app: {} } },
      expected: [],
    },
    {
      title: "the plugins in the order of their names, also of another marketplace",
      marketplaces: {
        tools: { lib: {}, top: needsLib, app: needsLib },
        more: { kit: { dependencies: ["lib@tools"] }, own: needsLib },
      },
      expected: [
        { key: "app@tools", enabled: true },
        { key: "kit@more", enabled: true },
        { key: "top@tools", enabled: true },
      ],
    },
    {
      title: "a plugin that is off, and one that apply holds back as on",
      marketplaces: {
        tools: {
          lib: {},
          off: { ...needsLib, enabled: false },
          held: { ...needsLib, enabled: false, dependencyDisabled: true },
        },
      },
      expected: [
        { key: "held@tools", enabled: true },
        { key: "off@tools", enabled: false },
      ],
    },
    {
      title: "never the plugin itself",
      marketplaces: { tools: { lib: needsLib, app: needsLib } },
      expected: [{ key: "app@tools", enabled: true }],
    },
  ]) {
    test("PBL-06: names " + title, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "dependents-");
      const file = await seed(cwd, marketplaces);
      const before = await readFile(file, "utf8");

      // act
      const dependents = await readDependents({ cwd, ...lib });

      // assert
      assert.deepStrictEqual(dependents, {
        kind: "known",
        plugins: expected,
        pruned: [],
        needers: [],
      });
      assert.equal(await readFile(file, "utf8"), before);
    });
  }

  for (const { title, marketplaces, expected } of [
    {
      title: "a chain of dependencies and one that was unused before",
      marketplaces: {
        tools: {
          lib: { dependencies: ["mid"] },
          mid: { dependencies: ["core@more"], ...brought },
          loose: brought,
          own: {},
        },
        more: { core: brought },
      },
      expected: ["loose@tools", "mid@tools", "core@more"],
    },
    {
      title: "none that another plugin holds, also one that is off",
      marketplaces: {
        tools: {
          lib: { dependencies: ["mid", "far"] },
          mid: brought,
          far: brought,
          top: { dependencies: ["mid"] },
          off: { dependencies: ["far"], enabled: false },
        },
      },
      expected: [],
    },
    {
      title: "a plugin that needs it, when that is unused itself",
      marketplaces: { tools: { lib: {}, top: { ...needsLib, ...brought } } },
      expected: ["top@tools"],
    },
  ]) {
    test("PBL-08: Prune takes " + title, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "dependents-");
      await seed(cwd, marketplaces);

      // act
      const dependents = await readDependents({ cwd, ...lib });

      // assert
      assert.ok(dependents?.kind === "known");
      assert.deepStrictEqual(dependents.pruned, expected);
    });
  }

  for (const { title, base, local, expected } of [
    {
      title: "the enabled plugins of both configurations",
      base: ["top@tools", "off@tools"],
      local: ["app@tools"],
      expected: ["app@tools", "top@tools"],
    },
    {
      title: "nobody, when a configuration declares the plugin",
      base: ["top@tools"],
      local: ["lib@tools"],
      expected: [],
    },
  ]) {
    test("PBL-08: a dependency stays for " + title, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "dependents-");
      const off = { ...needsLib, enabled: false };
      await seed(cwd, { tools: { lib: brought, top: needsLib, app: needsLib, off } });
      const locations = locationsFor("project", cwd);
      await writeFile(locations.baseConfigJsonPath, configOf(base));
      await writeFile(locations.localConfigJsonPath, configOf(local));

      // act
      const dependents = await readDependents({ cwd, ...lib });

      // assert
      assert.ok(dependents?.kind === "known");
      assert.deepStrictEqual(dependents.needers, expected);
    });
  }

  test("PBL-08: a configuration that cannot be read gives an answer and one debug line", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "dependents-");
    await seed(cwd, { tools: { lib: {}, top: needsLib } });
    await writeFile(locationsFor("project", cwd).localConfigJsonPath, "{");
    const lines = debugLines(t);

    // act
    const dependents = await readDependents({ cwd, ...lib });

    // assert
    assert.deepStrictEqual(dependents, { kind: "unknown" });
    assert.deepStrictEqual(lines(), [
      "[browse] dependents of lib@tools not read: a configuration is invalid",
    ]);
  });

  test("PBL-06: names only plugins of the same scope", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "dependents-");
    await seed(cwd, { tools: { lib: {}, top: needsLib } });
    await seed(cwd, { tools: { lib: {}, far: needsLib } }, [], "user");

    // act
    const read = await Promise.all([
      readDependents({ cwd, ...lib }),
      readDependents({ cwd, ...lib, scope: "user" }),
    ]);

    // assert
    assert.deepStrictEqual(read, [
      {
        kind: "known",
        plugins: [{ key: "top@tools", enabled: true }],
        pruned: [],
        needers: [],
      },
      {
        kind: "known",
        plugins: [{ key: "far@tools", enabled: true }],
        pruned: [],
        needers: [],
      },
    ] satisfies InstalledDependents[]);
  });

  for (const [title, query] of [
    ["plugin", { ...lib, plugin: "gone" }],
    ["plugin with the name of a property of every object", { ...lib, plugin: "toString" }],
    ["marketplace", { ...lib, marketplace: "gone" }],
  ] as const) {
    test(`PBL-06: gives nothing for a ${title} that the scope lacks, and reads no catalog`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "dependents-");
      await seed(cwd, { tools: { lib: {}, top: needsLib } }, ["tools"]);

      // act
      const dependents = await readDependents({ cwd, ...query });

      // assert
      assert.equal(dependents, undefined);
    });
  }

  test("PBL-06: names the plugin whose dependencies cannot be read", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "dependents-");
    await seed(cwd, { spare: { other: {} }, tools: { lib: {}, top: needsLib } }, ["spare"]);

    // act
    const dependents = await readDependents({ cwd, ...lib });

    // assert
    assert.deepStrictEqual(dependents, { kind: "unknown", declarer: "other@spare" });
  });

  test("PBL-06: a scope that cannot be read gives an answer and one debug line", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "dependents-");
    const file = await seed(cwd, { tools: { lib: {} } });
    await writeFile(file, "{");
    const lines = debugLines(t);

    // act
    const dependents = await readDependents({ cwd, ...lib });

    // assert
    assert.deepStrictEqual(dependents, { kind: "unknown" });
    const [line, ...more] = lines();
    assert.match(String(line), /^\[browse\] dependents of lib@tools not read: /u);
    assert.deepStrictEqual(more, []);
  });
});

describe("hasNewDependents", () => {
  const first = { key: "one@spare", enabled: true };
  const second = { key: "two@spare", enabled: false };

  test("ignores order, missing holders and a holder the user disabled", () => {
    // arrange
    const confirmed = [first, second];

    // act
    const reordered = hasNewDependents([second, first], confirmed);
    const reduced = hasNewDependents([{ ...first, enabled: false }], confirmed);

    // assert
    assert.equal(reordered, false);
    assert.equal(reduced, false);
  });

  test("checks the qualified name and enabled state of each holder", () => {
    // arrange
    const confirmed = [second];

    // act
    const added = hasNewDependents([second]);
    const replaced = hasNewDependents([{ ...second, key: "two@other" }], confirmed);
    const enabled = hasNewDependents([{ ...second, enabled: true }], confirmed);

    // assert
    assert.equal(added, true);
    assert.equal(replaced, true);
    assert.equal(enabled, true);
  });
});

describe("disableTargets", () => {
  test("visits holders before dependencies and selects the layer that enables each plugin", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "order-");
    await seed(cwd, {
      tools: { lib: {}, app: needsLib, off: { enabled: false, ...needsLib }, other: {} },
    });
    const locations = locationsFor("project", cwd);
    await writeFile(locations.baseConfigJsonPath, configOf(["lib@tools", "app@tools"]));
    await writeFile(
      locations.localConfigJsonPath,
      JSON.stringify({
        schemaVersion: 1,
        plugins: { "app@tools": { enabled: true }, "lib@tools": {}, "other@tools": {} },
      }),
    );

    // act
    const targets = await disableTargets(cwd, "project");

    // assert
    assert.deepStrictEqual(targets, [
      { ...lib, plugin: "app", local: true },
      { ...lib, local: false },
      { ...lib, plugin: "other", local: true },
    ]);
  });
  test("disables an undeclared dependency in its marketplace's local layer", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "local-dependency-");
    await seed(cwd, { tools: { lib: {} } });
    await writeFile(
      locationsFor("project", cwd).localConfigJsonPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { tools: { source: "./tools" } },
      }),
    );

    // act
    const targets = await disableTargets(cwd, "project");

    // assert
    assert.deepStrictEqual(targets, [{ ...lib, local: true }]);
  });

  test("names only the scope when state cannot be read", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "bad-state-");
    const statePath = await seed(cwd, { tools: { lib: {} } });
    await writeFile(statePath, "{");

    // act
    const targets = disableTargets(cwd, "project");

    // assert
    await assert.rejects(targets, { message: "Cannot read the project plugin records." });
  });

  test("refuses a partial dependency graph", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "broken-");
    await seed(cwd, { tools: { lib: {} } }, ["tools"]);

    // act
    const targets = disableTargets(cwd, "project");

    // assert
    await assert.rejects(targets, /lib@tools/u);
  });
  test("refuses an unreadable config", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "invalid-");
    await seed(cwd, { tools: { lib: {} } });
    await writeFile(locationsFor("project", cwd).baseConfigJsonPath, "{");

    // act
    const targets = disableTargets(cwd, "project");

    // assert
    await assert.rejects(targets, /invalid configuration/u);
  });
});
