/** @fileoverview HTTP hook policies in the scenario's configs and their refusal notices, proxy and request guards. */

import assert from "node:assert/strict";
import { symlink } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { GITHUB_REDIRECT_EXTENSION, readRedirectLog } from "../../lib/github-redirect/extension.ts";
import { parseRecordingHooks, publishRecordingHooks } from "../../lib/hook-files.ts";
import { HTTP_HOOK_NETWORK_EXTENSION, HTTP_HOOK_NETWORK_LOG } from "../../lib/http-hook-network.ts";
import { writeLayerText } from "../../lib/layer-config.ts";
import { claudePluginPayloads } from "../../lib/pi-commands.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../../lib/pi-launch-environment.ts";
import { readLogLinesSince } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS, type ScenarioWorld } from "../../support/world.ts";

function expandServer(world: ScenarioWorld, text: string): string {
  assert.ok(world.httpHookServer);
  return text.replaceAll("{http hook server}", world.httpHookServer.origin);
}

Given(
  "the published plugin {string} of the marketplace {string} has these http hooks on localhost:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    assert.ok(this.httpHookServer);
    const origin = new URL(this.httpHookServer.origin);
    origin.hostname = "localhost";
    const hooks = parseRecordingHooks(table.raw(), origin.origin);
    await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Given(
  "the {word} scope's {word} config lists the http hook pattern {string}",
  async function (this: ScenarioWorld, scope: string, layer: string, pattern: string) {
    assert.ok(layer === "base" || layer === "local");
    const file = layer === "base" ? "claude-plugins.json" : "claude-plugins.local.json";
    await writeLayerText(
      path.join(this.scopeRoot(scope), file),
      JSON.stringify({ allowedHttpHookUrls: [expandServer(this, pattern)] }),
    );
  },
);

async function assertInterceptorReady(world: ScenarioWorld): Promise<void> {
  const log = await readRedirectLog(world.profileHarness());
  assert.ok(log.length > 0);
  for (const line of log) {
    assert.deepStrictEqual(line, {
      decision: "loaded",
      pid: world.pi.pid,
      configured: false,
      tokenVariables: [],
    });
  }
}

Given(
  "pi runs with the scripted model and refuses all nonlocal requests without a proxy",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const variables = {
      HTTP_PROXY: "",
      HTTPS_PROXY: "",
      ALL_PROXY: "",
      NO_PROXY: "",
      http_proxy: "",
      https_proxy: "",
      all_proxy: "",
      no_proxy: "",
    };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION, GITHUB_REDIRECT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
    await assertInterceptorReady(this);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} checks bash at the metadata address {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, address: string) {
    await assertInterceptorReady(this);
    assert.strictEqual(address, "169.254.169.254");
    await publishRecordingHooks(this.requirePublished(name), plugin, [
      {
        name: "check",
        event: "PreToolUse",
        matcher: "Bash",
        type: "http",
        url: `http://${address}/`,
      },
    ]);
  },
);

Given("the nonlocal request guard is active", async function (this: ScenarioWorld) {
  await assertInterceptorReady(this);
});

// A proxy receives an absolute URL, which has no route on this server and gets a 404.
// The request history captures both proxied and direct arrivals.
Given(
  "pi runs with the scripted model and uses the http hook server as a rejecting proxy",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    assert.ok(this.httpHookServer);
    const variables = { HTTP_PROXY: this.httpHookServer.origin };
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      extraExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has these http hooks with user {string} and password {string}:",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    user: string,
    password: string,
    table: DataTable,
  ) {
    assert.ok(this.httpHookServer);
    const origin = new URL(this.httpHookServer.origin);
    origin.username = user;
    origin.password = password;
    const hooks = parseRecordingHooks(table.raw(), origin.href.slice(0, -1));
    await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} checks bash with an extra slash before the credentials {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, credentials: string) {
    assert.ok(this.httpHookServer);
    const origin = new URL(this.httpHookServer.origin);
    const url = `http:///${credentials}@${origin.host}/Check`;
    assert.strictEqual(new URL(url).origin, origin.origin);
    await publishRecordingHooks(this.requirePublished(name), plugin, [
      { name: "check", event: "PreToolUse", matcher: "Bash", type: "http", url },
    ]);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} checks bash on port zero with an invalid header",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    await publishRecordingHooks(this.requirePublished(name), plugin, [
      {
        name: "check",
        event: "PreToolUse",
        matcher: "Bash",
        type: "http",
        url: "http://127.0.0.1:0/",
        headers: { "bad header": "invalid" },
      },
    ]);
  },
);

Given("the user's local config links to a missing file", async function (this: ScenarioWorld) {
  await symlink("missing.json", path.join(this.scopeRoot("user"), "claude-plugins.local.json"));
});

async function assertPrivateNetworkReady(world: ScenarioWorld): Promise<void> {
  assert.ok(world.httpHookServer);
  const logs = await readLogLinesSince(world.profileHarness(), new Map());
  const events = logs.get(HTTP_HOOK_NETWORK_LOG);
  assert.ok(events?.length);
  const { port } = new URL(world.httpHookServer.origin);
  for (const event of events) {
    assert.strictEqual(event, `ready ${world.pi.pid} ${port}`);
  }
}

Given(
  "pi runs with the scripted model and a local stand-in for private http destinations",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    assert.ok(this.httpHookServer);
    await writeLaunchEnvironment(this.tokens.home, {
      HTTP_HOOK_FIXTURE_PORT: new URL(this.httpHookServer.origin).port,
    });
    await this.usePiWithProfile({
      companions: [],
      leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION, HTTP_HOOK_NETWORK_EXTENSION],
    });
    await assertPrivateNetworkReady(this);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} checks bash at the private destination {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, host: string) {
    await assertPrivateNetworkReady(this);
    assert.ok(host === "10.0.0.5" || host === "private.test");
    await publishRecordingHooks(this.requirePublished(name), plugin, [
      {
        name: "check",
        event: "PreToolUse",
        matcher: "Bash",
        type: "http",
        url: `http://${host}/Check?q=yes`,
      },
    ]);
  },
);

Given(
  "the local stand-in for private http destinations is active",
  async function (this: ScenarioWorld) {
    await assertPrivateNetworkReady(this);
  },
);

Then(
  "the private http stand-in records only {string}",
  function (this: ScenarioWorld, event: string) {
    assert.deepStrictEqual(this.requireTurn().logs.get(HTTP_HOOK_NETWORK_LOG), [event]);
  },
);

Then("pi attempts no nonlocal requests", async function (this: ScenarioWorld) {
  await assertInterceptorReady(this);
});

Then(
  "the http hook turn reveals none of these values:",
  function (this: ScenarioWorld, table: DataTable) {
    const [header, ...rows] = table.raw();
    assert.deepStrictEqual(header, ["value"]);
    const turn = this.requireTurn();
    const output = JSON.stringify([turn.records, turn.logs, this.pi.stderrText]);
    assert.deepStrictEqual(
      rows.filter(([value]) => value === undefined || output.includes(value)),
      [],
    );
  },
);

Then("the http hook server has received no requests", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  assert.deepStrictEqual(this.httpHookServer.requests, []);
});

Then("the user sees this http hook refusal:", function (this: ScenarioWorld, message: string) {
  const entries = this.requireTurn().records.flatMap(({ type, entry }) =>
    type === "entry_appended" &&
    entry &&
    typeof entry === "object" &&
    "customType" in entry &&
    entry.customType === "claude-plugin" &&
    "data" in entry
      ? [{ customType: entry.customType, data: entry.data }]
      : [],
  );
  assert.deepStrictEqual(claudePluginPayloads(entries), [
    {
      schemaVersion: 1,
      origin: { kind: "hook" },
      kind: "hook-notice",
      severity: "info",
      needsReload: false,
      text: expandServer(this, message),
    },
  ]);
  this.markTurnCompared();
});
