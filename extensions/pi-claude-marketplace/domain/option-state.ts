// domain/option-state.ts
//
// D-PO3-02: whether an option of a plugin is set. `configure`, `info`, and the
// install all read the state of an option here, so their numbers agree.
//
// An option is set when the user saved a value for it and the plugin gets a
// text that is not empty from that value. What a value may be is the rule of
// `domain/option-values.ts`, which `resolveOptions` applies (D-PO1-03). This
// module adds none.
//
// The module is in `domain/` because it is pure. It gives no saved value and no
// default (D-PO1-09).

import { resolveOptions, type ResolvedOptions, type UserConfigSchema } from "./user-config.ts";

import type {
  PluginOptionStanding,
  PluginOptionState,
  UnsetOptionCount,
} from "../shared/notification-types.ts";
import type { SavedPluginOptions } from "./option-values.ts";

/** Whether the user saved something under `key`, in either file (D-PO4-02). */
function isSaved(key: string, saved: SavedPluginOptions | undefined): boolean {
  return [saved, saved?.secrets].some((file) => file?.kind === "values" && file.values.has(key));
}

/**
 * Whether one declared option is set. An option that has only a default is not
 * set, as in Claude Code, also when that default is too long for a variable.
 */
function standingOf(
  key: string,
  saved: SavedPluginOptions | undefined,
  { values, refused }: ResolvedOptions,
): PluginOptionStanding {
  const refusal = refused?.get(key);
  if (refusal?.cause === "store") {
    return { state: "unreadable", reason: refusal.reason, file: refusal.file };
  }

  if (!isSaved(key, saved)) {
    return { state: "not-set" };
  }

  if (refusal !== undefined) {
    return { state: "not-usable", reason: refusal.reason };
  }

  return { state: values.get(key) === "" ? "not-set" : "set" };
}

/**
 * D-PO3-05: each declared option with its state, in the order of the manifest.
 * `saved` is what the user saved for the plugin, or `undefined` for nothing.
 */
export function optionStatesOf(
  schema: UserConfigSchema,
  saved: SavedPluginOptions | undefined,
): readonly PluginOptionState[] {
  const resolved = resolveOptions(schema, saved);
  return Object.entries(schema).map(([key, option]) => ({
    key,
    title: option.title,
    required: option.required === true,
    sensitive: option.sensitive === true,
    ...standingOf(key, saved, resolved),
  }));
}

/**
 * How many declared options are not set, and how many of those are required, or
 * `undefined` when every option is set. While the saved values cannot be read,
 * no option is set.
 */
export function unsetOptionsOf(
  schema: UserConfigSchema | undefined,
  saved: SavedPluginOptions,
): UnsetOptionCount | undefined {
  const unset = optionStatesOf(schema ?? {}, saved).filter(({ state }) => state !== "set");
  return unset.length === 0
    ? undefined
    : { count: unset.length, required: unset.filter(({ required }) => required).length };
}
