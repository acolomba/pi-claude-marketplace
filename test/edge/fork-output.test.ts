import assert from "node:assert/strict";
import { test } from "node:test";

import { Text } from "@earendil-works/pi-tui";
import { It, mock, verify, when } from "strong-mock";

import {
  registerForkOutput,
  runTypedFork,
} from "../../extensions/pi-claude-marketplace/edge/fork-output.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { ForkSubject } from "../../extensions/pi-claude-marketplace/edge/fork-output.ts";
import type {
  ForkEnd,
  ForkRunner,
  ForkStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEventResult,
  Theme,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Renderer = Parameters<ExtensionAPI["registerMessageRenderer"]>[1];
type ShutdownListener = () => void;

const SKILL: ForkSubject = { kind: "skill", shown: "/skill:demo-fork", commandId: "skill" };

const START: ForkStart = {
  name: "demo-fork",
  task: "Base directory for this skill: /s/d\n\nSummarize.",
  fork: { agent: undefined, waits: true },
  settings: undefined,
  sessionId: "session-1",
  cwd: "/work",
  mode: "rpc",
};

const INLINE: InputEventResult = { action: "transform", text: "<skill>" };

function strictPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** An RPC context and the inventory reads of one notification run. */
function rpcNotice(pi: ExtensionAPI): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
  return ctx;
}

function expectDiagnostic(pi: ExtensionAPI, commandId: string, header: string, line: string): void {
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "diagnostic",
      origin: { kind: "command", commandId, invocationId: "invocation-1" },
      severity: "warning",
      needsReload: false,
      header,
      lines: [line],
    });
  })
    .thenReturn()
    .times(1);
}

function runnerEnding(end: ForkEnd): ForkRunner {
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() => forks.run(START))
    .thenResolve(end)
    .times(1);
  return forks;
}

function expectPost(pi: ExtensionAPI, content: string, status: string): void {
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-fork-result",
        content,
        display: true,
        details: { status },
      },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);
}

test("FMRUN-04: a completed end posts the result under the typed line in a message that starts no turn", async () => {
  // arrange
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const forks = runnerEnding({ kind: "result", status: "completed", text: "Done." });
  expectPost(pi, "/skill:demo-fork\n\nDone.", "completed");

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => INLINE);

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  verify(pi);
  verify(forks);
});

test("NFR-2: a post that throws gives one debug line and still handles the line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const forks = runnerEnding({ kind: "result", status: "completed", text: "Done." });
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-fork-result",
        content: "/skill:demo-fork\n\nDone.",
        display: true,
        details: { status: "completed" },
      },
      { triggerTurn: false },
    );
  })
    .thenThrow(new Error("session gone"))
    .times(1);

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => INLINE);

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  assert.deepStrictEqual(logged, ["[fork] fork result not posted: session gone"]);
  verify(pi);
});

for (const { subject, reason, header, line } of [
  {
    subject: SKILL,
    reason: "not-loaded",
    header: "The skill /skill:demo-fork ran in this session, not in a child.",
    line: "pi-subagents did not answer.",
  },
  {
    subject: { kind: "command", shown: "/demo:fork", commandId: "demo-fork" },
    reason: "child",
    header: "The command /demo:fork ran in this session, not in a child.",
    line: "This session is a pi-subagents child, and a child starts no child of its own.",
  },
] as const) {
  test(`HTYP-08: a ${subject.kind} that ran inline as ${reason} runs inline and reports one warning diagnostic`, async () => {
    // arrange
    const pi = strictPi();
    const ctx = rpcNotice(pi);
    const forks = runnerEnding({ kind: "inline", reason });
    expectDiagnostic(pi, subject.commandId, header, line);

    // act
    const result = await runTypedFork(
      pi,
      ctx,
      forks,
      START,
      subject,
      () => INLINE,
      () => "invocation-1",
    );

    // assert
    assert.deepStrictEqual(result, INLINE);
    verify(pi);
    verify(ctx);
  });
}

test("FMRUN-04: a result end posts the message and handles the line without the inline run", async () => {
  // arrange
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const forks = runnerEnding({ kind: "result", status: "failed", text: "boom" });
  expectPost(pi, "/skill:demo-fork\n\nboom", "failed");

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => {
    throw new Error("a result end must not run the skill inline");
  });

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  verify(pi);
  verify(forks);
});

test("R9: a shutdown end handles the line and posts nothing", async () => {
  // arrange
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const forks = runnerEnding({ kind: "shutdown" });

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => {
    throw new Error("a shutdown end must not run the skill inline");
  });

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  verify(pi);
  verify(forks);
});

test("FMRUN-04: a pending end runs the skill inline with no notice", async () => {
  // arrange
  const pi = strictPi();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const forks = runnerEnding({ kind: "inline", reason: "pending" });

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => INLINE);

  // assert
  assert.deepStrictEqual(result, INLINE);
  verify(pi);
  verify(ctx);
});

test("T-06-05 / R9: registers the result renderer and ends every fork at shutdown", () => {
  // arrange
  const pi = strictPi();
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  const renderer = It.willCapture<Renderer>("renderer");
  const shutdown = It.willCapture<ShutdownListener>("shutdown");
  when(() => {
    pi.registerMessageRenderer("claude-fork-result", renderer);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_shutdown", shutdown);
  })
    .thenReturn()
    .times(1);
  when(() => {
    forks.endAll();
  })
    .thenReturn()
    .times(1);
  registerForkOutput(pi, forks);
  const theme = mock<Theme>({ exactParams: true, name: "theme" });

  // act
  shutdown.value?.();
  const shown = renderer.value?.(
    {
      role: "custom",
      customType: "claude-fork-result",
      content: "/skill:demo-fork\n\nDone.",
      display: true,
      timestamp: 1,
    },
    mock<Parameters<Renderer>[1]>({ exactParams: true, name: "render options" }),
    theme,
  );

  // assert
  assert.deepStrictEqual(shown?.render(40), new Text("/skill:demo-fork\n\nDone.").render(40));
  verify(pi);
  verify(forks);
});

test("T-06-05: a message whose content is not a string renders no text", () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const renderer = It.willCapture<Renderer>("renderer");
  when(() => {
    pi.registerMessageRenderer("claude-fork-result", renderer);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_shutdown", It.willCapture<ShutdownListener>("shutdown"));
  })
    .thenReturn()
    .times(1);
  registerForkOutput(pi, mock<ForkRunner>({ exactParams: true, name: "fork runner" }));

  // act
  const shown = renderer.value?.(
    {
      role: "custom",
      customType: "claude-fork-result",
      content: [{ type: "text", text: "Done." }],
      display: true,
      timestamp: 1,
    },
    mock<Parameters<Renderer>[1]>({ exactParams: true, name: "render options" }),
    mock<Theme>({ exactParams: true, name: "theme" }),
  );

  // assert
  assert.deepStrictEqual(shown?.render(40), new Text("").render(40));
});
