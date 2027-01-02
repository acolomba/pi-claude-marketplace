/** Adds the author's request for deeper reasoning unless CLAUDE_CODE_DISABLE_ULTRATHINK is 1. */
export function withUltrathink(
  authored: string,
  rendered: string,
  disabled: string | undefined,
): string {
  if (disabled === "1" || !/\bultrathink\b/iu.test(authored)) {
    return rendered;
  }

  return `${rendered}\n\nThink deeply about this task before answering.`;
}
