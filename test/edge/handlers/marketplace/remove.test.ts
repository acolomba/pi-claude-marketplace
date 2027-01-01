// Owner for edge/handlers/marketplace/remove.ts (MOD-09).
//
// The module is one factory that opens the command through the shared
// marketplace opener and forwards five members to the remove workflow: the
// parsed name, the working directory, the optional scope, the optional
// scope-target flag, and the required lifecycle completion cache. Its whole
// promise is therefore the usage block it supplies plus those five forwards.
// The opener's own parse, the collapse of the
// duplicated usage block, and the scope-target scan belong to
// `test/edge/handlers/marketplace/shared.test.ts` and
// `test/edge/handlers/shared.test.ts`, which drive them in isolation
// (D-116-07). Nothing here restates that mechanism.
//
// D-116-05 (O3) places this handler in Group C: `removeMarketplace` is reached
// by direct import at the call site with no injection point, so a delegating
// case cannot state an exact argument list against it. Delegation is observed
// instead as one minimal effect -- which marketplace records survive in which
// scope's `state.json` after the command. That exact-argument gap is this
// owner's recorded scope, and the negative half of D-116-06 is proven in full.
//
// This is a state-changing command, so every rejecting case additionally
// asserts the seeded records are still on disk. A rejecting case sizes the
// boundary at one emission and leaves the working directory UNSTATED, so a
// workflow that ran would carry strong-mock's pending-call proxy into
// `removeMarketplace`'s first `locationsFor(scope, opts.cwd)` call. A delegating
// case states one emission and one working-directory read; D-05 has the
// workflow render from the run the handler receives.
//
// The scope-target flag is observed through which config layer the remove
// targets. The rows that drive it run against a workspace whose
// `claude-plugins.json` alone declares the marketplace, where omitting the flag
// removes it and supplying the flag is refused because the local layer does not
// declare it (LAYER-02).
//
// Every case also installs a fail-fast replacement of `https.request`, Node's
// in-process HTTPS client. NO CASE ASSERTS A CALL COUNT AGAINST IT. The git
// operations ARE in this handler's import graph -- `orchestrators/marketplace/
// shared.ts` supplies the removal cascade and also re-exports them -- but git
// runs as a child process that `platform/git-process.ts` starts (D-SG-01),
// which the replacement does not see. Every fixture here declares a PATH
// source, which runs no git with or without any flag, so a zero asserted over
// one would be vacuous even if the replacement saw git. What the replacement
// is, is a hermeticity device: an in-process dial-out this path acquires later
// fails the case where it happens. See `installNetworkTrap`. The architecture
// suite that gates network reach names orchestrator files only and says
// nothing about the edge tier.
//
// No exhaustiveness claim: marketplace/remove.ts holds no switch and no
// closed-union dispatch, so a missing-arm plant has no target here. No case
// asserts the absence of direct process output (fallow owns that),
// and none re-derives the remove workflow's own row grammar, which
// test/orchestrators/marketplace/remove.test.ts owns.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { mock, verify } from "strong-mock";

import { pathSource } from "../../../../extensions/pi-claude-marketplace/domain/source.ts";
import { makeRemoveHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import { mergeMarketplaceIntoState } from "../marketplace-seed.ts";

import type { RemoveMarketplaceOptions } from "../../../../extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

/** The seeded marketplaces hold no plugin, so no remove here changes a hook route. */
const hooksRouting = {
  removePluginConfigFromCache: () => undefined,
  rebuildRoutingTables: () => undefined,
} satisfies RemoveMarketplaceOptions["hooksRouting"];

/** The usage block this shim supplies, written out rather than read back. */
const REMOVE_USAGE =
  "Usage: /claude:plugin marketplace <remove|rm> <name> [--scope user|project] [--local]";

/** The row a successful project-scope removal renders as. */
const PROJECT_ALPHA_REMOVED = "● alpha [project] (removed)";

/** The row a successful user-scope removal renders as. */
const USER_ALPHA_REMOVED = "● alpha [user] (removed)";

/** The row a `--local` removal of a marketplace only the base layer declares renders as. */
const PROJECT_ALPHA_REFUSED =
  "Some operations have failed.\n\n⊘ alpha [project] (failed)\n  ⊘ alpha (failed) {marketplace in base layer only}\n    cause: The marketplace alpha is declared only in the base config (claude-plugins.json). Run the command again without --local.";

/** Marketplace names recorded per scope, the effect a removal is observed by. */
interface MarketplaceFootprint {
  readonly project: readonly string[];
  readonly user: readonly string[];
}

/** What both scopes hold before any command runs. */
const BOTH_SCOPES_SEEDED: MarketplaceFootprint = { project: ["alpha"], user: ["alpha", "beta"] };

/** What both scopes hold after the project-scope `alpha` is removed. */
const PROJECT_ALPHA_GONE: MarketplaceFootprint = { project: [], user: ["alpha", "beta"] };

/** What both scopes hold after the user-scope `alpha` is removed. */
const USER_ALPHA_GONE: MarketplaceFootprint = { project: ["alpha"], user: ["beta"] };

interface HermeticWorkspace {
  /** The project working directory the handler forwards as `ctx.cwd`. */
  readonly cwd: string;
}

/**
 * Replace `https.request`, Node's in-process HTTPS client, with a fail-fast
 * throw owned by the test context, which restores it after the case.
 *
 * A HERMETICITY DEVICE, not an offline proof: every fixture here is a path
 * source, which never reaches the transport, so no count asserted against this
 * replacement could rise, and none is. The value is that a dial-out this path
 * acquires later fails the case where it happens.
 *
 * The door is `https.request`, Node's in-process HTTPS client. git runs as a
 * child process that `platform/git-process.ts` starts (D-SG-01), which the
 * trap does not see, so the trap guards in-process HTTP only.
 * `globalThis.fetch` is NOT watched -- its only production caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`,
 * which no removal enters.
 */
function installNetworkTrap(t: TestContext): void {
  t.mock.method(https, "request", (): never => {
    throw new Error("the marketplace remove surface must not open a network connection");
  });
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared: `getAgentDir()` reads it before `homedir()`,
 * so an ambient value would defeat a hermetic `HOME` (SC-1). Removal, both
 * environment restores, and the transport replacement are all registered before
 * the handler runs.
 */
async function createHermeticWorkspace(t: TestContext, label: string): Promise<HermeticWorkspace> {
  const { cwd } = await createHermeticEnvironment(t, `mp-remove-${label}-`);
  installNetworkTrap(t);
  return { cwd };
}

/**
 * Persist one path-source marketplace record with no plugins under it, which is
 * the smallest record a removal can consume end to end.
 */
async function seedMarketplace(cwd: string, scope: Scope, name: string): Promise<void> {
  const locations = locationsFor(scope, cwd);
  const manifestPath = path.join(locations.extensionRoot, `${name}.json`);
  await mkdir(locations.extensionRoot, { recursive: true });
  const catalog = JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] });
  await writeFile(manifestPath, catalog, "utf8");
  await mergeMarketplaceIntoState(locations.extensionRoot, name, {
    addedFromCwd: cwd,
    lastSuccessfulManifest: catalog,
    manifestPath,
    marketplaceRoot: `/seeded/${scope}/${name}`,
    name,
    plugins: {},
    scope,
    source: pathSource(`/seeded/${scope}/${name}`),
  });
}

/**
 * `alpha` in both scopes so a scope selection is visible as which record
 * survives, and `beta` in the user scope alone as a marketplace no expectation
 * names: a lookup that widened past the first positional would take it.
 */
async function seedBothScopes(workspace: HermeticWorkspace): Promise<void> {
  await seedMarketplace(workspace.cwd, "project", "alpha");
  await seedMarketplace(workspace.cwd, "user", "alpha");
  await seedMarketplace(workspace.cwd, "user", "beta");
}

/** Write a `claude-plugins.json` that declares the path-source marketplace `name`. */
async function seedBaseConfigDeclaring(cwd: string, scope: Scope, name: string): Promise<void> {
  const locations = locationsFor(scope, cwd);
  await mkdir(locations.scopeRoot, { recursive: true });
  await writeFile(
    locations.baseConfigJsonPath,
    JSON.stringify({
      schemaVersion: 1,
      marketplaces: { [name]: { source: `/seeded/${scope}/${name}` } },
    }),
    "utf8",
  );
}

/** Read the marketplace names each scope records, absent files reading empty. */
async function readMarketplaceFootprint(cwd: string): Promise<MarketplaceFootprint> {
  const [project, user] = await Promise.all([
    readScopeNames(cwd, "project"),
    readScopeNames(cwd, "user"),
  ]);
  return { project, user };
}

async function readScopeNames(cwd: string, scope: Scope): Promise<string[]> {
  const locations = locationsFor(scope, cwd);
  try {
    const raw = await readFile(path.join(locations.extensionRoot, "state.json"), "utf8");
    const state = JSON.parse(raw) as { marketplaces: Record<string, unknown> };
    return Object.keys(state.marketplaces).sort();
  } catch {
    return [];
  }
}

for (const { args, expectedFootprint, expectedMessage, selection } of [
  {
    args: "alpha",
    expectedFootprint: PROJECT_ALPHA_GONE,
    expectedMessage: PROJECT_ALPHA_REMOVED,
    selection: "the project scope first when no scope flag is supplied",
  },
  {
    args: "alpha --scope project",
    expectedFootprint: PROJECT_ALPHA_GONE,
    expectedMessage: PROJECT_ALPHA_REMOVED,
    selection: "the project scope the flag names",
  },
  {
    args: "alpha --scope user",
    expectedFootprint: USER_ALPHA_GONE,
    expectedMessage: USER_ALPHA_REMOVED,
    selection: "the user scope the flag names",
  },
]) {
  test(`reaches the remove workflow, which drops the record held by ${selection}`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "delegates");
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      reads: 1,
      value: workspace.cwd,
    });
    const removeHandler = makeRemoveHandler(
      { completionCache: createCompletionCache() },
      hooksRouting,
    );

    // act
    await removeHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage }]);
    assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), expectedFootprint);
    verifyBoundary();
  });
}

test("supplies the remove usage block, shown when the name positional is missing", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "missing-name");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const removeHandler = makeRemoveHandler(
    { completionCache: createCompletionCache() },
    hooksRouting,
  );

  // act
  await removeHandler("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Missing required argument.\n\n${REMOVE_USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), BOTH_SCOPES_SEEDED);
  verifyBoundary();
});

test("rejects surplus input and preserves all recorded marketplaces", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "surplus");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const removeHandler = makeRemoveHandler(
    { completionCache: createCompletionCache() },
    hooksRouting,
  );

  // act
  await removeHandler("alpha beta", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Too many arguments.\n\n${REMOVE_USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), BOTH_SCOPES_SEEDED);
  verifyBoundary();
});

for (const { args, expectedFootprint, expectedNotification, placement } of [
  {
    args: "alpha",
    expectedFootprint: { project: [], user: [] },
    expectedNotification: { message: PROJECT_ALPHA_REMOVED },
    placement: "omitted",
  },
  {
    args: "alpha --local",
    expectedFootprint: { project: ["alpha"], user: [] },
    expectedNotification: { message: PROJECT_ALPHA_REFUSED, severity: "error" },
    placement: "supplied after the positional",
  },
  {
    args: "--local alpha",
    expectedFootprint: { project: ["alpha"], user: [] },
    expectedNotification: { message: PROJECT_ALPHA_REFUSED, severity: "error" },
    placement: "supplied before the positional",
  },
] as const) {
  test(`selects the config layer the removal targets when the scope-target flag is ${placement} (WB-01)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "scope-target");
    await seedMarketplace(workspace.cwd, "project", "alpha");
    await seedBaseConfigDeclaring(workspace.cwd, "project", "alpha");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      reads: 1,
      value: workspace.cwd,
    });
    const removeHandler = makeRemoveHandler(
      { completionCache: createCompletionCache() },
      hooksRouting,
    );

    // act
    await removeHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [expectedNotification]);
    assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), expectedFootprint);
    verifyBoundary();
  });
}

test("accepts a scope flag beside the scope-target flag and honors the scope it names", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "both-selectors");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    reads: 1,
    value: workspace.cwd,
  });
  const removeHandler = makeRemoveHandler(
    { completionCache: createCompletionCache() },
    hooksRouting,
  );

  // act
  await removeHandler("alpha --scope user --local", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: USER_ALPHA_REMOVED }]);
  assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), USER_ALPHA_GONE);
  verifyBoundary();
});

test("supplies the remove usage block beside the unknown-flag sentence and removes nothing (D-116-06)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "unknown-flag");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const removeHandler = makeRemoveHandler(
    { completionCache: createCompletionCache() },
    hooksRouting,
  );

  // act
  await removeHandler("alpha --frobnicate", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Unknown flag: "--frobnicate".\n\n${REMOVE_USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), BOTH_SCOPES_SEEDED);
  verifyBoundary();
});

test("supplies the remove usage block beside a verbatim parse diagnostic and removes nothing (D-116-06)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "invalid-scope");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const removeHandler = makeRemoveHandler(
    { completionCache: createCompletionCache() },
    hooksRouting,
  );

  // act
  await removeHandler("alpha --scope bogus", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: `Invalid --scope value: "bogus". Must be "user" or "project".\n\n${REMOVE_USAGE}`,
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readMarketplaceFootprint(workspace.cwd), BOTH_SCOPES_SEEDED);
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
      message: "Missing required argument.",
    },
    {
      args: '""',
      message: "Marketplace name must not be empty.",
    },
    {
      args: "alpha@official beta@official",
      message: "Too many arguments.",
    },
  ]) {
    test(`appends marketplace/remove rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);
      const deps = mock<Parameters<typeof makeRemoveHandler>[0]>({
        exactParams: true,
        name: "handler dependencies",
      });
      const commandHandler = makeRemoveHandler(deps, hooksRouting);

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
              "Usage: /claude:plugin marketplace <remove|rm> <name> [--scope user|project] [--local]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
      verify(deps);
    });
  }
}
