// platform/mcp-runtime-register.ts
//
// D-PO5-03: the client of the event with which pi-mcp-adapter takes an MCP
// server into its memory, on Pi's shared event bus. The adapter is a soft
// dependency and is never imported, so its channel, its version, and its text
// for a name that is taken are literals here and nowhere else.
//
// The adapter puts its answer on the request object during the emit. The peer
// can change, so the answer is checked against a schema, and nothing it does
// makes the call throw (NFR-2). The text of its errors can hold a part of the
// definition, and so a secret, so only the kind of the answer leaves this
// module.

import Type from "typebox";
import { Compile } from "typebox/compile";

import type { PiEventBus } from "./pi-api.ts";

const REGISTER_CHANNEL = "pi-mcp-adapter:runtime-register:v1";
const REGISTER_VERSION = 1;

const ANSWER_VALIDATOR = Compile(
  Type.Union([
    Type.Object({
      ok: Type.Literal(true),
      registration: Type.Object({ dispose: Type.Unknown() }),
    }),
    Type.Object({ ok: Type.Literal(false), error: Type.Object({ message: Type.String() }) }),
  ]),
);

/** How pi-mcp-adapter answered to a server. No answer holds the adapter's own text. */
export type RuntimeServerAnswer =
  | {
      readonly kind: "registered";
      /** Ends the registration. It never rejects. */
      readonly dispose: () => Promise<void>;
    }
  /** Another registration, or an entry of the adapter's files, has the name. */
  | { readonly kind: "taken" }
  | { readonly kind: "refused" }
  /** Nothing listens, so there is no pi-mcp-adapter in this Pi. */
  | { readonly kind: "unanswered" };

const REFUSED: RuntimeServerAnswer = { kind: "refused" };

function takenText(name: string): string {
  return `MCP server "${name}" is already registered`;
}

function readAnswer(answer: unknown, name: string): RuntimeServerAnswer {
  if (!ANSWER_VALIDATOR.Check(answer)) {
    return REFUSED;
  }

  if (!answer.ok) {
    return answer.error.message === takenText(name) ? { kind: "taken" } : REFUSED;
  }

  const { registration } = answer;
  const { dispose } = registration;
  if (typeof dispose !== "function") {
    return REFUSED;
  }

  return {
    kind: "registered",
    dispose: async () => {
      try {
        await dispose.call(registration);
      } catch {
        // The adapter frees the name before it can fail, and its error text can
        // hold a part of the definition.
      }
    },
  };
}

/**
 * D-PO5-03: asks pi-mcp-adapter to run the server `definition` under `name`
 * from its memory. The adapter writes no part of it to a file. It never throws.
 */
export function registerRuntimeServer(
  bus: PiEventBus,
  name: string,
  definition: Readonly<Record<string, unknown>>,
): RuntimeServerAnswer {
  const request: {
    readonly version: number;
    readonly name: string;
    readonly definition: Readonly<Record<string, unknown>>;
    result?: unknown;
  } = { version: REGISTER_VERSION, name, definition };
  try {
    bus.emit(REGISTER_CHANNEL, request);
  } catch {
    return { kind: "unanswered" };
  }

  try {
    const { result } = request;
    return result === undefined ? { kind: "unanswered" } : readAnswer(result, name);
  } catch {
    // A getter of the answer can throw.
    return REFUSED;
  }
}
