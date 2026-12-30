// bridges/agents/grant-rewrite.ts
//
// One pass over a scope's agents index that brings the generated agent files
// in line with what the load finds. It asks three questions of each row:
//
//   - MGRT-01 / D-MB-03: does the file hold the grant form of the active MCP
//     implementation? Installing or removing pi-mcp-adapter runs no plugin
//     command, so only the load can swap the forms.
//   - D-PO5-04: does the file grant each server as the server runs now? Under
//     pi-mcp-adapter, a saved secret can take a server's entry away after the
//     file was written, and an update can bring it back.
//   - D-PO2-05: does the file hold the option values of this load? pi-subagents
//     reads the file itself, so only the load can write a changed value.
//
// The agents index stores each form a row's agent renders to (its
// frontmatter block, warnings, and dropped tools) and names the form the file
// holds. While a server that the agent grants has no entry, the file holds a
// third form, and the row stores that one too (`memoryForm`). `memory-grants.ts`
// makes it from the stored adapter form. The body is the same under every form.
// So a swap replaces the block at the start of the file, a changed value replaces
// the body after it, and neither touches the other part.
//
// Invariants:
//   1. `needsAgentRewrite` reads without the state lock and writes nothing, so
//      a scope with nothing to rewrite never takes the lock and a scope with
//      no index stays absent. It asks `judgeRow` about each candidate's file,
//      as the locked pass does, so it counts a row only when the locked pass
//      would change it. A row the locked pass leaves (an edited, missing, or
//      foreign file, a malformed stored form, or any row of an index with a
//      corrupt row) would otherwise take the lock again at every load.
//   2. `rewriteAgents` runs under the caller's state lock (this bridge cannot
//      take it) and calls the caller's `assertLockHeld` before each rename and
//      before each index save, so a lock lost on the way writes nothing more
//      (D-06). It re-reads the index and saves nothing when the re-read drops
//      a corrupt row: a save would lose that row and orphan its file
//      (T-04-13).
//   3. A row is rewritten only after containment (NFR-10): its target lies
//      inside `<scopeRoot>/agents/` and is named `<generatedName>.md`. Each
//      form in use must carry the `---` frame and the generated marker before
//      the recorded one is matched or the wanted one written (AG-4).
//      Rows arrive as `AgentsIndexRow` (AGENTIDXFORM-01), so every row records
//      an implementation and stores that implementation's form. A row whose
//      pair the load could not read is an AG-4 corruption, so its scope is
//      left (T-04-13). A row whose wanted block is the recorded one is no swap,
//      unless it still stores what a save told the user (D-PO5-04), and a row whose servers nobody can tell keeps its form (D-PO5-04).
//   4. A file is rewritten only when it starts with the recorded block byte
//      for byte, or, for a row with a memory form, with the block that the form
//      comes from; a file that starts with the wanted block keeps that block,
//      and its row is fixed; anything else (edited by the user, missing,
//      foreign) is left (AG-5). The match is `startsWith` on the stored block,
//      never a search for `---`, because a body may hold a `---` line. The
//      body is written only while its hash is a stored one, so a body that
//      the user edited keeps its bytes, also when its block is swapped.
//   5. The new file is written under `agents-staging/` and renamed over the
//      target (NFR-1), never as a temporary file inside the watched agents
//      folder. One rename holds a new block and a new body. A file that
//      changed after the pass judged it is left.
//      NFR-3: the index names the body that a file holds at each moment. So a
//      pass judges every row first, then saves each new body's hash beside the
//      hash of the held one, then renames, then saves the final rows, each
//      with the one hash of the text that its file holds. A pass that stops in
//      between leaves both hashes, and a later load settles the row. A pass
//      that changes no body saves only once, because a file may hold the
//      recorded or the wanted block (invariant 4).
//   6. A row that stores no grant forms is never translated (RMV-05): the
//      load drops it as a corruption, so its file and its scope's other rows
//      stay as they are, and only `reset` rebuilds an index an earlier
//      release wrote. A row that stores no option body keeps its body
//      (D-PO2-08).
//   7. The locked pass shows nothing itself. It returns one notice for each
//      grant that a file now leaves out and that the user does not know of yet
//      (D-PO5-04), once the index is saved. It debug-logs every candidate it leaves with a
//      reason, and `needsAgentRewrite` debug-logs a candidate whose target
//      fails containment or whose file it cannot read. Both write on the `mcp`
//      channel, name the agent and never a value (D-PO1-09), and nothing here
//      else reaches the user (RECON-05). `outdatedAgents` gives a caller that did not
//      get the lock the names for a notice of its own. It leaves out a row whose
//      file holds the right text already, because only the index is behind then.

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  loadAgentsIndex,
  saveAgentsIndex,
  storedGrantForms,
} from "../../persistence/agents-index-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage, StateLockCompromisedError } from "../../shared/errors.ts";
import { cleanupStaging } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import { readGeneratedAgentGrants } from "./frontmatter.ts";
import { GENERATED_AGENT_MARKER } from "./marker.ts";
import { memoryGrantForm, newLeftOutNotices } from "./memory-grants.ts";
import { nextOptionBody } from "./option-body.ts";

import type { McpImplementationId } from "../../domain/mcp-implementation.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type {
  AgentGrantForm,
  AgentMemoryForm,
  AgentsIndexRow,
} from "../../persistence/agents-index-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { RemovalOps } from "../../shared/fs-utils.ts";
import type { McpAgentGrantLeftOutNotice } from "../../shared/notification-types.ts";
import type { AgentOptionBody } from "./option-body.ts";

/**
 * D-PO5-04: the keys of the servers of a row's plugin that have no entry, or
 * `undefined` when nobody can tell. The row then keeps its grant form.
 */
export type MemoryServersLookup = (
  row: Pick<AgentsIndexRow, "plugin" | "marketplace">,
) => ReadonlySet<string> | undefined;

/**
 * The option values of the plugin of a row, or `undefined` when its record
 * gives none. The row then keeps its body.
 */
export type AgentOptionsLookup = (row: AgentsIndexRow) => ResolvedOptions | undefined;

/** What a pass over the rows brings the files in line with. */
export interface AgentRewriteInput {
  /** The active MCP implementation; `undefined` swaps no grant form. */
  readonly active: McpImplementationId | undefined;
  /** Asked only while pi-mcp-adapter is active. */
  readonly memoryServersOf: MemoryServersLookup;
  /** Gives the option values; called only for an index with a stored option body. */
  readonly loadOptions: () => Promise<AgentOptionsLookup>;
}

/** What the judgment of a row reads beside the row and its file. */
interface RowFacts extends Pick<AgentRewriteInput, "active" | "memoryServersOf"> {
  /** Absent for an index with no stored option body. */
  readonly optionsOf: AgentOptionsLookup | undefined;
}

/** One locked rewrite pass over a scope's agents index. */
interface RewriteRun extends RowFacts {
  readonly locations: ScopedLocations;
  /** This pass's folder under `agents-staging/`. */
  readonly stagingDir: string;
  /** D-06: throws StateLockCompromisedError once the caller's state lock is lost. */
  readonly assertLockHeld: () => void;
}

/** What the swap of a grant form writes. */
interface FormSwap {
  /** The block that the file gets. */
  readonly block: string;
  /** The row once it records the form of that block. */
  readonly row: AgentsIndexRow;
}

/**
 * The form that the row records its file holds, which is always stored
 * (AGENTIDXFORM-01): its memory form when it has one (D-PO5-04).
 */
function recordedForm(row: AgentsIndexRow): AgentGrantForm {
  return row.mcpImplementation === "adapter"
    ? (row.memoryForm ?? row.mcpForms.adapter)
    : row.mcpForms.builtin;
}

/**
 * The row once its file holds the form of `id`, with that form's warnings and
 * dropped tools. The row keeps both stored forms, and it has a memory form only
 * when the file holds that one (D-PO5-04). What a save told the user is then
 * settled, so the row stores that no longer. AG-11 / GRANTFORMGAP-01: a row may
 * store no form of `id`, and then there is no such row.
 */
function rowHolding(
  { memoryForm: _former, toldLeftOut: _told, ...row }: AgentsIndexRow,
  id: McpImplementationId,
  memoryForm?: AgentMemoryForm,
): AgentsIndexRow | undefined {
  const base = row.mcpForms[id];
  if (base === undefined) {
    return undefined;
  }

  const { warnings, droppedTools } = memoryForm ?? base;
  return {
    ...row,
    ...storedGrantForms(id, base, row.mcpForms[id === "adapter" ? "builtin" : "adapter"]),
    ...(memoryForm !== undefined && { memoryForm }),
    warnings: [...warnings],
    droppedTools: [...droppedTools],
  };
}

/** The row once its file holds the form that this load wants, or `undefined` when it wants none. */
function wantedRow(
  row: AgentsIndexRow,
  { active, memoryServersOf }: RowFacts,
): AgentsIndexRow | undefined {
  if (active !== "adapter") {
    return active === undefined ? undefined : rowHolding(row, active);
  }

  const base = row.mcpForms.adapter;
  const servers = memoryServersOf(row);
  if (base === undefined || servers === undefined) {
    // D-PO5-04: nobody can tell which servers have an entry, so a file that
    // holds a form of pi-mcp-adapter keeps it.
    return row.mcpImplementation === "adapter" ? undefined : rowHolding(row, "adapter");
  }

  return rowHolding(row, "adapter", memoryGrantForm(base, servers));
}

/**
 * The swap of a row whose file needs another block. RMV-05: a row whose wanted
 * block is the recorded one has none, so its file and its row stay as they are.
 * Only a row that stores what a save told the user changes then, because the file
 * does not wait for another form any more (D-PO5-04).
 */
function swapOf(row: AgentsIndexRow, facts: RowFacts): FormSwap | undefined {
  const wanted = wantedRow(row, facts);
  if (wanted === undefined) {
    return undefined;
  }

  const block = recordedForm(wanted).frontmatter;
  return block === recordedForm(row).frontmatter && row.toldLeftOut === undefined
    ? undefined
    : { block, row: wanted };
}

/** AG-4: a block this bridge wrote opens and closes with `---` and carries the marker. */
function isGeneratedBlock(block: string): boolean {
  return (
    block.startsWith("---\n") && block.endsWith("\n---\n") && block.includes(GENERATED_AGENT_MARKER)
  );
}

/** What a row needs of its file: another block, another body, or both. */
interface RowTask {
  /** The swap of the frontmatter block (MGRT-01). */
  readonly swap: FormSwap | undefined;
  /** The stored option body and the values of this load (D-PO2-05). */
  readonly option:
    { readonly stored: AgentOptionBody; readonly options: ResolvedOptions } | undefined;
}

/** The task of a row, or `undefined` for a row whose file the pass need not read. */
function taskOf(row: AgentsIndexRow, facts: RowFacts): RowTask | undefined {
  const swap = swapOf(row, facts);
  const options = row.optionBody === undefined ? undefined : facts.optionsOf?.(row);
  const option =
    row.optionBody === undefined || options === undefined
      ? undefined
      : { stored: row.optionBody, options };
  return swap === undefined && option === undefined ? undefined : { swap, option };
}

/** What the file and the row of a candidate become, or why both stay. */
type RowJudgment =
  | {
      readonly kind: "change";
      readonly text: string;
      /** The row that the index must hold before the file changes (NFR-3). */
      readonly announced: AgentsIndexRow;
      /** The row once the file holds `text`. */
      readonly row: AgentsIndexRow;
      /** The row when the file could not change; it records the old form and text. */
      readonly kept: AgentsIndexRow;
    }
  | { readonly kind: "leave"; readonly reason?: string };

/**
 * The block that a candidate file starts with, or why the file is left (AG-5).
 * A stored form that is not a generated block is never matched or written
 * (AG-4): an empty recorded block would match every file and prepend the
 * wanted block to it. The file of a row with a memory form can hold the stored
 * block that the form comes from, when a pass stopped before it saved the index
 * (D-PO5-04).
 */
function heldBlock(
  row: AgentsIndexRow,
  swap: FormSwap | undefined,
  text: string,
): { readonly block: string } | { readonly reason: string } {
  const memoryBase = row.memoryForm === undefined ? undefined : row.mcpForms.adapter?.frontmatter;
  const blocks = [recordedForm(row).frontmatter, swap?.block, memoryBase].filter(
    (block) => block !== undefined,
  );
  if (!blocks.every(isGeneratedBlock)) {
    return { reason: "a stored grant form is malformed" };
  }

  const block = blocks.find((stored) => text.startsWith(stored));
  return block === undefined ? { reason: "the file holds neither stored form" } : { block };
}

/** The row with `optionBody`; the row itself when it stores that already. */
function withStoredBody(
  row: AgentsIndexRow,
  optionBody: AgentOptionBody | undefined,
): AgentsIndexRow {
  return optionBody === undefined || optionBody === row.optionBody ? row : { ...row, optionBody };
}

/**
 * What `row` and the text of its file become. Both passes ask this one
 * function, so the unlocked check never finds work that the locked pass does
 * not do.
 */
function judgeRow(row: AgentsIndexRow, { swap, option }: RowTask, text: string): RowJudgment {
  const held = heldBlock(row, swap, text);
  if ("reason" in held) {
    return { kind: "leave", reason: held.reason };
  }

  const body = text.slice(held.block.length);
  const next =
    option === undefined
      ? { body, announced: undefined, stored: undefined, kept: undefined }
      : nextOptionBody(option.stored, body, option.options);
  const nextRow = withStoredBody(swap?.row ?? row, next?.stored);
  if (nextRow !== row) {
    const block = swap?.block ?? recordedForm(row).frontmatter;
    return {
      kind: "change",
      text: block + (next?.body ?? body),
      announced: withStoredBody(row, next?.announced),
      row: nextRow,
      kept: withStoredBody(row, next?.kept),
    };
  }

  return next === undefined
    ? { kind: "leave", reason: "the user edited the text, so it keeps its option values" }
    : { kind: "leave" };
}

/** NFR-10: the row's target lies in the scope's agents folder under its own name. */
async function assertRowContained(locations: ScopedLocations, row: AgentsIndexRow): Promise<void> {
  await assertPathInside(locations.agentsDir, row.targetPath, "agent target path");
  if (path.basename(row.targetPath) !== `${row.generatedName}.md`) {
    throw new Error(`agent target ${row.targetPath} is not named ${row.generatedName}.md`);
  }
}

/** The text of the row's file, once the row passed containment. */
async function readContained(locations: ScopedLocations, row: AgentsIndexRow): Promise<string> {
  await assertRowContained(locations, row);
  return readFile(row.targetPath, "utf8");
}

/** T-04-13: an index with a corrupt row is left whole, so no row of it is rewritten. */
function hasCorruptRow(locations: ScopedLocations, corruptions: readonly string[]): boolean {
  if (corruptions.length === 0) {
    return false;
  }

  hookDebugLog(
    `agent grants of ${locations.scope} scope left: the agents index has a corrupt row`,
    "mcp",
  );
  return true;
}

/** The options lookup of a pass; reads nothing for an index with no stored option body. */
async function optionsLookupFor(
  rows: readonly AgentsIndexRow[],
  input: AgentRewriteInput,
): Promise<AgentOptionsLookup | undefined> {
  return rows.some((row) => row.optionBody !== undefined) ? await input.loadOptions() : undefined;
}

/** The change of a row and its file. */
interface RowChange extends Extract<RowJudgment, { readonly kind: "change" }> {
  /** The text that the pass judged. */
  readonly held: string;
}

/** A row that the locked pass would change, with its change. */
interface PendingRow {
  readonly row: AgentsIndexRow;
  readonly change: RowChange;
}

/**
 * What the locked pass changes about `row`, or `undefined`; read without the
 * lock. A candidate whose target fails containment or whose file cannot be read
 * is no work, and it writes one `mcp` debug line (RECON-05).
 */
async function pendingRow(
  locations: ScopedLocations,
  row: AgentsIndexRow,
  facts: RowFacts,
): Promise<PendingRow | undefined> {
  const task = taskOf(row, facts);
  if (task === undefined) {
    return undefined;
  }

  try {
    const held = await readContained(locations, row);
    const judgment = judgeRow(row, task, held);
    return judgment.kind === "change" ? { row, change: { ...judgment, held } } : undefined;
  } catch (err) {
    hookDebugLog(`agent ${row.generatedName}: rewrite check skipped: ${errorMessage(err)}`, "mcp");
    return undefined;
  }
}

/** The rows of the scope's agents index that the locked pass would change; read without the lock. */
async function pendingRows(
  locations: ScopedLocations,
  input: AgentRewriteInput,
): Promise<readonly PendingRow[]> {
  const index = await loadAgentsIndex(locations);
  if (hasCorruptRow(locations, index.corruptions)) {
    return [];
  }

  const optionsOf = await optionsLookupFor(index.agents, input);
  const pending = await Promise.all(
    index.agents.map((row) => pendingRow(locations, row, { ...input, optionsOf })),
  );
  return pending.filter((row) => row !== undefined);
}

/**
 * MGRT-01 / D-PO2-05: true when the locked pass would change some row of the
 * scope's agents index: a row whose file needs the active grant form or a
 * changed option value, and that this extension wrote. A row whose file is right
 * and whose record is behind counts too. Reads without the lock; a missing index
 * is no work, and nothing is created.
 */
export async function needsAgentRewrite(
  locations: ScopedLocations,
  input: AgentRewriteInput,
): Promise<boolean> {
  return (await pendingRows(locations, input)).length > 0;
}

/** An agent, by its plugin and the name that its file declares, such as `demo:runner`. */
export interface OutdatedAgent {
  readonly plugin: string;
  readonly agent: string;
}

/**
 * D-PO5-04: the agents whose files hold another text than the locked pass would
 * write now, for a caller that did not get the lock. An agent whose file is right
 * is not among them, also when its index row is behind. Reads without the lock,
 * as `needsAgentRewrite` does.
 */
export async function outdatedAgents(
  locations: ScopedLocations,
  input: AgentRewriteInput,
): Promise<readonly OutdatedAgent[]> {
  const rows = await pendingRows(locations, input);
  return rows
    .filter(({ change }) => change.text !== change.held)
    .map(({ row }) => ({
      plugin: row.plugin,
      agent: readGeneratedAgentGrants(recordedForm(row).frontmatter).name,
    }));
}

/** What the pass does with one row. */
interface RowPlan {
  /** The row that the index holds while the files change (NFR-3). */
  readonly announced: AgentsIndexRow;
  /** Absent for a row that the pass leaves. */
  readonly change?: RowChange;
}

/**
 * NFR-1: writes the new text under the staging folder and renames it over the
 * row's target while the state lock is still held (D-06). Throws when the file
 * no longer holds the text that the pass judged, so an edit of the user stays.
 */
async function replaceAgentFile(
  run: RewriteRun,
  row: AgentsIndexRow,
  { held, text }: RowChange,
): Promise<void> {
  await mkdir(run.stagingDir, { recursive: true });
  const staged = path.join(run.stagingDir, `${row.generatedName}.md`);
  await assertPathInside(run.stagingDir, staged, "staged agent file");
  await writeFile(staged, text, "utf8");
  if ((await readContained(run.locations, row)) !== held) {
    throw new Error("the file changed during the rewrite");
  }

  run.assertLockHeld();
  await rename(staged, row.targetPath);
}

/** Judges one row and writes nothing; a row that cannot be judged is left. */
async function planRow(run: RewriteRun, row: AgentsIndexRow): Promise<RowPlan> {
  const task = taskOf(row, run);
  if (task === undefined) {
    return { announced: row };
  }

  try {
    const held = await readContained(run.locations, row);
    const judgment = judgeRow(row, task, held);
    if (judgment.kind === "change") {
      return { announced: judgment.announced, change: { ...judgment, held } };
    }

    if (judgment.reason !== undefined) {
      hookDebugLog(`agent ${row.generatedName}: ${judgment.reason}`, "mcp");
    }
  } catch (err) {
    hookDebugLog(`agent ${row.generatedName}: rewrite skipped: ${errorMessage(err)}`, "mcp");
  }

  return { announced: row };
}

/**
 * Brings one row's file in line and returns the row to save. A failure keeps
 * the file, and the row records the old form and text again. A lost state lock
 * ends the pass instead (D-06).
 */
async function applyPlan(run: RewriteRun, { announced, change }: RowPlan): Promise<AgentsIndexRow> {
  if (change === undefined) {
    return announced;
  }

  if (change.text === change.held) {
    return change.row;
  }

  try {
    await replaceAgentFile(run, announced, change);
    return change.row;
  } catch (err) {
    if (err instanceof StateLockCompromisedError) {
      throw err;
    }

    hookDebugLog(`agent ${announced.generatedName}: rewrite skipped: ${errorMessage(err)}`, "mcp");
    return change.kept;
  }
}

/** Saves `next` when a row differs from `saved` and the state lock is still held (D-06). */
async function saveChangedRows(
  run: RewriteRun,
  saved: readonly AgentsIndexRow[],
  next: readonly AgentsIndexRow[],
): Promise<void> {
  if (next.some((row, i) => row !== saved[i])) {
    run.assertLockHeld();
    await saveAgentsIndex(run.locations, { schemaVersion: 1, agents: [...next] });
  }
}

/**
 * Rewrites every candidate row. NFR-3: the index announces each new body
 * before the first rename, and records what each file holds after the last. It
 * returns the notices on the grants that the files leave out now.
 */
async function rewriteRows(
  run: RewriteRun,
  rows: readonly AgentsIndexRow[],
): Promise<readonly McpAgentGrantLeftOutNotice[]> {
  const plans = await Promise.all(rows.map((row) => planRow(run, row)));
  const announced = plans.map((plan) => plan.announced);
  await saveChangedRows(run, rows, announced);

  const next: AgentsIndexRow[] = [];
  const notices: McpAgentGrantLeftOutNotice[] = [];
  for (const plan of plans) {
    // eslint-disable-next-line no-await-in-loop -- one rename at a time, each settled before the index save
    const row = await applyPlan(run, plan);
    next.push(row);
    notices.push(...newLeftOutNotices(run.locations.scope, plan.announced, row));
  }

  await saveChangedRows(run, announced, next);
  return notices;
}

/**
 * MGRT-01 / D-MB-03 / D-PO2-05: brings each candidate agent file in line with
 * the active grant form and the option values of `input`, and saves the index
 * last. When a body changes, it also saves the index before the first rename
 * (NFR-3). The caller holds the scope's state lock and passes its
 * `assertLockHeld`, which this calls before each rename and each save; a lost
 * lock rejects with its error (D-06). Skips are debug-logged. It shows nothing and
 * returns one notice for each agent and server whose tools a file leaves out now
 * and the user does not know of yet (D-PO5-04).
 */
export async function rewriteAgents(
  locations: ScopedLocations,
  input: AgentRewriteInput,
  ops: RemovalOps,
  assertLockHeld: () => void,
): Promise<readonly McpAgentGrantLeftOutNotice[]> {
  const index = await loadAgentsIndex(locations);
  if (hasCorruptRow(locations, index.corruptions)) {
    return [];
  }

  const optionsOf = await optionsLookupFor(index.agents, input);
  const stagingDir = path.join(locations.agentsStagingDir, randomUUID());
  try {
    return await rewriteRows(
      { ...input, locations, stagingDir, optionsOf, assertLockHeld },
      index.agents,
    );
  } finally {
    const leak = await cleanupStaging(ops, stagingDir, "agents staging directory");
    if (leak !== undefined) {
      hookDebugLog(leak, "mcp");
    }
  }
}
