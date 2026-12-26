import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  optionBlockedNotice,
  type OptionBlockedSubject,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

const SUBJECT: OptionBlockedSubject = {
  scope: "project",
  plugin: "demo",
  marketplace: "mp",
  server: "srv",
};

// @ts-expect-error The subject of a notice names the marketplace of its plugin.
void ({ scope: "user", plugin: "demo", server: "srv" } satisfies OptionBlockedSubject);

describe("optionBlockedNotice", () => {
  test("names the server, its plugin, and the keys and the reason of the block (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions({
      count: { type: "number", title: "Count", description: "The count.", required: true },
    });

    // act
    const notice = optionBlockedNotice(SUBJECT, { reason: "unset", keys: ["count"] }, options);

    // assert
    assert.deepStrictEqual(notice, {
      kind: "option-blocked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "demo",
      marketplace: "mp",
      server: "srv",
      names: ["count"],
      reason: "unset",
    });
  });

  test("names the keys that configure cannot save (D-PO1-07)", () => {
    // arrange
    const options = resolveOptions({
      token: {
        type: "string",
        title: "Token",
        description: "The token.",
        required: true,
        sensitive: true,
      },
    });

    // act
    const notice = optionBlockedNotice(
      SUBJECT,
      { reason: "unset", keys: ["token", "region"] },
      options,
    );

    // assert
    assert.deepStrictEqual(notice, {
      kind: "option-blocked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "demo",
      marketplace: "mp",
      server: "srv",
      names: ["token", "region"],
      reason: "unset",
      sensitive: ["token"],
      undeclared: ["region"],
    });
  });
});
