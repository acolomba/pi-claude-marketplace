/**
 * @fileoverview The files the scripted model shares with the steps: the
 * script a scenario arms, and the call log the model appends to (D-CF1-17).
 *
 * Both live in the harness directory of the sandbox home, so a Pi of a child
 * agent, which shares that home, reads the same script and the same log, and
 * the `Before()` that empties the sandbox resets them. The script is one JSON
 * array of steps. The call log holds one JSON line per model call; its line
 * count is the index of the next step. Explicit hook models share a separate
 * log and each advances only by its own calls.
 * A call past the end of the script is logged with `overflow: true`.
 *
 * A step is a reply, a tool call, or an error that ends the call with stop
 * reason `error` and the message the scenario chooses. A reply may end with
 * stop reason `length` instead of `stop` (D-BG-06). A reply or a tool call
 * may report the context tokens of its own call, so Pi starts its own
 * compaction (D-BG-07, HKRL-03).
 */

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { Type } from "typebox";
import { Compile } from "typebox/compile";

import { readTextIfPresent } from "../turn-records.ts";
import { projectToolResult, projectUserText } from "../upstream/index.ts";

/**
 * One step of a model script: a reply text, which may end with stop reason
 * `length`; a batch of tool calls; or an error message that ends the call with stop
 * reason `error` (D-BG-06). A reply or a tool call may report the context
 * tokens of its call (D-BG-07, HKRL-03).
 */
export type ScriptStep =
  | {
      readonly reply: string;
      readonly hold?: boolean;
      readonly stopReason?: "length";
      readonly delayMs?: number;
      readonly contextTokens?: number;
    }
  | {
      readonly tool: string;
      readonly hold?: boolean;
      readonly arguments: Readonly<Record<string, unknown>>;
      readonly parallel?: ReadonlyArray<{
        tool: string;
        arguments: Readonly<Record<string, unknown>>;
      }>;
      readonly contextTokens?: number;
    }
  | { readonly error: string; readonly delayMs?: number };

const SCRIPT_FILE = "model-script.json";
const CALLS_FILE = "model-calls.jsonl";
const HOOK_SCRIPT_FILE = "hook-model-script.json";
const HOOK_CALLS_FILE = "hook-model-calls.jsonl";

/** The held replies and the scenario's instructions share the sandbox logs. */
export const HOOK_EVENTS = "hook-events.jsonl";
export const HOOK_SIGNALS = "hook-signals.jsonl";

// A stalled reply must still finish within the harness's turn deadline.
const MAX_DELAY_MS = 15_000;
const DELAY = Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_DELAY_MS }));

const SCRIPT_VALIDATOR = Compile(
  Type.Array(
    Type.Union([
      Type.Object(
        {
          reply: Type.String(),
          hold: Type.Optional(Type.Boolean()),
          delayMs: DELAY,
          stopReason: Type.Optional(Type.Literal("length")),
          contextTokens: Type.Optional(Type.Integer({ minimum: 1 })),
        },
        { additionalProperties: false },
      ),
      Type.Object(
        {
          tool: Type.String(),
          hold: Type.Optional(Type.Boolean()),
          arguments: Type.Record(Type.String(), Type.Unknown()),
          parallel: Type.Optional(
            Type.Array(
              Type.Object(
                {
                  tool: Type.String(),
                  arguments: Type.Record(Type.String(), Type.Unknown()),
                },
                { additionalProperties: false },
              ),
            ),
          ),
          contextTokens: Type.Optional(Type.Integer({ minimum: 1 })),
        },
        { additionalProperties: false },
      ),
      Type.Object({ error: Type.String(), delayMs: DELAY }, { additionalProperties: false }),
    ]),
  ),
);

const CALL_SCHEMA = Type.Object({
  index: Type.Integer(),
  overflow: Type.Boolean(),
  systemPrompt: Type.String(),
  tools: Type.Array(
    Type.Object({ name: Type.String(), description: Type.String(), parameters: Type.Unknown() }),
  ),
  thinkingLevel: Type.String(),
  // The `provider/id` of the model that Pi called.
  model: Type.String(),
  messages: Type.Array(Type.Unknown()),
});

const CALL_VALIDATOR = Compile(CALL_SCHEMA);

/** One model call as the scripted model logged it, whole. */
export type ModelCall = Type.Static<typeof CALL_SCHEMA>;

const SCRIPT_COLUMNS: ReadonlySet<string> = new Set([
  "reply",
  "tool",
  "arguments",
  "error",
  "stop reason",
  "context tokens",
  "delay ms",
]);

// The columns that each name a kind of step; a row sets exactly one.
const STEP_KINDS = ["reply", "tool", "error"] as const;

// The columns that only a reply row may set.
const REPLY_ONLY_COLUMNS: readonly string[] = ["stop reason"];

// The columns that a reply or a tool row may set, and only an error row refuses.
const RESPONSE_ONLY_COLUMNS: readonly string[] = ["context tokens"];

type Cell = (column: string) => string;

// The path of the script file in the harness directory `harness`.
function modelScriptPath(harness: string): string {
  return path.join(harness, SCRIPT_FILE);
}

/** Returns the path of the call log in the harness directory `harness`. */
function modelCallsPath(harness: string, hook = false): string {
  return path.join(harness, hook ? HOOK_CALLS_FILE : CALLS_FILE);
}

function checkScriptHeader(header: readonly string[]): void {
  const unknown = header.filter((column) => !SCRIPT_COLUMNS.has(column));
  if (unknown.length > 0) {
    throw new Error(`unknown model script column: ${unknown.join(", ")}`);
  }

  if (!header.includes("reply")) {
    throw new Error("the model script has no reply column");
  }

  if (header.includes("tool") !== header.includes("arguments")) {
    throw new Error("the model script needs the tool and arguments columns together");
  }
}

function parseArguments(text: string, row: number): Readonly<Record<string, unknown>> {
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`model script row ${row}: the arguments are not a JSON object`);
  }

  // The checks above prove a plain JSON object.
  return parsed as Readonly<Record<string, unknown>>;
}

function replyStopReason(text: string, row: number): { stopReason?: "length" } {
  if (text === "") {
    return {};
  }

  if (text !== "length") {
    throw new Error(`model script row ${row}: the stop reason ${text} is not length`);
  }

  return { stopReason: text };
}

function stepContextTokens(text: string, row: number): { contextTokens?: number } {
  if (text === "") {
    return {};
  }

  const tokens = Number(text);
  if (!/^[1-9]\d*$/.test(text) || !Number.isSafeInteger(tokens)) {
    throw new Error(
      `model script row ${row}: the context tokens ${text} are not a positive integer`,
    );
  }

  return { contextTokens: tokens };
}

function stepDelay(cell: Cell, row: number): { delayMs?: number } {
  const text = cell("delay ms");
  if (text === "") {
    return {};
  }

  if (!/^[1-9]\d*$/u.test(text) || Number(text) > MAX_DELAY_MS) {
    throw new Error(`model script row ${row} needs a delay of 1 to ${MAX_DELAY_MS} ms`);
  }

  return { delayMs: Number(text) };
}

function replyStep(cell: Cell, row: number): ScriptStep {
  return {
    reply: cell("reply"),
    ...stepDelay(cell, row),
    ...replyStopReason(cell("stop reason"), row),
    ...stepContextTokens(cell("context tokens"), row),
  };
}

function toolStep(cell: Cell, row: number): ScriptStep {
  const argumentsText = cell("arguments");
  if (argumentsText === "") {
    throw new Error(`model script row ${row} needs arguments for its tool`);
  }

  return {
    tool: cell("tool"),
    arguments: parseArguments(argumentsText, row),
    ...stepContextTokens(cell("context tokens"), row),
  };
}

// Refuses a column set on a row of a kind that does not take it.
function checkRowColumns(cell: Cell, kind: (typeof STEP_KINDS)[number], row: number): void {
  if (kind !== "tool" && cell("arguments") !== "") {
    throw new Error(`model script row ${row} has arguments but no tool`);
  }

  const misplaced = [
    ...(kind === "tool" ? ["delay ms"] : []),
    ...(kind === "reply" ? [] : REPLY_ONLY_COLUMNS),
    ...(kind === "error" ? RESPONSE_ONLY_COLUMNS : []),
  ].filter((column) => cell(column) !== "");
  if (misplaced.length > 0) {
    throw new Error(
      `model script row ${row} sets ${misplaced.join(", ")}, which a ${kind} row does not take`,
    );
  }
}

function parseScriptRow(
  header: readonly string[],
  cells: readonly string[],
  row: number,
): ScriptStep {
  if (cells.length !== header.length) {
    throw new Error(`model script row ${row} has ${cells.length} cells, not ${header.length}`);
  }

  const cell: Cell = (column) => cells[header.indexOf(column)] ?? "";
  const kinds = STEP_KINDS.filter((kind) => cell(kind) !== "");
  const [kind] = kinds;
  if (kind === undefined || kinds.length > 1) {
    throw new Error(`model script row ${row} needs exactly one of a reply, a tool, or an error`);
  }

  checkRowColumns(cell, kind, row);
  switch (kind) {
    case "reply":
      return replyStep(cell, row);
    case "tool":
      return toolStep(cell, row);
    case "error":
      return { error: cell("error"), ...stepDelay(cell, row) };
  }
}

/**
 * Reads a model script from the raw rows of a table, header first. Each row
 * is a reply, a tool call with its arguments as a JSON object, or an error.
 * Throws on a missing or unknown column, on a row that sets none or more than
 * one of them, and on a column set on a row of a kind that does not take it.
 */
export function parseScriptTable(rows: readonly (readonly string[])[]): ScriptStep[] {
  const [header, ...body] = rows;
  if (header === undefined) {
    throw new Error("the model script table has no header");
  }

  checkScriptHeader(header);
  return body.map((cells, index) => parseScriptRow(header, cells, index + 1));
}

/** Writes `steps` as the script in the harness directory `harness`. */
export async function writeModelScript(
  harness: string,
  steps: readonly ScriptStep[],
): Promise<void> {
  await writeFile(modelScriptPath(harness), `${JSON.stringify(steps, null, 2)}\n`);
}

/**
 * Returns the script in the harness directory `harness`, or no steps when no
 * script is armed. Throws when the file is not a valid script.
 */
export async function readModelScript(harness: string): Promise<ScriptStep[]> {
  const text = await readTextIfPresent(modelScriptPath(harness));
  return text === undefined ? [] : checkedScript(JSON.parse(text));
}

function checkedScript(parsed: unknown): ScriptStep[] {
  if (!SCRIPT_VALIDATOR.Check(parsed)) {
    throw new Error(`invalid model script: ${JSON.stringify(SCRIPT_VALIDATOR.Errors(parsed))}`);
  }

  return parsed;
}

function checkCall(record: unknown): ModelCall {
  if (!CALL_VALIDATOR.Check(record)) {
    throw new Error(`invalid model call record: ${JSON.stringify(CALL_VALIDATOR.Errors(record))}`);
  }

  return record;
}

/**
 * Returns every call in the call log of the harness directory `harness`, in
 * call order, or none when the model has not been called. Throws on a line
 * that is not a valid call record.
 */
export async function readModelCalls(harness: string): Promise<ModelCall[]> {
  const text = await readTextIfPresent(modelCallsPath(harness));
  return checkedCalls(text);
}

function checkedCalls(text: string | undefined): ModelCall[] {
  const lines = (text ?? "").split("\n").filter((line) => line !== "");
  return lines.map((line): ModelCall => checkCall(JSON.parse(line)));
}

function hookScripts(harness: string, name = HOOK_SCRIPT_FILE): Map<string, ScriptStep[]> {
  const file = path.join(harness, name);
  if (!existsSync(file)) {
    return new Map();
  }

  const scripts: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (typeof scripts !== "object" || scripts === null || Array.isArray(scripts)) {
    throw new Error("expected hook scripts keyed by provider/model");
  }

  return new Map(Object.entries(scripts).map(([model, steps]) => [model, checkedScript(steps)]));
}

async function armScript(
  harness: string,
  file: string,
  model: string,
  steps: readonly ScriptStep[],
): Promise<void> {
  const scripts = hookScripts(harness, file);
  if (scripts.has(model) || steps.length === 0) {
    throw new Error(`expected a nonempty script for a new faux model: ${model}`);
  }

  scripts.set(model, checkedScript(steps));
  await writeFile(path.join(harness, file), JSON.stringify(Object.fromEntries(scripts)));
}

const FAUX_MODEL = /^faux\/[a-zA-Z0-9._-]+$/u;

/** Arms one exact faux model without replacing the other models' scripts. */
export async function writeHookModelScript(
  harness: string,
  model: string,
  steps: readonly ScriptStep[],
): Promise<void> {
  if (!FAUX_MODEL.test(model)) {
    throw new Error("expected a faux model");
  }

  await armScript(harness, HOOK_SCRIPT_FILE, model, steps);
}

const AGENT_SCRIPTS = "agent-hook-scripts.json";
const AGENT_BUS = "agent-hook-bus.jsonl";
const AGENT_CALLS = "agent-hook-calls.jsonl";
const FIXTURE_KEY = /^[a-zA-Z0-9_-]{1,64}$/u;

/** A rule carries [[key]] so its generated name can follow it through later rounds. */
export async function writeAgentScript(
  harness: string,
  model: string,
  key: string,
  steps: readonly ScriptStep[],
): Promise<void> {
  if (!FAUX_MODEL.test(model) || !FIXTURE_KEY.test(key)) {
    throw new Error("expected a faux model and a fixture key");
  }

  await armScript(harness, AGENT_SCRIPTS, `${model}:${key}`, steps);
}

const BUS_RECORD = Compile(
  Type.Object({
    event: Type.String(),
    agent: Type.Optional(Type.String()),
    key: Type.Optional(Type.String()),
    requestId: Type.Optional(Type.String()),
    ownerRunId: Type.Optional(Type.String()),
    nodeId: Type.Optional(Type.String()),
    runId: Type.Optional(Type.String()),
    model: Type.Optional(Type.String()),
    status: Type.Optional(Type.String()),
    toolCount: Type.Optional(Type.Number()),
    usage: Type.Optional(Type.Record(Type.String(), Type.Number())),
    tools: Type.Optional(Type.Array(Type.String())),
    structured: Type.Optional(Type.Boolean()),
  }),
);

const CHILD_RECORD = Compile(
  Type.Object({
    model: Type.String(),
    tag: Type.String(),
    key: Type.String(),
    index: Type.Integer(),
    overflow: Type.Boolean(),
    tools: Type.Array(Type.String()),
    wrapped: Type.Boolean(),
    inspection: Type.Optional(Type.Array(Type.String())),
    fresh: Type.Optional(Type.Boolean()),
    messages: Type.Array(Type.Tuple([Type.String(), Type.String()])),
  }),
);

function records<T>(
  harness: string,
  name: string,
  validator: { Check: (value: unknown) => value is T },
  polling: boolean,
): T[] {
  const file = path.join(harness, name);
  if (!existsSync(file)) {
    return [];
  }

  // The writer can open a new file or start a row between polls. Only a
  // newline confirms the row is complete. Final reads still check the tail.
  const text = readFileSync(file, "utf8");
  const lines = polling ? text.split("\n").slice(0, -1) : text.trimEnd().split("\n");
  return lines.map((line) => {
    const value: unknown = JSON.parse(line);
    if (!validator.Check(value)) {
      throw new Error(`invalid record in ${name}`);
    }

    return value;
  });
}

/** Everything the observer and the child model have seen in this sandbox. */
export function readAgentActivity(
  harness: string,
  mode: "poll" | "final" = "final",
): {
  bus: Type.Static<ReturnType<typeof BUS_RECORD.Type>>[];
  calls: Type.Static<ReturnType<typeof CHILD_RECORD.Type>>[];
} {
  return {
    bus: records(harness, AGENT_BUS, BUS_RECORD, mode === "poll"),
    calls: records(harness, AGENT_CALLS, CHILD_RECORD, mode === "poll"),
  };
}

function fields(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function identity(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-zA-Z0-9_.:-]{1,128}$/u.test(value) ? value : undefined;
}

const USAGE_FIELDS = new Set([
  "input",
  "output",
  "cacheRead",
  "cacheWrite",
  "cost",
  "turns",
  "toolCalls",
  "durationMs",
]);

// Take a snapshot of numeric counters. A peer update may also carry raw output.
function usageOf(value: unknown) {
  return Object.fromEntries(
    Object.entries(fields(value)).filter(
      ([name, count]) => USAGE_FIELDS.has(name) && Number.isFinite(count),
    ),
  );
}

/** Observes a delegation without answering it or keeping its raw result or task. */
export function recordAgentEvent(harness: string, event: string, payload: unknown): void {
  if (!existsSync(path.join(harness, AGENT_SCRIPTS))) {
    return;
  }

  const data = fields(payload);
  const tools = fields(data.definition).tools;
  const key =
    typeof data.task === "string"
      ? /\[\[([a-zA-Z0-9_-]{1,64})\]\]/u.exec(data.task)?.[1]
      : undefined;
  const record = {
    event,
    agent: identity(data.name ?? data.agent),
    key,
    requestId: identity(data.requestId),
    ownerRunId: identity(data.ownerRunId),
    nodeId: identity(data.nodeId),
    runId: identity(data.runId),
    model: typeof data.model === "string" && FAUX_MODEL.test(data.model) ? data.model : undefined,
    status: identity(data.status),
    toolCount: typeof data.toolCount === "number" ? data.toolCount : undefined,
    usage: data.usage === undefined ? undefined : usageOf(data.usage),
    tools: Array.isArray(tools) ? tools.map((tool) => identity(tool) ?? "invalid") : undefined,
    structured: event === "request" ? fields(data.result).kind === "structured" : undefined,
  };
  appendFileSync(path.join(harness, AGENT_BUS), `${JSON.stringify(record)}\n`);
}

function wrappedResult(parameters: unknown): boolean {
  const schema = fields(parameters);
  const value = fields(fields(schema.properties).value);
  return (
    schema.type === "object" &&
    Array.isArray(schema.required) &&
    schema.required.includes("value") &&
    value.type === "object" &&
    Array.isArray(value.required) &&
    value.required.includes("ok") &&
    fields(fields(value.properties).ok).type === "boolean"
  );
}

/** Reserves a child's answer synchronously before any other player can run. */
export function reserveChild(
  harness: string,
  call: Omit<ModelCall, "index" | "overflow">,
): { step: ScriptStep | undefined; tag: string } | undefined {
  if (!existsSync(path.join(harness, AGENT_SCRIPTS))) {
    return undefined;
  }

  const result = call.tools.find((tool) => tool.name === "structured_output");
  const tagged = call.systemPrompt
    .split("\n\n")
    .filter((section) => section.startsWith("<active_agent"));
  if (!result && tagged.length === 0) {
    return undefined;
  }

  const tag =
    tagged.length === 1
      ? /^<active_agent name="([a-zA-Z0-9_.:-]{1,128})"\/>$/u.exec(tagged[0] ?? "")?.[1]
      : undefined;
  const { bus, calls } = readAgentActivity(harness);
  const launch = bus.find(
    (entry) =>
      entry.event === "request" &&
      entry.agent === tag &&
      entry.structured &&
      entry.model === call.model,
  );
  const key = launch?.key;
  const wrapped = wrappedResult(result?.parameters);
  const registered = tag && bus.some((entry) => entry.event === "register" && entry.agent === tag);
  const script =
    registered && key && wrapped
      ? hookScripts(harness, AGENT_SCRIPTS).get(`${call.model}:${key}`)
      : undefined;
  const observedTag = tag ?? (tagged.length ? "invalid" : "missing");
  const index = calls.filter((entry) => entry.tag === observedTag).length;
  const step = script?.[index];
  const record = {
    model: call.model,
    tag: observedTag,
    key: key ?? "unarmed",
    index,
    overflow: step === undefined,
    tools: call.tools.map((tool) => tool.name),
    wrapped,
    ...(key === "isolation"
      ? {
          inspection: inspectionResults(call.messages),
          fresh:
            call.systemPrompt.includes(
              "Check the supplied rule for PreToolUse. No transcript file is available.",
            ) && !call.systemPrompt.toLowerCase().includes("parent only"),
        }
      : {}),
    messages: callMessageRows([{ ...call, index, overflow: step === undefined }]).map(
      ([, role, text]) => [role, role === "user" ? text : ""],
    ),
  };
  appendFileSync(path.join(harness, AGENT_CALLS), `${JSON.stringify(record)}\n`);
  return { step, tag: observedTag };
}

/** Returns all calls across the armed models, including overflows. */
export async function readHookModelCalls(harness: string): Promise<ModelCall[]> {
  return checkedCalls(await readTextIfPresent(modelCallsPath(harness, true)));
}

/** Selects the script and index for a synchronous read and append in the provider. */
export function nextModelStep(
  harness: string,
  model: string,
  hasTools = false,
): { file: string; script: ScriptStep[]; index: number } {
  // A session and its tool-free evaluator can share an armed child model.
  const session = hasTools && existsSync(path.join(harness, AGENT_SCRIPTS));
  const armed = session ? undefined : hookScripts(harness).get(model);
  const file = modelCallsPath(harness, armed !== undefined);
  const calls = existsSync(file) ? checkedCalls(readFileSync(file, "utf8")) : [];
  if (armed !== undefined) {
    return { file, script: armed, index: calls.filter((call) => call.model === model).length };
  }

  const source = modelScriptPath(harness);
  const script = existsSync(source) ? checkedScript(JSON.parse(readFileSync(source, "utf8"))) : [];
  return { file, script, index: calls.length };
}

/**
 * Returns the model calls among the log lines a turn kept, by log file name,
 * in call order. Throws on a line that is not a valid call record.
 */
export function modelCallsOf(logs: ReadonlyMap<string, readonly unknown[]>): ModelCall[] {
  return (logs.get(CALLS_FILE) ?? []).map((record) => checkCall(record));
}

/**
 * The call of `logs` numbered `number` from 1, as the calls step numbers
 * them. Throws when the turn has no such call.
 */
export function numberedModelCall(
  logs: ReadonlyMap<string, readonly unknown[]>,
  number: number,
): ModelCall {
  const call = modelCallsOf(logs).find(({ index }) => index + 1 === number);
  if (call === undefined) {
    throw new Error(`the last turn has no model call ${number}`);
  }

  return call;
}

// The parts of a logged message that the call rows read.
const MESSAGE_PART_SCHEMA = Type.Object({
  type: Type.String(),
  text: Type.Optional(Type.String()),
  thinking: Type.Optional(Type.String()),
  name: Type.Optional(Type.String()),
  arguments: Type.Optional(Type.Unknown()),
});

const MESSAGE_VALIDATOR = Compile(
  Type.Object({
    role: Type.String(),
    content: Type.Union([Type.String(), Type.Array(MESSAGE_PART_SCHEMA)]),
    toolName: Type.Optional(Type.String()),
    isError: Type.Optional(Type.Boolean()),
  }),
);

type MessagePart = Type.Static<typeof MESSAGE_PART_SCHEMA>;

// One line per part: text as it is, and a tool call, a thought, or an image
// in a short readable form.
function partText(part: MessagePart): string {
  switch (part.type) {
    case "text":
      return part.text ?? "";
    case "toolCall":
      return `tool call ${part.name ?? ""} ${JSON.stringify(part.arguments)}`;
    case "thinking":
      return `thinking ${part.thinking ?? ""}`;
    default:
      return part.type;
  }
}

function messageRow(message: unknown): [string, string] {
  if (!MESSAGE_VALIDATOR.Check(message)) {
    throw new Error(`invalid model message: ${JSON.stringify(MESSAGE_VALIDATOR.Errors(message))}`);
  }

  const text =
    typeof message.content === "string"
      ? message.content
      : message.content.map((part) => partText(part)).join("\n");
  if (message.role === "toolResult") {
    const failed = message.isError === true;
    const tool = message.toolName ?? "";
    return [
      "tool result",
      `${tool} ${failed ? "failed" : "returned"}: ${projectToolResult(tool, failed, text)}`,
    ];
  }

  return [message.role, message.role === "user" ? projectUserText(text) : text];
}

/**
 * Returns one `[call, role, text]` row for every message but the system
 * messages of every call in `calls`, in call order and message order. The
 * call is numbered from 1. A tool call and a tool result read as one line.
 */
export function callMessageRows(calls: readonly ModelCall[]): [string, string, string][] {
  return calls.flatMap((call) =>
    call.messages
      .filter((message) => !MESSAGE_VALIDATOR.Check(message) || message.role !== "system")
      .map((message): [string, string, string] => [String(call.index + 1), ...messageRow(message)]),
  );
}

// The isolation fixture recognizes only its own sentinel and Pi's missing-tool errors.
// Even an unexpected successful read must not copy its contents to the log.
function inspectionResults(messages: readonly unknown[]): string[] {
  const results: string[] = [];
  for (const message of messages) {
    if (!MESSAGE_VALIDATOR.Check(message) || message.role !== "toolResult") {
      continue;
    }

    const { content, toolName, isError } = message;
    const text = typeof content === "string" ? content : content.map(partText).join("\n");
    if (toolName === "read" && !isError && (text === "evidence" || text === "sibling")) {
      results.push(`read returned ${text}`);
    } else if (
      isError &&
      (toolName === "read" || toolName === "bash" || toolName === "subagent") &&
      text === `Tool ${toolName} not found`
    ) {
      results.push(`${toolName} unavailable`);
    } else {
      results.push("unexpected result");
    }
  }

  return results;
}
