import { lstat, realpath } from "node:fs/promises";
import path from "node:path";

import { workingFiles } from "../../platform/git.ts";

import { readFileHead } from "./bounded-read.ts";

import type { ExtensionContext, ToolCallEvent, ToolResultEvent } from "../../platform/pi-api.ts";

const MAX_PATHS = 2000;
const MAX_TEXT = 8192;
type Files = NonNullable<BashCapture["before"]>;

/** Snapshots belong to one session and expire with its tool timings. */
export interface BashCapture {
  before?: Map<string, { stamp: string; text?: string }> | undefined;
  shared?: boolean;
  skipped?: boolean;
}

async function snapshot(cwd: string): Promise<Files | undefined> {
  try {
    const root = await realpath(cwd);
    const paths = await workingFiles(root);
    if (paths.length > MAX_PATHS) {
      return undefined;
    }

    const files: Files = new Map();
    // Bound the number of open files even on a checkout with thousands of entries.
    for (let i = 0; i < paths.length; i += 32) {
      // eslint-disable-next-line no-await-in-loop -- each batch releases its handles before the next starts
      await Promise.all(
        paths.slice(i, i + 32).map(async (name) => {
          const file = path.resolve(root, name);
          const info = await lstat(file).catch(() => undefined);
          if (!info?.isFile() || (await realpath(file)) !== file) {
            return;
          }

          const stamp = `${info.size}:${info.mtimeMs}`;
          const head = await readFileHead(file, Math.min(info.size, MAX_TEXT));
          files.set(
            file,
            head.kind === "read" && !head.truncated && !head.text.includes("\0")
              ? { stamp, text: head.text }
              : { stamp },
          );
        }),
      );
    }

    return files;
  } catch {
    // A missing git or a non-repository must never prevent a Bash call.
    return undefined;
  }
}

/** Start recording after permission checks and before the tool touches the working tree. */
export async function beginBashChanges(
  captures: Map<string, BashCapture>,
  event: ToolCallEvent,
  ctx: ExtensionContext,
): Promise<void> {
  if (
    event.toolName !== "bash" ||
    process.env.CLAUDE_CODE_BASH_EDIT_DIFF !== "1" ||
    !ctx.isProjectTrusted()
  ) {
    return;
  }

  const capture: BashCapture = {};
  if (
    /\bgit\s+(?:checkout|switch|stash|restore|reset|rebase|merge|pull)\b/u.test(
      String(event.input.command),
    )
  ) {
    capture.skipped = true;
  } else {
    for (const active of captures.values()) {
      active.shared = true;
      capture.shared = true;
    }

    captures.set(event.toolCallId, capture);
    capture.before = await snapshot(ctx.cwd);
    return;
  }

  captures.set(event.toolCallId, capture);
}

function lines(text: string): string[] {
  return text === "" ? [] : text.replace(/\n$/u, "").split("\n");
}

function patch(filePath: string, before?: string, after?: string) {
  const old = lines(before ?? "");
  const next = lines(after ?? "");
  return {
    filePath,
    ...(before === undefined ? { created: true } : {}),
    ...(after === undefined ? { deleted: true } : {}),
    hunks: [
      {
        oldStart: old.length === 0 ? 0 : 1,
        oldLines: old.length,
        newStart: next.length === 0 ? 0 : 1,
        newLines: next.length,
        lines: [...old.map((line) => "-" + line), ...next.map((line) => "+" + line)],
      },
    ],
  };
}

function unchanged(before: Files, after: Files, file: string): boolean {
  const a = before.get(file);
  const b = after.get(file);
  return a?.text === b?.text && (a?.text !== undefined || a?.stamp === b?.stamp);
}

function previewable(file: ReturnType<Files["get"]>): boolean {
  return !file || file.text !== undefined;
}

function changes(before: Files, after: Files) {
  const changedFiles: string[] = [];
  const createdFiles: string[] = [];
  const deletedFiles: string[] = [];
  const files: ReturnType<typeof patch>[] = [];
  let total = 0;
  for (const file of [...new Set([...before.keys(), ...after.keys()])].sort((left, right) =>
    left.localeCompare(right),
  )) {
    const a = before.get(file);
    const b = after.get(file);
    if (unchanged(before, after, file)) {
      continue;
    }

    total++;
    if (total > 200) {
      continue;
    }

    changedFiles.push(file);
    if (!a) {
      createdFiles.push(file);
    }

    if (!b) {
      deletedFiles.push(file);
    }

    if (files.length < 5 && previewable(a) && previewable(b)) {
      files.push(patch(file, a?.text, b?.text));
    }
  }

  return {
    changedFiles,
    files,
    moreFiles: total - files.length,
    ...(createdFiles.length ? { createdFiles } : {}),
    ...(deletedFiles.length ? { deletedFiles } : {}),
  };
}

/** Consume the snapshot once, even for a failed tool. */
export async function endBashChanges(
  captures: Map<string, BashCapture>,
  event: ToolResultEvent,
  ctx: ExtensionContext,
): Promise<{
  hookBashDiff?:
    { skipped: true } | { unavailable: true } | (ReturnType<typeof changes> & { shared?: true });
}> {
  const capture = captures.get(event.toolCallId);
  captures.delete(event.toolCallId);
  if (!capture || event.isError) {
    return {};
  }

  if (capture.skipped) {
    return { hookBashDiff: { skipped: true } };
  }

  const after = await snapshot(ctx.cwd);
  if (!capture.before || !after) {
    return { hookBashDiff: { unavailable: true } };
  }

  const diff = changes(capture.before, after);
  return diff.changedFiles.length === 0
    ? {}
    : { hookBashDiff: { ...diff, ...(capture.shared ? { shared: true } : {}) } };
}
