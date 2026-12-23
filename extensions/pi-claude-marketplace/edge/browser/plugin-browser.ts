/** @fileoverview Pi owns the viewport. Only the current page may accept a completed read. */
import assert from "node:assert/strict";

import { isKeyRelease, parseKey, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { marketplaceDescription } from "../marketplace-counts.ts";

import { createBrowserList, emptyText, firstFilters, nearestAction } from "./browser-list.ts";
import { caption, clean, cleanLine, cut, plain, proseRows, safeProse } from "./browser-text.ts";
import { CutRing, SearchEditor, typedText } from "./text-editor.ts";
import { rangeText, scrollGlyph, thumbOf, windowOf } from "./viewport.ts";

import type { RemovalExpectation } from "../../orchestrators/plugin/uninstall.ts";
import type { Theme } from "../../platform/pi-api.ts";
import type { PluginInfoRow } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  BrowserList,
  FilterRow,
  Filters,
  ListEntry,
  MarketPage,
  ScopeChoice,
} from "./browser-list.ts";
import type { DocumentLine } from "./browser-text.ts";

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
  readonly displayName: string | undefined;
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
type Page =
  | { kind: "root" }
  | { kind: "filters" }
  | MarketPage
  | { readonly kind: "catalog"; readonly market: MarketplaceEntry; query: string }
  | Detail
  | Form
  | { kind: "document"; lines: DocumentLine[]; result?: boolean };
type ListRecord = PluginEntry | MarketPage | FilterRow;
interface Position {
  readonly page: Page;
  cursor: number;
  offset: number;
  /** The focused entry of a list, found again in `shown` when the list changes. */
  id: string | undefined;
  shown: readonly ListEntry<ListRecord>[];
  /** Whether each entry of `shown` takes two rows. */
  tall: boolean;
}
interface Item {
  readonly label: string;
  readonly run: () => void;
  readonly choice?: boolean;
}
/** A control above the list. Its key works on the list and in the search field (TUI-S32). */
interface Control {
  readonly label: string;
  readonly key: string;
  readonly run: () => void;
}
const tabs = ["Browse", "Installed", "Marketplaces"];
const scopeChoices = ["all", "project", "user"] as const;
const tabSteps: Record<string, number> = { right: 1, tab: 1, left: -1, "shift+tab": -1 };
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

function same(a: PluginEntry, b: PluginEntry): boolean {
  return a.name === b.name && a.marketplace === b.marketplace;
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

function newPosition(page: Page, cursor = 0): Position {
  return { page, cursor, offset: 0, id: undefined, shown: [], tall: false };
}

function isMarket(record: ListRecord): record is MarketPage {
  return "kind" in record && record.kind === "market";
}

function isFilter(record: ListRecord): record is FilterRow {
  return "kind" in record && record.kind === "filter";
}

/** The control callbacks hold raw scoped records, never labels recovered from cells. */
export class PluginBrowser {
  readonly capturesViewportInput = true;
  private readonly options: PluginBrowserOptions;
  private markets: readonly MarketplaceEntry[];
  private lists: BrowserList;
  private position = newPosition({ kind: "root" });
  private readonly stack: Position[] = [];
  private tab = 0;
  /** The search of each tab. */
  private queries = tabs.map(() => "");
  private readonly scopes = tabs.map((): ScopeChoice => "all");
  private filters: Filters = firstFilters;
  /** The search of the marketplaces in Filters. */
  private checklistQuery = "";
  private readonly ring = new CutRing();
  private readonly editor = new SearchEditor(this.ring);
  private editing = false;
  private width = 0;
  private height = 0;
  private closed = false;
  private epoch = 0;
  private reading = false;
  private writing = false;
  private pending: Promise<void> | undefined;
  private notice: { readonly lines: string[]; presented: boolean } | undefined;
  private reload = false;
  // The rows of a page that is not a list.
  private items: Item[] = [];
  private capacity = 1;
  private range = "";
  private documentEnd = 0;
  private infoSize = 0;

  constructor(options: PluginBrowserOptions) {
    this.options = options;
    this.markets = options.marketplaces;
    this.lists = createBrowserList(this.markets);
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
  /** The entries that the current state asks for, even before the next frame. */
  private entries(): readonly ListEntry<ListRecord>[] {
    const pos = this.position;
    const { page } = pos;
    let entries: readonly ListEntry<ListRecord>[];
    if (page.kind === "catalog") {
      entries = this.lists.catalog(page, page.query);
    } else if (page.kind === "filters") {
      entries = this.lists.checklist(this.query, this.filters);
    } else if (page.kind !== "root") {
      return [];
    } else if (this.tab === 2) {
      entries = this.lists.marketplaces(this.query, this.scope);
    } else {
      entries = this.lists.plugins({ installed: this.tab === 1, ...this.view });
    }

    // TUI-S46: focus follows the item. Its neighbor takes the place of one that is gone.
    if (entries !== pos.shown) {
      const index = entries.findIndex(({ id }) => id === pos.id);
      pos.shown = entries;
      pos.tall = entries.every(({ tall }) => tall);
      this.focus(index < 0 ? pos.cursor : index);
    }

    return entries;
  }
  // Either the page is a list and has no items, or it has items and no entries.
  private count(): number {
    return this.items.length + this.position.shown.length;
  }
  private focus(index: number, delta = 0): void {
    const pos = this.position;
    const last = this.count() - 1;
    // An emptied list keeps its place for the time when its entries come back (PBC-03).
    if (last < 0) {
      return;
    }

    const next = Math.max(0, Math.min(last, index));
    const from = Math.min(last, pos.cursor);
    pos.cursor =
      pos.page.kind === "filters"
        ? nearestAction(this.lists.checklist(this.query, this.filters), next, from, delta)
        : next;
    pos.id = pos.shown[pos.cursor]?.id;
  }
  private hasRecords(tab: number): boolean {
    return tab === 2
      ? this.markets.length > 0
      : this.markets.some(({ plugins }) => plugins.some((p) => tab === 0 || p.installed));
  }
  /** TUI-S113: a list has a search field only while it has a record. */
  private hasField(): boolean {
    const { page } = this;
    return page.kind === "catalog"
      ? page.market.plugins.length > 0
      : page.kind === "filters" || (page.kind === "root" && this.hasRecords(this.tab));
  }
  /** The search of the current list, or an empty text on every other page. */
  private get query(): string {
    const { page } = this;
    if (page.kind === "catalog") {
      return page.query;
    }

    if (page.kind === "filters") {
      return this.checklistQuery;
    }

    return page.kind === "root" ? at(this.queries, this.tab) : "";
  }
  private get scope(): ScopeChoice {
    return at(this.scopes, this.tab);
  }
  private get view() {
    return { query: this.query, scope: this.scope, filters: this.filters };
  }
  private search(query: string): void {
    const { page } = this;
    if (page.kind === "catalog") {
      page.query = query;
    } else if (page.kind === "filters") {
      this.checklistQuery = query;
    } else {
      this.queries[this.tab] = query;
    }

    this.position.offset = 0;
  }
  /** Shows what the field holds, from the first match on. */
  private searchTyped(): void {
    this.search(this.editor.text);
    this.position.cursor = 0;
    this.position.id = undefined;
  }
  /** TUI-S40: a tab without a record has nothing to narrow, so it has no control. */
  private controls(): Control[] {
    if (this.page.kind !== "root" || !this.hasRecords(this.tab)) {
      return [];
    }

    const { scope } = this;
    const options = scopeChoices.map((name) => choice(caption(name), name === scope)).join("  ");
    const controls: Control[] = [
      {
        label: "Scope " + this.muted("^S") + ": " + options,
        key: "ctrl+s",
        run: () => {
          this.chooseScope(at(scopeChoices, (scopeChoices.indexOf(scope) + 1) % 3));
        },
      },
    ];
    if (this.tab === 0) {
      const active = this.lists.activeFilters(this.filters);
      controls.push({
        label: "Filters " + (active ? "(" + String(active) + ") " : "") + this.muted("^F"),
        key: "ctrl+f",
        run: () => {
          this.editing = false;
          this.push({ kind: "filters" });
        },
      });
    }

    return controls;
  }
  private chooseScope(scope: ScopeChoice): void {
    this.scopes[this.tab] = scope;
    this.position.offset = 0;
    if (this.editing) {
      this.searchTyped();
    }
  }
  private open(record: PluginEntry | MarketPage): void {
    if (isMarket(record)) {
      this.push(record);
      return;
    }

    this.push({ kind: "document", lines: [] });
    this.inspect(record, (detail) => {
      this.position = newPosition(detail);
    });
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
          this.push({ kind: "catalog", market, query: "" });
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
      case "market":
        return this.marketItems(page);
      case "root":
      case "filters":
      case "catalog":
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
      this.lists = createBrowserList(this.markets);
      this.stack.length = 0;
      this.position = newPosition({
        kind: "document",
        result: true,
        lines: [...this.notice.lines, "Could not refresh the browser. Close it and try again."],
      });
      this.notice = undefined;
    }
  }
  private restoreList(root: Position, catalog: Position | undefined): boolean {
    if (catalog?.page.kind !== "catalog") {
      return true;
    }

    const entry = this.lists.marketplaces(this.query, this.scope).find(({ id }) => id === root.id);
    if (!entry) {
      return false;
    }

    const { market } = entry.record;
    const query = market.plugins.length ? catalog.page.query : "";
    this.push(entry.record);
    this.push({ kind: "catalog", market, query }, catalog.cursor);
    this.position.offset = catalog.offset;
    this.position.id = catalog.id;
    this.entries();
    return this.position.id === catalog.id;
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
    this.items = [];
    this.markets = markets;
    this.lists = createBrowserList(markets);
    this.queries = this.queries.map((query, tab) => (this.hasRecords(tab) ? query : ""));
    this.stack.length = 0;
    this.position = at(route, 0);
    if (!this.restoreList(this.position, catalog) || previous?.page.kind !== "detail") {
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

    if (this.undersized() || this.writing) {
      return;
    }

    // Pi can deliver input after inspection settles but before the requested frame.
    if (key !== "escape" && (this.reading || this.notice?.presented === false)) {
      return;
    }

    // Wide characters, combining marks and pastes have no key name. A field also
    // knows forms of Home and End that have none.
    if (!this.editing && key === undefined && typedText(data) === undefined) {
      return;
    }

    this.act(data, key);
    if (this.isOpen()) {
      this.options.tui.requestRender();
    }
  }
  private act(data: string, key: string | undefined): void {
    if (this.notice?.presented) {
      this.notice = undefined;
    }

    const control = this.controls().find((c) => c.key === key);
    if (key === "escape") {
      this.escape();
    } else if (control) {
      control.run();
    } else if (this.editing) {
      this.edit(data, key);
    } else if (!this.startSearch(data) && key !== undefined) {
      this.navigate(key);
    }
  }
  /** TUI-S23: the text of the field goes first, then the field, the search and the page. */
  private escape(): void {
    if (this.editing) {
      this.editing = this.editor.text !== "";
      this.editor.clear();
      this.searchTyped();
    } else if (this.query) {
      this.search("");
    } else {
      this.back();
    }
  }
  private edit(data: string, key: string | undefined): void {
    const step = tabSteps[key ?? ""];
    if (key === "enter" || key === "down") {
      this.editing = false;
      if (this.page.kind === "filters") {
        this.focus(this.firstMatch());
      }
    } else if (step !== undefined && this.page.kind === "root" && !this.editor.text) {
      this.switchTab(step);
    } else if (this.editor.handle(data)) {
      this.searchTyped();
    }
  }
  /** The first marketplace that the search of Filters found, or no index. */
  private firstMatch(): number {
    const rows = this.entries();
    return this.query ? rows.findIndex(({ record }) => isFilter(record) && !!record.scopes) : -1;
  }
  /** TUI-S34: text typed on a list starts a new search, and a slash starts an empty one. */
  private startSearch(data: string): boolean {
    const text = typedText(data);
    if (text === undefined || text === " " || text === "?" || !this.hasField()) {
      return false;
    }

    this.editor.open(text === "/" ? "" : text);
    this.editing = true;
    this.searchTyped();
    return true;
  }
  private switchTab(step: number): void {
    this.items = [];
    this.editing = false;
    this.tab = (this.tab + step + tabs.length) % tabs.length;
    this.position = newPosition({ kind: "root" });
  }
  private navigate(key: string): void {
    const pos = this.position;
    const horizontal = key === "right" || key === "left";
    const step = tabSteps[key];

    if (step !== undefined && pos.page.kind === "root") {
      this.switchTab(step);
    } else if (pos.page.kind === "remove" && horizontal) {
      pos.cursor = key === "left" ? 0 : 1;
    } else if (pos.page.kind === "remove" && step !== undefined) {
      pos.cursor = 1 - pos.cursor;
    } else if (key === "up" && this.isAtTop() && this.hasField()) {
      this.editor.open(this.query);
      this.editing = true;
    } else {
      this.select(key, horizontal);
    }
  }
  /** Whether no row above the cursor can take it. In Filters a heading stands on top. */
  private isAtTop(): boolean {
    const { cursor, page } = this.position;
    return !this.entries().length || cursor === (page.kind === "filters" ? 1 : 0);
  }
  private select(key: string, horizontal: boolean): void {
    const pos = this.position;
    const record = this.entries()[pos.cursor]?.record;
    const item = this.items[pos.cursor];
    if (record && isFilter(record)) {
      this.selectFilter(record, key);
    } else if (record && key === "enter") {
      this.open(record);
    } else if (key === "enter" || ((horizontal || key === "space") && item?.choice)) {
      item?.run();
    } else if (key === "space" && this.tab === 1 && record && !isMarket(record)) {
      this.toggle(record);
    } else {
      this.move(key);
    }
  }
  private selectFilter(row: FilterRow, key: string): void {
    const used = key === "enter" || (key === "space" && row.checked !== undefined);
    const filters = used ? row.use?.() : undefined;
    if (filters) {
      this.filters = filters;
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
      this.focus(pos.cursor + delta, delta);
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
      case "filters":
        return "Filters";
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
      this.range = "Info " + rangeText(offset, offset + room, all.length);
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
    this.range = rangeText(offset, offset + room, rows.length);
    const thumb = thumbOf({
      room,
      shown: room,
      total: rows.length,
      offset,
      lastOffset: this.documentEnd,
    });
    return this.withScrollbar(
      rows.slice(offset, offset + room).map((line) => "    " + line),
      room,
      thumb,
    );
  }
  private withScrollbar(
    rows: readonly string[],
    room: number,
    thumb: ReturnType<typeof thumbOf>,
  ): string[] {
    return Array.from({ length: room }, (_, index) => {
      const line = rows[index] ?? "";
      const glyph = scrollGlyph(index, room, thumb);
      const bar = glyph === "┃" ? glyph : this.options.theme.fg("dim", glyph);
      return line + " ".repeat(this.width - 4 - visibleWidth(line)) + bar;
    });
  }
  private body(page: Page, space: number): string[] {
    switch (page.kind) {
      case "root":
      case "filters":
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

  private empty(): string {
    const { query, scope } = this;
    if (this.page.kind === "catalog") {
      return emptyText({ place: "catalog", query });
    }

    if (this.tab === 1) {
      return emptyText({ place: "installed", query, scope });
    }

    const unrecorded = scope !== "all" && !this.markets.some((m) => m.scope === scope);
    if (this.tab === 2 || !this.markets.length) {
      return emptyText({ place: "marketplaces", query, scope, unrecorded });
    }

    return this.hasField()
      ? emptyText({ place: "browse", query, scope, unrecorded, filtered: this.isFiltered() })
      : "No plugins in your marketplaces. See Installed.";
  }
  /** Whether the filters hide every plugin of Browse, also without the search. */
  private isFiltered(): boolean {
    return this.lists.filtersHideAll(this.view);
  }
  /** Draws the controls. One that does not fit starts the next row, whole. */
  private controlRows(): string[] {
    const rows: string[] = [];
    for (const { label } of this.controls()) {
      const row = rows.at(-1);
      if (row !== undefined && visibleWidth(row) + 3 + visibleWidth(label) <= this.width - 1) {
        rows[rows.length - 1] = row + "   " + label;
      } else {
        rows.push("    " + label);
      }
    }

    return rows;
  }
  private field(): string[] {
    if (!this.hasField()) {
      return [];
    }

    const { theme } = this.options;
    const nouns = ["plugins", "installed plugins", "marketplaces"];
    const place = this.page.kind === "filters" ? 2 : this.tab;
    const hint = "Search " + (this.page.kind === "catalog" ? "plugins" : at(nouns, place)) + "…";
    return [
      this.editing
        ? "  " + this.accent("❯ ⌕ ") + this.editor.render(this.width - 7, theme, hint)
        : "    " + this.muted("⌕ ") + (plain(this.query) || this.muted(hint)),
    ];
  }
  private filterLines(row: FilterRow, selected: boolean): string[] {
    const { label, checked, scopes } = row;
    if (row.heading) {
      return ["    " + this.options.theme.bold(label)];
    }

    if (!row.use) {
      return proseRows(label, this.width - 9).map((line) => "    " + this.muted(line));
    }

    const mark = checked ? "[x] " : "[ ] ";
    const box = checked === undefined ? "" : mark;
    const tail = scopes ? " [" + scopes.join(", ") + "]" : "";
    const text = box + cut(clean(label), this.width - 9 - visibleWidth(box + tail)) + tail;
    return [selected ? "  " + this.accent("❯ " + text) : "    " + text];
  }
  private entryLines({ record, tall }: ListEntry<ListRecord>, selected: boolean): string[] {
    if (isFilter(record)) {
      return this.filterLines(record, selected);
    }

    const prefix = selected ? "  " + this.accent("❯ ") : "    ";
    const focus = (text: string) => (selected ? this.accent(text) : text);
    const lines: string[] = [];
    let description: string;
    if (isMarket(record)) {
      const { market } = record;
      const label = clean(market.name) + " [" + market.scope + "]";
      lines.push(prefix + focus(cut(label, this.width - 9)));
      description = marketplaceDescription(market);
    } else {
      const { head, name, suffix } = labelFor(record, this.width, this.page.kind === "root");
      lines.push(prefix + head + focus(name) + this.muted(suffix));
      description = (record.description ?? "").replace(/ {2,}/gu, " ");
    }

    if (tall) {
      lines.push("      " + this.muted(cut(safeProse(clean(description)), this.width - 11)));
    }

    return lines;
  }
  private list(space: number): string[] {
    const entries = this.entries();
    const lines = [...this.controlRows(), ...this.field()];
    if (lines.length && this.height >= 24) {
      lines.push("");
    }

    if (!entries.length) {
      const text = proseRows(this.empty(), this.width - 9);
      return [...lines, ...text.map((line) => "  " + this.muted("  " + line))];
    }

    const pos = this.position;
    const free = space - lines.length;
    const room = pos.tall ? free - (free % 2) : free;
    const { offset, end, lastOffset } = windowOf({
      length: entries.length,
      heightAt: (index) => this.heightOf(at(entries, index)),
      room,
      cursor: pos.cursor,
      // The heading above the first box of Filters shows with that box.
      offset: this.isAtTop() ? 0 : pos.offset,
    });
    pos.offset = offset;
    this.capacity = end - offset;
    // Filters holds choices and no data, so its range shows only when the page scrolls.
    if (this.page.kind !== "filters" || this.capacity < entries.length) {
      this.range = rangeText(offset, end, entries.length);
    }

    const rows = entries
      .slice(offset, end)
      .flatMap((entry, index) =>
        this.entryLines(entry, !this.editing && offset + index === pos.cursor),
      );
    if (this.capacity === entries.length) {
      return [...lines, ...rows];
    }

    const total = entries.length;
    const thumb = thumbOf({ room, shown: this.capacity, total, offset, lastOffset });
    return [...lines, ...this.withScrollbar(rows, room, thumb)];
  }
  // Only the sentence of a search that found no marketplace can take more rows.
  private heightOf(entry: ListEntry<ListRecord>): number {
    return isFilter(entry.record)
      ? this.filterLines(entry.record, false).length
      : 1 + Number(entry.tall);
  }
  private toggleHint(record: PluginEntry | MarketPage): string {
    if (this.tab !== 1 || isMarket(record)) {
      return "";
    }

    return " · Space " + (record.status === "disabled" ? "enable" : "disable");
  }
  private fieldHint(tabHint: string): string {
    const hints = ["Type to search"];
    if (this.editor.text) {
      hints.push("← → caret");
    } else if (this.page.kind === "root") {
      hints.push(tabHint);
    }

    if (this.page.kind === "filters" && this.firstMatch() < 0) {
      hints.push("↓ / Enter filters");
    } else if (this.position.shown.length) {
      hints.push("↓ / Enter results");
    }

    return hints.join(" · ");
  }
  /** Names the key that can bring rows back to an empty list. */
  private emptyHint(): string {
    if (!this.hasField()) {
      return "";
    }

    const filters = this.page.kind === "root" && this.tab === 0;
    return filters && (!this.query || this.isFiltered()) ? "Ctrl+F filters" : "type to search";
  }
  private recordHint(record: ListRecord, wide: boolean): string {
    const search = " · type to search";
    if (isFilter(record)) {
      const use = record.checked === undefined ? "Enter select" : "Space toggle";
      return " · " + use + search + (wide ? " marketplaces" : "");
    }

    return this.toggleHint(record) + " · Enter " + (wide ? "details" : "open") + search;
  }
  private hint(): string {
    const wide = this.width >= 70;
    if (this.editing) {
      return this.fieldHint(wide ? "← → tabs" : "←→ tabs");
    }

    const arrows = wide ? "↑ ↓ navigate" : "↑↓ move";
    const pos = this.position;
    const record = pos.shown[pos.cursor]?.record;
    if (record) {
      return arrows + this.recordHint(record, wide);
    }

    const current = this.items[pos.cursor];
    if (!current || this.page.kind === "remove") {
      if (!this.infoSize) {
        return this.emptyHint();
      }

      return wide
        ? "↑ ↓ scroll · PgUp/PgDn page · Home/End"
        : "↑↓ scroll · PgUp/Dn page · Home/End";
    }

    return arrows + (current.choice ? " · ← → choose · Space/Enter next" : " · Enter select");
  }
  private escapeHint(wide: boolean): string {
    if (this.editing && !this.editor.text) {
      return this.position.shown.length ? "results" : "back";
    }

    if (this.query) {
      return this.editing || !wide ? "clear" : "clear search";
    }

    return this.page.kind === "root" ? "close" : "back";
  }
  private footer(notices: string[]): string[] {
    const wide = this.width >= 70;
    const help: string[] = [];
    if (this.infoSize && this.page.kind === "form") {
      help.push("PgUp/PgDn info");
    }

    if (this.count() > this.capacity && !this.editing) {
      help.push(wide ? "PgUp/PgDn page" : "PgUp/Dn");
    }

    if (this.page.kind === "root" && !this.editing) {
      help.push(wide ? "← → tabs" : "←→ tabs");
    }

    if (this.page.kind === "remove") {
      help.push("Tab/←→ choose", "Enter select");
    }

    if (this.editing && this.ring.latest() !== undefined) {
      help.push("Ctrl+Y paste deleted text");
    }

    help.push("Esc " + this.escapeHint(wide));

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
    this.entries();
    this.capacity = this.count();
    this.focus(this.position.cursor);
    const bottom = height - notices.length - 3;
    lines.push(...this.body(page, bottom - lines.length));
    while (lines.length < bottom) {
      lines.push("");
    }

    return [...lines, ...this.footer(notices)].map((line) => cut(line, width - 1));
  }
}
