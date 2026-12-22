import assert from "node:assert/strict";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { makeCtx, makeMockPi } from "../../platform/mock-pi.ts";

import type {
  AssistantMessage,
  ExtensionAPI,
  ExtensionContext,
  PiModel,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Call = Parameters<ExtensionContext["modelRegistry"]["streamSimple"]>;
type Report = Parameters<ExtensionAPI["appendUsage"]>[0];

/** One session's model snapshot, outstanding stream and reported usage. */
export function createPromptRegistry(
  model: PiModel,
  all: PiModel[] = [model],
  available: PiModel[] = all,
): {
  ctx: ExtensionContext;
  pi: ExtensionAPI;
  calls: Call[];
  answer: {
    resolve: (message: AssistantMessage) => void;
    reject: (error: Error) => void;
    promise: Promise<AssistantMessage>;
  };
  reports: Report[];
} {
  let resolve!: (message: AssistantMessage) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<AssistantMessage>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  const answer = { resolve, reject, promise };
  const calls: Call[] = [];
  const registry = {
    getAvailable: () => [...available],
    getAll: () => [...all],
    streamSimple(...args: Call) {
      calls.push(args);
      assert.strictEqual(calls.length, 1, "unexpected second request");
      return { result: () => answer.promise };
    },
  };
  const ctx: ExtensionContext = {
    ...makeCtx("/project").ctx,
    sessionManager: SessionManager.inMemory("/project", { id: "session" }),
    model,
    // Pi owns the private registry state. Only the snapshot and stream are available here.
    modelRegistry: registry as unknown as ExtensionContext["modelRegistry"],
  };

  const reports: Report[] = [];
  const pi: ExtensionAPI = {
    ...makeMockPi([]).pi,
    appendUsage: (report) => {
      reports.push(report);
    },
  };
  return { ctx, pi, calls, answer, reports };
}
