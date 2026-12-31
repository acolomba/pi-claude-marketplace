// edge/browser/plugin-browser.ts
//
// Interactive SelectList browser for `/claude:plugin browse`, on top of pi-tui
// `SelectList` + `DynamicBorder` (tui.md Pattern 1). It has four screens:
//   marketplaces -> plugins -> actions -> install scope
// Claude Code's `/plugin` panel has tabs instead, and opens on a list of the
// plugins of all marketplaces.
//
// Pure UI: data loading is injected via `pluginLoader` and `detailsLoader`.
// The component has
// no dependency on `ctx` / `pi` / orchestrators. The browse handler supplies
// a loader that wraps `loadPluginListPayload`; tests and the standalone demo
// supply canned data. The chosen action is returned to the caller (the browse
// handler), which calls the matching command handler.
//
// BLOCK C: imports only from shared/ (types), platform/ (Theme + DynamicBorder
// chokepoint), the `@earendil-works/pi-tui` peer dep, which the Pi peer
// chokepoint does not restrict, and `edge/marketplace-counts.ts`, the
// D-BG-1201 row wording this picker shares with the list tool. No direct
// orchestrators/ or domain/ import -- this file is pure UI.

import {
  Container,
  matchesKey,
  SelectList,
  Text,
  truncateToWidth,
  type SelectItem,
  type SelectListTheme,
} from "@earendil-works/pi-tui";

import { DynamicBorder, type Theme } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { displayLink, displayText } from "../../shared/display-text.ts";
import { errorMessage } from "../../shared/errors.ts";
import {
  pluginScopeOrFallback,
  pluginVersion,
  type PluginNotificationMessage,
} from "../../shared/notification-types.ts";
import { marketplaceDescription } from "../marketplace-counts.ts";

import type { Scope } from "../../shared/types.ts";

// ─── public types ─────────────────────────────────────────────────────────

/** An action the picker can return to the browse handler. */
export type PickerAction = "install" | "uninstall" | "info" | "enable" | "disable" | "configure";

/** Action chosen by the user; the browse handler dispatches it. */
export interface PickerResult {
  readonly action: PickerAction;
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly local?: boolean;
}

/** One marketplace row on the first screen. */
export interface MarketplaceEntry {
  readonly name: string;
  readonly scope: Scope;
  /**
   * The plugin entries of the marketplace's catalog, installed or not, or
   * undefined when the catalog cannot be read (D-BG-1201).
   */
  readonly pluginCount: number | undefined;
  /** The plugins the marketplace's installation record holds in its scope (D-BG-1201). */
  readonly installedCount: number;
  /** Names of installed plugins that have options to edit in this scope. */
  readonly configurablePlugins: ReadonlySet<string>;
  readonly source: string;
}

// ─── internal types ───────────────────────────────────────────────────────

interface PluginEntry {
  readonly name: string;
  readonly status: PluginNotificationMessage["status"];
  readonly scope: Scope;
  readonly version?: string;
  readonly displayName?: string;
  readonly description?: string;
}

/**
 * Structural surface of `TUI` the browser uses. Declared locally (not
 * imported from `@earendil-works/pi-tui`) so the type does not depend on
 * WHICH `pi-tui` copy resolves -- the peer dep nests its own, and the two
 * `TUI` declarations are nominally distinct. `requestRender` is the only
 * method the browser calls. Exported because the exported
 * `PluginBrowserOptions` references it (fallow private-type-leak rule).
 */
export interface BrowserTui {
  requestRender(): void;
}

/** Raw fields for the action screen. */
export interface PluginDetails {
  readonly description?: string;
  readonly author?: { readonly name: string };
  readonly homepage?: string;
  readonly repository?: string;
}

export interface PluginBrowserOptions {
  readonly tui: BrowserTui;
  readonly theme: Theme;
  readonly marketplaces: readonly MarketplaceEntry[];
  /**
   * Lazy plugin loader for the opened marketplace. Returns the raw
   * `PluginNotificationMessage` rows; the browser projects them onto its
   * display `PluginEntry`. Injected so the component stays free of ctx/pi/
   * orchestrator dependencies (tests + the standalone demo inject canned
   * data).
   */
  readonly pluginLoader: (
    marketplace: MarketplaceEntry,
  ) => Promise<readonly PluginNotificationMessage[]>;
  /** Reads one plugin's details from disk when its actions open. */
  readonly detailsLoader: (marketplace: MarketplaceEntry, plugin: string) => Promise<PluginDetails>;
  readonly onSelect: (result: PickerResult) => void;
  readonly onCancel: () => void;
}

const MAX_VISIBLE = 12;
const SHORT_TEXT_LIMIT = 100;
const LINK_LIMIT = 150;
const DESCRIPTION_LINES = 6;

// ─── display helpers ──────────────────────────────────────────────────────

function capitalize(s: string): string {
  // `charAt` (not `s[0]`) so `noUncheckedIndexedAccess` keeps the result
  // `string` rather than `string | undefined`.
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type RowStatus = PluginNotificationMessage["status"];

// D-15: each status table is a TOTAL map over the status union, so a new
// status fails to compile until every table classifies it. A switch that names
// every status would exceed the cyclomatic ceiling.
const STATUS_TAG = {
  installed: "[installed]",
  upgradable: "[upgradable]",
  available: "[available]",
  remote: "[remote]",
  "partially-available": "[partial]",
  "partially-installed": "[partial]",
  "partially-upgradable": "[partial]",
  unavailable: "[unavailable]",
  disabled: "[disabled]",
  configured: "",
  updated: "",
  reinstalled: "",
  uninstalled: "",
  failed: "",
  skipped: "",
  "manual recovery": "",
  "will install": "",
  "will uninstall": "",
  "will enable": "",
  "will disable": "",
  "will update": "",
} as const satisfies Record<RowStatus, string>;

const STATUS_DESCRIPTION = {
  installed: "installed",
  upgradable: "update available",
  available: "not installed",
  remote: "not fetched",
  "partially-available": "partially installable",
  "partially-installed": "partially installed",
  "partially-upgradable": "partial update available",
  unavailable: "not installable",
  disabled: "disabled",
  configured: "",
  updated: "",
  reinstalled: "",
  uninstalled: "",
  failed: "",
  skipped: "",
  "manual recovery": "",
  "will install": "",
  "will uninstall": "",
  "will enable": "",
  "will disable": "",
  "will update": "",
} as const satisfies Record<RowStatus, string>;

const INSTALL_ACTIONS: readonly PickerAction[] = ["install"];
const INSTALLED_ACTIONS: readonly PickerAction[] = ["uninstall", "disable"];
const DISABLED_ACTIONS: readonly PickerAction[] = ["enable"];
const NO_ACTIONS: readonly PickerAction[] = [];

/**
 * The actions offered ahead of `info`, by list-surface status. `info` is
 * always available; install/uninstall/enable/disable are gated by what the
 * status makes meaningful (matches the typed subcommands' preconditions).
 */
const STATUS_ACTIONS = {
  available: INSTALL_ACTIONS,
  remote: INSTALL_ACTIONS,
  "partially-available": INSTALL_ACTIONS,
  installed: INSTALLED_ACTIONS,
  upgradable: INSTALLED_ACTIONS,
  "partially-installed": INSTALLED_ACTIONS,
  "partially-upgradable": INSTALLED_ACTIONS,
  disabled: DISABLED_ACTIONS,
  unavailable: NO_ACTIONS,
  configured: NO_ACTIONS,
  updated: NO_ACTIONS,
  reinstalled: NO_ACTIONS,
  uninstalled: NO_ACTIONS,
  failed: NO_ACTIONS,
  skipped: NO_ACTIONS,
  "manual recovery": NO_ACTIONS,
  "will install": NO_ACTIONS,
  "will uninstall": NO_ACTIONS,
  "will enable": NO_ACTIONS,
  "will disable": NO_ACTIONS,
  "will update": NO_ACTIONS,
} as const satisfies Record<RowStatus, readonly PickerAction[]>;

function statusTag(status: RowStatus): string {
  return STATUS_TAG[status];
}

function statusDescription(status: RowStatus): string {
  return STATUS_DESCRIPTION[status];
}

/** Offers the editor only for an installed plugin in the selected marketplace. */
function availableActions(mp: MarketplaceEntry, plugin: PluginEntry): readonly PickerAction[] {
  const actions = STATUS_ACTIONS[plugin.status];
  if (
    (actions === INSTALLED_ACTIONS || actions === DISABLED_ACTIONS) &&
    mp.configurablePlugins.has(plugin.name)
  ) {
    return [...actions, "configure", "info"];
  }

  return [...actions, "info"];
}

function makeSelectListTheme(theme: Theme): SelectListTheme {
  const accent = (t: string): string => theme.fg("accent", t);
  return {
    // Both accent roles render identically, and the installed pi-tui calls
    // only `selectedText`; one function covers both rather than leaving a
    // second, identical body that nothing can reach.
    selectedPrefix: accent,
    selectedText: accent,
    description: (t: string) => theme.fg("muted", t),
    scrollInfo: (t: string) => theme.fg("dim", t),
    noMatch: (t: string) => theme.fg("warning", t),
  };
}

/** Keep room for the actions as pi-tui rewraps the description on resize. */
class Description extends Text {
  override render(width: number): string[] {
    const lines = super.render(width);
    if (lines.length <= DESCRIPTION_LINES) {
      return [...lines];
    }

    const last = DESCRIPTION_LINES - 1;
    const rest = lines
      .slice(last)
      .map((line) => line.trim())
      .join(" ");
    return [...lines.slice(0, last), ` ${truncateToWidth(rest, width - 2)} `];
  }
}

function pluginEntry(row: PluginNotificationMessage, fallback: Scope): PluginEntry {
  const name = displayText(("displayName" in row && row.displayName) || "", SHORT_TEXT_LIMIT);
  const description = displayText(("description" in row && row.description) || "", 4096);
  const version = displayText(pluginVersion(row) ?? "", SHORT_TEXT_LIMIT);
  return {
    name: row.name,
    status: row.status,
    scope: pluginScopeOrFallback(row, fallback),
    ...(name && name !== row.name && { displayName: name }),
    ...(description && { description }),
    ...(version && { version }),
  };
}

// ─── component ────────────────────────────────────────────────────────────

/**
 * Multi-screen SelectList browser. The `ctx.ui.custom` factory constructs one
 * instance and delegates the `Component` surface (`render` / `invalidate` /
 * `handleInput`) to it. Esc walks back one screen (install scope -> actions ->
 * plugins -> marketplaces -> cancel); Enter descends or commits.
 */
export class PluginBrowser {
  private readonly tui: BrowserTui;
  private readonly theme: Theme;
  private readonly marketplaces: readonly MarketplaceEntry[];
  private readonly pluginLoader: (
    marketplace: MarketplaceEntry,
  ) => Promise<readonly PluginNotificationMessage[]>;
  private readonly detailsLoader: PluginBrowserOptions["detailsLoader"];
  private readonly onSelect: (result: PickerResult) => void;
  private readonly onCancel: () => void;

  private readonly container = new Container();
  private list: SelectList | null = null;
  private loadEpoch = 0;
  private plugins: readonly PluginEntry[] = [];
  // Name -> entry index so the SelectList `onSelect` correlates a picked
  // item back to its `PluginEntry` without a `.plugins.find(... .name ===)`
  // scan (the manifest-lookup-drift architecture gate flags that pattern).
  private readonly pluginsByName = new Map<string, PluginEntry>();

  constructor(opts: PluginBrowserOptions) {
    this.tui = opts.tui;
    this.theme = opts.theme;
    this.marketplaces = opts.marketplaces;
    this.pluginLoader = opts.pluginLoader;
    this.detailsLoader = opts.detailsLoader;
    this.onSelect = opts.onSelect;
    this.onCancel = opts.onCancel;
    this.showMarketplaces();
  }

  // --- framed-layout helpers (tui.md Pattern 1: DynamicBorder + title +
  //     body + hint + DynamicBorder) ---

  private border(): DynamicBorder {
    return new DynamicBorder((s: string) => this.theme.fg("accent", s));
  }

  private title(text: string): Text {
    return new Text(this.theme.fg("accent", this.theme.bold(text)), 1, 0);
  }

  private hint(text: string): Text {
    return new Text(this.theme.fg("dim", text), 1, 0);
  }

  private listTheme(): SelectListTheme {
    return makeSelectListTheme(this.theme);
  }

  private rebuild(titleText: string, hintText: string, texts: readonly Text[] = []): void {
    ++this.loadEpoch;
    this.container.clear();
    this.container.addChild(this.border());
    this.container.addChild(this.title(titleText));
    for (const text of texts) {
      this.container.addChild(text);
    }

    if (this.list !== null) {
      this.container.addChild(this.list);
    }

    this.container.addChild(this.hint(hintText));
    this.container.addChild(this.border());
  }

  // --- screen: marketplaces ---

  private showMarketplaces(): void {
    const items: SelectItem[] = this.marketplaces.map((m) => ({
      value: `${m.scope}:${m.name}`,
      label: `${m.name} [${m.scope}]`,
      description: marketplaceDescription(m),
    }));
    const list = new SelectList(items, Math.min(items.length, MAX_VISIBLE), this.listTheme());
    list.onSelect = (item) => {
      const mp = this.marketplaces.find((m) => `${m.scope}:${m.name}` === item.value);
      if (mp !== undefined) {
        this.showPlugins(mp);
      }
    };

    list.onCancel = () => {
      this.onCancel();
    };

    this.list = list;
    this.rebuild("Browse Claude Plugin Marketplaces", "↑↓ navigate • enter open • esc cancel");
  }

  // --- screen: plugins (lazy-loaded) ---

  private showPlugins(mp: MarketplaceEntry): void {
    this.plugins = [];
    this.pluginsByName.clear();
    this.list = null;
    this.rebuild(`Plugins in ${mp.name} [${mp.scope}]`, "loading…");
    void this.loadPlugins(mp);
  }

  private async loadPlugins(mp: MarketplaceEntry): Promise<void> {
    const epoch = this.loadEpoch;
    try {
      const rows = await this.pluginLoader(mp);
      if (epoch !== this.loadEpoch) {
        return;
      }

      this.plugins = rows.map((row) => pluginEntry(row, mp.scope));
      this.pluginsByName.clear();
      for (const entry of this.plugins) {
        this.pluginsByName.set(entry.name, entry);
      }

      this.buildPluginsList(mp);
    } catch (err) {
      hookDebugLog(
        `plugin load failed for ${mp.name} [${mp.scope}]: ${errorMessage(err)}`,
        "browser",
      );
      if (epoch !== this.loadEpoch) {
        return;
      }

      this.list = null;
      this.rebuild(
        `Plugins in ${mp.name} [${mp.scope}]`,
        "Failed to load plugins • esc to go back",
      );
    }

    this.tui.requestRender();
  }

  private buildPluginsList(mp: MarketplaceEntry): void {
    const items: SelectItem[] = this.plugins.map((p) => {
      // The status phrase is what the column describes; a version is a display
      // override on top of it. Reading the phrase for every row rather than
      // only for the rows without a version keeps the two halves of the column
      // independent -- `updated` is the one status that always carries a
      // version, so short-circuiting is the difference between a status switch
      // that answers for the whole union and one that never answers for it.
      const described = statusDescription(p.status);
      return {
        value: p.name,
        label: `${statusTag(p.status)} ${p.displayName ?? p.name}`,
        description: p.version ?? described,
      };
    });
    if (items.length === 0) {
      this.list = null;
      this.rebuild(`Plugins in ${mp.name} [${mp.scope}]`, "(no plugins) • esc to go back");
      return;
    }

    const list = new SelectList(items, Math.min(items.length, MAX_VISIBLE), this.listTheme());
    list.onSelect = (item) => {
      const plugin = this.pluginsByName.get(item.value);
      if (plugin !== undefined) {
        this.showActions(mp, plugin);
      }
    };

    list.onCancel = () => {
      this.showMarketplaces();
    };

    this.list = list;
    this.rebuild(`Plugins in ${mp.name} [${mp.scope}]`, "↑↓ navigate • enter select • esc back");
  }

  // --- screen: actions ---

  private showActions(mp: MarketplaceEntry, plugin: PluginEntry): void {
    const ref = `${plugin.name}@${mp.name}`;
    const items: SelectItem[] = availableActions(mp, plugin).map((action) => {
      if (action === "configure") {
        return { value: action, label: "Configure options", description: `configure ${ref}` };
      }

      return {
        value: action,
        label: capitalize(action),
        description:
          action === "install"
            ? `install ${ref} (choose scope next)`
            : `${action} ${ref} --scope ${plugin.scope}`,
      };
    });
    const list = new SelectList(items, Math.min(items.length, MAX_VISIBLE), this.listTheme());
    list.onSelect = (item) => {
      // Every item value above comes from `availableActions`.
      const action = item.value as PickerAction;
      if (action === "install") {
        this.showInstallScope(mp, plugin);
        return;
      }

      ++this.loadEpoch;
      this.onSelect({
        action,
        plugin: plugin.name,
        marketplace: mp.name,
        scope: plugin.scope,
      });
    };

    list.onCancel = () => {
      this.buildPluginsList(mp);
    };

    this.list = list;
    this.drawActions(mp, plugin, {});
    void this.loadDetails(mp, plugin);
  }

  private async loadDetails(mp: MarketplaceEntry, plugin: PluginEntry): Promise<void> {
    const epoch = this.loadEpoch;
    try {
      const details = await this.detailsLoader(mp, plugin.name);
      if (epoch === this.loadEpoch) {
        this.drawActions(mp, plugin, details);
        this.tui.requestRender();
      }
    } catch (err) {
      hookDebugLog(
        `details load failed for ${plugin.name}@${mp.name}: ${errorMessage(err)}`,
        "browser",
      );
    }
  }

  private drawActions(mp: MarketplaceEntry, plugin: PluginEntry, details: PluginDetails): void {
    const texts: Text[] = [];
    const muted = (line: string): void => {
      texts.push(new Text(this.theme.fg("muted", line), 1, 0));
    };

    if (plugin.displayName !== undefined) {
      muted(`${plugin.name}@${mp.name}`);
    }

    if (plugin.version !== undefined) {
      muted(`Version: ${plugin.version}`);
    }

    const author = displayText(details.author?.name ?? "", SHORT_TEXT_LIMIT);
    if (author) {
      muted(`Author: ${author}`);
    }

    const description = displayText(details.description ?? plugin.description ?? "", 4096);
    if (description) {
      texts.push(new Description(description, 1, 0));
    }

    for (const field of ["homepage", "repository"] as const) {
      const link = displayLink(details[field] ?? "");
      if (link !== undefined && link.length <= LINK_LIMIT) {
        muted(`${capitalize(field)}: ${link}`);
      }
    }

    const title = plugin.displayName ?? `${plugin.name} @ ${mp.name}`;
    this.rebuild(`Action: ${title}`, "↑↓ navigate • enter select • esc back", texts);
  }

  // --- screen: install scope ---

  private showInstallScope(mp: MarketplaceEntry, plugin: PluginEntry): void {
    const items: SelectItem[] = [
      {
        value: "project-local",
        label: "Project local",
        description:
          "Install in the local config (.pi/claude-plugins.local.json, gitignored, this repo only)",
      },
      {
        value: "project",
        label: "Project",
        description:
          "Install in the base config (.pi/claude-plugins.json, for all collaborators on this repo)",
      },
      {
        value: "user",
        label: "User (global)",
        description:
          "Install in the user scope's base config (~/.pi/agent/claude-plugins.json, all projects)",
      },
    ];
    const list = new SelectList(items, items.length, this.listTheme());
    list.onSelect = (item) => {
      if (item.value === "project-local") {
        this.onSelect({
          action: "install",
          plugin: plugin.name,
          marketplace: mp.name,
          scope: "project",
          local: true,
        });
      } else if (item.value === "project") {
        this.onSelect({
          action: "install",
          plugin: plugin.name,
          marketplace: mp.name,
          scope: "project",
        });
      } else {
        this.onSelect({
          action: "install",
          plugin: plugin.name,
          marketplace: mp.name,
          scope: "user",
        });
      }
    };

    list.onCancel = () => {
      this.showActions(mp, plugin);
    };

    this.list = list;
    this.rebuild(
      `Install ${plugin.name} @ ${mp.name}: Select Scope`,
      "↑↓ navigate • enter install • esc back",
    );
  }

  // --- Component surface (delegated by the ctx.ui.custom factory) ---

  handleInput(data: string): void {
    if (this.list === null) {
      if (matchesKey(data, "escape")) {
        this.showMarketplaces();
      }

      this.tui.requestRender();
      return;
    }

    this.list.handleInput(data);
    // SelectList mutates selection state internally; request a re-render so
    // the highlight moves (tui.md key rule 3).
    this.tui.requestRender();
  }

  // pi-tui 1.6.0 returns `readonly string[]` from `Container.render` and
  // declares it on `Component`, while 1.5.1 declares `string[]`. A mutable
  // copy satisfies both.
  render(width: number): string[] {
    return [...this.container.render(width)];
  }

  invalidate(): void {
    this.container.invalidate();
  }
}
