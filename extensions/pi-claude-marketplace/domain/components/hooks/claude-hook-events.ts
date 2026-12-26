// domain/components/hooks/claude-hook-events.ts
//
// Claude Code's hook event names, as its hooks documentation lists them. The
// rows `hook.event.*` of the parity ledger name the Claude Code version that
// they hold for. A name outside the table is one that Claude Code does not
// know, so a skill's hooks drop its entry (D-RG10-04). The extension admits only some of these events; the others
// stay known but do not route.

const CLAUDE_HOOK_EVENTS: ReadonlySet<string> = new Set([
  "SessionStart",
  "Setup",
  "UserPromptSubmit",
  "UserPromptExpansion",
  "PreSkillShellCommand",
  "PreToolUse",
  "PermissionRequest",
  "PermissionDenied",
  "PostToolUse",
  "PostToolUseFailure",
  "PostToolBatch",
  "Notification",
  "MessageDisplay",
  "SubagentStart",
  "SubagentStop",
  "TaskCreated",
  "TaskCompleted",
  "Stop",
  "StopFailure",
  "Interrupt",
  "TeammateIdle",
  "InstructionsLoaded",
  "ConfigChange",
  "CwdChanged",
  "DirectoryAdded",
  "FileChanged",
  "WorktreeCreate",
  "WorktreeRemove",
  "PreCompact",
  "PostCompact",
  "PreModelSwitch",
  "PostModelSwitch",
  "Elicitation",
  "ElicitationResult",
  "SessionEnd",
]);

/** D-RG10-04: whether Claude Code knows `name` as a hook event. */
export function isClaudeHookEvent(name: string): boolean {
  return CLAUDE_HOOK_EVENTS.has(name);
}
