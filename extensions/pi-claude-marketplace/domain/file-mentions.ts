// domain/file-mentions.ts
//
// PG-SKILL-01: the file mentions of a skill or command body, and the text an
// attached file becomes (D-PG11-02 to D-PG11-06). This module reads no file:
// the invocation orchestrator holds the reader and passes the bytes in
// (D-PG11-08).
//
// The mention syntax follows Claude Code (`z_s`, `R3n`, `DNt`, `sls`).
// These rules differ from Claude Code:
// - D-PG11-02: the caller passes the body before arguments are substituted and
//   before `!` commands run, so a placeholder such as `$1` stays literal text
//   and no argument or command output names a file. A `!` command's own text
//   is not read either, because Claude Code replaces it with its output before
//   the scan. Claude Code scans the rendered text.
// - D-PO2-04: an option value of the user can name a file, as in Claude Code.
//   The values go into the body after its `!` commands are out, so a command
//   that a value holds is plain text here.
// - Mentions come in the order they first appear in the body. Claude Code
//   lists quoted mentions before unquoted ones.
// - D-PG11-05: an attached file is Pi's own file block appended to the body.
//   Claude Code sends a Read call and its result as separate messages.
//
// As in Claude Code, Markdown is not read: a mention inside fenced code or a
// code span is a mention (D-PG11-03).

import { stripBom } from "../shared/bom.ts";

import { withoutContextInjections } from "./context-injection.ts";

/** PG-SKILL-01: one file mention of a body. */
export interface FileMention {
  /** The mention as written, without `@` and quotes, after the tail cut. */
  readonly text: string;
  /** `text` without its line-range suffix. */
  readonly path: string;
  /** The lines that a `#L<start>` or `#L<start>-<end>` suffix selects, counted from 1. */
  readonly lines: { readonly start: number; readonly end: number } | undefined;
}

// The marks after which an `@` starts a mention: U+3002 ideographic full stop,
// U+3001 ideographic comma, U+FF1F fullwidth question mark, and U+FF01
// fullwidth exclamation mark.
const MENTION_MARKS = "\u3002\u3001\uFF1F\uFF01";

// Claude Code's quoted form: `@"..."` at the start of the text or after
// whitespace or a mark. Group 1 is the character before the `@`; group 2 is
// the value.
const QUOTED_MENTION = /(^|[\s\u3002\u3001\uFF1F\uFF01])@"([^"]+)"/g;

const TOKEN = /\S+/g;

// `DNt`: only these characters end an unquoted path.
const PATH_END = /\w/;

// Claude Code's line range, verbatim from `sls`.
const LINE_RANGE = /^([^#]+)(?:#L(\d+)(?:-(\d+))?)?(?:#[^#]*)?$/;

/** The number of entries to show for a directory, as in Pi's ls tool. */
export const MENTION_DIRECTORY_LIMIT = 500;

// D-PG11-06: Claude Code's `maxSizeBytes`, the largest file a mention
// attaches.
export const MENTION_FILE_BYTE_LIMIT = 262_144;

// D-PG11-06: Claude Code's Read limit; a longer text is cut with a note.
const MENTION_LINE_LIMIT = 2000;

// Keeps a leading byte-order mark, so that stripBom drops exactly one, as Pi's
// own file form does.
const UTF8 = new TextDecoder("utf-8", { ignoreBOM: true });

const AGENT_PREFIX = "agent-";

const AGENT_SUFFIX = " (agent)";

interface LocatedMention {
  readonly at: number;
  readonly text: string;
}

function quotedMentions(text: string): LocatedMention[] {
  return [...text.matchAll(QUOTED_MENTION)]
    .map((match) => ({ at: match.index + String(match[1]).length, text: String(match[2]) }))
    .filter((mention) => !mention.text.endsWith(AGENT_SUFFIX));
}

// `R3n`: the `@` starts the token or follows one of the marks.
function mentionStart(token: string): number {
  let at = token.indexOf("@");
  while (at > 0 && !MENTION_MARKS.includes(token.charAt(at - 1))) {
    at = token.indexOf("@", at + 1);
  }

  return at;
}

// `DNt`: cuts the characters after the last ASCII letter, digit, or `_`.
function cutTail(token: string, start: number): string {
  let end = token.length;
  while (end > start && !PATH_END.test(token.charAt(end - 1))) {
    end -= 1;
  }

  return token.slice(start, end);
}

// A text that starts with a double quote belongs to the quoted form.
function unquotedMentions(text: string): LocatedMention[] {
  const found: LocatedMention[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const at = mentionStart(match[0]);
    const mention = at === -1 ? "" : cutTail(match[0], at + 1);
    if (mention !== "" && !mention.startsWith('"')) {
      found.push({ at: match.index + at, text: mention });
    }
  }

  return found;
}

function toFileMention(text: string): FileMention {
  const range = LINE_RANGE.exec(text);
  if (range === null) {
    return { text, path: text, lines: undefined };
  }

  const start = range[2];
  return {
    text,
    path: String(range[1]),
    lines:
      start === undefined
        ? undefined
        : { start: Number.parseInt(start, 10), end: Number.parseInt(range[3] ?? start, 10) },
  };
}

/**
 * PG-SKILL-01: the file mentions of `body` outside its `!` commands, each
 * mention text once, in the order of first appearance. `fill` puts the option
 * values into the body without its commands, before the scan (D-PO2-04). An
 * `@agent-` mention and a quoted value that ends ` (agent)` name agents, not
 * files (D-PG11-04).
 */
export function findFileMentions(
  body: string,
  fill: (text: string) => string,
): readonly FileMention[] {
  const text = fill(withoutContextInjections(body));
  const byText = new Map<string, FileMention>();
  const located = [...quotedMentions(text), ...unquotedMentions(text)].sort(
    (left, right) => left.at - right.at,
  );
  for (const { text } of located) {
    if (!text.startsWith(AGENT_PREFIX) && !byText.has(text)) {
      byText.set(text, toFileMention(text));
    }
  }

  return [...byText.values()];
}

// The lines of a text; a final newline ends the last line and starts no new one.
function linesOf(content: string): string[] {
  const lines = content.split("\n");
  if (content.endsWith("\n")) {
    lines.pop();
  }

  return lines;
}

function fileBlock(absolutePath: string, content: string): string {
  return `<file name="${absolutePath}">\n${content}\n</file>`;
}

/** Lists the immediate children of a mentioned directory in a Pi file block. */
export function renderDirectoryBlock(absolutePath: string, names: readonly string[]): string {
  if (names.length === 0) {
    return fileBlock(absolutePath, "(empty directory)");
  }

  const listing = names
    .slice(0, MENTION_DIRECTORY_LIMIT)
    .sort((left, right) => left.toLowerCase().localeCompare(right.toLowerCase()))
    .join("\n");
  const note =
    names.length > MENTION_DIRECTORY_LIMIT
      ? `\n\n[${MENTION_DIRECTORY_LIMIT} entries limit reached]`
      : "";
  return fileBlock(absolutePath, listing + note);
}

// D-PG11-06: Claude Code's truncation note, with Pi's read tool.
function truncationNote(absolutePath: string): string {
  return (
    `Note: The file ${absolutePath} was too large and has been truncated to the first ` +
    `${MENTION_LINE_LIMIT} lines. No need to mention the truncation. Use the read tool to ` +
    "read more of the file if you need."
  );
}

/**
 * D-PG11-05, D-PG11-06: the file block for the bytes of a mentioned file, or
 * `undefined` for bytes over `MENTION_FILE_BYTE_LIMIT` or with a NUL byte. A
 * line range selects its lines first (D-PG11-04); a text of more than 2,000
 * lines is cut to its first 2,000, with a note after the block.
 */
export function renderMentionBlock(
  absolutePath: string,
  bytes: Uint8Array,
  mention: FileMention,
): string | undefined {
  if (bytes.length > MENTION_FILE_BYTE_LIMIT || bytes.includes(0)) {
    return undefined;
  }

  const content = stripBom(UTF8.decode(bytes));
  const range = mention.lines;
  const lines =
    range === undefined
      ? linesOf(content)
      : linesOf(content).slice(Math.max(range.start, 1) - 1, range.end);
  if (lines.length > MENTION_LINE_LIMIT) {
    const cut = lines.slice(0, MENTION_LINE_LIMIT).join("\n");
    return `${fileBlock(absolutePath, cut)}\n${truncationNote(absolutePath)}`;
  }

  return fileBlock(absolutePath, range === undefined ? content : lines.join("\n"));
}

/**
 * D-PG11-05: the rendered body with the file blocks after one blank line, or
 * the body itself when there is no block.
 */
export function appendFileBlocks(rendered: string, blocks: readonly string[]): string {
  return blocks.length === 0 ? rendered : `${rendered}\n\n${blocks.join("\n")}`;
}
