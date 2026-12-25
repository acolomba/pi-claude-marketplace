import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { mock } from "strong-mock";

import {
  attachChildHooks,
  offeredReports,
  publishChildHooks,
  withdrawChildHooks,
} from "../../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type {
  ChildHooksOffer,
  OfferedReport,
} from "../../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";
import type { TestContext } from "node:test";

// The name is the contract between two copies of this extension's modules.
const KEY = Symbol.for("pi-claude-marketplace.child-hooks.v1");

const DEBUG_VARIABLE = "PI_CLAUDE_MARKETPLACE_DEBUG";

/** An offer of a load of its own, whose session is open and whose reports are empty. */
function offerOf(members: Partial<ChildHooksOffer> = {}): ChildHooksOffer {
  return {
    attach: () => Promise.resolve(),
    reports: { expected: () => false, of: () => undefined },
    isOpen: () => true,
    ...members,
  };
}

/** What another load finds in the slot after `offer` was published there. */
function heldFor(offer: ChildHooksOffer): object {
  return { version: 1, ...offer };
}

function throwingSlot(): object {
  return Object.defineProperty({}, KEY, {
    get: () => {
      throw new Error("no read");
    },
  });
}

/** Turns the debug log on for a case and collects its lines. */
function debugLines(t: TestContext): string[] {
  const previous = process.env[DEBUG_VARIABLE];
  t.after(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(process.env, DEBUG_VARIABLE);
    } else {
      process.env[DEBUG_VARIABLE] = previous;
    }
  });
  process.env[DEBUG_VARIABLE] = "1";
  const lines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    lines.push(String(line));
  });
  return lines;
}

/** Values that no load of this version puts into the slot. */
const MALFORMED: ReadonlyArray<{ readonly label: string; readonly held: unknown }> = [
  { label: "a string", held: "hooks" },
  { label: "null", held: null },
  { label: "another version", held: { ...heldFor(offerOf()), version: 2 } },
  { label: "no factory", held: { ...heldFor(offerOf()), attach: undefined } },
  { label: "no session state", held: { ...heldFor(offerOf()), isOpen: true } },
  { label: "no reports", held: { ...heldFor(offerOf()), reports: null } },
  {
    label: "reports that cannot say whether one is expected",
    held: { ...heldFor(offerOf()), reports: { of: () => undefined } },
  },
  {
    label: "reports that cannot be read",
    held: { ...heldFor(offerOf()), reports: { expected: () => false } },
  },
];

describe("publishChildHooks", () => {
  test("D-FCH-02: an empty slot takes a frozen copy of the offer", () => {
    // arrange
    const slot = {};
    const offer = offerOf();

    // act
    const stands = publishChildHooks(offer, slot);

    // assert
    const held: unknown = Reflect.get(slot, KEY);
    assert.strictEqual(stands, true);
    assert.deepStrictEqual(held, heldFor(offer));
    assert.strictEqual(Object.isFrozen(held), true);
  });

  for (const { label, held } of MALFORMED) {
    test(`D-FCH-02: an offer replaces a malformed value (${label})`, () => {
      // arrange
      const slot = { [KEY]: held };
      const offer = offerOf();

      // act
      const stands = publishChildHooks(offer, slot);

      // assert
      assert.strictEqual(stands, true);
      assert.deepStrictEqual(Reflect.get(slot, KEY), heldFor(offer));
    });
  }

  test("FCH-05: an offer changes nothing while the session of another load is open", () => {
    // arrange
    const slot = {};
    const main = offerOf();
    publishChildHooks(main, slot);
    const held: unknown = Reflect.get(slot, KEY);

    // act
    const stands = publishChildHooks(offerOf(), slot);

    // assert
    assert.strictEqual(stands, false);
    assert.strictEqual(Reflect.get(slot, KEY), held);
  });

  test("FCH-05: a load renews its own offer while its session is open", () => {
    // arrange
    const slot = {};
    const first = offerOf();
    publishChildHooks(first, slot);
    const renewed = { ...first, reports: { expected: () => true, of: () => undefined } };

    // act
    const stands = publishChildHooks(renewed, slot);

    // assert
    assert.strictEqual(stands, true);
    assert.deepStrictEqual(Reflect.get(slot, KEY), heldFor(renewed));
  });

  for (const { label, isOpen } of [
    { label: "closed", isOpen: () => false },
    {
      label: "cannot be asked",
      isOpen: () => {
        throw new Error("the context is stale");
      },
    },
  ]) {
    test(`FCH-05: an offer gives way when its session ${label}`, () => {
      // arrange
      const slot = {};
      publishChildHooks(offerOf({ isOpen }), slot);
      const next = offerOf();

      // act
      const stands = publishChildHooks(next, slot);

      // assert
      assert.strictEqual(stands, true);
      assert.deepStrictEqual(Reflect.get(slot, KEY), heldFor(next));
    });
  }

  for (const { label, slot } of [
    { label: "is frozen", slot: Object.freeze({}) },
    { label: "cannot be read", slot: throwingSlot() },
    {
      label: "throws on a write",
      slot: Object.defineProperty({}, KEY, {
        get: () => undefined,
        set: () => {
          throw new Error("no write");
        },
      }),
    },
  ]) {
    test(`FCH-07: an offer does not stand in a slot that ${label}`, () => {
      // arrange
      const offer = offerOf();

      // act
      const stands = publishChildHooks(offer, slot);

      // assert
      assert.strictEqual(stands, false);
    });
  }
});

describe("withdrawChildHooks", () => {
  test("D-FCH-02: a load takes its own offer out of the slot", () => {
    // arrange
    const slot = {};
    const offer = offerOf();
    publishChildHooks(offer, slot);

    // act
    withdrawChildHooks(offer, slot);

    // assert
    assert.deepStrictEqual(Reflect.ownKeys(slot), []);
  });

  test("FCH-05: the shutdown of another load leaves the offer where it is", () => {
    // arrange
    const slot = {};
    publishChildHooks(offerOf(), slot);
    const held: unknown = Reflect.get(slot, KEY);

    // act
    withdrawChildHooks(offerOf(), slot);

    // assert
    assert.strictEqual(Reflect.get(slot, KEY), held);
  });

  test("FCH-07: an offer stays in a slot that cannot be written", () => {
    // arrange
    const slot = {};
    const offer = offerOf();
    publishChildHooks(offer, slot);
    Object.freeze(slot);

    // act
    withdrawChildHooks(offer, slot);

    // assert
    assert.deepStrictEqual(Reflect.get(slot, KEY), heldFor(offer));
  });
});

describe("attachChildHooks", () => {
  test("D-FCH-02: the factory gets the child's Pi API and the name of the asker", async () => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
    const slot = {};
    const asked: unknown[] = [];
    const attach: ChildHooksOffer["attach"] = async (childApi, asker) => {
      await Promise.resolve();
      asked.push(childApi === pi, asker);
    };

    publishChildHooks(offerOf({ attach }), slot);

    // act
    await attachChildHooks(pi, "fork", slot);

    // assert
    assert.deepStrictEqual(asked, [true, "fork"]);
  });

  test("FCH-07: an empty slot leaves no debug line", async (t) => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
    const lines = debugLines(t);

    // act
    const settled = await Promise.allSettled([attachChildHooks(pi, "child", {})]);

    // assert
    assert.deepStrictEqual(settled, [{ status: "fulfilled", value: undefined }]);
    assert.deepStrictEqual(lines, []);
  });

  for (const { label, slot, reason } of [
    ...MALFORMED.map(({ label: shape, held }) => ({
      label: `a malformed slot (${shape})`,
      slot: { [KEY]: held },
      reason: "the slot holds no offer of this version",
    })),
    { label: "a slot that cannot be read", slot: throwingSlot(), reason: "no read" },
    {
      label: "a factory that throws",
      slot: {
        [KEY]: heldFor(
          offerOf({
            attach: () => {
              throw new Error("no bridge");
            },
          }),
        ),
      },
      reason: "no bridge",
    },
    {
      label: "a factory that rejects",
      slot: {
        [KEY]: heldFor(offerOf({ attach: () => Promise.reject(new Error("no bridge")) })),
      },
      reason: "no bridge",
    },
  ]) {
    test(`FCH-07: ${label} leaves one debug line and no failure`, async (t) => {
      // arrange
      const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
      const lines = debugLines(t);

      // act
      const settled = await Promise.allSettled([attachChildHooks(pi, "child", slot)]);

      // assert
      assert.deepStrictEqual(settled, [{ status: "fulfilled", value: undefined }]);
      assert.deepStrictEqual(lines, [
        `[hooks] a child runs without its own plugin hooks: ${reason}`,
      ]);
    });
  }
});

describe("offeredReports", () => {
  test("D-FCH-02: each question goes to the offer that stands at that moment", () => {
    // arrange
    const slot = {};
    const reports = offeredReports(slot);
    const marks = { started: true, ended: false };
    const before = [reports.expected("child-1", "main-1"), reports.of("child-1")];
    publishChildHooks(
      offerOf({
        reports: {
          expected: (child, launcher) => child === "child-1" && launcher === "main-1",
          of: (key) =>
            key === "child-1" ? { sessionId: "child-1", marks, closed: true } : undefined,
        },
      }),
      slot,
    );

    // act
    const answers = {
      expected: reports.expected("child-1", "main-1"),
      stranger: reports.expected("child-1", "main-2"),
      report: reports.of("child-1"),
      unknown: reports.of("child-2"),
    };

    // assert
    assert.deepStrictEqual(before, [false, undefined]);
    assert.deepStrictEqual(answers, {
      expected: true,
      stranger: false,
      report: { sessionId: "child-1", marks: { started: true, ended: false }, closed: true },
      unknown: undefined,
    });
  });

  test("D-FCH-02: a report is a copy, so a later mark does not change it", () => {
    // arrange
    const slot = {};
    const marks = { started: true, ended: false };
    publishChildHooks(
      offerOf({
        reports: {
          expected: () => false,
          of: () => ({ sessionId: "child-1", marks, closed: false }),
        },
      }),
      slot,
    );
    const report = offeredReports(slot).of("child-1");

    // act
    marks.ended = true;

    // assert
    assert.deepStrictEqual(report, {
      sessionId: "child-1",
      marks: { started: true, ended: false },
      closed: false,
    } satisfies OfferedReport);
  });

  for (const { label, slot } of [
    ...MALFORMED.map(({ label: shape, held }) => ({
      label: `a malformed slot (${shape})`,
      slot: { [KEY]: held },
    })),
    {
      label: "an offer whose reports throw",
      slot: {
        [KEY]: heldFor(
          offerOf({
            reports: {
              expected: () => {
                throw new Error("no reports");
              },
              of: () => {
                throw new Error("no reports");
              },
            },
          }),
        ),
      },
    },
  ]) {
    test(`FCH-05: ${label} expects no report and knows none`, () => {
      // arrange
      const reports = offeredReports(slot);

      // act
      const answers = [reports.expected("child-1", "main-1"), reports.of("child-1")];

      // assert
      assert.deepStrictEqual(answers, [false, undefined]);
    });
  }
});
