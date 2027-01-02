/**
 * @fileoverview Steps about the hooks of an installed plugin in a pi-subagents
 * child, background or foreground, and in the main session beside it: a child
 * profile Pi with the profile's MCP implementation, a prompt whose turn keeps
 * every hook run since Pi started, a sibling child and a child that run beside
 * the profile Pi, the release of their waiting hooks, and the hook processes
 * still waiting.
 *
 * A background child runs a plugin's tool hooks and none of the main session's
 * lifecycle hooks (D-PG3-08). A foreground child runs inside the main Pi's
 * turn and runs the same tool hooks (D-FCH-02). Pi runs a session's
 * SessionStart hooks while it starts, before any prompt, so the
 * startup-session prompt keeps every stand-in log line since the profile Pi
 * started as the turn, and the runs step states the startup run of a main
 * session and its absence in a child.
 *
 * The sibling and the child are Pis of their own in the run's sandbox, with
 * the profile Pi's scripted model and MCP implementation and pi-subagents'
 * marker, driven through `features/lib/subagent-hook-session.ts`. Each one's
 * release stops its Pi and every hook script of the sandbox that still runs.
 * The child step observes every hook that waits when it begins after each
 * stage of the child, its load, its hook's start and end, a new session, and
 * its stop, and fails at the first stage that ends such a hook or changes the
 * record that lets a later load stop it (D-PG3-09).
 *
 * A stand-in child knows its agent from the section of its system prompt that
 * pi-subagents tags (D-PG3-06). The section step writes it before the profile
 * Pi starts; the sibling-turn step starts a sibling of another agent between
 * two turns of the profile Pi; the metadata step removes or breaks the tag
 * before a new session; and the diagnostics step reads the bridge's identity
 * line from the child's debug log.
 *
 * The real-child steps run the installed pi-subagents through
 * `features/lib/real-subagent-child.ts`, in a fixture of the driver's own with
 * a loopback provider, and keep its hook runs, its child sessions in launch
 * order, and its main session as the last turn. A child session reads as its
 * launch-order ordinal, and the main session's control prompt is the positive
 * control (D-PG3-09). A run is a child's when its `agent_id` names a launched
 * child, and a main-session run has the main session's id and no `agent_id`,
 * so the runs step states which session a child's hook names in `session`,
 * `transcript path`, and `CLAUDE_CODE_SESSION_ID`: an ordinal or `main` for
 * an id, `session file of <ordinal>` or `session file of main` for a session
 * file (D-PG6-01, D-PG6-24). The in-order runs step states every hook run of
 * the run, so it shows the hooks of a foreground child's tool call between
 * the start and the end of that child.
 */

import assert from "node:assert/strict";
import { realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { inLoadOrder, resolveCompanion } from "../../lib/companions.ts";
import { HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";
import { projectHookFields, projectHookText } from "../../lib/hook-session-tokens.ts";
import { mcpImplementationLaunch } from "../../lib/mcp-implementation.ts";
import { startSession } from "../../lib/pi-commands.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  writeLaunchEnvironment,
} from "../../lib/pi-launch-environment.ts";
import { DIALOG_METHODS } from "../../lib/pi-process.ts";
import { promptDisposition } from "../../lib/pi-rpc.ts";
import {
  FIXTURE_TIMEOUT_MS,
  parseConcurrentLaunches,
  parseExtraHooks,
  parseRealChildAgents,
  realStarts,
  runConcurrentRealSubagentChildren,
  runRealSubagentChild,
  runRealSubagentWorkflow,
} from "../../lib/real-subagent-child.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import { callMessageRows, modelCallsOf } from "../../lib/scripted-model/script.ts";
import {
  createSubagentHookSession,
  parseChildPromptMode,
  removeChildPromptSections,
  STAGE_TIMEOUT_MS,
  taggedChildPrompt,
  unendedHookProcesses,
  writeChildPromptSection,
} from "../../lib/subagent-hook-session.ts";
import { readLogLengths, readLogLinesSince } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { HookRun } from "../../lib/hook-recorder.ts";
import type { StubRequest } from "../../lib/mcp-stub-server.ts";
import type { RpcRecord } from "../../lib/pi-process.ts";
import type {
  MainObservation,
  ProviderRequest,
  RealChildFixtureOptions,
  RealChildObservation,
  RealWorkflowShape,
} from "../../lib/real-subagent-child.ts";
import type { SubagentHookSessionOptions } from "../../lib/subagent-hook-session.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// The scripted model, which every Pi of these steps loads right after the real extension.
const SCRIPTED_MODEL_EXTENSION = fileURLToPath(
  new URL("../../lib/scripted-model/extension.ts", import.meta.url),
);

// The child step bounds each of its five stages by `STAGE_TIMEOUT_MS`, and
// the profile Pi already filled the compile cache, so six stage bounds cover
// the step on a loaded runner.
const CHILD_STAGES_TIMEOUT_MS = 6 * STAGE_TIMEOUT_MS;

// Releasing two waiting hooks waits for two end lines.
const RELEASE_TIMEOUT_MS = 2 * STAGE_TIMEOUT_MS;

const CHILD_STAGES = ["load", "hook start", "hook end", "new session", "stop"] as const;

// A turn of the profile Pi, a sibling's start and turn, and a second turn
// each wait one stage bound.
const SIBLING_TURNS_TIMEOUT_MS = 4 * STAGE_TIMEOUT_MS;

// Two turns and a new session each wait one stage bound.
const NEW_SESSION_TURNS_TIMEOUT_MS = 3 * STAGE_TIMEOUT_MS;

// The line the hooks bridge logs, with its debug log on, before a child run
// whose launch metadata is missing or malformed (D-PG3-06).
const IDENTITY_DIAGNOSTIC = "Child hook identity unavailable";

// The turn logs of a run of real pi-subagents children: each child session
// in launch order, and the main session.
const REAL_CHILDREN_LOG = "real-pi-subagents-children";
const REAL_MAIN_LOG = "real-pi-subagents-main";
const REAL_PROJECT_FILES_LOG = "real-pi-subagents-project-files";
const REAL_REQUESTS_LOG = "real-pi-subagents-requests";
const REAL_STUB_CALLS_LOG = "real-pi-subagents-stub-calls";

// A child session as a run of real children records it in the turn.
interface RealChildSession {
  readonly generation: number;
  readonly agentId: string | undefined;
  readonly agent: string;
  readonly mode: string;
  readonly state: string;
  readonly sessionId: string | undefined;
  readonly sessionFile: string | undefined;
  readonly pid: number | undefined;
  // Every user text of the child's first request, when the run kept them.
  readonly firstUserTexts?: readonly string[];
  // Every user text of the child's last request, when the run kept them.
  readonly lastUserTexts?: readonly string[];
  // Every tool result text of the child's last request, when the run kept them.
  readonly lastToolResults?: readonly string[];
  // The tool names of the child's first request, when the run kept them.
  readonly firstTools?: readonly string[];
}

// The main session as a run of real children records it in the turn, and
// the session Pi started with, which the install's new session ended.
interface RealMainSession {
  readonly sessionId: string;
  readonly sessionFile: string;
  readonly startupSessionId: string;
}

// The stdin members and the variable a real child's run states, in the
// columns of the runs step.
const REAL_CHILD_COLUMNS = [
  ["session", (run: HookRun) => run.stdin.session_id],
  ["event", (run: HookRun) => run.stdin.hook_event_name],
  ["tool name", (run: HookRun) => run.stdin.tool_name],
  ["agent type", (run: HookRun) => run.stdin.agent_type],
  ["agent id", (run: HookRun) => run.stdin.agent_id],
  ["transcript path", (run: HookRun) => run.stdin.transcript_path],
  ["CLAUDE_CODE_SESSION_ID", (run: HookRun) => run.environment.CLAUDE_CODE_SESSION_ID],
] as const satisfies readonly (readonly [string, (run: HookRun) => unknown])[];

// The stdin members of a child's end that a table of the runs step may state
// after `REAL_CHILD_COLUMNS`, any of them, in this order (HEVT-06).
const REAL_CHILD_END_COLUMNS = [
  ["last assistant message", (run: HookRun) => run.stdin.last_assistant_message],
  ["stop hook active", (run: HookRun) => run.stdin.stop_hook_active],
  ["agent transcript path", (run: HookRun) => run.stdin.agent_transcript_path],
] as const satisfies readonly (readonly [string, (run: HookRun) => unknown])[];

const CHILD_ORDINALS: readonly string[] = ["first", "second", "third", "fourth"];

// The main session's runs for its control prompt: its start, the prompt, a
// bash call, and the Stop hook's block and the re-entered stop.
const MAIN_CONTROL_RUNS = 6;

// What a stand-in child's launch metadata becomes before its new session: no
// tagged section, or a tag whose name is not a quoted attribute.
const CHANGED_METADATA: Readonly<Record<string, string | undefined>> = {
  missing: undefined,
  malformed: "<active_agent name=demo:runner/>\n\n",
};

function isFault(record: RpcRecord): boolean {
  return (
    record.type === "extension_error" ||
    (record.type === "extension_ui_request" &&
      typeof record.method === "string" &&
      DIALOG_METHODS.has(record.method))
  );
}

// Where the sibling and the child run and what they load: the profile Pi's
// sandbox and git environment, its scripted model and MCP implementation,
// and the project scope's data root, where the plugin's hooks keep their
// records.
async function sessionOptions(world: ScenarioWorld): Promise<SubagentHookSessionOptions> {
  world.profileHarness();
  const { sandbox, git, environment, onPiStarted } = await world.oneShotPiLaunch();
  const launch = mcpImplementationLaunch(world.mcpProfile);
  const companions = await Promise.all(
    inLoadOrder(launch.companions).map((name) => resolveCompanion(name)),
  );
  return {
    sandbox,
    git,
    temporaryDirectory: environment.TMPDIR,
    extensions: [
      SCRIPTED_MODEL_EXTENSION,
      ...companions.map((companion) => companion.entry),
      ...launch.extraExtensions,
    ],
    dataRoot: path.join(world.scopeRoot("project"), "pi-claude-marketplace", "data"),
    onPiStarted,
  };
}

// Keeps `records` and every stand-in log line since the profile Pi started as
// the last turn, after asserting that the model was called no further than
// its script.
async function recordStartupTurn(
  world: ScenarioWorld,
  prompt: string,
  records: readonly RpcRecord[],
): Promise<void> {
  const logs = await readLogLinesSince(world.profileHarness(), new Map());
  const pastScript = modelCallsOf(logs).filter((call) => call.overflow);
  assert.deepStrictEqual(
    pastScript.map(({ index }) => index + 1),
    [],
    "the model was called past the end of its script",
  );
  world.recordTurn({ prompt, disposition: "started", records, logs });
}

// Sends `text` to the profile Pi, waits for its run to settle, and keeps
// every record since the prompt and every stand-in log line since the profile
// Pi started as the last turn, after asserting that Pi reported no fault and
// called the model no further than its script. A run that a Stop hook
// continues settles once, after its last model call (D-PG5-01).
async function promptInStartupSession(world: ScenarioWorld, text: string): Promise<void> {
  const prompt = expandTokens(text, world.tokens);
  const from = world.pi.recordCount();
  const { response } = await world.pi.request({ type: "prompt", message: prompt });
  assert.strictEqual(promptDisposition(response), "started", JSON.stringify(response));
  const record = await world.pi.waitForRecord(
    from,
    (candidate) => candidate.type === "agent_settled",
    STAGE_TIMEOUT_MS,
  );
  assert.strictEqual(record.aborted, false, JSON.stringify(record));
  const records = world.pi.recordsSince(from);
  assert.deepStrictEqual(records.filter(isFault), []);
  await recordStartupTurn(world, prompt, records);
}

// What every run of real children shares: the profile's MCP implementation,
// the run's PATH with the SSH stand-in first, the worker's compile cache, and
// the world's release.
async function realChildFixture(world: ScenarioWorld): Promise<RealChildFixtureOptions> {
  const { git, environment } = await world.oneShotPiLaunch();
  return {
    mcpProfile: world.mcpProfile,
    piPath: git.PATH,
    compileCache: await realpath(path.join(environment.TMPDIR, "jiti")),
    extraHooks: world.realChildExtraHooks,
    register: (release) => {
      world.onRelease(release);
    },
  };
}

// pi-subagents' asyncByDefault as a step names it; `unset` writes no
// pi-subagents configuration, so pi-subagents' own default applies.
function asyncByDefaultOption(word: string): { readonly asyncByDefault?: boolean } {
  assert.ok(["true", "false", "unset"].includes(word), `asyncByDefault is ${word}`);
  return word === "unset" ? {} : { asyncByDefault: word === "true" };
}

// Single launches run in order. A detached child gets its hook id from
// the parent's Agent result. Match each result to the task of the agent
// pi-subagents actually ran, including children that made no tool calls.
function childAgentIds(observed: RealChildObservation): readonly (string | undefined)[] {
  const launches = observed.hookRuns
    .filter(
      ({ event, stdin }) =>
        event === "PostToolUse" &&
        stdin.session_id === observed.mainSessionId &&
        stdin.tool_name === "Agent" &&
        stdin.agent_id === undefined,
    )
    .map(({ stdin }) => stdin.tool_response as Record<string, unknown>)
    .filter((response) => response.status === "async_launched");
  const detached = observed.children.filter(({ mode }) => mode === "background");
  assert.strictEqual(launches.length, detached.length, "one Agent result per detached child");
  const ids = new Set<string>();
  let index = 0;
  return observed.children.map(({ mode, agent, sessionId }) => {
    if (mode === "foreground") {
      return sessionId;
    }

    const launch = launches[index++];
    assert.ok(launch && agent && sessionId);
    assert.strictEqual(launch.prompt, realStarts.taskText(agent));
    const id = launch.agentId;
    assert.ok(typeof id === "string" && id.length > 0);
    assert.notStrictEqual(id, sessionId);
    assert.notStrictEqual(id, observed.mainSessionId);
    assert.ok(!ids.has(id), "each detached child has its own launch id");
    ids.add(id);
    return id;
  });
}

// The child sessions of a run of real children, in launch order.
function childSessions(observed: RealChildObservation): RealChildSession[] {
  const agentIds = childAgentIds(observed);
  return observed.children.map(
    (
      {
        agent,
        mode,
        state,
        sessionId,
        sessionFile,
        pid,
        firstUserTexts,
        lastUserTexts,
        lastToolResults,
        firstTools,
      },
      index,
    ) => ({
      generation: 1,
      agentId: agentIds[index],
      agent: agent ?? "",
      mode,
      state: state ?? "",
      sessionId,
      sessionFile,
      pid,
      ...(firstUserTexts === undefined ? {} : { firstUserTexts }),
      ...(lastUserTexts === undefined ? {} : { lastUserTexts }),
      ...(lastToolResults === undefined ? {} : { lastToolResults }),
      ...(firstTools === undefined ? {} : { firstTools }),
    }),
  );
}

// Keeps a run of real children as the last turn: its hook runs, its child
// sessions in launch order, its main session, and the files of its project.
function recordRealChildren(
  world: ScenarioWorld,
  prompt: string,
  observed: MainObservation,
  sessions: readonly RealChildSession[],
): void {
  const main: RealMainSession = {
    sessionId: observed.mainSessionId,
    sessionFile: observed.mainSessionFile,
    startupSessionId: observed.startupSessionId,
  };
  world.recordTurn({
    prompt,
    disposition: "started",
    records: [],
    logs: new Map<string, readonly unknown[]>([
      [HOOK_RUNS_LOG, observed.hookRuns],
      [REAL_CHILDREN_LOG, sessions],
      [REAL_MAIN_LOG, [main]],
      [REAL_PROJECT_FILES_LOG, observed.projectFiles],
      [REAL_REQUESTS_LOG, observed.requests],
      [REAL_STUB_CALLS_LOG, observed.stubToolCalls],
    ]),
  });
}

function realChildSessions(world: ScenarioWorld): readonly RealChildSession[] {
  return (world.requireTurn().logs.get(REAL_CHILDREN_LOG) ?? []) as readonly RealChildSession[];
}

function realMainSession(world: ScenarioWorld): RealMainSession {
  const [main] = (world.requireTurn().logs.get(REAL_MAIN_LOG) ?? []) as readonly RealMainSession[];
  assert.ok(main !== undefined, "the turn holds no main session");
  return main;
}

// Each child session or agent id by its ordinal, in launch order.
function childOrdinals(
  sessions: readonly RealChildSession[],
  key: "sessionId" | "agentId" = "sessionId",
): ReadonlyMap<string, string> {
  return new Map(
    sessions.flatMap((session, index) => {
      const id = session[key];
      const ordinal = CHILD_ORDINALS[index];
      assert.ok(ordinal !== undefined, `more child sessions than ${CHILD_ORDINALS.length}`);
      return id === undefined ? [] : [[id, ordinal] as const];
    }),
  );
}

// The cell of each id and session file a real child's run may name: a child
// session by its ordinal, the main session as `main`, and a session file as
// `session file of` either.
function realSessionNames(
  sessions: readonly RealChildSession[],
  main: RealMainSession,
): ReadonlyMap<string, string> {
  const ordinals = childOrdinals(sessions);
  const files = sessions.flatMap(({ sessionId, sessionFile }) => {
    const ordinal = ordinals.get(sessionId ?? "");
    return ordinal === undefined || sessionFile === undefined
      ? []
      : [[sessionFile, `session file of ${ordinal}`] as const];
  });
  return new Map([
    ...ordinals,
    ...files,
    [main.sessionId, "main"],
    [main.sessionFile, "session file of main"],
  ]);
}

// Whether a run names a child agent or session in its stdin.
function childIdentityCell(run: HookRun): string {
  return Object.hasOwn(run.stdin, "agent_type") || Object.hasOwn(run.stdin, "agent_id")
    ? "named"
    : "none";
}

function stdinCell(value: unknown, ordinals: ReadonlyMap<string, string>): string {
  if (value === undefined) {
    return "";
  }

  const text = typeof value === "string" ? value : JSON.stringify(value);
  return ordinals.get(text) ?? text;
}

// The cells of one run of a real child's hooks: its session, event, tool
// name, agent type, and agent id, with a session and an agent id read as
// `names` names them.
function realRunRow(run: HookRun, names: ReadonlyMap<string, string>): readonly string[] {
  return [
    stdinCell(run.stdin.session_id, names),
    run.event,
    stdinCell(run.stdin.tool_name, new Map()),
    stdinCell(run.stdin.agent_type, new Map()),
    stdinCell(run.stdin.agent_id, names),
  ];
}

// D-BG-10: the marker is in the spawn environment, as pi-subagents' runner
// sets it, and the child loads the profile's MCP implementation, as a child
// loads the user's extensions.
Given(
  "pi runs with the scripted model and the mcp implementation as a pi-subagents background child",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      ...mcpImplementationLaunch(this.mcpProfile),
      subagentChild: true,
    });
  },
);

// A stand-in for pi-subagents' launch metadata: the section that its
// launch tags, read by every Pi that starts later in the sandbox. The step
// says which mode and which tag a real launch would write, and the release
// removes both sections.
Given(
  "the {word} section of pi's system prompt holds pi-subagents' tag for the agent {string} and the body {string}",
  async function (this: ScenarioWorld, mode: string, agent: string, body: string) {
    const agentDir = this.tokens.agentDir;
    this.onRelease(() => removeChildPromptSections(agentDir));
    await writeChildPromptSection(
      agentDir,
      parseChildPromptMode(mode),
      taggedChildPrompt(agent, body),
    );
  },
);

// The launch environment turns the extension's debug log on in the child, as
// a user's shell would, so its stderr holds the bridge's diagnostics.
Given(
  "pi runs with the scripted model and the mcp implementation as a pi-subagents background child with its debug log on",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await writeLaunchEnvironment(this.tokens.home, { PI_CLAUDE_MARKETPLACE_DEBUG: "1" });
    const launch = mcpImplementationLaunch(this.mcpProfile);
    await this.usePiWithProfile({
      ...launch,
      extraExtensions: [...launch.extraExtensions, PI_LAUNCH_ENVIRONMENT_EXTENSION],
      subagentChild: true,
    });
  },
);

When(
  "pi-subagents launches a real {word} child with these prompt hook replies:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, mode: string, table: DataTable) {
    assert.ok(mode === "foreground" || mode === "background");
    const [header, ...rows] = table.raw();
    assert.deepStrictEqual(header, ["reply"]);
    const observed = await runRealSubagentChild({
      ...(await realChildFixture(this)),
      agents: parseRealChildAgents([
        ["name", "background", "tools", "body", "tool calls"],
        ["runner", String(mode === "background"), "Bash", "Child system canary.", "bash"],
      ]),
      asyncByDefault: false,
      hookReplies: rows.map(([reply]) => reply ?? ""),
    });
    recordRealChildren(this, "real children", observed, childSessions(observed));
  },
);

const CHILD_TASK = "Task: [pg3-task-demo:runner]: run the tools.";

// The provider numbers tool calls by request. The child and main session
// can race, so derive the number from the first child request.
function childEvidence(callNumber: number, feedback: string): string {
  const call = {
    id: `call_${callNumber}`,
    name: "bash",
    arguments: { command: "echo from-child" },
    output: "from-child\n",
    isError: false,
  };
  const done = { role: "assistant", content: ["Done."] };
  const lines = [
    { role: "user", content: CHILD_TASK },
    { role: "assistant", content: [call] },
    done,
  ];
  if (feedback) {
    lines.push({ role: "user", content: feedback }, done);
  }

  return lines.map((line) => JSON.stringify(line)).join("\n");
}

Then(
  "the child and its prompt hook make these calls:",
  function (this: ScenarioWorld, table: DataTable) {
    const { logs } = this.requireTurn();
    const requests = logs.get(REAL_REQUESTS_LOG) as readonly ProviderRequest[];
    const runs = logs.get(HOOK_RUNS_LOG) as readonly HookRun[];
    const stops = runs.filter(({ event }) => event === "SubagentStop");
    const [child] = realChildSessions(this);
    assert.ok(child?.sessionId && child.agentId);
    const background = child.mode === "background";
    const main = realMainSession(this);
    assert.deepStrictEqual(
      stops.map(({ stdin }) => [
        stdin.session_id,
        stdin.agent_id,
        stdin.agent_type,
        stdin.stop_hook_active,
        stdin.last_assistant_message,
      ]),
      [false, true].map((flag) => [main.sessionId, child.agentId, "demo:runner", flag, "Done."]),
    );

    const parent = [];
    const rows = [];
    const first = requests.findIndex(({ marker }) => marker === "[pg3-task-demo:runner]");
    let feedback = "";
    let index = 0;
    for (const request of requests) {
      const { marker, model, userTexts, condition } = request;
      if (condition !== undefined) {
        const stop = stops[index++];
        assert.ok(stop);
        assert.strictEqual(request.hasChildSystemText, false);
        assert.deepStrictEqual(request.tools, []);
        assert.deepStrictEqual(userTexts, [
          childEvidence(first + 1, feedback),
          `Condition: [judge-child] ${JSON.stringify(stop.stdin)}`,
        ]);
        rows.push([model, "SubagentStop", String(stop.stdin.stop_hook_active), ""]);
      } else if (marker === "[pg3-task-demo:runner]") {
        const [task, ...extra] = userTexts;
        assert.strictEqual(task, CHILD_TASK);
        assert.ok(request.hasChildSystemText);
        feedback = extra.join("\n");
        rows.push([model, "child", "", feedback]);
      } else {
        assert.strictEqual(model, "scripted");
        assert.ok(userTexts.every((text) => !text.includes("[judge-child]")));
        parent.push(marker);
      }
    }

    // A detached completion notice can wake the main Pi after it settles.
    const notice = background && parent.length === 7;
    assert.deepStrictEqual(parent, [
      ...Array<string>(3).fill("[pg3-main-control]"),
      ...Array<string>(notice ? 4 : 3).fill("[pg3-launch-demo:runner]"),
    ]);
    assert.deepStrictEqual(
      [["model", "request", "stop hook active", "feedback"], ...rows],
      table.raw(),
    );
    this.markTurnCompared();
  },
);

Then(
  "the child and its tool hook use only the child session model",
  async function (this: ScenarioWorld) {
    const { response } = await this.pi.request({ type: "get_state" });
    const session = (response.data as { readonly sessionId?: unknown } | undefined)?.sessionId;
    assert.ok(response.success && typeof session === "string" && session.length > 0);
    const turn = this.requireTurn();
    const calls = modelCallsOf(turn.logs);
    assert.deepStrictEqual(
      calls.map(({ model, overflow }) => [model, overflow]),
      [
        ["faux/faux-1", false],
        ["faux/faux-1", false],
      ],
    );
    assert.deepStrictEqual(calls[1]?.tools, []);
    const result = turn.records.find(({ type }) => type === "tool_execution_end");
    assert.ok(result?.toolCallId);
    const event = {
      session_id: session,
      transcript_path: "",
      cwd: this.tokens.projectDir,
      hook_event_name: "PreToolUse",
      tool_name: "Bash",
      tool_input: { command: "touch blocked" },
      tool_use_id: result.toolCallId,
      agent_type: "demo:runner",
      agent_id: session,
    };
    assert.deepStrictEqual(
      callMessageRows(calls).map(([n, role, part]) => [n, role, projectHookText(part)]),
      [
        ["1", "user", turn.prompt],
        ["2", "user", `Check ${JSON.stringify(event)}`],
      ],
    );
    this.markTurnCompared();
  },
);

// The plugin of a run of real children holds these hooks after its own, which
// record every event, so no other scenario's runs change.
Given(
  "the plugin of the real children also has these hooks, each recording its runs:",
  function (this: ScenarioWorld, table: DataTable) {
    this.realChildExtraHooks = parseExtraHooks(table.raw());
  },
);

Given(
  "a pi-subagents background sibling child has prompted {string} and the hook {string} goes on in the background",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, text: string, hook: string) {
    const session = createSubagentHookSession(await sessionOptions(this));
    this.onRelease(() => session.close());
    const sibling = await session.start("child");
    await session.promptPastWaitingHook(sibling, expandTokens(text, this.tokens), hook);
  },
);

When(
  "the user prompts {string} in pi's startup session",
  async function (this: ScenarioWorld, text: string) {
    await promptInStartupSession(this, text);
  },
);

// The sibling is a stand-in child of its own agent, started beside the
// profile Pi, which keeps the section it loaded at its start.
When(
  "the user prompts {string} in pi's startup session, a pi-subagents background child of the agent {string} prompts {string} beside it, and the user prompts {string}",
  { timeout: SIBLING_TURNS_TIMEOUT_MS },
  async function (
    this: ScenarioWorld,
    first: string,
    agent: string,
    sibling: string,
    second: string,
  ) {
    const session = createSubagentHookSession(await sessionOptions(this));
    this.onRelease(() => session.close());
    const firstRecords = await session.runTurn(this.pi, expandTokens(first, this.tokens));
    const child = await session.start("child", {
      mode: "append",
      text: taggedChildPrompt(agent, ""),
    });
    await session.runTurn(child, expandTokens(sibling, this.tokens));
    const secondRecords = await session.runTurn(this.pi, expandTokens(second, this.tokens));
    await recordStartupTurn(this, second, [...firstRecords, ...secondRecords]);
  },
);

// A new session reloads the sections of the system prompt, as a reload, a
// fork, or a resume of a child does.
When(
  "the user prompts {string} in pi's startup session, the child's launch metadata becomes {word}, and the user prompts {string} in a new session",
  { timeout: NEW_SESSION_TURNS_TIMEOUT_MS },
  async function (this: ScenarioWorld, first: string, metadata: string, second: string) {
    assert.ok(Object.hasOwn(CHANGED_METADATA, metadata), `unknown launch metadata ${metadata}`);
    const changed = CHANGED_METADATA[metadata];
    const session = createSubagentHookSession(await sessionOptions(this));
    const firstRecords = await session.runTurn(this.pi, expandTokens(first, this.tokens));
    await (changed === undefined
      ? removeChildPromptSections(this.tokens.agentDir)
      : writeChildPromptSection(this.tokens.agentDir, "append", changed));
    await startSession(this.pi);
    const secondRecords = await session.runTurn(this.pi, expandTokens(second, this.tokens));
    await recordStartupTurn(this, second, [...firstRecords, ...secondRecords]);
  },
);

When(
  "a background agent asks a waiting subagent to run bash, write notes and read a missing file",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const launch = (agent: string, background: boolean) => ({
      tool: "subagent",
      arguments: { agent: `demo:${agent}`, task: realStarts.taskText(agent), async: background },
    });
    const { nested } = await realStarts.run({
      ...(await realChildFixture(this)),
      agents: [
        {
          name: "manager",
          frontmatter: [["tools", "Agent"]],
          body: "Delegate the task.",
          calls: [],
        },
        {
          name: "worker",
          frontmatter: [["tools", "Bash, Write, Read"]],
          body: "Run the tools.",
          calls: [],
        },
      ],
      starts: {
        nested: {
          calls: [launch("manager", true)],
          children: {
            [realStarts.taskMarker("manager")]: [launch("worker", false)],
            [realStarts.taskMarker("worker")]: [
              { tool: "bash", arguments: { command: "echo hello" } },
              { tool: "write", arguments: { path: "notes.txt", content: "Notes." } },
              { tool: "read", arguments: { path: "missing.txt" } },
            ],
          },
        },
      },
    });
    assert.ok(nested);
    this.nestedChildResults = nested.childResults;
    this.nestedChildTexts = nested.lastChildTexts[realStarts.taskMarker("worker")] ?? [];
  },
);

Then(
  "the waiting subagent receives the tool error {string}",
  function (this: ScenarioWorld, error: string) {
    assert.ok(this.nestedChildResults.includes(error), JSON.stringify(this.nestedChildResults));
  },
);

Then(
  "the waiting subagent receives these user texts on its last request:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual([["text"], ...this.nestedChildTexts.map((text) => [text])], table.raw());
  },
);

// D-PG3-09: the installed pi-subagents launches each child; the main Pi's
// model names no launch mode, so the agent and pi-subagents' asyncByDefault
// decide it. A setting of `unset` writes no pi-subagents configuration, so
// pi-subagents' own default applies (D-PG3-01).
When(
  "pi-subagents, with its async-by-default setting {word}, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, asyncByDefault: string, table: DataTable) {
    await runRealChildren(this, asyncByDefault, table);
  },
);

// D-RG17-08: the same run with an MCP server whose tools the model is offered
// by name, beside the gateway tool of pi-mcp-adapter.
When(
  "pi-subagents, with its async-by-default setting {word}, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server whose tools always load, whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, asyncByDefault: string, table: DataTable) {
    await runRealChildren(this, asyncByDefault, table, { mcpAlwaysLoad: true });
  },
);

// D-PO5-04: the same run with an MCP server whose argument names a secret that
// the user saved before the install, so the server runs without an entry.
When(
  "pi-subagents, with its async-by-default setting {word}, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server whose argument names the saved secret {string}, whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, asyncByDefault: string, secret: string, table: DataTable) {
    await runRealChildren(this, asyncByDefault, table, {
      mcpArgumentSecret: { key: "token", value: secret },
    });
  },
);

// D-PO5-04: the same run, whose server lists a second tool, so Pi still lists a tool
// of it when an agent takes the first one away.
When(
  "pi-subagents, with its async-by-default setting {word}, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server that also has the tool {string} and whose argument names the saved secret {string}, whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (
    this: ScenarioWorld,
    asyncByDefault: string,
    mcpOtherTool: string,
    secret: string,
    table: DataTable,
  ) {
    await runRealChildren(this, asyncByDefault, table, {
      mcpArgumentSecret: { key: "token", value: secret },
      mcpOtherTool,
    });
  },
);

// Launches a real child of each agent of `table` and keeps the run.
async function runRealChildren(
  world: ScenarioWorld,
  asyncByDefault: string,
  table: DataTable,
  server: Pick<
    RealChildFixtureOptions,
    "mcpAlwaysLoad" | "mcpArgumentSecret" | "mcpOtherTool"
  > = {},
): Promise<void> {
  const observed = await runRealSubagentChild({
    ...(await realChildFixture(world)),
    agents: parseRealChildAgents(table.raw()),
    ...asyncByDefaultOption(asyncByDefault),
    ...server,
  });
  recordRealChildren(world, "real children", observed, childSessions(observed));
}

// Runs one foreground workflow call of the shape `shape` over the agents of
// `table` and keeps it as the last turn. A child session reads as its
// agent's ordinal in the table.
async function runRealWorkflow(
  world: ScenarioWorld,
  asyncByDefault: string,
  table: DataTable,
  shape: RealWorkflowShape,
): Promise<void> {
  const observed = await runRealSubagentWorkflow(
    {
      ...(await realChildFixture(world)),
      agents: parseRealChildAgents(table.raw()),
      ...asyncByDefaultOption(asyncByDefault),
    },
    shape,
  );
  recordRealChildren(world, "real workflow children", observed, childSessions(observed));
}

// HEVT-07: one `subagent` call with `tasks` and `async: false` holds a task
// for each agent; pi-subagents'
// asyncByDefault decides where each child runs.
When(
  "pi-subagents, with its async-by-default setting {word}, runs from a main pi session one foreground workflow with a real child of each of these agents of a plugin whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, asyncByDefault: string, table: DataTable) {
    await runRealWorkflow(this, asyncByDefault, table, "parallel");
  },
);

// HEVT-07: one `subagent_workflow` call with `async: true` holds a script
// that runs a task for each agent; the call ends at once, and
// pi-subagents' asyncByDefault decides where each child runs.
When(
  "pi-subagents, with its async-by-default setting {word}, runs from a main pi session one background workflow with a real child of each of these agents of a plugin whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, asyncByDefault: string, table: DataTable) {
    await runRealWorkflow(this, asyncByDefault, table, "background");
  },
);

// HEVT-07: one `subagent` call with an `options.chain` and `async: false` runs a step
// for each agent, one after another, with pi-subagents' workflow scripts
// turned off, as pi-subagents requires for a chain.
When(
  "pi-subagents, with its async-by-default setting {word}, runs from a main pi session one foreground chain with a real child of each of these agents in turn, of a plugin whose hooks record every event and whose stop hook would send a main session back:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, asyncByDefault: string, table: DataTable) {
    await runRealWorkflow(this, asyncByDefault, table, "chain");
  },
);

When(
  "a pi-subagents runner process starts these child sessions of a plugin whose hooks record every event at once, prompts them all at once twice, and starts them again as new sessions:",
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld, table: DataTable) {
    const generation = parseConcurrentLaunches(table.raw());
    const observed = await runConcurrentRealSubagentChildren({
      ...(await realChildFixture(this)),
      generations: [generation, generation],
      rounds: 2,
    });
    const sessions = observed.generations.flatMap((launched, index) =>
      launched.map(({ agent, sessionId, sessionFile, pid }) => ({
        generation: index + 1,
        agentId: sessionId,
        agent,
        mode: "runner",
        state: "disposed",
        sessionId,
        sessionFile,
        pid,
      })),
    );
    recordRealChildren(this, "concurrent children", observed, sessions);
  },
);

When(
  "a pi-subagents background child loads, runs the hook {string} for {string} until the hook ends, starts a new session, and stops",
  { timeout: CHILD_STAGES_TIMEOUT_MS },
  async function (this: ScenarioWorld, hook: string, text: string) {
    const harness = this.profileHarness();
    const prompt = expandTokens(text, this.tokens);
    const session = createSubagentHookSession(await sessionOptions(this));
    this.onRelease(() => session.close());
    const foreign = await session.waitingHooks();
    assert.notDeepStrictEqual(foreign, [], "no hook waits before the child loads");
    const lengths = await readLogLengths(harness);
    const { records, stages } = await session.runChildStages(foreign, prompt, hook);
    const kept = foreign.map(({ hook: name }) => ({ hook: name, running: true, record: "kept" }));
    assert.deepStrictEqual(
      stages,
      CHILD_STAGES.map((stage) => ({ stage, hooks: kept })),
    );
    const logs = await readLogLinesSince(harness, lengths);
    this.recordTurn({ prompt, disposition: "started", records, logs });
  },
);

When(
  "the user releases the waiting hooks {string} and {string}",
  { timeout: RELEASE_TIMEOUT_MS },
  async function (this: ScenarioWorld, first: string, second: string) {
    const harness = this.profileHarness();
    const session = createSubagentHookSession(await sessionOptions(this));
    const lengths = await readLogLengths(harness);
    const from = this.pi.recordCount();
    await session.release(first);
    await session.release(second);
    const records = this.pi.recordsSince(from);
    assert.deepStrictEqual(records.filter(isFault), []);
    const logs = await readLogLinesSince(harness, lengths);
    this.recordTurn({ prompt: "release", disposition: "handled", records, logs });
  },
);

// Pi's `compaction_end` events of the turn, by their reason and outcome,
// which Pi states as fields, so no summary text is read. It leaves the turn
// to the step that compares its hook runs.
Then("pi compacts the session once for its context threshold", function (this: ScenarioWorld) {
  const ends = this.requireTurn().records.filter((record) => record.type === "compaction_end");
  assert.deepStrictEqual(
    ends.map(({ reason, aborted }) => ({ reason, aborted })),
    [{ reason: "threshold", aborted: false }],
  );
});

// It reads processes, not the turn, so it leaves the turn uncompared.
Then(
  "these hook processes have started and not ended:",
  async function (this: ScenarioWorld, table: DataTable) {
    const unended = await unendedHookProcesses(this.tokens.home);
    assert.deepStrictEqual(
      [["hook", "running"], ...unended.map(({ hook, running }) => [hook, String(running)])],
      table.raw(),
    );
  },
);

// The extension's debug log is Pi's stderr, which also holds Pi's own lines,
// so the step states only the lines of the bridge's identity diagnostic. It
// reads Pi's stderr, not the turn, so it leaves the turn uncompared.
Then(
  "pi's debug log holds these child hook identity diagnostics:",
  function (this: ScenarioWorld, table: DataTable) {
    const lines = this.pi.stderrText
      .split("\n")
      .filter((line) => line.includes(IDENTITY_DIAGNOSTIC))
      .map((line) => [line]);
    assert.deepStrictEqual([["diagnostic"], ...lines], table.raw());
  },
);

// The runner's pid differs on every run, so a row states whether pi-subagents
// recorded one for the child, and its session by its launch-order ordinal.
// The agent is the one pi-subagents recorded that it ran.
Then(
  "pi-subagents ran the real children like this:",
  function (this: ScenarioWorld, table: DataTable) {
    const sessions = realChildSessions(this);
    const ordinals = childOrdinals(sessions);
    const rows = sessions.map(({ agent, mode, state, sessionId, pid }) => [
      agent,
      mode,
      state,
      pid === undefined ? "none" : "recorded",
      sessionId === undefined ? "" : (ordinals.get(sessionId) ?? sessionId),
    ]);
    assert.deepStrictEqual(
      [["agent", "mode", "state", "runner process", "session"], ...rows],
      table.raw(),
    );
  },
);

// One runner process hosts every session, so the step asserts one pid and
// states each session by its launch-order ordinal.
Then(
  "one runner process hosted these child sessions:",
  function (this: ScenarioWorld, table: DataTable) {
    const sessions = realChildSessions(this);
    const ordinals = childOrdinals(sessions);
    assert.strictEqual(new Set(sessions.map(({ pid }) => pid)).size, 1, "one runner process");
    assert.strictEqual(ordinals.size, sessions.length, "each session has an id of its own");
    const rows = sessions.map(({ generation, agent, sessionId }) => [
      String(generation),
      agent,
      ordinals.get(sessionId ?? "") ?? "",
    ]);
    assert.deepStrictEqual([["generation", "agent", "session"], ...rows], table.raw());
  },
);

// The child sessions' runs, in any order, since concurrent sessions append
// theirs as they run. A run is a child's when its agent id names a launched
// child session; an id and a session file read as `realSessionNames` names
// them, and an empty value is an empty cell. The main session's runs are
// pi-subagents' turns as much as the user's, so the step states none of
// them, and asserts only that none of them carries a child identity.
Then(
  "the real children's hooks record these runs in any order, and no main-session run names a child:",
  function (this: ScenarioWorld, table: DataTable) {
    const turn = this.requireTurn();
    const runs = (turn.logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const sessions = realChildSessions(this);
    const ordinals = childOrdinals(sessions, "agentId");
    const names = realSessionNames(sessions, realMainSession(this));
    const isChild = (run: HookRun): boolean => ordinals.has(String(run.stdin.agent_id));
    const [header = [], ...stated] = table.raw();
    const columns = [
      ...REAL_CHILD_COLUMNS,
      ...REAL_CHILD_END_COLUMNS.filter(([column]) => header.includes(column)),
    ];
    const rows = runs
      .filter(isChild)
      .map((run) => {
        const fields = projectHookFields(run.stdin);
        return columns.map(([column, read]) => {
          if (column === "transcript path") {
            return fields.transcript_path === "{session file}"
              ? `session file of ${stdinCell(run.stdin.session_id, names)}`
              : "";
          }

          if (column === "agent transcript path" && fields.agent_transcript_path) {
            return `session file of ${stdinCell(run.stdin.agent_id, ordinals)}`;
          }

          return stdinCell(read(run), column === "agent id" ? ordinals : names);
        });
      })
      .sort((left, right) => left.join("\0").localeCompare(right.join("\0")));
    assert.deepStrictEqual(
      [header, ...rows],
      [
        header,
        ...[...stated].sort((left, right) => left.join("\0").localeCompare(right.join("\0"))),
      ],
    );
    assert.deepStrictEqual(
      header,
      columns.map(([column]) => column),
    );
    const named = runs
      .filter((run) => !isChild(run))
      .filter(
        (run) => Object.hasOwn(run.stdin, "agent_type") || Object.hasOwn(run.stdin, "agent_id"),
      );
    assert.deepStrictEqual(named, []);
    this.markTurnCompared();
  },
);

// The positive control: the main session's first runs, those with its id and
// no agent id, for a prompt whose model calls bash, carry no child identity.
Then(
  "the main session's hooks record these runs for its control prompt:",
  function (this: ScenarioWorld, table: DataTable) {
    const turn = this.requireTurn();
    const runs = (turn.logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const { sessionId } = realMainSession(this);
    const rows = runs
      .filter((run) => run.stdin.session_id === sessionId && !Object.hasOwn(run.stdin, "agent_id"))
      .slice(0, MAIN_CONTROL_RUNS)
      .map((run) => [run.event, stdinCell(run.stdin.tool_name, new Map()), childIdentityCell(run)]);
    assert.deepStrictEqual([["event", "tool name", "child identity"], ...rows], table.raw());
  },
);

// The texts that `texts` picks of each child session's requests, by the
// session's launch-order ordinal, in order, under the header `session` and
// `column`.
function requestTextRows(
  world: ScenarioWorld,
  texts: (session: RealChildSession) => readonly string[] | undefined,
  column = "text",
): string[][] {
  const sessions = realChildSessions(world);
  const ordinals = childOrdinals(sessions);
  return [
    ["session", column],
    ...sessions.flatMap((session) =>
      (texts(session) ?? []).map((text) => [ordinals.get(session.sessionId ?? "") ?? "", text]),
    ),
  ];
}

// Each child session's user texts of its first request to the provider
// (HEVT-05).
Then(
  "each real child's first request holds these user texts:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      requestTextRows(this, ({ firstUserTexts }) => firstUserTexts),
      table.raw(),
    );
  },
);

// Each child session's user texts of its last request to the provider
// (HEVT-06).
Then(
  "each real child's last request holds these user texts:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      requestTextRows(this, ({ lastUserTexts }) => lastUserTexts),
      table.raw(),
    );
  },
);

// D-RG5-07: each child session's tool results of its last request to the
// provider, as its model got them.
Then(
  "each real child's last request holds these tool results:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      requestTextRows(this, ({ lastToolResults }) => lastToolResults, "result"),
      table.raw(),
    );
  },
);

// D-PO5-04: every tool call that reached the stub MCP server of the real
// children's plugin. A table with only its header states that none did.
Then(
  "the stub mcp server of the real children's plugin has received these tool calls:",
  function (this: ScenarioWorld, table: DataTable) {
    const calls = (this.requireTurn().logs.get(REAL_STUB_CALLS_LOG) ??
      []) as readonly StubRequest[];
    const rows = calls.map(({ params }) => {
      const { name, arguments: input } = params as {
        readonly name: string;
        readonly arguments: unknown;
      };
      return [name, JSON.stringify(input)];
    });
    assert.deepStrictEqual([["tool", "arguments"], ...rows], table.raw());
  },
);

// D-RG17-08: whether each child's first request to the provider offers an MCP
// tool: pi-mcp-adapter's gateway `mcp`, or a tool named with the prefix `mcp__`.
Then(
  "each real child's first request offers mcp tools like this:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      requestTextRows(
        this,
        ({ firstTools }) =>
          firstTools && [
            firstTools.some((name) => name === "mcp" || name.startsWith("mcp__"))
              ? "offered"
              : "none",
          ],
        "mcp tool",
      ),
      table.raw(),
    );
  },
);

// D-RG5-07: the regular files at the top of the real children's project,
// once every child ended.
Then(
  "the project of the real children holds these files:",
  function (this: ScenarioWorld, table: DataTable) {
    const files = (this.requireTurn().logs.get(REAL_PROJECT_FILES_LOG) ?? []) as readonly string[];
    assert.deepStrictEqual([["name"], ...files.map((file) => [file])], table.raw());
  },
);

// HEVT-07: the runs of the events that launch, start, and end a child, in
// the order the hooks appended them: PreToolUse for `Agent`, SubagentStart,
// SubagentStop, and StopFailure. Other events of the turn can interleave with
// them in any order, so the step compares these rows only and leaves the turn
// to a step that compares every run.
Then(
  "the plugin's runs of the events that launch, start, and end a child come in this order:",
  function (this: ScenarioWorld, table: DataTable) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const main = realMainSession(this);
    const names = realSessionNames(realChildSessions(this), main);
    const rows = runs
      .filter(
        ({ event, stdin }) =>
          ["SubagentStart", "SubagentStop", "StopFailure"].includes(event) ||
          (event === "PreToolUse" && stdin.tool_name === "Agent"),
      )
      .map((run) => realRunRow(run, names));
    assert.deepStrictEqual(
      [["session", "event", "tool name", "agent type", "agent id"], ...rows],
      table.raw(),
    );
  },
);

// HEVT-07: the runs of SubagentStart, SubagentStop, and StopFailure of each
// child, in the order the hooks appended them, child after child in launch
// order. The children of one workflow run at once, so the step states no
// order between two children.
Then(
  "the plugin's runs of the events that start and end each child come in this order for that child:",
  function (this: ScenarioWorld, table: DataTable) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const sessions = realChildSessions(this);
    const names = realSessionNames(sessions, realMainSession(this));
    const rows = [...childOrdinals(sessions, "agentId").keys()].flatMap((agentId) =>
      runs
        .filter(
          ({ event, stdin }) =>
            ["SubagentStart", "SubagentStop", "StopFailure"].includes(event) &&
            stdin.agent_id === agentId,
        )
        .map((run) => [
          stdinCell(run.stdin.session_id, names),
          run.event,
          stdinCell(run.stdin.agent_type, new Map()),
          stdinCell(run.stdin.agent_id, names),
        ]),
    );
    assert.deepStrictEqual([["session", "event", "agent type", "agent id"], ...rows], table.raw());
  },
);

// Every hook run of a run of real children, in any order, since the children
// of one workflow run at once. A session and an agent id read as
// `realSessionNames` names them, with `startup` for the session Pi started
// with.
Then(
  "the plugin's hooks record these runs in any order:",
  function (this: ScenarioWorld, table: DataTable) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const main = realMainSession(this);
    const names = new Map([
      ...realSessionNames(realChildSessions(this), main),
      [main.startupSessionId, "startup"],
    ]);
    const sorted = (rows: readonly (readonly string[])[]): readonly (readonly string[])[] =>
      [...rows].sort((left, right) => left.join("\0").localeCompare(right.join("\0")));
    const [header = [], ...stated] = table.raw();
    const rows = runs.map((run) => realRunRow(run, names));
    assert.deepStrictEqual(header, ["session", "event", "tool name", "agent type", "agent id"]);
    assert.deepStrictEqual(sorted(rows), sorted(stated));
    this.markTurnCompared();
  },
);

// Every hook run of a run of real children, in the order the hooks appended
// them, so a run that a child's tool call adds to any session is a row of
// its own. `startup` is the session Pi started with, which the install's new
// session ended, and `main` is that new session.
Then(
  "the plugin's hooks record these runs in order:",
  function (this: ScenarioWorld, table: DataTable) {
    const turn = this.requireTurn();
    const runs = (turn.logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const sessions = realChildSessions(this);
    const main = realMainSession(this);
    const names = new Map([
      ...realSessionNames(sessions, main),
      [main.startupSessionId, "startup"],
    ]);
    const rows = runs.map((run) => [
      stdinCell(run.stdin.session_id, names),
      run.event,
      stdinCell(run.stdin.tool_name, new Map()),
      childIdentityCell(run),
    ]);
    assert.deepStrictEqual(
      [["session", "event", "tool name", "child identity"], ...rows],
      table.raw(),
    );
    this.markTurnCompared();
  },
);

Then(
  "the subagent stop hook reads the launch prompt in the main transcript and the task in the child's transcript",
  function (this: ScenarioWorld) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    const stop = runs.find((run) => run.event === "SubagentStop");
    assert.ok(stop?.conversations);
    for (const [text, id, marker] of [
      [stop.conversations.parent, stop.stdin.session_id, "[pg3-launch-demo:plain]"],
      [stop.conversations.child, stop.stdin.agent_id, "[pg3-task-demo:plain]"],
    ] as const) {
      const rows = text
        .trim()
        .split("\n")
        .map(
          (line) =>
            JSON.parse(line) as {
              sessionId: string;
              message: { role: string; content: unknown };
            },
        );
      assert.deepStrictEqual([...new Set(rows.map((row) => row.sessionId))], [id]);
      assert.ok(
        rows.some(
          ({ message }) =>
            message.role === "user" &&
            typeof message.content === "string" &&
            message.content.includes(marker),
        ),
        marker,
      );
    }
  },
);
