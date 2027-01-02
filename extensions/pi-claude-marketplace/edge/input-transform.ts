import type { InputEvent, InputEventResult } from "../platform/pi-api.ts";

/** U+200B ZERO WIDTH SPACE: Pi matches a slash command only at the start of the text. */
const NO_EXPANSION_PREFIX = "\u200B";

/**
 * Sends `text` to the model with the user's images first, followed by the
 * images the skill or command mentions. Pi expands skills and templates in
 * the text an input handler returns. A zero-width space before a leading
 * `/` keeps the line literal (D-CF2-10 item 6).
 */
export function finishedTransform(
  text: string,
  event: InputEvent,
  mentioned: NonNullable<InputEvent["images"]> = [],
): Extract<InputEventResult, { action: "transform" }> {
  const literal = text.startsWith("/") ? `${NO_EXPANSION_PREFIX}${text}` : text;
  const images = mentioned.length === 0 ? event.images : [...(event.images ?? []), ...mentioned];
  return images === undefined
    ? { action: "transform", text: literal }
    : { action: "transform", text: literal, images };
}
