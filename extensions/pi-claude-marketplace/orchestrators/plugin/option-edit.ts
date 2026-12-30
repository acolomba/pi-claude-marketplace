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
import { SCOPES, type Scope } from "../../shared/types.ts";

import { installedPlugins, type InstalledPlugin } from "./option-save.ts";

import type { PluginInstallRecord } from "../../persistence/state-io.ts";

/** The parts of an installation that determine whether it offers editable options. */
export type RecordOptions = Pick<PluginInstallRecord, "userConfig" | "hookEntries">;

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

/** A fixed choice needs no input. The record names hook events but omits handler types. */
function editable(option: UserConfigOption, record: RecordOptions): boolean {
  return (
    option.options?.length !== 1 ||
    option.default !== option.options[0] ||
    record.hookEntries.length > 0
  );
}

/** Whether Configure can offer a field for this installation. */
export function hasEditableOptions(record: RecordOptions): boolean {
  const parsed = parseUserConfig(record.userConfig);
  return (
    parsed.kind === "ok" && Object.values(parsed.schema).some((option) => editable(option, record))
  );
}

/** A named command covers both versions. Install and enable ask about their own version only. */
function schemaFor(
  installed: readonly InstalledPlugin[],
  scope: Scope | undefined,
  trigger: EditTrigger,
): UserConfigSchema | undefined {
  const fields = new Map<string, UserConfigOption>();
  const sensitive = new Set<string>();
  for (const item of installed) {
    const { record } = item;
    const parsed = parseUserConfig(record.userConfig ?? {});
    if (parsed.kind !== "ok") {
      return undefined;
    }

    for (const [key, option] of Object.entries(parsed.schema)) {
      if (option.sensitive === true) {
        sensitive.add(key);
      }

      if (
        (scope === undefined || scope === item.scope) &&
        (trigger !== "configure" || editable(option, record))
      ) {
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

  const schema = schemaFor(expected, target.scope, trigger);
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
