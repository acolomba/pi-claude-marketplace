// bridges/agents/grant-rewrite.ts
//
// One pass over a scope's agents index that brings the generated agent files
// in line with what the load finds. It asks two questions of each row:
//
//   - MGRT-01 / D-MB-03: does the file hold the grant form of the active MCP
//     implementation? Installing or removing pi-mcp-adapter runs no plugin
//     command, so only the load can swap the forms.
//   - D-PO2-05: does the file hold the option values of this load? pi-subagents
//     reads the file itself, so only the load can write a changed value.
//
// The agents index stores each form a row's agent renders to (its
// frontmatter block, warnings, and dropped tools) and names the form the file
// holds. The body is the same under both forms. So a swap replaces the
// recorded block at the start of the file, a changed value replaces the body
// after it, and neither touches the other part.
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
//      before the index save, so a lock lost on the way writes nothing more
//      (D-06). It re-reads the index and saves nothing when the re-read drops
//      a corrupt row: a save would lose that row and orphan its file
//      (T-04-13).
//   3. A row is rewritten only after containment (NFR-10): its target lies
//      inside `<scopeRoot>/agents/` and is named `<generatedName>.md`. Each
//      stored form in use must carry the `---` frame and the generated marker
//      before the recorded one is matched or the active one written (AG-4).
//      Rows arrive as `AgentsIndexRow` (AGENTIDXFORM-01), so every row records
//      an implementation and stores that implementation's form. A row whose
//      pair the load could not read is an AG-4 corruption, so its scope is
//      left (T-04-13). A row whose two stored blocks are the same is no swap.
//   4. A file is rewritten only when it starts with the recorded block byte
//      for byte; a file that starts with the active block keeps that block,
//      and its row is fixed; anything else (edited by the user, missing,
//      foreign) is left (AG-5). The match is `startsWith` on the stored block,
//      never a search for `---`, because a body may hold a `---` line. The
//      body is written only while its hash is the stored one, so a body that
//      the user edited keeps its bytes, also when its block is swapped.
//   5. The new file is written under `agents-staging/` and renamed over the
//      target (NFR-1), never as a temporary file inside the watched agents
//      folder. One rename holds a new block and a new body. The index is saved
//      last, so a failure before the save heals at the next load.
//   6. A row that stores no grant forms is never translated (RMV-05): the
//      load drops it as a corruption, so its file and its scope's other rows
//      stay as they are, and only `reset` rebuilds an index an earlier
//      release wrote. A row that stores no option body keeps its body
//      (D-PO2-08).
//   7. Silent: the locked pass debug-logs every candidate it leaves with a
//      reason, and `needsAgentRewrite` debug-logs a candidate whose target
//      fails containment or whose file it cannot read. Both write on the `mcp`
//      channel, name the agent and never a value (D-PO1-09), and nothing
//      reaches the user (RECON-05).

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

import { GENERATED_AGENT_MARKER } from "./marker.ts";
import { nextOptionBody } from "./option-body.ts";

import type { McpImplementationId } from "../../domain/mcp-implementation.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { AgentGrantForm, AgentsIndexRow } from "../../persistence/agents-index-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { RemovalOps } from "../../shared/fs-utils.ts";
import type { AgentOptionBody } from "./option-body.ts";

/**
 * The option values of the plugin of a row, or `undefined` when its record
 * gives none. The row then keeps its body.
 */
export type AgentOptionsLookup = (row: AgentsIndexRow) => ResolvedOptions | undefined;

/** What a pass over the rows brings the files in line with. */
export interface AgentRewriteInput {
  /** The active MCP implementation; `undefined` swaps no grant form. */
  readonly active: McpImplementationId | undefined;
  /** Gives the option values; called only for an index with a stored option body. */
  readonly loadOptions: () => Promise<AgentOptionsLookup>;
}

/** What the judgment of a row reads beside the row and its file. */
interface RowFacts {
  readonly active: McpImplementationId | undefined;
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

/** The two forms a candidate row swaps between. */
interface FormSwap {
  /** The form the row records its file holds. */
  readonly recorded: AgentGrantForm;
  /** The active implementation's form. */
  readonly active: AgentGrantForm;
}

/**
 * The swap when the row stores the active form. AG-11 / GRANTFORMGAP-01: a
 * row may store no form for the active implementation; it then has no swap.
 * RMV-05: neither has a row whose two blocks are the same, so its file and
 * row stay as they are.
 */
function swapTo(
  recorded: AgentGrantForm,
  active: AgentGrantForm | undefined,
): FormSwap | undefined {
  if (active === undefined || active.frontmatter === recorded.frontmatter) {
    return undefined;
  }

  return { recorded, active };
}

/** The form that the row records its file holds, which is always stored (AGENTIDXFORM-01). */
function recordedForm(row: AgentsIndexRow): AgentGrantForm {
  return row.mcpImplementation === "adapter" ? row.mcpForms.adapter : row.mcpForms.builtin;
}

/**
 * A row's stored forms when the row records another form than `active` and
 * stores a different active one.
 */
function storedSwap(
  row: AgentsIndexRow,
  active: McpImplementationId | undefined,
): FormSwap | undefined {
  return active === undefined || row.mcpImplementation === active
    ? undefined
    : swapTo(recordedForm(row), row.mcpForms[active]);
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
  const swap = storedSwap(row, facts.active);
  const options = row.optionBody === undefined ? undefined : facts.optionsOf?.(row);
  const option =
    row.optionBody === undefined || options === undefined
      ? undefined
      : { stored: row.optionBody, options };
  return swap === undefined && option === undefined ? undefined : { swap, option };
}

/** What the file and the row of a candidate become, or why both stay. */
type RowJudgment =
  | { readonly kind: "change"; readonly text: string; readonly row: AgentsIndexRow }
  | { readonly kind: "leave"; readonly reason?: string };

/**
 * The block that a candidate file starts with, or why the file is left (AG-5).
 * A stored form that is not a generated block is never matched or written
 * (AG-4): an empty recorded block would match every file and prepend the
 * active block to it.
 */
function heldBlock(
  recorded: string,
  active: string | undefined,
  text: string,
): { readonly block: string } | { readonly reason: string } {
  const blocks = active === undefined ? [recorded] : [recorded, active];
  if (!blocks.every(isGeneratedBlock)) {
    return { reason: "a stored grant form is malformed" };
  }

  const block = blocks.find((stored) => text.startsWith(stored));
  return block === undefined ? { reason: "the file holds neither stored form" } : { block };
}

/** The row once it records the form and the option body that its file holds. */
function rowFor(
  row: AgentsIndexRow,
  active: McpImplementationId | undefined,
  swap: FormSwap | undefined,
  optionBody: AgentOptionBody | undefined,
): AgentsIndexRow {
  const swapped =
    active === undefined || swap === undefined ? row : rowForActive(row, active, swap);
  return optionBody === undefined || optionBody === row.optionBody
    ? swapped
    : { ...swapped, optionBody };
}

/**
 * What `row` and the text of its file become. Both passes ask this one
 * function, so the unlocked check never finds work that the locked pass does
 * not do.
 */
function judgeRow(
  row: AgentsIndexRow,
  task: RowTask,
  active: McpImplementationId | undefined,
  text: string,
): RowJudgment {
  const recorded = recordedForm(row).frontmatter;
  const held = heldBlock(recorded, task.swap?.active.frontmatter, text);
  if ("reason" in held) {
    return { kind: "leave", reason: held.reason };
  }

  const body = text.slice(held.block.length);
  const next =
    task.option === undefined
      ? { body, stored: undefined }
      : nextOptionBody(task.option.stored, body, task.option.options);
  const nextRow = rowFor(row, active, task.swap, next?.stored);
  if (nextRow !== row) {
    const block = task.swap?.active.frontmatter ?? recorded;
    return { kind: "change", text: block + (next?.body ?? body), row: nextRow };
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

/**
 * Whether the locked pass changes `row`; read without the lock. A candidate
 * whose target fails containment or whose file cannot be read is no work,
 * and it writes one `mcp` debug line (RECON-05).
 */
async function isRewritable(
  locations: ScopedLocations,
  row: AgentsIndexRow,
  facts: RowFacts,
): Promise<boolean> {
  const task = taskOf(row, facts);
  if (task === undefined) {
    return false;
  }

  try {
    await assertRowContained(locations, row);
    const text = await readFile(row.targetPath, "utf8");
    return judgeRow(row, task, facts.active, text).kind === "change";
  } catch (err) {
    hookDebugLog(`agent ${row.generatedName}: rewrite check skipped: ${errorMessage(err)}`, "mcp");
    return false;
  }
}

/**
 * MGRT-01 / D-PO2-05: true when the locked pass would change some row of the
 * scope's agents index: a row whose file needs the active grant form or a
 * changed option value, and that this extension wrote. Reads without the lock;
 * a missing index is no work, and nothing is created.
 */
export async function needsAgentRewrite(
  locations: ScopedLocations,
  input: AgentRewriteInput,
): Promise<boolean> {
  const index = await loadAgentsIndex(locations);
  if (hasCorruptRow(locations, index.corruptions)) {
    return false;
  }

  const optionsOf = await optionsLookupFor(index.agents, input);
  const rewritable = await Promise.all(
    index.agents.map((row) => isRewritable(locations, row, { active: input.active, optionsOf })),
  );
  return rewritable.includes(true);
}

/**
 * NFR-1: writes `content` under the staging folder and renames it over the
 * row's target while the state lock is still held (D-06).
 */
async function replaceAgentFile(
  run: RewriteRun,
  row: AgentsIndexRow,
  content: string,
): Promise<void> {
  await mkdir(run.stagingDir, { recursive: true });
  const staged = path.join(run.stagingDir, `${row.generatedName}.md`);
  await assertPathInside(run.stagingDir, staged, "staged agent file");
  await writeFile(staged, content, "utf8");
  run.assertLockHeld();
  await rename(staged, row.targetPath);
}

/** The row once it records `active`, with that form's warnings and dropped tools. */
function rowForActive(
  row: AgentsIndexRow,
  active: McpImplementationId,
  swap: FormSwap,
): AgentsIndexRow {
  return {
    ...row,
    ...storedGrantForms(active, swap.active, swap.recorded),
    warnings: [...swap.active.warnings],
    droppedTools: [...swap.active.droppedTools],
  };
}

/**
 * Brings one candidate's file in line and returns the row to save; the row
 * itself when the file is left. Throws when containment or the read fails.
 */
async function rewriteCandidate(
  run: RewriteRun,
  row: AgentsIndexRow,
  task: RowTask,
): Promise<AgentsIndexRow> {
  await assertRowContained(run.locations, row);
  const text = await readFile(row.targetPath, "utf8");
  const judgment = judgeRow(row, task, run.active, text);
  if (judgment.kind === "leave") {
    if (judgment.reason !== undefined) {
      hookDebugLog(`agent ${row.generatedName}: ${judgment.reason}`, "mcp");
    }

    return row;
  }

  if (judgment.text !== text) {
    await replaceAgentFile(run, row, judgment.text);
  }

  return judgment.row;
}

/**
 * One row's outcome: rewritten, fixed, or left; a failure leaves the row. A
 * lost state lock ends the pass instead (D-06).
 */
async function rewriteRow(run: RewriteRun, row: AgentsIndexRow): Promise<AgentsIndexRow> {
  const task = taskOf(row, run);
  if (task === undefined) {
    return row;
  }

  try {
    return await rewriteCandidate(run, row, task);
  } catch (err) {
    if (err instanceof StateLockCompromisedError) {
      throw err;
    }

    hookDebugLog(`agent ${row.generatedName}: rewrite skipped: ${errorMessage(err)}`, "mcp");
    return row;
  }
}

/**
 * Rewrites every candidate row, then saves the index last when a row changed
 * and the state lock is still held (D-06).
 */
async function rewriteRows(run: RewriteRun, rows: readonly AgentsIndexRow[]): Promise<void> {
  const next: AgentsIndexRow[] = [];
  for (const row of rows) {
    // eslint-disable-next-line no-await-in-loop -- one rename at a time, each settled before the index save
    next.push(await rewriteRow(run, row));
  }

  if (next.some((row, i) => row !== rows[i])) {
    run.assertLockHeld();
    await saveAgentsIndex(run.locations, { schemaVersion: 1, agents: next });
  }
}

/**
 * MGRT-01 / D-MB-03 / D-PO2-05: brings each candidate agent file in line with
 * the active grant form and the option values of `input`, and saves the index
 * last. The caller holds the scope's state lock and passes its
 * `assertLockHeld`, which this calls before each rename and before the save; a
 * lost lock rejects with its error (D-06). Reports nothing to the user; skips
 * are debug-logged.
 */
export async function rewriteAgents(
  locations: ScopedLocations,
  input: AgentRewriteInput,
  ops: RemovalOps,
  assertLockHeld: () => void,
): Promise<void> {
  const index = await loadAgentsIndex(locations);
  if (hasCorruptRow(locations, index.corruptions)) {
    return;
  }

  const optionsOf = await optionsLookupFor(index.agents, input);
  const stagingDir = path.join(locations.agentsStagingDir, randomUUID());
  try {
    await rewriteRows(
      { locations, stagingDir, active: input.active, optionsOf, assertLockHeld },
      index.agents,
    );
  } finally {
    const leak = await cleanupStaging(ops, stagingDir, "agents staging directory");
    if (leak !== undefined) {
      hookDebugLog(leak, "mcp");
    }
  }
}
