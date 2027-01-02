import assert from "node:assert/strict";
import test from "node:test";

import { buildPayload } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { makeCtx } from "../../platform/mock-pi.ts";
import { piModel } from "../../platform/pi-model-seed.ts";
import { restoreEnvironmentAfter } from "../../platform/process-environment.ts";

import type { TranslationContext } from "../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";
import type { DispatchableEvent } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

const translationContext = {
  sessionId: "payload-session",
  transcriptPath: "/sessions/payload-session.jsonl",
  cwd: "/workspace",
} satisfies TranslationContext;

/**
 * One dispatchable event's payload probe.
 *
 * `diagnosedOmissions` and `benignOmission` are drivers, not expectations:
 * each names a field the case deletes from an otherwise complete envelope so
 * that `buildPayload`'s own WR-03 debug output can say whether the module
 * treats that field as required. The expectation is the wording the module
 * emits, so an edit to its required-field table changes the observed lines and
 * fails the case.
 *
 * `benignOmission` is the control for the same probe: a field the envelope
 * carries that the module does not require. Its omission must stay silent,
 * which is also the whole contract for the six events whose required set is
 * empty.
 */
interface PayloadCase {
  readonly claudeEvent: DispatchableEvent;
  readonly diagnosedOmissions: readonly string[];
  readonly benignOmission: string;
  readonly envelope: () => Record<string, unknown>;
  readonly payloadFields: Readonly<Record<string, unknown>>;
}

const PAYLOAD_CASES: readonly PayloadCase[] = [
  {
    claudeEvent: "PreSkillShellCommand",
    diagnosedOmissions: ["toolName", "input", "toolCallId", "commandName", "invokedBy"],
    benignOmission: "type",
    envelope: () => ({
      type: "tool_call",
      toolName: "bash",
      input: { command: "echo hello" },
      toolCallId: "id:preamble-1",
      commandName: "demo:run",
      invokedBy: "claude",
    }),
    payloadFields: {
      tool_name: "Bash",
      tool_input: { command: "echo hello" },
      tool_use_id: "id:preamble-1",
      command_name: "demo:run",
      invoked_by: "claude",
      command_source: "plugin",
    },
  },
  {
    claudeEvent: "InstructionsLoaded",
    diagnosedOmissions: ["file_path", "memory_type", "load_reason"],
    benignOmission: "content",
    envelope: () => ({
      file_path: "/workspace/AGENTS.md",
      memory_type: "Project",
      load_reason: "compact",
      content: "private",
    }),
    payloadFields: {
      file_path: "/workspace/AGENTS.md",
      memory_type: "Project",
      load_reason: "compact",
    },
  },
  {
    claudeEvent: "FileChanged",
    diagnosedOmissions: ["file_path", "event"],
    benignOmission: "content",
    envelope: () => ({ file_path: "/workspace/.env", event: "change", content: "private" }),
    payloadFields: { file_path: "/workspace/.env", event: "change" },
  },
  {
    claudeEvent: "SessionStart",
    diagnosedOmissions: [],
    benignOmission: "source",
    envelope: () => ({ source: "resume" }),
    payloadFields: { source: "resume" },
  },
  {
    claudeEvent: "UserPromptSubmit",
    diagnosedOmissions: ["text"],
    benignOmission: "source",
    envelope: () => ({ type: "input", text: "payload prompt", source: "rpc" }),
    payloadFields: { prompt: "payload prompt", source: "sdk" },
  },
  {
    claudeEvent: "PreToolUse",
    diagnosedOmissions: ["toolName", "input", "toolCallId"],
    benignOmission: "type",
    envelope: () => ({
      type: "tool_call",
      toolCallId: "call-pre",
      toolName: "bash",
      input: { command: "true" },
    }),
    payloadFields: { tool_name: "Bash", tool_input: { command: "true" }, tool_use_id: "call-pre" },
  },
  {
    claudeEvent: "PostToolUse",
    diagnosedOmissions: ["toolName", "input", "toolCallId"],
    benignOmission: "type",
    envelope: () => ({
      type: "tool_result",
      toolCallId: "call-post",
      toolName: "bash",
      input: { command: "true" },
      content: [],
      isError: false,
    }),
    payloadFields: {
      tool_name: "Bash",
      tool_input: { command: "true" },
      tool_use_id: "call-post",
      tool_response: { interrupted: false, structuredContent: [] },
    },
  },
  {
    claudeEvent: "PostToolUseFailure",
    diagnosedOmissions: ["toolName", "input", "toolCallId"],
    benignOmission: "type",
    envelope: () => ({
      type: "tool_result",
      toolCallId: "call-failed",
      toolName: "bash",
      input: { command: "false" },
      content: [{ type: "text", text: "failed" }],
      isError: true,
    }),
    payloadFields: {
      tool_name: "Bash",
      tool_input: { command: "false" },
      tool_use_id: "call-failed",
      error: "failed",
      is_interrupt: false,
    },
  },
  {
    claudeEvent: "PreCompact",
    diagnosedOmissions: [],
    benignOmission: "customInstructions",
    envelope: () => ({ reason: "manual", customInstructions: "Keep tests." }),
    payloadFields: { trigger: "manual", custom_instructions: "Keep tests." },
  },
  {
    claudeEvent: "PostCompact",
    diagnosedOmissions: [],
    benignOmission: "fromExtension",
    envelope: () => ({
      reason: "manual",
      compactionEntry: { summary: "compacted" },
      fromExtension: true,
    }),
    payloadFields: { trigger: "manual", compact_summary: "compacted" },
  },
  {
    claudeEvent: "SessionEnd",
    diagnosedOmissions: [],
    benignOmission: "type",
    envelope: () => ({ type: "session_shutdown", reason: "reload" }),
    payloadFields: { reason: "reload" },
  },
  {
    claudeEvent: "Stop",
    diagnosedOmissions: [],
    benignOmission: "stop_hook_active",
    envelope: () => ({ last_assistant_message: "done", stop_hook_active: true }),
    payloadFields: { last_assistant_message: "done", stop_hook_active: true },
  },
  {
    claudeEvent: "StopFailure",
    diagnosedOmissions: [],
    benignOmission: "error_details",
    envelope: () => ({ error: "rate_limit", error_details: "slow down" }),
    payloadFields: { error: "rate_limit", error_details: "slow down" },
  },
  {
    claudeEvent: "UserPromptExpansion",
    diagnosedOmissions: ["command_name", "command_args"],
    benignOmission: "command_source",
    envelope: () => ({ command_name: "demo:build", command_args: "", command_source: "skill" }),
    payloadFields: {
      expansion_type: "slash_command",
      command_name: "demo:build",
      command_args: "",
      command_source: "skill",
      prompt: "/demo:build",
    },
  },
  {
    claudeEvent: "PreModelSwitch",
    diagnosedOmissions: ["to_model", "source"],
    benignOmission: "from_model",
    envelope: () => ({ to_model: "next", requested_model: "next", source: "sdk" }),
    payloadFields: { to_model: "next", requested_model: "next", source: "sdk" },
  },
  {
    claudeEvent: "PostModelSwitch",
    diagnosedOmissions: ["to_model", "source"],
    benignOmission: "from_model",
    envelope: () => ({
      from_model: "claude-sonnet-4-6",
      to_model: "claude-opus-4-6",
      requested_model: "claude-opus-4-6",
      source: "command",
      context_tokens: 0,
    }),
    payloadFields: {
      from_model: "claude-sonnet-4-6",
      to_model: "claude-opus-4-6",
      requested_model: "claude-opus-4-6",
      source: "command",
      context_tokens: 0,
    },
  },
  {
    claudeEvent: "SubagentStart",
    diagnosedOmissions: ["agent_id", "agent_type"],
    // The child's task is not a field of the event's stdin.
    benignOmission: "prompt",
    envelope: () => ({ agent_id: "child-session", agent_type: "demo:reviewer", prompt: "Review" }),
    payloadFields: { agent_id: "child-session", agent_type: "demo:reviewer" },
  },
  {
    claudeEvent: "SubagentStop",
    diagnosedOmissions: ["agent_id", "agent_type", "stop_hook_active"],
    benignOmission: "last_assistant_message",
    envelope: () => ({
      agent_id: "child-session",
      agent_type: "demo:reviewer",
      stop_hook_active: false,
      last_assistant_message: "Reviewed.",
      agent_transcript_path: "/sessions/child-session.jsonl",
    }),
    payloadFields: {
      agent_id: "child-session",
      agent_type: "demo:reviewer",
      stop_hook_active: false,
      last_assistant_message: "Reviewed.",
      agent_transcript_path: "/sessions/child-session.jsonl",
    },
  },
  {
    claudeEvent: "WorktreeCreate",
    diagnosedOmissions: ["name"],
    benignOmission: "agent",
    envelope: () => ({ name: "review", agent: "demo:reviewer" }),
    payloadFields: { name: "review" },
  },
  {
    claudeEvent: "Notification",
    diagnosedOmissions: ["message", "notification_type"],
    // D-RG9-02: a title is never part of the event's stdin.
    benignOmission: "title",
    envelope: () => ({
      message: "Claude is waiting for your input",
      notification_type: "idle_prompt",
      title: "Claude Code",
    }),
    payloadFields: {
      message: "Claude is waiting for your input",
      notification_type: "idle_prompt",
    },
  },
];

function withoutField(envelope: Record<string, unknown>, field: string): Record<string, unknown> {
  Reflect.deleteProperty(envelope, field);
  return envelope;
}

for (const payloadCase of PAYLOAD_CASES) {
  test(`builds the ${payloadCase.claudeEvent} payload with its own translator (PAYL-01)`, (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    const payload = buildPayload(
      payloadCase.claudeEvent,
      payloadCase.envelope(),
      translationContext,
    );

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "payload-session",
      transcript_path: "/sessions/payload-session.jsonl",
      cwd: "/workspace",
      hook_event_name: payloadCase.claudeEvent,
      ...payloadCase.payloadFields,
    });
    assert.deepStrictEqual(logged, []);
  });

  test(
    "probes each " +
      payloadCase.claudeEvent +
      " envelope field against buildPayload's own required-field diagnostic",
    (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const missingFieldLine = (omittedField: string): string =>
        `[hooks] buildPayload: ${payloadCase.claudeEvent} event missing required field ` +
        `"${omittedField}"; partial envelope likely`;
      const omissions = [...payloadCase.diagnosedOmissions, payloadCase.benignOmission];
      const expectedLines = [
        ...payloadCase.diagnosedOmissions.map((omittedField) => [missingFieldLine(omittedField)]),
        [],
      ];
      // Every probe leaves the never-throws contract intact: the translator
      // still runs after a miss.
      const expectedEventNames = omissions.map(() => payloadCase.claudeEvent);

      // act
      const observed = omissions.map((omittedField) => {
        logged.length = 0;
        const payload = buildPayload(
          payloadCase.claudeEvent,
          withoutField(payloadCase.envelope(), omittedField),
          translationContext,
        ) as { readonly hook_event_name: string };
        return { lines: [...logged], eventName: payload.hook_event_name };
      });

      // assert
      assert.deepStrictEqual(
        observed.map(({ lines }) => lines),
        expectedLines,
      );
      assert.deepStrictEqual(
        observed.map(({ eventName }) => eventName),
        expectedEventNames,
      );
    },
  );
}

test("diagnoses a null event before its translator throws on it", (t) => {
  // arrange
  const logged = captureDebugLog(t);

  // act & assert
  assert.throws(
    () => buildPayload("UserPromptSubmit", null, translationContext),
    (error: unknown) => error instanceof TypeError,
  );
  assert.deepStrictEqual(logged, [
    "[hooks] buildPayload: UserPromptSubmit event is null, not an object; partial envelope likely",
  ]);
});

test("diagnoses a non-object event and still builds its partial payload", (t) => {
  // arrange
  const logged = captureDebugLog(t);

  // act
  const payload = buildPayload("UserPromptSubmit", 42, translationContext);

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "payload-session",
    transcript_path: "/sessions/payload-session.jsonl",
    cwd: "/workspace",
    hook_event_name: "UserPromptSubmit",
    prompt: undefined,
  });
  assert.deepStrictEqual(logged, [
    "[hooks] buildPayload: UserPromptSubmit event is number, not an object; partial envelope likely",
  ]);
});

test("the acting model and session facts accompany a translated tool call", () => {
  // arrange
  const extension = { ...makeCtx("/workspace").ctx, model: piModel(true) };
  const sessionInput = { promptId: "p", scratchpad: "/scratch", transcript: "/transcript" };

  // act
  const payload = buildPayload(
    "PreToolUse",
    { toolName: "bash", toolCallId: "x", input: { command: "echo hi" } },
    { ...translationContext, extension, sessionInput },
  );

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "payload-session",
    transcript_path: "/sessions/payload-session.jsonl",
    cwd: "/workspace",
    hook_event_name: "PreToolUse",
    tool_name: "Bash",
    tool_input: { command: "echo hi" },
    tool_use_id: "x",
    prompt_id: "p",
    scratchpad_dir: "/scratch",
    model: "faux-1",
    context_window: { context_window_size: 128000 },
  });
});

test("the subagent stop gets the translated path and omits unavailable session facts", () => {
  // arrange
  const sessionInput = { promptId: undefined, transcript: "", agentTranscript: "/agent" };

  // act
  const payload = buildPayload(
    "SubagentStop",
    {
      agent_id: "agent",
      agent_type: "review",
      stop_hook_active: false,
      agent_transcript_path: "/source",
    },
    { ...translationContext, sessionInput },
  );

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "payload-session",
    transcript_path: "/sessions/payload-session.jsonl",
    cwd: "/workspace",
    hook_event_name: "SubagentStop",
    agent_id: "agent",
    agent_type: "review",
    stop_hook_active: false,
    agent_transcript_path: "/agent",
  });
});

test("a background child's hooks identify the launch", (t) => {
  // arrange
  restoreEnvironmentAfter(t, ["PI_SUBAGENT_CHILD", "PI_SUBAGENT_EXTENSION_BINDINGS"]);
  const id = "12345678-1234-4234-8123-012345678901";
  process.env.PI_SUBAGENT_CHILD = "1";
  process.env.PI_SUBAGENT_EXTENSION_BINDINGS = JSON.stringify({
    "pi-claude-marketplace-agent/1": id,
  });
  const ctx = {
    ...translationContext,
    childIdentity: { sessionId: "child", agentType: "test" },
    sessionInput: {},
  } as TranslationContext;

  // act
  const payload = buildPayload("SubagentStart", { agent_id: "child", agent_type: "test" }, ctx);

  // assert
  assert.partialDeepStrictEqual(payload, { agent_id: id });
});
