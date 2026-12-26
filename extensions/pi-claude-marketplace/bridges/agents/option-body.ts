// bridges/agents/option-body.ts
//
// D-PO2-05: pi-subagents reads a generated agent file itself, so the file's
// text holds the values of the options that it names. The agents index stores
// the finished text with its references, the template, and the hash of the text
// as it was written. From these two a session start can write the file again
// when a value changed, and can tell a text that the user edited.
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
 * `options`, or `undefined` when the user edited the text. Both come back as
 * they are when nothing changed. A text that already holds the new values gets
 * only its hash corrected: an earlier run stopped before it saved the index.
 */
export function nextOptionBody(
  stored: AgentOptionBody,
  body: string,
  options: ResolvedOptions,
): { readonly body: string; readonly stored: AgentOptionBody } | undefined {
  const filled = fillAgentOptions(stored.template, options);
  const filledHash = hashOf(filled);
  const heldHash = hashOf(body);
  if (heldHash === filledHash) {
    return {
      body,
      stored: stored.writtenHash === filledHash ? stored : { ...stored, writtenHash: filledHash },
    };
  }

  return heldHash === stored.writtenHash
    ? { body: filled, stored: { ...stored, writtenHash: filledHash } }
    : undefined;
}
