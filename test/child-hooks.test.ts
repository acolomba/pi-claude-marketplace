import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { mock } from "strong-mock";

import childHooks from "../extensions/pi-claude-marketplace/child-hooks.ts";
import { publishChildHooks } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

import type { ExtensionAPI } from "../extensions/pi-claude-marketplace/platform/pi-api.ts";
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

test("D-FCH-02: the entry reads no slot in a pi-subagents background child", async () => {
  // arrange
  const pi = childPi();
  const reads: PropertyKey[] = [];
  const slot = new Proxy(
    {},
    {
      get: (_target, key) => {
        reads.push(key);
        return undefined;
      },
    },
  );

  // act
  await childHooks(pi, slot, { PI_SUBAGENT_CHILD: "1" });

  // assert
  assert.deepStrictEqual(reads, []);
});
