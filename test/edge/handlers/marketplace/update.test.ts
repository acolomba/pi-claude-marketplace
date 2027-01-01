// Owner for edge/handlers/marketplace/update.ts (MOD-09).
//
// The shim's real promise is a two-way workflow selection driven purely by
// argument arity: no positional selects `updateAllMarketplaces`, one positional
// selects `updateMarketplace`. Both arms forward the same two injected ports,
// so every delegating case seeds THREE marketplaces -- `alpha` and `beta` in the
// project scope and a second `alpha` in the user scope -- and compares the git
// port's whole freshness recorder: the checkouts whose `HEAD` it read and the
// `ls-remote` calls it ran (D-SG-10). A single-marketplace run records one of
// each and an all-marketplaces run records three, so the recorder discriminates
// the two arms rather than merely showing that one of them ran.
//
// D-05: every emission renders from the run the handler receives, so no case
// builds the handler with a tool inventory.
//
// D-116-05 (O3) places this handler in the injected-port group: `deps.gitOps`
// and `deps.pluginUpdate` are declared members of `EdgeDeps`, so the plugin
// update port is a strict interaction mock with exact-parameter matching and the
// git port is `createGitOpsFake`. Both recordings are only possible if the
// identical port objects the handler was constructed with reached the workflow.
//
// D-10-18 adds a second promise to the shim: the handler IS the autoupdate
// cascade's run boundary, so it calls `deps.beginPluginUpdateRun({ ctx, run })`
// once per command and never while the handler is being built. One case counts those
// calls; the rest inject a factory whose return value is fixed, so only the
// counting case can see the difference between a per-command allocation and a
// registration-time one.
//
// Every seeded marketplace is a url source pinned to `main`, which is the shape
// that puts the git port on the refresh path at all: a path source never reaches
// git. The project-scope `alpha` is the only marketplace with autoupdate on and
// the only one carrying an installed plugin, so the cascade -- and therefore the
// plugin update port -- fires on exactly the two selection cases and on no other.
//
// Each checkout's `HEAD` is the commit its remote advertises, so every refresh
// finds it current, clones nothing, and leaves each manifest byte-identical:
// every row is the `(skipped) {up-to-date}` no-op. That keeps each delegation a
// minimal effect rather than a re-derivation of the update workflow's own
// detail tokens, which belong to test/orchestrators/marketplace/update.test.ts.
//
// NFR-5 / SG-TRN-01: every case also traps the door every git process of the
// default port starts through -- `NODE_GIT_PROCESS.run`, replaced by a
// counting fail-fast throw -- and asserts that it counted ZERO runs. On the
// refreshing rows that zero CAN rise: with both `gitOps: deps.gitOps`
// forwards deleted, the workflow falls back to `DEFAULT_GIT_OPS`, whose
// freshness checks start system git, and exactly the seven refreshing rows go
// red. Beside the freshness RECORDER, which carries the delegation claim, the
// zero states that no check ran as a git process of its own. On the
// rejecting rows it is a regression guard. See `trapGitProcess` for the
// measurement.
//
// Arity: the positional schema declares ONE optional entry, so zero and one
// positional are both accepted and there is no count below the accepted range.
// Surplus positionals and unknown flags reject before a refresh; the shared
// schema validates the entire argument list.
//
// No exhaustiveness claim: the selection is an `if` over an optional value, not a
// switch over a closed union, so a missing-arm plant has no target here. No case
// asserts the absence of direct process output (fallow owns that), none
// restates the tokenizer rules owned by test/edge/args.test.ts or the positional
// schema owned by test/edge/args-schema.test.ts, and none re-derives either
// update workflow's outcome.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { makeMarketplaceUpdateHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/marketplace/update.ts";
import { createPluginUpdateOperations } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { loadState } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { NODE_GIT_PROCESS } from "../../../../extensions/pi-claude-marketplace/platform/git-process.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { createGitOpsFake } from "../../../platform/git-ops-fake.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import { mergeMarketplaceIntoState, seedAutoupdateConfig } from "../marketplace-seed.ts";

import type { EdgeDeps } from "../../../../extensions/pi-claude-marketplace/edge/types.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { GitOpsFake } from "../../../platform/git-ops-fake.ts";

// Both port shapes are derived from the handler's own dependency object, so a
// change to either injection seam is a compile error in this suite rather than a
// silently stale hand-copied type.
type PluginUpdate = ReturnType<EdgeDeps["beginPluginUpdateRun"]>;
type PluginUpdateOutcome = Awaited<ReturnType<PluginUpdate>>;
type GitCalls = GitOpsFake["state"]["calls"];
type GitLsRemoteCall = GitCalls["resolveRemoteRef"][number];

/**
 * A recorded `ls-remote` with its auth bundle reduced to the one comparable
 * field. The bundle carries three closures, so a literal expectation cannot
 * spell it; the bound host is what a wrong binding would get wrong.
 */
type DescribedLsRemoteCall = Omit<GitLsRemoteCall, "auth"> & {
  readonly auth?: { readonly host: string };
};

/** D-SG-10: what the freshness checks of a command recorded on the git port. */
interface FreshnessCalls {
  readonly headReads: GitCalls["resolveRef"];
  readonly lsRemotes: readonly DescribedLsRemoteCall[];
}

/** The host every seeded url source sits on. */
const SOURCE_HOST = "gitlab.example.com";

/** The commit each seeded checkout's `HEAD` names and its remote advertises for `main`. */
const CURRENT_COMMIT = "0000000000000000000000000000000000000001";

/** Written out by hand; never read back off the module under test. */
const USAGE = "Usage: /claude:plugin marketplace update [<name>] [--scope user|project]";

const PROJECT_ALPHA_ROW = "● alpha [project] (skipped) {up-to-date}";
const PROJECT_BETA_ROW = "● beta [project] (skipped) {up-to-date}";
const USER_ALPHA_ROW = "● alpha [user] (skipped) {up-to-date}";

/** A fan-out update remains plural even when one marketplace occupies an emission. */
function pluralUpdateMessage(row: string): string {
  return `${row}\n\nMarketplace update: 1 success`;
}

/** The manifest both the pre- and post-refresh reads see, so every row is a no-op. */
const MARKETPLACE_MANIFEST = `{
  "name": "seeded",
  "owner": { "name": "seed owner" },
  "plugins": [{ "name": "hello", "source": "./plugins/hello", "version": "1.0.0" }]
}
`;

interface HermeticScope {
  readonly cwd: string;
  /** How many times the case tried to start a git process itself. */
  readonly gitProcessRuns: () => number;
}

/** A seeded marketplace: its name and the directory of its checkout. */
interface SeededCheckout {
  readonly name: string;
  readonly dir: string;
}

interface SeededClones {
  readonly projectAlpha: SeededCheckout;
  readonly projectBeta: SeededCheckout;
  readonly userAlpha: SeededCheckout;
}

/**
 * SG-TRN-01 / NFR-5: replace `run` of the default git process with a
 * counting fail-fast throw owned by the test context, which restores it after
 * the case. `NODE_GIT_PROCESS.run` is the door because `platform/git.ts`
 * binds the default port's git commands to `NODE_GIT_PROCESS` and reads `run`
 * when one of them starts, so the trap refuses each git process the default
 * port would start before it starts, and no request leaves the machine.
 *
 * On the refreshing rows the zero asserted against this counter is a
 * measurement, not only a regression guard: every seeded marketplace is a url source the
 * workflow really refreshes, and with both `gitOps: deps.gitOps` forwards deleted the trap
 * counts two runs per refreshed checkout, six on the all-marketplaces row,
 * and the seven refreshing rows go red. The freshness RECORDER beside the
 * zero carries the delegation claim.
 *
 * The door is not `https.request`: system git is a child process that opens
 * its own connections, so a spy on Node's HTTP client records zero whatever
 * the handler does. Nor is it `globalThis.fetch`, whose only caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`: no seeded
 * source names a hosted catalog, so no case reaches it.
 */
function trapGitProcess(t: TestContext): () => number {
  const runSpy = t.mock.method(NODE_GIT_PROCESS, "run", (): Promise<never> =>
    Promise.reject(new Error("the marketplace update must reach git through the injected port")),
  );
  return (): number => runSpy.mock.callCount();
}

/** The remote URL of the seeded marketplace `name`. */
function sourceUrl(name: string): string {
  return `https://${SOURCE_HOST}/team/${name}`;
}

/**
 * D-SG-10: a git port whose remotes are the seeded `alpha` and `beta` sources
 * and advertise `CURRENT_COMMIT`, the commit each checkout's `HEAD` names, so
 * every refresh is current and clones nothing. Any other remote is refused.
 */
function createCurrentGitOps(): GitOpsFake {
  return createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [sourceUrl("alpha"), sourceUrl("beta")],
    initialOid: CURRENT_COMMIT,
    remoteHead: CURRENT_COMMIT,
  });
}

/**
 * D-SG-10: the freshness checks that refreshing `checkouts` in order records:
 * one `HEAD` read of each checkout and one `ls-remote` of its remote's `main`.
 * The `ls-remote` carries a bundle bound to the source's host, so a credential
 * already in the user's helper is reachable (GAUTH-03).
 */
function refreshesOf(...checkouts: readonly SeededCheckout[]): FreshnessCalls {
  return {
    headReads: checkouts.map(({ dir }) => ({ dir, ref: "HEAD" })),
    lsRemotes: checkouts.map(({ name }) => ({
      url: sourceUrl(name),
      ref: "main",
      auth: { host: SOURCE_HOST },
    })),
  };
}

/**
 * The freshness checks `git` recorded, each `ls-remote` reduced to the fields
 * an expectation can spell.
 */
function freshnessCalls(git: GitOpsFake): FreshnessCalls {
  return {
    headReads: git.state.calls.resolveRef,
    lsRemotes: git.state.calls.resolveRemoteRef.map(({ auth, ...dataCall }) => ({
      ...dataCall,
      ...(auth === undefined ? {} : { auth: { host: auth.host } }),
    })),
  };
}

/** The cascade outcome the injected plugin update port promises. */
function unchangedHello(): PluginUpdateOutcome {
  return {
    partition: "unchanged",
    name: "hello",
    fromVersion: "0.0.1",
    toVersion: "0.0.1",
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  };
}

/** One request the missing-dependency step received, reduced to what a case can spell. */
interface DependencyStepRequest {
  readonly scope: Scope;
  readonly cwd: string;
}

/**
 * A missing-dependency step that records each request and installs nothing, so
 * every row stays the `(skipped) {up-to-date}` no-op (D-PL2-10).
 */
function createDependencyStep(): {
  readonly installMissingDependencies: EdgeDeps["installMissingDependencies"];
  readonly requests: DependencyStepRequest[];
} {
  const requests: DependencyStepRequest[] = [];
  return {
    installMissingDependencies: (request) => {
      requests.push({ scope: request.scope, cwd: request.cwd });
      return Promise.resolve({ rows: [], mcpConfigNotices: [] });
    },
    requests,
  };
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared: `getAgentDir()` reads it before `homedir()`,
 * so an ambient value would defeat a hermetic `HOME` (SC-1). Removal and both
 * environment restores are registered before the handler runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { cwd } = await createHermeticEnvironment(t, `mp-update-${label}-`);
  const gitProcessRuns = trapGitProcess(t);
  return { cwd, gitProcessRuns };
}

/**
 * Seed one url-source marketplace pinned to `main` and return its checkout.
 * The refresh threads a bundle bound to `SOURCE_HOST`, so the git port
 * receives an `ls-remote` carrying that bundle, and the user's own credential
 * helper is the only auth path (D-SG-05).
 */
async function seedMarketplace(opts: {
  readonly cwd: string;
  readonly scope: Scope;
  readonly name: string;
  readonly cascades?: readonly string[];
}): Promise<SeededCheckout> {
  const locations = locationsFor(opts.scope, opts.cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  const cloneDir = await locations.sourceCloneDir(opts.name);
  const manifestPath = path.join(cloneDir, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, MARKETPLACE_MANIFEST, "utf8");
  const plugins: Record<string, unknown> = {};
  for (const plugin of opts.cascades ?? []) {
    plugins[plugin] = {
      version: "0.0.1",
      resolvedSource: `./plugins/${plugin}`,
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled: true,
      provenance: "explicit",
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: false,
      userConfig: null,
      compatibilityBasis: "neutral",
    };
  }

  await mergeMarketplaceIntoState(locations.extensionRoot, opts.name, {
    name: opts.name,
    scope: opts.scope,
    source: {
      kind: "url",
      raw: `https://${SOURCE_HOST}/team/${opts.name}#main`,
      url: `https://${SOURCE_HOST}/team/${opts.name}`,
      ref: "main",
    },
    addedFromCwd: opts.cwd,
    manifestPath,
    marketplaceRoot: cloneDir,
    lastSuccessfulManifest: JSON.stringify(JSON.parse(MARKETPLACE_MANIFEST)),
    plugins,
  });
  if (opts.cascades !== undefined) {
    await seedAutoupdateConfig(locations, opts.name, true);
  }

  return { name: opts.name, dir: cloneDir };
}

/**
 * `alpha` and `beta` in the project scope and a second `alpha` in the user
 * scope. Only the project `alpha` cascades, so the plugin update port fires on
 * exactly the runs that reach it.
 */
async function seedThreeMarketplaces(cwd: string): Promise<SeededClones> {
  const projectAlpha = await seedMarketplace({
    cwd,
    scope: "project",
    name: "alpha",
    cascades: ["hello"],
  });
  const projectBeta = await seedMarketplace({ cwd, scope: "project", name: "beta" });
  const userAlpha = await seedMarketplace({ cwd, scope: "user", name: "alpha" });
  return { projectAlpha, projectBeta, userAlpha };
}

test("updates every recorded marketplace in both scopes when no name is supplied", async (t) => {
  // arrange
  const { cwd, gitProcessRuns } = await createHermeticScope(t, "all");
  const clones = await seedThreeMarketplaces(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3, {
    value: cwd,
    reads: 1,
  });
  const git = createCurrentGitOps();
  const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
  when(() => pluginUpdate("hello", "alpha", "project")).thenResolve(unchangedHello());
  const dependencyStep = createDependencyStep();
  const marketplaceUpdateHandler = makeMarketplaceUpdateHandler({
    completionCache: createCompletionCache(),
    gitOps: git.gitOps,
    beginPluginUpdateRun: () => pluginUpdate,
    installMissingDependencies: dependencyStep.installMissingDependencies,
  });

  const started: string[] = [];

  // act
  await marketplaceUpdateHandler("", ctx, runWithNothingLoaded(), undefined, {
    onStart(marketplace, scope) {
      started.push(scope + "/" + marketplace);
    },
  });

  // assert
  assert.deepStrictEqual(started, ["project/alpha", "project/beta", "user/alpha"]);
  assert.deepStrictEqual(notifications, [
    { message: pluralUpdateMessage(PROJECT_ALPHA_ROW) },
    { message: pluralUpdateMessage(PROJECT_BETA_ROW) },
    { message: pluralUpdateMessage(USER_ALPHA_ROW) },
  ]);
  assert.deepStrictEqual(
    freshnessCalls(git),
    refreshesOf(clones.projectAlpha, clones.projectBeta, clones.userAlpha),
  );
  // D-PL2-10: only the project `alpha` cascades, so the step runs once, there.
  assert.deepStrictEqual(dependencyStep.requests, [{ scope: "project", cwd }]);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
  verify(pluginUpdate);
});

test("updates the named marketplace alone and leaves its siblings untouched", async (t) => {
  // arrange
  const { cwd, gitProcessRuns } = await createHermeticScope(t, "named");
  const clones = await seedThreeMarketplaces(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const git = createCurrentGitOps();
  const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
  when(() => pluginUpdate("hello", "alpha", "project")).thenResolve(unchangedHello());
  const dependencyStep = createDependencyStep();
  const marketplaceUpdateHandler = makeMarketplaceUpdateHandler({
    completionCache: createCompletionCache(),
    gitOps: git.gitOps,
    beginPluginUpdateRun: () => pluginUpdate,
    installMissingDependencies: dependencyStep.installMissingDependencies,
  });

  // act
  await marketplaceUpdateHandler("alpha", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [{ message: PROJECT_ALPHA_ROW }]);
  assert.deepStrictEqual(freshnessCalls(git), refreshesOf(clones.projectAlpha));
  // D-PL2-10: only the project `alpha` cascades, so the step runs once, there.
  assert.deepStrictEqual(dependencyStep.requests, [{ scope: "project", cwd }]);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
  verify(pluginUpdate);
});

test("D-10-18: begins one cascade run per command and none when the handler is built", async (t) => {
  // arrange -- every other case injects a factory that returns the same
  // function however often it is called, so those cases are invariant to WHEN
  // the handler calls it. Counting the calls is what pins the run boundary to
  // the command: an allocation in `makeMarketplaceUpdateHandler`'s body
  // instead of the returned closure scores 1 before either command runs, and
  // 1 after both.
  const { cwd, gitProcessRuns } = await createHermeticScope(t, "run-boundary");
  const clones = await seedThreeMarketplaces(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2, {
    value: cwd,
    reads: 2,
  });
  const git = createCurrentGitOps();
  const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
  when(() => pluginUpdate("hello", "alpha", "project"))
    .thenResolve(unchangedHello())
    .times(2);
  let runs = 0;
  const marketplaceUpdateHandler = makeMarketplaceUpdateHandler({
    completionCache: createCompletionCache(),
    gitOps: git.gitOps,
    beginPluginUpdateRun: () => {
      runs += 1;
      return pluginUpdate;
    },
    installMissingDependencies: createDependencyStep().installMissingDependencies,
  });
  const atBuild = runs;

  // act
  await marketplaceUpdateHandler("alpha", ctx, runWithNothingLoaded());
  const afterFirstCommand = runs;
  await marketplaceUpdateHandler("alpha", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual([atBuild, afterFirstCommand, runs], [0, 1, 2]);
  assert.deepStrictEqual(notifications, [
    { message: PROJECT_ALPHA_ROW },
    { message: PROJECT_ALPHA_ROW },
  ]);
  assert.deepStrictEqual(
    freshnessCalls(git),
    refreshesOf(clones.projectAlpha, clones.projectAlpha),
  );
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
  verify(pluginUpdate);
});

test("D-SG-18: gives its plugin updates and its missing-dependency step one transport context per command", async (t) => {
  // arrange
  const { cwd, gitProcessRuns } = await createHermeticScope(t, "transport-context");
  await seedThreeMarketplaces(cwd);
  const { ctx, verifyBoundary } = createNotificationBoundary(4, { value: cwd, reads: 2 });
  const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
  when(() => pluginUpdate("hello", "alpha", "project"))
    .thenResolve(unchangedHello())
    .times(2);
  const runContexts: unknown[] = [];
  const stepContexts: unknown[] = [];
  const marketplaceUpdateHandler = makeMarketplaceUpdateHandler({
    completionCache: createCompletionCache(),
    gitOps: createCurrentGitOps().gitOps,
    beginPluginUpdateRun: (_notification, transportContext) => {
      runContexts.push(transportContext);
      return pluginUpdate;
    },
    installMissingDependencies: (request) => {
      stepContexts.push(request.transportContext);
      return Promise.resolve({ rows: [], mcpConfigNotices: [] });
    },
  });

  // act
  await marketplaceUpdateHandler("", ctx, runWithNothingLoaded());
  await marketplaceUpdateHandler("alpha", ctx, runWithNothingLoaded());

  // assert
  assert.strictEqual(runContexts.length, 2);
  assert.ok(runContexts.every((context) => context !== undefined));
  assert.notStrictEqual(runContexts[0], runContexts[1]);
  assert.deepStrictEqual(stepContexts, runContexts);
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
  verify(pluginUpdate);
});

for (const { emissions, expectCascade, rows, scope, touched } of [
  {
    emissions: 1,
    expectCascade: (): void => undefined,
    rows: [USER_ALPHA_ROW],
    scope: "user",
    touched: (clones: SeededClones): readonly SeededCheckout[] => [clones.userAlpha],
  },
  {
    emissions: 2,
    expectCascade: (pluginUpdate: PluginUpdate): void => {
      when(() => pluginUpdate("hello", "alpha", "project")).thenResolve(unchangedHello());
    },
    rows: [PROJECT_ALPHA_ROW, PROJECT_BETA_ROW],
    scope: "project",
    touched: (clones: SeededClones): readonly SeededCheckout[] => [
      clones.projectAlpha,
      clones.projectBeta,
    ],
  },
] satisfies readonly {
  readonly emissions: number;
  readonly expectCascade: (pluginUpdate: PluginUpdate) => void;
  readonly rows: readonly string[];
  readonly scope: Scope;
  readonly touched: (clones: SeededClones) => readonly SeededCheckout[];
}[]) {
  test(`updates the ${scope} scope alone when --scope ${scope} narrows the command`, async (t) => {
    // arrange
    const { cwd, gitProcessRuns } = await createHermeticScope(t, `scope-${scope}`);
    const clones = await seedThreeMarketplaces(cwd);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(emissions, {
      value: cwd,
      reads: 1,
    });
    const git = createCurrentGitOps();
    const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
    expectCascade(pluginUpdate);
    const marketplaceUpdateHandler = makeMarketplaceUpdateHandler({
      completionCache: createCompletionCache(),
      gitOps: git.gitOps,
      beginPluginUpdateRun: () => pluginUpdate,
      installMissingDependencies: createDependencyStep().installMissingDependencies,
    });

    // act
    await marketplaceUpdateHandler(`--scope ${scope}`, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(
      notifications,
      rows.map((row) => ({ message: pluralUpdateMessage(row) })),
    );
    assert.deepStrictEqual(freshnessCalls(git), refreshesOf(...touched(clones)));
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
    verify(pluginUpdate);
  });
}

test("reports an unrecognised scope value with the update usage block and never updates", async (t) => {
  // arrange
  const { cwd, gitProcessRuns } = await createHermeticScope(t, "invalid-scope");
  await seedThreeMarketplaces(cwd);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const git = createGitOpsFake({ boundary: "memory" });
  const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
  const marketplaceUpdateHandler = makeMarketplaceUpdateHandler({
    completionCache: createCompletionCache(),
    gitOps: git.gitOps,
    beginPluginUpdateRun: () => pluginUpdate,
    installMissingDependencies: () =>
      Promise.reject(new Error("a rejected command must not run the missing-dependency step")),
  });

  // act
  await marketplaceUpdateHandler("--scope bogus", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: `Invalid --scope value: "bogus". Must be "user" or "project".\n\n${USAGE}`,
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(freshnessCalls(git), refreshesOf());
  assert.strictEqual(gitProcessRuns(), 0);
  verifyBoundary();
  verify(pluginUpdate);
});

for (const { args, diagnostic } of [
  { args: "alpha extra", diagnostic: "Too many arguments." },
  { args: "alpha --bogus", diagnostic: 'Unknown flag: "--bogus".' },
  { args: '""', diagnostic: "Marketplace name must not be empty." },
  { args: "'' --local", diagnostic: 'Unknown flag: "--local".' },
  { args: '--local " "', diagnostic: 'Unknown flag: "--local".' },
  { args: "--scope user --local", diagnostic: 'Unknown flag: "--local".' },
]) {
  test(`rejects ${args} before refreshing or cascading`, async (t) => {
    // arrange
    const { cwd, gitProcessRuns } = await createHermeticScope(t, "invalid-arguments");
    await seedThreeMarketplaces(cwd);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const git = createGitOpsFake({ boundary: "memory" });
    const pluginUpdate = mock<PluginUpdate>({ exactParams: true, name: "plugin update" });
    const handler = makeMarketplaceUpdateHandler({
      completionCache: createCompletionCache(),
      gitOps: git.gitOps,
      beginPluginUpdateRun: () => pluginUpdate,
      installMissingDependencies: () =>
        Promise.reject(new Error("a rejected command must not run the missing-dependency step")),
    });

    // act
    await handler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${diagnostic}\n\n${USAGE}`, severity: "error" },
    ]);
    assert.deepStrictEqual(freshnessCalls(git), refreshesOf());
    assert.strictEqual(gitProcessRuns(), 0);
    verifyBoundary();
    verify(pluginUpdate);
  });
}

for (const { args, tally } of [
  { args: "alpha --scope project", tally: "" },
  { args: "--scope project", tally: "\n\nMarketplace update: 2 successes" },
]) {
  test(`update ${args} runs the real merged-config cascade without rewriting configuration`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "real-cascade");
    const previousCwd = process.cwd();
    t.after(() => {
      process.chdir(previousCwd);
    });
    process.chdir(cwd);
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-02-03T04:05:06.000Z") });
    const alpha = await seedMarketplace({
      cwd,
      scope: "project",
      name: "alpha",
      cascades: ["hello"],
    });
    const pluginRoot = path.join(alpha.dir, "plugins", "hello");
    await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      '{"name":"hello","version":"1.0.0"}',
    );
    await mkdir(path.join(pluginRoot, "skills", "greet"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "skills", "greet", "SKILL.md"),
      "---\nname: greet\ndescription: Greeting skill.\n---\nSay hello.\n",
    );
    const locations = locationsFor("project", cwd);
    const baseBytes =
      '{ "marketplaces": { "alpha": { "source": "./alpha-src", "autoupdate": false } }, "plugins": { "hello@alpha": { "enabled": true } } }\n';
    const localBytes =
      '{ "marketplaces": { "alpha": { "source": "./alpha-local", "autoupdate": true } }, "plugins": { "keep@alpha": { "enabled": false } } }\n';
    await writeFile(locations.baseConfigJsonPath, baseBytes);
    await writeFile(locations.localConfigJsonPath, localBytes);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const completionCache = createCompletionCache();
    const operations = createPluginUpdateOperations(
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      completionCache,
    );
    const git = createCurrentGitOps();
    const handler = makeMarketplaceUpdateHandler({
      completionCache,
      gitOps: git.gitOps,
      beginPluginUpdateRun: operations.beginPluginUpdateRun,
      installMissingDependencies: createDependencyStep().installMissingDependencies,
    });

    // act
    await handler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `● alpha [project] (updated)\n  ● hello v0.0.1 → v1.0.0 (updated)${tally}\n\n/reload to pick up changes`,
      },
    ]);
    assert.deepStrictEqual(
      (await loadState(locations.extensionRoot)).marketplaces.alpha?.plugins.hello?.resources,
      {
        skills: ["hello-greet"],
        prompts: [],
        agents: [],
        mcpServers: [],
        hooks: [],
        workflows: [],
      },
    );
    assert.deepStrictEqual(
      [
        await readFile(locations.baseConfigJsonPath, "utf8"),
        await readFile(locations.localConfigJsonPath, "utf8"),
      ],
      [baseBytes, localBytes],
    );
    assert.deepStrictEqual(freshnessCalls(git), refreshesOf(alpha));
    verifyBoundary();
  });
}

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
      args: '""',
      message: "Marketplace name must not be empty.",
    },
    {
      args: "alpha@official beta@official",
      message: "Too many arguments.",
    },
  ]) {
    test(`appends marketplace/update rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);
      const deps = mock<Parameters<typeof makeMarketplaceUpdateHandler>[0]>({
        exactParams: true,
        name: "handler dependencies",
      });
      const commandHandler = makeMarketplaceUpdateHandler(deps);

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
            usage: "Usage: /claude:plugin marketplace update [<name>] [--scope user|project]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
      verify(deps);
    });
  }
}
