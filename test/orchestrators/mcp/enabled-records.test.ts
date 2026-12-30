import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";

import {
  isInFailure,
  walkEnabledRecords,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { readSavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { savedKey } from "../scope-state-seeds.ts";

import {
  dataDir,
  installRecord,
  session,
  STUB_SERVER,
  writeJson,
  writeManifest,
  writeState,
} from "./session-records.ts";

import type { RecordServers } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts";
import type { SavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";

const NOTHING_SAVED: SavedOptions = { of: () => ({ kind: "none" }) };

function namesOf({ scope, plugin, servers }: RecordServers): readonly string[] {
  return servers.map(({ name }) => `${scope}/${plugin}/${name}`);
}

describe("isInFailure", () => {
  const owner = { scope: "user", marketplace: "mp", plugin: "demo" } as const;

  for (const { title, failures, covered } of [
    { title: "no failure", failures: [], covered: false },
    { title: "a failure of its scope", failures: [{ scope: "user" }], covered: true },
    { title: "a failure of the other scope", failures: [{ scope: "project" }], covered: false },
    {
      title: "a failure of its record beside another one",
      failures: [{ scope: "project" }, owner],
      covered: true,
    },
    {
      title: "a failure of its record in the other scope",
      failures: [{ ...owner, scope: "project" }],
      covered: false,
    },
    {
      title: "a failure of another plugin",
      failures: [{ ...owner, plugin: "other" }],
      covered: false,
    },
    {
      title: "a failure of a plugin with its name in another marketplace",
      failures: [{ ...owner, marketplace: "elsewhere" }],
      covered: false,
    },
  ] as const) {
    test(`NFR-2: answers ${String(covered)} for ${title}`, () => {
      // act
      const answer = isInFailure(owner, failures);

      // assert
      assert.strictEqual(answer, covered);
    });
  }
});

describe("walkEnabledRecords", () => {
  test("gives the reader the servers of a record with its folders and its description", async (t) => {
    // arrange
    const fixture = await session(t);
    await writeState(fixture, "user", { demo: installRecord(fixture.pluginRoot) });
    await writeManifest(fixture, [
      { name: "demo", source: "./plugins/demo", description: "The demo plugin." },
    ]);

    // act
    const walk = await walkEnabledRecords(
      { cwd: fixture.environment.cwd, projectLoads: false, saved: NOTHING_SAVED },
      (record) => [record],
    );

    // assert
    assert.deepStrictEqual(walk, {
      found: [
        {
          scope: "user",
          marketplace: "mp",
          plugin: "demo",
          prefix: "demo",
          servers: [{ name: "stub", config: STUB_SERVER }],
          pluginRoot: fixture.pluginRoot,
          pluginData: dataDir(fixture, "user"),
          description: "The demo plugin.",
          options: {
            declared: false,
            values: new Map(),
            mcpValues: new Map(),
            unsetRequired: [],
            sensitive: new Set(),
          },
        },
      ],
      failures: [],
    });
  });

  for (const { projectLoads, found } of [
    { projectLoads: true, found: ["user/demo/stub", "user/other/stub", "project/demo/stub"] },
    { projectLoads: false, found: ["user/demo/stub", "user/other/stub"] },
  ]) {
    test(`D-MB-09: reads the user scope first, and the project scope only while it loads (${projectLoads})`, async (t) => {
      // arrange
      const fixture = await session(t);
      const record = installRecord(fixture.pluginRoot);
      await writeState(fixture, "user", { demo: record, other: record });
      await writeState(fixture, "project", { demo: record });

      // act
      const walk = await walkEnabledRecords(
        { cwd: fixture.environment.cwd, projectLoads, saved: NOTHING_SAVED },
        namesOf,
      );

      // assert
      assert.deepStrictEqual(walk, { found, failures: [] });
    });
  }

  test("D-MB-10: leaves out a disabled record, a dependency-disabled one, and one with no server", async (t) => {
    // arrange
    const fixture = await session(t);
    const record = installRecord(fixture.pluginRoot);
    await writeState(fixture, "user", {
      disabled: { ...record, enabled: false },
      blocked: { ...record, dependencyDisabled: true },
      empty: installRecord(fixture.pluginRoot, []),
      demo: record,
    });

    // act
    const walk = await walkEnabledRecords(
      { cwd: fixture.environment.cwd, projectLoads: false, saved: NOTHING_SAVED },
      namesOf,
    );

    // assert
    assert.deepStrictEqual(walk, { found: ["user/demo/stub"], failures: [] });
  });

  test("UF-1: a record whose plugin root is outside its marketplace gives nothing and is no failure", async (t) => {
    // arrange
    const fixture = await session(t);
    const logged = captureDebugLog(t);
    await writeState(fixture, "user", {
      demo: installRecord(path.join(fixture.marketplaceRoot, "..", "elsewhere")),
    });

    // act
    const walk = await walkEnabledRecords(
      { cwd: fixture.environment.cwd, projectLoads: false, saved: NOTHING_SAVED },
      namesOf,
    );

    // assert
    assert.deepStrictEqual(walk, { found: [], failures: [] });
    assert.deepStrictEqual(logged, [
      "[mcp] recorded MCP servers unreadable: cannot read the MCP servers of demo@mp: uncontained",
      "[mcp] MCP servers of demo@mp not registered: its plugin root is outside its sources",
    ]);
  });

  test("NFR-2: a scope whose state cannot be read is a failure, and the other scope is read", async (t) => {
    // arrange
    const fixture = await session(t);
    captureDebugLog(t);
    await writeState(fixture, "project", { demo: installRecord(fixture.pluginRoot) });
    await writeJson(path.join(fixture.roots.user, "state.json"), []);

    // act
    const walk = await walkEnabledRecords(
      { cwd: fixture.environment.cwd, projectLoads: true, saved: NOTHING_SAVED },
      namesOf,
    );

    // assert
    assert.deepStrictEqual(walk, { found: ["project/demo/stub"], failures: [{ scope: "user" }] });
  });

  test("NFR-2: a record whose data folder cannot be named is a failure, and the next record is read", async (t) => {
    // arrange
    const fixture = await session(t);
    captureDebugLog(t);
    const record = installRecord(fixture.pluginRoot);
    await writeState(fixture, "user", { "bad/name": record, demo: record });

    // act
    const walk = await walkEnabledRecords(
      { cwd: fixture.environment.cwd, projectLoads: false, saved: NOTHING_SAVED },
      namesOf,
    );

    // assert
    assert.deepStrictEqual(walk, {
      found: ["user/demo/stub"],
      failures: [{ scope: "user", marketplace: "mp", plugin: "bad/name" }],
    });
  });

  test("NFR-2: a record for which the reader throws is a failure, and the next record is read", async (t) => {
    // arrange
    const fixture = await session(t);
    const logged = captureDebugLog(t);
    const record = installRecord(fixture.pluginRoot);
    await writeState(fixture, "user", { broken: record, demo: record });

    // act
    const walk = await walkEnabledRecords(
      { cwd: fixture.environment.cwd, projectLoads: false, saved: NOTHING_SAVED },
      (read) => {
        if (read.plugin === "broken") {
          throw new Error("no server fits");
        }

        return namesOf(read);
      },
    );

    // assert
    assert.deepStrictEqual(walk, {
      found: ["user/demo/stub"],
      failures: [{ scope: "user", marketplace: "mp", plugin: "broken" }],
    });
    assert.deepStrictEqual(logged, [
      "[mcp] MCP servers of broken@mp not registered: no server fits",
    ]);
  });

  for (const { words, savedFor, value } of [
    { words: "the source of the marketplace", savedFor: "mp", value: "saved" },
    { words: "another source with the same names", savedFor: "elsewhere", value: "default" },
  ]) {
    test(`D-PO-06: a record's option has the value "${value}" when one is saved for ${words}`, async (t) => {
      // arrange
      const fixture = await session(t);
      const { agentDir, cwd } = fixture.environment;
      await writeState(fixture, "user", {
        demo: {
          ...installRecord(fixture.pluginRoot),
          userConfig: {
            tool: { type: "string", title: "Tool", description: "The tool.", default: "default" },
          },
        },
      });
      const source = path.join(path.dirname(fixture.marketplaceRoot), savedFor);
      await writeJson(path.join(agentDir, "claude-plugins.json"), {
        pluginConfigs: { [savedKey("demo@mp", source)]: { options: { tool: "saved" } } },
      });
      const saved = await readSavedOptions(locationsFor("user", cwd));

      // act
      const walk = await walkEnabledRecords({ cwd, projectLoads: false, saved }, ({ options }) => [
        options.mcpValues,
      ]);

      // assert
      assert.deepStrictEqual(walk, { found: [new Map([["tool", value]])], failures: [] });
    });
  }
});
