// edge/typed-refusal.ts
//
// FMRUN-07 / D-RG8-01: refuses a typed line whose skill or command the user
// may not type, before every other `input` handler of the extension, so the
// line reaches no hook, run setting, `!` command, fork, or model call. The
// refusal is posted under the typed line, and the next model call reads it,
// as Pi converts a custom message. Print mode shows nothing, because Pi prints
// only the text of the last assistant message there.
// D-RG8-02: a line from another extension is not a typed call.
//
// IL-2: the refusal goes through Pi's message path. NFR-2: nothing here
// throws past the `input` handler.

import { userInvocableRefusal } from "../domain/user-invocable.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import { postTypedMessage, typedMessageRenderer } from "./fork-output.ts";

import type { TypedRefusal, TypedRefusalResolver } from "../orchestrators/typed-expansion.ts";
import type { ExtensionAPI, InputEventResult } from "../platform/pi-api.ts";

// The custom type of the message that holds a refusal.
const TYPED_REFUSAL_CUSTOM_TYPE = "claude-typed-refusal";

const CONTINUE: InputEventResult = { action: "continue" };

/**
 * D-RG8-01: registers the refusal's renderer and the `input` handler that
 * refuses a typed line `resolve` names. A refused line is handled, so Pi runs
 * no later `input` handler and starts no turn for it.
 */
export function registerTypedRefusal(pi: ExtensionAPI, resolve: TypedRefusalResolver): void {
  pi.registerMessageRenderer(TYPED_REFUSAL_CUSTOM_TYPE, typedMessageRenderer);
  pi.on("input", async (event, ctx): Promise<InputEventResult> => {
    if (event.source === "extension") {
      return CONTINUE;
    }

    let refusal: TypedRefusal | undefined;
    try {
      refusal = await resolve(event.text, ctx);
    } catch (err) {
      hookDebugLog(`typed refusal skipped: ${errorMessage(err)}`, "skills");
      return CONTINUE;
    }

    if (refusal === undefined) {
      return CONTINUE;
    }

    postTypedMessage(pi, TYPED_REFUSAL_CUSTOM_TYPE, {
      typed: `/${refusal.typedName}`,
      text: userInvocableRefusal(refusal.typedName),
      status: "refused",
    });
    return { action: "handled" };
  });
}
