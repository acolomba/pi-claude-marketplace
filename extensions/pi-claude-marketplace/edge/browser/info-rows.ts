/** @fileoverview What the browser says about a plugin: its identity, its support and its needs. */
import { isDeepStrictEqual } from "node:util";

import { displayLink, displayText } from "../../shared/display-text.ts";

import { caption, clean, shownVersion } from "./browser-text.ts";
import { needsPartial } from "./install-form.ts";
import { versionLine } from "./update-form.ts";

import type { ShownOffer } from "../../orchestrators/plugin/omitted-parts.ts";
import type { InstalledDependents } from "../../orchestrators/plugin/removal-preview.ts";
import type { HookSummaryEntry } from "../../shared/concerns/hooks.ts";
import type { McpServerStatus, PluginInfoRow } from "../../shared/notification-types.ts";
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
  /** The plugins that need it. Only a plugin that the scope has can have some. */
  readonly dependents?: InstalledDependents | undefined;
  /** What the marketplace of an installed plugin offers now, when that was read. */
  readonly offer?: PluginInfoRow | undefined;
  /** The number of the read among those of its browser. A later read has a higher one. */
  readonly order?: number;
}

/** Writes a status as words. A list row keeps its hyphen. */
export function statusWords(plugin: PluginEntry): string {
  return plugin.status.replaceAll("-", " ");
}

const OPTION_REASONS = new Set(["invalid options", "requires config", "unreadable"]);

function optionReasons(plugin: PluginEntry): readonly string[] {
  return plugin.installed
    ? (plugin.reasons ?? []).filter((reason) => OPTION_REASONS.has(reason))
    : [];
}

/** Keeps the option warnings in the order that the installed list gives them. */
export function optionStatus(plugin: PluginEntry): string {
  const reasons = optionReasons(plugin);
  return reasons.length ? "{" + reasons.join(", ") + "}" : "";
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

/** Names a server as its plugin does. The info command writes `plugin:<plugin>:<server>`. */
function serverName(plugin: string, name: string): string {
  return "MCP server: " + clean(name.slice(`plugin:${plugin}:`.length));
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
  const servers = (info.components.mcp ?? []).flatMap(({ name, unsupportedFeature }) =>
    unsupportedFeature === undefined
      ? []
      : [{ name: serverName(info.name, name), feature: clean(unsupportedFeature) }],
  );
  return [...hooks, ...servers];
}

/**
 * Names on one row what Pi runs and what it leaves out. D-PBT-08: the row says what the
 * plugin is, so it is the same for an offer, an installed plugin and a disabled one.
 */
export function componentSummary(info: PluginInfoRow): string {
  const kept = supportedKinds(info).join(", ");
  const lost = leftOut(info)
    .map(({ name }) => name)
    .join(", ");
  if (!kept) {
    return lost && "Unsupported components: " + lost;
  }

  return "Components: " + kept + (lost && " · unsupported: " + lost);
}

/** Shows the declared options without exposing their values. */
function optionRows({ options = [] }: PluginInfoRow): string[] {
  return options.map((option) => {
    const status = option.state.replace("-", " ");
    const reason = "reason" in option ? " · " + clean(option.reason) : "";
    const kind = option.required ? "required" : "optional";
    const sensitive = option.sensitive ? ", sensitive" : "";
    return "Option: " + clean(option.key) + " (" + kind + sensitive + ", " + status + ")" + reason;
  });
}

/** The hooks and servers that Pi leaves out, one on each row. */
export function omissionRows(info: PluginInfoRow): string[] {
  return leftOut(info).map(
    ({ name, feature }) =>
      "⊖ " + name + " · unsupported" + (feature === undefined ? "" : " \u2014 " + feature),
  );
}

/** The reasons of the plugin's row, without the `named` ones that other lines explain. */
function reasonRows(detail: InspectedPlugin, named: readonly string[] = []): DocumentLine[] {
  return (detail.info.reasons ?? [])
    .filter((reason) => reason !== "installs disabled" || !detail.plugin.installed)
    .filter((reason) => !named.includes(reason))
    .map((reason) => ({ inspection: "⊘ " + clean(reason) }));
}

/** The support of an offer. What an install would leave out comes before what it installs. */
function offerRows(detail: InspectedPlugin, supported: readonly string[]): DocumentLine[] {
  const { info } = detail;
  const notes = (info.notes ?? []).map(clean);
  if (!needsPartial(info.status)) {
    return [...supported, ...notes];
  }

  const named = omissionRows(info);
  const reasons = reasonRows(detail);
  // Some omissions, such as an output style, have only a reason.
  return named.length
    ? [...named, ...supported, ...reasons, ...notes]
    : [...reasons, ...supported, ...notes];
}

/** The companion extensions that a plugin needs and Pi has not loaded, or has. */
function companionRows(info: PluginInfoRow, missing: boolean): string[] {
  const requires = info.componentsResolved ? (info.requires ?? []) : [];
  return requires
    .filter((requirement) => requirement.missing === missing)
    .map(({ companion }) =>
      missing
        ? "{requires " + companion + "} Runtime requirement; installation can proceed."
        : "Requires " + companion,
    );
}

/** The states in which a server needs nothing from the user. */
const healthy = new Set<McpServerStatus>(["connected", "cached, connects on first use"]);

/** What each server that Pi writes lacks: a connection, or the value of a variable. */
function runtimeRows(info: PluginInfoRow): string[] {
  const servers = info.componentsResolved ? (info.components.mcp ?? []) : [];
  return servers.flatMap(({ name, status, unsetVariables, withheldVariables }) =>
    [
      ...(status === undefined || healthy.has(status) ? [] : [status]),
      ...(unsetVariables ? ["variables not set: " + unsetVariables.join(", ")] : []),
      ...(withheldVariables ? ["credentials it never gets: " + withheldVariables.join(", ")] : []),
    ].map((fact) => "Runtime: " + serverName(info.name, name) + " · " + clean(fact)),
  );
}

/** The sentence above the description on the page of a plugin, if it needs one. */
export function pageNote({ plugin, info }: InspectedPlugin): string {
  if (plugin.status === "unavailable") {
    return clean(info.reasons?.[0] ?? "Unavailable; see Info.");
  }

  if (needsPartial(plugin.status)) {
    return "Install shows which components Pi will omit.";
  }

  if (plugin.status === "partially-upgradable") {
    return "Update introduces unsupported content; see Info.";
  }

  return plugin.status === "partially-installed"
    ? "Installed without its unsupported content; see Info."
    : "";
}

/** What stays unknown before a fetch, and what an install cannot change. */
function limitRows({ status, fetchable }: PluginEntry): DocumentLine[] {
  if (status === "remote") {
    return fetchable
      ? ["Compatibility unknown until the source is fetched."]
      : ["Compatibility unknown until installation."];
  }

  return status === "unavailable" ? ["Force install cannot make this plugin available."] : [];
}

/** The plugins that need this one, or why nobody can tell. */
function dependentRows(dependents: InstalledDependents | undefined): string[] {
  if (dependents?.kind === "unknown") {
    const { declarer } = dependents;
    const why =
      declarer === undefined ? "" : " The dependencies of " + clean(declarer) + " cannot be read.";
    return ["Required by: unknown." + why];
  }

  const names = (dependents?.plugins ?? []).map(
    ({ key, enabled }) => clean(key) + (enabled ? "" : " (disabled)"),
  );
  return names.length ? ["Required by: " + names.join(", ")] : [];
}

/** The parts that an update would leave out, by name, and by reason where the offer gives no name. */
function omittedRows(plugin: PluginEntry, info: PluginInfoRow): DocumentLine[] {
  const lost = leftOut(info);
  const named = [
    ...(lost.some(({ feature }) => feature === undefined) ? ["unsupported hooks"] : []),
    ...(lost.some(({ feature }) => feature !== undefined) ? ["unsupported mcp"] : []),
  ];
  return [...omissionRows(info), ...reasonRows({ plugin, info }, named)];
}

/**
 * PBL-07: the offer whose omissions Info names, and the only one that an update may take as
 * shown. An offer that needs no Partial, or that nobody can install, has no such rows.
 */
export function shownOffer({ offer }: Pick<InspectedPlugin, "offer">): ShownOffer {
  return offer && needsPartial(offer.status) ? { row: offer } : {};
}

/** The statuses of an installation that is there and lacks nothing. A disabled plugin is not there. */
const wholeStatuses: ReadonlySet<PluginEntry["status"]> = new Set([
  "installed",
  "upgradable",
  "partially-upgradable",
]);

/**
 * PBL-07: what the marketplace offers in the place of the installed version. Both versions
 * can be the same, or a plugin can have none, and still leave out another part. `lacks` has
 * the rows that say what the installation lacks, and not its description, which can have any
 * words. Unless a newer version is offered, Info adds only the rows that are not there yet.
 * An update to the same version can change nothing, so the rows then say what the version
 * lacks, and nothing about an update.
 */
function updateRows(detail: InspectedPlugin, lacks: readonly DocumentLine[]): DocumentLine[] {
  const { plugin, info, offer } = detail;
  const version = shownVersion(offer?.version);
  const isNewer = version !== undefined && version !== shownVersion(info.version);
  const line = isNewer ? [versionLine(info.version, version)] : [];
  const isNew = (lost: DocumentLine) =>
    isNewer || !lacks.some((shown) => isDeepStrictEqual(shown, lost));
  const options = offer ? optionRows(offer).filter(isNew) : [];
  const { row } = shownOffer(detail);
  if (!row) {
    return [...line, ...options];
  }

  const omitted = omittedRows(plugin, row).filter(isNew);
  if (!omitted.length) {
    return [...line, ...options];
  }

  const brings = wholeStatuses.has(plugin.status) && (isNewer || version === undefined);
  return brings
    ? [
        ...line,
        ...options,
        "The current installation is supported. Updating introduces unsupported content:",
        ...omitted,
        ...supportedKinds(row).map((kind) => kind + " · supported"),
      ]
    : [...line, ...options, "The offered version leaves out:", ...omitted];
}

function metadataRows(info: PluginInfoRow): string[] {
  const author = displayText(info.author?.name ?? "", 100);
  const rows = author ? ["Author: " + author] : [];
  for (const field of ["homepage", "repository"] as const) {
    const link = displayLink(info[field] ?? "");
    if (link !== undefined && link.length <= 150) {
      rows.push(caption(field) + ": " + link);
    }
  }

  return rows;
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
  const companions = companionRows(info, true);
  const runtime = runtimeRows(info);
  if (mode === "install") {
    const support = [
      ...limitRows(plugin),
      ...offerRows(detail, supported),
      ...optionRows(info),
      ...companions,
    ];
    return [title, state + " · " + version, ...support, ...runtime, description];
  }

  const dependencies = (info.dependencies ?? []).map(clean).join(", ");
  const lacks = [
    ...omissionRows(info),
    ...reasonRows(detail, optionReasons(plugin)),
    ...(info.notes ?? []).map(clean),
    ...optionRows(info),
  ];
  return [
    { inspection: title + " [" + plugin.scope + "]" },
    version,
    [state, optionStatus(plugin)].filter(Boolean).join(" "),
    description,
    ...metadataRows(info),
    ...supported,
    ...lacks,
    ...companions,
    ...companionRows(info, false),
    ...runtime,
    ...(dependencies ? ["Dependencies: " + dependencies] : []),
    ...dependentRows(detail.dependents),
    ...limitRows(plugin),
    ...updateRows(detail, lacks),
  ];
}
