// Owner for edge/scope-roots-gate.ts.
//
// ISO-03: the gate decides whether a command runs. The dispatch and the probe
// are strict mocks: a case that must not run the command or ask the probe
// states nothing for it, so a call fails where it happens. The Pi boundary is
// sized to the notifications each case promises and to the one `cwd` read of
// a probed command.

import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { runThroughScopeRootsGate } from "../../extensions/pi-claude-marketplace/edge/scope-roots-gate.ts";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";

import { createNotificationBoundary } from "./notification-boundary.ts";

import type {
  CommandId,
  SelectedCommandRoute,
} from "../../extensions/pi-claude-marketplace/edge/router.ts";
import type { scopeRootsProbe } from "../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";

const CWD = "/work/project";

const SHARED_REFUSAL =
  "project and user scopes refused: this project's .pi folder is also the Pi agent folder, so both scopes share one store, and nothing was changed. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder, then retry.";

function handlerRoute(commandId: CommandId): SelectedCommandRoute {
  return { commandId, handler: () => Promise.resolve(), args: "" };
}

function createDispatch(calls: number): () => Promise<void> {
  const dispatch = mock<() => Promise<void>>({ exactParams: true, name: "dispatch" });
  if (calls > 0) {
    when(() => dispatch())
      .thenResolve(undefined)
      .times(calls);
  }

  return dispatch;
}

function createProbe(): typeof scopeRootsProbe {
  return mock<typeof scopeRootsProbe>({ exactParams: true, name: "probe" });
}

for (const commandId of [
  "plugin help",
  "marketplace help",
  "plugin reload",
] satisfies CommandId[]) {
  test(`ISO-03: ${commandId} runs without asking the probe`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
    const dispatch = createDispatch(1);
    const probe = createProbe();

    // act
    await runThroughScopeRootsGate(
      handlerRoute(commandId),
      ctx,
      runWithNothingLoaded(),
      dispatch,
      probe,
    );

    // assert
    assert.deepStrictEqual(notifications, []);
    verifyBoundary();
    verify(dispatch);
    verify(probe);
  });
}

test("ISO-03: a usage error runs without asking the probe", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
  const dispatch = createDispatch(1);
  const probe = createProbe();
  const route: SelectedCommandRoute = {
    commandId: "plugin",
    message: 'Unknown subcommand: "frobnicate".',
    usage: "Usage: /claude:plugin ...",
  };

  // act
  await runThroughScopeRootsGate(route, ctx, runWithNothingLoaded(), dispatch, probe);

  // assert
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
  verify(dispatch);
  verify(probe);
});

test("ISO-03: a writing command runs once when the scope roots are two folders", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
    value: CWD,
    reads: 1,
  });
  const dispatch = createDispatch(1);
  const probe = createProbe();
  when(() => probe(CWD))
    .thenResolve({ kind: "distinct" })
    .times(1);

  // act
  await runThroughScopeRootsGate(
    handlerRoute("plugin uninstall"),
    ctx,
    runWithNothingLoaded(),
    dispatch,
    probe,
  );

  // assert
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
  verify(dispatch);
  verify(probe);
});

test("ISO-03: a writing command refuses once and does not run when the scope roots are one folder", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: CWD,
    reads: 1,
  });
  const dispatch = createDispatch(0);
  const probe = createProbe();
  when(() => probe(CWD))
    .thenResolve({ kind: "shared" })
    .times(1);

  // act
  await runThroughScopeRootsGate(
    handlerRoute("plugin uninstall"),
    ctx,
    runWithNothingLoaded(),
    dispatch,
    probe,
  );

  // assert
  assert.deepStrictEqual(notifications, [{ message: SHARED_REFUSAL, severity: "error" }]);
  verifyBoundary();
  verify(dispatch);
  verify(probe);
});
