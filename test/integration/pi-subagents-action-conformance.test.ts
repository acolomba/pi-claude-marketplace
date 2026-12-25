// test/integration/pi-subagents-action-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents' own list of management
// actions, `SUBAGENT_ACTIONS` in `src/shared/types.js`, in place from the
// suite version in the optional peer cache (D-PG1-02). An `Agent` limit lets
// through the actions that start no child and refuses every other one, an
// unknown one included (D-RG5-04). The list of the actions that start no child
// names the actions of one pi-subagents version, so a new, renamed, or removed
// action fails here until someone has read what it does. No scenario reads
// the installed list, so none shows an action that the extension never heard
// of.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  agentStart,
  NO_CHILD_ACTIONS,
} from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts";

import { findCachedPeer, importPeerModule } from "./optional-peer.ts";

interface SharedTypesModule {
  readonly SUBAGENT_ACTIONS: readonly string[];
}

// The actions that can start a child with no `subagent_launch` call: a resume,
// a refine, a project, a steer that the run does not answer, and the schedule
// actions that plan or run a run.
const CHILD_ACTIONS = [
  "project.open",
  "refine",
  "resume",
  "schedule.create",
  "schedule.resume",
  "schedule.run",
  "schedule.run-due",
  "steer",
];

async function peerActions(): Promise<readonly string[]> {
  const peer = await findCachedPeer("pi-subagents");
  const types = await importPeerModule<SharedTypesModule>(peer, "src", "shared", "types.js");
  return types.SUBAGENT_ACTIONS;
}

function sorted(names: Iterable<string>): string[] {
  return [...names].sort((a, b) => a.localeCompare(b));
}

test("D-RG5-04: the actions that start no child are pi-subagents' own actions less the ones that start a child", async () => {
  // arrange
  const actions = await peerActions();

  // act
  const noChild = actions.filter((action) => !CHILD_ACTIONS.includes(action));

  // assert
  assert.deepStrictEqual(sorted(NO_CHILD_ACTIONS), sorted(noChild));
});

test("D-RG5-04: each action that starts a child is one of pi-subagents' own actions", async () => {
  // arrange
  const actions = await peerActions();

  // act
  const unknown = CHILD_ACTIONS.filter((action) => !actions.includes(action));

  // assert
  assert.deepStrictEqual(unknown, []);
});

test("D-RG5-04: an Agent limit reads each of pi-subagents' own actions as the list says", async () => {
  // arrange
  const actions = await peerActions();

  // act
  const starts = actions.map((action) => [
    action,
    agentStart({
      type: "tool_call",
      toolCallId: "call-1",
      toolName: "subagent",
      input: { action },
    }),
  ]);

  // assert
  assert.deepStrictEqual(
    starts,
    actions.map((action) => [action, CHILD_ACTIONS.includes(action) ? "unasked" : "none"]),
  );
});
