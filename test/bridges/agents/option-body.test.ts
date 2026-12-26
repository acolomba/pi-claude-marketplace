import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";

import {
  nextOptionBody,
  stagedOptionBody,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/option-body.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { AgentOptionBody } from "../../../extensions/pi-claude-marketplace/bridges/agents/option-body.ts";
import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

const TEMPLATE = "\nFollow ${user_config.note}.\n";

/** The options of a plugin that declares `note`, with `note` saved. */
function noteOptions(note: string): ResolvedOptions {
  return resolveOptions(
    { note: { type: "string", title: "Note", description: "A note.", required: false } },
    { kind: "values", values: new Map([["note", note]]) },
  );
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** What a row stores after the text was written with `note`. */
function writtenWith(note: string): AgentOptionBody {
  return { template: TEMPLATE, writtenHash: sha256(`\nFollow ${note}.\n`) };
}

describe("stagedOptionBody", () => {
  for (const { title, note } of [
    { title: "a value", note: "core" },
    { title: "a value outside ASCII", note: "caf\u00E9 \u20AC" },
  ]) {
    test(`D-PO2-05: fills ${title} and stores the template and the hash of the filled text`, () => {
      // act
      const staged = stagedOptionBody(TEMPLATE, noteOptions(note));

      // assert
      assert.deepStrictEqual(staged, { body: `\nFollow ${note}.\n`, stored: writtenWith(note) });
    });
  }

  for (const { title, template, options } of [
    { title: "a text that names no option", template: "\nPlain.\n", options: noteOptions("core") },
    { title: "a plugin that declares no options", template: TEMPLATE, options: undefined },
  ]) {
    test(`D-PO2-05: gives ${title} back and stores nothing`, () => {
      // act
      const staged = stagedOptionBody(template, options);

      // assert
      assert.deepStrictEqual(staged, { body: template, stored: undefined });
    });
  }
});

describe("nextOptionBody", () => {
  test("D-PO2-05: writes the new value over a text that this extension wrote", () => {
    // act
    const next = nextOptionBody(writtenWith("core"), "\nFollow core.\n", noteOptions("blue"));

    // assert
    assert.deepStrictEqual(next, { body: "\nFollow blue.\n", stored: writtenWith("blue") });
  });

  test("D-PO2-05: gives the same stored part back when no value changed", () => {
    // arrange
    const stored = writtenWith("core");

    // act
    const next = nextOptionBody(stored, "\nFollow core.\n", noteOptions("core"));

    // assert
    assert.strictEqual(next?.body, "\nFollow core.\n");
    assert.strictEqual(next.stored, stored);
  });

  test("NFR-3: corrects the hash of a text that already holds the new value", () => {
    // act
    const next = nextOptionBody(writtenWith("core"), "\nFollow blue.\n", noteOptions("blue"));

    // assert
    assert.deepStrictEqual(next, { body: "\nFollow blue.\n", stored: writtenWith("blue") });
  });

  test("D-PO2-05: gives nothing for a text that the user edited", () => {
    // act
    const next = nextOptionBody(writtenWith("core"), "\nFollow my rule.\n", noteOptions("blue"));

    // assert
    assert.strictEqual(next, undefined);
  });

  test("D-PO2-05: a value that UTF-8 cannot hold is no edit once the file was read back", () => {
    // arrange
    const staged = stagedOptionBody(TEMPLATE, noteOptions("a\uD800b"));
    assert.ok(staged.stored !== undefined);

    // act
    const next = nextOptionBody(staged.stored, "\nFollow a\uFFFDb.\n", noteOptions("a\uD800b"));

    // assert
    assert.strictEqual(next?.body, "\nFollow a\uFFFDb.\n");
    assert.strictEqual(next.stored, staged.stored);
  });
});
