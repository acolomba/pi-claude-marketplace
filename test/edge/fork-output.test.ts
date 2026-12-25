import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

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
  projectTrusted: true,
  mode: "rpc",
};

const INLINE: InputEventResult = { action: "transform", text: "<skill>" };

function strictPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** A context in `mode` whose mode is read `reads` times, once by the wait UI. */
function contextIn(mode: ExtensionContext["mode"], reads = 1): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.mode)
    .thenReturn(mode)
    .times(reads);
  return ctx;
}

/** An RPC context and the inventory reads of one notification run. */
function rpcNotice(pi: ExtensionAPI): ExtensionContext {
  const ctx = contextIn("rpc", 2);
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

/** Matches `start` given with the open stop signal that the typed wait owns. */
function withStop(start: ForkStart): ForkStart {
  return It.matches((value: ForkStart) => {
    const { stop, ...rest } = value;
    return stop instanceof AbortSignal && !stop.aborted && isDeepStrictEqual(rest, start);
  });
}

function runnerEnding(end: ForkEnd, ctx: ExtensionContext, start = START): ForkRunner {
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() =>
    forks.run(
      withStop(start),
      It.matches((value) => value === ctx),
    ),
  )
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
  const ctx = contextIn("rpc");
  const forks = runnerEnding({ kind: "result", status: "completed", text: "Done." }, ctx);
  expectPost(pi, "/skill:demo-fork\n\nDone.", "completed");

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => INLINE);

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  verify(pi);
  verify(forks);
});

test("D-RG6-02: a launched end posts the run's line under the typed line and runs nothing inline", async () => {
  // arrange
  const pi = strictPi();
  const ctx = contextIn("rpc");
  const forks = runnerEnding({ kind: "launched", asyncId: "run-1" }, ctx);
  expectPost(pi, "/skill:demo-fork\n\nRunning in the background as run-1", "launched");

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => {
    throw new Error("a launched end must not run the skill inline");
  });

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  verify(pi);
  verify(forks);
  verify(ctx);
});

test("NFR-2: a post that throws gives one debug line and still handles the line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = strictPi();
  const ctx = contextIn("rpc");
  const forks = runnerEnding({ kind: "result", status: "completed", text: "Done." }, ctx);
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
  assert.deepStrictEqual(logged, ["[skills] claude-fork-result message not posted: session gone"]);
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
    const forks = runnerEnding({ kind: "inline", reason }, ctx);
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

test("HTYP-08: a refused end runs the skill inline once and reports the child's warning diagnostic", async () => {
  // arrange
  const pi = strictPi();
  const ctx = rpcNotice(pi);
  const forks = runnerEnding({ kind: "refused" }, ctx);
  expectDiagnostic(
    pi,
    "skill",
    "The skill /skill:demo-fork ran in this session, not in a child.",
    "This session is a pi-subagents child, and a child starts no child of its own.",
  );
  let inlineRuns = 0;

  // act
  const result = await runTypedFork(
    pi,
    ctx,
    forks,
    START,
    SKILL,
    () => {
      inlineRuns += 1;
      return INLINE;
    },
    () => "invocation-1",
  );

  // assert
  assert.deepStrictEqual({ result, inlineRuns }, { result: INLINE, inlineRuns: 1 });
  verify(pi);
  verify(ctx);
});

test("FMRUN-04: a result end posts the message and handles the line without the inline run", async () => {
  // arrange
  const pi = strictPi();
  const ctx = contextIn("rpc");
  const forks = runnerEnding({ kind: "result", status: "failed", text: "boom" }, ctx);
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

const PRINT_START: ForkStart = { ...START, mode: "print" };

/** A print-mode context over `ui`, with the inventory reads of one notification run. */
function printContext(pi: ExtensionAPI, ui: ExtensionContext["ui"]): ExtensionContext {
  const ctx = contextIn("print", 2);
  when(() => ctx.hasUI)
    .thenReturn(false)
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
  return ctx;
}

for (const status of ["completed", "failed", "cancelled"] as const) {
  test(`FMRUN-04 / IL-2: in print mode a ${status} result is posted, then shown once on the notify path`, async () => {
    // arrange
    const pi = strictPi();
    const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
    const log: unknown[] = [];
    // eslint-disable-next-line @typescript-eslint/unbound-method -- the recorder stands in for the method, so the order of the post and the notice can be compared
    when(() => pi.sendMessage)
      .thenReturn((message) => {
        log.push(["post", message.content]);
      })
      .times(1);
    // eslint-disable-next-line @typescript-eslint/unbound-method -- the recorder stands in for the method, so the order of the post and the notice can be compared
    when(() => ui.notify)
      .thenReturn((message, severity) => {
        log.push(["notify", message, severity]);
      })
      .times(1);
    const ctx = printContext(pi, ui);
    const forks = runnerEnding({ kind: "result", status, text: "Done." }, ctx, PRINT_START);

    // act
    const result = await runTypedFork(pi, ctx, forks, PRINT_START, SKILL, () => {
      throw new Error("a result end must not run the skill inline");
    });

    // assert
    assert.deepStrictEqual(
      { result, log },
      {
        result: { action: "handled" },
        log: [
          ["post", "/skill:demo-fork\n\nDone."],
          ["notify", "Done.", "info"],
        ],
      },
    );
    verify(pi);
    verify(ctx);
    verify(ui);
  });
}

for (const mode of ["rpc", "json"] as const) {
  test(`FMRUN-04: in ${mode} mode a result is posted and shown on no notify path`, async () => {
    // arrange
    const pi = strictPi();
    const ctx = contextIn(mode);
    const start: ForkStart = { ...START, mode };
    const forks = runnerEnding({ kind: "result", status: "completed", text: "Done." }, ctx, start);
    expectPost(pi, "/skill:demo-fork\n\nDone.", "completed");

    // act
    const result = await runTypedFork(pi, ctx, forks, start, SKILL, () => INLINE);

    // assert
    assert.deepStrictEqual(result, { action: "handled" });
    verify(pi);
    verify(ctx);
  });
}

test("NFR-2: a print-mode notice that throws gives one debug line and still handles the line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = strictPi();
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => {
    ui.notify("Done.", "info");
  })
    .thenThrow(new Error("UI gone"))
    .times(1);
  const ctx = printContext(pi, ui);
  const forks = runnerEnding(
    { kind: "result", status: "completed", text: "Done." },
    ctx,
    PRINT_START,
  );
  expectPost(pi, "/skill:demo-fork\n\nDone.", "completed");

  // act
  const result = await runTypedFork(pi, ctx, forks, PRINT_START, SKILL, () => INLINE);

  // assert
  assert.deepStrictEqual(
    { result, logged },
    { result: { action: "handled" }, logged: ["[fork] fork result not shown: UI gone"] },
  );
  verify(pi);
  verify(ui);
});

const TUI_START: ForkStart = { ...START, mode: "tui" };

const WAIT_STATUS = "/skill:demo-fork runs in a child. Press Escape to stop it.";

/**
 * A terminal context whose wait UI records into `log`, read `modeReads` and
 * `uiReads` times, and the terminal input handler that the wait UI subscribed.
 */
function terminalContext(
  log: unknown[],
  reads: { readonly mode: number; readonly ui: number } = { mode: 1, ui: 1 },
): {
  readonly ctx: ExtensionContext;
  readonly ui: ExtensionContext["ui"];
  readonly input: (data: string) => unknown;
} {
  const ctx = contextIn("tui", reads.mode);
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  let handler: ((data: string) => unknown) | undefined;
  when(() => ctx.hasUI)
    .thenReturn(true)
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(reads.ui);
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the recorder stands in for the method, so the order of the wait UI's calls and the posts can be compared
  when(() => ui.onTerminalInput)
    .thenReturn((listener) => {
      handler = listener;
      log.push(["listen"]);
      return () => {
        log.push(["unlisten"]);
      };
    })
    .times(1);
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the recorder stands in for the method, so the order of the wait UI's calls and the posts can be compared
  when(() => ui.setStatus)
    .thenReturn((key, text) => {
      log.push(["status", key, text]);
    })
    .times(2);
  return { ctx, ui, input: (data) => handler?.(data) };
}

/** A runner whose one fork records into `log` and then ends with `end`. */
function recordingRunner(log: unknown[], end: () => Promise<ForkEnd>): ForkRunner {
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() => forks.run)
    .thenReturn(() => {
      log.push(["run"]);
      return end();
    })
    .times(1);
  return forks;
}

function recordPosts(pi: ExtensionAPI, log: unknown[]): void {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the recorder stands in for the method, so the order of the wait UI's calls and the post can be compared
  when(() => pi.sendMessage)
    .thenReturn((message) => {
      log.push(["post", message.content, message.details]);
    })
    .times(1);
}

const WAIT_OPENED = [["listen"], ["status", "claude-fork", WAIT_STATUS], ["run"]];

const WAIT_CLOSED = [["unlisten"], ["status", "claude-fork", undefined]];

for (const { label, end, posted } of [
  {
    label: "a result",
    end: { kind: "result", status: "completed", text: "Done." },
    posted: [["post", "/skill:demo-fork\n\nDone.", { status: "completed" }]],
  },
  {
    label: "a launch",
    end: { kind: "launched", asyncId: "run-1" },
    posted: [
      ["post", "/skill:demo-fork\n\nRunning in the background as run-1", { status: "launched" }],
    ],
  },
  { label: "a shutdown", end: { kind: "shutdown" }, posted: [] },
] satisfies { label: string; end: ForkEnd; posted: unknown[] }[]) {
  test(`FMRUN-04: in the terminal the wait UI is shown during the fork and closed before ${label} is posted`, async () => {
    // arrange
    const pi = strictPi();
    const log: unknown[] = [];
    const { ctx, ui } = terminalContext(log);
    if (posted.length > 0) {
      recordPosts(pi, log);
    }

    const forks = recordingRunner(log, () => Promise.resolve(end));

    // act
    const result = await runTypedFork(pi, ctx, forks, TUI_START, SKILL, () => INLINE);

    // assert
    assert.deepStrictEqual(
      { result, log },
      { result: { action: "handled" }, log: [...WAIT_OPENED, ...WAIT_CLOSED, ...posted] },
    );
    verify(pi);
    verify(ctx);
    verify(ui);
  });
}

test("HTYP-08: in the terminal the wait UI closes before an inline end runs the skill and shows its notice", async () => {
  // arrange
  const pi = strictPi();
  const log: unknown[] = [];
  const { ctx, ui } = terminalContext(log, { mode: 2, ui: 2 });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the recorder stands in for the method, so the notice can be placed after the wait UI's calls
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      log.push(["notify", severity, message]);
    })
    .times(1);
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
  const forks = recordingRunner(log, () =>
    Promise.resolve({ kind: "inline", reason: "not-loaded" }),
  );

  // act
  const result = await runTypedFork(pi, ctx, forks, TUI_START, SKILL, () => {
    log.push(["inline"]);
    return INLINE;
  });

  // assert
  assert.deepStrictEqual(
    { result, log },
    {
      result: INLINE,
      log: [
        ...WAIT_OPENED,
        ...WAIT_CLOSED,
        ["inline"],
        [
          "notify",
          "warning",
          "The skill /skill:demo-fork ran in this session, not in a child.\n\npi-subagents did not answer.",
        ],
      ],
    },
  );
  verify(pi);
  verify(ctx);
  verify(ui);
});

test("NFR-2: in the terminal the wait UI closes when the fork throws", async () => {
  // arrange
  const pi = strictPi();
  const log: unknown[] = [];
  const { ctx, ui } = terminalContext(log);
  const forks = recordingRunner(log, () => Promise.reject(new Error("runner broke")));

  // act
  const run = runTypedFork(pi, ctx, forks, TUI_START, SKILL, () => INLINE);

  // assert
  await assert.rejects(run, new Error("runner broke"));
  assert.deepStrictEqual(log, [...WAIT_OPENED, ...WAIT_CLOSED]);
  verify(pi);
  verify(ui);
});

test("FMRUN-04: an Escape during the wait stops the fork, which posts Claude Code's interruption as cancelled", async () => {
  // arrange
  const pi = strictPi();
  const log: unknown[] = [];
  const { ctx, ui, input } = terminalContext(log);
  recordPosts(pi, log);
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() => forks.run)
    .thenReturn((start) => {
      log.push(["escape", input("\u001b")]);
      return Promise.resolve(
        start.stop?.aborted === true
          ? { kind: "result", status: "cancelled", text: "[Request interrupted by user]" }
          : { kind: "result", status: "completed", text: "Done." },
      );
    })
    .times(1);

  // act
  const result = await runTypedFork(pi, ctx, forks, TUI_START, SKILL, () => INLINE);

  // assert
  assert.deepStrictEqual(
    { result, log },
    {
      result: { action: "handled" },
      log: [
        ["listen"],
        ["status", "claude-fork", WAIT_STATUS],
        ["escape", { consume: true }],
        ...WAIT_CLOSED,
        ["post", "/skill:demo-fork\n\n[Request interrupted by user]", { status: "cancelled" }],
      ],
    },
  );
  verify(pi);
  verify(ui);
});

test("D-RG6-02: a shutdown end handles the line and posts nothing", async () => {
  // arrange
  const pi = strictPi();
  const ctx = contextIn("rpc");
  const forks = runnerEnding({ kind: "shutdown" }, ctx);

  // act
  const result = await runTypedFork(pi, ctx, forks, START, SKILL, () => {
    throw new Error("a shutdown end must not run the skill inline");
  });

  // assert
  assert.deepStrictEqual(result, { action: "handled" });
  verify(pi);
  verify(forks);
});

test("T-06-05 / D-RG6-02: registers the result renderer and ends every fork at shutdown", () => {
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
      details: { status: "completed" },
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

/** Registers the fork output on a strict API and returns the renderer it registered. */
function registeredRenderer(): Renderer | undefined {
  const pi = strictPi();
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
  return renderer.value;
}

function rendered(message: unknown): readonly string[] | undefined {
  const renderer = registeredRenderer();
  // A message of another shape stands for what a corrupt session file may give the renderer.
  const shown = renderer?.(
    message as Parameters<Renderer>[0],
    mock<Parameters<Renderer>[1]>({ exactParams: true, name: "render options" }),
    mock<Theme>({ exactParams: true, name: "theme" }),
  );
  return shown?.render(400);
}

function forkMessage(content: unknown): Readonly<Record<string, unknown>> {
  return {
    role: "custom",
    customType: "claude-fork-result",
    content,
    display: true,
    details: { status: "completed" },
    timestamp: 1,
  };
}

test("T-06-05: a result with an escape sequence and a NUL renders as plain text", () => {
  // arrange
  const message = forkMessage("/skill:demo-fork\n\n\u001b[31mred\u0000end");

  // act
  const shown = rendered(message);

  // assert
  assert.deepStrictEqual(shown, new Text("/skill:demo-fork\n\nred end").render(400));
});

test("T-06-05: a result longer than 2,000 graphemes is cut with the count of the rest", () => {
  // arrange
  const message = forkMessage("é".repeat(2_005));

  // act
  const shown = rendered(message);

  // assert
  assert.deepStrictEqual(shown, new Text(`${"é".repeat(2_000)}… (+5 chars)`).render(400));
});

for (const { label, message } of [
  {
    label: "a content that is not a string",
    message: forkMessage([{ type: "text", text: "Done." }]),
  },
  { label: "no details", message: { ...forkMessage("Done."), details: undefined } },
  { label: "a value that is no message", message: undefined },
  {
    label: "a content getter that throws",
    message: Object.defineProperty(forkMessage("Done."), "content", {
      get: () => {
        throw new Error("hostile getter");
      },
    }),
  },
]) {
  test(`T-06-07: a message with ${label} renders no text and does not throw`, () => {
    // arrange
    const input = message;

    // act
    const shown = rendered(input);

    // assert
    assert.deepStrictEqual(shown, new Text("").render(400));
  });
}
