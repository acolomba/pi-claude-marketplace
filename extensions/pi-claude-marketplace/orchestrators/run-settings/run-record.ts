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
// later `input` handler rewrote it, opens the record when its run starts, on
// its model too (D-RG7-04). An idle prompt drops the pending starts of an
// earlier prompt whose run never started; a prompt queued during a run keeps
// them.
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
// FMRUN-05 / D-RG7-04: while a typed start's switch holds, each open entry
// also names the model to restore and the model the record switched to last,
// and the first one comes before the switch. A session start whose last entry
// is open switches back first when the session is still on that model and
// Pi's registry holds the model to restore with a key, then heals the level.
// A forged entry can only switch the session to another of the user's own
// models with a key (T-07-07).
//
// FMRUN-05 / D-RG7-04: a typed start whose skill names a model that can run
// switches the session to it at its user message, before the first model
// call of the run, and the record keeps the session's model as the user last
// set it as the model to give back: the model that the session had when the
// record opened, or the model that the user picked last during the run, also
// across a later typed start. It reads the model and the level before it
// changes either, and a switch to the session's own model is left out,
// because Pi resets the level at every switch. At the end of the run that
// model comes back while the current model is still one that the record set
// and the user picked no model since the last typed start switched one, then
// the level. A start that the model makes never switches the model
// (D-RG7-01). D-RG7-05: each switch of the record holds its target in the
// mark, so the record's own `model_select` changes nothing, and any other one
// is the user's pick, also of the model that the record set.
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
import type { OwnModelSwitches } from "../../shared/own-model-switch.ts";
import type { RunSettingsEntry, SessionBranch } from "./run-entry.ts";

/** The record's operations, declared as properties so callers pass them by reference. */
export interface RunRecord {
  /**
   * Keeps a start that opens the record at the user message whose text is
   * `text`. `target` is the model that a typed start runs on (D-RG7-01).
   */
  readonly expect: (text: string, settings: RunSettings, target?: PiModel) => void;
  /** Predicts the model for the first call without opening or consuming a typed start. */
  readonly projectedModel: (
    prompt: string | undefined,
    current: PiModel | undefined,
  ) => PiModel | undefined;
  /**
   * Starts the first pending start whose text is `text`, or that `text`
   * starts with, for the model that runs it.
   */
  readonly messageStarted: (text: string, model: PiModel | undefined) => Promise<void>;
  /** Opens the record, or updates the open one, for the model that runs it. */
  readonly start: (settings: RunSettings, model: PiModel | undefined) => void;
  /**
   * Closes the record at the end of the run and drops every pending start.
   * `model` is the session's model at the end.
   */
  readonly settle: (model: PiModel | undefined) => Promise<void>;
  /** Drops every pending start when the user's input is idle, not queued into a run. */
  readonly inputArrived: (queued: boolean) => void;
  /**
   * Closes a record that is still open when a run starts, or waits for a
   * close still under way. For a user prompt, a pending start that `prompt`
   * equals or starts with waits for its message, and any other one opens the
   * record for the model that the close leaves, a typed one on its target
   * (D-RG7-04).
   */
  readonly runStarting: (prompt: string | undefined, model: PiModel | undefined) => Promise<void>;
  /**
   * Takes the level Pi set for a switch to `model` as the level the record
   * set, and the switch as the user's pick, the model that a later typed
   * start gives back, unless the switch is the record's own.
   */
  readonly modelSelected: (model: PiModel) => void;
  /** The tool limits of every start of the open record, each once; none while closed. */
  readonly limits: () => readonly string[];
  /**
   * Whether the open record's limits were too large for the variable, so a
   * background child it starts would not get them (D-RG5-07).
   */
  readonly agentLimitLost: () => boolean;
  /**
   * Drops the record and every pending start without touching the level,
   * then heals the model and the level that the last run settings entry of
   * `branch` left, for the session's model `model`. `lookup` gives the model
   * of Pi's registry that a provider and id name and that has a key.
   */
  readonly sessionStarted: (
    branch: SessionBranch,
    model: PiModel | undefined,
    lookup: (ref: { readonly provider: string; readonly id: string }) => PiModel | undefined,
  ) => Promise<void>;
}

/** A model as a session entry names it. */
interface ModelRef {
  readonly provider: string;
  readonly id: string;
}

type OpenEntry = Extract<RunSettingsEntry, { readonly state: "open" }>;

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
  /**
   * The session's model to give back, and each model a typed start switched
   * to, the last one first.
   */
  switched:
    | { readonly restoreModel: PiModel; readonly models: readonly [PiModel, ...PiModel[]] }
    | undefined;
  /** Whether the user picked a model since a typed start last switched one. */
  modelLeft: boolean;
  /** The model that the user picked last while the record was open. */
  lastPick: PiModel | undefined;
}

/** The last model that the user picked while a switch back of the record ran. */
interface PickWatch {
  pick: PiModel | undefined;
}

function sameModel(a: PiModel | undefined, b: ModelRef): boolean {
  return a?.provider === b.provider && a.id === b.id;
}

function modelRef(model: PiModel): ModelRef {
  return { provider: model.provider, id: model.id };
}

// An open entry with the level to restore and the level `set`, and the models
// of a switch that still holds.
function openEntry(record: OpenRecord, set: ThinkingLevel): RunSettingsEntry {
  const entry = { state: "open", restore: record.restore, set } as const;
  if (record.switched === undefined || record.modelLeft) {
    return entry;
  }

  return {
    ...entry,
    restoreModel: modelRef(record.switched.restoreModel),
    model: modelRef(record.switched.models[0]),
  };
}

// Whether the user picked a model since a typed start last switched one. A
// call reads the field again after an await, where Pi can run the user's pick.
function modelLeft(record: OpenRecord): boolean {
  return record.modelLeft;
}

// The pick that `watch` holds, which the watch then drops.
function takePick(watch: PickWatch): PiModel | undefined {
  const { pick } = watch;
  watch.pick = undefined;
  return pick;
}

// Whether `current` is a model that the record switched the session to.
function onSwitchedModel(record: OpenRecord, current: PiModel | undefined): boolean {
  return record.switched?.models.some((model) => sameModel(current, model)) === true;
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
 * variable alone. `ownSwitches` is the load's one mark of the extension's own
 * model switches (D-RG7-05).
 */
export function createRunRecord(
  pi: Pick<ExtensionAPI, "appendEntry" | "getThinkingLevel" | "setThinkingLevel" | "setModel">,
  {
    env = process.env,
    child = false,
    ownSwitches,
  }: {
    readonly env?: NodeJS.ProcessEnv;
    readonly child?: boolean;
    readonly ownSwitches: OwnModelSwitches;
  },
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
        switched: undefined,
        modelLeft: false,
        lastPick: undefined,
      };
    } else if (current !== (open.set ?? open.restore)) {
      open.restore = current;
      open.set = undefined;
    }

    return open;
  }

  // D-RG7-01: settings that hold only a model change nothing here, because
  // only a typed start switches the model.
  function start(settings: RunSettings, model: PiModel | undefined): void {
    if (settings.effort === undefined && settings.limits.length === 0) {
      return;
    }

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

    append(openEntry(record, level));
    record.entered = true;
    pi.setThinkingLevel(level);
    const kept = pi.getThinkingLevel();
    if (kept !== level) {
      append(openEntry(record, kept));
    }

    record.set = kept;
  }

  // NFR-2 / D-RG7-05: the one switch of the record, with the target in the
  // mark while Pi runs it. A switch that Pi refuses or that fails writes one
  // debug line and counts as no switch.
  async function switchModel(target: PiModel): Promise<boolean> {
    ownSwitches.begin(target);
    try {
      if (await pi.setModel(target)) {
        return true;
      }

      hookDebugLog("model switch failed: no configured key", "run-settings");
    } catch (err) {
      const kind = err instanceof Error ? err.name : typeof err;
      hookDebugLog(`model switch failed: ${kind}`, "run-settings");
    } finally {
      ownSwitches.end(target);
    }

    return false;
  }

  // D-RG7-04: switches the session back to the model that an open `entry`
  // names to restore, while the session's model `current` is still the model
  // the entry names, and only to a model that `lookup` finds with a key. A
  // lookup that throws writes one debug line and finds no model (NFR-2).
  async function healModel(
    entry: OpenEntry,
    current: PiModel | undefined,
    lookup: (ref: ModelRef) => PiModel | undefined,
  ): Promise<boolean> {
    if (
      entry.restoreModel === undefined ||
      entry.model === undefined ||
      !sameModel(current, entry.model)
    ) {
      return false;
    }

    let restoreModel: PiModel | undefined;
    try {
      restoreModel = lookup(entry.restoreModel);
    } catch (err) {
      const kind = err instanceof Error ? err.name : typeof err;
      hookDebugLog(`model heal skipped: lookup failed: ${kind}`, "run-settings");
      return false;
    }

    if (restoreModel === undefined) {
      hookDebugLog("model heal skipped: no model to restore with a key", "run-settings");
      return false;
    }

    return switchModel(restoreModel);
  }

  // FMRUN-05 / D-RG7-04: a typed start on `target` from the session's model
  // `current`. The open entry before the switch holds the level that Pi
  // replaces, and the effort is clamped against the target. The model to give
  // back is the model that the user picked last in the run, else the one that
  // the first typed start of the run switched from, and the start clears a
  // pick of the user since the last switch. Pi does not serialize two switches, so a pick
  // can land while the switch runs: when the switch then succeeds, the pick
  // becomes the model to give back, whichever of the two Pi ran last. A failed
  // switch keeps the target and any level Pi set in the record, so the end of
  // the run gives the session's model and level back if Pi took the target
  // anyway. Gives the model that the session is on after the start.
  async function typedStart(
    settings: RunSettings,
    target: PiModel,
    current: PiModel | undefined,
  ): Promise<PiModel | undefined> {
    if (current === undefined || sameModel(current, target)) {
      start(settings, current);
      return current;
    }

    const before = pi.getThinkingLevel();
    const record = openRecord(before);
    record.switched = {
      restoreModel: record.lastPick ?? record.switched?.restoreModel ?? current,
      models: [target, ...(record.switched?.models ?? [])],
    };
    record.modelLeft = false;
    append(openEntry(record, before));
    record.entered = true;
    const switched = await switchModel(target);
    const after = pi.getThinkingLevel();
    const pick = switched && modelLeft(record) ? record.lastPick : undefined;
    if (pick !== undefined) {
      record.switched = { ...record.switched, restoreModel: pick };
      record.modelLeft = false;
      hookDebugLog(
        "a model pick during the switch to the start's model becomes the model to give back",
        "run-settings",
      );
    }

    if (pick !== undefined || after !== before) {
      append(openEntry(record, after));
    }

    if (switched || after !== before) {
      record.set = after;
    }

    const model = switched ? target : current;
    start(settings, model);
    return model;
  }

  // Starts `entry` on the session's model `model`, and gives the model that
  // the session is on after the start.
  async function startPending(
    entry: PendingStart,
    model: PiModel | undefined,
  ): Promise<PiModel | undefined> {
    if (entry.target === undefined) {
      start(entry.settings, model);
      return model;
    }

    return typedStart(entry.settings, entry.target, model);
  }

  // One watch for each switch back under way, which holds the last model that
  // the user picked while Pi ran it.
  const pickWatches = new Set<PickWatch>();

  // D-RG7-04: the pick wins over the model to restore. The record switches
  // to the pick that `watch` holds, as an own switch, so its hooks do not run
  // twice, and the watch stays while it does, so a newer pick during that
  // switch wins in turn. The record cannot tell whether Pi already holds the
  // pick, so it always switches. Gives the model that the session is on after
  // the picks, from `model`, and whether the watch held a pick.
  async function followPicks(
    watch: PickWatch,
    model: PiModel | undefined,
  ): Promise<{ readonly model: PiModel | undefined; readonly picked: boolean }> {
    let current = model;
    let target = takePick(watch);
    const picked = target !== undefined;
    let line = "a model pick during the switch back wins over the model to restore";
    while (target !== undefined) {
      hookDebugLog(line, "run-settings");
      line = "a newer model pick during the switch to a pick wins over it";
      // eslint-disable-next-line no-await-in-loop -- D-RG7-04: a switch to a pick ends before the record reads the next pick
      if (await switchModel(target)) {
        current = target;
      }

      target = takePick(watch);
    }

    return { model: current, picked };
  }

  // D-RG7-04: switches the session from `current` back to `restoreModel`,
  // with no switch when the session is already on it (R3), then gives the
  // level back: the one to restore while the level `level`
  // that the end read is still the one the record set, else `level`. Pi does
  // not serialize two switches, so a pick of the user can land while the
  // switch back runs, and the record follows it. Pi's level for the pick
  // counts as the level the record set (D-RG5-02), so the level to restore
  // comes back. Gives the model that the session is on after it.
  async function switchBack(
    record: OpenRecord,
    restoreModel: PiModel,
    level: ThinkingLevel,
    current: PiModel | undefined,
  ): Promise<PiModel | undefined> {
    const watch: PickWatch = { pick: undefined };
    pickWatches.add(watch);
    const back = sameModel(current, restoreModel) || (await switchModel(restoreModel));
    const after = await followPicks(watch, back ? restoreModel : current);
    pickWatches.delete(watch);
    pi.setThinkingLevel(after.picked || level === record.set ? record.restore : level);
    return after.model;
  }

  // The closes that have not ended yet, the latest last.
  const closing = new Set<Promise<PiModel | undefined>>();

  // Closes the open record and gives the session's model that the close
  // leaves. The record is taken before the first await, so a later close finds
  // none and gives the model that the latest close still under way leaves
  // (D-RG5-01), or `current` when that close fails, because its own caller
  // reports the failure.
  async function close(current: PiModel | undefined): Promise<PiModel | undefined> {
    const record = open;
    open = undefined;
    clearChild();
    if (record === undefined) {
      const latest = [...closing].at(-1);
      return latest === undefined ? current : latest.catch(() => current);
    }

    const closed = closeRecord(record, current);
    closing.add(closed);
    try {
      return await closed;
    } finally {
      closing.delete(closed);
    }
  }

  // FMRUN-02 / NFR-2: a close at the start of a run that fails writes one
  // debug line and leaves the session's model `current`, so the run's starts
  // still open and their limits apply.
  async function closeAtRunStart(current: PiModel | undefined): Promise<PiModel | undefined> {
    try {
      return await close(current);
    } catch (err) {
      const kind = err instanceof Error ? err.name : typeof err;
      hookDebugLog(`the close at the run start failed: ${kind}`, "run-settings");
      return current;
    }
  }

  // While the current model is one that the record switched to and the user
  // picked no model since, the session's model comes back, then the level:
  // the one to restore while the level is still the one the record set, else
  // the level the user chose (D-RG7-04). Otherwise the level comes back while
  // the level the record set is still current. A closed entry follows an open
  // one.
  async function closeRecord(
    record: OpenRecord,
    current: PiModel | undefined,
  ): Promise<PiModel | undefined> {
    const level = pi.getThinkingLevel();
    let model = current;
    if (record.switched !== undefined && !record.modelLeft && onSwitchedModel(record, current)) {
      model = await switchBack(record, record.switched.restoreModel, level, current);
    } else if (record.set !== undefined && level === record.set) {
      pi.setThinkingLevel(record.restore);
    }

    if (record.entered) {
      append({ state: "closed" });
    }

    return model;
  }

  return {
    expect: (text, settings, target) => {
      pending.push({ text, settings, target });
    },
    projectedModel: (prompt, current) => {
      if (prompt === undefined || current === undefined) {
        return current;
      }

      // runStarting applies rewritten starts in order. Then messageStarted
      // applies the first matching start, which can override their model.
      const matching = pending.find((entry) => prompt.startsWith(entry.text));
      let model = current;
      for (const entry of pending) {
        if (!prompt.startsWith(entry.text)) {
          model = entry.target ?? model;
        }
      }

      return matching?.target ?? model;
    },
    messageStarted: async (text, model) => {
      const index = pending.findIndex((entry) => text.startsWith(entry.text));
      const [matched] = index === -1 ? [] : pending.splice(index, 1);
      if (matched !== undefined) {
        await startPending(matched, model);
      }
    },
    start,
    settle: async (model) => {
      pending.length = 0;
      await close(model);
    },
    inputArrived: (queued) => {
      if (!queued) {
        pending.length = 0;
      }
    },
    runStarting: async (prompt, model) => {
      let current = await closeAtRunStart(model);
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
        // eslint-disable-next-line no-await-in-loop -- D-RG5-01: each start reads the model and level that the start before it left
        current = await startPending(entry, current);
      }
    },
    modelSelected: (model) => {
      if (ownSwitches.isOwn(model)) {
        return;
      }

      for (const watch of pickWatches) {
        watch.pick = model;
      }

      const record = open;
      if (record === undefined) {
        return;
      }

      // The entry after a pick no longer names the models, so a session
      // start keeps the pick, and a later typed start gives the pick back.
      record.lastPick = model;
      let changed = false;
      if (record.switched !== undefined && !record.modelLeft) {
        record.modelLeft = true;
        changed = true;
      }

      if (record.set !== undefined) {
        const level = pi.getThinkingLevel();
        changed ||= level !== record.set;
        record.set = level;
      }

      if (changed) {
        append(openEntry(record, record.set ?? record.restore));
      }
    },
    limits: () => (open === undefined ? [] : [...open.limits]),
    agentLimitLost: () => open?.agentLimitLost === true,
    sessionStarted: async (branch, model, lookup) => {
      open = undefined;
      pending.length = 0;
      clearChild();
      const entry = lastRunSettingsEntry(branch);
      if (entry?.state !== "open") {
        return;
      }

      const level = pi.getThinkingLevel();
      const switched = await healModel(entry, model, lookup);
      const healed = level === entry.set ? entry.restore : level;
      if (switched || healed !== level) {
        pi.setThinkingLevel(healed);
      }

      append({ state: "closed" });
    },
  };
}
