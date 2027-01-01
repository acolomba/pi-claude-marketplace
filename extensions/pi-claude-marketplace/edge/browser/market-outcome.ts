/** @fileoverview How a command about marketplaces ended, read from its rows. */

import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";
import { redactCredentials } from "../../shared/redact-credentials.ts";

import { listOf } from "./batch.ts";
import { caption } from "./browser-text.ts";
import { marketMembers, omissionWarning } from "./bulk-outcome.ts";
import { failureOf } from "./change-outcome.ts";
import { omissionNotes } from "./install-outcome.ts";
import { autoupdateOf, flipLabel, flipPlace } from "./market-autoupdate.ts";
import { retentionReason } from "./market-removal-text.ts";
import { shownSource, shownText } from "./shown-command.ts";

import type { AddFact } from "../../orchestrators/marketplace/add.ts";
import type { PartialAutoupdate } from "../../orchestrators/marketplace/autoupdate.ts";
import type { RemoveFact, Needers } from "../../orchestrators/marketplace/removal-plan.ts";
import type { TuiPresentation } from "../../shared/notification-dispatch.ts";
import type { ResolvedMarketplace } from "../../shared/notification-resolve.ts";
import type { Scope } from "../../shared/types.ts";
import type { BulkMember } from "./bulk-outcome.ts";
import type {
  AddCommand,
  MarketFlip,
  MarketRemove,
  MarketTarget,
  MarketUpdate,
} from "./market-command.ts";
import type { FetchEnd } from "./operation.ts";
import type { MarketplaceEntry } from "./plugin-browser.ts";

/** The result of a command about marketplaces. Its texts are safe to show. */
export interface MarketEnd extends FetchEnd {
  readonly skippedBootstrap?: true;
  readonly changedPreview?: true;
  /** A fresh record of the same name does not keep the old page open. */
  readonly removedRecord?: true;
  /** Whether the same command can still do what it did not do (PBO-05). */
  readonly mayRetry: boolean;
  /** Only the records this operation could not refresh. */
  readonly retry?: readonly MarketTarget[];
  /** The remaining scope when a bulk switch reaches User after Project. */
  readonly retryFlip?: MarketFlip;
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

/** Keep post-cascade warnings in emission order without treating them as outcomes. */
function withNotices(
  items: readonly MarketItem[],
  read: (outcomes: readonly MarketItem[]) => MarketEnd,
  shown = shownText,
): MarketEnd {
  const notices = [];
  const outcomes = [];
  for (const item of items) {
    const { kind } = item.presentation;
    if (kind === "diagnostic" || kind === "mcp-config-notices") {
      notices.push(item);
    } else {
      outcomes.push(item);
    }
  }

  const end = read(outcomes);
  return { ...end, causes: [...end.causes, ...linesOf(notices, shown)] };
}

/** The reasons that stay as long as the source is the same, so another attempt cannot work. */
const lasting = new Set(["duplicate name", "unsupported source"]);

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
    mayRetry: !lasting.has(why),
  };
}

/** The end of a command that added the marketplace `name`, or found it in its scope. */
interface Done extends Pick<MarketEnd, "skippedBootstrap"> {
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
  return withNotices(items, (rows) => addResult(rows, label, done, shown), shown);
}

function addResult(
  items: readonly TuiPresentation[],
  label: string,
  done: (block: ResolvedMarketplace) => Done,
  shown: typeof shownText,
): MarketEnd {
  const blocks = blocksOf(items);
  const row = blocks.find(({ status }) => status === "added" || status === "skipped");
  if (row) {
    const { name: added, text, ...details } = done(row);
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
      ...details,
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
  return endOf(items, "Bootstrap", ({ status }) => {
    const saved = fact ?? { name, kind: status === "added" ? "added" : "unchanged" };
    return {
      name,
      text: savedText(saved),
      ...(saved.kind === "unchanged" && { skippedBootstrap: true }),
    };
  });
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

  // Notification capture may have already masked only the first part of a query value.
  const displayed = shownSource(source);
  const captured = redactCredentials(source);
  return endOf(items, "Add marketplace", done, (line) =>
    shownText(line.replaceAll(source, () => displayed).replaceAll(captured, () => displayed)),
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
    ["Also installed", of("dependency")],
    ["No longer offered", of("gone")],
    ["Plugins held", held],
    ["Plugins failed", failed],
  ] as const;
  const text = [
    ...omissionWarning(members),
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

/** The result of setting autoupdate. The typed handler names a failed scope in its row. */
export function flipEnd(
  items: readonly TuiPresentation[],
  command: MarketFlip,
  markets: readonly Pick<MarketplaceEntry, "name" | "scope" | "layer" | "autoupdateIn">[],
  fresh = true,
  writes: readonly PartialAutoupdate[] = [],
): MarketEnd {
  const { action, marketplace, scope } = command;
  const rows = blocksOf(items);
  const name = shownText(marketplace ?? "");
  const row = rows[0];
  if (!marketplace && !row && items.length === 1 && items[0]?.presentation.kind === "cascade") {
    return {
      text: "No marketplace declarations to change in " + flipPlace(command) + ".",
      causes: [],
      isError: false,
      mayRetry: false,
    };
  }

  if (items.some(({ presentation }) => presentation.kind === "marketplace-not-added")) {
    return {
      text: "Marketplace " + name + " is no longer added.",
      causes: [],
      isError: true,
      mayRetry: false,
    };
  }

  if (!row) {
    const [text = "The command reported no outcome.", ...causes] = linesOf(items);
    return { text, causes, isError: true, mayRetry: true };
  }

  if (!marketplace || !scope) {
    return bulkFlip(rows, command, writes);
  }

  if (row.status === "failed") {
    const { reason, causes } = reasonOf(row);
    if (
      reason === "marketplace in base layer only" ||
      reason === "marketplace in local layer only"
    ) {
      const gone = command.local ? "Local" : "Base";
      return {
        text: gone + " no longer declares " + name + ".",
        causes: [],
        isError: true,
        mayRetry: false,
      };
    }

    const text = flipLabel(action) + " failed for " + name + (reason && ": " + reason) + ".";
    return { text, causes, isError: true, mayRetry: true };
  }

  return namedFlip(row, { ...command, marketplace, scope }, markets, fresh);
}

function bulkFlip(
  rows: readonly ResolvedMarketplace[],
  command: MarketFlip,
  writes: readonly PartialAutoupdate[],
): MarketEnd {
  const failed = rows.find((row) => row.status === "failed");
  if (!failed) {
    const text = bulkFlipText(rows, command);
    return { text, causes: [], isError: false, mayRetry: false };
  }

  // A lock error can have the name (unknown). The scope on the row is authoritative.
  const { reason, causes } = reasonOf(failed);
  const { scope } = failed;
  const both = !command.scope;
  const project = rows.filter((row) => row.scope === "project");
  const done =
    both && scope === "user" && project.length > 0
      ? bulkFlipText(project, { ...command, scope: "project" }) + " "
      : "";
  const completed = rows.filter(
    (row) =>
      row.scope === scope &&
      (row.status === "autoupdate enabled" || row.status === "autoupdate disabled"),
  );
  const partial = completed.length
    ? bulkFlipText(completed, { ...command, scope }, true) + " "
    : "";
  const changed = writes.map((write) => partialText(write, command)).join("");
  const start = done || partial || changed ? "Failed" : flipLabel(command.action) + " failed";
  const rest = both && scope === "project" ? " Not started: User scope." : "";
  const text =
    done +
    partial +
    changed +
    start +
    " in " +
    caption(scope) +
    " scope" +
    (reason && ": " + reason) +
    "." +
    rest;
  return {
    text,
    causes,
    isError: true,
    mayRetry: true,
    ...(both && scope === "user" && { retryFlip: { ...command, scope } }),
  };
}

function partialText({ name, local }: PartialAutoupdate, command: MarketFlip): string {
  const enable = command.action === "marketplace autoupdate";
  const layer = local ? "Local" : "Base";
  const changed =
    layer + (enable ? " enabled" : " disabled") + " autoupdate for " + shownText(name) + ". ";
  const override = "Local still keeps it " + (enable ? "off. " : "on. ");
  return changed + (local ? "Base did not change. " : override);
}

function bulkFlipText(
  rows: readonly ResolvedMarketplace[],
  command: MarketFlip,
  nameChanges = false,
): string {
  const enable = command.action === "marketplace autoupdate";
  const already = "Autoupdate is already " + (enable ? "on" : "off");
  const changed = (enable ? "Enabled" : "Disabled") + " autoupdate";
  const words = rows.every((row) => row.status === "skipped") ? already : changed;
  const names = nameChanges ? ": " + rows.map(({ name }) => shownText(name)).join(", ") : "";
  return words + " in " + flipPlace(command) + names + ".";
}

function namedFlip(
  row: ResolvedMarketplace,
  command: MarketFlip & { marketplace: string; scope: Scope },
  markets: readonly Pick<MarketplaceEntry, "name" | "scope" | "layer" | "autoupdateIn">[],
  fresh: boolean,
): MarketEnd {
  const { action, marketplace, scope } = command;
  const name = shownText(marketplace);
  const enable = action === "marketplace autoupdate";
  const twin = markets.some((m) => m.name === marketplace && m.scope !== scope);
  const record = markets.find((m) => m.name === marketplace && m.scope === scope);
  let where = twin ? " in " + caption(scope) + " scope" : "";
  let override = "";
  if (record?.layer === "both") {
    where = command.local ? " in Local" : " in Base";
    if (fresh && !command.local && autoupdateOf(record) !== enable) {
      override = enable ? " Local keeps it off." : " Local keeps it on.";
    }
  }

  const value = enable ? "on" : "off";
  const verb = enable ? "Enabled" : "Disabled";
  const words =
    row.status === "skipped"
      ? "Autoupdate for " + name + " is already " + value
      : verb + " autoupdate for " + name;
  return { text: words + where + "." + override, causes: [], isError: false, mayRetry: false };
}

/** A record replaced under the same name no longer owns the result. */
export function updateEnd(
  items: readonly MarketItem[],
  command: MarketUpdate,
  before: readonly Pick<MarketplaceEntry, "name" | "scope" | "sourceKey">[],
  after: readonly Pick<MarketplaceEntry, "name" | "scope" | "sourceKey">[],
): MarketEnd {
  return withNotices(items, (rows) => updateResult(rows, command, before, after));
}

function updateResult(
  items: readonly MarketItem[],
  command: MarketUpdate,
  before: readonly MarketRecord[],
  after: readonly MarketRecord[],
): MarketEnd {
  const { marketplace, scope } = command;
  if (!marketplace || !scope) {
    return setEnd(items, command, before, after);
  }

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
    return completedUpdate(
      withPlugins(
        {
          text:
            "Updated marketplace " + name + (twin ? " in " + caption(scope) + " scope" : "") + ".",
          causes: [],
          isError: false,
          mayRetry: false,
        },
        members,
        true,
      ),
      items,
    );
  }

  if (row?.status === "skipped" && row.reasons?.includes("up-to-date")) {
    return completedUpdate(
      {
        text: "Marketplace " + name + " is already up to date.",
        causes: [],
        isError: false,
        mayRetry: false,
      },
      items,
    );
  }

  if (!row) {
    const [text = "The command reported no outcome.", ...causes] = linesOf(items);
    return { text, causes, isError: true, mayRetry: true };
  }

  return refreshFailure(row, name);
}

// Dependency installation can throw after the marketplace has reported its refresh.
function completedUpdate(end: MarketEnd, items: readonly MarketItem[]): MarketEnd {
  const [failure, ...causes] = linesOf(dispatchErrors(items));
  return failure
    ? {
        ...end,
        text: end.text + " " + failure,
        causes: [...end.causes, ...causes],
        isError: true,
        mayRetry: true,
      }
    : end;
}

function refreshFailure(row: ResolvedMarketplace, name: string): MarketEnd {
  const { reason, causes } = reasonOf(row);
  const label =
    row.status === "skipped"
      ? "Marketplace " + name + " was not updated"
      : "Update marketplace failed for " + name;
  return { text: label + (reason && ": " + reason) + ".", causes, isError: true, mayRetry: true };
}

/** A command that failed before producing a marketplace row still belongs to its target. */
export interface MarketItem extends TuiPresentation {
  readonly target?: Pick<MarketTarget, "marketplace" | "scope">;
}

type MarketRecord = Pick<MarketplaceEntry, "name" | "scope" | "sourceKey">;

interface Refresh {
  readonly name: string;
  readonly kind: "updated" | "current" | "kept" | "failed" | "gone" | "pending";
  readonly members: readonly BulkMember[];
  readonly lines: readonly string[];
  readonly reason?: string;
  readonly retry?: MarketTarget;
  readonly interrupted?: true;
}

function reasonOf(row: ResolvedMarketplace) {
  const child = row.plugins.find((p) => "marketplaceSubject" in p);
  const reason = (child?.reasons ?? ("reasons" in row ? row.reasons : undefined) ?? []).join(", ");
  const causes = (child?.failure?.cause?.causeChain ?? []).map(shownText);
  return { reason, causes };
}

function dispatchErrors(items: readonly MarketItem[]): readonly MarketItem[] {
  return items.filter(
    ({ isOutcome, severity, presentation }) =>
      isOutcome && severity === "error" && presentation.kind !== "cascade",
  );
}

/** A missing row can mean the command stopped before this record. */
function refreshOf(
  record: MarketRecord,
  after: readonly MarketRecord[],
  items: readonly MarketItem[],
  rows: readonly ResolvedMarketplace[],
): Refresh {
  const { name: marketplace, scope, sourceKey } = record;
  const same = (m: Pick<MarketRecord, "name" | "scope">) =>
    m.name === marketplace && m.scope === scope;
  const id = shownText(marketplace) + " [" + scope + "]";
  const name = after.some((m) => m.name === marketplace && m.scope !== scope)
    ? id
    : shownText(marketplace);
  const row = rows.find(same);
  const thrown = dispatchErrors(items).filter(
    ({ target }) => target?.marketplace === marketplace && target.scope === scope,
  );
  const latest = after.find(same);
  if (!latest) {
    return { name, kind: "gone", members: [], lines: [id + ": no longer added."] };
  }

  if (latest.sourceKey !== sourceKey) {
    return {
      name,
      kind: "failed",
      reason: "source changed",
      members: [],
      lines: [id + ": source changed. Select the new source to update it."],
    };
  }

  const retry = { marketplace, scope, sourceKey };

  if (!row && !thrown.length) {
    return { name, kind: "pending", members: [], lines: [id + ": not started."], retry };
  }

  if (row?.status === "updated") {
    const members = marketMembers(
      row.plugins.map((plugin) => ({ marketplace, scope, row: plugin })),
    );
    return {
      name,
      kind: "updated",
      members,
      lines: [id + ": updated.", ...linesOf(thrown)],
      ...(thrown.length > 0 && { interrupted: true }),
      ...((thrown.length || members.some((m) => m.kind === "failed")) && { retry }),
    };
  }

  if (row?.status === "skipped" && row.reasons?.includes("up-to-date")) {
    return {
      name,
      kind: "current",
      members: [],
      lines: linesOf(thrown),
      ...(thrown.length > 0 && { retry, interrupted: true }),
    };
  }

  const { reason, causes } = row ? reasonOf(row) : dispatchFailure(thrown);
  const kind = row?.status === "skipped" ? "kept" : "failed";
  const why = reason || "update failed";
  return { name, kind, reason: why, lines: [id + ": " + why + ".", ...causes], members: [], retry };
}

function dispatchFailure(items: readonly MarketItem[]) {
  const [summary = "Command failed unexpectedly", ...causes] = linesOf(items);
  return { reason: summary.replace(/\.$/u, ""), causes };
}

function setText(results: readonly Refresh[], scope: Scope | undefined): string {
  const where = scope ? caption(scope) + " scope" : "both scopes";
  if (!results.length) {
    return "Nothing to update: no marketplaces" + (scope ? " in " + where : "") + ".";
  }

  const of = (kind: Refresh["kind"]) => results.filter((result) => result.kind === kind);
  const updated = of("updated");
  const current = of("current");
  if (current.length === results.length) {
    return "The marketplaces of " + where + " are already up to date.";
  }

  if (of("failed").length === results.length) {
    return (
      "Update marketplaces failed: " +
      listOf(results.map(({ name, reason }) => ({ name: name + " (" + String(reason) + ")" }))) +
      "."
    );
  }

  const plural = updated.length === 1 ? "" : "s";
  const first = updated.length
    ? "Updated " + String(updated.length) + " marketplace" + plural + ": " + listOf(updated) + "."
    : "Nothing updated.";
  const groups = [
    ["Already up to date", current],
    ["Not updated", of("kept")],
    ["Failed", of("failed")],
    ["No longer added", of("gone")],
    ["Not started", of("pending")],
  ] as const;
  return [
    first,
    ...groups
      .filter(([, records]) => records.length)
      .map(([label, records]) => label + ": " + listOf(records) + "."),
  ].join(" ");
}

function setEnd(
  items: readonly MarketItem[],
  command: MarketUpdate,
  before: readonly MarketRecord[],
  after: readonly MarketRecord[],
): MarketEnd {
  const rows = blocksOf(items);
  const records = before.filter(({ scope, name }) =>
    command.only
      ? command.only.some((target) => target.marketplace === name && target.scope === scope)
      : !command.scope || command.scope === scope,
  );
  for (const { name, scope } of rows) {
    const same = (m: MarketRecord) => m.name === name && m.scope === scope;
    const added = after.find(same);
    if (added && !records.some(same)) {
      records.push(added);
    }
  }

  const results = records.map((record) => refreshOf(record, after, items, rows));
  const retry = results.flatMap((result) => (result.retry ? [result.retry] : []));
  const error = dispatchErrors(items).filter((item) => !item.target);
  const changed = results.filter((result) => result.kind === "updated");
  const already = changed.length ? " Already updated: " + listOf(changed) + "." : "";
  const failedAfter = results.filter((r) => r.interrupted);
  const later = failedAfter.length
    ? " Command failed unexpectedly for " + listOf(failedAfter) + "."
    : "";
  const text = error.length
    ? dispatchFailure(error).reason + "." + already
    : setText(results, command.scope) + later;
  const causes = [...results.flatMap((result) => result.lines), ...linesOf(error).slice(1)];
  const members = results.flatMap((result) => result.members);
  const named = members.map((member) => {
    const scope = member.target?.scope;
    const twin = scope && members.some((m) => m.name === member.name && m.target?.scope !== scope);
    return twin ? { ...member, name: member.name + " [" + scope + "]" } : member;
  });
  return withPlugins(
    {
      text,
      causes,
      isError:
        !!error.length || !!retry.length || results.some((result) => result.kind === "failed"),
      mayRetry: !!retry.length,
      ...(retry.length && { retry }),
    },
    named,
    false,
  );
}

/** The saved result distinguishes one declaration from the whole marketplace. */
export function removeEnd(
  items: readonly MarketItem[],
  command: MarketRemove,
  markets: readonly Pick<MarketplaceEntry, "name" | "scope">[],
  fact?: RemoveFact,
  needers?: Needers,
): MarketEnd {
  const end = withNotices(items, (rows) => removalResult(rows, command, markets, fact, needers));
  const warnings = items.flatMap(({ presentation }) =>
    presentation.kind === "cascade" ? (presentation.advisories ?? []) : [],
  );
  return { ...end, text: [end.text, ...warnings.map(shownText)].join(" ") };
}

function removalResult(
  items: readonly MarketItem[],
  command: MarketRemove,
  markets: readonly Pick<MarketplaceEntry, "name" | "scope">[],
  fact?: RemoveFact,
  needers?: Needers,
): MarketEnd {
  const { marketplace } = command;
  const name = shownText(marketplace);
  const row = blocksOf(items)[0];
  const done = { isError: false, mayRetry: false, causes: [] };
  if (!fact) {
    return noRemoval(items, name, command);
  }

  const text = removedText(command, markets, fact);
  const causes = (row?.plugins ?? [])
    .filter((p) => p.status === "uninstalled")
    .map(
      (p) =>
        "Uninstalled " +
        shownText(p.name + "@" + marketplace) +
        (p.reasons.includes("workflow kept") ? " (workflow kept)" : "") +
        ".",
    );
  if (needers?.kind === "unknown") {
    const why = needers.declarer
      ? ": the dependencies of " + shownText(needers.declarer) + " cannot be read."
      : ".";
    causes.push("Cannot find out whether other plugins need them" + why);
  }

  const namesLeft =
    needers?.kind === "known"
      ? needers.needers.filter((n) => n.enabled).map((n) => ({ name: shownText(n.key) }))
      : [];
  const warning = namesLeft.length ? " Still needed by " + listOf(namesLeft) + "." : "";
  return {
    ...done,
    text: text + warning,
    causes,
    ...(!fact.layerOnly && !fact.kept.length && { removedRecord: true }),
  };
}

function removedText(
  { marketplace, scope, local }: MarketRemove,
  markets: readonly Pick<MarketplaceEntry, "name" | "scope">[],
  fact: RemoveFact,
): string {
  const name = shownText(marketplace);
  const twin = markets.some((m) => m.name === marketplace && m.scope !== scope);
  const where = twin ? " from " + caption(scope) + " scope" : "";
  const selected = local ? "Local" : "Base";
  const other = local ? "Base" : "Local";
  const place = fact.layerOnly ? " from " + selected : where;
  const stays = fact.layerOnly ? " " + other + " still declares it." : "";
  const names = fact.removed.map((key) => shownText(key.slice(0, -marketplace.length - 1)));
  const many = names.length === 1 ? names.join("") : String(names.length) + " plugins";
  const gone = names.length ? " and uninstalled " + many : "";
  return !fact.layerOnly && fact.kept.length
    ? "Removed the declaration of " +
        name +
        where +
        gone +
        ". It stays listed while " +
        retentionReason(fact.kept, false)
    : "Removed marketplace " + name + place + gone + "." + stays;
}

function failedRemoval(
  plugins: ResolvedMarketplace["plugins"],
  name: string,
  command: MarketRemove,
): MarketEnd | undefined {
  const failed = plugins.filter((p) => p.status === "failed" && !("marketplaceSubject" in p));
  if (!failed.length) {
    return undefined;
  }

  const causes = failed.flatMap((plugin) => {
    const detail = failureOf(plugin);
    return [shownText(plugin.name) + ": " + detail.reason + ".", ...detail.causes.map(shownText)];
  });
  const text = "Remove marketplace failed for " + name;
  const error = { causes, mayRetry: true, isError: true };
  if (failed.some((plugin) => plugin.reasons.includes("dependents remain"))) {
    return { ...error, text: text + ": dependents remain.", changedPreview: true };
  }

  const gone = plugins.filter((p) => p.status === "uninstalled");
  const removed = gone.length ? " Uninstalled: " + listOf(gone) + "." : "";
  if (gone.length && !command.undeclared) {
    causes.push(
      "The configuration still declares the marketplace. The next /claude:plugin apply installs again what is gone.",
    );
  }

  return { ...error, text: text + "." + removed + " Failed: " + listOf(failed) + "." };
}

function noRemoval(items: readonly MarketItem[], name: string, command: MarketRemove): MarketEnd {
  const row = blocksOf(items)[0];
  if (
    row?.status === "removed" ||
    items.some(({ presentation }) => presentation.kind === "marketplace-not-added")
  ) {
    return {
      isError: false,
      mayRetry: false,
      causes: [],
      text: "Marketplace " + name + " is no longer added.",
    };
  }

  if (row?.status === "failed") {
    const members = failedRemoval(row.plugins, name, command);
    if (members) {
      return members;
    }

    const { reason, causes } = reasonOf(row);
    if (reason === "concurrently updated") {
      const gone = row.plugins.filter((plugin) => plugin.status === "uninstalled");
      return {
        isError: true,
        mayRetry: true,
        changedPreview: true,
        causes,
        text:
          "Removal preview changed. Review it again." +
          (gone.length ? " Uninstalled: " + listOf(gone) + "." : ""),
      };
    }

    return {
      text: "Remove marketplace failed for " + name + (reason ? ": " + reason : "") + ".",
      causes,
      isError: true,
      mayRetry: true,
      ...(reason === "unreadable" && { changedPreview: true }),
    };
  }

  const [text = "The command reported no outcome.", ...causes] = linesOf(items);
  return { text, causes, isError: true, mayRetry: true };
}
