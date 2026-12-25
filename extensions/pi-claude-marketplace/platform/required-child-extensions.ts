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
// FCH-07: a registered entry can end a launch, that of a user's own agent
// too. It does so when its file is missing, and when a capability ceiling of
// the session denies extensions. So each refresh checks both and takes the
// entry back. A ceiling that cannot be read counts as denying, because a wrong
// guess would refuse the user's launch.
//
// These cases stay open:
// - A ceiling that another extension sets after a refresh, or sends with its
//   own request, refuses each launch until the next refresh. `/run`, RPC and
//   another extension's delegation start a child without one.
// - A run that pi-subagents resumes keeps the path of its first launch, so it
//   fails when that file is gone.
// - An extension that calls pi-subagents' own function for the same session
//   after this one gets an error, because the session has a registration.
// - After `/reload`, the same error meets an extension that disposed of its
//   registration before this adapter put its entries back.

import { realpathSync, statSync } from "node:fs";

import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

const REGISTRY_KEY = Symbol.for("pi-subagents.required-child-extensions.v1");

const CEILINGS_KEY = Symbol.for("pi-subagents.capability-ceiling.v1");

// The limits that pi-subagents checks when it registers or reads an entry.
const REGISTRY_VERSION = 1;
const MAX_ENTRIES = 32;
const MAX_PATH_BYTES = 4096;
const MAX_SESSION_ID_LENGTH = 256;

/** One file that pi-subagents loads in each child of a session. */
export interface RequiredChildExtension {
  /**
   * Registers the entry for `sessionId`, or takes it back when it must not
   * load there. It never throws.
   */
  readonly refresh: (sessionId: string) => void;
  /** Whether the registry holds the entry now for the session of the last refresh. */
  readonly registered: () => boolean;
  /** Takes the entry out of the registry, and nothing else. It never throws. */
  readonly withdraw: () => void;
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

function allowsExtensions(registration: unknown): boolean {
  return (
    isRecord(registration) &&
    isRecord(registration.ceiling) &&
    registration.ceiling.denyExtensions === false
  );
}

// FCH-07: only no ceiling, or ceilings that all say so, allow extensions.
function assertExtensionsAllowed(host: object, sessionId: string): void {
  const ceilings: unknown = Reflect.get(host, CEILINGS_KEY);
  if (ceilings === undefined) {
    return;
  }

  const own: unknown = ceilings instanceof Map ? ceilings.get(sessionId) : ceilings;
  if (own === undefined || (own instanceof Map && [...own.values()].every(allowsExtensions))) {
    return;
  }

  throw new Error("a capability ceiling of this session does not allow extensions");
}

/**
 * D-FCH-01: the registration of `entry` with pi-subagents. `host` holds the
 * registries, so a test passes an object of its own. Production passes only
 * the entry.
 */
export function createRequiredChildExtension(
  entry: { readonly id: string; readonly path: string },
  host: object = globalThis,
): RequiredChildExtension {
  const { id } = entry;
  let session = "";
  let file = entry.path;
  // The array this adapter stored last, and the one that it replaced.
  let stored: { readonly entries: unknown; readonly others: readonly unknown[] } | undefined;

  function isOwn(candidate: unknown): boolean {
    return isRecord(candidate) && candidate.id === id && candidate.path === file;
  }

  function takeOut(): void {
    const sessions = sessionsIn(host);
    const entries: unknown = sessions?.get(session);
    if (sessions === undefined || !Array.isArray(entries) || !entries.some(isOwn)) {
      return;
    }

    // The other host's own array goes back, because its `dispose()` only
    // removes the array that it stored itself.
    const rest =
      entries === stored?.entries
        ? stored.others
        : Object.freeze(entries.filter((candidate) => !isOwn(candidate)));
    if (rest.length === 0) {
      sessions.delete(session);
    } else {
      sessions.set(session, rest);
    }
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

    const entries = Object.freeze([...others, Object.freeze({ id, path: file })]);
    sessions.set(session, entries);
    stored = { entries, others };
  }

  function register(sessionId: string): void {
    if (sessionId !== session) {
      takeOut();
      session = sessionId;
    }

    assertSessionId(sessionId);
    const found = realFile(entry.path);
    if (found !== file) {
      takeOut();
      file = found;
    }

    assertExtensionsAllowed(host, sessionId);
    put(openSessionsIn(host));
  }

  function withdraw(): void {
    try {
      takeOut();
    } catch (error: unknown) {
      hookDebugLog(`pi-subagents keeps the child extension ${id}: ${errorMessage(error)}`);
    }
  }

  return {
    refresh: (sessionId) => {
      try {
        register(sessionId);
      } catch (error: unknown) {
        hookDebugLog(`pi-subagents does not get the child extension ${id}: ${errorMessage(error)}`);
        withdraw();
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
    withdraw,
  };
}
