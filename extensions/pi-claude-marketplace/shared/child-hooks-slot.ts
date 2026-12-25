// shared/child-hooks-slot.ts
//
// D-FCH-02: the offer of the main session's hooks to the children that run in
// Pi's own process. Pi loads an extension's modules again for each child, so
// a module's own state is never the main session's. The one place both share
// is `globalThis`, so the offer stands there, under a symbol of this
// extension.
//
// FCH-05, FCH-08: one open session holds the slot. An agent can name this
// whole package as an extension, and then its child has a load of its own that
// acts as a main session and offers its hooks too. That load runs while the
// main session is open, so its offer is refused. Otherwise the next child
// would run its events twice or run no hook. An offer whose session closed
// gives way, so a slot that an earlier load left behind heals at the next
// offer (NFR-2).
//
// T-01-05: any extension in Pi's process can reach the slot, as it can reach
// `process.env`. The value is frozen and checked each time it is read, and a
// value of another shape counts as no offer.
//
// D-FCH-04: the offer holds a way to ask what a child did itself, and not the
// marks. The marks stay in the main session's memory, and a reader gets a
// copy. A load inside a child asks here too, so it does not repeat the events
// of the children that it starts.
//
// Each function takes the slot as a defaulted last parameter, so a test passes
// an object of its own. Production passes nothing.

import { hookDebugLog } from "./debug-log.ts";
import { errorMessage } from "./errors.ts";

import type { ExtensionAPI } from "../platform/pi-api.ts";

const CHILD_HOOKS_KEY = Symbol.for("pi-claude-marketplace.child-hooks.v1");

const SLOT_VERSION = 1;

/** Who asks for the hooks: an ordinary child's entry, or the entry of a fork's child. */
export type ChildHooksAsker = "child" | "fork";

/** Registers the hooks of a child on its Pi API. */
export type AttachChildHooks = (pi: ExtensionAPI, asker: ChildHooksAsker) => Promise<void>;

/** D-FCH-04: a copy of what a child did itself. */
export interface OfferedReport {
  readonly sessionId: string;
  readonly marks: { readonly started: boolean; readonly ended: boolean };
  /** Whether the child's session ended. */
  readonly closed: boolean;
}

/** D-FCH-04: the reports of the children that run their own hooks. */
export interface OfferedReports {
  /** Whether a child may still leave a report, by its session id and that of the session that launched it. */
  readonly expected: (child: string, launcher: string) => boolean;
  /** The report of a child by its session id, or of a fork by its agent's name. */
  readonly of: (key: string) => OfferedReport | undefined;
}

/** What a session offers to the children that run in its process. */
export interface ChildHooksOffer {
  readonly attach: AttachChildHooks;
  readonly reports: OfferedReports;
  /** Whether the session of the offer still runs. */
  readonly isOpen: () => boolean;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function isOffer(value: unknown): value is ChildHooksOffer {
  return (
    isRecord(value) &&
    value.version === SLOT_VERSION &&
    typeof value.attach === "function" &&
    typeof value.isOpen === "function" &&
    isRecord(value.reports) &&
    typeof value.reports.expected === "function" &&
    typeof value.reports.of === "function"
  );
}

// A copy of the offer in `slot`, or undefined when it holds none that can be read.
function standingOffer(slot: object): ChildHooksOffer | undefined {
  try {
    const held: unknown = Reflect.get(slot, CHILD_HOOKS_KEY);
    return isOffer(held)
      ? { attach: held.attach, reports: held.reports, isOpen: held.isOpen }
      : undefined;
  } catch {
    return undefined;
  }
}

function sessionRuns(offer: ChildHooksOffer): boolean {
  try {
    return offer.isOpen();
  } catch {
    return false;
  }
}

/**
 * Puts a frozen copy of `offer` into `slot`, unless the session of another
 * load that is still open holds it. Returns whether `offer` stands now.
 */
export function publishChildHooks(offer: ChildHooksOffer, slot: object = globalThis): boolean {
  const standing = standingOffer(slot);
  if (standing !== undefined && standing.attach !== offer.attach && sessionRuns(standing)) {
    return false;
  }

  const { attach, reports, isOpen } = offer;
  try {
    return Reflect.set(
      slot,
      CHILD_HOOKS_KEY,
      Object.freeze({ version: SLOT_VERSION, attach, reports, isOpen }),
    );
  } catch {
    // A slot that refuses the write keeps what it holds.
    return false;
  }
}

/**
 * Takes `offer` out of `slot`, and leaves the offer of another load where it
 * is. Each load has a factory of its own, so the factory tells them apart.
 */
export function withdrawChildHooks(offer: ChildHooksOffer, slot: object = globalThis): void {
  if (standingOffer(slot)?.attach === offer.attach) {
    Reflect.deleteProperty(slot, CHILD_HOOKS_KEY);
  }
}

/**
 * FCH-07: calls the factory in `slot` with the child's `pi` and waits for it.
 * It never rejects, because a rejection would end the child's launch. An empty
 * slot is a session without an offer, and every other failure leaves one
 * debug line.
 */
export async function attachChildHooks(
  pi: ExtensionAPI,
  asker: ChildHooksAsker,
  slot: object = globalThis,
): Promise<void> {
  try {
    const held: unknown = Reflect.get(slot, CHILD_HOOKS_KEY);
    if (held === undefined) {
      return;
    }

    if (!isOffer(held)) {
      throw new TypeError("the slot holds no offer of this version");
    }

    await held.attach(pi, asker);
  } catch (error: unknown) {
    hookDebugLog(`a child runs without its own plugin hooks: ${errorMessage(error)}`);
  }
}

/**
 * D-FCH-04: the reports of the offer that stands in `slot` at each question.
 * With no offer that can be read, or one that throws, no report is expected
 * and none is known, so the asker runs the child's events itself.
 */
export function offeredReports(slot: object = globalThis): OfferedReports {
  return {
    expected: (child, launcher) => {
      try {
        return standingOffer(slot)?.reports.expected(child, launcher) === true;
      } catch {
        return false;
      }
    },
    of: (key) => {
      try {
        const report = standingOffer(slot)?.reports.of(key);
        return report === undefined
          ? undefined
          : {
              sessionId: report.sessionId,
              marks: { started: report.marks.started, ended: report.marks.ended },
              closed: report.closed,
            };
      } catch {
        return undefined;
      }
    },
  };
}
