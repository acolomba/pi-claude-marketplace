import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { decodeSearchInput, toHookSearchInput } from "./tool-input-search.ts";

type Input = Record<string, unknown>;

/** The outcome of validating a hook's proposed replacement input. */
export type DecodedToolInput =
  | { readonly kind: "accepted"; readonly input: Record<string, unknown> }
  | { readonly kind: "ignored"; readonly category: "shape" | "field" | "value" };

/** The keys a hook rewrite may never hold. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_TIMEOUT_SECONDS = 2_147_483.647;
const UNICODE_SPACES = /[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g;

function record(input: unknown): input is Input {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

const WINDOWS_SHELL_DRIVE = /^\/(?:mnt\/|cygdrive\/)?([a-z])(?:\/(.*))?$/i;

// On Windows, Pi's tools open a Git Bash, MSYS, Cygwin, or WSL drive path,
// such as `/c/a` or `/mnt/c/a`, as `C:\a`.
function windowsShellPath(input: string): string {
  const match =
    input.startsWith("//") || input.includes("\\") ? null : WINDOWS_SHELL_DRIVE.exec(input);
  if (match === null) {
    return input;
  }

  const [, drive = "", suffix = ""] = match;
  return `${drive.toUpperCase()}:\\${suffix.replaceAll("/", "\\")}`;
}

/**
 * The path that one of Pi's tools opens for `input`, read as Pi's
 * `resolveToCwd` reads it on the platform of `pathApi`.
 */
export function requestedPath(
  input: string,
  cwd: string,
  home: string,
  pathApi: typeof path = path,
): string {
  const windows = pathApi.sep === "\\";
  let normalized = input.replace(UNICODE_SPACES, " ");
  if (normalized.startsWith("@")) {
    normalized = normalized.slice(1);
  }

  if (windows) {
    normalized = windowsShellPath(normalized);
  }

  if (normalized === "~") {
    normalized = home;
  } else if (normalized.startsWith("~/") || (windows && normalized.startsWith("~\\"))) {
    normalized = pathApi.join(home, normalized.slice(2));
  }

  if (normalized.startsWith("file://")) {
    normalized = fileURLToPath(normalized, { windows });
  }

  return pathApi.resolve(cwd, normalized);
}

/**
 * The file that a path names when one of Pi's tools opens it, as
 * `requestedPath` reads it. A file URL that does not convert gives its text
 * read against `cwd`: Pi's tools refuse that URL, so it opens no file. A
 * tool limit, an `if` path rule, and the start of a skill that the model
 * reads judge the path with it (D-RG5-05).
 */
export function toolPath(
  input: string,
  cwd: string,
  home: string,
  pathApi: typeof path = path,
): string {
  try {
    return requestedPath(input, cwd, home, pathApi);
  } catch (_error: unknown) {
    return pathApi.resolve(cwd, input);
  }
}

function toHookFileInput(tool: "read" | "write", input: Input, cwd: string, home: string): Input {
  if (typeof input.path !== "string") {
    return input;
  }

  const mapped: Input = { file_path: requestedPath(input.path, cwd, home) };
  if (tool === "read") {
    if (input.offset !== undefined) {
      mapped.offset = input.offset;
    }

    if (input.limit !== undefined) {
      mapped.limit = input.limit;
    }
  } else {
    mapped.content = input.content;
  }

  return mapped;
}

function toHookShellInput(input: Input): Input {
  const mapped: Input = { command: input.command };
  if (input.timeout !== undefined) {
    mapped.timeout = (input.timeout as number) * 1000;
  }

  return mapped;
}

/** Gives a built-in hook Claude's single-call input while leaving custom schemas alone. */
export function toHookToolInput(
  nativeToolName: string,
  input: unknown,
  cwd: string,
  home: string,
): unknown {
  if (!record(input)) {
    return input;
  }

  if (nativeToolName === "read" || nativeToolName === "write") {
    return toHookFileInput(nativeToolName, input, cwd, home);
  }

  if (nativeToolName === "bash" || nativeToolName === "powershell") {
    return toHookShellInput(input);
  }

  if (nativeToolName === "find" || nativeToolName === "grep") {
    return toHookSearchInput(nativeToolName, input);
  }

  return input;
}

/** The decoded form of a rewrite that applies, with the tool's own input. */
export function accepted(input: Record<string, unknown>): DecodedToolInput {
  return { kind: "accepted", input };
}

function validLine(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

function decodeReadFields(candidate: Input, native: Input): DecodedToolInput {
  if (candidate.offset !== undefined && !validLine(candidate.offset)) {
    return { kind: "ignored", category: "value" };
  }

  if (candidate.limit !== undefined && !validLine(candidate.limit)) {
    return { kind: "ignored", category: "value" };
  }

  if (candidate.offset !== undefined) {
    native.offset = candidate.offset;
  }

  if (candidate.limit !== undefined) {
    native.limit = candidate.limit;
  }

  return accepted(native);
}

function decodeWriteFields(candidate: Input, native: Input): DecodedToolInput {
  if (typeof candidate.content !== "string") {
    return { kind: "ignored", category: "value" };
  }

  native.content = candidate.content;
  return accepted(native);
}

function decodeFileInput(
  tool: "read" | "write",
  candidate: Input,
  cwd: string,
  home: string,
): DecodedToolInput {
  const allowed =
    tool === "read"
      ? new Set(["file_path", "offset", "limit", "pages"])
      : new Set(["file_path", "content"]);
  if (Object.keys(candidate).some((key) => !allowed.has(key))) {
    return { kind: "ignored", category: "field" };
  }

  if (typeof candidate.file_path !== "string" || candidate.file_path.length === 0) {
    return { kind: "ignored", category: "value" };
  }

  if (tool === "read" && candidate.pages !== undefined && candidate.pages !== "") {
    return { kind: "ignored", category: "field" };
  }

  let resolvedPath: string;
  try {
    resolvedPath = requestedPath(candidate.file_path, cwd, home);
  } catch (_error: unknown) {
    return { kind: "ignored", category: "value" };
  }

  const native: Input = { path: resolvedPath };
  return tool === "read"
    ? decodeReadFields(candidate, native)
    : decodeWriteFields(candidate, native);
}

function decodeShellInput(candidate: Input): DecodedToolInput {
  const allowed = new Set([
    "command",
    "timeout",
    "description",
    "run_in_background",
    "dangerouslyDisableSandbox",
  ]);
  if (Object.keys(candidate).some((key) => !allowed.has(key))) {
    return { kind: "ignored", category: "field" };
  }

  if (
    typeof candidate.command !== "string" ||
    (candidate.description !== undefined && typeof candidate.description !== "string") ||
    (candidate.run_in_background !== undefined && candidate.run_in_background !== false) ||
    (candidate.dangerouslyDisableSandbox !== undefined &&
      candidate.dangerouslyDisableSandbox !== false) ||
    (candidate.timeout !== undefined &&
      (typeof candidate.timeout !== "number" ||
        !Number.isFinite(candidate.timeout) ||
        candidate.timeout <= 0 ||
        candidate.timeout / 1000 === 0 ||
        candidate.timeout / 1000 > MAX_TIMEOUT_SECONDS))
  ) {
    return { kind: "ignored", category: "value" };
  }

  const native: Input = { command: candidate.command };
  if (candidate.timeout !== undefined) {
    native.timeout = candidate.timeout / 1000;
  }

  return accepted(native);
}

function decodeLsInput(candidate: Input): DecodedToolInput {
  if (Object.keys(candidate).some((key) => key !== "path" && key !== "limit")) {
    return { kind: "ignored", category: "field" };
  }

  if (
    (candidate.path !== undefined && typeof candidate.path !== "string") ||
    (candidate.limit !== undefined && !validLine(candidate.limit))
  ) {
    return { kind: "ignored", category: "value" };
  }

  return accepted(candidate);
}

/** Validates a complete hook rewrite before any native input is replaced. */
export function decodeHookToolInput(
  nativeToolName: string,
  originalInput: Record<string, unknown>,
  candidate: unknown,
  cwd: string,
  home: string,
): DecodedToolInput {
  if (!record(candidate)) {
    return { kind: "ignored", category: "shape" };
  }

  if (Object.keys(candidate).some((key) => UNSAFE_KEYS.has(key))) {
    return { kind: "ignored", category: "field" };
  }

  if (isDeepStrictEqual(candidate, toHookToolInput(nativeToolName, originalInput, cwd, home))) {
    return accepted(originalInput);
  }

  if (nativeToolName === "read" || nativeToolName === "write") {
    return decodeFileInput(nativeToolName, candidate, cwd, home);
  }

  if (nativeToolName === "bash" || nativeToolName === "powershell") {
    return decodeShellInput(candidate);
  }

  if (nativeToolName === "find" || nativeToolName === "grep") {
    return decodeSearchInput(nativeToolName, originalInput, candidate);
  }

  if (nativeToolName === "ls") {
    return decodeLsInput(candidate);
  }

  return accepted(candidate);
}
