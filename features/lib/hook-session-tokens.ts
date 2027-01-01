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

function projectFiles(fields: Record<string, unknown>): void {
  const file = fields.transcript_path;
  if (file === "") {
    assert.strictEqual("scratchpad_dir" in fields, false);
    assert.strictEqual("agent_transcript_path" in fields, false);
    return;
  }

  assert.ok(typeof file === "string" && path.isAbsolute(file));
  const folder = path.dirname(file);
  assert.match(folder, SESSION_FOLDER);
  assert.strictEqual(fields.scratchpad_dir, path.join(folder, "scratchpad"));
  assert.strictEqual(path.basename(file), "session.jsonl");
  delete fields.scratchpad_dir;
  fields.transcript_path = "{session file}";
  if ("agent_transcript_path" in fields) {
    const child = String(fields.agent_transcript_path);
    assert.strictEqual(path.dirname(child), folder);
    assert.match(path.basename(child), /^agent-[a-f0-9-]{36}\.jsonl$/u);
    fields.agent_transcript_path = "{child session file}";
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
  projectFiles(fields);
  if ("prompt_id" in fields) {
    assert.match(String(fields.prompt_id), UUID);
    delete fields.prompt_id;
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

// A prompt can embed several copies of the event, including JSON objects and
// quoted braces. Find the end of each copy independently of its optional fields.
function eventEnd(text: string, start: number): number {
  let quoted = false;
  let escaped = false;
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (escaped) {
      escaped = false;
    } else if (quoted && character === "\\") {
      escaped = true;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && character === "{") {
      depth += 1;
    } else if (!quoted && character === "}") {
      depth -= 1;
      if (depth === 0) {
        return index + 1;
      }
    }
  }

  assert.fail("unterminated hook event");
}

/** Projects the event in a command argument or HTTP body, keeping any surrounding prompt. */
export function projectHookText(text: string): string {
  if (!text.includes('"hook_event_name"')) {
    return text;
  }

  let result = "";
  let offset = 0;
  const prefix =
    /\{"session_id":"[^"]+","transcript_path":"[^"]*","cwd":"[^"]*","hook_event_name":/gu;
  for (const { index } of text.matchAll(prefix)) {
    const end = eventEnd(text, index);
    const event = JSON.parse(text.slice(index, end)) as HookRun["stdin"];
    result += text.slice(offset, index) + JSON.stringify(projectHookFields(event));
    offset = end;
  }

  return result + text.slice(offset);
}
