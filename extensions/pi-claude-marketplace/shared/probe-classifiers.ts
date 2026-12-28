// shared/probe-classifiers.ts
//
// Closed-set classifiers for the read-only orchestrator surfaces
// (`list`, `marketplace info`, `plugin info`). The two helpers map raw
// failure inputs onto the closed `Reason` vocabulary so every read-only
// surface over the same persistence layer surfaces the SAME user-facing
// reason for the same underlying failure.
//
// Lives in `shared/` because it is the only sanctioned cross-orchestrator
// import surface per the project's layering rules. Orchestrators import
// these directly; local wrappers (e.g. `list.ts::narrowListFailReason`)
// remain valid when a caller needs a distinct semantic name.

import { InvalidMarketplaceManifestError } from "./errors.ts";

/**
 * Classify a thrown FS/JSON error into a closed-set probe Reason.
 *
 *   - `SyntaxError`           -> `unparseable` (raw JSON.parse on a
 *     `plugin.json` / `marketplace.json` with no typed wrapper)
 *   - `InvalidMarketplaceManifestError` whose `cause` is a `SyntaxError`
 *     -> `unparseable` (malformed JSON wrapped in the typed manifest error);
 *     the SAME typed error with NO `SyntaxError` cause (schema-invalid
 *     manifest) -> `invalid manifest` (D-48-B IN-02 close, SC#1 manifest
 *     cross-surface parity): the read-only `info`/`list` surfaces report the
 *     same truthful `{invalid manifest}` reason the write path
 *     (`marketplace add::classifyAddError`) already does, instead of the
 *     generic `unreadable` fallback.
 *   - `EACCES` / `EPERM`      -> `permission denied`
 *   - `ENOENT` / `ENOTDIR`    -> `source missing`
 *   - any other thrown shape  -> `unreadable` (permissive fallback)
 *
 * Callers wrapping this for documentation (`narrowProbeError` /
 * `narrowListFailReason` on the list surface) keep their own names; the
 * classifier ladder lives here so the bodies cannot drift.
 */
export function narrowProbeError(
  err: unknown,
): "invalid manifest" | "permission denied" | "source missing" | "unparseable" | "unreadable" {
  if (err instanceof SyntaxError) {
    return "unparseable";
  }

  // D-48-B IN-02: a marketplace-manifest failure is surfaced as a typed
  // InvalidMarketplaceManifestError. A malformed-JSON manifest carries the
  // original SyntaxError as cause -> `unparseable`; a schema-invalid manifest
  // (typed error, NO SyntaxError cause) -> `invalid manifest`, matching the
  // write path so the read-only surfaces classify the SAME on-disk condition
  // identically rather than falling through to the generic `unreadable`.
  if (err instanceof InvalidMarketplaceManifestError) {
    return err.cause instanceof SyntaxError ? "unparseable" : "invalid manifest";
  }

  if (err instanceof Error) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "EACCES" || code === "EPERM") {
      return "permission denied";
    }

    if (code === "ENOENT" || code === "ENOTDIR") {
      return "source missing";
    }
  }

  return "unreadable";
}

/**
 * Closed-set REASONS vocabulary shared by the unsupported-classification
 * helpers below. The helpers accept two separate input axes.
 * `narrowResolverNotes` maps resolver notes to hooks, LSP, source, and
 * malformed-MCP reasons, or to the kind reasons of `narrowKindNotes` when every
 * note names a kind. `narrowUnsupportedKinds` maps typed kinds to hooks,
 * LSP, MCP, option, and generic component reasons. `kindToReason` owns the typed-kind
 * mappings.
 */
export type UnsupportedReason =
  | "unsupported hooks"
  | "lsp"
  | "unsupported source"
  | "unsupported component"
  | "unsupported mcp"
  | "options not set";

/**
 * MCPR-03 / D-02 / SRC-01: the return-type envelope for `narrowResolverNotes`.
 * It widens `UnsupportedReason` with the failure-class `malformed mcp` and
 * `source missing` tokens. The sibling typed-kind helpers never emit either.
 */
export type ResolverNoteReason =
  | UnsupportedReason
  | "malformed mcp"
  | "source missing"
  | "unreadable manifest"
  | "invalid manifest"
  | "unparseable";

/**
 * Narrow resolver `notes` strings to closed-set REASONS members.
 *
 * HOOK-04 detection is anchored on the three reason-prefix tokens emitted
 * by `domain/components/hooks.ts::parseHooksConfig` plus the
 * `malformed hooks.json: ` wrapper applied at the resolver call site --
 * substring-match was tightened to `startsWith` checks so a free-form
 * note that happens to contain the word `hooks` mid-string does NOT
 * classify as `unsupported hooks`.
 *
 * The manifest-field detection token `lspServers` (camelCase, sliced from
 * the resolver's `"contains lspServers"` note) maps to the emitted
 * Reason `lsp`. Any other unsupported-source note falls through to
 * `unsupported source`. Empty notes -> empty reasons array.
 *
 * D-90-05: when every note names an unsupported kind, the plugin is
 * unavailable only for its kinds, and the answer is the kind tokens of
 * `narrowKindNotes`. A kind note beside a structural note stays on the source
 * axis and reads `unsupported source` (SURF-01).
 *
 * Each note classifies into EXACTLY ONE bucket; once a bucket has been
 * pushed, repeated notes for the same bucket are no-ops (and crucially do
 * NOT fall through to the catch-all `unsupported source` arm -- WR-01).
 */
export function narrowResolverNotes(notes: readonly string[]): readonly ResolverNoteReason[] {
  const kindReasons = narrowKindNotes(notes);
  if (kindReasons !== undefined) {
    return kindReasons;
  }

  const out: ResolverNoteReason[] = [];
  const seen = new Set<string>();
  for (const note of notes) {
    // First-wins dedup (WR-01): once a bucket is pushed, a repeated note for
    // the same bucket is a no-op and MUST NOT fall through to another arm.
    const reason = classifyResolverNote(note);
    if (!seen.has(reason)) {
      out.push(reason);
      seen.add(reason);
    }
  }

  return out;
}

/**
 * SRC-01: the prefix of `domain/plugin-resolver.ts`'s note for a plugin
 * directory that does not exist. Install's resolver-reason classifier matches
 * the same prefix, so both surfaces read `source missing`.
 */
export const SOURCE_DIR_MISSING_NOTE = "source dir does not exist";

/**
 * D-PL2-24: the prefix of `domain/plugin-resolver.ts`'s note for a plugin
 * manifest whose link resolves outside its boundary. The note ends with the
 * boundary's name. Both reason classifiers read it as `unreadable manifest`,
 * the reason a refused own manifest already answers (REC-05).
 */
export const MANIFEST_ESCAPE_NOTE = "plugin manifest resolves outside the";

/** The start of the note about a plugin.json with a field of a wrong type. */
export const MANIFEST_MALFORMED_NOTE = "malformed plugin.json";

/** The start of the note about a plugin.json whose `name` is refused. */
export const MANIFEST_NAME_REFUSED_NOTE = "refused plugin.json name";

/** The note about a plugin.json with a syntax error. It holds no text of the file. */
export const MANIFEST_UNPARSEABLE_NOTE = "plugin.json is not valid JSON";

/** The start of the note about an entry of marketplace.json that is refused. */
export const ENTRY_MALFORMED_NOTE = "malformed marketplace entry";

/**
 * D-PG10-05: the prefix of `domain/plugin-resolver.ts`'s note for a
 * `userConfig` that fails Claude Code's schema. The note ends with the
 * parser's detail, which names an option key the author chose.
 */
export const USER_CONFIG_MALFORMED_NOTE = "malformed userConfig";

/**
 * D-PG10-06: the prefix of `domain/plugin-resolver.ts`'s note for required
 * options with no default. The note ends with their keys, in declaration order.
 */
export const USER_CONFIG_UNSET_NOTE = "required userConfig options have no default";

/**
 * D-RG2-03: Claude Code's sentence for a marketplace entry with `strict: false`
 * that declares components beside a `plugin.json`, after `Plugin <name>`.
 * The resolver's note is `Plugin <name>` and this tail. A plugin name holds no
 * space, so both reason classifiers read the note by its prefix and this tail
 * and never by the name between them.
 */
export const STRICT_CONFLICT_NOTE_TAIL =
  " has conflicting manifests: both plugin.json and marketplace entry specify components." +
  " Set strict: true in marketplace entry or remove component specs from one location.";

const INVALID_MANIFEST_NOTES = [
  ENTRY_MALFORMED_NOTE,
  MANIFEST_MALFORMED_NOTE,
  MANIFEST_NAME_REFUSED_NOTE,
];

/**
 * D-CPL5-08 / D-RG2-03: the reason of a note that says why a manifest or an entry is refused, or
 * `undefined`. Both reason classifiers ask it first, because these notes hold a field name or a
 * plugin name, which a substring arm would misread.
 */
export function refusedManifestReason(
  note: string,
): "invalid manifest" | "unparseable" | undefined {
  if (note === MANIFEST_UNPARSEABLE_NOTE) {
    return "unparseable";
  }

  const isStrictConflict = note.startsWith("Plugin ") && note.endsWith(STRICT_CONFLICT_NOTE_TAIL);
  return isStrictConflict || INVALID_MANIFEST_NOTES.some((start) => note.startsWith(start))
    ? "invalid manifest"
    : undefined;
}

// A whole `contains <kind>` note: one word of letters after the prefix.
const KIND_NOTE = /^contains ([A-Za-z]+)$/;

/**
 * D-NSC-01 / D-90-05 / SURF-01 / D-PG10-06: the reason tokens of a plugin that is
 * unavailable only for its unsupported kinds, or `undefined`.
 *
 * An unavailable resolution carries no kind list, only notes, so the kinds
 * travel in the notes: `decideResolution` in `domain/plugin-resolver.ts`
 * writes one note for each unsupported kind. A note names a kind in two forms
 * only: the whole note is `contains <kind>`, or the note starts with
 * `USER_CONFIG_UNSET_NOTE`, which names `userConfig`. Every structural defect
 * writes a note that names no kind, so a list in which every note names a kind
 * comes only from that arm. Each kind note must match as a whole: a structural
 * note can hold text an author chose, and it must never read as a kind note.
 *
 * The answer is `narrowUnsupportedKinds` of the kinds in note order, so the
 * tokens, their order, and the removal of repeats match a partial row's. An
 * empty list, or a list with a note that names no kind, gives `undefined`.
 */
export function narrowKindNotes(
  notes: readonly string[],
): readonly UnsupportedReason[] | undefined {
  const kinds: string[] = [];
  for (const note of notes) {
    const kind = kindOfNote(note);
    if (kind === undefined) {
      return undefined;
    }

    kinds.push(kind);
  }

  return kinds.length === 0 ? undefined : narrowUnsupportedKinds(kinds);
}

function kindOfNote(note: string): string | undefined {
  if (note.startsWith(USER_CONFIG_UNSET_NOTE)) {
    return "userConfig";
  }

  return KIND_NOTE.exec(note)?.[1];
}

/**
 * Classify a single resolver note into exactly one closed-set bucket. The arm
 * order is significant -- the `malformed mcp reference` and `malformed mcp
 * server ` arms match their FULL prefixes BEFORE the permissive catch-all
 * (MCPR-03 / D-02 / ANAME-07): a bare `malformed mcp` match would also match
 * the inline `malformed mcpServers` note and silently reroute it away from
 * `unsupported source`. The `source dir does not exist` prefix arm (SRC-01)
 * also runs before the `lspServers` substring arm, because the note embeds the
 * plugin path, and so do the two `userConfig` prefix arms, because their notes
 * embed option keys. Any note matching no specific arm falls through to the
 * permissive `unsupported source` bucket. `refusedManifestReason` runs first,
 * because its notes embed a plugin or a field name.
 */
function classifyResolverNote(note: string): ResolverNoteReason {
  const refused = refusedManifestReason(note);
  if (refused !== undefined) {
    return refused;
  }

  const isHooksNote =
    note.startsWith("hooks.json is not valid JSON:") ||
    note.startsWith("hooks.json failed schema validation:") ||
    note.startsWith("unsupported hooks:") ||
    note.startsWith("malformed hooks.json:");
  if (isHooksNote) {
    return "unsupported hooks";
  }

  // WR-01: the specific `malformed mcp reference` and `malformed mcp server `
  // prefix arms MUST run before the broad `lspServers` substring arm. A broken
  // reference embeds the author-controlled raw path verbatim, and a malformed
  // server note embeds the author-controlled server name, so a note like
  // `malformed mcp reference: file not found: "config/lspServers/x.mcp.json"`
  // contains the `lspServers` substring and would otherwise misclassify as
  // `{lsp}` instead of `{malformed mcp}`. The trailing space keeps the inline
  // `malformed mcpServers` note in its own bucket (ANAME-07).
  if (note.startsWith("malformed mcp reference") || note.startsWith("malformed mcp server ")) {
    return "malformed mcp";
  }

  // SRC-01: the resolver's note for a plugin directory that is not on disk. It
  // embeds the plugin path, so it too must run before the `lspServers` arm.
  if (note.startsWith(SOURCE_DIR_MISSING_NOTE)) {
    return "source missing";
  }

  if (note.startsWith(MANIFEST_ESCAPE_NOTE)) {
    return "unreadable manifest";
  }

  // D-PG10-05 / D-PG10-06: both option notes embed option keys, which are
  // author text, so they too must run before the `lspServers` arm. Beside a
  // structural note, the unset note reads as a `contains <kind>` note does.
  if (note.startsWith(USER_CONFIG_MALFORMED_NOTE)) {
    return "invalid manifest";
  }

  if (note.startsWith(USER_CONFIG_UNSET_NOTE)) {
    return "unsupported source";
  }

  if (note.includes("lspServers")) {
    return "lsp";
  }

  return "unsupported source";
}

/**
 * D-64-02 / RSTATE-05: derive per-kind unsupported markers from the resolver's
 * typed `unsupported: string[]` component-kind list (NOT the free-form `notes`).
 *
 * This is the single shared render-time helper for the per-kind marker family
 * carried on the `partially-available` resolver arm. `list`, `info`, and the `install`
 * error surface all route through it so a given partially-available plugin renders
 * byte-identical per-kind markers across every surface (SURF-01 cross-surface
 * parity), by construction rather than by three drift-prone copies.
 *
 * Mapping (HOOK-04 / D-58-02 / D-71-04 / D-90-05 / ANAME-07 / D-PG10-06):
 * `lspServers` renders as `lsp`. A typed `hooks` kind renders the aggregate
 * `unsupported hooks` marker, a typed `mcpServers` kind the aggregate
 * `unsupported mcp` marker, and a typed `userConfig` kind `options not set`.
 * Every other typed kind renders `unsupported component` (D-90-05). This marker names the
 * component axis, unlike the source-axis `unsupported source` marker.
 * First-wins dedup matches `narrowResolverNotes` semantics (WR-01), so a
 * multi-kind list never emits a duplicate token.
 *
 * Structural reasons (malformed `hooks.json`, NFR-10 source escape) are NOT
 * in this family: a structural defect routes to the `unavailable` arm
 * (D-64-07) and its reason stays on the `notes`/structural path via
 * `narrowResolverNotes`. This helper covers the per-kind markers of the
 * `partially-available` arm, and, through `narrowKindNotes`, those of a plugin
 * that is unavailable only for its unsupported kinds (D-90-05).
 */
export function narrowUnsupportedKinds(
  unsupported: readonly string[],
): readonly UnsupportedReason[] {
  const out: UnsupportedReason[] = [];
  const seen = new Set<string>();
  for (const kind of unsupported) {
    const reason = kindToReason(kind);
    if (!seen.has(reason)) {
      out.push(reason);
      seen.add(reason);
    }
  }

  return out;
}

// TD-3: `kind` is deliberately typed `string`, NOT the closed `UnsupportedKind`
// union. The resolver's `unsupported` array is `Type.Array(Type.String())` and
// legitimately carries `hooks` and `mcpServers` (SUPPORTED kinds flagged as
// dropped) alongside the `UnsupportedKind` literals, so no closed union spans
// the real input.
// D-90-05 / WINV-03 / ANAME-07 / D-PG10-06: four kinds have dedicated
// mappings: `lspServers` -> `lsp`, `hooks` -> `unsupported hooks`,
// `mcpServers` -> `unsupported mcp` and `userConfig` -> `options not set`
// (a required option has no default). A kind outside these carve-outs collapses to
// `unsupported component`. This result names the component axis instead of
// borrowing the source-axis token.
function kindToReason(kind: string): UnsupportedReason {
  if (kind === "lspServers") {
    return "lsp";
  }

  if (kind === "hooks") {
    return "unsupported hooks";
  }

  if (kind === "mcpServers") {
    return "unsupported mcp";
  }

  if (kind === "userConfig") {
    return "options not set";
  }

  return "unsupported component";
}
