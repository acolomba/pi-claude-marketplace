/**
 * shared/redact-secrets.ts -- puts `[secret]` in the place of the user's saved
 * secrets in the result of a tool (D-PO5-06).
 *
 * `redact-credentials.ts` finds a credential by its shape, in a text of ours.
 * This module knows the secrets themselves and looks for nothing else, so the
 * rest of a result stays as the tool gave it.
 */

/** What stands in the place of a secret. */
const SECRET_MARK = "[secret]";

/** A shorter secret, such as a PIN, also stands in normal text, so it stays. */
const SHORTEST_SPELLING = 8;

/** Gives the texts to look for, the longest first, so a secret that holds another one goes as a whole. */
export function secretSpellings(secrets: Iterable<string>): readonly string[] {
  return [...new Set(secrets)]
    .filter((spelling) => spelling.length >= SHORTEST_SPELLING)
    .sort((left, right) => right.length - left.length);
}

function isPlainObject(value: object): value is Readonly<Record<string, unknown>> {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function redactText(text: string, spellings: readonly string[]): string {
  let shown = text;
  for (const spelling of spellings) {
    shown = shown.replaceAll(spelling, SECRET_MARK);
  }

  return shown;
}

function redactList(list: readonly unknown[], spellings: readonly string[]): readonly unknown[] {
  const items = list.map((item) => redactSecrets(item, spellings));
  return items.some((item, index) => !Object.is(item, list[index])) ? items : list;
}

function redactObject(
  object: Readonly<Record<string, unknown>>,
  spellings: readonly string[],
): Readonly<Record<string, unknown>> {
  const members = Object.entries(object);
  // An entry is a list of a key and its member, and its key stays a text.
  const shown = members.map((entry) => redactList(entry, spellings) as typeof entry);
  // `fromEntries` defines each key as an own one, also `__proto__`.
  return shown.some((entry, index) => entry !== members[index])
    ? Object.fromEntries(shown)
    : object;
}

/**
 * Gives `value` with `[secret]` in the place of each of `spellings`, in every
 * text and every key of its lists and plain objects. A part without one keeps
 * its reference, so an unchanged value is `value` itself.
 */
export function redactSecrets(value: unknown, spellings: readonly string[]): unknown {
  if (typeof value === "string") {
    return redactText(value, spellings);
  }

  if (Array.isArray(value)) {
    return redactList(value, spellings);
  }

  return typeof value === "object" && value !== null && isPlainObject(value)
    ? redactObject(value, spellings)
    : value;
}
