// Unit test for the UserPromptSubmit payload translator (PAYL-01 / D-60-04, D-PG6-09).

import assert from "node:assert/strict";
import test from "node:test";

import { translateUserPromptSubmit } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-submit.ts";

import type { UserPromptSubmitStdin } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-submit.ts";
import type { TranslationContext } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";
import type { InputEvent } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

test("emits the complete UserPromptSubmit envelope with the prompt text", () => {
  // arrange
  const event = {
    type: "input",
    text: "hello world",
    source: "interactive",
  } satisfies InputEvent;
  const context = {
    sessionId: "session-prompt",
    transcriptPath: "/sessions/session-prompt.jsonl",
    cwd: "/workspace/project",
  } satisfies TranslationContext;
  const expectedEvent = {
    type: "input",
    text: "hello world",
    source: "interactive",
  } satisfies InputEvent;
  const expectedContext = {
    sessionId: "session-prompt",
    transcriptPath: "/sessions/session-prompt.jsonl",
    cwd: "/workspace/project",
  } satisfies TranslationContext;
  const expectedPayload = {
    session_id: "session-prompt",
    transcript_path: "/sessions/session-prompt.jsonl",
    cwd: "/workspace/project",
    hook_event_name: "UserPromptSubmit",
    prompt: "hello world",
    source: "user",
  } satisfies UserPromptSubmitStdin;
  const expectedKeys = [
    "session_id",
    "transcript_path",
    "cwd",
    "hook_event_name",
    "prompt",
    "source",
  ];

  // act
  const promptPayload = translateUserPromptSubmit(event, context);

  // assert
  assert.deepStrictEqual(promptPayload, expectedPayload);
  assert.deepStrictEqual(Object.keys(promptPayload), expectedKeys);
  assert.deepStrictEqual(event, expectedEvent);
  assert.deepStrictEqual(context, expectedContext);
});

test("preserves a multi-line prompt in the complete UserPromptSubmit envelope", () => {
  // arrange
  const event = {
    type: "input",
    text: "line 1\nline 2\nline 3",
    source: "interactive",
  } satisfies InputEvent;
  const context = {
    sessionId: "session-multi-line",
    transcriptPath: "/sessions/session-multi-line.jsonl",
    cwd: "/workspace/multi-line",
  } satisfies TranslationContext;
  const expectedEvent = {
    type: "input",
    text: "line 1\nline 2\nline 3",
    source: "interactive",
  } satisfies InputEvent;
  const expectedContext = {
    sessionId: "session-multi-line",
    transcriptPath: "/sessions/session-multi-line.jsonl",
    cwd: "/workspace/multi-line",
  } satisfies TranslationContext;
  const expectedPayload = {
    session_id: "session-multi-line",
    transcript_path: "/sessions/session-multi-line.jsonl",
    cwd: "/workspace/multi-line",
    hook_event_name: "UserPromptSubmit",
    prompt: "line 1\nline 2\nline 3",
    source: "user",
  } satisfies UserPromptSubmitStdin;
  const expectedKeys = [
    "session_id",
    "transcript_path",
    "cwd",
    "hook_event_name",
    "prompt",
    "source",
  ];

  // act
  const promptPayload = translateUserPromptSubmit(event, context);

  // assert
  assert.deepStrictEqual(promptPayload, expectedPayload);
  assert.deepStrictEqual(Object.keys(promptPayload), expectedKeys);
  assert.deepStrictEqual(event, expectedEvent);
  assert.deepStrictEqual(context, expectedContext);
});

test("preserves an empty prompt in the complete UserPromptSubmit envelope", () => {
  // arrange
  const event = {
    type: "input",
    text: "",
    source: "interactive",
  } satisfies InputEvent;
  const context = {
    sessionId: "session-empty-prompt",
    transcriptPath: "/sessions/session-empty-prompt.jsonl",
    cwd: "/workspace/empty-prompt",
  } satisfies TranslationContext;
  const expectedEvent = {
    type: "input",
    text: "",
    source: "interactive",
  } satisfies InputEvent;
  const expectedContext = {
    sessionId: "session-empty-prompt",
    transcriptPath: "/sessions/session-empty-prompt.jsonl",
    cwd: "/workspace/empty-prompt",
  } satisfies TranslationContext;
  const expectedPayload = {
    session_id: "session-empty-prompt",
    transcript_path: "/sessions/session-empty-prompt.jsonl",
    cwd: "/workspace/empty-prompt",
    hook_event_name: "UserPromptSubmit",
    prompt: "",
    source: "user",
  } satisfies UserPromptSubmitStdin;
  const expectedKeys = [
    "session_id",
    "transcript_path",
    "cwd",
    "hook_event_name",
    "prompt",
    "source",
  ];

  // act
  const promptPayload = translateUserPromptSubmit(event, context);

  // assert
  assert.deepStrictEqual(promptPayload, expectedPayload);
  assert.deepStrictEqual(Object.keys(promptPayload), expectedKeys);
  assert.deepStrictEqual(event, expectedEvent);
  assert.deepStrictEqual(context, expectedContext);
});

test("preserves a multi-byte prompt in the complete UserPromptSubmit envelope", () => {
  // arrange
  const event = {
    type: "input",
    text: "こんにちは、世界 🌍 café",
    source: "interactive",
  } satisfies InputEvent;
  const context = {
    sessionId: "session-multi-byte-prompt",
    transcriptPath: "/sessions/session-multi-byte-prompt.jsonl",
    cwd: "/workspace/multi-byte-prompt",
  } satisfies TranslationContext;
  const expectedEvent = {
    type: "input",
    text: "こんにちは、世界 🌍 café",
    source: "interactive",
  } satisfies InputEvent;
  const expectedContext = {
    sessionId: "session-multi-byte-prompt",
    transcriptPath: "/sessions/session-multi-byte-prompt.jsonl",
    cwd: "/workspace/multi-byte-prompt",
  } satisfies TranslationContext;
  const expectedPayload = {
    session_id: "session-multi-byte-prompt",
    transcript_path: "/sessions/session-multi-byte-prompt.jsonl",
    cwd: "/workspace/multi-byte-prompt",
    hook_event_name: "UserPromptSubmit",
    prompt: "こんにちは、世界 🌍 café",
    source: "user",
  } satisfies UserPromptSubmitStdin;
  const expectedKeys = [
    "session_id",
    "transcript_path",
    "cwd",
    "hook_event_name",
    "prompt",
    "source",
  ];

  // act
  const promptPayload = translateUserPromptSubmit(event, context);

  // assert
  assert.deepStrictEqual(promptPayload, expectedPayload);
  assert.deepStrictEqual(Object.keys(promptPayload), expectedKeys);
  assert.deepStrictEqual(event, expectedEvent);
  assert.deepStrictEqual(context, expectedContext);
});

test("sends the session title after the prompt and no model (D-PG6-09)", () => {
  // arrange
  const event = {
    type: "input",
    text: "hello",
    source: "interactive",
  } satisfies InputEvent;
  const context = {
    sessionId: "session-named-prompt",
    transcriptPath: "/sessions/session-named-prompt.jsonl",
    cwd: "/workspace/named-prompt",
    model: "sonnet-5",
    sessionTitle: "Release prep",
  } satisfies TranslationContext;
  const expectedPayload = {
    session_id: "session-named-prompt",
    transcript_path: "/sessions/session-named-prompt.jsonl",
    cwd: "/workspace/named-prompt",
    hook_event_name: "UserPromptSubmit",
    prompt: "hello",
    source: "user",
    session_title: "Release prep",
  } satisfies UserPromptSubmitStdin;
  const expectedKeys = [
    "session_id",
    "transcript_path",
    "cwd",
    "hook_event_name",
    "prompt",
    "source",
    "session_title",
  ];

  // act
  const promptPayload = translateUserPromptSubmit(event, context);

  // assert
  assert.deepStrictEqual(promptPayload, expectedPayload);
  assert.deepStrictEqual(Object.keys(promptPayload), expectedKeys);
});

test("D-PG6-10: sends no effort from a context that holds one, as UserPromptSubmit carries none upstream", () => {
  // arrange
  const context = {
    sessionId: "session-effort",
    transcriptPath: "/sessions/session-effort.jsonl",
    cwd: "/workspace/effort",
    effort: { level: "max" },
  } satisfies TranslationContext;

  // act
  const payload = translateUserPromptSubmit(
    { type: "input", text: "hello", source: "interactive" },
    context,
  );

  // assert
  assert.strictEqual(Object.hasOwn(payload, "effort"), false);
});

for (const [source, mode, author] of [
  ["interactive", "print", "sdk"],
  ["interactive", "json", "sdk"],
  ["rpc", "rpc", "sdk"],
  ["extension", "tui", "system"],
] as const) {
  test(`reports ${author} for ${source} input in ${mode} mode and describes only the image type`, () => {
    // arrange
    const extension = { mode } as NonNullable<TranslationContext["extension"]>;
    const event = {
      type: "input",
      source,
      text: "look",
      images: [{ type: "image", mimeType: "image/png", data: "secret" }],
    } satisfies InputEvent;

    // act
    const prompt = translateUserPromptSubmit(event, {
      cwd: "/p",
      sessionId: "s",
      transcriptPath: "",
      extension,
    });

    // assert
    assert.deepStrictEqual(prompt, {
      session_id: "s",
      cwd: "/p",
      transcript_path: "",
      hook_event_name: "UserPromptSubmit",
      prompt: "look",
      source: author,
      attachments: [{ type: "image", media_type: "image/png" }],
    });
  });
}

test("leaves the author out of an event with no Pi source", () => {
  // arrange
  const event = { type: "input", text: "look" } as InputEvent;

  // act
  const prompt = translateUserPromptSubmit(event, {
    sessionId: "s",
    cwd: "/p",
    transcriptPath: "",
  });

  // assert
  assert.deepStrictEqual(prompt, {
    session_id: "s",
    transcript_path: "",
    cwd: "/p",
    hook_event_name: "UserPromptSubmit",
    prompt: "look",
  });
});
