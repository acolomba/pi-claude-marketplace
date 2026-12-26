/**
 * @fileoverview A Pi extension that stands in for pi-subagents' two launch
 * sides, so a scenario can hold a background run open with no real child
 * (D-RG6-02).
 *
 * It answers a runtime agent registration whose `result` is still unset, as
 * pi-subagents' registration listener does, with a registration whose
 * `dispose` does nothing. It answers each `spawn` request after the emit
 * returns, as pi-subagents' async handler does, with a launch of the run
 * `stand-in-run-1`, and records the launch's agent, extension bindings, task,
 * and the model that the agent's registered definition names (D-RG7-06) in its
 * log. It never reports the run's end, so the run stays open. It answers
 * each structured delegation request with `started` during the emit, as
 * pi-subagents' bridge does before its first `await`, and after the emit
 * returns with a completed text response. It answers nothing else.
 */

import { appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The absolute path of the extension that stands in for pi-subagents' launches. */
export const SUBAGENT_LAUNCH_STAND_IN_EXTENSION = fileURLToPath(import.meta.url);

/** The log of the stand-in: one line per background launch, with its agent, bindings, task, and model. */
export const SUBAGENT_LAUNCH_STAND_IN_LOG = "subagent-launch-stand-in.jsonl";

// The text of every delegation the stand-in answers.
const STAND_IN_ANSWER = "Stand-in answer.";

const ASYNC_ID = "stand-in-run-1";

const REGISTER_CHANNEL = "pi-subagents:runtime-agent-register:v1";
const RPC_REQUEST_CHANNEL = "subagents:rpc:v1:request";
const RPC_REPLY_PREFIX = "subagents:rpc:v1:reply:";
const DELEGATION_REQUEST_CHANNEL = "prompt-template:subagent:request";
const DELEGATION_STARTED_CHANNEL = "prompt-template:subagent:started";
const DELEGATION_RESPONSE_CHANNEL = "prompt-template:subagent:response";

// A payload of the bus as an object, or undefined for any other value.
function payloadObject(data: unknown): Record<string, unknown> | undefined {
  return typeof data === "object" && data !== null ? (data as Record<string, unknown>) : undefined;
}

// Records one background launch in the harness directory of the sandbox,
// with the model of the agent's definition when it names one.
function recordLaunch(params: Readonly<Record<string, unknown>>, model: unknown): void {
  const file = path.join(harnessDirectory(process.env.HOME ?? ""), SUBAGENT_LAUNCH_STAND_IN_LOG);
  const record = {
    agent: params.agent,
    extensionBindings: params.extensionBindings,
    task: params.task,
    ...(typeof model === "string" ? { model } : {}),
  };
  appendFileSync(file, `${JSON.stringify(record)}\n`);
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function subagentLaunchStandIn(pi: ExtensionAPI): void {
  // The model of each registered definition, by the agent's name.
  const models = new Map<unknown, unknown>();
  pi.events.on(REGISTER_CHANNEL, (data) => {
    const request = payloadObject(data);
    if (request !== undefined && request.result === undefined) {
      models.set(request.name, payloadObject(request.definition)?.model);
      request.result = { ok: true, registration: { dispose: () => undefined } };
    }
  });

  pi.events.on(RPC_REQUEST_CHANNEL, (data) => {
    const request = payloadObject(data);
    const params = payloadObject(request?.params);
    if (request?.method !== "spawn" || params === undefined) {
      return;
    }

    const { requestId } = request;
    recordLaunch(params, models.get(params.agent));
    setImmediate(() => {
      pi.events.emit(`${RPC_REPLY_PREFIX}${String(requestId)}`, {
        version: 1,
        requestId,
        method: "spawn",
        success: true,
        data: { text: `Async: ${ASYNC_ID}`, details: { asyncId: ASYNC_ID } },
      });
    });
  });

  pi.events.on(DELEGATION_REQUEST_CHANNEL, (data) => {
    const request = payloadObject(data);
    if (request === undefined) {
      return;
    }

    const { requestId, ownerRunId, nodeId } = request;
    pi.events.emit(DELEGATION_STARTED_CHANNEL, { requestId, ownerRunId, nodeId });
    setImmediate(() => {
      pi.events.emit(DELEGATION_RESPONSE_CHANNEL, {
        requestId,
        ownerRunId,
        nodeId,
        status: "completed",
        result: { kind: "text", text: STAND_IN_ANSWER },
      });
    });
  });
}
