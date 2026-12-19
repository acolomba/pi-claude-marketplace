// domain/user-invocable.ts
//
// FMRUN-07 / D-RG8-03: Claude Code's rule for the `user-invocable` frontmatter
// field, which says whether a user may type a skill or command. One reader
// applies it to bridged skills and commands alike.

// The words that spell true, in any case.
const TRUE_WORDS: ReadonlySet<string> = new Set(["true", "yes", "on", "1"]);

/** A frontmatter value that spells true: the boolean true, the number 1, or a true word. */
function spellsTrue(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value === 1;
  }

  return typeof value === "string" && TRUE_WORDS.has(value.toLowerCase());
}

/**
 * D-RG8-03: whether the user may type the skill or command of `frontmatter`.
 * A frontmatter with no own `user-invocable` key runs; a key runs only when its
 * value spells true, so every other value refuses, an empty one too.
 */
export function isUserInvocable(frontmatter: Readonly<Record<string, unknown>>): boolean {
  return !Object.hasOwn(frontmatter, "user-invocable") || spellsTrue(frontmatter["user-invocable"]);
}
