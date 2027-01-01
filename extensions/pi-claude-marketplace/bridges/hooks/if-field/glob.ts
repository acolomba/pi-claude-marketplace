// bridges/hooks/if-field/glob.ts
//
// MATCH-03 hand-authored glob engine for the `if` field permission-rule
// matcher. Pure data, no I/O. Compiles upstream Claude permission-rule
// glob patterns into a discriminated `CompiledBashGlob` /
// `CompiledPowerShellGlob` / `CompiledPathGlob` shape; the runtime
// `test()` / `testAbsolute()` methods match token by token with no regex
// compilation of user input.
//
// D-61-01: zero new runtime deps. The surface required by Claude's
// permission-rule grammar is small. A command rule has one sign, `*`. A path
// rule follows the gitignore patterns of Claude Code (D-CPL4-09): `*`, `?`,
// `[...]`, and `**` as a whole folder name, and a pattern that names a folder
// holds for every file below it. The start of a path pattern says where it is
// anchored: `//abs`, `~/home`, `/project-root`, or a pattern with a `/`, which
// stands at the working directory. A pattern that is one name, such as `.env`,
// matches at any depth. Hand-authoring keeps every truth-table row pinned
// directly against the implementation; pulling in `picomatch` / `minimatch`
// would compile to `RegExp` internally and bring in a surface materially
// larger than the grammar requires.
//
// NFR-7: the `GlobToken`, `PathToken`, and `PathAnchor` unions are
// discriminated by `kind`. `stepPathToken` handles every `PathToken` arm and
// carries no default, so a new arm without handling red-fails
// `npm run typecheck` and `npm run lint`.
//
// Pure-and-total contract: `compileBashGlob` and `compilePathGlob` MUST
// never throw. Malformed input compiles to literal tokens or to a `never`
// token. The `if`-layer is best-effort per
// upstream's "use the permission system rather than a hook to enforce a
// hard allow or deny" caveat (D-61-02); throwing here would create a
// portability regression because plugins that install in upstream Claude
// Code would not install in Pi-Claude.
//
// DoS mitigation: zero alternation and zero quantifier-nesting. `*` stays
// inside one segment of a path (it cannot consume `/`), but consumes across
// `/` in a command (CR-01) because Bash subcommands carry path arguments
// (`rm /tmp/foo`, `cat /etc/passwd`). The match keeps the set of text
// positions that each token reaches, so every pattern matches in
// `O(pattern.length * text.length)` time, with no recursion, whatever
// its number of stars and globstars.
//
// Anchor resolution context: callers pass `{ homedir, cwd, projectRoot }`.
// On Pi the `ExtensionContext` from `@earendil-works/pi-coding-agent` does
// not currently expose a `projectRoot`; the consumer (`compileIfPredicate`)
// passes `ctx.cwd` as the `projectRoot` fallback.

import path from "node:path";

// ──────────────────────────────────────────────────────────────────────────
// Token + anchor discriminated unions
// ──────────────────────────────────────────────────────────────────────────

/**
 * One glyph in a compiled command glob. `literal` is a verbatim run, `slash`
 * is a `/`, and `star` and `globstar` each match any run of characters.
 */
export type GlobToken =
  | { readonly kind: "literal"; readonly text: string }
  | { readonly kind: "star" }
  | { readonly kind: "globstar" }
  | { readonly kind: "slash" };

/**
 * One glyph in a compiled path pattern (D-CPL4-09), in lower case. `literal`
 * is a verbatim run, and `slash` is a `/`. `star` matches any run of
 * characters inside one segment, and `one` a single character that `ranges`
 * holds, or that it does not hold when `negated` is set; neither takes a `/`.
 * `folders` matches zero or more whole folders, each with its `/`, and `rest`
 * everything up to the end of the path. `never` matches nothing.
 */
export type PathToken =
  | { readonly kind: "literal"; readonly text: string }
  | { readonly kind: "star" }
  | { readonly kind: "one"; readonly negated: boolean; readonly ranges: readonly CharacterRange[] }
  | { readonly kind: "slash" }
  | { readonly kind: "folders" }
  | { readonly kind: "rest" }
  | { readonly kind: "never" };

/** The characters from `from` to `to`, both included. */
export interface CharacterRange {
  readonly from: string;
  readonly to: string;
}

/**
 * Who asks a path rule (D-CPL4-09): a hook's `if`, or a limit of
 * `disallowed-tools`, where Claude Code reads `dir/**` as a folder `dir` at
 * any depth.
 */
export type PathRuleMode = "if" | "deny";

/**
 * Resolved anchor classification for `CompiledPathGlob`. Decided at parse
 * time from the leading characters of the raw pattern; the `absoluteBase`
 * on the compiled glob is normalized against the corresponding
 * `homedir` / `projectRoot` / `cwd`.
 */
export type PathAnchor =
  | { readonly kind: "filesystem-root" }
  | { readonly kind: "home" }
  | { readonly kind: "project-root" }
  | { readonly kind: "cwd" }
  | { readonly kind: "gitignore-bare" };

/**
 * Context object consumed by `compilePathGlob`. Pure data; the engine
 * never reads the filesystem. The consumer (the parse-time compile path
 * for `if` predicates) supplies the resolved values once per
 * `parseHooksConfig` invocation.
 */
export interface PathAnchorContext {
  readonly homedir: string;
  readonly cwd: string;
  readonly projectRoot: string;
}

// ──────────────────────────────────────────────────────────────────────────
// Compiled-glob interfaces
// ──────────────────────────────────────────────────────────────────────────

/**
 * Bash-command glob: linear token list, no anchor resolution. The two
 * flags drive Bash-specific behavior at dispatch time:
 *
 *   - `trailingWordBoundary` -- `Bash(ls *)` requires a space after `ls`
 *     (excludes `lsof`); `Bash(ls*)` matches both.
 *   - `isCommandNameOnly`    -- `Bash(git *)` is more permissive than
 *     `Bash(git push *)`; the specificity-override rule on
 *     `bashSubcommandFires` reads this flag (D-61-04).
 */
export interface CompiledBashGlob {
  readonly raw: string;
  readonly tokens: readonly GlobToken[];
  readonly trailingWordBoundary: boolean;
  readonly isCommandNameOnly: boolean;
  test(subcommand: string): boolean;
}

/**
 * PowerShell-command glob (HKPS-01). Carries the same members as
 * `CompiledBashGlob`; only the compile-time folding differs. Upstream
 * documents PowerShell rule matching as case-insensitive, so
 * `compilePowerShellGlob` lower-cases both the pattern it tokenizes and
 * the subcommand `test()` receives, while `raw` keeps the caller's
 * unfolded string.
 */
export interface CompiledPowerShellGlob {
  readonly raw: string;
  readonly tokens: readonly GlobToken[];
  readonly trailingWordBoundary: boolean;
  readonly isCommandNameOnly: boolean;
  test(subcommand: string): boolean;
}

/**
 * Path-tool glob: anchored to a normalized absolute base resolved at
 * parse time. `testAbsolute` checks an absolute event path against the
 * resolved anchor + the token list, and ignores letter case.
 *
 * `gitignore-bare` anchor: a pattern that is one name, such as `.env`,
 * `./.env`, or `src/`, matches at any directory depth below `cwd`. Its token
 * list starts with a `folders` token.
 */
export interface CompiledPathGlob {
  readonly raw: string;
  readonly anchor: PathAnchor;
  readonly absoluteBase: string;
  readonly tokens: readonly PathToken[];
  testAbsolute(absPath: string): boolean;
}

// ──────────────────────────────────────────────────────────────────────────
// Command tokenizer
// ──────────────────────────────────────────────────────────────────────────

/**
 * Linear-scan tokenizer. Emits exactly one `GlobToken` per metacharacter
 * occurrence and one `literal` per maximal non-metacharacter run. No
 * lookahead beyond the next char (for the `**` two-char metacharacter).
 *
 * Pure-and-total: every input string produces a finite token list. Empty
 * input yields an empty list.
 */
function tokenize(pattern: string): GlobToken[] {
  const out: GlobToken[] = [];
  let i = 0;
  while (i < pattern.length) {
    const c = pattern[i];
    if (c === "/") {
      out.push({ kind: "slash" });
      i++;
      continue;
    }

    if (c === "*" && pattern[i + 1] === "*") {
      out.push({ kind: "globstar" });
      i += 2;
      continue;
    }

    if (c === "*") {
      out.push({ kind: "star" });
      i++;
      continue;
    }

    let j = i;
    while (j < pattern.length && pattern[j] !== "*" && pattern[j] !== "/") {
      j++;
    }

    out.push({ kind: "literal", text: pattern.slice(i, j) });
    i = j;
  }

  return out;
}

// ──────────────────────────────────────────────────────────────────────────
// Matcher (shared by command and path globs)
// ──────────────────────────────────────────────────────────────────────────

/**
 * The text positions that one token can reach from the positions in `from`,
 * the first of them at `first`.
 */
type Step<Token> = (token: Token, text: string, from: Uint8Array, first: number) => Uint8Array;

/**
 * The text positions that the whole token list reaches from the start of
 * `text`. The match keeps the set of reachable positions token by token, so
 * its cost is at most the pattern length times the text length, and it does
 * not recurse. A backtracking match costs exponential time on a rule such as
 * `Bash(x * * * * end)`.
 */
function reachedPositions<Token>(
  tokens: readonly Token[],
  text: string,
  step: Step<Token>,
): Uint8Array {
  let reach: Uint8Array = new Uint8Array(text.length + 1);
  reach[0] = 1;
  for (let ti = 0; ti < tokens.length; ti++) {
    const token = tokens.at(ti);
    const first = reach.indexOf(1);
    if (token === undefined || first < 0) {
      return new Uint8Array(text.length + 1);
    }

    reach = step(token, text, reach, first);
  }

  return reach;
}

/** The positions after `fixed`, wherever it stands at a position of `from`. */
function stepText(fixed: string, text: string, from: Uint8Array, first: number): Uint8Array {
  const next = new Uint8Array(text.length + 1);
  for (let at = text.indexOf(fixed, first); at >= 0; at = text.indexOf(fixed, at + 1)) {
    if (from[at] === 1) {
      next[at + fixed.length] = 1;
    }
  }

  return next;
}

/** The first position of `from` and every later one. */
function stepAnything(text: string, first: number): Uint8Array {
  return new Uint8Array(text.length + 1).fill(1, first);
}

// ──────────────────────────────────────────────────────────────────────────
// Command-glob compile + match (shared by the Bash and PowerShell rules)
// ──────────────────────────────────────────────────────────────────────────

/**
 * One token of a command glob. Each star consumes any run of characters, `/`
 * included (CR-01), so that `Bash(rm *)` matches `rm -rf /tmp/foo`.
 */
function stepCommandToken(
  token: GlobToken,
  text: string,
  from: Uint8Array,
  first: number,
): Uint8Array {
  if (token.kind === "globstar" || token.kind === "star") {
    return stepAnything(text, first);
  }

  return stepText(token.kind === "slash" ? "/" : token.text, text, from, first);
}

function matchCommandTokens(tokens: readonly GlobToken[], text: string): boolean {
  return reachedPositions(tokens, text, stepCommandToken)[text.length] === 1;
}

/** Matches a search pattern as text, without the shell's word boundaries or colon shorthand. */
export function compileSearchGlob(raw: string): (pattern: string) => boolean {
  const tokens = tokenize(raw);
  return (pattern) => matchCommandTokens(tokens, pattern);
}

const BASH_COMMAND_NAME_ONLY = /^[A-Za-z0-9_./-]+(\s+\*)?$/;

/**
 * PowerShell command-name-only regex (HKPS-01). Admits everything the Bash
 * sibling does plus `%` and `?`, the two single-character aliases in
 * upstream's canonicalization table (`% -> ForEach-Object`,
 * `? -> Where-Object`), so `PowerShell(% *)` is classified as
 * command-name-only the way `PowerShell(ForEach-Object *)` is.
 */
const POWERSHELL_COMMAND_NAME_ONLY = /^[A-Za-z0-9_./%?-]+(\s+\*)?$/;

/**
 * Apply the `:*` colon-sugar normalization rule ONLY when the pattern
 * trails with `:*` (mid-pattern `:` is a literal per D-61-04) and report
 * whether the normalized pattern ends in the trailing-space word boundary.
 */
function normalizeCommandPattern(raw: string): {
  readonly normalized: string;
  readonly trailingWordBoundary: boolean;
} {
  const normalized = raw.endsWith(":*") ? raw.slice(0, -2) + " *" : raw;
  return { normalized, trailingWordBoundary: normalized.endsWith(" *") };
}

/**
 * Match a compiled command glob against one subcommand. Callers fold case
 * before calling; this helper is language-agnostic.
 *
 * The glob anchors at the start of the subcommand, which is treated as a
 * single "segment" (no `/` boundary semantics) so the `star` token can
 * consume the entire tail (CR-01).
 *
 * Trailing-space word-boundary semantic (D-61-04): `Bash(<cmd> *)` matches
 * both `<cmd>` standalone AND `<cmd> <args>`. The literal-space token would
 * otherwise force a trailing space in the subcommand; the no-arg case is
 * recovered by matching `subcommand + " "` against the tokens. This
 * preserves the upstream invariant that `Bash(ls *)` excludes `lsof`
 * (because `lsof` does not start with `ls ` and never gets a
 * trailing-space appended that would change that) while admitting bare
 * `ls` and `timeout`-stripped `npm test`.
 */
function matchCommandGlob(
  tokens: readonly GlobToken[],
  subcommand: string,
  trailingWordBoundary: boolean,
): boolean {
  if (matchCommandTokens(tokens, subcommand)) {
    return true;
  }

  if (trailingWordBoundary && matchCommandTokens(tokens, subcommand + " ")) {
    return true;
  }

  return false;
}

/**
 * Compile a Bash-rule glob pattern. Pure-and-total: never throws. Detects
 * the trailing-space word-boundary and command-name-only flags on the
 * normalized pattern, then tokenizes via the standard linear-scan
 * algorithm.
 */
export function compileBashGlob(raw: string): CompiledBashGlob {
  const { normalized, trailingWordBoundary } = normalizeCommandPattern(raw);
  const isCommandNameOnly = BASH_COMMAND_NAME_ONLY.test(normalized);
  const tokens = tokenize(normalized);
  return {
    raw,
    tokens,
    trailingWordBoundary,
    isCommandNameOnly,
    test(subcommand: string): boolean {
      return matchCommandGlob(tokens, subcommand, trailingWordBoundary);
    },
  };
}

/**
 * Compile a PowerShell-rule glob pattern (HKPS-01). Pure-and-total: never
 * throws. Shares the Bash normalization and matching rules and adds the
 * case fold upstream documents -- "Matching is case-insensitive"
 * (`code.claude.com/docs/en/permissions`): the normalized pattern is
 * lower-cased before tokenizing and `test()` lower-cases the subcommand,
 * so the two sides meet in one case regardless of how either was written.
 * `raw` keeps the caller's unfolded string.
 *
 * The head-token alias canonicalization upstream applies is NOT done here
 * -- `compilePowerShellRule` in `./powershell.ts` owns the alias table and
 * canonicalizes the pattern head before calling this compiler, so this
 * file stays a language-agnostic matching engine.
 */
export function compilePowerShellGlob(raw: string): CompiledPowerShellGlob {
  const { normalized, trailingWordBoundary } = normalizeCommandPattern(raw);
  const isCommandNameOnly = POWERSHELL_COMMAND_NAME_ONLY.test(normalized);
  const tokens = tokenize(normalized.toLowerCase());
  return {
    raw,
    tokens,
    trailingWordBoundary,
    isCommandNameOnly,
    test(subcommand: string): boolean {
      return matchCommandGlob(tokens, subcommand.toLowerCase(), trailingWordBoundary);
    },
  };
}

// ──────────────────────────────────────────────────────────────────────────
// Path tokenizer (D-CPL4-09)
// ──────────────────────────────────────────────────────────────────────────

const GLOBSTAR = "**";

/** A segment of three or more stars matches nothing in Claude Code. */
const STARS_WITHOUT_MEANING = /^\*{3,}$/;

/** What `?` accepts: every character that is not in an empty set. */
const ANY_CHARACTER: PathToken = { kind: "one", negated: true, ranges: [] };

/** One character of a pattern, read with its escape, and the position after it. */
interface Member {
  readonly character: string;
  readonly end: number;
}

// A backslash makes the next character plain. At the end it is a plain letter.
function memberAt(segment: string, at: number): Member {
  return segment.charAt(at) === "\\" && at + 1 < segment.length
    ? { character: segment.charAt(at + 1), end: at + 2 }
    : { character: segment.charAt(at), end: at + 1 };
}

/**
 * The set that the `[` at `open` starts, and the position after its `]`, or
 * `undefined` when nothing closes it. A `]` in the first place is a member.
 */
function characterSetAt(
  segment: string,
  open: number,
): { readonly token: PathToken; readonly end: number } | undefined {
  const negated = segment.charAt(open + 1) === "!" || segment.charAt(open + 1) === "^";
  const start = negated ? open + 2 : open + 1;
  const ranges: CharacterRange[] = [];
  let at = start;
  while (at < segment.length) {
    if (segment.charAt(at) === "]" && at > start) {
      return { token: { kind: "one", negated, ranges }, end: at + 1 };
    }

    const from = memberAt(segment, at);
    const endsRange = segment.charAt(from.end) === "-" && segment.charAt(from.end + 1) !== "]";
    const to = endsRange ? memberAt(segment, from.end + 1) : from;
    ranges.push({ from: from.character, to: to.character });
    at = to.end;
  }

  return undefined;
}

// The position after the run of stars at `at`.
function afterStars(segment: string, at: number): number {
  let end = at;
  while (segment.charAt(end) === "*") {
    end++;
  }

  return end;
}

/**
 * The tokens of one name between two `/`. A run of stars is one `star`, and a
 * `[` that nothing closes is a plain letter. When one `[` is not closed, no
 * later one is, so the set is looked for no more and the read stays linear.
 */
function tokenizeName(segment: string): PathToken[] {
  const out: PathToken[] = [];
  let plain = "";
  let setsClose = true;
  let at = 0;
  function push(token: PathToken, end: number): void {
    if (plain !== "") {
      out.push({ kind: "literal", text: plain });
      plain = "";
    }

    out.push(token);
    at = end;
  }

  while (at < segment.length) {
    const sign = segment.charAt(at);
    const set = sign === "[" && setsClose ? characterSetAt(segment, at) : undefined;
    if (set !== undefined) {
      push(set.token, set.end);
    } else if (sign === "*") {
      push({ kind: "star" }, afterStars(segment, at));
    } else if (sign === "?") {
      push(ANY_CHARACTER, at + 1);
    } else {
      setsClose &&= sign !== "[";
      const member = memberAt(segment, at);
      plain += member.character;
      at = member.end;
    }
  }

  return plain === "" ? out : [...out, { kind: "literal", text: plain }];
}

/**
 * The tokens of a pattern's names. `**` as a whole name stands for zero or
 * more folders, and alone for every path. Claude Code takes a `/**` off the
 * end of a rule before it matches, so `dir/**` names the folder `dir`, and
 * with it every file below.
 */
function tokenizePath(names: readonly string[]): PathToken[] {
  const segments = names.length > 1 && names.at(-1) === GLOBSTAR ? names.slice(0, -1) : names;
  return segments.flatMap((segment, index): PathToken[] => {
    const last = index === segments.length - 1;
    if (segment === GLOBSTAR) {
      return [{ kind: last ? "rest" : "folders" }];
    }

    const name: PathToken[] = STARS_WITHOUT_MEANING.test(segment)
      ? [{ kind: "never" }]
      : tokenizeName(segment);
    return last ? name : [...name, { kind: "slash" }];
  });
}

// ──────────────────────────────────────────────────────────────────────────
// Path glob compile + match
// ──────────────────────────────────────────────────────────────────────────

interface AnchoredPattern {
  readonly anchor: PathAnchor;
  readonly absoluteBase: string;
  readonly tokens: readonly PathToken[];
}

// The names of a pattern: an empty one, as in `src//a.ts`, does not count.
function namesOf(pattern: string): string[] {
  return pattern.split("/").filter((name) => name !== "");
}

// Claude Code drops the spaces at the end of a pattern, but not an escaped one.
function withoutEndSpaces(raw: string): string {
  let end = raw.length;
  while (raw.charAt(end - 1) === " " && raw.charAt(end - 2) !== "\\") {
    end--;
  }

  return raw.slice(0, end);
}

/**
 * Decide the anchor, the absolute base, and the tokens of a pattern below it.
 * Pure-and-total. The precedence:
 *
 *   1. `//<rest>`      -> filesystem-root (absoluteBase = "")
 *   2. `~/<rest>`      -> home            (absoluteBase = homedir)
 *   3. `/<rest>`       -> project-root    (absoluteBase = projectRoot)
 *   4. one name        -> gitignore-bare  (absoluteBase = cwd, any depth)
 *   5. more names      -> cwd             (absoluteBase = cwd)
 *
 * A leading `./` counts for nothing in the last three. `<name>/**` stands at
 * any depth too as a limit, and in both modes when the name starts with `**`. A
 * pattern that starts with `!` or `#` matches nothing, as in Claude Code.
 */
function resolveAnchor(
  pattern: string,
  ctx: PathAnchorContext,
  mode: PathRuleMode,
): AnchoredPattern {
  if (pattern.startsWith("//")) {
    return {
      anchor: { kind: "filesystem-root" },
      absoluteBase: "",
      tokens: tokenizePath(namesOf(pattern)),
    };
  }

  if (pattern.startsWith("~/")) {
    return {
      anchor: { kind: "home" },
      absoluteBase: ctx.homedir,
      tokens: tokenizePath(namesOf(pattern.slice(2))),
    };
  }

  const relative = pattern.startsWith("./") ? pattern.slice(2) : pattern;
  const names = namesOf(relative);
  if (relative.startsWith("/")) {
    return {
      anchor: { kind: "project-root" },
      absoluteBase: ctx.projectRoot,
      tokens: tokenizePath(names),
    };
  }

  const tokens: PathToken[] =
    relative.startsWith("!") || relative.startsWith("#")
      ? [{ kind: "never" }]
      : tokenizePath(names);
  const [first = ""] = names;
  const anyDepth =
    names.length === 1 ||
    (names.length === 2 &&
      names[1] === GLOBSTAR &&
      (mode === "deny" || first.startsWith(GLOBSTAR)));
  return anyDepth
    ? {
        anchor: { kind: "gitignore-bare" },
        absoluteBase: ctx.cwd,
        tokens: [{ kind: "folders" }, ...tokens],
      }
    : { anchor: { kind: "cwd" }, absoluteBase: ctx.cwd, tokens };
}

/** A `star` inside one segment: every later position up to and including the next `/`. */
function stepSegmentStar(text: string, from: Uint8Array, first: number): Uint8Array {
  const next = new Uint8Array(text.length + 1);
  let open = 0;
  for (let xi = first; xi <= text.length; xi++) {
    if (from[xi] === 1) {
      open = 1;
    }

    next[xi] = open;
    if (text[xi] === "/") {
      open = 0;
    }
  }

  return next;
}

/** One character of a `one` token, from each position of `from`. */
function stepOne(
  token: Extract<PathToken, { readonly kind: "one" }>,
  text: string,
  from: Uint8Array,
  first: number,
): Uint8Array {
  const next = new Uint8Array(text.length + 1);
  for (let xi = first; xi < text.length; xi++) {
    const character = text.charAt(xi);
    if (from[xi] === 1 && character !== "/") {
      const held = token.ranges.some(({ from: low, to: high }) => {
        return character >= low && character <= high;
      });
      next[xi + 1] = held === token.negated ? 0 : 1;
    }
  }

  return next;
}

/** Zero folders, or every later start of a name: `from` holds only such starts. */
function stepFolders(text: string, from: Uint8Array, first: number): Uint8Array {
  const next = from.slice();
  for (let at = text.indexOf("/", first); at >= 0; at = text.indexOf("/", at + 1)) {
    next[at + 1] = 1;
  }

  return next;
}

function stepPathToken(
  token: PathToken,
  text: string,
  from: Uint8Array,
  first: number,
): Uint8Array {
  switch (token.kind) {
    case "literal":
      return stepText(token.text, text, from, first);
    case "slash":
      return stepText("/", text, from, first);
    case "star":
      return stepSegmentStar(text, from, first);
    case "one":
      return stepOne(token, text, from, first);
    case "folders":
      return stepFolders(text, from, first);
    case "rest":
      return stepAnything(text, first);
    case "never":
      return new Uint8Array(text.length + 1);
  }
}

/**
 * Whether the pattern names the path or a folder that holds it: the match
 * ends at the end of the text or before a `/` in it.
 */
function namesPath(tokens: readonly PathToken[], text: string): boolean {
  const reach = reachedPositions(tokens, text, stepPathToken);
  for (let at = text.indexOf("/"); at >= 0; at = text.indexOf("/", at + 1)) {
    if (reach[at] === 1) {
      return true;
    }
  }

  return reach[text.length] === 1;
}

/**
 * Strip the `absoluteBase` prefix from `absPath` and return the tail
 * (with one leading separator consumed). Returns `null` when the base
 * is not a containment-prefix of the absolute path.
 */
function stripBase(absoluteBase: string, absPath: string): string | null {
  if (!absPath.startsWith(absoluteBase)) {
    return null;
  }

  const tail = absPath.slice(absoluteBase.length);
  if (tail.startsWith("/")) {
    return tail.slice(1);
  }

  if (tail.length === 0) {
    return "";
  }

  return null;
}

/**
 * An absolute path below the root of the filesystem, as Claude Code writes it
 * for a `//` rule: `c:/a` is `c/a`, because the drive of a Windows path counts
 * as a folder, and a network path starts with the name of its server.
 */
function belowFilesystemRoot(absPath: string): string {
  return absPath.replace(/^([a-z]):/u, "$1").replace(/^\/+/u, "");
}

// A path of the platform of `pathApi` with `/` separators, as a glob reads it.
function slashed(p: string, pathApi: typeof path): string {
  return p.split(pathApi.sep).join("/");
}

// The folder that a pattern is anchored at, with no `/` at its end, so that
// the root of a filesystem holds every path below it.
function normalizedBase(absoluteBase: string, pathApi: typeof path): string {
  if (absoluteBase === "") {
    return "";
  }

  const base = slashed(pathApi.normalize(absoluteBase), pathApi);
  return base.endsWith("/") ? base.slice(0, -1) : base;
}

/**
 * Compile a path-tool glob pattern (D-CPL4-09). Pure-and-total: never throws.
 *
 * Resolves the anchor at parse time against the supplied `PathAnchorContext`
 * so the dispatch hot path performs only string-prefix + token matching.
 * `mode` decides only where a pattern of the form `<name>/**` starts. An empty
 * pattern matches every path. The base and each path are read with `/`
 * separators, so a rule matches a Windows path too, and in lower case.
 */
export function compilePathGlob(
  raw: string,
  ctx: PathAnchorContext,
  mode: PathRuleMode,
  pathApi: typeof path = path,
): CompiledPathGlob {
  const pattern = withoutEndSpaces(raw);
  const { anchor, absoluteBase, tokens } = resolveAnchor(pattern.toLowerCase(), ctx, mode);
  const base = normalizedBase(absoluteBase, pathApi);
  const foldedBase = base.toLowerCase();
  return {
    raw,
    anchor,
    absoluteBase: base,
    tokens,
    testAbsolute(absPath: string): boolean {
      if (pattern === "") {
        return true;
      }

      const file = slashed(absPath, pathApi).toLowerCase();
      const tail =
        anchor.kind === "filesystem-root" ? belowFilesystemRoot(file) : stripBase(foldedBase, file);
      return tail !== null && namesPath(tokens, tail);
    },
  };
}
