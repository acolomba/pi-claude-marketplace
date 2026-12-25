// orchestrators/run-settings/run-entry.ts
//
// D-RG5-02 / FMRUN-03: the run record keeps the level to restore in Pi's
// session file, so a session that a killed Pi left at a skill's level gets
// its own level back when it starts again. Pi resumes a session at the level
// of its last `thinking_level_change` entry, which is the skill's level after
// such a crash.
//
// FMRUN-05 / D-RG7-04: an open entry of a run that a typed start switched to
// a model also holds the model to restore and the model the record switched
// to, each as its provider and id, so a session that a killed Pi left on a
// skill's model gets its own model back. Pi resumes a session on the model of
// its last `model_change` entry. An open entry without them heals the level
// only.
//
// The entry holds its state, two thinking levels, and those two models,
// nothing else: JSON mode prints every appended entry. Anyone who can write
// the session file can forge an entry, so only the last entry of this type on
// the branch counts, and one that does not parse counts as none.

import Type from "typebox";
import { Compile } from "typebox/compile";

import type { ExtensionContext } from "../../platform/pi-api.ts";

/** The custom type of the run record's session entries. */
export const RUN_SETTINGS_ENTRY_TYPE = "claude-run-settings";

const LEVEL = Type.Union([
  Type.Literal("off"),
  Type.Literal("minimal"),
  Type.Literal("low"),
  Type.Literal("medium"),
  Type.Literal("high"),
  Type.Literal("xhigh"),
  Type.Literal("max"),
]);

const MODEL = Type.Object(
  { provider: Type.String(), id: Type.String() },
  { additionalProperties: false },
);

const RUN_SETTINGS_ENTRY = Type.Union([
  Type.Object(
    {
      state: Type.Literal("open"),
      restore: LEVEL,
      set: LEVEL,
      restoreModel: Type.Optional(MODEL),
      model: Type.Optional(MODEL),
    },
    { additionalProperties: false },
  ),
  Type.Object({ state: Type.Literal("closed") }, { additionalProperties: false }),
]);

const RUN_SETTINGS_ENTRY_VALIDATOR = Compile(RUN_SETTINGS_ENTRY);

/**
 * The data of a run settings entry: an open record with the session's level
 * to restore and the level the record set, and for a run that switched the
 * model the model to restore and the model it set, or a closed one.
 */
export type RunSettingsEntry = Type.Static<typeof RUN_SETTINGS_ENTRY>;

/** The entries of a session branch, from its root to its leaf. */
export type SessionBranch = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;

/**
 * The data of the last run settings entry of `branch`, or `undefined` when
 * the branch has none or that last entry does not parse. An earlier entry
 * never counts.
 */
export function lastRunSettingsEntry(branch: SessionBranch): RunSettingsEntry | undefined {
  for (const entry of [...branch].reverse()) {
    if (entry.type === "custom" && entry.customType === RUN_SETTINGS_ENTRY_TYPE) {
      return RUN_SETTINGS_ENTRY_VALIDATOR.Check(entry.data) ? entry.data : undefined;
    }
  }

  return undefined;
}
