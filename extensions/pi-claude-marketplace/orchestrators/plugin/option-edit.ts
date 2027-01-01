import { readFile } from "node:fs/promises";

import { hasCommandHook, parseHooksValue } from "../../domain/components/hooks.ts";
import { parseUserConfig, type UserConfigOption } from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { isRecordedButDisabled, type PluginInstallRecord } from "../../persistence/state-io.ts";

import { stagedHooksPath } from "./shared.ts";

import type { Scope } from "../../shared/types.ts";

/** The parts of an installation that determine whether it offers editable options. */
export type RecordOptions = Pick<
  PluginInstallRecord,
  "userConfig" | "resources" | "commandHook" | "enabled"
>;

function fixedChoice(option: UserConfigOption): boolean {
  return option.options?.length === 1 && option.default === option.options[0];
}

/** Older records omit the handler type. Only their staged copy can confirm a command hook. */
async function commandHookFor(
  cwd: string,
  scope: Scope,
  plugin: string,
  record: RecordOptions,
): Promise<boolean> {
  if (record.commandHook !== undefined) {
    return record.commandHook;
  }

  if (isRecordedButDisabled(record) || !record.resources.hooks.includes(plugin)) {
    return false;
  }

  let hooks: unknown;
  try {
    const file = await stagedHooksPath(locationsFor(scope, cwd), plugin);
    hooks = JSON.parse(await readFile(file, "utf8"));
  } catch {
    return false;
  }

  const parsed = parseHooksValue(hooks, "standard-file");
  return parsed.ok && hasCommandHook(parsed.events);
}

/** Whether Configure can offer a field for this installation. */
export async function hasEditableOptions(
  cwd: string,
  scope: Scope,
  plugin: string,
  record: RecordOptions,
): Promise<boolean> {
  const parsed = parseUserConfig(record.userConfig, "installed");
  if (parsed.kind !== "ok") {
    return false;
  }

  const fields = Object.values(parsed.schema);
  return (
    fields.some((option) => !fixedChoice(option)) ||
    (fields.length > 0 && commandHookFor(cwd, scope, plugin, record))
  );
}
