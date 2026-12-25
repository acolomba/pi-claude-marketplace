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

function expandedPath(input: string, home: string, pathApi: typeof path): string {
  const windows = pathApi.sep === "\\";
  const native = windows ? windowsShellPath(input) : input;
  if (native === "~") {
    return home;
  }

  if (native.startsWith("~/") || (windows && native.startsWith("~\\"))) {
    return pathApi.join(home, native.slice(2));
  }

  return native.startsWith("file://") ? fileURLToPath(native, { windows }) : native;
}

/**
 * The absolute path a Pi file tool uses for `input`, as Pi's `resolvePath`
 * computes it on the platform of `pathApi`: `~` and a `~/` prefix expand to
 * `home`, a `file://` URL is decoded, and a relative path is placed in `cwd`.
 * A leading `@` and Unicode spaces stay as written (D-PFL-02). That is the
 * path `write` opens and the one the other file tools try first. When Pi
 * finds an existing file only by a variant spelling, the hook still names the
 * spelling the model wrote, as Claude Code passes the tool input as written.
 */
export function requestedPath(
  input: string,
  cwd: string,
  home: string,
  pathApi: typeof path = path,
): string {
  return pathApi.resolve(cwd, expandedPath(input, home, pathApi));
}

const UNICODE_SPACES = /[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g;

// The spellings that Pi's file tools try for one text, in Pi's order: as
// written, then the forms that macOS gives a name a model types otherwise.
function macSpellings(text: string): readonly string[] {
  const decomposed = text.normalize("NFD");
  return [
    text,
    text.replace(/ (AM|PM)\./gi, "\u202f$1."),
    decomposed,
    text.replaceAll("'", "\u2019"),
    decomposed.replaceAll("'", "\u2019"),
  ];
}

function spellings(text: string): readonly string[] {
  return [...macSpellings(text), ...macSpellings(text.replace(UNICODE_SPACES, " "))];
}

/**
 * Every file that one of Pi's tools may open for `input`, each once. The
 * first is the path as written, read as `requestedPath` reads it. A read, an
 * edit, and a search that find no such file try the other spellings in turn
 * (Pi's `readCandidates`), so a tool limit, an `if` path rule, and the start
 * of a skill that the model reads judge all of them (D-RG5-05, D-PFL-02). A
 * file URL that does not convert gives its text read against `cwd`: Pi's
 * tools refuse that URL, so it opens no file.
 */
export function toolPaths(
  input: string,
  cwd: string,
  home: string,
  pathApi: typeof path = path,
): readonly [string, ...string[]] {
  let written: string;
  try {
    written = requestedPath(input, cwd, home, pathApi);
  } catch (_error: unknown) {
    return [pathApi.resolve(cwd, input)];
  }

  // A URL's decoded path is varied. Only the given text is varied otherwise,
  // never the folder it is placed in.
  const text = input.startsWith("file://") ? written : input;
  const files = spellings(text).map((spelling) => requestedPath(spelling, cwd, home, pathApi));
  return [written, ...new Set(files.filter((file) => file !== written))];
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
