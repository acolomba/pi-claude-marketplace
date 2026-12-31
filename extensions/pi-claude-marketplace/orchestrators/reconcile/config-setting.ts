// orchestrators/reconcile/config-setting.ts
//
// The locked write of one setting into one config file, which `autoapply
// on|off|inherit` (AAP-04) and `configure` (D-PO1-07) share, and the messages for a
// write that must not run.
//
// D-03: while any of the four config files is invalid, nothing is written, and
// the failed block is the one that the load and `pending` print for the file.
//
// The write holds the scope's state lock, as every other config write does.
// D-NBC-06: a base write into an absent base config first plans the scope; when
// that plan would uninstall a plugin or remove a marketplace, a base config
// holding only the setting would make the next `apply` remove them, so nothing
// is written and the answer is the `{not found}` block that the load and
// `pending` print. A local write reads no state. A state.json that cannot be
// read is one failed row named `state.json`.
//
// NFR-5: offline. It names no git surface.

import { mkdir } from "node:fs/promises";

import { loadAutoapplyFiles, loadMergedScopeConfig } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { errorMessage, StateLockHeldError } from "../../shared/errors.ts";
import { notify } from "../../shared/notification-dispatch.ts";
import { narrowProbeError } from "../../shared/probe-classifiers.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";

import { notifyInvalidConfigs } from "./pending.ts";
import { planReconcile, plansRemovalWithoutBaseConfig } from "./plan.ts";
import { composeMissingBaseConfigCause } from "./reconcile.messaging.ts";

import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { AutoapplyFile } from "../../persistence/config-merge.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";

/** Where a command sends its notification. */
export interface SettingNotifier {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
}

/** The config file that a write changes, and the scope whose lock it takes. */
export interface ConfigWriteTarget {
  readonly cwd: string;
  readonly loc: ScopedLocations;
  /** The base or the local config of `loc`. */
  readonly filePath: string;
  /** Inherit cannot create a base file when a recorded install has lost it. */
  readonly clearAutoapply?: boolean;
}

/** Why the write did not run. */
export type ConfigWriteRefusal =
  | { readonly kind: "invalid"; readonly files: readonly AutoapplyFile[] }
  | { readonly kind: "state-unreadable"; readonly error: unknown }
  | { readonly kind: "base-config-missing" };

/** The answer of the write, or why it did not run. */
export type ConfigWriteOutcome<Written> =
  { readonly kind: "written"; readonly written: Written } | ConfigWriteRefusal;

/** Loads the four config files, most specific first. */
export async function loadConfigFiles(cwd: string): Promise<readonly AutoapplyFile[]> {
  return loadAutoapplyFiles(locationsFor("project", cwd), locationsFor("user", cwd));
}

/** D-NBC-06: give the writer the same Base snapshot that passed the removal check. */
async function guardedBase(
  loc: ScopedLocations,
  readState: typeof loadState,
): Promise<ConfigWriteRefusal | { kind: "ready"; config: ScopeConfig }> {
  let state: ExtensionState;
  try {
    state = await readState(loc.extensionRoot);
  } catch (error) {
    return { kind: "state-unreadable", error };
  }

  const outcome = await loadMergedScopeConfig(loc);
  const { base, local } = outcome;
  if (base.status === "invalid" || local.status === "invalid") {
    return {
      kind: "invalid",
      files: [
        { scope: loc.scope, layer: "base", filePath: loc.baseConfigJsonPath, result: base },
        { scope: loc.scope, layer: "local", filePath: loc.localConfigJsonPath, result: local },
      ],
    };
  }

  if (plansRemovalWithoutBaseConfig(base, planReconcile(outcome.merged, state, loc.scope))) {
    return { kind: "base-config-missing" };
  }

  return { kind: "ready", config: base.status === "valid" ? base.config : {} };
}

/**
 * Runs `write` under the lock of the target's scope, with the current content
 * of the target file, or an empty config when the file is absent. `write` also
 * gets a check that throws once the lock is lost: a write replaces a whole file,
 * so `write` calls the check before each one (D-06). It returns what `write`
 * returned. A held lock, a lock that was lost, a folder that cannot be made, and an
 * error of `write` are thrown.
 */
export async function writeConfigUnderLock<Written>(
  target: ConfigWriteTarget,
  write: (current: ScopeConfig, assertLockHeld: () => void) => Promise<Written>,
  readState: typeof loadState = loadState,
): Promise<ConfigWriteOutcome<Written>> {
  const { cwd, loc, filePath } = target;
  await mkdir(loc.extensionRoot, { recursive: true });
  return withExistingScopeLock(
    loc,
    async (assertLockHeld): Promise<ConfigWriteOutcome<Written>> => {
      const files = await loadConfigFiles(cwd);
      if (files.some((file) => file.result.status === "invalid")) {
        return { kind: "invalid", files };
      }

      const current = files.find((file) => file.filePath === filePath && file.scope === loc.scope);
      if (current === undefined) {
        throw new Error("The target is not a config file of the locked scope.");
      }

      let config = current.result.status === "valid" ? current.result.config : {};
      const absent = target.clearAutoapply === true && !Object.hasOwn(config, "autoapply");
      if (filePath === loc.baseConfigJsonPath && !absent) {
        const base = await guardedBase(loc, readState);
        if (base.kind !== "ready") {
          return base;
        }

        config = base.config;
      }

      const written = await write(config, assertLockHeld);
      return { kind: "written", written };
    },
  );
}

/** The closed-set reason of a write that threw: a held lock, or a failed write. */
export function writeFailureReason(err: unknown): "lock held" | "unreadable" {
  return err instanceof StateLockHeldError ? "lock held" : "unreadable";
}

/** Sends one failed row named by the file that stopped the write. */
export function notifyFileFailure(
  { ctx, run }: SettingNotifier,
  subject: { readonly scope: Scope; readonly name: string },
  reason: ReturnType<typeof writeFailureReason> | ReturnType<typeof narrowProbeError>,
  err: unknown,
): void {
  notify(ctx, run, {
    marketplaces: [
      {
        name: subject.name,
        scope: subject.scope,
        plugins: [
          {
            status: "failed",
            severity: "error",
            name: subject.name,
            reasons: [reason],
            cause: new Error(redactAbsolutePaths(errorMessage(err))),
          },
        ],
      },
    ],
  });
}

/** D-03: sends the failed block of each invalid file of `files`, as the load does. */
export function notifyInvalidFiles(
  { ctx, run }: SettingNotifier,
  files: readonly AutoapplyFile[],
): void {
  notifyInvalidConfigs(
    ctx,
    run,
    files.flatMap((file) =>
      file.result.status === "invalid"
        ? [{ scope: file.scope, filePath: file.filePath, error: file.result.error }]
        : [],
    ),
  );
}

/** Sends the message of a write into a config of `loc` that did not run. */
export function notifyWriteRefusal(
  notifier: SettingNotifier,
  loc: ScopedLocations,
  refusal: ConfigWriteRefusal,
): void {
  if (refusal.kind === "invalid") {
    notifyInvalidFiles(notifier, refusal.files);
    return;
  }

  if (refusal.kind === "state-unreadable") {
    notifyStateFailure(notifier, loc.scope, refusal.error);
    return;
  }

  // D-03: the block `pending` and the load print for the same scope.
  notifyInvalidConfigs(notifier.ctx, notifier.run, [
    {
      scope: loc.scope,
      filePath: loc.baseConfigJsonPath,
      error: composeMissingBaseConfigCause(loc.scope),
      reason: "not found",
    },
  ]);
}

/** Sends the failed row of a state.json that `loadState` could not read. */
function notifyStateFailure(notifier: SettingNotifier, scope: Scope, error: unknown): void {
  // `loadState` wraps a JSON parse failure, so its cause carries the class.
  const cause: unknown = Reflect.get(Object(error), "cause") ?? error;
  notifyFileFailure(notifier, { scope, name: "state.json" }, narrowProbeError(cause), error);
}
