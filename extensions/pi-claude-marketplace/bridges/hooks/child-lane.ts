// bridges/hooks/child-lane.ts
//
// D-FCH-02: the main session's hooks for a child that runs in Pi's own
// process. The child's entry calls `attach` with the child's Pi API, and the
// child gets the hooks bridge of every other session, with a runtime of its
// own.
//
// The bridge registers while the child loads, but nobody knows yet which child
// it is. So its hooks stay closed until the child's first run starts. There
// the lane decides once whether this child runs its own hooks. It stays closed
// in these children, and they keep only what the main session runs for them:
//
//   - The child of an agent hook. Otherwise a hook could start itself
//     (D-FCH-05).
//   - A fork, for the entry of an ordinary child. The fork's own entry asks
//     for itself, so that a limit check follows the hooks (D-FCH-03). Its claim
//     on the session names the fork also when the launch is gone.
//   - A child that loads this whole extension, because it has a bridge already.
//   - A child that could not read the hooks of a plugin whose hooks the main
//     session has. A read that fails leaves only a debug line and a smaller
//     table, so the lane compares the two tables. A plugin that neither side
//     could read closes nothing, or one broken plugin would take the guards of
//     all others from every child. A plugin that another Pi removed or disabled
//     closes nothing for the same reason. The main session has its hooks until
//     the next load, but the installation state that the child read has not.
//   - A child whose agent or launch cannot be read.
//
// A lane that a failure closes takes guards away, so the main session shows
// the reason, once for each reason.
//
// An open lane runs the main session's own entry of each plugin that both sides
// hold as one install, with its option values. The child read the disk later, so
// without that a value that the user saved since would reach the child's hooks
// before the reload that brings it to the main session's (OPTUSE-05). Another Pi
// can update a plugin in between and remove the folder of the version that the
// main session loaded. A guard from that folder would not start and would block
// nothing. So with another folder or other hooks, the child runs the version that
// it read, with the values that were saved then.
//
// D-FCH-04: an open lane leaves a report of what the child did itself, and
// only that report makes the main session skip an event. A child ends before
// the main session handles its result, so a closed report stays for a while.

import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";

import { createSubagentBus } from "../../platform/subagent-bus.ts";
import { activeAgentName } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice } from "../../shared/notification-dispatch.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";
import { settlesWithin } from "../../shared/settles-within.ts";

import { HOOK_AGENT_PREFIX } from "./agent-delegation.ts";
import { createHooksHydration, createHooksRouting } from "./event-router.ts";
import { createHooksRuntime } from "./runtime.ts";

import type {
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
} from "../../platform/pi-api.ts";
import type { AttachChildHooks, ChildHooksAsker } from "../../shared/child-hooks-slot.ts";
import type { HooksHydrationDeps } from "./event-router.ts";
import type { CacheEntry } from "./routing-state.ts";
import type { ChildMarks, ChildReports, HooksHost, HooksRuntime } from "./runtime.ts";

/** What a child reads under its agent's name. */
export type ChildLaunchRead =
  | {
      readonly kind: "launch";
      readonly launch: {
        readonly rules: readonly string[];
        readonly hooks?: { readonly claudeAgent: string };
      };
    }
  | { readonly kind: "missing" }
  | { readonly kind: "unreadable" };

/** What the hooks of the children take from the main session. */
export interface ChildHooksDeps {
  /** The main session's own readers. */
  readonly hydration: HooksHydrationDeps;
  /** Only the main process can delegate a guarded agent check. */
  readonly guardFor?:
    ((limits: () => readonly string[]) => HooksRuntime["acquireAgentGuard"]) | undefined;
  /** The main session, or `undefined` once it closed. */
  readonly host: () => HooksHost | undefined;
  /** Whether pi-subagents loads this extension's entry in a child that starts now. */
  readonly expected: () => boolean;
  /** The hooks that the main session holds, with their option values, by plugin key. */
  readonly held: () => ReadonlyMap<string, CacheEntry>;
  readonly readLaunch: (agent: string) => ChildLaunchRead;
  /** Whether the entry of forks claimed the child with this session manager. */
  readonly isFork: (session: object) => boolean;
}

/** The hooks that a main session gives its children, and what the children report. */
export interface ChildHooks {
  readonly attach: AttachChildHooks;
  readonly reports: ChildReports;
}

// How long the end of a stopped child's session waits for the run that its
// start hooks held up. pi-subagents bounds the whole end at 5 seconds.
const HELD_RUN_WAIT_MS = 1_000;

// D-FCH-04: how many closed reports and decided lanes stay, the newest ones.
const MAX_KEPT = 256;

// The command of this whole extension. A child that has it loaded a second
// copy, whose own bridge runs the child's tool hooks as those of a session of
// its own. A lane beside that copy would run them twice, and after the copy's
// last limit check, so a rewrite could pass a limit (T-06-12). Pi numbers a
// name that two extensions register.
const EXTENSION_COMMAND = /^claude:plugin(?::\d+)?$/;

interface KeptReport {
  readonly sessionId: string;
  readonly marks: ChildMarks;
  closed: boolean;
}

// Who a child with an open lane is: the key of its report, and Claude Code's
// name of a fork's agent.
interface LaneOwner {
  readonly reportKey: string;
  readonly rules: readonly string[];
  readonly claudeAgent: string | undefined;
}

interface OpenLane extends LaneOwner {
  readonly report: KeptReport;
}

/** Whether two entries of one plugin come from the same install, so only the option values differ. */
function isSameInstall(one: CacheEntry, other: CacheEntry): boolean {
  return one.resolvedSource === other.resolvedSource && isDeepStrictEqual(one.config, other.config);
}

/**
 * Creates the hooks of one main session's children. `attach` rejects when the
 * bridge does not register, and the child then runs no hook.
 */
export function createChildHooks(deps: ChildHooksDeps): ChildHooks {
  const kept = new Map<string, KeptReport>();
  const decided = new Set<string>();
  const shown = new Set<string>();

  const reports: ChildReports = {
    expected(child, launcher) {
      return (
        deps.expected() &&
        !decided.has(child) &&
        (decided.has(launcher) || launcher === deps.host()?.ctx.sessionManager.getSessionId())
      );
    },
    of(key) {
      const report = kept.get(key);
      return (
        report && {
          sessionId: report.sessionId,
          marks: { ...report.marks },
          closed: report.closed,
        }
      );
    },
  };

  function recordDecision(sessionId: string): void {
    decided.add(sessionId);
    for (const oldest of [...decided].slice(0, -MAX_KEPT)) {
      decided.delete(oldest);
    }
  }

  // The reason must not end the child's run start, so a session that shows
  // nothing leaves a debug line (NFR-2).
  function showClosed(reason: string): void {
    const host = deps.host();
    if (host === undefined || shown.has(reason)) {
      return;
    }

    try {
      notifyHookNotice(
        host.ctx,
        openNotificationRun(host.pi, { kind: "hook" }),
        `Plugin hooks do not run in a subagent: ${reason}. No hook checks its tool calls.`,
        "info",
      );
      shown.add(reason);
    } catch (error: unknown) {
      hookDebugLog(`a child's hooks: notice failed: ${errorMessage(error)}`);
    }
  }

  // The newest closed report goes last. Another load of the session can have
  // taken the key.
  function closeReport({ reportKey, report }: OpenLane): void {
    if (kept.get(reportKey) !== report) {
      return;
    }

    report.closed = true;
    kept.delete(reportKey);
    kept.set(reportKey, report);
    const closed = [...kept].filter(([, { closed: isClosed }]) => isClosed);
    for (const [oldest] of closed.slice(0, -MAX_KEPT)) {
      kept.delete(oldest);
    }
  }

  // A child's session can load again under its id. What the former load left
  // does not answer for the new one.
  function forgetFormerLoad(_event: unknown, ctx: ExtensionContext): void {
    const sessionId = ctx.sessionManager.getSessionId();
    decided.delete(sessionId);
    for (const [key, report] of kept) {
      if (report.sessionId === sessionId) {
        kept.delete(key);
      }
    }
  }

  // Answers `undefined` for a child that another entry, another bridge, or
  // nobody serves, and throws for a child whose facts are missing.
  function laneOwner(
    pi: ExtensionAPI,
    asker: ChildHooksAsker,
    runtime: HooksRuntime,
    event: BeforeAgentStartEvent,
    { sessionManager }: ExtensionContext,
  ): LaneOwner | undefined {
    const agent = activeAgentName(event.systemPromptOptions);
    if (typeof agent !== "string") {
      throw new TypeError("the name of its agent cannot be read");
    }

    if (
      agent.startsWith(HOOK_AGENT_PREFIX) ||
      (asker === "child" && deps.isFork(sessionManager)) ||
      pi.getCommands().some(({ name }) => EXTENSION_COMMAND.test(name))
    ) {
      return undefined;
    }

    const read = deps.readLaunch(agent);
    if (read.kind === "unreadable") {
      throw new Error("its launch cannot be read");
    }

    const claudeAgent = read.kind === "launch" ? read.launch.hooks?.claudeAgent : undefined;
    if (asker === "fork" ? claudeAgent === undefined : read.kind === "launch") {
      return undefined;
    }

    const own = runtime.parsedConfigEntries();
    for (const key of deps.held().keys()) {
      if (!own.has(key) && !runtime.hooksRemoved(key)) {
        const [, marketplace, plugin] = key.split("\0");
        throw new Error(`it could not read the hooks of ${plugin}@${marketplace}`);
      }
    }

    return {
      reportKey: asker === "fork" ? agent : sessionManager.getSessionId(),
      rules: read.kind === "launch" ? read.launch.rules : [],
      claudeAgent,
    };
  }

  // The main session's option values take the place of those that the child
  // read. A plugin that only the child has, or that the child read in another
  // version, keeps what the child read.
  function takeHeldEntries(runtime: HooksRuntime): void {
    for (const [key, entry] of deps.held()) {
      const own = runtime.parsedConfigEntries().get(key);
      if (own !== undefined && isSameInstall(own, entry)) {
        runtime.setParsedConfig(key, entry);
      }
    }

    createHooksRouting(runtime, deps.hydration).rebuildRoutingTables();
  }

  async function attach(pi: ExtensionAPI, asker: ChildHooksAsker): Promise<void> {
    const host = deps.host();
    if (host === undefined) {
      return;
    }

    const { cwd, sessionManager } = host.ctx;
    const marks: ChildMarks = { started: false, ended: false };
    let registered = false;
    let decidedOnce = false;
    let lane: OpenLane | undefined;
    const ending = new AbortController();
    let heldRun = Promise.resolve();
    const runWaiters: Array<() => void> = [];
    const runtime = createHooksRuntime({
      acquireAgentGuard: deps.guardFor?.(() => lane?.rules ?? []),
      foreground: {
        root: {
          sessionId: sessionManager.getSessionId(),
          transcriptPath: sessionManager.getSessionFile() ?? "",
        },
        projectFolder: cwd,
        claudeAgent: () => lane?.claudeAgent,
        host: deps.host,
        isOpen: () => lane !== undefined,
        marks,
        ended: ending.signal,
      },
      childReports: reports,
    });

    function decide(event: BeforeAgentStartEvent, ctx: ExtensionContext): void {
      if (decidedOnce) {
        return;
      }

      decidedOnce = true;
      try {
        const sessionId = ctx.sessionManager.getSessionId();
        recordDecision(sessionId);
        if (!registered) {
          throw new Error("its hooks did not register");
        }

        const owner = laneOwner(pi, asker, runtime, event, ctx);
        if (owner !== undefined) {
          takeHeldEntries(runtime);
          const report: KeptReport = { sessionId, marks, closed: false };
          kept.set(owner.reportKey, report);
          lane = { ...owner, report };
        }
      } catch (error: unknown) {
        const reason = errorMessage(error);
        hookDebugLog(`a child runs without its own plugin hooks: ${reason}`);
        showClosed(reason);
      }
    }

    // A child can be stopped while its start hooks hold up its run. Pi applies
    // that stop when the run starts, and only while the session stands. So the
    // session's end stops the hooks and waits until the run started, or the
    // stopped child would still send model requests.
    async function endLane(): Promise<void> {
      if (lane === undefined) {
        return;
      }

      closeReport(lane);
      ending.abort();
      await settlesWithin(heldRun, HELD_RUN_WAIT_MS);
    }

    pi.on("session_start", forgetFormerLoad);
    pi.on("before_agent_start", (event, ctx) => {
      heldRun = new Promise((resolve) => {
        runWaiters.push(resolve);
      });
      decide(event, ctx);
    });
    pi.on("agent_start", () => {
      for (const release of runWaiters.splice(0)) {
        release();
      }
    });
    pi.on("session_shutdown", endLane);
    await createHooksHydration(runtime, deps.hydration).registerHooksBridge(pi, {
      cwd: homedir(),
      isBackgroundRun: createSubagentBus(pi.events).isBackgroundRun,
    });
    registered = true;
  }

  return { attach, reports };
}
