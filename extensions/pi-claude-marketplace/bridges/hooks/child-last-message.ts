// bridges/hooks/child-last-message.ts
//
// HEVT-07: the last assistant message of a foreground child's session file,
// read with a bound from the file's end. A workflow child that ends at a live
// update takes the text of its SubagentStop, or the error of its StopFailure,
// from it, because the update holds neither.

import { readFileTail } from "./bounded-read.ts";

/** The text and the error of a child's last assistant message. */
export interface ChildLastMessage {
  /** Its text blocks, joined, or `undefined` when it holds no text. */
  readonly text: string | undefined;
  /** The error that ended the child's run, or `undefined`. */
  readonly error: string | undefined;
}

type Fields = Readonly<Record<string, unknown>>;

// HEVT-07: the bound of the read of a child session file's end.
const TAIL_READ_BYTES = 1_048_576;

function fieldsOf(value: unknown): Fields | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Fields)
    : undefined;
}

// The assistant message of one session line, or `undefined` for any other line.
function assistantMessageOf(line: string): Fields | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return undefined;
  }

  const entry = fieldsOf(parsed);
  const message = fieldsOf(entry?.message);
  return entry?.type === "message" && message?.role === "assistant" ? message : undefined;
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

// The text blocks of a message, joined, as the Stop hook's message is built.
function textOf(message: Fields): string | undefined {
  const blocks = Array.isArray(message.content) ? message.content : [];
  return nonEmpty(
    blocks
      .map((block) => {
        const fields = fieldsOf(block);
        return fields?.type === "text" && typeof fields.text === "string" ? fields.text : "";
      })
      .join(""),
  );
}

/**
 * The last assistant message of the session file `sessionFile`, or
 * `undefined` when the file does not read or the end that is read holds no
 * whole assistant line.
 */
export async function readChildLastMessage(
  sessionFile: string,
): Promise<ChildLastMessage | undefined> {
  const tail = await readFileTail(sessionFile, TAIL_READ_BYTES);
  if (tail.kind !== "read") {
    return undefined;
  }

  // A read that starts inside the file starts inside a line.
  const lines = tail.text.split("\n").slice(tail.truncated ? 1 : 0);
  for (const line of lines.reverse()) {
    const message = assistantMessageOf(line);
    if (message !== undefined) {
      return { text: textOf(message), error: nonEmpty(message.errorMessage) };
    }
  }

  return undefined;
}
