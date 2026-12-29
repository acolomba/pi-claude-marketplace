import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  createInstallMissingDependency,
  createInstallPlugin,
  createRenamePreview,
  createUpdateDependencyResolver,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { runPhases } from "../../../extensions/pi-claude-marketplace/transaction/phase-ledger.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";

import {
  createGitOps,
  INSTALL_HOST_HEAD,
  installGitAppAfterDependencyMove,
  makeCtx,
  offerGitPlugin,
  recordedSha,
  seamWith,
  seedCatalogScope,
  withHermeticHome,
} from "./install-flow-fixture.ts";

import type {
  CloneTransport,
  PluginTransportContext,
} from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { InstallTransaction } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts";
import type { InstallTestOwner } from "./install-flow-fixture.ts";

const TRANSACTION: InstallTransaction = { runPhases, withLockedStateTransaction };

for (const { name, createOperation } of [
  {
    name: "install",
    createOperation: (env?: NodeJS.ProcessEnv) =>
      createInstallPlugin(
        TRANSACTION,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        createCompletionCache(),
        env,
      ),
  },
  {
    name: "missing-dependency install",
    createOperation: (env?: NodeJS.ProcessEnv) =>
      createInstallMissingDependency(
        TRANSACTION,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        createCompletionCache(),
        env,
      ),
  },
  {
    name: "update dependency settlement",
    createOperation: (env?: NodeJS.ProcessEnv) =>
      createUpdateDependencyResolver(
        TRANSACTION,
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        createCompletionCache(),
        env,
      ),
  },
]) {
  test(`creates the ${name} operation with default and explicit environments`, () => {
    // arrange
    const expectedType = "function";

    // act
    const defaultOperation = createOperation();
    const explicitOperation = createOperation({});

    // assert
    assert.strictEqual(typeof defaultOperation, expectedType);
    assert.strictEqual(typeof explicitOperation, expectedType);
  });
}

/** A transport context whose checks fail a case that runs them. */
function inertTransportContext(): PluginTransportContext {
  return {
    force: undefined,
    platform: "linux",
    checks: {
      userOverride: () => Promise.reject(new Error("no check runs for a url source")),
      urlRewritten: () => Promise.reject(new Error("no check runs for a url source")),
      probe: () => Promise.reject(new Error("no check runs for a url source")),
      sshPresent: () => Promise.reject(new Error("no check runs for a url source")),
      showsDirectGitHub: () => Promise.reject(new Error("no check runs for a url source")),
      showsDirectGitHubThroughGit: () =>
        Promise.reject(new Error("no check runs for a url source")),
    },
    notes: createGitHubCloneNotes(),
  };
}

/** Installs `app@mp` from a url source and returns the transports its mirror step got. */
async function mirrorTransportsOfInstall(
  owner: InstallTestOwner,
  installPlugin: ReturnType<typeof createInstallPlugin>,
  transportContext?: PluginTransportContext,
): Promise<ReadonlyArray<CloneTransport | undefined>> {
  const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {});
  const repository = await offerGitPlugin(marketplaceRoot, "app");
  const inner = seamWith(
    createGitOps({
      fixtureSourceDir: repository,
      head: INSTALL_HOST_HEAD,
      localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
      remoteRefs: { "refs/remotes/origin/main": INSTALL_HOST_HEAD },
    }).gitOps,
  );
  const transports: Array<CloneTransport | undefined> = [];
  const { ctx, run } = makeCtx();
  const outcome = await installPlugin({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "app",
    ...(transportContext !== undefined && { transportContext }),
    cloneCacheSeam: {
      ...inner,
      materializeOrRefreshPluginMirror: (args) => {
        transports.push(args.transport);
        return inner.materializeOrRefreshPluginMirror(args);
      },
    },
  });
  assert.strictEqual(outcome.status, "installed");
  return transports;
}

test("D-SG-18: an install with no transport context clones under a new one made for the call", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const made: PluginTransportContext[] = [];
    const installPlugin = createInstallPlugin(
      owner.transaction,
      owner.hooksRouting,
      owner.completionCache,
      {},
      () => {
        const context = inertTransportContext();
        made.push(context);
        return context;
      },
    );

    // act
    const transports = await mirrorTransportsOfInstall(owner, installPlugin);

    // assert
    assert.strictEqual(made.length, 1);
    assert.deepStrictEqual(
      transports.map((transport) => transport?.notes === made[0]?.notes),
      [true],
    );
    assert.deepStrictEqual(
      transports.map((transport) => transport?.subject),
      ["app@mp"],
    );
  });
});

test("D-SG-18: an install given a transport context clones under it and makes none", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const given = inertTransportContext();
    const installPlugin = createInstallPlugin(
      owner.transaction,
      owner.hooksRouting,
      owner.completionCache,
      {},
      () => assert.fail("an install given a context makes none"),
    );

    // act
    const transports = await mirrorTransportsOfInstall(owner, installPlugin, given);

    // assert
    assert.deepStrictEqual(
      transports.map((transport) => transport?.notes === given.notes),
      [true],
    );
  });
});

/** DFEN-04: the catalog entry of `name` declares `defaultEnabled: false`. */
async function declareInstallsDisabled(marketplaceRoot: string, name: string): Promise<void> {
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const catalog = JSON.parse(await readFile(manifestPath, "utf8")) as {
    plugins: Array<{ name: string; defaultEnabled?: boolean }>;
  };
  for (const entry of catalog.plugins.filter((candidate) => candidate.name === name)) {
    entry.defaultEnabled = false;
  }

  await writeFile(manifestPath, JSON.stringify(catalog));
}

/**
 * Installs `app@mp` from a url source whose mirror step records a note for its
 * subject, as the clone runner does, and then `finish`es the step; returns the
 * notification text. A `warm` step reuses the mirror, so it records none.
 */
async function installNotingClone(
  owner: InstallTestOwner,
  finish: "clone" | "fail" | "warm",
  defaultEnabled?: false,
): Promise<string | undefined> {
  const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {});
  const repository = await offerGitPlugin(marketplaceRoot, "app");
  if (defaultEnabled === false) {
    await declareInstallsDisabled(marketplaceRoot, "app");
  }

  const inner = seamWith(
    createGitOps({
      fixtureSourceDir: repository,
      head: INSTALL_HOST_HEAD,
      localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
      remoteRefs: { "refs/remotes/origin/main": INSTALL_HOST_HEAD },
    }).gitOps,
  );
  const installPlugin = createInstallPlugin(
    owner.transaction,
    owner.hooksRouting,
    owner.completionCache,
    {},
    inertTransportContext,
  );
  const { ctx, run, notifications } = makeCtx();
  await installPlugin({
    ctx,
    run,
    scope: "project",
    cwd,
    marketplace: "mp",
    plugin: "app",
    ...(defaultEnabled === false && { applyDefaultEnabled: true }),
    cloneCacheSeam: {
      ...inner,
      materializeOrRefreshPluginMirror: (args) => {
        if (finish !== "warm") {
          args.transport?.notes.record(args.transport.subject, {
            note: "ssh-not-configured",
            url: "https://github.com/acme/app.git",
            ...(finish === "fail" && { retries: ["git@github.com:acme/app.git"] }),
          });
        }

        return finish === "fail"
          ? Promise.reject(new Error("clone failed over both transports"))
          : inner.materializeOrRefreshPluginMirror(args);
      },
    },
  });
  return notifications[0]?.message;
}

test("D-SG-22: an install names the transport of its clone under the plugin's row", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const finish = "clone";

    // act
    const message = await installNotingClone(owner, finish);

    // assert
    assert.deepStrictEqual(message?.split("\n"), [
      "● mp [project]",
      "  ● app v1.0.0 (installed)",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/app.git",
      "",
      "/reload to pick up changes",
    ]);
  });
});

test("D-SG-22, DFEN-04: an install that lands disabled names its clone under the disabled row", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const finish = "clone";

    // act
    const message = await installNotingClone(owner, finish, false);

    // assert
    assert.deepStrictEqual(message?.split("\n"), [
      "● mp [project]",
      "  ◍ app v1.0.0 (disabled) {installs disabled}",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/app.git",
      "    Run enable on this plugin to use its components.",
    ]);
  });
});

test("D-SG-22: an install that cloned nothing shows no clone line", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const finish = "warm";

    // act
    const message = await installNotingClone(owner, finish);

    // assert
    assert.deepStrictEqual(message?.split("\n"), [
      "● mp [project]",
      "  ● app v1.0.0 (installed)",
      "",
      "/reload to pick up changes",
    ]);
  });
});

test("D-SG-22: a failed install names each attempt of its clone under the failed row", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const finish = "fail";

    // act
    const message = await installNotingClone(owner, finish);

    // assert
    assert.deepStrictEqual(message?.split("\n").slice(2, 6), [
      "● mp [project]",
      "  ⊘ app (failed)",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/app.git",
      "    HTTPS clone failed, retrying with SSH: git@github.com:acme/app.git",
    ]);
  });
});

for (const given of [undefined, inertTransportContext()]) {
  test(`D-SG-18: a missing-dependency install clones under ${given === undefined ? "a new" : "the given"} transport context`, async () => {
    await withHermeticHome(async (owner) => {
      // arrange
      const made: PluginTransportContext[] = [];
      const installMissingDependency = createInstallMissingDependency(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        {},
        () => {
          const context = inertTransportContext();
          made.push(context);
          return context;
        },
      );
      const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {});
      const repository = await offerGitPlugin(marketplaceRoot, "app");
      const inner = seamWith(
        createGitOps({
          fixtureSourceDir: repository,
          head: INSTALL_HOST_HEAD,
          localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
          remoteRefs: { "refs/remotes/origin/main": INSTALL_HOST_HEAD },
        }).gitOps,
      );
      const transports: Array<CloneTransport | undefined> = [];
      const { ctx, run } = makeCtx();

      // act
      await installMissingDependency({
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "app",
        ranges: [],
        requiredBy: "lib@mp",
        ...(given !== undefined && { transportContext: given }),
        cloneCacheSeam: {
          ...inner,
          materializeOrRefreshPluginMirror: (args) => {
            transports.push(args.transport);
            return inner.materializeOrRefreshPluginMirror(args);
          },
        },
      });

      // assert
      const expected = given ?? made[0];
      assert.strictEqual(made.length, given === undefined ? 1 : 0);
      assert.deepStrictEqual(
        transports.map((transport) => transport?.notes === expected?.notes),
        [true],
      );
    });
  });
}

test("composes an explicit environment through dependency planning and ledger persistence", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const installPlugin = createInstallPlugin(
      owner.transaction,
      owner.hooksRouting,
      owner.completionCache,
      {},
    );

    // act
    const { cwd, install } = await installGitAppAfterDependencyMove({
      ...owner,
      installPlugin,
    });

    // assert
    assert.deepStrictEqual(install, {
      status: "installed",
      mirrors: 1,
      pins: [INSTALL_HOST_HEAD],
    });
    assert.strictEqual(await recordedSha(cwd, "app"), INSTALL_HOST_HEAD);
  });
});

test("promoting an installed dependency picks up its optional plugins", async () => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await seedCatalogScope(owner.root, {
      parent: { version: "1.0.0", dependencies: ["app"] },
      app: { version: "1.0.0" },
      kit: { version: "1.0.0" },
    });
    const initial = makeCtx();
    const opts = { cwd, scope: "project", marketplace: "mp" } as const;
    await owner.installPlugin({ ...opts, ctx: initial.ctx, run: initial.run, plugin: "parent" });
    await writeFile(
      path.join(marketplaceRoot, "plugins", "app", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "app", version: "1.0.0", optionalDependencies: ["kit"] }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    const result = await owner.installPlugin({ ...opts, ctx, run, plugin: "app" });

    // assert
    assert.strictEqual(result.status, "installed");
    assert.strictEqual(result.promoted, true);
    assert.strictEqual(notifications.length, 1);
    assert.match(notifications[0]?.message ?? "", /kit@mp v1.0.0 \(installed\)/u);
  });
});

test("binding a replacement check opens no transaction", () => {
  // arrange
  const transaction: InstallTransaction = {
    runPhases: () => assert.fail("phase"),
    withLockedStateTransaction: () => assert.fail("lock"),
  };

  // act
  const preview = createRenamePreview(
    transaction,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    createCompletionCache(),
  );

  // assert
  assert.equal(typeof preview, "function");
});
