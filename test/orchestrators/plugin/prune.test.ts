import assert from "node:assert/strict";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import lockfile from "proper-lockfile";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { AgentsUnstageFailureError } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { createPrunePlugin } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts";
import { REAL_UNINSTALL_TRANSACTION } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { makeCtx } from "../../platform/mock-pi.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type {
  OptionDeleteOutcome,
  OptionDeleteRequest,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts";
import type { PruneRestoreOps } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/prune-rollback.ts";
import type { UninstallTransaction } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

// Mirrors mkdtemp with a fixed suffix, so a retained backup has a known name.
// The name matches the catalog fixture's.
const restoreOps = {
  createBackupRoot: async (prefix: string): Promise<string> => {
    const backupRoot = `${prefix}ABC123`;
    await mkdir(backupRoot);
    return backupRoot;
  },
  removeBackup: rm,
} satisfies PruneRestoreOps;

function prune(transaction: UninstallTransaction = REAL_UNINSTALL_TRANSACTION) {
  return createPrunePlugin(
    transaction,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    createCompletionCache(),
    restoreOps,
  );
}

interface Seed {
  readonly dependencies?: readonly string[];
  readonly provenance?: "explicit" | "dependency";
  readonly enabled?: boolean;
}

async function seedScope(
  scope: Scope,
  cwd: string,
  marketplaces: Readonly<Record<string, Readonly<Record<string, Seed>>>>,
): Promise<{
  readonly skills: Readonly<Record<string, string>>;
  readonly data: Readonly<Record<string, string>>;
}> {
  const locations = locationsFor(scope, cwd);
  const state: ExtensionState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };
  const skills: Record<string, string> = {};
  const data: Record<string, string> = {};
  for (const [marketplace, plugins] of Object.entries(marketplaces)) {
    const marketplaceRoot = path.join(locations.extensionRoot, "sources", marketplace);
    const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
    const entries: object[] = [];
    const records: Record<string, ExtensionState["marketplaces"][string]["plugins"][string]> = {};
    for (const [plugin, seed] of Object.entries(plugins)) {
      const key = `${plugin}@${marketplace}`;
      const skill = `${marketplace}-${plugin}-skill`;
      const pluginRoot = path.join(marketplaceRoot, "plugins", plugin);
      const ownManifest = path.join(pluginRoot, ".claude-plugin", "plugin.json");
      await mkdir(path.dirname(ownManifest), { recursive: true });
      await writeFile(
        ownManifest,
        JSON.stringify({ name: plugin, dependencies: seed.dependencies ?? [] }),
      );
      entries.push({ name: plugin, source: `./plugins/${plugin}` });
      const skillPath = path.join(locations.skillsTargetDir, skill, "SKILL.md");
      await mkdir(path.dirname(skillPath), { recursive: true });
      await writeFile(skillPath, `---\nname: ${skill}\n---\nbody\n`);
      const dataPath = path.join(await locations.pluginDataDir(marketplace, plugin), "session");
      await mkdir(path.dirname(dataPath), { recursive: true });
      await writeFile(dataPath, "data\n");
      skills[key] = skillPath;
      data[key] = dataPath;
      records[plugin] = {
        version: "1.0.0",
        resolvedSource: pluginRoot,
        compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
        resources: {
          workflows: [],
          skills: [skill],
          prompts: [],
          agents: [],
          mcpServers: [],
          hooks: [],
        },
        enabled: seed.enabled ?? true,
        provenance: seed.provenance ?? "explicit",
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

    await mkdir(path.dirname(manifestPath), { recursive: true });
    const catalog = JSON.stringify({ name: marketplace, plugins: entries });
    await writeFile(manifestPath, catalog);
    state.marketplaces[marketplace] = {
      name: marketplace,
      scope,
      source: pathSource(`./${marketplace}`),
      addedFromCwd: cwd,
      manifestPath,
      lastSuccessfulManifest: catalog,
      marketplaceRoot,
      plugins: records,
    };
  }

  await saveState(locations.extensionRoot, state);
  return { skills, data };
}

function installedKeys(state: ExtensionState): readonly string[] {
  return Object.values(state.marketplaces)
    .flatMap((marketplace) =>
      Object.keys(marketplace.plugins).map((plugin) => `${plugin}@${marketplace.name}`),
    )
    .sort((left, right) => left.localeCompare(right));
}

async function filePresence(
  paths: Readonly<Record<string, string>>,
): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {};
  for (const [key, filePath] of Object.entries(paths)) {
    result[key] = await readFile(filePath).then(
      () => true,
      () => false,
    );
  }

  return result;
}

async function seedRecord(scope: Scope, cwd: string, manifestText: string): Promise<void> {
  const locations = locationsFor(scope, cwd);
  const marketplaceRoot = path.join(locations.extensionRoot, "sources", "mp");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, manifestText);
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope,
        source: pathSource("./mp"),
        addedFromCwd: cwd,
        manifestPath,
        lastSuccessfulManifest: JSON.stringify({ name: "mp", plugins: [] }),
        marketplaceRoot,
        plugins: {
          orphan: {
            version: "1.0.0",
            resolvedSource: "/unused",
            compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
            resources: {
              workflows: [],
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
            },
            enabled: true,
            provenance: "dependency",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            hookEntries: [],
            mcpServerConfigs: [],
            mcpBundle: false,
            dependencyDisabled: false,
            userConfig: null,
            compatibilityBasis: "neutral",
          },
        },
      },
    },
  };
  await saveState(locations.extensionRoot, state);
}

/** A layer config that declares the seeded orphan disabled. */
const ORPHAN_DISABLED_LAYER = '{"schemaVersion":1,"plugins":{"orphan@mp":{"enabled":false}}}\n';

/** `seedRecord`'s one-orphan project scope, with each given layer config written as the exact text given. */
async function seedOrphanLayers(
  cwd: string,
  layers: { readonly base?: string; readonly local?: string },
): Promise<void> {
  await seedRecord(
    "project",
    cwd,
    JSON.stringify({ name: "mp", plugins: [{ name: "orphan", source: "./orphan" }] }),
  );
  const locations = locationsFor("project", cwd);
  if (layers.base !== undefined) {
    await writeFile(locations.baseConfigJsonPath, layers.base);
  }

  if (layers.local !== undefined) {
    await writeFile(locations.localConfigJsonPath, layers.local);
  }
}

/** The real transaction, whose state save runs `before` and then rejects. */
function failingSave(before: () => Promise<void>): UninstallTransaction {
  return {
    ...REAL_UNINSTALL_TRANSACTION,
    withLockedStateTransaction: (target, run) =>
      withLockedStateTransaction(target, run, {
        saveState: async () => {
          await before();
          throw new Error("state save failed");
        },
      }),
  };
}

test("removes an orphan from the default user scope and reports it", async () => {
  await withHermeticEnvironment("prune-owner-user-", async ({ cwd }) => {
    // arrange
    await seedRecord(
      "user",
      cwd,
      JSON.stringify({ name: "mp", plugins: [{ name: "orphan", source: "./orphan" }] }),
    );
    const { ctx, notifications } = makeCtx(cwd);
    const locations = locationsFor("user", cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd });

    // assert
    assert.deepStrictEqual((await loadState(locations.extensionRoot)).marketplaces.mp?.plugins, {});
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user]\n  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n/reload to pick up changes",
      },
    ]);
  });
});

test("previews an orphan without writing state or taking a lock", async () => {
  await withHermeticEnvironment("prune-owner-preview-", async ({ cwd }) => {
    // arrange
    await seedRecord(
      "user",
      cwd,
      JSON.stringify({ name: "mp", plugins: [{ name: "orphan", source: "./orphan" }] }),
    );
    const locations = locationsFor("user", cwd);
    const before = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, dryRun: true });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
    await assert.rejects(stat(locations.stateLockFile), { code: "ENOENT" });
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user]\n  ○ orphan v1.0.0 (will uninstall) {dependency pruned}" },
    ]);
  });
});

test("preview refuses an unreadable declarer without a write", async () => {
  await withHermeticEnvironment("prune-owner-preview-unreadable-", async ({ cwd }) => {
    // arrange
    await seedRecord("user", cwd, "{");
    const locations = locationsFor("user", cwd);
    const before = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, dryRun: true });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
    await assert.rejects(stat(locations.stateLockFile), { code: "ENOENT" });
    assert.match(notifications[0]?.message ?? "", /orphan.*failed.*unreadable/);
    assert.doesNotMatch(notifications[0]?.message ?? "", /\/reload|\/tmp\//);
  });
});

test("preview without orphans leaves the selected scope absent", async () => {
  await withHermeticEnvironment("prune-owner-preview-empty-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project", dryRun: true });
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project", dryRun: true });

    // assert
    await assert.rejects(stat(locations.extensionRoot), { code: "ENOENT" });
    assert.deepStrictEqual(notifications, [
      { message: "Nothing to prune in project scope: no orphaned dependency installs were found." },
      { message: "Nothing to prune in project scope: no orphaned dependency installs were found." },
    ]);
  });
});

test("reports an empty project sweep without saving state", async () => {
  await withHermeticEnvironment("prune-owner-empty-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await saveState(locations.extensionRoot, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {},
    });
    const before = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
    assert.deepStrictEqual(notifications, [
      { message: "Nothing to prune in project scope: no orphaned dependency installs were found." },
    ]);
  });
});

test("actual prune with a missing state skips snapshot and save", async () => {
  await withHermeticEnvironment("prune-owner-empty-missing-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    let saves = 0;
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: () => {
            saves += 1;
            return Promise.resolve();
          },
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.equal(saves, 0);
    await assert.rejects(stat(locations.stateJsonPath), { code: "ENOENT" });
    await assert.rejects(stat(locations.stateLockFile), { code: "ENOENT" });
    assert.deepStrictEqual(
      (await readdir(locations.extensionRoot)).filter((name) => name.startsWith("prune-backup-")),
      [],
    );
    assert.deepStrictEqual(notifications, [
      { message: "Nothing to prune in project scope: no orphaned dependency installs were found." },
    ]);
  });
});

test("refuses an unreadable declarer before saving or removing it", async () => {
  await withHermeticEnvironment("prune-owner-unreadable-", async ({ cwd }) => {
    // arrange
    await seedRecord("user", cwd, "{");
    const locations = locationsFor("user", cwd);
    const before = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
    assert.deepStrictEqual(
      Object.keys((await loadState(locations.extensionRoot)).marketplaces.mp?.plugins ?? {}),
      ["orphan"],
    );
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]?.message ?? "", /orphan.*failed.*unreadable/);
    assert.doesNotMatch(notifications[0]?.message ?? "", /\/reload|\/tmp\//);
  });
});

test("removes the whole project-scope fixpoint in literal order and leaves held records staged", async () => {
  await withHermeticEnvironment("prune-owner-fixpoint-", async ({ cwd }) => {
    const project = locationsFor("project", cwd);
    const user = locationsFor("user", cwd);
    const fixture = await seedScope("project", cwd, {
      alpha: {
        keeper: { dependencies: ["held@beta"] },
        a: { provenance: "dependency", dependencies: ["b@beta"] },
        c: { provenance: "dependency" },
        disabled: { enabled: false, dependencies: ["paused@alpha"] },
        paused: { provenance: "dependency" },
      },
      beta: {
        held: { provenance: "dependency" },
        b: { provenance: "dependency", dependencies: ["c@alpha"] },
        z: { provenance: "dependency" },
      },
    });
    await seedScope("user", cwd, { other: { untouched: { provenance: "dependency" } } });
    const userBefore = await readFile(user.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);
    const preview = makeCtx(cwd);
    const projectBefore = await readFile(project.stateJsonPath);

    await prune()({
      ctx: preview.ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "project",
      dryRun: true,
    });
    assert.deepStrictEqual(await readFile(project.stateJsonPath), projectBefore);
    assert.deepStrictEqual(preview.notifications, [
      {
        message:
          "● alpha [project]\n  ○ a v1.0.0 (will uninstall) {dependency pruned}\n\n" +
          "● beta [project]\n  ○ z v1.0.0 (will uninstall) {dependency pruned}\n\n" +
          "● beta [project]\n  ○ b v1.0.0 (will uninstall) {dependency pruned}\n\n" +
          "● alpha [project]\n  ○ c v1.0.0 (will uninstall) {dependency pruned}",
      },
    ]);

    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    assert.deepStrictEqual(installedKeys(await loadState(project.extensionRoot)), [
      "disabled@alpha",
      "held@beta",
      "keeper@alpha",
      "paused@alpha",
    ]);
    assert.deepStrictEqual(await filePresence(fixture.skills), {
      "keeper@alpha": true,
      "a@alpha": false,
      "c@alpha": false,
      "disabled@alpha": true,
      "paused@alpha": true,
      "held@beta": true,
      "b@beta": false,
      "z@beta": false,
    });
    assert.deepStrictEqual(await filePresence(fixture.data), {
      "keeper@alpha": true,
      "a@alpha": false,
      "c@alpha": false,
      "disabled@alpha": true,
      "paused@alpha": true,
      "held@beta": true,
      "b@beta": false,
      "z@beta": false,
    });
    assert.deepStrictEqual(await readFile(user.stateJsonPath), userBefore);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● alpha [project]\n  ○ a v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "● beta [project]\n  ○ z v1.0.0 (uninstalled) {dependency pruned}\n" +
          "\n● beta [project]\n  ○ b v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "● alpha [project]\n  ○ c v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "/reload to pick up changes",
      },
    ]);
    const after = await readFile(project.stateJsonPath);
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });
    assert.deepStrictEqual(await readFile(project.stateJsonPath), after);
    assert.deepStrictEqual(notifications[1], {
      message: "Nothing to prune in project scope: no orphaned dependency installs were found.",
    });
  });
});

test("reports only explicit and held user installs as an empty sweep without saving", async () => {
  await withHermeticEnvironment("prune-owner-held-empty-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    await seedScope("user", cwd, {
      mp: {
        holder: { dependencies: ["held@mp"] },
        held: { provenance: "dependency" },
      },
    });
    const before = await readFile(locations.stateJsonPath);
    const beforeStat = await stat(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), before);
    assert.equal((await stat(locations.stateJsonPath)).ino, beforeStat.ino);
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), [
      "held@mp",
      "holder@mp",
    ]);
    assert.deepStrictEqual(notifications, [
      { message: "Nothing to prune in user scope: no orphaned dependency installs were found." },
    ]);
  });
});

test("WISO-04: hands its working folder to the removal of each orphan", async () => {
  await withHermeticEnvironment("prune-owner-folder-", async ({ cwd }) => {
    // arrange
    await seedScope("project", cwd, {
      mp: { first: { provenance: "dependency" }, second: { provenance: "dependency" } },
    });
    const folders: string[] = [];
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      cascadeUnstagePlugin: (...args) => {
        folders.push(args[4]);
        return REAL_UNINSTALL_TRANSACTION.cascadeUnstagePlugin(...args);
      },
    };
    const { ctx } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(folders, [cwd, cwd]);
  });
});

test("a failed member keeps its dependent chain while an independent orphan commits", async () => {
  await withHermeticEnvironment("prune-owner-failed-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      alpha: {
        a: { provenance: "dependency", dependencies: ["b@beta"] },
        free: { provenance: "dependency" },
      },
      beta: { b: { provenance: "dependency" } },
    });
    const cause = new AgentsUnstageFailureError("Agents unstage refused: foreign content", [
      { generatedName: "a-agent", targetPath: "/agents/a-agent.md", reason: "missing marker" },
    ]);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      cascadeUnstagePlugin: (plugin, marketplace, target, record, commandCwd) =>
        plugin === "a"
          ? Promise.resolve({
              ok: false,
              dropped: {
                skills: [],
                commands: [],
                agents: [],
                hooks: [],
                mcpServers: [],
                workflows: [],
              },
              cause,
            })
          : REAL_UNINSTALL_TRANSACTION.cascadeUnstagePlugin(
              plugin,
              marketplace,
              target,
              record,
              commandCwd,
            ),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), [
      "a@alpha",
      "b@beta",
    ]);
    assert.deepStrictEqual(await filePresence(fixture.skills), {
      "a@alpha": true,
      "free@alpha": false,
      "b@beta": true,
    });
    assert.deepStrictEqual(await filePresence(fixture.data), {
      "a@alpha": true,
      "free@alpha": false,
      "b@beta": true,
    });
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● alpha [project]\n" +
          "  ⊘ a v1.0.0 (failed) {source mismatch}\n" +
          "    cause: Agents unstage refused: foreign content\n\n" +
          "● alpha [project]\n" +
          "  ○ free v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

for (const dryRun of [true, false] as const) {
  test(`${dryRun ? "preview" : "actual prune"} reports malformed state as a scoped failure`, async () => {
    await withHermeticEnvironment("prune-owner-malformed-state-", async ({ cwd }) => {
      // arrange
      const locations = locationsFor("project", cwd);
      await mkdir(locations.extensionRoot, { recursive: true });
      await writeFile(locations.stateJsonPath, "{");
      const { ctx, notifications } = makeCtx(cwd);

      // act
      await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project", dryRun });

      // assert
      assert.deepStrictEqual(await readFile(locations.stateJsonPath, "utf8"), "{");
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.match(notifications[0]?.message ?? "", /\(prune\) \[project\].*failed.*unreadable/s);
      assert.match(notifications[0]?.message ?? "", /state\.json.*not valid JSON/);
      assert.doesNotMatch(notifications[0]?.message ?? "", /\/reload|\/tmp\//);
    });
  });
}

test("actual prune reports a held lock without changing state", async () => {
  await withHermeticEnvironment("prune-owner-held-lock-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    await saveState(locations.extensionRoot, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {},
    });
    const stateBefore = await readFile(locations.stateJsonPath);
    const release = await lockfile.lock(locations.extensionRoot, {
      lockfilePath: locations.stateLockFile,
      realpath: false,
      retries: 0,
    });
    const { ctx, notifications } = makeCtx(cwd);

    try {
      // act
      await prune()({ ctx, run: runWithNothingLoaded(), cwd });

      // assert
      assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
      assert.equal(notifications.length, 1);
      assert.equal(notifications[0]?.severity, "error");
      assert.match(notifications[0]?.message ?? "", /\(prune\) \[user\].*failed.*lock held/s);
      assert.match(notifications[0]?.message ?? "", /operation is in progress/);
      // PRN-03: the held lock's absolute path, as every other command prints it.
      assert.ok(notifications[0]?.message.includes(`(${locations.stateLockFile})`));
      assert.doesNotMatch(notifications[0]?.message ?? "", /\/reload/);
    } finally {
      await release();
    }
  });
});

test("actual prune reports a non-Error transaction rejection", async () => {
  await withHermeticEnvironment("prune-owner-non-error-", async ({ cwd }) => {
    // arrange
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- The boundary can reject with a non-Error value.
      withLockedStateTransaction: () => Promise.reject(undefined),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [user]\n  ⊘ (prune) (failed) {unreadable}\n    cause: undefined",
        severity: "error",
      },
    ]);
  });
});

test("a failed state save retains a missing skill directory and restores state", async () => {
  await withHermeticEnvironment("prune-owner-save-failure-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const stateBefore = await readFile(locations.stateJsonPath);
    const skillBefore = await readFile(fixture.skills["orphan@mp"] ?? "");
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: () => Promise.reject(new Error("state save failed")),
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
    await assert.rejects(stat(path.dirname(fixture.skills["orphan@mp"] ?? "")), {
      code: "ENOENT",
    });
    assert.deepStrictEqual(
      await readFile(path.join(locations.extensionRoot, "prune-backup-ABC123", "0", "SKILL.md")),
      skillBefore,
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed\n" +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback requires manual directory restore at mp-orphan-skill.",
        severity: "error",
      },
    ]);
  });
});

test("a failed save without directory artifacts completes rollback", async () => {
  await withHermeticEnvironment("prune-owner-save-no-directory-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedRecord(
      "project",
      cwd,
      JSON.stringify({ name: "mp", plugins: [{ name: "orphan", source: "./orphan" }] }),
    );
    const originalState = await readFile(locations.stateJsonPath);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: () => Promise.reject(new Error("state save failed")),
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), originalState);
    assert.deepStrictEqual(
      (await readdir(locations.extensionRoot)).filter((name) => name.startsWith("prune-backup-")),
      [],
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {unreadable}\n    cause: state save failed",
        severity: "error",
      },
    ]);
  });
});

test("PRUNECFG-01 / NFR-3: a failed save restores both config layers byte for byte", async () => {
  await withHermeticEnvironment("prune-owner-save-config-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedOrphanLayers(cwd, {
      base: ORPHAN_DISABLED_LAYER,
      local: '{"plugins":{"orphan@mp":{"enabled":false}},"schemaVersion":1}\n',
    });
    const originalState = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(failingSave(() => Promise.resolve()))({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(
      {
        base: await readFile(locations.baseConfigJsonPath, "utf8"),
        local: await readFile(locations.localConfigJsonPath, "utf8"),
        state: await readFile(locations.stateJsonPath),
      },
      {
        base: ORPHAN_DISABLED_LAYER,
        local: '{"plugins":{"orphan@mp":{"enabled":false}},"schemaVersion":1}\n',
        state: originalState,
      },
    );
    assert.deepStrictEqual(
      (await readdir(locations.extensionRoot)).filter((name) => name.startsWith("prune-backup-")),
      [],
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {unreadable}\n    cause: state save failed",
        severity: "error",
      },
    ]);
  });
});

test("PRUNECFG-01: prune deletes the removed dependency's enabled: false entry from both layers", async () => {
  await withHermeticEnvironment("prune-owner-config-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedOrphanLayers(cwd, {
      base: '{"schemaVersion":1,"plugins":{"orphan@mp":{"enabled":false},"other@mp":{}}}\n',
      local: ORPHAN_DISABLED_LAYER,
    });
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project]\n  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n/reload to pick up changes",
      },
    ]);
    assert.deepStrictEqual(
      {
        base: await readFile(locations.baseConfigJsonPath, "utf8"),
        local: await readFile(locations.localConfigJsonPath, "utf8"),
      },
      {
        base: '{\n  "schemaVersion": 1,\n  "plugins": {\n    "other@mp": {}\n  }\n}\n',
        local: '{\n  "schemaVersion": 1,\n  "plugins": {}\n}\n',
      },
    );
    assert.deepStrictEqual(
      (await readdir(locations.extensionRoot)).filter((name) => name.startsWith("prune-backup-")),
      [],
    );
  });
});

test("PRUNECFG-01 / NFR-3: a config edit after the sweep's write survives a failed save, with its original in the recovery backup", async () => {
  await withHermeticEnvironment("prune-owner-save-config-edited-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedOrphanLayers(cwd, { base: ORPHAN_DISABLED_LAYER });
    const independent = '{"schemaVersion":1,"plugins":{"edited@mp":{}}}\n';
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(failingSave(() => writeFile(locations.baseConfigJsonPath, independent)))({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "project",
    });

    // assert
    const backupRoot = path.join(locations.extensionRoot, "prune-backup-ABC123");
    const manifest = JSON.parse(await readFile(path.join(backupRoot, "manifest.json"), "utf8")) as {
      entries: Array<{ phase: string; backup: string | null }>;
    };
    const configBackup = manifest.entries.find((entry) => entry.phase === "config")?.backup;
    assert.deepStrictEqual(
      {
        live: await readFile(locations.baseConfigJsonPath, "utf8"),
        backup: await readFile(path.join(backupRoot, configBackup ?? "missing"), "utf8"),
      },
      { live: independent, backup: ORPHAN_DISABLED_LAYER },
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed\n" +
          "    [config] (rollback failed)\n" +
          "      cause: Prune rollback found an occupied metadata path at claude-plugins.json.",
        severity: "error",
      },
    ]);
  });
});

test("PRUNECFG-01: an invalid config file refuses the prune before the orphan leaves disk", async () => {
  await withHermeticEnvironment("prune-owner-config-invalid-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedOrphanLayers(cwd, { local: "{ not json" });
    const originalState = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {unreadable}\n" +
          '    cause: Config file "claude-plugins.local.json" failed schema validation.',
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(
      {
        local: await readFile(locations.localConfigJsonPath, "utf8"),
        state: await readFile(locations.stateJsonPath),
        backups: (await readdir(locations.extensionRoot)).filter((name) =>
          name.startsWith("prune-backup-"),
        ),
      },
      { local: "{ not json", state: originalState, backups: [] },
    );
  });
});

test("a save that writes then rejects restores state and retains the skill backup", async () => {
  await withHermeticEnvironment("prune-owner-save-after-write-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const stateBefore = await readFile(locations.stateJsonPath);
    const skillBefore = await readFile(fixture.skills["orphan@mp"] ?? "");
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: async (root, state) => {
            await saveState(root, state);
            throw new Error("state save rejected after write");
          },
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
    await assert.rejects(stat(path.dirname(fixture.skills["orphan@mp"] ?? "")), {
      code: "ENOENT",
    });
    assert.deepStrictEqual(
      await readFile(path.join(locations.extensionRoot, "prune-backup-ABC123", "0", "SKILL.md")),
      skillBefore,
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save rejected after write\n" +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback requires manual directory restore at mp-orphan-skill.",
        severity: "error",
      },
    ]);
  });
});

test("a failed save removes newly created state and retains the skill backup", async () => {
  await withHermeticEnvironment("prune-owner-save-created-state-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const loaded = await loadState(locations.extensionRoot);
    const skillBefore = await readFile(fixture.skills["orphan@mp"] ?? "");
    await rm(locations.stateJsonPath);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          loadState: () => Promise.resolve(loaded),
          saveState: async (root, state) => {
            await saveState(root, state);
            throw new Error("state save rejected after create");
          },
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    await assert.rejects(stat(locations.stateJsonPath), { code: "ENOENT" });
    await assert.rejects(stat(locations.stateLockFile), { code: "ENOENT" });
    await assert.rejects(stat(path.dirname(fixture.skills["orphan@mp"] ?? "")), {
      code: "ENOENT",
    });
    assert.deepStrictEqual(
      await readFile(path.join(locations.extensionRoot, "prune-backup-ABC123", "0", "SKILL.md")),
      skillBefore,
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save rejected after create\n" +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback requires manual directory restore at mp-orphan-skill.",
        severity: "error",
      },
    ]);
  });
});

test("an occupied restore target reports rollback partial and retains the backup", async () => {
  await withHermeticEnvironment("prune-owner-restore-occupied-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const skill = fixture.skills["orphan@mp"] ?? "";
    const stateBefore = await readFile(locations.stateJsonPath);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: async () => {
            await mkdir(path.dirname(skill), { recursive: true });
            await writeFile(skill, "replacement\n");
            // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the transaction can reject with a non-Error value.
            await Promise.reject("state save failed");
          },
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
    assert.equal(await readFile(skill, "utf8"), "replacement\n");
    const manifest = JSON.parse(
      await readFile(
        path.join(locations.extensionRoot, "prune-backup-ABC123", "manifest.json"),
        "utf8",
      ),
    ) as { entries: Array<{ phase: string; root: string; target: string; backup: string | null }> };
    assert.deepStrictEqual(
      manifest.entries.filter((entry) => entry.phase === "skills"),
      [
        {
          phase: "skills",
          root: path.join("pi-claude-marketplace", "resources", "skills"),
          target: "mp-orphan-skill",
          backup: "0",
        },
      ],
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed\n" +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback found an occupied artifact at mp-orphan-skill.",
        severity: "error",
      },
    ]);
  });
});

test("a missing skill directory reports manual recovery and restores state", async () => {
  await withHermeticEnvironment("prune-owner-restore-directory-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const skill = fixture.skills["orphan@mp"] ?? "";
    const originalSkill = await readFile(skill);
    const originalState = await readFile(locations.stateJsonPath);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: () => Promise.reject(new Error("state save failed")),
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    await assert.rejects(stat(path.dirname(skill)), { code: "ENOENT" });
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), originalState);
    const backupRoot = path.join(locations.extensionRoot, "prune-backup-ABC123");
    const manifest = JSON.parse(await readFile(path.join(backupRoot, "manifest.json"), "utf8")) as {
      entries: Array<{ phase: string; root: string; target: string; backup: string | null }>;
    };
    assert.deepStrictEqual(
      manifest.entries.filter(({ phase }) => phase === "skills"),
      [
        {
          phase: "skills",
          root: path.join("pi-claude-marketplace", "resources", "skills"),
          target: "mp-orphan-skill",
          backup: "0",
        },
      ],
    );
    assert.deepStrictEqual(await readFile(path.join(backupRoot, "0", "SKILL.md")), originalSkill);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed\n" +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback requires manual directory restore at mp-orphan-skill.",
        severity: "error",
      },
    ]);
  });
});

test("a concurrent MCP edit survives failed save with its original in recovery backup", async () => {
  await withHermeticEnvironment("prune-owner-mcp-collision-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const originalMcp = Buffer.from('{ "mcpServers": { "original": 1 } }\n');
    const currentMcp = Buffer.from('{ "mcpServers": { "original": 1, "independent": 2 } }\n');
    await writeFile(locations.mcpAdapterJsonPath, originalMcp);
    const stateBefore = await readFile(locations.stateJsonPath);
    const skillBefore = await readFile(fixture.skills["orphan@mp"] ?? "");
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: async () => {
            await writeFile(locations.mcpAdapterJsonPath, currentMcp);
            throw new Error("state save failed");
          },
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.mcpAdapterJsonPath), currentMcp);
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), stateBefore);
    await assert.rejects(stat(path.dirname(fixture.skills["orphan@mp"] ?? "")), {
      code: "ENOENT",
    });
    await assert.rejects(stat(locations.stateLockFile), { code: "ENOENT" });
    const manifest = JSON.parse(
      await readFile(
        path.join(locations.extensionRoot, "prune-backup-ABC123", "manifest.json"),
        "utf8",
      ),
    ) as { entries: Array<{ phase: string; root: string; target: string; backup: string | null }> };
    assert.deepStrictEqual(
      manifest.entries.filter((entry) => entry.phase === "mcp adapter"),
      [{ phase: "mcp adapter", root: ".", target: "mcp-adapter.json", backup: "3" }],
    );
    assert.deepStrictEqual(
      await readFile(path.join(locations.extensionRoot, "prune-backup-ABC123", "3")),
      originalMcp,
    );
    assert.deepStrictEqual(
      await readFile(path.join(locations.extensionRoot, "prune-backup-ABC123", "0", "SKILL.md")),
      skillBefore,
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          "    cause: Prune rollback was incomplete. Inspect prune-backup-ABC123/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed\n" +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback requires manual directory restore at mp-orphan-skill.\n" +
          "    [mcp adapter] (rollback failed)\n" +
          "      cause: Prune rollback found an occupied metadata path at mcp-adapter.json.",
        severity: "error",
      },
    ]);
  });
});

test("an MCP edit after a cascade with no MCP resources survives failed persistence", async () => {
  await withHermeticEnvironment("prune-owner-mcp-after-cascade-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedScope("project", cwd, { mp: { orphan: { provenance: "dependency" } } });
    const original = Buffer.from('{ "mcpServers": { "original": 1 } }\n');
    const independent = Buffer.from('{ "mcpServers": { "original": 1, "independent": 2 } }\n');
    await writeFile(locations.mcpAdapterJsonPath, original);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      cascadeUnstagePlugin: async (...args) => {
        const outcome = await REAL_UNINSTALL_TRANSACTION.cascadeUnstagePlugin(...args);
        await writeFile(locations.mcpAdapterJsonPath, independent);
        return outcome;
      },
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: () => Promise.reject(new Error("state save failed")),
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(await readFile(locations.mcpAdapterJsonPath), independent);
    assert.match(notifications[0]?.message ?? "", /\{rollback partial\}/);
    assert.match(notifications[0]?.message ?? "", /\[mcp adapter\] \(rollback failed\)/);
    const manifest = JSON.parse(
      await readFile(
        path.join(locations.extensionRoot, "prune-backup-ABC123", "manifest.json"),
        "utf8",
      ),
    ) as { entries: Array<{ phase: string; backup: string | null }> };
    const entry = manifest.entries.find(({ phase }) => phase === "mcp adapter");
    assert.ok(entry?.backup);
    assert.deepStrictEqual(
      await readFile(path.join(locations.extensionRoot, "prune-backup-ABC123", entry.backup)),
      original,
    );
  });
});

test("rollback details survive a simultaneous lock-release failure", async (t) => {
  await withHermeticEnvironment("prune-owner-rollback-release-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedScope("project", cwd, { mp: { orphan: { provenance: "dependency" } } });
    await writeFile(locations.mcpAdapterJsonPath, '{ "mcpServers": { "original": 1 } }\n');
    const originalLock = lockfile.lock;
    t.mock.method(lockfile, "lock", async (...args: Parameters<typeof lockfile.lock>) => {
      const release = await originalLock(...args);
      return async (): Promise<void> => {
        await release();
        throw new Error("lock release failed");
      };
    });
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: async () => {
            await writeFile(
              locations.mcpAdapterJsonPath,
              '{ "mcpServers": { "original": 1, "independent": 2 } }\n',
            );
            throw new Error("state save failed");
          },
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    const message = notifications[0]?.message ?? "";
    assert.equal(notifications[0]?.severity, "error");
    assert.match(message, /\{rollback partial\}/);
    assert.match(message, /\[mcp adapter\] \(rollback failed\)/);
    assert.match(message, /Inspect prune-backup-ABC123\/manifest\.json/);
    assert.match(message, /state save failed/);
    assert.match(message, /lock release also failed: lock release failed/);
    assert.doesNotMatch(message, /\/tmp\//);
    assert.equal(
      await readFile(locations.mcpAdapterJsonPath, "utf8"),
      '{ "mcpServers": { "original": 1, "independent": 2 } }\n',
    );
  });
});

test("a lock-release rejection reports committed removal and completes cleanup", async () => {
  await withHermeticEnvironment("prune-owner-release-after-save-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run).then(() =>
          Promise.reject(new Error("lock release failed after save")),
        ),
    };
    const routes: string[] = [];
    const pruneWithRoutes = createPrunePlugin(
      transaction,
      {
        removePluginConfigFromCache: (targetScope, marketplace, plugin) => {
          routes.push(`${targetScope}:${marketplace}:${plugin}`);
        },
        rebuildRoutingTables: () => {
          routes.push("rebuilt");
        },
      },
      createCompletionCache(),
      restoreOps,
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await pruneWithRoutes({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), []);
    await assert.rejects(stat(fixture.skills["orphan@mp"] ?? ""), { code: "ENOENT" });
    await assert.rejects(stat(fixture.data["orphan@mp"] ?? ""), { code: "ENOENT" });
    assert.deepStrictEqual(routes, ["project:mp:orphan", "rebuilt"]);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project]\n" +
          "  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "/reload to pick up changes",
      },
      {
        message:
          "Prune committed; finalization needs attention.\n\n" +
          "Prune committed in project scope.\n" +
          "  cause: lock release failed after save\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

test("an undefined release rejection still reports the committed scope", async () => {
  await withHermeticEnvironment("prune-owner-release-undefined-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run).then(() => {
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- Model a foreign promise that rejects without an Error.
          return Promise.reject(undefined);
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), []);
    await assert.rejects(stat(fixture.data["orphan@mp"] ?? ""), { code: "ENOENT" });
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project]\n" +
          "  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "/reload to pick up changes",
      },
      {
        message:
          "Prune committed; finalization needs attention.\n\n" +
          "Prune committed in project scope.\n" +
          "  cause: undefined\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

test("post-commit cleanup failure reports committed members and continues cleanup", async () => {
  await withHermeticEnvironment("prune-owner-cleanup-after-save-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: {
        a: { provenance: "dependency" },
        b: { provenance: "dependency" },
      },
    });
    const cleaned: string[] = [];
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      runPostCommitCleanup: async (args) => {
        cleaned.push(args.plugin);
        if (args.plugin === "a") {
          throw new Error("first cleanup failed");
        }

        await REAL_UNINSTALL_TRANSACTION.runPostCommitCleanup(args);
      },
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(cleaned, ["a", "b"]);
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), []);
    assert.equal(await readFile(fixture.data["a@mp"] ?? "", "utf8"), "data\n");
    await assert.rejects(stat(fixture.data["b@mp"] ?? ""), { code: "ENOENT" });
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project]\n" +
          "  ○ a v1.0.0 (uninstalled) {dependency pruned}\n" +
          "    cause: first cleanup failed\n\n" +
          "● mp [project]\n" +
          "  ○ b v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

test("cleanup failure on the second member warns only that member and keeps its data", async () => {
  await withHermeticEnvironment("prune-owner-second-cleanup-after-save-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: {
        a: { provenance: "dependency" },
        b: { provenance: "dependency" },
      },
    });
    const cleaned: string[] = [];
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      runPostCommitCleanup: async (args) => {
        cleaned.push(args.plugin);
        if (args.plugin === "b") {
          throw new Error("second cleanup failed");
        }

        await REAL_UNINSTALL_TRANSACTION.runPostCommitCleanup(args);
      },
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(cleaned, ["a", "b"]);
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), []);
    await assert.rejects(stat(fixture.data["a@mp"] ?? ""), { code: "ENOENT" });
    assert.equal(await readFile(fixture.data["b@mp"] ?? "", "utf8"), "data\n");
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project]\n" +
          "  ○ a v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "● mp [project]\n" +
          "  ○ b v1.0.0 (uninstalled) {dependency pruned}\n" +
          "    cause: second cleanup failed\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

test("lock-release and second-member cleanup failures keep separate causes", async () => {
  await withHermeticEnvironment("prune-owner-release-second-cleanup-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: {
        a: { provenance: "dependency" },
        b: { provenance: "dependency" },
      },
    });
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run).then(() =>
          Promise.reject(new Error("lock release failed after save")),
        ),
      runPostCommitCleanup: async (args) => {
        if (args.plugin === "b") {
          throw new Error("second cleanup failed");
        }

        await REAL_UNINSTALL_TRANSACTION.runPostCommitCleanup(args);
      },
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), []);
    await assert.rejects(stat(fixture.data["a@mp"] ?? ""), { code: "ENOENT" });
    assert.equal(await readFile(fixture.data["b@mp"] ?? "", "utf8"), "data\n");
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project]\n" +
          "  ○ a v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "● mp [project]\n" +
          "  ○ b v1.0.0 (uninstalled) {dependency pruned}\n" +
          "    cause: second cleanup failed\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
      {
        message:
          "Prune committed; finalization needs attention.\n\n" +
          "Prune committed in project scope.\n" +
          "  cause: lock release failed after save\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

test("a post-save failure preserves the original cause when every member failed", async () => {
  await withHermeticEnvironment("prune-owner-release-all-failed-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const fixture = await seedScope("project", cwd, {
      mp: { orphan: { provenance: "dependency" } },
    });
    const cause = new AgentsUnstageFailureError("agent content changed", [
      { generatedName: "orphan-agent", targetPath: "/agents/orphan.md", reason: "missing marker" },
    ]);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      cascadeUnstagePlugin: () =>
        Promise.resolve({
          ok: false,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
          cause,
        }),
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run).then(() =>
          Promise.reject(new Error("release failed after save")),
        ),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(installedKeys(await loadState(locations.extensionRoot)), ["orphan@mp"]);
    assert.equal(
      await readFile(fixture.skills["orphan@mp"] ?? "", "utf8"),
      "---\nname: mp-orphan-skill\n---\nbody\n",
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project]\n" +
          "  ⊘ orphan v1.0.0 (failed) {source mismatch}\n" +
          "    cause: agent content changed",
        severity: "warning",
      },
      {
        message:
          "Prune committed; finalization needs attention.\n\n" +
          "Prune committed in project scope.\n" +
          "  cause: release failed after save\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});

// AFILE-04: a committed sweep that rewrote a commented MCP config file shows
// the comments-removed notice after its rows.

const COMMENTED_ORPHAN_ADAPTER =
  '// user note\n{"mcpServers":{"orphan-server":{"command":"orphan","_piClaudeMarketplace":{"plugin":"orphan","marketplace":"mp"}}}}\n';

test("AFILE-04: prune over a commented mcp-adapter.json shows the comments-removed notice after its rows", async () => {
  await withHermeticEnvironment("prune-owner-afile04-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedScope("project", cwd, { mp: { orphan: { provenance: "dependency" } } });
    await writeFile(locations.mcpAdapterJsonPath, COMMENTED_ORPHAN_ADAPTER);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project]\n  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n/reload to pick up changes",
      },
      {
        message:
          "MCP config comments removed.\n\n" +
          "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
        severity: "warning",
      },
    ]);
    assert.strictEqual(
      await readFile(locations.mcpAdapterJsonPath, "utf8"),
      '{\n  "mcpServers": {}\n}\n',
    );
  });
});

test("AFILE-04: a dry-run prune sends no notice", async () => {
  await withHermeticEnvironment("prune-owner-afile04-preview-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedScope("project", cwd, { mp: { orphan: { provenance: "dependency" } } });
    await writeFile(locations.mcpAdapterJsonPath, COMMENTED_ORPHAN_ADAPTER);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project", dryRun: true });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [project]\n  ○ orphan v1.0.0 (will uninstall) {dependency pruned}" },
    ]);
    assert.strictEqual(
      await readFile(locations.mcpAdapterJsonPath, "utf8"),
      COMMENTED_ORPHAN_ADAPTER,
    );
  });
});

test("AFILE-04: a rolled-back prune restores the commented original, keeps it in its backup, and sends no notice", async () => {
  await withHermeticEnvironment("prune-owner-afile04-rollback-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedScope("project", cwd, { mp: { orphan: { provenance: "dependency" } } });
    await writeFile(locations.mcpAdapterJsonPath, COMMENTED_ORPHAN_ADAPTER);
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      withLockedStateTransaction: (target, run) =>
        withLockedStateTransaction(target, run, {
          saveState: () => Promise.reject(new Error("state save failed")),
        }),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    const [backupName] = (await readdir(locations.extensionRoot)).filter((name) =>
      name.startsWith("prune-backup-"),
    );
    assert.ok(backupName);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {rollback partial}\n" +
          `    cause: Prune rollback was incomplete. Inspect ${backupName}/manifest.json under this scope's pi-claude-marketplace directory before retrying. -> state save failed\n` +
          "    [skills] (rollback failed)\n" +
          "      cause: Prune rollback requires manual directory restore at mp-orphan-skill.",
        severity: "error",
      },
    ]);
    assert.strictEqual(
      await readFile(locations.mcpAdapterJsonPath, "utf8"),
      COMMENTED_ORPHAN_ADAPTER,
    );
    const manifest = JSON.parse(
      await readFile(path.join(locations.extensionRoot, backupName, "manifest.json"), "utf8"),
    ) as { entries: Array<{ phase: string; backup: string | null }> };
    const entry = manifest.entries.find(({ phase }) => phase === "mcp adapter");
    assert.ok(entry?.backup);
    assert.strictEqual(
      await readFile(path.join(locations.extensionRoot, backupName, entry.backup), "utf8"),
      COMMENTED_ORPHAN_ADAPTER,
    );
  });
});

/**
 * Seeds dependency orphan `orphan@mp` at project scope whose only recorded
 * resource is MCP server `orphan-server`, with `adapter` as the project
 * mcp-adapter.json bytes.
 */
async function seedMcpOrphan(cwd: string, adapter: string | Buffer): Promise<ScopedLocations> {
  const locations = locationsFor("project", cwd);
  const fixture = await seedScope("project", cwd, {
    mp: { orphan: { provenance: "dependency" } },
  });
  await rm(path.dirname(fixture.skills["orphan@mp"] ?? ""), { recursive: true });
  const seeded = await loadState(locations.extensionRoot);
  const marketplace = seeded.marketplaces["mp"];
  const orphan = marketplace?.plugins["orphan"];
  assert.ok(marketplace && orphan);
  await saveState(locations.extensionRoot, {
    ...seeded,
    marketplaces: {
      mp: {
        ...marketplace,
        plugins: {
          orphan: {
            ...orphan,
            resources: { ...orphan.resources, skills: [], mcpServers: ["orphan-server"] },
          },
        },
      },
    },
  });
  await writeFile(locations.mcpAdapterJsonPath, adapter);
  return locations;
}

/** The real uninstall transaction with its state save refused. */
const REFUSED_SAVE_TRANSACTION: UninstallTransaction = {
  ...REAL_UNINSTALL_TRANSACTION,
  withLockedStateTransaction: (target, run) =>
    withLockedStateTransaction(target, run, {
      saveState: () => Promise.reject(new Error("state save failed")),
    }),
};

test("NFR-3: a rolled-back prune restores its own mcp-adapter.json rewrite byte-for-byte", async () => {
  await withHermeticEnvironment("prune-owner-mcp-own-write-", async ({ cwd }) => {
    // arrange
    const originalAdapter = Buffer.from(
      '// user note\n{"mcpServers":{"orphan-server":{"command":"orphan","_piClaudeMarketplace":{"plugin":"orphan","marketplace":"mp"}},"user-server":{"command":"user"}}}\n',
    );
    const locations = await seedMcpOrphan(cwd, originalAdapter);
    const originalState = await readFile(locations.stateJsonPath);
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(REFUSED_SAVE_TRANSACTION)({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(
      {
        adapter: await readFile(locations.mcpAdapterJsonPath),
        state: await readFile(locations.stateJsonPath),
        backups: (await readdir(locations.extensionRoot)).filter((name) =>
          name.startsWith("prune-backup-"),
        ),
        recordedServers: (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
          "orphan"
        ]?.resources.mcpServers,
      },
      {
        adapter: originalAdapter,
        state: originalState,
        backups: [],
        recordedServers: ["orphan-server"],
      },
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {unreadable}\n" +
          "    cause: state save failed",
        severity: "error",
      },
    ]);
  });
});

// NFR-3 / AFILE-01: an orphan entry that keeps a user override.
const KEPT_OVERRIDE_ORPHAN_SERVER = {
  command: "orphan",
  disabled: true,
  _piClaudeMarketplace: {
    plugin: "orphan",
    marketplace: "mp",
    keptOverride: { disabled: true, env: { STUB_TOKEN: "stub-secret" } },
  },
};

/** Serializes `config` in the two-space form the writer produces. */
function writerBytes(config: object): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

test("NFR-3: a rolled-back prune restores the plugin entry that keeps a user override byte-for-byte", async () => {
  await withHermeticEnvironment("prune-owner-mcp-kept-override-", async ({ cwd }) => {
    // arrange
    const originalAdapter = writerBytes({
      mcpServers: {
        "orphan-server": KEPT_OVERRIDE_ORPHAN_SERVER,
        "user-server": { command: "user" },
      },
    });
    const locations = await seedMcpOrphan(cwd, originalAdapter);
    const originalState = await readFile(locations.stateJsonPath, "utf8");
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(REFUSED_SAVE_TRANSACTION)({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(
      {
        adapter: await readFile(locations.mcpAdapterJsonPath, "utf8"),
        state: await readFile(locations.stateJsonPath, "utf8"),
        backups: (await readdir(locations.extensionRoot)).filter((name) =>
          name.startsWith("prune-backup-"),
        ),
        recordedServers: (await loadState(locations.extensionRoot)).marketplaces["mp"]?.plugins[
          "orphan"
        ]?.resources.mcpServers,
      },
      {
        adapter: originalAdapter,
        state: originalState,
        backups: [],
        recordedServers: ["orphan-server"],
      },
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● (prune) [project]\n  ⊘ (prune) (failed) {unreadable}\n" +
          "    cause: state save failed",
        severity: "error",
      },
    ]);
  });
});

test("AFILE-01: a committed prune writes the pruned plugin's kept override back", async () => {
  await withHermeticEnvironment("prune-owner-mcp-kept-commit-", async ({ cwd }) => {
    // arrange
    const locations = await seedMcpOrphan(
      cwd,
      writerBytes({ mcpServers: { "orphan-server": KEPT_OVERRIDE_ORPHAN_SERVER } }),
    );
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune()({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(
      {
        adapter: await readFile(locations.mcpAdapterJsonPath, "utf8"),
        notifications,
      },
      {
        adapter: `{
  "mcpServers": {
    "orphan-server": {
      "disabled": true,
      "env": {
        "STUB_TOKEN": "stub-secret"
      }
    }
  }
}
`,
        notifications: [
          {
            message:
              "● mp [project]\n  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n/reload to pick up changes",
          },
        ],
      },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// D-PO4-06: the saved options of the pruned dependencies.
// ─────────────────────────────────────────────────────────────────────────────

/** The real transaction, whose deletion notes each request and answers with `answer`. */
function answeringDeletion(
  requests: OptionDeleteRequest[],
  answer: OptionDeleteOutcome = { scope: "project", deleted: [] },
): UninstallTransaction {
  return {
    ...REAL_UNINSTALL_TRANSACTION,
    deleteSavedOptions: (request) => {
      requests.push(request);
      return Promise.resolve(answer);
    },
  };
}

/** A removal that fails for the plugin `failing` and drops nothing of it. */
function failingRemovalOf(failing: string): UninstallTransaction["cascadeUnstagePlugin"] {
  return (plugin, ...args) =>
    plugin === failing
      ? Promise.resolve({
          ok: false,
          dropped: {
            skills: [],
            commands: [],
            agents: [],
            hooks: [],
            mcpServers: [],
            workflows: [],
          },
          cause: new Error("the plugin is busy"),
        })
      : REAL_UNINSTALL_TRANSACTION.cascadeUnstagePlugin(plugin, ...args);
}

test("D-PO4-06: the deletion runs once for the removed members after the cleanups, with the lock released", async () => {
  await withHermeticEnvironment("prune-options-order-", async ({ cwd }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await seedScope("project", cwd, {
      mp: {
        a: { provenance: "dependency" },
        b: { provenance: "dependency" },
        stuck: { provenance: "dependency" },
      },
    });
    const steps: unknown[] = [];
    const transaction: UninstallTransaction = {
      ...REAL_UNINSTALL_TRANSACTION,
      cascadeUnstagePlugin: failingRemovalOf("stuck"),
      runPostCommitCleanup: ({ plugin }) => {
        steps.push(`cleanup of ${plugin}`);
        return Promise.resolve();
      },
      deleteSavedOptions: async (request) => {
        const locked = await lockfile.check(locations.extensionRoot, {
          lockfilePath: locations.stateLockFile,
          realpath: false,
        });
        const installed = installedKeys(await loadState(locations.extensionRoot));
        steps.push({ request, locked, installed });
        return { scope: "project", deleted: ["a@mp"] };
      },
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(steps, [
      "cleanup of a",
      "cleanup of b",
      {
        request: { cwd, scope: "project", pluginIds: ["a@mp", "b@mp"] },
        locked: false,
        installed: ["stuck@mp"],
      },
    ]);
    assert.strictEqual(notifications.length, 1);
    assert.match(
      notifications[0]?.message ?? "",
      /\n\nDeleted the saved options of a@mp\. If another project uses a@mp, save its options there again with \/claude:plugin configure a@mp KEY=VALUE\.\n/,
    );
  });
});

for (const { title, seed, dryRun, overrides } of [
  {
    title: "a preview",
    seed: { orphan: { provenance: "dependency" } },
    dryRun: true,
    overrides: {},
  },
  {
    title: "a prune with nothing to remove",
    seed: { kept: { provenance: "explicit" } },
    dryRun: false,
    overrides: {},
  },
  {
    title: "a prune that a state it cannot save rolls back",
    seed: { orphan: { provenance: "dependency" } },
    dryRun: false,
    overrides: {
      withLockedStateTransaction: failingSave(() => Promise.resolve()).withLockedStateTransaction,
    },
  },
  {
    title: "a prune whose every removal fails",
    seed: { orphan: { provenance: "dependency" } },
    dryRun: false,
    overrides: { cascadeUnstagePlugin: failingRemovalOf("orphan") },
  },
] satisfies readonly {
  readonly title: string;
  readonly seed: Readonly<Record<string, Seed>>;
  readonly dryRun: boolean;
  readonly overrides: Partial<UninstallTransaction>;
}[]) {
  test(`D-PO4-06: ${title} deletes no saved options`, async () => {
    await withHermeticEnvironment("prune-options-kept-", async ({ cwd }) => {
      // arrange
      const locations = locationsFor("project", cwd);
      await seedScope("project", cwd, { mp: seed });
      const requests: OptionDeleteRequest[] = [];
      const { ctx } = makeCtx(cwd);
      const run = runWithNothingLoaded();

      // act
      await prune({ ...answeringDeletion(requests), ...overrides })({
        ctx,
        run,
        cwd,
        scope: "project",
        dryRun,
      });

      // assert
      assert.deepStrictEqual(requests, []);
      assert.deepStrictEqual(
        installedKeys(await loadState(locations.extensionRoot)),
        Object.keys(seed).map((plugin) => `${plugin}@mp`),
      );
    });
  });
}

test("D-PO4-06: a prune that an unreadable declarer stops deletes no saved options", async () => {
  await withHermeticEnvironment("prune-options-refused-", async ({ cwd }) => {
    // arrange
    await seedRecord("project", cwd, "{");
    const requests: OptionDeleteRequest[] = [];
    const { ctx } = makeCtx(cwd);
    const run = runWithNothingLoaded();

    // act
    await prune(answeringDeletion(requests))({ ctx, run, cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(requests, []);
  });
});

test("D-PO4-06: each member's row says why its saved options are still there, beside its cleanup failure", async () => {
  await withHermeticEnvironment("prune-options-reasons-", async ({ cwd }) => {
    // arrange
    await seedScope("project", cwd, {
      mp: {
        a: { provenance: "dependency" },
        b: { provenance: "dependency" },
        c: { provenance: "dependency" },
      },
    });
    const transaction: UninstallTransaction = {
      ...answeringDeletion([], {
        scope: "project",
        deleted: [],
        undecided: { pluginIds: ["a@mp"], scope: "user", file: "state.json", stores: ["options"] },
        failed: [{ store: "options", pluginIds: ["b@mp"], reason: "lock held" }],
      }),
      runPostCommitCleanup: ({ plugin }) =>
        plugin === "b" ? Promise.reject(new Error("the cleanup failed")) : Promise.resolve(),
    };
    const { ctx, notifications } = makeCtx(cwd);

    // act
    await prune(transaction)({ ctx, run: runWithNothingLoaded(), cwd, scope: "project" });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "Some plugin operations need attention.\n\n" +
          "● mp [project]\n" +
          "  ○ a v1.0.0 (uninstalled) {dependency pruned, unreadable}\n\n" +
          "● mp [project]\n" +
          "  ○ b v1.0.0 (uninstalled) {dependency pruned, lock held}\n" +
          "    cause: the cleanup failed\n\n" +
          "● mp [project]\n" +
          "  ○ c v1.0.0 (uninstalled) {dependency pruned}\n\n" +
          "The saved options of a@mp were kept, because state.json of the user scope cannot be " +
          "read, so it is not known whether a@mp is still installed there. To delete them, " +
          'remove the entry "a@mp" under "pluginConfigs" in the user\'s claude-plugins.json.\n' +
          "Saved options for b@mp may not have been deleted. To remove them, make sure that the " +
          "user's claude-plugins.json is valid and writable, and then delete the entry " +
          '"b@mp" under "pluginConfigs".\n\n' +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
  });
});
