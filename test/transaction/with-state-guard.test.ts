import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

import lockfile from "proper-lockfile";

import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
  type ExtensionState,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  StateLockCompromisedError,
  StateLockHeldError,
} from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  withExistingScopeLock,
  withLockedStateTransaction,
  withStateGuard,
  type LockedStateTransactionDeps,
} from "../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";

async function readOptionalStateBytes(stateJsonPath: string): Promise<string | undefined> {
  try {
    return await readFile(stateJsonPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }

    throw error;
  }
}

async function captureThrown(action: () => Promise<unknown>): Promise<unknown> {
  try {
    await action();
  } catch (error) {
    return error;
  }

  throw new Error("Expected the action to throw.");
}

function rejectNonError(reason: unknown): Promise<never> {
  // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- these cases prove the public non-Error normalization contract.
  return Promise.reject(reason);
}

interface ControlledPromise {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
}

function createControlledPromise(): ControlledPromise {
  let resolvePromise: (() => void) | undefined;
  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve;
  });

  return {
    promise,
    resolve: (): void => {
      assert.ok(resolvePromise !== undefined);
      resolvePromise();
    },
  };
}

function waitForControlledPromise(
  controlled: ControlledPromise,
  signal: AbortSignal,
  timeoutMessage: string,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const rejectOnAbort = (): void => {
      reject(new Error(timeoutMessage, { cause: signal.reason }));
    };

    if (signal.aborted) {
      rejectOnAbort();
      return;
    }

    signal.addEventListener("abort", rejectOnAbort, { once: true });
    void controlled.promise.then(() => {
      signal.removeEventListener("abort", rejectOnAbort);
      resolve();
    });
  });
}

test("saves one explicit transaction while the real scope lock is held and permits a retry", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-save-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const persistenceLog: string[] = [];
  const lockObservations: boolean[] = [];
  const dependencies = {
    loadState: async (extensionRoot: string): Promise<ExtensionState> => {
      persistenceLog.push(`load ${extensionRoot}`);
      return loadState(extensionRoot);
    },
    saveState: async (extensionRoot: string, state: ExtensionState): Promise<void> => {
      persistenceLog.push(`save ${extensionRoot}`);
      await saveState(extensionRoot, state);
    },
  } satisfies LockedStateTransactionDeps;
  const expectedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
    lastReconciledExtensionVersion: "saved-by-transaction",
  } satisfies ExtensionState;
  const expectedStateBytes = `{\n  "schemaVersion": ${STATE_SCHEMA_VERSION},\n  "marketplaces": {},\n  "lastReconciledExtensionVersion": "saved-by-transaction"\n}\n`;

  // act
  const callbackOutcome = await withLockedStateTransaction(
    locations,
    async (transaction) => {
      lockObservations.push(
        await lockfile.check(locations.extensionRoot, {
          lockfilePath: locations.stateLockFile,
          realpath: false,
        }),
      );
      transaction.state.lastReconciledExtensionVersion = "saved-by-transaction";
      await transaction.save();
      return { status: "saved", stamp: transaction.state.lastReconciledExtensionVersion } as const;
    },
    dependencies,
  );
  const stateBytes = await readFile(locations.stateJsonPath, "utf8");
  const retryOutcome = await withLockedStateTransaction(
    locations,
    async (transaction) => {
      lockObservations.push(
        await lockfile.check(locations.extensionRoot, {
          lockfilePath: locations.stateLockFile,
          realpath: false,
        }),
      );
      return structuredClone(transaction.state);
    },
    dependencies,
  );
  const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.deepStrictEqual(callbackOutcome, {
    status: "saved",
    stamp: "saved-by-transaction",
  });
  assert.deepStrictEqual(JSON.parse(stateBytes) as unknown, expectedState);
  assert.strictEqual(stateBytes, expectedStateBytes);
  assert.deepStrictEqual(retryOutcome, expectedState);
  assert.deepStrictEqual(persistenceLog, [
    `load ${locations.extensionRoot}`,
    `save ${locations.extensionRoot}`,
    `load ${locations.extensionRoot}`,
  ]);
  assert.deepStrictEqual(lockObservations, [true, true]);
  assert.strictEqual(lockHeldAfterRetry, false);
});

test("returns a no-save transaction without creating durable state", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-no-save-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const persistenceLog: string[] = [];
  const dependencies = {
    loadState: async (extensionRoot: string): Promise<ExtensionState> => {
      persistenceLog.push(`load ${extensionRoot}`);
      return loadState(extensionRoot);
    },
    saveState: async (extensionRoot: string, state: ExtensionState): Promise<void> => {
      persistenceLog.push(`save ${extensionRoot}`);
      await saveState(extensionRoot, state);
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const callbackOutcome = await withLockedStateTransaction(
    locations,
    (transaction) => {
      transaction.state.lastReconciledExtensionVersion = "memory-only";
      return structuredClone(transaction.state);
    },
    dependencies,
  );
  const stateBytes = await readOptionalStateBytes(locations.stateJsonPath);
  const lockHeld = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.deepStrictEqual(callbackOutcome, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
    lastReconciledExtensionVersion: "memory-only",
  });
  assert.deepStrictEqual(persistenceLog, [`load ${locations.extensionRoot}`]);
  assert.strictEqual(stateBytes, undefined);
  assert.strictEqual(lockHeld, false);
});

test("keeps a legacy state read in memory when migration persistence is disabled", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-legacy-read-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const legacyBytes = JSON.stringify({
    schemaVersion: 1,
    marketplaces: {
      legacy: {
        name: "legacy",
        scope: "project",
        source: "./legacy",
        addedFromCwd: directory,
        plugins: {},
      },
    },
  });
  await mkdir(locations.extensionRoot, { recursive: true });
  await writeFile(locations.stateJsonPath, legacyBytes);
  const loadOptions: unknown[] = [];
  const dependencies = {
    persistMigration: false,
    loadState: async (root: string, options?: { readonly persistMigration?: boolean }) => {
      loadOptions.push(options);
      return loadState(root, options);
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const snapshot = await withLockedStateTransaction(
    locations,
    (transaction) => structuredClone(transaction.state),
    dependencies,
  );

  // assert
  assert.deepStrictEqual(snapshot, {
    schemaVersion: 3,
    marketplaces: {
      legacy: {
        name: "legacy",
        scope: "project",
        source: { kind: "path", raw: "./legacy", logical: "./legacy" },
        addedFromCwd: directory,
        manifestPath: path.join(
          locations.extensionRoot,
          "sources",
          "legacy",
          ".claude-plugin",
          "marketplace.json",
        ),
        marketplaceRoot: path.join(locations.extensionRoot, "sources", "legacy"),
        plugins: {},
      },
    },
  });
  assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), legacyBytes);
  assert.deepStrictEqual(loadOptions, [{ persistMigration: false }]);
});

test("rejects a duplicate explicit save after one complete durable write", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-duplicate-save-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const saveLog: ExtensionState[] = [];
  const dependencies = {
    loadState,
    saveState: async (extensionRoot: string, state: ExtensionState): Promise<void> => {
      saveLog.push(structuredClone(state));
      await saveState(extensionRoot, state);
    },
  } satisfies LockedStateTransactionDeps;
  const expectedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
    lastReconciledExtensionVersion: "saved-once",
  } satisfies ExtensionState;
  const expectedStateBytes = `{\n  "schemaVersion": ${STATE_SCHEMA_VERSION},\n  "marketplaces": {},\n  "lastReconciledExtensionVersion": "saved-once"\n}\n`;

  // act
  const duplicateSaveError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      async (transaction) => {
        transaction.state.lastReconciledExtensionVersion = "saved-once";
        await transaction.save();
        await transaction.save();
      },
      dependencies,
    ),
  );
  const stateBytes = await readFile(locations.stateJsonPath, "utf8");
  const retryOutcome = await withLockedStateTransaction(locations, async (transaction) => {
    await transaction.save();
    return structuredClone(transaction.state);
  });
  const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.deepStrictEqual(
    duplicateSaveError,
    new Error("LockedStateTransaction.save() called more than once."),
  );
  assert.deepStrictEqual(saveLog, [expectedState]);
  assert.strictEqual(stateBytes, expectedStateBytes);
  assert.deepStrictEqual(retryOutcome, expectedState);
  assert.strictEqual(lockHeldAfterRetry, false);
});

test("automatically saves a successful state guard callback and returns its complete value", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-auto-save-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const expectedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
    lastReconciledExtensionVersion: "automatic-save",
  } satisfies ExtensionState;

  // act
  const callbackOutcome = await withStateGuard(locations, (state) => {
    state.lastReconciledExtensionVersion = "automatic-save";
    return { status: "committed", scope: locations.scope } as const;
  });
  const stateBytes = await readFile(locations.stateJsonPath, "utf8");
  const lockHeld = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.deepStrictEqual(callbackOutcome, { status: "committed", scope: "project" });
  assert.deepStrictEqual(JSON.parse(stateBytes) as unknown, expectedState);
  assert.strictEqual(lockHeld, false);
});

test("routes a state guard's load and automatic save through injected state I/O", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-injected-io-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const persistenceLog: string[] = [];
  const dependencies = {
    loadState: (extensionRoot: string): Promise<ExtensionState> => {
      persistenceLog.push(`load ${extensionRoot}`);
      return Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
    },
    saveState: (extensionRoot: string, state: ExtensionState): Promise<void> => {
      persistenceLog.push(`save ${extensionRoot} ${JSON.stringify(state)}`);
      return Promise.resolve();
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const callbackOutcome = await withStateGuard(
    locations,
    (state) => {
      state.lastReconciledExtensionVersion = "injected-save";
      return "committed" as const;
    },
    dependencies,
  );
  const stateBytes = await readOptionalStateBytes(locations.stateJsonPath);

  // assert
  assert.strictEqual(callbackOutcome, "committed");
  assert.deepStrictEqual(persistenceLog, [
    `load ${locations.extensionRoot}`,
    `save ${locations.extensionRoot} {"schemaVersion":${STATE_SCHEMA_VERSION},"marketplaces":{},"lastReconciledExtensionVersion":"injected-save"}`,
  ]);
  assert.strictEqual(stateBytes, undefined);
});

test("keeps prior bytes after a state guard callback error and releases for retry", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-callback-error-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const callbackError = new Error("mutation rejected");
  await withStateGuard(locations, (state) => {
    state.lastReconciledExtensionVersion = "before-failure";
  });
  const expectedStateBytes = await readFile(locations.stateJsonPath, "utf8");

  // act
  const thrownError = await captureThrown(() =>
    withStateGuard(locations, (state) => {
      state.lastReconciledExtensionVersion = "must-not-persist";
      throw callbackError;
    }),
  );
  const retainedStateBytes = await readFile(locations.stateJsonPath, "utf8");
  const retryOutcome = await withStateGuard(
    locations,
    (state) => state.lastReconciledExtensionVersion,
  );
  const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.strictEqual(thrownError, callbackError);
  assert.strictEqual(retainedStateBytes, expectedStateBytes);
  assert.strictEqual(retryOutcome, "before-failure");
  assert.strictEqual(lockHeldAfterRetry, false);
});

test("normalizes a non-Error callback failure without saving and releases for retry", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-callback-token-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const persistenceLog: string[] = [];
  const dependencies = {
    loadState: (extensionRoot: string): Promise<ExtensionState> => {
      persistenceLog.push(`load ${extensionRoot}`);
      return Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
    },
    saveState: (): Promise<void> => {
      persistenceLog.push("save");
      return Promise.resolve();
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const callbackError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      (transaction) => {
        transaction.state.lastReconciledExtensionVersion = "must-not-save";
        return rejectNonError("callback stopped");
      },
      dependencies,
    ),
  );
  const stateBytes = await readOptionalStateBytes(locations.stateJsonPath);
  const retryOutcome = await withLockedStateTransaction(locations, () =>
    Promise.resolve("retry accepted" as const),
  );
  const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.deepStrictEqual(callbackError, new Error("callback stopped"));
  assert.deepStrictEqual(persistenceLog, [`load ${locations.extensionRoot}`]);
  assert.strictEqual(stateBytes, undefined);
  assert.strictEqual(retryOutcome, "retry accepted");
  assert.strictEqual(lockHeldAfterRetry, false);
});

test("normalizes an undefined callback rejection without saving", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-callback-undefined-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  let saveAttempts = 0;
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    saveState: (): Promise<void> => {
      saveAttempts += 1;
      return Promise.resolve();
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const callbackError = await captureThrown(() =>
    withLockedStateTransaction(locations, () => rejectNonError(undefined), dependencies),
  );
  const lockHeld = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.deepStrictEqual(callbackError, new Error("undefined"));
  assert.strictEqual(saveAttempts, 0);
  assert.strictEqual(lockHeld, false);
});

test("propagates an injected load failure by identity and releases for retry", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-load-failure-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const loadError = new Error("state load failed");
  const persistenceLog: string[] = [];
  let callbackEntries = 0;
  const dependencies = {
    loadState: (extensionRoot: string): Promise<never> => {
      persistenceLog.push(`load ${extensionRoot}`);
      return Promise.reject(loadError);
    },
    saveState: (): Promise<void> => {
      persistenceLog.push("save");
      return Promise.resolve();
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      () => {
        callbackEntries += 1;
      },
      dependencies,
    ),
  );
  const retryOutcome = await withLockedStateTransaction(locations, () =>
    Promise.resolve("retry accepted" as const),
  );
  const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.strictEqual(thrownError, loadError);
  assert.deepStrictEqual(persistenceLog, [`load ${locations.extensionRoot}`]);
  assert.strictEqual(callbackEntries, 0);
  assert.strictEqual(retryOutcome, "retry accepted");
  assert.strictEqual(lockHeldAfterRetry, false);
});

test("propagates an injected save failure by identity with the complete attempted state", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-save-failure-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const saveError = new Error("state save failed");
  const saveLog: ExtensionState[] = [];
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    saveState: (_extensionRoot: string, state: ExtensionState): Promise<never> => {
      saveLog.push(structuredClone(state));
      return Promise.reject(saveError);
    },
  } satisfies LockedStateTransactionDeps;
  const expectedAttemptedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
    lastReconciledExtensionVersion: "failed-save",
  } satisfies ExtensionState;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      async (transaction) => {
        transaction.state.lastReconciledExtensionVersion = "failed-save";
        await transaction.save();
      },
      dependencies,
    ),
  );
  const stateBytes = await readOptionalStateBytes(locations.stateJsonPath);
  const retryOutcome = await withLockedStateTransaction(locations, (transaction) =>
    Promise.resolve(structuredClone(transaction.state)),
  );
  const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });

  // assert
  assert.strictEqual(thrownError, saveError);
  assert.deepStrictEqual(saveLog, [expectedAttemptedState]);
  assert.strictEqual(stateBytes, undefined);
  assert.deepStrictEqual(retryOutcome, { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
  assert.strictEqual(lockHeldAfterRetry, false);
});

test(
  "prevents a real contender from entering and accepts it after controlled release",
  { timeout: 5_000 },
  async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "state-guard-contention-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const locations = locationsFor("project", directory);
    const entered = createControlledPromise();
    const release = createControlledPromise();
    let holderEntries = 0;
    let contenderEntries = 0;
    let retryEntries = 0;
    const expectedState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {},
      lastReconciledExtensionVersion: "retry-committed",
    } satisfies ExtensionState;
    const expectedStateBytes = `{\n  "schemaVersion": ${STATE_SCHEMA_VERSION},\n  "marketplaces": {},\n  "lastReconciledExtensionVersion": "retry-committed"\n}\n`;

    // act
    const holderTransaction = withLockedStateTransaction(locations, async () => {
      holderEntries += 1;
      entered.resolve();
      await release.promise;
      return "holder released" as const;
    });
    const releaseHolder = (): void => {
      release.resolve();
      void holderTransaction.catch(() => undefined);
    };

    t.signal.addEventListener("abort", releaseHolder, { once: true });
    t.after(() => {
      t.signal.removeEventListener("abort", releaseHolder);
      releaseHolder();
    });
    await waitForControlledPromise(
      entered,
      t.signal,
      "holder transaction did not enter before the contention test timed out",
    );
    const contenderError = await captureThrown(() =>
      withStateGuard(locations, () => {
        contenderEntries += 1;
      }),
    );
    release.resolve();
    const holderOutcome = await holderTransaction;
    const retryOutcome = await withStateGuard(locations, (state) => {
      retryEntries += 1;
      state.lastReconciledExtensionVersion = "retry-committed";
      return structuredClone(state);
    });
    const stateBytes = await readFile(locations.stateJsonPath, "utf8");
    const lockHeldAfterRetry = await lockfile.check(locations.extensionRoot, {
      lockfilePath: locations.stateLockFile,
      realpath: false,
    });

    // assert
    assert.ok(contenderError instanceof StateLockHeldError);
    assert.deepStrictEqual(
      {
        name: contenderError.name,
        message: contenderError.message,
        scope: contenderError.scope,
        lockPath: contenderError.lockPath,
      },
      {
        name: "StateLockHeldError",
        message: `Another pi-claude-marketplace operation is in progress for project scope (${locations.stateLockFile}). Retry after it completes.`,
        scope: "project",
        lockPath: locations.stateLockFile,
      },
    );
    assert.ok(contenderError.cause instanceof Error);
    assert.strictEqual((contenderError.cause as NodeJS.ErrnoException).code, "ELOCKED");
    assert.strictEqual(holderOutcome, "holder released");
    assert.deepStrictEqual(retryOutcome, expectedState);
    assert.strictEqual(stateBytes, expectedStateBytes);
    assert.deepStrictEqual(
      { holderEntries, contenderEntries, retryEntries },
      { holderEntries: 1, contenderEntries: 0, retryEntries: 1 },
    );
    assert.strictEqual(lockHeldAfterRetry, false);
  },
);

test("propagates an ordinary acquisition Error without loading state or entering the callback", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-acquire-error-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const acquisitionError = new Error("lock service unavailable");
  let loadAttempts = 0;
  let callbackEntries = 0;
  t.mock.method(lockfile, "lock", (): Promise<never> => Promise.reject(acquisitionError));
  const dependencies = {
    loadState: (): Promise<ExtensionState> => {
      loadAttempts += 1;
      return Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      () => {
        callbackEntries += 1;
      },
      dependencies,
    ),
  );
  const stateBytes = await readOptionalStateBytes(locations.stateJsonPath);

  // assert
  assert.strictEqual(thrownError, acquisitionError);
  assert.deepStrictEqual(
    { loadAttempts, callbackEntries },
    { loadAttempts: 0, callbackEntries: 0 },
  );
  assert.strictEqual(stateBytes, undefined);
});

test("normalizes a non-Error acquisition failure without loading state", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-acquire-token-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  let loadAttempts = 0;
  let callbackEntries = 0;
  t.mock.method(lockfile, "lock", (): Promise<never> => rejectNonError("acquisition stopped"));
  const dependencies = {
    loadState: (): Promise<ExtensionState> => {
      loadAttempts += 1;
      return Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      () => {
        callbackEntries += 1;
      },
      dependencies,
    ),
  );
  const stateBytes = await readOptionalStateBytes(locations.stateJsonPath);

  // assert
  assert.deepStrictEqual(thrownError, new Error("acquisition stopped"));
  assert.deepStrictEqual(
    { loadAttempts, callbackEntries },
    { loadAttempts: 0, callbackEntries: 0 },
  );
  assert.strictEqual(stateBytes, undefined);
});

test("propagates a release Error by identity after a successful callback", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-release-error-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const releaseError = new Error("lock release failed");
  let releaseAttempts = 0;
  let callbackEntries = 0;
  t.mock.method(lockfile, "lock", () =>
    Promise.resolve(() => {
      releaseAttempts += 1;
      return Promise.reject(releaseError);
    }),
  );
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      () => {
        callbackEntries += 1;
        return "callback complete" as const;
      },
      dependencies,
    ),
  );

  // assert
  assert.strictEqual(thrownError, releaseError);
  assert.deepStrictEqual(
    { callbackEntries, releaseAttempts },
    { callbackEntries: 1, releaseAttempts: 1 },
  );
});

test("normalizes a non-Error release failure after a successful callback", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-release-token-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  let releaseAttempts = 0;
  let callbackEntries = 0;
  t.mock.method(lockfile, "lock", () =>
    Promise.resolve(() => {
      releaseAttempts += 1;
      return rejectNonError("release stopped");
    }),
  );
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      () => {
        callbackEntries += 1;
        return "callback complete" as const;
      },
      dependencies,
    ),
  );

  // assert
  assert.deepStrictEqual(thrownError, new Error("release stopped"));
  assert.deepStrictEqual(
    { callbackEntries, releaseAttempts },
    { callbackEntries: 1, releaseAttempts: 1 },
  );
});

test("normalizes an undefined release rejection after a successful callback", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-release-undefined-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  let releaseAttempts = 0;
  t.mock.method(lockfile, "lock", () =>
    Promise.resolve(() => {
      releaseAttempts += 1;
      return rejectNonError(undefined);
    }),
  );
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
  } satisfies LockedStateTransactionDeps;

  // act
  const releaseError = await captureThrown(() =>
    withLockedStateTransaction(locations, () => "callback complete" as const, dependencies),
  );

  // assert
  assert.deepStrictEqual(releaseError, new Error("undefined"));
  assert.strictEqual(releaseAttempts, 1);
});

test("chains a release Error behind the original callback Error", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-dual-error-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const callbackError = new Error("callback failed");
  const releaseError = new Error("release failed");
  let releaseAttempts = 0;
  t.mock.method(lockfile, "lock", () =>
    Promise.resolve(() => {
      releaseAttempts += 1;
      return Promise.reject(releaseError);
    }),
  );
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(locations, () => Promise.reject(callbackError), dependencies),
  );

  // assert
  assert.deepStrictEqual(
    thrownError,
    new Error("callback failed (lock release also failed: release failed)", {
      cause: callbackError,
    }),
  );
  assert.strictEqual(releaseAttempts, 1);
});

test("chains non-Error callback and release failures without losing either message", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-dual-token-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  let releaseAttempts = 0;
  t.mock.method(lockfile, "lock", () =>
    Promise.resolve(() => {
      releaseAttempts += 1;
      return rejectNonError("release stopped");
    }),
  );
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    saveState: (): Promise<void> => Promise.reject(new Error("save must not run")),
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(locations, () => rejectNonError("callback stopped"), dependencies),
  );

  // assert
  assert.deepStrictEqual(
    thrownError,
    new Error("callback stopped (lock release also failed: release stopped)", {
      cause: new Error("callback stopped"),
    }),
  );
  assert.strictEqual(releaseAttempts, 1);
});

test("holds the existing scope lock around a body without reading state, and creates no missing root", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-existing-lock-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const present = locationsFor("project", path.join(directory, "present"));
  await mkdir(present.extensionRoot, { recursive: true });
  await writeFile(present.stateJsonPath, "{ not json");
  const absent = locationsFor("project", path.join(directory, "absent"));

  // act
  const heldInside = await withExistingScopeLock(present, () =>
    lockfile.check(present.extensionRoot, {
      lockfilePath: present.stateLockFile,
      realpath: false,
    }),
  );
  const missingRoot = await captureThrown(() =>
    withExistingScopeLock(absent, () => Promise.resolve("ran")),
  );

  // assert
  assert.deepStrictEqual(
    {
      heldInside,
      missingRoot: (missingRoot as NodeJS.ErrnoException).code,
      entries: await readdir(directory),
    },
    { heldInside: true, missingRoot: "ENOENT", entries: ["present"] },
  );
});

/** Locks through a stub that hands the test the lock's `onCompromised` callback. */
function stubLockReportingCompromise(t: TestContext): {
  readonly compromise: (error: Error) => unknown;
  readonly releaseAttempts: () => number;
} {
  let onCompromised: ((error: Error) => unknown) | undefined;
  let releaseAttempts = 0;
  t.mock.method(lockfile, "lock", (_file: string, options: lockfile.LockOptions) => {
    onCompromised = options.onCompromised;
    return Promise.resolve(() => {
      releaseAttempts += 1;
      return Promise.resolve();
    });
  });
  return {
    compromise: (error) => {
      assert.ok(onCompromised !== undefined);
      return onCompromised(error);
    },
    releaseAttempts: () => releaseAttempts,
  };
}

function compromiseError(message: string): Error {
  return Object.assign(new Error(message), { code: "ECOMPROMISED" });
}

test("D-06 a lock compromised during an explicit transaction refuses its save and is not released again", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-compromised-save-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const lock = stubLockReportingCompromise(t);
  const firstCompromise = compromiseError("Unable to update lock within the stale threshold");
  const timerOutcomes: unknown[] = [];
  let saveAttempts = 0;
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    saveState: (): Promise<void> => {
      saveAttempts += 1;
      return Promise.resolve();
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withLockedStateTransaction(
      locations,
      async (transaction) => {
        timerOutcomes.push(lock.compromise(firstCompromise));
        timerOutcomes.push(lock.compromise(compromiseError("lock file removed")));
        await transaction.save();
      },
      dependencies,
    ),
  );

  // assert
  assert.deepStrictEqual(timerOutcomes, [undefined, undefined]);
  assert.ok(thrownError instanceof StateLockCompromisedError);
  assert.deepStrictEqual(
    { scope: thrownError.scope, lockPath: thrownError.lockPath, cause: thrownError.cause },
    { scope: "project", lockPath: locations.stateLockFile, cause: firstCompromise },
  );
  assert.deepStrictEqual(
    { saveAttempts, releaseAttempts: lock.releaseAttempts() },
    { saveAttempts: 0, releaseAttempts: 0 },
  );
  assert.strictEqual(await readOptionalStateBytes(locations.stateJsonPath), undefined);
});

test("D-06 a state guard whose lock is compromised during its callback does not save", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-compromised-guard-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("user", directory);
  const lock = stubLockReportingCompromise(t);
  const compromise = compromiseError("lock file removed");
  let saveAttempts = 0;
  const dependencies = {
    loadState: (): Promise<ExtensionState> =>
      Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    saveState: (): Promise<void> => {
      saveAttempts += 1;
      return Promise.resolve();
    },
  } satisfies LockedStateTransactionDeps;

  // act
  const thrownError = await captureThrown(() =>
    withStateGuard(
      locations,
      (state) => {
        lock.compromise(compromise);
        state.lastReconciledExtensionVersion = "must-not-be-saved";
      },
      dependencies,
    ),
  );

  // assert
  assert.ok(thrownError instanceof StateLockCompromisedError);
  assert.deepStrictEqual(
    { scope: thrownError.scope, lockPath: thrownError.lockPath, cause: thrownError.cause },
    { scope: "user", lockPath: locations.stateLockFile, cause: compromise },
  );
  assert.deepStrictEqual(
    { saveAttempts, releaseAttempts: lock.releaseAttempts() },
    { saveAttempts: 0, releaseAttempts: 0 },
  );
});

test("D-06 a body that finishes on a compromised lock fails at release", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-compromised-release-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const lock = stubLockReportingCompromise(t);
  const compromise = compromiseError("Unable to update lock within the stale threshold");

  // act
  const thrownError = await captureThrown(() =>
    withExistingScopeLock(locations, () => {
      lock.compromise(compromise);
      return Promise.resolve("body complete");
    }),
  );

  // assert
  assert.ok(thrownError instanceof StateLockCompromisedError);
  assert.deepStrictEqual(
    { scope: thrownError.scope, lockPath: thrownError.lockPath, cause: thrownError.cause },
    { scope: "project", lockPath: locations.stateLockFile, cause: compromise },
  );
  assert.strictEqual(lock.releaseAttempts(), 0);
});

test("D-06 a body error on a compromised lock propagates by identity", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(tmpdir(), "state-guard-compromised-body-error-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const locations = locationsFor("project", directory);
  const lock = stubLockReportingCompromise(t);
  const bodyError = new Error("clone failed");

  // act
  const thrownError = await captureThrown(() =>
    withExistingScopeLock(locations, () => {
      lock.compromise(compromiseError("lock file removed"));
      return Promise.reject(bodyError);
    }),
  );

  // assert
  assert.strictEqual(thrownError, bodyError);
  assert.strictEqual(lock.releaseAttempts(), 0);
});
