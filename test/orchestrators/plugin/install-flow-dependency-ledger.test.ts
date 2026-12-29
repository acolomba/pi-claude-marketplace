import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  dependencyMoveContext,
  INSTALL_MOVE_MATERIALIZATION,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-bindings.ts";
import { freshDependencyMoveMemos } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts";
import { rememberedCloneProbe } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-clone-probe.ts";
import {
  createInstallMissingDependencyLedger,
  prepareInstallDependencyPlan,
  previewInstallDependencyPlanRoot,
  projectCaughtInstallDependencyPlanFailure,
  projectFailedInstallDependencyPlanMoves,
  runInstallDependencyPlanCascade,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts";
import {
  isUpdatePreflightOutcome,
  preparePluginUpdate,
  updateMaterialization,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { EngineRangeError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { PLAIN_BLOCK, sameGrantForms } from "../../bridges/agents/agent-grant-seeds.ts";

import {
  makeCtx,
  publishCatalog,
  seedCatalogScope,
  withHermeticHome,
} from "./install-flow-fixture.ts";

import type { InstallTestOwner } from "./install-flow-fixture.ts";

const FILE_CAPABILITIES = { removalOps: { rm: () => Promise.resolve() } };

async function catalog(
  t: TestContext,
  root: string,
  plugins: Parameters<typeof seedCatalogScope>[1],
): Promise<Awaited<ReturnType<typeof seedCatalogScope>>> {
  const seeded = await seedCatalogScope(root, plugins);
  t.after(() => rm(seeded.cwd, { recursive: true, force: true }));
  return seeded;
}

function missingArgs(cwd: string, requiredBy = "app@mp") {
  const { ctx, run } = makeCtx();
  return {
    ctx,
    run,
    scope: "project" as const,
    cwd,
    marketplace: "mp",
    plugin: "dep",
    ranges: [] as readonly string[],
    requiredBy,
  };
}

function planning(owner: InstallTestOwner, cwd: string) {
  const { ctx, run } = makeCtx();
  const target = {
    scope: "project" as const,
    cwd,
    locations: locationsFor("project", cwd),
  };
  const caller = { ctx, run };
  const owners = {
    transaction: owner.transaction,
    hooksRouting: owner.hooksRouting,
    completionCache: owner.completionCache,
    env: {},
    fileCapabilities: FILE_CAPABILITIES,
  };
  const root = { key: "app@mp", marketplace: "mp", plugin: "app" };
  const memos = freshDependencyMoveMemos();
  const cloneCandidates = new Set<string>();
  return {
    caller,
    cloneCandidates,
    cloneProbe: rememberedCloneProbe(),
    memos,
    owners,
    root,
    target,
    context: dependencyMoveContext({
      owners,
      target,
      caller,
      policy: INSTALL_MOVE_MATERIALIZATION,
      memos,
      cloneCandidates,
    }),
  };
}

describe("missing dependency transaction", () => {
  test("installs a dependency closure, then skips its recorded root", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, {
        dep: { version: "1.0.0", dependencies: ["leaf"] },
        leaf: { version: "1.0.0" },
      });
      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const installed = await install(missingArgs(cwd));
      const skipped = await install(missingArgs(cwd));

      // assert
      assert.strictEqual(installed.status, "installed");
      assert.deepStrictEqual(
        installed.status === "installed" && installed.members.map((member) => member.key),
        ["leaf@mp", "dep@mp"],
      );
      assert.deepStrictEqual(skipped, { status: "skipped" });
    });
  });

  test("projects marketplace and authorization failures", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const cwd = await mkdtemp(path.join(tmpdir(), "dependency-ledger-absent-"));
      t.after(() => rm(cwd, { recursive: true, force: true }));
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });
      await saveState(locations.extensionRoot, {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {},
      });
      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const absent = await install(missingArgs(cwd));

      // assert
      assert.strictEqual(absent.status, "failed");
      assert.match(absent.status === "failed" ? absent.cause : "", /not added/u);
    });
  });

  test("marks a foreign declarer as a cross-marketplace refusal", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, { dep: { version: "1.0.0" } });
      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const outcome = await install(missingArgs(cwd, "app@other"));

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.strictEqual(
        outcome.status === "failed" ? outcome.reason : undefined,
        "cross-marketplace",
      );
    });
  });

  test("carries root requirers and discovery warnings", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await catalog(t, owner.root, { dep: { version: "1.0.0" } });
      await writeFile(
        path.join(marketplaceRoot, "plugins", "dep", "skills", "tool", "SKILL.md"),
        "---\nname: 'one' two\n---\n",
      );
      const commands = path.join(marketplaceRoot, "plugins", "dep", "commands");
      await mkdir(path.join(commands, "dep-tools"), { recursive: true });
      await mkdir(path.join(commands, "tools"), { recursive: true });
      await writeFile(path.join(commands, "dep-tools", "lint.md"), "first\n");
      await writeFile(path.join(commands, "tools", "lint.md"), "second\n");
      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const outcome = await install({ ...missingArgs(cwd), requirers: ["app@mp"] });

      // assert
      assert.strictEqual(outcome.status, "installed");
      assert.ok(outcome.status === "installed" && outcome.postCommitWarnings !== undefined);
      assert.ok(outcome.status === "installed" && outcome.stagingWarnings !== undefined);
    });
  });

  test("HTYP-01 / HEVT-02: carries the dependency's hook type and matcher mismatches on its member", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await catalog(t, owner.root, { dep: { version: "1.0.0" } });
      const hooksDir = path.join(marketplaceRoot, "plugins", "dep", "hooks");
      await mkdir(hooksDir, { recursive: true });
      await writeFile(
        path.join(hooksDir, "hooks.json"),
        JSON.stringify({
          hooks: {
            SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }],
            PostModelSwitch: [{ matcher: "opus", hooks: [{ type: "command", command: "true" }] }],
            UserPromptSubmit: [{ hooks: [{ type: "command", command: "true" }] }],
          },
        }),
      );
      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const outcome = await install(missingArgs(cwd));

      // assert
      assert.deepStrictEqual(
        outcome.status === "installed" &&
          outcome.members.map((member) => [
            member.key,
            member.hookTypeMismatch,
            member.hookMatcherMismatch,
            member.orphanRewake,
          ]),
        [["dep@mp", true, true, undefined]],
      );
    });
  });

  test("projects a missing member as the failed closure subject", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, {
        dep: { version: "1.0.0", dependencies: ["absent"] },
      });
      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const outcome = await install(missingArgs(cwd));

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.match(outcome.status === "failed" ? outcome.cause : "", /absent@mp/u);
    });
  });

  test("projects a member ledger marketplace absence", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, { dep: { version: "1.0.0" } });
      owner.transactionControl.runPhases = (phases, context) => {
        Object.assign(context as object, { marketplaceAbsent: true });
        return Promise.resolve({ ok: phases.length === 0, rollbackPartials: [], leaks: [] });
      };

      const install = createInstallMissingDependencyLedger(
        owner.transaction,
        owner.hooksRouting,
        owner.completionCache,
        FILE_CAPABILITIES,
        {},
      );

      // act
      const outcome = await install(missingArgs(cwd));

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.match(outcome.status === "failed" ? outcome.cause : "", /not added/u);
    });
  });
});

describe("dependency planning operations", () => {
  test("prepares graph ports and previews the root without writing", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, {
        app: { version: "1.0.0", dependencies: ["dep"] },
        dep: { version: "1.0.0" },
      });
      const args = planning(owner, cwd);

      // act
      const ports = await prepareInstallDependencyPlan(args);
      const graph = await ports.walk(new Map());
      assert.strictEqual(graph.kind, "graph");
      if (graph.kind !== "graph" || graph.root === undefined) {
        assert.fail("expected a resolved root");
      }

      const judged = await ports.judge({
        key: "missing@mp",
        name: "missing",
        marketplace: "mp",
        recordedVersion: "1.0.0",
        requesters: [],
      });
      const state = await loadState(args.target.locations.extensionRoot);
      const replacement = await prepareInstallDependencyPlan({
        ...args,
        replacement: { state, plugin: "old" },
      });
      const rootPreview = await replacement.preview(graph.root);
      const memberPreview = await ports.preview(graph.root);
      const preview = await previewInstallDependencyPlanRoot({
        owners: args.owners,
        opts: {
          ...args.caller,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "app",
          pinVersionOverride: "1.0.0",
        },
        target: args.target,
        cloneCandidates: args.cloneCandidates,
        cloneProbe: args.cloneProbe,
      });

      // assert
      assert.strictEqual(judged.ok, false);
      assert.strictEqual(rootPreview, undefined);
      assert.strictEqual(memberPreview, undefined);
      assert.strictEqual(preview, undefined);
    });
  });

  test("a new required dependency replaces an earlier refusal when the update writes config", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, {
        app: { version: "2.0.0", dependencies: ["dep"] },
        dep: { version: "1.0.0" },
      });
      const args = planning(owner, cwd);
      const file = args.target.locations.baseConfigJsonPath;
      await writeFile(
        file,
        JSON.stringify({ schemaVersion: 1, plugins: { "dep@mp": { enabled: false } } }),
      );

      // act
      const initial = await runInstallDependencyPlanCascade({
        ...args,
        kind: "initial",
        carried: [],
        writesConfig: true,
      });

      // assert
      assert.equal(initial.kind, "installed");
      assert.deepStrictEqual(JSON.parse(await readFile(file, "utf8")), {
        schemaVersion: 1,
        plugins: { "dep@mp": { enabled: true } },
      });
    });
  });

  test("runs initial and materialized closure slices", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await catalog(t, owner.root, {
        app: { version: "1.0.0", dependencies: ["dep"] },
        dep: { version: "1.0.0" },
      });
      await writeFile(
        path.join(marketplaceRoot, "plugins", "dep", "package.json"),
        '{"dependencies":{"pkd-dep":"1.0.0"}}',
      );
      await writeFile(path.join(marketplaceRoot, "plugins", "dep", "yarn.lock"), "lockfile");
      const args = planning(owner, cwd);

      // act
      const initial = await runInstallDependencyPlanCascade({
        ...args,
        kind: "initial",
        carried: [],
        writesConfig: false,
      });
      const materialized = await runInstallDependencyPlanCascade({
        ...args,
        kind: "materialize",
        carried: [],
        writesConfig: true,
        members: [],
      });

      // assert
      assert.strictEqual(initial.kind, "installed");
      assert.deepStrictEqual(
        initial.kind === "installed"
          ? "stagingDiagnostics" in initial
            ? initial.stagingDiagnostics
            : undefined
          : undefined,
        [
          {
            plugin: "dep",
            scope: "project",
            verb: "installed",
            warnings: [
              {
                kind: "discovery",
                message:
                  "The packages it lists were not installed, because it uses a yarn or pnpm lockfile, which plugin installs do not support.",
              },
            ],
          },
        ],
      );
      assert.strictEqual(materialized.kind, "installed");
    });
  });

  test("reads a prepared root candidate in planning and cascade lookup", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await catalog(t, owner.root, { app: { version: "1.0.0" } });
      const installed = makeCtx();
      assert.strictEqual(
        (
          await owner.installPlugin({
            ctx: installed.ctx,
            run: installed.run,
            scope: "project",
            cwd,
            marketplace: "mp",
            plugin: "app",
          })
        ).status,
        "installed",
      );
      await publishCatalog(marketplaceRoot, {
        app: { version: "2.0.0", dependencies: ["dep"] },
        dep: { version: "1.0.0" },
      });
      const args = planning(owner, cwd);
      const prepared = await preparePluginUpdate({
        plugin: "app",
        marketplace: "mp",
        scope: "project",
        locations: args.target.locations,
        policy: updateMaterialization(args.caller.run),
        cleanupClones: () => Promise.resolve(),
        mcpImplementation: "none",
      });
      assert.ok(!isUpdatePreflightOutcome(prepared));
      if (isUpdatePreflightOutcome(prepared)) {
        assert.fail("expected a prepared update");
      }

      const preparedArgs = { ...args, root: { ...args.root, prepared } };

      // act
      const ports = await prepareInstallDependencyPlan(preparedArgs);
      const graph = await ports.walk(new Map());
      const cascade = await runInstallDependencyPlanCascade({
        ...preparedArgs,
        kind: "initial",
        carried: [],
        writesConfig: false,
      });

      // assert
      assert.strictEqual(graph.kind, "graph");
      assert.strictEqual(cascade.kind, "installed");
    });
  });

  test("surfaces an undefined settlement as marketplace absence", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, {
        app: { version: "1.0.0", dependencies: ["dep"] },
        dep: { version: "1.0.0" },
      });
      owner.transactionControl.runPhases = (phases, context) => {
        Object.assign(context as object, { marketplaceAbsent: true });
        return Promise.resolve({ ok: phases.length === 0, rollbackPartials: [], leaks: [] });
      };

      const args = planning(owner, cwd);

      // act & assert
      await assert.rejects(
        runInstallDependencyPlanCascade({
          ...args,
          kind: "initial",
          carried: [],
          writesConfig: false,
        }),
        /marketplace that is not added/u,
      );
    });
  });

  test("returns a refusal when cascade resolution names its subject", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, {
        app: { version: "1.0.0", dependencies: ["absent"] },
      });
      const args = planning(owner, cwd);

      // act
      const result = await runInstallDependencyPlanCascade({
        ...args,
        kind: "initial",
        carried: [],
        writesConfig: false,
      });

      // assert
      assert.strictEqual(result.kind, "refused");
    });
  });

  test("returns a plan when a recorded dependency must move", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await catalog(t, owner.root, { dep: { version: "1.0.0" } });
      const seeded = makeCtx();
      const installed = await owner.installPlugin({
        ctx: seeded.ctx,
        run: seeded.run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "dep",
      });
      assert.strictEqual(installed.status, "installed");
      await publishCatalog(marketplaceRoot, {
        app: { version: "1.0.0", dependencies: ["dep@^2.0.0"] },
        dep: { version: "2.0.0" },
      });
      const args = planning(owner, cwd);

      // act
      const result = await runInstallDependencyPlanCascade({
        ...args,
        kind: "initial",
        carried: [],
        writesConfig: false,
      });

      // assert
      assert.strictEqual(result.kind, "planned");
    });
  });

  test("rethrows a lock failure before a cascade subject exists", async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd } = await catalog(t, owner.root, { app: { version: "1.0.0" } });
      const args = planning(owner, cwd);
      const lockError = new Error("lock stopped");

      // act & assert
      await assert.rejects(
        runInstallDependencyPlanCascade({
          ...args,
          owners: {
            ...args.owners,
            transaction: {
              ...args.owners.transaction,
              withLockedStateTransaction: () => Promise.reject(lockError),
            },
          },
          kind: "initial",
          carried: [],
          writesConfig: false,
        }),
        lockError,
      );
    });
  });

  test("projects caught and landed-move failures in both output modes", () => {
    // arrange
    const caught = makeCtx();
    const moved = [
      {
        key: "dep@mp",
        name: "dep",
        marketplace: "mp",
        row: {
          status: "updated" as const,
          name: "dep@mp",
          dependencies: [],
          from: "1.0.0",
          to: "2.0.0",
          severity: "info" as const,
          needsReload: true,
        },
      },
    ];

    // act
    const caughtOutcome = projectCaughtInstallDependencyPlanFailure({
      err: new Error("planning stopped"),
      ctx: caught.ctx,
      run: caught.run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      rootKey: "app@mp",
      capture: { rollbackPartials: [], version: undefined },
      cascadeFailure: { mcpConfigNotices: [] },
      orchestrated: true,
    });
    const notificationCounts = [false, true].map((orchestrated) => {
      const projected = makeCtx();
      const outcome = projectFailedInstallDependencyPlanMoves({
        opts: {
          ctx: projected.ctx,
          run: projected.run,
          scope: "project",
          cwd: "/project",
          marketplace: "mp",
          plugin: "app",
        },
        moved,
        mcpConfigNotices: [],
        cause: new Error("move stopped"),
        orchestrated,
        unmaterialized: ["fresh@mp"],
      });
      assert.strictEqual(outcome.status, "failed");
      return projected.notifications.length;
    });

    // assert
    assert.strictEqual(caughtOutcome.status, "failed");
    assert.deepStrictEqual(notificationCounts, [1, 0]);
  });

  test("D-SG-22: a failed move names the requesting plugin's clone on its row and the block's on its block", () => {
    // arrange
    const projected = makeCtx();
    const notes = createGitHubCloneNotes();
    notes.record("app@mp", { note: "via-ssh", url: "git@github.com:acme/app.git" });
    notes.record("mp", { note: "via-https", url: "https://github.com/acme/mp.git" });
    notes.record("dep@mp", { note: "via-https", url: "https://github.com/acme/dep.git" });
    const moved = [
      {
        key: "dep@mp",
        name: "dep",
        marketplace: "mp",
        row: {
          status: "updated" as const,
          name: "dep@mp",
          dependencies: [],
          from: "1.0.0",
          to: "2.0.0",
          severity: "info" as const,
          needsReload: true,
        },
      },
    ];

    // act
    projectFailedInstallDependencyPlanMoves({
      opts: {
        ctx: projected.ctx,
        run: projected.run,
        scope: "project",
        cwd: "/project",
        marketplace: "mp",
        plugin: "app",
      },
      moved,
      mcpConfigNotices: [],
      cause: new Error("move stopped"),
      orchestrated: false,
      unmaterialized: [],
      notes,
    });

    // assert: the moved row keeps the row the update runner gave it.
    assert.deepStrictEqual(projected.notifications[0]?.message.split("\n").slice(2), [
      "● mp [project]",
      "  Cloning via HTTPS: https://github.com/acme/mp.git",
      "  ⊘ app (failed) {dependency failed}",
      "    Cloning via SSH: git@github.com:acme/app.git",
      "  ● dep@mp v1.0.0 → v2.0.0 (updated)",
      "",
      "/reload to pick up changes",
    ]);
  });

  test("D-SG-22: a failed move with no clone notes reports the rows it reported before", () => {
    // arrange
    const [bare, noted] = [makeCtx(), makeCtx()];

    // act
    for (const [projected, notes] of [
      [bare, undefined],
      [noted, createGitHubCloneNotes()],
    ] as const) {
      projectFailedInstallDependencyPlanMoves({
        opts: {
          ctx: projected.ctx,
          run: projected.run,
          scope: "project",
          cwd: "/project",
          marketplace: "mp",
          plugin: "app",
        },
        moved: [],
        mcpConfigNotices: [],
        cause: new Error("move stopped"),
        orchestrated: false,
        unmaterialized: ["fresh@mp"],
        notes,
      });
    }

    // assert
    assert.deepStrictEqual(noted.notifications, bare.notifications);
    assert.deepStrictEqual(bare.notifications[0]?.message.split("\n").slice(2), [
      "● mp [project]",
      "  ⊘ app (failed) {dependency failed}",
      "  ⊘ fresh@mp (failed) {dependency failed}",
    ]);
  });
});

test("a root preview defers an engine refusal to the graph and propagates other errors", async (t) => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd, marketplaceRoot } = await catalog(t, owner.root, { app: { version: "2.0.0" } });
    const args = planning(owner, cwd);
    await writeFile(
      path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          { name: "app", source: { source: "url", url: "https://example.com/app", ref: "main" } },
        ],
      }),
    );
    const preview = (error: Error) =>
      previewInstallDependencyPlanRoot({
        ...args,
        opts: { ...args.caller, scope: "project", cwd, marketplace: "mp", plugin: "app" },
        cloneProbe: () => Promise.reject(error),
      });
    const misfit = new EngineRangeError("engines mismatch", {
      plugin: "app",
      version: "2.0.0",
      misfit: { range: ">99", needsNewer: true },
    });
    const other = new Error("offline");

    // act
    const commit = await preview(misfit);
    const background = await prepareInstallDependencyPlan({
      ...args,
      caller: {
        ...args.caller,
        run: { ...args.caller.run, origin: { kind: "load", background: true } },
      },
      cloneProbe: () => Promise.reject(misfit),
    });
    const backgroundWalk = await background.walk(new Map());
    const direct = await prepareInstallDependencyPlan({
      ...args,
      cloneProbe: () => Promise.reject(misfit),
    });
    const directWalk = await direct.walk(new Map());

    // assert
    assert.equal(commit, undefined);
    await assert.rejects(preview(other), other);
    assert.equal(backgroundWalk.kind, "graph");
    assert.equal(directWalk.kind, "member-failed");
  });
});

for (const mode of ["required", "optional", "failed disable"] as const) {
  test(`defaultEnabled false on a missing dependency with a ${mode} install`, async (t) => {
    await withHermeticHome(async (owner) => {
      // arrange
      const { cwd, marketplaceRoot } = await catalog(t, owner.root, { dep: { version: "1.0.0" } });
      const locations = locationsFor("project", cwd);
      const root = path.join(marketplaceRoot, "plugins", "dep");
      await writeFile(
        path.join(root, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "dep", version: "1.0.0", defaultEnabled: false }),
      );
      owner.hooksRuntime.recordProjectTrust(cwd, true);
      await mkdir(path.join(root, "hooks"), { recursive: true });
      await writeFile(
        path.join(root, "hooks", "hooks.json"),
        JSON.stringify({
          PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hello" }] }],
        }),
      );
      if (mode === "failed disable") {
        await mkdir(locations.agentsDir, { recursive: true });
        const generatedName = "pi-claude-marketplace-dep-bot";
        const targetPath = path.join(locations.agentsDir, `${generatedName}.md`);
        await writeFile(targetPath, "---\nname: foreign\n---\n\nNo marker.\n");
        await writeFile(
          locations.agentsIndexPath,
          JSON.stringify({
            schemaVersion: 1,
            agents: [
              {
                plugin: "dep",
                marketplace: "mp",
                sourceAgent: "bot",
                generatedName,
                sourcePath: "/orig/bot.md",
                targetPath,
                sourceHash: "deadbeef",
                droppedFields: [],
                droppedTools: [],
                warnings: [],
                ...sameGrantForms(PLAIN_BLOCK),
              },
            ],
          }),
        );
      }

      // act
      const outcome = await owner.installMissingDependency({
        ...missingArgs(cwd),
        ...(mode !== "required" && { optional: true }),
      });

      // assert
      const record = (await loadState(locations.extensionRoot)).marketplaces.mp?.plugins.dep;
      assert.ok(record);
      await assert.rejects(access(locations.baseConfigJsonPath), { code: "ENOENT" });
      if (mode === "failed disable") {
        assert.strictEqual(outcome.status, "failed");
        assert.deepStrictEqual(
          outcome.rollbackPartials?.map((item) => item.phase),
          ["disable"],
        );
      } else {
        assert.strictEqual(outcome.status, "installed");
        assert.strictEqual(record.enabled, mode === "required");
        assert.strictEqual(
          owner.hooksRuntime.getRoutingBucket("PreToolUse").length,
          mode === "required" ? 1 : 0,
        );
        assert.strictEqual(outcome.disabledRow?.name, mode === "optional" ? "dep@mp" : undefined);
      }
    });
  });
}

test("optional failures keep the direct install reason even without a cascade subject", async (t) => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd } = await catalog(t, owner.root, {});
    const args = { ...missingArgs(cwd), optional: true } as const;
    const failing = createInstallMissingDependencyLedger(
      {
        ...owner.transaction,
        withLockedStateTransaction: () => Promise.reject(new Error("busy")),
      },
      owner.hooksRouting,
      owner.completionCache,
      FILE_CAPABILITIES,
    );

    // act
    const missing = await owner.installMissingDependency(args);
    const absent = await owner.installMissingDependency({
      ...args,
      marketplace: "gone",
      requiredBy: "app@gone",
    });
    const busy = await failing(args);

    // assert
    assert.strictEqual(missing.status, "failed");
    assert.deepStrictEqual(missing.reasons, ["not in manifest"]);
    assert.strictEqual(absent.status, "failed");
    assert.deepStrictEqual(absent.reasons, ["dependency marketplace not added"]);
    assert.strictEqual(busy.status, "failed");
    assert.strictEqual(busy.reasons, undefined);
  });
});

test("a replacement previews a recorded child at its saved version", async (t) => {
  await withHermeticHome(async (owner) => {
    // arrange
    const { cwd } = await catalog(t, owner.root, {
      app: { version: "1.0.0", dependencies: ["dep"] },
      dep: { version: "1.0.0" },
    });
    const args = planning(owner, cwd);
    const state = await loadState(args.target.locations.extensionRoot);
    const ports = await prepareInstallDependencyPlan({
      ...args,
      replacement: { state, plugin: "old" },
    });
    const graph = await ports.walk(new Map());
    assert.equal(graph.kind, "graph");
    const child = graph.nodes[0];
    assert.ok(child?.kind === "fresh");
    assert.equal(await ports.preview(child.member), undefined);
    await owner.installPlugin({
      ...args.caller,
      scope: "project",
      cwd,
      marketplace: "mp",
      plugin: "dep",
    });
    const recorded = await loadState(args.target.locations.extensionRoot);
    const kept = await prepareInstallDependencyPlan({
      ...args,
      replacement: { state: recorded, plugin: "old" },
    });

    // act
    const commit = await kept.preview(child.member);

    // assert
    assert.equal(commit, undefined);
    assert.deepEqual(await loadState(args.target.locations.extensionRoot), recorded);
  });
});
