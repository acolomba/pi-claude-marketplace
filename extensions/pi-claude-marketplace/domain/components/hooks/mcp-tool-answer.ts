// domain/components/hooks/mcp-tool-answer.ts
//
// D-RG14-03: the text of an MCP tool's answer, read as Claude Code reads it.
// pi-mcp-adapter keeps the server's own result under `details.mcpResult` while
// it is small. Beside it, `content` is what the adapter shows the model, where
// `(empty result)` stands for an empty list and a notice for a large text. Only
// the server's own words may decide, so the server's result comes first.

interface AnswerPart {
  readonly type: string;
  readonly text?: string;
}

interface AnswerDetails {
  readonly mcpResult?: { readonly content?: unknown };
  readonly outputGuard?: unknown;
}

// The part that the adapter adds to `content` for a structured result.
const ADDED_STRUCTURE = "structuredContent:\n";

function joined(parts: readonly AnswerPart[]): string {
  return parts
    .filter(({ type }) => type === "text" || type === "image")
    .map(({ type, text }) => (type === "image" ? "[image]" : text))
    .join("\n");
}

/**
 * D-RG14-03: the text of an MCP tool's answer: its text parts with a line
 * break between them, and `[image]` for an image. Returns `undefined` for an
 * answer that pi-mcp-adapter cut, because its text is not the server's.
 */
export function mcpAnswerText(result: {
  readonly content: readonly { readonly type: string; readonly text?: string }[];
  readonly details?: unknown;
}): string | undefined {
  const details = result.details as AnswerDetails | undefined;
  const raw = details?.mcpResult?.content;
  if (Array.isArray(raw)) {
    return joined(raw as readonly AnswerPart[]);
  }

  if (details?.outputGuard !== undefined) {
    return undefined;
  }

  const { content } = result;
  const structured = content.at(-1)?.text?.startsWith(ADDED_STRUCTURE) === true;
  return joined(structured ? content.slice(0, -1) : content);
}
