import { saveConfig } from "../../persistence/config-io.ts";
import { locationsFor } from "../../persistence/locations.ts";

import {
  notifyFileFailure,
  notifyWriteRefusal,
  writeConfigUnderLock,
  writeFailureReason,
} from "./config-setting.ts";

import type { SettingNotifier } from "./config-setting.ts";

/** A forced style leaves the user's choice intact until the plugin is disabled. */
export async function saveStyleChoice(
  notifier: SettingNotifier,
  cwd: string,
  choice: string,
): Promise<boolean> {
  const loc = locationsFor("user", cwd);
  const filePath = loc.baseConfigJsonPath;
  let outcome;
  try {
    outcome = await writeConfigUnderLock({ cwd, loc, filePath }, (current, assertLockHeld) => {
      if (choice === "off") {
        delete current.outputStyle;
      } else {
        current.outputStyle = choice;
      }

      assertLockHeld();
      return saveConfig(filePath, { ...current, schemaVersion: 1 }, loc.scopeRoot);
    });
  } catch (error: unknown) {
    notifyFileFailure(
      notifier,
      { scope: "user", name: "claude-plugins.json" },
      writeFailureReason(error),
      error,
    );
    return false;
  }

  if (outcome.kind !== "written") {
    notifyWriteRefusal(notifier, loc, outcome);
    return false;
  }

  return true;
}
