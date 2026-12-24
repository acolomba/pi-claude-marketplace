// shared/frontmatter-repair.ts
//
// D-PG7-03: the line-based frontmatter helpers that more than one bridge
// needs. They live here because fallow's zone boundaries forbid one bridge
// from importing another. The module imports nothing: `repairFrontmatter`
// gets Pi's YAML reader from its caller.

/**
 * Index of the closing fence as Pi's `parseFrontmatter` finds it
 * (`indexOf("\n---", 3)` in `dist/utils/frontmatter.js`): the first line after
 * the opening one that starts with `---` at column 0, or `lines.length`. An
 * indented `---` is block-scalar content to Pi, so no writer may stop there,
 * and a `----` line closes the block as it does for Pi.
 */
export function frontmatterBlockEnd(lines: readonly string[]): number {
  for (const [offset, line] of lines.slice(1).entries()) {
    if (line.startsWith("---")) {
      return offset + 1;
    }
  }

  return lines.length;
}

/** A column-0 explicit-key line, `? <key>`. */
const EXPLICIT_KEY = /^\?(\s|$)/;

/** The column-0 value line of an explicit key, `: <value>`. */
const EXPLICIT_VALUE = /^:(\s|$)/;

/**
 * Given a top-level key line at `keyIndex`, return the index of the LAST line
 * its value spans.
 *
 * A scalar value continues onto later lines for EVERY multi-line form -- block
 * (`>` / `|`, with or without a chomp or indent modifier), multi-line plain,
 * and multi-line single- or double-quoted -- and in all of them the
 * continuation lines are indented deeper than the column-0 key. So every
 * indented non-blank line up to `blockEnd` is absorbed, stopping at the first
 * line that returns to column 0: the next top-level key, or the closing fence.
 * An inline scalar has no continuation, so the following line is already at
 * column 0 and the key line itself is returned.
 *
 * CR-01 / WR-01: detecting the FULL node span for all multi-line forms, not
 * just block scalars, is what prevents orphaned continuation lines. Left
 * behind, they make gate-2 reject the staged bytes on the degrade path, and on
 * the rewrite path they fold into the parsed name and trip the SKILL-03 verify
 * (the `<gen> a b` corruption class).
 *
 * Trailing blank lines are NOT absorbed, so inter-key blank spacing survives
 * byte-for-byte. The one column-0 line a node absorbs is the `:` value line of
 * an explicit key (`? name` then `: x`).
 */
export function keyValueEnd(lines: readonly string[], keyIndex: number, blockEnd: number): number {
  let lastReplaced = keyIndex;
  let awaitingValue = false;
  for (const [offset, line] of lines.slice(keyIndex, blockEnd).entries()) {
    if (offset === 0) {
      // IN-01: an explicit key (`? name`) takes its value from the next column-0
      // `:` line, so that line belongs to the same node.
      awaitingValue = EXPLICIT_KEY.test(line);
      continue;
    }

    if (line.trim() === "") {
      continue;
    }

    if (/^\s/.test(line) || (awaitingValue && EXPLICIT_VALUE.test(line))) {
      awaitingValue &&= !EXPLICIT_VALUE.test(line);
      lastReplaced = keyIndex + offset;
      continue;
    }

    break;
  }

  return lastReplaced;
}

/**
 * Emit `value` as a safe double-quoted single-line YAML scalar. Embedded
 * line breaks, a lone CR included because Pi reads it as one, collapse to
 * spaces, then `\` and `"` are escaped, so the emitted scalar cannot re-form a
 * new YAML key on a following line (the AG-8 provenance-injection class).
 * Backslashes are escaped BEFORE quotes so an author `"` is not
 * double-processed.
 */
export function emitSafeDoubleQuotedScalar(value: string): string {
  const oneLine = value.replaceAll(/\r\n?|\n/g, " ");
  const escaped = oneLine.replaceAll("\\", String.raw`\\`).replaceAll('"', String.raw`\"`);
  return `"${escaped}"`;
}

/**
 * The line `<key>: "<value>"` that `emitSafeDoubleQuotedScalar` wrote, with
 * `fill` applied to the value itself. The filled value is quoted again, so a
 * backslash, a quote mark, or a line break of a filled-in value is escaped.
 */
export function fillQuotedLine(line: string, fill: (text: string) => string): string {
  const quoteStart = line.indexOf(":") + 2;
  const value = line.slice(quoteStart + 1, -1).replaceAll(/\\(["\\])/g, "$1");
  return `${line.slice(0, quoteStart)}${emitSafeDoubleQuotedScalar(fill(value))}`;
}

/** An opening `---` fence anchored at the very start of the document. */
const OPENING_FENCE = /^---[ \t]*\r?\n/;

/** A column-0 key -- no whitespace, colon or `#` -- followed by a colon and a space or tab. */
const TOP_LEVEL_KEY = /^[^\s:#]+:[ \t]/;

/** The start of a block scalar header, whose value is on the lines after it. */
const BLOCK_SCALAR_OPENER = /^[|>]/;

/** The starts, besides a list or a mapping, that make YAML refuse a plain value. */
const REFUSED_OPENER = /^[*&!%@`]/;

/** The start of a value that YAML reads as a list or a mapping on one line. */
const FLOW_OPENER = /^[[{]/;

/** The start of a value that opens with a quote mark. */
const QUOTE_OPENER = /^["']/;

/** The characters for which Claude Code quotes a value that YAML refuses. */
const CLAUDE_QUOTED_CHARACTER = /[{}[\]*&#!|>%@`]|:\s/;

/** A line that YAML reads as nothing: blank, or only an indented comment. */
const EMPTY_LINE = /^\s*(?:#|$)/;

/** Whether `parse` refuses a block that holds only `node`, a key with its value. */
function refusedAlone(node: string, parse: (content: string) => unknown): boolean {
  try {
    parse(`---\n${node}\n---\n`);
    return false;
  } catch {
    return true;
  }
}

/**
 * D-PG7-02 / D-RG17-09: whether the repair quotes `value`, the one-line value
 * of `node`. A plain value is quoted for its colon or its start. A value that
 * opens a list or a mapping is quoted only when YAML refuses its node alone,
 * as `[file] [note]`, so a valid `[Read, Bash]` beside it stays a list. So is
 * a value that opens with a quote mark, as `"file" [note]`, when it also holds
 * a character for which Claude Code quotes a value. Without one, as in
 * `'one' two`, Claude Code leaves the block unreadable too.
 */
function needsQuotes(value: string, node: string, parse: (content: string) => unknown): boolean {
  if (value === "" || BLOCK_SCALAR_OPENER.test(value)) {
    return false;
  }

  if (FLOW_OPENER.test(value)) {
    return refusedAlone(node, parse);
  }

  return QUOTE_OPENER.test(value)
    ? CLAUDE_QUOTED_CHARACTER.test(value) && refusedAlone(node, parse)
    : value.includes(":") || REFUSED_OPENER.test(value);
}

/**
 * The first line of `nodeLines` with its value quoted, or `undefined` for a
 * node the repair leaves alone. Only blank and comment lines may follow the
 * first, because any other line belongs to the value. The key pattern admits no
 * colon, so the first `:` in an accepted line is always the key separator.
 */
function quotedLine(
  line: string,
  nodeLines: readonly string[],
  parse: (content: string) => unknown,
): string | undefined {
  if (!TOP_LEVEL_KEY.test(line) || !nodeLines.slice(1).every((next) => EMPTY_LINE.test(next))) {
    return undefined;
  }

  const separator = line.indexOf(":");
  const value = line.slice(separator + 1).trim();
  return needsQuotes(value, nodeLines.join("\n"), parse)
    ? `${line.slice(0, separator)}: ${emitSafeDoubleQuotedScalar(value)}`
    : undefined;
}

/**
 * The lines of `content` and the index of its closing fence, or `undefined`
 * when it has no opening fence at its start or no closing fence.
 */
function fencedBlock(
  content: string,
): { readonly lines: readonly string[]; readonly blockEnd: number } | undefined {
  if (!OPENING_FENCE.test(content)) {
    return undefined;
  }

  const lines = content.split("\n");
  const blockEnd = frontmatterBlockEnd(lines);
  return blockEnd === lines.length ? undefined : { lines, blockEnd };
}

/**
 * SKFM-01 / D-PG7-02: quote each one-line plain value that YAML refuses, such
 * as `description: Use this: when reviewing` or `tools: *`. Pi's YAML reader
 * refuses the whole block for one such value, and the author loses every key
 * in it.
 *
 * A line is repaired only when it sits inside the frontmatter block, starts at
 * column 0 with a whitespace-, colon- and `#`-free key followed by a colon and a
 * space or tab, has only blank and comment lines in the rest of its node
 * (`keyValueEnd`), and carries a value that `needsQuotes` accepts. Every other
 * form is copied byte-identically, because quoting it would change what the
 * document MEANS rather than what it parses as: a value in one pair of quote
 * marks needs no repair, `|` and `>` open a block scalar whose continuation
 * lines would be orphaned, and a multi-line plain scalar likewise spans lines a
 * single-line re-emit cannot see. Eligibility is decided per line, so an
 * excluded sibling never vetoes a repairable one.
 */
function quoteRefusedValues(content: string, parse: (content: string) => unknown): string {
  const block = fencedBlock(content);
  if (block === undefined) {
    return content;
  }

  const { lines, blockEnd } = block;

  const repaired = [...lines];
  let changed = false;
  for (const [offset, line] of lines.slice(1, blockEnd).entries()) {
    const index = offset + 1;
    const nodeLines = lines.slice(index, keyValueEnd(lines, index, blockEnd) + 1);
    const quoted = quotedLine(line, nodeLines, parse);
    if (quoted !== undefined) {
      repaired[index] = quoted;
      changed = true;
    }
  }

  return changed ? repaired.join("\n") : content;
}

/**
 * A column-0 key, then optional blanks, a colon, and whitespace or the line
 * end. The key is plain, with no whitespace, colon, or `#` and no quote mark
 * at its start, or it is double- or single-quoted with no escape inside. Any
 * whitespace matches after the colon, so the `\r` of a CRLF line does too.
 */
const TOP_LEVEL_KEY_NAME = /^("[^"\\]*"|'[^']*'|[^\s:#"'][^\s:#]*)[ \t]*:(?=\s|$)/;

/**
 * A line that continues a value: indented, a column-0 `- ` item of a compact
 * list, or the column-0 bracket that closes a list or a mapping.
 */
const OPEN_VALUE_LINE = /^(?:\s|[\]}]|-(?:\s|$))/;

/** A top-level line whose value starts with an anchor, as in `a: &x b`. */
const ANCHORED_VALUE = /^[^:]*:\s+&/;

/**
 * The key a top-level line writes, without its quote marks, and whether its
 * value is empty on the key line, which leaves room for a list whose items
 * start at column 0. Returns `undefined` for any other line.
 */
function topLevelKey(
  line: string,
): { readonly key: string; readonly openValue: boolean } | undefined {
  const match = TOP_LEVEL_KEY_NAME.exec(line);
  if (match === null) {
    return undefined;
  }

  const written = match[0].slice(0, -1).trimEnd();
  const value = line.slice(match[0].length).trim();
  return {
    key: /^["']/.test(written) ? written.slice(1, -1) : written,
    openValue: value === "" || value.startsWith("#"),
  };
}

/**
 * The index of the last line the value of the key at `start` spans. A key
 * with a value on its line spans what `keyValueEnd` finds. An empty-valued
 * key also spans the column-0 `- ` items that follow it, because YAML reads
 * them as its list (`tools:` then `- Read`). An open value is a list or
 * null, never a block scalar, so a column-0 comment line does not end it:
 * YAML reads the comment as nothing, and the list goes on after it.
 */
function duplicateKeySpanEnd(
  lines: readonly string[],
  start: number,
  blockEnd: number,
  openValue: boolean,
): number {
  if (!openValue) {
    return keyValueEnd(lines, start, blockEnd);
  }

  let end = start;
  for (const [offset, line] of lines.slice(start + 1, blockEnd).entries()) {
    if (line.trim() === "" || line.startsWith("#")) {
      continue;
    }

    if (!OPEN_VALUE_LINE.test(line)) {
      break;
    }

    end = start + 1 + offset;
  }

  return end;
}

/**
 * D-RG5-04 / D-RG17-09: the first and last line of the first top-level node of
 * `key` in the frontmatter block of `lines`, or `undefined` when no line of a
 * closed block writes the key as `topLevelKey` reads it. In a block that YAML
 * accepts, every indented line, `- ` item, and closing bracket after a key
 * belongs to its value, whatever blank or comment line stands between.
 */
export function topLevelNodeSpan(
  lines: readonly string[],
  key: string,
): { readonly start: number; readonly end: number } | undefined {
  const blockEnd = frontmatterBlockEnd(lines);
  if (lines[0]?.startsWith("---") !== true || blockEnd === lines.length) {
    return undefined;
  }

  const start = lines.findIndex(
    (line, index) => index > 0 && index < blockEnd && topLevelKey(line)?.key === key,
  );
  return start === -1
    ? undefined
    : { start, end: duplicateKeySpanEnd(lines, start, blockEnd, true) };
}

/**
 * D-RG6-03: `content` with `change` applied to each line of its body and of the
 * top-level nodes of `keys` in its frontmatter block. Every other line of the
 * block stays as it is, so a key in a form that `topLevelKey` does not read
 * keeps its value. So does a node whose value has an anchor on the key line,
 * because an alias can make it the value of another key. A lone CR ends a
 * line, as it does for Pi.
 */
export function mapBodyAndNodes(
  content: string,
  keys: ReadonlySet<string>,
  change: (line: string) => string,
): string {
  const lines = content.split(/(?<=\n|\r(?!\n))/);
  const closing = content.startsWith("---") ? frontmatterBlockEnd(lines) : lines.length;
  const bodyStart = closing === lines.length ? 0 : closing;
  let inNode = false;
  return lines
    .map((line, index) => {
      if (index >= bodyStart) {
        return change(line);
      }

      if (!OPEN_VALUE_LINE.test(line) && !line.startsWith("#")) {
        const key = topLevelKey(line)?.key;
        inNode = key !== undefined && keys.has(key) && !ANCHORED_VALUE.test(line);
      }

      return inNode ? change(line) : line;
    })
    .join("");
}

/**
 * D-PG7-19: keep only the last copy of a top-level key that a frontmatter
 * block writes more than once, as `Bun.YAML.parse` keeps the last value where
 * Pi's YAML reader refuses the whole block. `tools`, `"tools"`, `'tools'`,
 * and `tools :` are one key. Every line of an earlier copy, its continuation
 * lines and the column-0 items of its list included, becomes an empty line,
 * so the block keeps its line count and a later parse error names the
 * source's line. An explicit key (`? tools`), a quoted key with an escape,
 * and a key repeated inside a nested mapping are not matched. Content
 * without an opening and a closing fence, or with no repeated key, is
 * returned unchanged.
 */
function blankEarlierDuplicateKeys(content: string): string {
  const block = fencedBlock(content);
  if (block === undefined) {
    return content;
  }

  const { lines, blockEnd } = block;

  const lastStart = new Map<string, number>();
  const spans: { readonly key: string; readonly start: number; readonly end: number }[] = [];
  // A line a key's value spans is indented or is a column-0 `- ` item, and the
  // key pattern matches neither, so no key is found inside a span.
  for (const [offset, line] of lines.slice(1, blockEnd).entries()) {
    const topLevel = topLevelKey(line);
    if (topLevel !== undefined) {
      const start = offset + 1;
      const end = duplicateKeySpanEnd(lines, start, blockEnd, topLevel.openValue);
      spans.push({ key: topLevel.key, start, end });
      lastStart.set(topLevel.key, start);
    }
  }

  const earlier = spans.filter((span) => lastStart.get(span.key) !== span.start);
  if (earlier.length === 0) {
    return content;
  }

  const blanked = [...lines];
  for (const span of earlier) {
    blanked.fill("", span.start, span.end + 1);
  }

  return blanked.join("\n");
}

/**
 * D-RG17-09: the text of the second reading that a source frontmatter gets
 * when `parse`, a reader that throws for a block YAML refuses, refuses it. A
 * skill, a command, and an agent are repaired alike. The last copy of a
 * repeated key stays, then each one-line value YAML refuses is quoted, as
 * Claude Code reads such a block again. Both change lines in place, so the
 * text keeps the source's line count. Content with nothing to repair is
 * returned unchanged.
 *
 * The repair is SILENT by design: it restores what the author wrote, so there
 * is nothing for the user to act on.
 */
export function repairFrontmatter(content: string, parse: (content: string) => unknown): string {
  return quoteRefusedValues(blankEarlierDuplicateKeys(content), parse);
}

/**
 * SKILL-01: extract the markdown body from a skill source whose frontmatter
 * block failed to parse, reproducing `parseFrontmatter`'s OWN split so the
 * synthesized block preserves the body byte-for-byte identically to the
 * parseable path (PARSE-01 encoding parity). Newlines are normalized (CR/CRLF ->
 * LF, including lone CR) exactly as the parser does; the opening fence is the
 * parser's anchored `---` prefix (`startsWith`, NOT a per-line `trim`); and the
 * close is the parser's `\n---` prefix search. An exotic delimiter -- a `---x`
 * line or an indented `---` -- is therefore classified identically to Pi rather
 * than by a looser `line.trim() === "---"` match. Called ONLY on the gate-1
 * throw arm, where a closed `---` block is present by construction -- the body
 * is everything after the closing delimiter, trimmed.
 */
export function extractBodyAfterFrontmatter(content: string): string {
  const normalized = content.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  const closeIndex = normalized.indexOf("\n---", 3);
  return normalized.slice(closeIndex + 4).trim();
}
