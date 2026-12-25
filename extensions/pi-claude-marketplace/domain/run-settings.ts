// domain/run-settings.ts
//
// FMRUN-01 / D-RG5-02: the settings that a skill or command's frontmatter
// gives the run it starts. A value that does not parse gives no setting, so
// the session keeps its own. FMRUN-02 / D-RG5-04: the `disallowed-tools`
// entries are the run's tool limits. FMRUN-05 / D-RG7-01: the `model` value
// is kept as written, trimmed, and the edge resolves it at a typed start.

import { CLAUDE_EFFORTS } from "./argument-substitution.ts";
import { toolListEntries } from "./tool-list.ts";

import type { ClaudeEffort } from "./argument-substitution.ts";

/** The settings of one start of a run, from the frontmatter of what started it. */
export interface RunSettings {
  readonly effort: ClaudeEffort | undefined;
  /** The `disallowed-tools` entries, in their order, each once. */
  readonly limits: readonly string[];
  /** The `model` value, trimmed, when it is a string that is not blank. */
  readonly model?: string;
}

/** An effort word trimmed and in lower case, with Claude Code's `med` read as `medium`. */
export function effortWord(raw: string): string {
  const lower = raw.trim().toLowerCase();
  return lower === "med" ? "medium" : lower;
}

/**
 * D-RG5-02: the effort that a frontmatter `effort` value names, or
 * `undefined` for any other value: a word that is no effort (`off` and
 * `minimal` included), an integer, a list, or a mapping.
 */
export function parseSkillEffort(raw: unknown): ClaudeEffort | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }

  const word = effortWord(raw);
  return CLAUDE_EFFORTS.find((effort) => effort === word);
}

function modelValue(raw: unknown): string | undefined {
  const value = typeof raw === "string" ? raw.trim() : "";
  return value === "" ? undefined : value;
}

/**
 * FMRUN-01: the run settings that a frontmatter sets, or `undefined` when it
 * sets none. Only the frontmatter's own keys count.
 */
export function runSettingsOf(
  frontmatter: Readonly<Record<string, unknown>>,
): RunSettings | undefined {
  const effort = Object.hasOwn(frontmatter, "effort")
    ? parseSkillEffort(frontmatter.effort)
    : undefined;
  const limits = Object.hasOwn(frontmatter, "disallowed-tools")
    ? [...new Set(toolListEntries(frontmatter["disallowed-tools"]))]
    : [];
  const model = Object.hasOwn(frontmatter, "model") ? modelValue(frontmatter.model) : undefined;
  if (effort === undefined && limits.length === 0 && model === undefined) {
    return undefined;
  }

  return model === undefined ? { effort, limits } : { effort, limits, model };
}
