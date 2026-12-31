// Owner for edge/handlers/marketplace/list.ts (MOD-09).
//
// The shim declares an EMPTY positional schema, so it accepts zero positionals
// and rejects a surplus token with `Too many arguments.` before any scope is
// listed; two rows state that at one and at two surplus tokens.
//
// D-116-05 (O3) places this handler in Group C: `listMarketplaces` is reached by
// direct import with no injection point, so the delegation is observed as one
// minimal effect -- the seeded marketplace appearing as a row -- rather than as a
// stated argument list. That exact-argument gap is the recorded scope of this
// owner. The negative half of D-116-06 is proven in full: the rejecting case
// sizes the boundary at one emission and no `cwd` read, so a
// workflow notification would be a second `ctx.ui` access past its `times(1)`
// count and `verifyBoundary()` reports it. Both scopes are seeded in that case
// too, so a workflow that did run would have rows to emit.
//
// D-05: the handler renders from the command's notification run, so every case
// hands it a run literal.
//
// Every seeded record omits `lastUpdatedAt` and declares no autoupdate entry, so
// the renderer emits the bare `<glyph> <name> [<scope>]` header row. The detail
// tokens and the empty-state sentinel belong to
// test/orchestrators/marketplace/list.test.ts and are not restated here.
//
// The listing is read-only (NFR-5), so every case owns a fail-fast replacement
// of `https.request`, Node's in-process HTTPS client. NO CASE ASSERTS A CALL
// COUNT AGAINST IT, and the replacement is NOT an offline proof: the import
// closure of `edge/handlers/marketplace/list.ts` reaches no HTTP client at all,
// so a zero here could not rise whatever this surface did. git runs as a child
// process that `platform/git-process.ts` starts (D-SG-01), which the
// replacement does not see. What it is, is a hermeticity device -- an
// in-process dial-out this path acquires later fails the case where it happens.
// See `installNetworkTrap`.
//
// No exhaustiveness claim: marketplace/list.ts holds no switch and no
// closed-union dispatch, so a missing-arm plant has no target here. No case
// asserts the absence of direct process output (fallow owns that),
// none re-proves the tokenizer's last-scope-wins rule (test/edge/args.test.ts)
// or the positional-schema contract (test/edge/args-schema.test.ts), and none
// re-derives the list workflow's own outcome.

import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { makeMarketplaceListHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/marketplace/list.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import { mergeMarketplaceIntoState } from "../marketplace-seed.ts";

import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

/** Written out by hand; never read back off the module under test. */
const USAGE = "Usage: /claude:plugin marketplace <list|ls> [--scope user|project]";

const PROJECT_ROW = "● alpha [project]";
const USER_ROW = "● beta [user]";
const BOTH_SCOPE_ROWS = `${PROJECT_ROW}\n\n${USER_ROW}\n\nMarketplace list: 2 successes`;

interface HermeticScope {
  readonly cwd: string;
}

/**
 * Replace `https.request`, Node's in-process HTTPS client, with a fail-fast
 * throw owned by the test context, which restores it after the case.
 *
 * A HERMETICITY DEVICE, not an offline proof: nothing in this handler's import
 * closure can open a connection, so no count asserted against it could ever
 * rise, and none is. The value is that a dial-out acquired later fails the case
 * where it happens.
 *
 * The door is `https.request`, Node's in-process HTTPS client. git runs as a
 * child process that `platform/git-process.ts` starts (D-SG-01), which the
 * trap does not see, so the trap guards in-process HTTP only.
 * `globalThis.fetch` is NOT watched -- its only production caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`,
 * which this closure does not reach.
 */
function installNetworkTrap(t: TestContext): void {
  t.mock.method(https, "request", (): never => {
    throw new Error("the marketplace listing must not open a network connection");
  });
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared: `getAgentDir()` reads it before `homedir()`,
 * so an ambient value would defeat a hermetic `HOME` (SC-1). Removal and both
 * environment restores are registered before the handler runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { cwd } = await createHermeticEnvironment(t, `mp-list-${label}-`);
  installNetworkTrap(t);
  return { cwd };
}

async function seedMarketplace(cwd: string, scope: Scope, name: string): Promise<void> {
  await mergeMarketplaceIntoState(locationsFor(scope, cwd).extensionRoot, name, {
    name,
    scope,
    source: { kind: "path", raw: `./${name}-src`, logical: `./${name}-src` },
    addedFromCwd: cwd,
    manifestPath: path.join(cwd, `${name}-src`, ".claude-plugin", "marketplace.json"),
    marketplaceRoot: path.join(cwd, `${name}-src`),
    lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
    plugins: {},
  });
}

/** `alpha` in the project scope and `beta` in the user scope, one bare row each. */
async function seedBothScopes(cwd: string): Promise<void> {
  await seedMarketplace(cwd, "project", "alpha");
  await seedMarketplace(cwd, "user", "beta");
}

test("lists every scope project-first when no scope flag narrows the listing", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "both-scopes");
  await seedBothScopes(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const marketplaceListHandler = makeMarketplaceListHandler();

  // act
  await marketplaceListHandler("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: BOTH_SCOPE_ROWS }]);
  verifyBoundary();
});

for (const { args, label, surplus } of [
  { args: "official", label: "one-surplus", surplus: "one surplus positional token" },
  { args: "official extra", label: "two-surplus", surplus: "two surplus positional tokens" },
]) {
  test(`rejects ${surplus} before listing any scope`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, label);
    await seedBothScopes(cwd);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const marketplaceListHandler = makeMarketplaceListHandler();

    // act
    await marketplaceListHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `Too many arguments.\n\n${USAGE}`, severity: "error" },
    ]);
    verifyBoundary();
  });
}

for (const { row, scope } of [
  { row: USER_ROW, scope: "user" },
  { row: PROJECT_ROW, scope: "project" },
] satisfies readonly { readonly row: string; readonly scope: Scope }[]) {
  test(`lists the ${scope} scope alone when --scope ${scope} is supplied`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, `scope-${scope}`);
    await seedBothScopes(cwd);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const marketplaceListHandler = makeMarketplaceListHandler();

    // act
    await marketplaceListHandler(`--scope ${scope}`, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: `${row}\n\nMarketplace list: 1 success` }]);
    verifyBoundary();
  });
}

for (const args of ["", "--scope project"]) {
  test(`lists the user scope alone under the read view for ${JSON.stringify(args)} (ISO-01)`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "scope-view");
    await seedBothScopes(cwd);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const marketplaceListHandler = makeMarketplaceListHandler();

    // act
    await marketplaceListHandler(args, ctx, runWithNothingLoaded(), { scope: "user" });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${USER_ROW}\n\nMarketplace list: 1 success` },
    ]);
    verifyBoundary();
  });
}

for (const args of ["--local", "--local --scope project", "--scope project --local"]) {
  test(`list ${args} rejects the local flag as unknown`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "local-flag");
    await seedBothScopes(cwd);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const marketplaceListHandler = makeMarketplaceListHandler();

    // act
    await marketplaceListHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `Unknown flag: "--local".\n\n${USAGE}`, severity: "error" },
    ]);
    verifyBoundary();
  });
}

test("reports an unrecognised scope value with the list usage block and never lists", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "invalid-scope");
  await seedBothScopes(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const marketplaceListHandler = makeMarketplaceListHandler();

  // act
  await marketplaceListHandler("--scope bogus", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: `Invalid --scope value: "bogus". Must be "user" or "project".\n\n${USAGE}`,
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("list --scope project keeps base, local, and overridden entries with unchanged config bytes", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "merged-config");
  await seedMarketplace(cwd, "project", "base");
  await seedMarketplace(cwd, "project", "local");
  await seedMarketplace(cwd, "project", "overlap");
  const locations = locationsFor("project", cwd);
  const baseBytes =
    '{ "marketplaces": { "base": { "source": "./base", "autoupdate": true }, "overlap": { "source": "./overlap", "autoupdate": true } } }\n';
  const localBytes =
    '{ "marketplaces": { "local": { "source": "./local", "autoupdate": true }, "overlap": { "source": "./override", "autoupdate": false } } }\n';
  await writeFile(locations.baseConfigJsonPath, baseBytes);
  await writeFile(locations.localConfigJsonPath, localBytes);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const marketplaceListHandler = makeMarketplaceListHandler();

  // act
  await marketplaceListHandler("--scope project", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● base [project] <autoupdate>\n\n● local [project] <autoupdate>\n\n● overlap [project]\n\nMarketplace list: 3 successes",
    },
  ]);
  assert.deepStrictEqual(
    [
      await readFile(locations.baseConfigJsonPath, "utf8"),
      await readFile(locations.localConfigJsonPath, "utf8"),
    ],
    [baseBytes, localBytes],
  );
  verifyBoundary();
});

test("list rejects unknown flags before reading state", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "unknown-flag");
  await seedBothScopes(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const marketplaceListHandler = makeMarketplaceListHandler();

  // act
  await marketplaceListHandler("--bogus", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Unknown flag: "--bogus".\n\n${USAGE}`, severity: "error" },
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
      args: "alpha@official beta@official",
      message: "Too many arguments.",
    },
  ]) {
    test(`appends marketplace/list rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);

      const commandHandler = makeMarketplaceListHandler();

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
            usage: USAGE,
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
    });
  }
}
