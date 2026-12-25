// shared/hidden-characters.ts
//
// T-03-25: text that a plugin wrote and a warning shows. A control or format
// character, or a line or paragraph separator, could hide text, turn its
// direction around, or start a terminal escape, so each one shows as its
// code point instead.

const HIDDEN_CHARACTER = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/**
 * `text` with each control or format character and each line or paragraph
 * separator shown as `\u{<hex>}`.
 */
export function showHiddenCharacters(text: string): string {
  return text.replace(
    HIDDEN_CHARACTER,
    (character) => String.raw`\u{${Number(character.codePointAt(0)).toString(16).toUpperCase()}}`,
  );
}
