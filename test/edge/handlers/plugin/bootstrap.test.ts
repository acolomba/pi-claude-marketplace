// Owner for edge/handlers/plugin/bootstrap.ts (MOD-09).
//
// This is the one handler in the tier that REJECTS a scope flag instead of
// forwarding it, and one of the two that emit through the probing notification
// path rather than the usage-error path. Both facts are visible in how each case
// sizes the shared boundary: the three rejection sentences reach
// `notifyUsageError`, so those cases state one emission; the delegating and
// failure cases reach `notify()`, and D-05 renders every one of those emissions
// from the run the handler receives. Every count here comes from a counting
// context over the real module: the workflow
// emits once (the add) and the failure conversion emits once, and
// the handler reads `ctx.cwd` exactly once on the path that reaches the workflow
// and never on a rejection path.
//
// D-116-05 (O3) places this handler in the injected-port group: `deps.gitOps` is
// threaded into the bootstrap workflow at one real call site (the module's other
// mention of it is its own header comment), so the port itself is the seam. What
// the clone recorder pins was narrowed to what a plant can measure: the git
// operation the workflow performs is CARRIED OUT BY the injected implementation.
// A port re-boxed as a spread copy, and a port with one member wrapped around a
// call back into the injected one, both still record, so no case claims object
// identity or member identity. A port whose implementation is replaced records
// nothing and turns both clone-carrying cases red.
//
// The bootstrap source is a hard-coded github shorthand, and a github source
// resolves the GitHub provider, which attaches a credential bundle whose
// functions are not structured-clonable -- `createGitOpsFake` records each call
// with `structuredClone`, so the raw fake throws inside its own recorder before
// the workflow can run. The port therefore drops that downstream-owned bundle and
// delegates every operation, including the clone itself, to the fake. It is not a
// hand-rolled object of git functions: every member is the fake's own.
//
// The staging directory carries a `randomUUID()` leaf, so the recorded `dir`
// cannot be a hand-authored literal. The recorder is still compared as one whole
// value: a leaf that is a UUID under the USER scope's staging root is substituted
// for a stable token and any other directory is compared verbatim, so a clone
// staged under the wrong scope root fails on its raw directory.
//
// NFR-5 / SG-TRN-01: every case but the dependency-step one also asserts that
// the door every git process of the default port starts through --
// `NODE_GIT_PROCESS.run`, replaced by a counting fail-fast throw -- counted
// ZERO runs. On the three cases that reach the clone that zero can rise; on the
// rejecting cases it is a regression guard. See
// `trapGitProcess` for both halves and for why `globalThis.fetch` is not the
// door watched even though this handler's source is a github one.
//
// The delegating case asserts the clone recorder and the boundary sizing, not the
// two notification bodies the workflow renders: those belong to
// test/orchestrators/plugin/bootstrap.test.ts and its two composed orchestrator
// pairs. An exact `times(2)` on the boundary is what proves the workflow ran to
// completion here. The failure row is the opposite case -- the handler builds that
// payload itself, so its rendered bytes are this owner's to claim, and the thrown
// error carries a sentinel message that the compared value proves never reaches
// the user channel.
//
// Arity: this handler parses raw arguments with `parseArgs` and rejects a
// non-empty positional list itself, so the accepted arity is ZERO positionals and
// one above it IS a rejection -- unlike the `parseCommandArgs` siblings, which
// walk the schema and drop surplus tokens. There is no count below zero, so that
// half of the arity claim has no target here and no case asserts it.
//
// The scope-target flag is not a mutually exclusive selector against `--scope`
// either: this handler never reaches `extractLocalFlag`, so `--local` is an
// ordinary token that lands on `positional`. Supplied beside a scope flag it is
// rejected by the positional guard before the scope guard is consulted, which is
// what pins the order of the three guards; the unrecognised-scope rows pin the
// parse failure ahead of both, by driving one row with a positional token already
// present.
//
// The rejection cases build the plugin-update port as a strict mock with NO
// stated expectation, so a green case proves the handler never touches it, and
// they omit the boundary's `cwd`, so the early return is proven to read nothing
// off the context.
//
// No exhaustiveness claim: the module holds no switch and no closed-union
// dispatch, so a missing-arm plant has no target here. No case asserts the
// absence of direct process output (fallow owns that), and none
// restates the tokenizer or scope-validator rules owned by
// test/edge/args.test.ts -- the unrecognised-scope rows claim that this
// handler's own usage block reached the catch-and-notify path and that the
// workflow never started.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { mock, verify } from "strong-mock";

import { makeBootstrapHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/bootstrap.ts";
import { BOOTSTRAP_MARKETPLACE_NAME } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/bootstrap.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { NODE_GIT_PROCESS } from "../../../../extensions/pi-claude-marketplace/platform/git-process.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { InvalidGitHubBaseUrlError } from "../../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { marketplaceRecord } from "../../../orchestrators/scope-state-seeds.ts";
import { createGitOpsFake } from "../../../platform/git-ops-fake.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { setGitHubBaseUrl } from "../../../shared/github-base-url-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";

import type { EdgeDeps } from "../../../../extensions/pi-claude-marketplace/edge/types.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

// The Git call shape is derived from the injected fake so a seam change is a
// compile error in this suite rather than a silently stale hand-copied type.
type GitCloneCall = ReturnType<typeof createGitOpsFake>["state"]["calls"]["clone"][number];

/** Each written out by hand; never read back off the module under test. */
const NO_ARGUMENTS_MESSAGE = "bootstrap takes no arguments.\n\nUsage: /claude:plugin bootstrap";

const SCOPE_NOT_ACCEPTED_MESSAGE =
  "bootstrap does not accept --scope; it always targets user scope.\n\nUsage: /claude:plugin bootstrap";

const INVALID_SCOPE_MESSAGE =
  'Invalid --scope value: "nope". Must be "user" or "project".\n\nUsage: /claude:plugin bootstrap';

/**
 * The row the handler's own catch builds. The marketplace name comes from the
 * orchestrator constant because that module owns it; everything else -- the
 * failure header, the failed glyph, the user scope bracket and the status token
 * -- is written out by hand.
 */
const FAILED_ROW_MESSAGE = `A marketplace operation has failed.\n\n⊘ ${BOOTSTRAP_MARKETPLACE_NAME} [user] (failed)`;

/** Distinctive enough that the compared row proves it never reached the user. */
const REFUSED_CLONE_MESSAGE = "@@the injected git port refused this clone@@";

const CLONE_URL = "https://github.com/anthropics/claude-plugins-official.git";

/** Stands in for the `randomUUID()` staging leaf, which cannot be a literal. */
const STAGED_CLONE_DIR = "<sources-staging>/<uuid>";
const UUID_LEAF = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The single clone the hard-coded github shorthand produces, authless. */
const BOOTSTRAP_CLONE: GitCloneCall = { dir: STAGED_CLONE_DIR, url: CLONE_URL };

/**
 * SG-SSH-02: the ssh retry of a failed bootstrap clone. The run's refusing ssh
 * makes the probe answer not-configured, so https goes first.
 */
const SSH_CLONE_URL = "git@github.com:anthropics/claude-plugins-official.git";
const BOOTSTRAP_SSH_CLONE: GitCloneCall = { dir: STAGED_CLONE_DIR, url: SSH_CLONE_URL };

/** The manifest the cloned staging tree carries. */
const MARKETPLACE_MANIFEST = `{
  "name": "${BOOTSTRAP_MARKETPLACE_NAME}",
  "owner": { "name": "seed owner" },
  "plugins": [{ "name": "hello", "source": "./plugins/hello", "version": "1.0.0" }]
}
`;

interface HermeticScope {
  readonly cwd: string;
  readonly sourceTree: string;
  /** How many times the case tried to start a git process itself. */
  readonly gitProcessRuns: () => number;
}

interface GitPort {
  readonly gitOps: EdgeDeps["gitOps"];
  readonly clones: readonly GitCloneCall[];
}

/** The missing-dependency step's answer when the user scope needs no install. */
const NO_DEPENDENCY_INSTALLS = { rows: [], mcpConfigNotices: [] };

function createBootstrapDeps(
  gitOps: EdgeDeps["gitOps"],
  installMissingDependencies: EdgeDeps["installMissingDependencies"] = () =>
    Promise.resolve(NO_DEPENDENCY_INSTALLS),
) {
  return { completionCache: createCompletionCache(), gitOps, installMissingDependencies };
}

/**
 * SG-TRN-01 / NFR-5: replace `run` of the default git process with a
 * counting fail-fast throw owned by the test context, which restores it after
 * the case. `NODE_GIT_PROCESS.run` is the door because `platform/git.ts`
 * binds the default port's git commands to `NODE_GIT_PROCESS` and reads `run`
 * when one of them starts, so the trap refuses each git process the default
 * port would start before it starts, and no request leaves the machine.
 *
 * On the cases that reach the clone the zero asserted against this counter
 * CAN rise, which is what makes it a measurement rather than a regression
 * guard. With the `gitOps` forward deleted so the bootstrap source
 * falls back to `DEFAULT_GIT_OPS`, the hard-coded github source's clone
 * reaches the trap, which counts one run, alongside an empty clone recorder.
 * What the zero states is therefore that the clone was carried out by the
 * INJECTED port and never by system git. On the rejecting cases the same
 * plant leaves it green -- they never reach a clone -- so there it is a
 * regression guard.
 *
 * The door is not `https.request`: system git is a child process that opens
 * its own connections, so a spy on Node's HTTP client records zero whatever
 * the handler does. Nor is it `globalThis.fetch`, whose only caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`: the
 * bootstrap source is a github repository, not a hosted catalog, so no case
 * reaches it.
 */
function trapGitProcess(t: TestContext): () => number {
  const runSpy = t.mock.method(NODE_GIT_PROCESS, "run", (): Promise<never> =>
    Promise.reject(new Error("the bootstrap handler must reach git through the injected port")),
  );
  return (): number => runSpy.mock.callCount();
}

/**
 * One temporary working directory, one temporary home, and one source tree per
 * case, with the agent-directory variable cleared: `getAgentDir()` reads it
 * before `homedir()`, so an ambient value would defeat a hermetic `HOME` (SC-1).
 * Removal and both environment restores are registered before the handler runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { cwd } = await createHermeticEnvironment(t, `plugin-bootstrap-${label}-`);
  const sourceTree = await mkdtemp(path.join(tmpdir(), `plugin-bootstrap-${label}-source-`));
  t.after(async () => {
    await rm(sourceTree, { recursive: true, force: true });
  });
  await mkdir(path.join(sourceTree, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(sourceTree, ".claude-plugin", "marketplace.json"),
    MARKETPLACE_MANIFEST,
    "utf8",
  );
  const gitProcessRuns = trapGitProcess(t);
  return { cwd, sourceTree, gitProcessRuns };
}

/**
 * The git port, which admits only the one remote a case may reach and drops the
 * GitHub credential bundle the provider attaches, because the recorder clones
 * every call structurally and a function member cannot survive that. Every
 * operation, the clone included, is the fake's own.
 */
function createGitPort(sourceTree: string, cloneError?: Error): GitPort {
  const git = createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [CLONE_URL, SSH_CLONE_URL],
    cloneFixture: { boundary: "local", sourceDir: sourceTree },
    ...(cloneError === undefined ? {} : { cloneError }),
  });
  const gitOps: EdgeDeps["gitOps"] = {
    ...git.gitOps,
    async clone(cloneOptions) {
      const { auth: _auth, ...cloneOptionsWithoutCredentials } = cloneOptions;
      await git.gitOps.clone(cloneOptionsWithoutCredentials);
    },
  };

  return { gitOps, clones: git.state.calls.clone };
}

function userStagingRoot(cwd: string): string {
  return path.join(locationsFor("user" satisfies Scope, cwd).extensionRoot, "sources-staging");
}

/**
 * Substitute the stable token for a staging leaf that is a UUID under the user
 * scope's staging root, so the whole recorder stays comparable and a clone staged
 * anywhere else still fails on its directory.
 */
function describeClones(clones: readonly GitCloneCall[], stagingRoot: string): GitCloneCall[] {
  return clones.map((call) => {
    const staged =
      path.dirname(call.dir) === stagingRoot && UUID_LEAF.test(path.basename(call.dir));
    return { ...call, dir: staged ? STAGED_CLONE_DIR : call.dir };
  });
}

test("clones through the injected git port into the user scope at the accepted arity", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "accepted");
  const { ctx, verifyBoundary } = createNotificationBoundary(1, { value: cwd, reads: 1 });
  const git = createGitPort(sourceTree);
  const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

  const outcomes: unknown[] = [];

  // act
  await bootstrapHandler("", ctx, runWithNothingLoaded(), undefined, {
    onOutcome(fact) {
      outcomes.push(fact);
    },
  });

  // assert
  assert.deepStrictEqual(outcomes, [{ name: BOOTSTRAP_MARKETPLACE_NAME, kind: "added" }]);
  assert.deepStrictEqual(describeClones(git.clones, userStagingRoot(cwd)), [BOOTSTRAP_CLONE]);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("PBM-03: browser Bootstrap skips the official name even with a different source", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "recorded");
  const name = BOOTSTRAP_MARKETPLACE_NAME;
  await saveState(locationsFor("user", cwd).extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: { [name]: marketplaceRecord(name, "user", sourceTree, {}) },
  });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));
  const outcomes: unknown[] = [];

  // act
  await bootstrapHandler("", ctx, runWithNothingLoaded(), undefined, {
    onlyIfAbsent: true,
    onOutcome(fact) {
      outcomes.push(fact);
    },
  });

  // assert
  assert.deepStrictEqual(outcomes, [{ name, kind: "unchanged" }]);
  assert.deepStrictEqual(notifications, [
    { message: "● claude-plugins-official [user] (skipped) {already added}" },
  ]);
  assert.deepStrictEqual(git.clones, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("D-PL2-09: forwards the missing-dependency step, which the workflow runs once in the user scope", async (t) => {
  // arrange
  const { cwd, sourceTree } = await createHermeticScope(t, "dependency-step");
  const { ctx, verifyBoundary } = createNotificationBoundary(1, { value: cwd, reads: 1 });
  const git = createGitPort(sourceTree);
  const requests: { readonly scope: Scope; readonly cwd: string }[] = [];
  const bootstrapHandler = makeBootstrapHandler(
    createBootstrapDeps(git.gitOps, (request) => {
      requests.push({ scope: request.scope, cwd: request.cwd });
      return Promise.resolve(NO_DEPENDENCY_INSTALLS);
    }),
  );

  // act
  await bootstrapHandler("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(requests, [{ scope: "user", cwd }]);
  verifyBoundary();
});

for (const { args, label, tokens } of [
  { args: "official", label: "one", tokens: "a single positional token" },
  { args: "official extra", label: "two", tokens: "two positional tokens" },
]) {
  test(`rejects ${tokens} with the no-arguments sentence and never reaches the workflow`, async (t) => {
    // arrange
    const { sourceTree, gitProcessRuns } = await createHermeticScope(t, `positional-${label}`);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const git = createGitPort(sourceTree);
    const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

    // act
    await bootstrapHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: NO_ARGUMENTS_MESSAGE, severity: "error" }]);
    assert.deepStrictEqual(git.clones, []);
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

for (const scope of ["user", "project"] satisfies readonly Scope[]) {
  test(`rejects --scope ${scope} as never accepted, because bootstrap always targets the user scope`, async (t) => {
    // arrange
    const { sourceTree, gitProcessRuns } = await createHermeticScope(t, `scope-${scope}`);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const git = createGitPort(sourceTree);
    const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

    // act
    await bootstrapHandler(`--scope ${scope}`, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: SCOPE_NOT_ACCEPTED_MESSAGE, severity: "error" },
    ]);
    assert.deepStrictEqual(git.clones, []);
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

for (const { args, flag, label, subject } of [
  { args: "--local", flag: "--local", label: "alone", subject: "when it is the only token" },
  { args: "--bogus", flag: "--bogus", label: "bogus", subject: "when it is the only token" },
  {
    args: "extra --bogus",
    flag: "--bogus",
    label: "with-positional",
    subject: "before the positional is rejected",
  },
  {
    args: "--scope user --local",
    flag: "--local",
    label: "with-scope",
    subject: "before the scope guard is consulted",
  },
]) {
  test(`rejects the flag ${flag} as unknown ${subject}`, async (t) => {
    // arrange
    const { sourceTree, gitProcessRuns } = await createHermeticScope(t, `scope-target-${label}`);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const git = createGitPort(sourceTree);
    const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

    // act
    await bootstrapHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `Unknown flag: "${flag}".\n\nUsage: /claude:plugin bootstrap`, severity: "error" },
    ]);
    assert.deepStrictEqual(git.clones, []);
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

for (const { args, label, subject } of [
  { args: "--scope nope", label: "bare", subject: "no positional token accompanies it" },
  {
    args: "extra --scope nope",
    label: "with-positional",
    subject: "a positional token is already present",
  },
]) {
  test(`reports an unrecognised scope value with the bootstrap usage block when ${subject}`, async (t) => {
    // arrange
    const { sourceTree, gitProcessRuns } = await createHermeticScope(t, `invalid-scope-${label}`);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const git = createGitPort(sourceTree);
    const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

    // act
    await bootstrapHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: INVALID_SCOPE_MESSAGE, severity: "error" }]);
    assert.deepStrictEqual(git.clones, []);
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

test("converts a thrown bootstrap failure into one failed marketplace row carrying no error text", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "failure");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree, new Error(REFUSED_CLONE_MESSAGE));
  const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

  // act
  await bootstrapHandler("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: FAILED_ROW_MESSAGE, severity: "error" }]);
  assert.deepStrictEqual(describeClones(git.clones, userStagingRoot(cwd)), [
    BOOTSTRAP_CLONE,
    BOOTSTRAP_SSH_CLONE,
  ]);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("WR-02: lets a missing-dependency step that throws after the add committed fail the command with that error, not a failed row", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "step-throws");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const stepError = Object.assign(new Error("dependency copy vanished"), { code: "ENOENT" });
  const bootstrapHandler = makeBootstrapHandler(
    createBootstrapDeps(git.gitOps, () => Promise.reject(stepError)),
  );

  // act & assert
  await assert.rejects(
    () => bootstrapHandler("", ctx, runWithNothingLoaded()),
    (error: unknown) => error === stepError,
  );
  assert.deepStrictEqual(notifications, [
    // D-SG-22: the run's refusing ssh makes the probe answer not-configured.
    {
      message: `● ${BOOTSTRAP_MARKETPLACE_NAME} [user] (added)\n  SSH not configured, cloning via HTTPS: https://github.com/anthropics/claude-plugins-official.git`,
    },
  ]);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("GHB-03: fails the command with the typed error naming the variable when the GitHub base is invalid", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "invalid-base");
  setGitHubBaseUrl(t, "http://mirror.test");
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });
  const git = createGitPort(sourceTree);
  const bootstrapHandler = makeBootstrapHandler(createBootstrapDeps(git.gitOps));

  // act & assert
  await assert.rejects(
    () => bootstrapHandler("", ctx, runWithNothingLoaded()),
    (error: unknown) => {
      assert.ok(error instanceof InvalidGitHubBaseUrlError);
      assert.strictEqual(error.variable, "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL");
      assert.strictEqual(error.problem, "scheme");
      return true;
    },
  );
  assert.deepStrictEqual(git.clones, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

for (const mode of ["json", "rpc"] as const) {
  for (const { args, message } of [
    {
      args: "--scope bad",
      message: 'Invalid --scope value: "bad". Must be "user" or "project".',
    },
    {
      args: "extra",
      message: "bootstrap takes no arguments.",
    },
    {
      args: "--scope user",
      message: "bootstrap does not accept --scope; it always targets user scope.",
    },
  ]) {
    test(`appends plugin/bootstrap rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);
      const deps = mock<Parameters<typeof makeBootstrapHandler>[0]>({
        exactParams: true,
        name: "handler dependencies",
      });
      const commandHandler = makeBootstrapHandler(deps);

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
            usage: "Usage: /claude:plugin bootstrap",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
      verify(deps);
    });
  }
}
