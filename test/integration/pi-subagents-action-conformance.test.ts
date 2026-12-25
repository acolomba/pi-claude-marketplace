// test/integration/pi-subagents-action-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against the tools that pi-subagents' own
// extension registers, from the suite version in the optional peer cache
// (D-PG1-02). An `Agent` limit lets through the calls that start no child and
// refuses every other one, a tool or an operation that it does not know
// included (D-RG5-04). The list below names the tools and operations of one
// pi-subagents version, so a new, renamed, or removed one fails here until
// someone has read what it does. No scenario reads the installed tools, so none
// shows a tool that the extension never heard of.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { agentStart } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts";

import { findCachedPeer, importPeerModule } from "./optional-peer.ts";

import type { AgentStart } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts";

interface PeerTool {
  readonly name: string;
  readonly parameters: {
    readonly properties: Readonly<Record<string, { readonly enum?: readonly string[] }>>;
  };
}

interface ExtensionModule {
  readonly default: (pi: unknown) => unknown;
}

type SessionShutdownHandler = (event: object, ctx: object) => unknown;

// How a call of each tool, or of each operation of a tool, can start a child.
const STARTS: Readonly<Record<string, AgentStart>> = {
  contact_supervisor: "none",
  subagent: "child",
  "subagent_agent_edit create": "none",
  "subagent_agent_edit delete": "none",
  "subagent_agent_edit disable": "none",
  "subagent_agent_edit eject": "none",
  "subagent_agent_edit enable": "none",
  "subagent_agent_edit reset": "none",
  "subagent_agent_edit update": "none",
  subagent_agents: "none",
  "subagent_child_command cancel": "none",
  "subagent_child_command status": "none",
  "subagent_child_command yield": "none",
  subagent_dismiss: "none",
  "subagent_inspector close": "none",
  "subagent_inspector command": "none",
  "subagent_inspector open": "none",
  "subagent_inspector status": "none",
  "subagent_lane recordMerge": "none",
  "subagent_lane recordSupersession": "none",
  "subagent_lane status": "none",
  subagent_launch: "child",
  "subagent_mission attach-run": "none",
  "subagent_mission close": "none",
  "subagent_mission create": "none",
  "subagent_mission list": "none",
  "subagent_mission resolve-decision": "none",
  "subagent_mission show": "none",
  "subagent_mission update": "none",
  "subagent_project close": "none",
  "subagent_project open": "unasked",
  "subagent_project status": "none",
  "subagent_refine refine": "unasked",
  "subagent_refine rollback": "none",
  "subagent_refine show": "none",
  subagent_reply: "none",
  subagent_resume: "unasked",
  "subagent_schedule create": "unasked",
  "subagent_schedule delete": "none",
  "subagent_schedule history": "none",
  "subagent_schedule list": "none",
  "subagent_schedule pause": "none",
  "subagent_schedule resume": "unasked",
  "subagent_schedule run": "unasked",
  "subagent_schedule run-due": "unasked",
  "subagent_schedule show": "none",
  subagent_spawn_budget: "none",
  subagent_status: "none",
  subagent_steer: "unasked",
  subagent_stop: "none",
  subagent_wait: "none",
  "subagent_watchdog check": "none",
  "subagent_watchdog configure": "none",
  "subagent_watchdog recommend-model": "none",
  "subagent_watchdog status": "none",
  subagent_workflow: "workflow",
  "subagent_worktree cleanup": "none",
  "subagent_worktree discard": "none",
};

/**
 * The tools that pi-subagents' extension registers with a Pi that only records
 * them. The end of the test ends the extension's session, because the extension
 * keeps the process alive until then.
 */
async function peerTools(t: TestContext): Promise<readonly PeerTool[]> {
  const peer = await findCachedPeer("pi-subagents");
  const extension = await importPeerModule<ExtensionModule>(peer, "src", "extension", "index.js");
  const tools: PeerTool[] = [];
  const shutdowns: SessionShutdownHandler[] = [];
  const members: Readonly<Record<string, unknown>> = {
    registerTool: (tool: PeerTool) => {
      tools.push(tool);
    },
    on: (event: string, handler: SessionShutdownHandler) => {
      if (event === "session_shutdown") {
        shutdowns.push(handler);
      }
    },
    events: { on: () => () => undefined, emit: () => undefined },
  };
  await extension.default(
    new Proxy(members, { get: (own, key) => own[String(key)] ?? (() => undefined) }),
  );
  t.after(async () => {
    const ctx = {
      cwd: process.cwd(),
      hasUI: false,
      sessionManager: { getSessionId: () => "session-1", getSessionFile: () => undefined },
    };
    await Promise.all(
      shutdowns.map((handler) => handler({ type: "session_shutdown", reason: "quit" }, ctx)),
    );
  });
  return tools;
}

function startOf(toolName: string, input: Record<string, unknown>): AgentStart {
  return agentStart({ type: "tool_call", toolCallId: "call-1", toolName, input });
}

test("D-RG5-04: an Agent limit knows each tool and operation that pi-subagents registers", async (t) => {
  // arrange
  const tools = await peerTools(t);

  // act
  const starts = tools.flatMap(({ name, parameters }): (readonly [string, AgentStart])[] => {
    const operations = parameters.properties.op?.enum;
    return operations === undefined
      ? [[name, startOf(name, {})]]
      : operations.map((op) => [`${name} ${op}`, startOf(name, { op })]);
  });

  // assert
  assert.deepStrictEqual(Object.fromEntries(starts), STARTS);
});

test("D-RG5-04: an Agent limit knows each mode of pi-subagents' steer", async (t) => {
  // arrange
  const tools = await peerTools(t);
  const steer = tools.find(({ name }) => name === "subagent_steer");

  // act
  const starts = steer?.parameters.properties.mode?.enum?.map((mode) => [
    mode,
    startOf("subagent_steer", { mode }),
  ]);

  // assert
  assert.deepStrictEqual(starts, [
    ["steer", "unasked"],
    ["follow_up", "none"],
    ["auto", "none"],
  ]);
});
