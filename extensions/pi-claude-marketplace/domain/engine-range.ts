import { gtr, satisfies, validRange } from "semver";

import { displayText } from "../shared/display-text.ts";
import { EngineRangeError } from "../shared/errors.ts";

import { CLAUDE_CODE_VERSION } from "./claude-code-version.ts";

import type { EngineMisfit } from "../shared/errors.ts";

const KEY = "claude-code";
const MAX_RANGE = 4096;

function usable(engines: unknown): string | undefined {
  if (
    typeof engines !== "object" ||
    engines === null ||
    Array.isArray(engines) ||
    !Object.hasOwn(engines, KEY)
  ) {
    return undefined;
  }

  // An own key on a JSON object can hold any value.
  const range = (engines as Record<string, unknown>)[KEY];
  if (typeof range !== "string" || range.length > MAX_RANGE || range.trim() === "") {
    return undefined;
  }

  return validRange(range) === null ? undefined : range;
}

/** Returns the first usable declaration when it excludes the followed release. */
export function engineMisfit(
  manifestEngines: unknown,
  entryEngines: unknown,
  version: string = CLAUDE_CODE_VERSION,
): EngineMisfit | undefined {
  const range = usable(manifestEngines) ?? usable(entryEngines);
  if (range === undefined || satisfies(version, range)) {
    return undefined;
  }

  return { range: displayText(range, 200), needsNewer: !gtr(version, range) };
}

function needs(plugin: string, version: string | undefined, misfit: EngineMisfit): string {
  const shown = version === undefined ? "" : ` ${displayText(version, 64)}`;
  return `"${plugin}"${shown} needs Claude Code ${misfit.range}. This extension follows Claude Code ${CLAUDE_CODE_VERSION}.`;
}

/** Builds a refusal with the version and a suggested remedy. */
export function engineRangeError(
  plugin: string,
  version: string | undefined,
  misfit: EngineMisfit,
): EngineRangeError {
  const way = misfit.needsNewer
    ? "Update pi-claude-marketplace."
    : "A newer version of the plugin may fit.";
  return new EngineRangeError(`${needs(plugin, version, misfit)} ${way}`, {
    plugin,
    version,
    misfit,
  });
}

/** Explains why an incompatible local plugin still installs. */
export function localFolderEngineNote(
  plugin: string,
  version: string | undefined,
  misfit: EngineMisfit,
): string {
  return `${needs(plugin, version, misfit)} It is installed anyway, because its marketplace is a local folder.`;
}
