// edge/fork-wait-ui.ts
//
// FMRUN-04: while a typed fork waits in Pi's terminal, the footer says how to
// stop it, and a lone Escape stops it, as Escape interrupts a fork in Claude
// Code. RPC, JSON, and print mode have no terminal input, so nothing there
// shows the wait or stops it. NFR-2: a failed read or write of the UI leaves
// one debug line and never ends the fork.

import { matchesKey } from "@earendil-works/pi-tui";

import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import type { ExtensionContext } from "../platform/pi-api.ts";

const STATUS_KEY = "claude-fork";

/** The open wait UI of one typed fork. */
export interface ForkWaitUi {
  /** Removes the input listener and the status. A second call does nothing. */
  readonly close: () => void;
}

const NO_WAIT_UI: ForkWaitUi = { close: () => undefined };

function attempt(failure: string, act: () => void): void {
  try {
    act();
  } catch (error) {
    hookDebugLog(`${failure}: ${errorMessage(error)}`, "fork");
  }
}

/**
 * Shows that the typed fork `shown` waits, and aborts `stop` at a lone Escape,
 * until `close`. Only Pi's terminal with a UI shows it.
 */
export function openForkWaitUi(
  ctx: Pick<ExtensionContext, "mode" | "hasUI" | "ui">,
  shown: string,
  stop: AbortController,
): ForkWaitUi {
  if (ctx.mode !== "tui" || !ctx.hasUI) {
    return NO_WAIT_UI;
  }

  const { ui } = ctx;
  let unsubscribe: (() => void) | undefined;
  // The status goes up only once the listener is in place, so it never names
  // a key that stops nothing.
  attempt("fork wait not shown", () => {
    unsubscribe = ui.onTerminalInput((data) => {
      // T-06-34: Escape alone, in each form a terminal sends it: one byte, or
      // a longer sequence once Pi turns on the terminal's extended key reports.
      // Other special keys start with the same byte, and they pass on.
      if (!matchesKey(data, "escape")) {
        return undefined;
      }

      stop.abort();
      return { consume: true };
    });
    ui.setStatus(STATUS_KEY, `${shown} runs in a child. Press Escape to stop it.`);
  });
  let open = true;
  return {
    close: () => {
      if (!open) {
        return;
      }

      open = false;
      attempt("fork wait not removed", () => {
        unsubscribe?.();
      });
      attempt("fork wait not removed", () => {
        ui.setStatus(STATUS_KEY, undefined);
      });
    },
  };
}
