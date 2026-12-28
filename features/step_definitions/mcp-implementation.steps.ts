/**
 * @fileoverview Steps about the MCP implementation a profile Pi runs: the
 * profile Pi that runs the profile's implementation, also with one
 * environment variable set when it starts, or with its debug log on and its
 * session saved, the built-in stand-in
 * that serves a stub server to Pi's built-in MCP, the wait for the first
 * listing of a stub's tools, the allowance of a project's plugin servers,
 * turning Pi's built-in MCP off in the user's
 * settings, the restarts that switch the implementation while the sandbox and
 * the installed plugins stay, and the MCP servers extensions registered with
 * Pi (DUAL-01).
 *
 * A scenario that uses these steps runs under both profiles without naming
 * an implementation. A restart stops the scenario's profile Pi and starts
 * another, which the world checks against the implementation its launch
 * implies (DUAL-02). The new Pi's first session becomes the last session
 * results, as a reload or a new session does, so the session steps read its skills and
 * results.
 */

import assert from "node:assert/strict";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { nameStandInServer } from "../lib/builtin-mcp-stand-in/servers.ts";
import { allowProjectServersForUser } from "../lib/mcp-configuration.ts";
import { mcpImplementationLaunch, waitForStubListing } from "../lib/mcp-implementation.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../lib/pi-launch-environment.ts";
import { expandTokens } from "../lib/run-tokens.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../support/world.ts";

import type { PiRestart, ScenarioWorld } from "../support/world.ts";

// A restarted Pi's first session is kept as a new session's is.
async function restart(world: ScenarioWorld, change: PiRestart): Promise<void> {
  const report = await world.restartPi(change);
  world.recordResults(report.payloads, "session");
  world.skills = report.skills;
}

// P1-DC-05: the stand-in reads its list when the profile Pi's session
// starts, so this precedes the profile Pi. Under the adapter profile no
// stand-in loads, and the list it writes has no effect.
Given(
  "a stand-in registers the stub mcp server {string} of the plugin {string} with pi's built-in mcp",
  async function (this: ScenarioWorld, server: string, plugin: string) {
    await nameStandInServer(this, { plugin, server });
  },
);

Given(
  "pi runs with the scripted model and the mcp implementation",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile(mcpImplementationLaunch(this.mcpProfile));
  },
);

// D-SI-01: as above, with this project's .pi folder as the agent folder, so
// both scope roots are one folder.
Given(
  "pi runs with the scripted model, the mcp implementation, and its agent folder at this project's .pi folder",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      ...mcpImplementationLaunch(this.mcpProfile),
      agentFolder: "this project's .pi folder",
    });
    assert.strictEqual(this.scopeRoot("user"), this.scopeRoot("project"));
  },
);

// D-PO5-04: Pi declares a deferred tool, such as one of a server in memory, only
// once its `tool_search` loads it, and Pi has that tool only when it is named.
Given(
  "pi runs with the scripted model, the mcp implementation, and the tool allowlist {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, allowlist: string) {
    await this.usePiWithProfile({
      ...mcpImplementationLaunch(this.mcpProfile),
      toolAllowlist: allowlist.split(","),
    });
  },
);

// A profile Pi's environment is fixed when it starts, so a command that reads
// a variable, such as an install that withholds a credential (AVAR-05), runs
// in a Pi started with it. The extension that sets the variable loads first,
// so the variable is there when the real extension loads, as one from the
// user's shell is. The variable is never set in this worker. The launch file
// lies in the sandbox home, which the next scenario's `Before()` empties, so no
// release removes it.
Given(
  "pi runs with the scripted model, the mcp implementation, and the environment variable {string} set to {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, variable: string, value: string) {
    const variables = { [variable]: value };
    const launch = mcpImplementationLaunch(this.mcpProfile);
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      ...launch,
      leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

// D-PO4-05: a scenario that looks for a secret reads everything this Pi writes:
// its debug log, on from the first load, and its saved session.
Given(
  "pi runs with the scripted model, the mcp implementation, and its debug log on, and saves its session",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const variables = { PI_CLAUDE_MARKETPLACE_DEBUG: "1" };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      ...mcpImplementationLaunch(this.mcpProfile),
      leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
      session: "saved",
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

// The plugin is the argument the stub logs, with run tokens expanded, as in
// pi-mcp-adapter's listing wait.
Given(
  "the mcp implementation has listed the tools of the stub mcp server {string} of the plugin {string}",
  async function (this: ScenarioWorld, server: string, pluginText: string) {
    const plugin = expandTokens(pluginText, this.tokens);
    await waitForStubListing(this.mcpProfile, this.pi, this.profileHarness(), plugin, server);
  },
);

// pi-mcp-adapter runs a trusted project's servers only with the user's allow
// setting (D-CF6-03); Pi's built-in MCP asks only for trust (BLT-03, D-MB-09).
// The setting is read when a session starts, so this precedes the profile Pi.
Given(
  "the mcp implementation allows the project's plugin mcp servers",
  async function (this: ScenarioWorld) {
    if (this.mcpProfile === "adapter") {
      await allowProjectServersForUser(this);
    }
  },
);

// Pi reads its settings when it starts, so this precedes the profile Pi.
Given("the user's pi settings turn off pi's built-in mcp", async function (this: ScenarioWorld) {
  await this.turnOffBuiltinMcpBeforeStart();
});

When(
  "the user restarts pi without pi-mcp-adapter",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await restart(this, "without-adapter");
  },
);

When(
  "the user restarts pi with pi-mcp-adapter",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await restart(this, "with-adapter");
  },
);

// P1-DC-08: the harness edits the settings as the user would; D-MB-01 binds
// the extension, not the user.
When(
  "the user restarts pi with pi's built-in mcp turned on",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await restart(this, "builtin-on");
  },
);

When(
  "the user restarts pi with no mcp",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await restart(this, "no-mcp");
  },
);

// D-MB-02: the whole list of the MCP servers that extensions registered with
// Pi, by name in Pi's order, as the last registry probe report holds it.
Then("pi lists these registered mcp servers:", function (this: ScenarioWorld, table: DataTable) {
  const snapshot = this.registrySnapshot;
  if (snapshot === undefined) {
    assert.fail("no step listed the mcp tools pi offers");
  }

  const rows = snapshot.mcpServers.map(({ name }) => [name]);
  assert.deepStrictEqual([["name"], ...rows], table.raw());
});
