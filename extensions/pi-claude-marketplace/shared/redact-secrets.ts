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
const SHORTEST_SECRET = 8;

/**
 * How deep the walk goes. The server chooses the shape of its result, and a
 * value that is nested deeper could end the walk with an error, so that Pi
 * would keep the text.
 */
const DEEPEST_LEVEL = 200;

/** `secret` as `encode` writes it in an address, or nothing for a lone surrogate, which it refuses. */
function addressForm(secret: string, encode: (text: string) => string): readonly string[] {
  try {
    return [encode(secret)];
  } catch {
    return [];
  }
}

/** Each text in which a server can print `secret`: as it is, in a JSON text, and in an address. */
function formsOf(secret: string): readonly string[] {
  return [
    secret,
    JSON.stringify(secret).slice(1, -1),
    ...addressForm(secret, encodeURI),
    ...addressForm(secret, encodeURIComponent),
  ];
}

/**
 * Gives the texts to look for, the longest first, so a secret that holds another
 * one goes as a whole. pi-mcp-adapter cuts the white space at the ends of a
 * secret, so the cut text counts as a secret too. One with fewer than eight
 * characters gives nothing.
 */
export function secretSpellings(secrets: Iterable<string>): readonly string[] {
  const forms = [...secrets]
    .flatMap((secret) => [secret, secret.trim()])
    .filter((secret) => secret.length >= SHORTEST_SECRET)
    .flatMap(formsOf);
  return [...new Set(forms)].sort((left, right) => right.length - left.length);
}

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  if (typeof value !== "object" || value === null) {
    return false;
  }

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

function redactList(
  list: readonly unknown[],
  spellings: readonly string[],
  level: number,
): readonly unknown[] {
  const items = list.map((item) => redactValue(item, spellings, level));
  return items.some((item, index) => !Object.is(item, list[index])) ? items : list;
}

function redactObject(
  object: Readonly<Record<string, unknown>>,
  spellings: readonly string[],
  level: number,
): Readonly<Record<string, unknown>> {
  const members = Object.entries(object);
  const shown = members.map((entry) =>
    // The bytes of an image are no text, and a change would break the image.
    object.type === "image" && entry[0] === "data"
      ? entry
      : // An entry is a list of a key and its member, and its key stays a text.
        (redactList(entry, spellings, level) as typeof entry),
  );
  // `fromEntries` defines each key as an own one, also `__proto__`.
  return shown.some((entry, index) => entry !== members[index])
    ? Object.fromEntries(shown)
    : object;
}

function redactValue(value: unknown, spellings: readonly string[], level: number): unknown {
  if (typeof value === "string") {
    return redactText(value, spellings);
  }

  const isList = Array.isArray(value);
  if (!isList && !isPlainObject(value)) {
    return value;
  }

  if (level === DEEPEST_LEVEL) {
    return SECRET_MARK;
  }

  return isList
    ? redactList(value, spellings, level + 1)
    : redactObject(value, spellings, level + 1);
}

/**
 * Gives `value` with `[secret]` in the place of each of `spellings`, in every
 * text and every key of its lists and plain objects. A part without one keeps
 * its reference, so an unchanged value is `value` itself. A list or an object
 * that is nested too deep to search becomes `[secret]` as a whole.
 */
export function redactSecrets(value: unknown, spellings: readonly string[]): unknown {
  return spellings.length === 0 ? value : redactValue(value, spellings, 0);
}
