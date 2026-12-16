// bridges/hooks/subagent-lifecycle.ts
//
// The parent's observer of a foreground child of pi-subagents (HEVT-05,
// HEVT-06, HEVT-07, D-RG4-04). pi-subagents runs such a child in the parent's
// process without the parent's extensions, so the child runs no hook of its
// own. Its progress updates and its result name the child's agent and session
// file, and the parent runs SubagentStart and SubagentStop from those facts.
//
// SubagentStart runs at the first update whose session header reads, because
// the header holds the child's id (D-PG6-01). The claim is taken before the
// first await, since Pi starts the handlers of two updates without waiting,
// and a failed read gives it back for the next update. Pi awaits every update
// handler before `tool_result`, and the router awaits `beforeToolResult`
// before the PostToolUse hooks, so the order is PreToolUse, SubagentStart,
// SubagentStop, PostToolUse, as in Claude Code.
//
// A foreground child has started before its first update and has ended at its
// result, so the start context and a stop block cannot reach it: each writes
// one debug line. A child whose call failed runs StopFailure in place of
// SubagentStop, with the error of its last update, since the failed result
// holds no facts; a stopped, interrupted, or detached child runs neither
// (HEVT-07). A launch whose result holds `asyncId` is a background child, which
// runs its events itself. The observer is not gated by the child event
// policy: a background child observes its own foreground children.
//
// A foreground workflow names its children in the `workflowChildren` of its
// updates. A child that shows `activity` runs in the parent's process, and
// the parent starts it as it starts a single child; a child in a background
// runner never shows it and runs its own events, and the parent also stands
// aside for each run id that pi-subagents announced as a background run. A
// child that ends within pi-subagents' 100 ms update step never shows
// `activity`, so a child whose `subagent_launch` call passed is also followed
// from its first end row, or from its `results` entry, when that row or entry
// names a run that pi-subagents did not announce: a runner child's run is
// announced when its runner starts, before it can end. A child with no passed
// launch call, under an allowlist without `subagent_launch`, keeps the
// `activity` rule. A child ends at the first update that shows its end
// state, as in Claude Code, where each child ends when it finishes:
// `completed` runs SubagentStop and `failed` runs StopFailure, with the text
// or the error of the last assistant message of its session file, since the
// update holds neither; any other end state runs nothing. The end is claimed as the update arrives, before the
// other rows and before any await, so later updates and the result end the
// child once, and it waits for a start in progress. As in Claude Code, where
// the next Agent call follows the end of the previous child, a child that
// starts from a running row, and the `subagent_launch` call of the same
// workflow call, wait for the ends in progress. A start that an end asks for
// waits for no end, so two ends cannot wait for each other. A child that no
// update ended ends at the workflow's result, from the `results` entry whose
// `workflowKey` is the child's key, by pi-subagents' own success rule. The
// observer follows a number of calls, not of children, and drops the call
// that has gone longest without an update. A workflow call and all its
// children leave together, so while the observer follows a call, an ended
// child never starts again and a running child keeps its end; pi-subagents'
// own budget of children per run bounds the entries of one call. A dropped
// call that is still live is followed as a new call at its next update.

import {
  SUBAGENT_TOOL_NAME,
  isAgentSubagentCall,
} from "../../domain/components/hooks/agent-call.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";

import { readChildLastMessage } from "./child-last-message.ts";
import { readSessionHeaderId } from "./child-root-session.ts";
import { collectBucketOutcomes } from "./dispatch.ts";
import { SUBAGENT_LAUNCH_TOOL_NAME } from "./mcp-tool-view.ts";
import { classifyStopFailure } from "./payloads/stop-failure.ts";
import { laneFires, runStopFailureEvent, showStopNotices } from "./settle.ts";
import { runSubagentStart } from "./subagent-start.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolExecutionUpdateEvent,
  ToolResultEvent,
} from "../../platform/pi-api.ts";
import type { HookExecutor } from "./dispatch.ts";
import type { SubagentStopEvent } from "./payloads/subagent-stop.ts";
import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { HooksRuntime } from "./runtime.ts";
import type { StopLane } from "./settle.ts";

/** The proof that a tool is pi-subagents' own `subagent` tool (D-RG4-01). */
export interface AgentToolCheck {
  readonly agentTool: (piName: string) => Promise<boolean>;
}

/** The observer of the foreground children of one bridge generation. */
export interface SubagentLifecycle {
  /** Notes the facts of one progress update, and starts its child when they suffice. */
  readonly onUpdate: (event: ToolExecutionUpdateEvent, ctx: ExtensionContext) => Promise<void>;
  /**
   * Ends the child of one result, before the result's PostToolUse hooks run,
   * and gives the facts of the child that its Agent response names (HMAT-01).
   */
  readonly beforeToolResult: (
    event: ToolResultEvent,
    ctx: ExtensionContext,
  ) => Promise<HookToolFacts>;
  /**
   * The wait of a `subagent_launch` call for the ends in progress of the
   * workflow call that made it, or `undefined` when there is none (HEVT-07).
   */
  readonly beforeLaunch: (event: ToolCallEvent) => Promise<void> | undefined;
}

type Fields = Readonly<Record<string, unknown>>;

// What the observer knows of one call's child. A workflow child also keeps
// its workflow call and its key, and whether an update has ended it.
interface ChildEntry {
  claim: "none" | "starting" | "started";
  starting?: Promise<string | undefined>;
  ended?: true;
  workflow?: {
    readonly toolCallId: string;
    readonly childId: string;
    readonly runId: string | undefined;
  };
  agentId?: string;
  agentType?: string;
  sessionFile?: string;
  durationMs?: number;
  toolCount?: number;
  error?: string;
  halted?: true;
}

// T-04-27: the most calls the observer follows at once.
const MAX_CALLS = 64;

// One followed call: the entries of its children by child id, and the agent
// of each child whose `subagent_launch` call passed, by the child's key.
interface FollowedCall {
  readonly children: Map<string, ChildEntry>;
  readonly launches: Map<string, string>;
}

// The key of a single call's own entry among the entries of its call.
const SINGLE_CHILD = "";

function fieldsOf(value: unknown): Fields {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Fields)
    : {};
}

function firstOf(value: unknown): Fields {
  return Array.isArray(value) ? fieldsOf(value[0]) : {};
}

// T-04-29: a failure is named by its class, since its message may quote the
// child's output.
function failureClass(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

function textOf(fields: Fields, key: string): string | undefined {
  const value = fields[key];
  return typeof value === "string" && value !== "" ? value : undefined;
}

function countOf(fields: Fields, key: string): number | undefined {
  const value = fields[key];
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

// HEVT-07: a child that was stopped, interrupted, or detached runs no end event,
// and the newest error text of a snapshot is the failure of the child.
function noteEnding(entry: ChildEntry, result: Fields): void {
  const error = textOf(result, "error");
  if (error !== undefined) {
    entry.error = error;
  }

  if (result.stopped === true || result.interrupted === true || result.detached === true) {
    entry.halted = true;
  }
}

// HEVT-07: pi-subagents' own rule of a failed child (`agent-contract.js`),
// read after the halted cases.
function failedEnding(entry: ChildEntry, result: Fields): boolean {
  const { exitCode } = result;
  return (
    entry.error !== undefined ||
    (typeof exitCode === "number" && exitCode !== 0) ||
    result.timedOut === true
  );
}

// The states of pi-subagents' `WorkflowChildSummary` that end a child.
const END_STATES: ReadonlySet<string> = new Set([
  "completed",
  "failed",
  "paused",
  "stopped",
  "rejected",
  "detached",
]);

// The entries of a workflow update's children, as field records.
function workflowChildrenOf(details: Fields): Fields[] {
  const { children } = fieldsOf(details.workflowChildren);
  return Array.isArray(children) ? children.map(fieldsOf) : [];
}

// Keeps the totals of the newest progress snapshot that names them.
function noteProgress(entry: ChildEntry, progress: Fields): void {
  const durationMs = countOf(progress, "durationMs");
  const toolCount = countOf(progress, "toolCount");
  if (durationMs !== undefined) {
    entry.durationMs = durationMs;
  }

  if (toolCount !== undefined) {
    entry.toolCount = toolCount;
  }
}

// HMAT-01: the facts of a child that its Agent response names.
function childFacts({ agentId, durationMs, toolCount }: ChildEntry): HookToolFacts {
  return {
    ...(agentId === undefined ? {} : { hookAgentId: agentId }),
    ...(durationMs === undefined ? {} : { hookAgentDurationMs: durationMs }),
    ...(toolCount === undefined ? {} : { hookAgentToolCount: toolCount }),
  };
}

/**
 * Creates the observer of one bridge generation. Its record of calls starts
 * empty, so a bridge load forgets every child, and a handler that resumes
 * after a later load runs no hook. `readHeaderId` reads the id in the header
 * of a child's session file, which becomes the child's `agent_id`.
 */
export function createSubagentLifecycle(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  tools: AgentToolCheck,
  executor?: HookExecutor,
  isBackgroundRun: (runId: string) => boolean = () => false,
  readHeaderId: (file: string) => Promise<string | undefined> = readSessionHeaderId,
): SubagentLifecycle {
  // Each followed call; a single call's entry has the key `SINGLE_CHILD`.
  const calls = new Map<string, FollowedCall>();
  // HEVT-07: the ends in progress of each workflow call.
  const ending = new Map<string, Set<Promise<void>>>();
  const current = (): boolean => runtime.currentGeneration() === capturedGeneration;

  function endsOf(toolCallId: string): Promise<void> | undefined {
    const ends = ending.get(toolCallId);
    return ends === undefined ? undefined : Promise.allSettled([...ends]).then(() => undefined);
  }

  function trackEnd(toolCallId: string, end: Promise<void>): void {
    const ends = ending.get(toolCallId) ?? new Set();
    ending.set(toolCallId, ends);
    ends.add(end);
    const settle = (): void => {
      ends.delete(end);
      if (ends.size === 0) {
        ending.delete(toolCallId);
      }
    };

    void end.then(settle, settle);
  }

  async function isAgentCall(toolName: string, input: unknown): Promise<boolean> {
    return (
      toolName === SUBAGENT_TOOL_NAME &&
      isAgentSubagentCall(input) &&
      (await tools.agentTool(toolName))
    );
  }

  async function isWorkflowCall(toolName: string, details: Fields): Promise<boolean> {
    return (
      toolName === SUBAGENT_TOOL_NAME &&
      details.mode === "workflow" &&
      (await tools.agentTool(toolName))
    );
  }

  function entryOf(toolCallId: string, childId: string): ChildEntry | undefined {
    return calls.get(toolCallId)?.children.get(childId);
  }

  // Moves a followed call last, so the cap drops the call that has gone
  // longest without an update.
  function touch(toolCallId: string): FollowedCall | undefined {
    const known = calls.get(toolCallId);
    if (known !== undefined) {
      calls.delete(toolCallId);
      calls.set(toolCallId, known);
    }

    return known;
  }

  function callFor(toolCallId: string): FollowedCall {
    const known = touch(toolCallId);
    if (known !== undefined) {
      return known;
    }

    const [oldest] = calls.keys();
    if (oldest !== undefined && calls.size >= MAX_CALLS) {
      calls.delete(oldest);
      hookDebugLog(`SubagentStart: dropped the oldest foreground call of ${MAX_CALLS}`);
    }

    const call: FollowedCall = { children: new Map(), launches: new Map() };
    calls.set(toolCallId, call);
    return call;
  }

  function entryFor(toolCallId: string, childId: string): ChildEntry {
    const { children } = callFor(toolCallId);
    const known = children.get(childId);
    if (known !== undefined) {
      return known;
    }

    const entry: ChildEntry = { claim: "none" };
    children.set(childId, entry);
    return entry;
  }

  // Keeps the newest facts that a snapshot names; a fact it lacks stays.
  function noteResult(entry: ChildEntry, result: Fields, sessionFile: string | undefined): void {
    const agentType = textOf(result, "agent");
    const file = sessionFile ?? textOf(result, "sessionFile");
    if (agentType !== undefined) {
      entry.agentType = agentType;
    }

    if (file !== undefined) {
      entry.sessionFile = file;
    }
  }

  // Runs SubagentStart once the header reads, and returns the child's id once
  // it has started. A failed read gives the claim back for the next update. A
  // call during a start waits for that start.
  function start(
    entry: ChildEntry,
    toolCallId: string,
    ctx: ExtensionContext,
  ): Promise<string | undefined> {
    const { agentType, sessionFile } = entry;
    if (entry.starting !== undefined) {
      return entry.starting;
    }

    if (entry.claim !== "none" || agentType === undefined || sessionFile === undefined) {
      return Promise.resolve(entry.agentId);
    }

    entry.claim = "starting";
    const starting = runStart(entry, { agentType, sessionFile }, toolCallId, ctx).finally(() => {
      delete entry.starting;
    });
    entry.starting = starting;
    return starting;
  }

  async function runStart(
    entry: ChildEntry,
    { agentType, sessionFile }: { readonly agentType: string; readonly sessionFile: string },
    toolCallId: string,
    ctx: ExtensionContext,
  ): Promise<string | undefined> {
    const agentId = await readHeaderId(sessionFile);
    if (agentId === undefined) {
      entry.claim = "none";
      hookDebugLog(`SubagentStart: the session header of tool call ${toolCallId} did not read`);
      return undefined;
    }

    entry.agentId = agentId;
    entry.claim = "started";
    if (!current()) {
      return undefined;
    }

    const contexts = await runSubagentStart(runtime, pi, ctx, executor, { agentId, agentType });
    if (contexts.length > 0) {
      hookDebugLog(
        `SubagentStart: ${contexts.length} additionalContext value(s) cannot reach the foreground child of tool call ${toolCallId}`,
      );
    }

    return agentId;
  }

  // Runs the SubagentStop hooks of a child that has ended. Its notices show
  // as in a background child, and an answer that would continue the child
  // writes one debug line, since the child has already ended.
  async function stop(
    child: { readonly agentId: string; readonly agentType: string; readonly sessionFile: string },
    finalOutput: string | undefined,
    toolCallId: string,
    ctx: ExtensionContext,
  ): Promise<void> {
    const bucket = runtime.getRoutingBucket("SubagentStop");
    if (bucket.length === 0) {
      return;
    }

    const lane: StopLane = {
      event: "SubagentStop",
      agentId: child.agentId,
      agentType: child.agentType,
      agentTranscriptPath: child.sessionFile,
    };
    const event: SubagentStopEvent = {
      agent_id: child.agentId,
      agent_type: child.agentType,
      stop_hook_active: false,
      agent_transcript_path: child.sessionFile,
      ...(finalOutput === undefined ? {} : { last_assistant_message: finalOutput }),
    };
    const outcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      event,
      ctx,
      pi,
      laneFires(lane),
      executor,
    );
    if (!current()) {
      return;
    }

    showStopNotices(runtime, ctx, openNotificationRun(pi, { kind: "hook" }), lane, outcomes);
    const unreached = outcomes.filter(
      ({ result }) =>
        result.kind === "block" ||
        result.kind === "stop" ||
        (result.additionalContext !== undefined && result.additionalContext !== ""),
    ).length;
    if (unreached > 0) {
      hookDebugLog(
        `SubagentStop: ${unreached} block, stop, or context answer(s) cannot reach the foreground child of tool call ${toolCallId}`,
      );
    }
  }

  async function onSingleUpdate(
    event: ToolExecutionUpdateEvent,
    details: Fields,
    ctx: ExtensionContext,
  ): Promise<void> {
    const entry = entryFor(event.toolCallId, SINGLE_CHILD);
    const progress = firstOf(details.progress);
    const result = firstOf(details.results);
    noteResult(entry, result, textOf(progress, "sessionFile"));
    noteEnding(entry, result);
    noteProgress(entry, progress);
    await start(entry, event.toolCallId, ctx);
  }

  // HEVT-07: follows a workflow child once it shows `activity`, the mark of a
  // child that runs in the parent's process, and starts it as a single child.
  // A child whose run pi-subagents announced as a background run is not
  // followed.
  async function onWorkflowChild(
    toolCallId: string,
    child: Fields,
    ctx: ExtensionContext,
  ): Promise<void> {
    const childId = textOf(child, "childId");
    const runId = textOf(child, "runId");
    if (childId === undefined || (runId !== undefined && isBackgroundRun(runId))) {
      return;
    }

    if (entryOf(toolCallId, childId) === undefined && !Object.hasOwn(child, "activity")) {
      return;
    }

    const entry = entryFor(toolCallId, childId);
    if (entry.ended === true) {
      return;
    }

    entry.workflow = { toolCallId, childId, runId };
    const state = textOf(child, "state");
    if (state !== undefined && END_STATES.has(state)) {
      await claimEnd(toolCallId, entry, child, state, ctx);
      return;
    }

    noteResult(entry, child, undefined);
    await endsOf(toolCallId);
    await start(entry, toolCallId, ctx);
  }

  function claimEnd(
    toolCallId: string,
    entry: ChildEntry,
    child: Fields,
    state: string,
    ctx: ExtensionContext,
  ): Promise<void> {
    entry.ended = true;
    noteResult(entry, child, undefined);
    const end = endAtUpdate(toolCallId, entry, state, ctx);
    trackEnd(toolCallId, end);
    return end;
  }

  // HEVT-07: claims, as the update arrives, the end of each followed child
  // that a row shows in an end state, and returns the ends it began.
  function claimEnds(event: ToolExecutionUpdateEvent, ctx: ExtensionContext): Promise<void>[] {
    const details = fieldsOf(fieldsOf(event.partialResult).details);
    if (event.toolName !== SUBAGENT_TOOL_NAME || details.mode !== "workflow" || !current()) {
      return [];
    }

    touch(event.toolCallId);
    const ends: Promise<void>[] = [];
    for (const child of workflowChildrenOf(details)) {
      const state = textOf(child, "state");
      const childId = textOf(child, "childId");
      if (state === undefined || !END_STATES.has(state) || childId === undefined) {
        continue;
      }

      const entry =
        entryOf(event.toolCallId, childId) ?? launchedEntry(event.toolCallId, childId, child);
      if (entry?.workflow !== undefined && entry.ended !== true) {
        ends.push(claimEnd(event.toolCallId, entry, child, state, ctx));
      }
    }

    return ends;
  }

  // HEVT-07: the agent that the passed `subagent_launch` call of a child
  // names, when `runId` is a run that pi-subagents did not announce as a
  // background run.
  function launchedAgent(
    call: FollowedCall | undefined,
    childId: string,
    runId: string | undefined,
  ): string | undefined {
    return runId === undefined || isBackgroundRun(runId) ? undefined : call?.launches.get(childId);
  }

  // HEVT-07: follows, from its first row, a launched child that no row
  // showed running, or answers `undefined`.
  function launchedEntry(
    toolCallId: string,
    childId: string,
    child: Fields,
  ): ChildEntry | undefined {
    const runId = textOf(child, "runId");
    const agentType = launchedAgent(calls.get(toolCallId), childId, runId);
    if (agentType === undefined) {
      return undefined;
    }

    const entry = entryFor(toolCallId, childId);
    entry.workflow = { toolCallId, childId, runId };
    entry.agentType = agentType;
    return entry;
  }

  // HEVT-07: records the child that a passed `subagent_launch` call of a
  // workflow call names. A blocked or refused call starts no child.
  async function noteLaunch(event: ToolResultEvent): Promise<void> {
    const { key, agent } = event.input;
    if (
      event.isError ||
      event.parentToolCallId === undefined ||
      typeof key !== "string" ||
      typeof agent !== "string" ||
      agent === "" ||
      !(await tools.agentTool(SUBAGENT_LAUNCH_TOOL_NAME)) ||
      !current()
    ) {
      return;
    }

    callFor(event.parentToolCallId).launches.set(key, agent);
  }

  // HEVT-07: ends a workflow child at the update that shows its end state.
  // The claim is taken before the first await, and a start in progress ends
  // first. The text and the error stay out of every debug line.
  async function endAtUpdate(
    toolCallId: string,
    entry: ChildEntry,
    state: string,
    ctx: ExtensionContext,
  ): Promise<void> {
    if (state !== "completed" && state !== "failed") {
      return;
    }

    const agentId = await start(entry, toolCallId, ctx);
    const { agentType, sessionFile } = entry;
    if (
      agentId === undefined ||
      agentType === undefined ||
      sessionFile === undefined ||
      !current()
    ) {
      return;
    }

    const last = await readChildLastMessage(sessionFile);
    if (state === "failed") {
      await fail({ agentId, agentType }, last?.error, ctx);
      return;
    }

    await stop({ agentId, agentType, sessionFile }, last?.text, toolCallId, ctx);
  }

  async function onUpdate(event: ToolExecutionUpdateEvent, ctx: ExtensionContext): Promise<void> {
    const details = fieldsOf(fieldsOf(event.partialResult).details);
    if (await isAgentCall(event.toolName, event.args)) {
      if (current()) {
        await onSingleUpdate(event, details, ctx);
      }

      return;
    }

    if ((await isWorkflowCall(event.toolName, details)) && current()) {
      await Promise.all(
        workflowChildrenOf(details).map((child) => onWorkflowChild(event.toolCallId, child, ctx)),
      );
    }
  }

  // HEVT-07: runs StopFailure for a foreground child whose call failed, with
  // the error of its last update, as the main session's failure is built.
  // The run only observes, and the error text reaches no debug line.
  async function fail(
    child: { readonly agentId: string; readonly agentType: string },
    error: string | undefined,
    ctx: ExtensionContext,
  ): Promise<void> {
    const errorText = (error ?? "").trim();
    await runStopFailureEvent(
      {
        error: classifyStopFailure(errorText, "error"),
        ...(errorText === "" ? {} : { last_assistant_message: errorText }),
        agent_id: child.agentId,
        agent_type: child.agentType,
      },
      runtime,
      capturedGeneration,
      ctx,
      pi,
      executor,
    );
  }

  // Ends the child of a result once it has started: SubagentStop for a child
  // that completed, StopFailure for one that failed.
  async function end(
    event: ToolResultEvent,
    entry: ChildEntry,
    child: { readonly agentType: string; readonly sessionFile: string },
    finalOutput: string | undefined,
    ctx: ExtensionContext,
  ): Promise<void> {
    const agentId = await start(entry, event.toolCallId, ctx);
    if (agentId === undefined || !current()) {
      return;
    }

    if (event.isError) {
      await fail({ agentId, agentType: child.agentType }, entry.error, ctx);
      return;
    }

    await stop({ agentId, ...child }, finalOutput, event.toolCallId, ctx);
  }

  // HEVT-07: ends one workflow child from the `results` entry of its key.
  async function endWorkflowChild(
    toolCallId: string,
    entry: ChildEntry,
    result: Fields | undefined,
    ctx: ExtensionContext,
  ): Promise<void> {
    if (result === undefined) {
      hookDebugLog(
        `SubagentStop: the result of tool call ${toolCallId} holds no entry of a workflow child`,
      );
      return;
    }

    const runId = entry.workflow?.runId ?? textOf(result, "runId");
    if (runId !== undefined && isBackgroundRun(runId)) {
      return;
    }

    noteResult(entry, result, undefined);
    noteEnding(entry, result);
    const agentId = entry.halted === true ? undefined : await start(entry, toolCallId, ctx);
    const { agentType, sessionFile } = entry;
    if (
      agentId === undefined ||
      agentType === undefined ||
      sessionFile === undefined ||
      !current()
    ) {
      return;
    }

    if (failedEnding(entry, result)) {
      await fail({ agentId, agentType }, entry.error, ctx);
      return;
    }

    await stop({ agentId, agentType, sessionFile }, textOf(result, "finalOutput"), toolCallId, ctx);
  }

  // HEVT-07: ends the children of a workflow call that the observer follows
  // and that no update ended.
  async function endWorkflow(event: ToolResultEvent, ctx: ExtensionContext): Promise<void> {
    const call = calls.get(event.toolCallId);
    calls.delete(event.toolCallId);
    const details = fieldsOf(event.details);
    if (call === undefined || typeof details.asyncId === "string") {
      return;
    }

    const results = Array.isArray(details.results) ? details.results.map(fieldsOf) : [];
    const children = [...call.children.values()].filter((entry) => entry.ended !== true);
    for (const childId of call.launches.keys()) {
      const result = results.find(({ workflowKey }) => workflowKey === childId);
      const runId = result === undefined ? undefined : textOf(result, "runId");
      const agentType = launchedAgent(call, childId, runId);
      if (!call.children.has(childId) && agentType !== undefined) {
        children.push({
          claim: "none",
          agentType,
          workflow: { toolCallId: event.toolCallId, childId, runId },
        });
      }
    }

    await Promise.all(
      children.map((entry) =>
        endWorkflowChild(
          event.toolCallId,
          entry,
          results.find(({ workflowKey }) => workflowKey === entry.workflow?.childId),
          ctx,
        ),
      ),
    );
  }

  async function beforeToolResult(
    event: ToolResultEvent,
    ctx: ExtensionContext,
  ): Promise<HookToolFacts> {
    if (event.toolName === SUBAGENT_LAUNCH_TOOL_NAME) {
      await noteLaunch(event);
      return {};
    }

    if (!(await isAgentCall(event.toolName, event.input))) {
      if (current()) {
        await endWorkflow(event, ctx);
      }

      return {};
    }

    if (!current()) {
      return {};
    }

    const entry = entryOf(event.toolCallId, SINGLE_CHILD) ?? { claim: "none" };
    calls.delete(event.toolCallId);
    const details = fieldsOf(event.details);
    if (typeof details.asyncId === "string") {
      return {};
    }

    const result = firstOf(details.results);
    noteResult(entry, result, undefined);
    noteEnding(entry, result);
    noteProgress(entry, firstOf(details.progress));
    const { agentType, sessionFile } = entry;
    if (entry.halted === true) {
      return {};
    }

    if (agentType === undefined || sessionFile === undefined) {
      hookDebugLog(`SubagentStop: the result of tool call ${event.toolCallId} names no child`);
    } else {
      await end(event, entry, { agentType, sessionFile }, textOf(result, "finalOutput"), ctx);
    }

    return event.isError ? {} : childFacts(entry);
  }

  return {
    async onUpdate(event, ctx) {
      try {
        const ends = claimEnds(event, ctx);
        await Promise.all([onUpdate(event, ctx), ...ends]);
      } catch (error: unknown) {
        hookDebugLog(
          `SubagentStart: the update of tool call ${event.toolCallId} failed (${failureClass(error)})`,
        );
      }
    },
    async beforeToolResult(event, ctx) {
      try {
        return await beforeToolResult(event, ctx);
      } catch (error: unknown) {
        hookDebugLog(
          `SubagentStop: the result of tool call ${event.toolCallId} failed (${failureClass(error)})`,
        );
        return {};
      }
    },
    beforeLaunch(event) {
      return event.toolName === SUBAGENT_LAUNCH_TOOL_NAME && event.parentToolCallId !== undefined
        ? endsOf(event.parentToolCallId)
        : undefined;
    },
  };
}
