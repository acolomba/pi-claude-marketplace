/** @fileoverview Which plugins are checked for an install, and what ends a check (TUI-S45). */

import { comparePlugins, toggled } from "./browser-list.ts";
import { isInstallable } from "./install-form.ts";
import { same } from "./retry.ts";

import type { MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

export type PluginName = Pick<PluginEntry, "name" | "marketplace">;

/** The checked plugins by name and marketplace name, whichever scope their rows have. */
export type Checked = ReadonlySet<string>;

function keyOf({ name, marketplace }: PluginName): string {
  return JSON.stringify([marketplace, name]);
}

/** Whether a row has a box. A box means that `i` installs its plugin (TUI-S25). */
export function isAddable({ installed, status }: PluginEntry): boolean {
  return !installed && isInstallable(status);
}

export function isChecked(checked: Checked, plugin: PluginName): boolean {
  return checked.has(keyOf(plugin));
}

export function toggleCheck(checked: Checked, plugin: PluginName): Checked {
  return toggled(checked, keyOf(plugin));
}

/**
 * The plugins that `i` installs, in the order of the list, each once. Without a
 * row that has a box, a checked plugin is none of them. `marketplace` keeps only
 * its own plugins.
 */
export function membersOf(
  markets: readonly MarketplaceEntry[],
  checked: Checked,
  marketplace: string | undefined,
): readonly PluginEntry[] {
  if (!checked.size) {
    return [];
  }

  const rows = markets
    .filter(({ name }) => marketplace === undefined || name === marketplace)
    .flatMap(({ plugins }) => plugins.filter((p) => isAddable(p) && isChecked(checked, p)))
    .sort(comparePlugins);
  // Two scopes can offer one plugin.
  return rows.filter((plugin, index) => rows.findIndex((row) => same(row, plugin)) === index);
}

/** How many of the members have no box in the rows of a list. One that is scrolled away has one. */
export function hiddenCount(members: readonly PluginName[], rows: readonly PluginEntry[]): number {
  return members.filter((member) => !rows.some((row) => isAddable(row) && same(row, member)))
    .length;
}

/** Ends the checks of plugins that an install put into a scope, whichever scope that is. */
export function afterInstall(checked: Checked, plugins: readonly PluginName[]): Checked {
  const keys = new Set(plugins.map(keyOf));
  return new Set([...checked].filter((key) => !keys.has(key)));
}

/**
 * The plugins with an installation that the lists did not have before, in any
 * scope. One that shows again because its catalog can be read again is not new.
 */
function arrivals(
  before: readonly MarketplaceEntry[],
  markets: readonly MarketplaceEntry[],
): readonly PluginEntry[] {
  return markets.flatMap(({ name, scope, plugins }) => {
    const old = before.find((market) => market.name === name && market.scope === scope);
    if (old && old.pluginCount === undefined) {
      return [];
    }

    const known = old?.plugins.filter((plugin) => plugin.installed) ?? [];
    return plugins.filter((p) => p.installed && !known.some((plugin) => same(plugin, p)));
  });
}

/**
 * Ends the checks of plugins that nobody can install any more, and of those that
 * came in since `before`: as a dependency, or through another Pi. While a catalog
 * cannot be read, nobody knows that of its plugins, so they stay checked.
 */
export function afterRefresh(
  checked: Checked,
  before: readonly MarketplaceEntry[],
  markets: readonly MarketplaceEntry[],
): Checked {
  const kept = new Set(
    markets.flatMap(({ plugins }) => plugins.filter(isAddable).map((plugin) => keyOf(plugin))),
  );
  const unread = new Set(
    markets.filter(({ pluginCount }) => pluginCount === undefined).map(({ name }) => name),
  );
  return new Set(
    [...afterInstall(checked, arrivals(before, markets))].filter((key) => {
      const [marketplace] = JSON.parse(key) as [string, string];
      return kept.has(key) || unread.has(marketplace);
    }),
  );
}
