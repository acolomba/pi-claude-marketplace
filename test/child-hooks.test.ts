import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { mock } from "strong-mock";

import childHooks from "../extensions/pi-claude-marketplace/child-hooks.ts";
import {
  agentModelsOffered,
  offerAgentModels,
  offerAgentStarts,
} from "../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { publishChildHooks } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

import { captureDebugLog } from "./platform/debug-log-capture.ts";

import type { ExtensionAPI } from "../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AgentModelsPi } from "../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import type { AttachChildHooks } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

/** A slot in which an open session offers `attach`. */
function slotWith(attach: AttachChildHooks): object {
  const slot = {};
  publishChildHooks(
    { attach, reports: { expected: () => false, of: () => undefined }, isOpen: () => true },
    slot,
  );
  return slot;
}

/** The Pi API of a child on which the entry itself may register nothing. */
function childPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** The Pi API of a child whose registration of a model goes to `register`. */
function modelPi(register: (id: string) => void): ExtensionAPI {
  const pi: AgentModelsPi = {
    on: () => () => undefined,
    registerVirtualModel: ({ id }) => {
      register(id);
    },
  };
  return pi as ExtensionAPI;
}

test("D-FCH-02: the entry hands the child's Pi API to the main session's factory and waits for it", async () => {
  // arrange
  const pi = childPi();
  const asked: unknown[] = [];
  const slot = slotWith(async (childApi, asker) => {
    await setImmediate();
    asked.push(childApi === pi, asker);
  });

  // act
  await childHooks(pi, slot, {});

  // assert
  assert.deepStrictEqual(asked, [true, "child"]);
});

for (const { label, attach } of [
  {
    label: "throws",
    attach: () => {
      throw new Error("no bridge");
    },
  },
  { label: "rejects", attach: () => Promise.reject(new Error("no bridge")) },
] satisfies ReadonlyArray<{ label: string; attach: AttachChildHooks }>) {
  test(`FCH-07: the entry ends quietly when the factory ${label}`, async () => {
    // arrange
    const pi = childPi();
    const slot = slotWith(attach);

    // act
    const settled = await Promise.allSettled([childHooks(pi, slot, {})]);

    // assert
    assert.deepStrictEqual(settled, [{ status: "fulfilled", value: undefined }]);
  });
}

test("FCH-07: the entry ends quietly when no session offers its hooks", async () => {
  // arrange
  const pi = childPi();

  // act
  const settled = await Promise.allSettled([childHooks(pi, {}, {})]);

  // assert
  assert.deepStrictEqual(settled, [{ status: "fulfilled", value: undefined }]);
});

test("D-FCH-02: the entry asks for no hooks in a pi-subagents background child", async () => {
  // arrange
  const pi = modelPi(() => undefined);
  const asked: string[] = [];
  const slot = slotWith((_childApi, asker) => {
    asked.push(asker);
    return Promise.resolve();
  });

  // act
  await childHooks(pi, slot, { PI_SUBAGENT_CHILD: "1" });

  // assert
  assert.deepStrictEqual(asked, []);
});

for (const { label, env, order } of [
  {
    label: "in Pi's own process, around the hooks",
    env: {},
    order: ["models", "starts", "hooks", "last"],
  },
  { label: "in the background", env: { PI_SUBAGENT_CHILD: "1" }, order: ["models"] },
]) {
  test(`D-CPL4-09: the entry registers the models of agents, and in Pi's own process their starts, on a child ${label}`, async () => {
    // arrange
    const pi = childPi();
    const log: string[] = [];
    const slot = slotWith(() => {
      log.push("hooks");
      return Promise.resolve();
    });
    offerAgentModels(
      (childApi) => {
        assert.strictEqual(childApi, pi);
        log.push("models");
      },
      [],
      slot,
    );
    offerAgentStarts((childApi) => {
      assert.strictEqual(childApi, pi);
      log.push("starts");
      return () => log.push("last");
    }, slot);

    // act
    await childHooks(pi, slot, env);

    // assert
    assert.deepStrictEqual(log, order);
  });
}

test("D-CPL4-09: with an empty slot, a background child registers the models that its process inherits", async () => {
  // arrange
  const registered: string[] = [];
  const pi = modelPi((id) => registered.push(id));
  const slot = {};
  const env = {
    PI_SUBAGENT_CHILD: "1",
    PI_CLAUDE_MARKETPLACE_AGENT_MODELS: '{"ids":["claude-opus-5-5-or-nearest"]}',
  };

  // act
  await childHooks(pi, slot, env);

  // assert
  assert.deepStrictEqual(registered, [
    "opus",
    "sonnet",
    "haiku",
    "fable",
    "best",
    "opusplan",
    "claude-opus-5-5-or-nearest",
  ]);
  assert.strictEqual(agentModelsOffered(slot), true);
});

test("T-04-16: a background child starts when Pi refuses the models, with one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = modelPi(() => {
    throw new Error("no registry");
  });

  // act
  const settled = await Promise.allSettled([childHooks(pi, {}, { PI_SUBAGENT_CHILD: "1" })]);

  // assert
  assert.deepStrictEqual(settled, [{ status: "fulfilled", value: undefined }]);
  assert.deepStrictEqual(logged, [
    "[models] a child starts without the models of agents: no registry",
  ]);
});

test("D-CPL4-09: with an empty slot, a child in Pi's own process registers no model", async () => {
  // arrange
  const registered: string[] = [];
  const pi = modelPi((id) => registered.push(id));

  // act
  await childHooks(pi, {}, {});

  // assert
  assert.deepStrictEqual(registered, []);
});

test("T-04-16: the entry goes on to the hooks when the models cannot be registered", async () => {
  // arrange
  const pi = childPi();
  const asked: string[] = [];
  const slot = slotWith((_childApi, asker) => {
    asked.push(asker);
    return Promise.resolve();
  });
  offerAgentModels(
    () => {
      throw new Error("no registry");
    },
    [],
    slot,
  );

  // act
  const settled = await Promise.allSettled([childHooks(pi, slot, {})]);

  // assert
  assert.deepStrictEqual(settled, [{ status: "fulfilled", value: undefined }]);
  assert.deepStrictEqual(asked, ["child"]);
});
