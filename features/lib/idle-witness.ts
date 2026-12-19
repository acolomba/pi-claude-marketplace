import { appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that gives an idle notification scenario its end
 * (D-RG9-01). A scenario that proves the `idle_prompt` hook ran once, or not
 * at all, cannot wait a fixed time, so it waits for this extension's witness
 * line instead: four delays after the last chance for the hook to run, by
 * which time a hook that was due has run, and a second run would show.
 *
 * It logs one `settled` line at each `agent_settled`. A chance to run is each
 * `agent_settled` and each `subagent:async-complete` on Pi's event bus, and
 * each one replaces the one timer that writes the `witness` line. It reads the
 * delay from the variable the extension reads, at each chance, and schedules
 * nothing when the variable holds no whole number of at least 1, so a
 * scenario that forgot the variable fails at its wait. A new run and the
 * session's end clear the timer. The timer is unref'd, so it never keeps Pi
 * alive.
 *
 * It loads after the real extension, so at a run's end its `settled` line is
 * written after the idle clock armed, and a step that acts on that line acts
 * after the arm.
 */
export const IDLE_WITNESS_EXTENSION = fileURLToPath(import.meta.url);
export const IDLE_WITNESS_LOG = "idle-witness.jsonl";

const DELAY_VARIABLE = "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS";
const DELAYS_UNTIL_WITNESS = 4;

function appendLine(line: Readonly<Record<string, unknown>>): void {
  const file = path.join(harnessDirectory(process.env.HOME ?? ""), IDLE_WITNESS_LOG);
  appendFileSync(file, `${JSON.stringify(line)}\n`);
}

function delayMs(): number | undefined {
  const text = process.env[DELAY_VARIABLE] ?? "";
  const value = Number(text);
  return /^\d+$/.test(text) && value >= 1 ? value : undefined;
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function idleWitness(pi: ExtensionAPI): void {
  let timer: NodeJS.Timeout | undefined;
  const clear = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };

  const chance = (): void => {
    clear();
    const delay = delayMs();
    if (delay !== undefined) {
      timer = setTimeout(() => {
        timer = undefined;
        appendLine({ kind: "witness" });
      }, DELAYS_UNTIL_WITNESS * delay);
      timer.unref();
    }
  };

  pi.on("agent_settled", (event) => {
    appendLine({ kind: "settled", aborted: event.aborted });
    chance();
  });
  pi.on("agent_start", clear);
  pi.on("session_shutdown", clear);
  pi.events.on("subagent:async-complete", chance);
}
