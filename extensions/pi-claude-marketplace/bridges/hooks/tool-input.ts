import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { decodeSearchInput, toHookSearchInput } from "./tool-input-search.ts";

type Input = Record<string, unknown>;

/** The outcome of validating a hook's proposed replacement input. */
export type DecodedToolInput =
  | { readonly kind: "accepted"; readonly input: Record<string, unknown> }
  | { readonly kind: "ignored"; readonly category: "shape" | "field" | "value" };

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_TIMEOUT_SECONDS = 2_147_483.647;

function record(input: unknown): input is Input {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

function expandedPath(input: string, home: string): string {
  if (input === "~") {
    return home;
  }

  if (input.startsWith("~/")) {
    return path.join(home, input.slice(2));
  }

  if (input.startsWith("file://")) {
    return fileURLToPath(input);
  }

  return input;
}

/**
 * The absolute path a Pi file tool uses for `input`, as Pi's `resolvePath`
 * computes it: `~` and a `~/` prefix expand to `home`, a `file://` URL is
 * decoded, and a relative path is placed in `cwd`. A leading `@` and Unicode
 * spaces stay as written (D-PFL-02). That is the path `write` opens and the
 * one the other file tools try first. When Pi finds an existing file only by
 * a variant spelling, the hook still names the spelling the model wrote, as
 * Claude Code passes the tool input as written.
 */
export function requestedPath(input: string, cwd: string, home: string): string {
  return path.resolve(cwd, expandedPath(input, home));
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

function accepted(input: Input): DecodedToolInput {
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
