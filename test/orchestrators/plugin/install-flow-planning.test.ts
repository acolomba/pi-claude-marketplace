import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import lockfile from "proper-lockfile";

import {
  pluginCloneKey,
  pluginMirrorKey,
} from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { rememberedCloneProbe } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-clone-probe.ts";
import { createRenamePreview } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts";
import { createUpdateDependencyResolver as createPublicUpdateDependencyResolver } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts";
import {
  isUpdatePreflightOutcome,
  preparePluginUpdate,
  updateMaterialization,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  toDisabledRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { AgentTargetOccupiedError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  CrossPluginConflictError,
  DependencyCascadeError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { withExistingScopeLock } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { initGitTestCheckout } from "../../platform/git-test-repository.ts";

import {
  INSTALL_HOST_HEAD,
  createGitOps,
  installAppCountingResolves,
  installGitAppAfterDependencyMove,
  makeCtx,
  offerGitPlugin,
  publishCatalog,
  recordedSha,
  seamWith,
  seedCatalogScope,
  withHermeticHome,
} from "./install-flow-fixture.ts";

import type { createInstallPlanning } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts";
import type { PreparedPluginUpdate } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type { CascadeThreePhaseArgs } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts";
import type { CatalogPlugin, InstallTestOwner } from "./install-flow-fixture.ts";

type InstallPlanningComposition = ReturnType<typeof createInstallPlanning>;

const createUpdateDependencyResolver =
  createPublicUpdateDependencyResolver satisfies InstallPlanningComposition["createUpdateDependencyResolver"];

test("returns a failure without retaining an absent marketplace", async () => {
  await withHermeticHome(async ({ installPlugin }) => {
    // arrange
    const cwd = await mkdtemp(path.join(tmpdir(), "install-plan-absent-"));
    try {
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });
      const { ctx, run } = makeCtx();

      // act
      const outcome = await installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "missing",
        plugin: "app",
      });

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.strictEqual(
        (await loadState(locations.extensionRoot)).marketplaces.missing,
        undefined,
      );
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});

async function installed(owner: InstallTestOwner, cwd: string, plugin: string): Promise<void> {
  const { ctx, run } = makeCtx();
  const outcome = await owner.installPlugin({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin,
  });
  assert.strictEqual(outcome.status, "installed");
}

/** Each record's version and enabled bit, by name. */
async function recordedVersions(cwd: string): Promise<Record<string, [string, boolean]>> {
  const state = await loadState(locationsFor("project", cwd).extensionRoot);
  return Object.fromEntries(
    Object.entries(state.marketplaces.mp?.plugins ?? {}).map(([name, record]) => [
      name,
      [record.version, record.enabled],
    ]),
  );
}

/** The candidate `update` would land for `plugin@mp`, as the update runner hands it to the settle. */
async function preparedUpdate(cwd: string, plugin: string): Promise<PreparedPluginUpdate> {
  const prepared = await preparePluginUpdate({
    plugin,
    marketplace: "mp",
    scope: "project",
    locations: locationsFor("project", cwd),
    policy: updateMaterialization(makeCtx().run),
    cleanupClones: () => Promise.resolve(),
    mcpImplementation: "none",
  });
  assert.ok(!isUpdatePreflightOutcome(prepared), "the update has a candidate");
  return prepared;
}

/** Holds the project scope's state lock until the returned release runs. */
async function lockScope(cwd: string): Promise<() => Promise<void>> {
  const locations = locationsFor("project", cwd);
  return lockfile.lock(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });
}

/** The cascade-mode update arguments that settle `plugin@mp`'s closure. */
function updateArgs(owner: InstallTestOwner, cwd: string, plugin: string): CascadeThreePhaseArgs {
  return {
    plugin,
    marketplace: "mp",
    scope: "project",
    cwd,
    locations: locationsFor("project", cwd),
    hooksRouting: owner.hooksRouting,
    completionCache: owner.completionCache,
    env: {},
    cascade: true,
    cleanupClones: () => Promise.resolve(),
    mcpImplementation: "none",
  };
}

const FRESH_GIT_DEPENDENCY_CASES: readonly {
  readonly title: string;
  readonly catalog: Readonly<Record<string, CatalogPlugin>>;
}[] = [
  {
    title:
      "an install that moves a dependency installs a fresh git dependency at the commit its preview resolved, resolving it once",
    catalog: {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0", "util"] },
      lib: { version: "2.0.0" },
    },
  },
  {
    title:
      "a fresh git dependency a moved dependency's new version needs installs at its previewed commit before the move",
    catalog: {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0"] },
      lib: { version: "2.0.0", dependencies: ["util"] },
    },
  },
];

for (const { title, catalog } of FRESH_GIT_DEPENDENCY_CASES) {
  test(`D-PL4-01: ${title}`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        lib: { version: "1.2.0" },
      });
      await installed(owner, cwd, "lib");
      await publishCatalog(marketplaceRoot, catalog);
      const repository = await offerGitPlugin(marketplaceRoot, "util");

      // act
      const install = await installAppCountingResolves(owner, cwd, repository);

      // assert
      assert.deepStrictEqual(install, {
        status: "installed",
        mirrors: 1,
        pins: [INSTALL_HOST_HEAD],
      });
      assert.deepStrictEqual(await recordedVersions(cwd), {
        app: ["1.0.0", true],
        lib: ["2.0.0", true],
        util: ["1.0.0", true],
      });
      assert.strictEqual(await recordedSha(cwd, "util"), INSTALL_HOST_HEAD);
    });
  });
}

test("D-PL4-01: a moved git root keeps the commit selected by its preview", async () => {
  await withHermeticHome(async (owner) => {
    // act
    const { cwd, install } = await installGitAppAfterDependencyMove(owner);

    // assert
    assert.deepStrictEqual(install, {
      status: "installed",
      mirrors: 1,
      pins: [INSTALL_HOST_HEAD],
    });
    assert.deepStrictEqual(await recordedVersions(cwd), {
      app: ["1.0.0", true],
      lib: ["2.0.0", true],
    });
  });
});

test("UPD-DEP-D1: installing refuses a plugin whose installed dependency no release moves inside its range", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd } = await seedCatalogScope(owner.root, {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0"] },
      lib: { version: "1.2.0" },
    });
    await installed(owner, cwd, "lib");
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
    });

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "Some plugin operations have failed.",
          "",
          "● mp [project]",
          "  ⊘ app (failed) {dependency failed}",
          "  ⊘ lib@mp v1.2.0 (failed) {already installed, version conflict}",
          '    cause: Dependency "lib@mp" is installed at version 1.2.0, which does not satisfy ^2.0.0, and cannot move: version 1.2.0 falls outside what the combined range admits (^2.0.0) -- required by "app@mp". To look for a version in range, run /claude:plugin update lib@mp.',
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await recordedVersions(cwd), { lib: ["1.2.0", true] });
  });
});

test("removes clones from a refused git preview without touching other cache entries", async (t) => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      lib: { version: "1.2.0" },
    });
    t.after(async () => {
      await rm(cwd, { recursive: true, force: true });
    });
    await installed(owner, cwd, "lib");
    await publishCatalog(marketplaceRoot, { lib: { version: "1.5.0" } });
    const repository = await offerGitPlugin(marketplaceRoot, "app", ["lib@^2.0.0"]);
    const locations = locationsFor("project", cwd);
    const warmKey = pluginCloneKey("https://example.com/org/warm", "1".repeat(40));
    const concurrentKey = pluginMirrorKey("https://example.com/org/concurrent");
    await mkdir(await locations.pluginCloneDir(warmKey), { recursive: true });
    const inner = seamWith(
      createGitOps({
        fixtureSourceDir: repository,
        head: INSTALL_HOST_HEAD,
        localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
        remoteRefs: { "refs/remotes/origin/main": INSTALL_HOST_HEAD },
      }).gitOps,
    );
    const { ctx, run } = makeCtx();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
      cloneCacheSeam: {
        ...inner,
        async materializePluginCommitCopy(args) {
          const cloneRoot = await inner.materializePluginCommitCopy(args);
          await withExistingScopeLock(locations, () =>
            mkdir(path.join(locations.pluginClonesDir, concurrentKey), { recursive: true }),
          );
          return cloneRoot;
        },
      },
    });

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.deepStrictEqual(
      (await readdir(locations.pluginClonesDir)).sort(),
      [concurrentKey, warmKey].sort(),
    );
  });
});

test("removes a ruled-out clone after resolver backtracking", async (t) => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      fff: { version: "2.0.0" },
      yyy: { version: "1.0.0" },
    });
    t.after(async () => {
      await rm(cwd, { recursive: true, force: true });
    });
    await installed(owner, cwd, "fff");
    await installed(owner, cwd, "yyy");
    const checkout = await initGitTestCheckout(marketplaceRoot);
    await checkout.commitAll("seed catalog");
    await publishCatalog(marketplaceRoot, {
      fff: { version: "2.0.0" },
      yyy: { version: "2.0.0", dependencies: ["fff@^2.0.0"] },
    });
    const landedOid = await checkout.commitAll("publish yyy 2");
    await checkout.run("tag", "yyy--v2.0.0", landedOid);
    await publishCatalog(marketplaceRoot, {
      fff: { version: "2.0.0" },
      yyy: { version: "2.1.0", dependencies: ["fff@^3.0.0"] },
    });
    const ruledOutOid = await checkout.commitAll("publish yyy 2.1");
    await checkout.run("tag", "yyy--v2.1.0", ruledOutOid);
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["yyy@^2.0.0", "fff@^2.0.0"] },
      fff: { version: "2.0.0" },
      yyy: { version: "2.1.0", dependencies: ["fff@^3.0.0"] },
    });
    const { ctx, run } = makeCtx();
    const locations = locationsFor("project", cwd);
    const landedKey = pluginCloneKey("marketplace-name:mp", landedOid);
    const ruledOutKey = pluginCloneKey("marketplace-name:mp", ruledOutOid);

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
    });

    // assert
    assert.strictEqual(outcome.status, "installed");
    assert.deepStrictEqual(await recordedVersions(cwd), {
      app: ["1.0.0", true],
      fff: ["2.0.0", true],
      yyy: [`2.0.0-${landedOid.slice(0, 12)}`, true],
    });
    assert.deepStrictEqual((await readdir(locations.pluginClonesDir)).sort(), [landedKey]);
    assert.notStrictEqual(landedKey, ruledOutKey);
  });
});

/**
 * Installs the url-source `app@mp` from `repository`, whose mirror step records
 * the clone note of its subject as the clone runner does, and returns the
 * notification lines.
 */
async function installNotingRootClone(
  owner: InstallTestOwner,
  cwd: string,
  repository: string,
): Promise<readonly string[] | undefined> {
  const inner = seamWith(
    createGitOps({
      fixtureSourceDir: repository,
      head: INSTALL_HOST_HEAD,
      localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
      remoteRefs: { "refs/remotes/origin/main": INSTALL_HOST_HEAD },
    }).gitOps,
  );
  const { ctx, run, notifications } = makeCtx();
  const outcome = await owner.installPlugin({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "app",
    cloneCacheSeam: {
      ...inner,
      materializeOrRefreshPluginMirror: (args) => {
        args.transport?.notes.record(args.transport.subject, {
          note: "ssh-not-configured",
          url: "https://github.com/acme/app.git",
        });
        return inner.materializeOrRefreshPluginMirror(args);
      },
    },
  });
  assert.strictEqual(outcome.status, "failed");
  return notifications[0]?.message.split("\n");
}

test("D-SG-22: an install whose plan refuses after its preview cloned names the clone on the failed row", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      lib: { version: "1.2.0" },
    });
    await installed(owner, cwd, "lib");
    const repository = await offerGitPlugin(marketplaceRoot, "app", ["lib@^2.0.0"]);

    // act
    const lines = await installNotingRootClone(owner, cwd, repository);

    // assert
    assert.deepStrictEqual(lines?.slice(2, 6), [
      "● mp [project]",
      "  ⊘ app (failed) {dependency failed}",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/app.git",
      "  ⊘ lib@mp v1.2.0 (failed) {already installed, version conflict}",
    ]);
  });
});

test("D-SG-22: an install whose dependency move fails after it cloned names the clone on its row", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      lib: { version: "1.2.0", mcp: true },
    });
    await installed(owner, cwd, "lib");
    await publishCatalog(marketplaceRoot, {
      lib: { version: "2.0.0", mcp: true },
      zzz: { version: "1.0.0" },
    });
    const repository = await offerGitPlugin(marketplaceRoot, "app", ["lib@^2.0.0", "zzz"]);
    const adapterPath = locationsFor("project", cwd).mcpAdapterJsonPath;
    await rm(adapterPath, { force: true });
    await mkdir(adapterPath, { recursive: true });

    // act
    const lines = await installNotingRootClone(owner, cwd, repository);

    // assert
    assert.deepStrictEqual(lines?.slice(2, 6), [
      "● mp [project]",
      "  ⊘ app (failed) {dependency failed}",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/app.git",
      "  ⊘ lib@mp v1.2.0 (failed)",
    ]);
  });
});

for (const orchestrated of [false, true]) {
  test(`UPD-DEP-D1: a dependency move that fails fails the ${orchestrated ? "orchestrated" : "standalone"} install`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        lib: { version: "1.2.0", mcp: true },
      });
      await installed(owner, cwd, "lib");
      await publishCatalog(marketplaceRoot, {
        app: { version: "1.0.0", dependencies: ["lib@^2.0.0", "zzz"] },
        lib: { version: "2.0.0", mcp: true },
        zzz: { version: "1.0.0" },
      });
      const adapterPath = locationsFor("project", cwd).mcpAdapterJsonPath;
      await rm(adapterPath, { force: true });
      await mkdir(adapterPath, { recursive: true });
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await owner.installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "app",
        ...(orchestrated && { notifications: { mode: "orchestrated" } }),
      });

      // assert
      assert.ok(outcome.status === "failed");
      assert.ok(outcome.error instanceof DependencyCascadeError);
      assert.deepStrictEqual(
        [outcome.error.message, outcome.error.key],
        ['Dependency "lib@mp" did not move into ^2.0.0.', "lib@mp"],
      );
      // The cause line is the runner's EISDIR, whose text varies across Node releases.
      assert.deepStrictEqual(
        notifications.map((notification) => ({
          head: notification.message.split("\n").slice(0, 5),
          listsUnmaterialized: notification.message.includes("zzz@mp (failed) {dependency failed}"),
        })),
        orchestrated
          ? []
          : [
              {
                head: [
                  "Some plugin operations have failed.",
                  "",
                  "● mp [project]",
                  "  ⊘ app (failed) {dependency failed}",
                  "  ⊘ lib@mp v1.2.0 (failed)",
                ],
                listsUnmaterialized: true,
              },
            ],
      );
      assert.deepStrictEqual(await recordedVersions(cwd), { lib: ["1.2.0", true] });
    });
  });
}

test("UPD-DEP-D1: installing refuses a plugin pi supports only in part before its dependency moves", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      lib: { version: "1.2.0" },
    });
    await installed(owner, cwd, "lib");
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0"], experimental: { themes: "./t" } },
      lib: { version: "2.0.0" },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
    });

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.deepStrictEqual(
      notifications.map((notification) => notification.message.split("\n").slice(0, 4)),
      [
        [
          "A plugin operation has failed.",
          "",
          "● mp [project]",
          "  ⊖ app (partially-available) {unsupported component}",
        ],
      ],
    );
    assert.deepStrictEqual(await recordedVersions(cwd), { lib: ["1.2.0", true] });
  });
});

test("WISO-01: an install refuses a dependency whose workflow folder is shared before it installs or moves any other plugin", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      lib: { version: "1.2.0" },
    });
    await installed(owner, cwd, "lib");
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0", "flow"] },
      lib: { version: "2.0.0", dependencies: ["aaa"] },
      aaa: { version: "1.0.0" },
      flow: { version: "1.0.0" },
    });
    const flowSources = path.join(marketplaceRoot, "plugins", "flow", "workflows");
    await mkdir(flowSources);
    await writeFile(
      path.join(flowSources, "greet.js"),
      'export const meta = { name: "greet", description: "Greets." };\n\nreturn "Hello.";\n',
    );
    const projectWorkflows = path.dirname(locationsFor("project", cwd).workflowsSavedDir);
    const userWorkflows = path.dirname(locationsFor("user", cwd).workflowsSavedDir);
    await mkdir(projectWorkflows, { recursive: true });
    await mkdir(path.dirname(userWorkflows), { recursive: true });
    await symlink(projectWorkflows, userWorkflows);
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
    });

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "Some plugin operations have failed.",
          "",
          "● mp [project]",
          "  ⊘ app (failed) {dependency failed}",
          "  ⊘ flow@mp (failed) {workflow folder shared}",
          "    cause: flow@mp has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder.",
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await recordedVersions(cwd), { lib: ["1.2.0", true] });
  });
});

test("UPD-DEP-D1: installing moves a dependency whose new version installs a dependency of its own", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      aaa: { version: "1.0.0" },
    });
    await installed(owner, cwd, "aaa");
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["aaa@^2.0.0"] },
      aaa: { version: "2.0.0", dependencies: ["zzz"] },
      zzz: { version: "1.0.0" },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
      pinVersionOverride: "1.0.0",
    });

    // assert
    assert.strictEqual(outcome.status, "installed");
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project]",
          "  ● aaa@mp v1.0.0 → v2.0.0 (updated) {dependency current copy}",
          '    cause: constrained to the combined range (^2.0.0) -- required by "app@mp"',
          "  ● app v1.0.0 (installed)",
          "  ● zzz@mp v1.0.0 (installed)",
          "",
          "/reload to pick up changes",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(await recordedVersions(cwd), {
      aaa: ["2.0.0", true],
      app: ["1.0.0", true],
      zzz: ["1.0.0", true],
    });
  });
});

for (const orchestrated of [false, true]) {
  test(`keeps dependency-step MCP notices after a successful ${orchestrated ? "orchestrated" : "standalone"} install`, async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        aaa: { version: "1.0.0" },
      });
      t.after(async () => {
        await rm(cwd, { recursive: true, force: true });
      });
      await installed(owner, cwd, "aaa");
      await publishCatalog(marketplaceRoot, {
        app: { version: "1.0.0", dependencies: ["aaa@^2.0.0"] },
        aaa: { version: "2.0.0", dependencies: ["zzz"] },
        zzz: { version: "1.0.0", mcp: true },
      });
      await writeFile(
        locationsFor("project", cwd).mcpAdapterJsonPath,
        '// mine\n{"mcpServers":{}}\n',
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await owner.installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "app",
        ...(orchestrated && { notifications: { mode: "orchestrated" } }),
      });

      // assert
      assert.strictEqual(outcome.status, "installed");
      assert.deepStrictEqual(outcome.mcpConfigNotices, [
        { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      ]);
      assert.deepStrictEqual(
        notifications.map((notice) => notice.message),
        orchestrated
          ? []
          : [
              'A plugin operation needs attention.\n\n● mp [project]\n  ● aaa@mp v1.0.0 → v2.0.0 (updated) {dependency current copy}\n    cause: constrained to the combined range (^2.0.0) -- required by "app@mp"\n  ● app v1.0.0 (installed)\n  ● zzz@mp v1.0.0 (installed) {requires mcp}\n\n/reload to pick up changes',
              "MCP config comments removed.\n\nThe project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
            ],
      );
    });
  });

  test(`keeps dependency-step MCP notices when a later move fails in a ${orchestrated ? "orchestrated" : "standalone"} install`, async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        aaa: { version: "1.0.0" },
      });
      t.after(async () => {
        await rm(cwd, { recursive: true, force: true });
      });
      await installed(owner, cwd, "aaa");
      await publishCatalog(marketplaceRoot, {
        app: { version: "1.0.0", dependencies: ["aaa@^2.0.0"] },
        aaa: { version: "2.0.0", dependencies: ["zzz"] },
        zzz: { version: "1.0.0", mcp: true },
      });
      const skill = path.join(marketplaceRoot, "plugins", "aaa", "skills", "tool", "SKILL.md");
      await chmod(skill, 0);
      await writeFile(
        locationsFor("project", cwd).mcpAdapterJsonPath,
        '// mine\n{"mcpServers":{}}\n',
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = await owner.installPlugin({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "app",
        ...(orchestrated && { notifications: { mode: "orchestrated" } }),
      });

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.deepStrictEqual(outcome.mcpConfigNotices, [
        { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      ]);
      assert.deepStrictEqual(
        notifications.map((notice) => notice.message.split("\n\n")[0]),
        orchestrated ? [] : ["Some plugin operations have failed.", "MCP config comments removed."],
      );
      assert.deepStrictEqual(await recordedVersions(cwd), {
        aaa: ["1.0.0", true],
        zzz: ["1.0.0", true],
      });
    });
  });
}

test("UPD-DEP-D1 / MISS-01: an install whose later step installs missing dependencies moves a dependency without installing what its new version needs", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      aaa: { version: "1.0.0" },
    });
    await installed(owner, cwd, "aaa");
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["aaa@^2.0.0"] },
      aaa: { version: "2.0.0", dependencies: ["zzz"] },
      zzz: { version: "1.0.0" },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = await owner.installPlugin({
      ctx,
      run,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "app",
      notifications: { mode: "orchestrated" },
      dependencyInstallsFollow: true,
    });

    // assert
    assert.deepStrictEqual(
      outcome.status === "installed" &&
        outcome.movedDependencies?.map((entry) => [entry.key, entry.row.status]),
      [["aaa@mp", "updated"]],
    );
    assert.deepStrictEqual(notifications, []);
    assert.deepStrictEqual(await recordedVersions(cwd), {
      aaa: ["2.0.0", true],
      app: ["1.0.0", true],
    });
  });
});

describe("createUpdateDependencyResolver", () => {
  test("installs a dependency the new version needs and reports its row", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        {},
      );

      // act
      const settlement = await settle(
        updateArgs(owner, cwd, "widget"),
        await preparedUpdate(cwd, "widget"),
        { ctx, run: { ...run, origin: { kind: "load", background: true } } },
      );

      // assert
      assert.deepStrictEqual(settlement, {
        kind: "settled",
        rows: [
          {
            status: "installed",
            name: "zcore@mp",
            dependencies: [],
            version: "1.0.0",
            severity: "info",
            needsReload: true,
          },
        ],
      });
      assert.deepStrictEqual(await recordedVersions(cwd), {
        widget: ["1.0.0", true],
        zcore: ["1.0.0", true],
      });
    });
  });

  test("D-PL1-16: reports the MCP config notices of the dependency it installs", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      await writeFile(
        path.join(marketplaceRoot, "plugins", "zcore", ".mcp.json"),
        JSON.stringify({ mcpServers: { "zcore-server": { command: "node" } } }),
      );
      const locations = locationsFor("project", cwd);
      await writeFile(locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        {},
      );

      // act
      const settlement = await settle(
        updateArgs(owner, cwd, "widget"),
        await preparedUpdate(cwd, "widget"),
        { ctx, run },
      );

      // assert
      assert.deepStrictEqual(settlement, {
        kind: "settled",
        rows: [
          {
            status: "installed",
            name: "zcore@mp",
            dependencies: [{ kind: "mcp", runEvery: "both" }],
            version: "1.0.0",
            severity: "warning",
            needsReload: true,
          },
        ],
        mcpConfigNotices: [
          { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
        ],
      });
    });
  });

  test("WR-C: refuses a version whose names another plugin owns before it installs any dependency", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
        other: { version: "1.0.0" },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await installed(owner, cwd, "other");
      const locations = locationsFor("project", cwd);
      const state = await loadState(locations.extensionRoot);
      const other = state.marketplaces.mp?.plugins.other;
      assert.ok(other !== undefined);
      other.resources = {
        ...other.resources,
        skills: [...other.resources.skills, "widget-helper"],
      };
      await saveState(locations.extensionRoot, state);
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      await mkdir(path.join(marketplaceRoot, "plugins", "widget", "skills", "helper"), {
        recursive: true,
      });
      await writeFile(
        path.join(marketplaceRoot, "plugins", "widget", "skills", "helper", "SKILL.md"),
        "---\nname: helper\n---\n",
      );
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act & assert
      await assert.rejects(
        settle(updateArgs(owner, cwd, "widget"), await preparedUpdate(cwd, "widget"), {
          ctx,
          run,
        }),
        (error: unknown) => {
          assert.ok(error instanceof CrossPluginConflictError);
          return true;
        },
      );
      assert.deepStrictEqual(await recordedVersions(cwd), {
        other: ["1.0.0", true],
        widget: ["1.0.0", true],
      });
    });
  });

  test("D-PL4-04: refuses a version whose agent target a user's file holds before it installs any dependency", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      await mkdir(path.join(marketplaceRoot, "plugins", "widget", "agents"));
      await writeFile(
        path.join(marketplaceRoot, "plugins", "widget", "agents", "helper.md"),
        "---\nname: helper\ndescription: Helper\ntools: Read, Grep\n---\n\nBody.\n",
      );
      const agentsDir = locationsFor("project", cwd).agentsDir;
      const userFile = path.join(agentsDir, "pi-claude-marketplace-widget-helper.md");
      await mkdir(agentsDir, { recursive: true });
      await writeFile(userFile, "The user's own agent.\n");
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act & assert
      await assert.rejects(
        settle(updateArgs(owner, cwd, "widget"), await preparedUpdate(cwd, "widget"), {
          ctx,
          run,
        }),
        new AgentTargetOccupiedError(userFile),
      );
      assert.deepStrictEqual(await recordedVersions(cwd), { widget: ["1.0.0", true] });
      assert.strictEqual(await readFile(userFile, "utf8"), "The user's own agent.\n");
    });
  });

  test("enables a disabled dependency the new version needs and declares it enabled", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await installed(owner, cwd, "zcore");
      const state = await loadState(locationsFor("project", cwd).extensionRoot);
      const marketplace = state.marketplaces.mp;
      const zcore = marketplace?.plugins.zcore;
      assert.ok(marketplace !== undefined && zcore !== undefined);
      marketplace.plugins.zcore = toDisabledRecord(zcore, "2026-01-01T00:00:00.000Z");
      await saveState(locationsFor("project", cwd).extensionRoot, state);
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act
      const settlement = await settle(
        { ...updateArgs(owner, cwd, "widget"), constraintTagMemo: new Map() },
        await preparedUpdate(cwd, "widget"),
        { ctx, run },
      );

      // assert
      assert.deepStrictEqual(
        settlement.rows.map((row) => [row.name, row.reasons]),
        [["zcore@mp", ["already installed", "dependency enabled"]]],
      );
      assert.deepStrictEqual(await recordedVersions(cwd), {
        widget: ["1.0.0", true],
        zcore: ["1.0.0", true],
      });
    });
  });

  test("moves an out-of-range dependency first, then settles the closure again", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore@^2.0.0"] },
        zcore: { version: "2.0.0" },
      });
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act
      const settlement = await settle(
        updateArgs(owner, cwd, "widget"),
        await preparedUpdate(cwd, "widget"),
        { ctx, run },
      );

      // assert
      assert.deepStrictEqual(
        settlement.rows.map((row) => [row.status, row.name]),
        [["updated", "zcore@mp"]],
      );
      assert.strictEqual(settlement.kind, "settled");
      assert.deepStrictEqual(await recordedVersions(cwd), {
        widget: ["1.0.0", true],
        zcore: ["2.0.0", true],
      });
    });
  });

  test("refuses a closure whose dependency no marketplace offers and changes nothing", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["absent"] },
      });
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act
      const settlement = await settle(
        updateArgs(owner, cwd, "widget"),
        await preparedUpdate(cwd, "widget"),
        { ctx, run },
      );

      // assert
      assert.strictEqual(settlement.kind, "refused");
      assert.deepStrictEqual(
        settlement.rows.map((row) => [row.status, row.name, row.reasons]),
        [["failed", "absent@mp", ["not in manifest"]]],
      );
      assert.deepStrictEqual(await recordedVersions(cwd), { widget: ["1.0.0", true] });
    });
  });

  test("refuses a move that would need the plugin being updated moved again", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "2.0.0", dependencies: ["zcore@^2.0.0"] },
        zcore: { version: "2.0.0", dependencies: ["widget@^2.0.0"] },
      });
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act
      const settlement = await settle(
        updateArgs(owner, cwd, "widget"),
        await preparedUpdate(cwd, "widget"),
        { ctx, run },
      );

      // assert
      assert.strictEqual(settlement.kind, "refused");
      assert.deepStrictEqual(
        settlement.rows.map((row) => [row.status, row.name]),
        [["failed", "widget@mp"]],
      );
      assert.deepStrictEqual(await recordedVersions(cwd), {
        widget: ["1.0.0", true],
        zcore: ["1.0.0", true],
      });
    });
  });

  test("rethrows a failure no dependency caused", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, { widget: { version: "1.1.0" } });
      const held = await lockScope(cwd);
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      const prepared = await preparedUpdate(cwd, "widget");

      // act & assert
      await assert.rejects(
        () => settle(updateArgs(owner, cwd, "widget"), prepared, { ctx, run }),
        StateLockHeldError,
      );
      await held();
    });
  });

  test("reports a dependency whose marketplace a member's ledger finds missing as the update's own failure", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      owner.transactionControl.runPhases = (phases, context) => {
        Object.assign(context as object, { marketplaceAbsent: true });
        return Promise.resolve({ ok: phases.length === 0, rollbackPartials: [], leaks: [] });
      };

      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      const prepared = await preparedUpdate(cwd, "widget");

      // act & assert
      await assert.rejects(
        () => settle(updateArgs(owner, cwd, "widget"), prepared, { ctx, run }),
        (error: unknown) => {
          assert.ok(error instanceof Error);
          assert.strictEqual(
            error.message,
            'A dependency of "widget@mp" names a marketplace that is not added.',
          );
          return true;
        },
      );
    });
  });

  test("threads the update's collaborators into the dependency installs", async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        widget: { version: "1.0.0" },
        zcore: { version: "1.0.0" },
      });
      await installed(owner, cwd, "widget");
      await publishCatalog(marketplaceRoot, {
        widget: { version: "1.1.0", dependencies: ["zcore"] },
        zcore: { version: "1.0.0" },
      });
      const { ctx, run } = makeCtx();
      const settle = createUpdateDependencyResolver(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );

      // act
      const settlement = await settle(
        {
          ...updateArgs(owner, cwd, "widget"),
          partial: true,
        },
        await preparedUpdate(cwd, "widget"),
        { ctx, run },
      );

      // assert
      assert.deepStrictEqual(
        settlement.rows.map((row) => [row.status, row.name]),
        [["installed", "zcore@mp"]],
      );
    });
  });
});

for (const dependency of ["absent", "app", "lib@^2.0.0", "lib", "old"]) {
  test(`checking a replacement that requires ${dependency} writes no record`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
        app: { version: "1.0.0", dependencies: [dependency] },
        lib: { version: "1.0.0" },
        old: { version: "1.0.0" },
      });
      await installed(owner, cwd, "old");
      await installed(owner, cwd, "lib");
      const locations = locationsFor("project", cwd);
      const state = await loadState(locations.extensionRoot);
      const mp = state.marketplaces.mp;
      assert.ok(mp?.plugins.lib);
      if (dependency === "lib") {
        mp.plugins.lib = toDisabledRecord(mp.plugins.lib, "2026-01-01T00:00:00.000Z");
      }

      if (dependency === "old") {
        await publishCatalog(marketplaceRoot, {
          app: { version: "1.0.0", dependencies: ["old"] },
          lib: { version: "1.0.0" },
        });
      }

      const before = structuredClone(state);
      const { ctx, run } = makeCtx();
      const preview = createRenamePreview(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
      );
      owner.transactionControl.runPhases = () => assert.fail("preview executed a phase");

      // act
      const result = preview(
        { ctx, run, cwd, marketplace: "mp", plugin: "app", scope: "project" },
        {
          replacement: { state, plugin: "old" },
          cloneProbe: rememberedCloneProbe(),
          cloneCandidates: new Set(),
          rootCommit: undefined,
        },
      );

      // assert
      if (dependency === "lib") {
        await result;
      } else {
        await assert.rejects(result, DependencyCascadeError);
      }

      assert.deepEqual(state, before);
      assert.deepEqual(await recordedVersions(cwd), { old: ["1.0.0", true], lib: ["1.0.0", true] });
    });
  });
}

test("a replacement checks new children of a proposed dependency move without executing it", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      lib: { version: "1.0.0" },
      child: { version: "1.0.0" },
    });
    await installed(owner, cwd, "lib");
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0"] },
      lib: { version: "2.0.0", dependencies: ["child"] },
      child: { version: "1.0.0" },
    });
    const state = await loadState(locationsFor("project", cwd).extensionRoot);
    const { ctx, run } = makeCtx();
    const preview = createRenamePreview(
      owner.transaction,
      owner.hooksRouting,
      owner.completionCache,
    );
    const call = () =>
      preview(
        { ctx, run, cwd, marketplace: "mp", plugin: "app", scope: "project" },
        {
          replacement: { state, plugin: "old" },
          cloneProbe: rememberedCloneProbe(),
          cloneCandidates: new Set(),
          rootCommit: undefined,
        },
      );
    // act
    await call();
    await publishCatalog(marketplaceRoot, {
      app: { version: "1.0.0", dependencies: ["lib@^2.0.0"] },
      lib: { version: "2.0.0", dependencies: ["absent"] },
    });
    // assert
    await assert.rejects(call(), /absent/u);
    assert.deepEqual(await recordedVersions(cwd), { lib: ["1.0.0", true] });
  });
});
