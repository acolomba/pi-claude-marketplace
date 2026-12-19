// test/integration/workflow-shared-folder-race-child.ts
//
// One Pi process for workflow-shared-folder-race.test.ts (D-SI-02). It runs one
// real install, uninstall, or disable for each start message, answers with what
// the user would see, and exits when its parent disconnects.

import { realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import {
  createEnableOperation,
  createInstallOperation,
  createUninstallOperation,
} from "../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import { getAgentDir } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import { createCompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";

import { makeNotifyCollectingCtx, type NotificationRecord } from "./ipc-child.ts";

import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";

/** The command that the child runs, as the plugin and the scope it names. */
export interface StartMessage {
  readonly op: "install" | "uninstall" | "disable";
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly cwd: string;
}

/** What one command reported. `ok` is false after an error or a throw. */
export interface ChildAnswer {
  readonly ok: boolean;
  readonly message: string;
  readonly notifications: readonly NotificationRecord[];
}

/**
 * Throws unless the home folder and Pi's agent folder are in the temporary
 * folder. A child can run with `PI_CODING_AGENT_DIR` unset, and then a wrong
 * `HOME` would make it write the developer's own `~/.pi`.
 */
function assertTemporaryHome(): void {
  const temporaryRoot = realpathSync(tmpdir());
  for (const folder of [realpathSync(homedir()), getAgentDir()]) {
    const relative = path.relative(temporaryRoot, folder);
    if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error(`${folder} is not inside the temporary folder ${temporaryRoot}`);
    }
  }
}

async function runCommand(
  start: StartMessage,
  ctx: ReturnType<typeof makeNotifyCollectingCtx>["ctx"],
): Promise<void> {
  const { op, ...target } = start;
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const completionCache = createCompletionCache();
  const options = { ctx, run: runWithNothingLoaded(), ...target };
  switch (op) {
    case "install":
      await createInstallOperation(hooksRouting, completionCache)(options);
      break;
    case "uninstall":
      await createUninstallOperation(hooksRouting, completionCache)(options);
      break;
    case "disable":
      await createEnableOperation(hooksRouting)({ ...options, enable: false });
      break;
  }
}

async function answer(start: StartMessage): Promise<ChildAnswer> {
  const { ctx, notifications } = makeNotifyCollectingCtx(start.cwd);
  try {
    await runCommand(start, ctx);
  } catch (error: unknown) {
    return { ok: false, message: String(error), notifications };
  }

  return {
    ok: notifications.every(({ severity }) => severity !== "error"),
    message: notifications.map(({ message }) => message).join("\n"),
    notifications,
  };
}

assertTemporaryHome();

process.on("message", (message: unknown) => {
  // The parent is the only sender, and it sends only a `StartMessage`.
  void answer(message as StartMessage).then((result) => process.send?.(result));
});

process.send?.("ready");
