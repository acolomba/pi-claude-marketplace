/**
 * @fileoverview The brace tokens that stand for run-specific values in scenarios.
 *
 * A scenario cannot know where the sandbox lives, where the git host listens,
 * or when it runs, so it writes those values as tokens. The sandbox HOME,
 * project, and Pi agent directory do not nest, so the order in which their
 * tokens are replaced does not matter. A typed command has
 * each token expanded to its value, and a result value is projected back to
 * the token by exact substring, so only that exact value reads as the token
 * (D-03). `{claude code release}` stands for the release the extension follows.
 * `{scenario time}` stands for any timestamp inside the scenario's window,
 * from the world's construction to the check (D-05). A revision token such as
 * `{ghp revision 1}` stands for the first 12 hex digits of the commit of a
 * revision a scenario published to a git plugin repository, the version Claude
 * Code records for a git plugin that declares none, and a commit token such as
 * `{ghp commit 1}` for that revision's full 40-hex commit; commit dates change
 * every run, so the sha does too. A release tag that a scenario put on a git
 * marketplace's commit has the same two tokens, with the tag in place of the
 * revision's number: `{tools revision formatter--v1.0.0}` and
 * `{tools commit formatter--v1.0.0}`. A commit starts with its revision's
 * digits, so a result is projected through the commit tokens first. An error
 * token such as `{mcp-adapter.json read error}` stands for the message this
 * Node gives a file call that a step set up to fail, which differs between Node
 * majors; the step reads it back by making the same call.
 * `{dropped connection error}` is an error token of the same kind: the words
 * this machine's git prints for a connection the git host dropped, which
 * depend on the libcurl and TLS library git links. An error token also
 * stands for its message with each quoted path cut to its last segment, which
 * is how import and apply show a redacted cause. Only
 * `{read-only skill directory removal error}` also stands for its message with
 * each quoted path replaced by any path that ends in that segment, because
 * install shows that cause at a path where the step cannot make its call
 * (D-PL6-16). Only `{installation record save error}` and
 * `{mcp-adapter.json write error}` also stand for their message with any
 * number on the quoted temporary file, because write-file-atomic numbers that
 * file differently on every run. A message can
 * hold a sandbox path, so a result is projected through the error tokens
 * before any other. `{git output}` stands for the whole of git's own output in
 * a cause chain entry, `git printed: {git output}`, because git words its
 * messages differently from release to release, so a scenario states that
 * the extension showed git's output, not what git said (D-SG-31). An output
 * that still holds an absolute path stays as written, so a missed redaction
 * fails the pin (D-SG-35).
 */

import path from "node:path";

import { CLAUDE_CODE_VERSION } from "../../extensions/pi-claude-marketplace/domain/claude-code-version.ts";
import { STATE_SCHEMA_VERSION } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";

/** The values the tokens stand for in one scenario. */
export interface RunTokens {
  /** The realpath of the sandbox HOME, which `{home}` stands for. */
  readonly home: string;
  /** The sandbox project, Pi's working directory, which `{project dir}` stands for. */
  readonly projectDir: string;
  /** The sandbox Pi agent directory, which `{agent dir}` stands for. */
  readonly agentDir: string;
  /** The `127.0.0.1:<port>` address of the run's git host, which `{git host}` stands for. */
  readonly gitHost: string;
  /** When the scenario started, in milliseconds since the epoch. */
  readonly scenarioStartedAt: number;
  /**
   * The version each revision token, such as `{ghp revision 1}` or
   * `{tools revision formatter--v1.0.0}`, stands for.
   */
  readonly revisions: ReadonlyMap<string, string>;
  /**
   * The full commit each commit token, such as `{ghp commit 1}` or
   * `{tools commit formatter--v1.0.0}`, stands for.
   */
  readonly commits: ReadonlyMap<string, string>;
  /** The error message each error token, such as `{mcp-adapter.json read error}`, stands for. */
  readonly errors: ReadonlyMap<string, string>;
}

const HOME_TOKEN = "{home}";
const PROJECT_DIR_TOKEN = "{project dir}";
const AGENT_DIR_TOKEN = "{agent dir}";
const GIT_HOST_TOKEN = "{git host}";
const SCENARIO_TIME_TOKEN = "{scenario time}";
const CLAUDE_CODE_RELEASE = new RegExp(
  String.raw`\bClaude Code ${CLAUDE_CODE_VERSION.replaceAll(".", "\\.")}(?![\w+-]|\.\w)`,
  "gu",
);

const NEWER_SCHEMA_VERSION_TOKEN = "{newer schema version}";
// The generation after this build's, as a warning or refusal text names it.
const NEWER_SCHEMA_VERSION_TEXT = new RegExp(
  String.raw`\bschema version ${STATE_SCHEMA_VERSION + 1}(?!\d)`,
  "gu",
);
const UUID_TOKEN = "{uuid}";
// A lowercase RFC 4122 UUID, as a clone's staging folder is named.
const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gu;
const CLONE_KEY_TOKEN = "{clone key}";
// The staging folder of a plugin mirror, `mirror-<12 hex of the clone URL's hash>`.
const MIRROR_FOLDER_PATTERN = /\bmirror-[0-9a-f]{12}\b/gu;
const GIT_OUTPUT_TOKEN = "{git output}";
const GIT_PRINTED_PREFIX = "git printed: ";
// An absolute path that starts a word or a quoted string, as an unredacted
// path in git's output would (D-SG-35).
const ABSOLUTE_PATH_PATTERN = /(?:^|[\s'"(=])\/[\w.-]/u;

/**
 * The error token of a skill file that a read-only skill directory keeps from
 * being removed. It alone matches a quoted path by its last segment at any
 * path, because install shows the skills undo cause at the staged copy's
 * path, where the step cannot make its call (D-PL6-16).
 */
export const READ_ONLY_SKILL_REMOVAL_ERROR_TOKEN = "{read-only skill directory removal error}";

/**
 * The error token of a save of an installation record held read-only. It
 * alone matches its message with any number on the quoted temporary file,
 * because write-file-atomic numbers that file differently on every run.
 */
export const INSTALLATION_RECORD_SAVE_ERROR_TOKEN = "{installation record save error}";

/**
 * The error token of a write of a scope's `mcp-adapter.json` whose directory
 * is read-only. Like the installation record's, it matches its message with
 * any number on the quoted temporary file (D-PG10-25).
 */
export const MCP_ADAPTER_WRITE_ERROR_TOKEN = "{mcp-adapter.json write error}";

// Escapes `text` for a regular expression.
function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

// Pi stamps with `toISOString()` on the worker's clock, so a timestamp of
// this scenario is an exact ISO string inside the window, to the millisecond.
function isScenarioTime(value: string, startedAt: number): boolean {
  const at = Date.parse(value);
  return (
    !Number.isNaN(at) && new Date(at).toISOString() === value && at >= startedAt && at <= Date.now()
  );
}

/**
 * Returns `message` with each single-quoted path cut to its last segment, as
 * a redacted cause shows it.
 */
export function cutQuotedPaths(message: string): string {
  return message.replaceAll(
    /'([^']+)'/gu,
    (_quoted, quotedPath: string) => `'${path.basename(quotedPath)}'`,
  );
}

// Matches `message` with each quoted path cut to its last segment, or with
// that path replaced by any path that ends in the segment.
function anyQuotedPathPattern(message: string): RegExp {
  const pattern = cutQuotedPaths(message)
    .split(/'([^']+)'/u)
    .map((part, index) =>
      index % 2 === 0 ? escapeRegExp(part) : `'(?:[^']*/)?${escapeRegExp(part)}'`,
    )
    .join("");
  return new RegExp(pattern, "gu");
}

// Matches `message`, or `message` with each quoted path cut to its last
// segment, with any digits in place of the number that ends a quoted path.
function anyTemporaryNumberPattern(message: string): RegExp {
  const form = (text: string): string =>
    text
      .split(/(?<=\.)\d+(?=')/u)
      .map(escapeRegExp)
      .join("\\d+");
  return new RegExp(`${form(message)}|${form(cutQuotedPaths(message))}`, "gu");
}

// The second form of the error message `standsFor` that projects back to
// `token`, after the message itself.
function shorterErrorForm(token: string, standsFor: string): string | RegExp {
  switch (token) {
    case READ_ONLY_SKILL_REMOVAL_ERROR_TOKEN:
      return anyQuotedPathPattern(standsFor);
    case INSTALLATION_RECORD_SAVE_ERROR_TOKEN:
    case MCP_ADAPTER_WRITE_ERROR_TOKEN:
      return anyTemporaryNumberPattern(standsFor);
    default:
      return cutQuotedPaths(standsFor);
  }
}

/**
 * Replaces every `{home}`, `{project dir}`, and `{agent dir}` in `text` with
 * the sandbox directory it stands for, every `{git host}` with the git host's
 * address, every revision token with its version, and every commit token
 * with its commit.
 */
export function expandTokens(text: string, tokens: RunTokens): string {
  let expanded = text
    .replaceAll(HOME_TOKEN, tokens.home)
    .replaceAll(PROJECT_DIR_TOKEN, tokens.projectDir)
    .replaceAll(AGENT_DIR_TOKEN, tokens.agentDir)
    .replaceAll(GIT_HOST_TOKEN, tokens.gitHost);
  for (const [token, standsFor] of [...tokens.revisions, ...tokens.commits, ...tokens.errors]) {
    expanded = expanded.replaceAll(token, standsFor);
  }

  const unknown = /\{[a-z][a-z0-9 ._-]*\}/iu.exec(expanded)?.[0];
  if (unknown !== undefined) {
    throw new Error(`unknown run token: ${unknown}`);
  }

  return expanded;
}

/**
 * Returns the cause chain entry `entry` with git's own output read as
 * `{git output}` (D-SG-31). An output that holds an absolute path stays as it
 * is, so the scenario shows the path that the extension failed to redact
 * (D-SG-35). Any other entry stays as it is.
 */
function gitOutputToken(entry: string): string {
  if (!entry.startsWith(GIT_PRINTED_PREFIX)) {
    return entry;
  }

  const output = entry.slice(GIT_PRINTED_PREFIX.length);
  return ABSOLUTE_PATH_PATTERN.test(output) ? entry : `${GIT_PRINTED_PREFIX}${GIT_OUTPUT_TOKEN}`;
}

/**
 * Returns `text` with git's output at the end of each line read as
 * `{git output}`, for a notice that shows a cause chain on one line,
 * `... -> git printed: <output>` (D-SG-31). A line whose output holds an
 * absolute path stays as it is (D-SG-35).
 */
export function projectGitOutputLines(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      const at = line.indexOf(GIT_PRINTED_PREFIX);
      return at === -1 ? line : `${line.slice(0, at)}${gitOutputToken(line.slice(at))}`;
    })
    .join("\n");
}

/**
 * Projects the result value `value` of the field `key` back to tokens. A
 * `lastUpdatedAt` inside the scenario's window becomes `{scenario time}`. A
 * `found` that is the generation after this build's becomes
 * `{claude code release}` replaces the exact followed release after Claude Code.
 * `{newer schema version}`, the value the newer-schema step writes, which
 * moves whenever the generation is raised (GEN-02), and so does that
 * generation in the words `schema version <generation>` of any other value.
 * Otherwise a `causeChain` entry of git's output first reads that output as
 * `{git output}`. Then every occurrence of a recorded error message, then
 * of that message with its quoted paths cut, becomes its error token. For
 * `{read-only skill directory removal error}` alone, the cut paths can also
 * stand at any path that ends in the same segment (D-PL6-16), and for
 * `{installation record save error}` and `{mcp-adapter.json write error}`
 * alone, the temporary file's number can be any digits, in the message and in
 * its cut form. Then every
 * occurrence of a sandbox directory becomes its token, every
 * occurrence of the git host's address becomes `{git host}`, every
 * occurrence of a revision's commit becomes its commit token, and every
 * remaining occurrence of a revision's 12 digits becomes its revision token.
 * Last, in a `causeChain` entry every lowercase UUID becomes `{uuid}`, and the
 * key of every `mirror-<key>` folder becomes `{clone key}`: git's output can
 * name the staging folder of a clone, whose name is random, or of a plugin
 * mirror, whose key hashes a URL that holds the git host's port.
 */
export function projectTokens(key: string, value: string, tokens: RunTokens): string {
  if (key === "lastUpdatedAt" && isScenarioTime(value, tokens.scenarioStartedAt)) {
    return SCENARIO_TIME_TOKEN;
  }

  if (key === "found" && value === String(STATE_SCHEMA_VERSION + 1)) {
    return NEWER_SCHEMA_VERSION_TOKEN;
  }

  let projected = (key === "causeChain" ? gitOutputToken(value) : value).replaceAll(
    NEWER_SCHEMA_VERSION_TEXT,
    `schema version ${NEWER_SCHEMA_VERSION_TOKEN}`,
  );
  projected = projected.replaceAll(CLAUDE_CODE_RELEASE, "Claude Code {claude code release}");
  for (const [token, standsFor] of tokens.errors) {
    projected = projected
      .replaceAll(standsFor, token)
      .replaceAll(shorterErrorForm(token, standsFor), token);
  }

  projected = projected
    .replaceAll(tokens.home, HOME_TOKEN)
    .replaceAll(tokens.projectDir, PROJECT_DIR_TOKEN)
    .replaceAll(tokens.agentDir, AGENT_DIR_TOKEN)
    .replaceAll(tokens.gitHost, GIT_HOST_TOKEN);
  for (const [token, standsFor] of [...tokens.commits, ...tokens.revisions]) {
    projected = projected.replaceAll(standsFor, token);
  }

  return key === "causeChain"
    ? projected
        .replaceAll(UUID_PATTERN, UUID_TOKEN)
        .replaceAll(MIRROR_FOLDER_PATTERN, `mirror-${CLONE_KEY_TOKEN}`)
    : projected;
}
