/** @fileoverview Installs several plugins, each with its own typed install (PBL-05). */

import assert from "node:assert/strict";

import { caption, clean } from "./browser-text.ts";
import { chosenOptions, type InstallOptions, needsPartial } from "./install-form.ts";
import { installScopes, same } from "./retry.ts";

import type { Scope } from "../../shared/types.ts";
import type { FetchEnd } from "./operation.ts";
import type {
  BrowserResult,
  MarketplaceEntry,
  OfferCheck,
  PluginChange,
  PluginEntry,
} from "./plugin-browser.ts";
import type { PluginName } from "./selection.ts";

function marketIn(
  markets: readonly MarketplaceEntry[],
  name: string,
  scope: Scope,
): MarketplaceEntry | undefined {
  return markets.find((m) => m.name === name && m.scope === scope);
}

function entryIn(
  markets: readonly MarketplaceEntry[],
  plugin: PluginName,
  scope: Scope,
): PluginEntry | undefined {
  return marketIn(markets, plugin.marketplace, scope)?.plugins.find((p) => same(p, plugin));
}

/** The scopes that every member permits. One member has those of its own page. */
export function batchScopes(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
): readonly Scope[] {
  const [only] = members;
  if (only && members.length === 1) {
    return installScopes(markets, only);
  }

  // Project takes a marketplace of User when it has none.
  const isInUser = members.every((p) => marketIn(markets, p.marketplace, "user"));
  return isInUser ? ["project", "user"] : ["project"];
}

/** TUI-S78: `shown` is the scope of the marketplace whose page opened the form. */
export function startScope(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  shown: Scope | undefined,
): Scope {
  const holds = (scope: Scope) => members.every((p) => entryIn(markets, p, scope)?.installed);
  const start = shown ?? (holds("user") && !holds("project") ? "project" : "user");
  const [first = start, ...others] = batchScopes(markets, members);
  return others.includes(start) ? start : first;
}

/** Whether a scope declares a marketplace of the members in Local alone. Base cannot use it. */
export function isLocalOnly(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  scope: Scope,
): boolean {
  return members.some((p) => marketIn(markets, p.marketplace, scope)?.layer === " (Local)");
}

/**
 * TUI-S82: names the scope of an installation when the user saw a member in the
 * other one. `shown` is the scope of the marketplace whose page opened the form.
 */
export function batchPlace(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  scope: Scope,
  shown: Scope | undefined,
): string {
  const other = scope === "project" ? "user" : "project";
  const isApart =
    shown === other ||
    members.some((p) => {
      const entry = entryIn(markets, p, other);
      return entry && (entry.installed || shown === undefined);
    });
  return isApart ? " in " + caption(scope) + " scope" : "";
}

/** One plugin of a batch, as the user saw it at the press of the last row. */
export interface BatchStep {
  readonly command: PluginChange;
  readonly check: OfferCheck;
  /** Whether the plugin needs a Partial that is off, so that no command runs. */
  readonly lacksPartial: boolean;
}

/**
 * Fixes what runs for each member. `--partial` goes only to a plugin whose
 * omissions the user could read. A remote one runs without it (PBL-03).
 */
export function planBatch(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  { scope, local, partial, mapModel }: InstallOptions & Pick<PluginChange, "scope" | "local">,
): readonly BatchStep[] {
  const isLocal = local === true || isLocalOnly(markets, members, scope);
  return members.map(({ name, marketplace }) => {
    const source = marketIn(markets, marketplace, scope) ?? marketIn(markets, marketplace, "user");
    assert.ok(source, "a permitted scope has a source for each member");
    const status = source.plugins.find((p) => same(p, { name, marketplace }))?.status;
    const options = chosenOptions({ partial: partial && status !== "remote", mapModel });
    return {
      command: { action: "install", plugin: name, marketplace, scope, local: isLocal, ...options },
      check: { target: scope, source },
      lacksPartial: !partial && status !== undefined && needsPartial(status),
    };
  });
}

/** How the install of one member ended. */
export interface BatchEnd {
  readonly plugin: PluginName;
  readonly kind: "installed" | "already installed" | "failed" | "needs-partial" | "unavailable";
  /** What its message says about it. */
  readonly lines: readonly string[];
  readonly reload: boolean;
}

function endOf(plugin: PluginName, result: BrowserResult): BatchEnd {
  const { problem, outcome, text, failure, notes = [], reload } = result;
  const lead = plugin.name + "@" + plugin.marketplace + ": ";
  if (problem === "installed") {
    return { plugin, kind: "already installed", lines: [], reload };
  }

  // A result without a row, or with one that says nothing about the install, is a failure.
  const kind = outcome?.kind === "partial" ? "installed" : (outcome?.kind ?? "failed");
  const reason = failure ? failure.reason + "." : text;
  const lines = [
    ...(kind === "failed" ? [lead + reason, ...(failure?.causes ?? [])] : []),
    ...notes.map((note) => lead + note),
  ];
  return { plugin, kind, lines, reload };
}

/**
 * Runs the installs one after the other, because two would compete for the lock
 * of one state file. One that fails stops no other and undoes none.
 */
export async function runBatch(
  steps: readonly BatchStep[],
  perform: (command: PluginChange, check: OfferCheck) => Promise<BrowserResult>,
): Promise<readonly BatchEnd[]> {
  const ends: BatchEnd[] = [];
  // The first install into Project takes the marketplace of User along (D-MF-04).
  const added = new Set<string>();
  for (const { command, check, lacksPartial } of steps) {
    const plugin = { name: command.plugin, marketplace: command.marketplace };
    if (lacksPartial) {
      ends.push({ plugin, kind: "needs-partial", lines: [], reload: false });
      continue;
    }

    const unexpected = { text: "Command failed unexpectedly.", info: undefined };
    // eslint-disable-next-line no-await-in-loop -- The installs share the state lock of a scope.
    const result = await perform(
      command,
      added.has(plugin.marketplace) ? { ...check, isAdded: true } : check,
    ).catch(() => ({
      ...unexpected,
      success: false,
      reload: false,
    }));
    const end = endOf(plugin, result);
    ends.push(end);
    if (end.kind === "installed" && check.source.scope !== check.target) {
      added.add(plugin.marketplace);
    }
  }

  return ends;
}

/** The plugins that the target scope has now. Without an installation, the checks stay. */
export function takenBy(ends: readonly BatchEnd[]): readonly PluginName[] {
  return ends.some(({ kind }) => kind === "installed")
    ? ends
        .filter(({ kind }) => kind === "installed" || kind === "already installed")
        .map(({ plugin }) => plugin)
    : [];
}

/** Names at most three plugins. */
function listOf(plugins: readonly PluginName[]): string {
  const names = plugins.slice(0, 3).map(({ name }) => clean(name));
  const rest = plugins.length - names.length;
  return names.join(", ") + (rest > 0 ? " and " + String(rest) + " more" : "");
}

/** The result of a batch. `place` names the scope, or is empty (TUI-S82). */
export function batchText(ends: readonly BatchEnd[], place: string): FetchEnd {
  const of = (wanted: BatchEnd["kind"]) =>
    ends.filter(({ kind }) => kind === wanted).map(({ plugin }) => plugin);
  const installed = of("installed");
  const failed = of("failed");
  const what = installed.length === 1 ? listOf(installed) : String(installed.length) + " plugins";
  const groups = [
    ["Already installed", of("already installed")],
    ["Failed", failed],
    ["Needs Partial", of("needs-partial")],
    ["Unavailable", of("unavailable")],
  ] as const;
  return {
    text: [
      installed.length ? "Installed " + what + place + "." : "Nothing installed.",
      ...groups
        .filter(([, plugins]) => plugins.length)
        .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
    ].join(" "),
    causes: ends.flatMap(({ lines }) => lines),
    isError: !installed.length || failed.length > 0,
  };
}
