/**
 * shared/display-text.ts -- the text of an author as one plain line.
 */

/** An escape sequence: a string sequence with its end, a CSI sequence, or a two-character escape. */
// The body excludes every string opener, so an unterminated sequence cannot
// rescan the remaining input at each opener.
const ESCAPE_SEQUENCE = new RegExp(
  [
    String.raw`(?:\u001b[\]PX^_]|[\u0090\u0098\u009d-\u009f])[^\u0007\u001b\u0080-\u009f]*(?:\u0007|\u001b\\|\u009c)`,
    String.raw`(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]`,
    String.raw`\u001b[ -/]*[0-~]`,
  ].join("|"),
  "gu",
);

const BREAKING_CHARACTER = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;

/** D-CPL5-05: remove escapes and flatten whitespace before cutting by code point. */
export function displayText(text: string, limit?: number): string {
  const line = text
    .replaceAll(ESCAPE_SEQUENCE, "")
    .replaceAll(BREAKING_CHARACTER, " ")
    .replaceAll(/\s+/gu, " ")
    .trim();
  return limit === undefined || line.length <= limit
    ? line
    : Array.from(line).slice(0, limit).join("").trimEnd();
}

/** The canonical address of a web page without credentials. */
export function displayLink(text: string): string | undefined {
  if (!URL.canParse(text)) {
    return undefined;
  }

  const link = new URL(text);
  const web = link.protocol === "https:" || link.protocol === "http:";
  return web && link.username === "" && link.password === "" ? link.href : undefined;
}
