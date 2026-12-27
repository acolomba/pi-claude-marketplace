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
// The module is in `domain/` because it is pure. It gives numbers and no key or
// value (D-PO1-09).

import { resolveOptions, type UserConfigSchema } from "./user-config.ts";

import type { UnsetOptionCount } from "../shared/notification-types.ts";
import type { SavedPluginOptions } from "./option-values.ts";

/**
 * How many declared options are not set, and how many of those are required, or
 * `undefined` when every option is set. A declared default sets no option, as
 * in Claude Code. While the saved values cannot be read, no option is set.
 */
export function unsetOptionsOf(
  schema: UserConfigSchema | undefined,
  saved: SavedPluginOptions,
): UnsetOptionCount | undefined {
  const { values } = resolveOptions(schema, saved);
  const isSet = (key: string): boolean =>
    saved.kind === "values" && saved.values.has(key) && (values.get(key) ?? "") !== "";
  const unset = Object.entries(schema ?? {}).filter(([key]) => !isSet(key));
  return unset.length === 0
    ? undefined
    : {
        count: unset.length,
        required: unset.filter(([, option]) => option.required === true).length,
      };
}
