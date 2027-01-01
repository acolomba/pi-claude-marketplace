// Owner for edge/handlers/marketplace/add.ts (MOD-09).
//
// D-116-05 (O3) places this handler in the injected-port group: `deps.gitOps`
// is a declared member of `EdgeDeps` and the shim forwards it into the add
// workflow's options bag. That forward is the exact-argument proof this tier can
// give, so every delegating case drives a url source the workflow MUST clone and
// compares the whole clone recorder of `createGitOpsFake`. Only the identical
// port object the handler was constructed with can produce that recording.
//
// The shim forwards `deps.gitOps` from exactly ONE call site, so one plant
// covers the forward. It forwards its private USAGE string to TWO consumers --
// the flag scan and the positional parse -- so two rejection cases are needed to
// prove both received it, one per consumer.
//
// Every seeded source is `https://gitlab.example.com/team/alpha#main`, a url
// source. That is the shape that puts the git port on the clone path at all (a
// path source never reaches git).
//
// The staging directory carries a `randomUUID()` leaf, so the recorded `dir`
// cannot be a hand-authored literal. The recorder is still compared as one whole
// value: a leaf that is a UUID under the EXPECTED scope's staging root is
// substituted for a stable token, and any other directory is compared verbatim,
// so a wrong scope fails on the directory rather than passing silently.
//
// NFR-5 / SG-TRN-01: every case also traps the door every git process of the
// default port starts through -- `NODE_GIT_PROCESS.run`, replaced by a
// counting fail-fast throw -- and asserts that it counted ZERO runs. On the
// clone-carrying rows that zero CAN rise, which is what separates it from a
// regression guard: deleting the handler's single `gitOps: deps.gitOps`
// forward drops the add workflow onto `DEFAULT_GIT_OPS`, whose clone starts
// system git -- the trap counts one run on each of the seven
// clone-carrying rows, before any git process starts, and exactly those rows
// go red. What the zero states there, beside the clone recorder, is that the
// clone was carried out by the injected port and never by system git. On the
// path-source row and the rejecting rows the same plant leaves the zero
// GREEN, because neither ever clones; there it is a regression guard, not a
// measurement. See `trapGitProcess` for why neither `https.request` nor
// `globalThis.fetch` is the door watched.
//
// What this owner proves about scope is where the command LANDED, not an
// argument list it has no injection point against: the scope member reaches the
// workflow inside an options bag, so each delegating case reads back which
// scope's `state.json` and which config file exist on disk. The scope-target flag
// is observable the same way -- it switches the config write-back from
// `claude-plugins.json` to `claude-plugins.local.json` -- which is what makes
// "present only when supplied" provable rather than asserted.
//
// Arity: the schema declares ONE REQUIRED positional. Zero positionals get the
// collapsed missing-argument sentence, and a second positional is rejected with
// `Too many arguments.` before any clone or config write.
//
// A scope flag and the scope-target flag supplied together are NOT
// mutually exclusive: `extractLocalFlag` consumes `--scope <value>` as a
// downstream-owned pair and removes only the scope-target token from the
// residual, so both members reach the workflow. The case states that observed
// outcome and proves it by the two effects landing in the same scope root.
//
// No exhaustiveness claim: the module holds no switch and no closed-union
// dispatch, so a missing-arm plant has no target here. No case asserts the
// absence of direct process output (fallow owns that). The rejection
// cases do not restate the flag-scan rule owned by
// test/edge/handlers/shared.test.ts, the collapse comparison owned by
// test/edge/handlers/marketplace/shared.test.ts, or the tokenizer diagnostics
// owned by test/edge/args.test.ts -- what they add is this handler's own usage
// string reaching each consumer and its early return leaving the workflow, the
// git port, and the disk untouched. None re-derives the add workflow's outcome,
// which belongs to test/orchestrators/marketplace/add.test.ts.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { mock, verify } from "strong-mock";

import { makeAddHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { NODE_GIT_PROCESS } from "../../../../extensions/pi-claude-marketplace/platform/git-process.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { createGitOpsFake } from "../../../platform/git-ops-fake.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";

import type { GitOps } from "../../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type {
  ScopeDependencyInstallFn,
  ScopeDependencyInstallRequest,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

// The Git call shape is derived from the injected fake so a seam change is a
// compile error in this suite rather than a silently stale hand-copied type.
type GitCloneCall = ReturnType<typeof createGitOpsFake>["state"]["calls"]["clone"][number];

/**
 * A recorded clone with its auth bundle reduced to the one comparable field.
 * The bundle carries three closures, so a literal expectation cannot spell it;
 * the bound host is what a wrong binding would get wrong.
 */
type DescribedCloneCall = Omit<GitCloneCall, "auth"> & {
  readonly auth?: { readonly host: string };
};

/** Written out by hand; never read back off the module under test. */
const USAGE =
  "Usage: /claude:plugin marketplace add <source> [--scope user|project] [--local] [--sparse <paths...>]";

const URL_SOURCE = "https://gitlab.example.com/team/alpha#main";
const CLONE_URL = "https://gitlab.example.com/team/alpha";

/** The manifest the cloned staging tree and the path source both carry. */
const MARKETPLACE_MANIFEST = `{
  "name": "seeded",
  "owner": { "name": "seed owner" },
  "plugins": [{ "name": "hello", "source": "./plugins/hello", "version": "1.0.0" }]
}
`;

const USER_ADDED_ROW = "● seeded [user] (added)";
const PROJECT_ADDED_ROW = "● seeded [project] (added)";

/** Stands in for the `randomUUID()` staging leaf, which cannot be a literal. */
const STAGED_CLONE_DIR = "<sources-staging>/<uuid>";
const UUID_LEAF = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The single clone a url source pinned to `main` produces. The provider
 * registry does not claim `gitlab.example.com`, and the clone still carries a
 * bundle bound to it, so a credential already in the user's helper is reachable
 * (GAUTH-03).
 */
const ALPHA_CLONE: DescribedCloneCall = {
  dir: STAGED_CLONE_DIR,
  url: CLONE_URL,
  ref: "main",
  singleBranch: true,
  auth: { host: "gitlab.example.com" },
};

interface ScopeFootprint {
  readonly state: boolean;
  readonly config: boolean;
  readonly localConfig: boolean;
}

interface AddFootprint {
  readonly user: ScopeFootprint;
  readonly project: ScopeFootprint;
}

const NOTHING_WRITTEN: AddFootprint = {
  user: { state: false, config: false, localConfig: false },
  project: { state: false, config: false, localConfig: false },
};

const USER_BASE_CONFIG: AddFootprint = {
  user: { state: true, config: true, localConfig: false },
  project: { state: false, config: false, localConfig: false },
};

const USER_LOCAL_CONFIG: AddFootprint = {
  user: { state: true, config: false, localConfig: true },
  project: { state: false, config: false, localConfig: false },
};

interface HermeticScope {
  readonly cwd: string;
  /** A directory carrying a valid marketplace manifest. */
  readonly sourceTree: string;
  /** How many times the case tried to start a git process itself. */
  readonly gitProcessRuns: () => number;
}

/**
 * SG-TRN-01 / NFR-5: replace `run` of the default git process with a
 * counting fail-fast throw owned by the test context, which restores it after
 * the case. `NODE_GIT_PROCESS.run` is the door because `platform/git.ts`
 * binds the default port's git commands to `NODE_GIT_PROCESS` and reads `run`
 * when one of them starts, so the trap refuses each git process the default
 * port would start before it starts, and no request leaves the machine.
 *
 * Unlike the read-only siblings in this tier, the zero asserted against this
 * counter CAN rise, and that is what makes it a measurement rather than a
 * regression guard: every delegating case drives a URL source the workflow MUST
 * clone, so the git work really happens -- what the zero says is that it was
 * carried out by the INJECTED port and never by system git. With the handler's
 * single `gitOps: deps.gitOps` forward deleted, the add workflow falls back to
 * `DEFAULT_GIT_OPS` and this counter reads 1.
 *
 * The door is not `https.request`: system git is a child process that opens
 * its own connections, so a spy on Node's HTTP client records zero whatever
 * the handler does. Nor is it `globalThis.fetch`, whose only caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`: every
 * seeded source is a git url, so no case reaches it.
 */
function trapGitProcess(t: TestContext): () => number {
  const runSpy = t.mock.method(NODE_GIT_PROCESS, "run", (): Promise<never> =>
    Promise.reject(new Error("the marketplace add must reach git through the injected port")),
  );
  return (): number => runSpy.mock.callCount();
}

async function exists(target: string): Promise<boolean> {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

async function readScopeFootprint(scope: Scope, cwd: string): Promise<ScopeFootprint> {
  const locations = locationsFor(scope, cwd);
  return {
    state: await exists(locations.stateJsonPath),
    config: await exists(locations.baseConfigJsonPath),
    localConfig: await exists(locations.localConfigJsonPath),
  };
}

/** Which scope the command actually landed in, and through which config file. */
async function readAddFootprint(cwd: string): Promise<AddFootprint> {
  return {
    user: await readScopeFootprint("user", cwd),
    project: await readScopeFootprint("project", cwd),
  };
}

function stagingRootFor(scope: Scope, cwd: string): string {
  return path.join(locationsFor(scope, cwd).extensionRoot, "sources-staging");
}

/**
 * Substitute the stable token for a staging leaf that is a UUID under the
 * expected scope's staging root, and reduce the auth bundle to its bound host,
 * so the whole recorder stays comparable and a clone into the wrong scope root
 * or carrying a bundle bound to the wrong host still fails.
 */
function describeClone(call: GitCloneCall, stagingRoot: string): DescribedCloneCall {
  const staged = path.dirname(call.dir) === stagingRoot && UUID_LEAF.test(path.basename(call.dir));
  const { auth, ...dataCall } = call;
  return {
    ...dataCall,
    dir: staged ? STAGED_CLONE_DIR : call.dir,
    ...(auth === undefined ? {} : { auth: { host: auth.host } }),
  };
}

/**
 * One temporary working directory, one temporary home, and one source tree per
 * case, with the agent-directory variable cleared: `getAgentDir()` reads it
 * before `homedir()`, so an ambient value would defeat a hermetic `HOME` (SC-1).
 * Removal and both environment restores are registered before the handler runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { cwd } = await createHermeticEnvironment(t, `mp-add-${label}-`);
  const sourceTree = await mkdtemp(path.join(tmpdir(), `mp-add-${label}-source-`));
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

/** The git port, which only ever admits the one remote a case may reach. */
function createGitPort(sourceTree: string): ReturnType<typeof createGitOpsFake> {
  return createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [CLONE_URL],
    cloneFixture: { boundary: "local", sourceDir: sourceTree },
  });
}

function createAddDeps(
  gitOps: GitOps,
  installMissingDependencies: ScopeDependencyInstallFn = () =>
    Promise.resolve({ rows: [], mcpConfigNotices: [] }),
): Parameters<typeof makeAddHandler>[0] {
  return { completionCache: createCompletionCache(), gitOps, installMissingDependencies };
}

test("clones through the injected port into the user scope when no scope flag narrows the command", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "default-scope");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(URL_SOURCE, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: USER_ADDED_ROW }]);
  assert.deepStrictEqual(await readAddFootprint(cwd), USER_BASE_CONFIG);
  assert.deepStrictEqual(
    git.state.calls.clone.map((call) => describeClone(call, stagingRootFor("user", cwd))),
    [ALPHA_CLONE],
  );
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("forwards the missing-dependency step and renders its rows under the added marketplace (D-PL2-09)", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "dependencies");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const requests: Omit<ScopeDependencyInstallRequest, "ctx" | "run" | "select">[] = [];
  const addHandler = makeAddHandler(
    createAddDeps(git.gitOps, ({ scope, cwd: requestCwd }) => {
      requests.push({ scope, cwd: requestCwd });
      return Promise.resolve({
        rows: [
          {
            status: "installed",
            name: "lib@seeded",
            version: "1.0.0",
            dependencies: [],
            reasons: ["dependency installed"],
            severity: "info",
            needsReload: true,
          },
        ],
        mcpConfigNotices: [],
      });
    }),
  );

  // act
  await addHandler(`${URL_SOURCE} --scope project`, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(requests, [{ scope: "project", cwd }]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● seeded [project] (added)\n" +
        "  ● lib@seeded v1.0.0 (installed) {dependency installed}\n" +
        "\n" +
        "/reload to pick up changes",
    },
  ]);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

for (const { footprint, row, scope } of [
  {
    footprint: USER_BASE_CONFIG,
    row: USER_ADDED_ROW,
    scope: "user",
  },
  {
    footprint: {
      user: { state: false, config: false, localConfig: false },
      project: { state: true, config: true, localConfig: false },
    },
    row: PROJECT_ADDED_ROW,
    scope: "project",
  },
] satisfies readonly {
  readonly footprint: AddFootprint;
  readonly row: string;
  readonly scope: Scope;
}[]) {
  test(`clones into the ${scope} scope when --scope ${scope} selects it`, async (t) => {
    // arrange
    const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, `scope-${scope}`);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const git = createGitPort(sourceTree);
    const addHandler = makeAddHandler(createAddDeps(git.gitOps));

    // act
    await addHandler(`${URL_SOURCE} --scope ${scope}`, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: row }]);
    assert.deepStrictEqual(await readAddFootprint(cwd), footprint);
    assert.deepStrictEqual(
      git.state.calls.clone.map((call) => describeClone(call, stagingRootFor(scope, cwd))),
      [ALPHA_CLONE],
    );
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

for (const { args, position } of [
  { args: `${URL_SOURCE} --local`, position: "after" },
  { args: `--local ${URL_SOURCE}`, position: "before" },
]) {
  test(`records the marketplace in the per-machine config when the scope-target flag is supplied ${position} the source`, async (t) => {
    // arrange
    const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, `local-${position}`);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const git = createGitPort(sourceTree);
    const addHandler = makeAddHandler(createAddDeps(git.gitOps));

    // act
    await addHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: USER_ADDED_ROW }]);
    assert.deepStrictEqual(await readAddFootprint(cwd), USER_LOCAL_CONFIG);
    assert.deepStrictEqual(
      git.state.calls.clone.map((call) => describeClone(call, stagingRootFor("user", cwd))),
      [ALPHA_CLONE],
    );
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

test("carries a scope flag and the scope-target flag through together rather than rejecting the pair", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "scope-and-target");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(`${URL_SOURCE} --scope project --local`, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: PROJECT_ADDED_ROW }]);
  assert.deepStrictEqual(await readAddFootprint(cwd), {
    user: { state: false, config: false, localConfig: false },
    project: { state: true, config: false, localConfig: true },
  });
  assert.deepStrictEqual(
    git.state.calls.clone.map((call) => describeClone(call, stagingRootFor("project", cwd))),
    [ALPHA_CLONE],
  );
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("adds a path source without ever reaching the git port it was handed (NFR-5)", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "path-source");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(sourceTree, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: USER_ADDED_ROW }]);
  assert.deepStrictEqual(await readAddFootprint(cwd), USER_BASE_CONFIG);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("PBM-01: adds exactly the source that it gets as a value, with the options of the arguments", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "value");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));
  const source = path.join(sourceTree, `it's "my" tools --scope`);
  await mkdir(source);
  await rename(path.join(sourceTree, ".claude-plugin"), path.join(source, ".claude-plugin"));

  const outcomes: unknown[] = [];

  // act
  await addHandler(
    "--scope project --local",
    ctx,
    runWithNothingLoaded(),
    { scope: "user" },
    source,
    (fact) => {
      outcomes.push(fact);
    },
  );

  // assert
  assert.deepStrictEqual(outcomes, [{ name: "seeded", kind: "added" }]);
  const config = await readFile(locationsFor("project", cwd).localConfigJsonPath, "utf8");
  assert.deepStrictEqual(notifications, [{ message: PROJECT_ADDED_ROW }]);
  assert.deepStrictEqual(await readAddFootprint(cwd), {
    user: { state: false, config: false, localConfig: false },
    project: { state: true, config: false, localConfig: true },
  });
  assert.deepStrictEqual((JSON.parse(config) as { marketplaces: unknown }).marketplaces, {
    seeded: { source },
  });
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("PBM-01: reads a value that starts with dashes as a source and as no option", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "value-dashes");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler("", ctx, runWithNothingLoaded(), undefined, "--local");

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A marketplace operation has failed.\n\n" +
        "\u2298 --local [user] (failed) {unsupported source}",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

for (const { args, message } of [
  { args: URL_SOURCE, message: "Too many arguments." },
  { args: "--frobnicate", message: 'Unknown flag: "--frobnicate".' },
]) {
  test(`PBM-01: refuses ${args} beside a source that is a value`, async (t) => {
    // arrange
    const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "value-surplus");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const git = createGitPort(sourceTree);
    const addHandler = makeAddHandler(createAddDeps(git.gitOps));

    // act
    await addHandler(args, ctx, runWithNothingLoaded(), undefined, sourceTree);

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${message}\n\n${USAGE}`, severity: "error" },
    ]);
    assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
  });
}

test("D-SG-17: reads the typed source in the command-line form, which refuses an ssh:// URL", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "ssh-url");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler("ssh://gitlab.example.com/team/alpha.git", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A marketplace operation has failed.\n\n" +
        "⊘ ssh://gitlab.example.com/team/alpha.git [user] (failed) {unsupported source}",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("collapses the duplicated usage block to one sentence when no source is supplied and adds nothing", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "no-source");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Missing required argument.\n\n${USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("reports an unknown long flag against the add usage block and adds nothing", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "unknown-flag");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(`${URL_SOURCE} --frobnicate`, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Unknown flag: "--frobnicate".\n\n${USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("shows an unrecognised scope value verbatim against the add usage block and adds nothing", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "invalid-scope");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(`${URL_SOURCE} --scope bogus`, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: `Invalid --scope value: "bogus". Must be "user" or "project".\n\n${USAGE}`,
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("rejects surplus input before cloning or writing config", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "surplus");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(`${URL_SOURCE} surplus`, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `Too many arguments.\n\n${USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(await readAddFootprint(cwd), NOTHING_WRITTEN);
  assert.deepStrictEqual(git.state.calls.clone, []);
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
      args: "--bogus",
      message: 'Unknown flag: "--bogus".',
    },
    {
      args: "",
      message: "Missing required argument.",
    },
    {
      args: '""',
      message: "Source must not be empty.",
    },
    {
      args: "alpha@official beta@official",
      message: "Too many arguments.",
    },
  ]) {
    test(`appends marketplace/add rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);
      const deps = mock<Parameters<typeof makeAddHandler>[0]>({
        exactParams: true,
        name: "handler dependencies",
      });
      const commandHandler = makeAddHandler(deps);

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
      verify(deps);
    });
  }
}

test("checks out the directories after --sparse and keeps the scope that follows them", async (t) => {
  // arrange
  const { cwd, sourceTree, gitProcessRuns } = await createHermeticScope(t, "sparse");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(
    `${URL_SOURCE} --sparse .claude-plugin 'team plugins' --scope project`,
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(notifications, [{ message: PROJECT_ADDED_ROW }]);
  assert.deepStrictEqual(
    git.state.calls.clone.map((call) => describeClone(call, stagingRootFor("project", cwd))),
    [{ ...ALPHA_CLONE, sparsePaths: [".claude-plugin", "team plugins"] }],
  );
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});

test("rejects --sparse without a directory before cloning", async (t) => {
  // arrange
  const { sourceTree, gitProcessRuns } = await createHermeticScope(t, "empty-sparse");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const git = createGitPort(sourceTree);
  const addHandler = makeAddHandler(createAddDeps(git.gitOps));

  // act
  await addHandler(`${URL_SOURCE} --sparse`, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `--sparse requires at least one directory.\n\n${USAGE}`, severity: "error" },
  ]);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
});
