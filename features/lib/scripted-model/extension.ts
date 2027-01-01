/**
 * @fileoverview The scripted model: a Pi extension that registers Pi's faux
 * provider and answers each model call with the next step of the scenario's
 * script (D-CF1-17, HAR-02).
 *
 * A profile Pi loads this file with `--extension`. Each call reads the script
 * from the harness directory of `$HOME`, takes the step whose index is the
 * line count of the call log, and appends the call to the log whole: the
 * system prompt, the tools, the thinking level, and every message. An armed
 * hook model counts its own calls in a separate log. The model keeps no count in
 * memory, so a child agent's Pi, which shares the sandbox home, plays the
 * same script. A call past the end of the script is logged with
 * `overflow: true` and fails. Calls in one Pi reserve their steps synchronously.
 * Different Pi processes must still take turns when sharing a script.
 *
 * An error step ends its call with stop reason `error` and the step's message,
 * which the faux core streams as an error event (D-BG-06). A profile Pi turns
 * auto retry off, so one error step is one call. Pi reads some messages as a
 * context overflow (such as one that starts `prompt is too long`) or as
 * retryable, and starts its own recovery for them, which makes more calls; a
 * seed uses a message that is neither, such as `Authentication failed (401)`.
 * A reply step with stop reason `length` ends its call with that stop reason.
 *
 * A reply or a tool step with context tokens reports them as the usage of its
 * own call (D-BG-07, HKRL-03). The faux core replaces the usage of every
 * scripted message with its own estimate, so the player carries the value on
 * the message it returns, a plain field the faux core's copies keep, and the
 * provider's stream wraps the faux stream: it removes the field from every
 * event, and on the `done` event it sets the usage to that many input tokens.
 * The value rides on the call's own message, so no state outlives the call
 * and a child agent's Pi cannot inherit it. Pi compacts on its own, with
 * reason `threshold`, when the context tokens of a call exceed the context
 * window minus `reserveTokens`:
 * 128000 - 16384 = 111616 for `faux-1`. After a reply, Pi compacts when the
 * run ends; after a tool call, between that turn and the next model call of
 * the run. Pi reads input above the context window as an overflow instead.
 *
 * The faux models cannot reason, so Pi holds their thinking level at `off`.
 * When the harness directory holds the reasoning-model file at registration,
 * the provider registers each model as one that reasons, so a scenario can
 * set a thinking level (D-PG6-24).
 *
 * When the harness directory holds the extra-models file at registration, a
 * JSON array of models, the provider registers `faux-1` first and then each
 * listed model, so a scenario can switch the model to a named one (HEVT-01).
 * A listed model is an id, which takes the fields of `faux-1`; an id with
 * a prompt cache lifetime in seconds for each retention and its prices in US
 * dollars per million tokens, so a scenario can show the cost fields of a
 * switch (D-RG3-03); or an id with Pi's thinking level map, so a scenario can
 * use a model that lacks a level (D-RG5-02). `faux-1` keeps no prompt cache
 * and a zero cost.
 *
 * When the harness directory holds the second-provider file at registration,
 * the extension also registers a provider of the named name that offers the
 * named models. A provider with a key plays the same script, so a scenario can
 * show which provider gets a call (D-CPL4-02). A provider without a key is
 * registered with the name of a variable that the sandbox never sets. Pi then
 * lists its models in the registry and counts it as a provider without a key
 * (D-RG7-03), and no request reaches it.
 */

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { setImmediate, setTimeout as delay } from "node:timers/promises";

import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";
import {
  fauxAssistantMessage,
  createFauxCore,
  fauxText,
  fauxToolCall,
} from "@earendil-works/pi-ai/providers/faux";
import { Type } from "typebox";
import { Compile } from "typebox/compile";

import { harnessDirectory, waitForLogLines } from "../turn-records.ts";

import {
  HOOK_EVENTS,
  HOOK_SIGNALS,
  nextModelStep,
  recordAgentEvent,
  reserveChild,
} from "./script.ts";

import type { ModelCall, ScriptStep } from "./script.ts";
import type {
  AssistantMessage,
  AssistantMessageEvent,
  AssistantMessageEventStream,
  Message,
  Tool,
  Usage,
} from "@earendil-works/pi-ai";
import type {
  FauxModelDefinition,
  FauxResponseFactory,
} from "@earendil-works/pi-ai/providers/faux";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// The text of a system message's content: a string, or text parts. Pi lays
// out its system messages itself, so content of any other shape fails the
// call loudly rather than log a prompt with a part missing.
function textOf(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    throw new TypeError(
      `scripted model: unreadable system message content ${JSON.stringify(content)}`,
    );
  }

  return content
    .map((part: unknown) => {
      if (
        typeof part !== "object" ||
        part === null ||
        !("text" in part) ||
        typeof part.text !== "string"
      ) {
        throw new TypeError(
          `scripted model: unreadable system message part ${JSON.stringify(part)}`,
        );
      }

      return part.text;
    })
    .join("");
}

// Pi carries the system prompt in system messages: the leading one holds the
// base prompt and its named sections, and a later one adds instructions or
// replaces or removes a section by name. The logged prompt replays them in
// order: every instruction text, then each section that is still present, in
// the order Pi set them, each part separated by a blank line. A section that
// is neither text nor removed fails the call, as above.
function systemPromptOf(messages: readonly Message[]): string {
  const systemMessages = messages.filter((message) => message.role === "system");
  if (systemMessages.length === 0) {
    return "";
  }

  const instructions: string[] = [];
  const sections = new Map<string, string>();
  for (const [index, message] of systemMessages.entries()) {
    const text = textOf(message.content);
    if (index === 0 || text !== "") {
      instructions.push(text);
    }

    const declared: [string, unknown][] = Object.entries(message.sections ?? {});
    for (const [name, section] of declared) {
      if (section === null) {
        sections.delete(name);
      } else if (typeof section === "string") {
        sections.set(name, section);
      } else {
        throw new TypeError(`scripted model: unreadable system prompt section ${name}`);
      }
    }
  }

  return [...instructions, ...sections.values()].join("\n\n");
}

function toolsOf(messages: readonly Message[]): ModelCall["tools"] {
  const tools = new Map<string, Tool>();
  for (const message of messages) {
    if (message.role !== "system") {
      continue;
    }

    for (const tool of message.toolsAdded ?? []) {
      tools.set(tool.name, tool);
    }

    for (const removed of message.toolsRemoved ?? []) {
      tools.delete(removed.name);
    }
  }

  return [...tools.values()].map(({ name, description, parameters }) => ({
    name,
    description,
    parameters,
  }));
}

// The field that carries a reply or tool step's context tokens from the
// player to the provider's stream, on the message of that call only.
const CONTEXT_TOKENS_FIELD = "scriptedContextTokens";

function withContextTokens(message: AssistantMessage, tokens: number): AssistantMessage {
  const carried: AssistantMessage & Record<typeof CONTEXT_TOKENS_FIELD, number> = {
    ...message,
    [CONTEXT_TOKENS_FIELD]: tokens,
  };
  return carried;
}

// The message without the carrier field, and the context tokens it carried.
function takeContextTokens(message: AssistantMessage): [AssistantMessage, number | undefined] {
  if (!(CONTEXT_TOKENS_FIELD in message)) {
    return [message, undefined];
  }

  const { [CONTEXT_TOKENS_FIELD]: tokens, ...rest } = message;
  return [rest, typeof tokens === "number" ? tokens : undefined];
}

function contextUsage(tokens: number): Usage {
  return {
    input: tokens,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens: tokens,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  };
}

// The final message as Pi receives it: without the carrier, and with the
// usage of the context tokens it carried.
function settledMessage(message: AssistantMessage): AssistantMessage {
  const [rest, tokens] = takeContextTokens(message);
  return tokens === undefined ? rest : { ...rest, usage: contextUsage(tokens) };
}

function forwardedEvent(event: AssistantMessageEvent): AssistantMessageEvent {
  if (event.type === "done") {
    return { ...event, message: settledMessage(event.message) };
  }

  if (event.type === "error") {
    return { ...event, error: takeContextTokens(event.error)[0] };
  }

  return { ...event, partial: takeContextTokens(event.partial)[0] };
}

async function forwardEvents(
  inner: AssistantMessageEventStream,
  outer: AssistantMessageEventStream,
): Promise<void> {
  for await (const event of inner) {
    outer.push(forwardedEvent(event));
  }

  outer.end(settledMessage(await inner.result()));
}

// The faux stream of one call, with the usage its step reports. A
// failure while forwarding ends the call in an error that names its cause,
// so the turn fails with it and Node reports no unhandled rejection.
function withContextUsage(inner: AssistantMessageEventStream): AssistantMessageEventStream {
  const outer = createAssistantMessageEventStream();
  forwardEvents(inner, outer).catch((error: unknown) => {
    const message = fauxAssistantMessage([], {
      stopReason: "error",
      errorMessage: `scripted model: forwarding the faux stream failed: ${String(error)}`,
    });
    outer.push({ type: "error", reason: "error", error: message });
    outer.end(message);
  });
  return outer;
}

/** The file whose presence makes the scripted model's models reason (D-PG6-24). */
export function reasoningModelPath(harness: string): string {
  return path.join(harness, "reasoning-model");
}

/** The file that lists the ids of the models registered after `faux-1` (HEVT-01). */
export function extraModelsPath(harness: string): string {
  return path.join(harness, "extra-models.json");
}

const EXTRA_MODELS_SCHEMA = Type.Array(
  Type.Union([
    Type.String(),
    Type.Object(
      {
        id: Type.String(),
        promptCache: Type.Object(
          { short: Type.Number(), long: Type.Number() },
          { additionalProperties: false },
        ),
        cost: Type.Object(
          {
            input: Type.Number(),
            output: Type.Number(),
            cacheRead: Type.Number(),
            cacheWrite: Type.Number(),
          },
          { additionalProperties: false },
        ),
      },
      { additionalProperties: false },
    ),
    Type.Object(
      {
        id: Type.String(),
        thinkingLevelMap: Type.Record(Type.String(), Type.Union([Type.String(), Type.Null()])),
      },
      { additionalProperties: false },
    ),
  ]),
);

const EXTRA_MODELS_VALIDATOR = Compile(EXTRA_MODELS_SCHEMA);

/** The file that names a second provider and the models it offers (D-RG7-03, D-CPL4-02). */
export function secondProviderPath(harness: string): string {
  return path.join(harness, "second-provider.json");
}

const SECOND_PROVIDER_SCHEMA = Type.Object(
  { provider: Type.String(), hasKey: Type.Boolean(), models: Type.Array(Type.String()) },
  { additionalProperties: false },
);

const SECOND_PROVIDER_VALIDATOR = Compile(SECOND_PROVIDER_SCHEMA);

/** A second provider, whether it has a key, and the ids of the models it offers. */
export type SecondProvider = Type.Static<typeof SECOND_PROVIDER_SCHEMA>;

// Pi reads `${NAME}` in a provider's key as the variable NAME, and a variable
// that is not set leaves the provider without a key. No scenario sets it.
const UNSET_KEY_VARIABLE = "PI_CLAUDE_MARKETPLACE_SCENARIO_UNSET_KEY";

// The second provider that the harness names, or none.
function secondProvider(harness: string): SecondProvider | undefined {
  const file = secondProviderPath(harness);
  if (!existsSync(file)) {
    return undefined;
  }

  const second: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!SECOND_PROVIDER_VALIDATOR.Check(second)) {
    throw new TypeError(`scripted model: ${file} does not name a provider and its models`);
  }

  return second;
}

/**
 * A model the scripted model registers after `faux-1`: its id, its id with
 * its prompt cache lifetimes in seconds and its prices in US dollars per
 * million tokens (HEVT-01, D-RG3-03), or its id with Pi's thinking level map,
 * where `null` marks a level the model lacks (D-RG5-02).
 */
export type ScriptedExtraModel = Type.Static<typeof EXTRA_MODELS_SCHEMA>[number];

type PricedModel = Extract<ScriptedExtraModel, { readonly promptCache: unknown }>;

type PromptCache = PricedModel["promptCache"];

type ThinkingLevelMap = Extract<
  ScriptedExtraModel,
  { readonly thinkingLevelMap: unknown }
>["thinkingLevelMap"];

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

function fauxModel(
  id: string,
  name: string,
  cost: FauxModelDefinition["cost"] = ZERO_COST,
): FauxModelDefinition {
  return {
    id,
    name,
    reasoning: false,
    input: ["text", "image"],
    cost,
    contextWindow: 128000,
    maxTokens: 16384,
  };
}

function extraFauxModel(model: ScriptedExtraModel): FauxModelDefinition {
  if (typeof model === "string") {
    return fauxModel(model, model);
  }

  return "cost" in model
    ? fauxModel(model.id, model.id, model.cost)
    : fauxModel(model.id, model.id);
}

interface FauxModels {
  readonly definitions: readonly FauxModelDefinition[];
  readonly promptCaches: ReadonlyMap<string, PromptCache>;
  readonly thinkingLevelMaps: ReadonlyMap<string, ThinkingLevelMap>;
}

// The faux models: `faux-1` alone, or `faux-1` and the listed models, with
// the prompt cache of each listed model that declares one.
function fauxModels(harness: string): FauxModels | undefined {
  const file = extraModelsPath(harness);
  if (!existsSync(file)) {
    return undefined;
  }

  const models: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!EXTRA_MODELS_VALIDATOR.Check(models)) {
    throw new TypeError(`scripted model: ${file} is not a JSON array of extra models`);
  }

  return {
    definitions: [fauxModel("faux-1", "Faux Model"), ...models.map(extraFauxModel)],
    promptCaches: new Map(
      models.flatMap((model) =>
        typeof model !== "string" && "promptCache" in model
          ? [[model.id, model.promptCache] as const]
          : [],
      ),
    ),
    thinkingLevelMaps: new Map(
      models.flatMap((model) =>
        typeof model !== "string" && "thinkingLevelMap" in model
          ? [[model.id, model.thinkingLevelMap] as const]
          : [],
      ),
    ),
  };
}

function record(harness: string, model: string, event: string): void {
  appendFileSync(path.join(harness, HOOK_EVENTS), `${JSON.stringify([event, model])}\n`);
}

// A checkpoint lets already admitted players enter before the scenario counts
// them. A held provider ignores abort until its release or the cleanup signal.
async function holdReply(harness: string, model: string): Promise<void> {
  const probe = `check:${model}`;
  async function instruction(allowCheck: boolean): Promise<boolean> {
    const logs = await waitForLogLines(
      harness,
      new Map(),
      (lines) => {
        return (
          lines
            .get(HOOK_SIGNALS)
            ?.some((key) => key === model || key === "*" || (allowCheck && key === probe)) ?? false
        );
      },
      `no release for ${model}`,
      15_000,
    );
    return logs.get(HOOK_SIGNALS)?.includes(probe) === true;
  }

  if (await instruction(true)) {
    await setImmediate();
    record(harness, model, "check");
    await instruction(false);
  }
}

function reserveModel(harness: string, call: Omit<ModelCall, "index" | "overflow">) {
  const { file, script, index } = nextModelStep(harness, call.model, call.tools.length > 0);
  const step = script[index];
  appendFileSync(file, `${JSON.stringify({ ...call, index, overflow: step === undefined })}\n`);
  return step;
}

async function playNextStep(
  harness: string,
  messages: readonly Message[],
  thinkingLevel: string,
  model: string,
  signal?: AbortSignal,
): Promise<AssistantMessage> {
  const call = {
    systemPrompt: systemPromptOf(messages),
    tools: toolsOf(messages),
    thinkingLevel,
    model,
    messages: [...messages],
  };
  const child = reserveChild(harness, call);
  const step = child === undefined ? reserveModel(harness, call) : child.step;
  const held = step && "hold" in step && step.hold;
  if (!held && !child) {
    return answer(step, signal);
  }

  const key = child ? `agent:${child.tag}` : model;
  record(harness, key, "start");
  try {
    if (held) {
      await holdReply(harness, key);
    }

    return await answer(step, signal);
  } finally {
    record(harness, key, "return");
  }
}

async function answer(
  step: ScriptStep | undefined,
  signal?: AbortSignal,
): Promise<AssistantMessage> {
  if (step === undefined) {
    throw new Error("scripted model: call has no step");
  }

  if ("delayMs" in step) {
    await delay(step.delayMs, undefined, { signal });
  }

  if ("error" in step) {
    return fauxAssistantMessage([], { stopReason: "error", errorMessage: step.error });
  }

  if ("reply" in step) {
    const message = fauxAssistantMessage([fauxText(step.reply)], {
      stopReason: step.stopReason ?? "stop",
    });
    return step.contextTokens === undefined
      ? message
      : withContextTokens(message, step.contextTokens);
  }

  // The script validator admits only JSON values, so the arguments are a JSON object.
  const calls = [step, ...(step.parallel ?? [])].map((call) =>
    fauxToolCall(call.tool, call.arguments as Parameters<typeof fauxToolCall>[1]),
  );
  const toolMessage = fauxAssistantMessage(calls, {
    stopReason: "toolUse",
  });
  return step.contextTokens === undefined
    ? toolMessage
    : withContextTokens(toolMessage, step.contextTokens);
}

export default function scriptedModel(pi: Pick<ExtensionAPI, "events" | "registerProvider">): void {
  const harness = harnessDirectory(process.env.HOME ?? "");
  pi.events.on("pi-subagents:runtime-agent-register:v1", (payload) => {
    recordAgentEvent(harness, "register", payload);
  });
  for (const event of ["request", "started", "update", "response", "cancel"]) {
    pi.events.on(`prompt-template:subagent:${event}`, (payload) => {
      recordAgentEvent(harness, event, payload);
    });
  }

  const models = fauxModels(harness);
  const faux = createFauxCore(models === undefined ? {} : { models: [...models.definitions] });
  // Pi passes no reasoning option for the thinking level `off`. The call log
  // names the model that Pi called (FMRUN-05).
  const player: FauxResponseFactory = (context, options, _state, model) => {
    return playNextStep(
      harness,
      context.messages,
      options?.reasoning ?? "off",
      `${model.provider}/${model.id}`,
      options?.signal,
    );
  };

  const reasoning = existsSync(reasoningModelPath(harness));
  const streamSimple: Parameters<ExtensionAPI["registerProvider"]>[1]["streamSimple"] = (
    model,
    context,
    options,
  ) => {
    // The faux core shifts the response now and invokes the player later.
    faux.appendResponses([player]);
    return withContextUsage(faux.streamSimple(model, context, options));
  };

  // A new session keeps the selected model only when Pi already counts its
  // provider as configured. A provider registered with a literal key counts
  // at once; one whose key only resolves at request time counts only after an
  // availability pass that runs in the background, so a prompt right after a
  // new session could find no model. The key reaches no service.
  pi.registerProvider(faux.provider, {
    baseUrl: "http://localhost:0",
    apiKey: "scripted-model",
    api: faux.api,
    streamSimple,
    models: faux.models.map((model) => {
      const promptCache = models?.promptCaches.get(model.id);
      const thinkingLevelMap = models?.thinkingLevelMaps.get(model.id);
      return {
        id: model.id,
        name: model.name,
        input: model.input,
        reasoning: reasoning || model.reasoning,
        cost: model.cost,
        contextWindow: model.contextWindow,
        maxTokens: model.maxTokens,
        ...(promptCache === undefined ? {} : { promptCache }),
        ...(thinkingLevelMap === undefined ? {} : { thinkingLevelMap }),
      };
    }),
  });
  const second = secondProvider(harness);
  if (second !== undefined) {
    pi.registerProvider(second.provider, {
      baseUrl: "http://localhost:0",
      apiKey: second.hasKey ? "scripted-model" : `\${${UNSET_KEY_VARIABLE}}`,
      api: faux.api,
      streamSimple,
      models: second.models.map((id) => ({
        id,
        name: id,
        input: ["text", "image"],
        reasoning,
        cost: ZERO_COST,
        contextWindow: 128000,
        maxTokens: 16384,
      })),
    });
  }
}
