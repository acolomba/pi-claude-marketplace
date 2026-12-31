// bridges/hooks/subagent-lifecycle.ts
//
// The parent's observer of a foreground child of pi-subagents (HEVT-05,
// HEVT-06, HEVT-07, D-RG4-04). Such a child runs in the parent's process. Its
// progress updates and its result name the child's agent and session file, and
// the parent runs SubagentStart and SubagentStop from those facts.
//
// D-FCH-04: most of these children now load the parent's hooks and run both
// events themselves (`child-lane.ts`). They leave a report with a mark for
// each event, and the parent skips an event only for its mark. So a missing
// mark means that the parent runs the event, whatever the reason: a child
// without the hooks, or one whose hooks did not open. While a child runs, a
// missing start mark proves nothing yet, because the child's session loads
// after pi-subagents shows its first update. So the parent asks again at each
// update, and only the child's end settles the start. A child from which no
// report is expected starts at its first readable update.
//
// SubagentStart needs the session header, because the header holds the child's
// id (D-PG6-01). The claim is taken before the first await, since Pi starts
// the handlers of two updates without waiting, and a failed read or an open
// question gives it back for the next update. Pi awaits every update handler
// before `tool_result`, and the router awaits `beforeToolResult` before the
// PostToolUse hooks, so the order is PreToolUse, SubagentStart, SubagentStop,
// PostToolUse, as in Claude Code.
//
// A foreground child has started before its first update and has ended at its
// result, so the start context and a stop block of the parent's own run cannot
// reach it: each writes one debug line. A child whose call failed runs
// StopFailure in place of SubagentStop, with the error of its last update,
// since the failed result holds no facts; a stopped, interrupted, or detached
// child runs neither (HEVT-07). A launch whose result holds `asyncId` is a
// background child, which runs its events itself. The observer is not gated by
// the child event policy: a background child observes its own foreground
// children.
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
// update holds neither; any other end state runs no end event. The end is
// claimed as the update arrives, before the other rows and before any await,
// so later updates and the result end the child once, and it waits for a
// start in progress. As in Claude Code, where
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
//
// A background workflow's call ends at once, before its children run, and
// its result names the run's directory. The observer keeps following such a
// call of pi-subagents' own tool through the run's status file: one read at
// a time, half a second apart, on a timer that keeps no process alive. Each
// read gives the rows of the children whose step runs in pi's process, and
// those rows start and end their children as a live update's rows do, so the
// hooks run up to half a second after the child's start or end. The reads
// stop at the read that shows the run in an end state, at the session's
// `session_shutdown` (Pi reloads or replaces the session, or quits), when the
// cap drops the call, or after `MAX_UNREAD_STATUS` reads in a row that find
// no status. The launch call of the next child reads the status once before it
// waits for the ends in progress.

import {
  AGENT_TOOL_NAME,
  SUBAGENT_RESUME_TOOL_NAME,
  SUBAGENT_TOOL_NAME,
  SUBAGENT_WORKFLOW_TOOL_NAME,
  isAgentSubagentCall,
} from "../../domain/components/hooks/agent-call.ts";
import { AGENT_MATCHER_NAMES } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { agentMetrics } from "./agent-metrics.ts";
import { requestAgentBinding } from "./background-agent.ts";
import { readChildLastMessage } from "./child-last-message.ts";
import { readSessionHeaderId } from "./child-root-session.ts";
import { SUBAGENT_LAUNCH_TOOL_NAME } from "./mcp-tool-view.ts";
import { runObservedSubagentStop } from "./observed-subagent.ts";
import { classifyStopFailure } from "./payloads/stop-failure.ts";
import { runStopFailureEvent } from "./settle.ts";
import { runSubagentStart } from "./subagent-start.ts";
import { WORKFLOW_STATUS_READER } from "./workflow-status.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolExecutionUpdateEvent,
  ToolResultEvent,
} from "../../platform/pi-api.ts";
import type { HookExecutor } from "./dispatch.ts";
import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";
import type { WorkflowStatus, WorkflowStatusReader } from "./workflow-status.ts";

function readsAgent({ matcher, ifPredicate }: RoutingEntry): boolean {
  if (ifPredicate.kind !== "match-all" && ifPredicate.kind !== "agent-call") {
    return false;
  }

  if (matcher.kind === "tool-set") {
    return matcher.toolNames.has(AGENT_TOOL_NAME);
  }

  if (matcher.kind === "regex") {
    return AGENT_MATCHER_NAMES.some((name) => matcher.pattern.test(name));
  }

  return matcher.kind === "match-all";
}

/** The proof that a tool is one of pi-subagents' own tools (D-RG4-01). */
export interface AgentToolCheck {
  readonly agentTool: (piName: string) => Promise<boolean>;
}

/** How the observer reads the files that pi-subagents writes. */
export interface SubagentFileReads {
  /** Reads the id in the header of a child's session file, its `agent_id`. */
  readonly readHeaderId: (file: string) => Promise<string | undefined>;
  /** Reads a background workflow's status and times its reads (HEVT-07). */
  readonly statusReader: WorkflowStatusReader;
}

const SUBAGENT_FILE_READS: SubagentFileReads = {
  readHeaderId: readSessionHeaderId,
  statusReader: WORKFLOW_STATUS_READER,
};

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
  /**
   * Ends the reads of every followed background workflow. The observer's
   * contexts are stale after `session_shutdown`.
   */
  readonly stopFollowing: () => void;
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

// A child whose start is settled, with the facts that its end event needs.
interface StartedChild {
  readonly agentId: string;
  readonly agentType: string;
  readonly sessionFile: string;
}

// HEVT-07: the tools whose call can run a workflow: a `tasks` run or a chain,
// a workflow script, and the resume that starts a stopped workflow again.
const WORKFLOW_CALL_TOOLS: ReadonlySet<string> = new Set([
  SUBAGENT_TOOL_NAME,
  SUBAGENT_WORKFLOW_TOOL_NAME,
  SUBAGENT_RESUME_TOOL_NAME,
]);

// HEVT-07: the most calls the observer follows at once.
const MAX_CALLS = 64;

// One followed call: the entries of its children by child id, and the agent
// of each child whose `subagent_launch` call passed, by the child's key.
interface FollowedCall {
  readonly children: Map<string, ChildEntry>;
  readonly launches: Map<string, string>;
}

// The key of a single call's own entry among the entries of its call.
const SINGLE_CHILD = "";

// HEVT-07: the reads in a row that find no status before the observer stops
// following a background workflow, ten seconds at one read each half second.
const MAX_UNREAD_STATUS = 20;

// The states of a background workflow's run before it ends.
const RUN_STATES: ReadonlySet<string> = new Set(["queued", "running"]);

// A background workflow call that the observer follows through its run's
// status file: the context of its result, the reads in a row that found no
// status, and the last read in the queue.
interface FollowedRun {
  readonly toolCallId: string;
  readonly runDirectory: string;
  readonly ctx: ExtensionContext;
  unread: number;
  reading: Promise<void>;
}

// What one status read began: the handling of its rows, which never rejects.
interface StatusRead {
  readonly handled: Promise<void>;
}

const NO_ROWS: StatusRead = { handled: Promise.resolve() };

function fieldsOf(value: unknown): Fields {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Fields)
    : {};
}

function firstOf(value: unknown): Fields {
  return Array.isArray(value) ? fieldsOf(value[0]) : {};
}

// OBS-01: a failure is named by its class, since its message may quote the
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
 * after a later load runs no hook. `files` reads the files that pi-subagents
 * writes for its children and runs.
 */
export function createSubagentLifecycle(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  tools: AgentToolCheck,
  executor?: HookExecutor,
  isBackgroundRun: (runId: string) => boolean = () => false,
  files: SubagentFileReads = SUBAGENT_FILE_READS,
): SubagentLifecycle {
  const { readHeaderId, statusReader } = files;
  // Each followed call; a single call's entry has the key `SINGLE_CHILD`.
  const calls = new Map<string, FollowedCall>();
  // HEVT-07: each background workflow call followed through its status file.
  const runs = new Map<string, FollowedRun>();
  // HEVT-07: the ends in progress of each workflow call.
  const ending = new Map<string, Set<Promise<void>>>();
  const current = (): boolean => runtime.currentGeneration() === capturedGeneration;

  function endsOf(toolCallId: string): Promise<void> | undefined {
    const ends = ending.get(toolCallId);
    return ends === undefined ? undefined : Promise.allSettled(ends).then(() => undefined);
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
      WORKFLOW_CALL_TOOLS.has(toolName) &&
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

  // Runs SubagentStart once the header reads and the child does not run it
  // itself, and returns the child's id once it has started. A failed read, or
  // a child that can still report its start, gives the claim back for the next
  // update. A call during a start waits for that start. At the child's end it
  // then asks again, because an earlier read can miss the header, and a child
  // that can still report its start gives the claim back.
  function start(
    entry: ChildEntry,
    toolCallId: string,
    ctx: ExtensionContext,
    atEnd: boolean,
  ): Promise<string | undefined> {
    const { agentType, sessionFile } = entry;
    if (entry.starting !== undefined) {
      return atEnd
        ? entry.starting.then(() => start(entry, toolCallId, ctx, atEnd))
        : entry.starting;
    }

    if (entry.claim !== "none" || agentType === undefined || sessionFile === undefined) {
      return Promise.resolve(entry.agentId);
    }

    entry.claim = "starting";
    const starting = runStart(entry, { agentType, sessionFile }, toolCallId, ctx, atEnd).finally(
      () => {
        delete entry.starting;
      },
    );
    entry.starting = starting;
    return starting;
  }

  async function runStart(
    entry: ChildEntry,
    { agentType, sessionFile }: { readonly agentType: string; readonly sessionFile: string },
    toolCallId: string,
    ctx: ExtensionContext,
    atEnd: boolean,
  ): Promise<string | undefined> {
    const agentId = entry.agentId ?? (await readHeaderId(sessionFile));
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

    if (!atEnd && canReport(agentId, ctx)) {
      entry.claim = "none";
      return undefined;
    }

    if (runtime.childReports?.of(agentId)?.marks.started === true) {
      return agentId;
    }

    const contexts = await runSubagentStart(runtime, pi, ctx, executor, { agentId, agentType });
    if (contexts.length > 0) {
      hookDebugLog(
        `SubagentStart: ${contexts.length} additionalContext value(s) cannot reach the foreground child of tool call ${toolCallId}`,
      );
    }

    return agentId;
  }

  // Settles the start of a workflow child at its end, and returns the child
  // when its end event can run.
  async function startAtEnd(
    entry: ChildEntry,
    toolCallId: string,
    ctx: ExtensionContext,
  ): Promise<StartedChild | undefined> {
    const agentId = await start(entry, toolCallId, ctx, true);
    const { agentType, sessionFile } = entry;
    return agentId === undefined ||
      agentType === undefined ||
      sessionFile === undefined ||
      !current()
      ? undefined
      : { agentId, agentType, sessionFile };
  }

  // D-FCH-04: whether a running child has a report or can still leave one. The
  // report of a resumed child can be that of its former run, so only the
  // child's end reads its marks.
  function canReport(agentId: string, ctx: ExtensionContext): boolean {
    const { childReports } = runtime;
    return (
      childReports !== undefined &&
      (childReports.of(agentId) !== undefined ||
        childReports.expected(agentId, ctx.sessionManager.getSessionId()))
    );
  }

  function ranItsEnd(agentId: string): boolean {
    return runtime.childReports?.of(agentId)?.marks.ended === true;
  }

  async function stop(
    child: StartedChild,
    finalOutput: string | undefined,
    toolCallId: string,
    ctx: ExtensionContext,
  ): Promise<void> {
    if (ranItsEnd(child.agentId)) {
      return;
    }

    await runObservedSubagentStop(
      runtime,
      pi,
      ctx,
      executor,
      { ...child, transcriptPath: child.sessionFile, finalOutput },
      current,
      `tool call ${toolCallId}`,
    );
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
    await start(entry, event.toolCallId, ctx, false);
  }

  // HEVT-07: follows a workflow child once it shows `activity`, the mark of a
  // child that runs in the parent's process, and starts it as a single child.
  // A row of a background workflow's status names only such a child. A child
  // whose run pi-subagents announced as a background run is not followed.
  async function onWorkflowChild(
    toolCallId: string,
    child: Fields,
    ctx: ExtensionContext,
    inProcess = false,
  ): Promise<void> {
    const childId = textOf(child, "childId");
    const runId = textOf(child, "runId");
    if (childId === undefined || (runId !== undefined && isBackgroundRun(runId))) {
      return;
    }

    if (
      !inProcess &&
      entryOf(toolCallId, childId) === undefined &&
      !Object.hasOwn(child, "activity")
    ) {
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
    await start(entry, toolCallId, ctx, false);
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

  // HEVT-07: claims, as the rows arrive, the end of each followed child that
  // a row shows in an end state, and returns the ends it began. A row of a
  // background workflow's status follows its child from that row.
  function claimEndRows(
    toolCallId: string,
    children: readonly Fields[],
    ctx: ExtensionContext,
    inProcess: boolean,
  ): Promise<void>[] {
    touch(toolCallId);
    const ends: Promise<void>[] = [];
    for (const child of children) {
      const state = textOf(child, "state");
      const childId = textOf(child, "childId");
      if (state === undefined || !END_STATES.has(state) || childId === undefined) {
        continue;
      }

      const entry =
        entryOf(toolCallId, childId) ??
        (inProcess
          ? inProcessEntry(toolCallId, childId, child)
          : launchedEntry(toolCallId, childId, child));
      if (entry?.workflow !== undefined && entry.ended !== true) {
        ends.push(claimEnd(toolCallId, entry, child, state, ctx));
      }
    }

    return ends;
  }

  function claimEnds(event: ToolExecutionUpdateEvent, ctx: ExtensionContext): Promise<void>[] {
    const details = fieldsOf(fieldsOf(event.partialResult).details);
    if (!WORKFLOW_CALL_TOOLS.has(event.toolName) || details.mode !== "workflow" || !current()) {
      return [];
    }

    return claimEndRows(event.toolCallId, workflowChildrenOf(details), ctx, false);
  }

  // HEVT-07: follows, from its first row, a child of a background workflow
  // that no read showed running, unless its run is a background run.
  function inProcessEntry(
    toolCallId: string,
    childId: string,
    child: Fields,
  ): ChildEntry | undefined {
    const runId = textOf(child, "runId");
    if (runId !== undefined && isBackgroundRun(runId)) {
      return undefined;
    }

    const entry = entryFor(toolCallId, childId);
    entry.workflow = { toolCallId, childId, runId };
    return entry;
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
      await start(entry, toolCallId, ctx, true);
      return;
    }

    const child = await startAtEnd(entry, toolCallId, ctx);
    if (child === undefined) {
      return;
    }

    const last = await readChildLastMessage(child.sessionFile);
    if (state === "failed") {
      await fail(child, last?.error, ctx);
      return;
    }

    await stop(child, last?.text, toolCallId, ctx);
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
    if (ranItsEnd(child.agentId)) {
      return;
    }

    const errorText = (error ?? "").trim();
    await runStopFailureEvent(
      {
        error: classifyStopFailure(errorText, "error"),
        ...(errorText === ""
          ? {}
          : { error_details: errorText, last_assistant_message: errorText }),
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
    const agentId = await start(entry, event.toolCallId, ctx, true);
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
      await start(entry, toolCallId, ctx, true);
      return;
    }

    const runId = entry.workflow?.runId ?? textOf(result, "runId");
    if (runId !== undefined && isBackgroundRun(runId)) {
      return;
    }

    noteResult(entry, result, undefined);
    noteEnding(entry, result);
    if (entry.halted === true) {
      await start(entry, toolCallId, ctx, true);
      return;
    }

    const child = await startAtEnd(entry, toolCallId, ctx);
    if (child === undefined) {
      return;
    }

    if (failedEnding(entry, result)) {
      await fail(child, entry.error, ctx);
      return;
    }

    await stop(child, textOf(result, "finalOutput"), toolCallId, ctx);
  }

  function following(run: FollowedRun): boolean {
    return runs.get(run.toolCallId) === run && calls.has(run.toolCallId) && current();
  }

  function unfollow(run: FollowedRun): void {
    if (runs.get(run.toolCallId) === run) {
      runs.delete(run.toolCallId);
      calls.delete(run.toolCallId);
    }
  }

  // HEVT-07: gives the rows of one status read to the code of a live
  // update's rows: the ends are claimed before anything else, and the
  // returned handling never rejects. A run whose state ended, or whose
  // status did not read `MAX_UNREAD_STATUS` times in a row, is no longer
  // followed. No path and no row reaches a debug line.
  function applyStatus(run: FollowedRun, status: WorkflowStatus | undefined): StatusRead {
    if (!following(run)) {
      return NO_ROWS;
    }

    if (status === undefined) {
      run.unread += 1;
      if (run.unread >= MAX_UNREAD_STATUS) {
        unfollow(run);
        hookDebugLog(
          `SubagentStart: the status of the background workflow of tool call ${run.toolCallId} did not read ${MAX_UNREAD_STATUS} times`,
        );
      }

      return NO_ROWS;
    }

    run.unread = 0;
    const ends = claimEndRows(run.toolCallId, status.rows, run.ctx, true);
    const starts = status.rows.map((row) => onWorkflowChild(run.toolCallId, row, run.ctx, true));
    if (!RUN_STATES.has(status.state)) {
      unfollow(run);
    }

    return {
      handled: Promise.all([...starts, ...ends]).then(
        () => undefined,
        (error: unknown) => {
          hookDebugLog(
            `SubagentStart: the status rows of tool call ${run.toolCallId} failed (${failureClass(error)})`,
          );
        },
      ),
    };
  }

  // HEVT-07: reads the run's status once, after the read before it, and
  // gives what `applyStatus` gives. A read that rejects writes one debug line.
  function readRun(run: FollowedRun): Promise<StatusRead> {
    const read = run.reading
      .then(async () =>
        following(run) ? applyStatus(run, await statusReader.read(run.runDirectory)) : NO_ROWS,
      )
      .catch((error: unknown) => {
        hookDebugLog(
          `SubagentStart: the status read of tool call ${run.toolCallId} failed (${failureClass(error)})`,
        );
        return NO_ROWS;
      });
    run.reading = read.then(() => undefined);
    return read;
  }

  // HEVT-07: one timed read of a followed run, whose rows are handled before
  // the next read is timed.
  async function tick(run: FollowedRun): Promise<void> {
    if (following(run)) {
      const { handled } = await readRun(run);
      await handled;
    }

    if (!following(run)) {
      unfollow(run);
      return;
    }

    statusReader.wait(() => tick(run));
  }

  // HEVT-07: the launch of the next child of a followed run reads the status
  // once, then waits for the ends in progress.
  async function readThenEnds(run: FollowedRun): Promise<void> {
    await readRun(run);
    await endsOf(run.toolCallId);
  }

  // HEVT-07: follows the background workflow of a result of pi-subagents'
  // own workflow call through the status file of the run that it names, with
  // the result's context. Any other result with `asyncId` forgets its call.
  async function followRun(
    event: ToolResultEvent,
    details: Fields,
    ctx: ExtensionContext,
  ): Promise<void> {
    const runDirectory = textOf(details, "asyncDir");
    if (
      runDirectory === undefined ||
      !(await isWorkflowCall(event.toolName, details)) ||
      !current()
    ) {
      calls.delete(event.toolCallId);
      return;
    }

    callFor(event.toolCallId);
    const run: FollowedRun = {
      toolCallId: event.toolCallId,
      runDirectory,
      ctx,
      unread: 0,
      reading: Promise.resolve(),
    };
    runs.set(event.toolCallId, run);
    statusReader.wait(() => tick(run));
  }

  // HEVT-07: ends the children of a workflow call that the observer follows
  // and that no update ended, or follows a background workflow.
  async function endWorkflow(event: ToolResultEvent, ctx: ExtensionContext): Promise<void> {
    const details = fieldsOf(event.details);
    if (typeof details.asyncId === "string") {
      await followRun(event, details, ctx);
      return;
    }

    const call = calls.get(event.toolCallId);
    calls.delete(event.toolCallId);
    if (call === undefined) {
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
      // HEVT-07: a halted child gets no end event, only a start that is missing.
      await start(entry, event.toolCallId, ctx, true);
      return {};
    }

    if (agentType === undefined || sessionFile === undefined) {
      hookDebugLog(`SubagentStop: the result of tool call ${event.toolCallId} names no child`);
    } else {
      await end(event, entry, { agentType, sessionFile }, textOf(result, "finalOutput"), ctx);
    }

    return event.isError
      ? {}
      : {
          ...childFacts(entry),
          ...(sessionFile === undefined ? {} : await agentMetrics(sessionFile)),
        };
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
      if (
        event.toolName === SUBAGENT_TOOL_NAME &&
        runtime.getRoutingBucket("PostToolUse").some(readsAgent)
      ) {
        return isAgentCall(event.toolName, event.input).then((verified) => {
          if (verified) {
            requestAgentBinding(event.input);
          }
        });
      }

      const parent = event.parentToolCallId;
      if (event.toolName !== SUBAGENT_LAUNCH_TOOL_NAME || parent === undefined) {
        return undefined;
      }

      const run = runs.get(parent);
      return run === undefined ? endsOf(parent) : readThenEnds(run);
    },
    stopFollowing() {
      runs.clear();
    },
  };
}
