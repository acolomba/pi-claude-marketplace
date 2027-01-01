// Owner for edge/state-generation-gate.ts.
//
// GEN-03: the gate decides whether a command runs. The dispatch and the probe
// are strict mocks: a case that must not run the command or ask the probe
// states nothing for it, so a call fails where it happens. The Pi boundary is
// sized to the refusals each case promises and to the one `cwd` read of a
// gated command.

import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { runThroughStateGenerationGate } from "../../extensions/pi-claude-marketplace/edge/state-generation-gate.ts";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";

import { createNotificationBoundary } from "./notification-boundary.ts";

import type {
  CommandId,
  SelectedCommandRoute,
} from "../../extensions/pi-claude-marketplace/edge/router.ts";
import type { otherGenerationScopes } from "../../extensions/pi-claude-marketplace/orchestrators/state-generation.ts";

const CWD = "/work/project";

const EXEMPT_COMMAND_IDS: readonly CommandId[] = [
  "plugin reset",
  "plugin help",
  "plugin errors",
  "marketplace help",
  "plugin reload",
];

const GATED_COMMAND_IDS: readonly CommandId[] = [
  "plugin bootstrap",
  "plugin install",
  "plugin uninstall",
  "plugin prune",
  "plugin update",
  "plugin fetch",
  "plugin reinstall",
  "plugin list",
  "plugin info",
  "plugin search",
  "plugin pending",
  "plugin apply",
  "plugin autoapply",
  "plugin enable",
  "plugin disable",
  "plugin configure",
  "plugin import",
  "plugin browse",
  "plugin manage",
  "marketplace add",
  "marketplace remove",
  "marketplace list",
  "marketplace info",
  "marketplace update",
  "marketplace autoupdate",
  "marketplace noautoupdate",
];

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

function createProbe(): typeof otherGenerationScopes {
  return mock<typeof otherGenerationScopes>({ exactParams: true, name: "probe" });
}

for (const commandId of EXEMPT_COMMAND_IDS) {
  test(`GEN-03: ${commandId} runs without asking the probe`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
    const dispatch = createDispatch(1);
    const probe = createProbe();

    // act
    await runThroughStateGenerationGate(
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

for (const commandId of GATED_COMMAND_IDS) {
  test(`GEN-03: ${commandId} asks the probe for the working directory and runs when no scope is of another generation`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
      value: CWD,
      reads: 1,
    });
    const dispatch = createDispatch(1);
    const probe = createProbe();
    when(() => probe(CWD))
      .thenResolve([])
      .times(1);

    // act
    await runThroughStateGenerationGate(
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

test("GEN-03: a usage error runs without asking the probe", async () => {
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
  await runThroughStateGenerationGate(route, ctx, runWithNothingLoaded(), dispatch, probe);

  // assert
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
  verify(dispatch);
  verify(probe);
});

test("GEN-03: a scope of another generation refuses the command and names the scope", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: CWD,
    reads: 1,
  });
  const dispatch = createDispatch(0);
  const probe = createProbe();
  when(() => probe(CWD))
    .thenResolve([{ scope: "user", found: "5" }])
    .times(1);

  // act
  await runThroughStateGenerationGate(
    handlerRoute("plugin list"),
    ctx,
    runWithNothingLoaded(),
    dispatch,
    probe,
  );

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "user scope refused: this release does not read its state.json (schema version 5), so nothing was changed. A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope user --keep-data to rebuild it.",
      severity: "error",
    },
  ]);
  verifyBoundary();
  verify(dispatch);
  verify(probe);
});

test("GEN-03: two scopes of another generation refuse once each, in the probe's order", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2, {
    value: CWD,
    reads: 1,
  });
  const dispatch = createDispatch(0);
  const probe = createProbe();
  when(() => probe(CWD))
    .thenResolve([
      { scope: "project", found: "2" },
      { scope: "user", found: "none" },
    ])
    .times(1);

  // act
  await runThroughStateGenerationGate(
    handlerRoute("marketplace add"),
    ctx,
    runWithNothingLoaded(),
    dispatch,
    probe,
  );

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "project scope refused: this release does not read its state.json (schema version 2), so nothing was changed. Run /claude:plugin reset --scope project --keep-data to rebuild it.",
      severity: "error",
    },
    {
      message:
        "user scope refused: this release does not read its state.json (schema version none), so nothing was changed. Run /claude:plugin reset --scope user --keep-data to rebuild it.",
      severity: "error",
    },
  ]);
  verifyBoundary();
  verify(dispatch);
  verify(probe);
});

test("NFR-2: a probe that throws runs the command as before", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
    value: CWD,
    reads: 1,
  });
  const dispatch = createDispatch(1);
  const probe = createProbe();
  when(() => probe(CWD))
    .thenReject(new Error("probe failed"))
    .times(1);

  // act
  await runThroughStateGenerationGate(
    handlerRoute("plugin install"),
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
