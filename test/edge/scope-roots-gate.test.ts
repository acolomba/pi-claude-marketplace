// Owner for edge/scope-roots-gate.ts.
//
// ISO-01, ISO-03: the gate decides whether a command runs and which scope a
// read-only command reads. The probe is a strict mock: a case that must not
// ask it states nothing for it, so a call fails where it happens. The dispatch
// is a hand-built recorder that keeps the view of each call and how many
// notifications went out before it, so a case states the view and that a
// warning comes first. The Pi boundary is sized to the notifications each case
// promises and to the one `cwd` read of a probed command.
//
// `CLASS_OF` names every command id once, and its `satisfies` makes a missing
// id a compile error, so each id has exactly one class. `plugin` and
// `marketplace` name the usage errors of the router; as a handler route they
// stand in for a command id that the gate's tables do not name.

import assert from "node:assert/strict";
import { describe, test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  generationProbeFor,
  runThroughScopeRootsGate,
} from "../../extensions/pi-claude-marketplace/edge/scope-roots-gate.ts";
import { otherGenerationScopes } from "../../extensions/pi-claude-marketplace/orchestrators/state-generation.ts";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";

import { createNotificationBoundary } from "./notification-boundary.ts";

import type {
  CommandId,
  ScopeReadView,
  SelectedCommandRoute,
} from "../../extensions/pi-claude-marketplace/edge/router.ts";
import type { scopeRootsProbe } from "../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";
import type { Notification } from "./notification-boundary.ts";

const CWD = "/work/project";

type CommandClass = "ungated" | "read-only" | "conditionally read-only" | "writing" | "unlisted";

const CLASS_OF = {
  plugin: "unlisted",
  "plugin bootstrap": "writing",
  "plugin install": "writing",
  "plugin uninstall": "writing",
  "plugin prune": "writing",
  "plugin update": "writing",
  "plugin fetch": "writing",
  "plugin reinstall": "writing",
  "plugin list": "read-only",
  "plugin info": "conditionally read-only",
  "plugin search": "read-only",
  "plugin pending": "read-only",
  "plugin apply": "writing",
  "plugin reset": "writing",
  "plugin autoapply": "conditionally read-only",
  "plugin enable": "writing",
  "plugin disable": "writing",
  "plugin configure": "conditionally read-only",
  "plugin import": "writing",
  "plugin browse": "writing",
  "plugin manage": "writing",
  "plugin errors": "ungated",
  "plugin reload": "ungated",
  "plugin help": "ungated",
  marketplace: "unlisted",
  "marketplace add": "writing",
  "marketplace remove": "writing",
  "marketplace list": "read-only",
  "marketplace info": "read-only",
  "marketplace update": "writing",
  "marketplace autoupdate": "writing",
  "marketplace noautoupdate": "writing",
  "marketplace help": "ungated",
} satisfies Record<CommandId, CommandClass>;

function isCommandId(name: string): name is CommandId {
  return Object.hasOwn(CLASS_OF, name);
}

function commandIdsOf(...classes: readonly CommandClass[]): CommandId[] {
  return Object.entries(CLASS_OF)
    .filter(([, commandClass]) => classes.includes(commandClass))
    .map(([name]) => name)
    .filter(isCommandId);
}

interface GatedRoute {
  readonly writeIntent?: true;
  readonly commandId: CommandId;
  readonly args: string;
}

// The routes that only read: every read-only id, and the conditionally
// read-only ids with arguments that only read (ISO-01).
const READ_ONLY_ROUTES: readonly GatedRoute[] = [
  ...commandIdsOf("read-only").map((commandId) => ({ commandId, args: "" })),
  { commandId: "plugin info", args: "demo@fixtures" },
  { commandId: "plugin info", args: "demo@fixtures --scope user" },
  { commandId: "plugin autoapply", args: "" },
  { commandId: "plugin autoapply", args: "--scope project --local" },
  { commandId: "plugin configure", args: "" },
  { commandId: "plugin configure", args: "demo@fixtures" },
];

// The routes that can write: every writing id, an id the tables do not name
// (default deny), and the conditionally read-only ids with arguments that
// write (ISO-03).
const WRITING_ROUTES: readonly GatedRoute[] = [
  ...commandIdsOf("writing", "unlisted").map((commandId) => ({ commandId, args: "" })),
  { commandId: "plugin info", args: "demo@fixtures --fetch" },
  { commandId: "plugin info", args: '"--fetch" demo@fixtures' },
  { commandId: "plugin autoapply", args: "on" },
  { commandId: "plugin autoapply", args: "off --scope user" },
  { commandId: "plugin autoapply", args: "inherit" },
  { commandId: "plugin autoapply", args: "--local --scope project inherit" },
  { commandId: "plugin configure", args: "demo@fixtures mode=slow" },
  { commandId: "plugin configure", args: "demo@fixtures mode" },
  { commandId: "plugin configure", args: "", writeIntent: true },
];

const REFUSAL = {
  shared:
    "project and user scopes refused: this project's .pi folder is also the Pi agent folder, so both scopes share one store, and nothing was changed. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder, then retry.",
  uncertain:
    "project and user scopes refused: it is not clear whether this project's .pi folder is also the Pi agent folder, so nothing was changed. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder, then retry.",
} as const;

const WARNING = {
  shared:
    "project scope read as the user scope: this project's .pi folder is also the Pi agent folder, so its plugins show once, under the user scope, and commands that change plugins are refused. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder.",
  uncertain:
    "project scope skipped: it is not clear whether this project's .pi folder is also the Pi agent folder, so only the user scope is read, and commands that change plugins are refused. Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder.",
} as const;

const RELATIONS = {
  shared: { kind: "shared" },
  uncertain: { kind: "uncertain", reason: "user scope root: ELOOP" },
} as const;

const USER_VIEW: ScopeReadView = { scope: "user" };

function handlerRoute(route: GatedRoute): SelectedCommandRoute {
  return { ...route, handler: () => Promise.resolve() };
}

function describeRoute({ commandId, args, writeIntent }: GatedRoute): string {
  if (writeIntent) {
    return "Configure form Save";
  }

  return args === "" ? commandId : `${commandId} ${args}`;
}

interface DispatchCall {
  readonly view: ScopeReadView | undefined;
  readonly notificationsBefore: number;
}

// Records each dispatch with the view it got and the notification count at
// that moment.
function createDispatch(notifications: readonly Notification[]): {
  readonly dispatch: (view?: ScopeReadView) => Promise<void>;
  readonly calls: readonly DispatchCall[];
} {
  const calls: DispatchCall[] = [];
  return {
    dispatch: (view?: ScopeReadView) => {
      calls.push({ view, notificationsBefore: notifications.length });
      return Promise.resolve();
    },
    calls,
  };
}

function createProbe(): typeof scopeRootsProbe {
  return mock<typeof scopeRootsProbe>({ exactParams: true, name: "probe" });
}

function observeDebugLines(t: TestContext): () => string[] {
  const previous = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const lines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    lines.push(String(line));
  });
  return () => [...lines];
}

describe("runThroughScopeRootsGate", () => {
  for (const commandId of commandIdsOf("ungated")) {
    test(`ISO-03: ${commandId} runs with no view and without asking the probe`, async () => {
      // arrange
      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
      const { dispatch, calls } = createDispatch(notifications);
      const probe = createProbe();

      // act
      await runThroughScopeRootsGate(
        handlerRoute({ commandId, args: "" }),
        ctx,
        runWithNothingLoaded(),
        dispatch,
        probe,
      );

      // assert
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(calls, [{ view: undefined, notificationsBefore: 0 }]);
      verifyBoundary();
      verify(probe);
    });
  }

  test("ISO-03: a usage error runs with no view and without asking the probe", async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
    const { dispatch, calls } = createDispatch(notifications);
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
    assert.deepStrictEqual(calls, [{ view: undefined, notificationsBefore: 0 }]);
    verifyBoundary();
    verify(probe);
  });

  for (const route of [...READ_ONLY_ROUTES, ...WRITING_ROUTES]) {
    test(`ISO-03: ${describeRoute(route)} runs once with no view while the scope roots are two folders`, async () => {
      // arrange
      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
        value: CWD,
        reads: 1,
      });
      const { dispatch, calls } = createDispatch(notifications);
      const probe = createProbe();
      when(() => probe(CWD))
        .thenResolve({ kind: "distinct" })
        .times(1);

      // act
      await runThroughScopeRootsGate(
        handlerRoute(route),
        ctx,
        runWithNothingLoaded(),
        dispatch,
        probe,
      );

      // assert
      assert.deepStrictEqual(notifications, []);
      assert.deepStrictEqual(calls, [{ view: undefined, notificationsBefore: 0 }]);
      verifyBoundary();
      verify(probe);
    });
  }

  for (const relation of ["shared", "uncertain"] as const) {
    for (const route of WRITING_ROUTES) {
      test(`ISO-03: ${describeRoute(route)} refuses once and does not run while the scope roots are ${relation}`, async () => {
        // arrange
        const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
          value: CWD,
          reads: 1,
        });
        const { dispatch, calls } = createDispatch(notifications);
        const probe = createProbe();
        when(() => probe(CWD))
          .thenResolve(RELATIONS[relation])
          .times(1);

        // act
        await runThroughScopeRootsGate(
          handlerRoute(route),
          ctx,
          runWithNothingLoaded(),
          dispatch,
          probe,
        );

        // assert
        assert.deepStrictEqual(notifications, [{ message: REFUSAL[relation], severity: "error" }]);
        assert.deepStrictEqual(calls, []);
        verifyBoundary();
        verify(probe);
      });
    }

    for (const route of READ_ONLY_ROUTES) {
      test(`ISO-01: ${describeRoute(route)} warns once, then runs with the user view while the scope roots are ${relation}`, async () => {
        // arrange
        const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
          value: CWD,
          reads: 1,
        });
        const { dispatch, calls } = createDispatch(notifications);
        const probe = createProbe();
        when(() => probe(CWD))
          .thenResolve(RELATIONS[relation])
          .times(1);

        // act
        await runThroughScopeRootsGate(
          handlerRoute(route),
          ctx,
          runWithNothingLoaded(),
          dispatch,
          probe,
        );

        // assert
        assert.deepStrictEqual(notifications, [
          { message: WARNING[relation], severity: "warning" },
        ]);
        assert.deepStrictEqual(calls, [{ view: USER_VIEW, notificationsBefore: 1 }]);
        verifyBoundary();
        verify(probe);
      });
    }
  }

  test("ISO-03: a probe that throws refuses a writing command as uncertain and logs why", async (t) => {
    // arrange
    const debugLines = observeDebugLines(t);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: CWD,
      reads: 1,
    });
    const { dispatch, calls } = createDispatch(notifications);
    const probe = createProbe();
    when(() => probe(CWD))
      .thenReject(new Error("probe failed"))
      .times(1);

    // act
    await runThroughScopeRootsGate(
      handlerRoute({ commandId: "plugin install", args: "demo@fixtures" }),
      ctx,
      runWithNothingLoaded(),
      dispatch,
      probe,
    );

    // assert
    assert.deepStrictEqual(notifications, [{ message: REFUSAL.uncertain, severity: "error" }]);
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(debugLines(), ["[state] scope roots check failed: probe failed"]);
    verifyBoundary();
    verify(probe);
  });

  test("ISO-01: a probe that throws lets a read-only command run with the user view after an uncertain warning", async (t) => {
    // arrange
    const debugLines = observeDebugLines(t);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: CWD,
      reads: 1,
    });
    const { dispatch, calls } = createDispatch(notifications);
    const probe = createProbe();
    when(() => probe(CWD))
      .thenReject(new Error("probe failed"))
      .times(1);

    // act
    await runThroughScopeRootsGate(
      handlerRoute({ commandId: "plugin list", args: "" }),
      ctx,
      runWithNothingLoaded(),
      dispatch,
      probe,
    );

    // assert
    assert.deepStrictEqual(notifications, [{ message: WARNING.uncertain, severity: "warning" }]);
    assert.deepStrictEqual(calls, [{ view: USER_VIEW, notificationsBefore: 1 }]);
    assert.deepStrictEqual(debugLines(), ["[state] scope roots check failed: probe failed"]);
    verifyBoundary();
    verify(probe);
  });

  test("ISO-01, ISO-03: each command follows its own answer of the probe, which no command keeps", async () => {
    // arrange
    const first = createNotificationBoundary(1, { value: CWD, reads: 1 });
    const second = createNotificationBoundary(0, { value: CWD, reads: 1 });
    const firstDispatch = createDispatch(first.notifications);
    const secondDispatch = createDispatch(second.notifications);
    const probe = createProbe();
    when(() => probe(CWD))
      .thenResolve({ kind: "shared" })
      .times(1);
    when(() => probe(CWD))
      .thenResolve({ kind: "distinct" })
      .times(1);
    const route = handlerRoute({ commandId: "plugin uninstall", args: "demo@fixtures" });

    // act
    await runThroughScopeRootsGate(
      route,
      first.ctx,
      runWithNothingLoaded(),
      firstDispatch.dispatch,
      probe,
    );
    await runThroughScopeRootsGate(
      route,
      second.ctx,
      runWithNothingLoaded(),
      secondDispatch.dispatch,
      probe,
    );

    // assert
    assert.deepStrictEqual(first.notifications, [{ message: REFUSAL.shared, severity: "error" }]);
    assert.deepStrictEqual(firstDispatch.calls, []);
    assert.deepStrictEqual(second.notifications, []);
    assert.deepStrictEqual(secondDispatch.calls, [{ view: undefined, notificationsBefore: 0 }]);
    first.verifyBoundary();
    second.verifyBoundary();
    verify(probe);
  });
});

describe("generationProbeFor", () => {
  test("GEN-03: with no view it is the probe of both scopes", () => {
    // arrange
    const view = undefined;

    // act
    const probe = generationProbeFor(view);

    // assert
    assert.strictEqual(probe, otherGenerationScopes);
  });

  test("ISO-01, GEN-03: with the user view it probes the user scope only", async () => {
    // arrange
    const probe = mock<typeof otherGenerationScopes>({ exactParams: true, name: "probe" });
    when(() => probe(CWD, { scopes: ["user"] }))
      .thenResolve([{ scope: "user", found: "5" }])
      .times(1);

    // act
    const others = await generationProbeFor(USER_VIEW, probe)(CWD);

    // assert
    assert.deepStrictEqual(others, [{ scope: "user", found: "5" }]);
    verify(probe);
  });
});
