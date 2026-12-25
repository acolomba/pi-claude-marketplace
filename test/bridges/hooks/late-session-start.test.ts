// Unit test for the late SessionStart ledger and its dispatch filter
// (HOOKLATESS-D1).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createLateSessionStartLedger,
  isMcpToolRoute,
  sessionStartRunsPlugin,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/late-session-start.ts";

import type { LateSessionStart } from "../../../extensions/pi-claude-marketplace/bridges/hooks/late-session-start.ts";
import type { ClaudeSessionStartEvent } from "../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts";
import type { SessionStartSource } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

const handlerDecl = { type: "command", command: "prime" } as const;
const demo = { pluginId: "demo", marketplace: "fixtures", handlerDecl } as const;
const added = { pluginId: "added", marketplace: "fixtures", handlerDecl } as const;
const userDemo = { ...demo, scope: "user" } as const;
const projectDemo = { ...demo, scope: "project" } as const;
const projectAdded = { ...added, scope: "project" } as const;
const userAdded = { ...added, scope: "user" } as const;
const projectOther = { ...projectAdded, marketplace: "elsewhere" } as const;
const mcpToolDecl = { type: "mcp_tool", server: "guard", tool: "prime" } as const;
const userDemoMcpTool = { ...userDemo, handlerDecl: mcpToolDecl } as const;
const projectAddedMcpTool = { ...projectAdded, handlerDecl: mcpToolDecl } as const;

describe("sessionStartRunsPlugin", () => {
  test("runs the hooks of every plugin when the event names no plugins (HOOKLATESS-D1)", () => {
    // arrange
    const event = { source: "startup" } satisfies ClaudeSessionStartEvent;

    // act
    const runs = sessionStartRunsPlugin(event, userDemo);

    // assert
    assert.strictEqual(runs, true);
  });

  test("runs the hooks of a plugin that the event names (HOOKLATESS-D1)", () => {
    // arrange
    const event = {
      source: "startup",
      newPluginsOnly: new Set(["added@fixtures"]),
    } satisfies ClaudeSessionStartEvent;

    // act
    const runs = sessionStartRunsPlugin(event, projectAdded);

    // assert
    assert.strictEqual(runs, true);
  });

  test("does not run the hooks of a plugin that the event does not name (HOOKLATESS-D1)", () => {
    // arrange
    const event = {
      source: "startup",
      newPluginsOnly: new Set(["added@fixtures"]),
    } satisfies ClaudeSessionStartEvent;

    // act
    const runs = sessionStartRunsPlugin(event, userDemo);

    // assert
    assert.strictEqual(runs, false);
  });

  test("does not run the hooks of a plugin of the same name from another marketplace (HOOKLATESS-D1)", () => {
    // arrange
    const event = {
      source: "startup",
      newPluginsOnly: new Set(["added@fixtures"]),
    } satisfies ClaudeSessionStartEvent;

    // act
    const runs = sessionStartRunsPlugin(event, projectOther);

    // assert
    assert.strictEqual(runs, false);
  });

  const newPluginsOnly = new Set(["added@fixtures"]);
  for (const { event, title, ran } of [
    {
      event: { source: "compact" },
      title: "every hook for a compaction",
      ran: ["demo command", "demo mcp_tool", "added mcp_tool"],
    },
    {
      event: { source: "clear", mcpToolHooks: "left-out" },
      title: "no MCP tool hook when the event leaves them out",
      ran: ["demo command"],
    },
    {
      event: { source: "clear", mcpToolHooks: "only" },
      title: "the MCP tool hooks alone when the event asks for only them",
      ran: ["demo mcp_tool", "added mcp_tool"],
    },
    {
      event: { source: "resume", mcpToolHooks: "left-out", newPluginsOnly },
      title: "no MCP tool hook of a new plugin when the event leaves them out",
      ran: [],
    },
  ] satisfies ReadonlyArray<{
    event: ClaudeSessionStartEvent;
    title: string;
    ran: readonly string[];
  }>) {
    test(`runs ${title} (D-RG14-05)`, () => {
      // arrange
      const routes = [userDemo, userDemoMcpTool, projectAddedMcpTool];

      // act
      const running = routes.filter((route) => sessionStartRunsPlugin(event, route));

      // assert
      assert.deepStrictEqual(
        running.map((route) => `${route.pluginId} ${route.handlerDecl.type}`),
        ran,
      );
    });
  }
});

describe("isMcpToolRoute", () => {
  for (const { route, isMcpTool } of [
    { route: userDemo, isMcpTool: false },
    { route: userDemoMcpTool, isMcpTool: true },
  ]) {
    test(`answers ${isMcpTool.toString()} for a hook of the type ${route.handlerDecl.type} (D-RG14-05)`, () => {
      // arrange
      const expectedAnswer = isMcpTool;

      // act
      const answer = isMcpToolRoute(route);

      // assert
      assert.strictEqual(answer, expectedAnswer);
    });
  }
});

describe("createLateSessionStartLedger", () => {
  test("owes no late run when no SessionStart dispatch was recorded (HOOKLATESS-D1)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();

    // act
    const late = ledger.takeLateRun([userDemo, projectAdded]);

    // assert
    assert.strictEqual(late, undefined);
  });

  for (const source of ["startup", "resume", "fork"] satisfies readonly SessionStartSource[]) {
    test(`owes the plugins that gained a SessionStart route since a ${source} dispatch, with that source (HOOKLATESS-D1)`, () => {
      // arrange
      const ledger = createLateSessionStartLedger();
      ledger.recordDispatch(source, [userDemo]);

      // act
      const late = ledger.takeLateRun([userDemo, projectAdded]);

      // assert
      assert.deepStrictEqual(late, {
        source,
        plugins: new Set(["added@fixtures"]),
      } satisfies LateSessionStart);
    });
  }

  for (const source of ["clear", "compact"] satisfies readonly SessionStartSource[]) {
    test(`records nothing for a ${source} dispatch (HOOKLATESS-D1)`, () => {
      // arrange
      const ledger = createLateSessionStartLedger();
      ledger.recordDispatch(source, [userDemo]);

      // act
      const late = ledger.takeLateRun([userDemo, projectAdded]);

      // assert
      assert.strictEqual(late, undefined);
    });
  }

  test("owes no late run when no plugin gained a route (HOOKLATESS-D1)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();
    ledger.recordDispatch("startup", [userDemo, projectAdded]);

    // act
    const late = ledger.takeLateRun([userDemo, projectAdded]);

    // assert
    assert.strictEqual(late, undefined);
  });

  test("does not owe a plugin that held a route in the other scope (HOOKLATESS-D1)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();
    ledger.recordDispatch("startup", [userDemo]);

    // act
    const late = ledger.takeLateRun([projectDemo, projectAdded]);

    // assert
    assert.deepStrictEqual(late, {
      source: "startup",
      plugins: new Set(["added@fixtures"]),
    } satisfies LateSessionStart);
  });

  test("names a plugin with two new routes once (HOOKLATESS-D1)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();
    ledger.recordDispatch("startup", []);

    // act
    const late = ledger.takeLateRun([projectAdded, userAdded]);

    // assert
    assert.deepStrictEqual(late, {
      source: "startup",
      plugins: new Set(["added@fixtures"]),
    } satisfies LateSessionStart);
  });

  test("owes a late run once (HOOKLATESS-D1)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();
    ledger.recordDispatch("startup", [userDemo]);
    ledger.takeLateRun([userDemo, projectAdded]);

    // act
    const late = ledger.takeLateRun([userDemo, projectAdded]);

    // assert
    assert.strictEqual(late, undefined);
  });

  for (const source of ["clear", "resume", "fork"] satisfies readonly SessionStartSource[]) {
    test(`gives out the MCP tool run of a ${source} session once (D-RG14-05)`, () => {
      // arrange
      const ledger = createLateSessionStartLedger();
      ledger.oweMcpToolRun(source);

      // act
      const takes = [
        ledger.takeMcpToolRun([userDemo, userDemoMcpTool]),
        ledger.takeMcpToolRun([userDemo, userDemoMcpTool]),
      ];

      // assert
      assert.deepStrictEqual(takes, [source, undefined]);
    });
  }

  test("takes the MCP tool run of a session that has no such hook, and owes none later (D-RG14-05)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();
    ledger.oweMcpToolRun("clear");

    // act
    const takes = [ledger.takeMcpToolRun([userDemo]), ledger.takeMcpToolRun([userDemoMcpTool])];

    // assert
    assert.deepStrictEqual(takes, [undefined, undefined]);
  });

  test("owes no MCP tool run for a recorded dispatch alone (D-RG14-05)", () => {
    // arrange
    const ledger = createLateSessionStartLedger();
    ledger.recordDispatch("resume", [userDemoMcpTool]);

    // act
    const source = ledger.takeMcpToolRun([userDemoMcpTool]);

    // assert
    assert.strictEqual(source, undefined);
  });
});
