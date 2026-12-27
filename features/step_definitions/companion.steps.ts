/**
 * @fileoverview Steps about the companion extensions of a profile Pi:
 * starting it with the companions a scenario names (HAR-01, D-CF1-15), beside
 * extra models of the scripted provider (D-CPL4-09), with a variable in its
 * environment (D-CPL4-04), in a trusted or an untrusted project (D-CF1-07, HAR-06), in a subdirectory of the
 * project whose name the scenario chooses, with a tool allowlist (D-RG4-01),
 * and starting it as a pi-subagents background child with no companion
 * (D-BG-10). Before pi starts, a scenario can write pi-subagents' settings so
 * that a foreground workflow runs its children in pi's own process (D-RG4-02).
 *
 * Each companion loads from the `pi.extensions` entry of its package in the
 * optional peer cache, at the declared floor. A companion that loaded lists
 * at least one command from its own package. Pi trusts a project that holds
 * no trust-requiring resource, whatever its trust store says, so a scenario
 * that compares trust gives the project a pi settings file.
 */

import assert from "node:assert/strict";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given } from "@cucumber/cucumber";

import { isInPeerCache, parseCompanionName, resolveCompanion } from "../lib/companions.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../lib/pi-launch-environment.ts";
import { readRegistrySnapshot, REGISTRY_PROBE_COMMAND } from "../lib/pi-registry-probe/snapshot.ts";
import { listedCommands } from "../lib/pi-rpc.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../support/world.ts";

import type { SecondProvider } from "../lib/scripted-model/extension.ts";
import type { ScenarioWorld } from "../support/world.ts";

// Pi loads every extension twice in a project that needs a trust decision,
// once to ask the extensions and once with the decision, so this start gets
// two trusted starts' budget. With a cold compile cache and a loaded runner,
// it overran the 30-second default.
const UNTRUSTED_START_TIMEOUT_MS = 2 * PROFILE_PI_START_TIMEOUT_MS;

// The companions of a table with the one column `companion`.
function companionsOf(table: DataTable): string[] {
  const [header, ...rows] = table.raw();
  assert.deepStrictEqual(header, ["companion"]);
  return rows.map(([name]) => name ?? "");
}

// The names that a table lists for a kind, when each row has one of `kinds`.
function namesByKind<Kind extends string>(
  table: DataTable,
  kinds: readonly Kind[],
): (kind: Kind) => string[] {
  const [header, ...rows] = table.raw();
  assert.deepStrictEqual(header, ["kind", "name"]);
  const unknown = rows.map(([kind]) => kind).filter((kind) => !kinds.some((one) => one === kind));
  assert.deepStrictEqual(unknown, []);
  return (wanted) => rows.filter(([kind]) => kind === wanted).map(([, name = ""]) => name);
}

// The names of a table that lists extra models and companions, each row with
// its kind.
function modelsAndCompanionsOf(table: DataTable): { models: string[]; companions: string[] } {
  const namesOf = namesByKind(table, ["model", "companion"]);
  return { models: namesOf("model"), companions: namesOf("companion") };
}

// Starts the profile Pi with the companions `companionNames`, trusting the
// project or not, in `start.workingSubdirectory` of the project when one is
// named, with `start.toolAllowlist` when one is named, and with
// `start.variables` in its environment, and asserts that each companion loaded
// and that the variables arrived. The world loads them in a fixed order, whatever order the
// scenario names them in (HAR-01).
async function startWithCompanions(
  world: ScenarioWorld,
  companionNames: readonly string[],
  trust: "trusted" | "untrusted",
  start: {
    readonly workingSubdirectory?: string;
    readonly toolAllowlist?: readonly string[];
    readonly reasoningModel?: true;
    readonly models?: readonly string[];
    readonly secondProvider?: SecondProvider;
    readonly session?: "saved";
    readonly variables?: Readonly<Record<string, string>>;
  } = {},
): Promise<void> {
  const names = companionNames.map(parseCompanionName);
  const { variables, ...options } = start;
  if (variables !== undefined) {
    await writeLaunchEnvironment(world.tokens.home, variables);
  }

  await world.usePiWithProfile({
    companions: names,
    trust,
    ...options,
    ...(variables === undefined ? {} : { extraExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION] }),
  });
  if (variables !== undefined) {
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(world.profileHarness()), [
      variables,
    ]);
  }

  const { response } = await world.pi.request({ type: "get_commands" });
  const commands = listedCommands(response);
  const companions = await Promise.all(names.map((name) => resolveCompanion(name)));
  const loaded = companions.map(({ name, root }) => ({
    name,
    loaded: commands.some(
      ({ sourcePath }) => sourcePath?.startsWith(`${root}${path.sep}`) === true,
    ),
  }));
  assert.deepStrictEqual(
    loaded,
    names.map((name) => ({ name, loaded: true })),
  );
}

// HAR-06: `.pi/settings.json` is a trust-requiring resource, so with it the
// trust store entry alone decides whether Pi trusts the project.
Given("the project holds a pi settings file", async function (this: ScenarioWorld) {
  const file = path.join(this.scopeRoot("project"), "settings.json");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, "{}\n", { flag: "wx" });
  this.onRelease(() => rm(file, { force: true }));
  assert.strictEqual(await readFile(file, "utf8"), "{}\n");
});

Given(
  "pi runs with the scripted model and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    await startWithCompanions(this, companionsOf(table), "trusted");
  },
);

// D-RG6-04: a fork's child thinks at a level only with a model that reasons.
Given(
  "pi runs with a scripted model that reasons and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    await startWithCompanions(this, companionsOf(table), "trusted", { reasoningModel: true });
  },
);

// D-RG7-06: a fork's child runs on a model of the scripted model's own.
Given(
  "pi runs with the scripted model, the extra model {string}, and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, model: string, table: DataTable) {
    await startWithCompanions(this, companionsOf(table), "trusted", { models: [model] });
  },
);

// D-CPL4-09: a plugin's agent runs on one of several models of a family.
Given(
  "pi runs with the scripted model, these extra models, and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    const { models, companions } = modelsAndCompanionsOf(table);
    await startWithCompanions(this, companions, "trusted", { models });
  },
);

// D-CPL4-02: another provider with a key offers models of the same families.
Given(
  "pi runs with the scripted model, a provider {string} with a key, and these models and companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, provider: string, table: DataTable) {
    const namesOf = namesByKind(table, ["model", "model of the other provider", "companion"]);
    await startWithCompanions(this, namesOf("companion"), "trusted", {
      models: namesOf("model"),
      secondProvider: {
        provider,
        hasKey: true,
        models: namesOf("model of the other provider"),
      },
    });
  },
);

// D-CPL4-04: a variable of Pi's environment selects the model of subagents.
Given(
  "pi inherits the variable {string} set to {string} and runs with the scripted model, these extra models, and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, name: string, value: string, table: DataTable) {
    const { models, companions } = modelsAndCompanionsOf(table);
    await startWithCompanions(this, companions, "trusted", {
      models,
      variables: { [name]: value },
    });
  },
);

// D-RG7-04: a restart continues a session of a Pi with companions.
Given(
  "pi runs with the scripted model, these extra models, and these companions, and saves its session:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    const { models, companions } = modelsAndCompanionsOf(table);
    await startWithCompanions(this, companions, "trusted", { models, session: "saved" });
  },
);

// The subdirectory holds no trust-requiring resource, so Pi trusts it.
Given(
  "pi runs in the project subdirectory {string} with the scripted model and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    await startWithCompanions(this, companionsOf(table), "trusted", { workingSubdirectory: name });
  },
);

// D-RG4-01: Pi lists only the tools the allowlist names, so a companion tool
// the list leaves out is not in Pi's tool list. The registry probe reports
// the tools Pi lists.
Given(
  "pi runs with the scripted model, the tool allowlist {string}, and these companions:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, allowlist: string, table: DataTable) {
    const toolAllowlist = allowlist.split(",");
    await startWithCompanions(this, companionsOf(table), "trusted", { toolAllowlist });
    const { entries } = await this.pi.request({
      type: "prompt",
      message: `/${REGISTRY_PROBE_COMMAND}`,
    });
    const byName = (left: string, right: string): number => left.localeCompare(right);
    const listed = readRegistrySnapshot(entries).allTools.map(({ name }) => name);
    assert.deepStrictEqual(listed.sort(byName), [...toolAllowlist].sort(byName));
  },
);

// D-RG4-02: pi-subagents reads its settings file when it loads, so these
// steps come before the step that starts pi. With `asyncByDefault` false, a
// foreground workflow runs its children in pi's own process, each approved
// through a `subagent_launch` call. pi-subagents takes a top-level `tasks` or
// `chain` only with workflow scripts disabled, which also removes the named
// workflows.
async function writeSubagentSettings(
  world: ScenarioWorld,
  settings: Readonly<Record<string, unknown>>,
): Promise<void> {
  const file = path.join(world.tokens.agentDir, "extensions", "subagent", "config.json");
  const text = `${JSON.stringify(settings)}\n`;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text, { flag: "wx" });
  world.onRelease(() => rm(file, { force: true }));
  assert.strictEqual(await readFile(file, "utf8"), text);
}

Given(
  "pi-subagents runs the children of a foreground workflow in pi's own process",
  async function (this: ScenarioWorld) {
    await writeSubagentSettings(this, { asyncByDefault: false });
  },
);

Given(
  "pi-subagents runs the children of a foreground workflow in pi's own process, with workflow scripts disabled",
  async function (this: ScenarioWorld) {
    await writeSubagentSettings(this, {
      asyncByDefault: false,
      disabledFeatures: ["workflow-scripts"],
    });
  },
);

// D-BG-10: the marker is in the spawn environment, as pi-subagents' runner
// sets it before any extension loads, so every extension of this Pi reads a
// background child. No companion loads, so no command comes from the
// optional peer cache.
Given(
  "pi runs with the scripted model as a pi-subagents background child",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({ companions: [], subagentChild: true });
    const { response } = await this.pi.request({ type: "get_commands" });
    const fromPeerCache = listedCommands(response).filter(
      ({ sourcePath }) => sourcePath !== undefined && isInPeerCache(sourcePath),
    );
    assert.deepStrictEqual(fromPeerCache, []);
  },
);

// D-RG5-07: the stand-in background child gets the tool limits of the run
// that started it as the raw value the doc string states, a JSON list or text
// that cannot be read, as pi-subagents' runner copies the launching Pi's
// environment.
Given(
  "pi runs with the scripted model as a pi-subagents background child that inherits this tool limits value:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, value: string) {
    await this.usePiWithProfile({
      companions: [],
      subagentChild: true,
      runSettingsVariable: value,
    });
  },
);

// D-RG5-07 / D-RG6-04: pi-subagents writes the extension bindings of a launch
// into the environment of each child it starts, so the stand-in background
// child gets the raw value the doc string states, readable or not.
Given(
  "pi runs with the scripted model as a pi-subagents background child with these extension bindings:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, value: string) {
    await this.usePiWithProfile({
      companions: [],
      subagentChild: true,
      extensionBindings: value,
    });
  },
);

// D-RG6-04: a user who loads the extension only with Pi's `--extension` flag
// gets a background fork's child without it. The fork's agent still names the
// child entry, so pi-subagents loads that entry alone.
Given(
  "pi runs with the scripted model as a pi-subagents background child that loads only the child entry of this extension, with these extension bindings:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, value: string) {
    await this.usePiWithProfile({
      companions: [],
      subagentChild: true,
      extensionBindings: value,
      forkChildEntryOnly: true,
    });
  },
);

// D-RG6-04: a background child loads the user's extensions, so it can hold
// pi-dynamic-workflows' `workflow` tool beside the bindings of its launch.
Given(
  "pi runs with the scripted model and pi-dynamic-workflows as a pi-subagents background child with these extension bindings:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, value: string) {
    await this.usePiWithProfile({
      companions: ["pi-dynamic-workflows"],
      subagentChild: true,
      extensionBindings: value,
    });
  },
);

// D-RG5-07: a Pi that a Bash command of a limited run starts copies the
// variable too, but carries no background-child marker.
Given(
  "pi runs with the scripted model outside pi-subagents and inherits this tool limits value:",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, value: string) {
    await this.usePiWithProfile({ companions: [], runSettingsVariable: value });
  },
);

// D-CF1-07: an untrusted profile Pi starts with no entry in Pi's trust store.
Given(
  "pi runs with the scripted model and these companions in an untrusted project:",
  { timeout: UNTRUSTED_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    await startWithCompanions(this, companionsOf(table), "untrusted");
    await assert.rejects(access(path.join(this.tokens.agentDir, "trust.json")), {
      code: "ENOENT",
    });
  },
);
