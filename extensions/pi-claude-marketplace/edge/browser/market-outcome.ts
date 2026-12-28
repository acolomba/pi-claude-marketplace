/** @fileoverview How a command about marketplaces ended, read from its rows. */

import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";

import { failureOf } from "./change-outcome.ts";
import { shownText } from "./shown-command.ts";

import type { TuiPresentation } from "../../shared/notification-dispatch.ts";
import type { ResolvedMarketplace } from "../../shared/notification-resolve.ts";
import type { FetchEnd } from "./operation.ts";

/** The result of a command about marketplaces. Its texts are safe to show. */
export interface MarketEnd extends FetchEnd {
  /** Whether the same command can still do what it did not do (PBO-05). */
  readonly mayRetry: boolean;
}

function blocksOf(items: readonly TuiPresentation[]): readonly ResolvedMarketplace[] {
  return items.flatMap(({ presentation }) =>
    presentation.kind === "cascade" ? presentation.marketplaces : [],
  );
}

/** What the command said, line by line, with the causes of an error that it did not expect. */
function linesOf(items: readonly TuiPresentation[]): readonly string[] {
  return items
    .flatMap(({ presentation, text = "" }) => [
      ...text.split("\n"),
      ...(presentation.kind === "internal-error" ? presentation.cause.causeChain : []),
    ])
    .map(shownText)
    .filter(Boolean);
}

/** A failed row of a marketplace. A row below it can hold its reason and its causes. */
function failedEnd(
  { reasons = [], plugins }: Extract<ResolvedMarketplace, { readonly status: "failed" }>,
  label: string,
): MarketEnd {
  const failures = plugins.filter(({ status }) => status === "failed").map(failureOf);
  const why = [...reasons, ...failures.map(({ reason }) => reason)].join(", ");
  return {
    text: label + " failed" + (why && ": " + why) + ".",
    causes: failures.flatMap(({ causes }) => causes.map(shownText)).filter(Boolean),
    isError: true,
    mayRetry: true,
  };
}

/**
 * The end of a Bootstrap. An error after its row leaves the marketplace added, so the
 * result says both and offers no other attempt.
 */
export function bootstrapEnd(items: readonly TuiPresentation[]): MarketEnd {
  const blocks = blocksOf(items);
  const done = blocks.find(({ status }) => status === "added" || status === "skipped");
  if (done) {
    const errors = items.filter(({ presentation }) => presentation.kind === "internal-error");
    const [error = "", ...causes] = linesOf(errors);
    const text =
      done.status === "added"
        ? "Added marketplace " + BOOTSTRAP_MARKETPLACE_NAME + "."
        : "Marketplace " + BOOTSTRAP_MARKETPLACE_NAME + " is already added.";
    return { text: (text + " " + error).trim(), causes, isError: error !== "", mayRetry: false };
  }

  const failed = blocks.find((block) => block.status === "failed");
  if (failed) {
    return failedEnd(failed, "Bootstrap");
  }

  const [text = "The command reported no outcome.", ...causes] = linesOf(items);
  return { text, causes, isError: true, mayRetry: true };
}
