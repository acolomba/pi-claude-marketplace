import assert from "node:assert/strict";
import test from "node:test";

import { LIST_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list.messaging.ts";
import { SEARCH_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/search.messaging.ts";
import { resolveRows } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

test("labels the result Plugin search", () => {
  // arrange
  const expectedMessaging = { label: "Plugin search" };

  // act
  const messaging = SEARCH_CONTEXT.Messaging;

  // assert
  assert.deepStrictEqual(messaging, expectedMessaging);
});

test("SROW-02: resolves an installed row with an MCP dependency and an available row as list does", () => {
  // arrange
  const rows = [
    {
      name: "official",
      scope: "user",
      plugins: [
        {
          status: "installed",
          name: "alpha",
          version: "1.0.0",
          severity: "info",
          needsReload: false,
          reasons: ["lsp"],
          dependencies: [{ kind: "mcp", runEvery: "builtin" }],
        },
        { status: "available", name: "beta", reasons: ["lsp"] },
      ],
    },
  ] as const;
  const softDeps = runWithNothingLoaded().softDeps;

  // act
  const searched = resolveRows(rows, softDeps, SEARCH_CONTEXT.rowPolicies);
  const listed = resolveRows(rows, softDeps, LIST_CONTEXT.rowPolicies);

  // assert
  assert.deepStrictEqual(searched, [
    {
      name: "official",
      scope: "user",
      plugins: [
        {
          status: "installed",
          name: "alpha",
          version: "1.0.0",
          severity: "info",
          needsReload: false,
          reasons: ["lsp", "requires builtin mcp"],
        },
        { status: "available", name: "beta", reasons: ["lsp"] },
      ],
    },
  ]);
  assert.deepStrictEqual(searched, listed);
});
