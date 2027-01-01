// domain/source.ts
//
// Hand-written character-level source-string parser (D-06: TypeBox is not
// appropriate for character-level work). Discriminated `ParsedSource`
// union with literal-tagged variants -- TypeScript narrows automatically
// on `if (s.kind === 'path')` checks. Per D-08 / NFR-12, the `unknown`
// variant is the forward-compat tail: future source kinds become new
// branches; consumers that switch on `kind` get a static-exhaustiveness
// miss they can address.
//
// SP-7: PathSource.raw preserves the verbatim user input unchanged --
// tilde expansion happens at access time (location/index.ts).
//
// ST-6: pathSource() / githubSource() factories are the SAME funnel used
// by both parse-time and state-load-time validation. Persistence layer
// calls these to revalidate stored records.
//
// SECURITY (T-02-03): the path branch deliberately accepts ANY string
// starting with `./`, `../`, `/`, or `~/` as a path. NFR-10 path-traversal
// containment is the responsibility of the bridges + `assertPathInside`.
// This parser is the syntactic gate; downstream containment checks are the
// semantic gate.

import { isDeepStrictEqual } from "node:util";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { GITHUB_ORIGIN, gitHubAddressOf } from "../shared/github-base-url.ts";

import { gitUrlRefusal, isScpGitAddress } from "./git-url.ts";

const REPOSITORY_PATH = Type.String({
  pattern: /^(?!\/|[A-Za-z]:|-)(?!.*(?:^|\/)\.\.?(?:\/|$))[^\\\p{Cc}]+$/u.source,
});

/** Extra fields beside a marketplace source string. Literal headers exist only during import. */
export const MARKETPLACE_OPTIONS = Type.Object(
  {
    path: Type.Optional(REPOSITORY_PATH),
    sparsePaths: Type.Optional(Type.Array(REPOSITORY_PATH)),
    headersHelper: Type.Optional(Type.String({ minLength: 1 })),
    useStoredHeaders: Type.Optional(Type.Boolean()),
    settings: Type.Optional(
      Type.Object({
        name: Type.String(),
        owner: Type.Optional(Type.Unknown()),
        plugins: Type.Array(Type.Unknown()),
      }),
    ),
  },
  { additionalProperties: false },
);

/** Import accepts literal headers before moving them to the user secrets file. */
const IMPORT_OPTIONS = Type.Object(
  {
    ...MARKETPLACE_OPTIONS.properties,
    headers: Type.Optional(Type.Record(Type.String(), Type.String())),
  },
  { additionalProperties: false },
);
const OPTIONS_CHECK = Compile(IMPORT_OPTIONS);

/** Fields recognized on a marketplace declaration. */
export type MarketplaceOptions = Type.Static<typeof IMPORT_OPTIONS>;

/** Checks untrusted fields from Claude settings. */
export function isMarketplaceOptions(value: unknown): value is MarketplaceOptions {
  return OPTIONS_CHECK.Check(value);
}

/** Extracts only the fields common to a declaration and its stored record. */
export function marketplaceOptions(value: unknown): MarketplaceOptions {
  if (typeof value !== "object" || value === null) {
    return {};
  }

  const fields = Object.fromEntries(
    Object.entries(value).filter(([key]) => Object.hasOwn(MARKETPLACE_OPTIONS.properties, key)),
  );
  if (!isMarketplaceOptions(fields)) {
    throw new Error("Invalid marketplace options");
  }

  return fields;
}

/** Preserves the shape of legacy declarations without source options. */
export function optionFields(options?: MarketplaceOptions): { options?: MarketplaceOptions } {
  return options === undefined ? {} : { options };
}

export interface PathSource {
  readonly kind: "path";
  readonly raw: string; // SP-7: verbatim user input, never mutated
  readonly logical: string; // currently equal to raw; reserved for future canonicalization
}

/** Marketplace-only selection within a repository. */
export interface MarketplaceCheckoutOptions {
  readonly path?: string;
  readonly sparsePaths?: string[];
}

export interface GitHubSource extends MarketplaceCheckoutOptions {
  readonly kind: "github";
  readonly raw: string;
  readonly owner: string;
  readonly repo: string;
  readonly ref?: string; // optional, populated from `#<ref>` fragment
  readonly sha?: string;
  /**
   * D-SG-18 / upstream `zHi`: the `repo` of a manifest `{ source: "github" }`
   * object as the manifest wrote it, before Pi folds a `#<ref>` or `@<ref>`
   * suffix or a github.com URL into `owner`/`repo`. Claude Code checks this
   * value against its `owner/repo` pattern before it clones. Absent for every
   * other spelling, whose `<owner>/<repo>` is checked instead.
   */
  readonly repository?: string;
}

export interface UrlSource extends MarketplaceCheckoutOptions {
  readonly kind: "url";
  readonly raw: string;
  readonly url: string;
  readonly ref?: string;
  readonly sha?: string;
}

export interface GitSubdirSource {
  readonly kind: "git-subdir";
  readonly raw: string;
  readonly url: string;
  readonly path: string;
  readonly ref?: string;
  readonly sha?: string;
}

export interface NpmSource {
  readonly kind: "npm";
  readonly raw: string;
  readonly package: string;
  readonly version?: string;
  readonly registry?: string;
}

/**
 * D-PL5-04 / D-PL5-05: a marketplace published as one `marketplace.json` at an
 * https URL. `url` is `raw` without its `#fragment`; the query string stays.
 */
export interface HostedManifestSource {
  readonly useStoredHeaders?: boolean;
  readonly headersHelper?: string;
  readonly settings?: { name: string; owner?: unknown; plugins: unknown[] };
  readonly kind: "hosted";
  readonly raw: string;
  readonly url: string;
}

export interface UnknownSource {
  readonly kind: "unknown";
  readonly raw: string;
  readonly reason: string; // human-readable; D-08 forward-compat tail
}

export type ParsedSource =
  | PathSource
  | GitHubSource
  | UrlSource
  | GitSubdirSource
  | NpmSource
  | HostedManifestSource
  | UnknownSource;

/**
 * The git-clonable source kinds (url / git-subdir / github): the sources that
 * materialize a plugin from a remote clone. One shared alias so consumers
 * (presence/materialize probes, clone seams, row builders) reference a single
 * name instead of re-declaring the three-member union.
 */
export type GitBackedSource = UrlSource | GitSubdirSource | GitHubSource;

/** Per-user tilde reject message (SP-4). */
const TILDE_USER_HINT = "per-user tilde (~user/...) is not supported; use ~/...";

/**
 * D-SG-20 / upstream `KHi`, `Uze`, and `zHi`: Claude Code's GitHub
 * `owner/repo` pattern.
 */
const GITHUB_OWNER_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/**
 * D-SG-20, D-SG-18 / upstream `KHi` and `zHi`: whether `value` is a GitHub
 * `owner/repo` pair as Claude Code reads one. It decides two things: whether
 * a git-subdir `url` is the shorthand Claude Code clones from GitHub rather
 * than as a git address, and whether a `github` plugin source names a
 * repository Claude Code clones at all; Claude Code refuses any other
 * repository before it builds a clone URL (IN-A-01).
 */
export function isGitHubOwnerRepo(value: string): boolean {
  return GITHUB_OWNER_REPO.test(value);
}

/** MM-4: non-relative string sources -- the "fallthrough" reason. */
function nonRelativeReason(raw: string): string {
  return `non-relative string source ${raw} cannot be classified`;
}

function optionalString(obj: Record<string, unknown>, key: string): string | undefined {
  return typeof obj[key] === "string" ? obj[key] : undefined;
}

/**
 * SG-TRN-02: a git source's `sha` must be a full commit id, 40 hex digits for
 * SHA-1 or 64 for SHA-256, read after lower-casing. Claude Code refuses any
 * other pin before git runs, so an abbreviated or crafted sha is refused here
 * rather than dropped to an unpinned clone. The clone key and the commit
 * version (domain/clone-key.ts, domain/version.ts) slice the first 12 digits,
 * which both lengths have.
 */
const FULL_SHA_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/**
 * SG-TRN-02: Claude Code's reason for refusing a pin that is not a full commit
 * id, or undefined when `sha` is absent or a full commit id.
 */
function shaRefusal(sha: string | undefined): string | undefined {
  return sha === undefined || FULL_SHA_RE.test(sha.toLowerCase())
    ? undefined
    : `Invalid sha "${sha}": must be a full commit hash (40 or 64 hex digits)`;
}

/**
 * SG-TRN-02 (T-03-04): Claude Code's reason for refusing a ref that git could
 * read as an option, such as `--upload-pack=<command>`, or undefined when `ref`
 * is absent or does not start with `-`. Every path that sets a ref on a github,
 * url, or git-subdir source checks it here, before any git command runs.
 */
function refRefusal(ref: string | undefined): string | undefined {
  return ref?.startsWith("-") === true ? `Invalid ref "${ref}": cannot start with "-"` : undefined;
}

/** SG-TRN-02: the `unknown` source for a string form whose `#` or `@` ref is refused. */
function refusedRefSource(raw: string, ref: string | undefined): UnknownSource | undefined {
  const reason = refRefusal(ref);
  return reason === undefined ? undefined : { kind: "unknown", raw, reason };
}

/**
 * Spread the manifest object's optional `ref` / `sha` onto a git-backed source
 * (the only kinds that carry them -- the constraint keeps path/npm/unknown
 * sources from smuggling the fields through the spread). `ref` is freeform (any
 * branch/tag name) that does not start with `-`. A `sha` that fails FULL_SHA_RE
 * or a ref that starts with `-` makes the whole source `unknown` (SG-TRN-02). A
 * valid sha is lowercased, because the commit version (GV-01) and the clone key
 * read lowercase hex only.
 */
function withOptionalSourceFields(
  source: GitBackedSource,
  obj: Record<string, unknown>,
): ParsedSource {
  const ref = optionalString(obj, "ref");
  const rawSha = optionalString(obj, "sha");
  const refusal = shaRefusal(rawSha) ?? refRefusal(ref);
  if (refusal !== undefined) {
    return unknownObjectSource(obj, refusal);
  }

  const sha = rawSha?.toLowerCase();
  return {
    ...source,
    ...(ref !== undefined && { ref }),
    ...(sha !== undefined && { sha }),
  };
}

function githubObjectSource(repo: string, obj: Record<string, unknown>): ParsedSource {
  const parsed = parsePluginSource(repo);
  if (parsed.kind !== "github") {
    return {
      kind: "unknown",
      raw: repo,
      reason: parsed.kind === "unknown" ? parsed.reason : `github source repo is not owner/repo`,
    };
  }

  return withOptionalSourceFields(parsed, obj);
}

function objectRaw(obj: Record<string, unknown>): string {
  return JSON.stringify(obj);
}

function unknownObjectSource(obj: Record<string, unknown>, reason: string): UnknownSource {
  return { kind: "unknown", raw: objectRaw(obj), reason };
}

/**
 * D-SG-17: put one field of a manifest-supplied url object through the same
 * syntactic gate the string form uses, so an address Claude Code's git
 * validator refuses, a relative path, and a github browser URL are rejected
 * whichever field carries them. `PLUGIN_ENTRY_SCHEMA` types an entry's source as `unknown`, so a
 * third-party marketplace manifest controls every field of the object, and the
 * two fields `urlObjectSource` reads reach different consumers: `url` becomes
 * the cache identity `canonicalCloneUrl` returns, and `raw` becomes the wire url
 * `networkCloneUrl` hands to `gitOps`. Each one is gated on its own.
 * `urlObjectSource` then admits `raw` only when its parse-time identity equals
 * `url`'s (T-2-10).
 *
 * D-76-02: the gate's first arm sends a github.com url through the github
 * parser, so it normalizes to `github` kind (one canonical identity per repo,
 * so the GitHub transport and tag-read rules apply, D-SG-18, D-SG-20) and a
 * github url the parser rejects is
 * rejected here rather than falling through to a clonable `url` source.
 */
function gatedUrlField(
  obj: Record<string, unknown>,
  field: string,
): GitHubSource | UrlSource | UnknownSource {
  return parseUrlSourceForm(field) ?? unknownObjectSource(obj, nonRelativeReason(field));
}

function urlObjectSource(obj: Record<string, unknown>): ParsedSource {
  // D-76-01 / D-2-03: the identity derives from `url`, the parse-time
  // `.git`-stripped form that `canonicalCloneUrl` returns and `pluginCloneKey`
  // hashes, so a re-parse of a persisted source names the same
  // `plugin-clones/<hash>` directory as the parse that stored it.
  const url = optionalString(obj, "url");
  if (url === undefined) {
    return unknownObjectSource(obj, "url source is missing url");
  }

  const identity = gatedUrlField(obj, url);
  if (identity.kind === "unknown") {
    return identity;
  }

  // D-2-01 / D-2-03: `networkCloneUrl`'s `url` arm reads `raw`, so a stored
  // `raw` is carried onto the parsed source verbatim and keeps the `.git`
  // decision the user typed -- a decision `url` has already stripped. The
  // `github` arm builds its wire url from owner/repo and never reads `raw`, so
  // that kind keeps the `raw` its own parse produced.
  const raw = optionalString(obj, "raw");
  if (identity.kind !== "url" || raw === undefined) {
    return withOptionalSourceFields(identity, obj);
  }

  const gatedRaw = gatedUrlField(obj, raw);
  if (gatedRaw.kind === "unknown") {
    return gatedRaw;
  }

  // T-2-10: `url` picks the auth host and the shared clone directory and `raw`
  // picks what is fetched, so `raw` must parse to the identity `url` names.
  // D-2-05's decorations strip to that identity. The ref stays out because a
  // persisted record keeps it in its own field.
  if (gatedRaw.kind !== "url" || gatedRaw.url !== identity.url) {
    return unknownObjectSource(
      obj,
      `url source raw ${raw} does not name the same repository as url ${url}`,
    );
  }

  // The gate above decides only whether `raw` is admissible; the value carried
  // over is the manifest's own string, because the wire form is verbatim.
  return withOptionalSourceFields({ ...identity, raw }, obj);
}

/**
 * D-SG-17 (closes F-2): a git-subdir `url` is an `owner/repo` shorthand or a
 * git address that Claude Code's validator accepts, as upstream's `KHi` reads
 * it, so `ext::` and a `file:` URL with a host are refused before git runs.
 * The validator reads the wire form `networkCloneUrl` sends, without the
 * `#<ref>` and trailing slashes. The shorthand keeps its `url` as written.
 */
function gitSubdirObjectSource(obj: Record<string, unknown>): ParsedSource {
  const url = optionalString(obj, "url");
  const subPath = optionalString(obj, "path");
  if (url === undefined || subPath === undefined) {
    return unknownObjectSource(obj, "git-subdir source is missing url or path");
  }

  const refusal = isGitHubOwnerRepo(url)
    ? undefined
    : gitUrlRefusal(stripSlashAndFragment(url).base);
  if (refusal !== undefined) {
    return unknownObjectSource(obj, refusal);
  }

  return withOptionalSourceFields({ kind: "git-subdir", raw: url, url, path: subPath }, obj);
}

function npmObjectSource(obj: Record<string, unknown>): ParsedSource {
  const pkg = optionalString(obj, "package");
  if (pkg === undefined) {
    return unknownObjectSource(obj, "npm source is missing package");
  }

  const version = optionalString(obj, "version");
  const registry = optionalString(obj, "registry");
  return {
    kind: "npm",
    raw: pkg,
    package: pkg,
    ...(version !== undefined && { version }),
    ...(registry !== undefined && { registry }),
  };
}

export type SnapshotSource =
  | NpmSource
  | { readonly kind: "archive"; readonly url: string; readonly sha256?: string }
  | { readonly kind: "command"; readonly command: string; readonly timeout: number };

function validCommand(value: unknown): value is string {
  return typeof value === "string" && /^[ -~]{1,500}$/u.test(value) && !value.includes("    ");
}

export interface InvalidSnapshot {
  readonly kind: "invalid";
  readonly reason: string;
}

function archiveSource(
  source: Record<string, unknown>,
  entry: Readonly<Record<string, unknown>>,
): SnapshotSource | InvalidSnapshot {
  const { url, sha256 } = source;
  if (typeof url !== "string" || !URL.canParse(url) || new URL(url).protocol !== "https:") {
    return { kind: "invalid", reason: "source.url: expected an HTTPS archive URL" };
  }

  if (sha256 !== undefined && (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/iu.test(sha256))) {
    return { kind: "invalid", reason: "source.sha256: expected a SHA-256 checksum" };
  }

  if (
    entry.headersHelper !== undefined &&
    (entry.strict !== false || !validCommand(entry.headersHelper))
  ) {
    return { kind: "invalid", reason: "headersHelper: requires strict false and a valid command" };
  }

  return { kind: "archive", url, ...(sha256 !== undefined && { sha256 }) };
}

function producerSource(source: Record<string, unknown>): SnapshotSource | InvalidSnapshot {
  const { command, timeout = 60, mode = "copy" } = source;
  if (!validCommand(command)) {
    return {
      kind: "invalid",
      reason:
        "source.command: expected 1 to 500 printable ASCII characters without four consecutive spaces",
    };
  }

  if (typeof timeout !== "number" || !Number.isInteger(timeout) || timeout < 1 || timeout > 600) {
    return { kind: "invalid", reason: "source.timeout: expected whole seconds from 1 to 600" };
  }

  if (mode !== "copy") {
    return {
      kind: "invalid",
      reason: "source.mode: only copy is supported because links can leave the plugin cache",
    };
  }

  return { kind: "command", command, timeout };
}

/** Only plugin entries can name a snapshot. Marketplace sources have a separate grammar. */
export function parseSnapshotSource(
  entry: Readonly<Record<string, unknown>>,
): SnapshotSource | InvalidSnapshot | undefined {
  if (typeof entry.source !== "object" || entry.source === null || Array.isArray(entry.source)) {
    return undefined;
  }

  // JSON object fields stay unknown until each source validates its own fields.
  const source = entry.source as Record<string, unknown>;
  switch (typeof source.kind === "string" ? source.kind : source.source) {
    case "archive":
      return archiveSource(source, entry);
    case "command":
      return producerSource(source);
    case "npm": {
      const parsed = npmObjectSource(source);
      if (
        parsed.kind !== "npm" ||
        (source.version !== undefined && parsed.version === undefined) ||
        (source.registry !== undefined && parsed.registry === undefined)
      ) {
        return {
          kind: "invalid",
          reason: "source: expected an npm package and optional string version and registry",
        };
      }

      return parsed;
    }

    default:
      return undefined;
  }
}

/**
 * D-PL5-05 / ST-6: a stored hosted source re-parses its `raw` through the
 * string funnel, so a record whose `raw` is not a hosted URL is unknown.
 */
function hostedObjectSource(obj: Record<string, unknown>): ParsedSource {
  const raw = optionalString(obj, "raw");
  if (raw === undefined) {
    return unknownObjectSource(obj, "hosted source is missing raw");
  }

  const parsed = parsePluginSource(raw);
  return parsed.kind === "hosted"
    ? parsed
    : unknownObjectSource(obj, `hosted source raw ${raw} is not an https URL to a .json file`);
}

function parseKindObjectSource(raw: Record<string, unknown>, kind: string): ParsedSource {
  switch (kind) {
    case "path": {
      const value = optionalString(raw, "raw") ?? optionalString(raw, "logical");
      return value === undefined
        ? unknownObjectSource(raw, "path source is missing raw")
        : pathSource(value);
    }

    case "github": {
      const value = optionalString(raw, "raw");
      return value === undefined
        ? unknownObjectSource(raw, "github source is missing raw")
        : githubObjectSource(value, raw);
    }

    case "url":
      return urlObjectSource(raw);

    case "git-subdir":
      return gitSubdirObjectSource(raw);

    case "npm":
      return npmObjectSource(raw);

    case "hosted":
      return hostedObjectSource(raw);

    case "unknown":
      return {
        kind: "unknown",
        raw: typeof raw.raw === "string" ? raw.raw : JSON.stringify(raw),
        reason: typeof raw.reason === "string" ? raw.reason : "unknown source missing reason",
      };

    default:
      return unknownObjectSource(raw, `unrecognized source kind: ${kind}`);
  }
}

function parseDiscriminatorObjectSource(
  raw: Record<string, unknown>,
  discriminator: string,
): ParsedSource {
  switch (discriminator) {
    case "github": {
      const repo = optionalString(raw, "repo");
      if (repo === undefined) {
        return unknownObjectSource(raw, "github source is missing repo");
      }

      // D-SG-18: the clone plan checks the manifest's own `repo`, as `zHi` does.
      const parsed = githubObjectSource(repo, raw);
      return parsed.kind === "github" ? { ...parsed, repository: repo } : parsed;
    }

    case "url":
      return urlObjectSource(raw);

    case "git-subdir":
      return gitSubdirObjectSource(raw);

    case "npm":
      return npmObjectSource(raw);

    default:
      return unknownObjectSource(raw, `unrecognized source kind: ${discriminator}`);
  }
}

function parseObjectPluginSource(raw: Record<string, unknown>): ParsedSource {
  if (typeof raw.kind === "string") {
    const source = parseKindObjectSource(raw, raw.kind);
    if (source.kind === "github" || source.kind === "url" || source.kind === "hosted") {
      try {
        return { ...source, ...marketplaceOptions(raw) };
      } catch {
        return { kind: "unknown", raw: source.raw, reason: "Invalid marketplace options" };
      }
    }

    return source;
  }

  const discriminator = raw.source;
  if (typeof discriminator !== "string") {
    return unknownObjectSource(raw, "object source is missing source discriminator");
  }

  return parseDiscriminatorObjectSource(raw, discriminator);
}

/**
 * Local-path forms (SP-1, SP-4, SP-7). Returns undefined when `raw` is not a
 * path form, so the caller falls through to the URL and shorthand arms.
 */
function parsePathSourceForm(raw: string): ParsedSource | undefined {
  if (raw === "~" || raw.startsWith("~/")) {
    return { kind: "path", raw, logical: raw };
  }

  // SP-4: `~user/foo` and every other tilde form is rejected with a hint.
  if (raw.startsWith("~")) {
    return { kind: "unknown", raw, reason: TILDE_USER_HINT };
  }

  if (raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("/")) {
    return { kind: "path", raw, logical: raw };
  }

  return undefined;
}

/**
 * D-PL5-04 / D-PL5-05: an `https://` URL whose path, the text after the
 * authority up to the first `?` or `#`, ends in `.json` names a hosted
 * `marketplace.json`. The `.json` match ignores case, as Claude Code reads any
 * such URL as a catalog (D-PL5-33). `url` drops the fragment, as Claude Code
 * drops it, and keeps the query. Returns undefined for anything else, so the
 * caller falls through to the URL arm.
 *
 * A catalog URL the WHATWG URL parser refuses, such as one with a space in
 * its host or a port over 65535, is unknown: the download could not request
 * it. So is one with an empty authority: the parser reads `https:///m.json`
 * as the host `m.json` with the path `/`, which is not the catalog it names.
 *
 * D-76-02: a github.com URL is never a catalog; it stays on the github arm.
 * Manifest url objects reach `parseUrlSourceForm` through `gatedUrlField` and
 * never this arm, so a plugin entry's `{ source: "url" }` stays a git source.
 */
function parseHostedManifestForm(raw: string): HostedManifestSource | UnknownSource | undefined {
  const scheme = ["https://", "http://"].find((prefix) => raw.startsWith(prefix));
  if (scheme === undefined || gitHubUrlPath(raw) !== undefined) {
    return undefined;
  }

  const afterScheme = raw.slice(scheme.length);
  const pathStart = afterScheme.search(/[/?#]/);
  if (pathStart === -1 || afterScheme[pathStart] !== "/") {
    return undefined;
  }

  const pathAndRest = afterScheme.slice(pathStart);
  const pathEnd = pathAndRest.search(/[?#]/);
  const urlPath = pathEnd === -1 ? pathAndRest : pathAndRest.slice(0, pathEnd);
  if (!urlPath.toLowerCase().endsWith(".json")) {
    return undefined;
  }

  // D-PL5-36: D-SG-17 accepts http:// for git sources only; a catalog stays https.
  if (scheme === "http://") {
    return {
      kind: "unknown",
      raw,
      reason: `${raw} is not supported; a marketplace.json catalog URL must use https://`,
    };
  }

  if (pathStart === 0 || !URL.canParse(raw)) {
    return { kind: "unknown", raw, reason: `${raw} is not a valid https URL` };
  }

  return { kind: "hosted", raw, url: splitUrlFragment(raw).path };
}

/**
 * URL forms. Returns undefined when `raw` carries no scheme, so the caller
 * falls through to the `owner/repo` shorthand arms.
 *
 * D-76-02: the github-host check MUST run BEFORE the generic-https arm so
 * github.com always normalizes to the `github` kind -- one canonical identity
 * per repo, so the GitHub transport and tag-read rules apply (D-SG-18,
 * D-SG-20). The check folds the host the
 * way Claude Code recognizes github.com (`gitHubUrlPath`), so
 * `https://GitHub.com/o/r`, `https://www.github.com/o/r` and
 * `https://github.com:443/o/r` name the same repo as `https://github.com/o/r`.
 *
 * D-SG-17: every other address with a scheme, the scp form, and any other
 * `git@` string go through Claude Code's git validator, which accepts
 * `https`, `http`, `ssh`, `git+ssh`, `ssh+git`, scp, and a host-less `file:`
 * URL and refuses `git://` and every other scheme with its own message. A
 * `file:` address with no `//` reaches it too, so its spelling is refused
 * rather than read as a shorthand.
 */
function parseUrlSourceForm(raw: string): GitHubSource | UrlSource | UnknownSource | undefined {
  const gitHubPath = gitHubUrlPath(raw);
  if (gitHubPath !== undefined) {
    return parseGitHubUrl(raw, gitHubPath);
  }

  // MURL-01 / D-SG-17: any other git address is a generic `url` source. An
  // scp address clones as written, so even a `git@github.com:` address stays
  // a `url` source; only the `owner/repo` spelling is `github`.
  if (
    raw.includes("://") ||
    raw.startsWith("git@") ||
    raw.toLowerCase().startsWith("file:") ||
    isScpGitAddress(raw)
  ) {
    return gatedGitUrlSource(raw);
  }

  return undefined;
}

/**
 * The scheme-less `owner/repo` shorthands.
 *
 * D-PL5-13: `owner/repo@<ref>` and `owner/repo#<ref>` fold into `github` plus a
 * ref. The split is on the FIRST `@` or `#`, as Claude Code's
 * `^([^#@]+)(?:[#@](.+))?$` splits it, so `acme/tools@release@2026` names the
 * ref `release@2026`. The fold only happens when the left side is a valid
 * `owner/repo`. An empty `@` ref is unknown. An empty `#` ref reads as no ref,
 * the way the URL form drops an empty fragment (D-MF-07, a recorded divergence:
 * Claude Code refuses it).
 *
 * SP-5: a bare `owner/repo` is exactly one slash with both halves non-empty.
 * MM-4: anything else (`foo/bar/baz`, `foo`, the empty string, whitespace) is
 * unknown.
 */
function parseShorthandSourceForm(raw: string): ParsedSource {
  const delimIdx = raw.search(/[@#]/);
  if (delimIdx === -1) {
    return parseOwnerRepo(raw, raw);
  }

  const github = parseOwnerRepo(raw.slice(0, delimIdx), raw);
  const ref = raw.slice(delimIdx + 1);
  if (github.kind === "github" && ref.length > 0) {
    return refusedRefSource(raw, ref) ?? { ...github, ref };
  }

  if (github.kind === "github" && raw[delimIdx] === "#") {
    return github;
  }

  return { kind: "unknown", raw, reason: nonRelativeReason(raw) };
}

/** Parses a manifest or user-supplied source into its `ParsedSource` variant; never throws. */
export function parsePluginSource(raw: unknown): ParsedSource {
  if (typeof raw !== "string") {
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
      // A non-array object is a string-keyed record once its values are `unknown`.
      return parseObjectPluginSource(raw as Record<string, unknown>);
    }

    return { kind: "unknown", raw: String(raw), reason: "source must be a string or object" };
  }

  // Arm order is load-bearing: paths, then hosted catalogs, then URL schemes,
  // then the scheme-less shorthands as the catch-all.
  return (
    parsePathSourceForm(raw) ??
    parseHostedManifestForm(raw) ??
    parseUrlSourceForm(raw) ??
    parseShorthandSourceForm(raw)
  );
}

/**
 * BAREPLUGINSRC-01 / D-CPL4-08: parses the `source` of a catalog entry; never
 * throws. A text names a folder of the marketplace, so it is `.`, the
 * marketplace root, or starts with `./`, as in Claude Code. Every other text is
 * unknown, with Claude Code's words as the reason. So `plugins/formatter`, a
 * path that lost its `./`, never becomes the GitHub repository of that name.
 * A git repository takes an object source.
 *
 * `parsePluginSource` keeps its wider rule, because it also reads what a user
 * types after `marketplace add`, the recorded source of a marketplace, and the
 * origin of a clone. Every caller that parses an entry's source uses this
 * function, so none reaches the network for a text that the resolver refuses.
 */
export function parseEntrySource(raw: unknown): ParsedSource {
  if (typeof raw !== "string" || raw.startsWith("./")) {
    return parsePluginSource(raw);
  }

  return raw === "."
    ? parsePluginSource("./")
    : { kind: "unknown", raw, reason: 'Invalid string: must start with "./"' };
}

/**
 * D-PL5-13: parse a bare `owner/repo` candidate into a `GitHubSource`, echoing
 * `raw` (which may carry an `@ref` or `#ref` suffix the caller strips) as the
 * verbatim input. Returns `unknown` when the candidate is not exactly one
 * non-empty slash-separated pair.
 */
function parseOwnerRepo(candidate: string, raw: string): ParsedSource {
  const slashCount = (candidate.match(/\//g) ?? []).length;
  if (slashCount !== 1) {
    return { kind: "unknown", raw, reason: nonRelativeReason(raw) };
  }

  const [owner, repo] = candidate.split("/");
  if (!owner || !repo) {
    return { kind: "unknown", raw, reason: `${raw} owner/repo halves must be non-empty` };
  }

  return { kind: "github", raw, owner, repo };
}

/** Strip every trailing `/` from a URL or from a `#<ref>` fragment. */
function stripTrailingSlashes(input: string): string {
  let rest = input;
  while (rest.endsWith("/")) {
    rest = rest.slice(0, -1);
  }

  return rest;
}

/**
 * D-76-01: strip one trailing `.git` from a URL. Shared by the two parse-time
 * identity compositions below, so `https://host/o/r.git` and
 * `https://host/o/r` name one source; the wire form does not call it, because it
 * keeps the suffix decision the user's own input made (D-2-01).
 */
function stripGitSuffix(url: string): string {
  return url.endsWith(".git") ? url.slice(0, -".git".length) : url;
}

/**
 * D-76-01 / D-SEED-01: the identity form of a url that carries no `#<ref>`
 * fragment: its trailing slashes stripped, then one trailing `.git`. This is
 * the step `stripUrlDecorations` applies to a url's path half. Seeding applies
 * it to a git-subdir url, which keeps the form its manifest wrote, to compare
 * that url with a marketplace's identity.
 */
export function urlPathIdentity(url: string): string {
  return stripGitSuffix(stripTrailingSlashes(url));
}

/**
 * Split an optional `#<ref>` fragment off a URL. SP-5: a fragment that is empty
 * once its own trailing slashes are stripped is dropped. The path half is
 * returned untouched, because whether a path's trailing slashes come off before
 * or after the split is the one point on which the three compositions below
 * differ, and each of them settles it for itself.
 */
function splitUrlFragment(input: string): { path: string; ref: string | undefined } {
  const hashIdx = input.indexOf("#");
  if (hashIdx === -1) {
    return { path: input, ref: undefined };
  }

  const frag = stripTrailingSlashes(input.slice(hashIdx + 1));
  return { path: input.slice(0, hashIdx), ref: frag.length > 0 ? frag : undefined };
}

/**
 * D-2-01 / D-2-03: the WIRE form of a `url` or `git-subdir` source, read by
 * `domain/clone-key.ts::networkCloneUrl`. Splits the `#<ref>` fragment off and
 * then strips the path's trailing slashes, so `https://host/o/r/#main` is sent
 * as `https://host/o/r`. A trailing `.git` is left alone, so the wire request
 * carries whatever suffix decision the user's own input made.
 */
export function stripSlashAndFragment(input: string): { base: string; ref: string | undefined } {
  const { path, ref } = splitUrlFragment(input);
  return { base: stripTrailingSlashes(path), ref };
}

/**
 * D-76-01 / D-2-05: the parse-time IDENTITY form of a generic `url` source.
 * Splits the `#<ref>` fragment off, strips the path's trailing slashes, then
 * strips one trailing `.git`. A slash sitting in front of a fragment carries no
 * meaning in a clone url, so it comes off and the identity of
 * `https://host/o/r/#main` is `https://host/o/r` -- the same value a re-parse of
 * the persisted source computes, which makes the identity a fixed point and
 * keeps the add and every later operation on one `plugin-clones/<hash>`
 * directory (D-2-05).
 *
 * D-2-03: this string is what `pluginCloneKey` and `pluginMirrorKey` hash, so
 * its composition order is pinned by `test/domain/source.test.ts`'s identity
 * table. `stripSlashAndFragment` composes the same two steps in the same order
 * for the wire form and differs only in keeping `.git`; the two share no
 * composition, so a correction to the wire form cannot move the cache identity.
 */
function stripUrlDecorations(input: string): { base: string; ref: string | undefined } {
  const { path, ref } = splitUrlFragment(input);
  return { base: urlPathIdentity(path), ref };
}

/**
 * D-76-01: the parse-time IDENTITY form of a `https://github.com/<owner>/<repo>`
 * url, applied to the path that follows the host. Strips the whole input's
 * trailing slashes, then splits the `#<ref>` fragment, then strips one trailing
 * `.git`. Stripping before the split keeps a path slash that sits in front of a
 * fragment, so `o/r/#main` reaches `parseGitHubUrl`'s owner/repo validation as
 * the three-part `o/r/` and is rejected with the canonical-form diagnostic.
 *
 * D-2-03 / D-2-05: the slash normalization D-2-05 grants the `url` kind stops
 * here. A github source's identity is its `owner`/`repo` pair rather than a url
 * string, `canonicalCloneUrl` rebuilds that pair into one canonical url, and
 * widening what the owner/repo validation admits would move the accepted parse
 * surface rather than the identity of an accepted source.
 */
function stripGitHubUrlDecorations(input: string): { base: string; ref: string | undefined } {
  const { path, ref } = splitUrlFragment(stripTrailingSlashes(input));
  return { base: stripGitSuffix(path), ref };
}

/**
 * D-76-06: append the conventional `.git` suffix to a url that lacks one.
 *
 * `domain/clone-key.ts::networkCloneUrl` calls this only for the `github` arm,
 * appending `.git` where Claude Code appends it -- a `github.com` `owner/repo`
 * path -- and nowhere else. A `url` source's wire form preserves whatever
 * suffix decision the user's own input made (D-2-01).
 *
 * Accepted trade-off (D-2-02): a suffix-less URL does not resolve against a
 * host that serves ONLY the `.git`-suffixed smart-HTTP path. Verbatim means
 * verbatim in both directions, and the failure names the URL that was sent.
 */
export function ensureGitSuffix(url: string): string {
  return url.endsWith(".git") ? url : `${url}.git`;
}

/**
 * MURL-01 / D-76-01: parse a generic non-github git address into a
 * `UrlSource`. Splits off an optional `#<ref>` fragment (empty fragment
 * dropped), strips the path's trailing slashes, then strips a single trailing
 * `.git`. Normalizing the `.git` suffix at parse time is the identity rule that
 * lets `sourceLogical` / `samePlannedSource` compare `https://host/repo.git` and
 * `https://host/repo` as the same source (D-76-01); normalizing the slash is
 * what makes that identity a fixed point across a persist-and-reload round trip
 * (D-2-05).
 */
function parseUrlSource(raw: string): UrlSource | UnknownSource {
  const { base, ref } = stripUrlDecorations(raw);
  const refused = refusedRefSource(raw, ref);
  if (refused !== undefined) {
    return refused;
  }

  return ref === undefined ? { kind: "url", raw, url: base } : { kind: "url", raw, url: base, ref };
}

/**
 * D-SG-17: a git address string becomes a `url` source when Claude Code's
 * validator accepts its wire form, the text git receives once the `#<ref>`
 * and trailing slashes are off, and is unknown with the validator's message
 * otherwise. The `#<ref>` splits off first, so a ref never meets the
 * validator's ban on `#` in an ssh URL.
 */
function gatedGitUrlSource(raw: string): UrlSource | UnknownSource {
  const refusal = gitUrlRefusal(stripSlashAndFragment(raw).base);
  return refusal === undefined ? parseUrlSource(raw) : { kind: "unknown", raw, reason: refusal };
}

/**
 * D-76-02: the path after the host when `raw` is an `https://` url on
 * github.com, else undefined. The authority is the text between `https://` and
 * the first `/`, and a url with no `/` after it is not a github url. The
 * authority is folded the way Claude Code recognizes a github host: lowercased,
 * an explicit default `:443` port dropped, and every leading `www.` label
 * stripped. The scheme match stays case-sensitive, as Claude Code's does.
 *
 * A non-default port and userinfo (`user@`) are not folded, so an authority
 * carrying either never equals `github.com` and the url stays a generic `url`
 * source. The `github` kind rebuilds its wire url as
 * `https://github.com/<owner>/<repo>.git` from owner/repo, so it has nowhere to
 * keep a port or userinfo, and folding either would change where the clone goes.
 */
function gitHubUrlPath(raw: string): string | undefined {
  if (!raw.startsWith("https://")) {
    return undefined;
  }

  const rest = raw.slice("https://".length);
  const slashIdx = rest.indexOf("/");
  if (slashIdx === -1) {
    return undefined;
  }

  let host = rest.slice(0, slashIdx).toLowerCase();
  if (host.endsWith(":443")) {
    host = host.slice(0, -":443".length);
  }

  while (host.startsWith("www.")) {
    host = host.slice("www.".length);
  }

  // eslint-disable-next-line local/no-github-literal -- GHB-02: the parser recognizes github.com spellings; the override changes only where bytes go
  return host === "github.com" ? rest.slice(slashIdx + 1) : undefined;
}

/**
 * Parse a github.com url. `raw` is the verbatim input, echoed on the source and
 * in every diagnostic; `rest` is the path after the host (`gitHubUrlPath`).
 */
function parseGitHubUrl(raw: string, rest: string): GitHubSource | UnknownSource {
  // SP-3: browser-paste /tree/<ref> URL
  const treeIdx = rest.indexOf("/tree/");
  if (treeIdx !== -1) {
    const ownerRepo = rest.slice(0, treeIdx);
    const ref = rest.slice(treeIdx + "/tree/".length).replace(/\/$/, "");
    return {
      kind: "unknown",
      raw,
      // eslint-disable-next-line local/no-github-literal -- GHB-02: a reason names the github.com form the user types
      reason: `${raw} is a browser URL; use https://github.com/${ownerRepo}#${ref} instead`,
    };
  }

  // strip trailing slash, optional #<ref> fragment (SP-5: empty fragment
  // dropped), and optional .git suffix
  const { base, ref } = stripGitHubUrlDecorations(rest);

  // validate exactly owner/repo
  const parts = base.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      kind: "unknown",
      raw,
      // eslint-disable-next-line local/no-github-literal -- GHB-02: a reason names the github.com form the user types
      reason: `${raw} must be https://github.com/<owner>/<repo>[.git][#<ref>]`,
    };
  }

  const refused = refusedRefSource(raw, ref);
  if (refused !== undefined) {
    return refused;
  }

  const [owner, repo] = parts;
  return ref === undefined
    ? { kind: "github", raw, owner, repo }
    : { kind: "github", raw, owner, repo, ref };
}

/**
 * SP-6 / ST-6 factory: validate-or-throw for path sources (used at state-load
 * to revalidate stored records).
 */
export function pathSource(raw: string): PathSource {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error("Path source must be a non-empty string.");
  }

  return { kind: "path", raw, logical: raw };
}

/**
 * SP-6 / ST-6 factory: validate-or-throw for github sources (used at state-load).
 */
export function githubSource(raw: string): GitHubSource {
  const parsed = parsePluginSource(raw);
  if (parsed.kind !== "github") {
    const detail = parsed.kind === "unknown" ? parsed.reason : `wrong kind: ${parsed.kind}`;
    throw new Error(`Not a github source: ${raw} -- ${detail}`);
  }

  return parsed;
}

/** The outcome of comparing a stored source record with a planned source. */
export type SamePlannedSourceResult = "same" | "different" | "unknown-stored";

/**
 * D-SG-23: the lower-cased `owner/repo` that `gitHubAddressOf` folds from a
 * github source's canonical URL or a url source's url, such as `acme/tools`
 * for `git@github.com:Acme/Tools`. Undefined for every other source, and for
 * a github source whose `owner/repo` is not one Claude Code folds.
 */
export function gitHubRepositoryOf(source: ParsedSource): string | undefined {
  if (source.kind === "github") {
    return gitHubAddressOf(`${GITHUB_ORIGIN}/${source.owner}/${source.repo}`)?.repository;
  }

  return source.kind === "url" ? gitHubAddressOf(source.url)?.repository : undefined;
}

/** A source as a GitHub repository and ref, the form the D-SG-23 comparison reads. */
export interface GitHubIdentity {
  readonly repository: string;
  readonly ref: string | undefined;
}

/**
 * D-SG-23: `source` as a GitHub repository, like Claude Code's comparison
 * form: a github source always, with its `owner/repo` exact when it does not
 * fold, and a url source when its url folds.
 */
export function gitHubIdentityOf(source: ParsedSource): GitHubIdentity | undefined {
  const repository = gitHubRepositoryOf(source);
  if (source.kind === "github") {
    return { repository: repository ?? `${source.owner}/${source.repo}`, ref: source.ref };
  }

  return source.kind === "url" && repository !== undefined
    ? { repository, ref: source.ref }
    : undefined;
}

/**
 * D-SG-23: a github source and a url source that spells a GitHub address
 * compare as one repository and ref, whatever their kind and spelling, and
 * never match any other source. Undefined when neither source is a GitHub
 * repository.
 */
function gitHubComparison(
  planned: ParsedSource,
  current: ParsedSource,
): SamePlannedSourceResult | undefined {
  const plannedGitHub = gitHubIdentityOf(planned);
  const currentGitHub = gitHubIdentityOf(current);
  if (plannedGitHub === undefined && currentGitHub === undefined) {
    return undefined;
  }

  return plannedGitHub?.repository === currentGitHub?.repository &&
    plannedGitHub?.ref === currentGitHub?.ref
    ? "same"
    : "different";
}

/**
 * Compare a stored source record against a planned raw source string for
 * semantic equality.
 *
 * Both inputs are funnelled through `parsePluginSource` so the comparison
 * happens on the discriminated `ParsedSource` shape, not on raw strings.
 * Callers receive one of three tri-state results:
 *
 *   - `"same"` -- planned and stored describe the same source.
 *   - `"different"` -- recognised stored source, but different from the
 *     plan.
 *   - `"unknown-stored"` -- stored record is in an unrecognised format
 *     (e.g. manually edited `state.json`). The discriminant lets callers
 *     emit a meaningful diagnostic ("verify state.json or remove and
 *     re-add") rather than misclassifying the situation as a
 *     source-mismatch.
 *
 * The tri-state union (vs `boolean | "unknown-stored"`) closes a
 * truthy-coercion footgun: a bare `if (samePlannedSource(...))` would treat
 * `"unknown-stored"` (a corrupt record) as a source match. With the literal
 * union the compiler forces every caller to switch on the discriminant
 * explicitly.
 *
 * Used by `orchestrators/import/execute.ts` (existing import path) and
 * `orchestrators/reconcile/plan.ts` (the pure planner foundation).
 * Lives in `domain/source.ts` so both callers import a leaf-pure helper
 * without pulling in either orchestrator's effectful transitive closure.
 */
export function samePlannedSource(
  stored: unknown,
  plannedRaw: string,
  options: MarketplaceOptions = {},
): SamePlannedSourceResult {
  const planned = parsePluginSource(plannedRaw);
  const current = parsePluginSource(stored);

  // Treat unrecognized stored source as a special discriminant so callers
  // can emit a meaningful diagnostic rather than a generic source-mismatch.
  if (current.kind === "unknown") {
    return "unknown-stored";
  }

  if (!isDeepStrictEqual(marketplaceOptions(stored), options)) {
    return "different";
  }

  const gitHubOutcome = gitHubComparison(planned, current);
  if (gitHubOutcome !== undefined) {
    return gitHubOutcome;
  }

  // A github source always has a GitHub identity, so `gitHubComparison`
  // answered for it; the kind test says so to the switch below.
  if (planned.kind === "github" || planned.kind !== current.kind) {
    return "different";
  }

  switch (planned.kind) {
    case "path":
      return current.kind === "path" && planned.logical === current.logical ? "same" : "different";
    // MURL-06: url identity is `sourceLogical` equality, which is ref-aware
    // (the `#ref` suffix is appended) and .git-canonical (D-76-01 strips it at
    // parse time), so a config-declared url reconciles against its stored form
    // without a spurious remove-then-re-add. git-subdir/npm share the arm.
    case "url":
    case "git-subdir":
    case "npm":
      return sourceLogical(planned) === sourceLogical(current) ? "same" : "different";
    // D-PL5-05: a hosted catalog is its fragment-free url.
    case "hosted":
      return current.kind === "hosted" && planned.url === current.url ? "same" : "different";
  }
}

/**
 * ML-2 / list-format helper. Returns the user-visible logical source label
 * for the `marketplace list` renderer.
 *
 * - PathSource: returns `source.logical` (the verbatim user-typed path with
 *   `~` preserved per ST-6 / MA-4).
 * - GitHubSource: synthesizes the canonical `https://github.com/<owner>/<repo>[#<ref>]`
 *   URL; this matches PRD §5.1.3 ML-2 "logical" semantics for github sources.
 * - UnknownSource: falls back to `source.raw` so forward-compat source kinds
 *   list verbatim (the renderer's tolerance matches NFR-12).
 */
export function sourceLogical(source: ParsedSource): string {
  switch (source.kind) {
    case "path":
      return source.logical;

    case "github": {
      const refSuffix = source.ref === undefined ? "" : `#${source.ref}`;
      // eslint-disable-next-line local/no-github-literal -- GHB-04: list and info show GitHub sources in github.com terms
      return `https://github.com/${source.owner}/${source.repo}${refSuffix}`;
    }

    case "url": {
      const refSuffix = source.ref === undefined ? "" : `#${source.ref}`;
      return `${source.url}${refSuffix}`;
    }

    case "git-subdir": {
      const refSuffix = source.ref === undefined ? "" : `#${source.ref}`;
      return `${source.url}${refSuffix}/${source.path}`;
    }

    case "npm": {
      const versionSuffix = source.version === undefined ? "" : `@${source.version}`;
      return `npm:${source.package}${versionSuffix}`;
    }

    case "hosted":
      return source.url;

    case "unknown":
      return source.raw;
  }
}
