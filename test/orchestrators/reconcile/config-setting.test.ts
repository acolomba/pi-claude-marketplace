// Owner suite for orchestrators/reconcile/config-setting.ts.
//
// Each case shapes the config files and the state of a case-owned hermetic
// tree, runs the locked write, and states what it returned, what it left on
// disk, and which notification a refusal sends.

import assert from "node:assert/strict";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import lockfile from "proper-lockfile";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  loadConfigFiles,
  notifyFileFailure,
  notifyInvalidFiles,
  notifyWriteRefusal,
  writeConfigUnderLock,
  writeFailureReason,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  StateLockCompromisedError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { ConfigWriteRefusal } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { TestContext } from "node:test";

interface ConfigTree {
  readonly cwd: string;
  readonly project: ScopedLocations;
  readonly user: ScopedLocations;
}

async function createTree(t: TestContext, label: string): Promise<ConfigTree> {
  const { cwd } = await createHermeticEnvironment(t, `config-setting-${label}-`);
  return { cwd, project: locationsFor("project", cwd), user: locationsFor("user", cwd) };
}

async function writeUnder(filePath: string, bytes: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, "utf8");
}

/** Records the path marketplace `mp`, with no plugin, in the project scope. */
async function seedProjectMarketplace(tree: ConfigTree): Promise<string> {
  const marketplaceRoot = path.join(tree.cwd, "mp-src");
  await mkdir(tree.project.extensionRoot, { recursive: true });
  await saveState(tree.project.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource(marketplaceRoot),
        addedFromCwd: tree.cwd,
        manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
        marketplaceRoot,
        plugins: {},
        lastSuccessfulManifest: JSON.stringify({ name: "mp", plugins: [] }),
      },
    },
  });
  return marketplaceRoot;
}

/** A write that must not run. */
function unexpectedWrite(): Promise<never> {
  return assert.fail("the write ran");
}

/** Runs a write into the base config of `loc` that must not run, and says why it did not. */
async function refusedBaseWrite(cwd: string, loc: ScopedLocations): Promise<ConfigWriteRefusal> {
  const outcome = await writeConfigUnderLock(
    { cwd, loc, filePath: loc.baseConfigJsonPath },
    unexpectedWrite,
  );
  assert.ok(outcome.kind !== "written");
  return outcome;
}

describe("loadConfigFiles", () => {
  test("lists the four config files, most specific first", async (t) => {
    // arrange
    const tree = await createTree(t, "files");
    await writeUnder(tree.user.baseConfigJsonPath, JSON.stringify({ autoapply: true }));

    // act
    const files = await loadConfigFiles(tree.cwd);

    // assert
    assert.deepStrictEqual(files, [
      {
        scope: "project",
        layer: "local",
        filePath: tree.project.localConfigJsonPath,
        result: { status: "absent" },
      },
      {
        scope: "project",
        layer: "base",
        filePath: tree.project.baseConfigJsonPath,
        result: { status: "absent" },
      },
      {
        scope: "user",
        layer: "local",
        filePath: tree.user.localConfigJsonPath,
        result: { status: "absent" },
      },
      {
        scope: "user",
        layer: "base",
        filePath: tree.user.baseConfigJsonPath,
        result: {
          status: "valid",
          filePath: tree.user.baseConfigJsonPath,
          config: { autoapply: true },
        },
      },
    ]);
  });
});

describe("writeConfigUnderLock", () => {
  for (const clearAutoapply of [true, false]) {
    test(
      (clearAutoapply ? "Inherit" : "Configure") + " gets the Base edit seen by the guard",
      async (t) => {
        // arrange
        const { cwd, user: loc } = await createTree(t, "base-edit");
        const filePath = loc.baseConfigJsonPath;
        await writeUnder(filePath, '{"autoapply":true}');
        const edited = { autoapply: true, future: "keep", plugins: { "app@tools": {} } };

        // act
        const outcome = await writeConfigUnderLock(
          { cwd, loc, filePath, clearAutoapply },
          (current) => Promise.resolve(current),
          async (root) => {
            await writeFile(filePath, JSON.stringify(edited));
            return loadState(root);
          },
        );

        // assert
        assert.deepStrictEqual(outcome, { kind: "written", written: edited });
      },
    );
  }

  for (const layer of ["base", "local"] as const) {
    test("rejects a newly invalid " + layer + " file before writing Base", async (t) => {
      // arrange
      const { cwd, project: loc } = await createTree(t, "invalid-edit");
      const filePath = loc.baseConfigJsonPath;
      await writeUnder(filePath, '{"autoapply":true}');

      // act
      const outcome = await writeConfigUnderLock(
        { cwd, loc, filePath, clearAutoapply: true },
        unexpectedWrite,
        async (root) => {
          await writeFile(layer === "base" ? filePath : loc.localConfigJsonPath, "{");
          return loadState(root);
        },
      );

      // assert
      assert.equal(outcome.kind, "invalid");
      assert.deepStrictEqual(
        outcome.files.filter((file) => file.result.status === "invalid").map((file) => file.layer),
        [layer],
      );
    });
  }

  test("rejects a target outside the locked scope", async (t) => {
    // arrange
    const tree = await createTree(t, "wrong-scope");

    // act & assert
    await assert.rejects(
      writeConfigUnderLock(
        { cwd: tree.cwd, loc: tree.project, filePath: tree.user.localConfigJsonPath },
        unexpectedWrite,
      ),
      new Error("The target is not a config file of the locked scope."),
    );
  });

  test("allows a clear when the missing base file protects a recorded marketplace", async (t) => {
    // arrange
    const tree = await createTree(t, "clear-missing");
    await seedProjectMarketplace(tree);
    const filePath = tree.project.baseConfigJsonPath;
    const stateBytes = await readFile(tree.project.stateJsonPath, "utf8");

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.project, filePath, clearAutoapply: true },
      (current) => Promise.resolve(current),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "written", written: {} });
    await assert.rejects(access(filePath), { code: "ENOENT" });
    await assert.rejects(access(tree.project.localConfigJsonPath), { code: "ENOENT" });
    assert.strictEqual(await readFile(tree.project.stateJsonPath, "utf8"), stateBytes);
  });

  test("refuses a clear of an absent setting when another scope has an invalid file", async (t) => {
    // arrange
    const tree = await createTree(t, "clear-invalid");
    const filePath = tree.project.localConfigJsonPath;
    await writeUnder(tree.user.baseConfigJsonPath, "{");

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.project, filePath, clearAutoapply: true },
      unexpectedWrite,
    );

    // assert
    assert.strictEqual(outcome.kind, "invalid");
    await assert.rejects(access(filePath), { code: "ENOENT" });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), "{");
  });

  test("a clear sees the setting and other edits made while it waits for the lock", async (t) => {
    // arrange
    const tree = await createTree(t, "clear-edited");
    const filePath = tree.project.baseConfigJsonPath;
    await writeUnder(filePath, '{"future":"old"}');
    const edited = '{"autoapply":false,"future":"new"}';
    const takeLock = lockfile.lock;
    t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
      await writeFile(filePath, edited);
      return takeLock(...args);
    });

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.project, filePath, clearAutoapply: true },
      (current) => Promise.resolve(current),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "written",
      written: { autoapply: false, future: "new" },
    });
    assert.strictEqual(await readFile(filePath, "utf8"), edited);
  });

  test("gives the write the current content of the target file and returns its answer", async (t) => {
    // arrange
    const tree = await createTree(t, "current");
    await writeUnder(tree.user.baseConfigJsonPath, JSON.stringify({ autoapply: false, extra: 1 }));

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.user, filePath: tree.user.baseConfigJsonPath },
      (current) => Promise.resolve({ current }),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "written",
      written: { current: { autoapply: false, extra: 1 } },
    });
  });

  test("runs the write while the lock of the target's scope is held", async (t) => {
    // arrange
    const tree = await createTree(t, "holds-lock");

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.user, filePath: tree.user.baseConfigJsonPath },
      () => lockfile.check(tree.user.extensionRoot, { lockfilePath: tree.user.stateLockFile }),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "written", written: true });
    const heldAfterwards = await lockfile.check(tree.user.extensionRoot, {
      lockfilePath: tree.user.stateLockFile,
    });
    assert.strictEqual(heldAfterwards, false);
  });

  test("D-NBC-06: gives the write an empty config for an absent base file when the local config declares every record", async (t) => {
    // arrange
    const tree = await createTree(t, "local-declares");
    const marketplaceRoot = await seedProjectMarketplace(tree);
    await writeUnder(
      tree.project.localConfigJsonPath,
      JSON.stringify({ marketplaces: { mp: { source: marketplaceRoot } } }),
    );

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.project, filePath: tree.project.baseConfigJsonPath },
      (current) => Promise.resolve({ current }),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "written", written: { current: {} } });
  });

  test("reads no state for a local config, so an unreadable state.json does not stop the write", async (t) => {
    // arrange
    const tree = await createTree(t, "local-no-state");
    await writeUnder(tree.user.stateJsonPath, "{");

    // act
    const outcome = await writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.user, filePath: tree.user.localConfigJsonPath },
      (current) => Promise.resolve({ current }),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "written", written: { current: {} } });
  });

  test("rejects as lock held and runs no write while another process holds the scope's state lock", async (t) => {
    // arrange
    const tree = await createTree(t, "lock-held");
    await mkdir(tree.user.extensionRoot, { recursive: true });
    const release = await lockfile.lock(tree.user.extensionRoot, {
      lockfilePath: tree.user.stateLockFile,
      realpath: false,
    });
    t.after(() => release());

    // act & assert
    await assert.rejects(
      writeConfigUnderLock(
        { cwd: tree.cwd, loc: tree.user, filePath: tree.user.baseConfigJsonPath },
        unexpectedWrite,
      ),
      StateLockHeldError,
    );
  });

  test("D-06: gives the write a check that throws only once the lock is lost", async (t) => {
    // arrange
    const tree = await createTree(t, "lock-lost");
    const takeLock = lockfile.lock;
    let loseLock = (): void => undefined;
    t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
      const release = await takeLock(...args);
      t.after(() => release());
      loseLock = () => {
        args[1]?.onCompromised?.(new Error("the lock file is gone"));
      };

      return release;
    });
    const steps: string[] = [];

    // act
    const outcome = writeConfigUnderLock(
      { cwd: tree.cwd, loc: tree.user, filePath: tree.user.baseConfigJsonPath },
      (_current, assertLockHeld) => {
        assertLockHeld();
        steps.push("held");
        loseLock();
        assertLockHeld();
        steps.push("lost");
        return Promise.resolve("written");
      },
    );

    // assert
    await assert.rejects(outcome, StateLockCompromisedError);
    assert.deepStrictEqual(steps, ["held"]);
  });

  test("rejects with the error that the write throws", async (t) => {
    // arrange
    const tree = await createTree(t, "write-throws");
    const failure = new Error("the write failed");

    // act & assert
    await assert.rejects(
      writeConfigUnderLock(
        { cwd: tree.cwd, loc: tree.user, filePath: tree.user.baseConfigJsonPath },
        () => Promise.reject(failure),
      ),
      failure,
    );
  });
});

describe("notifyWriteRefusal", () => {
  const INVALID_USER_BASE =
    "⊘ claude-plugins.json [user] (failed) {invalid manifest}\n" +
    "  ⊘ claude-plugins.json (failed) {invalid manifest}\n" +
    "    cause: schema validation failed: /autoapply: must be boolean";
  const INVALID_PROJECT_LOCAL =
    "⊘ claude-plugins.local.json [project] (failed) {invalid manifest}\n" +
    "  ⊘ claude-plugins.local.json (failed) {invalid manifest}\n" +
    "    cause: JSON parse failed at line 1, column 2";
  for (const { name, target, broken, bytes, block } of [
    {
      name: "the target file",
      target: "user",
      broken: { scope: "user", file: "baseConfigJsonPath" },
      bytes: '{"autoapply":"yes"}',
      block: INVALID_USER_BASE,
    },
    {
      name: "a file of the other scope",
      target: "project",
      broken: { scope: "user", file: "baseConfigJsonPath" },
      bytes: '{"autoapply":"yes"}',
      block: INVALID_USER_BASE,
    },
    {
      name: "the local file beside an absent target",
      target: "project",
      broken: { scope: "project", file: "localConfigJsonPath" },
      bytes: "{",
      block: INVALID_PROJECT_LOCAL,
    },
  ] as const) {
    test(`D-03: with ${name} invalid, nothing is written and the message is the load's block`, async (t) => {
      // arrange
      const tree = await createTree(t, "invalid");
      const brokenFile = tree[broken.scope][broken.file];
      await writeUnder(brokenFile, bytes);
      const loc = tree[target];
      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

      // act
      const refusal = await refusedBaseWrite(tree.cwd, loc);
      notifyWriteRefusal({ ctx, run: runWithNothingLoaded() }, loc, refusal);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: `Some operations have failed.\n\n${block}\n\nReconcile pending: 2 failures`,
          severity: "error",
        },
      ]);
      assert.strictEqual(await readFile(brokenFile, "utf8"), bytes);
      verifyBoundary();
    });
  }

  test("D-NBC-06: with an absent base config that protects a record, nothing is written and the message is the not-found block", async (t) => {
    // arrange
    const tree = await createTree(t, "missing-base");
    await seedProjectMarketplace(tree);
    const stateBytes = await readFile(tree.project.stateJsonPath, "utf8");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    const refusal = await refusedBaseWrite(tree.cwd, tree.project);
    notifyWriteRefusal({ ctx, run: runWithNothingLoaded() }, tree.project, refusal);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "Some operations have failed.\n\n" +
          "⊘ claude-plugins.json [project] (failed) {not found}\n" +
          "  ⊘ claude-plugins.json (failed) {not found}\n" +
          "    cause: The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json.\n\n" +
          "Reconcile pending: 2 failures",
        severity: "error",
      },
    ]);
    await assert.rejects(access(tree.project.baseConfigJsonPath), { code: "ENOENT" });
    assert.strictEqual(await readFile(tree.project.stateJsonPath, "utf8"), stateBytes);
    verifyBoundary();
  });

  for (const { name, bytes, reason, cause } of [
    {
      name: "not valid JSON",
      bytes: "{",
      reason: "unparseable",
      cause:
        "state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
    },
    {
      name: "of an unsupported schema version",
      bytes: '{"schemaVersion":99,"marketplaces":{}}',
      reason: "unreadable",
      cause:
        "state.json at state.json has an unsupported schema version. A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --keep-data to rebuild it.",
    },
  ]) {
    test(`with a state.json that is ${name}, no base config is written and the row names state.json`, async (t) => {
      // arrange
      const tree = await createTree(t, "state-unreadable");
      await writeUnder(tree.user.stateJsonPath, bytes);
      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

      // act
      const refusal = await refusedBaseWrite(tree.cwd, tree.user);
      notifyWriteRefusal({ ctx, run: runWithNothingLoaded() }, tree.user, refusal);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "A plugin operation has failed.\n\n" +
            "● state.json [user]\n" +
            `  ⊘ state.json (failed) {${reason}}\n` +
            `    cause: ${cause}`,
          severity: "error",
        },
      ]);
      await assert.rejects(access(tree.user.baseConfigJsonPath), { code: "ENOENT" });
      verifyBoundary();
    });
  }
});

describe("notifyInvalidFiles", () => {
  test("D-03: sends one block for each invalid file and none for the others", async (t) => {
    // arrange
    const tree = await createTree(t, "two-invalid");
    await writeUnder(tree.user.baseConfigJsonPath, "{");
    await writeUnder(tree.user.localConfigJsonPath, "{}");
    await writeUnder(tree.project.baseConfigJsonPath, "{");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    notifyInvalidFiles({ ctx, run: runWithNothingLoaded() }, await loadConfigFiles(tree.cwd));

    // assert
    const block = (scope: string): string =>
      `⊘ claude-plugins.json [${scope}] (failed) {invalid manifest}\n` +
      "  ⊘ claude-plugins.json (failed) {invalid manifest}\n" +
      "    cause: JSON parse failed at line 1, column 2";
    assert.deepStrictEqual(notifications, [
      {
        message:
          "Some operations have failed.\n\n" +
          `${block("project")}\n\n${block("user")}\n\n` +
          "Reconcile pending: 4 failures",
        severity: "error",
      },
    ]);
    verifyBoundary();
  });
});

describe("notifyFileFailure", () => {
  test("sends one failed row named by the file, with each path of the cause cut to its last segment", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    notifyFileFailure(
      { ctx, run: runWithNothingLoaded() },
      { scope: "user", name: "claude-plugins.json" },
      "unreadable",
      new Error("cannot open '/home/customer-1/claude-plugins.json'"),
    );

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● claude-plugins.json [user]\n" +
          "  ⊘ claude-plugins.json (failed) {unreadable}\n" +
          "    cause: cannot open 'claude-plugins.json'",
        severity: "error",
      },
    ]);
    verifyBoundary();
  });
});

describe("writeFailureReason", () => {
  for (const { name, failure, reason } of [
    {
      name: "a held lock",
      failure: new StateLockHeldError("user", ".state-lock"),
      reason: "lock held",
    },
    { name: "any other error", failure: new Error("disk full"), reason: "unreadable" },
  ]) {
    test(`names ${name} as ${reason}`, () => {
      // act
      const failureReason = writeFailureReason(failure);

      // assert
      assert.strictEqual(failureReason, reason);
    });
  }
});
