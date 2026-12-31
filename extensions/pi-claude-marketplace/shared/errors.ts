import { boundedNote, compactOutput } from "./child-output.ts";
import { gitFailureRemedy } from "./git-failure-remedy.ts";
import { showHiddenCharacters } from "./hidden-characters.ts";
import { redactCredentials, redactRequestUrl } from "./redact-credentials.ts";
import { stateGenerationRemedy } from "./state-generation-remedy.ts";

import type { GitRemedyClass } from "./git-failure-remedy.ts";
import type { ContentReason } from "./notification-types.ts";

/** Rejects a host mode before an operation starts or output is delivered. */
export class UnsupportedModeError extends Error {
  readonly mode: string;

  constructor(mode: string) {
    super(`Unsupported notification mode: ${mode}`);
    this.name = "UnsupportedModeError";
    this.mode = mode;
  }
}

/** Normalize a thrown `unknown` to its message text, since `instanceof Error`
 *  narrowing must be repeated everywhere a caught value is interpolated. */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }

  try {
    return String(err);
  } catch {
    // A null-prototype object or a throwing `toString` has no string form.
    return "unknown error";
  }
}

/**
 * Structural predicate for `NodeJS.ErrnoException`. The `.code` property is
 * what every errno-dispatching narrower keys on, and `instanceof` cannot see
 * it because Node throws plain `Error` objects with the field attached.
 *
 * One definition, shared by every errno-dispatching narrower in the codebase
 * instead of each keeping a private copy.
 *
 * The `& { code: string }` intersection states what the body proves.
 * `NodeJS.ErrnoException` declares `code?: string`, so without it every
 * consumer has to re-handle a `code` this predicate has already excluded.
 */
export function isErrnoException(err: unknown): err is NodeJS.ErrnoException & { code: string } {
  return (
    err instanceof Error && "code" in err && typeof (err as { code?: unknown }).code === "string"
  );
}

/**
 * Depth bound shared by every `Error.cause` walk in the codebase (T-13-04 DoS
 * mitigation). One constant rather than a literal per walker, so a change to
 * the bound cannot drift out of sync across walkers.
 */
export const CAUSE_CHAIN_MAX_DEPTH = 5;

/** Whether a chain link carries a further, non-self-referencing cause. */
export function hasOnwardCause(err: unknown): boolean {
  return err instanceof Error && err.cause !== undefined && err.cause !== err;
}

/**
 * Walk an `Error.cause` chain, yielding each link including the head.
 *
 * The SOLE traversal primitive: the depth bound and the self-reference cycle
 * guard live here once, so a change to either lands in one place. Callers
 * differ only in what they look for -- `serializeCauseChain` renders every link,
 * `findManualRecoveryError` takes the first link of a class, and
 * `manualRecoveryLeaks` takes the first link that carries a payload.
 *
 * Stops after `CAUSE_CHAIN_MAX_DEPTH` links, or earlier when a link has no
 * onward cause or its `.cause` references itself.
 */
function* causeChain(err: unknown): Generator {
  let current: unknown = err;
  for (let depth = 0; depth < CAUSE_CHAIN_MAX_DEPTH; depth++) {
    yield current;
    if (!hasOnwardCause(current)) {
      return;
    }

    current = (current as Error).cause;
  }
}

export type CleanupLifecycle = "prepare" | "abort" | "commit" | "rollback";
export type CleanupArtifact = "skills" | "commands" | "agents" | "mcp" | "workflows";

/** Immutable diagnostic for one terminal artifact-cleanup failure. */
export interface CleanupFailure {
  readonly phase: CleanupLifecycle;
  readonly artifact: CleanupArtifact;
  readonly path: string;
  readonly cause: Error;
}

/**
 * Secondary cleanup context wrapped around an unchanged operational failure.
 * `cause` and `primary` both retain the original Error instance; cleanup facts
 * stay structured until the cause-chain renderer formats them for display.
 */
export class CleanupContextError extends Error {
  readonly primary: Error;
  readonly cleanupFailures: readonly CleanupFailure[];

  constructor(primary: Error, cleanupFailures: readonly CleanupFailure[]) {
    super(primary.message, { cause: primary });
    this.name = "CleanupContextError";
    this.primary = primary;
    this.cleanupFailures = Object.freeze(
      cleanupFailures.map((failure) => Object.freeze({ ...failure })),
    );
  }
}

/** Preserve the primary error and append immutable cleanup facts when present. */
export function errorWithCleanupFailures(
  err: unknown,
  cleanupFailures: readonly CleanupFailure[],
): Error {
  const normalized = err instanceof Error ? err : new Error(errorMessage(err));
  if (cleanupFailures.length === 0) {
    return normalized;
  }

  if (normalized instanceof CleanupContextError) {
    return new CleanupContextError(normalized.primary, [
      ...normalized.cleanupFailures,
      ...cleanupFailures,
    ]);
  }

  return new CleanupContextError(normalized, cleanupFailures);
}

/** Return the first structured cleanup collection in a bounded cause chain. */
export function cleanupFailuresFromError(err: unknown): readonly CleanupFailure[] {
  for (const link of causeChain(err)) {
    if (link instanceof CleanupContextError) {
      return link.cleanupFailures;
    }
  }

  return Object.freeze([]);
}

/**
 * D-11: one `Error.cause` chain as display data. `causeChain` holds the
 * rendered entries of each link, head first. `truncated` is set when the walk
 * stopped at the depth bound and the last link still carries an onward cause.
 * `list` is set for a `CauseListError`, whose entries are causes side by side:
 * the text output gives each its own `cause:` line. The JSON output does not
 * write `list`.
 */
export interface SerializedCauseChain {
  readonly causeChain: readonly string[];
  readonly truncated: boolean;
  readonly list?: true;
}

/**
 * D-PO1-07: several causes of one failure, each a sentence of its own. They
 * are no chain, because none of them led to the next.
 */
export class CauseListError extends Error {
  readonly causes: readonly string[];
  constructor(causes: readonly string[]) {
    super(causes.join(" "));
    this.name = "CauseListError";
    this.causes = causes;
  }
}

/**
 * D-11 / MSG-CC-1: serializes the depth-5 `Error.cause` walk of `err`, or
 * returns `undefined` when `err` is `undefined` or `null`. A present value
 * always yields at least one link.
 *
 * Walker contract:
 *   - Depth bound 5 prevents pathological cycles (T-13-04 DoS mitigation).
 *   - Cycle detection: `current.cause !== current` -- an Error whose own
 *     `.cause` is itself terminates the walk at depth 1.
 *   - Each link is its `Error.message` verbatim. A `GitCommandError` link
 *     yields up to three entries in this order: its typed line, the remedy
 *     of its class, and `git printed: <output>` (D-SG-31, D-SG-32,
 *     `gitFailureDetails`). The depth bound counts links, not entries. A
 *     `CauseListError` yields one entry for each of its causes. A
 *     `CleanupContextError` link appends its `(cleanup: ...)` facts with
 *     every path reduced to its basename. A `string` cause renders verbatim; any other value renders
 *     via `Object.prototype.toString.call(c)`, so a `{x: 1}` cause renders as
 *     `[object Object]` without the `String()` coercion the ESLint rule
 *     `@typescript-eslint/no-base-to-string` forbids.
 *   - `truncated` is set when the walk stopped at the depth bound while the
 *     last link still has an onward cause.
 *
 * NFR-9: surfaces only `Error.message` (or the `String` /
 * `Object.prototype.toString` fallback for non-Error) and the details of a
 * git link. No `.stack`, no absolute cleanup paths. This is the single
 * serialization site for cause chains, and it redacts the credentials of
 * every entry (PMOD-04, D-07, D-SG-35).
 * `linkMessage` stays unredacted, because `redactCauseChain` rebuilds links
 * from it before they are serialized here.
 */
export function serializeCauseChain(err: unknown): SerializedCauseChain | undefined {
  if (err === undefined || err === null) {
    return undefined;
  }

  // The walk stops either because the chain ended or because it hit the depth
  // bound. Only the second case leaves the LAST yielded link still carrying an
  // onward cause, which is exactly the truncation condition.
  const links = [...causeChain(err)];
  return {
    causeChain: links.flatMap(linkEntries).map((entry) => redactCredentials(entry)),
    truncated: hasOnwardCause(links.at(-1)),
    ...(err instanceof CauseListError && { list: true }),
  };
}

/** `entry` with each hidden character but a line break shown as its code point. */
export function shownCauseEntry(entry: string): string {
  return entry.split("\n").map(showHiddenCharacters).join("\n");
}

/**
 * MSG-CC-1 (CMC-18): the one cause-line format,
 * `cause: <l1> -> <l2> -> ... [(truncated)]`. The ` (truncated)` suffix
 * follows the last link.
 */
export function formatCauseChain(chain: SerializedCauseChain): string {
  const suffix = chain.truncated ? " (truncated)" : "";
  return `cause: ${chain.causeChain.map(shownCauseEntry).join(" -> ")}${suffix}`;
}

/**
 * MSG-CC-1 (CMC-18): the cause line of `err` as `formatCauseChain` writes it.
 * Returns `""` when `err` is `undefined` or `null` so callers can compose
 * `body + (trailer === "" ? "" : "\n\n" + trailer)` without extra guards.
 * The notification renderer reads the serialized chain from the resolved row
 * instead; producer-side callers that compose text outside the notify path use
 * this.
 */
export function causeChainTrailer(err: unknown): string {
  const chain = serializeCauseChain(err);
  return chain === undefined ? "" : formatCauseChain(chain);
}

/**
 * One cause-chain link's display text: a `CleanupContextError` appends its
 * cleanup facts, any other `Error` renders its message, a string renders
 * verbatim, and anything else renders through `Object.prototype.toString`.
 * Exported so `shared/redact-absolute-paths.ts`'s `redactCauseChain` renders
 * a rebuilt link exactly as `causeChainTrailer` would render the original.
 */
export function linkMessage(link: unknown): string {
  if (link instanceof CleanupContextError) {
    const details = link.cleanupFailures.map(renderCleanupFailure).join("; ");
    return `${link.message} (cleanup: ${details})`;
  }

  if (link instanceof Error) {
    return link.message;
  }

  if (typeof link === "string") {
    return link;
  }

  return Object.prototype.toString.call(link);
}

// A git link expands into its typed line and its details, and a list into its
// causes; any other link is one entry.
function linkEntries(link: unknown): readonly string[] {
  if (link instanceof CauseListError) {
    return link.causes;
  }

  return link instanceof GitCommandError
    ? [link.message, ...gitFailureDetails(link)]
    : [linkMessage(link)];
}

function renderCleanupFailure(failure: CleanupFailure): string {
  const basename = failure.path.replace(/^.*[\\/]/u, "");
  const diagnostic = failure.cause.message.split(failure.path).join(basename);
  return `${failure.phase} ${failure.artifact} ${basename}: ${diagnostic}`;
}

/**
 * Compose `errorMessage(err) [\n\n${causeChainTrailer(err)}]` for outcome
 * `notes` aggregated outside the notify path. The `notify` renderer trails
 * the cause chain automatically below the plugin row; this helper exists for
 * outcome-aggregation callsites (orchestrators/marketplace/update.ts,
 * orchestrators/plugin/reinstall-flow.ts, orchestrators/plugin/update-flow.ts) that
 * need the same text without going through the notify channel.
 *
 * Single canonical implementation here is the source of truth -- if the
 * cause-chain trailer contract changes (depth bound, separator, trimming
 * rule), the change lands once.
 */
export function composeErrorWithCauseChain(err: unknown): string {
  const trailer = causeChainTrailer(err);
  return trailer === "" ? errorMessage(err) : `${errorMessage(err)}\n\n${trailer}`;
}

/**
 * If `leak` is non-undefined, return a new Error that names both `err` and
 * the leak so the user sees the original cause AND the manual-cleanup hint
 * in the same notification.
 *
 * Returns the unchanged error (wrapped to Error if needed) when `leak` is
 * undefined so call-sites can write `throw appendLeakToError(err, await
 * cleanupStaging(...))` regardless of whether cleanup actually leaked.
 */
export function appendLeakToError(err: unknown, leak: string | undefined): Error {
  const baseError = err instanceof Error ? err : new Error(String(err));
  if (leak === undefined) {
    return baseError;
  }

  return new CleanupLeakError(baseError, leak);
}

/**
 * MA-9 / INR-02: an error whose cleanup leaked. `cause` is the original
 * failure, so a classifier reads the reason through the wrapper.
 */
// fallow-ignore-next-line unused-export -- appendLeakToError builds it and withoutCleanupLeaks reads it in production, and the tests narrow on it with instanceof.
export class CleanupLeakError extends Error {
  override readonly cause: Error;
  constructor(original: Error, leak: string) {
    super(`${original.message} (additionally: ${leak})`, { cause: original });
    this.name = "CleanupLeakError";
    this.cause = original;
  }
}

/**
 * INR-02: the failure behind the `CleanupLeakError` wrappers, walked through
 * `causeChain`. A chain of wrappers deeper than its cap is returned as given.
 */
export function withoutCleanupLeaks(err: unknown): unknown {
  for (const link of causeChain(err)) {
    if (!(link instanceof CleanupLeakError)) {
      return link;
    }
  }

  return err;
}

/** Sequential `appendLeakToError` for multiple leak sources -- chains via Error.cause. */
export function appendLeaks(err: unknown, leaks: readonly (string | undefined)[]): Error {
  let wrapped = err instanceof Error ? err : new Error(String(err));
  for (const leak of leaks) {
    wrapped = appendLeakToError(wrapped, leak);
  }

  return wrapped;
}

/**
 * MA-6: stale source clone refusal. The absolute path is the canonical hint.
 *
 * `mpName` (D-48-A / ATTR-07) carries the derived marketplace name so the
 * `marketplace add` entrypoint can render the `(failed) {stale clone}` row on
 * the marketplace SUBJECT (the stale clone is detected post-manifest, so the
 * name is known). Optional to preserve existing two-arg-less call sites.
 */
export class StaleSourceCloneError extends Error {
  readonly absPath: string;
  readonly mpName?: string;
  constructor(absPath: string, mpName?: string) {
    super(`stale source clone at ${absPath}`);
    this.name = "StaleSourceCloneError";
    this.absPath = absPath;
    if (mpName !== undefined) {
      this.mpName = mpName;
    }
  }
}

/**
 * MA-14: `marketplace add` recognized its own leftover clone but could not fully
 * remove it. The add never renames over the partly removed tree, and it keeps
 * the removal leak as data so the standalone row can report it (WR-02). The
 * message and the `{stale clone}` classification are the parent's.
 */
export class UnremovableLeftoverCloneError extends StaleSourceCloneError {
  readonly removalLeak: string;
  constructor(absPath: string, mpName: string, removalLeak: string) {
    super(absPath, mpName);
    this.name = "UnremovableLeftoverCloneError";
    this.removalLeak = removalLeak;
  }
}

/**
 * MA-13: `marketplace add` found a directory at the destination but could not
 * read its `.git/config`, so it cannot tell whose clone the directory is.
 * `failure` records why: `permission-denied` for EACCES/EPERM, `unreadable`
 * for any other read error. The add entrypoint renders it on the marketplace
 * SUBJECT (`mpName`) as `{permission denied}` or `{unreadable}`.
 */
export class UnreadableSourceCloneError extends Error {
  readonly absPath: string;
  readonly mpName: string;
  readonly failure: "permission-denied" | "unreadable";
  constructor(
    absPath: string,
    mpName: string,
    failure: "permission-denied" | "unreadable",
    options?: ErrorOptions,
  ) {
    super(`cannot read the source clone at ${absPath}: ${failure}`, options);
    this.name = "UnreadableSourceCloneError";
    this.absPath = absPath;
    this.mpName = mpName;
    this.failure = failure;
  }
}

/** MA-8: duplicate marketplace name in chosen scope. */
export class MarketplaceDuplicateNameError extends Error {
  readonly mpName: string;
  readonly scope: "user" | "project";
  constructor(mpName: string, scope: "user" | "project") {
    super(`Marketplace "${mpName}" already exists in ${scope} scope.`);
    this.name = "MarketplaceDuplicateNameError";
    this.mpName = mpName;
    this.scope = scope;
  }
}

/** MR-1: marketplace not found in any of the specified scopes (single-scope or both). */
export class MarketplaceNotFoundError extends Error {
  readonly mpName: string;
  readonly scopes: readonly ("user" | "project")[];
  constructor(mpName: string, scopes: readonly ("user" | "project")[]) {
    super(
      `Marketplace "${mpName}" not found in ${scopes.length === 0 ? "any" : scopes.join(", ")} scope${scopes.length === 1 ? "" : "s"}.`,
    );
    this.name = "MarketplaceNotFoundError";
    this.mpName = mpName;
    this.scopes = scopes;
  }
}

/**
 * FIX-03 / D-MF-02: the refusal of a command that would write a plugin
 * declaration into the base config (`claude-plugins.json`) while only the local
 * layer declares the plugin's marketplace.
 *
 * The message IS the failed row's cause line. It is built from fixed text and a
 * marketplace name that passed `assertSafeName`, so it carries no path. One
 * exported class lets `instanceof` agree across the plugin verbs, as with
 * `MarketplaceNotAddedSignal`. It lives here because the marketplace verbs
 * refuse with it too (LAYER-02), and `orchestrators/marketplace/shared.ts`
 * cannot import `orchestrators/plugin/shared.ts`, which already imports
 * `orchestrators/marketplace/shared.ts`.
 */
export class MarketplaceInLocalLayerOnlyError extends Error {
  readonly marketplace: string;
  constructor(marketplace: string) {
    super(
      `The marketplace ${marketplace} is declared only in the local config (claude-plugins.local.json). Run the command again with --local.`,
    );
    this.name = "MarketplaceInLocalLayerOnlyError";
    this.marketplace = marketplace;
  }
}

// How the undeclarable-source cause names each layer's config: with its file
// at the first mention, and by the config alone after that.
const UNDECLARABLE_CONFIG_NAMES = {
  base: { first: "the base config (claude-plugins.json)", later: "the base config" },
  local: { first: "the local config (claude-plugins.local.json)", later: "the local config" },
} as const;

/**
 * LAYER-06 / D-MF-03: the refusal of a command that would declare a plugin in
 * a layer that lacks the plugin's marketplace, when no source is known to
 * declare that marketplace with. The scope's record holds no string source (a
 * forward-compatible source kind, NFR-12) and the other layer does not declare
 * the marketplace either. Writing the plugin key alone would leave the layer
 * declaring a plugin without its marketplace.
 *
 * The message IS the failed row's cause line. It is built from fixed text, a
 * marketplace name that passed `assertSafeName`, and the config of the layer
 * the refused write targets, so it carries no path.
 */
export class MarketplaceSourceUndeclarableError extends Error {
  readonly marketplace: string;
  readonly layer: "base" | "local";
  constructor(marketplace: string, layer: "base" | "local") {
    const config = UNDECLARABLE_CONFIG_NAMES[layer];
    super(
      `The scope records the marketplace ${marketplace} with no source that ${config.first} can declare. Declare the marketplace in ${config.later}, then run the command again.`,
    );
    this.name = "MarketplaceSourceUndeclarableError";
    this.marketplace = marketplace;
    this.layer = layer;
  }
}

/**
 * LAYER-02 / D-MF-03: the refusal of a `--local` command that names a
 * marketplace only the base layer declares. A named command changes only its
 * target layer, so it cannot act on a declaration in the other one.
 *
 * The message IS the failed row's cause line. It is built from fixed text and a
 * marketplace name that passed `assertSafeName`, so it carries no path.
 */
export class MarketplaceInBaseLayerOnlyError extends Error {
  readonly marketplace: string;
  constructor(marketplace: string) {
    super(
      `The marketplace ${marketplace} is declared only in the base config (claude-plugins.json). Run the command again without --local.`,
    );
    this.name = "MarketplaceInBaseLayerOnlyError";
    this.marketplace = marketplace;
  }
}

/**
 * LAYER-04 / D-MF-03: the refusal of a named plugin command without `--local`
 * when only the local layer declares the plugin. A named command changes only
 * its target layer, so it cannot act on a declaration in the other one.
 *
 * The message IS the failed row's cause line. It is built from fixed text and
 * names that passed `assertSafeName`, so it carries no path.
 */
export class PluginInLocalLayerOnlyError extends Error {
  readonly plugin: string;
  readonly marketplace: string;
  constructor(plugin: string, marketplace: string) {
    super(
      `The plugin ${plugin}@${marketplace} is declared only in the local config (claude-plugins.local.json). Run the command again with --local.`,
    );
    this.name = "PluginInLocalLayerOnlyError";
    this.plugin = plugin;
    this.marketplace = marketplace;
  }
}

/**
 * LAYER-04 / D-MF-03: the refusal of a named plugin command with `--local`
 * when only the base layer declares the plugin.
 *
 * The message IS the failed row's cause line. It is built from fixed text and
 * names that passed `assertSafeName`, so it carries no path.
 */
export class PluginInBaseLayerOnlyError extends Error {
  readonly plugin: string;
  readonly marketplace: string;
  constructor(plugin: string, marketplace: string) {
    super(
      `The plugin ${plugin}@${marketplace} is declared only in the base config (claude-plugins.json). Run the command again without --local.`,
    );
    this.name = "PluginInBaseLayerOnlyError";
    this.plugin = plugin;
    this.marketplace = marketplace;
  }
}

/**
 * WR-04 / LAYER-07: the `marketplace add` that a project install runs for a
 * marketplace only the user scope records failed. `reason` is the token
 * `marketplace add` reports for the same failure, so the install row carries
 * it too.
 *
 * The install row prints the message as the first entry of its cause line, so
 * the caller passes the add error's message with its absolute paths already
 * reduced to their last segment (NFR-9). The cause is the add failure's onward
 * chain (`redactOnwardChain`), so a git failure's remedy and git's output
 * follow that message, as they follow it on the explicit add's row (D-SG-31).
 * The add's own error is not kept as `cause`: the cause-chain trailer would
 * print its unreduced message.
 */
export class InstallMarketplaceAddError extends Error {
  readonly reason: ContentReason;
  constructor(reason: ContentReason, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "InstallMarketplaceAddError";
    this.reason = reason;
  }
}

/** D-14 / MU-5: marketplace update failure preserves the retry-hint slot per MU-5. */
export class MarketplaceUpdateError extends Error {
  readonly retryHint: string;
  constructor(message: string, opts: { cause?: unknown; retryHint?: string } = {}) {
    super(message, opts.cause === undefined ? undefined : { cause: opts.cause });
    this.name = "MarketplaceUpdateError";
    this.retryHint = opts.retryHint ?? "";
  }
}

/**
 * D-04 / D-07: the manifest text that `state.json` saved from the last
 * successful add or refresh of a marketplace does not parse, so `marketplace
 * update` cannot tell whether a refresh changed the marketplace. The refresh
 * refuses with `{unreadable}` before it reads or fetches the source, and the
 * record stays as it was.
 */
export class MarketplaceBaselineUnreadableError extends Error {
  readonly mpName: string;
  constructor(mpName: string, options?: ErrorOptions) {
    super(`The saved manifest of marketplace "${mpName}" in state.json is unreadable.`, options);
    this.name = "MarketplaceBaselineUnreadableError";
    this.mpName = mpName;
  }
}

/**
 * D-PL5-07 / D-PL5-10: the host answered a hosted catalog download with a
 * status that is not 2xx. `shared/git-failure-classifiers.ts` reads
 * `data.statusCode` as it reads a git host's status: 401/403, 404/410, or any
 * other status.
 */
export class HostedManifestHttpError extends Error {
  readonly data: { readonly statusCode: number };
  constructor(url: string, statusCode: number) {
    super(
      `HTTP ${statusCode} error while downloading marketplace from ${redactRequestUrl(url)}. The marketplace file may not exist at this URL.`,
    );
    this.name = "HostedManifestHttpError";
    this.data = { statusCode };
  }
}

/**
 * D-PL5-07 / D-PL5-10: a hosted catalog download that got no usable answer.
 * `network` is a connection that failed or timed out. `unreadable` is an
 * answer the download refuses: a body over the size cap, a redirect it does
 * not follow, or a URL that carries a user name or password.
 */
export class HostedManifestFetchError extends Error {
  readonly failure: "network" | "unreadable";
  constructor(failure: "network" | "unreadable", message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "HostedManifestFetchError";
    this.failure = failure;
  }
}

/**
 * GHB-01: the cause `platform/git.ts` attaches to a failed network call whose
 * URL the GitHub base override rewrote. `url` is the URL actually fetched.
 */
export class FetchedUrlCause extends Error {
  readonly url: string;
  constructor(url: string) {
    super(`fetched ${url}`);
    this.name = "FetchedUrlCause";
    this.url = url;
  }
}

/**
 * GHB-01 / GHB-04: whether the cause chain holds a `FetchedUrlCause`, which is
 * true only when the GitHub base override rewrote the failed call's URL.
 */
export function hasFetchedUrlCause(err: unknown): boolean {
  for (const link of causeChain(err)) {
    if (link instanceof FetchedUrlCause) {
      return true;
    }
  }

  return false;
}

const INVALID_GITHUB_BASE_URL_RULES = {
  "not-a-url": "is not a valid URL.",
  scheme: "must use the https scheme.",
  userinfo: "must not contain a user name or password.",
  query: "must not contain a query.",
  fragment: "must not contain a fragment.",
  "equals-sign": "must not contain an equals sign.",
} as const;

/**
 * GHB-03: the GitHub base URL variable is set to a value the override refuses.
 * `problem` names the first rule the value breaks. `equals-sign` exists because
 * the base becomes part of a `-c url.<base>/.insteadOf=` key, and git splits a
 * `-c` pair at its first `=` (D-SG-16).
 *
 * AUTH-09: the message names the variable and the rule, never the value, which
 * can carry a token. It contains no slash, because json and rpc command-failure
 * output treats a slash outside a complete URL as a local path and replaces the
 * message.
 */
export class InvalidGitHubBaseUrlError extends Error {
  readonly variable: string;
  readonly problem: "not-a-url" | "scheme" | "userinfo" | "query" | "fragment" | "equals-sign";
  constructor(
    variable: string,
    problem: "not-a-url" | "scheme" | "userinfo" | "query" | "fragment" | "equals-sign",
  ) {
    super(`${variable} ${INVALID_GITHUB_BASE_URL_RULES[problem]}`);
    this.name = "InvalidGitHubBaseUrlError";
    this.variable = variable;
    this.problem = problem;
  }
}

/**
 * D-48-B: typed marketplace-manifest parse/validation failure.
 *
 * Thrown by `domain/manifest.ts::loadMarketplaceManifestUncached` for BOTH
 * malformed JSON and a schema-invalid manifest. Giving the failure a typed
 * class lets consumers narrow on `instanceof` instead of substring-matching
 * the message text or sniffing for `SyntaxError`:
 *   - `orchestrators/marketplace/add.ts::classifyAddError` and
 *     `orchestrators/marketplace/update.ts::refreshFailureReasons` map it
 *     through `narrowProbeError`: `unparseable` for malformed JSON,
 *     `invalid manifest` for a schema-invalid manifest (ATTR-07, ATTR-10,
 *     MPA-02), so a path-source manifest failure never falls back to the
 *     lying `network unreachable` default (NFR-5).
 *
 * The original `SyntaxError` (when one originated the failure) is preserved via
 * `Error.cause` so the depth-5 `causeChainTrailer` walker still surfaces the
 * root parse error. The manifest negative-cache (`domain/manifest-cache.ts`)
 * re-throws the SAME instance until the file changes -- a
 * typed instance survives that re-throw unchanged (D-48-B).
 */
export class InvalidMarketplaceManifestError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "InvalidMarketplaceManifestError";
  }
}

/**
 * MKT-01 / D-PL5-02 / D-PL5-27: a manifest declared a name Claude Code reserves
 * for the anthropics GitHub organization, from another source. The message is
 * Claude Code's refusal sentence. As an `InvalidMarketplaceManifestError` it
 * reads `invalid manifest` wherever an add or a refresh failure is classified.
 */
export class ReservedMarketplaceNameError extends InvalidMarketplaceManifestError {
  constructor(refusal: string) {
    super(refusal);
    this.name = "ReservedMarketplaceNameError";
  }
}

/**
 * CFG-03 / LAYER-04: a layer config that a named plugin command must read could
 * not be read: an EACCES, a truncated mid-save file, or a schema violation. It
 * is an invalid manifest, so every narrowing that maps one to
 * `{invalid manifest}` keeps doing so. Its own class lets a caller tell this
 * refusal from a marketplace manifest that failed to parse, whose message
 * carries parser text from a cloned repository.
 *
 * The message IS the failed row's cause line. It names the file by its
 * basename only, so it carries no path.
 */
export class LayerConfigUnreadableError extends InvalidMarketplaceManifestError {
  readonly basename: string;
  constructor(basename: string) {
    super(`Config file "${basename}" failed schema validation.`);
    this.name = "LayerConfigUnreadableError";
    this.basename = basename;
  }
}

/**
 * LAYER-04 / D-05-07: a nameless `update` or `reinstall` with `--local` could
 * not read the dependencies of a plugin it covers, so it cannot tell which
 * dependencies to cover. The whole command refuses with `{unreadable}` and
 * changes nothing, as `uninstall` and `marketplace remove` refuse.
 *
 * D-18-17: the dependency-constraint gate's declaration walk throws it too,
 * for `update` and `reinstall`, when it cannot read a recorded plugin's
 * declarations. The plugin's row fails with `{unreadable}`.
 *
 * The message IS the failed row's cause line. It names the plugin by its
 * `<plugin>@<marketplace>` key and at most a fixed reason, never the text of a
 * manifest that failed to load, so no `{ cause }` is chained behind it.
 */
export class DependencyDeclarationsUnreadableError extends Error {
  readonly declarer: string;
  constructor(declarer: string, message: string) {
    super(message);
    this.name = "DependencyDeclarationsUnreadableError";
    this.declarer = declarer;
  }
}

/**
 * ATTR-07 (D-48-C): typed unsupported-source refusal for `marketplace add`.
 *
 * Thrown by `orchestrators/marketplace/add.ts` when the parsed source kind is
 * `"unknown"` or a valid-but-unimplemented kind (`url` / `git-subdir` / `npm`).
 * Giving it a class keeps `classifyAddError` fully `instanceof`-driven so the
 * catch-all default can re-throw genuinely unexpected errors rather than
 * silently labeling them `unsupported source`.
 */
export class UnsupportedSourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsupportedSourceError";
  }
}

/**
 * PI-6 / RN-3 cross-bridge name conflict at install/update time.
 *
 * Thrown by orchestrators/plugin/shared.ts::assertNoCrossPluginConflicts
 * BEFORE any disk write. The message lists every conflicting (kind, name,
 * owning-plugin) tuple in deterministic order: skills first, then commands,
 * then agents; alphabetical within each kind. MCP server names are
 * EXCLUDED per PRD §6.5 (MC-4 handles them at the bridge layer).
 */
export class CrossPluginConflictError extends Error {
  readonly conflicts: readonly string[];
  constructor(conflicts: readonly string[]) {
    const conflictLines = conflicts.map((c) => `  - ${c}`).join("\n");
    super(`Cross-plugin name conflict:\n${conflictLines}`);
    this.name = "CrossPluginConflictError";
    this.conflicts = conflicts;
  }
}

/**
 * PI-15 concurrent install detected at the state-guard save boundary.
 *
 * Thrown by the guard-free ledger in `orchestrators/plugin/install-outcome.ts` when a
 * re-read of state shows the plugin record already exists (another process
 * beat us to the commit). The install-flow transaction owner supplies the
 * state guard. The outer
 * `runPhases` result unwinds the staged resources via the ledger's
 * `undo` chain; `formatRollbackError` returns the structured rollback
 * result and the orchestrator composes the final user message via the
 * `notifyWithContext` path (`shared/notify-context.ts`), whose dispatch tail is
 * `shared/notification-dispatch.ts`.
 */
export class ConcurrentInstallError extends Error {
  readonly plugin: string;
  readonly marketplace: string;
  constructor(plugin: string, marketplace: string) {
    super(`Plugin "${plugin}" was installed concurrently in marketplace "${marketplace}".`);
    this.name = "ConcurrentInstallError";
    this.plugin = plugin;
    this.marketplace = marketplace;
  }
}

/**
 * Stable producer fact for state that changes between update preflight and
 * its guarded intent/finalize writes. Consumers narrow on `kind`; the message
 * remains diagnostic text only.
 */
export type PluginUpdateConcurrencyKind =
  "marketplace-removed" | "plugin-uninstalled" | "plugin-updated";

export class PluginUpdateConcurrencyError extends Error {
  readonly kind: PluginUpdateConcurrencyKind;
  readonly plugin: string;
  readonly marketplace: string;
  readonly lifecycle: "intent" | "finalize";
  readonly expectedVersion?: string;
  readonly actualVersion?: string;

  constructor(
    kind: PluginUpdateConcurrencyKind,
    plugin: string,
    marketplace: string,
    options: {
      readonly lifecycle?: "intent" | "finalize";
      readonly expectedVersion?: string;
      readonly actualVersion?: string;
    } = {},
  ) {
    const lifecycle = options.lifecycle ?? "intent";
    super(
      pluginUpdateConcurrencyMessage({
        kind,
        plugin,
        marketplace,
        lifecycle,
        ...(options.expectedVersion !== undefined && {
          expectedVersion: options.expectedVersion,
        }),
        ...(options.actualVersion !== undefined && { actualVersion: options.actualVersion }),
      }),
    );
    this.name = "PluginUpdateConcurrencyError";
    this.kind = kind;
    this.plugin = plugin;
    this.marketplace = marketplace;
    this.lifecycle = lifecycle;
    if (options.expectedVersion !== undefined) {
      this.expectedVersion = options.expectedVersion;
    }

    if (options.actualVersion !== undefined) {
      this.actualVersion = options.actualVersion;
    }
  }
}

function pluginUpdateConcurrencyMessage(args: {
  readonly kind: PluginUpdateConcurrencyKind;
  readonly plugin: string;
  readonly marketplace: string;
  readonly lifecycle: "intent" | "finalize";
  readonly expectedVersion?: string;
  readonly actualVersion?: string;
}): string {
  switch (args.kind) {
    case "marketplace-removed":
      return `Marketplace "${args.marketplace}" disappeared from state during ${
        args.lifecycle === "finalize" ? "finalize" : "update"
      } of "${args.plugin}".`;
    case "plugin-uninstalled":
      return `Plugin "${args.plugin}" was concurrently uninstalled${
        args.lifecycle === "finalize" ? " during finalize" : ""
      }.`;
    case "plugin-updated":
      return `Plugin "${args.plugin}" was concurrently updated; expected version "${
        args.expectedVersion ?? "unknown"
      }", found "${args.actualVersion ?? "unknown"}".`;
  }
}

/**
 * D-08 fail-fast cross-process state lock contention.
 *
 * Thrown by `transaction/with-state-guard.ts` before loading state when
 * another Pi process already owns this scope's `.state-lock` sentinel.
 */
export class StateLockHeldError extends Error {
  readonly scope: "user" | "project";
  readonly lockPath: string;
  constructor(scope: "user" | "project", lockPath: string, options?: ErrorOptions) {
    super(
      `Another pi-claude-marketplace operation is in progress for ${scope} scope (${lockPath}). Retry after it completes.`,
      options,
    );
    this.name = "StateLockHeldError";
    this.scope = scope;
    this.lockPath = lockPath;
  }
}

/**
 * GEN-03: the scope's `state.json` holds a generation this build does not read.
 *
 * `found` names the value from a closed set, the decimal text of a finite
 * number, `none` for an absent key, or `unknown`, so no text from the file
 * reaches a message, a payload, or a log. The message ends with the remedy
 * the warning and the refusal give, for both scopes.
 */
export class StateGenerationError extends Error {
  readonly stateJsonPath: string;
  readonly found: string;
  constructor(stateJsonPath: string, found: string) {
    super(
      `state.json at ${stateJsonPath} has an unsupported schema version. ${stateGenerationRemedy(found)}`,
    );
    this.name = "StateGenerationError";
    this.stateJsonPath = stateJsonPath;
    this.found = found;
  }
}

/**
 * D-06 / NFR-2: the scope's state lock was lost while an operation held it.
 *
 * proper-lockfile reports a compromised lock (its mtime refresh failed, or
 * another process took the lock) from a timer. `transaction/with-state-guard.ts`
 * records it there and throws this error at the operation's next save, or when
 * it releases the lock, so a lost lock never leads to a `state.json` write.
 * `cause` carries proper-lockfile's `ECOMPROMISED` error.
 */
export class StateLockCompromisedError extends Error {
  readonly scope: "user" | "project";
  readonly lockPath: string;
  constructor(scope: "user" | "project", lockPath: string, options?: ErrorOptions) {
    super(
      `The ${scope} scope state lock (${lockPath}) was lost before the operation finished. Run the command again.`,
      options,
    );
    this.name = "StateLockCompromisedError";
    this.scope = scope;
    this.lockPath = lockPath;
  }
}

/**
 * PUP-6 aggregate phase-3 failure for plugin update.
 *
 * Wraps the heterogeneous-undo phase-3a failures from update-swap.ts's
 * hand-rolled 3-phase sequence. `failures` carries one entry per bridge
 * (`skills` | `commands` | `agents` | `hooks` | `mcp` | `workflows`) whose
 * `commit*` threw. The
 * constructor's `message` argument typically embeds the
 * RECOVERY_PLUGIN_REINSTALL_PREFIX-composed recovery hint; the
 * `Error.cause` (passed via the options bag) carries the chained
 * originating error for the depth-5 `causeChainTrailer` walk.
 *
 * The entry shape carries no per-entry cause. `update-swap.ts`'s
 * `UpdatePhase3Failure` restates the slot as a required `Error`, and that
 * narrower declaration is where the one production read of an originating
 * error resolves (`update-flow.ts`'s `rollbackPartialCauseSlot`).
 */
export interface Phase3Failure {
  readonly phase: "skills" | "commands" | "agents" | "hooks" | "mcp" | "workflows";
  readonly msg: string;
  readonly cleanupFailures?: readonly CleanupFailure[];
}

export class PluginUpdatePhase3Error extends Error {
  readonly failures: readonly Phase3Failure[];
  constructor(message: string, failures: readonly Phase3Failure[], options?: ErrorOptions) {
    super(message, options);
    this.name = "PluginUpdatePhase3Error";
    this.failures = failures;
  }
}

/**
 * CMC-16: structured manual-recovery signal for the bridge-replacement
 * leak path.
 *
 * Bridges (`bridges/{skills,commands,agents}/stage.ts`) throw this
 * when a rollback of a partially-completed `replace*Internal` swap
 * leaks files / directories the caller must clean up by hand. The
 * manual-recovery anchor is NOT embedded in `.message` -- per
 * MSG-MR-1 / MSG-MR-2 the manual-recovery row is composed by
 * `shared/notification-grammar.ts` before dispatch. Bridges produce STRUCTURED data
 * (`.leaks`); the orchestrator (`orchestrators/plugin/reinstall-flow.ts` reason
 * narrowing and the cascade-row mapper) type-checks the Error instead of
 * substring-matching the message text. `shared/notification-grammar.ts` reads `.leaks`
 * directly to name the leaked paths on the rendered row (AS-7).
 *
 * `Error.cause` is set via the standard `ErrorOptions` bag (mirrors the
 * `PluginUpdatePhase3Error` precedent above) so the depth-5
 * `causeChainTrailer` walker surfaces the originating bridge error to the
 * user below the manual-recovery row.
 */
export class ManualRecoveryError extends Error {
  readonly leaks: readonly string[];
  constructor(message: string, leaks: readonly string[], options?: ErrorOptions) {
    super(message, options);
    this.name = "ManualRecoveryError";
    this.leaks = leaks;
  }
}

/**
 * CMC-16 / F-5: wrap a thrown value as a `ManualRecoveryError` carrying
 * `leaks`, merging with any leak set the value already carries.
 *
 * Zero leaks is not a manual-recovery condition, so the value passes through
 * (normalized to an `Error`) rather than being promoted. When the value is
 * ALREADY a `ManualRecoveryError` -- a bridge threw one and an orchestrator
 * added its own leaks on top -- the two arrays are `Set`-deduped, which is the
 * F-5 no-double-count invariant: a `rollbackReplacements` cascade can
 * structurally re-report a leak the inner bridge already surfaced, and the
 * user must not be told to clean the same path twice.
 */
export function errorWithManualRecovery(err: unknown, leaks: readonly string[]): Error {
  if (leaks.length === 0) {
    return err instanceof Error ? err : new Error(errorMessage(err));
  }

  if (err instanceof ManualRecoveryError) {
    const merged = Object.freeze([...new Set([...err.leaks, ...leaks])]);
    return new ManualRecoveryError(err.message, merged, { cause: err });
  }

  const base = err instanceof Error ? err : new Error(errorMessage(err));
  return new ManualRecoveryError(base.message, leaks, { cause: base });
}

/**
 * CMC-16 / WR-01: find a `ManualRecoveryError` anywhere in the cause chain.
 *
 * Why a walk and not `instanceof`: `withScopeLock`
 * (`transaction/with-state-guard.ts`) wraps a body-thrown error in a plain
 * `new Error(..., { cause: body })` when BOTH the body throw AND `release`
 * throw. A bare `err instanceof ManualRecoveryError` at the orchestrator catch
 * then sees the plain wrapper and silently downgrades the cascade row's reason
 * from `{rollback partial}` to `{not in manifest}` via the `narrowReason`
 * fallback. Walking `.cause` recovers the class identity the wrapping
 * discarded, so the CMC-16 `failureClass: "manual-recovery"` tag survives the
 * release-also-failed path.
 */
export function findManualRecoveryError(err: unknown): ManualRecoveryError | undefined {
  for (const link of causeChain(err)) {
    if (link instanceof ManualRecoveryError) {
      return link;
    }
  }

  return undefined;
}

/**
 * GHB-03: rethrow an `InvalidGitHubBaseUrlError` found anywhere in the cause
 * chain, so an invalid variable fails the whole command instead of becoming
 * one target's failed row. Every per-target catch on a GitHub network path
 * calls this before it composes a row that would hide the variable.
 *
 * The walk finds the error under wrappers such as `MarketplaceUpdateError`
 * and the lock wrapper that `withScopeLock` adds when the release also fails.
 * It throws the typed error itself, so the command failure names the
 * variable. For any other value it returns.
 */
export function rethrowInvalidGitHubBaseUrl(err: unknown): void {
  for (const link of causeChain(err)) {
    if (link instanceof InvalidGitHubBaseUrlError) {
      throw link;
    }
  }
}

/**
 * AS-7: the leaked paths from the first `ManualRecoveryError` in the chain
 * that carries any, so a rendered manual-recovery row can name the files the
 * user must clean up by hand. Empty when the chain holds none.
 *
 * Distinct from `findManualRecoveryError` in its predicate, deliberately: an
 * outer wrapper can be a `ManualRecoveryError` with an EMPTY leak set over an
 * inner one that has the paths, and stopping at the outer would render a
 * manual-recovery row that names no file to recover. The class question and
 * the payload question have different answers on the same chain.
 */
export function manualRecoveryLeaks(err: unknown): readonly string[] {
  for (const link of causeChain(err)) {
    if (link instanceof ManualRecoveryError && link.leaks.length > 0) {
      return link.leaks;
    }
  }

  return [];
}

/**
 * Discriminated typed error for the install / update / remove / reinstall
 * catch sites. Consumers narrow on `kind` instead of parsing free-text
 * `Error.message`.
 *
 * Discriminated by `kind`:
 *   - `"not-in-manifest"`     -- PI-3, thrown from `installPlugin`
 *   - `"already-installed"`   -- PI-5, thrown from `installPlugin`
 *   - `"not-installable"`     -- PR-6, thrown from `requireInstallable`
 *                                with `op = "install"`
 *   - `"no-longer-installable"` -- PR-6, thrown from `requireInstallable`
 *                                with `op = "update"`
 * The downstream consumer is `classifyEntityShapeError`
 * (`orchestrators/plugin/install.messaging.ts`).
 *
 * The constructor is the SINGLE SOURCE OF TRUTH for the `.message` text. The
 * exact byte-equal forms (preserved so existing
 * `err.message.includes("is not installable")` / regex assertions stay green):
 *
 *   not-in-manifest:        With a rename, append ` It is now "<new>@<marketplace>".`
 *   not-in-manifest:        `Plugin "<plugin>" not found in marketplace "<marketplace>".`
 *   already-installed:      `Plugin "<plugin>" is already installed in marketplace "<marketplace>".`
 *   not-installable:        `Plugin "<plugin>" is not installable: <reasons.join("; ")>`
 *   no-longer-installable:  `Plugin "<plugin>" is no longer installable: <reasons.join("; ")>`
 *
 * `reasons` on the (not-)installable variants is `readonly string[]` and
 * NOT `readonly Reason[]`. They are the resolver's free-form notes
 * (`"contains hooks"`, `"source dir does not exist"`,
 * `"malformed marketplace entry: ..."`, etc.). A partially-available plugin
 * can have no note: a dropped hook or an MCP server the active
 * implementation cannot run writes none. For that plugin,
 * `requireInstallable` writes the closed-set tokens of `unsupportedKinds`
 * instead, so the message always names a reason (NOTINSTALLMSG-01). The
 * closed `Reason` set lives one layer up at the renderer boundary:
 * `narrowNotInstallableReasons` in `orchestrators/plugin/install.messaging.ts`
 * narrows a refused shape to closed-set `Reason` members for a row, and the
 * `classifyEntityShapeError` consumer in the same module calls it. Carrying
 * the raw reasons lets callers inspect them while the message shows hidden
 * characters as code points.
 *
 * `Error.cause` flows through `ErrorOptions` (mirrors `ManualRecoveryError`
 * / `PluginUpdatePhase3Error` precedents) so the depth-5
 * `causeChainTrailer` walker still surfaces the originating error.
 */
export type PluginShapeErrorShape =
  | {
      readonly kind: "not-in-manifest";
      readonly plugin: string;
      readonly marketplace: string;
      readonly renamedTo?: string;
    }
  | { readonly kind: "already-installed"; readonly plugin: string; readonly marketplace: string }
  | {
      readonly kind: "not-installable";
      readonly plugin: string;
      readonly reasons: readonly string[];
      // SEV-02 / D-69-03: three-way distinction the resolver loses at the
      // throw. `true` when the verdict is `partially-available` (`--partial`
      // can install its supported part), `false` when `unavailable`, a
      // structural defect or no supported component (D-NSC-01), which
      // `--partial` cannot help. The render row points the user at `--partial`
      // iff this is `true`. Does NOT affect `buildPluginShapeMessage` bytes.
      readonly partialable: boolean;
      // IN-02 / RSTATE-05: the resolver's typed `unsupported[]` component-kind
      // list, carried alongside the free-form `reasons`. A partially-available
      // `partially-available` plugin whose only signal is `hooks` carries NO `contains`
      // note (hooks is not an UNSUPPORTED_COMPONENT_KINDS member), so the
      // failure-row composer reads this typed list -- not `reasons` -- to render
      // the same per-kind marker `list`/`info` emit via `narrowUnsupportedKinds`.
      // Empty for `unavailable` throws. Does NOT affect message bytes.
      readonly unsupportedKinds?: readonly string[];
      // D-CPL5-08: the text that says why an unavailable plugin is refused.
      readonly refusal?: string;
    }
  | {
      readonly kind: "no-longer-installable";
      readonly plugin: string;
      readonly reasons: readonly string[];
      // SEV-02 / D-69-03: see `not-installable` -- same three-way partial hint.
      readonly partialable: boolean;
      // IN-02 / RSTATE-05: see `not-installable` -- typed unsupported-kind list.
      readonly unsupportedKinds?: readonly string[];
      // D-CPL5-08: the text that says why an unavailable plugin is refused.
      readonly refusal?: string;
    };

export type PluginShapeErrorKind = PluginShapeErrorShape["kind"];

export class PluginShapeError extends Error {
  /**
   * The full discriminated shape is exposed as a single `readonly` field
   * so consumers narrow on `e.shape.kind` without non-null assertions.
   *
   * Reading `e.shape` returns the same object the constructor received,
   * including the discriminator and every shape-specific field
   * (`marketplace` / `reasons`) without optionality. Consumers narrow
   * on `e.shape.kind` to recover the variant.
   */
  readonly shape: PluginShapeErrorShape;
  readonly kind: PluginShapeErrorKind;
  readonly plugin: string;

  constructor(shape: PluginShapeErrorShape, options?: ErrorOptions) {
    super(buildPluginShapeMessage(shape), options);
    this.name = "PluginShapeError";
    this.shape = shape;
    // `kind` and `plugin` are kept as convenience top-level shortcuts
    // because they appear on EVERY shape variant; the
    // shape-specific fields (marketplace / reasons) are NOT mirrored.
    this.kind = shape.kind;
    this.plugin = shape.plugin;
  }
}

function buildPluginShapeMessage(shape: PluginShapeErrorShape): string {
  switch (shape.kind) {
    case "not-in-manifest": {
      const message = `Plugin "${shape.plugin}" not found in marketplace "${shape.marketplace}".`;
      return shape.renamedTo === undefined
        ? message
        : `${message} It is now "${shape.renamedTo}@${shape.marketplace}".`;
    }

    case "already-installed":
      return `Plugin "${shape.plugin}" is already installed in marketplace "${shape.marketplace}".`;
    case "not-installable":
      return `Plugin "${shape.plugin}" is not installable: ${shape.reasons.map(showHiddenCharacters).join("; ")}`;
    case "no-longer-installable":
      return `Plugin "${shape.plugin}" is no longer installable: ${shape.reasons.map(showHiddenCharacters).join("; ")}`;
  }
}

/**
 * RESV-06: typed marker for a cascade failure attributable to a DEPENDENCY
 * rather than to the requesting plugin's own ledger. `key` is the failing
 * subject's `name@marketplace` key.
 *
 * Thrown only by `orchestrators/plugin/install-cascade.messaging.ts`'s
 * `cascadeFailureCause` (the closure, constraint, and non-root member failure
 * arms), so an orchestrated install outcome can classify as `{dependency
 * failed}` (`orchestrators/reconcile/apply-outcomes.ts::classifyOrchestratorThrow`)
 * instead of falling through to the generic `{unreadable}` probe classifier.
 * The requesting plugin's own ledger failure is never wrapped, so its
 * classification is unaffected.
 *
 * `Error.cause` flows through the standard `ErrorOptions` bag so the depth-5
 * `causeChainTrailer` walker still surfaces the originating cause.
 */
export class DependencyCascadeError extends Error {
  readonly key: string;
  constructor(message: string, key: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "DependencyCascadeError";
    this.key = key;
  }
}

/**
 * D-SG-40, D-SG-36: a clone git made that this extension refuses to use. Only
 * its subclasses are built, one per refusal, and each message is the whole
 * cause. When git or the filesystem refused a step, its error is the cause.
 */
export abstract class RepositoryRefusedError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "RepositoryRefusedError";
  }
}

/**
 * D-SG-40: the commit that a marketplace's `ref` names cannot be checked out.
 *   - `not-contained`: no branch or tag of the repository holds the commit,
 *     or git cannot read the id as an object of the repository.
 *   - `not-a-commit`: git would not point HEAD at the id, such as the id of an
 *     annotated tag object, or HEAD then read as another value. When git
 *     refused, its error is the cause.
 *
 * The text states Claude Code's facts in plain words (D-SG-33). It names no
 * administrator, because Pi has no managed settings.
 */
export class MarketplaceCommitRefusedError extends RepositoryRefusedError {
  readonly refusal: "not-contained" | "not-a-commit";
  readonly sha: string;
  constructor(
    refusal: "not-contained" | "not-a-commit",
    sha: string,
    options?: { cause?: GitCommandError },
  ) {
    super(commitRefusalMessage(refusal, sha), options);
    this.name = "MarketplaceCommitRefusedError";
    this.refusal = refusal;
    this.sha = sha;
  }
}

function commitRefusalMessage(refusal: "not-contained" | "not-a-commit", sha: string): string {
  switch (refusal) {
    case "not-contained":
      return `This marketplace's ref names commit ${sha}, but no branch or tag of the repository holds that commit. Check the commit id, and check that a branch or tag still holds the commit.`;
    case "not-a-commit":
      return `This marketplace's ref names ${sha}, but git does not read it as a commit id in this repository. Check that the id has the right length for this repository: 40 characters, or 64.`;
  }
}

/**
 * D-SG-36, upstream `o9e`: a submodule of a clone is checked out at another
 * commit than the one its parent repository records. Its remote may no
 * longer have the recorded commit, or a branch there may have the commit's
 * name. `path` is the submodule's path from the clone root, `actual` its
 * HEAD, and `recorded` the commit its parent records.
 *
 * D-SG-33: the text states Claude Code's facts in plain words. The path and
 * both commits are compacted to one line first (`compactOutput`), so a
 * repository cannot put a line break or a terminal control sequence into the
 * notice.
 */
export class SubmoduleCommitMismatchError extends RepositoryRefusedError {
  readonly path: string;
  readonly actual: string;
  readonly recorded: string;
  constructor(path: string, actual: string, recorded: string, options?: { cause?: unknown }) {
    super(
      `The submodule ${compactOutput(path)} is at commit ${compactOutput(actual)}, but its parent repository records commit ${compactOutput(recorded)}. The submodule's remote may no longer have the recorded commit, or it may have a branch with the same name as the commit. This extension does not use the repository. Ask the repository's maintainer to fix the submodule.`,
      options,
    );
    this.name = "SubmoduleCommitMismatchError";
    this.path = path;
    this.actual = actual;
    this.recorded = recorded;
  }
}

/**
 * D-SG-36, upstream `o9e` and `_vi`: the submodules of a clone could not be
 * confirmed at the commits the clone records.
 *   - `blocked`: the submodule path is, or sits under, a symlink or a file,
 *     or it does not resolve inside the clone root (NFR-10).
 *   - `untracked`: the submodule directory holds files but no `.git` entry.
 *   - `unreadable`: a listing, a commit, or the directory could not be read.
 *
 * `path` is the submodule's path from the clone root, empty for the clone's
 * own submodule list. D-SG-33: the text names no path; it tells the user to
 * start Pi with `PI_CLAUDE_MARKETPLACE_DEBUG=1`, where the debug log holds
 * the detail. When git or the filesystem refused a read, its error is the
 * cause.
 */
export class SubmoduleCheckError extends RepositoryRefusedError {
  readonly detail: "blocked" | "untracked" | "unreadable";
  readonly path: string;
  constructor(
    detail: "blocked" | "untracked" | "unreadable",
    path: string,
    options?: { cause?: unknown },
  ) {
    super(
      "This extension could not confirm that the repository's submodules are at the commits the repository records, so it does not use the repository. To see why, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1. Then run the command again.",
      options,
    );
    this.name = "SubmoduleCheckError";
    this.detail = detail;
    this.path = path;
  }
}

/**
 * D-SG-10 / SG-TRN-03: a plugin mirror whose new clone could not be swapped
 * in, because the live mirror could not be moved aside. A mirror is never kept
 * on failure, so no stale revision installs: the plugin's row fails as
 * `permission denied`, and the next command tries again. `code` is the errno
 * every plugin row reads for that reason: the rename's own `EACCES` or
 * `EPERM`, and `EPERM` for `EBUSY`, which Windows reports for a folder another
 * process holds open. The rename's error is the cause.
 */
export class PluginMirrorInUseError extends Error {
  readonly code: "EACCES" | "EPERM";
  constructor(cause: Error) {
    super(
      "Could not replace the plugin mirror because it is in use; the existing copy was kept and the next command will try again.",
      { cause },
    );
    this.name = "PluginMirrorInUseError";
    this.code = isErrnoException(cause) && cause.code === "EACCES" ? "EACCES" : "EPERM";
  }
}

/**
 * SG-PRC-05: the closed set of git failure kinds a `GitCommandError` carries,
 * read from git's exit status and its stderr under `LC_MESSAGES=C`. It holds
 * Claude Code's classes (timeout with its limit, the host key and auth
 * classes, network, git missing, proxy refused, remote error, no stderr, pin
 * mismatch, refused input) and Pi's own (the ref and commit classes,
 * repository not found, protocol refused, dubious ownership, aborted, git too
 * old). `not-a-repository` and `failed` complete that list, so every git
 * failure has a kind and the set is total.
 *
 * `git-missing` records how the lookup failed (D-SG-04): no git on PATH, the
 * macOS xcrun shim in its place, or only a batch launcher. `https-auth`
 * records which authentication failure git reported (D-1-02, GAUTH-04), and
 * `ssh-auth` whether ssh confirmed a key refusal.
 */
export type GitFailure =
  | {
      readonly kind: "git-missing";
      readonly detail: "not-found" | "macos-shim" | "batch-launcher";
    }
  | { readonly kind: "timeout"; readonly timeoutMs: number }
  | { readonly kind: "network"; readonly httpStatus?: number; readonly curlCode?: number }
  | { readonly kind: "repository-not-found"; readonly httpStatus?: number }
  | {
      readonly kind: "https-auth";
      /**
       * Whether git found no credential to send (`no-credential`) or the host
       * refused the one a helper gave (`rejected`, which is GAUTH-04's error).
       * Only git's `Authentication failed for` line is `rejected`: a bare 401
       * or 403 status line does not show that a credential was sent, so it is
       * `no-credential`. The detail stays internal: both read as the same
       * HTTPS auth failure (D-SG-31), and `platform/git.ts` maps `rejected`
       * to the class D-SG-26 reads.
       */
      readonly detail: "no-credential" | "rejected";
    }
  | {
      readonly kind: "ssh-auth";
      /**
       * Whether ssh printed its `Permission denied (publickey` line, so the
       * host refused every key (`publickey`), or git printed only its
       * `Could not read from remote repository` line, which also follows a
       * missing ssh or any other ssh failure (`unconfirmed`). The transport
       * retry rules read this detail, never stderr text (D-SG-22, SG-SSH-05).
       */
      readonly detail: "publickey" | "unconfirmed";
    }
  | {
      readonly kind:
        | "git-too-old"
        | "aborted"
        | "ssh-host-key-unknown"
        | "ssh-host-key-changed"
        | "proxy-refused"
        | "remote-ref-missing"
        | "local-ref-missing"
        | "commit-missing"
        | "pin-mismatch"
        | "refused-input"
        | "protocol-refused"
        | "dubious-ownership"
        | "not-a-repository"
        | "remote-error"
        | "no-stderr"
        | "failed";
    };

/**
 * D-SG-35: the remote a network git request reached. `url` is the URL git
 * sent, after the D-SG-16 base rewrite, and `gitHub` says whether
 * `gitHubAddressOf` reads it as a GitHub address (D-SG-23). D-SG-33 reads it
 * to name the host in a remedy.
 *
 * D-SG-36, D-SG-39: `submodule` marks the remote of a submodule that failed
 * inside a request to another repository, such as a recursive clone or a
 * submodule fill. `url` is then the URL git named in its failure line, so a
 * remedy names the submodule's host, and no status frame or stored credential
 * of the request's own repository is read from the failure.
 */
export interface GitRemote {
  readonly url: string;
  readonly gitHub: boolean;
  readonly submodule?: true;
}

/**
 * SG-PRC-05: one git command failed. Callers narrow with `instanceof
 * GitCommandError` and then read `kind` (or `failure` for the fields of a
 * kind), never the error's name or message.
 *
 * The error holds facts, and the wording of each kind is chosen when it is
 * shown. `stderr` is git's stderr with its credentials redacted (PMOD-04,
 * D-SG-35), and `remote`, when the command reached one, is that remote with
 * its URL's credentials redacted. The message holds the operation, the kind,
 * a timeout's limit, and the exit code only, never stderr, an operand, or
 * stdin. A cause chain shows the message, then the remedy of the kind and
 * git's bounded output (`gitFailureDetails`, D-SG-31, D-SG-32).
 *
 * A `git-missing` message names the requirement in Claude Code's words
 * (D-SG-01): its macOS text for the xcrun shim, and otherwise its
 * marketplace text without the restart hint, because a later lookup finds a
 * newly installed git with no Pi restart (D-SG-04, NFR-2).
 */
export class GitCommandError extends Error {
  readonly failure: GitFailure;
  readonly kind: GitFailure["kind"];
  readonly operation: string;
  readonly exitCode: number | null;
  readonly stderr: string;
  readonly remote?: GitRemote;

  constructor(
    failure: GitFailure,
    details: Readonly<{
      operation: string;
      exitCode?: number;
      stderr?: string;
      remote?: GitRemote;
    }>,
    options?: ErrorOptions,
  ) {
    const exitCode = details.exitCode ?? null;
    super(gitCommandMessage(failure, details.operation, exitCode), options);
    this.name = "GitCommandError";
    this.failure = failure;
    this.kind = failure.kind;
    this.operation = details.operation;
    this.exitCode = exitCode;
    this.stderr = redactCredentials(details.stderr ?? "");
    if (details.remote !== undefined) {
      this.remote = {
        url: redactCredentials(details.remote.url),
        gitHub: details.remote.gitHub,
        ...(details.remote.submodule === true && { submodule: true }),
      };
    }
  }
}

/**
 * SG-PRC-05: only `git-missing` and `timeout` have their own text; every other
 * kind names the operation, the kind, and the exit code when there is one.
 */
function gitCommandMessage(
  failure: GitFailure,
  operation: string,
  exitCode: number | null,
): string {
  if (failure.kind === "git-missing") {
    return failure.detail === "macos-shim"
      ? "git is not installed on this Mac. To install it, run xcode-select --install, then try again."
      : "Git is required to install marketplaces.";
  }

  if (failure.kind === "timeout") {
    return `git ${operation} timed out after ${failure.timeoutMs} ms`;
  }

  return exitCode === null
    ? `git ${operation} failed: ${failure.kind}`
    : `git ${operation} failed: ${failure.kind}, exit code ${exitCode}`;
}

/**
 * D-SG-33, D-SG-34: the remedy class of each kind. A kind Claude Code gives no
 * remedy is `"none"`, so its cause chain shows git's output only. The
 * `satisfies Record` makes a new kind a compile error.
 */
const GIT_REMEDY_CLASSES = {
  "git-missing": "none",
  timeout: "timeout",
  network: "network",
  "repository-not-found": "none",
  "https-auth": "https-auth",
  "ssh-auth": "ssh-auth",
  "git-too-old": "none",
  aborted: "none",
  "ssh-host-key-unknown": "ssh-host-key-unknown",
  "ssh-host-key-changed": "ssh-host-key-changed",
  "proxy-refused": "none",
  "remote-ref-missing": "none",
  "local-ref-missing": "none",
  "commit-missing": "none",
  "pin-mismatch": "none",
  "refused-input": "none",
  "protocol-refused": "none",
  "dubious-ownership": "none",
  "not-a-repository": "none",
  "remote-error": "none",
  "no-stderr": "no-stderr",
  failed: "none",
} as const satisfies Record<GitFailure["kind"], GitRemedyClass | "none">;

/**
 * D-SG-31, D-SG-32: what a cause chain shows after the typed line of `error`:
 * the remedy of its class when it has one, then `git printed: <output>` when
 * git printed anything. The output is git's redacted stderr as one line, cut
 * to its last 500 characters, because git prints its reason last. A
 * `git-missing` failure has no output entry, because git did not run.
 */
export function gitFailureDetails(error: GitCommandError): readonly string[] {
  const remedyClass = GIT_REMEDY_CLASSES[error.kind];
  const remedy =
    remedyClass === "none"
      ? undefined
      : gitFailureRemedy({
          remedyClass,
          ...(error.failure.kind === "timeout" && { timeoutMs: error.failure.timeoutMs }),
          exitCode: error.exitCode,
          stderr: error.stderr,
          ...(error.remote !== undefined && { remote: error.remote }),
        });
  const output =
    error.kind === "git-missing" ? "" : boundedNote(compactOutput(error.stderr), "tail");
  return [
    ...(remedy === undefined ? [] : [remedy]),
    ...(output === "" ? [] : [`git printed: ${output}`]),
  ];
}

/**
 * D-SG-31: whether a link of the bounded cause-chain walk of `error` is a
 * `GitCommandError`, a subclass included. A cascade row that keeps a cause
 * only for some failures keeps it for a git failure too, so the row shows the
 * remedy and git's output that the direct command shows (success criterion 2).
 * A both-transports failure counts through its last attempt, which is its
 * cause, and a cleanup leak counts through the failure it wraps.
 */
export function hasGitFailure(error: unknown): boolean {
  for (const link of causeChain(error)) {
    if (link instanceof GitCommandError) {
      return true;
    }
  }

  return false;
}

/**
 * GAUTH-04, as amended by the one-message HTTPS auth decision of D-SG-31: the
 * host refused the credential one of the user's credential helpers gave, so
 * the credential was found and sent, and the host refused it. The extension
 * never evicts it: it stores no credential, so the user's own helper owns it
 * (D-SG-27, D-SG-28).
 *
 * It is the refused `GitCommandError` itself, with the same failure,
 * operation, exit code, stderr, and remote and no cause link, so its message
 * is the typed line every HTTPS auth failure shows and it is classified as
 * `{authentication required}` like any other `https-auth` failure. `host` and
 * the class stay internal: D-SG-26 reads the class to prefer a refused
 * credential over a later failure of the same refresh.
 */
export class StoredCredentialRejectedError extends GitCommandError {
  readonly host: string;
  constructor(host: string, refused: GitCommandError) {
    super(refused.failure, {
      operation: refused.operation,
      ...(refused.exitCode !== null && { exitCode: refused.exitCode }),
      stderr: refused.stderr,
      ...(refused.remote !== undefined && { remote: refused.remote }),
    });
    this.name = "StoredCredentialRejectedError";
    this.host = host;
  }
}

/** D-SG-22: one failed attempt to clone a GitHub source over one transport. */
export interface GitHubTransportAttemptFailure {
  readonly transport: "ssh" | "https";
  readonly url: string;
  readonly error: Error;
}

/**
 * D-SG-22: a GitHub clone failed over both transports. `attempts`
 * holds the two failures in the order they ran, frozen. `cause` is the last
 * attempt's error, so the failure classifies by that attempt until SG-ERR-01
 * gives the case a reason of its own.
 *
 * The message is Claude Code's for the surface. A marketplace names each
 * attempt's transport, URL, and message. A plugin shows the first message,
 * then the retry's, named by its transport (Claude Code's `The retry over SSH
 * failed too` for its HTTPS-then-SSH pair), then Claude Code's remedy. Its
 * last sentence names no verb, where upstream's names install, because
 * install, update, reinstall, apply, and import all show it. The whole text
 * is redacted, so a URL's userinfo never shows (T-04-06).
 *
 * As Claude Code does, a marketplace clone whose two messages are equal
 * throws the second error unchanged, so a marketplace error of this class
 * holds two different failures. A plugin clone that fails twice always throws
 * this class, as Claude Code's plugin install does.
 */
export class GitHubTransportsFailedError extends Error {
  readonly surface: "marketplace" | "plugin";
  readonly attempts: readonly [GitHubTransportAttemptFailure, GitHubTransportAttemptFailure];

  constructor(
    surface: "marketplace" | "plugin",
    attempts: readonly [GitHubTransportAttemptFailure, GitHubTransportAttemptFailure],
  ) {
    const [first, last] = attempts;
    super(redactCredentials(gitHubTransportsMessage(surface, first, last)), {
      cause: last.error,
    });
    this.name = "GitHubTransportsFailedError";
    this.surface = surface;
    this.attempts = Object.freeze([Object.freeze({ ...first }), Object.freeze({ ...last })]);
  }
}

/**
 * IN-A-01 / D-SG-18: a `github` plugin source whose repository is not an
 * `owner/repo` pair. Claude Code's plugin clone (`zHi`) refuses it
 * before it builds a clone URL, runs a probe, or reads its HTTPS force, and
 * this class carries its message. `repository` is the value upstream checks:
 * the `repo` of a manifest `{ source: "github" }` object as written, or
 * `<owner>/<repo>` for a source spelled any other way.
 */
export class InvalidGitHubRepositoryError extends Error {
  readonly repository: string;
  constructor(repository: string) {
    super(`Invalid GitHub repository format: ${repository}. Expected format: owner/repo`);
    this.name = "InvalidGitHubRepositoryError";
    this.repository = repository;
  }
}

/**
 * D-SG-22: each GitHub transport in Claude Code's words, which the clone
 * runner's debug lines and the both-failed messages share.
 */
export const GITHUB_TRANSPORT_LABELS = { ssh: "SSH", https: "HTTPS" } as const satisfies Record<
  GitHubTransportAttemptFailure["transport"],
  string
>;

function gitHubTransportsMessage(
  surface: "marketplace" | "plugin",
  first: GitHubTransportAttemptFailure,
  last: GitHubTransportAttemptFailure,
): string {
  if (surface === "plugin") {
    // eslint-disable-next-line local/no-github-literal -- GHB-02: Claude Code's user-facing remedy names github.com verbatim
    return `${first.error.message}\nThe retry over ${GITHUB_TRANSPORT_LABELS[last.transport]} failed too: ${last.error.message}\nCheck the repository and ref in the marketplace entry and that github.com can be reached. If the repository is private, add an SSH key to your GitHub account or set up a git credential helper for https://github.com. Then run the command again.`;
  }

  return `Fetching the marketplace from GitHub failed on both attempts. ${attemptText(first)}\n\n${attemptText(last)}`;
}

function attemptText(attempt: GitHubTransportAttemptFailure): string {
  return `${GITHUB_TRANSPORT_LABELS[attempt.transport]} (${attempt.url}): ${attempt.error.message}`;
}

function quotedName(name: string): string {
  return `"${name}"`;
}

/**
 * GV-01: a plugin of Claude Code's plugin directory picks no release tag, and
 * the copy its catalog lists declares a version outside the range its
 * dependents ask for, or none. The message is Claude Code's own.
 */
export class DirectoryPinUnsatisfiedError extends Error {
  readonly plugin: string;
  readonly manifestVersion: string | undefined;
  readonly ranges: string;
  readonly requiredBy: readonly string[];
  constructor(opts: {
    plugin: string;
    manifestVersion: string | undefined;
    ranges: string;
    requiredBy: readonly string[];
  }) {
    const listed =
      opts.manifestVersion === undefined ? "no version" : `version ${opts.manifestVersion}`;
    const quoted = opts.requiredBy.map(quotedName).join(", ");
    const requirers = quoted === "" ? "" : ` required by ${quoted}`;
    super(
      `"${opts.plugin}" from the Anthropic Directory is pinned to its listed commit (${listed}), which does not satisfy ${opts.ranges}${requirers}.`,
    );
    this.name = "DirectoryPinUnsatisfiedError";
    this.plugin = opts.plugin;
    this.manifestVersion = opts.manifestVersion;
    this.ranges = opts.ranges;
    this.requiredBy = opts.requiredBy;
  }
}

export interface ResourcesDiscoverFailure {
  readonly scope: "user" | "project";
  readonly kind: "skills" | "prompts";
  readonly path: string;
  readonly cause: unknown;
}

/**
 * SK-5 / D-12 aggregate error for Pi's resources_discover event.
 *
 * The discovery aggregator attempts every per-scope/per-kind disk read before
 * throwing. `failures` preserves the complete failure set for tests and callers;
 * `Error.cause` carries the first failure cause so existing cause-chain formatters
 * still have a useful root cause to display.
 */
export class AggregateResourcesDiscoverError extends Error {
  readonly failures: readonly ResourcesDiscoverFailure[];
  constructor(failures: readonly ResourcesDiscoverFailure[]) {
    const details = failures
      .map(
        (failure) =>
          `${failure.scope}/${failure.kind} at ${failure.path}: ${errorMessage(failure.cause)}`,
      )
      .join("; ");
    super(`Failed to discover Pi resources: ${details}`, {
      cause: failures[0]?.cause,
    });
    this.name = "AggregateResourcesDiscoverError";
    this.failures = Object.freeze([...failures]);
  }
}

/**
 * WNAM-06: `generatedWorkflowName` could not produce a usable command name from
 * the plugin name and the name the script supplies.
 *
 * A typed class rather than the bare `Error` the RN-2 validators throw, because
 * `domain/workflow-script.ts` converts exactly this failure into a per-file
 * `refused` verdict and must let every other throwable through. An unqualified
 * `catch` there would report a `TypeError` from our own defect to the user as an
 * accusation against the plugin, and nothing would surface the defect. Narrowing
 * on `instanceof` is also the error contract every other domain failure follows,
 * which a bare `Error` forces callers to break by matching on message text.
 *
 * `attemptedName` is the join that failed, carried as data so a consumer never
 * recovers it by parsing `message`.
 */
export class UnsafeGeneratedNameError extends Error {
  readonly attemptedName: string;
  constructor(attemptedName: string, detail: string) {
    super(detail);
    this.name = "UnsafeGeneratedNameError";
    this.attemptedName = attemptedName;
  }
}

/**
 * ISO-05 / D-SI-01: a reset sweep checked the scope roots again under the
 * scope lock and found them one folder, or could not tell. The command gate
 * checked them before the command ran, so the roots changed in between. The
 * sweep refuses the scope and changes nothing. The message names no path.
 */
export class ScopeRootsChangedError extends Error {
  readonly relation: "shared" | "uncertain";
  constructor(relation: "shared" | "uncertain") {
    super(
      "the project and user scopes became one store while the reset ran, so nothing was changed",
    );
    this.name = "ScopeRootsChangedError";
    this.relation = relation;
  }
}

/**
 * D-SI-02: an operation that would save or remove a workflow was refused
 * before it changed anything. Only its subclasses are built, one per refusal.
 * Each message is the whole cause and names no path, and `reason` is the reason
 * of the failed row.
 */
export abstract class WorkflowPlacementRefusedError extends Error {
  abstract readonly reason: "workflow folder shared" | "workflow name taken" | "unreadable";
  constructor(message: string) {
    super(message);
    this.name = "WorkflowPlacementRefusedError";
  }
}

/**
 * WISO-01 / D-SI-02: a project operation would save the workflows of `plugin`,
 * a `<plugin>@<marketplace>` id, in a folder that is the user's workflow folder
 * too, or that may be. The workflow engine reads that folder in every project.
 * An `installed` plugin must leave the project scope first, because its enabled
 * record holds the workflow names that a user install needs (WISO-02).
 */
export class WorkflowFolderSharedError extends WorkflowPlacementRefusedError {
  readonly reason = "workflow folder shared";
  readonly plugin: string;
  readonly relation: "shared" | "uncertain";
  constructor(
    plugin: string,
    relation: "shared" | "uncertain",
    state: "new" | "installed" = "new",
  ) {
    const advice =
      state === "new"
        ? "Install it with --scope user, or start Pi from the project's own folder."
        : "Uninstall it at project scope, then install it at user scope.";
    super(`${plugin} has workflows, and ${sharedFolderFact(relation)}. ${advice}`);
    this.name = "WorkflowFolderSharedError";
    this.plugin = plugin;
    this.relation = relation;
  }
}

/**
 * D-SI-02: whose enabled records can claim a workflow name: a scope of the
 * working folder, or, for the user scope in another project, the project in the
 * home folder, whose workflow folder is the user's.
 */
export type WorkflowClaimant = "user" | "project" | "home project";

/** Names a claimant in a message, with no path. */
export function workflowClaimantWords(claimant: WorkflowClaimant): string {
  return claimant === "home project" ? "the project in your home folder" : `the ${claimant} scope`;
}

/**
 * WISO-02 / D-SI-02: an operation would save or remove workflows in a folder
 * that `claimant` uses too, or may use, and the installation record of
 * `claimant` cannot be read. Without it nobody can tell which names it claims,
 * so the operation is refused. A reset reads a record of an earlier release and
 * rebuilds it, and for one it cannot read it names the next step. `unchanged`
 * is what the refusal left alone: one plugin, or the whole scope of a reset,
 * which the user then resets again.
 */
export class WorkflowClaimsUnreadableError extends WorkflowPlacementRefusedError {
  readonly reason = "unreadable";
  readonly claimant: WorkflowClaimant;
  constructor(claimant: WorkflowClaimant, unchanged: "plugin" | "scope" = "plugin") {
    const again = unchanged === "scope" ? " Then reset this scope again." : "";
    super(
      `the state.json of ${workflowClaimantWords(claimant)} cannot be read, so it is not clear which workflows it installed, and this ${unchanged} was not changed. ${claimantResetAdvice(claimant)}, which repairs it or says what stops it.${again}`,
    );
    this.name = "WorkflowClaimsUnreadableError";
    this.claimant = claimant;
  }
}

/**
 * D-NBC-01: a project reset was refused before it changed anything, because its
 * rebuild looks up marketplaces in the user scope's records and this release
 * cannot read them: its sweep would remove every plugin, and the rebuild could
 * install none of them again. The message is the whole cause and names no path.
 */
export class UserRecordUnreadableError extends Error {
  constructor() {
    super(
      `the state.json of the user scope cannot be read, and a project reset needs the marketplaces it records, so this scope was not changed. ${claimantResetAdvice("user")}, which repairs it or says what stops it. Then reset this scope again.`,
    );
    this.name = "UserRecordUnreadableError";
  }
}

// D-NBC-02: a reset without `--keep-data` deletes the data of every plugin in
// the claimant's scope, so the advice names the flag.
function claimantResetAdvice(claimant: WorkflowClaimant): string {
  return claimant === "home project"
    ? "In your home folder, run /claude:plugin reset --scope project --keep-data"
    : `Run /claude:plugin reset --scope ${claimant} --keep-data`;
}

function sharedFolderFact(relation: "shared" | "uncertain"): string {
  switch (relation) {
    case "shared":
      return "this project's .pi/workflows folder is your user workflow folder, so they would show in every project";
    case "uncertain":
      return "it is not clear whether this project's .pi/workflows folder is your user workflow folder, so they could show in every project";
  }
}
