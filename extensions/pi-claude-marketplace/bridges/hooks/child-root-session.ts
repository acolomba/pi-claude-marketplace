// bridges/hooks/child-root-session.ts
//
// D-PG6-02: the session that launched a pi-subagents child, one hop only, from the launch
// variable's id and the child header's `parentSession` file, whose first line is read once.

import { readFileHead } from "./bounded-read.ts";

/** The session that launched a child: its id and its session file, or `""` when it has none. */
export interface ChildRootSession {
  readonly sessionId: string;
  readonly transcriptPath: string;
}

// D-PG6-02: the bound of the read of another session's header line.
const HEADER_READ_BYTES = 65_536;

function headerIdOf(line: string): string | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return undefined;
  }

  return typeof parsed === "object" &&
    parsed !== null &&
    "type" in parsed &&
    parsed.type === "session" &&
    "id" in parsed &&
    typeof parsed.id === "string"
    ? parsed.id
    : undefined;
}

/**
 * The id in the header line of the session file `file`, or `undefined` when
 * the file does not read or its first line is not a session header.
 */
export async function readSessionHeaderId(file: string): Promise<string | undefined> {
  const head = await readFileHead(file, HEADER_READ_BYTES);
  if (head.kind !== "read") {
    return undefined;
  }

  const end = head.text.indexOf("\n");
  return end === -1 ? undefined : headerIdOf(head.text.slice(0, end));
}

/**
 * D-PG6-02: the session that launched a child, from the launch variable's
 * `sessionId` and the child header's `sessionFile`, or `undefined` when no
 * source names one. `readHeaderId` reads the id in a session file's header
 * line, at most once. When it reads one, that id must equal the variable's.
 * The file's own `parentSession` is never followed, so a child of a child
 * names the child that launched it.
 */
export async function resolveChildRootSession(
  source: { readonly sessionId: string | undefined; readonly sessionFile: string | undefined },
  readHeaderId: (file: string) => Promise<string | undefined> = readSessionHeaderId,
): Promise<ChildRootSession | undefined> {
  const { sessionId, sessionFile } = source;
  if (sessionFile === undefined || sessionFile === "") {
    return sessionId === undefined ? undefined : { sessionId, transcriptPath: "" };
  }

  const headerId = await readHeaderId(sessionFile);
  if (headerId === undefined) {
    return sessionId === undefined ? undefined : { sessionId, transcriptPath: sessionFile };
  }

  return sessionId === undefined || sessionId === headerId
    ? { sessionId: headerId, transcriptPath: sessionFile }
    : undefined;
}
