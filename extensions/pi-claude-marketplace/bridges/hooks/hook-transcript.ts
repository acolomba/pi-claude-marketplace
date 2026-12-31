import { homedir } from "node:os";
import { isAbsolute } from "node:path";

import { mapPiToClaudeToolName } from "../../domain/components/hook-tool-names.ts";

import { readFileHead, readFileTail } from "./bounded-read.ts";
import { toHookToolInput } from "./tool-input.ts";

type Fields = Readonly<Record<string, unknown>>;

function fields(item: unknown): Fields {
  return item !== null && typeof item === "object" ? (item as Fields) : {};
}

// Another process's session can end with an unfinished line. Keep only the
// latest branch of complete entries. A malformed parent chain stops the walk.
export async function readTranscriptBranch(
  file: string,
): Promise<Readonly<Record<string, unknown>>[]> {
  const tail = await readFileTail(file, 16 * 1024 * 1024);
  if (tail.kind !== "read") {
    return [];
  }

  const entries = new Map<unknown, Fields>();
  let last: Fields | undefined;
  for (const line of tail.text.split("\n")) {
    try {
      const entry = fields(JSON.parse(line));
      if (typeof entry.id === "string" && "parentId" in entry) {
        entries.set(entry.id, entry);
        last = entry;
      }
    } catch {
      // Ignore a partial line on either edge of the read.
    }
  }

  const branch: Fields[] = [];
  while (last !== undefined) {
    branch.push(last);
    entries.delete(last.id);
    last = entries.get(last.parentId);
  }

  return branch.reverse();
}

/** Resolve relative paths in another session against its own Pi header. */
export async function savedHookTranscript(file: string, sessionId: string): Promise<string> {
  const head = await readFileHead(file, 65_536);
  if (head.kind !== "read") {
    return "";
  }

  let header: Fields;
  try {
    const newline = head.text.indexOf("\n");
    header = fields(JSON.parse(newline === -1 ? head.text : head.text.slice(0, newline)));
  } catch {
    return "";
  }

  if (header.type !== "session" || typeof header.cwd !== "string" || !isAbsolute(header.cwd)) {
    return "";
  }

  return hookTranscript(await readTranscriptBranch(file), sessionId, header.cwd);
}

function blocks(content: unknown, cwd: string): object[] {
  const parts: object[] = [];
  if (Array.isArray(content)) {
    for (const item of content) {
      const part = fields(item);
      if (part.type === "text") {
        parts.push({ type: "text", text: part.text });
      } else if (part.type === "toolCall" && typeof part.name === "string") {
        try {
          parts.push({
            type: "tool_use",
            id: part.id,
            name: mapPiToClaudeToolName(part.name),
            input: toHookToolInput(part.name, part.arguments, cwd, homedir()),
          });
        } catch {
          // An invalid file URL in a failed request must not hide later messages.
        }
      }
    }
  }

  return parts;
}

function userContent(content: unknown, cwd: string) {
  if (typeof content === "string") {
    return content;
  }

  const parts = blocks(content, cwd);
  const first = fields(parts[0]);
  return parts.length === 1 && first.type === "text" ? first.text : parts;
}

function conversationMessage(message: Fields, cwd: string) {
  const { role, content } = message;
  switch (role) {
    case "assistant": {
      const usage = fields(message.usage);
      return {
        role,
        type: "message",
        model: message.model,
        content: blocks(content, cwd),
        usage: {
          input_tokens: usage.input,
          output_tokens: usage.output,
          cache_read_input_tokens: usage.cacheRead,
          cache_creation_input_tokens: usage.cacheWrite,
        },
      };
    }

    case "user":
      return { role, content: userContent(content, cwd) };
    case "toolResult":
      return {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: message.toolCallId,
            is_error: message.isError,
            content: userContent(content, cwd),
          },
        ],
      };
    default:
      return undefined;
  }
}

/** Only the conversation goes into the snapshot. Pi extension records and provider internals stay private. */
export function hookTranscript(branch: readonly unknown[], sessionId: string, cwd: string): string {
  let parentUuid: unknown = null;
  let text = "";
  for (const item of branch) {
    const entry = fields(item);
    if (entry.type === "message") {
      const message = conversationMessage(fields(entry.message), cwd);
      if (message) {
        text +=
          JSON.stringify({
            type: message.role,
            message,
            uuid: entry.id,
            parentUuid,
            sessionId,
            cwd,
            timestamp: entry.timestamp,
          }) + "\n";
        parentUuid = entry.id;
      }
    }
  }

  return text;
}
