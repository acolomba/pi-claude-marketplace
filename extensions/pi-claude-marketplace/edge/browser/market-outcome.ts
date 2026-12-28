/** @fileoverview How a command about marketplaces ended, read from its rows. */

import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";

import { caption } from "./browser-text.ts";
import { failureOf } from "./change-outcome.ts";
import { shownSource, shownText } from "./shown-command.ts";

import type { TuiPresentation } from "../../shared/notification-dispatch.ts";
import type { ResolvedMarketplace } from "../../shared/notification-resolve.ts";
import type { Scope } from "../../shared/types.ts";
import type { AddCommand } from "./market-command.ts";
import type { FetchEnd } from "./operation.ts";

/** The result of a command about marketplaces. Its texts are safe to show. */
export interface MarketEnd extends FetchEnd {
  /** Whether the same command can still do what it did not do (PBO-05). */
  readonly mayRetry: boolean;
  /** The name of the marketplace that the scope has now. Without one, its form stays. */
  readonly added?: string;
}

function blocksOf(items: readonly TuiPresentation[]): readonly ResolvedMarketplace[] {
  return items.flatMap(({ presentation }) =>
    presentation.kind === "cascade" ? presentation.marketplaces : [],
  );
}

/** What the command said, line by line, with the causes of an error that it did not expect. */
function linesOf(items: readonly TuiPresentation[], shown = shownText): readonly string[] {
  return items
    .flatMap(({ presentation, text = "" }) => [
      ...text.split("\n"),
      ...(presentation.kind === "internal-error" ? presentation.cause.causeChain : []),
    ])
    .map(shown)
    .filter(Boolean);
}

/** The reasons that stay as long as the source is the same, so another attempt cannot work. */
const lasting = ["duplicate name", "unsupported source"];

/** A failed row of a marketplace. A row below it can hold its reason and its causes. */
function failedEnd(
  { reasons = [], plugins }: Extract<ResolvedMarketplace, { readonly status: "failed" }>,
  label: string,
  shown: typeof shownText,
): MarketEnd {
  const failures = plugins.filter(({ status }) => status === "failed").map(failureOf);
  const why = [...reasons, ...failures.map(({ reason }) => reason)].join(", ");
  return {
    text: label + " failed" + (why && ": " + why) + ".",
    causes: failures.flatMap(({ causes }) => causes.map(shown)).filter(Boolean),
    isError: true,
    mayRetry: !lasting.includes(why),
  };
}

/** The end of a command that added the marketplace `name`, or found it in its scope. */
interface Done {
  readonly name: string;
  readonly text: string;
}

/**
 * How a command that adds a marketplace ended. An error after its row leaves the
 * marketplace added, so the result says both and offers no other attempt.
 */
function endOf(
  items: readonly TuiPresentation[],
  label: string,
  done: (block: ResolvedMarketplace) => Done,
  shown = shownText,
): MarketEnd {
  const blocks = blocksOf(items);
  const row = blocks.find(({ status }) => status === "added" || status === "skipped");
  if (row) {
    const { name: added, text } = done(row);
    const errors = items.filter(({ presentation }) => presentation.kind === "internal-error");
    const [error = "", ...causes] = linesOf(errors, shown);
    const isError = error !== "";
    return { text: (text + " " + error).trim(), causes, isError, mayRetry: false, added };
  }

  const failed = blocks.find((block) => block.status === "failed");
  if (failed) {
    return failedEnd(failed, label, shown);
  }

  const [text = "The command reported no outcome.", ...causes] = linesOf(items, shown);
  return { text, causes, isError: true, mayRetry: true };
}

/** The end of a Bootstrap. */
export function bootstrapEnd(items: readonly TuiPresentation[]): MarketEnd {
  const name = BOOTSTRAP_MARKETPLACE_NAME;
  return endOf(items, "Bootstrap", ({ status }) => ({
    name,
    text:
      status === "added"
        ? "Added marketplace " + name + "."
        : "Marketplace " + name + " is already added.",
  }));
}

/**
 * The end of an Add. Its texts name the scope while the other one has a marketplace of the
 * same name. What the command printed can hold the source, and with it a credential.
 */
export function addEnd(
  items: readonly TuiPresentation[],
  { source, scope }: Pick<AddCommand, "source" | "scope">,
  markets: readonly { readonly name: string; readonly scope: Scope }[],
): MarketEnd {
  const done = ({ name, status }: ResolvedMarketplace): Done => {
    const where = " in " + caption(scope) + " scope.";
    if (status === "skipped") {
      return { name, text: "Marketplace " + shownText(name) + " is already added" + where };
    }

    const isTwin = markets.some((m) => m.name === name && m.scope !== scope);
    return { name, text: "Added marketplace " + shownText(name) + (isTwin ? where : ".") };
  };

  return endOf(items, "Add marketplace", done, (line) =>
    shownText(line.replaceAll(source, () => shownSource(source))),
  );
}
