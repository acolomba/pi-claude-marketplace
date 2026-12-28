/** @fileoverview How a command about marketplaces ended, read from its rows. */

import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";

import { listOf } from "./batch.ts";
import { caption } from "./browser-text.ts";
import { marketMembers } from "./bulk-outcome.ts";
import { failureOf } from "./change-outcome.ts";
import { omissionNotes } from "./install-outcome.ts";
import { shownSource, shownText } from "./shown-command.ts";

import type { AddFact } from "../../orchestrators/marketplace/add.ts";
import type { TuiPresentation } from "../../shared/notification-dispatch.ts";
import type { ResolvedMarketplace } from "../../shared/notification-resolve.ts";
import type { Scope } from "../../shared/types.ts";
import type { BulkMember } from "./bulk-outcome.ts";
import type { AddCommand, MarketUpdate } from "./market-command.ts";
import type { FetchEnd } from "./operation.ts";
import type { MarketplaceEntry } from "./plugin-browser.ts";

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

/** An add can install dependencies that other plugins were waiting for. */
function dependencyNotes(plugins: ResolvedMarketplace["plugins"]) {
  const installed = [];
  const failed = [];
  const notes = [];
  for (const plugin of plugins) {
    if (plugin.status === "installed" || plugin.status === "partially-installed") {
      installed.push(plugin);
      const parts = omissionNotes(plugin.reasons);
      if (parts.length) {
        notes.push(shownText(plugin.name) + ": " + parts.join(" "));
      }
    } else if (plugin.status === "failed") {
      failed.push(plugin);
    }
  }

  if (installed.length) {
    notes.unshift("Also installed: " + listOf(installed) + ".");
  }

  if (failed.length) {
    notes.push("Could not install: " + listOf(failed) + ".");
  }

  return { notes, failed };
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
    const { notes, failed } = dependencyNotes(row.plugins);
    const failures = failed
      .flatMap((plugin) => failureOf(plugin).causes.map(shown))
      .filter(Boolean);
    return {
      text: [text, ...notes, error].join(" ").trim(),
      causes: [...failures, ...causes],
      isError: failed.length > 0 || error !== "",
      mayRetry: false,
      added,
    };
  }

  const failed = blocks.find((block) => block.status === "failed");
  if (failed) {
    return failedEnd(failed, label, shown);
  }

  const [text = "The command reported no outcome.", ...causes] = linesOf(items, shown);
  return { text, causes, isError: true, mayRetry: true };
}

/** The status alone cannot distinguish a new marketplace from a declaration or a repair. */
function savedText(fact: AddFact, scope?: Scope, local = false, twin = false): string {
  const name = shownText(fact.name);
  const where = scope ? caption(scope) + " scope" : "";
  switch (fact.kind) {
    case "unchanged":
      return "Marketplace " + name + " is already added" + (where ? " in " + where : "") + ".";
    case "declared":
      return (
        "Declared marketplace " +
        name +
        " in " +
        (local ? "Local" : "Base") +
        (twin ? " of " + where : "") +
        "."
      );
    case "repaired":
      return "Marketplace " + name + " was already added. Downloaded it again.";
    case "added":
      return "Added marketplace " + name + (twin ? " in " + where : "") + ".";
  }
}

/** The end of a Bootstrap. */
export function bootstrapEnd(items: readonly TuiPresentation[], fact?: AddFact): MarketEnd {
  const name = BOOTSTRAP_MARKETPLACE_NAME;
  return endOf(items, "Bootstrap", ({ status }) => ({
    name,
    text: savedText(fact ?? { name, kind: status === "added" ? "added" : "unchanged" }),
  }));
}

/**
 * The end of an Add. Its texts name the scope while the other one has a marketplace of the
 * same name. What the command printed can hold the source, and with it a credential.
 */
export function addEnd(
  items: readonly TuiPresentation[],
  { source, scope, local }: Pick<AddCommand, "source" | "scope" | "local">,
  markets: readonly { readonly name: string; readonly scope: Scope; readonly source: string }[],
  fact?: AddFact,
): MarketEnd {
  const duplicate = blocksOf(items).find(
    (row) => row.status === "failed" && row.reasons?.includes("duplicate name"),
  );
  if (duplicate) {
    const record = markets.find((m) => m.name === duplicate.name && m.scope === scope);
    const where = " in " + caption(scope) + " scope";
    const end = record
      ? "added" + where + ", from " + shownSource(record.source)
      : "declared" + where;
    return {
      text: "Another marketplace named " + shownText(duplicate.name) + " is " + end + ".",
      causes: [],
      isError: true,
      mayRetry: false,
    };
  }

  const done = ({ name, status }: ResolvedMarketplace): Done => {
    const twin = markets.some((m) => m.name === name && m.scope !== scope);
    const saved = fact ?? { name, kind: status === "skipped" ? "unchanged" : "added" };
    return { name, text: savedText(saved, scope, local, twin) };
  };

  return endOf(items, "Add marketplace", done, (line) =>
    shownText(line.replaceAll(source, () => shownSource(source))),
  );
}

/** The page names the plugins. The message has one line for each, with its causes. */
function withPlugins(end: MarketEnd, members: readonly BulkMember[], named: boolean): MarketEnd {
  const of = (kind: BulkMember["kind"]) => members.filter((member) => member.kind === kind);
  const changes = of("done").map(({ name, versions }) => ({
    name: named && versions ? name + " " + versions : name,
  }));
  const failed = of("failed");
  const held = of("held");
  const groups = [
    ["Plugins updated", changes],
    ["Content left out", members.filter(({ isPartial }) => isPartial)],
    ["Also installed", of("dependency")],
    ["No longer offered", of("gone")],
    ["Plugins held", held],
    ["Plugins failed", failed],
  ] as const;
  const text = [
    end.text,
    ...groups
      .filter(([, plugins]) => plugins.length)
      .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
  ].join(" ");
  return {
    ...end,
    text: shownText(text),
    causes: [...end.causes, ...members.flatMap(({ lines }) => lines.map(shownText))],
    isError: end.isError || held.length > 0 || failed.length > 0,
    mayRetry: end.mayRetry || failed.length > 0,
  };
}

/** A record replaced under the same name no longer owns the result. */
export function updateEnd(
  items: readonly TuiPresentation[],
  command: MarketUpdate,
  before: readonly Pick<MarketplaceEntry, "name" | "scope" | "sourceKey">[],
  after: readonly Pick<MarketplaceEntry, "name" | "scope" | "sourceKey">[],
): MarketEnd {
  const { marketplace, scope } = command;
  const name = shownText(marketplace);
  const matches = (m: Pick<MarketplaceEntry, "name" | "scope">) =>
    m.name === marketplace && m.scope === scope;
  const row = blocksOf(items)[0];
  if (
    !items.length ||
    !after.some(matches) ||
    before.find(matches)?.sourceKey !== after.find(matches)?.sourceKey ||
    items.some(({ presentation }) => presentation.kind === "marketplace-not-added")
  ) {
    return {
      text: "Marketplace " + name + " is no longer added.",
      causes: [],
      isError: true,
      mayRetry: false,
    };
  }

  if (row?.status === "updated") {
    const members = marketMembers(
      row.plugins.map((plugin) => ({ row: plugin, scope, marketplace })),
    );
    const twin = after.some((m) => m.name === marketplace && m.scope !== scope);
    return withPlugins(
      {
        text:
          "Updated marketplace " + name + (twin ? " in " + caption(scope) + " scope" : "") + ".",
        causes: [],
        isError: false,
        mayRetry: false,
      },
      members,
      true,
    );
  }

  if (row?.status === "skipped" && row.reasons?.includes("up-to-date")) {
    return {
      text: "Marketplace " + name + " is already up to date.",
      causes: [],
      isError: false,
      mayRetry: false,
    };
  }

  if (!row) {
    const [text = "The command reported no outcome.", ...causes] = linesOf(items);
    return { text, causes, isError: true, mayRetry: true };
  }

  return refreshFailure(row, name);
}

function refreshFailure(row: ResolvedMarketplace, name: string): MarketEnd {
  const child = row.plugins.find((p) => "marketplaceSubject" in p && p.marketplaceSubject);
  const reason = (child?.reasons ?? ("reasons" in row ? row.reasons : undefined) ?? []).join(", ");
  const label =
    row.status === "skipped"
      ? "Marketplace " + name + " was not updated"
      : "Update marketplace failed for " + name;
  const causes = (child?.failure?.cause?.causeChain ?? []).map(shownText);
  return { text: label + (reason && ": " + reason) + ".", causes, isError: true, mayRetry: true };
}
