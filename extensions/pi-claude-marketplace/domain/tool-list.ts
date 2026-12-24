// domain/tool-list.ts
//
// D-CF4-08 as amended / D-RG5-04: a tool list as Claude Code reads it, in an
// agent's `tools` and `disallowedTools` and in a skill's or command's
// `disallowed-tools`.

/**
 * D-CF4-08 as amended: splits a `tools`, `disallowedTools`, or `skills` value
 * as Claude Code does, on commas and on whitespace outside parentheses, so
 * `Read Grep` is two entries and `Bash(git log *)` stays one. Empty parts
 * are dropped.
 */
export function splitToolList(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }

  // The YAML reader hands a flow or block sequence over already joined with
  // commas and unquoted (D-PG7-05). The bracket form can still arrive inside
  // a quoted string (`tools: "[Read, 'Bash']"`), so it is unwrapped here with
  // the quotes of its items. A quote mark left in any other value is part of
  // the name, as Claude Code reads it.
  const trimmed = value.trim();
  const bracketed = trimmed.startsWith("[") && trimmed.endsWith("]");
  const parts = topLevelParts(bracketed ? trimmed.slice(1, -1) : trimmed).map((part) =>
    part.trim(),
  );
  return (bracketed ? parts.map(withoutMatchingQuotes) : parts).filter((part) => part !== "");
}

/** The parts of `raw` between commas and whitespace outside parentheses. */
function topLevelParts(raw: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const char of raw) {
    if (depth === 0 && (char === "," || /\s/.test(char))) {
      parts.push(current);
      current = "";
      continue;
    }

    if (char === "(") {
      depth += 1;
    } else if (char === ")" && depth > 0) {
      depth -= 1;
    }

    current += char;
  }

  parts.push(current);
  return parts;
}

/**
 * D-CF4-08 as amended: Claude Code resolves a `Tool(spec)` entry to its
 * tool, so the bridge maps it by the tool name and drops the spec. A grant
 * becomes the whole tool and a disallow removes the whole tool.
 */
export function toolNameOf(token: string): string {
  const open = token.indexOf("(");
  return open > 0 && token.endsWith(")") ? token.slice(0, open) : token;
}

/**
 * D-RG17-08: the entries of an agent's `disallowedTools`. Claude Code ignores
 * the whole list when one entry is exactly `*`, so such a list has none. An
 * entry such as `*(*)` or `G*` is another name and cancels nothing.
 */
export function disallowedToolTokens(value: string | undefined): readonly string[] {
  const tokens = splitToolList(value);
  return tokens.includes("*") ? [] : tokens;
}

/**
 * D-RG15-01: the tools that Claude Code adds to the tools list of an agent
 * whose `memory` it keeps, which needs them for its notes. They are source
 * names, so `disallowedTools` takes each of them away as it does a listed one.
 * D-RG15-02: every other `memory` value adds none.
 */
export function memoryTools(memory: unknown): readonly string[] {
  return memory === "project" || memory === "user" ? ["Write", "Edit", "Read"] : [];
}

/** The value with one pair of matching surrounding quotes removed. */
function withoutMatchingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

/** Each string of a YAML list, in order. */
function stringItems(value: readonly unknown[]): readonly string[] {
  return value.filter((item): item is string => typeof item === "string");
}

/**
 * D-RG17-09: a `disallowed-tools` value with `change` applied to each text that
 * `toolListEntries` reads. A list keeps only its strings, because no other item
 * lists a tool. A value that lists none is returned as it is.
 */
export function mapToolListText(value: unknown, change: (text: string) => string): unknown {
  if (typeof value === "string") {
    return change(value);
  }

  return Array.isArray(value) ? stringItems(value).map((item) => change(item)) : value;
}

/**
 * D-RG5-04: the entries of a skill's or command's `disallowed-tools` value.
 * Pi's frontmatter reader gives a YAML list as an array, and each string of
 * the list is split as a string is, so an item whose parenthesis is not
 * closed does not take in the next item, as in Claude Code. Any other value,
 * and an item of a list that is no string, lists none.
 *
 * D-RG17-09: YAML refuses `[*]`, so it arrives here as text. Claude Code
 * splits that text without unwrapping it, and `[*]` names no tool. So a `*`
 * lists only where it stands alone in the text, as in `[Read, *, Bash]`.
 */
export function toolListEntries(value: unknown): readonly string[] {
  if (typeof value === "string") {
    const entries = splitToolList(value);
    return topLevelParts(value).includes("*") ? entries : entries.filter((entry) => entry !== "*");
  }

  if (Array.isArray(value)) {
    return stringItems(value).flatMap((item) => splitToolList(item));
  }

  return [];
}
