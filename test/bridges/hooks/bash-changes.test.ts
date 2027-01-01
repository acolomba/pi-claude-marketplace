import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import {
  beginBashChanges,
  endBashChanges,
  type BashCapture,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/bash-changes.ts";
import { createGitTestRepository } from "../../platform/git-test-repository.ts";
import { makeCtx } from "../../platform/mock-pi.ts";

import type {
  ToolCallEvent,
  ToolResultEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function enable(t: TestContext) {
  const previous = process.env.CLAUDE_CODE_BASH_EDIT_DIFF;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.CLAUDE_CODE_BASH_EDIT_DIFF;
    } else {
      process.env.CLAUDE_CODE_BASH_EDIT_DIFF = previous;
    }
  });
  process.env.CLAUDE_CODE_BASH_EDIT_DIFF = "1";
}

function call(command: string, id = "a"): ToolCallEvent {
  return { type: "tool_call", toolCallId: id, toolName: "bash", input: { command } };
}

function result(id = "a"): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: id,
    toolName: "bash",
    input: { command: "edit" },
    content: [],
    isError: false,
    details: undefined,
  };
}

test("reports created, edited and removed files with their own before and after text", async (t) => {
  // arrange
  enable(t);
  const { dir } = await createGitTestRepository(t, { boundary: "local" });
  const captures = new Map<string, BashCapture>();
  const { ctx } = makeCtx(dir);
  const a = path.join(dir, "a");
  const b = path.join(dir, "b");
  const c = path.join(dir, "c");
  await writeFile(a, "old\n");
  await writeFile(b, "gone");
  await writeFile(path.join(dir, "bin"), "\0");
  await beginBashChanges(captures, call("edit"), ctx);
  await beginBashChanges(captures, call("ls", "other"), ctx);
  await writeFile(a, "new\n");
  await rm(b);
  await writeFile(c, "created");
  await writeFile(path.join(dir, "bin"), "\0new");

  // act
  const changes = await endBashChanges(captures, result(), ctx);

  // assert
  assert.deepStrictEqual(changes, {
    hookBashDiff: {
      shared: true,
      changedFiles: [a, b, path.join(dir, "bin"), c],
      createdFiles: [c],
      deletedFiles: [b],
      moreFiles: 1,
      files: [
        {
          filePath: a,
          hunks: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ["-old", "+new"] }],
        },
        {
          filePath: b,
          deleted: true,
          hunks: [{ oldStart: 1, oldLines: 1, newStart: 0, newLines: 0, lines: ["-gone"] }],
        },
        {
          filePath: c,
          created: true,
          hunks: [{ oldStart: 0, oldLines: 0, newStart: 1, newLines: 1, lines: ["+created"] }],
        },
      ],
    },
  });
  assert.deepStrictEqual(await endBashChanges(captures, result(), ctx), {});
});

test("limits changed paths to 200 and previews to five", async (t) => {
  // arrange
  enable(t);
  const { dir } = await createGitTestRepository(t, { boundary: "local" });
  const { ctx } = makeCtx(dir);
  const captures = new Map<string, BashCapture>();
  await beginBashChanges(captures, call("edit"), ctx);
  await Promise.all(
    Array.from({ length: 201 }, (_, i) => writeFile(path.join(dir, "added" + String(i)), "item")),
  );

  // act
  const { hookBashDiff } = await endBashChanges(captures, result(), ctx);

  // assert
  assert.ok(hookBashDiff && "files" in hookBashDiff);
  assert.strictEqual(hookBashDiff.files.length, 5);
  assert.strictEqual(hookBashDiff.changedFiles.length, 200);
  assert.strictEqual(hookBashDiff.moreFiles, 196);
});

test("omits unchanged trees and ignores deleted entries in the index", async (t) => {
  // arrange
  enable(t);
  const { dir } = await createGitTestRepository(t, { boundary: "local" });
  const { ctx } = makeCtx(dir);
  await rm(path.join(dir, "README.md"));
  const captures = new Map<string, BashCapture>();
  await beginBashChanges(captures, call("ls"), ctx);

  // act
  const changes = await endBashChanges(captures, result(), ctx);

  // assert
  assert.deepStrictEqual(changes, {});
});

test("distinguishes a skipped checkout from an unavailable repository", async (t) => {
  // arrange
  enable(t);
  const { dir } = await createGitTestRepository(t, { boundary: "local" });
  const { ctx } = makeCtx(path.join(dir, "outside"));
  await mkdir(ctx.cwd);
  const captures = new Map<string, BashCapture>();
  await beginBashChanges(captures, call("git checkout main"), ctx);
  await beginBashChanges(captures, call("edit", "b"), ctx);

  // act
  const skipped = await endBashChanges(captures, result(), ctx);
  const missing = await endBashChanges(captures, result("b"), ctx);

  // assert
  assert.deepStrictEqual(skipped, { hookBashDiff: { skipped: true } });
  assert.deepStrictEqual(missing, { hookBashDiff: { unavailable: true } });
});

test("does not record files when disabled or for an untrusted project", async (t) => {
  // arrange
  enable(t);
  const { ctx } = makeCtx("/project");
  const captures = new Map<string, BashCapture>();

  // act
  await beginBashChanges(captures, call("ls"), { ...ctx, isProjectTrusted: () => false });
  process.env.CLAUDE_CODE_BASH_EDIT_DIFF = "0";
  await beginBashChanges(captures, call("edit"), ctx);

  // assert
  assert.strictEqual(captures.size, 0);
});

test("reports an incomplete snapshot on an oversized checkout", async (t) => {
  // arrange
  enable(t);
  const { dir } = await createGitTestRepository(t, { boundary: "local" });
  const { ctx } = makeCtx(dir);
  const captures = new Map<string, BashCapture>();
  await Promise.all(
    Array.from({ length: 2001 }, (_, i) => writeFile(path.join(dir, "file" + String(i)), "")),
  );

  // act
  await beginBashChanges(captures, call("edit"), ctx);

  // assert
  assert.deepStrictEqual(await endBashChanges(captures, result(), ctx), {
    hookBashDiff: { unavailable: true },
  });
});
