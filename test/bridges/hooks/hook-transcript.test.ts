import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, test } from "node:test";

import {
  hookTranscript,
  readTranscriptBranch,
  savedHookTranscript,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

describe("readTranscriptBranch", () => {
  test("keeps only complete entries on the active branch", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "transcript-branch-");
    const file = join(cwd, "child.jsonl");
    const root = { id: "a", parentId: null };
    const abandoned = { id: "b", parentId: "a" };
    const last = { id: "c", parentId: "a" };
    await writeFile(
      file,
      [null, { id: "header" }, root, abandoned, last].map((row) => JSON.stringify(row)).join("\n") +
        "\n{",
    );

    // act
    const branch = await readTranscriptBranch(file);

    // assert
    assert.deepStrictEqual(branch, [root, last]);
  });

  test("gives an empty branch when another session has no readable file", async () => {
    // arrange
    const file = "";

    // act
    const branch = await readTranscriptBranch(file);

    // assert
    assert.deepStrictEqual(branch, []);
  });
});

describe("savedHookTranscript", () => {
  test("uses the saved working directory and skips a malformed historical tool call", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "saved-hook-");
    const file = join(cwd, "session.jsonl");
    const folder = join(cwd, "parent");
    const entries = [
      { type: "session", cwd: folder, id: "s" },
      {
        type: "message",
        id: "a",
        parentId: null,
        message: {
          role: "assistant",
          content: [
            { type: "toolCall", id: "broken", name: "read", arguments: { path: "file:///bad%ZZ" } },
            { type: "toolCall", id: "valid", name: "read", arguments: { path: "README" } },
          ],
        },
      },
      { type: "message", id: "b", parentId: "a", message: { role: "user", content: "next" } },
    ];
    await writeFile(file, entries.map((entry) => JSON.stringify(entry)).join("\n"));

    // act
    const text = await savedHookTranscript(file, "s");

    // assert
    const lines = text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { cwd: string; message: { content: unknown } });
    assert.deepStrictEqual(
      lines.map(({ cwd: directory }) => directory),
      [folder, folder],
    );
    assert.deepStrictEqual(
      lines.map(({ message }) => message.content),
      [
        [
          {
            type: "tool_use",
            id: "valid",
            name: "Read",
            input: { file_path: join(folder, "README") },
          },
        ],
        "next",
      ],
    );
  });

  test("never borrows another session's folder for an unreadable header", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "bad-header-");
    const file = join(cwd, "session.jsonl");
    const partial = join(cwd, "partial.jsonl");
    await writeFile(file, '{"type":"session","cwd":"relative"}');
    await writeFile(partial, "{");

    // act
    const snapshots = await Promise.all(
      [file, partial, ""].map((source) => savedHookTranscript(source, "s")),
    );

    // assert
    assert.deepStrictEqual(snapshots, ["", "", ""]);
  });
});

describe("hookTranscript", () => {
  test("keeps a user message with several text blocks in order", () => {
    // arrange
    const content = [
      { type: "text", text: "one" },
      { type: "text", text: "two" },
    ];
    const branch = [{ type: "message", message: { role: "user", content } }];

    // act
    const line = hookTranscript(branch, "s", "/work");

    // assert
    assert.deepStrictEqual((JSON.parse(line) as { message: unknown }).message, {
      role: "user",
      content,
    });
  });

  test("writes linked Claude conversation lines without the model's private data", () => {
    // arrange
    const branch = [
      { type: "custom", data: "secret" },
      { type: "message", message: { role: "custom", content: "private" } },
      { type: "message", id: "1", timestamp: "a", message: { role: "user", content: "ask" } },
      {
        type: "message",
        id: "2",
        timestamp: "b",
        message: {
          role: "assistant",
          model: "m",
          content: [
            { type: "thinking", thinking: "private" },
            { type: "text", text: "run", signature: "private" },
            { type: "toolCall", id: "x", name: "bash", arguments: { command: "echo hi" } },
          ],
          usage: { input: 10, output: 2, cacheRead: 3, cacheWrite: 4 },
        },
      },
      {
        type: "message",
        id: "3",
        timestamp: "c",
        message: {
          role: "toolResult",
          toolCallId: "x",
          isError: false,
          content: [{ type: "text", text: "hi" }],
        },
      },
      {
        type: "message",
        id: "4",
        timestamp: "d",
        message: { role: "user", content: [{ type: "text", text: "again" }] },
      },
      { type: "message", id: "5", timestamp: "e", message: { role: "assistant", content: null } },
    ];

    // act
    const lines = hookTranscript(branch, "s", "/work");

    // assert
    assert.strictEqual(
      lines,
      [
        {
          type: "user",
          message: { role: "user", content: "ask" },
          uuid: "1",
          parentUuid: null,
          sessionId: "s",
          cwd: "/work",
          timestamp: "a",
        },
        {
          type: "assistant",
          message: {
            role: "assistant",
            type: "message",
            model: "m",
            content: [
              { type: "text", text: "run" },
              { type: "tool_use", id: "x", name: "Bash", input: { command: "echo hi" } },
            ],
            usage: {
              input_tokens: 10,
              output_tokens: 2,
              cache_read_input_tokens: 3,
              cache_creation_input_tokens: 4,
            },
          },
          uuid: "2",
          parentUuid: "1",
          sessionId: "s",
          cwd: "/work",
          timestamp: "b",
        },
        {
          type: "user",
          message: {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: "x",
                is_error: false,
                content: "hi",
              },
            ],
          },
          uuid: "3",
          parentUuid: "2",
          sessionId: "s",
          cwd: "/work",
          timestamp: "c",
        },
        {
          type: "user",
          message: { role: "user", content: "again" },
          uuid: "4",
          parentUuid: "3",
          sessionId: "s",
          cwd: "/work",
          timestamp: "d",
        },
        {
          type: "assistant",
          message: { role: "assistant", type: "message", content: [], usage: {} },
          uuid: "5",
          parentUuid: "4",
          sessionId: "s",
          cwd: "/work",
          timestamp: "e",
        },
      ]
        .map((row) => JSON.stringify(row))
        .join("\n") + "\n",
    );
  });
});
