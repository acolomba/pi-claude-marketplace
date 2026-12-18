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
// stays. A later start in the run compares the level too: when the user chose
// another level since the record last set one, that level becomes the one to
// restore.
//
// FMRUN-03: a run can also end with no `agent_settled`, when its
// `before_agent_start` fails, so the next run closes a record still open when
// it starts. A typed start whose text no user message matched, because a
// later `input` handler rewrote it, opens the record when its run starts. An
// idle prompt drops the pending starts of an earlier prompt whose run never
// started; a prompt queued during a run keeps them.
//
// D-RG5-02: a model switch during the run makes Pi set the level for the new
// model, so the record takes that level as the one it set, and the session's
// level still comes back at the end.
//
// FMRUN-02 / D-RG5-01: the tool limits of every start in the run add up, and
// they end with the record. They live in memory only: after a killed Pi the
// run is over, so no limit applies.
//
// D-RG5-02 / FMRUN-03: before the record sets a level it appends an open
// session entry with the level to restore and the level it sets, and when it
// closes a record that appended one it appends a closed entry. A session that
// starts again after a killed Pi heals from the last such entry.
//
// D-RG5-07: a main Pi's record puts its limits in the variable that a
// pi-subagents background child reads at load, and removes it at every close
// and at every session start. A child's record never touches it, because a
// runner holds several child sessions in one process. When the limits are too
// large for the variable, the record reports it, and the run's Agent calls
// are refused while it is open, because its limits could not follow.

import { supportedThinkingLevels, thinkingLevelAtOrBelow } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { clearChildLimits, writeChildLimits } from "./child-limits.ts";
import { lastRunSettingsEntry, RUN_SETTINGS_ENTRY_TYPE } from "./run-entry.ts";

import type { RunSettings } from "../../domain/run-settings.ts";
import type { ExtensionAPI, PiModel, ThinkingLevel } from "../../platform/pi-api.ts";
import type { RunSettingsEntry, SessionBranch } from "./run-entry.ts";

/** The record's operations, declared as properties so callers pass them by reference. */
export interface RunRecord {
  /**
   * Keeps a start that opens the record at the user message whose text is
   * `text`. `target` is the model that a typed start runs on (D-RG7-01).
   */
  readonly expect: (text: string, settings: RunSettings, target?: PiModel) => void;
  /**
   * Starts the first pending start whose text is `text`, or that `text`
   * starts with, for the model that runs it.
   */
  readonly messageStarted: (text: string, model: PiModel | undefined) => void;
  /** Opens the record, or updates the open one, for the model that runs it. */
  readonly start: (settings: RunSettings, model: PiModel | undefined) => void;
  /** Closes the record at the end of the run and drops every pending start. */
  readonly settle: () => void;
  /** Drops every pending start when the user's input is idle, not queued into a run. */
  readonly inputArrived: (queued: boolean) => void;
  /**
   * Closes a record that is still open when a run starts. For a user prompt,
   * a pending start that `prompt` equals or starts with waits for its
   * message, and any other one opens the record for `model`.
   */
  readonly runStarting: (prompt: string | undefined, model: PiModel | undefined) => void;
  /** Takes the level Pi set for a model switch as the level the record set. */
  readonly modelSelected: () => void;
  /** The tool limits of every start of the open record, each once; none while closed. */
  readonly limits: () => readonly string[];
  /**
   * Whether the open record's limits were too large for the variable, so a
   * background child it starts would not get them (D-RG5-07).
   */
  readonly agentLimitLost: () => boolean;
  /**
   * Drops the record and every pending start without touching the level,
   * then heals the level that the last run settings entry of `branch` left.
   */
  readonly sessionStarted: (branch: SessionBranch) => void;
}

interface PendingStart {
  readonly text: string;
  readonly settings: RunSettings;
  readonly target: PiModel | undefined;
}

interface OpenRecord {
  /** The level to give the session back when the run ends. */
  restore: ThinkingLevel;
  /** The level Pi kept when the record set one last, if it set one. */
  set: ThinkingLevel | undefined;
  /** Whether the record appended an open session entry. */
  entered: boolean;
  /** The tool limits of every start of the run. */
  readonly limits: Set<string>;
  /** Whether the last write of the limits to the variable was too large. */
  agentLimitLost: boolean;
}

// D-RG5-02: Pi holds a model that cannot think at `off` whatever level it is
// set to, so a start for it changes no level and appends no entry.
function cannotThink(model: PiModel | undefined): boolean {
  return model !== undefined && supportedThinkingLevels(model).every((level) => level === "off");
}

/**
 * Creates an empty record. Creating it calls nothing on `pi` and reads
 * nothing of `env`, the environment whose variable carries the limits to a
 * background child; `child` tells a record of such a child, which leaves the
 * variable alone.
 */
export function createRunRecord(
  pi: Pick<ExtensionAPI, "appendEntry" | "getThinkingLevel" | "setThinkingLevel">,
  {
    env = process.env,
    child = false,
  }: { readonly env?: NodeJS.ProcessEnv; readonly child?: boolean } = {},
): RunRecord {
  let open: OpenRecord | undefined;
  const pending: PendingStart[] = [];

  function clearChild(): void {
    if (!child) {
      clearChildLimits(env);
    }
  }

  function append(entry: RunSettingsEntry): void {
    // eslint-disable-next-line no-restricted-syntax -- D-RG5-02: a session state entry, not an output; JOUT-01 covers the notification entries
    pi.appendEntry(RUN_SETTINGS_ENTRY_TYPE, entry);
  }

  // The open record, with a level that the user chose since the record last
  // set one as the level to restore.
  function openRecord(current: ThinkingLevel): OpenRecord {
    if (open === undefined) {
      open = {
        restore: current,
        set: undefined,
        entered: false,
        limits: new Set(),
        agentLimitLost: false,
      };
    } else if (current !== (open.set ?? open.restore)) {
      open.restore = current;
      open.set = undefined;
    }

    return open;
  }

  function start(settings: RunSettings, model: PiModel | undefined): void {
    const current = pi.getThinkingLevel();
    const record = openRecord(current);
    const known = record.limits.size;
    for (const limit of settings.limits) {
      record.limits.add(limit);
    }

    if (!child && record.limits.size > known) {
      record.agentLimitLost = writeChildLimits(env, [...record.limits]) === "too-large";
    }

    if (settings.effort === undefined || cannotThink(model)) {
      return;
    }

    const level = thinkingLevelAtOrBelow(model, settings.effort) ?? settings.effort;
    if (level === current) {
      return;
    }

    append({ state: "open", restore: record.restore, set: level });
    record.entered = true;
    pi.setThinkingLevel(level);
    const kept = pi.getThinkingLevel();
    if (kept !== level) {
      append({ state: "open", restore: record.restore, set: kept });
    }

    record.set = kept;
  }

  // Closes the open record: the session gets its level back while the level
  // the record set is still current, and a closed entry follows an open one.
  function close(): void {
    const record = open;
    open = undefined;
    clearChild();
    if (record === undefined) {
      return;
    }

    if (record.set !== undefined && pi.getThinkingLevel() === record.set) {
      pi.setThinkingLevel(record.restore);
    }

    if (record.entered) {
      append({ state: "closed" });
    }
  }

  return {
    expect: (text, settings, target) => {
      pending.push({ text, settings, target });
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
      pending.length = 0;
      close();
    },
    inputArrived: (queued) => {
      if (!queued) {
        pending.length = 0;
      }
    },
    runStarting: (prompt, model) => {
      close();
      if (prompt === undefined) {
        return;
      }

      const waiting = pending.filter((entry) => prompt.startsWith(entry.text));
      const unmatched = pending.filter((entry) => !waiting.includes(entry));
      pending.splice(0, pending.length, ...waiting);
      for (const entry of unmatched) {
        hookDebugLog(
          "before_agent_start opened a start that no user message matched",
          "run-settings",
        );
        start(entry.settings, model);
      }
    },
    modelSelected: () => {
      const record = open;
      if (record?.set === undefined) {
        return;
      }

      const level = pi.getThinkingLevel();
      if (level !== record.set) {
        append({ state: "open", restore: record.restore, set: level });
        record.set = level;
      }
    },
    limits: () => (open === undefined ? [] : [...open.limits]),
    agentLimitLost: () => open?.agentLimitLost === true,
    sessionStarted: (branch) => {
      open = undefined;
      pending.length = 0;
      clearChild();
      const entry = lastRunSettingsEntry(branch);
      if (entry?.state !== "open") {
        return;
      }

      if (pi.getThinkingLevel() === entry.set) {
        pi.setThinkingLevel(entry.restore);
      }

      append({ state: "closed" });
    },
  };
}
