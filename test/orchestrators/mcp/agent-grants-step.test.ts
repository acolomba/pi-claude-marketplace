import assert from "node:assert/strict";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  agentGrantsAfterLoad,
  agentGrantsStep,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import {
  adapterBlock,
  agentPath,
  BODY,
  builtinBlock,
  indexPath,
  memoryBlock,
  memoryRow,
  NAME,
  optionText,
  readIndexRows,
  storedRow,
  swappedRow,
  wholeGrantBlock,
  withOptionBody,
  writeAgent,
  writeIndex,
} from "../../bridges/agents/agent-grant-seeds.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithSoftDeps } from "../../shared/notification-run-seeds.ts";
import { marketplaceRecord, pluginRecord, savedKey, seedState } from "../scope-state-seeds.ts";

import type { McpImplementationId } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type {
  AgentGrantsAfterLoadOptions,
  AgentGrantsStepOptions,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts";
import type { ScopeRootsRelation } from "../../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";
import type { AgentsIndexEntry } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-schema.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  ActiveMcpImplementation,
  ExtensionContext,
  PiInventory,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { TestContext } from "node:test";

/** A session that is no pi-subagents child, in which each server has an entry. */
function stepOptions(overrides: Partial<AgentGrantsStepOptions> = {}): AgentGrantsStepOptions {
  return { env: {}, memoryServersOf: () => () => new Set(), ...overrides };
}

/** The options of a load that goes on at once after each wait for a held lock. */
function loadOptions(
  overrides: Partial<AgentGrantsAfterLoadOptions> = {},
): AgentGrantsAfterLoadOptions {
  return { ...stepOptions(), wait: () => Promise.resolve(), ...overrides };
}

function neverAsked(): never {
  throw new Error("a pi-subagents child reads no servers");
}

function runFor(mcpImplementation: ActiveMcpImplementation): NotificationRun {
  return runWithSoftDeps({
    piSubagentsLoaded: true,
    mcpImplementation,
    workflowEngineLoaded: false,
  });
}

/** Both scopes of a fresh hermetic environment. */
async function scopes(
  t: TestContext,
): Promise<{ cwd: string; user: ScopedLocations; project: ScopedLocations }> {
  const environment = await createHermeticEnvironment(t, "agent-grants-step-");
  return {
    cwd: environment.cwd,
    user: locationsFor("user", environment.cwd),
    project: locationsFor("project", environment.cwd),
  };
}

/** Seeds one agent whose file holds `recorded`'s block and whose row stores both forms. */
async function seedAgent(
  locations: ScopedLocations,
  recorded: McpImplementationId,
): Promise<AgentsIndexEntry> {
  const target = agentPath(locations);
  const row = storedRow(target, recorded);
  await writeAgent(target, (recorded === "adapter" ? adapterBlock() : builtinBlock()) + BODY);
  await writeIndex(locations, [row]);
  return row;
}

/** The record of the plugin `demo`, which declares the option `note`. */
function noteRecord(enabled = true): PluginInstallRecord {
  return {
    ...pluginRecord("/plugins/demo", enabled),
    userConfig: {
      note: { type: "string", title: "Note", description: "A note.", required: false },
    },
  };
}

/** Seeds the plugin's record and one agent whose text holds `core` for `note`. */
async function seedOptionAgent(
  locations: ScopedLocations,
  recorded: McpImplementationId,
  cwd: string,
  plugins: Readonly<Record<string, PluginInstallRecord>> = { demo: noteRecord() },
): Promise<AgentsIndexEntry> {
  const target = agentPath(locations);
  const row = withOptionBody(storedRow(target, recorded), "core");
  await writeAgent(
    target,
    (recorded === "adapter" ? adapterBlock() : builtinBlock()) + optionText("core"),
  );
  await writeIndex(locations, [row]);
  await seedState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: { mp: marketplaceRecord("mp", locations.scope, cwd, plugins) },
  });
  return row;
}

/** Saves `note` for the plugin `demo` in the user scope's file. */
async function saveNote(user: ScopedLocations, cwd: string, note: unknown): Promise<void> {
  await mkdir(path.dirname(user.baseConfigJsonPath), { recursive: true });
  await writeFile(
    user.baseConfigJsonPath,
    JSON.stringify({ pluginConfigs: { [savedKey("demo@mp", cwd)]: { options: { note } } } }),
    "utf8",
  );
}

/** The bytes and times of the files that a rewrite would change. */
async function filesOf(locations: ScopedLocations): Promise<unknown> {
  return Promise.all(
    [agentPath(locations), indexPath(locations)].map(async (file) => {
      const { ino, mtimeMs } = await stat(file);
      return { text: await readFile(file, "utf8"), ino, mtimeMs };
    }),
  );
}

/** A strict context that answers the cwd once and the trust question once. */
function contextFor(cwd: string, trusted: boolean): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  when(() => ctx.cwd).thenReturn(cwd);
  when(() => ctx.isProjectTrusted()).thenReturn(trusted);
  return ctx;
}

/** Records what a load in JSON mode shows, and the run that lets it show something. */
function loadRecorder(cwd: string, trusted: boolean) {
  const shown: { readonly customType: string; readonly payload: unknown }[] = [];
  return {
    shown,
    ctx: { cwd, isProjectTrusted: () => trusted, mode: "json" } as ExtensionContext,
    snapshot: {
      ...runFor("builtin"),
      origin: { kind: "load" },
      entrySink: {
        appendEntry: (customType: string, payload: unknown) => {
          shown.push({ customType, payload });
        },
      },
    } satisfies NotificationRun,
  };
}

/** The message of a load about the agent of the seeds in each of `held`. */
function notUpdatedMessage(...held: readonly ("user" | "project")[]): object {
  return {
    customType: "claude-plugin",
    payload: {
      schemaVersion: 1,
      origin: { kind: "load" },
      severity: "warning",
      needsReload: false,
      kind: "mcp-config-notices",
      notices: held.map((scope) => ({
        kind: "agent-not-updated",
        scope,
        plugin: "demo",
        agent: NAME,
      })),
    },
  };
}

function inventory(): PiInventory {
  return mock<PiInventory>({ exactParams: true, name: "inventory" });
}

test("MGRT-01 / D-PO2-05: with no active implementation, writes a changed value in both scopes and swaps no grant", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedOptionAgent(user, "adapter", cwd);
  const projectRow = await seedOptionAgent(project, "builtin", cwd);
  await saveNote(user, cwd, "blue");
  const pi = inventory();
  const ctx = contextFor(cwd, true);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("none") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), adapterBlock() + optionText("blue"));
  assert.strictEqual(
    await readFile(agentPath(project), "utf8"),
    builtinBlock() + optionText("blue"),
  );
  assert.deepStrictEqual(await readIndexRows(user), [withOptionBody(userRow, "blue")]);
  assert.deepStrictEqual(await readIndexRows(project), [withOptionBody(projectRow, "blue")]);
  verify(pi);
  verify(ctx);
});

test("D-PO-06: writes the value saved for the source of the marketplace and not that of another source", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd);
  const pluginConfigs = {
    [savedKey("demo@mp", "/elsewhere")]: { options: { note: "of another source" } },
    [savedKey("demo@mp", cwd)]: { options: { note: "blue" } },
  };
  await writeFile(user.baseConfigJsonPath, JSON.stringify({ pluginConfigs }), "utf8");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("none") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), adapterBlock() + optionText("blue"));
  verify(pi);
  verify(ctx);
});

test("D-PO2-05 / D-PO2-08: with no active implementation and no text that names an option, changes no file", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedAgent(user, "adapter");
  await writeFile(user.stateJsonPath, "{ not json", "utf8");
  await saveNote(user, cwd, "blue");
  const before = await filesOf(user);
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("none") }, stepOptions());

  // assert
  assert.deepStrictEqual(await filesOf(user), before);
  assert.deepStrictEqual(debugLines, []);
  verify(pi);
  verify(ctx);
});

test("MGRT-02 / D-MB-12: in a pi-subagents background child, reads nothing from the context and changes no file", async (t) => {
  // arrange
  const { user } = await scopes(t);
  await seedAgent(user, "adapter");
  const indexBefore = await readFile(indexPath(user), "utf8");
  const pi = inventory();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });

  // act
  await agentGrantsStep(
    { pi, ctx, snapshot: runFor("builtin") },
    stepOptions({ env: { PI_SUBAGENT_CHILD: "1" }, memoryServersOf: neverAsked }),
  );

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), adapterBlock() + BODY);
  assert.strictEqual(await readFile(indexPath(user), "utf8"), indexBefore);
  verify(pi);
  verify(ctx);
});

test("MGRT-01 / D-MB-03: under Pi's built-in MCP, rewrites the adapter form in both scopes of a trusted project", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedAgent(user, "adapter");
  const projectRow = await seedAgent(project, "adapter");
  const pi = inventory();
  const ctx = contextFor(cwd, true);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), builtinBlock() + BODY);
  assert.strictEqual(await readFile(agentPath(project), "utf8"), builtinBlock() + BODY);
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
  assert.deepStrictEqual(await readIndexRows(project), [swappedRow(projectRow, "builtin")]);
  await assert.rejects(stat(user.stateJsonPath), { code: "ENOENT" });
  await assert.rejects(stat(project.stateJsonPath), { code: "ENOENT" });
  verify(pi);
  verify(ctx);
});

test("MGRT-01 / D-MB-03: under pi-mcp-adapter, rewrites the built-in form back to the adapter form", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  const userRow = await seedAgent(user, "builtin");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), adapterBlock() + BODY);
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "adapter")]);
  verify(pi);
  verify(ctx);
});

test("D-06: a user state.json that does not load blocks no rewrite and stays as it is", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  const userRow = await seedAgent(user, "adapter");
  await writeFile(user.stateJsonPath, "{ not json", "utf8");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), builtinBlock() + BODY);
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
  assert.strictEqual(await readFile(user.stateJsonPath, "utf8"), "{ not json");
  verify(pi);
  verify(ctx);
});

test("GEN-02: a project scope of another generation keeps its agent files while the user scope is rewritten", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedAgent(user, "adapter");
  await seedAgent(project, "adapter");
  const projectStateBytes = '{"schemaVersion":99,"marketplaces":{}}\n';
  await writeFile(project.stateJsonPath, projectStateBytes, "utf8");
  const projectIndexBefore = await readFile(indexPath(project), "utf8");
  const logged = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, true);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), builtinBlock() + BODY);
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
  assert.strictEqual(await readFile(agentPath(project), "utf8"), adapterBlock() + BODY);
  assert.strictEqual(await readFile(indexPath(project), "utf8"), projectIndexBefore);
  assert.strictEqual(await readFile(project.stateJsonPath, "utf8"), projectStateBytes);
  assert.deepStrictEqual(logged, [
    "[mcp] agent grants of the project scope skipped: its state.json is of another generation",
  ]);
  verify(pi);
  verify(ctx);
});

test("D-LOC-01: in a project Pi does not trust, rewrites only the user scope", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedAgent(user, "adapter");
  await seedAgent(project, "adapter");
  const projectIndexBefore = await readFile(indexPath(project), "utf8");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
  assert.strictEqual(await readFile(agentPath(project), "utf8"), adapterBlock() + BODY);
  assert.strictEqual(await readFile(indexPath(project), "utf8"), projectIndexBefore);
  verify(pi);
  verify(ctx);
});

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project scope root: ELOOP" },
] satisfies ScopeRootsRelation[]) {
  test(`ISO-04 / D-MB-03: while the scope roots are ${relation.kind}, rewrites no agent file in either scope of a trusted project`, async (t) => {
    // arrange
    const { cwd, user, project } = await scopes(t);
    await seedAgent(user, "adapter");
    await seedAgent(project, "adapter");
    const before = await Promise.all([
      readFile(indexPath(user), "utf8"),
      readFile(indexPath(project), "utf8"),
    ]);
    const debugLines = captureDebugLog(t);
    const pi = inventory();
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
    when(() => ctx.cwd).thenReturn(cwd);
    const relate = mock<(cwd: string) => Promise<ScopeRootsRelation>>({
      exactParams: true,
      name: "relate",
    });
    when(() => relate(cwd)).thenResolve(relation);

    // act
    await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions({ relate }));

    // assert
    assert.strictEqual(await readFile(agentPath(user), "utf8"), adapterBlock() + BODY);
    assert.strictEqual(await readFile(agentPath(project), "utf8"), adapterBlock() + BODY);
    assert.deepStrictEqual(
      await Promise.all([readFile(indexPath(user), "utf8"), readFile(indexPath(project), "utf8")]),
      before,
    );
    assert.deepStrictEqual(
      debugLines.filter((line) => line.startsWith("[mcp]")),
      ["[mcp] agent grants skipped: this project's .pi folder is, or may be, the Pi agent folder"],
    );
    verify(pi);
    verify(ctx);
    verify(relate);
  });
}

test("ISO-04: while the scope roots are distinct, rewrites both scopes of a trusted project as before", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedAgent(user, "adapter");
  const projectRow = await seedAgent(project, "adapter");
  const pi = inventory();
  const ctx = contextFor(cwd, true);
  const relate = mock<(cwd: string) => Promise<ScopeRootsRelation>>({
    exactParams: true,
    name: "relate",
  });
  when(() => relate(cwd)).thenResolve({ kind: "distinct" });

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions({ relate }));

  // assert
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
  assert.deepStrictEqual(await readIndexRows(project), [swappedRow(projectRow, "builtin")]);
  verify(pi);
  verify(ctx);
  verify(relate);
});

test("NFR-2: a held user-scope lock skips the user scope and still rewrites the trusted project scope", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  await seedAgent(user, "adapter");
  const projectRow = await seedAgent(project, "adapter");
  const userIndexBefore = await readFile(indexPath(user), "utf8");
  const pi = inventory();
  const ctx = contextFor(cwd, true);

  // act
  await withLockedStateTransaction(user, () =>
    agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions()),
  );

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), adapterBlock() + BODY);
  assert.strictEqual(await readFile(indexPath(user), "utf8"), userIndexBefore);
  assert.deepStrictEqual(await readIndexRows(project), [swappedRow(projectRow, "builtin")]);
  verify(pi);
  verify(ctx);
});

test("NFR-2: a trust question that throws resolves the step after the user scope is rewritten", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedAgent(user, "adapter");
  await seedAgent(project, "adapter");
  const projectIndexBefore = await readFile(indexPath(project), "utf8");
  const pi = inventory();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  when(() => ctx.cwd).thenReturn(cwd);
  when(() => ctx.isProjectTrusted()).thenThrow(new Error("the trust store is unreadable"));

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
  assert.strictEqual(await readFile(indexPath(project), "utf8"), projectIndexBefore);
  verify(pi);
  verify(ctx);
});

test("MGRT-01: a scope with no agents index stays absent", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const pi = inventory();
  const ctx = contextFor(cwd, true);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  await assert.rejects(stat(user.extensionRoot), { code: "ENOENT" });
  await assert.rejects(stat(project.extensionRoot), { code: "ENOENT" });
  verify(pi);
  verify(ctx);
});

test("NFR-2: an unparseable user agents index changes nothing there and the project scope is still rewritten", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  await mkdir(user.extensionRoot, { recursive: true });
  await writeFile(indexPath(user), "{ not json", "utf8");
  const projectRow = await seedAgent(project, "adapter");
  const pi = inventory();
  const ctx = contextFor(cwd, true);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(indexPath(user), "utf8"), "{ not json");
  assert.deepStrictEqual(await readIndexRows(project), [swappedRow(projectRow, "builtin")]);
  verify(pi);
  verify(ctx);
});

test("T-04-13: an index with a corrupt row saves nothing and the step resolves", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  const target = agentPath(user);
  await writeAgent(target, adapterBlock() + BODY);
  await writeIndex(user, [storedRow(target, "adapter"), { plugin: "demo" }]);
  const indexBefore = await readFile(indexPath(user), "utf8");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
  assert.strictEqual(await readFile(indexPath(user), "utf8"), indexBefore);
  await assert.rejects(stat(user.stateJsonPath), { code: "ENOENT" });
  verify(pi);
  verify(ctx);
});

test("D-PO2-05 / D-MB-03: one start writes the active grant form and a changed value, and logs no value", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  const row = await seedOptionAgent(user, "adapter", cwd);
  await saveNote(user, cwd, "blue");
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), builtinBlock() + optionText("blue"));
  assert.deepStrictEqual(await readIndexRows(user), [
    withOptionBody(swappedRow(row, "builtin"), "blue"),
  ]);
  assert.deepStrictEqual(debugLines, []);
  verify(pi);
  verify(ctx);
});

for (const { label, plugins } of [
  { label: "the plugin is disabled", plugins: { demo: noteRecord(false) } },
  { label: "the scope records no such plugin", plugins: { other: noteRecord() } },
]) {
  test(`D-PO2-05: keeps the text of an agent when ${label}`, async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedOptionAgent(user, "adapter", cwd, plugins);
    await saveNote(user, cwd, "blue");
    const before = await filesOf(user);
    const pi = inventory();
    const ctx = contextFor(cwd, false);

    // act
    await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

    // assert
    assert.deepStrictEqual(await filesOf(user), before);
    verify(pi);
    verify(ctx);
  });
}

test("D-PO2-05: a start with no changed value takes no lock and writes nothing", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd);
  await saveNote(user, cwd, "core");
  const before = await filesOf(user);
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act: a step that asked for the held lock would log that it is held
  await withLockedStateTransaction(user, () =>
    agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions()),
  );

  // assert
  assert.deepStrictEqual(await filesOf(user), before);
  assert.deepStrictEqual(debugLines, []);
  verify(pi);
  verify(ctx);
});

test("D-PO2-05: a state.json that does not load keeps the text, blocks no swap, and leaves one debug line", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  const row = await seedOptionAgent(user, "adapter", cwd);
  await writeFile(user.stateJsonPath, "{ not json", "utf8");
  await saveNote(user, cwd, "blue");
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("builtin") }, stepOptions());

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), builtinBlock() + optionText("core"));
  assert.deepStrictEqual(await readIndexRows(user), [swappedRow(row, "builtin")]);
  assert.deepStrictEqual(debugLines, [
    "[mcp] agent options of the user scope left: its state.json can't be read: Error",
  ]);
  verify(pi);
  verify(ctx);
});

test("MGRT-02 / D-PO2-05: in a pi-subagents background child, reads nothing from the context and writes no value", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd);
  await saveNote(user, cwd, "blue");
  const before = await filesOf(user);
  const pi = inventory();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });

  // act
  await agentGrantsStep(
    { pi, ctx, snapshot: runFor("adapter") },
    stepOptions({ env: { PI_SUBAGENT_CHILD: "1" }, memoryServersOf: neverAsked }),
  );

  // assert
  assert.deepStrictEqual(await filesOf(user), before);
  verify(pi);
  verify(ctx);
});

test("D-LOC-01 / D-PO2-05: in a project Pi does not trust, writes a changed value only in the user scope", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  const userRow = await seedOptionAgent(user, "adapter", cwd);
  await seedOptionAgent(project, "adapter", cwd);
  await saveNote(user, cwd, "blue");
  const before = await filesOf(project);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

  // assert
  assert.deepStrictEqual(await readIndexRows(user), [withOptionBody(userRow, "blue")]);
  assert.deepStrictEqual(await filesOf(project), before);
  verify(pi);
  verify(ctx);
});

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project scope root: ELOOP" },
] satisfies ScopeRootsRelation[]) {
  test(`ISO-04 / D-PO2-05: while the scope roots are ${relation.kind}, writes no value in either scope`, async (t) => {
    // arrange
    const { cwd, user, project } = await scopes(t);
    await seedOptionAgent(user, "adapter", cwd);
    await seedOptionAgent(project, "adapter", cwd);
    await saveNote(user, cwd, "blue");
    const before = [await filesOf(user), await filesOf(project)];
    const pi = inventory();
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
    when(() => ctx.cwd).thenReturn(cwd);

    // act
    await agentGrantsStep(
      { pi, ctx, snapshot: runFor("adapter") },
      stepOptions({ relate: () => Promise.resolve(relation) }),
    );

    // assert
    assert.deepStrictEqual([await filesOf(user), await filesOf(project)], before);
    verify(pi);
    verify(ctx);
  });
}

test("GEN-02 / D-PO2-05: a scope of another generation keeps the texts of its agents", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd);
  await writeFile(user.stateJsonPath, '{"schemaVersion":99,"marketplaces":{}}\n', "utf8");
  await saveNote(user, cwd, "blue");
  const before = await filesOf(user);
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

  // assert
  assert.deepStrictEqual(await filesOf(user), before);
  assert.deepStrictEqual(debugLines, [
    "[mcp] agent options of the user scope left: its state.json can't be read: StateGenerationError",
  ]);
  verify(pi);
  verify(ctx);
});

test("NFR-2 / D-PO2-05: a held lock keeps the text until the next start", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd);
  await saveNote(user, cwd, "blue");
  const before = await filesOf(user);
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await withLockedStateTransaction(user, () =>
    agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions()),
  );

  // assert
  assert.deepStrictEqual(await filesOf(user), before);
  assert.deepStrictEqual(debugLines, [
    "[mcp] agent grants of the user scope skipped: its state lock is held",
  ]);
  verify(pi);
  verify(ctx);
});

test("D-PO2-07 / D-PO1-09: a saved value that no longer fits gives the reference back and reaches no debug line", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  const row = await seedOptionAgent(user, "adapter", cwd);
  await saveNote(user, cwd, ["unfit-value"]);
  const debugLines = captureDebugLog(t);
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

  // assert
  const reference = "${user_config.note}";
  assert.strictEqual(
    await readFile(agentPath(user), "utf8"),
    adapterBlock() + optionText(reference),
  );
  assert.deepStrictEqual(await readIndexRows(user), [withOptionBody(row, reference)]);
  assert.deepStrictEqual(debugLines, []);
  verify(pi);
  verify(ctx);
});

test("D-PO2-07: a file of saved values that cannot be read gives the reference back", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd);
  await writeFile(user.baseConfigJsonPath, "{ not json", "utf8");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

  // assert
  assert.strictEqual(
    await readFile(agentPath(user), "utf8"),
    adapterBlock() + optionText("${user_config.note}"),
  );
  verify(pi);
  verify(ctx);
});

test("D-PO2-07: a record whose options do not parse gives the reference back", async (t) => {
  // arrange
  const { cwd, user } = await scopes(t);
  await seedOptionAgent(user, "adapter", cwd, {
    demo: { ...noteRecord(), userConfig: { note: { type: "color" } } },
  });
  await saveNote(user, cwd, "blue");
  const pi = inventory();
  const ctx = contextFor(cwd, false);

  // act
  await agentGrantsStep({ pi, ctx, snapshot: runFor("adapter") }, stepOptions());

  // assert
  assert.strictEqual(
    await readFile(agentPath(user), "utf8"),
    adapterBlock() + optionText("${user_config.note}"),
  );
  verify(pi);
  verify(ctx);
});

test("D-PO5-04: asks for the servers without an entry in each scope, and a second start writes nothing", async (t) => {
  // arrange
  const { cwd, user, project } = await scopes(t);
  for (const locations of [user, project]) {
    const { memoryForm: _none, ...row } = memoryRow(agentPath(locations));
    await writeAgent(agentPath(locations), wholeGrantBlock() + BODY);
    await writeIndex(locations, [row]);
  }

  const pi = inventory();
  const inMemory = { user: new Set(["plugin_demo_stub_"]), project: new Set<string>() };
  const options = stepOptions({ memoryServersOf: (scope) => () => inMemory[scope] });
  const start = (): Promise<unknown> =>
    agentGrantsStep({ pi, ctx: contextFor(cwd, true), snapshot: runFor("adapter") }, options);

  // act
  await start();
  const afterFirst = await filesOf(user);
  await start();

  // assert
  assert.strictEqual(await readFile(agentPath(user), "utf8"), memoryBlock() + BODY);
  assert.deepStrictEqual(await readIndexRows(user), [memoryRow(agentPath(user))]);
  assert.strictEqual(await readFile(agentPath(project), "utf8"), wholeGrantBlock() + BODY);
  assert.deepStrictEqual(await filesOf(user), afterFirst);
  verify(pi);
});

describe("agentGrantsAfterLoad", () => {
  test("D-PO5-04: gives an agent its new grant when the load took the entry of the server away, and shows nothing", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    const { memoryForm: _none, ...row } = memoryRow(agentPath(user));
    await writeAgent(agentPath(user), wholeGrantBlock() + BODY);
    await writeIndex(user, [row]);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);
    const input = {
      pi: inventory(),
      ctx,
      snapshot: { ...snapshot, softDeps: runFor("adapter").softDeps },
    };
    const inMemory = new Set<string>();
    const options = loadOptions({ memoryServersOf: () => () => inMemory });

    // act
    await agentGrantsStep(input, options);
    inMemory.add("plugin_demo_stub_");
    await agentGrantsAfterLoad(input, options);

    // assert
    assert.strictEqual(await readFile(agentPath(user), "utf8"), memoryBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(user), [memoryRow(agentPath(user))]);
    assert.deepStrictEqual(shown, []);
  });

  /** The message of a load about the agent of the seeds that loses `echo`. */
  function leftOutMessage(...scopes: readonly ("user" | "project")[]): object {
    return {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        origin: { kind: "load" },
        severity: "warning",
        needsReload: false,
        kind: "mcp-config-notices",
        notices: scopes.map((scope) => ({
          kind: "agent-grant-left-out",
          scope,
          plugin: "demo",
          server: "plugin_demo_stub_",
          agent: NAME,
          serverTool: "mcp__plugin_demo_stub_",
          tools: ["echo"],
          starts: true,
        })),
      },
    };
  }

  test("D-PO5-04: names in one message each agent that lost a tool at the session start and at the end of the load, and the next load names none", async (t) => {
    // arrange
    const { cwd, user, project } = await scopes(t);
    await seedAgent(user, "adapter");
    await seedAgent(project, "builtin");
    const { shown, ctx, snapshot } = loadRecorder(cwd, true);
    const input = {
      pi: inventory(),
      ctx,
      snapshot: { ...snapshot, softDeps: runFor("adapter").softDeps },
    };
    const servers = new Set(["plugin_demo_stub_"]);
    const options = loadOptions({ memoryServersOf: () => () => servers });
    const load = async (): Promise<void> => {
      const earlier = await withLockedStateTransaction(project, () =>
        agentGrantsStep(input, options),
      );
      await agentGrantsAfterLoad(input, { ...options, earlier });
    };

    // act
    await load();
    await load();

    // assert
    assert.deepStrictEqual(shown, [leftOutMessage("user", "project")]);
  });

  test("NFR-3: writes nothing, asks for no lock, and shows nothing when each file is in line", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedAgent(user, "builtin");
    const before = await filesOf(user);
    const debugLines = captureDebugLog(t);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);

    // act: a step that asked for the held lock would log that it is held
    await withLockedStateTransaction(user, () =>
      agentGrantsAfterLoad({ pi: inventory(), ctx, snapshot }, loadOptions()),
    );

    // assert
    assert.deepStrictEqual(await filesOf(user), before);
    assert.deepStrictEqual([debugLines, shown], [[], []]);
  });

  test("D-PO5-04: names the agent of each scope whose lock is held, in one message, and the next load brings both in line", async (t) => {
    // arrange
    const { cwd, user, project } = await scopes(t);
    const userRow = await seedAgent(user, "adapter");
    const projectRow = await seedAgent(project, "adapter");
    const before = [await filesOf(user), await filesOf(project)];
    const { shown, ctx, snapshot } = loadRecorder(cwd, true);
    const load = (): Promise<void> =>
      agentGrantsAfterLoad({ pi: inventory(), ctx, snapshot }, loadOptions());

    // act
    await withLockedStateTransaction(user, () => withLockedStateTransaction(project, load));
    const afterHeld = [await filesOf(user), await filesOf(project)];
    await load();

    // assert
    assert.deepStrictEqual(afterHeld, before);
    assert.deepStrictEqual(shown, [notUpdatedMessage("user", "project")]);
    assert.deepStrictEqual(await readIndexRows(user), [swappedRow(userRow, "builtin")]);
    assert.deepStrictEqual(await readIndexRows(project), [swappedRow(projectRow, "builtin")]);
  });

  test("D-06: waits for the lock that another load holds, brings the agent in line, and shows nothing", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    const row = await seedAgent(user, "adapter");
    const debugLines = captureDebugLog(t);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);
    let release = (): void => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let holder: Promise<void> = Promise.resolve();
    await new Promise<void>((resolve) => {
      holder = withLockedStateTransaction(user, () => {
        resolve();
        return released;
      });
    });
    const waits: number[] = [];
    const wait = async (ms: number): Promise<void> => {
      waits.push(ms);
      if (waits.length === 2) {
        release();
        await holder;
      }
    };

    // act
    await agentGrantsAfterLoad({ pi: inventory(), ctx, snapshot }, loadOptions({ wait }));

    // assert
    assert.strictEqual(await readFile(agentPath(user), "utf8"), builtinBlock() + BODY);
    assert.deepStrictEqual(await readIndexRows(user), [swappedRow(row, "builtin")]);
    assert.deepStrictEqual([shown, debugLines], [[], []]);
    assert.deepStrictEqual(waits, [100, 100]);
  });

  test("D-06: gives up after two waits for a lock that stays held", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedAgent(user, "adapter");
    const debugLines = captureDebugLog(t);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);
    const waits: number[] = [];
    const wait = (ms: number): Promise<void> => {
      waits.push(ms);
      return Promise.resolve();
    };

    // act
    await withLockedStateTransaction(user, () =>
      agentGrantsAfterLoad({ pi: inventory(), ctx, snapshot }, loadOptions({ wait })),
    );

    // assert
    assert.deepStrictEqual(shown, [notUpdatedMessage("user")]);
    assert.deepStrictEqual(debugLines, [
      "[mcp] agent grants of the user scope skipped: its state lock is held",
    ]);
    assert.deepStrictEqual(waits, [100, 100]);
  });

  test("D-PO5-04: names no agent whose file is right while only its index row waits for the held lock", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    const row = storedRow(agentPath(user), "adapter");
    await writeAgent(agentPath(user), builtinBlock() + BODY);
    await writeIndex(user, [row]);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);
    const load = (): Promise<void> =>
      agentGrantsAfterLoad({ pi: inventory(), ctx, snapshot }, loadOptions());

    // act
    await withLockedStateTransaction(user, load);
    const rowsWhileHeld = await readIndexRows(user);
    await load();

    // assert
    assert.deepStrictEqual(shown, []);
    assert.deepStrictEqual(rowsWhileHeld, [row]);
    assert.deepStrictEqual(await readIndexRows(user), [swappedRow(row, "builtin")]);
  });

  test("D-PO5-04: without pi-subagents, neither waits for a held lock nor names an agent", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedAgent(user, "adapter");
    const before = await filesOf(user);
    const debugLines = captureDebugLog(t);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);
    const softDeps = { ...snapshot.softDeps, piSubagentsLoaded: false };
    const waits: number[] = [];
    const wait = (ms: number): Promise<void> => {
      waits.push(ms);
      return Promise.resolve();
    };

    // act
    await withLockedStateTransaction(user, () =>
      agentGrantsAfterLoad(
        { pi: inventory(), ctx, snapshot: { ...snapshot, softDeps } },
        loadOptions({ wait }),
      ),
    );

    // assert
    assert.deepStrictEqual(await filesOf(user), before);
    assert.deepStrictEqual([shown, waits], [[], []]);
    assert.deepStrictEqual(debugLines, [
      "[mcp] agent grants of the user scope skipped: its state lock is held",
    ]);
  });

  test("RECON-05: the run at the session start names no agent while the lock is held", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedAgent(user, "adapter");
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);

    // act
    await withLockedStateTransaction(user, () =>
      agentGrantsStep({ pi: inventory(), ctx, snapshot }, stepOptions()),
    );

    // assert
    assert.deepStrictEqual(shown, []);
  });

  test("D-MB-12: in a pi-subagents background child, reads nothing from the context and shows nothing", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedAgent(user, "adapter");
    const before = await filesOf(user);
    const { shown, snapshot } = loadRecorder(cwd, false);
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });

    // act
    await agentGrantsAfterLoad(
      { pi: inventory(), ctx, snapshot },
      loadOptions({ env: { PI_SUBAGENT_CHILD: "1" }, memoryServersOf: neverAsked }),
    );

    // assert
    assert.deepStrictEqual(await filesOf(user), before);
    assert.deepStrictEqual(shown, []);
    verify(ctx);
  });

  test("NFR-2: a failure under the lock leaves one debug line, changes no file, and names no agent", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    const { memoryForm: _none, ...row } = memoryRow(agentPath(user));
    await writeAgent(agentPath(user), wholeGrantBlock() + BODY);
    await writeIndex(user, [row]);
    const before = await filesOf(user);
    const { shown, ctx, snapshot } = loadRecorder(cwd, false);
    const softDeps = runFor("adapter").softDeps;
    const debugLines = captureDebugLog(t);
    let lookups = 0;
    const failsUnderLock = (): ReadonlySet<string> => {
      lookups += 1;
      if (lookups > 1) {
        throw new Error("the servers are unknown");
      }

      return new Set(["plugin_demo_stub_"]);
    };

    // act
    await agentGrantsAfterLoad(
      { pi: inventory(), ctx, snapshot: { ...snapshot, softDeps } },
      loadOptions({ memoryServersOf: () => failsUnderLock }),
    );

    // assert
    assert.deepStrictEqual(await filesOf(user), before);
    assert.deepStrictEqual(debugLines, [
      "[mcp] agent grants of the user scope skipped: the servers are unknown",
    ]);
    assert.deepStrictEqual(shown, []);
  });

  test("NFR-2: a notice that cannot be shown leaves one debug line and the load goes on", async (t) => {
    // arrange
    const { cwd, user } = await scopes(t);
    await seedAgent(user, "adapter");
    const { ctx, snapshot } = loadRecorder(cwd, false);
    const entrySink = {
      appendEntry: () => {
        throw new Error("the session is gone");
      },
    };
    const debugLines = captureDebugLog(t);

    // act
    await withLockedStateTransaction(user, () =>
      agentGrantsAfterLoad(
        { pi: inventory(), ctx, snapshot: { ...snapshot, entrySink } },
        loadOptions(),
      ),
    );

    // assert
    assert.deepStrictEqual(debugLines, [
      "[mcp] agent grants of the user scope skipped: its state lock is held",
      "[mcp] notices about agents not shown: the session is gone",
    ]);
  });
});
