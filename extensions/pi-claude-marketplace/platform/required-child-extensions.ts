// platform/required-child-extensions.ts
//
// D-FCH-01: the adapter to pi-subagents' required child extensions. A file
// that is registered there for a session loads in every child of that
// session that runs in Pi's own process, whatever agent the child runs, and
// no agent file changes.
//
// pi-subagents documents this effect and its own function for it
// (`docs/agents.md`, "Required host extensions"). It is an optional peer in
// another folder and is never imported, so this module writes the registry on
// `globalThis` that the function writes. The symbol is not documented.
// `test/integration/required-child-extension-conformance.test.ts` checks the
// shape against the installed pi-subagents.
//
// pi-subagents takes one registration for each session, so the entries of
// another host stay, first and as they are, and this one follows them. A
// registry of another shape stays untouched.
//
// An entry whose file is missing would end each launch, so it is not registered.

import { realpathSync, statSync } from "node:fs";

import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

const REGISTRY_KEY = Symbol.for("pi-subagents.required-child-extensions.v1");

// The limits that pi-subagents checks when it registers or reads an entry.
const REGISTRY_VERSION = 1;
const MAX_ENTRIES = 32;
const MAX_PATH_BYTES = 4096;
const MAX_SESSION_ID_LENGTH = 256;

/** One file that pi-subagents loads in each child of a session. */
export interface RequiredChildExtension {
  /**
   * Registers the entry for `sessionId`, unless the registry or the file does
   * not allow it. It never throws.
   */
  readonly refresh: (sessionId: string) => void;
  /** Whether the registry holds the entry now for the session of the last refresh. */
  readonly registered: () => boolean;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

// The sessions of the registry in `host`, or undefined when it holds none or
// one of another shape.
function sessionsIn(host: object): Map<unknown, unknown> | undefined {
  const registry: unknown = Reflect.get(host, REGISTRY_KEY);
  return isRecord(registry) &&
    Object.keys(registry).length === 2 &&
    registry.version === REGISTRY_VERSION &&
    registry.bySession instanceof Map
    ? registry.bySession
    : undefined;
}

// The same sessions, in a new registry when `host` holds none.
function openSessionsIn(host: object): Map<unknown, unknown> {
  if (Reflect.get(host, REGISTRY_KEY) === undefined) {
    Reflect.set(host, REGISTRY_KEY, { version: REGISTRY_VERSION, bySession: new Map() });
  }

  const sessions = sessionsIn(host);
  if (sessions === undefined) {
    throw new Error("its registry has another shape");
  }

  return sessions;
}

function assertSessionId(sessionId: string): void {
  if (
    sessionId === "" ||
    sessionId.trim() !== sessionId ||
    sessionId.length > MAX_SESSION_ID_LENGTH ||
    sessionId.includes("\0")
  ) {
    throw new Error("it does not take the id of this session");
  }
}

// The real path of the regular file at `path`.
function realFile(path: string): string {
  const file = realpathSync(path);
  if (!statSync(file).isFile() || Buffer.byteLength(file, "utf8") > MAX_PATH_BYTES) {
    throw new Error("the entry is no file that it takes");
  }

  return file;
}

/**
 * D-FCH-01: the registration of `entry` with pi-subagents. `host` holds the
 * registry, so a test passes an object of its own. Production passes only
 * the entry.
 */
export function createRequiredChildExtension(
  entry: { readonly id: string; readonly path: string },
  host: object = globalThis,
): RequiredChildExtension {
  const { id } = entry;
  let session = "";
  let file = entry.path;

  function isOwn(candidate: unknown): boolean {
    return isRecord(candidate) && candidate.id === id && candidate.path === file;
  }

  function put(sessions: Map<unknown, unknown>): void {
    const held: unknown = sessions.has(session) ? sessions.get(session) : [];
    if (!Array.isArray(held)) {
      throw new TypeError("its registry holds no list for this session");
    }

    const others: readonly unknown[] = held;
    if (others.some(isOwn)) {
      return;
    }

    if (
      others.length >= MAX_ENTRIES ||
      others.some((other) => isRecord(other) && (other.id === id || other.path === file))
    ) {
      throw new Error("its list for this session has no place for the entry");
    }

    sessions.set(session, Object.freeze([...others, Object.freeze({ id, path: file })]));
  }

  function register(sessionId: string): void {
    session = sessionId;
    assertSessionId(sessionId);
    file = realFile(entry.path);
    put(openSessionsIn(host));
  }

  return {
    refresh: (sessionId) => {
      try {
        register(sessionId);
      } catch (error: unknown) {
        hookDebugLog(`pi-subagents does not get the child extension ${id}: ${errorMessage(error)}`);
      }
    },
    registered: () => {
      try {
        const entries: unknown = sessionsIn(host)?.get(session);
        return Array.isArray(entries) && entries.some(isOwn);
      } catch {
        return false;
      }
    },
  };
}
