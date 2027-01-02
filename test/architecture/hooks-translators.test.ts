import assert from "node:assert/strict";
import test from "node:test";

import { BUCKET_A_EVENTS } from "../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

import type { TranslationContext } from "../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";
import type {
  DispatchableEvent,
  ToolEvent,
} from "../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

const LOCAL_DISPATCHABLE: readonly DispatchableEvent[] = [
  "SessionStart",
  "UserPromptSubmit",
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PreCompact",
  "PostCompact",
  "SessionEnd",
  "Stop",
  "StopFailure",
  "UserPromptExpansion",
  "PreModelSwitch",
  "PostModelSwitch",
  "WorktreeCreate",
  "SubagentStart",
  "SubagentStop",
  "PostToolBatch",
  "Interrupt",
  "PermissionRequest",
  "Notification",
  "FileChanged",
  "InstructionsLoaded",
  "PreSkillShellCommand",
];

const EVENT_TO_KEBAB: Readonly<Record<DispatchableEvent, string>> = {
  SessionStart: "session-start",
  UserPromptSubmit: "user-prompt-submit",
  PreToolUse: "pre-tool-use",
  PostToolUse: "post-tool-use",
  PostToolUseFailure: "post-tool-use-failure",
  PreCompact: "pre-compact",
  PostCompact: "post-compact",
  SessionEnd: "session-end",
  Stop: "stop",
  StopFailure: "stop-failure",
  UserPromptExpansion: "user-prompt-expansion",
  PreModelSwitch: "pre-model-switch",
  PostModelSwitch: "post-model-switch",
  WorktreeCreate: "worktree-create",
  SubagentStart: "subagent-start",
  SubagentStop: "subagent-stop",
  PostToolBatch: "post-tool-batch",
  Interrupt: "interrupt",
  PermissionRequest: "permission-request",
  Notification: "notification",
  FileChanged: "file-changed",
  InstructionsLoaded: "instructions-loaded",
  PreSkillShellCommand: "pre-skill-shell-command",
};

const TOOL_EVENTS: readonly ToolEvent[] = [
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PermissionRequest",
];

/**
 * The exact public export each payload module publishes (D-03, D-06). The
 * published name differs per event, so the expected name is pinned per event
 * here and the gate below proves each one resolves to a live function.
 */
const EVENT_TO_TRANSLATOR_EXPORT: Readonly<Record<DispatchableEvent, string>> = {
  SessionStart: "translateSessionStart",
  UserPromptSubmit: "translateUserPromptSubmit",
  PreToolUse: "translatePreToolUse",
  PostToolUse: "translatePostToolUse",
  PostToolUseFailure: "translatePostToolUseFailure",
  PreCompact: "translatePreCompact",
  PostCompact: "translatePostCompact",
  SessionEnd: "translateSessionEnd",
  Stop: "translateStop",
  StopFailure: "translateStopFailure",
  UserPromptExpansion: "translateUserPromptExpansion",
  PreModelSwitch: "translatePreModelSwitch",
  PostModelSwitch: "translatePostModelSwitch",
  WorktreeCreate: "translateWorktreeCreate",
  SubagentStart: "translateSubagentStart",
  SubagentStop: "translateSubagentStop",
  PostToolBatch: "translatePostToolBatch",
  Interrupt: "translateInterrupt",
  PermissionRequest: "translatePermissionRequest",
  Notification: "translateNotification",
  FileChanged: "translateFileChanged",
  InstructionsLoaded: "translateInstructionsLoaded",
  PreSkillShellCommand: "translatePreSkillShellCommand",
};

type Translator = (event: unknown, context: TranslationContext) => unknown;

async function loadTranslator(name: DispatchableEvent): Promise<unknown> {
  const kebab = EVENT_TO_KEBAB[name];
  const module: unknown = await import(
    "../../extensions/pi-claude-marketplace/bridges/hooks/payloads/" + kebab + ".ts"
  );
  return (module as Record<string, unknown>)[EVENT_TO_TRANSLATOR_EXPORT[name]];
}

function toolEventFor(event: ToolEvent, toolName: string): unknown {
  if (event === "PreToolUse" || event === "PermissionRequest") {
    return {
      type: "tool_call",
      toolCallId: "translator-call",
      toolName,
      input: { command: "printf translator" },
    };
  }

  return {
    type: "tool_result",
    toolCallId: "translator-call",
    toolName,
    input: { command: "printf translator" },
    content: [{ type: "text", text: "translator\n" }],
    isError: event === "PostToolUseFailure",
  };
}

test("keeps one translator module for every dispatchable event", async () => {
  // arrange
  const expectedExports = [
    { event: "SessionStart", exportType: "function" },
    { event: "UserPromptSubmit", exportType: "function" },
    { event: "PreToolUse", exportType: "function" },
    { event: "PostToolUse", exportType: "function" },
    { event: "PostToolUseFailure", exportType: "function" },
    { event: "PreCompact", exportType: "function" },
    { event: "PostCompact", exportType: "function" },
    { event: "SessionEnd", exportType: "function" },
    { event: "Stop", exportType: "function" },
    { event: "StopFailure", exportType: "function" },
    { event: "UserPromptExpansion", exportType: "function" },
    { event: "PreModelSwitch", exportType: "function" },
    { event: "PostModelSwitch", exportType: "function" },
    { event: "WorktreeCreate", exportType: "function" },
    { event: "SubagentStart", exportType: "function" },
    { event: "SubagentStop", exportType: "function" },
    { event: "PostToolBatch", exportType: "function" },
    { event: "Interrupt", exportType: "function" },
    { event: "PermissionRequest", exportType: "function" },
    { event: "Notification", exportType: "function" },
    { event: "FileChanged", exportType: "function" },
    { event: "InstructionsLoaded", exportType: "function" },
    { event: "PreSkillShellCommand", exportType: "function" },
  ];
  const expectedAdmission = [
    "SessionStart",
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "PreCompact",
    "PostCompact",
    "SessionEnd",
    "Stop",
    "StopFailure",
    "UserPromptExpansion",
    "PreModelSwitch",
    "PostModelSwitch",
    "WorktreeCreate",
    "SubagentStart",
    "SubagentStop",
    "PostToolBatch",
    "Interrupt",
    "PermissionRequest",
    "Notification",
    "FileChanged",
    "InstructionsLoaded",
    "PreSkillShellCommand",
  ];

  // act
  const translatorExports: Array<{ event: DispatchableEvent; exportType: string }> = [];
  for (const event of LOCAL_DISPATCHABLE) {
    const translator = await loadTranslator(event);
    translatorExports.push({ event, exportType: typeof translator });
  }

  // assert
  assert.deepStrictEqual(translatorExports, expectedExports);
  assert.deepStrictEqual(BUCKET_A_EVENTS, expectedAdmission);
});

test("keeps shared built-in and custom tool-name mapping across all tool translators", async () => {
  // arrange
  const context = {
    sessionId: "translator-session",
    transcriptPath: "/sessions/translator-session.jsonl",
    cwd: "/workspace/translator",
  } satisfies TranslationContext;
  const expectedMappings = [
    { event: "PreToolUse", input: "bash", mapped: "Bash" },
    { event: "PreToolUse", input: "mcp__server__tool", mapped: "mcp__server__tool" },
    { event: "PostToolUse", input: "bash", mapped: "Bash" },
    { event: "PostToolUse", input: "mcp__server__tool", mapped: "mcp__server__tool" },
    { event: "PostToolUseFailure", input: "bash", mapped: "Bash" },
    {
      event: "PostToolUseFailure",
      input: "mcp__server__tool",
      mapped: "mcp__server__tool",
    },
    { event: "PermissionRequest", input: "bash", mapped: "Bash" },
    { event: "PermissionRequest", input: "mcp__server__tool", mapped: "mcp__server__tool" },
  ];

  // act
  const mappings: Array<{ event: ToolEvent; input: string; mapped: unknown }> = [];
  for (const event of TOOL_EVENTS) {
    const translate = (await loadTranslator(event)) as Translator;
    for (const input of ["bash", "mcp__server__tool"]) {
      const payload = translate(toolEventFor(event, input), context) as Record<string, unknown>;
      mappings.push({ event, input, mapped: payload.tool_name });
    }
  }

  // assert
  assert.deepStrictEqual(mappings, expectedMappings);
});

test("gives all plain tool translators the same translated Read input", async () => {
  const context = {
    sessionId: "input-session",
    transcriptPath: "/sessions/input.jsonl",
    cwd: "/workspace/plain",
  } satisfies TranslationContext;
  const payloads: Array<{ event: ToolEvent; name: unknown; input: unknown }> = [];

  for (const event of TOOL_EVENTS) {
    const translate = (await loadTranslator(event)) as Translator;
    const source =
      event === "PreToolUse" || event === "PermissionRequest"
        ? {
            type: "tool_call",
            toolCallId: "read-input",
            toolName: "read",
            input: { path: "note.txt" },
          }
        : {
            type: "tool_result",
            toolCallId: "read-input",
            toolName: "read",
            input: { path: "note.txt" },
            content: [{ type: "text", text: "content" }],
            isError: event === "PostToolUseFailure",
            details: undefined,
          };
    const payload = translate(source, context) as Record<string, unknown>;
    payloads.push({ event, name: payload.tool_name, input: payload.tool_input });
  }

  assert.deepStrictEqual(
    payloads,
    TOOL_EVENTS.map((event) => ({
      event,
      name: "Read",
      input: { file_path: "/workspace/plain/note.txt" },
    })),
  );
});

test("keeps successful file results on the shared translator boundary", async () => {
  const context = {
    sessionId: "file-result-session",
    transcriptPath: "/sessions/file-result.jsonl",
    cwd: "/workspace/plain",
  } satisfies TranslationContext;
  const translate = (await loadTranslator("PostToolUse")) as Translator;
  const payload = translate(
    {
      type: "tool_result",
      toolCallId: "read-file-result",
      toolName: "read",
      input: { path: "note.txt" },
      content: [{ type: "text", text: "content" }],
      details: undefined,
      isError: false,
    },
    context,
  ) as Record<string, unknown>;

  assert.deepStrictEqual(payload.tool_response, {
    type: "text",
    file: {
      filePath: "/workspace/plain/note.txt",
      content: "content",
      startLine: 1,
      numLines: 1,
      totalLines: 1,
    },
  });
});
