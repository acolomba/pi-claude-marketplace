/** @fileoverview Pi owns the viewport. Only the current page may accept a completed read. */
import assert from "node:assert/strict";

import {
  isKeyRelease,
  parseKey,
  truncateToWidth,
  visibleWidth,
  wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

import { marketplaceDescription } from "../marketplace-counts.ts";

import type { RemovalExpectation } from "../../orchestrators/plugin/uninstall.ts";
import type { Theme } from "../../platform/pi-api.ts";
import type { PluginInfoRow } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";

export type PickerAction = "install" | "uninstall" | "info" | "enable" | "disable";
export interface PickerResult {
  readonly action: PickerAction;
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly local?: boolean;
  readonly expectedRemoval?: RemovalExpectation;
}

const marks = {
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
const layerLabels = { none: "", base: "", local: " (Local)", both: " (Base, Local)" };
export interface PluginEntry {
  readonly name: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly layer: keyof typeof layerLabels;
  readonly toggleLocal: boolean;
  readonly version: string | undefined;
  readonly description: string | undefined;
  readonly status: keyof typeof marks;
  readonly installed: boolean;
}
export interface MarketplaceEntry {
  readonly name: string;
  readonly scope: Scope;
  readonly layer: string;
  readonly source: string;
  readonly pluginCount: number | undefined;
  readonly installedCount: number;
  readonly autoupdate?: boolean;
  readonly plugins: readonly PluginEntry[];
}
export interface BrowserResult {
  readonly text: string;
  readonly info: PluginInfoRow | undefined;
  readonly success: boolean;
  readonly reload: boolean;
  readonly notes?: readonly string[];
  readonly declaration?: "added" | "removed";
}

/** The source may belong to User even when Project owns the new installation. */
export interface OfferCheck {
  readonly target: Scope;
  readonly source: MarketplaceEntry;
  readonly confirmed?: PluginInfoRow;
}

export interface PluginBrowserOptions {
  readonly tui: {
    readonly terminal: { readonly rows: number; readonly columns: number };
    requestRender(): void;
  };
  readonly theme: Pick<Theme, "fg" | "inverse" | "bold">;
  readonly marketplaces: readonly MarketplaceEntry[];
  readonly refresh: () => Promise<readonly MarketplaceEntry[]>;
  readonly perform: (selection: PickerResult, offer?: OfferCheck) => Promise<BrowserResult>;
  readonly exit: () => void;
}

type Operation = Exclude<PickerAction, "info">;
interface Detail {
  readonly kind: "detail";
  readonly plugin: PluginEntry;
  readonly info: PluginInfoRow;
}
type Form = {
  readonly operation: Operation;
  readonly detail: Detail;
  readonly scopes: readonly Scope[];
  scope: Scope;
  local: boolean;
} & (
  | { readonly kind: "form" }
  | { readonly kind: "remove"; readonly expectedRemoval: RemovalExpectation }
);
type DocumentLine = string | { readonly inspection: string };
interface MarketPage {
  readonly kind: "market" | "catalog";
  readonly market: MarketplaceEntry;
  readonly installed: readonly string[];
}
type Page =
  | { kind: "root" }
  | MarketPage
  | Detail
  | Form
  | { kind: "document"; lines: DocumentLine[]; result?: boolean };
interface Position {
  readonly page: Page;
  cursor: number;
  offset: number;
}
interface Item {
  readonly label: string;
  readonly run: () => void;
  readonly choice?: boolean;
  readonly plugin?: PluginEntry;
  readonly description?: string;
}
const tabs = ["Browse", "Installed", "Marketplaces"];
const logo = ["⡏⠉⣉⣉⣉⣉⣉⢹", "⡇⠶⢿⡾⢷⡿⠉⢸", "⣇⣀⣘⣃⣘⣃⣀⣸"];
const scopeNames = { project: "Project (this repository)", user: "User (all projects)" };
const past = {
  install: "Installed",
  enable: "Enabled",
  disable: "Disabled",
  uninstall: "Uninstalled",
};

function at<T>(items: readonly T[], index: number): T {
  const item = items.at(index);
  assert.ok(item !== undefined, "expected a visible entry at index " + String(index));
  return item;
}

function clean(value: string): string {
  return value.replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu, " ").trim();
}

function cut(value: string, width: number): string {
  return truncateToWidth(value, width, "…");
}

// Only controls and feedback may start a row with these marks.
function safeProse(line: string): string {
  // A leading combining mark can attach to the indentation in the terminal.
  // Wrapping can leave a space attached to that mark on the continuation.
  return /^[\s\p{Cf}\p{M}\p{Default_Ignorable_Code_Point}]*[❯✓⊘]/u.test(line)
    ? "│ " + line.trimStart()
    : line;
}

function cleanLine(line: DocumentLine): DocumentLine {
  return typeof line === "string" ? clean(line) : line;
}

function proseRows(value: DocumentLine, width: number): string[] {
  const marked = typeof value !== "string";
  const text = marked ? value.inspection : value;
  return wrapTextWithAnsi(text, width).flatMap((line, index) => {
    const quoted = marked && index === 0 ? line : safeProse(line);
    if (quoted !== line && visibleWidth(quoted) > width) {
      return wrapTextWithAnsi(line, width - 2).map(safeProse);
    }

    return [quoted];
  });
}

function same(a: PluginEntry, b: PluginEntry): boolean {
  return a.name === b.name && a.marketplace === b.marketplace;
}

function caption(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function kinds(info: PluginInfoRow): string[] {
  return info.componentsResolved
    ? Object.entries(info.components)
        .filter(([, values]) => values.length)
        .sort(([a], [b]) => Number(b === "skills") - Number(a === "skills"))
        .map(([key]) => (key === "mcp" ? "MCP servers" : caption(key)))
    : [];
}

function status(p: PluginEntry): string {
  return p.status.replaceAll("-", " ");
}

function id(p: PluginEntry): string {
  return clean(p.name) + "@" + clean(p.marketplace);
}

function infoRows(
  { plugin: p, info }: Detail,
  mode: "info" | "install" | "blocked",
): DocumentLine[] {
  const version = "Version: " + clean(p.version ?? "unknown");
  const state = "Status: " + status(p);
  const title = marks[p.status] + " " + id(p);
  const description = clean(info.description ?? p.description ?? "") || "No description provided.";
  const support: DocumentLine[] = kinds(info).map((kind) => kind + " · supported");
  if (mode === "blocked") {
    for (const reason of info.reasons ?? []) {
      support.push({ inspection: "⊘ " + clean(reason) });
    }
  }

  for (const note of info.notes ?? []) {
    support.push(clean(note));
  }

  if (p.status === "remote") {
    support.push("Compatibility unknown until the source is fetched.");
  }

  if (mode === "blocked" && p.status === "unavailable") {
    support.push("Partial cannot override this unavailable result.");
  }

  if (mode === "install") {
    return [title, state + " · " + version, ...support, description];
  }

  const header = title + " [" + p.scope + "]";
  return [
    mode === "blocked" ? { inspection: header } : header,
    version,
    state,
    description,
    ...support,
  ];
}

function sortedPlugins(a: PluginEntry, b: PluginEntry): number {
  return (
    a.name.localeCompare(b.name) ||
    a.scope.localeCompare(b.scope) ||
    a.marketplace.localeCompare(b.marketplace)
  );
}

function offer(p: PluginEntry): boolean {
  return ["available", "partially-available", "remote"].includes(p.status);
}

function keyFor(plugin: PluginEntry, action: PickerAction): PickerResult {
  return { action, plugin: plugin.name, marketplace: plugin.marketplace, scope: plugin.scope };
}

function initialLocal(plugin: PluginEntry, operation: Operation): boolean {
  if (operation === "enable" || operation === "disable") {
    return plugin.toggleLocal;
  }

  return operation === "uninstall" && plugin.layer === "local";
}

function removalPreview({ detail, scope, local }: Form): RemovalExpectation {
  const { name, marketplace, layer } = detail.plugin;
  const other = local ? "base" : "local";
  const retainedBy = layer === "both" ? other : null;
  return {
    plugin: name,
    marketplace,
    scope,
    local,
    declared: layer !== "none",
    retainedBy,
    keepData: retainedBy !== null,
    prune: false,
  };
}

function currentRows(markets: readonly MarketplaceEntry[], installed: boolean) {
  const all = markets.flatMap((m) => m.plugins);
  const records = all.filter((p) => p.installed);
  if (installed) {
    return records.sort(sortedPlugins);
  }

  const taken = new Set(records.map((p) => JSON.stringify([p.name, p.marketplace])));
  return all.filter((p) => offer(p) && !taken.has(JSON.stringify([p.name, p.marketplace])));
}

function choice(name: string, selected: boolean): string {
  return (selected ? "(x) " : "( ) ") + name;
}

function labelFor(p: PluginEntry, width: number, showMarket: boolean) {
  const head = marks[p.status] + " ";
  const room = width - 9;
  const scope = "  [" + p.scope + "]";
  const raw = clean(p.name);
  const market = clean(p.marketplace);
  const space = room - visibleWidth(head + raw + "  @" + scope);
  const limit = room - visibleWidth(head + scope + "  @") - 4;
  const marketWidth = space >= 8 ? space : limit;
  const tail = showMarket ? "  @" + cut(market, marketWidth) + scope : scope;
  const word = " (" + p.status + ")";
  const show = width >= 80 && visibleWidth(head + raw + word + tail) <= room;
  return {
    head,
    name: cut(raw, room - visibleWidth(head + tail)),
    suffix: (show ? word : "") + tail,
  };
}

// Reconcile the summary independently of the catalog's alphabetical order.
function marketPage(market: MarketplaceEntry, previous: readonly string[] = []): MarketPage {
  const additions = new Set(market.plugins.filter((p) => p.installed).map((p) => p.name));
  const retained = previous.filter((name) => additions.delete(name));
  return { kind: "market", market, installed: [...retained, ...additions] };
}

function marketKey(market: MarketplaceEntry) {
  return market.scope + ":" + market.name;
}

function marketPages(markets: readonly MarketplaceEntry[], previous: readonly MarketPage[] = []) {
  const installed = new Map(previous.map((page) => [marketKey(page.market), page.installed]));
  const sorted = [...markets].sort(
    (a, b) => a.name.localeCompare(b.name) || a.scope.localeCompare(b.scope),
  );
  return sorted.map((market) => marketPage(market, installed.get(marketKey(market))));
}

function restoreSelection<T>(
  position: Position,
  rows: readonly T[],
  matches: (row: T) => boolean,
): T | undefined {
  const index = rows.findIndex(matches);
  position.cursor = index < 0 ? Math.max(0, Math.min(position.cursor, rows.length - 1)) : index;
  position.offset = Math.min(position.offset, position.cursor);
  return rows[index];
}

function newPosition(page: Page, cursor = 0): Position {
  return { page, cursor, offset: 0 };
}

/** The control callbacks hold raw scoped records, never labels recovered from cells. */
export class PluginBrowser {
  readonly capturesViewportInput = true;
  private readonly options: PluginBrowserOptions;
  private markets: readonly MarketplaceEntry[];
  private pages: readonly MarketPage[];
  private position = newPosition({ kind: "root" });
  private readonly stack: Position[] = [];
  private tab = 0;
  private width = 0;
  private height = 0;
  private closed = false;
  private epoch = 0;
  private reading = false;
  private writing = false;
  private pending: Promise<void> | undefined;
  private notice: { readonly lines: string[]; presented: boolean } | undefined;
  private reload = false;
  private items: Item[] = [];
  private capacity = 1;
  private range = "";
  private documentEnd = 0;
  private infoSize = 0;

  constructor(options: PluginBrowserOptions) {
    this.options = options;
    this.markets = options.marketplaces;
    this.pages = marketPages(this.markets);
  }
  invalidate(): void {
    // No cached lines. Pi supplies the current dimensions on its next render.
  }
  dispose(): void {
    this.closed = true;
    this.epoch++;
  }
  async settle(): Promise<void> {
    this.dispose();
    await this.pending;
  }
  private isOpen(): boolean {
    return !this.closed;
  }
  private close(): void {
    this.dispose();
    this.options.exit();
  }
  private get page() {
    return this.position.page;
  }
  private push(page: Page, cursor = 0): void {
    this.items = [];
    this.stack.push(this.position);
    this.position = newPosition(page, cursor);
  }
  private back(): void {
    this.epoch++;
    this.reading = false;
    this.items = [];
    const previous = this.stack.pop();
    if (previous === undefined) {
      this.close();
    } else {
      this.position = previous;
    }
  }
  private inspect(plugin: PluginEntry, open: (detail: Detail) => void, offer?: OfferCheck): void {
    const epoch = ++this.epoch;
    this.reading = true;
    void this.options
      .perform(keyFor(plugin, "info"), offer)
      .then(({ info, text }) => {
        if (epoch !== this.epoch) {
          return;
        }

        if (info?.name !== plugin.name || info.status === "failed") {
          this.position = newPosition({ kind: "document", lines: [text] });
        } else {
          open({ kind: "detail", plugin, info });
        }
      })
      .catch(() => {
        if (epoch === this.epoch) {
          this.position = newPosition({
            kind: "document",
            lines: ["⊘ Cannot inspect this plugin."],
          });
        }
      })
      .finally(() => {
        if (epoch === this.epoch) {
          // Pi can deliver another key before repainting the new scope.
          this.items = [];
          this.reading = false;
          this.options.tui.requestRender();
        }
      });
  }
  private pluginItem(plugin: PluginEntry): Item {
    return {
      label: plugin.name,
      plugin,
      description: clean((plugin.description ?? "").replace(/ {2,}/gu, " ")),
      run: () => {
        this.push({ kind: "document", lines: [] });
        this.inspect(plugin, (detail) => {
          this.position = newPosition(detail);
        });
      },
    };
  }
  private rootItems(): Item[] {
    if (this.tab !== 2) {
      return currentRows(this.markets, this.tab === 1).map((p) => this.pluginItem(p));
    }

    return this.pages.map((page) => ({
      label: clean(page.market.name) + " [" + page.market.scope + "]",
      description: clean(marketplaceDescription(page.market)),
      run: () => {
        this.push(page);
      },
    }));
  }
  private marketItems(page: MarketPage): Item[] {
    const { market } = page;
    const items: Item[] = [
      {
        label:
          market.pluginCount === undefined
            ? "Browse plugins"
            : "Browse plugins (" + String(market.pluginCount) + ")",
        run: () => {
          this.push({ ...page, kind: "catalog" });
        },
      },
    ];
    const title = clean(market.name) + " [" + market.scope + "]" + market.layer;
    if (
      visibleWidth(clean(market.source)) > this.width - 16 ||
      visibleWidth(title) > this.width - 5
    ) {
      items.push({
        label: "Info",
        run: () => {
          this.push({ kind: "document", lines: [title, "Source: " + market.source] });
        },
      });
    }

    return items;
  }
  private targets(plugin: PluginEntry): Scope[] {
    const targets: Scope[] = [];
    const user = this.find(plugin, "user");
    const project = this.markets.some((m) => m.name === plugin.marketplace && m.scope === "project")
      ? this.find(plugin, "project")
      : user;
    if (project?.status === "available" || (project === user && user?.installed)) {
      targets.push("project");
    }

    if (user?.status === "available") {
      targets.push("user");
    }

    return targets;
  }
  private find(plugin: PluginEntry, scope: Scope): PluginEntry | undefined {
    return this.markets
      .find((m) => m.name === plugin.marketplace && m.scope === scope)
      ?.plugins.find((p) => same(plugin, p));
  }
  private detailItems(detail: Detail): Item[] {
    const { plugin: p } = detail;
    const items: Item[] = [];
    if (p.installed) {
      const action = p.status === "disabled" ? "enable" : "disable";
      items.push(
        this.operation(detail, action, caption(action) + " plugin", [p.scope]),
        this.operation(detail, "uninstall", "Uninstall", [p.scope]),
      );
    }

    const targets = this.targets(p);
    if (targets.length && (p.installed || p.status === "available")) {
      const label = p.installed ? "Install in " + caption(at(targets, 0)) + " scope" : "Install";
      items.push(this.operation(detail, "install", label, targets));
    }

    items.push({
      label: "Info",
      run: () => {
        this.push({ kind: "document", lines: infoRows(detail, "info") });
      },
    });
    return items;
  }
  private operation(detail: Detail, operation: Operation, label: string, scopes: Scope[]): Item {
    return {
      label,
      run: () => {
        const scope = at(scopes, -1);
        const form: Form = {
          kind: "form",
          scope,
          scopes,
          operation,
          detail,
          local: initialLocal(detail.plugin, operation),
        };
        if (operation === "install") {
          this.inspectOffer(form);
        } else if (operation !== "uninstall" && detail.plugin.layer !== "both") {
          this.submit(form);
        } else {
          this.push(form);
        }
      },
    };
  }
  private inspectOffer(form: Form, changing = false): void {
    if (!changing) {
      this.push({ kind: "document", lines: [] });
    }

    const p = form.detail.plugin;
    const source = this.find(p, form.scope) ?? p;
    this.inspect(
      source,
      (detail) => {
        const { info } = detail;
        if (info.status !== "available") {
          assert.ok(info.status !== "failed");
          const plugin = {
            ...source,
            status: info.status,
            scope: info.scope ?? source.scope,
            version: info.version,
            description: info.description,
          };
          const lines = infoRows({ ...detail, plugin }, "blocked");
          this.position = newPosition({ kind: "document", lines });
          return;
        }

        const next = {
          ...form,
          detail: {
            ...detail,
            plugin: {
              ...source,
              status: "available" as const,
              version: detail.info.version ?? source.version,
            },
          },
        };
        this.position = newPosition(next, changing ? 0 : this.formItems(next).length - 1);
      },
      this.offerCheck(source, form.scope),
    );
  }
  private offerCheck(plugin: PluginEntry, target: Scope): OfferCheck {
    const source = this.markets.find(
      (m) => m.name === plugin.marketplace && m.scope === plugin.scope,
    );
    assert.ok(source);
    return { target, source };
  }
  private localOnly(form: Form): boolean {
    return this.markets.some(
      (m) =>
        m.name === form.detail.plugin.marketplace &&
        m.scope === form.scope &&
        m.layer === " (Local)",
    );
  }
  private chooseLayer(form: Form): boolean {
    return form.operation === "install"
      ? !this.localOnly(form)
      : form.detail.plugin.layer === "both";
  }
  private formItems(form: Form): Item[] {
    const { operation, scope, scopes } = form;
    const items: Item[] = [];
    if (scopes.length === 2) {
      items.push({
        label: "Scope: " + scopes.map((s) => choice(scopeNames[s], s === scope)).join("  "),
        choice: true,
        run: () => {
          const next = scope === "user" ? "project" : "user";
          this.inspectOffer({ ...form, scope: next }, true);
        },
      });
    }

    if (this.chooseLayer(form)) {
      items.push({
        label: "Configuration: " + choice("Base", !form.local) + "  " + choice("Local", form.local),
        choice: true,
        run: () => {
          form.local = !form.local;
        },
      });
    }

    items.push({
      label: caption(operation),
      run: () => {
        if (operation === "uninstall") {
          this.push({ ...form, kind: "remove", expectedRemoval: removalPreview(form) });
        } else {
          this.submit(form);
        }
      },
    });
    return items;
  }
  private actions(page: Page): Item[] {
    switch (page.kind) {
      case "root":
        return this.rootItems();
      case "catalog":
        return page.market.plugins.map((p) => this.pluginItem(p));
      case "market":
        return this.marketItems(page);
      case "document":
        return [];
      case "detail":
        return this.detailItems(page);
      case "form":
        return this.formItems(page);
      case "remove":
        return [
          {
            label: "Cancel",
            run: () => {
              this.back();
            },
          },
          {
            label: "Uninstall",
            run: () => {
              this.submit(page);
            },
          },
        ];
    }
  }

  private submit(form: Form): void {
    const { operation, scope, detail } = form;
    const selection = {
      ...keyFor(detail.plugin, operation),
      ...(form.kind === "remove" && { expectedRemoval: form.expectedRemoval }),
      scope,
      local: form.local || (operation === "install" && this.localOnly(form)),
    };
    this.writing = true;
    this.pending = this.mutate(selection, form).finally(() => {
      this.items = [];
      this.writing = false;
      if (this.isOpen()) {
        this.options.tui.requestRender();
      }
    });
  }
  private resultTarget({ detail, operation, scope, local }: Form): string {
    if (detail.plugin.layer === "both" && (operation === "disable" || operation === "enable")) {
      return local ? " in Local" : " in Base";
    }

    const other = this.find(detail.plugin, scope === "project" ? "user" : "project");
    const preposition = operation === "uninstall" ? " from " : " in ";
    return other?.installed ? preposition + caption(scope) + " scope" : "";
  }
  private async mutate(selection: PickerResult, form: Form): Promise<void> {
    const { operation, detail } = form;
    const check =
      operation === "install"
        ? { ...this.offerCheck(detail.plugin, form.scope), confirmed: detail.info }
        : undefined;
    let result: BrowserResult;
    try {
      result = await this.options.perform(selection, check);
    } catch {
      result = {
        text: "Command failed unexpectedly.",
        info: undefined,
        success: false,
        reload: false,
      };
    }

    if (this.closed) {
      return;
    }

    this.reload ||= result.reload;
    const prefix = result.declaration === "added" ? "✓ " : "⊘ ";
    const summary = result.success
      ? "✓ " + past[operation] + " " + clean(selection.plugin) + this.resultTarget(form) + "."
      : prefix + clean(result.text);
    const notes = (result.notes ?? []).flatMap((note) =>
      note.split("\n").map(clean).filter(Boolean),
    );
    this.notice = { lines: [summary, ...notes], presented: false };
    try {
      const markets = await this.options.refresh();
      if (this.isOpen()) {
        this.reconcile(markets, selection, result, detail);
      }
    } catch {
      if (!this.isOpen()) {
        return;
      }

      this.markets = [];
      this.pages = [];
      this.stack.length = 0;
      this.position = newPosition({
        kind: "document",
        result: true,
        lines: [...this.notice.lines, "Could not refresh the browser. Close it and try again."],
      });
      this.notice = undefined;
    }
  }
  private restoreList(
    root: Position,
    catalog: Position | undefined,
    old: readonly MarketplaceEntry[],
  ): boolean {
    if (catalog?.page.kind !== "catalog") {
      const installed = this.tab === 1;
      const selected = at(currentRows(old, installed), root.cursor);
      restoreSelection(
        root,
        currentRows(this.markets, installed),
        (p) => same(p, selected) && p.scope === selected.scope,
      );
      return true;
    }

    const previous = catalog.page.market;
    const page = restoreSelection(
      root,
      this.pages,
      ({ market }) => marketKey(market) === marketKey(previous),
    );
    if (!page) {
      return false;
    }

    const { market } = page;
    this.push(page);
    this.push({ ...page, kind: "catalog" }, catalog.cursor);
    this.position.offset = catalog.offset;
    const selected = at(previous.plugins, catalog.cursor);
    return (
      restoreSelection(
        this.position,
        market.plugins,
        (p) => same(p, selected) && p.scope === selected.scope,
      ) !== undefined
    );
  }
  private reconcile(
    markets: readonly MarketplaceEntry[],
    selection: PickerResult,
    result: BrowserResult,
    inspected: Detail,
  ): void {
    const route = [...this.stack, this.position];
    const previous = route.find(({ page }) => page.kind === "detail");
    const catalog = route.find(({ page }) => page.kind === "catalog");
    const old = this.markets;
    this.items = [];
    this.markets = markets;
    this.pages = marketPages(markets, this.pages);
    this.stack.length = 0;
    this.position = at(route, 0);
    if (!this.restoreList(this.position, catalog, old) || previous?.page.kind !== "detail") {
      return;
    }

    const original = previous.page;
    const p = original.plugin;
    const keepOriginal = p.installed || !result.success;
    const scope = keepOriginal ? p.scope : selection.scope;
    const current = this.find(p, scope);
    if (!current || (selection.action === "uninstall" && !current.installed)) {
      return;
    }

    const show = (detail: Detail) => {
      const cursor = result.declaration === "removed" ? previous.cursor : 0;
      const focus =
        result.success && selection.action === "install"
          ? this.detailItems(detail).length - 1
          : cursor;
      this.position = newPosition(detail, focus);
    };

    this.push({ kind: "document", lines: [] });
    if (catalog) {
      this.inspect(current, show);
    } else {
      show({ ...(keepOriginal ? original : inspected), plugin: current });
    }
  }
  private undersized(): boolean {
    const { terminal } = this.options.tui;
    return this.width < 60 || this.height < 20 || terminal.columns < 60 || terminal.rows < 20;
  }
  handleInput(data: string): void {
    if (this.closed || isKeyRelease(data)) {
      return;
    }

    const key = parseKey(data);
    if (key === "ctrl+c" || ((this.writing || this.undersized()) && key === "escape")) {
      this.close();
      return;
    }

    if (key === undefined || this.undersized() || this.writing) {
      return;
    }

    // Pi can deliver input after inspection settles but before the requested frame.
    if (key !== "escape" && (this.reading || this.notice?.presented === false)) {
      return;
    }

    if (this.notice?.presented) {
      this.notice = undefined;
    }

    if (key === "escape") {
      this.back();
    } else {
      this.navigate(key);
    }

    if (this.isOpen()) {
      this.options.tui.requestRender();
    }
  }
  private navigate(key: string): void {
    const pos = this.position;
    const horizontal = key === "right" || key === "left";

    if (horizontal && pos.page.kind === "root") {
      this.items = [];
      this.tab = (this.tab + (key === "right" ? 1 : 2)) % 3;
      this.position = newPosition({ kind: "root" });
    } else if (pos.page.kind === "remove" && horizontal) {
      pos.cursor = key === "left" ? 0 : 1;
    } else if (pos.page.kind === "remove" && (key === "tab" || key === "shift+tab")) {
      pos.cursor = 1 - pos.cursor;
    } else {
      this.select(key, horizontal);
    }
  }
  private select(key: string, horizontal: boolean): void {
    const pos = this.position;
    const item = this.items[pos.cursor];
    if (key === "enter" || ((horizontal || key === "space") && item?.choice)) {
      item?.run();
    } else if (key === "space" && this.tab === 1 && pos.page.kind === "root" && item?.plugin) {
      this.toggle(item.plugin);
    } else {
      this.move(key);
    }
  }
  private toggle(p: PluginEntry): void {
    this.push({ kind: "document", lines: [] });
    this.inspect(p, (detail) => {
      this.submit({
        kind: "form",
        detail,
        operation: p.status === "disabled" ? "enable" : "disable",
        scope: p.scope,
        scopes: [p.scope],
        local: p.toggleLocal,
      });
    });
  }
  private move(key: string): void {
    const pos = this.position;
    const step = this.infoSize || this.capacity;
    const deltas: Record<string, number> = {
      down: 1,
      up: -1,
      pageDown: step,
      pageUp: -step,
      home: -Infinity,
      end: Infinity,
    };
    const delta = deltas[key] ?? 0;
    if (
      this.page.kind === "document" ||
      this.page.kind === "remove" ||
      (this.infoSize && Math.abs(delta) === step)
    ) {
      pos.offset = Math.min(this.documentEnd, Math.max(0, pos.offset + delta));
    } else {
      pos.cursor = Math.max(0, Math.min(this.items.length - 1, pos.cursor + delta));
    }
  }

  private accent(value: string): string {
    return this.options.theme.fg("accent", value);
  }
  private muted(value: string): string {
    return this.options.theme.fg("muted", value);
  }
  private header(): string[] {
    const theme = this.options.theme;
    const tab = at(tabs, this.tab);
    const strip =
      this.width < 80
        ? " " +
          this.muted("‹ ") +
          theme.inverse(tab) +
          " " +
          String(this.tab + 1) +
          "/3" +
          this.muted(" ›")
        : tabs.map((t) => (t === tab ? theme.inverse(" " + t + " ") : " " + t + " ")).join("");
    const lines = ["", "  " + theme.bold("Plugins") + " " + strip, ""];
    if (this.width >= 80 && this.width < 88) {
      return lines;
    }

    return lines.map(
      (line, i) =>
        line + " ".repeat(this.width - 9 - visibleWidth(line)) + this.accent(at(logo, i)),
    );
  }
  private title(page: Exclude<Page, { kind: "root" }>): string {
    switch (page.kind) {
      case "document":
        return page.result ? "Result" : "Info";
      case "detail":
        return clean(page.plugin.name);
      case "market":
      case "catalog":
        return clean(page.market.name) + " [" + page.market.scope + "]" + page.market.layer;
      case "form":
        return caption(page.operation) + " · " + clean(page.detail.plugin.name);
      case "remove":
        return "Uninstall " + clean(page.detail.plugin.name) + "?";
    }
  }
  private fields(rows: [string, string][]): string[] {
    const lead = Math.max(...rows.map(([name]) => name.length)) + 3;
    return rows.map(
      ([name, value]) =>
        "  " +
        this.options.theme.bold(name + ":") +
        " ".repeat(lead - name.length - 1) +
        clean(value),
    );
  }
  private packed(fields: [string, string][], first: number, second: number): string {
    return (
      "  " +
      [first, second]
        .map((index) => {
          const [name, value] = at(fields, index);
          return this.options.theme.bold(name + ":") + " " + clean(value);
        })
        .join(" · ")
    );
  }
  private details(detail: Detail, space: number): string[] {
    const { plugin: p, info } = detail;
    const fields: [string, string][] = [
      ["Status", marks[p.status] + " " + status(p)],
      ["Marketplace", p.marketplace],
    ];
    if (p.installed) {
      fields.push(["Scope", p.scope + layerLabels[p.layer]]);
    }

    fields.push(["Version", p.version ?? "unknown"]);
    const description = clean(info.description ?? p.description ?? "");
    const summary = kinds(info).join(", ");
    const width = this.width - 3;
    const body = description ? proseRows(description, width) : [];
    const room = space - this.items.length - 1;
    const least = Number(!!description) + Number(!!summary);
    const packed = p.installed && description && room < fields.length + least + 2;
    const lines = packed
      ? [this.packed(fields, 0, 3), this.packed(fields, 1, 2)]
      : this.fields(fields);
    if (!packed && least && room - lines.length > least) {
      lines.push("");
    }

    const gap = !packed && least === 2 && room - lines.length > least;
    const limit = room - lines.length - Number(!!summary) - Number(gap);
    if (body.length > limit) {
      const remainder = body.splice(limit - 1);
      body.push(cut(remainder.join(" "), width));
    }

    lines.push(...body.map((line) => "  " + line));
    if (gap) {
      lines.push("");
    }

    if (summary) {
      lines.push("  " + (p.installed ? "Installed components: " : "Components: ") + summary);
    }

    return [...lines, ""];
  }
  private installInfo(lines: DocumentLine[], room: number): string[] {
    const all = lines.flatMap((line) => proseRows(cleanLine(line), this.width - 7));
    this.documentEnd = Math.max(0, all.length - room);
    const offset = Math.min(this.position.offset, this.documentEnd);
    this.position.offset = offset;
    if (this.documentEnd) {
      this.range =
        "Info " +
        String(offset + 1) +
        "\u2013" +
        String(offset + room) +
        " of " +
        String(all.length);
      this.infoSize = room;
    }

    return all.slice(offset, offset + room).map((line) => "    " + line);
  }
  private form(form: Form, room: number): string[] {
    const fixed: string[] = [];
    if (form.scopes.length === 1) {
      fixed.push("    Scope: " + scopeNames[form.scope]);
    }

    if (!this.chooseLayer(form)) {
      fixed.push(
        "    Configuration: " +
          (form.local || (form.operation === "install" && this.localOnly(form)) ? "Local" : "Base"),
      );
    }

    const buttons = this.buttons();
    if (form.operation !== "install") {
      return [...fixed, ...buttons];
    }

    const trust = [
      "    " + this.options.theme.bold("⚠ Plugins can run code on your computer."),
      "      Install only plugins that you trust.",
      "",
    ];
    const space = room - trust.length - fixed.length - buttons.length;
    const lines = this.installInfo(infoRows(form.detail, "install"), space);
    if (lines.length < space) {
      lines.push("");
    }

    if (form.scopes.length > 1 && fixed.length) {
      buttons.splice(-1, 0, ...fixed);
      return [...lines, ...trust, ...buttons];
    }

    return [...lines, ...trust, ...fixed, ...buttons];
  }
  private buttons(): string[] {
    return this.items.flatMap(({ label }, index) => {
      const selected = index === this.position.cursor;
      const pieces =
        label.startsWith("Scope:") && visibleWidth(label) > this.width - 9
          ? label.replace("  (", "\n       (").split("\n")
          : [label];
      return pieces.map((text, i) =>
        selected && i === 0 ? "  " + this.accent("❯ " + text) : "    " + text,
      );
    });
  }
  private removal(form: Extract<Form, { kind: "remove" }>, room: number): string[] {
    const { expectedRemoval: preview } = form;
    const plugin = form.detail.plugin;
    const lines = [
      caption(preview.scope) +
        (preview.local ? " / Local · " : " / Base · ") +
        clean(preview.plugin),
      preview.scope === "project"
        ? "Applies to this repository. User installations are unchanged."
        : "Applies to all projects using this User installation. Project installations are unchanged.",
    ];
    if (preview.retainedBy !== null) {
      lines.push(
        "Remove only this declaration. The other configuration still declares this plugin\u003b its installation and saved data remain. Pruning is skipped.",
        "Will retain:",
        "  " + id(plugin),
      );
    } else {
      lines.push(
        "Delete saved plugin data.",
        "Will uninstall:",
        "  " + id(plugin),
        "Any plugins that require this plugin will be disabled on the next load.",
        "Leave unused dependency installations in place.",
        "Reload after removal to update the active session.",
      );
    }

    return this.document(lines, room);
  }
  private document(lines: DocumentLine[], room: number, result = false): string[] {
    const width = this.width - 9;
    const rows = lines.flatMap((line, index) => {
      if (result && index === 0 && typeof line === "string") {
        const color = line.startsWith("✓") ? "accent" : "error";
        return wrapTextWithAnsi(line, width).map((row) => this.options.theme.fg(color, row));
      }

      return proseRows(line, width);
    });
    this.documentEnd = Math.max(0, rows.length - room);
    const offset = Math.min(this.position.offset, this.documentEnd);
    this.position.offset = offset;
    if (!this.documentEnd) {
      return rows.map((line) => "    " + line);
    }

    this.infoSize = room;
    this.range =
      String(offset + 1) + "\u2013" + String(offset + room) + " of " + String(rows.length);
    const size = Math.max(1, Math.floor(((room - 2) * room) / rows.length));
    const start = 1 + Math.round((offset / this.documentEnd) * (room - 2 - size));
    return rows.slice(offset, offset + room).map((line, i) => {
      const middle = i === room - 1 ? "↓" : "│";
      const track = i === 0 ? "↑" : middle;
      const bar = i >= start && i < start + size ? "┃" : this.options.theme.fg("dim", track);
      return "    " + line + " ".repeat(this.width - 8 - visibleWidth(line)) + bar;
    });
  }
  private body(page: Page, space: number): string[] {
    switch (page.kind) {
      case "root":
      case "catalog":
        return this.list(space);
      case "document":
        return this.document(page.lines.map(cleanLine), space, page.result);
      case "detail":
        return [...this.details(page, space), ...this.buttons()];
      case "market": {
        const count = page.market.pluginCount;
        const noun = count === 1 ? " plugin" : " plugins";
        return [
          ...this.fields([
            ["Source", page.market.source],
            ["Available", count === undefined ? "unknown" : String(count) + noun],
            ["Installed", page.installed.join(", ") || "none"],
            ["Autoupdate", page.market.autoupdate ? "on" : "off"],
          ]),
          "",
          ...this.buttons(),
        ];
      }

      case "form":
        return this.form(page, space);
      case "remove": {
        const confirm = this.position.cursor === 1;
        const button = (label: string, selected: boolean) => {
          if (!selected) {
            return " " + label;
          }

          const styled = this.options.theme.inverse(label);
          return (styled === label ? "❯" : " ") + styled;
        };

        return [
          ...this.removal(page, space - 2),
          "",
          "  " + button(" Cancel ", !confirm) + " " + button(" Uninstall ", confirm),
        ];
      }
    }
  }

  private empty(): string[] {
    if (this.page.kind === "catalog") {
      return ["No plugins in this marketplace."];
    }

    if (this.tab === 1) {
      return ["No plugins installed. Install one from Browse."];
    }

    if (!this.markets.length) {
      return ["No marketplaces. After closing, run", "/claude:plugin marketplace add <source>"];
    }

    return [
      this.markets.some((m) => m.plugins.length)
        ? "No plugins to install. See Installed."
        : "No plugins in your marketplaces. See Installed.",
    ];
  }
  private itemLines(item: Item, selected: boolean): string[] {
    const prefix = selected ? "  " + this.accent("❯ ") : "    ";
    const focus = (text: string) => (selected ? this.accent(text) : text);
    const lines: string[] = [];
    if (item.plugin) {
      const { head, name, suffix } = labelFor(item.plugin, this.width, this.page.kind === "root");
      lines.push(prefix + head + focus(name) + this.muted(suffix));
    } else {
      lines.push(prefix + focus(cut(item.label, this.width - 9)));
    }

    if (item.description) {
      lines.push("      " + this.muted(cut(safeProse(item.description), this.width - 11)));
    }

    return lines;
  }
  private list(space: number): string[] {
    if (!this.items.length) {
      return this.empty().map((line) => "  " + this.muted("  " + line));
    }

    const lines = this.height >= 24 ? [""] : [];
    const room = space - lines.length;
    const pos = this.position;
    const size = (item: Item) => (item.description ? 2 : 1);
    pos.offset = Math.min(pos.offset, pos.cursor);
    let used = size(at(this.items, pos.cursor));
    for (let index = pos.cursor - 1; index >= pos.offset; index--) {
      used += size(at(this.items, index));
      if (used > room) {
        pos.offset = index + 1;
        break;
      }
    }

    let index = pos.offset;
    for (const item of this.items.slice(index)) {
      if (lines.length + size(item) > space) {
        break;
      }

      lines.push(...this.itemLines(item, index === pos.cursor));
      index++;
    }

    this.capacity = index - pos.offset;
    this.range =
      String(pos.offset + 1) + "\u2013" + String(index) + " of " + String(this.items.length);
    return lines;
  }
  private hint(): string {
    const wide = this.width >= 70;
    const arrows = wide ? "↑ ↓ navigate" : "↑↓ move";
    const current = this.items[this.position.cursor];
    if (!current || this.page.kind === "remove") {
      if (!this.infoSize) {
        return "";
      }

      return wide
        ? "↑ ↓ scroll · PgUp/PgDn page · Home/End"
        : "↑↓ scroll · PgUp/Dn page · Home/End";
    }

    if (current.choice) {
      return arrows + " · ← → choose · Space/Enter next";
    }

    if (this.page.kind !== "root" && this.page.kind !== "catalog") {
      return arrows + " · Enter select";
    }

    const verb = current.plugin?.status === "disabled" ? "enable" : "disable";
    const toggle = this.tab === 1 ? " · Space " + verb : "";
    return arrows + toggle + " · Enter " + (wide ? "details" : "open");
  }
  private footer(notices: string[]): string[] {
    const wide = this.width >= 70;
    const help: string[] = [];
    if (this.infoSize && this.page.kind === "form") {
      help.push("PgUp/PgDn info");
    }

    if (this.items.length > this.capacity) {
      help.push(wide ? "PgUp/PgDn page" : "PgUp/Dn");
    }

    if (this.page.kind === "root") {
      help.push(wide ? "← → tabs" : "←→ tabs");
    }

    if (this.page.kind === "remove") {
      help.push("Tab/←→ choose", "Enter select");
    }

    help.push(this.page.kind === "root" ? "Esc close" : "Esc back");

    const gap = this.range ? "   " : "";
    const reload = this.reload ? gap + this.accent("Run /reload after closing.") : "";
    return [
      ...notices,
      "  " + this.muted(this.range) + reload,
      "  " + this.muted(this.hint()),
      "  " + this.muted(help.join(" · ")),
    ];
  }
  private feedback(): string[] {
    if (this.reading || this.writing) {
      return ["  Working…"];
    }

    if (this.notice) {
      const text = this.notice.lines.join(" ");
      const wrapped = wrapTextWithAnsi(text.slice(2), this.width - 5);
      if (wrapped.length > 2) {
        this.push({ kind: "document", result: true, lines: this.notice.lines });
        this.notice = undefined;
        return [""];
      }

      this.notice.presented = true;
      const color = text.startsWith("✓") ? "accent" : "error";
      return wrapped.map(
        (line, i) =>
          "  " + this.options.theme.fg(color, (i === 0 ? text.slice(0, 2) : "  ") + line),
      );
    }

    if (this.page.kind === "root" && this.tab !== 2) {
      const broken = this.markets.find((m) => m.pluginCount === undefined);
      if (broken) {
        return wrapTextWithAnsi(
          "  " +
            this.options.theme.fg(
              "error",
              "⊘ Cannot read " + clean(broken.name) + " [" + broken.scope + "].",
            ),
          this.width - 2,
        );
      }
    }

    return [""];
  }
  render(width: number): string[] {
    if (this.closed) {
      return [];
    }

    this.width = width;
    const height = this.options.tui.terminal.rows;
    this.height = height;
    if (this.undersized()) {
      return [
        "",
        "  " + this.accent("Plugin browser"),
        "  Resize to at least 60 columns × 20 rows.",
        "  Current: " + String(width) + " × " + String(height) + ". Escape closes.",
      ]
        .slice(height > 3 ? 0 : 1, height > 3 ? 4 : 1 + height)
        .map((line) => cut(line, width));
    }

    const notices = this.feedback().slice(0, Math.min(6, height - 17));
    const page = this.page;
    const lines = this.header();
    if (page.kind !== "root") {
      lines.push("  " + this.accent("‹ " + this.title(page)));
      if (height >= 24) {
        lines.push("");
      }
    }

    this.range = "";
    this.infoSize = 0;
    this.items = this.actions(page);
    this.capacity = this.items.length;
    this.position.cursor = Math.min(this.position.cursor, Math.max(0, this.items.length - 1));
    const bottom = height - notices.length - 3;
    lines.push(...this.body(page, bottom - lines.length));
    while (lines.length < bottom) {
      lines.push("");
    }

    return [...lines, ...this.footer(notices)].map((line) => cut(line, width - 1));
  }
}
