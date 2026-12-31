// persistence/agents-index-schema.ts
//
// AG-2 / D-07: schema definition + JIT-compiled validators for
// `agents-index.json`. Uses the TypeBox + Compile pattern (default Type
// import + Type.Static).
//
// Wire field name `agents:`. Renaming to `entries:` would be a breaking
// on-disk change with no compensating benefit. A future schemaVersion 2
// migration may reconsider.
//
// Validators are compiled ONCE at module load (not inside loaders);
// consumers (loadAgentsIndex / saveAgentsIndex / future bridge code)
// pay zero per-call compilation cost.

import Type from "typebox";
import { Compile } from "typebox/compile";

/**
 * MGRT-01 / D-MB-03: one MCP implementation's grant form of a generated
 * agent: the file's frontmatter block (from the opening `---` line through
 * the closing `---` line), and the warnings and dropped tools that form
 * records. The body is the same under both implementations, so no form
 * stores it.
 */
const AGENTS_INDEX_MCP_FORM_SCHEMA = Type.Object({
  frontmatter: Type.String(),
  warnings: Type.Array(Type.String()),
  droppedTools: Type.Array(Type.String()),
});

/** D-PO5-04: by server key, the tools of a server that an agent does not get. */
const AGENTS_INDEX_LEFT_OUT_SCHEMA = Type.Array(
  Type.Object({ server: Type.String(), tools: Type.Array(Type.String()) }),
);

/**
 * D-PO5-04: the form that an agent file holds while a server that the agent
 * grants runs without an entry in `mcp-adapter.json`. It holds its whole
 * block, so a release that writes another text still knows the file as its own
 * (AG-5). `agent` is the name that the file declares. `leftOut` names, by server
 * key, the single tools that the agent does not get; an empty list stands for
 * the whole server. `starts` is false when no tool of the agent's list is left.
 */
const AGENTS_INDEX_MEMORY_FORM_SCHEMA = Type.Object({
  frontmatter: Type.String(),
  warnings: Type.Array(Type.String()),
  droppedTools: Type.Array(Type.String()),
  agent: Type.String(),
  leftOut: AGENTS_INDEX_LEFT_OUT_SCHEMA,
  starts: Type.Boolean(),
});

/**
 * D-PO2-05: what a session start needs to write new option values into an
 * agent file. `template` is the file's text after its frontmatter block, with
 * each option reference in place of its value. `writtenHash` is the sha256 of
 * that text as it was last written, with the values in it; it tells a file
 * that the user edited. `nextHash` is there only while a session start changes
 * the text: it is the sha256 of the new text, and the file holds the text of
 * one of the two hashes. A row that an interrupted start left keeps both
 * hashes until a later start settles it (NFR-3). The row holds no value.
 */
const AGENTS_INDEX_OPTION_BODY_SCHEMA = Type.Object({
  template: Type.String(),
  writtenHash: Type.String(),
  nextHash: Type.Optional(Type.String()),
});

/**
 * AG-2: per-row schema for agents-index.json.
 *
 * D-CPL5-01: Each stage writes the whole declaredName. Earlier rows lack it.
 * A main agent can limit child types with the optional agentTypes list.
 * Every other field except `declaredName`, `originalModel`, `optionBody`, `memoryForm`, and
 * `toldLeftOut` is required so the AG-4 per-row validator can drop malformed rows without
 * crashing the load. A row has an `optionBody` only when its agent's text names
 * an option of its plugin. A row without one stays valid at schemaVersion 1,
 * and a session start never writes its agent's text again (D-PO2-08). A row
 * has a `memoryForm` only while its file holds that form, and it counts only
 * beside `mcpImplementation: "adapter"` (D-PO5-04). A row has a `toldLeftOut`
 * only while its file waits for that form after a save: it names the grants that
 * the command said the agent loses, so the next load does not say it again.
 * String arrays
 * default to empty arrays (not optional) -- the CALLER materializes `[]`
 * rather than relying on schema-level absence.
 *
 * MGRT-01 / D-MB-03 / RMV-05: `mcpImplementation` names the grant form the
 * agent file holds now, or the one that its `memoryForm` comes from; `mcpForms`
 * holds the form of each implementation that rendered the agent, so a load after a switch can swap the file's
 * frontmatter block for the active implementation's. The stage writes both on
 * every row, so a row without them is an AG-4 corruption. Each member of
 * `mcpForms` stays optional: the other implementation's form is absent when
 * it maps the agent's tools to nothing (AG-11). The index keeps
 * schemaVersion 1; the required pair belongs to the current state generation (GEN-01).
 */
const AGENTS_INDEX_ENTRY_SCHEMA = Type.Object({
  plugin: Type.String(),
  marketplace: Type.String(),
  sourceAgent: Type.String(),
  generatedName: Type.String(),
  declaredName: Type.Optional(Type.String()),
  sourcePath: Type.String(),
  targetPath: Type.String(),
  sourceHash: Type.String(),
  originalModel: Type.Optional(Type.String()),
  // An unrestricted Agent grant records null. An absent policy cannot prove that grant.
  agentTypes: Type.Optional(Type.Union([Type.Array(Type.String()), Type.Null()])),
  mcpDenials: Type.Optional(Type.Array(Type.String())),
  droppedFields: Type.Array(Type.String()),
  droppedTools: Type.Array(Type.String()),
  warnings: Type.Array(Type.String()),
  mcpImplementation: Type.Union([Type.Literal("adapter"), Type.Literal("builtin")]),
  mcpForms: Type.Object({
    adapter: Type.Optional(AGENTS_INDEX_MCP_FORM_SCHEMA),
    builtin: Type.Optional(AGENTS_INDEX_MCP_FORM_SCHEMA),
  }),
  optionBody: Type.Optional(AGENTS_INDEX_OPTION_BODY_SCHEMA),
  memoryForm: Type.Optional(AGENTS_INDEX_MEMORY_FORM_SCHEMA),
  toldLeftOut: Type.Optional(AGENTS_INDEX_LEFT_OUT_SCHEMA),
});

/**
 * D-07 / AG-2: full-document schema. `schemaVersion` is locked at 1
 * via `Type.Literal(1)` so a doc with `schemaVersion: 2` fails the
 * top-level Check (file-level corruption per AG-4).
 *
 * Wire field name `agents:` -- DO NOT rename to `entries:`; the
 * rename would be a breaking on-disk change.
 */
const AGENTS_INDEX_SCHEMA = Type.Object({
  schemaVersion: Type.Literal(1),
  agents: Type.Array(AGENTS_INDEX_ENTRY_SCHEMA),
});

export type AgentsIndexEntry = Type.Static<typeof AGENTS_INDEX_ENTRY_SCHEMA>;
export type AgentsIndex = Type.Static<typeof AGENTS_INDEX_SCHEMA>;

/**
 * D-07: JIT-compiled validators. Compile ONCE at module load. Per-row
 * validator is exposed separately so loadAgentsIndex can validate each
 * row in isolation (AG-4 soft-fail discipline) without re-validating
 * the envelope.
 */
export const AGENTS_INDEX_VALIDATOR = Compile(AGENTS_INDEX_SCHEMA);
export const AGENTS_INDEX_ENTRY_VALIDATOR = Compile(AGENTS_INDEX_ENTRY_SCHEMA);
