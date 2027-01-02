import {
  isAgentSubagentCall,
  SUBAGENT_RESUME_TOOL_NAME,
  SUBAGENT_TOOL_NAME,
} from "../domain/components/hooks/agent-call.ts";
import { isPluginAgent } from "../orchestrators/agent-models/agent-discovery.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolResultEvent,
} from "../platform/pi-api.ts";

interface ResumeMatch {
  readonly label: string;
  readonly previousId: string;
}

type PendingRun =
  | { readonly observeOnly: true; readonly toolName: string }
  | { readonly label: string; readonly toolName: typeof SUBAGENT_TOOL_NAME; readonly agent: string }
  | {
      readonly toolName: typeof SUBAGENT_RESUME_TOOL_NAME;
      readonly target: string;
      readonly matches: readonly ResumeMatch[];
    };

/** Checks whether the installed companion owns the tool. */
export type AgentTool = (name: string) => Promise<boolean>;

function sessionNames() {
  return {
    // Undefined reserves a native tool-call ID or an ambiguous label for this session.
    runs: new Map<string, string | undefined>(),
    observed: new Set<string>(),
    pending: new Map<string, PendingRun>(),
  };
}

type SessionNames = ReturnType<typeof sessionNames>;

// pi-subagents accepts a UUID prefix wherever it accepts a run ID. A label
// that looks like one must never redirect a message to another run.
function usableLabel(value: unknown): string | undefined {
  const label = typeof value === "string" ? value.trim() : "";
  return /^.{1,80}$/su.test(label) && !/^[a-f0-9-]+$/iu.test(label) ? label : undefined;
}

// Discovery proves which file wins only for the session's own folders.
function changesLookup(input: Record<string, unknown>): boolean {
  const options = input.options;
  return (
    input.cwd !== undefined ||
    (typeof options === "object" &&
      options !== null &&
      ("agentScope" in options || "machine" in options))
  );
}

async function trackStart(
  names: SessionNames,
  agentTool: AgentTool,
  toolCallId: string,
  input: Record<string, unknown>,
  ctx: ExtensionContext,
): Promise<void> {
  const { agent } = input;
  const label = usableLabel(input.label);
  if (
    label !== undefined &&
    typeof agent === "string" &&
    isAgentSubagentCall(input) &&
    !changesLookup(input) &&
    (await agentTool(SUBAGENT_TOOL_NAME)) &&
    (await isPluginAgent(agent, ctx))
  ) {
    names.pending.set(toolCallId, { label, toolName: SUBAGENT_TOOL_NAME, agent });
  }
}

function resumeMatches(names: SessionNames, target: string): ResumeMatch[] {
  const matches: ResumeMatch[] = [];
  for (const [label, previousId] of names.runs) {
    if (previousId?.startsWith(target)) {
      matches.push({ label, previousId });
    }
  }

  return matches;
}

async function trackCall(
  names: SessionNames,
  agentTool: AgentTool,
  event: ToolCallEvent,
  ctx: ExtensionContext,
): Promise<void> {
  const { toolCallId, toolName } = event;
  if (!toolCallId) {
    return;
  }

  // An async run also accepts the launching tool-call ID, even without a label.
  if (toolName === SUBAGENT_TOOL_NAME || toolName === SUBAGENT_RESUME_TOOL_NAME) {
    names.runs.set(toolCallId.trim(), undefined);
    names.pending.set(toolCallId, { observeOnly: true, toolName });
  }

  if (event.toolName === SUBAGENT_TOOL_NAME) {
    return trackStart(names, agentTool, toolCallId, event.input, ctx);
  }

  return trackMessage(names, agentTool, event);
}

async function trackMessage(
  names: SessionNames,
  agentTool: AgentTool,
  event: ToolCallEvent,
): Promise<void> {
  if (event.toolName !== SUBAGENT_RESUME_TOOL_NAME && event.toolName !== "subagent_steer") {
    return;
  }

  const { toolCallId, toolName } = event;
  const { id, message } = event.input;
  if (typeof id !== "string" || !id.trim() || typeof message !== "string" || !message.trim()) {
    return;
  }

  const target = id.trim();
  const runId = names.runs.get(target);
  if (runId === undefined && names.runs.has(target)) {
    return;
  }

  const matches =
    runId === undefined ? resumeMatches(names, target) : [{ label: target, previousId: runId }];
  if (matches.length === 0 || !(await agentTool(toolName))) {
    return;
  }

  if (runId !== undefined) {
    event.input.id = runId;
  }

  if (toolName === SUBAGENT_RESUME_TOOL_NAME) {
    names.pending.set(toolCallId, { toolName, target: runId ?? id, matches });
  }
}

function rememberResume(
  names: SessionNames,
  matches: readonly ResumeMatch[],
  target: string,
  id: string,
): void {
  // A prefix may match several remembered runs even after the peer drops one.
  const unique = [...names.observed].filter((run) => run.startsWith(target.trim())).length === 1;
  for (const { label, previousId } of matches) {
    if (names.runs.get(label) === previousId) {
      names.runs.set(label, unique ? id : undefined);
    }
  }
}

function singleRunId(event: ToolResultEvent): string | undefined {
  const details = event.details as
    | {
        mode?: unknown;
        runId?: unknown;
        asyncId?: unknown;
        startFailed?: unknown;
      }
    | undefined;
  if (details?.mode !== "single" || details.startFailed === true) {
    return undefined;
  }

  const id = details.asyncId ?? details.runId;
  return typeof id === "string" && id.trim() ? id : undefined;
}

function rememberRun(names: SessionNames, event: ToolResultEvent): void {
  const pending = names.pending.get(event.toolCallId);
  names.pending.delete(event.toolCallId);
  if (pending?.toolName !== event.toolName || event.isError) {
    return;
  }

  const id = singleRunId(event);
  if (id === undefined) {
    return;
  }

  if ("observeOnly" in pending) {
    names.observed.add(id);
    return;
  }

  if (pending.toolName === SUBAGENT_TOOL_NAME) {
    const { label } = pending;
    if (
      event.input.agent === pending.agent &&
      usableLabel(event.input.label) === label &&
      !changesLookup(event.input)
    ) {
      names.runs.set(label, names.runs.has(label) ? undefined : id);
    }
  } else if (event.input.id === pending.target) {
    rememberResume(names, pending.matches, pending.target, id);
  }

  names.observed.add(id);
}

/** Resolves labels after the session's hooks and tool limits judge the message. */
export function registerAgentNames(pi: ExtensionAPI, agentTool: AgentTool): void {
  let names = sessionNames();
  function reset(): void {
    names = sessionNames();
  }

  pi.on("session_start", reset);
  pi.on("session_shutdown", reset);
  pi.on("tool_call", (event, ctx) => trackCall(names, agentTool, event, ctx));
  pi.on("tool_result", (event) => {
    rememberRun(names, event);
  });
}
