// persistence/agents-index-io.ts
//
// AG-2 / AG-4 / D-07: load + save for agents-index.json. ENOENT-on-missing
// returns an empty index, file-level corruption throws, per-row corruption
// drops the row + accumulates messages into corruptions[] for the
// caller to surface.
//
// GEN-01: the index keeps its constant `schemaVersion` 1. A change to its
// format raises the state generation (`STATE_SCHEMA_VERSION`) instead.
//
// AG-4 discipline:
//   File-level (parse fail / missing schemaVersion / schemaVersion ≠ 1
//                / missing or non-array `agents` field) -> THROW.
//   Per-row (TypeBox Check fails on a single row) -> DROP row, push
//                                                    corruption message.
//
// Wire field name `agents:`; see agents-index-schema.ts for the rationale
// and AGENTS_INDEX_VALIDATOR rejection of `entries:`.
//
// AGENTIDXFORM-01 / RMV-05: every row stores its grant pair
// (`mcpImplementation` and `mcpForms`), and `loadAgentsIndex` returns each
// row as an `AgentsIndexRow`, whose type requires the stored form of the
// implementation the row records. A row without the pair fails the schema,
// and a row whose `mcpForms` leaves out the form of its `mcpImplementation`
// fails the pair check; only a hand edit or an earlier release writes either,
// and both are AG-4 corruptions: the row is dropped and its message joins
// `corruptions`. `saveAgentsIndex` takes only `AgentsIndexRow` rows and
// writes them as the schema's `AgentsIndex`, schemaVersion 1.
//
// IMPLEMENTATION NOTE: this module derives the on-disk path from
// `loc.extensionRoot` rather than `loc.agentsIndexPath`.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { atomicWriteJson } from "../shared/atomic-json.ts";
import { errorMessage } from "../shared/errors.ts";

import {
  AGENTS_INDEX_ENTRY_VALIDATOR,
  AGENTS_INDEX_VALIDATOR,
  type AgentsIndex,
  type AgentsIndexEntry,
} from "./agents-index-schema.ts";

import type { McpImplementationId } from "../domain/mcp-implementation.ts";
import type { ScopedLocations } from "./locations.ts";

/** MGRT-01: one implementation's stored grant form of an agent. */
export type AgentGrantForm = NonNullable<AgentsIndexEntry["mcpForms"]["adapter"]>;

/** D-PO5-04: the form of an agent file while a server that the agent grants has no entry. */
export type AgentMemoryForm = NonNullable<AgentsIndexEntry["memoryForm"]>;

/**
 * AGENTIDXFORM-01: a stored grant pair. `mcpImplementation` names the form
 * the agent file holds, or the one that the row's `memoryForm` comes from
 * (D-PO5-04), and `mcpForms` always stores that form. It stores
 * the other implementation's form when that form maps the agent's tools
 * (AG-11).
 */
export type StoredGrantForms =
  | {
      readonly mcpImplementation: "adapter";
      readonly mcpForms: { readonly adapter: AgentGrantForm; readonly builtin?: AgentGrantForm };
    }
  | {
      readonly mcpImplementation: "builtin";
      readonly mcpForms: { readonly builtin: AgentGrantForm; readonly adapter?: AgentGrantForm };
    };

/**
 * AGENTIDXFORM-01: an agents-index row as the extension reads and writes it.
 * The type requires the stored form of the implementation a row records.
 * Field names and JSON shape are the on-disk ones, so every such row is a
 * valid `AgentsIndexEntry`.
 */
export type AgentsIndexRow = Omit<AgentsIndexEntry, "mcpImplementation" | "mcpForms"> &
  StoredGrantForms;

/**
 * AGENTIDXFORM-01: builds a stored pair. The file holds `heldForm`, the form
 * of `held`. `otherForm` is the other implementation's form; it is undefined
 * when that implementation maps the agent's tools to nothing (AG-11).
 */
export function storedGrantForms(
  held: McpImplementationId,
  heldForm: AgentGrantForm,
  otherForm: AgentGrantForm | undefined,
): StoredGrantForms {
  if (held === "adapter") {
    return {
      mcpImplementation: "adapter",
      mcpForms: { adapter: heldForm, ...(otherForm === undefined ? {} : { builtin: otherForm }) },
    };
  }

  return {
    mcpImplementation: "builtin",
    mcpForms: { builtin: heldForm, ...(otherForm === undefined ? {} : { adapter: otherForm }) },
  };
}

/** The agents-index document `saveAgentsIndex` writes. */
export interface AgentsIndexDocument {
  readonly schemaVersion: 1;
  readonly agents: readonly AgentsIndexRow[];
}

/**
 * In-memory shape returned by loadAgentsIndex.
 *
 * Adds `corruptions` -- a frozen, per-row warning list the caller
 * surfaces via warnings[] in the bridge CommitResult.
 *
 * `corruptions` is NOT persisted: saveAgentsIndex writes only the
 * schemaVersion and the rows of the AgentsIndexDocument it takes.
 */
export interface LoadedAgentsIndex extends AgentsIndexDocument {
  readonly corruptions: readonly string[];
}

/** Path to agents-index.json given a ScopedLocations bundle. */
function agentsIndexPathFor(loc: ScopedLocations): string {
  return path.join(loc.extensionRoot, "agents-index.json");
}

/** AGENTIDXFORM-01: whether `mcpForms` stores the form of the row's `mcpImplementation`. */
function hasMatchedGrantForms(row: AgentsIndexEntry): row is AgentsIndexRow {
  return row.mcpForms[row.mcpImplementation] !== undefined;
}

/** AG-4: the corruption message of the dropped row `i`. */
function droppedRow(indexPath: string, i: number, detail: string): string {
  return `${indexPath}.agents[${String(i)}]: row failed schema validation (entry dropped) -- ${detail}`;
}

/** First validator error formatted as a single-line message. */
function firstEntryErrorDetail(value: unknown): string {
  const errors = AGENTS_INDEX_ENTRY_VALIDATOR.Errors(value);
  const first = errors[0];
  if (!first) {
    return "(no detail available)";
  }

  return `${first.instancePath || "<root>"}: ${first.message}`;
}

/**
 * AG-2 / AG-4: load agents-index.json with file-level-throw,
 * per-row-soft-fail discipline.
 *
 * Behavior:
 *   ENOENT (missing file) -> return empty index (NOT throw; AG-2 first-run).
 *   Parse failure         -> throw (file-level corruption).
 *   schemaVersion missing/!= 1 -> throw (file-level corruption).
 *   `agents` missing or not an array -> throw (file-level corruption).
 *   Per-row TypeBox failure -> drop row, push corruption message.
 *   Per-row unmatched grant pair (AGENTIDXFORM-01) -> drop row, push
 *                                corruption message.
 *
 * Returned arrays are frozen so the caller cannot accidentally mutate
 * the loaded view (defense-in-depth around the AG-3 cross-owner
 * preservation invariant).
 */
export async function loadAgentsIndex(loc: ScopedLocations): Promise<LoadedAgentsIndex> {
  const indexPath = agentsIndexPathFor(loc);

  let text: string;
  try {
    text = await readFile(indexPath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        schemaVersion: 1,
        agents: Object.freeze([]),
        corruptions: Object.freeze([]),
      };
    }

    throw err;
  }

  // File-level: parse.
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new TypeError(`Failed to parse agents-index at ${indexPath}: ${errorMessage(err)}`, {
      cause: err,
    });
  }

  // File-level: schemaVersion check.
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed) ||
    (parsed as { schemaVersion?: unknown }).schemaVersion !== 1
  ) {
    throw new Error(`Unsupported agents-index schema at ${indexPath}: expected schemaVersion 1.`);
  }

  // File-level: agents-array check.
  const obj = parsed as { agents?: unknown };
  if (!Array.isArray(obj.agents)) {
    throw new TypeError(`Invalid agents-index at ${indexPath}: 'agents' field must be an array.`);
  }

  // Per-row: validate each, accumulate corruptions.
  const validAgents: AgentsIndexRow[] = [];
  const corruptions: string[] = [];
  for (let i = 0; i < obj.agents.length; i++) {
    const row: unknown = obj.agents[i];
    if (!AGENTS_INDEX_ENTRY_VALIDATOR.Check(row)) {
      corruptions.push(droppedRow(indexPath, i, firstEntryErrorDetail(row)));
    } else if (hasMatchedGrantForms(row)) {
      validAgents.push(row);
    } else {
      corruptions.push(
        droppedRow(indexPath, i, `/mcpForms: holds no ${row.mcpImplementation} form`),
      );
    }
  }

  return {
    schemaVersion: 1,
    agents: Object.freeze(validAgents),
    corruptions: Object.freeze(corruptions),
  };
}

/**
 * AG-2 / NFR-1: save agents-index.json atomically.
 *
 * Validates the full document against AGENTS_INDEX_VALIDATOR before
 * write -- refuses on schema violation rather than persisting bad data.
 * The atomic write itself goes through `atomicWriteJson`, which uses
 * write-file-atomic (tmp + fsync + rename + concurrent-write queue).
 *
 * AGENTIDXFORM-01: every `AgentsIndexRow` is an on-disk row as it is, so the
 * document saves as the schema's `AgentsIndex` with no conversion.
 */
export async function saveAgentsIndex(
  loc: ScopedLocations,
  index: AgentsIndexDocument,
): Promise<void> {
  const document: AgentsIndex = { schemaVersion: index.schemaVersion, agents: [...index.agents] };
  if (!AGENTS_INDEX_VALIDATOR.Check(document)) {
    throw new Error("saveAgentsIndex refused: index does not match AGENTS_INDEX_SCHEMA.");
  }

  await atomicWriteJson(agentsIndexPathFor(loc), document);
}
