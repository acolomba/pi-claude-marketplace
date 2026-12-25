// D-RG10-02: JSON mode prints every appended entry. Store only identities,
// slots and a one-way digest. Anyone who can write the session file can
// forge a start, so replay checks it against the staged skill and plugin state.

import { createHash } from "node:crypto";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../shared/debug-log.ts";

import type { ExtensionAPI } from "../platform/pi-api.ts";
import type { SessionBranch } from "./run-settings/run-entry.ts";

/** The session entry type of the skill hooks history. */
export const SKILL_HOOKS_ENTRY_TYPE = "claude-skill-hooks";

const OWNER = {
  scope: Type.Union([Type.Literal("user"), Type.Literal("project")]),
  marketplace: Type.String(),
  plugin: Type.String(),
};
const SKILL = { ...OWNER, skill: Type.String() };
const CLOSED = { additionalProperties: false };
const ENTRY = Type.Union([
  Type.Object(
    { kind: Type.Literal("started"), ...SKILL, digest: Type.String({ pattern: "^[0-9a-f]{64}$" }) },
    CLOSED,
  ),
  Type.Object(
    {
      kind: Type.Literal("spent"),
      ...SKILL,
      event: Type.String(),
      group: Type.Integer({ minimum: 0 }),
      handler: Type.Integer({ minimum: 0 }),
    },
    CLOSED,
  ),
  Type.Object(
    { kind: Type.Literal("removed"), ...OWNER, skill: Type.Optional(Type.String()) },
    CLOSED,
  ),
  Type.Object({ kind: Type.Literal("boundary") }, CLOSED),
]);
const VALIDATOR = Compile(ENTRY);
/** One event of the skill hooks history. */
export type SkillHooksEntry = Type.Static<typeof ENTRY>;

/** A start that no later entry ended, with the slots spent since it. */
export type LiveSkillStart = Omit<Extract<SkillHooksEntry, { kind: "started" }>, "kind"> & {
  readonly spent: ReadonlySet<string>;
};

/** Appends `entry` to the session. */
export function appendSkillHooksEntry(
  pi: Pick<ExtensionAPI, "appendEntry">,
  entry: SkillHooksEntry,
): void {
  // eslint-disable-next-line no-restricted-syntax -- D-RG10-02: a session state entry, not an output; JOUT-01 covers the notification entries
  pi.appendEntry(SKILL_HOOKS_ENTRY_TYPE, entry);
}

/** Reads the valid entries after the last boundary, in branch order. */
export function skillHooksEntriesSinceBoundary(branch: SessionBranch): readonly SkillHooksEntry[] {
  const entries: SkillHooksEntry[] = [];
  for (const entry of [...branch].reverse()) {
    if (entry.type !== "custom" || entry.customType !== SKILL_HOOKS_ENTRY_TYPE) {
      continue;
    }

    if (!VALIDATOR.Check(entry.data)) {
      hookDebugLog("invalid skill hooks entry", "skill-hooks");
      continue;
    }

    if (entry.data.kind === "boundary") {
      break;
    }

    entries.push(entry.data);
  }

  return entries.reverse();
}

function canonicalJson(value: unknown): string {
  try {
    return JSON.stringify(value, (_key, item: unknown) => {
      if (typeof item === "object" && item !== null && !Array.isArray(item)) {
        return Object.fromEntries(
          Object.keys(item)
            // eslint-disable-next-line sonarjs/no-alphabetical-sort -- D-RG10-02 requires locale-independent UTF-16 code unit order
            .sort()
            .map((key) => [key, Reflect.get(item, key)]),
        );
      }

      return typeof item === "function" || typeof item === "symbol" ? null : (item ?? null);
    });
  } catch {
    // A value outside JSON cannot occur in a staged record.
    return "null";
  }
}

/**
 * D-RG10-02: sort object keys by UTF-16 code unit and preserve array order.
 * Changing this form can invalidate old digests and register fewer hooks,
 * never more.
 */
export function skillHooksDigest(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

/** The scope, plugin, and skill that a start belongs to. */
export type SkillIdentity = Pick<LiveSkillStart, "scope" | "marketplace" | "plugin" | "skill">;

/** Gives the map key of one skill identity. */
export function skillStartKey({ scope, marketplace, plugin, skill }: SkillIdentity): string {
  return JSON.stringify([scope, marketplace, plugin, skill]);
}

/** Deletes the starts that `removal` names and tells whether it deleted any. */
export function removeSkillStarts<T extends SkillIdentity>(
  starts: Map<string, T>,
  removal: Extract<SkillHooksEntry, { kind: "removed" }>,
): boolean {
  const before = starts.size;
  for (const [key, start] of starts) {
    if (
      start.scope === removal.scope &&
      start.marketplace === removal.marketplace &&
      start.plugin === removal.plugin &&
      (removal.skill === undefined || start.skill === removal.skill)
    ) {
      starts.delete(key);
    }
  }

  return starts.size !== before;
}

/** Folds `entries` into the live starts, in start order. */
export function liveSkillStarts(entries: readonly SkillHooksEntry[]): readonly LiveSkillStart[] {
  const starts = new Map<string, LiveSkillStart & { spent: Set<string> }>();
  for (const entry of entries) {
    if (entry.kind === "boundary") {
      starts.clear();
    } else if (entry.kind === "removed") {
      removeSkillStarts(starts, entry);
    } else if (entry.kind === "spent") {
      starts.get(skillStartKey(entry))?.spent.add(`${entry.event}|${entry.group}|${entry.handler}`);
    } else {
      const { scope, marketplace, plugin, skill, digest } = entry;
      const key = skillStartKey(entry);
      starts.delete(key);
      starts.set(key, { scope, marketplace, plugin, skill, digest, spent: new Set() });
    }
  }

  return [...starts.values()];
}
