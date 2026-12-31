import assert from "node:assert/strict";
import path from "node:path";

import type { HookRun } from "./hook-recorder.ts";

const SESSION_FOLDER = /[/\\]hook-sessions[/\\][a-f0-9-]{36}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MODEL_EVENTS = new Set([
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "Stop",
  "StopFailure",
  "SubagentStop",
]);

function optionalInput(event: string, key: string, value: unknown): boolean {
  switch (key) {
    case "error_details":
      return event === "StopFailure" && typeof value === "string";
    case "pricing":
      return event === "PostModelSwitch" && (value === "configured" || value === "catalog");
    case "session_crons":
    case "background_tasks":
      return (event === "Stop" || event === "SubagentStop") && Array.isArray(value);
    case "prompt_cache_likely_expired":
      return event === "SessionStart" && typeof value === "boolean";
    case "seconds_since_last_response":
    case "estimated_cache_write_usd":
    case "context_tokens":
      return event === "SessionStart" && typeof value === "number" && value >= 0;
    default:
      return false;
  }
}

// Existing tables distinguish a saved session from a temporary one. Validate
// the shared fields separately so every event table still checks its own fields.
export function projectHookFields(
  input: HookRun["stdin"],
  columns: readonly string[] = [],
): Record<string, unknown> {
  const fields = { ...input };
  const event = String(fields.hook_event_name);
  const file = fields.transcript_path;
  assert.ok(typeof file === "string" && path.isAbsolute(file));
  const folder = path.dirname(file);
  assert.match(folder, SESSION_FOLDER);
  assert.strictEqual(fields.scratchpad_dir, path.join(folder, "scratchpad"));
  delete fields.scratchpad_dir;
  const name = path.basename(file);
  assert.ok(name === "session.jsonl" || name === "temporary.jsonl");
  fields.transcript_path = name === "session.jsonl" ? "{session file}" : "";
  if ("prompt_id" in fields) {
    assert.match(String(fields.prompt_id), UUID);
    delete fields.prompt_id;
  }

  if ("agent_transcript_path" in fields) {
    const child = String(fields.agent_transcript_path);
    assert.strictEqual(path.dirname(child), folder);
    assert.match(path.basename(child), /^agent-[a-f0-9-]{36}\.jsonl$/u);
    fields.agent_transcript_path = "{child session file}";
  }

  if (MODEL_EVENTS.has(event) && fields.model !== undefined) {
    assert.ok(typeof fields.model === "string" && fields.model.length > 0);
    const size = (fields.context_window as { context_window_size?: number }).context_window_size;
    assert.ok(size && size > 0 && Number.isInteger(size));
    assert.deepStrictEqual(fields.context_window, { context_window_size: size });
    delete fields.context_window;
    if (!columns.includes("model")) {
      delete fields.model;
    }
  }

  if (event === "UserPromptSubmit") {
    assert.match(String(fields.source), /^(user|sdk|system)$/u);
    if (!columns.includes("source")) {
      delete fields.source;
    }
  }

  return Object.fromEntries(
    Object.entries(fields).filter(
      ([key, value]) =>
        !optionalInput(event, key, value) || columns.includes(key.replaceAll("_", " ")),
    ),
  );
}

/** Projects the event in a command argument or HTTP body, keeping any surrounding prompt. */
export function projectHookText(text: string): string {
  if (!text.includes('"hook_event_name"')) {
    return text;
  }

  return text.replaceAll(
    /\{"session_id":"[^"]+","transcript_path":"[^"]*","cwd":"[^"]*","hook_event_name":"[^"]+".*?,"scratchpad_dir":"[^"]+"(?:,"model":"[^"]+","context_window":\{"context_window_size":\d+\})?\}/gu,
    (event) => JSON.stringify(projectHookFields(JSON.parse(event) as HookRun["stdin"])),
  );
}
