/** @fileoverview What the browsers of one extension load share, also after one of them closes. */

import type { Scope } from "../../shared/types.ts";
import type { BulkFetch, PluginSelection } from "./plugin-browser.ts";

/** What an operation was asked to do, without the preview that the user confirmed. */
export type Selection = Omit<PluginSelection, "expectedRemoval"> | BulkFetch;

/** The result of one operation. Its texts are safe to show. */
export interface Message {
  readonly id: number;
  /** The first line is the result. The others say more on the page of the message. */
  readonly lines: readonly string[];
  readonly isError: boolean;
  readonly scopes: readonly Scope[];
  /** The typed form, to read only. An operation uses `selection`. */
  readonly commands: readonly string[];
  readonly selection: Selection;
  /** The scope of the row that the user started from. A fetch of several plugins has no row. */
  readonly from: Scope | undefined;
}

export interface BrowserSession {
  /** Whether a change waits for a reload of Pi. */
  readonly reloadDue: boolean;
  /** Every result, newest first. Each change makes a new list. */
  readonly messages: readonly Message[];
  changed(): void;
  /** Returns the id of the new message. */
  add(message: Omit<Message, "id">): number;
  /** Gives a message other lines, unless it is gone. */
  amend(id: number, lines: readonly string[]): void;
  dismiss(id: number): void;
  clear(): void;
}

/**
 * PBO-06: nothing clears a due reload. Pi reports neither a refused nor a
 * failed reload, and one that succeeds loads the extension again, which makes
 * a new session. PBO-04: the messages live in memory only.
 */
export function createBrowserSession(): BrowserSession {
  let reloadDue = false;
  let messages: readonly Message[] = [];
  let nextId = 0;
  return {
    get reloadDue() {
      return reloadDue;
    },
    get messages() {
      return messages;
    },
    changed() {
      reloadDue = true;
    },
    add(message) {
      const id = nextId++;
      messages = [{ ...message, id }, ...messages];
      return id;
    },
    amend(id, lines) {
      messages = messages.map((message) => (message.id === id ? { ...message, lines } : message));
    },
    dismiss(id) {
      messages = messages.filter((message) => message.id !== id);
    },
    clear() {
      messages = [];
    },
  };
}
