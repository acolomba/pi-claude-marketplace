import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  optionBlockedNotice,
  type OptionBlockedSubject,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

const SUBJECT: OptionBlockedSubject = {
  scope: "project",
  file: "mcp-adapter.json",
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

  test("names no file for a server that has no entry (D-PO5-03)", () => {
    // arrange
    const options = resolveOptions({
      token: { type: "string", title: "Token", description: "The token.", required: true },
    });
    const server = { scope: "user", plugin: "demo", marketplace: "mp", server: "srv" } as const;

    // act
    const notice = optionBlockedNotice(server, { reason: "unset", keys: ["token"] }, options);

    // assert
    assert.deepStrictEqual(notice, {
      kind: "option-blocked",
      ...server,
      names: ["token"],
      reason: "unset",
    });
  });

  test("names the keys that the plugin does not declare (D-PO1-07)", () => {
    // arrange
    const options = resolveOptions({
      count: { type: "number", title: "Count", description: "The count.", required: true },
    });

    // act
    const notice = optionBlockedNotice(
      SUBJECT,
      { reason: "unset", keys: ["count", "region"] },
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
      names: ["count", "region"],
      reason: "unset",
      undeclared: ["region"],
    });
  });

  test("names each file of the user that cannot be read (D-PO4-02)", () => {
    // arrange
    const options = resolveOptions(
      { count: { type: "number", title: "Count", description: "The count.", required: true } },
      {
        kind: "none",
        secrets: { kind: "unreadable", reason: "claude-plugins.secrets.json cannot be read" },
      },
    );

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
      unread: ["claude-plugins.secrets.json"],
    });
  });
});
