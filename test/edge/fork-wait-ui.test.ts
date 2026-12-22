import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { openForkWaitUi } from "../../extensions/pi-claude-marketplace/edge/fork-wait-ui.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { ExtensionContext } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type TerminalInputHandler = Parameters<ExtensionContext["ui"]["onTerminalInput"]>[0];

type WaitContext = Pick<ExtensionContext, "mode" | "hasUI" | "ui">;

const STATUS = "/skill:demo-fork runs in a child. Press Escape to stop it.";

/** A terminal context with a UI, read once at the open. */
function terminal(ui: ExtensionContext["ui"]): WaitContext {
  const ctx = mock<WaitContext>({ exactParams: true, name: "context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.hasUI)
    .thenReturn(true)
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  return ctx;
}

/** A UI that takes one handler and shows the status, and gives the handler back. */
function subscribingUi(): {
  readonly ui: ExtensionContext["ui"];
  readonly handler: { readonly value: TerminalInputHandler | undefined };
} {
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const handler = It.willCapture<TerminalInputHandler>("terminal input handler");
  when(() => ui.onTerminalInput(handler))
    .thenReturn(() => undefined)
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", STATUS);
  })
    .thenReturn()
    .times(1);
  return { ui, handler };
}

for (const { label, data } of [
  { label: "the escape byte", data: "\u001b" },
  { label: "a Kitty protocol sequence", data: "\u001b[27u" },
  { label: "a modifyOtherKeys sequence", data: "\u001b[27;1;27~" },
]) {
  test(`FMRUN-04: in the terminal a lone Escape sent as ${label} stops the fork and is consumed`, () => {
    // arrange
    const { ui, handler } = subscribingUi();
    const ctx = terminal(ui);
    const stop = new AbortController();
    openForkWaitUi(ctx, "/skill:demo-fork", stop);

    // act
    const consumed = handler.value?.(data);

    // assert
    assert.deepStrictEqual(
      { consumed, aborted: stop.signal.aborted },
      {
        consumed: { consume: true },
        aborted: true,
      },
    );
    verify(ctx);
    verify(ui);
  });
}

for (const { label, data } of [
  { label: "an arrow key", data: "\u001b[A" },
  { label: "a letter", data: "q" },
  { label: "Shift and Escape", data: "\u001b[27;2u" },
]) {
  test(`T-06-34: in the terminal ${label} passes on and does not stop the fork`, () => {
    // arrange
    const { ui, handler } = subscribingUi();
    const ctx = terminal(ui);
    const stop = new AbortController();
    openForkWaitUi(ctx, "/skill:demo-fork", stop);

    // act
    const consumed = handler.value?.(data);

    // assert
    assert.deepStrictEqual(
      { consumed, aborted: stop.signal.aborted },
      {
        consumed: undefined,
        aborted: false,
      },
    );
    verify(ui);
  });
}

test("FMRUN-04: closing removes the input listener and the status once, and a second close does nothing", () => {
  // arrange
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const log: string[] = [];
  when(() => ui.onTerminalInput(It.willCapture<TerminalInputHandler>("handler")))
    .thenReturn(() => {
      log.push("unsubscribe");
    })
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", STATUS);
  })
    .thenReturn()
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = terminal(ui);
  const wait = openForkWaitUi(ctx, "/skill:demo-fork", new AbortController());

  // act
  wait.close();
  wait.close();

  // assert
  assert.deepStrictEqual(log, ["unsubscribe"]);
  verify(ctx);
  verify(ui);
});

for (const mode of ["rpc", "json", "print"] as const) {
  test(`FMRUN-04: in ${mode} mode nothing is shown, nothing listens, and the close does nothing`, () => {
    // arrange
    const ctx = mock<WaitContext>({ exactParams: true, name: "context" });
    when(() => ctx.mode)
      .thenReturn(mode)
      .times(1);
    const stop = new AbortController();

    // act
    openForkWaitUi(ctx, "/skill:demo-fork", stop).close();

    // assert
    assert.strictEqual(stop.signal.aborted, false);
    verify(ctx);
  });
}

test("FMRUN-04: a terminal context without a UI shows nothing and listens to nothing", () => {
  // arrange
  const ctx = mock<WaitContext>({ exactParams: true, name: "context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.hasUI)
    .thenReturn(false)
    .times(1);
  const stop = new AbortController();

  // act
  openForkWaitUi(ctx, "/skill:demo-fork", stop).close();

  // assert
  assert.strictEqual(stop.signal.aborted, false);
  verify(ctx);
});

test("NFR-2: a subscribe that throws gives one debug line, shows no status, and the close still clears it", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ui.onTerminalInput(It.willCapture<TerminalInputHandler>("handler")))
    .thenThrow(new Error("no terminal"))
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = terminal(ui);

  // act
  openForkWaitUi(ctx, "/skill:demo-fork", new AbortController()).close();

  // assert
  assert.deepStrictEqual(logged, ["[fork] fork wait not shown: no terminal"]);
  verify(ui);
});

test("NFR-2: a status that throws gives one debug line, and the close still removes the listener", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const log: string[] = [];
  when(() => ui.onTerminalInput(It.willCapture<TerminalInputHandler>("handler")))
    .thenReturn(() => {
      log.push("unsubscribe");
    })
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", STATUS);
  })
    .thenThrow(new Error("no footer"))
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = terminal(ui);

  // act
  openForkWaitUi(ctx, "/skill:demo-fork", new AbortController()).close();

  // assert
  assert.deepStrictEqual(
    { logged, log },
    {
      logged: ["[fork] fork wait not shown: no footer"],
      log: ["unsubscribe"],
    },
  );
  verify(ui);
});

test("NFR-2: an unsubscribe that throws gives one debug line, and the close still clears the status", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ui.onTerminalInput(It.willCapture<TerminalInputHandler>("handler")))
    .thenReturn(() => {
      throw new Error("listener gone");
    })
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", STATUS);
  })
    .thenReturn()
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = terminal(ui);
  const wait = openForkWaitUi(ctx, "/skill:demo-fork", new AbortController());

  // act
  wait.close();

  // assert
  assert.deepStrictEqual(logged, ["[fork] fork wait not removed: listener gone"]);
  verify(ui);
});
