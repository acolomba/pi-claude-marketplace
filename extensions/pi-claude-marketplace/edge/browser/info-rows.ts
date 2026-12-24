/** @fileoverview What the browser says about a plugin: its identity, its support and its needs. */
import { caption, clean } from "./browser-text.ts";

import type { HookSummaryEntry } from "../../shared/concerns/hooks.ts";
import type { PluginInfoRow } from "../../shared/notification-types.ts";
import type { DocumentLine } from "./browser-text.ts";
import type { PluginEntry } from "./plugin-browser.ts";

export const marks = {
  available: "○",
  remote: "◌",
  "partially-available": "⊖",
  unavailable: "⊘",
  installed: "●",
  disabled: "◍",
  upgradable: "●",
  "partially-installed": "◉",
  "partially-upgradable": "●",
};

/** A listed plugin with what the info command read about it. */
export interface InspectedPlugin {
  readonly plugin: PluginEntry;
  readonly info: PluginInfoRow;
}

/** Writes a status as words. A list row keeps its hyphen. */
export function statusWords(plugin: PluginEntry): string {
  return plugin.status.replaceAll("-", " ");
}

export function pluginId(plugin: PluginEntry): string {
  return clean(plugin.name) + "@" + clean(plugin.marketplace);
}

/** The kinds of which Pi runs at least one component. */
function supportedKinds(info: PluginInfoRow): string[] {
  if (!info.componentsResolved) {
    return [];
  }

  const { hooks, mcp, ...others } = info.components;
  const kept = {
    ...others,
    hooks: hooks?.filter((hook) => !("kind" in hook)),
    mcp: mcp?.filter((server) => server.unsupportedFeature === undefined),
  };
  return Object.entries(kept)
    .filter(([, values]) => values?.length)
    .map(([kind]) => kind)
    .sort((a, b) => Number(b === "skills") - Number(a === "skills") || a.localeCompare(b))
    .map((kind) => (kind === "mcp" ? "MCP servers" : caption(kind)));
}

/**
 * Whether Pi leaves a hook out. The flag of a lenient entry speaks of its event
 * alone. A hook on a supported event is left out only when a reason says so.
 */
function isLeftOut(hook: HookSummaryEntry, { reasons }: PluginInfoRow): boolean {
  return "kind" in hook && (!hook.supported || reasons?.includes("unsupported hooks") === true);
}

/** The hooks and servers that Pi leaves out, with the feature that blocks a server. */
function leftOut(info: PluginInfoRow): { readonly name: string; readonly feature?: string }[] {
  if (!info.componentsResolved) {
    return [];
  }

  const hooks = (info.components.hooks ?? [])
    .filter((hook) => isLeftOut(hook, info))
    .map((hook) => {
      const matcher = "matcher" in hook && hook.matcher ? "(" + clean(hook.matcher) + ")" : "";
      return { name: "Hook: " + clean(hook.event) + matcher };
    });
  const servers = (info.components.mcp ?? []).flatMap(({ name, unsupportedFeature }) => {
    // The info command writes `plugin:<plugin>:<server>`.
    const server = name.split(":").slice(2).join(":");
    return unsupportedFeature === undefined
      ? []
      : [{ name: "MCP server: " + clean(server), feature: clean(unsupportedFeature) }];
  });
  return [...hooks, ...servers];
}

/** Names on one row what Pi runs and what it leaves out. */
export function componentSummary({ plugin, info }: InspectedPlugin): string {
  const kept = supportedKinds(info).join(", ");
  const lost = leftOut(info)
    .map(({ name }) => name)
    .join(", ");
  if (!kept) {
    return lost && "Unsupported components: " + lost;
  }

  const lead = plugin.installed ? "Installed components: " : "Components: ";
  return lead + kept + (lost && " · unsupported: " + lost);
}

/** The hooks and servers that Pi leaves out, then every reason of the plugin's row. */
function problemRows({ info }: InspectedPlugin): DocumentLine[] {
  return [
    ...leftOut(info).map(
      ({ name, feature }) =>
        "⊖ " + name + " · unsupported" + (feature === undefined ? "" : " \u2014 " + feature),
    ),
    ...(info.reasons ?? []).map((reason) => ({ inspection: "⊘ " + clean(reason) })),
  ];
}

/** What stays unknown before a fetch, and what an install cannot change. */
function limitRows({ status }: PluginEntry): DocumentLine[] {
  if (status === "remote") {
    return ["Compatibility unknown until the source is fetched."];
  }

  return status === "unavailable" ? ["Partial cannot override this unavailable result."] : [];
}

/** The lines of Info, or of the offer in the install form. */
export function infoRows(detail: InspectedPlugin, mode: "info" | "install"): DocumentLine[] {
  const { plugin, info } = detail;
  const version = "Version: " + clean(plugin.version ?? "unknown");
  const state = "Status: " + statusWords(plugin);
  const title = marks[plugin.status] + " " + pluginId(plugin);
  const description =
    clean(info.description ?? plugin.description ?? "") || "No description provided.";
  const supported = supportedKinds(info).map((kind) => kind + " · supported");
  const notes = (info.notes ?? []).map(clean);
  if (mode === "install") {
    return [title, state + " · " + version, ...supported, ...notes, description];
  }

  const dependencies = (info.dependencies ?? []).map(clean).join(", ");
  return [
    { inspection: title + " [" + plugin.scope + "]" },
    version,
    state,
    description,
    ...supported,
    ...problemRows(detail),
    ...notes,
    ...(dependencies ? ["Dependencies: " + dependencies] : []),
    ...limitRows(plugin),
  ];
}
