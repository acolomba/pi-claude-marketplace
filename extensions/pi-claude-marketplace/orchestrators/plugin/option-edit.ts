import { readFile } from "node:fs/promises";

import { hasCommandHook, parseHooksValue } from "../../domain/components/hooks.ts";
import { optionStatesOf } from "../../domain/option-state.ts";
import { unreadFilesOf, type SavedPluginOptions } from "../../domain/option-values.ts";
import {
  parseUserConfig,
  resolveOptions,
  type UserConfigOption,
  type UserConfigSchema,
} from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { isRecordedButDisabled, type PluginInstallRecord } from "../../persistence/state-io.ts";
import { SCOPES, type Scope } from "../../shared/types.ts";

import { installedPlugins, type InstalledPlugin } from "./option-save.ts";
import { stagedHooksPath } from "./shared.ts";

/** The parts of an installation that determine whether it offers editable options. */
export type RecordOptions = Pick<
  PluginInstallRecord,
  "userConfig" | "resources" | "commandHook" | "enabled"
>;

/** A field the terminal can show. No secret has a current value here. */
export interface OptionField {
  readonly key: string;
  readonly option: UserConfigOption;
  readonly current?: string;
  /** Why the saved value is unusable. The reason never repeats it. */
  readonly problem?: string;
  readonly set: boolean;
}

/** The operation that requested the form. */
export type EditTrigger = "configure" | "install" | "enable";

/** A named plugin, optionally restricted to one installation. */
export interface EditTarget {
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope?: Scope;
}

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

/** A named command covers both versions. Install and enable ask about their own version only. */
async function schemaFor(
  cwd: string,
  target: EditTarget,
  installed: readonly InstalledPlugin[],
  trigger: EditTrigger,
): Promise<UserConfigSchema | undefined> {
  const schemas = await Promise.all(
    installed.map(async ({ record, scope }) => {
      const parsed = parseUserConfig(record.userConfig ?? {}, "installed");
      if (parsed.kind !== "ok") {
        return undefined;
      }

      const selected = target.scope === undefined || target.scope === scope;
      const showFixed =
        trigger !== "configure" ||
        (selected &&
          Object.values(parsed.schema).some(fixedChoice) &&
          (await commandHookFor(cwd, scope, target.plugin, record)));
      return { schema: parsed.schema, selected, showFixed };
    }),
  );
  const fields = new Map<string, UserConfigOption>();
  const sensitive = new Set<string>();
  for (const item of schemas) {
    if (item === undefined) {
      return undefined;
    }

    for (const [key, option] of Object.entries(item.schema)) {
      if (option.sensitive === true) {
        sensitive.add(key);
      }

      if (item.selected && (!fixedChoice(option) || item.showFixed)) {
        fields.set(key, option);
      }
    }
  }

  return Object.fromEntries(
    [...fields].map(([key, option]) => [
      key,
      sensitive.has(key) ? { ...option, sensitive: true } : option,
    ]),
  );
}

/** Reads the installed records without a lock. A failed read leaves the diagnostic to configure's list. */
async function recordsFor(cwd: string, target: EditTarget): Promise<readonly InstalledPlugin[]> {
  try {
    const all = await installedPlugins({ ...target, cwd }, SCOPES);
    const { scope } = target;
    if (scope === undefined) {
      return new Set(all.map(({ owner }) => owner.key)).size === 1 ? all : [];
    }

    const chosen = all.find((item) => item.scope === scope);
    return all.filter(({ owner }) => owner.key === chosen?.owner.key);
  } catch {
    return [];
  }
}

/** Only a saved, usable value outside the secrets file may prefill a field. */
function fieldsFor(
  schema: UserConfigSchema,
  saved: SavedPluginOptions,
  trigger: EditTrigger,
): OptionField[] {
  const { sensitive, values } = resolveOptions(schema, saved);
  const states = new Map(optionStatesOf(schema, saved).map((entry) => [entry.key, entry]));
  const fields: OptionField[] = [];
  for (const [key, option] of Object.entries(schema)) {
    const standing = states.get(key);
    const set = standing?.state === "set";
    if (trigger !== "configure" && set) {
      continue;
    }

    const current = set && !sensitive.has(key) ? values.get(key) : undefined;
    fields.push({
      key,
      option,
      set,
      ...(current !== undefined && { current }),
      ...(standing?.state === "not-usable" && { problem: standing.reason }),
    });
  }

  return fields;
}

/** Reads the form outside any lock. A save checks the source and declarations again under its lock. */
export async function readOptionEditor(
  cwd: string,
  target: EditTarget,
  trigger: EditTrigger,
): Promise<
  | {
      readonly expected: readonly InstalledPlugin[];
      readonly fields: readonly OptionField[];
    }
  | undefined
> {
  const expected = await recordsFor(cwd, target);
  const [first] = expected;
  if (first === undefined) {
    return undefined;
  }

  const schema = await schemaFor(cwd, target, expected, trigger);
  if (schema === undefined || Object.keys(schema).length === 0) {
    return undefined;
  }

  const saved = (await readSavedOptions(locationsFor("user", cwd))).of(first.owner);
  if (unreadFilesOf(saved).length > 0) {
    return undefined;
  }

  const fields = fieldsFor(schema, saved, trigger);
  if (
    fields.length === 0 ||
    (trigger === "install" &&
      !fields.some(({ option }) => option.required === true && option.default === undefined))
  ) {
    return undefined;
  }

  for (const { option } of fields) {
    // Only the copy for the form drops the default. The trigger above still needs it.
    if (option.sensitive) {
      delete option.default;
    }
  }

  return { expected, fields };
}
