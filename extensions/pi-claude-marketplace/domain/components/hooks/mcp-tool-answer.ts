// domain/components/hooks/mcp-tool-answer.ts
//
// D-RG14-03: the text of an MCP tool's answer, read as Claude Code reads it.
// pi-mcp-adapter keeps the server's own result under `details.mcpResult` while
// it is small, and a list of its parts when it is large. Beside it, `content`
// is what the adapter shows the model, where a resource, a link and a sound are
// texts too, and `(empty result)` stands for an empty list. Only the server's
// own words may decide, so a text counts only when the server sent it as one.

import { hookOutputStatus } from "./hook-output.ts";

import type { BucketAEvent } from "../hook-events.ts";

interface AnswerPart {
  readonly type: string;
  readonly text?: string | undefined;
}

// What the adapter tells about one part of a large result. The type `omitted`
// stands for the parts that it left out of the list.
interface PartSummary {
  readonly type: string;
  readonly bytes?: number;
}

interface AnswerDetails {
  readonly mcpResult?: { readonly content?: unknown; readonly contentSummary?: unknown };
  readonly outputGuard?: unknown;
}

function joined(parts: readonly AnswerPart[]): string {
  return parts
    .filter(({ type }) => type === "text" || type === "image")
    .map(({ type, text }) => (type === "image" ? "[image]" : text))
    .join("\n");
}

/**
 * D-RG14-03: the text of an MCP tool's answer: its text parts with a line
 * break between them, and `[image]` for an image. Returns `undefined` for a
 * cut answer: one that pi-mcp-adapter shortened, or one that does not show
 * which of its texts the server sent.
 */
export function mcpAnswerText(result: {
  readonly content: readonly { readonly type: string; readonly text?: string }[];
  readonly details?: unknown;
}): string | undefined {
  const { mcpResult, outputGuard } = (result.details ?? {}) as AnswerDetails;
  const raw = mcpResult?.content;
  if (Array.isArray(raw)) {
    return joined(raw as readonly AnswerPart[]);
  }

  const summary = mcpResult?.contentSummary;
  if (outputGuard !== undefined || !Array.isArray(summary)) {
    return undefined;
  }

  // The adapter makes one part of each part of the server, in the same order.
  // The size of a text shows that this holds and that the text is unchanged.
  const parts = (summary as readonly PartSummary[]).map(({ type, bytes }, index) => ({
    type,
    bytes,
    text: result.content[index]?.text,
  }));
  const known = parts.every(
    ({ type, bytes, text = "" }) =>
      type !== "omitted" && (type !== "text" || Buffer.byteLength(text) === bytes),
  );
  return known ? joined(parts) : undefined;
}

function parsedObject(text: string): object | undefined {
  if (!text.startsWith("{")) {
    return undefined;
  }

  try {
    return JSON.parse(text) as object;
  } catch {
    return undefined;
  }
}

/**
 * D-RG14-03: how Claude Code reads the answer `text` of a hook that ran for
 * `event` and must not fail: `usable` for an empty text, `{}`, and an object
 * that sets a hook output field, `invalid` for a field with a wrong value, and
 * `none` for anything else. `reason` alone decides nothing, so it is `none`.
 */
export function hookOutputForm(text: string, event: BucketAEvent): "usable" | "invalid" | "none" {
  const trimmed = text.trim();
  if (trimmed === "") {
    return "usable";
  }

  const output = parsedObject(trimmed);
  if (output === undefined) {
    return "none";
  }

  const status = hookOutputStatus(output, event);
  return status === "wrong-event" ? "invalid" : status;
}
