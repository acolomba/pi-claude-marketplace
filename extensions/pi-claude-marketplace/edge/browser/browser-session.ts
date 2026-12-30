/** @fileoverview What the browsers of one extension load share, also after one of them closes. */

import type { FetchedSource } from "../../orchestrators/plugin/fetch.ts";
import type { ShownOffer } from "../../orchestrators/plugin/omitted-parts.ts";
import type { PluginInfoRow } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { MarketCommand } from "./market-command.ts";
import type { Work } from "./operation.ts";
import type {
  BulkChange,
  BulkFetch,
  BulkInstall,
  PluginBrowser,
  PluginChange,
} from "./plugin-browser.ts";
import type { PluginName } from "./selection.ts";

/** What an operation was asked to do, without the preview that the user confirmed. */
export type Selection =
  Omit<PluginChange, "expectedRemoval"> | BulkFetch | BulkChange | BulkInstall | MarketCommand;

/**
 * PBL-07: what an update may leave out. Either no more than its form showed, or `any` part:
 * the form of several plugins shows none, so its Partial covers whatever each one loses.
 */
export type UpdateConsent = ShownOffer | "any";

/** What the user saw and accepted before an install. */
export interface ConfirmedOffer {
  /** What Info said of it. Nothing when nobody could read it. */
  readonly info: PluginInfoRow | undefined;
  /** The scope of the marketplace, and the key of its source. */
  readonly scope: Scope;
  readonly sourceKey: string;
  /**
   * Whether the user checked Partial. Only a command that makes a dependency explicit
   * has this, because its own Partial follows the installed copy and is no consent.
   */
  readonly wantsPartial?: boolean;
}

/** The result of one operation. Its texts are safe to show. */
export interface Message {
  readonly id: number;
  /** The first line is the result. The others say more on the page of the message. */
  readonly lines: readonly string[];
  readonly isError: boolean;
  readonly scopes: readonly Scope[];
  /** The typed form, to read only. An operation uses `selection`. */
  readonly commands: readonly string[];
  readonly selection:
    | Selection
    | {
        readonly action: "reset";
        readonly recovery?: true;
        readonly scope: Scope | undefined;
        readonly remaining: readonly Scope[];
        readonly keepData: boolean;
        readonly partial?: undefined;
        readonly plugin?: undefined;
        readonly marketplace?: undefined;
      }
    | {
        readonly action: "import";
        readonly remaining: readonly Scope[];
        readonly scope: Scope | undefined;
        readonly partial?: undefined;
        readonly plugin?: undefined;
        readonly marketplace?: undefined;
      }
    | {
        readonly action: "apply";
        readonly remaining?: readonly Scope[];
        readonly scope: Scope | undefined;
        readonly partial?: undefined;
        readonly plugin?: undefined;
        readonly marketplace?: undefined;
      }
    | {
        readonly action: "autoapply";
        readonly scope: Scope;
        readonly local: boolean;
        readonly value: "on" | "off" | "inherit";
        readonly partial?: undefined;
        readonly plugin?: undefined;
        readonly marketplace?: undefined;
      }
    | {
        readonly action: "configure";
        readonly partial?: undefined;
        readonly plugin: string;
        readonly marketplace: string;
        readonly scope: Scope;
      };
  /** The scope of the row that the user started from. An operation on several plugins has no row. */
  readonly from: Scope | undefined;
  /** Whether the operation is one to try again, if the current data allow it (PBO-05). */
  readonly mayRetry: boolean;
  /**
   * The sources that a fetch of several plugins did not get. Without it, the fetch named
   * none. Of an install of several plugins, those that failed or did not start.
   */
  readonly unfinished: readonly FetchedSource[] | undefined;
  /** The plugins of a batch that need Partial. Nobody agreed to what each one leaves out. */
  readonly needing?: readonly PluginName[] | undefined;
  /** Only an install has one. */
  readonly confirmed?: ConfirmedOffer | undefined;
  /**
   * The consent to an update of one plugin, which a new attempt has too. Nothing after an end
   * that asks the user again.
   */
  readonly shownOffer?: UpdateConsent | undefined;
  /** The only plugin that an install of several ones installed. */
  readonly installed?: PluginName | undefined;
}

export interface BrowserSession {
  /** The last successful dry run in each scope, until its prune succeeds. */
  readonly prunePreviews: Map<Scope, ReadonlySet<string>>;
  /** Whether a change waits for a reload of Pi. */
  readonly reloadDue: boolean;
  /** Every result, newest first. Each change makes a new list. */
  readonly messages: readonly Message[];
  /**
   * The operation that runs, until its result shows. It outlives its browser,
   * because Pi can open another one during a model turn (PBO-02).
   */
  work: Work | undefined;
  /** The browser that is open now. */
  view: PluginBrowser | undefined;
  changed(): void;
  /** Returns the id of the new message. */
  add(message: Omit<Message, "id">): number;
  /** Gives a message other lines, unless it is gone. */
  amend(id: number, lines: readonly string[]): void;
  retireRetry(id: number): void;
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
    prunePreviews: new Map(),
    get reloadDue() {
      return reloadDue;
    },
    get messages() {
      return messages;
    },
    work: undefined,
    view: undefined,
    changed() {
      reloadDue = true;
    },
    add(message) {
      const id = nextId++;
      const { selection } = message;
      if (
        selection.action === "apply" ||
        selection.action === "import" ||
        selection.action === "reset"
      ) {
        messages = messages.map((older) => {
          const prior = older.selection;
          if (!older.mayRetry || prior.action !== selection.action || !prior.remaining) {
            return older;
          }

          const remaining = prior.remaining.filter((scope) => !message.scopes.includes(scope));
          return { ...older, mayRetry: remaining.length > 0, selection: { ...prior, remaining } };
        });
      }

      if (selection.action === "autoapply") {
        messages = messages.map((older) => {
          const prior = older.selection;
          const sameFile =
            prior.action === "autoapply" &&
            prior.scope === selection.scope &&
            prior.local === selection.local;
          return sameFile && older.mayRetry ? { ...older, mayRetry: false } : older;
        });
      }

      messages = [{ ...message, id }, ...messages];
      return id;
    },
    amend(id, lines) {
      messages = messages.map((message) => (message.id === id ? { ...message, lines } : message));
    },
    retireRetry(id) {
      messages = messages.map((message) =>
        message.id === id ? { ...message, mayRetry: false } : message,
      );
    },
    dismiss(id) {
      messages = messages.filter((message) => message.id !== id);
    },
    clear() {
      messages = [];
    },
  };
}
