import { gtr, satisfies, validRange } from "semver";

import { displayText } from "../shared/display-text.ts";
import { EngineRangeError } from "../shared/errors.ts";

import { CLAUDE_CODE_VERSION } from "./claude-code-version.ts";

import type { EngineMisfit } from "../shared/errors.ts";

const KEY = "claude-code";
const MAX_RANGE = 4096;

/** The original offer that an earlier release replaces. */
export interface PassedOverRelease {
  readonly version: string | undefined;
  readonly misfit: EngineMisfit;
}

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

function remedy(misfit: EngineMisfit): string {
  return misfit.needsNewer
    ? "Update pi-claude-marketplace."
    : "A newer version of the plugin may fit.";
}

function needs(subject: string, version: string | undefined, misfit: EngineMisfit): string {
  const shown = version === undefined ? "" : ` ${displayText(version, 64)}`;
  return `${subject}${shown} needs Claude Code ${misfit.range}. This extension follows Claude Code ${CLAUDE_CODE_VERSION}.`;
}

/** Builds a refusal with the version and a suggested remedy. */
export function engineRangeError(
  plugin: string,
  version: string | undefined,
  misfit: EngineMisfit,
): EngineRangeError {
  const sentence = needs(`"${plugin}"`, version, misfit);
  return new EngineRangeError(`${sentence} ${remedy(misfit)}`, {
    plugin,
    version,
    misfit,
  });
}

/** Explains why the installed tag differs from the original offer. */
export function earlierReleaseNote(
  installedVersion: string,
  passedOver: PassedOverRelease,
): string {
  const offer =
    passedOver.version === undefined
      ? "The release that the marketplace offers"
      : `Release ${displayText(passedOver.version, 64)}`;
  return `${displayText(installedVersion, 64)} is the newest release that works with Claude Code ${CLAUDE_CODE_VERSION}. ${offer} needs Claude Code ${passedOver.misfit.range}.`;
}

/** Explains why an incompatible local plugin still installs. */
export function localFolderEngineNote(
  plugin: string,
  version: string | undefined,
  misfit: EngineMisfit,
): string {
  const sentence = needs(`"${plugin}"`, version, misfit);
  return `${sentence} It is installed anyway, because its marketplace is a local folder.`;
}

/** Explains the mismatch without predicting which release an install will choose. */
export function engineInfoNote(
  version: string | undefined,
  misfit: EngineMisfit,
  keepsRunning: boolean,
): string {
  const subject = version === undefined ? "The plugin" : "version";
  return `${needs(subject, version, misfit)} ${remedy(misfit)}${keepsRunning ? " The installed plugin keeps running." : ""}`;
}
