/** @fileoverview Browser keys and the read-only command reference. */

import { visibleWidth } from "@earendil-works/pi-tui";

import { type CatalogVerb, completionFlagEntries, NO_FLAG_VERBS } from "../flag-catalog.ts";

const shortcuts = {
  Navigation: [
    "← → or Tab tabs",
    "↑ ↓ rows; ↑ from the first row to search",
    "Enter open",
    "Escape clear search, then back, then close",
    "Ctrl+C close",
  ],
  "Search and choices": [
    "type or / search",
    "Space select or toggle",
    "← → radio choice · Space or Enter next choice",
  ],
  "Editing text": [
    "Ctrl+A/E start/end · Ctrl+B/F left/right",
    "Controls shown above the list take priority",
    "Alt+B/F or Ctrl/Alt+← → move by word",
    "Alt+Backspace/D cut previous/next word",
    "Ctrl+W cut previous word",
    "Ctrl+U cut to start",
    "Ctrl+K cut to end",
    "Ctrl+Y paste deleted text",
    "Alt+Y after Ctrl+Y cycles through earlier cuts",
  ],
  Pointer: [
    "click a row to move to it, and again to open it",
    "click a box to change it",
    "click a button or a control to use it",
    "wheel or scroll bar to scroll",
  ],
  "Controls above a list (^S is Ctrl+S)": [
    "Ctrl+S next scope",
    "Ctrl+F filters",
    "Ctrl+A actions",
    "Ctrl+N add marketplace",
    "Ctrl+B Bootstrap",
    "Ctrl+L clear messages",
  ],
  Actions: [
    "i install the Browse selection",
    "Pending shows what Apply will change",
    "Autoapply: arrows move, Space or Enter cycles",
    "Ctrl+R reload after changes",
    "? this help",
  ],
  "Long lists": [
    "Page Up/Down page",
    "Home/End bounds",
    "scrollbar arrows one row",
    "drag the thumb",
  ],
  "Plugin states": [
    "● installed",
    "○ available",
    "◍ disabled",
    "◌ remote",
    "◉ partially installed",
    "⊖ partially available",
    "⊘ unavailable",
  ],
  "Command reference": ["Enter opens the flags of a command."],
};

/** Packs complete shortcuts into the space between the indent and the scroll bar. */
export function helpRows(width: number): string[] {
  return Object.entries(shortcuts).flatMap(([title, keys]) => {
    const lines: string[] = [];
    for (const key of keys) {
      const previous = lines.at(-1);
      if (previous && visibleWidth(previous + " · " + key) <= width - 9) {
        lines[lines.length - 1] = previous + " · " + key;
      } else {
        lines.push("  " + key);
      }
    }

    return [title, ...lines];
  });
}

const plugin = " <plugin>@<marketplace>";
const group = " [<plugin>@<marketplace> | @<marketplace>]";
const single = "Without --scope, use the Project record if present, otherwise User.";
const user = "Defaults to User.";
const both = "Defaults to both scopes.";
const multiple =
  "With no target, include both scopes. For one plugin or @<marketplace>, use the Project record if present, otherwise User.";
const noScope = "Takes no scope.";

// Keep the order of the browser shortcuts. New entries follow the marketplace commands.
const reference: Record<CatalogVerb, readonly [syntax: string, route: string, scope: string]> = {
  bootstrap: [
    "",
    "Browse or Marketplaces → Ctrl+B adds the official marketplace to User.",
    noScope,
  ],
  browse: ["", "Open the plugin browser with /claude:plugin or /claude:plugin browse.", noScope],
  list: [
    " [<marketplace>]",
    "Browse → Ctrl+F filters plugins by status or marketplace. Alias: ls.",
    both,
  ],
  info: [plugin, "Open a plugin → Info to read its details from the cache.", both],
  search: [
    " <term>...",
    "Type in Browse. Every term must match name, display name, description or marketplace. Quotes group a phrase.",
    both,
  ],
  install: [
    " <plugin>[@<marketplace>] | <git-address>",
    "Browse → plugin → Install. Reload to activate changes. Configure opens for missing required values after defaults.",
    user,
  ],
  update: [group, "Installed → plugin → Update, or Ctrl+A for a group.", multiple],
  fetch: [
    group,
    "Browse → plugin → Fetch downloads sources without installing them. Installed → Ctrl+A → Fetch plugins selects a group. Use @<marketplace> for one marketplace or omit the target for all.",
    both,
  ],
  reinstall: [
    group,
    "Installed → plugin → Reinstall, or Ctrl+A for a group. This replaces the installation.",
    multiple,
  ],
  enable: [plugin, "Installed → plugin → Enable. Reload to activate the plugin.", single],
  disable: [
    plugin + " | --all",
    "Installed → plugin → Disable. Reload to deactivate the plugin.",
    single,
  ],
  uninstall: [plugin, "Installed → plugin → Uninstall. Confirm removal and reload.", single],
  prune: [
    "",
    "Installed → Ctrl+A → Prune unused dependencies removes plugins that no other plugin needs.",
    user,
  ],
  pending: ["", "Pending previews the changes that Apply would make.", both],
  apply: [
    "",
    "Pending → Apply reconciles installed plugins with configuration. Reload after applying.",
    both,
  ],
  reset: [
    "",
    "Settings → Reset previews recovery with Cancel selected. Typed Reset rebuilds immediately. For incompatible state, run /claude:plugin reset then /reload.",
    "Defaults to scopes needing recovery, or both if neither does.",
  ],
  autoapply: [
    " [on|off|inherit]",
    "Settings → Autoapply. Arrows move and Space or Enter cycles. Inherit removes the override. Pi applies configuration on startup or reload when enabled.",
    "Without a value, show settings. Changes default to User.",
  ],
  import: ["", "Settings → Import brings marketplaces and plugins from Claude Code into Pi.", both],
  reload: [
    "",
    "Settings → Reload now activates changes in this session. Use Ctrl+R when a reload is due.",
    noScope,
  ],
  "marketplace add": [
    " <source>",
    "Marketplaces → Ctrl+N adds a marketplace. Use market as an alias for marketplace.",
    user,
  ],
  "marketplace remove": [
    " <name>",
    "Marketplaces → marketplace → Remove marketplace. Alias: marketplace rm.",
    single,
  ],
  "marketplace info": [
    " <name>",
    "Open a marketplace for source and catalog details. Info appears for clipped details.",
    both,
  ],
  "marketplace list": ["", "Marketplaces lists configured sources. Alias: marketplace ls.", both],
  "marketplace update": [
    " [<name>]",
    "Marketplaces → marketplace → Update marketplace.",
    "Without --scope, refresh all marketplaces in both scopes when no name is given. When a name is given, use the Project record if present, otherwise User.",
  ],
  "marketplace autoupdate": [
    " [<name>]",
    "Marketplaces → Ctrl+A → Autoupdate enables plugin updates during marketplace updates. Omit the name for all marketplaces.",
    both,
  ],
  "marketplace noautoupdate": [
    " [<name>]",
    "Marketplaces → Ctrl+A → Autoupdate disables plugin updates during marketplace updates. Omit the name for all marketplaces.",
    both,
  ],
  manage: ["", "Open Installed.", noScope],
  errors: ["", "Show the warnings and errors from the last load.", noScope],
  configure: [
    " [<plugin>@<marketplace> [KEY=VALUE ...]]",
    "Installed → plugin → Configure options. Type /claude:plugin configure to browse by marketplace. The form masks secrets and keeps unchanged values. Installed and disabled rows can show {invalid options, requires config}. A missing required value after defaults means requires config. Read failures show {unreadable} alone.",
    noScope,
  ],
  help: [
    " [marketplace|search]",
    "Settings → Help or ? opens this guide. Type /claude:plugin help for usage or add a topic.",
    noScope,
  ],
  "marketplace help": [
    "",
    "Type /claude:plugin marketplace help for marketplace usage. The alias market works with every marketplace command.",
    noScope,
  ],
};

/** The order of actions is independent of the number of wrapped rows above them. */
export const commands = Object.keys(reference) as readonly CatalogVerb[];

function flagHelp(verb: CatalogVerb, name: string, description: string): string[] {
  if (name === "--limit") {
    return ["--limit <n>", description + ". The browser provides pagination instead."];
  }

  if (name === "--marketplace") {
    return [
      "--marketplace <source>",
      "Give a bare plugin name. The source is added to user settings.",
    ];
  }

  if (name === "--config") {
    return ["--config KEY=VALUE", "Repeat for each option. Use Configure for protected values."];
  }

  if (name === "--partial" && (verb === "install" || verb === "update")) {
    return [
      name,
      "Allow unsupported components to be omitted. Unavailable plugins still cannot be installed.",
    ];
  }

  if (name === "--local" && (verb === "update" || verb === "reinstall")) {
    return [
      name,
      "For one plugin, use Local. For a group, include only plugins declared in Local and their dependencies. Neither file changes.",
    ];
  }

  return [name, description];
}

/** Describes a command without dispatching it. */
export function commandHelp(verb: CatalogVerb): string[] {
  const [syntax, route, scope] = reference[verb];
  const flags = completionFlagEntries(verb).flatMap(({ name, description }) =>
    flagHelp(verb, name, description),
  );
  const scopeRows = NO_FLAG_VERBS.has(verb) ? [scope] : ["--scope user|project", scope];
  return ["/claude:plugin " + verb + syntax, route, ...flags, ...scopeRows];
}
