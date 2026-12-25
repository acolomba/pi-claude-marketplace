/** @fileoverview The rows of a message in the list of Messages and on its page. */

import { cut, proseRows } from "./browser-text.ts";

import type { Scope } from "../../shared/types.ts";
import type { ListEntry, ScopeChoice } from "./browser-list.ts";
import type { Message } from "./browser-session.ts";

/** The messages of a scope, without a look at their texts (PBC-07). */
export function messagesIn(
  messages: readonly Message[],
  scope: ScopeChoice,
): readonly ListEntry<Message>[] {
  return messages
    .filter(({ scopes }) => scope === "all" || scopes.includes(scope))
    .map((record) => ({ id: String(record.id), record, tall: false }));
}

function scopeTags(scopes: readonly Scope[]): string {
  return scopes.map((scope) => "[" + scope + "]").join(" ");
}

/** The result with its mark, and under it the first command in at most two rows. */
export function messageRows(
  { lines: [line = ""], isError, scopes, commands: [command = "", ...others] }: Message,
  width: number,
): { readonly result: readonly string[]; readonly command: readonly string[] } {
  const text = (isError ? "⊘ " : "✓ ") + line + "  " + scopeTags(scopes);
  const more = others.length ? "  +" + String(others.length) + " more" : "";
  const rows = proseRows(command + more, width - 2);
  return {
    result: proseRows({ inspection: text }, width),
    command:
      rows.length > 2 ? [...rows.slice(0, 1), cut(rows.slice(1).join(" "), width - 2)] : rows,
  };
}

/** Every line, the scopes and every command, each from a row of its own. An empty row ends them. */
export function messagePage(message: Message, width: number): readonly string[] {
  return [
    ...message.lines.flatMap((line) => proseRows(line, width)),
    "Scope: " + scopeTags(message.scopes),
    ...message.commands.flatMap((command) => proseRows(command, width)),
    "",
  ];
}

/** What the question before Clear says about a history of so many messages. */
export function clearQuestion(count: number): readonly string[] {
  const what = count === 1 ? "the one message" : "all " + String(count) + " messages";
  return [
    "Delete " + what + " of the history.",
    "Plugins, marketplaces and their configuration stay as they are.",
  ];
}

/** Keeps what `build` made of each message until the width changes. */
export function perWidth<T>(
  build: (message: Message, width: number) => T,
): (message: Message, width: number) => T {
  const kept = new WeakMap<Message, { readonly width: number; readonly built: T }>();
  return (message, width) => {
    let last = kept.get(message);
    if (last?.width !== width) {
      last = { width, built: build(message, width) };
      kept.set(message, last);
    }

    return last.built;
  };
}
