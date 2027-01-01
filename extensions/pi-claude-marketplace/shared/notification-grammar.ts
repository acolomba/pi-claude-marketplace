import { compareNames } from "./compare-name-scope.ts";
import { appendHooksBlock } from "./concerns/hooks.ts";
import { formatCauseChain } from "./errors.ts";
import { composeMcpConfigNoticesText, printable } from "./notification-mcp.ts";
import { RAW_SURFACE_SEVERITY } from "./notification-resolve.ts";
import { tallyCategory } from "./notification-summary.ts";
import { correctionFirst, correctSavedOptions } from "./option-remedies.ts";
import { stateGenerationRemedy } from "./state-generation-remedy.ts";

import type { SerializedCauseChain } from "./errors.ts";
import type {
  ResolvedEnvelope,
  ResolvedFailure,
  ResolvedMarketplace,
  ResolvedRawSurface,
  ResolvedRow,
  ResolvedTally,
  ResolvedTallySuccess,
  RowHint,
} from "./notification-resolve.ts";
import type {
  AutoapplyConfigFile,
  AutoapplyFileValue,
  AutoapplyStatusSurface,
  BackgroundUpdatePlugin,
  CloneNoteKind,
  CloneTransportNote,
  ComponentNames,
  InfoPerson,
  MarketplaceDetails,
  MarketplaceInfoCascadeMessage,
  MarketplaceInfoMessage,
  MarketplaceNotAddedMessage,
  McpServerSummaryEntry,
  PluginInfoCascadeMessage,
  PluginInfoComponentsResolved,
  PluginInfoMessage,
  PluginInfoRow,
  PluginFailedMessage,
  PluginNotificationMessage,
  PluginOptionGroup,
  PluginOptionsSurface,
  PluginOptionState,
  PluginPartiallyInstalledMessage,
  PluginReinstalledMessage,
  PluginUpdatedMessage,
  PluginWillUpdateMessage,
  PruneEmptyMessage,
  Reason,
  ReconcilePendingEmptyMessage,
  ScopeRootsOverlap,
  ScopeRootsRefusedSurface,
  ScopeRootsSharedSurface,
  Severity,
  StateGenerationFinding,
  VersionCommits,
  WorkflowFolderSharedSurface,
} from "./notification-types.ts";
import type { ReloadCommand } from "./session-host.ts";
import type { Scope } from "./types.ts";

/**
 * Exact notification grammar. Severity and the summary line are resolved in
 * notification-resolve.ts; this module only formats them.
 */

// ---------------------------------------------------------------------------
// Grammar rendering helpers -- file-private.
//
// SNM-17 / SNM-18 contract: the marketplace-header grammar and per-status
// icon discipline live HERE as the sole site that knows them.
// ---------------------------------------------------------------------------

const ICON_INSTALLED = "●";
const ICON_AVAILABLE = "○";
const ICON_UNINSTALLABLE = "⊘";
/**
 * D-54-01 / ENBL-04: dedicated glyph for the deliberate, user-requested
 * disabled-class rows -- `(disabled)` (realized inventory) and
 * `(will disable)` (pending-tense). Distinct from `ICON_UNINSTALLABLE`
 * (`⊘`), which marks the error / blocked-state rows
 * (`(unavailable)`, `(failed)`, `(skipped) {already disabled}`,
 * `(manual recovery)`). Mirrors the realized + pending-tense precedent
 * already in the grammar (`●` for `(installed)` / `(will install)`,
 * `○` for `(available)` / `(will uninstall)`).
 *
 * D-80-01: uses `◍` (U+25CD, circle with vertical fill), distinct from `◌`
 * (U+25CC, dotted circle), which `ICON_REMOTE` uses instead.
 */
const ICON_DISABLED = "◍";

const ICON_REMOTE = "◌";

/**
 * FSTAT-02 / D-66-03: dedicated glyph for a `partially-installed` row -- a
 * recorded-installed plugin that currently re-resolves `partially-available` (installed
 * with one or more components dropped). DISTINCT from `ICON_INSTALLED` (`●`) so
 * the degraded install is visually separable from a clean `(installed)` row.
 * `partially-upgradable` deliberately REUSES `ICON_INSTALLED` (the row is currently
 * clean -- only its candidate would degrade), mirroring the `upgradable`
 * precedent.
 */
const ICON_PARTIALLY_INSTALLED = "◉";

/**
 * USTAT-02 / D-64-01: dedicated glyph for a not-installed
 * `partially-available` row (`⊖` U+2296, circled minus) -- a plugin whose manifest is
 * sound but carries unsupported kinds (LSP, partial hooks, or other
 * components), so `--partial` can install its supported components. Stays in the circled-
 * operator family with `ICON_UNINSTALLABLE` (`⊘`) but reads "diminished /
 * components dropped" rather than "blocked". DISTINCT from `⊘`
 * (`ICON_UNINSTALLABLE`, reserved for unavailable / blocked / failed / manual-
 * recovery) and from `◉` (`ICON_PARTIALLY_INSTALLED`, the *installed*-degraded row).
 *
 * Module-private: two places carry this glyph to a row -- `PLUGIN_ROW_LAYOUT`
 * below and `pluginInfoStatusGlyph`'s `partially-available` arm,
 * which the `info` plugin row joins -- so those rows' bytes are its public
 * contract.
 */
const ICON_PARTIALLY_AVAILABLE = "⊖";

/**
 * PL-4 counts the joined line in Unicode code points, excluding its indent.
 */
const DESCRIPTION_MAX_COLS = 66;
function truncateDescription(s: string): string {
  const points = Array.from(s);
  return points.length <= DESCRIPTION_MAX_COLS
    ? s
    : points.slice(0, DESCRIPTION_MAX_COLS - 3).join("") + "...";
}

/**
 * INFO-02 hard-wrap helper. Splits `text` on whitespace (`/\s+/`), filters
 * empty tokens, greedy-accumulates words into lines whose TEXT length (not
 * counting the indent) does not exceed `wrapCol`, then prepends `indentCol`
 * spaces to each emitted line. Returns an array of indented lines so the
 * caller composes the final body via `.join("\n")`.
 *
 * Edge cases:
 *  - Empty / whitespace-only text -> `[]` (caller skips the wrap block).
 *  - A single token longer than `wrapCol` -> emitted on its own line at
 *    `indentCol`; the line WILL exceed `wrapCol`. No truncation, no
 *    ellipsis per INFO-02 ("no ellipsis"). Hard-wrap is greedy-by-word.
 *  - Whitespace tokenization collapses leading / trailing / repeated
 *    whitespace (newlines, tabs, multi-space) into single-space
 *    separators, which also serves as basic display normalization for
 *    user-supplied descriptions (T-42-01 mitigation).
 *
 * `wrapCol` is the TEXT width, NOT the total line width. Mirrors the
 * `DESCRIPTION_MAX_COLS = 66` / 4-space-indent convention used by
 * `truncateDescription` (INFO-02 catalog spec: col 4 indent / 66-col text
 * width).
 *
 * File-private; sole caller is `renderPluginInfo`. Do NOT export --
 * exporting would let other modules drift from the catalog byte contract.
 */
function wrapDescription(text: string, indentCol: number, wrapCol: number): string[] {
  const words = text.split(/\s+/).filter((w) => w !== "");
  if (words.length === 0) {
    return [];
  }

  const indent = " ".repeat(indentCol);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (current === "") {
      current = word;
      continue;
    }

    // +1 for the single space between `current` and `word`.
    if (current.length + 1 + word.length <= wrapCol) {
      current = `${current} ${word}`;
    } else {
      lines.push(`${indent}${current}`);
      current = word;
    }
  }

  if (current !== "") {
    lines.push(`${indent}${current}`);
  }

  return lines;
}

/**
 * Renders the one-line header of a resolved marketplace: icon, name, scope
 * bracket, and the status token (or list-surface marker) its status selects.
 */
export function renderMpHeader(mp: ResolvedMarketplace): string {
  switch (mp.status) {
    case "added":
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (added)`;
    case "removed":
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (removed)`;
    case "updated":
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (updated)`;
    case "failed": {
      // D-48-A: append the closed-set reason brace iff `mp.reasons` is present
      // and non-empty (marketplace-op precondition failure with no plugin child
      // rows, e.g. `marketplace add`). mp-level rows never emit soft-dep
      // markers (mirrors the "skipped" arm). composeReasons returns "" when
      // reasons is undefined/empty, so the bare `(failed)` byte form
      // (update/autoupdate mp-failure states that ride the cause on a child row)
      // is preserved unchanged.
      const reasonsBrace = composeReasons(mp.reasons);
      return reasonsBrace === ""
        ? `${ICON_UNINSTALLABLE} ${mp.name} [${mp.scope}] (failed)`
        : `${ICON_UNINSTALLABLE} ${mp.name} [${mp.scope}] (failed) ${reasonsBrace}`;
    }

    case "autoupdate enabled":
      // UXG-04 / D-18-05: fresh autoupdate-on flip renders the `<autoupdate>`
      // marker as the outcome (byte-form parity with the `marketplace list`
      // surface). Does NOT carry mp.reasons.
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] <autoupdate>`;
    case "autoupdate disabled":
      // UXG-04: fresh autoupdate-off flip renders the explicit `<no autoupdate>`
      // off-marker. The chevron token is written out here and in the
      // `already no autoupdate` skipped arm below -- those two literals are its
      // only spellings. Does NOT carry mp.reasons.
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] <no autoupdate>`;
    case "skipped": {
      // The "skipped" arm is SHARED across mp-level skips (UXG-05's
      // `(skipped) {up-to-date}`, the idempotent autoupdate no-ops, etc.). The
      // reasons brace is formatted via composeReasons, the helper that backs
      // plugin-level skipped rows. mp-level skipped never emits
      // {requires pi-subagents} / {requires pi-mcp-adapter} markers; resolve
      // composes those on plugin rows only. composeReasons returns "" when mp.reasons is undefined
      // or empty, so the conditional join collapses cleanly with no trailing
      // space.
      const reasonsBrace = composeReasons(mp.reasons);
      // UXG-04: idempotent autoupdate flips render the marker as the outcome
      // (no `(skipped)` token -- the marker conveys the state, the brace
      // conveys idempotence) for byte-form parity with the fresh-flip + list
      // surfaces. Branch ONLY on the autoupdate-idempotent reasons; every other
      // skipped reason keeps the existing `(skipped) {<reason>}` byte form.
      if (mp.reasons?.includes("already autoupdate")) {
        return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] <autoupdate> ${reasonsBrace}`;
      }

      if (mp.reasons?.includes("already no autoupdate")) {
        return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] <no autoupdate> ${reasonsBrace}`;
      }

      return reasonsBrace === ""
        ? `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (skipped)`
        : `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (skipped) ${reasonsBrace}`;
    }

    case "will add":
      // D-20: pending-tense marketplace header. Names only the marketplace
      // and scope, never its declared source, and carries no reasons.
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (will add)`;
    case "will remove":
      return `${ICON_INSTALLED} ${mp.name} [${mp.scope}] (will remove)`;
    case undefined: {
      // List-surface case. mp.details is OPTIONAL and INDEPENDENT of mp.status.
      // Guard explicitly with an early return for SUB-BRANCH A
      // (mp.details === undefined) so the SUB-BRANCH B composition below reads
      // narrowed (non-optional) mp.details.autoupdate under TS strict.
      if (mp.details === undefined) {
        // SUB-BRANCH A: empty-list-surface -- bare header, no trailing tokens.
        return `${ICON_INSTALLED} ${mp.name} [${mp.scope}]`;
      }

      // SUB-BRANCH B: list-surface with details.
      // Compose tokens conditionally, then suppress empty slots so the join
      // never emits double-spaces: emit `<autoupdate>` iff
      // `autoupdate === true` (no `<no autoupdate>` counterpart -- absence of
      // the marker conveys autoupdate-off). `details.lastUpdatedAt` is
      // retained in state/type (UXG-01) but intentionally not rendered here.
      const autoupdateToken = mp.details.autoupdate ? "<autoupdate>" : "";
      return [ICON_INSTALLED, mp.name, `[${mp.scope}]`, autoupdateToken]
        .filter((t) => t !== "")
        .join(" ");
    }
  }
}

// ---------------------------------------------------------------------------
// MOD-03 / D-02 / D-10: every producer routes its rows through
// `notifyWithContext` / `notifyReconcileAppliedWithContext`. `resolveRows`
// applies the command's own `rowPolicies`, and `composePluginLines` formats
// each resolved row through `PLUGIN_ROW_LAYOUT`. That table is total over the
// plugin status union, so a new `PluginNotificationMessage` variant is a type
// error there.
//
// SNM-16 / D-12: `resolveRows` composes soft-dep markers from the row's
// `dependencies`, the soft-dep snapshot, and the command's marker policy, so
// each row arrives with its final `reasons`.
// ---------------------------------------------------------------------------

// D-notification-refactor-01-11: the row-composition primitives below (joinTokens, renderScopeBracket,
// renderVersion, composeVersionArrow, composeReasons) stay declared HERE as
// the single source of the byte-stable presentation vocabulary.

/**
 * Join tokens with single spaces, suppressing empty slots so absent
 * optional tokens (e.g. an undefined scope-bracket on `available` rows)
 * never produce a double-space. Single canonical implementation.
 */
function joinTokens(parts: readonly string[]): string {
  return parts.filter((p) => p !== "").join(" ");
}

/**
 * Anchored-exact predicate for a persisted PI-7 hash-version string. Matches
 * EXACTLY `hash-` + 12 lowercase-hex chars -- the shape produced by
 * `domain/version.ts::computeHashVersion` (`"hash-" + sha256.slice(0, 12)`).
 * Uppercase hex, wrong length, or a trailing/leading character are all
 * rejected so a malformed pseudo-hash is never silently rewritten into a
 * misleading short SHA (T-23-06; SNM-35).
 */
const HASH_VERSION_RE = /^hash-[0-9a-f]{12}$/;
function looksLikeHashVersion(v: string): boolean {
  return HASH_VERSION_RE.test(v);
}

/**
 * Render a persisted PI-7 hash-version to a compact git-style short SHA for
 * display: `hash-2ea95f85703d` -> `#2ea95f8` (the `hash-` prefix stripped, the
 * first 7 of the 12 hex chars kept, matching git `--short=7`). Returns WITHOUT
 * the `v` prefix -- the `v` is prepended downstream by `renderVersion` /
 * `composeVersionArrow`, producing the final `v#2ea95f8` byte form. A non-hash
 * string (e.g. a SemVer `1.0.0`) passes through UNCHANGED so SemVer rows still
 * render `v1.0.0`. Renderer-only: persistence stays `hash-<12hex>` (PI-7
 * intact, no migration; SC#3). SNM-35.
 */
function formatHashVersionForDisplay(v: string): string {
  if (!looksLikeHashVersion(v)) {
    return v;
  }

  return `#${v.slice("hash-".length, "hash-".length + 7)}`;
}

/**
 * Anchored-exact match for a persisted git-source commit version: the
 * `<12hex>` Claude Code records, with the `-<8hex>` path hash of a
 * `git-subdir` source (GV-01). The shape `domain/version.ts::shaVersion`
 * produces, kept local to the renderer tier (shared/ must not import
 * domain/), mirroring `looksLikeHashVersion` above. Group 1 is the commit.
 */
const SHA_VERSION_DISPLAY_RE = /^([0-9a-f]{12})(?:-[0-9a-f]{8})?$/;

/**
 * PURL-09 / GV-01: render a persisted git-source commit version to the same
 * compact git-style short SHA as the hash-version arm: `2ea95f857031` and
 * `2ea95f857031-3989e95a` both render `#2ea95f8` (the first 7 of the
 * commit's 12 hex chars). Returns WITHOUT the `v` prefix -- `renderVersion`
 * prepends it, yielding `v#2ea95f8`. A non-sha string passes
 * through UNCHANGED so hash-versions and SemVer are untouched. Renderer-only:
 * persistence keeps the recorded form.
 */
function formatShaVersionForDisplay(v: string): string {
  const commit = SHA_VERSION_DISPLAY_RE.exec(v)?.[1];
  return commit === undefined ? v : `#${commit.slice(0, 7)}`;
}

/**
 * Prepend `v` to the version string, returning `""` when `version` is
 * undefined or empty so the join discipline collapses the slot cleanly.
 * Routes the token through `formatHashVersionForDisplay` then
 * `formatShaVersionForDisplay` so a persisted PI-7 `hash-<12hex>` OR a
 * git-source commit version (PURL-09 / GV-01) renders as `v#<7hex>`, while a
 * SemVer passes through to `v<version>` (SNM-35). Each formatter is a no-op on
 * a string the other owns, so the order is irrelevant. Single canonical
 * implementation.
 */
function renderVersion(version: string | undefined): string {
  if (version === undefined || version === "") {
    return "";
  }

  return `v${formatShaVersionForDisplay(formatHashVersionForDisplay(version))}`;
}

function renderScopeBracket(pluginScope: Scope | undefined, mpScope: Scope): string {
  if (pluginScope === undefined || pluginScope === mpScope) {
    return "";
  }

  return `[${pluginScope}]`;
}

/**
 * The `from → to` version slot. UPR-02: when the row carries `commits`, each
 * side's version is followed by its commit's first 7 characters in
 * parentheses. The producer decides whether a row carries them.
 */
function composeVersionArrow(
  from: string,
  to: string | undefined,
  commits?: VersionCommits,
): string {
  if (commits === undefined) {
    return `${renderVersion(from)} → ${renderVersion(to)}`;
  }

  return `${renderVersion(from)} (${shortCommit(commits.from)}) → ${renderVersion(to)} (${shortCommit(commits.to)})`;
}

function shortCommit(commit: string): string {
  return commit.slice(0, 7);
}

/**
 * Format a resolved MSG-GR-4 reasons list as its brace: `""` when the list is
 * undefined or empty (MSG-GR-4 forbids `{}`), otherwise `{<r1>, <r2>, ...}`.
 * Plugin rows reach their renderers resolved, so any soft-dep marker is
 * already in `reasons` (D-12); this helper adds nothing to the list.
 *
 * Single canonical implementation.
 *
 * The reasons array is the closed `Reason` set end-to-end: every caller passes
 * either a `readonly Reason[]` or `undefined`. Typing the parameter as `Reason`
 * rejects out-of-set strings at the call sites at compile time (CMC-11
 * closed-set discipline).
 */
function composeReasons(reasons: readonly Reason[] | undefined): string {
  if (reasons === undefined || reasons.length === 0) {
    return "";
  }

  return `{${reasons.join(", ")}}`;
}

/** Text-only row layout; semantic reason selection happens in resolution. */
interface PluginRowLayout {
  readonly icon: string;
  readonly scope: boolean;
  /**
   * `move` draws `from → version` when the row carries `from` (UPR-03), and
   * the single version otherwise.
   */
  readonly version: "single" | "arrow" | "move" | "none";
}

const PLUGIN_ROW_LAYOUT = {
  installed: { icon: ICON_INSTALLED, scope: true, version: "single" },
  updated: { icon: ICON_INSTALLED, scope: true, version: "arrow" },
  reinstalled: { icon: ICON_INSTALLED, scope: true, version: "move" },
  uninstalled: { icon: ICON_AVAILABLE, scope: true, version: "single" },
  available: { icon: ICON_AVAILABLE, scope: false, version: "single" },
  remote: { icon: ICON_REMOTE, scope: false, version: "single" },
  unavailable: { icon: ICON_UNINSTALLABLE, scope: false, version: "single" },
  "partially-available": { icon: ICON_PARTIALLY_AVAILABLE, scope: false, version: "single" },
  upgradable: { icon: ICON_INSTALLED, scope: true, version: "single" },
  "partially-installed": { icon: ICON_PARTIALLY_INSTALLED, scope: true, version: "move" },
  "partially-upgradable": { icon: ICON_INSTALLED, scope: true, version: "single" },
  skipped: { icon: ICON_UNINSTALLABLE, scope: true, version: "single" },
  failed: { icon: ICON_UNINSTALLABLE, scope: true, version: "move" },
  "manual recovery": { icon: ICON_UNINSTALLABLE, scope: true, version: "single" },
  "will install": { icon: ICON_INSTALLED, scope: true, version: "none" },
  "will uninstall": { icon: ICON_AVAILABLE, scope: true, version: "single" },
  "will enable": { icon: ICON_INSTALLED, scope: true, version: "none" },
  "will disable": { icon: ICON_DISABLED, scope: true, version: "none" },
  "will update": { icon: ICON_INSTALLED, scope: true, version: "arrow" },
  disabled: { icon: ICON_DISABLED, scope: true, version: "single" },
  configured: { icon: ICON_INSTALLED, scope: true, version: "single" },
} as const satisfies Record<PluginNotificationMessage["status"], PluginRowLayout>;

function formatPluginRow(row: ResolvedRow, mpScope: Scope): string {
  return formatRowTokens(row, row.name, (layout) =>
    renderScopeBracket(layout.scope && "scope" in row ? row.scope : undefined, mpScope),
  );
}

/**
 * A plugin row named by `subject`: the layout's icon, the subject, the scope
 * bracket `scopeBracket` draws from the layout (`""` for none), the version
 * slot, the status, and the reasons. The layout is read only after the
 * missing-policy check, because a diagnostic row's status may have none.
 */
function formatRowTokens(
  row: ResolvedRow,
  subject: string,
  scopeBracket: (layout: PluginRowLayout) => string,
): string {
  if (row.missingPolicy === true) {
    return `${"name" in row ? row.name : "?"} (failed) {internal: no render arm for "${row.status}"}`;
  }

  const layout: PluginRowLayout = PLUGIN_ROW_LAYOUT[row.status];
  const version = renderVersionSlot(row, layout.version);
  const status =
    row.status === "will install" && row.partial === true ? "will partially install" : row.status;
  return joinTokens([
    layout.icon,
    subject,
    scopeBracket(layout),
    version,
    `(${status})`,
    composeReasons(row.reasons),
  ]);
}

function renderVersionSlot(row: ResolvedRow, mode: PluginRowLayout["version"]): string {
  switch (mode) {
    case "single":
      return renderVersion("version" in row ? row.version : undefined);
    case "arrow": {
      // Only the updated and will-update layouts select the from/to version slot.
      const updated = row as ResolvedRow<PluginUpdatedMessage | PluginWillUpdateMessage>;
      if (
        updated.from === updated.to &&
        updated.commits === undefined &&
        rowComponentNames(updated) !== undefined
      ) {
        return renderVersion(updated.to);
      }

      return composeVersionArrow(updated.from, updated.to, updated.commits);
    }

    case "move": {
      // Only the reinstalled, partially-installed, and failed layouts select it.
      const moved = row as ResolvedRow<
        PluginReinstalledMessage | PluginPartiallyInstalledMessage | PluginFailedMessage
      >;
      return moved.from === undefined
        ? renderVersion(moved.version)
        : composeVersionArrow(moved.from, moved.version, moved.commits);
    }

    case "none":
      return "";
  }
}

/**
 * SEV-02 / D-69-03 `--partial` hint trailer literal, rendered below a
 * partially-available install-failure row. References the user's
 * own `--partial` flag only -- no plugin / marketplace interpolation (T-69-01).
 * D-70-01: this byte form is FROZEN as the reconciled DOC contract and is
 * locked byte-for-byte in docs/output-catalog.md and
 * docs/messaging-style-guide.md. Do not change the wording.
 */
const PARTIAL_INSTALL_HINT_TRAILER = "Re-run with --partial to install the supported components.";

/**
 * XSURF-03 update-worded `--partial` hint trailer literal, rendered below a
 * partially-upgradable manual update-decline row. The update-worded analog of
 * `PARTIAL_INSTALL_HINT_TRAILER`. References the user's own `--partial` flag only
 * -- no plugin / marketplace interpolation (T-73-01). This byte form is FROZEN
 * as a reconciled DOC contract and is locked byte-for-byte in
 * docs/output-catalog.md and docs/messaging-style-guide.md. Do not change the
 * wording.
 */
const PARTIAL_UPDATE_HINT_TRAILER =
  "Re-run with --partial to update with the supported components.";

/**
 * CR-01 / D-98-03: the stale-gate enable-failure remediation trailer. DISTINCT
 * from `PARTIAL_UPDATE_HINT_TRAILER` because the command that just failed is
 * `enable`, which accepts no `--partial` flag (`edge/handlers/plugin/
 * enable-disable.ts` parses a positional ref plus `--scope` / `--local` only) --
 * a "re-run" instruction there names the wrong command and earns the user an
 * `Unknown flag` usage error. This literal names `update` explicitly and states
 * the follow-up `enable`, which is the remedy the catalog documents. Interpolates
 * no plugin / marketplace identifier (T-73-01) and is locked byte-for-byte in
 * docs/output-catalog.md and docs/messaging-style-guide.md.
 */
const STALE_GATE_UPDATE_HINT_TRAILER = "Run update --partial on this plugin, then enable it again.";

/**
 * D-24: the catalog decline's hint trailer, rendered below the
 * partially-upgradable row `pending`, the load and `apply` give a catalog move
 * that would drop components without consent. DISTINCT from
 * `PARTIAL_UPDATE_HINT_TRAILER` because the command that holds the row is
 * `apply` or `pending`, which take no `--partial`: the remedy names the
 * per-plugin `update` consent command instead. Interpolates no plugin /
 * marketplace identifier (T-73-01) and is locked byte-for-byte in
 * docs/output-catalog.md and docs/messaging-style-guide.md.
 */
const CATALOG_PARTIAL_UPDATE_HINT_TRAILER =
  "Run update --partial on this plugin to update it with the supported components.";

/**
 * OUT-04 / D-102-10: the enable-hint trailer literal, rendered below an
 * install-disabled `(disabled)` row. The install materialized nothing the user
 * can reach, so the row alone leaves them with a fact and no next step; this
 * names the real, runnable `enable` verb. Interpolates no plugin / marketplace
 * / version identifier and no filesystem path (T-69-01), and names no flag that
 * does not exist. This byte form is FROZEN -- do not change the wording.
 */
const ENABLE_HINT_TRAILER = "Run enable on this plugin to use its components.";

/**
 * D-10: each resolved hint id mapped to its frozen trailer literal. The map is
 * total over `RowHint`, so a new hint id fails typecheck here until it has
 * text.
 */
const ROW_HINT_TRAILERS = {
  "partial-install": PARTIAL_INSTALL_HINT_TRAILER,
  "partial-update": PARTIAL_UPDATE_HINT_TRAILER,
  "catalog-partial-update": CATALOG_PARTIAL_UPDATE_HINT_TRAILER,
  "stale-gate-update": STALE_GATE_UPDATE_HINT_TRAILER,
  enable: ENABLE_HINT_TRAILER,
} as const satisfies Record<RowHint, string>;

/**
 * INFO-01: compose the marketplace-info marketplace header line.
 * Mirrors `renderMpHeader`'s SUB-BRANCH B list-surface composition (the
 * details-defined / list-surface form: `● <name> [<scope>] <autoupdate-marker>`).
 * Differs from `renderMpHeader` in one place: on the info surface BOTH the
 * `<autoupdate>` and `<no autoupdate>` markers are emitted (per INFO-01:
 * "with `<autoupdate>` / `<no autoupdate>` marker"), whereas the list
 * surface suppresses `<no autoupdate>` (absence-conveys-off). The carve-out
 * lives here and does NOT touch `renderMpHeader` (zero mutation of the
 * cascade renderer arms).
 *
 * File-private; sole callers are `renderMarketplaceInfo` and
 * `renderPluginInfo` below.
 */
function composeMpInfoHeader(name: string, scope: Scope, details: MarketplaceDetails): string {
  const marker = details.autoupdate ? "<autoupdate>" : "<no autoupdate>";
  return `${ICON_INSTALLED} ${name} [${scope}] ${marker}`;
}

/** A person on one line: `Acme Inc <tools@acme.example> (https://acme.example/)`. */
function renderPerson(person: InfoPerson): string {
  const email = person.email === undefined ? "" : ` <${person.email}>`;
  const url = person.url === undefined ? "" : ` (${person.url})`;
  return `${person.name}${email}${url}`;
}

const DISPLAY_LINES: readonly [string, (row: PluginInfoRow) => string | undefined][] = [
  ["display name", (row) => (row.displayName === row.name ? undefined : row.displayName)],
  ["author", (row) => (row.author === undefined ? undefined : renderPerson(row.author))],
  ["homepage", (row) => row.homepage],
  ["repository", (row) => row.repository],
  ["license", (row) => row.license],
  ["keywords", (row) => row.keywords?.join(", ")],
  ["category", (row) => row.category],
  ["tags", (row) => row.tags?.join(", ")],
];

/** Encode an info-only view; never alter the parsed policy used for matching. */
function renderAllowedMarketplaces(names: readonly string[]): string {
  return JSON.stringify(names).replace(
    /[\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g,
    (character) => String.raw`\u${Number(character.codePointAt(0)).toString(16).padStart(4, "0")}`,
  );
}

/**
 * INFO-01 / INFO-04: render a `MarketplaceInfoMessage` to its
 * single-string body. Composes:
 *   - the marketplace-info header line at column 0 (`composeMpInfoHeader`),
 *   - the source-kind line (`github: <owner>/<repo>[#<ref>]`,
 *     `url: <url>[#<ref>]`, or `path: <abs-path>`),
 *   - optional `last_updated: <ISO8601>` (git-backed kinds github + url;
 *     never path per D-76-10),
 *   - optional `description: <text>` (single attribute line, NOT wrapped
 *     -- description wrapping is `plugin info`-only per INFO-02),
 *   - optional version and owner lines,
 *   - `allowed_marketplaces:` for a nonempty parsed policy, escaped as one
 *     compact JSON array,
 *   - the count of entries left out when positive.
 *
 * Joins all lines with `\n`. Info messages do not emit soft-dep markers.
 */
export function renderMarketplaceInfo(message: MarketplaceInfoMessage): string {
  const lines: string[] = [composeMpInfoHeader(message.name, message.scope, message.details)];

  switch (message.source.sourceKind) {
    case "github": {
      const refSuffix = message.source.ref === undefined ? "" : `#${message.source.ref}`;
      lines.push(`github: ${message.source.owner}/${message.source.repo}${refSuffix}`);
      break;
    }

    // MURL-05 / D-76-09: url sources render `url: <url>[#<ref>]`, mirroring the
    // github label==kind convention. NOT a `path:` line (the clone dir).
    case "url": {
      const refSuffix = message.source.ref === undefined ? "" : `#${message.source.ref}`;
      lines.push(`url: ${message.source.url}${refSuffix}`);
      break;
    }

    case "path":
      lines.push(`path: ${message.source.absPath}`);
      break;
  }

  // D-76-10: `last_updated:` renders for all git-backed kinds (github + url),
  // never for path. WR-04: the timestamp is read from the persisted
  // `MarketplaceDetails.lastUpdatedAt` (single source of truth), not a
  // duplicate top-level field. Lifted out of the github case so the widened
  // gate fires for url too.
  if (message.source.sourceKind !== "path" && message.details.lastUpdatedAt !== undefined) {
    lines.push(`last_updated: ${message.details.lastUpdatedAt}`);
  }

  if (message.description !== undefined) {
    lines.push(`description: ${message.description}`);
  }

  if (message.version !== undefined) {
    lines.push(`version: ${message.version}`);
  }

  if (message.owner !== undefined) {
    lines.push(`owner: ${renderPerson(message.owner)}`);
  }

  if (message.allowedMarketplaces !== undefined && message.allowedMarketplaces.length > 0) {
    lines.push(`allowed_marketplaces: ${renderAllowedMarketplaces(message.allowedMarketplaces)}`);
  }

  if (message.leftOutEntries !== undefined) {
    lines.push(
      `left_out_entries: ${message.leftOutEntries} (an entry needs a name with no spaces or control characters)`,
    );
  }

  return lines.join("\n");
}

/**
 * INFO-03: render a `MarketplaceInfoCascadeMessage` to its
 * single-string body by composing `renderMarketplaceInfo` over each block
 * in caller order and joining the per-block bodies with `\n\n` (one blank
 * line between blocks). Mirrors the cascade `composeMarketplaceBlock` join
 * semantics so the fan-out byte form matches the existing project-first /
 * user-second list-surface convention.
 *
 * The renderer does NOT sort blocks -- caller-supplied order is honored
 * end-to-end (`getMarketplaceInfo` is responsible for the project-first
 * iteration per MSG-GR-3 / INFO-03). An empty `blocks` array returns the
 * empty string (the orchestrator MUST NOT construct an empty fan-out for
 * the user-facing path, but the renderer keeps the edge case
 * deterministic).
 */
export function renderMarketplaceInfoCascade(message: MarketplaceInfoCascadeMessage): string {
  return message.blocks.map((b) => renderMarketplaceInfo(b)).join("\n\n");
}

/**
 * INFO-02 / INFO-03: render a `PluginInfoCascadeMessage` to
 * its single-string body by composing `renderPluginInfo` over each block
 * in caller order and joining the per-block bodies with `\n\n` (one
 * blank line between blocks). Mirrors `renderMarketplaceInfoCascade` and
 * the cascade `composeMarketplaceBlock` `\n\n` join so the fan-out byte
 * form matches the existing project-first / user-second list-surface
 * convention.
 *
 * The renderer does NOT sort blocks -- caller-supplied order is honored
 * end-to-end (`getPluginInfo` is responsible for the project-first
 * iteration per MSG-GR-3 / INFO-03). An empty `blocks` array returns
 * the empty string (the orchestrator MUST NOT construct an empty
 * fan-out for the user-facing path, but the renderer keeps the edge
 * case deterministic).
 *
 * Its sole production caller is the text strategy's presentation formatter.
 */
export function renderPluginInfoCascade(message: PluginInfoCascadeMessage): string {
  return message.blocks.map((b) => renderPluginInfo(b)).join("\n\n");
}

/**
 * Map a `PluginInfoRow` status literal to its rendering glyph.
 * `installed` -> `●`, `available` -> `○`,
 * `unavailable | failed` -> `⊘`. Exhaustive switch with no default arm,
 * so a 5th status member in `PluginInfoRowBase` would be a compile-
 * time error here rather than silently defaulting to the uninstallable
 * glyph.
 */
function pluginInfoStatusGlyph(status: PluginInfoRow["status"]): string {
  switch (status) {
    case "installed":
      return ICON_INSTALLED;
    case "partially-installed":
      // FSTAT-02 / FSTAT-07 / D-66-03: info row for an installed plugin
      // re-resolving `partially-available` -- the dedicated `◉` glyph.
      return ICON_PARTIALLY_INSTALLED;
    case "disabled":
      // D-100-08 / ENBL-17: info row for a disabled record -- the existing
      // `◍` glyph, so the slot stays byte-identical to the disabled list row.
      return ICON_DISABLED;
    case "available":
      return ICON_AVAILABLE;
    case "remote":
      // RSTA-01: not-installed git-source info row whose clone/mirror is not
      // materialized -- the dedicated `◌` dotted-circle glyph.
      return ICON_REMOTE;
    case "partially-available":
      // USTAT-01 / D-64-01: not-installed, partially-available info row -- the
      // dedicated `⊖` glyph, distinct from the `⊘` unavailable arm.
      return ICON_PARTIALLY_AVAILABLE;
    case "unavailable":
    case "failed":
      // Both use the prohibited-symbol glyph.
      return ICON_UNINSTALLABLE;
  }
}

type ComponentKind = keyof PluginInfoComponentsResolved["components"];

// The renderer emits one line per member of this tuple, so a kind the
// interface declares but this tuple omits renders nowhere. `as const` is what
// keeps each member's LITERAL type, and the coverage proof below is what turns
// an omission into a build failure; `satisfies` catches the other direction, a
// member that is not a kind at all. Annotating the tuple with `ComponentKind`
// slots instead would erase the literals and make the proof vacuous -- every
// slot would report the whole union and `Exclude` would always answer `never`.
const COMPONENT_KIND_NAMES = [
  "agents",
  "commands",
  "hooks",
  "mcp",
  "skills",
  "workflows",
] as const satisfies readonly ComponentKind[];

type AssertNever<T extends never> = T;
type UncoveredComponentKind = Exclude<ComponentKind, (typeof COMPONENT_KIND_NAMES)[number]>;
type ComponentKindsCoverageProof = AssertNever<UncoveredComponentKind>;

// INFO-02 / WFLW-04 completeness proof: a non-never `ComponentKindsCoverageProof`
// is a TS2344 build failure naming the uncovered kind. The proof is consumed
// here, by the tuple it guards, rather than exported for a caller who has no
// use for it.
const COMPONENT_KINDS = COMPONENT_KIND_NAMES satisfies readonly Exclude<
  ComponentKind,
  ComponentKindsCoverageProof
>[];

/**
 * Append the per-kind component lines, the optional `requires:` line and the
 * optional dependencies line for a resolved `PluginInfoRow`, in that order.
 * Per-kind order is alphabetical
 * (`agents`, `commands`, `hooks`, `mcp`, `skills`, `workflows`); within each
 * kind, names render in the caller-supplied order. The orchestrator pre-sorts;
 * the renderer does not.
 *
 * SURF-02 / D-63-04: the `hooks` kind is the only multi-line member;
 * the per-arm rendering is owned by `appendHooksBlock`. Every other
 * kind keeps the single-line `<kind>: <name>, <name>, ...` comma-join
 * shape.
 */
function appendResolvedComponentLines(
  lines: string[],
  components: PluginInfoComponentsResolved["components"],
  requires: PluginInfoComponentsResolved["requires"],
  dependencies: readonly string[] | undefined,
): void {
  for (const kind of COMPONENT_KINDS) {
    if (kind === "hooks") {
      appendHooksBlock(lines, components.hooks);
      continue;
    }

    if (kind === "mcp") {
      appendMcpLine(lines, components.mcp);
      continue;
    }

    const names = components[kind];
    if (names !== undefined && names.length > 0) {
      lines.push(`    ${kind}: ${names.join(", ")}`);
    }
  }

  appendRequiresLine(lines, requires);
  appendDependenciesLine(lines, dependencies);
}

/**
 * ANAME-07 / AVAR-04 / AVAR-05 / ASTAT-01: appends the optional
 * `    mcp: <list>` line. D-MSN-01: each entry is the name the active MCP
 * implementation registers the server under, or the server's Claude name when
 * the entry has no registered name. A left-out server adds
 * ` (unsupported <feature>)` and never a state. A written server adds its
 * state first, then its unset and withheld variable names, as
 * ` (state; unset A, B; withheld C)`, each part only when present or
 * non-empty. The entries arrive stamped and sorted.
 */
function appendMcpLine(
  lines: string[],
  entries: PluginInfoComponentsResolved["components"]["mcp"],
): void {
  if (entries !== undefined && entries.length > 0) {
    lines.push(`    mcp: ${entries.map((entry) => mcpEntryText(entry)).join(", ")}`);
  }
}

function mcpEntryText(entry: McpServerSummaryEntry): string {
  const shown = entry.registeredName ?? entry.name;
  if (entry.unsupportedFeature !== undefined) {
    return `${shown} (unsupported ${entry.unsupportedFeature})`;
  }

  const parts = [
    ...(entry.status === undefined ? [] : [entry.status]),
    ...variablePart("unset", entry.unsetVariables),
    ...variablePart("withheld", entry.withheldVariables),
  ];
  return parts.length === 0 ? shown : `${shown} (${parts.join("; ")})`;
}

function variablePart(label: string, names: readonly string[] | undefined): string[] {
  return names === undefined || names.length === 0 ? [] : [`${label} ${names.join(", ")}`];
}

/**
 * ADET-01: appends the optional `    requires: <list>` line. Each entry is the
 * companion name, followed by ` (missing)` when the orchestrator tagged it
 * missing. The orchestrator stamps and sorts the entries; the renderer only
 * formats them and takes no probe of its own.
 */
function appendRequiresLine(
  lines: string[],
  requires: PluginInfoComponentsResolved["requires"],
): void {
  if (requires !== undefined && requires.length > 0) {
    const entries = requires.map(({ companion, missing }) =>
      missing ? `${companion} (missing)` : companion,
    );
    lines.push(`    requires: ${entries.join(", ")}`);
  }
}

/**
 * Appends the optional `    dependencies: <list>` line. Both `renderPluginInfo`
 * arms end with this line: it follows every per-kind line and the
 * optional `requires:` line on the resolved arm, and after the
 * `components: not resolved` marker on the unresolved arm (INFO-02 / D-01-32).
 */
function appendDependenciesLine(
  lines: string[],
  dependencies: readonly string[] | undefined,
): void {
  if (dependencies !== undefined && dependencies.length > 0) {
    lines.push(`    dependencies: ${dependencies.join(", ")}`);
  }
}

/**
 * D-PO3-06: appends the optional `    options: <list>` line: each option key
 * with its state in brackets. The overview here spells out `not usable`.
 */
function appendOptionsLine(
  lines: string[],
  options: readonly PluginOptionState[] | undefined,
): void {
  if (options !== undefined && options.length > 0) {
    const entries = options.map((option) => `${option.key} (${optionWords(option)})`);
    lines.push(`    options: ${entries.join(", ")}`);
  }
}

/**
 * TYPE-01 / D-46-01a: render the dedicated `MarketplaceNotAddedMessage`
 * variant. Emits a bare column-0 row
 * `⊘ <name> [scope?] (failed) {marketplace not added}` with NO marketplace header (the row
 * IS the message). `name` carries the MARKETPLACE name. `scope` present =>
 * `[scope]` bracket; absent => no bracket. The version slot collapses to `""`
 * (the variant carries no version) and the brace carries the single `reason`
 * token `resolveNotAddedReason` chose (the variant carries no `reasons` field):
 * `marketplace not added`, or a scope-qualified sibling such as
 * `marketplace not added to user scope`.
 *
 * The brace is formatted by `composeReasons`, which adds nothing to the one
 * token -- info-surface rows NEVER emit soft-dep markers.
 */
export function renderMarketplaceNotAdded(
  message: MarketplaceNotAddedMessage,
  reason: Reason,
): string {
  return joinTokens([
    ICON_UNINSTALLABLE,
    message.name,
    message.scope === undefined ? "" : `[${message.scope}]`,
    renderVersion(undefined),
    "(failed)",
    composeReasons([reason]),
  ]);
}

/**
 * DIFF-01 / D-08 / D-14: the `reconcile-pending-empty` body line. The bytes are
 * locked to the `empty-steady-state` state of the pending section and the
 * `nothing-to-change` state of the apply section in `docs/output-catalog.md`.
 * The caller folds the message's advisories after it.
 */
export function renderReconcilePendingEmpty(
  command: ReconcilePendingEmptyMessage["command"],
): string {
  switch (command) {
    case "pending":
      return "Pending: /claude:plugin apply has nothing to change.";
    case "apply":
      return "Apply: nothing to change.";
    case "reset":
      return "Reset: nothing to change.";
  }
}

/** The `prune-empty` body: the scope held no orphaned dependency installs. */
export function renderPruneEmpty(message: PruneEmptyMessage): string {
  return `Nothing to prune in ${message.scope} scope: no orphaned dependency installs were found.`;
}

/**
 * The `prune-committed-warning` body: the scope line, then the cause line
 * indented two spaces, or nothing after the indent when there is no cause. It
 * takes the scope and the serialized chain, not the message, whose `cause` is
 * a live `Error`: the presentation step serializes and redacts the chain.
 */
export function renderPruneCommittedWarning(
  scope: Scope,
  cause: SerializedCauseChain | undefined,
): string {
  const causeTrailer = cause === undefined ? "" : formatCauseChain(cause);
  return `Prune committed in ${scope} scope.\n  ${causeTrailer}`;
}

/**
 * Render a `PluginInfoMessage` to its single-string body.
 *
 * Every plugin-info row renders the always-marketplace-header form:
 * marketplace header at col 0;
 * plugin row at 2-space indent (status glyph + name + optional scope
 * bracket + version + (status) + optional reasons brace); optional
 * description block wrapped via `wrapDescription(text, 4, 66)`, display lines, then
 * either per-kind component lists at 4-space indent + optional
 * `requires:` line + optional `dependencies:` line
 * (componentsResolved: true), or the single marker line
 * `    components: not resolved` followed by the same optional
 * `dependencies:` line (componentsResolved: false, D-01-32). The resolved
 * line order is components, `requires:`, `dependencies:`, `options:`, then
 * `note:`.
 *
 * Reasons brace via `composeReasons`, which formats `plugin.reasons` as
 * given -- info messages NEVER emit soft-dep markers. ADET-01: the companions
 * a resolved row needs render once, on the `requires:` line the orchestrator
 * stamped.
 *
 * WR-09: `notes` renders LAST -- after the component block and after any
 * `dependencies:` and `options:` line -- as one `    note: <text>` line per
 * entry. A row that carries none is byte-unchanged.
 *
 * D-SG-22: the clone note of an `info --fetch` renders under the row, after
 * the description and before the components, as a cascade row's does.
 *
 * SORT PRECONDITION: per-kind arrays, `requires` and `dependencies` MUST be
 * pre-sorted at message construction. The renderer does not sort.
 */
export function renderPluginInfo(message: PluginInfoMessage): string {
  const plugin = message.plugin;

  // INFO-02 standard path: marketplace header + 2-space-indent row + optional
  // description + display lines + clone note + per-kind components.
  const lines: string[] = [
    composeMpInfoHeader(
      message.marketplaceName,
      message.marketplaceScope,
      message.marketplaceDetails,
    ),
  ];

  const pluginRowLine = joinTokens([
    pluginInfoStatusGlyph(plugin.status),
    plugin.name,
    renderScopeBracket(plugin.scope, message.marketplaceScope),
    renderVersion(plugin.version),
    `(${plugin.status})`,
    composeReasons(plugin.reasons),
  ]);
  lines.push(`  ${pluginRowLine}`);

  if (plugin.description !== undefined && plugin.description.length > 0) {
    lines.push(...wrapDescription(plugin.description, 4, DESCRIPTION_MAX_COLS));
  }

  for (const [label, read] of DISPLAY_LINES) {
    const value = read(plugin);
    if (value !== undefined) {
      lines.push(`    ${label}: ${value}`);
    }
  }

  lines.push(...composeCloneNoteLines(plugin.clone, "    "));

  // INFO-02 / INFO-05: per-kind components OR the unresolved marker.
  switch (plugin.componentsResolved) {
    case true:
      if (plugin.componentPrefix !== undefined) {
        lines.push(`    component prefix: ${plugin.componentPrefix}`);
      }

      appendResolvedComponentLines(lines, plugin.components, plugin.requires, plugin.dependencies);
      break;

    case false:
      lines.push("    components: not resolved");
      // D-01-32: the cold git-source `(remote)` row carries the entry-declared list.
      appendDependenciesLine(lines, plugin.dependencies);
      break;
  }

  appendOptionsLine(lines, plugin.options);

  // WR-09: per-file advisories LAST, after every component line and after the
  // `dependencies:` and `options:` lines, one per entry in the order the
  // composer supplied.
  // The label is a fixed token: the byte form is pinned by the output catalog.
  for (const note of plugin.notes ?? []) {
    lines.push(`    note: ${note}`);
  }

  return lines.join("\n");
}

/**
 * Compose the single-marketplace block: header line followed by one composed
 * plugin block per `mp.plugins[]` entry, in caller order. Joined
 * with `\n` to produce the block string that `composeReconcileAppliedBody`
 * then joins with `\n\n` between marketplaces.
 */
function composeMarketplaceBlock(mp: ResolvedMarketplace): string {
  // The header formats `mp.reasons` as given; resolve composes soft-dep
  // markers on plugin rows only, so none can leak onto an mp-level row.
  const lines: string[] = [renderMpHeader(mp), ...composeMarketplaceCloneLines(mp)];
  for (const p of mp.plugins) {
    lines.push(...composePluginLines(p, mp.scope));
  }

  return lines.join("\n");
}

/**
 * RECON-04: compose the `reconcile-applied-cascade` body using the SAME
 * per-mp / per-plugin helpers the cascade arm uses, so realized transition
 * tokens (`added` / `installed` / `uninstalled` / `disabled` / `failed`)
 * render byte-identical to their standalone-command counterparts. The empty-
 * marketplaces case is unreachable (callers MUST short-circuit BEFORE
 * invoking notify() per NFR-2); we defensively fall back to the
 * `(no marketplaces)` sentinel for parity with the cascade arm.
 */
export function composeReconcileAppliedBody(marketplaces: readonly ResolvedMarketplace[]): string {
  const blocks = marketplaces.map((mp) => composeMarketplaceBlock(mp));
  return blocks.length === 0 ? "(no marketplaces)" : blocks.join("\n\n");
}

/**
 * SROW-01 / SROW-03 / SRCH-06 / SRCH-08: the body of a plugin search. A block
 * whose status is `failed` is a catalog that could not be read; every other
 * block holds one match. Each match prints at column 0 as
 * `<plugin>@<marketplace> [<scope>]` with `list`'s tokens and the lines `list`
 * prints under its row, in message order; the failed headers follow after a
 * blank line. Only a result with neither prints the no-match line, so an
 * unreadable catalog never reads as a clean miss.
 */
export function composePluginSearchBody(marketplaces: readonly ResolvedMarketplace[]): string {
  const matchLines = marketplaces
    .filter((mp) => mp.status !== "failed")
    .flatMap((mp) => composeSearchMatchLines(mp));
  const failedLines = marketplaces
    .filter((mp) => mp.status === "failed")
    .map((mp) => renderMpHeader(mp));
  const sections = [matchLines, failedLines].filter((lines) => lines.length > 0);
  if (sections.length === 0) {
    return "Plugin search: nothing matched.";
  }

  return sections.map((lines) => lines.join("\n")).join("\n\n");
}

function composeSearchMatchLines(mp: ResolvedMarketplace): string[] {
  return mp.plugins.flatMap((row) => [
    formatRowTokens(row, `${row.name}@${mp.name}`, () => `[${mp.scope}]`),
    ...composeRowTailLines(row),
  ]);
}

/**
 * PL-4: which rows carry the manifest description, as a TOTAL map over the
 * status union so a new variant fails `npm run check` rather than silently
 * losing its description line. The list inventory rows carry it; a cascade
 * `installed` row never sets `description`, so those stay single-line.
 */
const DESCRIPTION_BEARING_STATUS = {
  installed: true,
  upgradable: true,
  available: true,
  remote: true,
  unavailable: true,
  "partially-available": true,
  disabled: true,
  "partially-installed": true,
  "partially-upgradable": true,
  configured: false,
  updated: false,
  reinstalled: false,
  uninstalled: false,
  failed: false,
  skipped: false,
  "manual recovery": false,
  "will install": false,
  "will uninstall": false,
  "will enable": false,
  "will disable": false,
  "will update": false,
} as const satisfies Record<PluginNotificationMessage["status"], boolean>;

/**
 * The statuses the map above marks description-bearing, read back off that map
 * so the predicate's narrowing and its runtime decision come from one place and
 * cannot drift apart.
 */
type DescriptionBearingStatus = {
  [K in PluginNotificationMessage["status"]]: (typeof DESCRIPTION_BEARING_STATUS)[K] extends true
    ? K
    : never;
}[PluginNotificationMessage["status"]];

/** Narrow to the rows whose variant carries an optional `description`. */
function isDescriptionBearingRow(
  p: ResolvedRow,
): p is Extract<ResolvedRow, { status: DescriptionBearingStatus }> {
  return DESCRIPTION_BEARING_STATUS[p.status];
}

/**
 * D-SG-22: Claude Code's line for the first transport a GitHub clone chose,
 * and IN-A-02's line for a GitHub address written with `http://`. SG-ERR-01
 * settles the final wording.
 */
const CLONE_NOTE_LEADS = {
  "via-ssh": "Cloning via SSH",
  "via-https": "Cloning via HTTPS",
  "via-http": "Cloning via HTTP",
  "ssh-not-configured": "SSH not configured, cloning via HTTPS",
} as const satisfies Record<CloneNoteKind, string>;

/** An `ssh:`, `git+ssh:`, or `ssh+git:` URL. */
const SSH_SCHEME_URL = /^(?:ssh|git\+ssh|ssh\+git):\/\//i;

/** An scp address such as `git@github.com:owner/repo.git`: no slash before its first colon. */
const SCP_ADDRESS = /^[^/:]+:(?!\/\/)/;

/** An `http:` URL. */
const HTTP_SCHEME_URL = /^http:/i;

/**
 * The transport a clone of `url` runs over, in Claude Code's words. A plain
 * `http:` URL is `HTTP`, so a retry line never calls it HTTPS (IN-A-02).
 */
function cloneTransport(url: string): "SSH" | "HTTPS" | "HTTP" {
  if (SSH_SCHEME_URL.test(url) || SCP_ADDRESS.test(url)) {
    return "SSH";
  }

  return HTTP_SCHEME_URL.test(url) ? "HTTP" : "HTTPS";
}

/**
 * D-SG-22: the lines of a clone note, each after `indent`: Claude Code's line
 * for the first attempt, then one `<T1> clone failed, retrying with <T2>:
 * <url>` line per later attempt, where `<T1>` is the transport of the attempt
 * before it. A note that names the plugin whose clone it reports starts each
 * line with `<plugin>: ` after the indent. A row or block without a note has
 * no lines.
 */
function composeCloneNoteLines(clone: CloneTransportNote | undefined, indent: string): string[] {
  if (clone === undefined) {
    return [];
  }

  const start = clone.plugin === undefined ? indent : `${indent}${clone.plugin}: `;
  const lines = [`${start}${CLONE_NOTE_LEADS[clone.note]}: ${clone.url}`];
  let previous = clone.url;
  for (const url of clone.retries ?? []) {
    const retry = `${cloneTransport(previous)} clone failed, retrying with ${cloneTransport(url)}`;
    lines.push(`${start}${retry}: ${url}`);
    previous = url;
  }

  return lines;
}

/**
 * D-SG-22: the clone note lines of a marketplace block, indented under its
 * header like its plugin rows. Every block composer writes them right after
 * `renderMpHeader`.
 */
export function composeMarketplaceCloneLines(mp: ResolvedMarketplace): string[] {
  return composeCloneNoteLines(mp.clone, "  ");
}

function rowComponentNames(row: ResolvedRow): ComponentNames | undefined {
  return "componentNames" in row ? row.componentNames : undefined;
}

/** The clone note of a row whose status can carry one. */
function rowCloneNote(row: ResolvedRow): CloneTransportNote | undefined {
  return "clone" in row ? row.clone : undefined;
}

/**
 * Composes a resolved row, then its description, clone note, component names, hint, and
 * failure trailers.
 *
 * D-13: the argument's type must not contain a producer row that declares
 * `dependencies`, because `resolveRows` composes those markers into `reasons`.
 * The check runs on each member of a union argument.
 */
export function composePluginLines<R extends ResolvedRow>(
  p: R &
    ([R extends unknown ? ("dependencies" extends keyof R ? R : never) : never] extends [never]
      ? unknown
      : never),
  mpScope: Scope,
): string[] {
  return [`  ${formatPluginRow(p, mpScope)}`, ...composeRowTailLines(p)];
}

/** The 4-space lines under a plugin row: description, clone note, component names, hint, and failure. */
function composeRowTailLines(p: ResolvedRow): string[] {
  const lines: string[] = [];
  if (isDescriptionBearingRow(p)) {
    const label = p.displayName === p.name ? undefined : p.displayName;
    const line = [label, p.description].filter(Boolean).join(" -- ");
    if (line) {
      lines.push(`    ${truncateDescription(line)}`);
    }
  }

  lines.push(...composeCloneNoteLines(rowCloneNote(p), "    "));
  const names = rowComponentNames(p);
  if (names !== undefined) {
    lines.push(`    component names: ${printable(names.from)}: → ${printable(names.to)}:`);
  }

  // D-10: the resolved hint id selects its frozen 4-space-indented trailer.
  // The literals interpolate nothing (T-69-01).
  if (p.hint !== undefined) {
    lines.push(`    ${ROW_HINT_TRAILERS[p.hint]}`);
  }

  if (p.failure !== undefined) {
    lines.push(...composeFailureLines(p.failure));
  }

  return lines;
}

/**
 * D-11 / PMOD-03: the failure lines of a failed or manual-recovery row, or of a
 * realized row carrying a remedy cause, in order: the 4-space cause line (one
 * for each cause of a list, D-PO1-07), one
 * `    leaked: <path>` line per AS-7 leak, then each rollback phase as a 4-space
 * `[<phase>] (rollback failed)` row with its optional 6-space cause line.
 */
function composeFailureLines(failure: ResolvedFailure): string[] {
  const lines: string[] = [];
  pushCauseLine(lines, failure.cause, "    ");
  for (const leak of failure.leaks) {
    lines.push(`    leaked: ${leak}`);
  }

  for (const entry of failure.rollbackPartial) {
    lines.push(`    [${entry.phase}] (rollback failed)`);
    pushCauseLine(lines, entry.cause, "      ");
  }

  return lines;
}

function pushCauseLine(
  lines: string[],
  chain: SerializedCauseChain | undefined,
  indent: string,
): void {
  if (chain === undefined) {
    return;
  }

  // D-PO1-07: the causes of a list stand side by side, so each has its line.
  const chains =
    chain.list === true
      ? chain.causeChain.map((cause) => ({ causeChain: [cause], truncated: false }))
      : [chain];
  lines.push(...chains.map((one) => `${indent}${formatCauseChain(one)}`));
}

// ---------------------------------------------------------------------------
// D-10 text strategy: the trailing segments and the summary block.
//
// Grammar mini-spec (documented in docs/output-catalog.md per SNM-19 /
// SNM-20). The wire format of one structured notification is:
//
//   [<summary line>]            <-- iff the envelope is warning or error
//
//   <mp-header-1>
//     <plugin-row-1>
//       [cause-chain at 4-space indent if (failed | manual recovery) with cause,
//        or an unavailable or realized row whose producer set a cause]
//       [rollback child row at 4-space indent for each rollbackPartial phase]
//       [phase cause-chain at 6-space indent if phase.cause set]
//     <plugin-row-2>
//     ...
//
//   <mp-header-2>
//   ...
//
//   [<advisory lines>]
//
//   [<tally sentence> | <update no-op headline>]
//
//   [<reload> to pick up changes]  <-- iff the envelope needsReload and the host has a reload to name (RELOADCMD-D1)
//
//   [/claude:plugin apply to make these changes]  <-- iff the envelope needsApply
//
// Joins / separators:
//   - Plugin row prefix:                "  " (2 spaces)
//   - Cause-chain trailer prefix:       "    " (4 spaces)
//   - rollbackPartial child row prefix: "    " (4 spaces)
//   - rollbackPartial phase cause:      "      " (6 spaces)
//   - Between marketplace blocks:       "\n\n" (one blank line)
//   - Between every present segment:    "\n\n" (one blank line); an absent
//     segment is dropped before joining, so two segments are never separated
//     by two blank lines.
//
// Empty-marketplaces sentinel: "(no marketplaces)" on the plain cascade and
// the reconcile-applied cascade; the update no-op renders no sentinel.
// ---------------------------------------------------------------------------

/**
 * RELOADCMD-D1: the reload-hint trailer names the host's reload command, and a
 * one-shot run, which has none, gets no trailer.
 */
function reloadHintTrailer(needsReload: boolean, reload: ReloadCommand | undefined): string {
  return needsReload && reload !== undefined ? `${reload} to pick up changes` : "";
}

/**
 * APL-04 / D-05: the trailer of a `pending` block that holds a change. It is a
 * fixed literal that names no plugin, marketplace, or path (T-73-01).
 */
const APPLY_HINT_TRAILER = "/claude:plugin apply to make these changes";

/**
 * UGRM-01 / UGRM-02 never-silent no-op headline for a bulk `update` that
 * realized ZERO transitions (all targets up-to-date, OR the only surviving rows
 * are benign info skips such as a `(partially-upgradable)` decline). Hard-coded so
 * the byte form cannot drift from `docs/output-catalog.md`'s `all-up-to-date-noop`
 * / `skip-partially-upgradable-bulk` states -- mirrors the `reconcile-pending-empty`
 * byte-lock precedent. Emitted in PLACE of the tally sentence (a `tally {count: 0}`
 * override resolves to no tally), so the summary line never vanishes.
 */
const UPDATE_NO_OP_HEADLINE = "Plugin update: nothing to update";

/**
 * OUT-03: the tally sentence, `<Operation>: <n> failure(s), <n> warning(s),
 * <n> success(es)`, with the categories in that order and NO terminal period.
 * A category the resolved tally omits is omitted here. An absent tally is `""`.
 */
function tallySentence(tally: ResolvedTally | undefined): string {
  if (tally === undefined) {
    return "";
  }

  const parts: string[] = [];

  if (tally.failures > 0) {
    parts.push(tallyCategory(tally.failures, "failure", "failures"));
  }

  if (tally.warnings > 0) {
    parts.push(tallyCategory(tally.warnings, "warning", "warnings"));
  }

  if (tally.success !== undefined) {
    parts.push(...successParts(tally.success));
  }

  return `${tally.label}: ${parts.join(", ")}`;
}

/** The success part of a tally sentence, then the SRCH-09 `<n> not shown` part. */
function successParts({ count, verb, omitted }: ResolvedTallySuccess): string[] {
  // UGRM-02: a verb has no plural-s (`1 updated`, `2 updated`).
  const success =
    verb === undefined
      ? tallyCategory(count, "success", "successes")
      : tallyCategory(count, verb, verb);
  return omitted === undefined ? [success] : [success, `${omitted} not shown`];
}

/**
 * D-02 / D-15: the exact arguments of one notify call, the text and then an
 * optional severity. The text strategy decides how many there are.
 */
export type NotifyArguments = readonly [text: string] | readonly [text: string, severity: Severity];

/**
 * Formats one resolved envelope around a rendered body. It folds `body`, then
 * the no-op headline or the tally sentence, then the reload trailer, then the
 * apply trailer, dropping each absent segment and joining the rest with one
 * blank line. A warning or error envelope then prepends its summary line as its
 * own block (GRAM-01): one blank line, never a single `\n`, which would glue the
 * host `Error:` / `Warning:` label onto the first detail row. An info envelope
 * carries no summary line.
 *
 * D-15: an info envelope yields one argument, the text alone. A warning or
 * error envelope yields two, the text and its severity. RELOADCMD-D1: the
 * reload trailer names `reload`, the host's reload command, and is absent when
 * the host has none.
 */
export function formatEnvelopeArguments(
  envelope: ResolvedEnvelope,
  body: string,
  reload: ReloadCommand | undefined,
): NotifyArguments {
  const folded = [
    body,
    envelope.noOp ? UPDATE_NO_OP_HEADLINE : tallySentence(envelope.tally),
    reloadHintTrailer(envelope.needsReload, reload),
    envelope.needsApply ? APPLY_HINT_TRAILER : "",
  ]
    .filter((segment) => segment !== "")
    .join("\n\n");

  return envelope.severity === "info"
    ? [folded]
    : [`${envelope.summary}\n\n${folded}`, envelope.severity];
}

function autoapplyValueToken(value: boolean | undefined): string {
  if (value === undefined) {
    return "not set";
  }

  return value ? "on" : "off";
}

function autoapplyFileLabel(file: AutoapplyConfigFile): string {
  return `${file.file} [${file.scope}]`;
}

function autoapplyFileLine(file: AutoapplyFileValue): string {
  return `${autoapplyFileLabel(file)}: ${autoapplyValueToken(file.value)}`;
}

/**
 * AAP-04 / AAP-D2: the `autoapply` show and set text. A set names its write
 * first, as Claude Code's `Set effort level to ...`; then the effective value
 * and the file that set it, or `(default)`; then each listed file's own value.
 */
function composeAutoapplyStatusText(surface: AutoapplyStatusSurface): string {
  const effective =
    surface.source === undefined
      ? `Autoapply: ${autoapplyValueToken(surface.enabled)} (default)`
      : `Autoapply: ${autoapplyValueToken(surface.enabled)} (${autoapplyFileLabel(surface.source)})`;
  const body = [effective, surface.files.map((file) => autoapplyFileLine(file)).join("\n")].join(
    "\n\n",
  );
  return surface.set === undefined
    ? body
    : `Set autoapply to ${autoapplyValueToken(surface.set.value)} in ${autoapplyFileLabel(surface.set)}.\n\n${body}`;
}

const OPTION_STATE_WORDS = {
  set: "set",
  "not-set": "not set",
  "not-usable": "not usable",
} as const;

const LISTED_OPTION_STATES = { ...OPTION_STATE_WORDS, "not-usable": "set" } as const;

// The marks that turn the direction of the text after them. Other hidden
// characters stay, because U+200D joins the parts of an emoji.
const DIRECTION_MARK = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;

/**
 * D-PO3-05: an author's text on one line, so it cannot look like another
 * option or like another line of the output. Control characters go too, and so
 * do direction marks, which can reverse the rest of the row.
 */
function onOneLine(text: string): string {
  return text
    .replaceAll(DIRECTION_MARK, "")
    .replaceAll(/[\s\p{Cc}]+/gu, " ")
    .trim();
}

/** The words in the brackets of an option, such as `required, sensitive, not set` (D-PO3-05). */
function optionWords(
  option: PluginOptionState,
  words: Readonly<Record<keyof typeof OPTION_STATE_WORDS, string>> = OPTION_STATE_WORDS,
): string {
  return [
    option.required ? "required" : "optional",
    ...(option.sensitive ? ["sensitive"] : []),
    option.state === "unreadable" ? option.reason : words[option.state],
  ].join(", ");
}

/** Renders the saved state, then the title and any validation failure. */
function pluginOptionLines(option: PluginOptionState): readonly string[] {
  const title = onOneLine(option.title);
  const invalid = option.state === "not-usable";
  const words = optionWords(option, LISTED_OPTION_STATES);
  return [
    `    ${ICON_INSTALLED} ${option.key} (${words})${invalid ? " {invalid}" : ""}`,
    ...(title === "" ? [] : [`      ${title}`]),
    ...(invalid ? [`      ${onOneLine(option.reason)}`] : []),
  ];
}

/** Groups plugins under the same marketplace and scope, keeping the manifest's option order. */
function pluginOptionBlocks(groups: readonly PluginOptionGroup[]): string[] {
  const blocks = new Map<string, { marketplace: string; scope: string; lines: string[] }>();
  for (const { plugin, lists } of groups) {
    const at = plugin.indexOf("@");
    const name = plugin.slice(0, at);
    const marketplace = plugin.slice(at + 1);
    for (const { scopes, options } of lists) {
      const scope = scopes.join(", ");
      if (options.length === 0) {
        const subject = lists.length === 1 ? plugin : `${plugin} [${scope}]`;
        blocks.set(subject, { marketplace, scope, lines: [`${subject} has no options to set.`] });
        continue;
      }

      const header = `${ICON_INSTALLED} ${marketplace} [${scope}]`;
      const block = blocks.get(header) ?? { marketplace, scope, lines: [header] };
      block.lines.push(`  ${ICON_INSTALLED} ${name}`, ...options.flatMap(pluginOptionLines));
      blocks.set(header, block);
    }
  }

  return [...blocks.values()]
    .sort((a, b) => compareNames(a.marketplace, b.marketplace) || compareNames(a.scope, b.scope))
    .map(({ lines }) => lines.join("\n"));
}

/**
 * What the user does next, if anything. `configure` saves nothing while one of
 * the user's files cannot be read, so the user first corrects each of them
 * (D-PO4-01, D-PO4-02). While an option waits for a file, its state is not known
 * yet, so the correction is the whole step. Otherwise `configure` saves each of
 * the options, a sensitive one too (D-PO4-03).
 */
function pluginOptionStep(
  surface: PluginOptionsSurface,
  options: readonly PluginOptionState[],
): string[] {
  const { unread } = surface;
  if ("plugins" in surface || options.some(({ state }) => state === "unreadable")) {
    return unread.length === 0 ? [] : [unread.map(correctSavedOptions).join("\n")];
  }

  if (options.length === 0) {
    return [];
  }

  const command = `/claude:plugin configure ${surface.plugin} KEY=VALUE`;
  return unread.length === 0
    ? [`Set values with ${command}.`]
    : [`${correctionFirst(unread).join("")} Then set values with ${command}.`];
}

/** D-PO7-01: one read-only list and one next step per command. */
function composePluginOptionsText(surface: PluginOptionsSurface): string {
  const groups = "plugins" in surface ? surface.plugins : [surface];
  if (groups.length === 0) {
    return "No installed plugins have options.";
  }

  const blocks = pluginOptionBlocks(groups);
  const options = groups.flatMap(({ lists }) => lists.flatMap((list) => list.options));
  return [...blocks, ...pluginOptionStep(surface, options)].join("\n\n");
}

/**
 * AUP-03 / D-PL8-10: Claude Code's background update notice with the host's
 * reload command (D-PL8-11, RELOADCMD-D1); a one-shot run gets no reload tail.
 * D-PL8-21: names are deduplicated by the bare plugin name in first-seen order,
 * as Claude Code does, so a plugin updated in both scopes or from two
 * marketplaces is named once; two names are joined with "and", three or more
 * are counted.
 */
function composeBackgroundUpdateText(
  plugins: readonly BackgroundUpdatePlugin[],
  reload: ReloadCommand | undefined,
): string {
  const names = [...new Set(plugins.map((plugin) => plugin.name))];
  const subject = names.length <= 2 ? names.join(" and ") : `${names.length} plugins`;
  const updated = `${names.length === 1 ? "Plugin" : "Plugins"} updated: ${subject}`;
  return reload === undefined ? updated : `${updated} · Run ${reload} to apply`;
}

/** GEN-02 / GEN-03: the finding's remedy, which names the reset of both scopes when the finding says so. */
function findingRemedy(finding: StateGenerationFinding): string {
  return stateGenerationRemedy(
    finding.found,
    finding.bothScopes === true ? undefined : finding.scope,
  );
}

/**
 * GEN-03: the one text of a refusal over a `state.json` this build does not
 * read, so the command and the LLM tools say the same words.
 */
export function stateGenerationRefusalText(finding: StateGenerationFinding): string {
  return `${finding.scope} scope refused: this release does not read its state.json (schema version ${finding.found}), so nothing was changed. ${findingRemedy(finding)}`;
}

// ISO-01 / ISO-03: the way out of a shared store. It names the variable and
// "this project's .pi folder", never a path or the variable's value (D-SI-01).
const SCOPE_ROOTS_WAY_OUT =
  "Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder";

/**
 * ISO-01: the one text of the warning that the project scope is read as the
 * user scope, or skipped, so the commands, the load, and the LLM tools say the
 * same words.
 */
export function scopeRootsSharedText(relation: ScopeRootsOverlap): string {
  const finding =
    relation === "shared"
      ? "project scope read as the user scope: this project's .pi folder is also the Pi agent folder, so its plugins show once, under the user scope"
      : "project scope skipped: it is not clear whether this project's .pi folder is also the Pi agent folder, so only the user scope is read";
  return `${finding}, and commands that change plugins are refused. ${SCOPE_ROOTS_WAY_OUT}.`;
}

/** ISO-03 / D-SI-01: the text of a command refused over a shared or uncertain store. */
function scopeRootsRefusalText(relation: ScopeRootsOverlap): string {
  const finding =
    relation === "shared"
      ? "this project's .pi folder is also the Pi agent folder, so both scopes share one store, and nothing was changed"
      : "it is not clear whether this project's .pi folder is also the Pi agent folder, so nothing was changed";
  return `project and user scopes refused: ${finding}. ${SCOPE_ROOTS_WAY_OUT}, then retry.`;
}

// WISO-05 / D-SI-02: the way out of project workflows in a shared workflow
// folder. It never names PI_CODING_AGENT_DIR: set to the default agent folder,
// it moves the engine's user workflow folder and hides the user's workflows.
const WORKFLOW_FOLDER_WAY_OUT =
  "To fix it, uninstall them at project scope and install them at user scope";

/**
 * WISO-05 / D-SI-02: the text of the load warning that project plugins keep
 * workflows in a workflow folder that is, or may be, the user's. It names the
 * folders in words, never a path.
 */
function workflowFolderSharedText(relation: ScopeRootsOverlap, plugins: readonly string[]): string {
  const finding =
    relation === "shared"
      ? "project workflows show in every project: this project's .pi/workflows folder is your user workflow folder"
      : "project workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder";
  return `${finding}, and these project plugins keep workflows there: ${plugins.join(", ")}. ${WORKFLOW_FOLDER_WAY_OUT}.`;
}

/** ISO-01 / ISO-03 / WISO-05: the text of a raw kind that carries a relation. */
function scopeRootsSurfaceText(
  surface: ScopeRootsSharedSurface | ScopeRootsRefusedSurface | WorkflowFolderSharedSurface,
): string {
  switch (surface.kind) {
    case "scope-roots-shared":
      return scopeRootsSharedText(surface.relation);
    case "scope-roots-refused":
      return scopeRootsRefusalText(surface.relation);
    case "workflow-folder-shared":
      return workflowFolderSharedText(surface.relation, surface.plugins);
  }
}

/** The text as given, or nothing when it is empty. */
function nonEmptyNotice(text: string, severity: Severity): NotifyArguments | undefined {
  return text.length === 0 ? undefined : [text, severity];
}

/**
 * D-15: formats one resolved raw surface as its notify arguments. Every raw kind
 * passes its severity explicitly, read from `RAW_SURFACE_SEVERITY` (PMOD-01),
 * so each emitting arm yields two arguments.
 * `undefined` means nothing is emitted. The diagnostic arm reads the line count
 * and the async-rewake arm reads the summary length, so only a zero-length line
 * list or summary is a no-op (D-05, D-08); the hook-notice and fork-result arm
 * reads its text length the same way (D-CF5-14). `reload-started` emits nothing too
 * (RELOADCMD-D1). Producer strings pass through verbatim. `reload` is the
 * host's reload command, which the background update names, and which a
 * one-shot run lacks (RELOADCMD-D1).
 */
export function formatRawSurface(
  surface: ResolvedRawSurface,
  reload: ReloadCommand | undefined,
): NotifyArguments | undefined {
  // ISO-01 / ISO-03 / WISO-05: only the scope-roots and workflow folder kinds
  // carry a relation.
  if ("relation" in surface) {
    return [scopeRootsSurfaceText(surface), RAW_SURFACE_SEVERITY[surface.kind]];
  }

  switch (surface.kind) {
    case "usage-error":
      // SNM-13 / D-06: one blank line separates the message from nonempty usage.
      return [
        surface.usage === "" ? surface.message : `${surface.message}\n\n${surface.usage}`,
        RAW_SURFACE_SEVERITY[surface.kind],
      ];
    case "usage-info":
      return [surface.usage, RAW_SURFACE_SEVERITY[surface.kind]];
    case "autoapply-status":
      return [composeAutoapplyStatusText(surface), RAW_SURFACE_SEVERITY[surface.kind]];
    case "plugin-options":
      return [composePluginOptionsText(surface), RAW_SURFACE_SEVERITY[surface.kind]];
    case "diagnostic":
      return surface.lines.length === 0
        ? undefined
        : [`${surface.header}\n\n${surface.lines.join("\n")}`, RAW_SURFACE_SEVERITY[surface.kind]];
    case "async-rewake-summary":
      return nonEmptyNotice(surface.summary, RAW_SURFACE_SEVERITY[surface.kind]);
    case "stop-override-cap":
      // D-07: the cap arrives as data from the settle bridge.
      return [
        `Stop hook override cap reached.\n\n\`${surface.pluginId}\`'s Stop hook blocked ${surface.cap} times in a row; the turn ended despite its active block.`,
        RAW_SURFACE_SEVERITY[surface.kind],
      ];
    case "reconcile-aborted":
      return [`reconcile aborted: ${surface.causeMessage}`, RAW_SURFACE_SEVERITY[surface.kind]];
    case "plugin-path-skipped":
      return [
        `plugin PATH not refreshed for ${surface.scope} scope (install state unreadable): ${surface.reason}`,
        RAW_SURFACE_SEVERITY[surface.kind],
      ];
    case "state-generation-skipped":
      // GEN-02: the warning names the reset; it needs no reload.
      return [
        `${surface.scope} scope skipped: this release does not read its state.json (schema version ${surface.found}). ${findingRemedy(surface)}`,
        RAW_SURFACE_SEVERITY[surface.kind],
      ];
    case "state-generation-refused":
      return [stateGenerationRefusalText(surface), RAW_SURFACE_SEVERITY[surface.kind]];
    case "mcp-config-notices":
      return [
        composeMcpConfigNoticesText(surface.section, surface.notices),
        RAW_SURFACE_SEVERITY[surface.kind],
      ];
    case "background-update":
      return [
        composeBackgroundUpdateText(surface.plugins, reload),
        RAW_SURFACE_SEVERITY[surface.kind],
      ];
    case "hook-notice":
      return nonEmptyNotice(surface.text, surface.severity);
    case "fork-result":
      // D-CF5-14 / FMRUN-04: the producer composed the text and the seam made
      // it terminal-safe; it passes through as given.
      return nonEmptyNotice(surface.text, RAW_SURFACE_SEVERITY[surface.kind]);
    case "reload-started":
      // RELOADCMD-D1: Pi's terminal shows its own reload, and it rebuilds the chat
      // during the reload, so the text strategy adds nothing.
      return undefined;
  }
}

/** The text host gets one JSON value, with no status prefix or trailer. */
export function formatCommandJson(result: object): NotifyArguments {
  return [JSON.stringify(result)];
}
