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

  test("names the keys of a secret and nothing more (D-PO4-04)", () => {
    // arrange
    const options = resolveOptions(
      { token: { type: "string", title: "Token", description: "The token.", sensitive: true } },
      { kind: "values", values: new Map([["token", "dummy-value-7"]]) },
    );

    // act
    const notice = optionBlockedNotice(SUBJECT, { reason: "secret", keys: ["token"] }, options);

    // assert
    assert.deepStrictEqual(notice, {
      kind: "option-blocked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "demo",
      marketplace: "mp",
      server: "srv",
      names: ["token"],
      reason: "secret",
    });
  });

  test("names the keys that are a secret only because the secrets file holds their value (D-PO4-02)", () => {
    // arrange
    const text = { type: "string", title: "Text", description: "A text." } as const;
    const options = resolveOptions(
      { region: text, token: { ...text, sensitive: true } },
      {
        kind: "none",
        secrets: {
          kind: "values",
          values: new Map([
            ["region", "dummy-value-6"],
            ["token", "dummy-value-7"],
            ["extra", "dummy-value-8"],
          ]),
        },
      },
    );

    // act
    const notice = optionBlockedNotice(
      SUBJECT,
      { reason: "secret", keys: ["token", "region", "extra"] },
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
      names: ["token", "region", "extra"],
      reason: "secret",
      undeclared: ["extra"],
      resavable: ["region"],
    });
  });
});
