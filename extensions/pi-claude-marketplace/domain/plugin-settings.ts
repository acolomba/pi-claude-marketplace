import path from "node:path";

import { stripBom } from "../shared/bom.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { isErrnoException } from "../shared/errors.ts";

import {
  isAbsenceError,
  locateManifestCandidate,
  type ManifestBoundary,
} from "./manifest-containment.ts";

export interface HonoredSettings {
  readonly agent?: string;
  readonly subagentStatusLine?: { readonly type: "command"; readonly command: string };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function honoredSettings(value: unknown): HonoredSettings | undefined {
  if (!isObject(value)) {
    return undefined;
  }

  const { agent, subagentStatusLine: line } = value;
  const settings = typeof agent === "string" ? { agent } : undefined;
  if (isObject(line) && line.type === "command" && typeof line.command === "string") {
    return { ...settings, subagentStatusLine: { type: "command", command: line.command } };
  }

  return settings;
}

function ignored(boundary: ManifestBoundary, reason: string): void {
  hookDebugLog(`settings.json of ${boundary.pluginRoot}: counts as no file, ${reason}`, "plugins");
}

function unreadable(boundary: ManifestBoundary, error: unknown): void {
  if (!isAbsenceError(error)) {
    const code = isErrnoException(error) ? error.code : "unknown";
    ignored(boundary, `it cannot be read (${code})`);
  }
}

async function readSettingsFile(
  boundary: ManifestBoundary,
  readText: (path: string) => Promise<string>,
): Promise<HonoredSettings | undefined> {
  const location = await locateManifestCandidate(
    boundary,
    path.join(boundary.pluginRoot, "settings.json"),
  );
  if (location.kind === "absent") {
    return undefined;
  }

  if (location.kind === "escapes") {
    ignored(boundary, "a link leads out of the plugin");
    return undefined;
  }

  if (location.kind === "unresolvable") {
    unreadable(boundary, location.error);
    return undefined;
  }

  let text: string;
  try {
    text = await readText(location.path);
  } catch (error) {
    unreadable(boundary, error);
    return undefined;
  }

  let value: unknown;
  try {
    value = JSON.parse(stripBom(text));
  } catch {
    ignored(boundary, "it is no JSON");
    return undefined;
  }

  if (!isObject(value)) {
    ignored(boundary, "it is no object");
    return undefined;
  }

  return honoredSettings(value);
}

/**
 * D-CPL5-10: a file with any honored key wins as a whole over plugin.json.
 * readText must reject non-regular files with ENOENT before opening them,
 * so a pipe cannot block the resolver.
 */
export async function readPluginSettings(
  boundary: ManifestBoundary,
  manifest: Readonly<Record<string, unknown>> | null,
  readText: (path: string) => Promise<string>,
): Promise<HonoredSettings | undefined> {
  return (await readSettingsFile(boundary, readText)) ?? honoredSettings(manifest?.settings);
}
