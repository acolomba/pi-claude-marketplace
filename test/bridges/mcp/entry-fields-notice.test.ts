import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { entryFieldsDroppedNotices } from "../../../extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts";

const OWNER = { scope: "project", plugin: "demo" } as const;

describe("entryFieldsDroppedNotices", () => {
  test("D-PO5-03: gives one notice for each server in the order of the map, with its fields", () => {
    // arrange
    const dropped = new Map([
      ["plugin_demo_web_", ["caFile", "directTools"]],
      ["plugin_demo_api_", ["timeout"]],
    ]);

    // act
    const notices = entryFieldsDroppedNotices(OWNER, dropped);

    // assert
    const fact = {
      kind: "entry-fields-dropped",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "demo",
    };
    assert.deepStrictEqual(notices, [
      { ...fact, server: "plugin_demo_web_", fields: ["caFile", "directTools"] },
      { ...fact, server: "plugin_demo_api_", fields: ["timeout"] },
    ]);
  });

  test("D-PO5-03: gives none for an empty map", () => {
    // arrange, act & assert
    assert.deepStrictEqual(entryFieldsDroppedNotices(OWNER, new Map()), []);
  });
});
