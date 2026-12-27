// Owner for edge/handlers/plugin/info.ts (MOD-09).
//
// The shim runs the shared prelude, scans its positionals against the flag set
// the catalog derives for this verb, and rejects three ways: an unrecognised
// long flag, a positional count other than one, and an empty or malformed
// reference.
//
// Which parser this module calls decides its arity and flag answers, and this
// one reaches `parseArgs` through `withParsedArgs` and never calls
// `extractLocalFlag`. Consequences:
//   * exactly one non-flag positional is accepted; zero IS rejected and two or
//     three ARE rejected, both by the handler's own `!== 1` count guard and
//     both with the same sentence;
//   * the scope-target flag reaches the positional list as an ordinary token,
//     where the handler's own long-flag scan claims it, so a scope flag and the
//     scope-target flag supplied together are rejected before any workflow
//     call.
//
// D-116-05 (O3) places this handler in Group C: `getPluginInfo` is reached by
// direct import with no injection point, so a delegating case cannot state an
// exact argument list against it. Delegation is observed instead as one minimal
// effect -- the single emission naming the seeded plugin. The row grammar rides
// along because a whole-value comparison is the house form;
// test/orchestrators/plugin/info.test.ts owns that grammar.
//
// The negative half of D-116-06 is proven in full. Every rejecting case sizes
// the boundary at one emission and NO stated `cwd`; both scopes
// are seeded, so a workflow that did run would have a marketplace to project
// and a cascade to emit. No on-disk footprint is asserted beside
// `verifyBoundary()`: this read-only surface writes nothing at any time, so an
// unchanged-tree assertion would pass whether or not the workflow ran.
//
// Boundary reads, which differ between the two emission paths:
//   * a rejection reads `ctx.ui` once and `ctx.cwd` never -- `notifyUsageError`
//     writes straight to the channel;
//   * a delegating command reads `ctx.ui` once, `ctx.cwd` once, and asks
//     `ctx.isProjectTrusted()` once, because the status lookup it hands info
//     carries the project's trust (BLT-05, D-MB-09). The strict context
//     verifies that single question, and the untrusted case shows its answer
//     reaching the status stamp.
// Neither path reads the tool list: the projection renders from the command
// run's soft-dependency snapshot (D-05).
//
// NFR-5, scoped: the fetch flag exists to warm a clone cache, so this surface
// is offline only while the flag is ABSENT, and the claim is stated that way.
// `globalThis.fetch` is not the watched door. The trap replaces
// `https.request`, Node's in-process HTTPS client. The row with the flag
// clones in a git child process that `platform/git-process.ts` starts
// (D-SG-01, SG-TRN-01), and the trap does not see that process. That row's
// `{network unreachable}` is git's own failure to reach the closed loopback
// port its source names. So the zero asserted over the cold git-source
// fixture without the flag guards in-process HTTP only, and the offline row
// (`(remote)`, `components: not resolved`) shows that no clone ran. A
// path-source plugin runs no git with or without the flag, so a zero there
// would be unfalsifiable and none is asserted.
//
// Both scope roots are values this file chose: `<cwd>/.pi` for the project
// scope and `<HOME>/.pi/agent` for the user scope, with the agent-directory
// variable DELETED rather than overwritten, because `getAgentDir()` reads it
// ahead of `homedir()` and an ambient value would defeat a hermetic HOME
// (SC-1). Each scope declares the SAME plugin at a different version, so a row
// projected from the wrong scope is visible in the emission.
//
// This pair makes no exhaustiveness claim: `edge/handlers/plugin/info.ts`
// contains no `switch` and no closed-union dispatch, so a missing-arm plant has
// no target here. No case asserts the absence of direct process output (ESLint
// and fallow own that), none restates the tokenizer diagnostics owned by
// test/edge/args.test.ts, none re-proves the prelude owned by
// test/edge/handlers/plugin/shared.test.ts, and none re-pins the catalog
// contents owned by test/architecture/flag-catalog-drift.test.ts -- the
// accepted flag names are TAKEN from that catalog rather than restated, so a
// rename follows the catalog instead of failing here.

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { when } from "strong-mock";

import { parseFlagNames } from "../../../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import { makePluginInfoHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import {
  noStatusReaders,
  statusReaders,
  statusSnapshot,
} from "../../../platform/mcp-status-seed.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import { buildInstalledPluginRecord, mergeMarketplaceIntoState } from "../marketplace-seed.ts";

import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

/**
 * The long flags the catalog marks parse-accepted for this verb, in the form a
 * user types them. Taken from the catalog rather than restated so this owner
 * proves the flags are HONORED without re-pinning which flags they are.
 */
const ACCEPTED_FLAGS = [...parseFlagNames("info")].join(" ");

/** A git source on a closed loopback port: reachable only through the transport. */
const GIT_SOURCE = "https://127.0.0.1:9/repo.git";

interface HermeticWorkspace {
  /** The project working directory the handler forwards as `ctx.cwd`. */
  readonly cwd: string;
  /** `<cwd>/.pi` -- the project scope root (SC-1). */
  readonly projectRoot: string;
  /** `<HOME>/.pi/agent` -- the user scope root (SC-1). */
  readonly userRoot: string;
  /** How many times the case called the replaced `https.request`. */
  networkCallCount(): number;
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared and `https.request` replaced by a
 * fail-fast counter. Removal and both environment restores are registered
 * before the handler runs.
 */
async function createHermeticWorkspace(t: TestContext, label: string): Promise<HermeticWorkspace> {
  const { cwd, agentDir } = await createHermeticEnvironment(t, `plugin-info-${label}-`);
  const networkSpy = t.mock.method(https, "request", (): never => {
    throw new Error("plugin info must not open a network connection");
  });
  return {
    cwd,
    projectRoot: path.join(cwd, ".pi"),
    userRoot: agentDir,
    networkCallCount: (): number => networkSpy.mock.callCount(),
  };
}

/**
 * Record the `mp` marketplace in one scope and write the manifest it points at.
 * `alpha` is a path source materialized on disk, so it resolves locally;
 * `gitp` is a git source with no clone, so it stays remote until a warm-up is
 * consented to.
 */
async function seedScope(
  workspace: HermeticWorkspace,
  scope: Scope,
  scopeRoot: string,
  alphaVersion: string,
  plugins: Record<string, unknown> = {},
): Promise<void> {
  const marketplaceRoot = path.join(workspace.cwd, `mp-src-${scope}`);
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "seed-owner" },
    plugins: [
      { name: "alpha", source: "./alpha", version: alphaVersion },
      { name: "gitp", source: { source: "url", url: GIT_SOURCE }, version: "3.0.0" },
    ],
  });
  await writeFile(manifestPath, catalog, "utf8");
  await mkdir(path.join(marketplaceRoot, "alpha"), { recursive: true });
  await mergeMarketplaceIntoState(path.join(scopeRoot, "pi-claude-marketplace"), "mp", {
    name: "mp",
    scope,
    source: { kind: "path", raw: `./mp-src-${scope}`, logical: `./mp-src-${scope}` },
    addedFromCwd: workspace.cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: catalog,
    plugins,
  });
}

/**
 * Both scopes declare the same `mp` marketplace and the same two plugins, with
 * `alpha` at a different version per scope, so which scope a projection came
 * from is readable off the single emission.
 */
async function seedBothScopes(workspace: HermeticWorkspace): Promise<void> {
  await seedScope(workspace, "project", workspace.projectRoot, "1.0.0");
  await seedScope(workspace, "user", workspace.userRoot, "2.0.0");
}

for (const { args, expectedMessage, label, summary } of [
  {
    args: "alpha@mp",
    label: "both-scopes",
    summary: "projects the plugin from every scope when no scope flag is supplied",
    expectedMessage:
      "● mp [project] <no autoupdate>\n  ○ alpha v1.0.0 (available)\n\n● mp [user] <no autoupdate>\n  ○ alpha v2.0.0 (available)",
  },
  {
    args: "alpha@mp --scope project",
    label: "scope-project",
    summary: "narrows the projection to the project scope when it is the supplied scope",
    expectedMessage: "● mp [project] <no autoupdate>\n  ○ alpha v1.0.0 (available)",
  },
  {
    args: "alpha@mp --scope user",
    label: "scope-user",
    summary: "narrows the projection to the user scope when it is the supplied scope",
    expectedMessage: "● mp [user] <no autoupdate>\n  ○ alpha v2.0.0 (available)",
  },
]) {
  test(`${summary} (INFO-02)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);
    const infoHandler = makePluginInfoHandler(noStatusReaders());

    // act
    await infoHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage }]);
    verifyBoundary();
  });
}

for (const args of ["alpha@mp", "alpha@mp --scope project"]) {
  test(`narrows ${JSON.stringify(args)} to the user scope under the read view (ISO-01)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "scope-view");
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);
    const infoHandler = makePluginInfoHandler(noStatusReaders());

    // act
    await infoHandler(args, ctx, runWithNothingLoaded(), { scope: "user" });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user] <no autoupdate>\n  ○ alpha v2.0.0 (available)" },
    ]);
    verifyBoundary();
  });
}

/** Seeds an installed `alpha` with the MCP server `api` into `scope`. */
async function seedAlphaWithServer(
  workspace: HermeticWorkspace,
  scope: Scope,
  scopeRoot: string,
): Promise<void> {
  const pluginRoot = path.join(workspace.cwd, `mp-src-${scope}`, "alpha");
  await seedScope(workspace, scope, scopeRoot, "1.0.0", {
    alpha: buildInstalledPluginRecord(
      {
        version: "1.0.0",
        resolvedSource: pluginRoot,
        mcpServerConfigs: [{ name: "api", config: { command: "node" } }],
      },
      { skills: [], prompts: [], agents: [], mcpServers: ["api"], hooks: [], workflows: [] },
    ),
  });
  await writeFile(
    path.join(pluginRoot, ".mcp.json"),
    JSON.stringify({ mcpServers: { api: { command: "node" } } }),
    "utf8",
  );
}

for (const { summary, view, status } of [
  {
    summary: "reads the project record under --scope user",
    view: undefined,
    status: "overridden by project scope",
  },
  {
    summary: "reads no project record under the read view (ISO-01)",
    view: { scope: "user" } as const,
    status: "connected",
  },
]) {
  test(`${summary}, which decides whether a user server reads overridden`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "project-record");
    await seedAlphaWithServer(workspace, "project", workspace.projectRoot);
    await seedAlphaWithServer(workspace, "user", workspace.userRoot);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);
    const infoHandler = makePluginInfoHandler(
      statusReaders({
        adapter: statusSnapshot([{ name: "plugin_alpha_api_", status: "connected" }]),
      }),
    );
    const run = runWithSoftDeps({
      piSubagentsLoaded: false,
      mcpImplementation: "adapter",
      workflowEngineLoaded: false,
    });

    // act
    await infoHandler("alpha@mp --scope user", ctx, run, view);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `● mp [user] <no autoupdate>\n  ● alpha v1.0.0 (installed)\n    mcp: plugin_alpha_api_ (${status})\n    requires: mcp`,
      },
    ]);
    verifyBoundary();
  });
}

test("reads a git-source plugin from disk alone while the fetch flag is absent, opening no network connection (NFR-5)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "offline");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  const infoHandler = makePluginInfoHandler(noStatusReaders());

  // act
  await infoHandler("gitp@mp", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] <no autoupdate>\n  ◌ gitp v3.0.0 (remote)\n    components: not resolved\n\n● mp [user] <no autoupdate>\n  ◌ gitp v3.0.0 (remote)\n    components: not resolved",
    },
  ]);
  assert.strictEqual(workspace.networkCallCount(), 0);
  verifyBoundary();
});

test("hands the status stamp the project's untrusted answer, so a project server reads project not trusted (BLT-05, D-MB-09)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "untrusted");
  await seedScope(workspace, "project", workspace.projectRoot, "1.0.0", {
    alpha: buildInstalledPluginRecord(
      {
        version: "1.0.0",
        // UF-1: the stored servers are read only for a plugin root inside its
        // marketplace, where an install leaves it.
        resolvedSource: path.join(workspace.cwd, "mp-src-project", "alpha"),
        mcpServerConfigs: [{ name: "api", config: { command: "node" } }],
      },
      { skills: [], prompts: [], agents: [], mcpServers: ["api"], hooks: [], workflows: [] },
    ),
  });
  await writeFile(
    path.join(workspace.cwd, "mp-src-project", "alpha", ".mcp.json"),
    JSON.stringify({ mcpServers: { api: { command: "node" } } }),
    "utf8",
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(false)
    .times(1);
  const infoHandler = makePluginInfoHandler(noStatusReaders());
  const run = runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "builtin",
    workflowEngineLoaded: false,
  });

  // act
  await infoHandler("alpha@mp --scope project", ctx, run);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] <no autoupdate>\n  ● alpha v1.0.0 (installed)\n    mcp: plugin_alpha_api (project not trusted)\n    requires: mcp",
    },
  ]);
  verifyBoundary();
});

for (const { args, label, position } of [
  { args: `${ACCEPTED_FLAGS} gitp@mp`, label: "flag-before", position: "before" },
  { args: `gitp@mp ${ACCEPTED_FLAGS}`, label: "flag-after", position: "after" },
]) {
  test(`consents to a git-source warm-up when the accepted flags are supplied ${position} the reference (FTCH-03)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);
    const infoHandler = makePluginInfoHandler(noStatusReaders());

    // act
    await infoHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project] <no autoupdate>\n  ◌ gitp v3.0.0 (remote) {network unreachable}\n    components: not resolved\n\n● mp [user] <no autoupdate>\n  ◌ gitp v3.0.0 (remote) {network unreachable}\n    components: not resolved",
      },
    ]);
    verifyBoundary();
  });
}

const MISSING_REFERENCE = "info requires exactly one <plugin>@<marketplace> argument.";

for (const { args, label, summary, sentence = MISSING_REFERENCE } of [
  { args: "", label: "arity-zero", summary: "no positional at all" },
  {
    args: ACCEPTED_FLAGS,
    label: "arity-flags-only",
    summary: "the accepted flags with no reference",
  },
  {
    args: "alpha@mp gitp@mp",
    label: "arity-two",
    summary: "two references",
    sentence: "Too many arguments.",
  },
  {
    args: "alpha@mp gitp@mp alpha@mp",
    label: "arity-three",
    summary: "three references",
    sentence: "Too many arguments.",
  },
]) {
  test(`rejects ${summary} with the sentence for its arity (MSG-NC-2)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const infoHandler = makePluginInfoHandler(noStatusReaders());

    // act
    await infoHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `${sentence}\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]`,
        severity: "error",
      },
    ]);
    verifyBoundary();
  });
}

for (const { args, expectedMessage, label, summary } of [
  {
    args: "--bogus",
    label: "unknown-alone",
    summary: "an unrecognised long flag supplied as the only positional",
    expectedMessage:
      'Unknown flag: "--bogus".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: "alpha@mp --bogus",
    label: "unknown-after-ref",
    summary: "an unrecognised long flag supplied after a valid reference",
    expectedMessage:
      'Unknown flag: "--bogus".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: `alpha@mp ${ACCEPTED_FLAGS} --bogus`,
    label: "unknown-after-accepted",
    summary: "an unrecognised long flag supplied after the accepted flags",
    expectedMessage:
      'Unknown flag: "--bogus".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: "--scope user --local",
    label: "unknown-scope-target",
    summary: "the scope-target flag supplied beside a scope flag",
    expectedMessage:
      'Unknown flag: "--local".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
]) {
  test(`names ${summary} verbatim and never reaches the info workflow (D-116-06)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const infoHandler = makePluginInfoHandler(noStatusReaders());

    // act
    await infoHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
    verifyBoundary();
  });
}

for (const { args, expectedMessage, label, summary } of [
  {
    args: "no-at-sign",
    label: "ref-no-separator",
    summary: "a reference carrying no separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "no-at-sign".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: "@mp",
    label: "ref-leading-separator",
    summary: "a reference opening at the separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "@mp".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: "alpha@",
    label: "ref-trailing-separator",
    summary: "a reference ending at the separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "alpha@".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: "@",
    label: "ref-lone-separator",
    summary: "a reference holding only the separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "@".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
  },
  {
    args: '""',
    label: "ref-empty",
    summary: "an empty reference",
    expectedMessage:
      "Plugin name must not be empty.\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]",
  },
  {
    args: "'   '",
    label: "ref-blank",
    summary: "a blank reference",
    expectedMessage:
      "Plugin name must not be empty.\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]",
  },
]) {
  test(`rejects ${summary} with its usage error and never reaches the info workflow (PI-1, USE-07)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const infoHandler = makePluginInfoHandler(noStatusReaders());

    // act
    await infoHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
    verifyBoundary();
  });
}

test("carries the tokenizer's own sentence for an unrecognised scope value and never reaches the info workflow (D-116-06)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "scope-value");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const infoHandler = makePluginInfoHandler(noStatusReaders());

  // act
  await infoHandler("alpha@mp --scope bogus", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        'Invalid --scope value: "bogus". Must be "user" or "project".\n\nUsage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]',
      severity: "error",
    },
  ]);
  verifyBoundary();
});

for (const mode of ["json", "rpc"] as const) {
  for (const { args, message } of [
    {
      args: "--scope bad",
      message: 'Invalid --scope value: "bad". Must be "user" or "project".',
    },
    {
      args: "--bogus",
      message: 'Unknown flag: "--bogus".',
    },
    {
      args: "",
      message: "info requires exactly one <plugin>@<marketplace> argument.",
    },
    {
      args: "invalid",
      message: 'Invalid <plugin>@<marketplace> ref: "invalid".',
    },
  ]) {
    test(`appends plugin/info rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);

      const commandHandler = makePluginInfoHandler(noStatusReaders());

      // act
      await commandHandler(args, ctx, run);

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
            kind: "usage-error",
            severity: "error",
            needsReload: false,
            message,
            usage:
              "Usage: /claude:plugin info <plugin>@<marketplace> [--fetch] [--scope user|project]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
    });
  }
}
