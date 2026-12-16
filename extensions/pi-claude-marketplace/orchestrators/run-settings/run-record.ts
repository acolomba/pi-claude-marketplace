// orchestrators/run-settings/run-record.ts
//
// D-RG5-01 / FMRUN-03: one record per run holds what the skills and commands
// that started in the run changed. A later start in the same run updates the
// record, so the last effort wins, and nothing comes back before the run
// ends.
//
// FMRUN-01: a typed start waits as a pending start, keyed on the text that
// the `input` handler returned, and opens the record at the `message_start`
// of that user message. A level set at `input` would leak when Pi's model or
// auth check fails, because such a prompt gives no run and no end.
//
// D-RG5-02: an effort that the model lacks goes down to the nearest level the
// model supports above `off`; with none, Pi's own clamp chooses. At the end of
// the run the session's level comes back only while the current level is
// still the one the record set, so a level that the user chose during the run
// stays.

import { thinkingLevelAtOrBelow } from "../../platform/pi-api.ts";

import type { RunSettings } from "../../domain/run-settings.ts";
import type { ExtensionAPI, PiModel, ThinkingLevel } from "../../platform/pi-api.ts";

/** The record's operations, declared as properties so callers pass them by reference. */
export interface RunRecord {
  /** Keeps a start that opens the record at the user message whose text is `text`. */
  readonly expect: (text: string, settings: RunSettings) => void;
  /**
   * Starts the first pending start whose text is `text`, or that `text`
   * starts with, for the model that runs it.
   */
  readonly messageStarted: (text: string, model: PiModel | undefined) => void;
  /** Opens the record, or updates the open one, for the model that runs it. */
  readonly start: (settings: RunSettings, model: PiModel | undefined) => void;
  /** Closes the record at the end of the run and drops every pending start. */
  readonly settle: () => void;
}

interface PendingStart {
  readonly text: string;
  readonly settings: RunSettings;
}

interface OpenRecord {
  /** The session's level when the record opened. */
  readonly restore: ThinkingLevel;
  /** The level Pi kept when the record set one last, if it set one. */
  set: ThinkingLevel | undefined;
}

/** Creates an empty record. Creating it calls nothing on `pi`. */
export function createRunRecord(
  pi: Pick<ExtensionAPI, "getThinkingLevel" | "setThinkingLevel">,
): RunRecord {
  let open: OpenRecord | undefined;
  const pending: PendingStart[] = [];

  function start(settings: RunSettings, model: PiModel | undefined): void {
    const current = pi.getThinkingLevel();
    const record = open ?? { restore: current, set: undefined };
    open = record;
    if (settings.effort === undefined) {
      return;
    }

    const level = thinkingLevelAtOrBelow(model, settings.effort) ?? settings.effort;
    if (level !== current) {
      pi.setThinkingLevel(level);
      record.set = pi.getThinkingLevel();
    }
  }

  return {
    expect: (text, settings) => {
      pending.push({ text, settings });
    },
    messageStarted: (text, model) => {
      const index = pending.findIndex((entry) => text.startsWith(entry.text));
      const [matched] = index === -1 ? [] : pending.splice(index, 1);
      if (matched !== undefined) {
        start(matched.settings, model);
      }
    },
    start,
    settle: () => {
      const record = open;
      open = undefined;
      pending.length = 0;
      if (record?.set !== undefined && pi.getThinkingLevel() === record.set) {
        pi.setThinkingLevel(record.restore);
      }
    },
  };
}
