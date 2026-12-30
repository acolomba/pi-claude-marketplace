// Owner for edge/handlers/plugin/pending.ts (MOD-09).
//
// This shim accepts NO positional argument and one optional scope flag. It
// opens with the shared `withScopeOnlyArgs` prelude, which parses through
// `parseArgs` and then guards the recovered positional tokens. The guard's promise is that it
// reads the FIRST positional's SHAPE and picks one of two sentences from it, so
// the discriminating proof is a pair of cases that differ only in that shape.
//
// Which parser a module calls decides its arity and flag answers, so the
// following hold for the real module:
//   * ZERO positionals is the accepted arity, and ONE is rejected. There is no
//     arity one BELOW zero, so only the surplus half of the arity obligation has
//     a target here;
//   * any positional opening with the long-flag prefix, in any position, is
//     rejected with the unknown-flag sentence before the arity check, and a
//     surplus with no such token takes the too-many-arguments sentence;
//   * the scope-target flag is REJECTED. This module never reaches
//     `extractLocalFlag`, so the token survives `parseArgs` as an ordinary
//     positional, opens with `--`, and lands in the unknown-flag channel --
//     alone, and beside a scope flag, which is the mutually-exclusive-selector
//     case.
//
// D-116-05 (O3) places this handler in Group C: `pendingReconcile` is reached by
// direct import with no injection point, so a delegating case cannot state an
// exact argument list against it. Delegation is observed instead as the single
// emission's diff, seeded so each scope's diff names a DIFFERENT plugin -- a diff
// read out of the wrong scope root carries the wrong plugin name rather than
// merely being absent. The rendered pending grammar itself is
// test/orchestrators/reconcile/pending.test.ts's contract at full direct
// coverage and is not re-derived here.
//
// The negative half of D-116-06 is carried by the shape that CAN fail: a
// rejecting case sizes the boundary at one emission and NO stated
// `cwd`, so a workflow that did run reads an unstated boundary member and dies
// where it happens.
//
// Boundary counts, taken through a counting context, because the two paths disagree:
//   * a rejection reads `ctx.ui` once and `ctx.cwd` never -- `notifyUsageError`
//     writes straight to the channel;
//   * a delegating command reads `ctx.ui` once and `ctx.cwd` once, on every
//     scope and fixture combination.
// Neither path reads the tool list. The handler renders from the notification
// run the router hands it (D-05).
//
// Both scope roots are values this file chose: `<cwd>/.pi` for the project scope
// and `<HOME>/.pi/agent` for the user scope, with the agent-directory variable
// DELETED rather than overwritten, because `getAgentDir()` reads it ahead of
// `homedir()` and an ambient value would defeat a hermetic HOME (SC-1).
//
// NFR-5 has two halves here and they are proven differently. The WRITE half is
// proven by comparing the complete listing of both hermetic trees across the
// act: this verb reads a merged config and a state file and must add nothing,
// and the sibling apply path DOES write a migrated config from the same inputs,
// so the assertion has a real target on the delegating path. The NETWORK half is
// two counting fail-fast replacements, asserted at zero together in every case:
// `NODE_GIT_PROCESS.run`, which starts every git process the default port runs
// (D-SG-01), and `https.request`, Node's in-process HTTPS client.
// `globalThis.fetch` is deliberately NOT a door watched: its only production
// caller is the hosted catalog download in `platform/hosted-manifest-fetch.ts`,
// which no pending invocation enters. One fixture declares a COLD git source as
// a planned install, which is the input this verb resolves through the
// no-network resolver, so the zero is asserted over an input that would need
// the network to resolve any further. This verb has no flag that turns
// materialization on, so no positive control is available: the zero is a
// regression guard on NFR-5, and the offline `(will install)` row beside it is
// what says the workflow answered from disk.
//
// D-08-A03: this pair reads COMPLETE. `noUncheckedIndexedAccess`
// (tsconfig.json:12) types a dense index read as possibly undefined, and
// `const [first] = parsed.positional` already yields `string | undefined`, so
// `if (first !== undefined)` narrows it with no fallback literal, no non-null
// assertion and no type assertion.
//
// This pair makes no exhaustiveness claim: `edge/handlers/plugin/pending.ts`
// contains no `switch` and no closed-union dispatch, so a missing-arm plant has
// no target here. No case asserts the absence of direct process output (ESLint
// and fallow own that), none restates the tokenizer diagnostics owned by
// test/edge/args.test.ts, none restates the shared prelude owned by
// test/edge/handlers/plugin/shared.test.ts, and none re-derives the pending
// diff grammar owned by test/orchestrators/reconcile/pending.test.ts.

import assert from "node:assert/strict";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { when } from "strong-mock";

import { SCOPE_TARGET_FLAG } from "../../../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import { makePendingHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts";
import { STATE_SCHEMA_VERSION } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { NODE_GIT_PROCESS } from "../../../../extensions/pi-claude-marketplace/platform/git-process.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createMachineNotificationBoundary } from "../../notification-boundary.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";

const PENDING_USAGE = "Usage: /claude:plugin pending [--scope user|project]";

const SKILL_SOURCE = "---\nname: tool\ndescription: A tool skill.\n---\n\nBody.\n";

interface HermeticWorkspace {
  /** The project working directory the handler forwards as `ctx.cwd`. */
  readonly cwd: string;
  /** The hermetic home directory the user scope root hangs under. */
  readonly home: string;
  /** `<cwd>/.pi` -- the project scope root (SC-1). */
  readonly projectRoot: string;
  /** `<HOME>/.pi/agent` -- the user scope root (SC-1). */
  readonly userRoot: string;
  /** Calls recorded by the fail-fast git process and HTTPS doors together (NFR-5). */
  readonly transportCalls: () => number;
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared and the git process and HTTPS doors each
 * replaced by a counting fail-fast throw. Removal and both environment
 * restores are registered before the handler runs.
 */
async function createHermeticWorkspace(t: TestContext, label: string): Promise<HermeticWorkspace> {
  const { cwd, home, agentDir } = await createHermeticEnvironment(t, `plugin-pending-${label}-`);
  const gitSpy = t.mock.method(NODE_GIT_PROCESS, "run", (): Promise<never> =>
    Promise.reject(new Error("pending must not start a git process")),
  );
  const requestSpy = t.mock.method(https, "request", (): never => {
    throw new Error("pending must not open a network connection");
  });
  return {
    cwd,
    home,
    projectRoot: path.join(cwd, ".pi"),
    userRoot: agentDir,
    transportCalls: (): number => gitSpy.mock.callCount() + requestSpy.mock.callCount(),
  };
}

/** Every path under `root`, relative and sorted, directories marked. */
async function treeListing(root: string): Promise<readonly string[]> {
  const children = await readdir(root, { recursive: true, withFileTypes: true });
  return children
    .map((child) => {
      const relative = path
        .relative(root, path.join(child.parentPath, child.name))
        .split(path.sep)
        .join("/");
      return child.isDirectory() ? `${relative}/` : relative;
    })
    .sort();
}

/** The complete listing of both hermetic trees, which the act must not change. */
async function bothTreeListings(
  workspace: HermeticWorkspace,
): Promise<readonly (readonly string[])[]> {
  return [await treeListing(workspace.cwd), await treeListing(workspace.home)];
}

async function writeUnder(filePath: string, bytes: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, "utf8");
}

/** The bytes of a `claude-plugins.json` declaring one marketplace and its plugins. */
function configBytes(marketplace: string, source: string, plugins: readonly string[]): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      marketplaces: { [marketplace]: { source } },
      plugins: Object.fromEntries(plugins.map((key) => [key, { enabled: true }])),
    },
    null,
    2,
  );
}

/**
 * Each scope declares a DIFFERENT plugin under the same marketplace name, so a
 * diff read out of the wrong scope root names the wrong plugin rather than
 * merely being absent from the right block.
 */
async function seedBothScopes(workspace: HermeticWorkspace): Promise<void> {
  await writeUnder(
    path.join(workspace.projectRoot, "claude-plugins.json"),
    configBytes("mp", "acme/tools", ["p-proj@mp"]),
  );
  await writeUnder(
    path.join(workspace.userRoot, "claude-plugins.json"),
    configBytes("mp", "acme/tools", ["p-user@mp"]),
  );
}

// D-20: neither scope records `mp`, so each block previews its add.
const PROJECT_BLOCK = "● mp [project] (will add)\n  ● p-proj (will install)";
const USER_BLOCK = "● mp [user] (will add)\n  ● p-user (will install)";

// ---------------------------------------------------------------------------
// The accepted arity of ZERO positionals, and the scope member. The omitted row
// is also the accepted arity with no flags at all. Every row asserts both
// hermetic trees are byte-for-byte the same set of paths after the act, which is
// the read-only half of NFR-5.
// ---------------------------------------------------------------------------

for (const { args, expectedMessage, label, summary } of [
  {
    args: "",
    expectedMessage: `${PROJECT_BLOCK}\n\n${USER_BLOCK}\n\nReconcile pending: 4 successes\n\n/claude:plugin apply to make these changes`,
    label: "scope-omitted",
    summary: "for both scopes, project first, when no scope flag is supplied",
  },
  {
    args: "--scope user",
    expectedMessage: `${USER_BLOCK}\n\nReconcile pending: 2 successes\n\n/claude:plugin apply to make these changes`,
    label: "scope-user",
    summary: "for the user scope alone when a user scope flag is supplied",
  },
  {
    args: "--scope project",
    expectedMessage: `${PROJECT_BLOCK}\n\nReconcile pending: 2 successes\n\n/claude:plugin apply to make these changes`,
    label: "scope-project",
    summary: "for the project scope alone when a project scope flag is supplied",
  },
] satisfies readonly {
  args: string;
  expectedMessage: string;
  label: string;
  summary: string;
}[]) {
  test(`reports the pending diff ${summary}, writing nothing (DIFF-01 / NFR-5)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const expectedListings = await bothTreeListings(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const pendingHandler = makePendingHandler();

    // act
    await pendingHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage }]);
    assert.deepStrictEqual(await bothTreeListings(workspace), expectedListings);
    assert.strictEqual(workspace.transportCalls(), 0);
    verifyBoundary();
  });
}

test("prints the typed Pending report without private review data", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "print");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    1,
    { value: workspace.cwd, reads: 1 },
    0,
  );
  when(() => ctx.mode).thenReturn("print");

  // act
  await makePendingHandler()("--scope project", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: `${PROJECT_BLOCK}\n\nReconcile pending: 2 successes\n\n/claude:plugin apply to make these changes`,
    },
  ]);
  verifyBoundary();
});

test("returns only the restricted User review while keeping the printed report unchanged", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "review-view");
  await seedBothScopes(workspace);
  const before = await bothTreeListings(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  const reviews: string[] = [];

  // act
  await makePendingHandler()(
    "--scope project",
    ctx,
    runWithNothingLoaded(),
    { scope: "user" },
    (scope, review) => {
      reviews.push(scope, ...review.targets);
    },
  );

  // assert
  assert.deepStrictEqual(reviews, ["user"]);
  assert.deepStrictEqual(notifications, [
    {
      message: `${USER_BLOCK}\n\nReconcile pending: 2 successes\n\n/claude:plugin apply to make these changes`,
    },
  ]);
  assert.deepStrictEqual(await bothTreeListings(workspace), before);
  assert.strictEqual(workspace.transportCalls(), 0);
  verifyBoundary();
});

for (const args of ["", "--scope project"]) {
  test(`reports the user scope's pending diff alone under the read view for ${JSON.stringify(args)} (ISO-01)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "scope-view");
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const pendingHandler = makePendingHandler();

    // act
    await pendingHandler(args, ctx, runWithNothingLoaded(), { scope: "user" });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `${USER_BLOCK}\n\nReconcile pending: 2 successes\n\n/claude:plugin apply to make these changes`,
      },
    ]);
    verifyBoundary();
  });
}

// ---------------------------------------------------------------------------
// NFR-5, the network half. A planned install of a COLD git source is the input
// this verb resolves through the no-network resolver: it needs the network to
// resolve any further, and the row still renders offline.
// ---------------------------------------------------------------------------

test("previews a planned install of a cold git source without opening a connection (NFR-5)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "cold-git-source");
  const marketplaceRoot = path.join(workspace.cwd, "mp-src");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "seed-owner" },
    plugins: [
      { name: "far", source: { source: "url", url: "https://127.0.0.1:9/far.git" } },
      { name: "near", source: "./near" },
    ],
  });
  await writeUnder(manifestPath, catalog);
  await writeUnder(
    path.join(marketplaceRoot, "near", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "near", version: "1.0.0" }),
  );
  await writeUnder(path.join(marketplaceRoot, "near", "skills", "tool", "SKILL.md"), SKILL_SOURCE);
  await writeUnder(
    path.join(workspace.projectRoot, "pi-claude-marketplace", "state.json"),
    JSON.stringify({
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: "project",
          source: { kind: "path", raw: "./mp-src", logical: "./mp-src" },
          addedFromCwd: workspace.cwd,
          manifestPath,
          marketplaceRoot,
          lastSuccessfulManifest: catalog,
          plugins: {},
        },
      },
    }),
  );
  await writeUnder(
    path.join(workspace.projectRoot, "claude-plugins.json"),
    configBytes("mp", "./mp-src", ["far@mp", "near@mp"]),
  );
  const expectedListings = await bothTreeListings(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  const pendingHandler = makePendingHandler();

  // act
  await pendingHandler("--scope project", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● far (will install)\n  ● near (will install)\n\nReconcile pending: 2 successes\n\n/claude:plugin apply to make these changes",
    },
  ]);
  assert.deepStrictEqual(await bothTreeListings(workspace), expectedListings);
  assert.strictEqual(workspace.transportCalls(), 0);
  verifyBoundary();
});

// ---------------------------------------------------------------------------
// One above the accepted arity, first positional NOT long-flag-shaped.
// Rejections size the boundary at one emission and no stated `cwd`, so a
// workflow that ran would read an unstated boundary member.
// ---------------------------------------------------------------------------

for (const { args, label, summary } of [
  { args: "surplus", label: "arity-one", summary: "a single surplus token" },
  { args: "surplus second", label: "arity-two", summary: "two surplus tokens" },
  {
    args: "--scope user surplus",
    label: "arity-one-with-scope",
    summary: "a surplus token beside a scope flag",
  },
]) {
  test(`rejects ${summary} with the too-many-arguments sentence and never reaches the pending workflow (MSG-NC-2)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const pendingHandler = makePendingHandler();

    // act
    await pendingHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `Too many arguments.\n\n${PENDING_USAGE}`, severity: "error" },
    ]);
    assert.strictEqual(workspace.transportCalls(), 0);
    verifyBoundary();
  });
}

// ---------------------------------------------------------------------------
// A long-flag-shaped token in any position. These differ from the family above
// only in the shape of one token, and they take the other sentence.
// ---------------------------------------------------------------------------

for (const { args, label, offendingToken, summary } of [
  {
    args: "--frobnicate",
    label: "unknown-alone",
    offendingToken: "--frobnicate",
    summary: "driven alone",
  },
  {
    args: "--frobnicate surplus",
    label: "unknown-then-ordinary",
    offendingToken: "--frobnicate",
    summary: "driven ahead of an ordinary token",
  },
  {
    args: "surplus --frobnicate",
    label: "ordinary-then-unknown",
    offendingToken: "--frobnicate",
    summary: "driven after an ordinary token",
  },
  {
    args: "--scope user --frobnicate",
    label: "unknown-with-scope",
    offendingToken: "--frobnicate",
    summary: "driven beside a scope flag",
  },
  {
    args: SCOPE_TARGET_FLAG,
    label: "target-alone",
    offendingToken: SCOPE_TARGET_FLAG,
    summary: "when the scope-target flag is driven on its own",
  },
  {
    args: `--scope user ${SCOPE_TARGET_FLAG}`,
    label: "target-with-scope",
    offendingToken: SCOPE_TARGET_FLAG,
    summary: "when the scope-target flag is driven beside a scope flag",
  },
]) {
  test(`names an unrecognised long option ${summary} and never reaches the pending workflow (D-116-06)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const pendingHandler = makePendingHandler();

    // act
    await pendingHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `Unknown flag: "${offendingToken}".\n\n${PENDING_USAGE}`, severity: "error" },
    ]);
    assert.strictEqual(workspace.transportCalls(), 0);
    verifyBoundary();
  });
}

// ---------------------------------------------------------------------------
// The shared prelude: a parse throw carries its own sentence under this shim's
// usage block, and the workflow never runs.
// ---------------------------------------------------------------------------

for (const { args, expectedSentence, label, summary } of [
  {
    args: "--scope bogus",
    expectedSentence: 'Invalid --scope value: "bogus". Must be "user" or "project".',
    label: "scope-value-unrecognised",
    summary: "an unrecognised scope value",
  },
  {
    args: "--scope",
    expectedSentence: '--scope requires a value: "user" or "project".',
    label: "scope-value-missing",
    summary: "a scope flag with no value",
  },
]) {
  test(`carries the parse failure for ${summary} under this shim's usage block and never reaches the pending workflow (MSG-NC-2)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const pendingHandler = makePendingHandler();

    // act
    await pendingHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${expectedSentence}\n\n${PENDING_USAGE}`, severity: "error" },
    ]);
    assert.strictEqual(workspace.transportCalls(), 0);
    verifyBoundary();
  });
}

for (const mode of ["json", "rpc"] as const) {
  test(`keeps review data out of the ${mode} Pending result`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, mode);
    const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);
    when(() => ctx.cwd).thenReturn(workspace.cwd);

    // act
    await makePendingHandler()("--scope project", ctx, run);

    // assert
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
          kind: "reconcile-pending-empty",
          severity: "info",
          needsReload: false,
        },
      },
    ]);
    capture.assertValid();
    verifyBoundary();
  });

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
    test(`appends plugin/pending rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);

      const commandHandler = makePendingHandler();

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
            usage: "Usage: /claude:plugin pending [--scope user|project]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
    });
  }
}
