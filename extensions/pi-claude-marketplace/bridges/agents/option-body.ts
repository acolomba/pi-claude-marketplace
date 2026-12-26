// bridges/agents/option-body.ts
//
// D-PO2-05: pi-subagents reads a generated agent file itself, so the file's
// text holds the values of the options that it names. The agents index stores
// the finished text with its references, the template, and the hash of the text
// as it was written. From these two a session start can write the file again
// when a value changed, and can tell a text that the user edited. While a start
// changes the file, the index also stores the hash of the new text (NFR-3).
//
// The value is the last thing that goes into the text. A template is therefore
// taken after the names in it are rewritten, the preloaded skills are added,
// and the line feeds around the body are set.
//
// An agent file is UTF-8, which cannot hold every string. So two texts are the
// same here when their bytes have the same hash.

import { createHash } from "node:crypto";

import { fillAgentOptions, namesOption } from "../../domain/option-fill.ts";

import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { AgentsIndexEntry } from "../../persistence/agents-index-schema.ts";

/** What an index row stores to write an agent's text again. */
export type AgentOptionBody = NonNullable<AgentsIndexEntry["optionBody"]>;

function hashOf(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * The text of a new agent file, and what its row stores. `options` is
 * `undefined` for a plugin that declares no `userConfig`. Then, and for a
 * template that names no option, the text is the template and the row stores
 * nothing.
 */
export function stagedOptionBody(
  template: string,
  options: ResolvedOptions | undefined,
): { readonly body: string; readonly stored: AgentOptionBody | undefined } {
  if (options === undefined || !namesOption(template)) {
    return { body: template, stored: undefined };
  }

  const body = fillAgentOptions(template, options);
  return { body, stored: { template, writtenHash: hashOf(body) } };
}

/**
 * What the text `body` of an agent file and its stored part become with
 * `options`, or `undefined` when the user edited the text. The file holds a
 * text of this extension when its hash is the written one or the announced
 * one (`nextHash`), or when it already holds the new values.
 *
 * NFR-3: the index names the text that the file holds at each moment. So it
 * holds `announced` before the file changes, which names the held text and the
 * new one, then `stored` once the file changed, or `kept` when the file could
 * not change. `announced` is the given object for a text that stays, and so is
 * `stored` when nothing changed at all.
 */
export function nextOptionBody(
  stored: AgentOptionBody,
  body: string,
  options: ResolvedOptions,
):
  | {
      readonly body: string;
      readonly announced: AgentOptionBody;
      readonly stored: AgentOptionBody;
      readonly kept: AgentOptionBody;
    }
  | undefined {
  const { template, writtenHash, nextHash } = stored;
  const filled = fillAgentOptions(template, options);
  const filledHash = hashOf(filled);
  const heldHash = hashOf(body);
  if (heldHash === filledHash) {
    const isSettled = writtenHash === filledHash && nextHash === undefined;
    const settled = isSettled ? stored : { template, writtenHash: filledHash };
    return { body, announced: stored, stored: settled, kept: settled };
  }

  if (heldHash !== writtenHash && heldHash !== nextHash) {
    return undefined;
  }

  return {
    body: filled,
    announced: { template, writtenHash: heldHash, nextHash: filledHash },
    stored: { template, writtenHash: filledHash },
    kept: { template, writtenHash: heldHash },
  };
}
