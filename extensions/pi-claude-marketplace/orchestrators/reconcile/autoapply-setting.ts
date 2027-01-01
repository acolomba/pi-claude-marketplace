// orchestrators/reconcile/autoapply-setting.ts
//
// AAP-04 / AAP-D2: `/claude:plugin autoapply [on|off|inherit] [--scope] [--local]`.
//
// Show lists the own `autoapply` value of each config file the filter keeps
// (all four with no filter: user base, user local, project base, project
// local) and always the effective value with the file that set it
// (`config-merge.ts::effectiveAutoapply`). Set writes or clears the value in one
// config file, user base by default, as `install` and `enable` default, then
// shows that file and the effective value. A set never runs `apply`: the next
// load reads the new value.
//
// D-03: any invalid config fails the command closed with the failed block the
// load and `pending` print for it. `config-setting.ts` holds the locked write
// of a set, with the cases in which it writes nothing. A held lock or a failed
// write is one failed row named by the target file.
//
// NFR-5: offline. It names no git surface.

import { effectiveAutoapply } from "../../persistence/config-merge.ts";
import { writeAutoapplyConfig } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { notifyAutoapplyStatus } from "../../shared/notification-dispatch.ts";

import {
  loadConfigFiles,
  notifyFileFailure,
  notifyInvalidFiles,
  notifyWriteRefusal,
  writeConfigUnderLock,
  writeFailureReason,
} from "./config-setting.ts";

import type { AutoapplyFile } from "../../persistence/config-merge.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type {
  AutoapplyConfigFile,
  AutoapplyFileValue,
  AutoapplyStatusSurface,
} from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { ConfigWriteOutcome } from "./config-setting.ts";

export interface AutoapplySettingOptions {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  /**
   * D-LOC-01: whether Pi trusts the project. The value in effect leaves out
   * the configs of a project Pi does not trust, as the load does; the listed
   * files still show their own values.
   */
  readonly projectTrusted: boolean;
  /** Show: keep only this scope's files. Set: the scope to write (default user). */
  readonly scope?: Scope;
  /** Show: keep only the local layer's files. Set: write the local config. */
  readonly local?: boolean;
}

function configFile(file: AutoapplyFile): AutoapplyConfigFile {
  return {
    scope: file.scope,
    file: file.layer === "local" ? "claude-plugins.local.json" : "claude-plugins.json",
  };
}

function fileValue(file: AutoapplyFile): AutoapplyFileValue {
  const autoapply = file.result.status === "valid" ? file.result.config.autoapply : undefined;
  return { ...configFile(file), ...(autoapply !== undefined && { value: autoapply }) };
}

/**
 * The status of `files` (most specific first), listing those `keep` selects,
 * least specific first. D-03: when a file is invalid it sends the invalid
 * configs as the load does and returns `undefined`.
 */
function statusOrReport(
  opts: AutoapplySettingOptions,
  files: readonly AutoapplyFile[],
  keep: (file: AutoapplyFile) => boolean,
): AutoapplyStatusSurface | undefined {
  const effective = effectiveAutoapply(
    opts.projectTrusted ? files : files.filter((file) => file.scope === "user"),
  );
  if (effective.status === "invalid") {
    notifyInvalidFiles(opts, files);
    return undefined;
  }

  return {
    kind: "autoapply-status",
    enabled: effective.enabled,
    ...(effective.source !== undefined && { source: configFile(effective.source) }),
    files: files
      .filter((file) => keep(file))
      .reverse()
      .map((file) => fileValue(file)),
  };
}

/** AAP-04: shows the effective value and each file the filter keeps. */
export async function showAutoapply(opts: AutoapplySettingOptions): Promise<void> {
  const status = statusOrReport(
    opts,
    await loadConfigFiles(opts.cwd),
    (file) =>
      (opts.scope === undefined || file.scope === opts.scope) &&
      (opts.local !== true || file.layer === "local"),
  );
  if (status !== undefined) {
    notifyAutoapplyStatus(opts.ctx, opts.run, status);
  }
}

/** Sets or clears Autoapply in one file and reports the setting in effect. */
export async function setAutoapply(
  opts: AutoapplySettingOptions & { readonly enabled: boolean | "inherit" },
): Promise<void> {
  const scope = opts.scope ?? "user";
  const loc = locationsFor(scope, opts.cwd);
  const filePath = opts.local === true ? loc.localConfigJsonPath : loc.baseConfigJsonPath;
  const target: AutoapplyConfigFile = {
    scope,
    file: opts.local === true ? "claude-plugins.local.json" : "claude-plugins.json",
  };

  let outcome: ConfigWriteOutcome<void>;
  try {
    outcome = await writeConfigUnderLock(
      { cwd: opts.cwd, loc, filePath, clearAutoapply: opts.enabled === "inherit" },
      (current, assertLockHeld) => {
        assertLockHeld();
        return writeAutoapplyConfig(current, filePath, loc.scopeRoot, opts.enabled);
      },
    );
  } catch (error: unknown) {
    notifyFileFailure(opts, { scope, name: target.file }, writeFailureReason(error), error);
    return;
  }

  if (outcome.kind !== "written") {
    notifyWriteRefusal(opts, loc, outcome);
    return;
  }

  const files = await loadConfigFiles(opts.cwd);
  const status = statusOrReport(opts, files, (file) => file.filePath === filePath);
  if (status !== undefined) {
    notifyAutoapplyStatus(opts.ctx, opts.run, {
      ...status,
      ...(opts.enabled !== "inherit" && { set: { ...target, value: opts.enabled } }),
    });
  }
}
