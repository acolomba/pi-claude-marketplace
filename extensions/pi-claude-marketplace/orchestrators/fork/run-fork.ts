// orchestrators/fork/run-fork.ts
//
// FMRUN-04 / D-RG6-01: runs the body of a typed fork in a pi-subagents child
// and waits for its end. Each fork registers its own runtime agent and
// disposes it on every end, so no registration outlives its fork.
//
// D-RG6-06 / D-MB-12: inside a pi-subagents child, a fork runs in the child's
// own session and nothing goes on the bus. HTYP-08: a start of the skill that
// the child's fork binding names ends refused, as Claude Code refuses a skill
// started again inside its own fork; the runner compares that one name and
// counts no depth.
//
// D-RG6-02: a fork in the background lane registers its agent and asks
// pi-subagents for a background run of it, whose child reads the fork's
// binding from its extension bindings: the Claude agent, the skill, and the
// rules. The bindings are measured before anything registers, so a fork
// whose limits pi-subagents would not pass fails and starts nothing. The
// registration outlives the launch: it is disposed once, at the run's end,
// at the session's shutdown, or at once when the launch fails. The shutdown
// stops no background run: pi-subagents' runner holds its own copy of the
// agent, and pi-subagents clears its runtime agents at its own teardown.
// While a skill's background run is open, a second start of that skill waits
// for its child; the count of open runs per skill falls at each run's end and
// is emptied at the shutdown.
//
// D-RG6-04: a background fork with a rule names the child entry too. Its
// child is another Pi, which judges with the whole extension when it loads
// it; the entry there refuses every tool call until the whole extension marks
// that it judges the child, so a child without it runs no tool. A background
// fork with no rule names no entry. A fork of either lane with a rule fails
// before anything registers when the entry file is missing.
//
// D-RG6-04: a waiting fork's agent loads this extension's child entry,
// `fork-child.ts`, which judges each tool call of the child against the
// fork's launch. The runner sets the launch under the fork's agent name
// before it registers the agent and deletes it at every end. A launch with a
// rule ends with the whole rules `Agent` and `Workflow`: no child of the
// child and no agent of a workflow loads the entry, so the child may start
// neither.
//
// D-RG6-04: pi-subagents skips a `subagentOnlyExtensions` file that does not
// load, with no error, so the runner checks the mark that only a loaded entry
// leaves. It reads it at the first update that shows the child's work, which
// pi-subagents sends before the child runs its first tool, and cancels a
// child with a rule and no mark inside that update; it reads it again at the
// end. A fork with a rule whose entry file is missing or left no mark fails,
// and its child's answer is shown nowhere. A fork with no rule runs on with
// one debug line.
//
// D-RG6-03 / D-RG6-04: the fork runs on the agent its frontmatter names, and
// the skill's effort wins over that agent's own thinking level. A plugin agent
// that cannot be read fails the fork in both lanes, and nothing registers.
//
// D-RG7-06: the start's model, which the edge resolved from Pi's registry,
// wins over that agent's own model in both lanes. The definition names it as
// `<provider>/<id>`, never as the author wrote it, and a start with no model
// keeps the agent's own. D-CPL4-04: a fork whose skill and agent name none
// takes the model of `CLAUDE_CODE_SUBAGENT_MODEL`, except with the agent
// `Explore` or `Plan`.
//
// D-RG6-03 / HEVT-06: the runner reports the start of a waiting fork, then the
// end of a completed or a failed one, with Claude Code's name of the fork's
// agent. The observer of `bridges/hooks/observed-subagent.ts` runs
// SubagentStart, SubagentStop and StopFailure for these reports. A cancelled
// fork and one that the shutdown ends report no end, and one that runs in the
// session reports nothing.
//
// D-FCH-03 / D-FCH-04: while this session offers its hooks, the launch lets the
// child run them itself, and the observer leaves the events to the child that
// marked them. So the runner reports the start at the first update that shows
// the child's work. By then the child's first run has begun, so its mark exists
// if it ever will. A child that showed no work has its start reported at its
// end. Without the offer no child can leave a mark, and the runner reports the
// start once pi-subagents answers the delegation. In both cases the report of
// the end waits for that of the start.
//
// T-06-02 / T-06-21: a wait ends only on pi-subagents' answer, at the session's
// shutdown, which cancels each open delegation first, or at the start's stop
// signal, which cancels the delegation and ends the wait at once with Claude
// Code's interruption text; the runner sets no time limit of its own. A stop
// before the delegation opens starts nothing.

import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import { forkAgentName, forkThinking } from "../../domain/fork-agent.ts";
import { FORK_INTERRUPTED, forkLane } from "../../domain/fork-plan.ts";
import {
  delegate,
  registerRuntimeAgent,
  spawnBackground,
  watchAsyncRun,
} from "../../platform/subagent-bus.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { forkAgentModel, subagentModelVariable } from "../agent-models/agent-start.ts";

import {
  canonicalBindingsBytes,
  deleteForkLaunch,
  forkBindings,
  forkLaunchLoaded,
  forkLimit,
  setForkLaunch,
} from "./fork-launch.ts";
import { resolveForkAgent } from "./plugin-agent.ts";

import type { ForkChild, ForkHookObserver } from "../../bridges/hooks/observed-subagent.ts";
import type { ModelRef } from "../../domain/claude-model.ts";
import type { ForkAgentDefinition } from "../../domain/fork-agent.ts";
import type { ForkFrontmatter, ForkToolEnd } from "../../domain/fork-plan.ts";
import type { RunSettings } from "../../domain/run-settings.ts";
import type { ExtensionContext, ExtensionMode, PiEventBus } from "../../platform/pi-api.ts";
import type {
  Delegation,
  DelegationResponse,
  DelegationUpdate,
  DelegationUpdateListener,
  RuntimeAgentRegistration,
} from "../../platform/subagent-bus.ts";
import type { AgentModelFallback } from "../agent-models/agent-start.ts";
import type { ForkBinding } from "./fork-launch.ts";
import type { ResolvedForkAgent } from "./plugin-agent.ts";

/** One typed fork, with what its frontmatter and the session give it. */
export interface ForkStart {
  /**
   * The name of the skill or command as its start gives it: a skill's
   * generated name, such as `demo-fork`, or Pi's command name, such as
   * `demo:greet`.
   */
  readonly name: string;
  readonly task: string;
  readonly fork: ForkFrontmatter;
  readonly settings: RunSettings | undefined;
  readonly sessionId: string;
  readonly cwd: string;
  readonly projectTrusted: boolean;
  readonly mode: ExtensionMode;
  /** The signal that stops the wait, such as the abort signal of the tool call that started it. */
  readonly stop?: AbortSignal | undefined;
  /**
   * D-RG7-06: the model of Pi's registry, with a key, that the start's
   * `model` value names; none for no value, `inherit`, or a value that
   * cannot run.
   */
  readonly model?: ModelRef | undefined;
}

/** How a fork ended: in the session instead, with the child's result, or at shutdown. */
export type ForkEnd =
  | { readonly kind: "inline"; readonly reason: "not-loaded" | "child" }
  | ForkToolEnd
  | { readonly kind: "shutdown" };

type ForkResult = Extract<ForkEnd, { readonly kind: "result" }>;

/** The forks of one extension load. */
export interface ForkRunner {
  readonly run: (start: ForkStart, ctx: ExtensionContext) => Promise<ForkEnd>;
  /** Cancels each open delegation, ends its wait, and disposes each background fork's agent. */
  readonly endAll: () => void;
}

export interface ForkRunnerOptions {
  /** The environment of Pi, `process.env` in production. */
  readonly env?: NodeJS.ProcessEnv;
  readonly createRequestId?: () => string;
  /** The tool limits of the session's open run now; none while no run is open. */
  readonly openLimits: () => readonly string[];
  /** Takes the reports of a waiting fork's start and end. */
  readonly hooks: ForkHookObserver;
  /**
   * D-FCH-03: whether the children of this session can run its hooks
   * themselves now. An absent option means no. Do not ask the slot of the offer
   * instead: with several sessions in one process it can hold another one's.
   */
  readonly offersHooks?: (() => boolean) | undefined;
  /** D-CPL4-05: says that the fork's agent does not run on the model that its value names. */
  readonly warnFallback?:
    ((ctx: ExtensionContext, fallback: AgentModelFallback) => void) | undefined;
  /** The holder of the launches that the children read; `globalThis` in production. */
  readonly slot?: object;
  /** Whether the child entry's file is there; production checks the file. */
  readonly entryExists?: () => Promise<boolean>;
  /** The fork binding that a pi-subagents child read at load, if any. */
  readonly binding?: ForkBinding | "unreadable" | undefined;
  /** Runs `task` after pi-subagents' completion listeners; `setImmediate` in production. */
  readonly defer?: (task: () => void) => void;
}

// D-RG6-04: the absolute path of the entry that a waiting fork's child
// loads, two directories up from this module.
const FORK_CHILD_ENTRY = fileURLToPath(new URL("../../fork-child.ts", import.meta.url));

const noWarning = (): void => undefined;

const LAUNCH_TAKEN =
  "The tool limits of this fork cannot be passed to its child, so the fork failed.";

const WHOLE_START_RULES = ["Agent", "Workflow"];

// pi-subagents' cap of the extension bindings of one launch, in UTF-8 bytes.
const MAX_SPAWN_BINDINGS_BYTES = 16_384;

const ENTRY_MISSING =
  "The file fork-child.ts of this extension is missing, so a fork with tool limits cannot run.";

const AGENT_UNREADABLE = "The installed agent of this fork cannot be read, so the fork failed.";

const CHILD_NOT_LOADED = "The child of this fork did not load its tool limits, so the fork failed.";

const SHUTDOWN: Extract<ForkEnd, { readonly kind: "shutdown" }> = { kind: "shutdown" };

const REFUSED: Extract<ForkEnd, { readonly kind: "refused" }> = { kind: "refused" };

const IN_CHILD: Extract<ForkEnd, { readonly kind: "inline" }> = { kind: "inline", reason: "child" };

function nestedForkEnd(binding: ForkBinding | "unreadable" | undefined, name: string): ForkEnd {
  return typeof binding === "object" && name === binding.skill ? REFUSED : IN_CHILD;
}

// Claude Code's text for a fork whose agent gave no text.
const COMMAND_COMPLETED = "Command completed";

const STOPPED: ForkResult = { kind: "result", status: "cancelled", text: FORK_INTERRUPTED };

// pi-subagents fails a child whose last reply holds no text with an error
// that starts so; Claude Code reads that end as a completed command.
const NO_OUTPUT_PREFIX = "Subagent produced no output";

const COMPLETED_EMPTY: ForkResult = {
  kind: "result",
  status: "completed",
  text: COMMAND_COMPLETED,
};

// pi-subagents adds a paragraph about the run after an error, which Claude
// Code's text of a failed fork does not have.
function firstParagraph(text: string): string {
  const [first = ""] = text.split(/\n[ \t]*\n/u);
  return first.trim();
}

// The end that pi-subagents' `response` gives a fork.
function forkEndOf(response: DelegationResponse): ForkResult {
  const { status, text } = response;
  const error = response.error ?? "";
  if (status === "cancelled") {
    return STOPPED;
  }

  if (status === "completed" && text.trim() !== "") {
    return { kind: "result", status: "completed", text };
  }

  if (status === "completed" || (status === "failed" && error.startsWith(NO_OUTPUT_PREFIX))) {
    return COMPLETED_EMPTY;
  }

  return { kind: "result", status: "failed", text: firstParagraph(error) || status };
}

// D-RG6-04: the rules a fork's child judges as its own: the skill's limits,
// then the open run's, each once, and after a list that is not empty the
// whole rules `Agent` and `Workflow`, each one the list lacks. No session
// that the child starts loads this extension's judge: neither a child of the
// child nor an agent of a workflow.
function launchRules(start: ForkStart, openLimits: () => readonly string[]): readonly string[] {
  const rules = [...new Set([...(start.settings?.limits ?? []), ...openLimits()])];
  return rules.length === 0 ? rules : [...new Set([...rules, ...WHOLE_START_RULES])];
}

// D-RG6-04: the skill's effort replaces the agent's own thinking level, and
// the child loads the entry that judges its tool calls when its file is there.
function childDefinition(
  definition: ForkAgentDefinition,
  thinking: string | undefined,
  withEntry: boolean,
): ForkAgentDefinition {
  return {
    ...definition,
    ...(thinking === undefined ? {} : { thinking }),
    ...(withEntry ? { subagentOnlyExtensions: [FORK_CHILD_ENTRY] } : {}),
  };
}

/** What the child of a fork runs on, and the fallback of its model that a warning names. */
interface ForkAgent {
  readonly definition: ForkAgentDefinition;
  readonly fallback: AgentModelFallback | undefined;
}

// D-RG7-06: the start's model replaces the agent's own model. D-CPL4-05:
// without one, the definition names the model that the value of a plugin agent
// selects now. D-CPL4-04: the variable of `env` decides when neither the skill
// nor the agent has a value.
function withStartModel(
  { claudeName, definition, model: fileModel, takesVariable }: ResolvedForkAgent,
  start: ForkStart,
  ctx: ExtensionContext,
  env: NodeJS.ProcessEnv,
): ForkAgent {
  if (start.model !== undefined) {
    const model = `${start.model.provider}/${start.model.id}`;
    return { definition: { ...definition, model }, fallback: undefined };
  }

  const variable =
    takesVariable === true && start.fork.namesModel !== true
      ? subagentModelVariable(env)
      : undefined;
  const { model, fallback } = forkAgentModel(claudeName, { model: fileModel, variable }, ctx);
  return {
    definition: model === undefined ? definition : { ...definition, model },
    fallback,
  };
}

// Whether an update shows the child at work: pi-subagents sends its first
// update before the child's session exists, with none of these set.
function showsWork(update: DelegationUpdate): boolean {
  return (
    (update.toolCount ?? 0) > 0 ||
    (update.currentTool ?? "") !== "" ||
    (update.recentOutput ?? "") !== "" ||
    (update.tokens ?? 0) > 0
  );
}

/** How a fork checks its child's mark: it needs one, it notes a missing one, or it has no entry. */
type MarkCheck = "required" | "noted" | "none";

interface MarkWatch {
  readonly onUpdate: DelegationUpdateListener;
  /** Whether the fork may keep its child's answer. */
  readonly loaded: () => boolean;
}

// D-RG6-04: the reads of the mark of `agent`. The read at the first update
// that shows work cancels a child that needs a mark and has none in the same
// call, so pi-subagents aborts the child's run before its first tool runs.
function markWatch(agent: string, slot: object, check: MarkCheck): MarkWatch {
  let read = false;
  let lost = false;
  return {
    onUpdate: (update, cancel) => {
      if (check !== "required" || read || !showsWork(update)) {
        return;
      }

      read = true;
      if (!forkLaunchLoaded(agent, slot)) {
        lost = true;
        cancel();
      }
    },
    loaded: () => {
      if (check === "none" || (!lost && forkLaunchLoaded(agent, slot))) {
        return true;
      }

      if (check === "noted") {
        hookDebugLog("fork child entry left no mark", "fork");
      }

      return check === "noted";
    },
  };
}

interface OpenWait {
  readonly cancel: () => void;
  readonly controller: AbortController;
}

function aborted(signal: AbortSignal): Promise<typeof SHUTDOWN> {
  return new Promise((resolve) => {
    signal.addEventListener(
      "abort",
      () => {
        resolve(SHUTDOWN);
      },
      { once: true },
    );
  });
}

// The stop end once `stop` aborts; `release` removes its listener. A stop
// cancels the delegation in its own listener, so the child ends with it.
function stopped(
  stop: AbortSignal | undefined,
  cancel: () => void,
): { readonly ended: Promise<typeof STOPPED>; readonly release: () => void } {
  const released = new AbortController();
  const ended = new Promise<typeof STOPPED>((resolve) => {
    stop?.addEventListener(
      "abort",
      () => {
        cancel();
        resolve(STOPPED);
      },
      { once: true, signal: released.signal },
    );
  });
  return {
    ended,
    release: () => {
      released.abort();
    },
  };
}

async function noHooks(): Promise<void> {
  // A background launch reports no start, and a child that may run its own
  // hooks has its start reported later.
}

/** D-FCH-04: how the runner reports the start of a fork's child. */
interface StartReport {
  /** Whether the child may run its own hooks, so that its start is reported once it shows work. */
  readonly hooked: boolean;
  /** Reports the start at the first call; each call gives the promise of that report. */
  readonly report: () => Promise<void>;
}

// `task`, run at the first call only.
function once(task: () => Promise<void>): () => Promise<void> {
  let run: Promise<void> | undefined;
  return () => (run ??= task());
}

// `response`, once the start of its child is reported.
async function reportedAfter(
  response: Promise<DelegationResponse>,
  report: () => Promise<void>,
): Promise<DelegationResponse> {
  const answer = await response;
  await report();
  return answer;
}

// NFR-2: a hook run that fails leaves the fork's end as it is.
async function runHooks(event: string, hooks: () => Promise<void>): Promise<void> {
  try {
    await hooks();
  } catch (error: unknown) {
    const failure = error instanceof Error ? error.name : typeof error;
    hookDebugLog(`fork ${event} hooks failed (${failure})`, "fork");
  }
}

/** FMRUN-04: the runner of one extension load's forks over Pi's event bus. */
export function createForkRunner(
  events: PiEventBus,
  {
    env = process.env,
    createRequestId = randomUUID,
    openLimits,
    hooks,
    offersHooks = () => false,
    warnFallback = noWarning,
    slot = globalThis,
    entryExists = () => pathExists(FORK_CHILD_ENTRY),
    binding,
    defer = setImmediate,
  }: ForkRunnerOptions,
): ForkRunner {
  const open = new Set<OpenWait>();
  const background = new Set<() => void>();
  // The open background runs, one entry per launch, by the name of the skill.
  const running = new Set<{ readonly name: string }>();
  let shutdowns = 0;

  // `answer`, or the end of a shutdown or a stop that comes first, which
  // calls `cancel`. The race is open while `opened` runs, so a shutdown or a
  // stop then ends it too, and wins over an answer that settled meanwhile:
  // `Promise.race` takes the first of its settled promises in array order.
  const race = async <T>(
    cancel: () => void,
    stop: AbortSignal | undefined,
    answer: Promise<T>,
    opened: () => Promise<void>,
  ): Promise<T | typeof SHUTDOWN | typeof STOPPED> => {
    const entry: OpenWait = { cancel, controller: new AbortController() };
    open.add(entry);
    const stopEnd = stopped(stop, cancel);
    try {
      const shutdown = aborted(entry.controller.signal);
      await opened();
      return await Promise.race([shutdown, stopEnd.ended, answer]);
    } finally {
      stopEnd.release();
      open.delete(entry);
    }
  };

  // The response, or the end of a shutdown or a stop that comes first. The
  // hooks of the fork's start run inside the wait, so a shutdown or a stop then
  // ends it too: at its opening, or after the response of a child that may run
  // its own hooks.
  const wait = (
    delegation: Extract<Delegation, { kind: "answered" }>,
    { hooked, report }: StartReport,
    stop: AbortSignal | undefined,
  ): Promise<DelegationResponse | typeof SHUTDOWN | typeof STOPPED> => {
    const { cancel, response } = delegation;
    return hooked
      ? race(cancel, stop, reportedAfter(response, report), noHooks)
      : race(cancel, stop, response, report);
  };

  const ended = async (
    ctx: ExtensionContext,
    child: ForkChild,
    response: DelegationResponse,
  ): Promise<ForkEnd> => {
    const end = forkEndOf(response);
    if (end.status === "completed") {
      const text = response.status === "completed" ? response.text : "";
      const finalOutput = text.trim() === "" ? "" : text;
      await runHooks("SubagentStop", () =>
        hooks.stopped(ctx, { ...child, finalOutput, runId: response.runId }),
      );
    } else if (end.status === "failed") {
      const error = firstParagraph(response.error ?? "");
      await runHooks("StopFailure", () => hooks.failed(ctx, { ...child, error }));
    }

    return end;
  };

  const waited = async (
    delegation: Extract<Delegation, { kind: "answered" }>,
    ctx: ExtensionContext,
    child: ForkChild,
    watch: MarkWatch,
    start: StartReport,
    stop: AbortSignal | undefined,
  ): Promise<ForkEnd> => {
    const waitEnd = await wait(delegation, start, stop);
    // A shutdown or a stop has a kind, and pi-subagents' response has none.
    if ("kind" in waitEnd) {
      return waitEnd;
    }

    if (!watch.loaded()) {
      await runHooks("StopFailure", () => hooks.failed(ctx, { ...child, error: CHILD_NOT_LOADED }));
      return { kind: "result", status: "failed", text: CHILD_NOT_LOADED };
    }

    const limit = forkLimit(child.agent, slot);
    if (limit !== undefined) {
      const text = `Partial result: this agent stopped at its ${limit}-turn limit before finishing.`;
      await runHooks("SubagentStop", () =>
        hooks.stopped(ctx, { ...child, finalOutput: text, runId: waitEnd.runId }),
      );
      return { kind: "result", status: "completed", text };
    }

    return ended(ctx, child, waitEnd);
  };

  // Registers the agent of a fork. A fork whose agent does not register starts
  // no child on its model, so only a registered one warns of the model.
  const register = (
    ctx: ExtensionContext,
    agent: string,
    { definition, fallback }: ForkAgent,
  ): RuntimeAgentRegistration => {
    const registration = registerRuntimeAgent(events, agent, definition);
    if (registration.kind === "registered" && fallback !== undefined) {
      warnFallback(ctx, fallback);
    }

    return registration;
  };

  // Registers the fork's agent, delegates the task, and waits for its end;
  // the agent is disposed and the delegation closed at every end.
  const delegated = async (
    start: ForkStart,
    ctx: ExtensionContext,
    child: ForkChild,
    forkAgent: ForkAgent,
    watch: MarkWatch,
    hooked: boolean,
  ): Promise<ForkEnd> => {
    const { agentId: requestId, agent } = child;
    const registration = register(ctx, agent, forkAgent);
    if (registration.kind === "no-owner") {
      return { kind: "inline", reason: "not-loaded" };
    }

    if (registration.kind === "refused") {
      return { kind: "result", status: "failed", text: registration.reason };
    }

    const report = once(() => runHooks("SubagentStart", () => hooks.started(ctx, child)));
    let delegation: Delegation = { kind: "unanswered" };
    try {
      delegation = delegate(
        events,
        {
          requestId,
          ownerRunId: start.sessionId,
          nodeId: `fork-${requestId}`,
          agent,
          task: start.task,
          cwd: start.cwd,
        },
        (update, cancel) => {
          watch.onUpdate(update, cancel);
          if (hooked && showsWork(update)) {
            void report();
          }
        },
      );
      return delegation.kind === "answered"
        ? await waited(delegation, ctx, child, watch, { hooked, report }, start.stop)
        : { kind: "inline", reason: "not-loaded" };
    } finally {
      registration.dispose();
      if (delegation.kind === "answered") {
        delegation.close();
      }
    }
  };

  // D-RG6-02: launches the fork in the background. The agent's registration
  // is released once: at once when the launch fails, at the run's end, or at
  // the shutdown.
  const launched = async (
    start: ForkStart,
    ctx: ExtensionContext,
    { agentId: requestId, agent }: ForkChild,
    forkAgent: ForkAgent,
    forkBinding: ForkBinding,
  ): Promise<ForkEnd> => {
    const extensionBindings = forkBindings(forkBinding);
    const bytes = canonicalBindingsBytes(extensionBindings);
    if (bytes > MAX_SPAWN_BINDINGS_BYTES) {
      const text = `The tool limits of this fork take ${bytes} bytes, more than the ${MAX_SPAWN_BINDINGS_BYTES} that pi-subagents passes to a child.`;
      return { kind: "result", status: "failed", text };
    }

    const registration = register(ctx, agent, forkAgent);
    if (registration.kind !== "registered") {
      return registration.kind === "no-owner"
        ? { kind: "inline", reason: "not-loaded" }
        : { kind: "result", status: "failed", text: registration.reason };
    }

    const watch = watchAsyncRun(events, agent);
    const release = (): void => {
      if (background.delete(release)) {
        watch.close();
        registration.dispose();
      }
    };

    background.add(release);
    // D-PO2-02: pi-subagents' background runner replaces each `{previous}` of a
    // task, in one pass, with the output of an earlier step, which a fork does
    // not have. So the task sends a text that this pass turns back into
    // `{previous}`, and the child gets the author's text and the saved values
    // letter for letter. The scenario "A typed skill that forks in the background
    // gives its child a saved value letter for letter, also with the text
    // {previous}" checks it against the installed release. The waiting lane has
    // no such pass.
    const task = start.task.replaceAll("{previous}", "{prev{previous}ious}");
    const request = { requestId, agent, task, extensionBindings };
    const spawn = spawnBackground(events, request);
    // A stop or a shutdown during the wait closes the reply channel and
    // withdraws nothing: pi-subagents has no cancel of a spawn request, so a
    // run that it launches after that runs on with no watch here.
    const reply = await race(spawn.close, start.stop, spawn.reply, noHooks);
    if (reply.kind !== "launched") {
      release();
      return reply.kind === "refused"
        ? { kind: "result", status: "failed", text: firstParagraph(reply.error) }
        : reply;
    }

    const run = { name: start.name };
    running.add(run);
    watch.follow(reply.asyncId, () => {
      running.delete(run);
      defer(release);
    });
    return { kind: "launched", asyncId: reply.asyncId };
  };

  const run = async (start: ForkStart, ctx: ExtensionContext): Promise<ForkEnd> => {
    if (isSubagentChild(env)) {
      return nestedForkEnd(binding, start.name);
    }

    const requestId = createRequestId();
    const shutdownsAtStart = shutdowns;
    const stillRunning = [...running].some(({ name }) => name === start.name);
    const disabled = env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS?.trim().toLowerCase();
    const waits =
      ["1", "true", "yes", "on"].includes(disabled ?? "") ||
      forkLane(start.fork, start.mode, stillRunning) === "wait";
    const withEntry = await entryExists();
    const forkAgent = await resolveForkAgent(start.name, start.fork.agent, start);
    // T-06-02: a shutdown or a stop can come while the entry file or the
    // agent file is read, before a delegation is open to cancel.
    if (shutdowns !== shutdownsAtStart) {
      return SHUTDOWN;
    }

    if (start.stop?.aborted === true) {
      return STOPPED;
    }

    if (forkAgent === "unreadable") {
      return { kind: "result", status: "failed", text: AGENT_UNREADABLE };
    }

    if (forkAgent.refusal !== undefined) {
      return { kind: "result", status: "failed", text: forkAgent.refusal };
    }

    const { claudeName } = forkAgent;
    const rules = launchRules(start, openLimits);
    if (!withEntry && rules.length > 0) {
      return { kind: "result", status: "failed", text: ENTRY_MISSING };
    }

    const agent = forkAgentName(claudeName, requestId);
    const child: ForkChild = { agentId: requestId, agentType: claudeName, agent };
    const { definition, fallback } = withStartModel(forkAgent, start, ctx, env);
    const thinking = forkThinking(start.settings?.effort);
    const childAgent = (loadsEntry: boolean): ForkAgent => ({
      definition: childDefinition(definition, thinking, loadsEntry),
      fallback,
    });
    if (!waits) {
      const forkBinding = { claudeAgent: claudeName, skill: start.name, rules };
      return launched(start, ctx, child, childAgent(rules.length > 0), forkBinding);
    }

    if (!withEntry) {
      hookDebugLog("fork child entry missing", "fork");
    }

    const hooked = offersHooks();
    const launch = { rules, ...(hooked ? { hooks: { claudeAgent: claudeName } } : {}) };
    // T-06-16: two forks never share a launch.
    if (setForkLaunch(agent, launch, slot) === "taken") {
      return { kind: "result", status: "failed", text: LAUNCH_TAKEN };
    }

    const check: MarkCheck = rules.length > 0 ? "required" : "noted";
    try {
      return await delegated(
        start,
        ctx,
        child,
        childAgent(withEntry),
        markWatch(agent, slot, withEntry ? check : "none"),
        hooked,
      );
    } finally {
      deleteForkLaunch(agent, slot);
    }
  };

  return {
    run,
    endAll: () => {
      shutdowns += 1;
      for (const entry of open) {
        entry.cancel();
        entry.controller.abort();
      }

      for (const release of background) {
        release();
      }

      running.clear();
    },
  };
}
