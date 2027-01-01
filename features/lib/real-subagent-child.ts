/**
 * @fileoverview Runs real pi-subagents children of an installed plugin, so a
 * test observes what the installed companion launches, not a stand-in
 * (D-PG3-09).
 *
 * Each run builds a fixture of its own under the OS temp directory: a HOME,
 * a Pi agent directory, a trusted project, and a local marketplace whose
 * plugin `demo` holds the run's agents, a stub MCP server, and a recording
 * hook of every event. Its Stop hook asks a main session for one more turn.
 * A main Pi in RPC mode loads the real extension, pi-subagents, and the MCP
 * implementation of the profile, each from the optional peer cache at the
 * suite version that `resolveCompanion` checks, and installs the plugin with
 * `/claude:plugin` in the user scope, as a user does. The user's settings
 * name the extension and the MCP implementation, so every child session
 * loads them, as a child loads the user's extensions.
 * The main Pi saves its session in the fixture's agent directory, so
 * pi-subagents writes that session's file into the header of each child
 * session it creates (D-PG6-02, D-PG6-16).
 *
 * Every Pi, and every child it starts, selects a scripted OpenAI-compatible
 * provider that this module serves on the loopback address, with a dummy
 * key. Its environment is the harness allowlist, which holds no provider
 * credential and no base address, and Pi runs offline. The provider declares
 * the default model `scripted` and a second model `claude-haiku-5-5`, or the
 * models that the run names instead of the second one, and answers any other
 * model with an HTTP 400 error. The provider answers
 * a request with the next tool call of the script whose marker the request's
 * last user text holds, and with the text `Done.` past it, or with an HTTP
 * 400 error `stub model error` for the task of an agent whose final model
 * call fails, so that child's run ends in an error. A marker is a
 * bracketed token looked up whole, so an agent whose name begins with
 * another agent's name never gets that agent's script. A final marked
 * condition selects a separate script for prompt hooks. It keeps each
 * request's model, user texts, tool results and names, never a system prompt
 * or a header, and a run fails unless every request named a declared model.
 *
 * `runRealSubagentChild` has the main Pi's model call pi-subagents'
 * `subagent` tool for each agent in turn, naming no launch mode, so the
 * agent's frontmatter and pi-subagents' configuration decide it. An agent
 * with tools that a launching skill limits gets a plugin skill of its own with
 * that `disallowed-tools`, and the user types that skill to launch it, so the
 * child starts inside the skill's run (D-RG5-07). For a
 * detached child it waits for the runner's status to end and for the runner
 * to exit, and reads the child's Pi session id from the header of the session
 * file pi-subagents records, apart from any hook, and keeps that file.
 * pi-subagents then wakes the main Pi with a notice, and the run waits for
 * the main Pi to settle. A run fails unless each child sent the provider the
 * results of all its tool calls, foreground children included.
 *
 * `runRealFork` installs plugin skills that fork, has the user type one of
 * them in the main Pi, and waits for pi-subagents' completion notice of the
 * fork's background run and for the main Pi's run that it starts to settle.
 * The fixture appends a marker line to each fork skill's body, so the
 * provider knows the fork's child by its task, which the run returns. A run
 * can give the plugin one option with a value that the user saved, which the
 * fixture writes before the main Pi starts (D-PO2-02).
 *
 * `runRealStarts` has one main Pi make several starts, one after another. Each
 * start is a line that the user types or tool calls of the model, and names the
 * children that it must run, which every way to start a child reports in its
 * own form. So the run reads the children from the provider's requests, and
 * returns the model of each child. A start whose children do not come ends
 * once nothing has happened for `STALL_MS`, so one run shows each start that
 * does not work.
 *
 * `runConcurrentRealSubagentChildren` starts one runner process of its own,
 * with pi-subagents' child marker, that builds the sessions of a generation
 * through pi-subagents' launch module and session factory, as its background
 * runner builds a child, prompts them at once, round after round, disposes
 * them, and starts the next generation. It reports its pid and each session's
 * agent, id, and file, which an in-memory session does not have.
 *
 * Every start waits at most `READY_TIMEOUT_MS`, a child at most
 * `CHILD_TIMEOUT_MS`, and a whole run at most `FIXTURE_TIMEOUT_MS`. A run
 * stops the main Pi and the provider, kills each process that still runs
 * with the fixture's HOME, and removes the fixture, in a `finally`. That
 * release is idempotent, and `register` receives it before anything starts,
 * so a caller's release hook frees the run too.
 */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { resolveCompanion } from "./companions.ts";
import { parseRecordingHooks, publishRecordingHooks } from "./hook-files.ts";
import { HOOK_RUNS_LOG } from "./hook-recorder.ts";
import { writeAdapterOnboardingSeed } from "./mcp-implementation.ts";
import { publishStubMcpServer } from "./mcp-server-files.ts";
import { readStubRequests, STUB_OTHER_TOOL_VARIABLE } from "./mcp-stub-server.ts";
import { writeMarketplace } from "./path-marketplace.ts";
import { runCommandPayloads, startSession } from "./pi-commands.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  writeLaunchEnvironment,
} from "./pi-launch-environment.ts";
import { PiProcess } from "./pi-process.ts";
import { rpcChildEnvironment } from "./pi-rpc.ts";
import { listProcesses } from "./process-table.ts";
import { within } from "./subagent-hook-session.ts";
import { harnessDirectory, isRunning } from "./turn-records.ts";
import { SUBAGENT_NOTICE_CUSTOM_TYPE } from "./upstream/subagents.ts";

import type { Companion } from "./companions.ts";
import type { HookRun } from "./hook-recorder.ts";
import type { McpProfile } from "./mcp-implementation.ts";
import type { StubRequest } from "./mcp-stub-server.ts";
import type { RpcGitEnvironment, RpcRecord, RpcRequest, RpcSandbox } from "./pi-process.ts";
import type { IncomingMessage, ServerResponse } from "node:http";

/** The bound of each start: the provider, a Pi, or the main Pi's settling. */
const READY_TIMEOUT_MS = 30_000;

/** The bound of a child, from its launch to its end. */
const CHILD_TIMEOUT_MS = 90_000;

// How long a start of `runRealStarts` may show no provider request and no
// record of the main Pi before its missing children count as not started.
const STALL_MS = 15_000;

/** The bound of a whole run, its fixture and its release included. */
export const FIXTURE_TIMEOUT_MS = 180_000;

const POLL_MS = 100;

// How long the main Pi must run no turn, while the provider gets no request,
// to count as settled after a child's notice.
const QUIET_MS = 1_500;

// The same, after a background child ended. On macOS pi-subagents watches no
// file: it reads the results every 3 seconds (its `POLL_INTERVAL_MS`), so the
// child's notice can reach the main Pi that long after the child's end.
// Elsewhere a file watcher gives it the result at once.
const NOTICE_QUIET_MS = process.platform === "darwin" ? 4_500 : QUIET_MS;

// How long a process of the fixture may take to exit after its Pi stopped.
const EXIT_TIMEOUT_MS = 10_000;

// The provider the fixture's Pis select, its default model, its second
// model, which a skill's `model: haiku` resolves to (D-RG7-06), and its dummy key.
const PROVIDER = "pg3-loopback";
const MODEL = "scripted";
const EXTRA_MODEL = "claude-haiku-5-5";
const DUMMY_KEY = "pg3-dummy-key";

// A second provider, at a path of the same address, for `secondProviderModels`.
const SECOND_PROVIDER = "pg3-second";
const SECOND_PROVIDER_PATH = "/second";

const MARKETPLACE = "fixtures";
const PLUGIN = "demo";
const MCP_SERVER = "stub";

/** The stub MCP server's tool, by the name a Claude agent grants it. */
const STUB_TOOL = "echo";
const MCP_TOOL = `mcp__plugin_${PLUGIN}_${MCP_SERVER}__${STUB_TOOL}`;

/** The tool that pi-mcp-adapter registers for the plugin's MCP server itself. */
const MCP_SERVER_TOOL = `mcp__plugin_${PLUGIN}_${MCP_SERVER}_`;

/** The message of the HTTP 400 answer to the final call of a failing child. */
const STUB_MODEL_ERROR = "stub model error";

/** The marker of the main Pi's prompt that runs a tool in the main session. */
const MAIN_CONTROL_PROMPT = "[pg3-main-control]";

/** The marker of the main Pi's prompt that runs one workflow of every agent. */
const WORKFLOW_PROMPT = "[pg3-launch-workflow]";

/** The first marker of a text: a bracketed token, read whole. */
const MARKER_PATTERN = /\[pg3-[^\]]+\]/u;

const DETACHED_STATES: ReadonlySet<string> = new Set([
  "complete",
  "failed",
  "interrupted",
  "timed_out",
  "stopped",
]);

const EXTENSION_ENTRY = path.join(
  fileURLToPath(new URL("../..", import.meta.url)),
  "extensions",
  "pi-claude-marketplace",
  "index.ts",
);

// Every hook event, each recording its runs. The Stop hook asks a main
// session for one more turn, so a child that ran it would not end (D-PG3-08).
const HOOKS = [
  ["name", "event", "matcher", "form", "on reentry", "output"],
  ["start", "SessionStart", "", "", "", ""],
  ["prompt", "UserPromptSubmit", "", "", "", ""],
  ["before", "PreToolUse", "*", "", "", ""],
  ["after", "PostToolUse", "*", "", "", ""],
  ["failure", "PostToolUseFailure", "*", "", "", ""],
  ["stop", "Stop", "", "script", "allow", '{"decision":"block","reason":"keep going"}'],
  ["stop-error", "StopFailure", "", "", "", ""],
  ["pre-compact", "PreCompact", "*", "", "", ""],
  ["post-compact", "PostCompact", "*", "", "", ""],
  ["ending", "SessionEnd", "", "", "", ""],
] as const;

/** One tool call the scripted provider asks for. */
export interface ScriptedToolCall {
  readonly tool: string;
  readonly arguments: Readonly<Record<string, unknown>>;
  /** Present when the child must not be offered the tool, so Pi refuses the call. */
  readonly unoffered?: true;
}

/**
 * An agent of the plugin `demo`: its name, the frontmatter lines after its
 * name and description, such as `background` or `tools`, its body, and the
 * tool calls its child makes.
 */
export interface RealChildAgent {
  readonly name: string;
  readonly frontmatter: readonly (readonly [string, string])[];
  readonly body: string;
  readonly calls: readonly ScriptedToolCall[];
  /** The model call after the tool calls gets an HTTP 400 error, not a text. */
  readonly finalCallFails?: true;
  /**
   * The `disallowed-tools` of the plugin skill that the user types to launch
   * the child; with none, a plain prompt launches it.
   */
  readonly launchingSkillLimits?: string;
  /** The `model` of the `subagent` call that launches the child. */
  readonly callModel?: string;
}

/** What every run installs and how it configures pi-subagents. */
export interface RealChildFixtureOptions {
  readonly mcpProfile: McpProfile;
  /**
   * The PATH every Pi of the run starts with, the SSH stand-in's directory
   * first, so no Pi of the fixture reaches a real ssh (SG-HRN-03).
   */
  readonly piPath: string;
  /** pi-subagents' `asyncByDefault`, written to its configuration when set. */
  readonly asyncByDefault?: boolean;
  /** Gives the plugin's MCP server `alwaysLoad: true`, so its tools are direct ones. */
  readonly mcpAlwaysLoad?: true;
  /** Also install this plugin with a stub server, for calls across plugins. */
  readonly secondMcpPlugin?: string;
  /**
   * A sensitive option that the plugin declares, with the value that the
   * secrets file of the user holds for it. An argument of the plugin's MCP
   * server names it, so the server runs without an entry (D-PO5-01).
   */
  readonly mcpArgumentSecret?: RealChildSavedOption;
  /** The name of a second tool that the server of `mcpArgumentSecret` lists. */
  readonly mcpOtherTool?: string;
  /** Turns pi-subagents' workflow scripts off, so that one call can hold an `options.chain`. */
  readonly workflowScripts?: false;
  /** A directory that holds the compile cache of every Pi of the run. */
  readonly compileCache?: string;
  /**
   * A hooks table, header first, whose first columns are those of `HOOKS`:
   * this run's plugin holds its rows after the fixture's own hooks.
   */
  readonly extraHooks?: readonly (readonly string[])[];
  /** The replies to marked SubagentStop conditions, in order. */
  readonly hookReplies?: readonly string[];
  /** Receives the run's idempotent release before anything starts. */
  readonly register?: (release: () => Promise<void>) => void;
  /** The plugin skills that fork, which the plugin holds beside its agents. */
  readonly forkSkills?: readonly RealForkSkill[];
  /** The models that the provider offers beside its default one, in place of `claude-haiku-5-5`. */
  readonly models?: readonly string[];
  /** The model that the main session is switched to after the install. */
  readonly mainModel?: string;
  /** The models of a second provider, `SECOND_PROVIDER`. */
  readonly secondProviderModels?: readonly string[];
  /** A separate loopback Messages provider for the child window and cache trial. */
  readonly messagesPort?: number;
  /** Only the main Pi loads this extension: the user's settings do not name it. */
  readonly onlyMainLoadsExtension?: true;
  /** Agent files of the user's own, as name and text, beside those of the plugin. */
  readonly userAgents?: readonly (readonly [string, string])[];
  /** Variables of the main Pi's environment, which its background children inherit. */
  readonly variables?: Readonly<Record<string, string>>;
  /** Workflow scripts of the plugin, as name and text. The main Pi then loads the workflow engine. */
  readonly workflows?: readonly (readonly [string, string])[];
  /** An option that the plugin declares, with the value the user saved for it. */
  readonly savedOption?: RealChildSavedOption;
}

/** A string option of the plugin and its saved value. */
export interface RealChildSavedOption {
  readonly key: string;
  readonly value: string;
}

/** A plugin skill that forks: its name, its whole skill file, and the tool calls of its child. */
export interface RealForkSkill {
  readonly name: string;
  readonly text: string;
  readonly calls: readonly ScriptedToolCall[];
}

/** One start of `runRealStarts`. */
export interface RealStart {
  /** The line that the user types. Without it, the model makes the `calls`. */
  readonly typed?: string;
  /** The tool calls of the main Pi's model. */
  readonly calls?: readonly ScriptedToolCall[];
  /** The model that the main session is switched to first. */
  readonly mainModel?: string;
  /** The key `subagents` of the user's settings from this start on. */
  readonly subagentSettings?: object;
  /** The key `subagents` of the project's settings from this start on. */
  readonly projectSubagentSettings?: object;
  /** The tool calls of each child that the start must run, by the marker of its task. */
  readonly children: Readonly<Record<string, readonly ScriptedToolCall[]>>;
  /** A text of a record of the main Pi that ends a start which must run no child. */
  readonly refusal?: string;
}

/** What one start of `runRealStarts` showed. */
export interface RealStartObservation {
  /** The `provider/model` of each request that each child sent, by its marker. */
  readonly models: Readonly<Record<string, readonly string[]>>;
  /** Every record that the main Pi printed, as text, where a refusal shows. */
  readonly records: string;
  /** Every tool result that a child sent to its model, where the refusal of a nested start shows. */
  readonly childResults: readonly string[];
  /** The user texts in each child's last request, by task marker. */
  readonly lastChildTexts: Readonly<Record<string, readonly string[]>>;
}

/** What `runRealStarts` installs, and its starts by name. */
export interface RealStartsOptions extends RealChildOptions {
  readonly starts: Readonly<Record<string, RealStart>>;
}

/** What `runRealSubagentChild` installs and launches. */
export interface RealChildOptions extends RealChildFixtureOptions {
  readonly agents: readonly RealChildAgent[];
}

/**
 * How one workflow call holds the agents' tasks: as the `tasks` of a
 * `subagent` call, as the `options.chain` of one, whose steps run one after
 * another, or as the script of a background `subagent_workflow` call.
 */
export type RealWorkflowShape = "parallel" | "chain" | "background";

/** One child session of the concurrent runner and how pi-subagents tags its prompt. */
export interface ConcurrentChildLaunch {
  /** The agent name pi-subagents launches the child as. */
  readonly agent: string;
  readonly mode: "append" | "replace";
  /** The agent's body, which pi-subagents puts after its tag. */
  readonly body: string;
  /** A fork cache key, as pi-subagents gives a forked child. */
  readonly forkCacheKey?: string;
  /** The tool calls the child makes on each prompt. */
  readonly calls: readonly ScriptedToolCall[];
}

/** What `runConcurrentRealSubagentChildren` runs. */
export interface ConcurrentChildrenOptions extends RealChildFixtureOptions {
  /** The sessions of each generation, started at once; each generation follows the last one's disposal. */
  readonly generations: readonly (readonly ConcurrentChildLaunch[])[];
  /** How many times the sessions of a generation are prompted, all at once each time. */
  readonly rounds: number;
}

/** What pi-subagents reported about the child of one agent. */
export interface DetachedChildObservation {
  /** The agent pi-subagents recorded that it ran, not the one the run asked for. */
  readonly agent: string | undefined;
  /** How pi-subagents ran it: in its detached runner, or in the main Pi's turn. */
  readonly mode: "background" | "foreground";
  readonly state: string | undefined;
  /** The pid of the runner process that hosted the child. */
  readonly pid: number | undefined;
  /** The id of the child's Pi session, from the header of its session file. */
  readonly sessionId: string | undefined;
  /** The child's session file, as pi-subagents recorded it, absent when it recorded none. */
  readonly sessionFile?: string;
  /** Every user text of the child's first request to the provider, in order. */
  readonly firstUserTexts?: readonly string[];
  /** Every user text of the child's last request to the provider, in order. */
  readonly lastUserTexts?: readonly string[];
  /** The text of each tool result of the child's last request, in order. */
  readonly lastToolResults?: readonly string[];
  /** The names of the tools that the child's first request offers its model. */
  readonly firstTools?: readonly string[];
}

/** What the concurrent runner reported about one child session. */
export interface ConcurrentSessionObservation {
  readonly agent: string;
  readonly sessionId: string;
  /** The session's file, absent for a session that keeps no file. */
  readonly sessionFile?: string;
  readonly pid: number;
}

/** What every run observed of its main Pi and its hooks. */
export interface MainObservation {
  /** All provider requests in arrival order, including unrecognized requests. */
  readonly requests: readonly ProviderRequest[];
  /** The id of the session the main Pi started with, which the install's new session ended. */
  readonly startupSessionId: string;
  /** The id of the main Pi's session after the install's new session. */
  readonly mainSessionId: string;
  /** That session's file, as Pi reports it. */
  readonly mainSessionFile: string;
  /** Every hook run, in the order the hook processes appended them. */
  readonly hookRuns: readonly HookRun[];
  /** Every tool call that the plugin's stub MCP server got, in order. */
  readonly stubToolCalls: readonly StubRequest[];
  /** The names of the regular files at the top of the project, sorted. */
  readonly projectFiles: readonly string[];
}

/** What one run of `runRealSubagentChild` observed. */
export interface RealChildObservation extends MainObservation {
  readonly children: readonly DetachedChildObservation[];
}

/** What `runRealFork` installs and the line the user types. */
export interface RealForkOptions extends RealChildFixtureOptions {
  readonly forkSkills: readonly RealForkSkill[];
  readonly typed: string;
}

/** What one run of `runRealFork` observed. */
export interface RealForkObservation extends MainObservation {
  /** The content of each fork result message the main Pi posted, in order. */
  readonly forkMessages: readonly string[];
  /** The content of each completion notice of pi-subagents, in order. */
  readonly notices: readonly string[];
  /** The run id of each run that a completion notice names, in order. */
  readonly noticeRunIds: readonly string[];
  /** Who sent each provider request, by the fork's marker, and the model it named, in order. */
  readonly providerRequests: readonly ForkProviderRequest[];
  /** The task that each fork's child sent the provider first, in the order of the fork skills. */
  readonly forkTasks: readonly string[];
}

/** One provider request of a real fork: the main Pi's or the fork child's, and its model. */
export interface ForkProviderRequest {
  readonly requester: "main pi" | "fork child";
  readonly model: string | undefined;
}

/** What one run of `runConcurrentRealSubagentChildren` observed. */
export interface ConcurrentChildrenObservation extends MainObservation {
  /** The sessions of each generation, in launch order. */
  readonly generations: readonly (readonly ConcurrentSessionObservation[])[];
}

interface ProviderMessage {
  readonly role?: unknown;
  readonly content?: unknown;
}

interface ProviderRequestBody {
  readonly model?: string;
  readonly messages?: readonly ProviderMessage[];
  readonly tools?: readonly { readonly function?: { readonly name?: string } }[];
}

/** What the loopback provider records, without headers or system prompts. */
export interface ProviderRequest {
  /** The provider that the request went to. */
  readonly provider: string;
  readonly model: string | undefined;
  /** A canary in the agent body detects a copied system prompt without retaining it. */
  readonly hasChildSystemText: boolean;
  /** The final condition of a prompt hook, separate from the quoted child task. */
  readonly condition: string | undefined;
  /** Every user text of the request, in order. */
  readonly userTexts: readonly string[];
  /** The first marker of the last user text that holds one. */
  readonly marker: string | undefined;
  /** How many tool results follow the user text of `marker`. */
  readonly toolResults: number;
  /** The text of each tool result after the marked user text, in order. */
  readonly toolResultTexts: readonly string[];
  readonly tools: readonly string[];
}

interface ScriptedProvider {
  /** The address of the server, without a path. */
  readonly origin: string;
  readonly requests: readonly ProviderRequest[];
  close(): Promise<void>;
}

interface Fixture {
  readonly root: string;
  readonly sandbox: RpcSandbox;
  readonly git: RpcGitEnvironment;
  readonly temporaryDirectory: string;
  readonly harness: string;
  readonly marketplace: string;
}

function isTextPart(part: unknown): part is { readonly type: "text"; readonly text: string } {
  return (
    typeof part === "object" &&
    part !== null &&
    "type" in part &&
    part.type === "text" &&
    "text" in part &&
    typeof part.text === "string"
  );
}

function messageText(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  return Array.isArray(content)
    ? content
        .filter(isTextPart)
        .map((part) => part.text)
        .join("\n")
    : "";
}

// The index of the last user message of `messages` whose text holds a
// marker, or -1. A hook's context message after a task holds none, so it
// does not hide the task's script.
function markedUserIndex(messages: readonly ProviderMessage[]): number {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === "user" && MARKER_PATTERN.test(messageText(message.content))) {
      return index;
    }
  }

  return -1;
}

// What the provider keeps of a request body.
function receivedRequest(body: ProviderRequestBody, url = ""): ProviderRequest {
  const messages = body.messages ?? [];
  const last = messages.at(-1);
  const text = last?.role === "user" ? messageText(last.content) : "";
  const condition = text.startsWith("Condition: [judge-child] ") ? text : undefined;
  const markedAt = condition === undefined ? markedUserIndex(messages) : -1;
  const toolResults = messages.slice(markedAt + 1).filter((message) => message.role === "tool");
  return {
    provider: url.startsWith(SECOND_PROVIDER_PATH) ? SECOND_PROVIDER : PROVIDER,
    model: body.model,
    hasChildSystemText: messages.some((message) =>
      messageText(message.content).includes("Child system canary."),
    ),
    condition,
    userTexts: messages
      .filter((message) => message.role === "user")
      .map((message) => messageText(message.content)),
    marker: MARKER_PATTERN.exec(messageText(messages[markedAt]?.content))?.[0],
    toolResults: toolResults.length,
    toolResultTexts: toolResults.map((message) => messageText(message.content)),
    tools: (body.tools ?? []).map((tool) => tool.function?.name ?? ""),
  };
}

// The step for `request`: of the script of its marker, the one at the number
// of tool results after the marker's user text.
function scriptedStep(
  script: ReadonlyMap<string, readonly ScriptedToolCall[]>,
  request: ProviderRequest,
): ScriptedToolCall | undefined {
  const steps = request.marker === undefined ? undefined : script.get(request.marker);
  return steps?.[request.toolResults];
}

function streamChunk(model: string, delta: unknown, finish: string | null): string {
  const body = {
    id: "scripted",
    object: "chat.completion.chunk",
    created: 0,
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
    ...(finish === null
      ? {}
      : { usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }),
  };
  return `data: ${JSON.stringify(body)}\n\n`;
}

function answer(
  response: ServerResponse,
  model: string,
  step: ScriptedToolCall | undefined,
  callNumber: number,
  content = "Done.",
): void {
  response.writeHead(200, { "content-type": "text/event-stream" });
  if (step === undefined) {
    response.write(streamChunk(model, { role: "assistant", content }, null));
    response.write(streamChunk(model, {}, "stop"));
  } else {
    const call = {
      index: 0,
      id: `call_${callNumber}`,
      type: "function",
      function: { name: step.tool, arguments: JSON.stringify(step.arguments) },
    };
    response.write(streamChunk(model, { role: "assistant", tool_calls: [call] }, null));
    response.write(streamChunk(model, {}, "tool_calls"));
  }

  response.end("data: [DONE]\n\n");
}

// Answers a request that would get its final text with an HTTP 400 error.
function answerError(response: ServerResponse): void {
  response.writeHead(400, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: { message: STUB_MODEL_ERROR } }));
}

// Starts the scripted provider on a free loopback port. A request whose marker
// is in `failing` and that would get its final text gets an HTTP 400 error.
async function startProvider(
  script: ReadonlyMap<string, readonly ScriptedToolCall[]>,
  models: readonly string[],
  failing: ReadonlySet<string>,
  hookReplies: readonly string[] = [],
): Promise<ScriptedProvider> {
  const requests: ProviderRequest[] = [];
  let hookIndex = 0;
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const parts: Buffer[] = [];
    request.on("data", (part: Buffer) => parts.push(part));
    request.on("end", () => {
      const body = JSON.parse(Buffer.concat(parts).toString("utf8")) as ProviderRequestBody;
      const received = receivedRequest(body, request.url);
      requests.push(received);
      if (body.model === undefined || !models.includes(body.model)) {
        response.writeHead(400, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: { message: `no model ${String(body.model)}` } }));
        return;
      }

      if (received.condition !== undefined) {
        const reply = hookReplies[hookIndex++];
        if (reply === undefined) {
          answerError(response);
        } else {
          answer(response, body.model, undefined, requests.length, reply);
        }

        return;
      }

      const step = scriptedStep(script, received);
      if (step === undefined && failing.has(received.marker ?? "")) {
        answerError(response);
        return;
      }

      answer(response, body.model, step, requests.length);
    });
  });
  server.listen(0, "127.0.0.1");
  await within(once(server, "listening"), READY_TIMEOUT_MS, "the provider's listen");
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "the provider bound no port");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    requests,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    },
  };
}

/** The marker of the main Pi's prompt that launches the agent `agent`. */
function launchMarker(agent: string): string {
  return `[pg3-launch-${agent}]`;
}

/** The marker that ends the body of the fork skill `skill`. */
function forkMarker(skill: string): string {
  return `[pg3-fork-${skill}]`;
}

/** The marker of the task that the child of `agent` gets. */
function taskMarker(agent: string): string {
  return `[pg3-task-${agent}]`;
}

function agentText(agent: RealChildAgent): string {
  const lines = [
    `name: ${agent.name}`,
    `description: Runs the tools its task names.`,
    ...agent.frontmatter.map(([key, value]) => `${key}: ${value}`),
  ];
  return `---\n${lines.join("\n")}\n---\n${agent.body}\n`;
}

/** The name of the plugin skill that launches the child of the agent `name`. */
function launchingSkillName(name: string): string {
  return `launch-${name}`;
}

function launchingSkillText(name: string, limits: string): string {
  const lines = [
    `name: ${launchingSkillName(name)}`,
    "description: Launches the agent its arguments name.",
    `disallowed-tools: ${limits}`,
  ];
  return `---\n${lines.join("\n")}\n---\n\nLaunch the agent the arguments name.\n`;
}

// Declares the option `key`, with the members `more`, in the manifest of the
// plugin in the folder `marketplace`.
async function declareOption(
  marketplace: string,
  key: string,
  more: Readonly<Record<string, boolean>>,
): Promise<void> {
  const file = path.join(marketplace, "plugins", PLUGIN, ".claude-plugin", "plugin.json");
  const manifest = JSON.parse(await readFile(file, "utf8")) as Readonly<Record<string, unknown>>;
  const option = { type: "string", title: key, description: `The ${key}.`, ...more };
  await writeFile(file, JSON.stringify({ ...manifest, userConfig: { [key]: option } }));
}

// Declares the option `key` of the plugin in the folder `marketplace`, and
// saves `value` for it in the config of the user scope at `agentDir`, under the
// plugin name and that folder (D-PO-06).
async function writeSavedOption(
  marketplace: string,
  agentDir: string,
  { key, value }: RealChildSavedOption,
): Promise<void> {
  await declareOption(marketplace, key, { required: false });
  const saved = { pluginConfigs: { [`${PLUGIN}@${marketplace}`]: { options: { [key]: value } } } };
  await writeFile(path.join(agentDir, "claude-plugins.json"), JSON.stringify(saved));
}

// Declares the sensitive option `key` of the plugin in the folder
// `marketplace`, names it in the last argument of the server in `mcpFile`, and
// saves `value` for it in the secrets file of the user scope at `agentDir`,
// under the plugin name and that folder (D-PO-06). The stub server takes its
// tool as an argument before that one, and it lists the tool `otherTool` too when
// that is given.
async function writeArgumentSecret(
  marketplace: string,
  agentDir: string,
  mcpFile: string,
  { key, value }: RealChildSavedOption,
  otherTool?: string,
): Promise<void> {
  await declareOption(marketplace, key, { sensitive: true });
  const { mcpServers } = JSON.parse(await readFile(mcpFile, "utf8")) as {
    readonly mcpServers: Readonly<Record<string, { readonly args: readonly string[] }>>;
  };
  const server = mcpServers[MCP_SERVER];
  assert.ok(server !== undefined, "the plugin declares its stub mcp server");
  const args = [...server.args, STUB_TOOL, `\${user_config.${key}}`];
  const env = otherTool === undefined ? {} : { env: { [STUB_OTHER_TOOL_VARIABLE]: otherTool } };
  const named = { ...server, args, ...env };
  await writeFile(mcpFile, JSON.stringify({ mcpServers: { [MCP_SERVER]: named } }));
  const saved = { marketplace: MARKETPLACE, options: { [key]: value } };
  await writeFile(
    path.join(agentDir, "claude-plugins.secrets.json"),
    JSON.stringify({ pluginSecrets: { [`${PLUGIN}@${marketplace}`]: saved } }),
    { mode: 0o600 },
  );
}

async function writeWorkflowsAndUserAgents(
  plugin: string,
  agentDir: string,
  { workflows = [], userAgents = [] }: RealChildFixtureOptions,
): Promise<void> {
  for (const [name, text] of workflows) {
    await mkdir(path.join(plugin, "workflows"), { recursive: true });
    await writeFile(path.join(plugin, "workflows", `${name}.js`), text);
  }

  for (const [name, text] of userAgents) {
    await mkdir(path.join(agentDir, "agents"), { recursive: true });
    await writeFile(path.join(agentDir, "agents", `${name}.md`), text);
  }
}

// Publish and install the same plugins in the same order.
function fixturePlugins(secondMcpPlugin?: string): string[] {
  return secondMcpPlugin === undefined ? [PLUGIN] : [PLUGIN, secondMcpPlugin];
}

// Writes the fixture of one run: its directories, the trusted project, the
// marketplace with the plugin, and pi-subagents' configuration.
async function createFixture(
  root: string,
  options: RealChildFixtureOptions,
  agents: readonly RealChildAgent[],
): Promise<Fixture> {
  const home = path.join(root, "home");
  const agentDir = path.join(home, ".pi", "agent");
  const cwd = path.join(root, "project");
  const temporaryDirectory = path.join(home, "tmp");
  const harness = harnessDirectory(home);
  for (const directory of [agentDir, cwd, temporaryDirectory, harness]) {
    await mkdir(directory, { recursive: true });
  }

  if (options.compileCache !== undefined) {
    await symlink(options.compileCache, path.join(temporaryDirectory, "jiti"));
  }

  const certificates = path.join(root, "no-extra-certificates.pem");
  await writeFile(certificates, "");
  await writeFile(path.join(agentDir, "trust.json"), `${JSON.stringify({ [cwd]: true })}\n`);
  const marketplace = path.join(home, "marketplaces", MARKETPLACE);
  const manifestPath = path.join(marketplace, ".claude-plugin", "marketplace.json");
  await writeMarketplace(
    marketplace,
    MARKETPLACE,
    fixturePlugins(options.secondMcpPlugin).map((name) => ({ name, version: "1.0.0" })),
    manifestPath,
  );
  const published = { kind: "dir", root: marketplace, source: marketplace, manifestPath } as const;
  await publishRecordingHooks(
    published,
    PLUGIN,
    parseRecordingHooks(hooksTable(options.extraHooks ?? [])),
  );
  if (options.secondMcpPlugin !== undefined) {
    await publishStubMcpServer(published, { plugin: options.secondMcpPlugin, server: MCP_SERVER });
  }

  const mcpFile = await publishStubMcpServer(published, { plugin: PLUGIN, server: MCP_SERVER });
  if (options.mcpAlwaysLoad === true) {
    const { mcpServers } = JSON.parse(await readFile(mcpFile, "utf8")) as {
      readonly mcpServers: Readonly<Record<string, object>>;
    };
    const server = { ...mcpServers[MCP_SERVER], alwaysLoad: true };
    await writeFile(mcpFile, JSON.stringify({ mcpServers: { [MCP_SERVER]: server } }));
  }

  if (options.mcpArgumentSecret !== undefined) {
    await writeArgumentSecret(
      marketplace,
      agentDir,
      mcpFile,
      options.mcpArgumentSecret,
      options.mcpOtherTool,
    );
  }

  const agentsDir = path.join(marketplace, "plugins", PLUGIN, "agents");
  await mkdir(agentsDir, { recursive: true });
  for (const agent of agents) {
    await writeFile(path.join(agentsDir, `${agent.name}.md`), agentText(agent));
    if (agent.launchingSkillLimits !== undefined) {
      const skill = path.join(
        marketplace,
        "plugins",
        PLUGIN,
        "skills",
        launchingSkillName(agent.name),
      );
      await mkdir(skill, { recursive: true });
      await writeFile(
        path.join(skill, "SKILL.md"),
        launchingSkillText(agent.name, agent.launchingSkillLimits),
      );
    }
  }

  await writeWorkflowsAndUserAgents(path.join(marketplace, "plugins", PLUGIN), agentDir, options);

  for (const { name, text } of options.forkSkills ?? []) {
    const skill = path.join(marketplace, "plugins", PLUGIN, "skills", name);
    await mkdir(skill, { recursive: true });
    await writeFile(path.join(skill, "SKILL.md"), `${text}\n${forkMarker(name)}\n`);
  }

  if (options.savedOption !== undefined) {
    await writeSavedOption(marketplace, agentDir, options.savedOption);
  }

  const settings = {
    ...(options.asyncByDefault === undefined ? {} : { asyncByDefault: options.asyncByDefault }),
    ...(options.workflowScripts === false ? { disabledFeatures: ["workflow-scripts"] } : {}),
  };
  if (Object.keys(settings).length > 0) {
    const config = path.join(agentDir, "extensions", "subagent", "config.json");
    await mkdir(path.dirname(config), { recursive: true });
    await writeFile(config, `${JSON.stringify(settings)}\n`);
  }

  return {
    root,
    sandbox: { home, agentDir, cwd },
    git: {
      NODE_EXTRA_CA_CERTS: certificates,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: path.join(home, ".gitconfig"),
      // No git host serves this fixture, so system git trusts no server.
      GIT_SSL_CAINFO: certificates,
      PATH: options.piPath,
    },
    temporaryDirectory,
    harness,
    marketplace,
  };
}

// The models that the provider of a run declares, its default one first.
function declaredModels(options: RealChildFixtureOptions): readonly string[] {
  return [MODEL, ...(options.models ?? [EXTRA_MODEL])];
}

// The user's Pi configuration: the provider with its models, and the
// extensions every Pi of the user loads, a child session included.
async function writePiConfiguration(
  agentDir: string,
  origin: string,
  {
    declared,
    second = [],
    messagesPort,
  }: { declared: readonly string[]; second?: readonly string[]; messagesPort?: number | undefined },
  ambient: readonly string[],
): Promise<void> {
  const providerAt = (prefix: string, ids: readonly string[]): object => ({
    baseUrl: `${origin}${prefix}/v1`,
    api: "openai-completions",
    apiKey: DUMMY_KEY,
    models: ids.map((id) => ({ id })),
  });
  const providers = {
    [PROVIDER]: providerAt("", declared),
    ...(messagesPort === undefined
      ? {}
      : {
          "pg3-messages": {
            baseUrl: `http://127.0.0.1:${messagesPort}`,
            api: "anthropic-messages",
            apiKey: DUMMY_KEY,
            models: ["control", "limited"].map((id) => ({ id, contextWindow: 200000 })),
          },
        }),
    ...(second.length === 0 ? {} : { [SECOND_PROVIDER]: providerAt(SECOND_PROVIDER_PATH, second) }),
  };
  const settings = { defaultProvider: PROVIDER, defaultModel: MODEL, extensions: ambient };
  await writeFile(path.join(agentDir, "models.json"), `${JSON.stringify({ providers })}\n`);
  await writeFile(path.join(agentDir, "settings.json"), `${JSON.stringify(settings)}\n`);
}

// Gives the settings in `directory` the key `subagents`, which pi-subagents
// reads at each start. A project can have no settings yet.
async function writeSubagentSettings(directory: string, subagents: object): Promise<void> {
  const file = path.join(directory, "settings.json");
  await mkdir(directory, { recursive: true });
  const settings = existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as object) : {};
  await writeFile(file, `${JSON.stringify({ ...settings, subagents })}\n`);
}

async function expectSuccess(
  pi: PiProcess,
  request: RpcRequest,
): Promise<Readonly<Record<string, unknown>>> {
  const { response } = await pi.request(request);
  assert.strictEqual(response.success, true, JSON.stringify(response));
  return response;
}

// Waits until `check` returns a value, reading again every `POLL_MS`, and
// fails with `what` after `timeoutMs`.
async function poll<T>(
  check: () => Promise<T | undefined>,
  timeoutMs: number,
  what: string,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value !== undefined) {
      return value;
    }

    assert.ok(Date.now() < deadline, `${what} within ${timeoutMs} ms`);
    await delay(POLL_MS);
  }
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function readOptional(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (error: unknown) {
    if (isMissing(error) || (error instanceof Error && "code" in error && error.code === "ESRCH")) {
      return undefined;
    }

    throw error;
  }
}

async function readHookRuns(harness: string): Promise<readonly HookRun[]> {
  const text = (await readOptional(path.join(harness, HOOK_RUNS_LOG))) ?? "";
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as HookRun);
}

// The pids of the processes that run with `home` as their HOME: the
// fixture's runners, MCP servers, and hook scripts. Linux names a process's
// environment in `/proc`. Another system shows that environment for some
// programs only (`features/lib/process-table.ts`), so there a process counts
// when its environment or its command line names `home`: the fixture's
// marketplace, and so each hook script and MCP server, lies under it.
async function processesWithHome(home: string): Promise<readonly number[]> {
  if (process.platform !== "linux") {
    const listed = await listProcesses();
    return listed
      .filter(({ pid, text }) => pid !== process.pid && text.includes(home))
      .map(({ pid }) => pid);
  }

  const pids = (await readdir("/proc")).filter((name) => /^\d+$/u.test(name)).map(Number);
  const owned: number[] = [];
  for (const pid of pids) {
    const environment = await readOptional(`/proc/${pid}/environ`).catch(() => undefined);
    if (environment?.split("\0").includes(`HOME=${home}`) === true && pid !== process.pid) {
      owned.push(pid);
    }
  }

  return owned;
}

function kill(pid: number): void {
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    // The process already exited.
  }
}

// Waits for the fixture's processes to exit after the main Pi stopped, kills
// each one that outlives `EXIT_TIMEOUT_MS`, and waits for those to exit.
async function stopOwnedProcesses(home: string): Promise<void> {
  const deadline = Date.now() + EXIT_TIMEOUT_MS;
  let running = await processesWithHome(home);
  while (running.length > 0 && Date.now() < deadline) {
    await delay(POLL_MS);
    running = await processesWithHome(home);
  }

  for (const pid of running) {
    kill(pid);
  }

  await poll(
    async () => ((await processesWithHome(home)).length === 0 ? true : undefined),
    EXIT_TIMEOUT_MS,
    "every process of the fixture exited",
  );
}

/** A main Pi with the plugin installed, in a fixture of its own, and its release. */
interface MainRun {
  readonly fixture: Fixture;
  readonly provider: ScriptedProvider;
  readonly pi: PiProcess;
  readonly mainSession: MainSession;
  readonly subagents: Companion;
  /** The models that the provider declares. */
  readonly models: readonly string[];
}

/** The main Pi's session after the install's new session, and the session it ended. */
interface MainSession {
  readonly id: string;
  readonly file: string;
  readonly startupId: string;
}

interface ChildLaunch {
  readonly agent: string;
  readonly calls: readonly ScriptedToolCall[];
  /** The `model` that the call names. */
  readonly model?: string;
}

interface PromptedLaunch extends ChildLaunch {
  /** The user's prompt that launches the child: its marker, or a typed skill with it. */
  readonly prompt: string;
}

// Each agent's launch, by the name pi-subagents launches it as.
function childLaunches(agents: readonly RealChildAgent[]): PromptedLaunch[] {
  return agents.map(({ name, calls, launchingSkillLimits, callModel }) => {
    const agent = `${PLUGIN}:${name}`;
    const marker = launchMarker(agent);
    return {
      agent,
      calls,
      ...(callModel === undefined ? {} : { model: callModel }),
      prompt:
        launchingSkillLimits === undefined
          ? marker
          : `/skill:${PLUGIN}-${launchingSkillName(name)} ${marker}`,
    };
  });
}

/** The task of the child of `agent`, or of another name that tells two children of one agent apart. */
function taskText(agent: string): string {
  return `${taskMarker(agent)}: run the tools.`;
}

// The one workflow call of the shape `shape`, with a task for each agent.
function workflowCall(
  launches: readonly ChildLaunch[],
  shape: RealWorkflowShape,
): ScriptedToolCall {
  const tasks = launches.map(({ agent }) => ({ agent, task: taskText(agent) }));
  if (shape === "background") {
    const items = tasks.map((task, index) => ({ key: `task-${index + 1}`, ...task }));
    const script = `return await runs.all(${JSON.stringify(items)});`;
    return { tool: "subagent_workflow", arguments: { script, async: true } };
  }

  const work = shape === "chain" ? { options: { chain: tasks } } : { tasks };
  return { tool: "subagent", arguments: { ...work, async: false } };
}

// The main Pi's launches: one `subagent` call for each agent, or one
// workflow call of the shape `shape` with a task for each agent.
function launchScripts(
  launches: readonly ChildLaunch[],
  shape: "single" | RealWorkflowShape,
): readonly (readonly [string, readonly ScriptedToolCall[]])[] {
  if (shape === "single") {
    return launches.map(({ agent, model }) => [
      launchMarker(agent),
      [
        {
          tool: "subagent",
          arguments: { agent, task: taskText(agent), ...(model === undefined ? {} : { model }) },
        },
      ],
    ]);
  }

  return [[WORKFLOW_PROMPT, [workflowCall(launches, shape)]]];
}

// The scripts of the provider: the launches, each agent's task, and the main
// control's bash call.
function providerScript(
  launches: readonly ChildLaunch[],
  shape: "single" | RealWorkflowShape = "single",
): ReadonlyMap<string, readonly ScriptedToolCall[]> {
  return new Map([
    [MAIN_CONTROL_PROMPT, [{ tool: "bash", arguments: { command: "echo from-main" } }]],
    ...launchScripts(launches, shape),
    ...launches.map(({ agent, calls }) => [taskMarker(agent), calls] as const),
  ]);
}

// Builds the fixture, starts the provider and a main Pi, installs the plugin
// in the user scope, and starts a new session, so the session holds the
// plugin's hooks and agents. Runs `body` with the main run, and releases
// everything once, whatever `body` does.
async function withMainRun<T>(
  options: RealChildFixtureOptions,
  agents: readonly RealChildAgent[],
  script: ReadonlyMap<string, readonly ScriptedToolCall[]>,
  body: (run: MainRun) => Promise<T>,
): Promise<T> {
  const subagents = await resolveCompanion("pi-subagents");
  const adapter =
    options.mcpProfile === "adapter" ? await resolveCompanion("pi-mcp-adapter") : undefined;
  const engine =
    options.workflows === undefined ? undefined : await resolveCompanion("pi-dynamic-workflows");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "pi-cm-features-real-child-")));
  let provider: ScriptedProvider | undefined = undefined;
  let pi: PiProcess | undefined = undefined;
  let released: Promise<void> | undefined = undefined;
  const release = (): Promise<void> => {
    released ??= (async () => {
      try {
        await pi?.stop();
        await provider?.close();
        await stopOwnedProcesses(path.join(root, "home"));
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    })();
    return released;
  };

  options.register?.(release);
  try {
    const fixture = await createFixture(root, options, agents);
    const models = declaredModels(options);
    provider = await startProvider(
      script,
      models,
      new Set(
        agents
          .filter(({ finalCallFails }) => finalCallFails === true)
          .map(({ name }) => taskMarker(`${PLUGIN}:${name}`)),
      ),
      options.hookReplies,
    );
    await writePiConfiguration(
      fixture.sandbox.agentDir,
      provider.origin,
      {
        declared: models,
        messagesPort: options.messagesPort,
        ...(options.secondProviderModels === undefined
          ? {}
          : { second: options.secondProviderModels }),
      },
      [
        ...(options.onlyMainLoadsExtension === true ? [] : [EXTENSION_ENTRY]),
        ...(adapter === undefined ? [] : [adapter.entry]),
      ],
    );
    if (adapter !== undefined) {
      await writeAdapterOnboardingSeed(fixture.sandbox.agentDir, adapter.version);
    }

    if (options.variables !== undefined) {
      await writeLaunchEnvironment(fixture.sandbox.home, options.variables);
    }

    pi = await PiProcess.start(fixture.sandbox, fixture.git, {
      extensions: [
        ...[subagents, adapter, engine].flatMap((companion) => companion?.entry ?? []),
        ...(options.variables === undefined ? [] : [PI_LAUNCH_ENVIRONMENT_EXTENSION]),
      ],
      environment: { TMPDIR: fixture.temporaryDirectory },
      session: { kind: "saved" },
    });
    const mainSession = await installPlugin(pi, fixture, options);
    const result = await body({
      fixture,
      provider,
      pi,
      mainSession,
      subagents,
      models,
    });
    assert.strictEqual(
      provider.requests.filter(({ condition }) => condition !== undefined).length,
      options.hookReplies?.length ?? 0,
      "the prompt hook used exactly its scripted replies",
    );
    return result;
  } finally {
    await release();
  }
}

// The id and file of the main Pi's session.
async function sessionOfPi(pi: PiProcess): Promise<{ readonly id: string; readonly file: string }> {
  const state = await expectSuccess(pi, { type: "get_state" });
  const data = state.data as
    { readonly sessionId?: unknown; readonly sessionFile?: unknown } | undefined;
  assert.ok(typeof data?.sessionId === "string", JSON.stringify(state));
  assert.ok(typeof data.sessionFile === "string", JSON.stringify(state));
  return { id: data.sessionId, file: data.sessionFile };
}

// Installs the plugin through `/claude:plugin` and starts a new session on
// `mainModel`, returning that session's id and file, which must lie in the
// fixture, and the id of the session that the new session ended.
async function installPlugin(
  pi: PiProcess,
  fixture: Fixture,
  { mainModel = MODEL, secondMcpPlugin }: RealChildFixtureOptions,
): Promise<MainSession> {
  await expectSuccess(pi, { type: "set_model", provider: PROVIDER, modelId: MODEL });
  const startup = await sessionOfPi(pi);
  for (const command of [
    `/claude:plugin marketplace add ${fixture.marketplace} --scope user`,
    ...fixturePlugins(secondMcpPlugin).map(
      (name) => `/claude:plugin install ${name}@${MARKETPLACE} --scope user`,
    ),
  ]) {
    const severities = (await runCommandPayloads(pi, command)).map(({ severity }) => severity);
    assert.ok(!severities.includes("error"), `${command} failed: ${severities.join(", ")}`);
  }

  await startSession(pi);
  await expectSuccess(pi, { type: "set_model", provider: PROVIDER, modelId: mainModel });
  const main = await sessionOfPi(pi);
  assert.ok(
    main.file.startsWith(`${fixture.root}${path.sep}`),
    `the main session file ${main.file} lies outside the fixture`,
  );
  assert.notStrictEqual(main.id, startup.id, "the install started a new session");
  return { ...main, startupId: startup.id };
}

// Prompts the main Pi with `prompt` and waits for the main Pi to settle:
// to run no turn while the provider gets no request for `QUIET_MS`. A
// background child's notice and the main Stop hook each start a turn.
async function promptMain(run: MainRun, prompt: string, timeoutMs: number): Promise<number> {
  const from = run.pi.recordCount();
  await expectSuccess(run.pi, { type: "prompt", message: prompt });
  await run.pi.waitForRecord(from, (record) => record.type === "agent_settled", timeoutMs);
  return from;
}

async function settleMainPi(run: MainRun, quietMs = QUIET_MS): Promise<void> {
  let seen = run.provider.requests.length;
  let quietSince = Date.now();
  await poll(
    () => {
      if (!run.pi.idle || run.provider.requests.length !== seen) {
        seen = run.provider.requests.length;
        quietSince = Date.now();
      }

      return Promise.resolve(Date.now() - quietSince >= quietMs ? true : undefined);
    },
    CHILD_TIMEOUT_MS,
    "the main Pi settled",
  );
}

// The id in the header line of the Pi session file `file`.
async function sessionIdOf(file: string): Promise<string | undefined> {
  const [header = "{}"] = (await readFile(file, "utf8")).split("\n");
  const parsed = JSON.parse(header) as { readonly type?: unknown; readonly id?: unknown };
  return parsed.type === "session" && typeof parsed.id === "string" ? parsed.id : undefined;
}

// The agent a step of pi-subagents' status, or a result of its tool, names.
function recordedAgent(step: unknown): string | undefined {
  return typeof step === "object" &&
    step !== null &&
    "agent" in step &&
    typeof step.agent === "string"
    ? step.agent
    : undefined;
}

// Reads the status of the background run in `asyncDir` until its state ends,
// and returns it.
function endedRunStatus(asyncDir: string, what: string): Promise<Record<string, unknown>> {
  return poll(
    async () => {
      const text = await readOptional(path.join(asyncDir, "status.json"));
      const read = text === undefined ? undefined : (JSON.parse(text) as Record<string, unknown>);
      return DETACHED_STATES.has(String(read?.state)) ? read : undefined;
    },
    CHILD_TIMEOUT_MS,
    what,
  );
}

// Reads a detached child's status until it ends, then waits for its runner
// to exit, and returns what pi-subagents recorded of it.
async function detachedChild(agent: string, asyncDir: string): Promise<DetachedChildObservation> {
  const status = await endedRunStatus(asyncDir, `the detached child of ${agent} ended`);
  const pid = typeof status.pid === "number" ? status.pid : undefined;
  if (pid !== undefined) {
    await poll(
      () => Promise.resolve(isRunning(pid) ? undefined : true),
      READY_TIMEOUT_MS,
      `the runner of ${agent} (pid ${pid}) exited`,
    );
  }

  const steps = Array.isArray(status.steps) ? (status.steps as Record<string, unknown>[]) : [];
  const sessionFile = steps[0]?.sessionFile;
  return {
    agent: recordedAgent(steps[0]),
    mode: "background",
    state: String(status.state),
    pid,
    sessionId: typeof sessionFile === "string" ? await sessionIdOf(sessionFile) : undefined,
    ...(typeof sessionFile === "string" ? { sessionFile } : {}),
  };
}

// Fails unless each request of the child of `agent` offered every tool of
// `calls` but those that the child must not be offered, and the child sent the provider the results of all of them. Pi
// answers a call to a tool that the session does not offer with an error
// result and no tool event, so no hook would show such a call. A failure
// names `answer`, what pi-subagents gave the call that launched the child.
function assertCallsAnswered(
  run: MainRun,
  agent: string,
  calls: readonly ScriptedToolCall[],
  answer = "",
): void {
  const requests = run.provider.requests.filter(({ marker }) => marker === taskMarker(agent));
  const unoffered = calls.filter((call) => call.unoffered === true).map(({ tool }) => tool);
  assert.deepStrictEqual(
    requests.map(({ tools }) =>
      calls.map(({ tool }) => tool).filter((tool) => !tools.includes(tool)),
    ),
    requests.map(() => unoffered),
    `the child of ${agent} was offered the tools it calls`,
  );
  assert.ok(
    requests.some(({ toolResults }) => toolResults === calls.length),
    `the child of ${agent} sent the results of its ${calls.length} tool calls; its launch gave: ${answer}`,
  );
}

// Has the main Pi's model call `subagent` for `agent`, and returns what
// pi-subagents reported of the child once the main Pi settled, with the user
// texts of the child's first and last requests and the tools of its first,
// after asserting that the child was offered and answered each of its `calls`.
// A foreground child's agent and session file are the ones the tool result
// names.
async function launchChild(
  run: MainRun,
  { agent, calls, prompt }: PromptedLaunch,
): Promise<DetachedChildObservation> {
  const from = await promptMain(run, prompt, CHILD_TIMEOUT_MS);
  const launched = run.pi
    .recordsSince(from)
    .find((record) => record.type === "tool_execution_end" && record.toolName === "subagent");
  const result = launched?.result as { readonly details?: Record<string, unknown> } | undefined;
  const asyncDir = result?.details?.asyncDir;
  const results = result?.details?.results;
  const recorded = Array.isArray(results) ? (results[0] as unknown) : undefined;
  const sessionFile = (recorded as { readonly sessionFile?: unknown } | undefined)?.sessionFile;
  const child =
    typeof asyncDir === "string"
      ? await detachedChild(agent, asyncDir)
      : {
          agent: recordedAgent(recorded),
          mode: "foreground" as const,
          state: undefined,
          pid: undefined,
          sessionId: typeof sessionFile === "string" ? await sessionIdOf(sessionFile) : undefined,
          ...(typeof sessionFile === "string" ? { sessionFile } : {}),
        };
  await settleMainPi(run, child.mode === "background" ? NOTICE_QUIET_MS : QUIET_MS);
  const content = (launched?.result as { readonly content?: unknown } | undefined)?.content;
  assertCallsAnswered(run, agent, calls, messageText(content));
  const requests = run.provider.requests.filter(({ marker }) => marker === taskMarker(agent));
  const [first] = requests;
  const last = requests.at(-1);
  return first === undefined || last === undefined
    ? child
    : {
        ...child,
        firstUserTexts: first.userTexts,
        lastUserTexts: last.userTexts,
        lastToolResults: last.toolResultTexts,
        firstTools: first.tools,
      };
}

// The names of the regular files at the top of the project `cwd`, sorted.
async function projectFiles(cwd: string): Promise<string[]> {
  const entries = await readdir(cwd, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map(({ name }) => name)
    .sort((left, right) => left.localeCompare(right));
}

// What the run observed of the main Pi and the hooks, after asserting that
// every provider request, of the main Pi and of each child, named a model
// that the provider declares.
async function observeMain(run: MainRun): Promise<MainObservation> {
  assert.deepStrictEqual(
    run.provider.requests.filter(({ model }) => model === undefined || !run.models.includes(model)),
    [],
    "every provider request named a declared model",
  );
  return {
    requests: run.provider.requests,
    startupSessionId: run.mainSession.startupId,
    mainSessionId: run.mainSession.id,
    mainSessionFile: run.mainSession.file,
    hookRuns: await readHookRuns(run.fixture.harness),
    stubToolCalls: (await readStubRequests(run.fixture.harness)).filter(
      ({ method }) => method === "tools/call",
    ),
    projectFiles: await projectFiles(run.fixture.sandbox.cwd),
  };
}

/**
 * Installs the agents of `options`, runs a bash call in the main session,
 * then has the main Pi launch the child of each agent in turn, and returns
 * what pi-subagents and the hooks recorded.
 */
export async function runRealSubagentChild(
  options: RealChildOptions,
): Promise<RealChildObservation> {
  const launches = childLaunches(options.agents);
  return withMainRun(options, options.agents, providerScript(launches), async (run) => {
    await promptMain(run, MAIN_CONTROL_PROMPT, READY_TIMEOUT_MS);
    await settleMainPi(run);
    const children: DetachedChildObservation[] = [];
    for (const launch of launches) {
      children.push(await launchChild(run, launch));
    }

    return { ...(await observeMain(run)), children };
  });
}

/** The marker of the main Pi's prompt of the start at `index`. */
function startMarker(index: number): string {
  return `[pg3-start-${index}]`;
}

// Whether the child whose task holds `marker` sent `request`. A completion
// notice repeats a child's task to the main session, whose first marker is that
// of the control prompt.
function sentByChild(request: ProviderRequest, marker: string): boolean {
  const [first] = request.userTexts.flatMap((text) => MARKER_PATTERN.exec(text) ?? []);
  return first === marker;
}

// Waits until each child of `start` sent the results of all its calls, until
// the main Pi printed the refusal that `start` names, or until neither the
// provider nor the main Pi showed anything for `STALL_MS`.
async function awaitChildren(
  run: MainRun,
  { children, refusal }: RealStart,
  from: number,
  records: number,
): Promise<void> {
  let seen = "";
  let changedAt = Date.now();
  await poll(
    () => {
      const requests = run.provider.requests.slice(from);
      const now = `${requests.length} ${run.pi.recordCount()}`;
      changedAt = now === seen ? changedAt : Date.now();
      seen = now;
      const ended =
        refusal === undefined
          ? Object.entries(children).every(([marker, calls]) =>
              requests.some(
                (request) => sentByChild(request, marker) && request.toolResults >= calls.length,
              ),
            )
          : JSON.stringify(run.pi.recordsSince(records)).includes(refusal);
      return Promise.resolve(ended || Date.now() - changedAt >= STALL_MS ? true : undefined);
    },
    CHILD_TIMEOUT_MS,
    "the children of the start ended",
  );
}

async function makeStart(
  run: MainRun,
  start: RealStart,
  index: number,
): Promise<RealStartObservation> {
  if (start.mainModel !== undefined) {
    await expectSuccess(run.pi, {
      type: "set_model",
      provider: PROVIDER,
      modelId: start.mainModel,
    });
  }

  if (start.subagentSettings !== undefined) {
    await writeSubagentSettings(run.fixture.sandbox.agentDir, start.subagentSettings);
  }

  if (start.projectSubagentSettings !== undefined) {
    const project = path.join(run.fixture.sandbox.cwd, ".pi");
    await writeSubagentSettings(project, start.projectSubagentSettings);
  }

  const from = run.provider.requests.length;
  const records = run.pi.recordCount();
  // A detached child's completion notice can start a turn after the idle check.
  // Queue the next scripted launch behind it. Typed commands keep their own dispatch.
  await expectSuccess(run.pi, {
    type: "prompt",
    message: start.typed ?? startMarker(index),
    ...(start.typed === undefined ? { streamingBehavior: "followUp" } : {}),
  });
  await awaitChildren(run, start, from, records);
  await settleMainPi(run, NOTICE_QUIET_MS);
  const requests = run.provider.requests.slice(from);
  return {
    models: Object.fromEntries(
      Object.keys(start.children).map((marker) => [
        marker,
        requests
          .filter((request) => sentByChild(request, marker))
          .map(({ provider, model }) => `${provider}/${String(model)}`),
      ]),
    ),
    records: JSON.stringify(run.pi.recordsSince(records)),
    lastChildTexts: Object.fromEntries(
      Object.keys(start.children).map((marker) => [
        marker,
        requests.filter((request) => sentByChild(request, marker)).at(-1)?.userTexts ?? [],
      ]),
    ),
    childResults: requests
      .filter((request) =>
        Object.keys(start.children).some((marker) => sentByChild(request, marker)),
      )
      .flatMap(({ toolResultTexts }) => toolResultTexts),
  };
}

/**
 * Installs the agents of `options`, makes its starts one after another in one
 * main Pi, and returns what each start showed, by its name.
 */
async function runRealStarts(
  options: RealStartsOptions,
): Promise<Readonly<Record<string, RealStartObservation>>> {
  const starts = Object.entries(options.starts);
  const script = new Map([
    ...providerScript([]),
    ...starts.flatMap(([, { calls = [], children }], index) => [
      [startMarker(index), calls] as const,
      ...Object.entries(children),
    ]),
  ]);
  return withMainRun(options, options.agents, script, async (run) => {
    await promptMain(run, MAIN_CONTROL_PROMPT, READY_TIMEOUT_MS);
    await settleMainPi(run);
    const observed: Record<string, RealStartObservation> = {};
    for (const [index, [name, start]] of starts.entries()) {
      observed[name] = await makeStart(run, start, index);
    }

    return observed;
  });
}

/** `runRealStarts`, and the names by which a test writes its starts and reads their children. */
export const realStarts = {
  run: runRealStarts,
  provider: PROVIDER,
  secondProvider: SECOND_PROVIDER,
  taskMarker,
  taskText,
  forkMarker,
} as const;

// The session file of each workflow child, by its agent, from the rows of
// the workflow call's live updates that name both. A failed workflow's result
// names no child, so its updates are the one source.
function workflowSessionFiles(records: readonly RpcRecord[]): Map<string, string> {
  const files = new Map<string, string>();
  for (const record of records) {
    const update = record as { readonly partialResult?: { readonly details?: unknown } };
    const details = update.partialResult?.details as
      { readonly workflowChildren?: { readonly children?: unknown } } | undefined;
    const rows = record.type === "tool_execution_update" ? details?.workflowChildren?.children : [];
    for (const row of Array.isArray(rows) ? (rows as unknown[]) : []) {
      const agent = recordedAgent(row);
      const sessionFile = (row as { readonly sessionFile?: unknown }).sessionFile;
      if (agent !== undefined && typeof sessionFile === "string") {
        files.set(agent, sessionFile);
      }
    }
  }

  return files;
}

// The session file of each child of a background workflow, by its agent,
// from the steps of the run's status once its state ended. The workflow's
// call ends before its children start, so its updates name none.
async function backgroundWorkflowSessionFiles(
  records: readonly RpcRecord[],
): Promise<Map<string, string>> {
  const launched = records.find(
    (record) => record.type === "tool_execution_end" && record.toolName === "subagent_workflow",
  );
  const details = (launched?.result as { readonly details?: Record<string, unknown> } | undefined)
    ?.details;
  const asyncDir = details?.asyncDir;
  assert.ok(typeof asyncDir === "string", "the background workflow's result names its run");
  const status = await endedRunStatus(asyncDir, "the background workflow ended");
  const files = new Map<string, string>();
  for (const step of Array.isArray(status.steps) ? (status.steps as unknown[]) : []) {
    const agent = recordedAgent(step);
    const sessionFile = (step as { readonly sessionFile?: unknown }).sessionFile;
    if (agent !== undefined && typeof sessionFile === "string") {
      files.set(agent, sessionFile);
    }
  }

  return files;
}

// Has the main Pi's model run one workflow of the shape `shape` with a task
// for each of `launches`, and returns what the workflow reports of each
// child, in launch order, once the main Pi settled, after asserting that each
// child was offered and answered each of its calls. A background workflow
// reports its children in its run's status, which the run reads once the
// workflow ended.
async function launchWorkflow(
  run: MainRun,
  launches: readonly ChildLaunch[],
  shape: RealWorkflowShape,
): Promise<DetachedChildObservation[]> {
  const from = await promptMain(run, WORKFLOW_PROMPT, CHILD_TIMEOUT_MS);
  const files =
    shape === "background"
      ? await backgroundWorkflowSessionFiles(run.pi.recordsSince(from))
      : workflowSessionFiles(run.pi.recordsSince(from));
  await settleMainPi(run, NOTICE_QUIET_MS);
  const children: DetachedChildObservation[] = [];
  for (const { agent, calls } of launches) {
    assertCallsAnswered(run, agent, calls);
    const sessionFile = files.get(agent);
    children.push({
      agent: sessionFile === undefined ? undefined : agent,
      mode: "foreground",
      state: undefined,
      pid: undefined,
      sessionId: sessionFile === undefined ? undefined : await sessionIdOf(sessionFile),
      ...(sessionFile === undefined ? {} : { sessionFile }),
    });
  }

  return children;
}

/**
 * Installs the agents of `options`, runs a bash call in the main session,
 * then has the main Pi run one workflow of pi-subagents of the shape `shape`
 * with a task for each agent, and returns what pi-subagents and the hooks
 * recorded. A `chain` turns pi-subagents' workflow scripts off, and a
 * `background` workflow is waited for until its run's status ends.
 */
export async function runRealSubagentWorkflow(
  options: RealChildOptions,
  shape: RealWorkflowShape,
): Promise<RealChildObservation> {
  const launches = childLaunches(options.agents);
  const fixture: RealChildOptions =
    shape === "chain" ? { ...options, workflowScripts: false } : options;
  return withMainRun(fixture, options.agents, providerScript(launches, shape), async (run) => {
    await promptMain(run, MAIN_CONTROL_PROMPT, READY_TIMEOUT_MS);
    await settleMainPi(run);
    const children = await launchWorkflow(run, launches, shape);
    return { ...(await observeMain(run)), children };
  });
}

// D-RG6-02: whether `record` starts pi-subagents' completion notice in the main Pi.
function isNoticeStart(record: RpcRecord): boolean {
  const message = record.message as { readonly customType?: unknown } | undefined;
  return record.type === "message_start" && message?.customType === SUBAGENT_NOTICE_CUSTOM_TYPE;
}

// The contents of the custom messages of `customType` that `records` end, in order.
function customContents(records: readonly RpcRecord[], customType: string): string[] {
  return records.flatMap((record) => {
    const message = record.message as
      { readonly customType?: unknown; readonly content?: unknown } | undefined;
    return record.type === "message_end" &&
      message?.customType === customType &&
      typeof message.content === "string"
      ? [message.content]
      : [];
  });
}

// The run ids that the completion notices of `records` name, in order.
function noticeRunIds(records: readonly RpcRecord[]): string[] {
  return records.filter(isNoticeStart).flatMap((record) => {
    const details = (record.message as { readonly details?: { readonly runs?: unknown } }).details;
    const runs = Array.isArray(details?.runs) ? (details.runs as unknown[]) : [];
    return runs.flatMap((run) => {
      const runId = (run as { readonly runId?: unknown }).runId;
      return typeof runId === "string" ? [runId] : [];
    });
  });
}

/**
 * Installs the fork skills of `options`, has the user type `options.typed`
 * in the main Pi, and waits for pi-subagents' completion notice and for the
 * main Pi's run that it starts to settle. Returns the hook runs, the
 * project's files, the fork result messages, and the notices, after
 * asserting that each fork's child sent the provider the results of all its
 * tool calls.
 */
export async function runRealFork(options: RealForkOptions): Promise<RealForkObservation> {
  const script = new Map(options.forkSkills.map(({ name, calls }) => [forkMarker(name), calls]));
  return withMainRun(options, [], script, async (run) => {
    const from = run.pi.recordCount();
    await expectSuccess(run.pi, { type: "prompt", message: options.typed });
    const notice = await run.pi.waitForRecord(from, isNoticeStart, CHILD_TIMEOUT_MS);
    const noticeAt = run.pi.recordsSince(from).indexOf(notice) + from;
    await run.pi.waitForRecord(
      noticeAt,
      (record) => record.type === "agent_settled",
      CHILD_TIMEOUT_MS,
    );
    const forkTasks: string[] = [];
    for (const { name, calls } of options.forkSkills) {
      const requests = run.provider.requests.filter(({ marker }) => marker === forkMarker(name));
      forkTasks.push(
        requests[0]?.userTexts.filter((text) => MARKER_PATTERN.test(text)).at(-1) ?? "",
      );
      assert.ok(
        requests.some(({ toolResults }) => toolResults === calls.length),
        `the child of the fork ${name} sent the results of its ${calls.length} tool calls`,
      );
    }

    const records = run.pi.recordsSince(from);
    return {
      ...(await observeMain(run)),
      forkMessages: customContents(records, "claude-fork-result"),
      notices: customContents(records, SUBAGENT_NOTICE_CUSTOM_TYPE),
      noticeRunIds: noticeRunIds(records),
      providerRequests: run.provider.requests.map(({ marker, model }) => ({
        requester: marker !== undefined && script.has(marker) ? "fork child" : "main pi",
        model,
      })),
      forkTasks,
    };
  });
}

// The runner: builds each session of a generation through pi-subagents'
// launch module and session factory, as its background runner builds a
// child, prompts the sessions at once, round after round, disposes them, and
// starts the next generation. It prints one JSON line with its pid and each
// session's agent and id.
const CONCURRENT_RUNNER = `
const config = JSON.parse(process.env.PG3_CONCURRENT_CONFIG);
const { buildInProcessChildLaunch } = await import(config.launchModule);
const { createDefaultChildSessionFactory } = await import(config.sessionModule);
const factory = createDefaultChildSessionFactory();
const generations = [];
try {
  for (const generation of config.generations) {
    const sessions = await Promise.all(generation.map(async (child, childIndex) => {
      const built = buildInProcessChildLaunch({
        host: "runner", cwd: config.cwd, childAgentName: child.agent, childIndex,
        sessionEnabled: false, inheritProjectContext: false, inheritGlobalContext: false,
        inheritSkills: false, requiredExtensions: [], systemPrompt: child.body,
        systemPromptMode: child.mode,
        ...(child.forkCacheKey === undefined ? {} : { forkCacheKey: child.forkCacheKey }),
      });
      return { child, session: await factory.create(built.session) };
    }));
    for (let round = 0; round < config.rounds; round += 1) {
      await Promise.all(sessions.map(({ child, session }) => session.prompt(child.task)));
    }
    generations.push(sessions.map(({ child, session }) => ({
      agent: child.agent, sessionId: session.sessionId,
      ...(session.sessionFile === undefined ? {} : { sessionFile: session.sessionFile }),
      pid: process.pid,
    })));
    await Promise.all(sessions.map(({ session }) => session.dispose()));
  }
} finally {
  await factory.dispose();
}
process.stdout.write(JSON.stringify({ generations }) + "\\n");
`;

function isSessionObservation(value: unknown): value is ConcurrentSessionObservation {
  return (
    typeof value === "object" &&
    value !== null &&
    "agent" in value &&
    typeof value.agent === "string" &&
    "sessionId" in value &&
    typeof value.sessionId === "string" &&
    (!("sessionFile" in value) || typeof value.sessionFile === "string") &&
    "pid" in value &&
    typeof value.pid === "number"
  );
}

// Runs the concurrent runner in the fixture and returns the sessions it reported.
async function runConcurrentRunner(
  run: MainRun,
  options: ConcurrentChildrenOptions,
): Promise<readonly (readonly ConcurrentSessionObservation[])[]> {
  const shared = path.join(run.subagents.root, "src", "runs", "shared");
  const config = {
    launchModule: path.join(shared, "child-launch.js"),
    sessionModule: path.join(shared, "child-session.js"),
    cwd: run.fixture.sandbox.cwd,
    rounds: options.rounds,
    generations: options.generations.map((generation) =>
      generation.map(({ calls: _calls, ...child }) => ({
        ...child,
        task: `${taskMarker(child.agent)}: run the tools.`,
      })),
    ),
  };
  const runner = spawn(process.execPath, ["--input-type=module", "-e", CONCURRENT_RUNNER], {
    cwd: run.fixture.sandbox.cwd,
    detached: true,
    env: {
      ...rpcChildEnvironment(run.fixture.sandbox, run.fixture.git, {
        TMPDIR: run.fixture.temporaryDirectory,
        PI_SUBAGENT_CHILD: "1",
      }),
      PG3_CONCURRENT_CONFIG: JSON.stringify(config),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  runner.stdout.setEncoding("utf8").on("data", (text: string) => (stdout += text));
  runner.stderr.setEncoding("utf8").on("data", (text: string) => (stderr += text));
  const exit = once(runner, "exit") as Promise<[number | null, NodeJS.Signals | null]>;
  let ended: [number | null, NodeJS.Signals | null];
  try {
    ended = await within(exit, CHILD_TIMEOUT_MS, "the concurrent runner");
  } catch (error: unknown) {
    // Without a pid the spawn failed, and a negative zero would signal this process's own group.
    if (runner.pid !== undefined) {
      kill(-runner.pid);
      await exit.catch(() => undefined);
    }

    throw new Error(`the concurrent runner did not end: ${stderr}`, { cause: error });
  }

  assert.deepStrictEqual(ended, [0, null], `the concurrent runner failed: ${stderr}`);
  const [line = "{}"] = stdout.trim().split("\n").slice(-1);
  const reported = (JSON.parse(line) as { readonly generations?: unknown }).generations;
  assert.ok(
    Array.isArray(reported) &&
      reported.every(
        (generation) => Array.isArray(generation) && generation.every(isSessionObservation),
      ),
    `the concurrent runner reported no sessions: ${line}`,
  );
  return reported;
}

/**
 * Runs a bash call in the main session, then starts the concurrent runner
 * with the generations of `options`, and returns what the runner and the
 * hooks recorded.
 */
export async function runConcurrentRealSubagentChildren(
  options: ConcurrentChildrenOptions,
): Promise<ConcurrentChildrenObservation> {
  const launches = options.generations.flat();
  return withMainRun(options, [], providerScript(launches), async (run) => {
    await promptMain(run, MAIN_CONTROL_PROMPT, READY_TIMEOUT_MS);
    await settleMainPi(run);
    const generations = await runConcurrentRunner(run, options);
    return { ...(await observeMain(run)), generations };
  });
}

// The tool calls a table cell names, by the name a step uses for each.
const SERVER_TOOL_CALL: ScriptedToolCall = {
  tool: MCP_SERVER_TOOL,
  arguments: { tool: STUB_TOOL, args: { text: "pg3" } },
};
const NAMED_CALLS: Readonly<Record<string, ScriptedToolCall>> = {
  bash: { tool: "bash", arguments: { command: "echo from-child" } },
  "failing read": { tool: "read", arguments: { path: "missing.txt" } },
  "stub mcp tool": { tool: MCP_TOOL, arguments: { text: "pg3" } },
  "stub mcp server tool": SERVER_TOOL_CALL,
  "unoffered stub mcp server tool": { ...SERVER_TOOL_CALL, unoffered: true },
  "stub tool through mcp": { ...SERVER_TOOL_CALL, tool: "mcp" },
};

// A `write <file>` call writes the line `from-child` to the project file `file`.
const WRITE_CALL_PREFIX = "write ";

function namedCall(name: string): ScriptedToolCall {
  if (name.startsWith(WRITE_CALL_PREFIX)) {
    const file = name.slice(WRITE_CALL_PREFIX.length);
    return { tool: "write", arguments: { path: file, content: "from-child\n" } };
  }

  const call = NAMED_CALLS[name];
  if (call === undefined) {
    throw new Error(
      `no tool call is named ${name}; expected write <file> or ${Object.keys(NAMED_CALLS).join(", ")}`,
    );
  }

  return call;
}

function namedCalls(cell: string): ScriptedToolCall[] {
  return cell.split(",").map((name) => namedCall(name.trim()));
}

// The optional column of an agents table that denies the agent tools.
const DISALLOWED_TOOLS_COLUMN = "disallowed tools";

// The optional column of an agents table that types a skill to launch the child.
const LAUNCHING_SKILL_COLUMN = "launching skill limits";

// The rows of a table as records of its columns, throwing when the header is
// not `columns` in that order.
function tableRecords(
  rows: readonly (readonly string[])[],
  columns: readonly string[],
): Readonly<Record<string, string>>[] {
  const [header = [], ...body] = rows;
  assert.deepStrictEqual(header, columns, "the table's columns");
  assert.notStrictEqual(body.length, 0, "the table names no row");
  return body.map((row) =>
    Object.fromEntries(columns.map((column, index) => [column, row[index] ?? ""])),
  );
}

/**
 * Reads an agents table with the columns `name`, `background`, `tools`, an
 * optional `disallowed tools`, an optional `body`, `tool calls`, and an
 * optional `final model call`, in that order. Any other header throws. An
 * empty `background`, `tools`, or `disallowed tools` cell leaves that line out
 * of the agent's frontmatter. A `disallowed tools` cell is the agent's
 * `disallowedTools`. A `body` cell is the agent's whole body, so an empty cell
 * gives an agent with an empty body. A
 * table without the `body` column gives every agent the body "Run the tools
 * the task names.". `tool calls` names the calls the agent's child makes, from
 * `bash`, `failing read`, `stub mcp tool`, `stub mcp server tool`,
 * `stub tool through mcp`, and `write <file>`, separated by commas. A `final model call` cell is `answers`, the default, or `fails`,
 * which answers the child's model call after its tool calls with an HTTP 400
 * error. An optional last column, `launching skill limits`, gives the
 * `disallowed-tools` of a skill that the user types to launch the child; an
 * empty cell launches it with a plain prompt.
 */
export function parseRealChildAgents(rows: readonly (readonly string[])[]): RealChildAgent[] {
  const header = rows[0] ?? [];
  const withDisallowed = header.includes(DISALLOWED_TOOLS_COLUMN);
  const withBody = header.includes("body");
  const withFinal = header.includes("final model call");
  const withSkill = header.includes(LAUNCHING_SKILL_COLUMN);
  const columns = [
    "name",
    "background",
    "tools",
    ...(withDisallowed ? [DISALLOWED_TOOLS_COLUMN] : []),
    ...(withBody ? ["body"] : []),
    "tool calls",
    ...(withFinal ? ["final model call"] : []),
    ...(withSkill ? [LAUNCHING_SKILL_COLUMN] : []),
  ];
  return tableRecords(rows, columns).map((row) => ({
    name: row.name ?? "",
    frontmatter: [
      ...frontmatterLine("background", row.background),
      ...frontmatterLine("tools", row.tools),
      ...frontmatterLine("disallowedTools", row[DISALLOWED_TOOLS_COLUMN]),
    ],
    body: withBody ? (row.body ?? "") : "Run the tools the task names.",
    calls: namedCalls(row["tool calls"] ?? ""),
    ...(finalCallFails(row["final model call"] ?? "answers") ? { finalCallFails: true } : {}),
    ...launchingSkill(row[LAUNCHING_SKILL_COLUMN] ?? ""),
  }));
}

// The frontmatter line of `key`, or none for an empty or absent cell.
function frontmatterLine(key: string, cell = ""): (readonly [string, string])[] {
  return cell === "" ? [] : [[key, cell]];
}

function launchingSkill(cell: string): { readonly launchingSkillLimits?: string } {
  return cell === "" ? {} : { launchingSkillLimits: cell };
}

// Whether a `final model call` cell makes the call fail.
function finalCallFails(cell: string): boolean {
  if (cell !== "answers" && cell !== "fails") {
    throw new Error(`a final model call is answers or fails, not ${cell}`);
  }

  return cell === "fails";
}

/**
 * Reads a child sessions table with the columns `agent`, `mode` (`append` or
 * `replace`), `body`, an optional `fork cache key`, and `tool calls`, in that
 * order, the calls named as `parseRealChildAgents` names them. Any other
 * header throws. A `fork cache key` cell launches the session as
 * pi-subagents launches a forked child, and an empty cell launches it
 * unforked.
 */
export function parseConcurrentLaunches(
  rows: readonly (readonly string[])[],
): ConcurrentChildLaunch[] {
  const withForkKey = rows[0]?.includes("fork cache key") === true;
  const columns = withForkKey
    ? ["agent", "mode", "body", "fork cache key", "tool calls"]
    : ["agent", "mode", "body", "tool calls"];
  return tableRecords(rows, columns).map((row) => {
    const mode = row.mode;
    if (mode !== "append" && mode !== "replace") {
      throw new Error(`a child session's mode is append or replace, not ${String(mode)}`);
    }

    const forkCacheKey = row["fork cache key"] ?? "";
    return {
      agent: row.agent ?? "",
      mode,
      body: row.body ?? "",
      ...(forkCacheKey === "" ? {} : { forkCacheKey }),
      calls: namedCalls(row["tool calls"] ?? ""),
    };
  });
}

/**
 * Reads a hooks table, header included, for the `extraHooks` of one run,
 * throwing on a header that does not start with the columns of the fixture's
 * own hooks or on a row that `parseRecordingHooks` refuses.
 */
export function parseExtraHooks(
  rows: readonly (readonly string[])[],
): readonly (readonly string[])[] {
  const [header = []] = rows;
  assert.deepStrictEqual(header.slice(0, HOOKS[0].length), HOOKS[0], "the hooks table's columns");
  parseRecordingHooks(rows);
  return rows;
}

// The fixture's own hooks, then the rows of `extra`, in the columns of
// `extra`; the own hooks leave each further column empty.
function hooksTable(extra: readonly (readonly string[])[]): readonly (readonly string[])[] {
  const [header = HOOKS[0], ...body] = extra;
  const padding = header.slice(HOOKS[0].length).map(() => "");
  return [header, ...HOOKS.slice(1).map((row) => [...row, ...padding]), ...body];
}
