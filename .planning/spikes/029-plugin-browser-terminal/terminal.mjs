/** Interactive design fixture. Run directly, or load as a Pi extension. */
import { pathToFileURL } from "node:url";
import { supportFixture, supportInfo, supportStatus, inspectFixture } from "./support.mjs";
import { tokenizeArgs } from "../../../extensions/pi-claude-marketplace/edge/args.ts";
import {
  rankMatch,
  compareSearchHits,
} from "../../../extensions/pi-claude-marketplace/domain/search-match.ts";
import { completionFlagEntries } from "../../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import {
  ProcessTerminal,
  isKeyRelease,
  matchesKey,
  parseKey,
  decodePrintableKey,
  sliceByColumn,
  truncateToWidth,
  visibleWidth,
  wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

const ESC = "\x1b[";
const reset = `${ESC}0m`;
const paint = (code) => (s) => `${ESC}${code}m${s}${reset}`;
/** Semantic styles for a plain terminal. NO_COLOR keeps attributes and drops every color. */
export function ansiPalette(env = process.env) {
  const plain = !!env.NO_COLOR;
  return {
    accent: paint(plain ? "1" : "38;5;117"),
    muted: paint(plain ? "2" : "38;5;245"),
    track: paint(plain ? "2" : "38;2;168;168;168"),
    danger: paint(plain ? "1" : "38;2;255;82;82"),
    logo: plain ? (s) => s : paint("38;2;255;82;82"),
    inverse: paint("7"),
    bold: paint("1"),
  };
}
/** The same styles from the theme of the Pi session that hosts the overlay. */
export function themePalette(theme) {
  return {
    accent: (s) => theme.fg("accent", s),
    muted: (s) => theme.fg("muted", s),
    track: (s) => theme.fg("dim", s),
    danger: (s) => theme.fg("error", s),
    logo: (s) => theme.fg("accent", s),
    inverse: (s) => theme.inverse(s),
    bold: (s) => theme.bold(s),
  };
}
/** The statuses Browse shows at first: the plugins a user can add. */
const SHOWN_STATUSES = ["available", "partial", "remote"];
const MIN_COLUMNS = 60;
const MIN_ROWS = 20;
const graphemes = new Intl.Segmenter();
/** Normalize Home and End before applying the field's modifier rules (TUI-S97). */
function fieldKey(data, search) {
  // Pi parses 7~ and 8~, but tmux can send 1~ and 4~ with the same modifiers.
  const input = data.replace(/^\x1b\[([14])(?=(?:;\d+(?::\d+)?)?~$)/, (_, code) =>
    code === "1" ? "\x1b[7" : "\x1b[8",
  );
  const key = parseKey(input);
  // In Discover, Ctrl with Shift or Alt still moves the caret. Source ignores Ctrl.
  const parts = key?.split("+");
  if (search && parts?.length > 2 && ["home", "end"].includes(parts.at(-1))) return parts.at(-1);
  return key?.replace(/^shift\+/, "");
}
/** Skip punctuation, then one run of letters and digits. Keep joined characters whole. */
function wordEdge(parts, caret, forward) {
  let inWord = false;
  for (;;) {
    const part = parts.containing(forward ? caret : caret - 1);
    if (!part) return caret;
    if (/[\p{L}\p{N}]/u.test(part.segment)) inWord = true;
    else if (inWord) return caret;
    caret = forward ? part.index + part.segment.length : part.index;
  }
}
const SOURCE_HINT = "owner/repo, Git URL, catalog URL or local path";
const SOURCE_REQUIRED = "Enter a marketplace source.";
const scopeChoices = [
  ["all", "All"],
  ["project", "Project"],
  ["user", "User"],
];
const scopeMenu = (op, subject) =>
  !subject &&
  ["import", "reset", "update", "fetch", "reinstall", "marketplace update"].includes(op);
const tabs = ["Browse", "Installed", "Marketplaces", "Pending", "Messages", "Settings"];
const official = "claude-plugins-official";
const summaries = {
  formatter: "Format files using project conventions.",
  "research-tools": "Collect sources and compare findings.",
  "language-tools": "Navigate symbols with a language server.",
  "tool-04": "Check commands before they run.",
  "tool-05": "Connect to a shared workspace.",
  "tool-06": "Run a workflow with specialist agents.",
  "tool-07": "Read events from an SSE stream.",
  "tool-08": "Connect to events through the MCP adapter.",
  "tool-09": "Call local tools through a stdio server.",
  "tool-10": "Check links in project documentation.",
  "tool-11": "Find references to renamed symbols.",
  "tool-12": "Sort imports in source files.",
  "tool-13": "Inspect type annotations.",
  "tool-14": "Run checks before a tool call.",
  "tool-15": "Load tools from a packaged bundle.",
  "tool-16": "Prepare a release for publication.",
  "tool-17": "Connect to the project’s MCP server.",
  "tool-18": "Organize notes from research sessions.",
  "tool-19": "Inspect the plugin manifest.",
  "tool-20": "Find missing translations.",
  "tool-21": "Build a glossary from documentation.",
  "tool-22": "Compare two database schemas.",
  "tool-23": "Trace dependencies between packages.",
  "tool-24": "Summarize failing tests.",
  "tool-25": "List unresolved code comments.",
  "tool-26": "Compare changes between releases.",
  "tool-27": "Generate sample data for tests.",
  "tool-28": "Check API examples against a schema.",
  "tool-29": "Find slow steps in a build log.",
  "tool-30": "Draft release notes from commit messages.",
};
const bitmap = [
  "################",
  "#..............#",
  "#..............#",
  "#...##########.#",
  "#...##.##.####.#",
  "#.##########...#",
  "#.##########...#",
  "#....##..##....#",
  "#....##..##....#",
  "#....##..##....#",
  "#..............#",
  "################",
];
const octants = ["𜵊🮂𜶮𜶮𜶮𜶮𜶮𜶘", "▌𜴳𜶫𜵯𜶩𜵰🮂▐", "𜷀▂𜶵𜶰𜶵𜶰▂𜷕"];
const braille = Array.from({ length: 3 }, (_, r) =>
  Array.from({ length: 8 }, (_, c) => {
    const bits = [
      [0, 3],
      [1, 4],
      [2, 5],
      [6, 7],
    ];
    let value = 0;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 2; x++)
        if (bitmap[r * 4 + y][c * 2 + x] === "#") value |= 1 << bits[y][x];
    return String.fromCodePoint(0x2800 + value);
  }).join(""),
);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
/** Cuts text to a width and marks the cut with one `…`. */
const cut = (text, width) => truncateToWidth(text, width, "…");
/** The component kinds of a plugin on one row, with the unsupported ones named as such. */
const componentSummary = (p) => {
  if (p.remote || !p.components?.length) return "";
  const kinds = (unsupported) =>
    p.components.filter((c) => (c.state === "unsupported") === unsupported).map((c) => c.kind);
  const supported = kinds(false).join(", ");
  const unsupported = kinds(true).join(", ");
  if (!supported) return `Unsupported components: ${unsupported}`;
  return (
    `${p.installed ? "Installed components" : "Components"}: ${supported}` +
    (unsupported ? ` · unsupported: ${unsupported}` : "")
  );
};
/** The status token of the `list` command, such as `(partially-installed)`. */
const statusToken = (p) => `(${supportStatus(p).replaceAll(" ", "-")})`;
/** Joins entries into lines that break only between entries. */
const pack = (entries, width, joiner = " · ") => {
  const lines = [];
  for (const entry of entries) {
    const last = lines.at(-1);
    if (last !== undefined && visibleWidth(last + joiner + entry) <= width)
      lines[lines.length - 1] = last + joiner + entry;
    else lines.push(entry);
  }
  return lines;
};
const icon = (p) =>
  p.installed
    ? p.enabled === false
      ? "◍"
      : p.partial
        ? "◉"
        : "●"
    : p.remote
      ? "◌"
      : p.blocked
        ? "⊘"
        : p.partial
          ? "⊖"
          : "○";

export class BrowserPrototype {
  constructor(
    redraw = () => {},
    close = () => {},
    size = () => ({ columns: 100, rows: 32 }),
    scenario = "mixed",
    palette = ansiPalette(),
  ) {
    this.palette = palette;
    this.redraw = redraw;
    this.close = close;
    this.size = size;
    this.capturesViewportInput = true;
    this.activeItems = [];
    this.activeControls = [];
    this.tab = 0;
    this.page = "root";
    this.stack = [];
    this.cursor = 0;
    this.offset = 0;
    this.focus = -1;
    this.queries = Object.fromEntries(tabs.map((t) => [t, ""]));
    this.marketQuery = "";
    this.pluginQuery = "";
    this.caret = 0;
    this.cuts = [];
    this.lastPaste = null;
    this.cutting = false;
    this.scopes = Object.fromEntries(tabs.map((t) => [t, "all"]));
    this.markets = Array.from({ length: 31 }, (_, i) => ({
      name: i === 0 ? "community-tools" : `marketplace-${String(i).padStart(2, "0")}`,
      scope: i % 2 ? "user" : "project",
      source: `example/team-${i}`,
      auto: false,
    }));
    this.plugins = this.markets.map((m, i) => {
      const name =
        ["review-kit", "formatter", "research-tools", "language-tools"][i] ??
        `tool-${String(i).padStart(2, "0")}`;
      return {
        name,
        market: m.name,
        scope: m.scope,
        description:
          i === 0
            ? "Review changes with skills and agents. LSP components are unsupported. " +
              "Start with a focused review of the current changes, then examine related callers and tests. " +
              "The review skill helps identify behavior changes, missing cases, and compatibility risks. " +
              "The agent can inspect a larger change and return findings with file references. " +
              "Review findings before applying them; suggestions can need project-specific context. " +
              "Supported skills and agents remain available when you choose Partial during installation. " +
              "Language-server components cannot run through this plugin adapter."
            : i === 2
              ? "Remote manifest; fetch to inspect components."
              : summaries[name],
        partial: i === 0,
        remote: i === 2,
        sourceType: i === 2 ? "git" : "path",
        blocked: i === 3,
        installed: i === 1,
        enabled: true,
        ...supportFixture(i),
      };
    });
    this.installations = new Map(
      this.plugins
        .filter((p) => p.installed)
        .map((p) => [`${p.name}@${p.market}:${p.scope}`, { ...p }]),
    );
    this.declarations = new Map(
      [...this.installations].map(([key, p]) => [key, structuredClone(p)]),
    );
    this.declarations.set(this.pluginId(this.plugins[1]) + ":project", {
      ...this.plugins[1],
      scope: "project",
    });
    this.incompatibleScopes = new Set();
    this.projectTrusted = true;
    this.selectedMarkets = new Set(this.markets.map((m) => m.name));
    this.statusFilters = new Set(SHOWN_STATUSES);
    this.selected = new Set();
    this.messages = [];
    this.nextMessage = 0;
    this.reloadScopes = new Set();
    this.autoapply = {};
    this.target = {
      scope: "project",
      local: false,
      partial: false,
      map: false,
      prune: true,
      keep: false,
      dry: false,
    };
    this.notice = null;
    this.timer = null;
    this.editing = null;
    this.source = "";
    this.failNext = false;
    this.events = [];
    this.logo = process.env.PI_BROWSER_LOGO === "octant" ? octants : braille;
    if (scenario === "pending" || scenario === "changes") {
      this.tab = 3;
      this.declarations.get("tool-10@marketplace-10:project").enabled = false;
      this.declarations.get("formatter@marketplace-01:user").enabled = false;
    }
    if (scenario === "messages") {
      this.tab = 4;
      this.messages = Array.from({ length: 105 }, (_, i) => ({
        id: i,
        text: `${i % 5 === 0 ? "Catalog refresh failed" : "Plugin operation completed"} ${i + 1}`,
        scope: i % 2 ? "user" : "project",
        error: i % 5 === 0,
        command: `/claude:plugin ${i % 5 === 0 ? "marketplace update" : "update"}`,
        // A failure keeps what it tried, so the message can offer Retry.
        intent:
          i % 5 === 0
            ? {
                detail: { operation: "marketplace update" },
                target: { scope: i % 2 ? "user" : "project", local: false },
              }
            : null,
        time: new Date().toISOString(),
      }));
    }
    if (scenario === "failure") this.failNext = true;
    if (scenario === "empty") {
      this.markets = [];
      this.plugins = [];
      this.installations.clear();
      this.declarations.clear();
      this.selectedMarkets.clear();
    }
  }
  get query() {
    return this.queries[tabs[this.tab]];
  }
  set query(value) {
    this.queries[tabs[this.tab]] = value;
  }
  invalidate() {}
  log(kind, detail) {
    this.events.push({ time: new Date().toISOString(), kind, ...detail });
  }
  dispose() {
    clearTimeout(this.timer);
  }
  dismissNotice() {
    clearTimeout(this.timer);
    this.notice = null;
  }
  /** Clears feedback on input. An error stays until its page changes or a new result replaces it. */
  settleNotice() {
    if (!this.notice?.error) this.dismissNotice();
  }
  notify(text, error = false, command = "", intent = null, scope = this.target.scope ?? "all") {
    this.dismissNotice();
    text = this.nameScope(text);
    this.notice = {
      text: error && intent && !intent.noRetry ? `${text} See Messages.` : text,
      error,
    };
    this.messages.unshift({
      id: "result-" + this.nextMessage++,
      text,
      error,
      scope,
      command,
      intent,
      time: new Date().toISOString(),
    });
    this.log("operation", { text, error, command });
    if (!error) {
      this.timer = setTimeout(() => {
        this.notice = null;
        this.redraw();
      }, 10000);
      this.timer.unref?.();
    }
    this.redraw();
  }
  go(page, extra = {}) {
    if (this.notice?.error) this.dismissNotice();
    this.stack.push({
      page: this.page,
      cursor: this.cursor,
      offset: this.offset,
      focus: this.focus,
      extra: this.detail,
      // A plugin opened through Selected plugins can open its own install form.
      batchTarget:
        this.page === "operation" && Array.isArray(this.detail.subject) ? this.target : undefined,
      id: this.focus === -1 ? this.activeItems?.[this.cursor]?.id : undefined,
    });
    this.page = page;
    if (page === "removal") this.confirmRemoval = false;
    this.detail = extra;
    this.cursor = 0;
    this.offset = 0;
    this.focus = -1;
    this.editing = null;
    this.seekAction = true;
  }
  /** Returns to the top of the list. `seek` names the row that takes the cursor there. */
  top(seek = true) {
    this.cursor = 0;
    this.offset = 0;
    this.seekAction = seek;
  }
  /** The search text of the current page, if the page has a search field. */
  searchField() {
    if (this.page === "root" && this.tab < 3) return this.tabHasData() ? "query" : null;
    if (this.page === "filters") return this.markets.length ? "marketQuery" : null;
    if (this.page === "market-plugins")
      return this.plugins.some((p) => p.market === this.detail.market.name) ? "pluginQuery" : null;
    return null;
  }
  /** Whether the tab holds anything that a scope or a search could narrow. */
  tabHasData() {
    if (this.tab === 3) return this.reloadScopes.size > 0 || this.pendingPlan().length > 0;
    return (
      [
        this.plugins.length,
        this.installations.size,
        this.markets.length,
        0,
        this.messages.length,
        1,
      ][this.tab] > 0
    );
  }
  /** Whether a scope records the marketplace of a plugin. */
  marketIn(p, scope) {
    return this.markets.some((m) => m.name === p.market && m.scope === scope);
  }
  /**
   * The scopes that can take a new install of a plugin. A User install needs the marketplace
   * in User scope. A Project install can use the marketplace of either scope (CMP-3, CMP-4).
   */
  installScopes(p) {
    return ["project", "user"].filter(
      (scope) =>
        !this.installations.has(`${this.pluginId(p)}:${scope}`) &&
        (scope === "project" || this.marketIn(p, "user")),
    );
  }
  /** Declares the marketplace of a plugin in the configuration that declares the plugin. */
  declareMarket(p, scope, local) {
    const layer = local ? "local" : "base";
    const market = this.markets.find((m) => m.name === p.market && m.scope === scope);
    if (market) {
      if (!this.layers(market).includes(layer))
        market.layers = [...this.layers(market), layer].sort();
      return;
    }
    // A Project install from a User marketplace records the marketplace in Project.
    const source = this.markets.find((m) => m.name === p.market);
    if (source)
      this.markets.push({
        ...source,
        scope,
        local,
        layers: [layer],
        autoLayers: undefined,
        auto: source.name === official,
      });
  }
  /** Whether only Local declares the marketplace of a plugin in a scope. */
  marketOnlyLocal(p, scope) {
    const market = this.markets.find((m) => m.name === p?.market && m.scope === scope);
    return !!market && !this.layers(market).includes("base");
  }
  /** One choice for a form that names no plugin: its command covers both configurations. */
  bulkLayers() {
    return this.choice("Configurations", this.target, "local", [
      [false, "All"],
      [true, "Local only"],
    ]);
  }
  /** The configurations that declare a record, as a suffix: none for Base alone. */
  layerTag(record) {
    const layers = this.layers(record);
    if (!layers.includes("local")) return "";
    return layers.includes("base") ? " (Base, Local)" : " (Local)";
  }
  /** The name can shrink, but the user needs the scope before choosing an action. */
  marketLabel(m, room, showLayers = true) {
    const suffix = ` [${m.scope}]` + (showLayers ? this.layerTag(m) : "");
    return (room === undefined ? m.name : cut(m.name, room - visibleWidth(suffix))) + suffix;
  }
  /** Puts the cursor back on an item after the list changed under it (TUI-S46). */
  keepRow(id, page) {
    if (!id || this.page !== page) return;
    const row = this.items().findIndex((item) => item.id === id);
    if (row === -1) return;
    this.cursor = row;
    this.seekAction = false;
  }
  /** The row that has the cursor, when the list has the keyboard. */
  cursorId() {
    return this.focus === -1 ? this.activeItems?.[this.cursor]?.id : undefined;
  }
  /** The checked plugins that the page can install: on a marketplace's page, only its own. */
  selection() {
    const market = this.page === "market-plugins" ? this.detail.market.name : null;
    return this.plugins.filter(
      (p) => this.selected.has(this.pluginId(p)) && (!market || p.market === market),
    );
  }
  /** Drop installed or unavailable plugins from every open view of the selection. */
  deselect(plugins) {
    if (!plugins.length) return;
    const ids = new Set(plugins.map((p) => this.pluginId(p)));
    for (const id of ids) this.selected.delete(id);
    for (const detail of [this.detail, ...this.stack.map((entry) => entry.extra)]) {
      if (Array.isArray(detail?.subject))
        detail.subject = detail.subject.filter((p) => !ids.has(this.pluginId(p)));
    }
  }
  /** Whether a marketplace matches every search term, in its name or its source. */
  marketMatches(m, query) {
    const text = `${m.name} ${m.source}`.toLowerCase();
    return query
      .toLowerCase()
      .split(/\s+/)
      .every((term) => text.includes(term));
  }
  /** Scopes as prose: `Project and User`. */
  scopeList(scopes) {
    return scopes.map((scope) => scope[0].toUpperCase() + scope.slice(1)).join(" and ");
  }
  /** The configurations that a change to a record can name: those that declare the record. */
  recordLayers() {
    const { operation, subject, allScopes } = this.detail || {};
    const all = ["base", "local"];
    if (operation === "install" && !allScopes) {
      // Base cannot declare a plugin whose marketplace only Local declares (FIX-03).
      const layers = (Array.isArray(subject) ? subject : [subject]).some((p) =>
        this.marketOnlyLocal(p, this.target.scope),
      )
        ? ["local"]
        : all;
      return this.constrainLayer(layers);
    }
    if (
      allScopes ||
      !subject?.name ||
      Array.isArray(subject) ||
      ![
        "uninstall",
        "enable",
        "disable",
        "update",
        "reinstall",
        "marketplace remove",
        "marketplace autoupdate",
        "marketplace noautoupdate",
      ].includes(operation) ||
      (!subject.market && !operation.startsWith("marketplace "))
    )
      return all;
    const record = subject.market
      ? this.installations.get(`${this.pluginId(subject)}:${this.target.scope}`)
      : this.markets.find((m) => m.name === subject.name && m.scope === this.target.scope);
    return this.constrainLayer(
      record ? all.filter((layer) => this.layers(record).includes(layer)) : all,
    );
  }
  /**
   * Holds the form to its one configuration while only one is offered, and gives the user's
   * own choice back when both are offered again.
   */
  constrainLayer(layers) {
    const t = this.target;
    if (layers.length === 1) {
      t.chosenLocal ??= t.local;
      t.local = layers[0] === "local";
    } else if (t.chosenLocal !== undefined) {
      t.local = t.chosenLocal;
      t.chosenLocal = undefined;
    }
    return layers;
  }
  /** Whether the version that an install or an update takes has unsupported content. */
  needsPartial(p) {
    return !!(p?.updateAvailable ? (p.candidatePartial ?? p.partial) : p?.partial);
  }
  /** A scope as prose: `Project scope`. */
  scopeName(scope) {
    return `${scope[0].toUpperCase() + scope.slice(1)} scope`;
  }
  committedSearch() {
    const field = this.searchField();
    return field && this[field] ? field : null;
  }
  /** Gives a text field the keyboard, with the caret after its text. */
  edit(field) {
    if (field === "source") this.cursor = 0;
    this.editing = field;
    this.caret = this[field].length;
    const index = this.activeControls.findIndex((control) => control.search === field);
    if (index !== -1) this.focus = index;
  }
  /** The text that a key or a paste types, if any. */
  printable(data) {
    const pasted =
      data.startsWith("\x1b[200~") && data.endsWith("\x1b[201~")
        ? data.slice(6, -6).replace(/[\r\n]+$/, "")
        : data;
    return decodePrintableKey(data) ?? (!/[\x00-\x1f\x7f]/.test(pasted) ? pasted : undefined);
  }
  /** Types text at the caret of the field that has the keyboard. */
  insert(text) {
    const value = this[this.editing];
    const at = clamp(this.caret, 0, value.length);
    this[this.editing] = value.slice(0, at) + text + value.slice(at);
    this.caret = at + text.length;
    if (this.editing === "source" && this.source.trim() && this.notice?.text === SOURCE_REQUIRED)
      this.dismissNotice();
  }
  /** A field's text with the caret drawn on the character that it stands before. */
  withCaret(value, width) {
    const { accent, inverse } = this.palette;
    const at = clamp(this.caret, 0, value.length);
    const current = graphemes.segment(value).containing(at)?.segment ?? " ";
    let before = value.slice(0, at);
    const after = value.slice(at + current.length);
    const room = width - visibleWidth(current) - (after ? 1 : 0);
    const start = visibleWidth(before) - room;
    if (start > 0) before = "…" + sliceByColumn(before, start + 1, room - 1, true);
    return (
      accent(before) + inverse(current) + accent(cut(after, width - visibleWidth(before + current)))
    );
  }
  /** An empty field's hint, with the caret on its first character. */
  placeholder(text) {
    return this.palette.inverse(text[0]) + this.palette.muted(text.slice(1));
  }
  back() {
    if (this.editing) {
      const search = this.editing !== "source";
      if (search && this[this.editing]) {
        this[this.editing] = "";
        this.caret = 0;
        this.cursor = 0;
        this.offset = 0;
        return;
      }
      this.editing = null;
      this.focus = -1;
      if (search) this.top();
      // Escape leaves the add form at once, with or without text, as in Claude Code.
      if (search) return;
    }
    const search = this.committedSearch();
    if (search) {
      // The row under the cursor keeps the cursor when the search that found it is cleared.
      const id = this.focus === -1 ? this.activeItems?.[this.cursor]?.id : undefined;
      this[search] = "";
      this.top();
      const row = id ? this.items().findIndex((item) => item.id === id) : -1;
      if (row !== -1) {
        this.cursor = row;
        this.seekAction = false;
      }
      return;
    }
    if (this.notice?.error) this.dismissNotice();
    const shown = this.page === "plugin" ? this.detail?.plugin : null;
    const previous = this.stack.pop();
    if (previous) {
      this.page = previous.page;
      this.cursor = previous.cursor;
      this.offset = previous.offset;
      this.focus = previous.focus;
      this.detail = previous.extra;
      if (previous.batchTarget) {
        this.target = previous.batchTarget;
        const scopes = this.recordScopes();
        if (!scopes.includes(this.target.scope)) this.target.scope = scopes[0];
      }
      // Help and message rows depend on line wrapping. Restore their action
      // after rendering has expanded the text above it.
      if (["market", "message", "help"].includes(this.page) && previous.id) {
        this.returnAction = previous.id;
        return;
      }
      // The list can change under a page. The cursor returns to the row of the page's plugin,
      // or to the row that opened the page, wherever that row is now.
      if (
        ["operation", "targets"].includes(this.page) &&
        Array.isArray(this.detail?.subject) &&
        !this.detail.subject.length
      ) {
        // Every plugin of the batch is installed, so its pages have nothing left to do.
        this.back();
        return;
      }
      const rows = this.items();
      for (const id of [shown && `${this.pluginId(shown)}:${shown.scope}`, previous.id]) {
        const row = id ? rows.findIndex((item) => item.id === id) : -1;
        if (row !== -1) {
          this.cursor = row;
          break;
        }
      }
    } else this.close();
  }
  switchTab(index) {
    if (this.notice?.error) this.dismissNotice();
    this.tab = (index + tabs.length) % tabs.length;
    this.page = "root";
    this.stack = [];
    this.cursor = 0;
    this.offset = 0;
    this.focus = -1;
    this.editing = null;
  }
  action(label, run, description = "") {
    return { label, run, description, toggle: label.startsWith("[x]") || label.startsWith("[ ]") };
  }
  reference(label, description = "") {
    return { ...this.action(label, () => {}, description), readOnly: true };
  }
  heading(label) {
    return { label, readOnly: true, heading: true, run: () => {} };
  }
  /** A read-only block whose entries never break in the middle. */
  keys(label, entries) {
    return { ...this.heading(label), entries };
  }
  choice(label, object, key, values) {
    const option = ([value, name]) => `(${object[key] === value ? "x" : " "}) ${name}`;
    const flat = () => `${label}: ${values.map(option).join("  ")}`;
    const lead = visibleWidth(label) + 2;
    return {
      label: flat,
      // One option per row when the options do not fit on one row.
      rows: (width) =>
        visibleWidth(flat()) <= width
          ? [flat()]
          : values.map((value, i) => (i ? " ".repeat(lead) : `${label}: `) + option(value)),
      run: () => {
        object[key] = values[(values.findIndex(([v]) => v === object[key]) + 1) % values.length][0];
      },
      shift: (direction) => {
        object[key] =
          values[
            (values.findIndex(([v]) => v === object[key]) + direction + values.length) %
              values.length
          ][0];
      },
      optionAt: (column, row = 0, width = Infinity) => {
        const wrapped = visibleWidth(flat()) > width;
        let start = lead;
        for (const value of wrapped ? [values[row]] : values) {
          const length = visibleWidth(option(value));
          if (column >= start && column < start + length) return value[0];
          start += length + 2;
        }
      },
      pick: (value) => {
        if (value !== undefined) object[key] = value;
      },
      choice: true,
    };
  }
  toggle(label, key) {
    return {
      label: () => `[${this.target[key] ? "x" : " "}] ${label}`,
      run: () => {
        this.target[key] = !this.target[key];
      },
      toggle: true,
    };
  }
  options(local = true, scopes = ["project", "user"], layers = ["base", "local"]) {
    const names = { project: "Project (this repository)", user: "User (all projects)" };
    return [
      // A record that only one scope holds leaves no scope to choose.
      scopes.length === 1
        ? this.reference(`Scope: ${names[scopes[0]]}`)
        : this.choice(
            "Scope",
            this.target,
            "scope",
            scopes.map((scope) => [scope, names[scope]]),
          ),
      ...(!local
        ? []
        : layers.length === 1
          ? // One configuration declares the record, so there is none to choose.
            [this.reference(`Configuration: ${layers[0] === "local" ? "Local" : "Base"}`)]
          : [
              this.choice("Configuration", this.target, "local", [
                [false, "Base"],
                [true, "Local"],
              ]),
            ]),
    ];
  }
  filtered(items) {
    const scope = this.scopes[tabs[this.tab]];
    return items.filter((x) => scope === "all" || x.scope === scope || x.scope === "all");
  }
  text(item) {
    return typeof item.label === "function" ? item.label() : item.label;
  }
  controls() {
    const field = this.searchField();
    const search = (label) => ({ ...this.action(label, () => this.edit(field)), search: field });
    // The arrow keys belong to the list, so each control above it has a key of its own.
    const hint = (key) => this.palette.muted(key);
    if (this.page === "filters") return field ? [search("Search marketplaces…")] : [];
    if (this.page === "market-plugins") return field ? [search("Search plugins…")] : [];
    if (this.page !== "root") return [];
    const result = [];
    if (field)
      result.push(
        search(["Search plugins…", "Search installed plugins…", "Search marketplaces…"][this.tab]),
      );
    if (this.tab < 5 && this.tabHasData())
      result.push({
        ...this.choice(`Scope ${hint("^S")}`, this.scopes, tabs[this.tab], scopeChoices),
        key: "ctrl+s",
      });
    // With no marketplace the list is empty, so the control that fills it takes the keyboard.
    const first = !this.markets.length;
    const button = (label, letter, run, primary = false) =>
      result.push({
        ...this.action(`${label} ${hint(`^${letter.toUpperCase()}`)}`, run),
        key: `ctrl+${letter}`,
        primary,
      });
    // A control shows only where it has something to act on.
    if (this.tab === 0 && this.plugins.length) {
      const active = this.activeFilters();
      button(active ? `Filters (${active})` : "Filters", "f", () => this.go("filters"));
    }
    if (this.tab === 1 && this.installations.size) button("Actions", "a", () => this.go("bulk"));
    if (this.tab === 2) {
      button(
        "Add marketplace",
        "n",
        () => {
          this.source = "";
          this.target = { scope: "user", local: false };
          this.go("add");
          this.edit("source");
        },
        first,
      );
      if (this.markets.length) button("Actions", "a", () => this.go("market-bulk"));
    }
    if ((this.tab === 0 || this.tab === 2) && this.canBootstrap())
      button("Bootstrap", "b", () => this.openOperation("bootstrap"), first && this.tab === 0);
    if (this.tab === 4 && this.messages.length)
      button("Clear messages", "l", () => this.go("removal", { operation: "clear messages" }));
    return result;
  }
  /** How many Browse filters differ from the first view: each status, and a marketplace subset. */
  activeFilters() {
    return (
      ["installed", "available", "unavailable", "partial", "remote"].filter(
        (s) => this.statusFilters.has(s) !== SHOWN_STATUSES.includes(s),
      ).length + (this.markets.every((m) => this.selectedMarkets.has(m.name)) ? 0 : 1)
    );
  }
  /** User scope, or Project where only Project holds what the operation works on. */
  busyScope(operation) {
    const records = operation.startsWith("marketplace ")
      ? this.markets
      : ["update", "reinstall", "prune"].includes(operation)
        ? [...this.installations.values()]
        : null;
    return records &&
      !records.some((r) => r.scope === "user") &&
      records.some((r) => r.scope === "project")
      ? "project"
      : "user";
  }
  openOperation(operation, subject, allScopes = scopeMenu(operation, subject)) {
    this.target = {
      scope: subject?.installed
        ? subject.scope
        : !subject?.market && subject?.scope
          ? subject.scope
          : "user",
      local: false,
      partial: false,
      map: false,
      keep: false,
      prune: true,
      dry: false,
    };
    if (allScopes) this.target.scope = undefined;
    else if (["fetch", "info --fetch"].includes(operation))
      this.target.scope =
        subject?.scope || this.plugins.find((p) => this.sourceAction(p))?.scope || "user";
    else if (!subject) this.target.scope = this.busyScope(operation);
    if (operation === "install" && Array.isArray(subject)) {
      const held = (scope) =>
        subject.every((p) => this.installations.has(`${this.pluginId(p)}:${scope}`));
      // The list of a marketplace belongs to one scope. Elsewhere User, unless User has them all.
      this.target.scope =
        this.page === "market-plugins"
          ? this.detail.market.scope
          : held("user") && !held("project")
            ? "project"
            : "user";
    }
    this.go("operation", { operation, subject, allScopes });
    const scopes = this.recordScopes();
    if (!allScopes && !scopes.includes(this.target.scope)) this.target.scope = scopes[0];
    const record =
      allScopes || !subject?.name || Array.isArray(subject)
        ? null
        : subject.market
          ? this.installations.get(`${this.pluginId(subject)}:${this.target.scope}`)
          : this.markets.find((m) => m.name === subject.name && m.scope === this.target.scope);
    if (record) {
      const layers = this.layers(record);
      // Local overrides Base. So a switch writes Local where the record is declared there, and
      // a removal starts on the one configuration that declares the record.
      if (
        ["enable", "disable", "marketplace autoupdate", "marketplace noautoupdate"].includes(
          operation,
        )
      )
        // Local decides where it sets a value, or where it alone declares the record.
        this.target.local =
          layers.includes("local") &&
          (!layers.includes("base") ||
            this.layerValues(record, subject.market ? "enabled" : "auto").local !== undefined);
      else if (["uninstall", "marketplace remove"].includes(operation))
        this.target.local = !layers.includes("base");
    }
    const form = this.items();
    if (
      (operation === "install" || (operation === "update" && subject?.market)) &&
      !(Array.isArray(subject) ? subject : [subject]).some((p) => this.needsPartial(p))
    ) {
      // Nothing needs a choice, so the form opens on its action, as Claude Code's page does.
      this.seekAction = "last";
    }
    // A form that only names its scope and configuration has nothing to choose (TUI-S37).
    if (
      form.length < 2 ||
      form.at(-1).readOnly ||
      !form
        .slice(0, -1)
        .every((row) => row.readOnly && /^(Scopes?|Configuration): /.test(this.text(row))) ||
      operation === "reset"
    )
      return false;
    if (["uninstall", "marketplace remove"].includes(operation)) {
      // A removal still asks. Its question takes the place of the form.
      const detail = { ...this.detail, direct: true };
      const origin = this.stack.pop();
      this.page = origin.page;
      this.cursor = origin.cursor;
      this.offset = origin.offset;
      this.focus = origin.focus;
      this.detail = origin.extra;
      this.go("removal", detail);
      return false;
    }
    this.execute();
    return true;
  }
  installSelected() {
    this.openOperation("install", this.selection());
  }
  /** The scopes that hold the record an operation changes. A new record can go to either. */
  recordScopes() {
    const { operation, subject } = this.detail || {};
    const all = ["project", "user"];
    if (operation === "install" && Array.isArray(subject)) {
      // A scope that every plugin of the selection can go to.
      const shared = all.filter(
        (scope) => scope === "project" || subject.every((p) => this.marketIn(p, "user")),
      );
      return shared.length ? shared : all;
    }
    if (!subject?.name || Array.isArray(subject)) return all;
    if (operation === "install") {
      const free = this.installScopes(subject);
      return free.length ? free : all;
    }
    if (["fetch", "info --fetch"].includes(operation)) {
      // Only a scope with a source to fetch.
      const sources = all.filter((scope) =>
        this.plugins.some(
          (p) =>
            this.sourceAction(p) &&
            p.scope === scope &&
            (subject.market
              ? this.pluginId(p) === this.pluginId(subject)
              : p.market === subject.name),
        ),
      );
      return sources.length ? sources : all;
    }
    // The plugins of a marketplace record are those of its own scope.
    if (!subject.market && ["update", "reinstall"].includes(operation) && subject.scope)
      return [subject.scope];
    // A form on a record acts on that record: its scope is the record's (TUI-S21).
    if (
      subject.scope &&
      (subject.market
        ? subject.installed &&
          ["uninstall", "enable", "disable", "update", "reinstall"].includes(operation)
        : operation.startsWith("marketplace "))
    )
      return [subject.scope];
    const held = subject.market
      ? ["uninstall", "enable", "disable", "update", "reinstall"].includes(operation) &&
        all.filter((scope) => this.installations.has(`${this.pluginId(subject)}:${scope}`))
      : operation.startsWith("marketplace ") &&
        all.filter((scope) =>
          this.markets.some((m) => m.name === subject.name && m.scope === scope),
        );
    return held?.length ? held : all;
  }
  /** The counts of a marketplace, in the wording of the production picker (D-BG-1201). */
  marketCounts(m) {
    const offered = this.plugins.filter((p) => p.market === m.name).length;
    const installed = [...this.installations.values()].filter(
      (p) => p.market === m.name && p.scope === m.scope,
    ).length;
    return `${offered} available${installed ? ` • ${installed} installed` : ""}`;
  }
  pluginId(p) {
    return `${p.name}@${p.market}`;
  }
  pluginView(p, scope) {
    const record = scope
      ? this.installations.get(`${this.pluginId(p)}:${scope}`)
      : this.installations.get(`${this.pluginId(p)}:user`) ||
        this.installations.get(`${this.pluginId(p)}:project`);
    return { ...p, ...record, installed: !!record, scope: record?.scope || p.scope };
  }
  pluginRows() {
    const rows =
      this.tab === 1
        ? [...this.installations.values()]
            .map((p) => ({ ...p, installed: true }))
            // The order of the `list` command: by name, then by scope.
            .sort((a, b) => a.name.localeCompare(b.name) || a.scope.localeCompare(b.scope))
        : this.plugins.map((p) =>
            this.pluginView(p, this.scopes.Browse === "all" ? undefined : this.scopes.Browse),
          );
    return this.ranked(rows, this.query);
  }
  /** The rows that match every search term, best match first. */
  ranked(rows, query) {
    const terms = tokenizeArgs(query).map((t) => t.value);
    if (!terms.length) return rows;
    return rows
      .map((p) => ({
        ...p,
        marketplace: p.market,
        rank: rankMatch(terms, {
          name: p.name,
          displayName: p.displayName,
          description: p.description,
          marketplace: p.market,
        }),
      }))
      .filter((p) => p.rank)
      .sort(compareSearchHits);
  }
  /**
   * One plugin row. A checkbox means "selected for install", so only a plugin that can be
   * added has one. Space on a row of the Installed tab enables or disables the plugin.
   */
  pluginItem(p, { checkbox, market = true }) {
    const width = this.width ?? 100;
    const id = this.pluginId(p);
    const selectable = checkbox && !p.installed && !p.blocked;
    const head =
      (selectable ? `[${this.selected.has(id) ? "x" : " "}] ` : checkbox ? "    " : "") +
      `${icon(p)} `;
    const room = width - 9;
    // The name identifies the row: where both do not fit, the marketplace's name is cut first.
    const marketRoom =
      room - visibleWidth(`${checkbox ? "[ ] " : ""}${icon(p)} ${p.name}  @  [${p.scope}]`);
    // One cut for each row: the marketplace's name where that is enough, else the plugin's.
    const tail = `${market ? `  @${marketRoom >= 8 ? cut(p.market, marketRoom) : p.market}` : ""}  [${p.scope}]`;
    // A narrow row keeps the marketplace and the scope. The status word goes first, then the
    // end of the name.
    let word = width >= 80 ? ` ${statusToken(p)}` : "";
    if (visibleWidth(head + p.name + word + tail) > room) word = "";
    const name = cut(p.name, Math.max(4, room - visibleWidth(head + tail)));
    return {
      ...this.action(
        head + name + word + tail,
        () => this.go("plugin", { plugin: p }),
        p.description,
      ),
      compact: true,
      id: `${id}:${p.scope}`,
      checked: selectable && this.selected.has(id),
      enabled: p.enabled !== false,
      emphasis: name,
      descriptionIndent: checkbox ? 6 : 2,
      select: selectable
        ? () => (this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id))
        : checkbox
          ? undefined
          : () => {
              const depth = this.stack.length;
              if (!this.openOperation(p.enabled === false ? "enable" : "disable", p))
                this.execute();
              if (this.stack.length > depth) {
                // The change failed. The row stays where the user pressed Space, with the error.
                const notice = this.notice;
                this.back();
                this.notice = notice;
              }
            },
    };
  }
  rootItems() {
    if (this.tab <= 1)
      return this.filtered(this.pluginRows())
        .filter(
          (p) =>
            (this.tab !== 0 || this.selectedMarkets.has(p.market)) &&
            // Browse shows a plugin when the filter of its status is on.
            (this.tab !== 0 ||
              [
                p.installed
                  ? "installed"
                  : !p.remote && !p.blocked && !p.partial
                    ? "available"
                    : "",
                !p.installed && !p.remote && !p.blocked && p.partial ? "partial" : "",
                p.remote ? "remote" : "",
                p.blocked ? "unavailable" : "",
              ].some((s) => this.statusFilters.has(s))),
        )
        .map((p) => this.pluginItem(p, { checkbox: this.tab === 0 }));
    if (this.tab === 2)
      return this.filtered(this.markets)
        .filter((m) => this.marketMatches(m, this.query))
        .sort((a, b) => a.name.localeCompare(b.name) || a.scope.localeCompare(b.scope))
        .map((m) => ({
          ...this.action(
            this.marketLabel(m, (this.width ?? 100) - 9, false),
            () => this.go("market", { market: m }),
            `${this.marketCounts(m)} -- ${m.source}`,
          ),
          compact: true,
          id: `${m.name}:${m.scope}`,
          descriptionIndent: 2,
        }));
    if (this.tab === 3) return this.pendingItems();
    if (this.tab === 4)
      return this.filtered(this.messages).map((m) => ({
        id: "message:" + m.id,
        ...this.action(
          `${m.error ? "⊘" : "✓"} ${m.text}  ${this.scopeTag(m.scope)}`,
          () => this.go("message", { message: m }),
          // One command shows. The page of the message has them all.
          m.command?.includes("\n")
            ? `${m.command.split("\n")[0]}  +${m.command.split("\n").length - 1} more`
            : m.command,
        ),
        mark: m.error,
      }));
    return [
      this.action(
        "Autoapply",
        () => {
          this.target.scope = "user";
          this.target.local = false;
          this.go("autoapply");
        },
        this.autoapplySummary(),
      ),
      this.action(
        "Import",
        () => this.openOperation("import"),
        "Add marketplaces and plugins from Claude Code",
      ),
      this.action(
        "Reset",
        () => this.openOperation("reset"),
        "Preview a rebuild from the existing configuration",
      ),
      this.action(
        "Reload now",
        () => this.reload(),
        "Reload Pi even when no plugin changes are pending",
      ),
      this.action("Help", () => this.go("help"), "Keys, plugin states and the command reference"),
    ];
  }
  /** The marketplace part of Filters. Its rows keep their places, so a change never moves the cursor. */
  marketFilterItems() {
    if (!this.markets.length) return [];
    // Browse filters by marketplace name. Show one choice even when both scopes record it.
    const byName = Map.groupBy(this.markets, (m) => m.name);
    const matches = [...byName].filter(([, records]) =>
      records.some((m) => this.marketMatches(m, this.marketQuery)),
    );
    if (!matches.length)
      return [
        this.heading("Marketplaces"),
        {
          ...this.reference(`No marketplaces match “${this.marketQuery}”. Esc clears the search.`),
          dim: true,
        },
      ];
    // The row that would change nothing stays in place, dim, and the cursor skips it.
    const bulk = (label, inert, run) => ({
      ...this.action(label, run),
      readOnly: inert,
      dim: inert,
    });
    return [
      this.heading("Marketplaces"),
      bulk(
        "Select all marketplaces",
        this.markets.every((m) => this.selectedMarkets.has(m.name)),
        () => {
          this.selectedMarkets = new Set(this.markets.map((m) => m.name));
        },
      ),
      bulk("Clear marketplace selection", !this.selectedMarkets.size, () =>
        this.selectedMarkets.clear(),
      ),
      ...matches.map(([name, records]) => ({
        label: () =>
          `[${this.selectedMarkets.has(name) ? "x" : " "}] ${name} [${records.map((m) => m.scope).join(", ")}]`,
        run: () =>
          this.selectedMarkets.has(name)
            ? this.selectedMarkets.delete(name)
            : this.selectedMarkets.add(name),
        toggle: true,
        match: true,
        id: name,
      })),
    ];
  }
  canBootstrap() {
    return !this.markets.some((m) => m.name === official);
  }
  /** Only retry a declaration still missing from the original scope and configuration. */
  remainingInstalls({ detail: { subject }, target: { scope, local } }) {
    const requested = Array.isArray(subject) ? subject : [subject];
    return requested.flatMap((p) => {
      const id = this.pluginId(p);
      const current = this.plugins.find((row) => this.pluginId(row) === id);
      if (!current || current.blocked || (scope === "user" && !this.marketIn(current, scope)))
        return [];
      if (!local && this.marketOnlyLocal(current, scope)) return [];
      const record = this.installations.get(id + ":" + scope);
      if (record && this.layers(record).includes(local ? "local" : "base")) return [];
      return [current];
    });
  }
  /** Whether a failed operation can run again and still change something. */
  retryable(m) {
    if (!m.error || !m.intent || m.intent.noRetry) return false;
    const { operation, subject } = m.intent.detail;
    if (operation === "bootstrap") return this.canBootstrap();
    if (operation === "install" && subject) return this.remainingInstalls(m.intent).length > 0;
    if (["fetch", "info --fetch"].includes(operation) && subject) {
      const requested = Array.isArray(subject) ? subject : [subject];
      if (
        requested.some((p) =>
          p.market
            ? !this.plugins.some((row) => this.pluginId(row) === this.pluginId(p))
            : !this.markets.some(
                (row) => row.name === p.name && row.scope === m.intent.target.scope,
              ),
        )
      )
        return false;
    }
    if (operation === "marketplace add") {
      const { scope, local } = m.intent.target;
      return !this.markets.some(
        (market) =>
          market.source === subject &&
          market.scope === scope &&
          this.layers(market).includes(local ? "local" : "base"),
      );
    }
    // Retrying a change to a named record must never recreate a removed declaration.
    const { scope, local } = m.intent.target;
    const declared = (record) => record && this.layers(record).includes(local ? "local" : "base");
    if (
      subject?.market &&
      ["enable", "disable", "uninstall", "update", "reinstall"].includes(operation)
    ) {
      const record = this.installations.get(this.pluginId(subject) + ":" + scope);
      if (!declared(record)) return false;
      if (operation === "disable") return record.enabled !== false;
      if (operation === "enable") return record.enabled === false;
      if (operation === "reinstall") return record.enabled !== false;
    }
    if (operation === "marketplace autoupdate" || operation === "marketplace noautoupdate") {
      const requested = operation === "marketplace autoupdate";
      return this.markets.some(
        (row) =>
          (!scope || row.scope === scope) &&
          (subject ? row.name === subject.name && declared(row) : !local || declared(row)) &&
          !!row.auto !== requested,
      );
    }
    if (subject?.name && !subject.market && operation.startsWith("marketplace ")) {
      const record = this.markets.find((row) => row.name === subject.name && row.scope === scope);
      return operation === "marketplace remove" ? !!declared(record) : !!record;
    }
    return true;
  }
  /** A scope in the notation of the `list` command. A result for both scopes names both. */
  scopeTag(scope) {
    return scope === "all" ? "[project] [user]" : `[${scope}]`;
  }
  /** The one Info view of a plugin, whichever page opens it. */
  pluginInfo(p) {
    return {
      title: "Info",
      paragraphs: [
        `${icon(p)} ${this.pluginId(p)} [${p.scope}]`,
        `Version: ${p.version || "unknown"}`,
        `Status: ${supportStatus(p)}`,
        p.description || "No description provided.",
        ...supportInfo(p),
      ],
    };
  }
  /** Inspection ruled out an install. Replace the form so Escape returns to its caller. */
  showInspection(plugin) {
    this.page = "document";
    this.detail = this.pluginInfo(plugin);
    this.top();
  }
  /** The install form shares Info's local data. Keep the controls fixed while long text pages. */
  installInfo(width, room) {
    const { subject } = this.detail;
    const plugin = Array.isArray(subject) ? subject[0] : subject;
    // A second scope installs the offered version, which can differ from the installed one.
    const candidate = {
      ...plugin,
      installed: false,
      version: plugin.candidateVersion || plugin.version,
      components: plugin.candidateComponents || plugin.components,
      partial: this.needsPartial(plugin),
      updateAvailable: false,
      candidatePartial: false,
    };
    // Show what Partial drops before the supported components and the long description.
    const support = supportInfo(candidate);
    const issues = (line) => line.startsWith("⊖") || line.startsWith("{options not set}");
    support.sort((a, b) => Number(issues(b)) - Number(issues(a)));
    const rows = [
      `${icon(candidate)} ${this.pluginId(candidate)}`,
      `Status: ${supportStatus(candidate)} · Version: ${candidate.version || "unknown"}`,
      ...support,
      candidate.description || "No description provided.",
    ].flatMap((text) => wrapTextWithAnsi(text, width - 7));
    const offset = clamp(this.detail.infoOffset ?? 0, 0, Math.max(0, rows.length - room));
    if (rows.length > room) this.infoWindow = { offset, size: room, total: rows.length };
    return rows.slice(offset, offset + room);
  }
  scrollInfo(step) {
    const { offset, size, total } = this.infoWindow;
    this.detail.infoOffset = clamp(offset + step, 0, total - size);
  }
  items() {
    const d = this.detail || {};
    if (this.page === "root") return this.rootItems();
    if (this.page === "document" || this.page === "removal") {
      const paragraphs = this.page === "removal" ? this.removalPlan().lines : d.paragraphs;
      return paragraphs.flatMap((text) =>
        wrapTextWithAnsi(text || " ", this.width - 9).map((label) => ({
          label,
          readOnly: true,
          run: () => {},
        })),
      );
    }
    if (this.page === "plugin") {
      const p = d.plugin;
      return [
        ...(p.installed
          ? [
              this.action(p.enabled === false ? "Enable plugin" : "Disable plugin", () =>
                this.openOperation(p.enabled === false ? "enable" : "disable", p),
              ),
              this.action("Update now", () => this.openOperation("update", p)),
              // A reinstall leaves a disabled plugin as it is, so it does not show for one.
              ...(p.enabled === false
                ? []
                : [this.action("Reinstall", () => this.openOperation("reinstall", p))]),
              this.action("Uninstall", () => this.openOperation("uninstall", p)),
              // Only a scope that does not hold the plugin, and that has its marketplace.
              ...this.installScopes(p).map((scope) =>
                this.action(`Install in ${this.scopeName(scope)}`, () =>
                  this.openOperation("install", p),
                ),
              ),
            ]
          : !p.blocked
            ? [this.action("Install", () => this.openOperation("install", p))]
            : []),
        ...(this.sourceAction(p)
          ? [
              this.action(this.sourceAction(p), () =>
                this.openOperation(p.remote ? "info --fetch" : "fetch", p),
              ),
            ]
          : []),
        this.action("Info", () => this.go("document", this.pluginInfo(p))),
      ];
    }
    if (this.page === "market") {
      const m = d.market;
      const action = (id, label, run) => ({
        ...this.action(label, run),
        id: "market-action:" + id,
      });
      const installedHere = [...this.installations.values()].some(
        (p) => p.market === m.name && p.scope === m.scope,
      );
      return [
        action(
          "browse",
          `Browse plugins (${this.plugins.filter((p) => p.market === m.name).length})`,
          () => {
            this.pluginQuery = "";
            this.go("market-plugins", { market: m });
          },
        ),
        // The page shows the source. Info is the full text of a source too long for its row.
        ...(visibleWidth(`Source:      ${m.source}`) > (this.width ?? 100) - 3 ||
        visibleWidth(this.marketLabel(m)) > (this.width ?? 100) - 5
          ? [
              action("info", "Info", () =>
                this.go("document", {
                  title: "Info",
                  paragraphs: [this.marketLabel(m), `Source: ${m.source}`],
                }),
              ),
            ]
          : []),
        ...[
          "marketplace update",
          ...(installedHere ? ["update"] : []),
          ...(this.plugins.some((p) => p.market === m.name && this.sourceAction(p))
            ? ["fetch"]
            : []),
          ...(installedHere ? ["reinstall"] : []),
          m.auto ? "marketplace noautoupdate" : "marketplace autoupdate",
          "marketplace remove",
        ].map((op) =>
          action(
            op === "marketplace noautoupdate" ? "marketplace autoupdate" : op,
            {
              "marketplace update": "Update marketplace",
              update: "Update plugins",
              fetch: "Fetch plugins",
              reinstall: "Reinstall plugins",
              "marketplace autoupdate": "Enable autoupdate",
              "marketplace noautoupdate": "Disable autoupdate",
              "marketplace remove": "Remove marketplace",
            }[op],
            () => this.openOperation(op, m),
          ),
        ),
      ];
    }
    if (this.page === "market-plugins")
      // Every plugin of the marketplace, installed ones too: those rows have no checkbox.
      return this.ranked(
        this.plugins
          .filter((p) => p.market === d.market.name)
          .map((p) => this.pluginView(p, d.market.scope)),
        this.pluginQuery,
      ).map((p) =>
        // Every row belongs to this marketplace's scope: the other scope's record has its own.
        this.pluginItem(
          { ...p, scope: d.market.scope },
          {
            checkbox: true,
            market: false,
          },
        ),
      );
    if (this.page === "filters")
      return [
        this.heading("Status"),
        ...["installed", "available", "unavailable", "partial", "remote"].map((s) => ({
          label: () =>
            `[${this.statusFilters.has(s) ? "x" : " "}] ${s[0].toUpperCase() + s.slice(1)}`,
          run: () =>
            this.statusFilters.has(s) ? this.statusFilters.delete(s) : this.statusFilters.add(s),
          toggle: true,
        })),
        ...this.marketFilterItems(),
      ];
    if (this.page === "operation") {
      const op = this.operation();
      const chooseScope = scopeMenu(op, d.subject);
      const fixed = op === "bootstrap";
      if (op === "install" && d.subject?.blocked)
        return [this.reference("This plugin is unavailable.")];
      const held =
        op === "uninstall" && d.subject?.market
          ? this.installations.get(`${this.pluginId(d.subject)}:${this.target.scope}`)
          : null;
      const keptInstalled = !!held && this.layers(held).length > 1;
      // A form that names no plugin covers both configurations, or Local alone.
      const bulkForm = ["update", "reinstall"].includes(op) && !d.subject?.market;
      const noSources =
        !chooseScope &&
        ["fetch", "info --fetch"].includes(op) &&
        !this.sourceTargets(this.target.scope).length;
      return [
        ...(op === "install"
          ? [
              this.reference(
                "⚠ Plugins can run code on your computer.",
                "Install only plugins that you trust.",
              ),
              ...(Array.isArray(d.subject) ? [] : [this.reference(" ")]),
            ]
          : []),
        ...(fixed
          ? [
              this.reference(
                "Add the official marketplace in User scope",
                "Download the official catalog.",
              ),
            ]
          : chooseScope
            ? this.scopeActions(op)
            : d.allScopes
              ? [this.reference("Scopes: Project and User")]
              : this.options(
                  ![
                    "fetch",
                    "info --fetch",
                    "prune",
                    "reset",
                    "apply",
                    "marketplace update",
                  ].includes(op) && !bulkForm,
                  this.recordScopes(),
                  this.recordLayers(),
                )),
        ...(chooseScope && (bulkForm || op === "reset") ? [this.reference(" ")] : []),
        ...(bulkForm ? [this.bulkLayers()] : []),
        ...(["install", "update"].includes(op)
          ? [
              this.toggle("Partial (omit unsupported components)", "partial"),
              this.toggle("Map model (Claude to Pi)", "map"),
            ]
          : []),
        // While the other configuration declares the plugin, an uninstall removes no data.
        ...(["uninstall", "reset"].includes(op) && !keptInstalled
          ? [this.toggle("Keep data", "keep")]
          : []),
        ...(op === "uninstall" && !keptInstalled
          ? [this.toggle("Prune unused dependencies", "prune")]
          : []),
        ...(op === "prune" ? [this.toggle("Dry run", "dry")] : []),
        ...(d.subject?.market && op === "update"
          ? [this.action("Info", () => this.go("document", this.pluginInfo(d.subject)))]
          : []),
        ...(Array.isArray(d.subject)
          ? [this.action(`Selected plugins (${d.subject.length})`, () => this.go("targets", d))]
          : []),
        ...(chooseScope
          ? []
          : noSources
            ? [this.reference("No sources need fetching in this scope")]
            : [
                this.action(
                  `${this.operationLabel(op)}${Array.isArray(d.subject) ? ` ${d.subject.length} plugin${d.subject.length === 1 ? "" : "s"}` : ""}`,
                  () =>
                    ["uninstall", "marketplace remove"].includes(op)
                      ? this.go("removal", d)
                      : this.execute(),
                ),
              ]),
      ];
    }
    if (this.page === "targets")
      return d.subject.map((p) =>
        this.action(
          `${icon(p)} ${this.pluginId(p)}`,
          () => this.go("plugin", { plugin: p }),
          p.description,
        ),
      );
    if (this.page === "add")
      return [
        this.action(
          this.editing === "source"
            ? `Source: ${this.source ? this.withCaret(this.source, this.width - 17) : this.placeholder(SOURCE_HINT)}`
            : `Source: ${this.source ? cut(this.source, this.width - 17) : SOURCE_HINT}`,
          () => this.edit("source"),
        ),
        ...this.options(),
        this.action("Add marketplace", () => this.addMarketplace()),
      ];
    if (this.page === "bulk")
      return [
        ...[
          "update",
          ...(this.plugins.some((p) => this.sourceAction(p)) ? ["fetch"] : []),
          "reinstall",
        ].map((op) =>
          this.action(this.operationLabel(op) + " plugins", () => this.openOperation(op)),
        ),
        this.action("Prune unused dependencies", () => this.openOperation("prune")),
      ];
    if (this.page === "market-bulk")
      return [
        this.action("Update marketplaces", () => this.openOperation("marketplace update")),
        this.action("Autoupdate", () => {
          this.target = { scope: undefined, local: false };
          this.go("market-auto");
        }),
      ];
    if (this.page === "market-auto") {
      const markets = this.markets.filter(
        (m) => !this.target.scope || m.scope === this.target.scope,
      );
      // One row for each marketplace that the flip covers, by the value that applies to it.
      const declarations = markets.filter(
        (m) => !this.target.local || this.layers(m).includes("local"),
      );
      const on = declarations.filter((m) => m.auto).length,
        off = declarations.length - on;
      return [
        this.choice("Scope", this.scopeFilter(), "scope", scopeChoices),
        this.bulkLayers(),
        ...[false, true].flatMap((enabled) => {
          const count = enabled ? on : off;
          return count
            ? [
                this.action(
                  `${enabled ? "Disable" : "Enable"} autoupdate (${count})`,
                  () => {
                    this.detail.operation = enabled
                      ? "marketplace noautoupdate"
                      : "marketplace autoupdate";
                    this.execute();
                  },
                  `${count} marketplace${count === 1 ? "" : "s"} currently ${enabled ? "on" : "off"}; set ${count === 1 ? "it" : "them"} ${enabled ? "off" : "on"}.`,
                ),
              ]
            : [];
        }),
        ...(!declarations.length
          ? [
              this.reference(
                markets.length
                  ? "No marketplace declarations in Local configuration"
                  : "No marketplaces in this scope",
              ),
            ]
          : []),
      ];
    }
    if (this.page === "autoapply") return this.autoapplyItems();
    if (this.page === "message") {
      const m = d.message;
      const subject = m.intent?.detail.subject;
      const current =
        subject?.market && this.plugins.find((p) => this.pluginId(p) === this.pluginId(subject));
      return [
        ...[m.text, `Scope: ${this.scopeTag(m.scope)}`, ...(m.command ? [m.command] : []), ""]
          .flatMap((text) => wrapTextWithAnsi(text || " ", this.width - 9))
          .map((label) => ({ label, readOnly: true, run: () => {} })),
        ...(current
          ? [
              this.action("Open plugin", () =>
                this.go("plugin", {
                  plugin: this.pluginView(current, m.intent.target.scope),
                }),
              ),
            ]
          : []),
        ...(this.markets.some(
          (x) =>
            !m.intent?.detail.subject?.market &&
            x.name === m.intent?.detail.subject?.name &&
            x.scope ===
              (m.intent.detail.operation === "bootstrap"
                ? "user"
                : (m.intent.target.scope ?? x.scope)),
        )
          ? [
              this.action("Open marketplace", () =>
                this.go("market", {
                  market: this.markets.find(
                    (x) =>
                      x.name === m.intent.detail.subject.name &&
                      x.scope ===
                        (m.intent.detail.operation === "bootstrap"
                          ? "user"
                          : (m.intent.target.scope ?? x.scope)),
                  ),
                }),
              ),
            ]
          : []),
        ...(this.retryable(m)
          ? [
              this.action("Retry", () => {
                if (!this.retryable(m)) return;
                this.back();
                // Keep the original options but check what would change now.
                this.target = { ...m.intent.target };
                const detail = { ...m.intent.detail, fixed: true };
                if (["uninstall", "marketplace remove", "reset"].includes(detail.operation)) {
                  this.go("removal", { ...detail, direct: true });
                } else if (detail.operation === "marketplace add") {
                  this.go("add");
                  this.source = m.intent.detail.subject;
                  this.addMarketplace();
                } else {
                  if (detail.operation === "install") {
                    const remaining = this.remainingInstalls(m.intent);
                    detail.subject = Array.isArray(detail.subject) ? remaining : remaining[0];
                  }
                  this.go("operation", detail);
                  this.execute();
                }
                // The new result is the first row.
                if (this.page === "root") this.top(false);
              }),
            ]
          : []),
        this.action("Dismiss message", () => {
          this.messages = this.messages.filter((x) => x !== m);
          this.back();
        }),
      ].map((item) => (item.readOnly ? item : { ...item, id: "message-action:" + item.label }));
    }
    if (this.page === "help")
      return [
        this.keys("Navigation", [
          "← → or Tab tabs",
          "↑ ↓ rows; ↑ from the first row to search",
          "Enter open",
          "Escape clear search, then back, then close",
          "Ctrl+C close",
        ]),
        this.keys("Search and choices", [
          "type or / search",
          "Space select or toggle",
          "← → radio choice · Space or Enter next choice",
        ]),
        this.keys("Editing text", [
          "Ctrl+A/E start/end · Ctrl+B/F left/right",
          "Controls shown above the list take priority",
          "Alt+B/F or Ctrl/Alt+← → move by word",
          "Alt+Backspace/D cut previous/next word",
          "Ctrl+W cut previous word",
          "Ctrl+U cut to start",
          "Ctrl+K cut to end",
          "Ctrl+Y paste deleted text",
          "Alt+Y after Ctrl+Y cycles through earlier cuts",
        ]),
        this.keys("Pointer", [
          "click a row to move to it, and again to open it",
          "click a box to change it",
          "click a button or a control to use it",
          "wheel or scroll bar to scroll",
        ]),
        this.keys("Controls above a list (^S is Ctrl+S)", [
          "Ctrl+S next scope",
          "Ctrl+F filters",
          "Ctrl+A actions",
          "Ctrl+N add marketplace",
          "Ctrl+B Bootstrap",
          "Ctrl+L clear messages",
        ]),
        this.keys("Actions", [
          "i install the Browse selection",
          "Pending shows what Apply will change",
          "Autoapply: arrows move, Space or Enter cycles",
          "Ctrl+R reload after changes",
          "? this help",
        ]),
        this.keys("Long lists", [
          "Page Up/Down page",
          "Home/End bounds",
          "scrollbar arrows one row",
          "drag the thumb",
        ]),
        this.keys("Plugin states", [
          "● installed",
          "○ available",
          "◍ disabled",
          "◌ remote",
          "◉ partially installed",
          "⊖ partially available",
          "⊘ unavailable",
        ]),
        this.reference("Command reference", "Enter opens the flags of a command."),
        ...[
          "bootstrap",
          "browse",
          "list",
          "info",
          "search",
          "install",
          "update",
          "fetch",
          "reinstall",
          "enable",
          "disable",
          "uninstall",
          "prune",
          "pending",
          "apply",
          "reset",
          "autoapply",
          "import",
          "reload",
          "marketplace add",
          "marketplace remove",
          "marketplace info",
          "marketplace list",
          "marketplace update",
          "marketplace autoupdate",
          "marketplace noautoupdate",
        ].map((op) => ({
          ...this.action(op, () => this.go("command-help", { operation: op })),
          id: "help-action:" + op,
        })),
      ];
    if (this.page === "command-help") {
      const filtersLocal = ["update", "reinstall"].includes(d.operation);
      return [
        this.reference(
          `/claude:plugin ${d.operation}${this.signature(d.operation)}`,
          d.operation === "search"
            ? "Every term must match name, display name, description or marketplace; quotes group a phrase."
            : ["list", "info", "pending", "marketplace list", "marketplace info"].includes(
                  d.operation,
                )
              ? "Reads both scopes, or the one that --scope names."
              : ["bootstrap", "browse", "reload"].includes(d.operation)
                ? "Takes no scope."
                : ["apply", "import"].includes(d.operation) || /autoupdate$/.test(d.operation)
                  ? "Works on both scopes, or on the one that --scope names."
                  : d.operation === "marketplace update"
                    ? "Without a name it works on both scopes, or on the one that --scope names."
                    : d.operation === "reset"
                      ? "Resets the scopes that need recovery, or both if neither does. Use --scope to reset just one."
                      : ["update", "reinstall", "fetch"].includes(d.operation)
                        ? "Without a plugin name it works on both scopes, or on the one that --scope names."
                        : ["install", "marketplace add", "prune"].includes(d.operation)
                          ? "Works on User scope, or on the one that --scope names."
                          : d.operation === "autoapply"
                            ? "Sets User scope, or the one that --scope names. Without on or off it shows the effective value and each matching file’s value."
                            : "Without --scope it works on the Project record when there is one, else on the User record.",
        ),
        ...completionFlagEntries(d.operation).map((flag) =>
          this.reference(
            flag.name,
            flag.name === "--limit"
              ? flag.description.replace(/\.?$/, ".") + " The browser provides pagination instead."
              : flag.name === "--local" && filtersLocal
                ? "For one plugin, use Local instead of Base. For a group, include only plugins declared in Local and their dependencies. Neither config file changes."
                : flag.name === "--partial" && ["install", "update"].includes(d.operation)
                  ? "Allow unsupported components to be omitted. Unavailable plugins still cannot be installed."
                  : flag.description,
          ),
        ),
        ...(!["bootstrap", "browse", "reload", "help", "marketplace help"].includes(d.operation)
          ? [
              this.reference(
                "--scope user|project",
                [
                  "list",
                  "info",
                  "search",
                  "pending",
                  "marketplace list",
                  "marketplace info",
                ].includes(d.operation)
                  ? "Without it the command reads both scopes."
                  : !filtersLocal &&
                      completionFlagEntries(d.operation).some((flag) => flag.name === "--local")
                    ? "Limits the command to one scope. Base or Local is a separate choice: --local."
                    : "Limits the command to one scope.",
              ),
            ]
          : []),
      ];
    }
    return [];
  }
  signature(op) {
    if (["install", "uninstall", "enable", "disable", "info"].includes(op))
      return " <plugin>@<marketplace>";
    if (["update", "fetch", "reinstall"].includes(op))
      return " [<plugin>@<marketplace> | @<marketplace>]";
    if (op === "search") return " <term>...";
    if (op === "list") return " [<marketplace>]";
    if (op === "autoapply") return " [on|off]";
    if (op === "marketplace add") return " <source>";
    if (["marketplace remove", "marketplace info"].includes(op)) return " <name>";
    if (["marketplace update", "marketplace autoupdate", "marketplace noautoupdate"].includes(op))
      return " [name]";
    return "";
  }
  sourceAction(plugin) {
    if (plugin.remote) return "Fetch";
    return plugin.sourceType === "git" && !plugin.pinned ? "Fetch" : null;
  }
  // Autoupdate filters two actions with live counts. Only the command omits scope for All.
  scopeFilter() {
    const target = this.target;
    return {
      get scope() {
        return target.scope ?? "all";
      },
      set scope(value) {
        target.scope = value === "all" ? undefined : value;
      },
    };
  }
  scopeActions(op) {
    const allHint =
      op === "import"
        ? "Keep each item in its Claude Code scope"
        : op === "reset" && this.incompatibleScopes.size === 1
          ? "Only " + this.scopeList([...this.incompatibleScopes]) + " needs recovery"
          : "";
    return [
      this.heading("Scope"),
      ...scopeChoices.map(([key, label]) => {
        const scope = key === "all" ? undefined : key;
        if (op === "fetch" && !this.sourceTargets(scope).length)
          return this.reference(label, "No sources need fetching in this scope");
        return {
          ...this.action(
            label,
            () => {
              this.target.scope = scope;
              this.detail.allScopes = !scope;
              if (op === "reset") this.go("removal", this.detail);
              else this.execute();
            },
            scope ? "" : allHint,
          ),
          scopeAction: true,
        };
      }),
    ];
  }
  sourceTargets(scope) {
    const subject = this.detail?.subject;
    return this.plugins.filter(
      (p) =>
        this.sourceAction(p) &&
        (!scope || p.scope === scope) &&
        (!subject ||
          (subject.market
            ? this.pluginId(p) === this.pluginId(subject)
            : p.market === subject.name)),
    );
  }
  operationLabel(op) {
    return (
      {
        "info --fetch": "Fetch",
        fetch: "Fetch",
        bootstrap: "Bootstrap",
        "marketplace add": "Add marketplace",
        "marketplace remove": "Remove marketplace",
        "marketplace update": this.detail?.subject ? "Update marketplace" : "Update marketplaces",
        "marketplace autoupdate": "Enable autoupdate",
        "marketplace noautoupdate": "Disable autoupdate",
      }[op] || op[0].toUpperCase() + op.slice(1)
    );
  }
  operation() {
    const { operation, subject, fixed } = this.detail;
    if (fixed) return operation;
    if (subject && ["enable", "disable"].includes(operation)) {
      const record = this.installations.get(`${this.pluginId(subject)}:${this.target.scope}`);
      // The verb follows the plugin's state, whichever configuration is chosen.
      if (record) return record.enabled === false ? "enable" : "disable";
    }
    if (subject && ["marketplace autoupdate", "marketplace noautoupdate"].includes(operation)) {
      const market = this.markets.find(
        (m) => m.name === subject.name && m.scope === this.target.scope,
      );
      // The verb follows the value that holds, whichever configuration is chosen (TUI-S58).
      if (market) return market.auto ? "marketplace noautoupdate" : "marketplace autoupdate";
    }
    return operation;
  }
  /** Compare installed records with the merged declarations in each visible scope. */
  pendingPlan(scope = "all") {
    const plan = [];
    const add = (plugin, operation) =>
      plan.push({ scope: plugin.scope, label: `${operation} ${this.pluginId(plugin)}` });
    for (const s of scope === "all" ? ["project", "user"] : [scope]) {
      for (const [id, p] of this.declarations) {
        if (p.scope !== s) continue;
        const record = this.installations.get(id);
        if (!record) add(p, "Install");
        else if (record.enabled !== p.enabled) add(p, p.enabled ? "Enable" : "Disable");
      }
      for (const [id, p] of this.installations)
        if (p.scope === s && !this.declarations.has(id)) add(p, "Uninstall");
    }
    return plan;
  }
  pendingItems() {
    const plan = this.pendingPlan(this.scopes.Pending);
    const rows = [];
    if (plan.length) {
      const scopes = [...new Set(plan.map((item) => item.scope))];
      const label =
        scopes.length === 1
          ? `Apply ${this.scopeList(scopes)} changes`
          : "Apply all pending changes";
      rows.push({
        ...this.action(label, () => {
          if (scopes.length === 2) return this.openOperation("apply", undefined, true);
          const [scope] = scopes;
          this.target.scope = scope;
          this.applyScope(scope);
          this.notify(
            `Applied the changes of ${this.scopeName(scope)}. Reload to activate.`,
            false,
            `/claude:plugin apply --scope ${scope}`,
          );
        }),
        id: "pending:apply",
      });
      for (const { label, scope } of plan)
        rows.push(this.reference(`${label} ${this.scopeTag(scope)}`));
    }
    if (this.reloadScopes.size) {
      if (!plan.length) rows.push(this.reference(this.emptyText()));
      rows.push({
        ...this.action("Reload now", () => this.reload(), "Activate applied changes in Pi"),
        id: "pending:reload",
      });
    }
    return rows;
  }
  applyScope(scope) {
    for (const [id, record] of this.installations)
      if (record.scope === scope && !this.declarations.has(id)) this.installations.delete(id);
    for (const [id, declaration] of this.declarations) {
      if (declaration.scope !== scope) continue;
      const current = this.installations.get(id);
      if (current) {
        // Configuration controls enablement. Updates and reinstalls own the running version.
        current.enabled = declaration.enabled;
        current.enabledLayers = structuredClone(declaration.enabledLayers);
      } else {
        this.installations.set(id, { ...structuredClone(declaration), installed: true });
        for (const layer of this.layers(declaration))
          this.declareMarket(declaration, scope, layer === "local");
        this.deselect([declaration]);
      }
    }
    this.reloadScopes.add(scope);
  }
  resetScopes() {
    return this.target.scope
      ? [this.target.scope]
      : this.incompatibleScopes.size
        ? [...this.incompatibleScopes]
        : ["project", "user"];
  }
  autoapplySummary() {
    const { value, source } = this.autoapplyState();
    return `Effective: ${value ? "On" : "Off"} · ${source}`;
  }
  autoapplyItems() {
    // Each column reserves two cells for the cursor and seven for "Inherit".
    const lead = 10;
    const stride = 13;
    const matrixRow = (name, base, local) => name.padEnd(lead) + "  " + base.padEnd(stride) + local;
    const row = (scope) => {
      const cell = (local) => {
        const value = this.autoapply[`${scope}:${local}`];
        return value === undefined ? "Inherit" : value ? "On" : "Off";
      };
      const label = matrixRow(this.scopeList([scope]), cell(false), cell(true));
      const start = (local) => lead + (local ? stride : 0);
      return {
        label,
        choice: true,
        rows: () => [label],
        focused: (accent) => {
          const at = start(this.target.local);
          const value = cell(this.target.local);
          return label.slice(0, at) + accent("❯ " + value) + label.slice(at + 2 + value.length);
        },
        shift: (direction) => {
          this.target.local = direction > 0;
        },
        run: () => this.cycleAutoapply(scope, this.target.local),
        optionAt: (column) =>
          [false, true].find((local) => column >= start(local) && column < start(local) + 9),
        pick: (local) => {
          if (local !== undefined) this.cycleAutoapply(scope, local);
        },
      };
    };
    return [
      this.heading(matrixRow("Scope", "Base", "Local")),
      row("user"),
      row("project"),
      this.reference(""),
      this.heading(this.autoapplySummary()),
      this.reference(""),
      this.reference("Apply configuration when Pi starts or reloads."),
      this.reference("Inherit leaves the setting unset in this file."),
      this.reference(
        this.projectTrusted
          ? "Project overrides User. Local overrides Base."
          : "Pi ignores Project settings until you trust it.",
      ),
    ];
  }
  cycleAutoapply(scope, local) {
    this.target.scope = scope;
    this.target.local = local;
    const key = `${scope}:${local}`;
    const previous = this.autoapply[key];
    const where = `${this.scopeName(scope)} (${local ? "Local" : "Base"})`;
    if (previous === false) {
      // Inherit removes the key. The CLI currently writes only on or off.
      delete this.autoapply[key];
      this.notify(`Set Autoapply to Inherit in ${where}.`);
      return;
    }
    const value = previous === undefined;
    this.autoapply[key] = value;
    const now = this.autoapplyState();
    const command = `/claude:plugin autoapply ${value ? "on" : "off"} --scope ${scope}${local ? " --local" : ""}`;
    let message = `Turned Autoapply ${value ? "on" : "off"} in ${where}.`;
    if (scope === "project" && !this.projectTrusted)
      message += " Pi ignores untrusted project settings.";
    else if (now.value !== value)
      message += ` ${now.scope === scope ? "" : `${this.scopeName(now.scope)} `}${now.local ? "Local" : "Base"} keeps it ${now.value ? "on" : "off"}.`;
    this.notify(message, false, command);
  }
  autoapplyState() {
    for (const key of ["project:true", "project:false", "user:true", "user:false"])
      if (
        (this.projectTrusted || !key.startsWith("project:")) &&
        this.autoapply[key] !== undefined
      ) {
        const [scope, local] = key.split(":");
        return {
          value: this.autoapply[key],
          scope,
          local: local === "true",
          source: `[${scope}] ${local === "true" ? "Local" : "Base"}`,
        };
      }
    return { value: false, source: "default" };
  }
  /** The value of a field that no configuration sets. Autoupdate is on for an official name. */
  usual(record, field) {
    return field === "enabled" || (field === "auto" && record.name === official);
  }
  layerValue(record, field, local) {
    const values = record[`${field}Layers`];
    if (values) return (local ? (values.local ?? values.base) : values.base) ?? false;
    return this.layers(record).includes(local ? "local" : "base") || local
      ? !!record[field]
      : false;
  }
  setLayerValue(record, field, local, value) {
    const layer = local ? "local" : "base";
    const values = this.layerValues(record, field);
    values[layer] = value;
    record.layers = [...new Set([...this.layers(record), layer])];
    record[field] = values.local ?? values.base ?? this.usual(record, field);
  }
  /**
   * The value that each configuration sets. The two merge field by field: a configuration that
   * declares a record without a value takes the other one's value, or the default (LAYER-09).
   */
  layerValues(record, field) {
    const usual = this.usual(record, field);
    const value = field === "enabled" ? record[field] !== false : !!record[field];
    // A value that is not the default is Base's, or Local's where Local alone declares.
    return (record[`${field}Layers`] ||=
      value === usual ? {} : { [this.layers(record).includes("base") ? "base" : "local"]: value });
  }
  pruneCandidates(scope, excluded = []) {
    const records = [...this.installations.values()].filter(
      (p) => p.scope === scope && !excluded.includes(p),
    );
    const kept = new Set(records.filter((p) => !p.autoInstalled).map((p) => this.pluginId(p)));
    for (let changed = true; changed;) {
      changed = false;
      for (const record of records.filter((p) => kept.has(this.pluginId(p))))
        for (const id of record.dependencies || [])
          if (!kept.has(id)) {
            kept.add(id);
            changed = true;
          }
    }
    return records.filter((p) => p.autoInstalled && !kept.has(this.pluginId(p)));
  }
  layers(record) {
    return record.layers || [record.local ? "local" : "base"];
  }
  removalPlan() {
    const { operation: op, subject } = this.detail;
    const t = this.target;
    const layer = t.local ? "local" : "base";
    const other = t.local ? "base" : "local";
    const scope = t.scope === "project" ? "Project" : "User";
    if (op === "clear messages")
      return {
        lines: [
          `Delete ${this.messages.length === 1 ? "the one message" : `all ${this.messages.length} messages`} of the history.`,
          "Plugins, marketplaces and their configuration stay as they are.",
        ],
      };
    if (op === "reset")
      return {
        lines: [
          `Scope${this.resetScopes().length === 1 ? "" : "s"}: ${this.scopeList(this.resetScopes())}`,
          t.keep ? "Keep saved plugin data." : "Delete saved plugin data before rebuilding.",
          ...this.resetScopes().flatMap((scope) =>
            [...this.declarations.values()]
              .filter((p) => p.scope === scope)
              .map((p) => `  Rebuild ${this.pluginId(p)} [${scope}]`),
          ),
          "Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace declarations.",
          ...(this.resetScopes().some((scope) =>
            [...this.declarations.values()].some((p) => p.scope === scope),
          )
            ? ["Reload after recovery to activate the rebuilt artifacts."]
            : []),
        ],
      };
    const records = [...this.installations.values()].filter((p) => p.scope === t.scope);
    const removed = [],
      retained = [],
      changed = [];
    let market, error;
    const lines = [
      `${scope} / ${t.local ? "Local" : "Base"} · ${subject.name}`,
      t.scope === "project"
        ? "Applies to this repository. User installations are unchanged."
        : "Applies to all projects using this User installation. Project installations are unchanged.",
    ];
    if (op === "uninstall") {
      const record = records.find((p) => this.pluginId(p) === this.pluginId(subject));
      if (!record) error = `Plugin is not installed in ${scope} scope.`;
      else if (!this.layers(record).includes(layer))
        error = `Plugin is declared in ${other === "base" ? "Base" : "Local"}. Select that configuration to uninstall.`;
      else if (this.layers(record).includes(other)) {
        changed.push(record);
        retained.push(record);
        lines.push(
          "Remove only this declaration. The other configuration still declares this plugin; its installation and saved data remain. Pruning is skipped.",
        );
      } else {
        removed.push(record);
        lines.push(t.keep ? "Keep saved plugin data." : "Delete saved plugin data.");
        lines.push("Any plugins that require this plugin will be disabled on the next load.");
        lines.push(
          t.prune
            ? "Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from both Base and Local."
            : "Leave unused dependency installations in place.",
        );
      }
    } else {
      market = this.markets.find((m) => m.name === subject.name && m.scope === t.scope);
      if (!market) error = `Marketplace is not registered in ${scope} scope.`;
      else if (!this.layers(market).includes(layer))
        error = `Marketplace is declared in ${other === "base" ? "Base" : "Local"}. Select that configuration to remove it.`;
      else {
        const shared = this.layers(market).includes(other);
        const mine = records.filter((p) => p.market === market.name);
        if (!mine.length) lines.push("No plugin of this marketplace is installed in this scope.");
        else
          lines.push(
            shared
              ? "Remove this marketplace declaration and its plugin declarations from the selected configuration. The other configuration retains the marketplace."
              : "Remove the final marketplace declaration and its plugin declarations from both Base and Local.",
          );
        for (const p of records.filter((p) => p.market === market.name)) {
          if (shared && this.layers(p).includes(other)) {
            retained.push(p);
            if (this.layers(p).includes(layer)) changed.push(p);
          } else removed.push(p);
        }
        if (mine.length)
          lines.push(
            "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.",
          );
      }
    }
    if (op === "marketplace remove" && !error) {
      const needed = new Set(
        records
          .filter((p) => !removed.includes(p) && !p.autoInstalled)
          .map((p) => this.pluginId(p)),
      );
      for (let expanded = true; expanded;) {
        expanded = false;
        for (const p of records.filter((p) => needed.has(this.pluginId(p))))
          for (const dependency of p.dependencies || [])
            if (!needed.has(dependency)) {
              needed.add(dependency);
              expanded = true;
            }
      }
      for (const p of [...removed])
        if (needed.has(this.pluginId(p))) {
          removed.splice(removed.indexOf(p), 1);
          retained.push(p);
        }
      if (removed.length || retained.length)
        lines.push(
          "Dependency installations still needed by remaining plugins are retained, along with the marketplace data they need.",
          "Plugins that lose a required dependency will be disabled on the next load.",
        );
    }
    // The first three rows name the target and what the removal covers. The lists follow, so
    // that a short terminal shows them before the general sentences.
    const general = lines
      .splice(3)
      .filter(
        (line) =>
          removed.length ||
          !/^(Delete saved data|Dependency installations|Plugins that lose)/.test(line),
      );
    if (error) lines.push(`⊘ ${error}`);
    if (removed.length)
      lines.push("Will uninstall:", ...removed.map((p) => `  ${this.pluginId(p)}`));
    if (retained.length)
      lines.push("Will retain:", ...retained.map((p) => `  ${this.pluginId(p)}`));
    lines.push(...general);
    if (removed.length) lines.push("Reload after removal to update the active session.");
    return { lines, removed, retained, changed, market, error, layer, other };
  }
  commandFor(op, subject, t) {
    let command = `/claude:plugin ${op}`;
    if (typeof subject === "string")
      command += ` ${/\s/.test(subject) ? JSON.stringify(subject) : subject}`;
    else if (subject?.market) command += ` ${subject.name}@${subject.market}`;
    else if (subject?.name)
      command += ` ${op.startsWith("marketplace ") ? "" : "@"}${subject.name}`;
    if (op !== "bootstrap" && t.scope) command += ` --scope ${t.scope}`;
    if (t.local) command += " --local";
    if (t.partial) command += " --partial";
    if (t.map) command += " --map-model";
    if (t.keep) command += " --keep-data";
    if (op === "uninstall" && t.prune) command += " --prune";
    if (t.dry) command += " --dry-run";
    return command;
  }
  /** The scope to name in a result: set when both scopes hold a record with the subject's name. */
  twinScope() {
    const { operation } = this.detail || {};
    let { subject } = this.detail || {};
    const scope = this.target?.scope;
    if (Array.isArray(subject) && subject.length === 1) [subject] = subject;
    if (!scope || !subject?.name || Array.isArray(subject)) return null;
    const twin = subject.market
      ? [...this.installations.values()].some(
          (p) => this.pluginId(p) === this.pluginId(subject) && p.scope !== scope,
        )
      : this.markets.some((m) => m.name === subject.name && m.scope !== scope);
    // The list that the install came from can show the other scope's rows.
    const list = this.stack.findLast((entry) => entry.page === "market-plugins");
    const shown = list
      ? list.extra.market.scope
      : this.tab === 0 && this.scopes[tabs[0]] !== "all"
        ? this.scopes[tabs[0]]
        : null;
    const elsewhere = operation === "install" && subject.market && shown && shown !== scope;
    return twin || elsewhere ? { name: subject.name, where: this.scopeName(scope) } : null;
  }
  /** Adds the scope to a result that does not name one (TUI-S74). */
  nameScope(text) {
    const twin = this.noteScope;
    if (!twin || / scopes?\b/.test(text)) return text;
    const layer = /\b(in|from) (Base|Local)\b/.exec(text);
    if (layer) {
      const end = layer.index + layer[0].length;
      return `${text.slice(0, end)} of ${twin.where}${text.slice(end)}`;
    }
    const name = new RegExp(
      `(^|[^\\w-])${twin.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w@-])`,
    ).exec(text);
    if (!name) return text;
    const end = name.index + name[0].length;
    return `${text.slice(0, end)} in ${twin.where}${text.slice(end)}`;
  }
  execute() {
    this.noteScope = this.twinScope();
    try {
      this.perform();
    } finally {
      this.noteScope = null;
    }
  }
  perform() {
    if (this.detail.operation === "clear messages") {
      this.messages = [];
      this.back();
      return;
    }
    const { subject } = this.detail;
    const op = this.operation();
    const operationLabel = this.operationLabel(op);
    const t = this.target;
    const intent = { detail: { ...this.detail, operation: op }, target: { ...t } };
    let command = (Array.isArray(subject) ? subject : [subject])
      .map((s) => this.commandFor(op, s, t))
      .join("\n");
    // Set when a removal leaves its subject in place, because the other configuration declares it.
    let stays;
    // A result that the plain wording of the operation would not cover.
    let note;
    // What a bulk operation left out, after its result.
    let suffix = "";
    // The row that takes the cursor when the rows under it leave the list.
    let survivor;
    const bulkLocal =
      t.local &&
      ["update", "reinstall"].includes(op) &&
      !subject?.market &&
      !Array.isArray(subject);
    const already = [],
      declared = [],
      fresh = [];
    const names = (list) => list.map((p) => p.name).join(", ");
    const sourceOperation = ["fetch", "info --fetch"].includes(op);
    const resetScopes = op === "reset" ? this.resetScopes() : [];
    // A recovery can affect just one scope even when the command omitted --scope.
    const resultScope = resetScopes.length === 1 ? resetScopes[0] : (t.scope ?? "all");
    let added;
    let targets = sourceOperation
      ? this.sourceTargets(this.target.scope)
      : Array.isArray(subject)
        ? subject
        : subject?.market
          ? [subject]
          : this.plugins.filter((p) => !subject || p.market === subject.name);
    if (["update", "reinstall", "enable", "disable", "uninstall"].includes(op)) {
      const wanted = new Set(targets.map((p) => this.pluginId(p)));
      targets = [...this.installations.values()]
        .filter(
          (p) =>
            wanted.has(this.pluginId(p)) &&
            (!t.scope || p.scope === t.scope) &&
            // With Local, a form that names no plugin covers the plugins that Local declares.
            (!bulkLocal || this.layers(p).includes("local")),
        )
        .map((p) => ({
          ...p,
          ...(op === "update"
            ? Array.isArray(subject)
              ? subject.find((s) => this.pluginId(s) === this.pluginId(p))
              : subject?.market
                ? // The facts of an update are those of the record that it updates.
                  subject.installed && subject.scope !== p.scope
                  ? this.pluginView(subject, p.scope)
                  : subject
                : this.plugins.find((s) => this.pluginId(s) === this.pluginId(p))
            : {}),
          // The record knows whether it has moved to the catalog's version already.
          ...(p.updateAvailable === false ? { updateAvailable: false } : {}),
          scope: p.scope,
          enabled: p.enabled,
          recordedPartial: p.partial,
          layers: this.layers(p),
          local: p.local,
          autoInstalled: p.autoInstalled,
          installed: true,
        }));
    }
    if (sourceOperation && !targets.length) {
      this.notify("No sources need fetching in this scope.", true, command);
      return;
    }
    if (subject?.market && ["enable", "disable"].includes(op) && !t.local) {
      const held = this.installations.get(`${this.pluginId(subject)}:${t.scope}`);
      const local = held && this.layerValues(held, "enabled").local;
      if (local !== undefined && local !== (op === "enable")) {
        // Local overrides Base, so the command refuses a Base value that could not take effect.
        this.notify(
          `${subject.name} stays ${local ? "enabled" : "disabled"}: Local ${local ? "enables" : "disables"} it. Choose Local to ${op} it.`,
          true,
          command,
        );
        return;
      }
    }
    if (op === "bootstrap" && !this.canBootstrap()) {
      this.back();
      this.notify(`Marketplace ${official} is already added.`, false, command);
      return;
    }
    if (this.failNext) {
      this.failNext = false;
      if (this.page === "removal") this.confirmRemoval = false;
      const name =
        subject?.name ?? (Array.isArray(subject) && subject.length === 1 ? subject[0].name : "");
      this.notify(
        `${operationLabel} failed${name ? ` for ${name}` : ""}: source unreachable.`,
        true,
        command,
        intent,
        resultScope,
      );
      return;
    }
    if (["install", "update", "fetch", "info --fetch"].includes(op)) {
      targets = targets.map((p) => {
        const inspected = { ...p, ...inspectFixture(p) };
        if (p.remote) {
          inspected.description = summaries[p.name] ?? p.description;
          const catalog = this.plugins.find((c) => this.pluginId(c) === this.pluginId(p));
          if (catalog) Object.assign(catalog, inspected, { installed: catalog.installed });
          if (subject === p || (subject?.market && this.pluginId(subject) === this.pluginId(p)))
            Object.assign(subject, inspected);
        }
        return inspected;
      });
    }
    if (op === "install" || sourceOperation) this.deselect(targets.filter((p) => p.blocked));
    const needing =
      ["install", "update"].includes(op) && !t.partial
        ? targets.filter(
            (p) =>
              // An install and an update both take the catalog's version, with its content.
              this.needsPartial(p) &&
              !(op === "update" && p.enabled === false && p.recordedPartial),
          )
        : [];
    // A plugin that an install finds unavailable has no checkbox any more: it leaves the selection.
    const barred =
      op === "install" && Array.isArray(subject) ? targets.filter((p) => p.blocked) : [];
    if (barred.length) {
      targets = targets.filter((p) => !p.blocked);
      if (!targets.length) {
        if (barred.length === 1) this.showInspection(barred[0]);
        else this.back();
        this.notify(`Nothing installed. Unavailable: ${names(barred)}.`, true, command);
        return;
      }
      suffix += ` Unavailable: ${names(barred)}.`;
    }
    // A selection installs what it can, as its commands would, and names the rest (TUI-S60).
    const partBatch =
      op === "install" &&
      Array.isArray(subject) &&
      needing.length > 0 &&
      needing.length < targets.length;
    // A bulk update skips these and moves the others, as the command does (SEV-04).
    const bulkUpdate = op === "update" && !subject?.market;
    if (needing.length && !bulkUpdate && !partBatch) {
      // Start at the compatibility details, including anything inspection just discovered.
      if (op === "install") this.detail.infoOffset = 0;
      // The failure names its plugins, and only a row that the form has.
      const needingNames =
        needing
          .slice(0, 3)
          .map((p) => p.name)
          .join(", ") + (needing.length > 3 ? ` and ${needing.length - 3} more` : "");
      this.notify(
        subject?.market
          ? `${subject.name} needs Partial.` +
              (op === "install" ? "" : " Info lists what it omits.")
          : `Needs Partial: ${needingNames}.${suffix}${Array.isArray(subject) && targets.length > 1 ? " See Selected plugins." : ""}`,
        true,
        command,
        // Its message opens the plugin. A retry would be refused again.
        subject?.market ? { ...intent, noRetry: true } : null,
      );
      return;
    }
    if (["install", "update"].includes(op) && targets.some((p) => p.blocked)) {
      if (op === "install") this.showInspection(subject);
      this.notify(
        op === "install"
          ? "This plugin is unavailable and cannot be installed."
          : "An unavailable plugin cannot be installed. Open Info for details.",
        true,
        command,
      );
      return;
    }
    if (
      ["uninstall", "enable", "disable", "reinstall", "update"].includes(op) &&
      subject?.market &&
      !this.installations.has(`${this.pluginId(subject)}:${t.scope}`)
    ) {
      this.notify(`Plugin is not installed in ${this.scopeName(t.scope)}.`, true, command);
      return;
    }
    if (["update", "reinstall"].includes(op) && !targets.length) {
      // The command reports nothing to do, and asks for no reload.
      const market = subject?.name && !subject.market ? ` of ${subject.name}` : "";
      this.back();
      this.notify(
        `Nothing to ${op}: no plugins${market} are ` +
          (bulkLocal
            ? `declared in Local of ${t.scope ? this.scopeName(t.scope) : "either scope"}.`
            : `installed in ${t.scope ? this.scopeName(t.scope) : "either scope"}.`),
        false,
        command,
      );
      return;
    }
    if (bulkUpdate && needing.length) {
      const moving = needing.filter((p) => p.updateAvailable);
      targets = targets.filter((p) => !needing.includes(p));
      if (moving.length) suffix = ` Needs Partial: ${names(moving)}.`;
    }
    if (partBatch) {
      targets = targets.filter((p) => !needing.includes(p));
      suffix = ` Needs Partial: ${names(needing)}.${suffix}`;
    }
    if (op === "reinstall") {
      // A reinstall leaves a disabled plugin as it is (ENBL-05).
      const live = targets.filter((p) => p.enabled !== false);
      if (!live.length) {
        // The command skips it, which is no failure.
        this.back();
        this.notify(
          `${
            subject?.market
              ? `${subject.name} is`
              : subject?.name
                ? `The installed plugins of ${subject.name} are`
                : `Every installed plugin${t.scope ? ` of ${this.scopeName(t.scope)}` : ""} is`
          } disabled: nothing reinstalled.`,
          false,
          command,
        );
        return;
      }
      if (live.length < targets.length)
        suffix += ` Disabled, not reinstalled: ${names(targets.filter((p) => p.enabled === false))}.`;
      targets = live;
      const dropped = live.filter((p) => p.updateAvailable && p.candidatePartial && !p.partial);
      if (dropped.length && !subject?.market) suffix += ` Content left out: ${names(dropped)}.`;
    }
    if (op === "install" && !t.local) {
      const held = targets.filter((p) => this.marketOnlyLocal(p, t.scope));
      if (held.length) {
        this.notify(
          `${[...new Set(held.map((p) => p.market))].join(", ")} is declared only in Local. Choose Local.`,
          true,
          command,
        );
        return;
      }
    }
    if (op === "install" && t.scope === "user") {
      const foreign = targets.filter((p) => !this.marketIn(p, "user"));
      if (foreign.length) {
        // A User install reads only the marketplaces of User scope (CMP-4).
        this.notify(
          `Not added to User scope: ${[...new Set(foreign.map((p) => p.market))].join(", ")}. Install in Project scope.`,
          true,
          command,
        );
        return;
      }
    }
    // An update of a disabled plugin records the new version and installs nothing (WR-10).
    const pinned =
      op === "update" ? targets.filter((p) => p.enabled === false && p.updateAvailable) : [];
    if (pinned.length) {
      for (const p of pinned) {
        const id = `${this.pluginId(p)}:${p.scope}`;
        const record = this.installations.get(id);
        Object.assign(record, {
          version: p.candidateVersion || p.version,
          partial: p.candidatePartial ?? p.partial,
          components: p.candidateComponents || p.components,
          updateAvailable: false,
          candidatePartial: false,
        });
        this.declarations.set(id, structuredClone(record));
      }
      targets = targets.filter((p) => !pinned.includes(p));
      if (subject?.market) {
        this.back();
        if (this.page === "plugin")
          this.detail.plugin = this.pluginView(this.detail.plugin, t.scope);
        this.notify(
          `${subject.name} is disabled: version ${pinned[0].candidateVersion || pinned[0].version} recorded, nothing installed.`,
          false,
          command,
        );
        return;
      }
      suffix += ` Disabled, not installed: ${names(pinned)}.`;
    }
    const ofMarket =
      subject && !Array.isArray(subject) && typeof subject === "object" && !subject.market
        ? subject.name
        : null;
    if (op === "update" && !targets.some((p) => p.updateAvailable)) {
      // Nothing changed, so nothing waits for a reload.
      this.back();
      this.notify(
        suffix
          ? `Nothing updated${ofMarket ? ` for ${ofMarket}` : ""}.${suffix}`
          : subject?.market
            ? `${subject.name} is already up to date.`
            : ofMarket
              ? `The plugins of ${ofMarket} are already up to date.`
              : "Already up to date.",
        false,
        command,
      );
      return;
    }
    const origin = this.stack.at(-1);
    if (op === "install" && Array.isArray(subject) && origin?.page === "root" && this.tab === 0) {
      // The first row at or after the cursor that stays in the list (TUI-S46).
      const done = new Set(targets.map((p) => this.pluginId(p)));
      survivor = this.rootItems()
        .slice(origin.cursor)
        .find((item) => item.id && !done.has(item.id.replace(/:[a-z]+$/, "")))?.id;
    }
    if (["uninstall", "marketplace remove"].includes(op)) {
      const plan = this.removalPlan();
      if (plan.error) {
        this.notify(plan.error, true, command);
        return;
      }
      const otherName = plan.other === "base" ? "Base" : "Local";
      const enabledBefore = plan.changed.map((p) => p.enabled);
      const marketStays = plan.market && this.layers(plan.market).includes(plan.other);
      // The result of a marketplace removal names what it uninstalled.
      if (op === "marketplace remove") targets = [...plan.removed];
      if (!plan.removed.length) command = command.replace(" --prune", "");
      if (op === "uninstall" && !plan.removed.length && plan.changed.length)
        stays = `${subject.name} stays installed: uninstall it from ${otherName} too.`;
      // The command reports this one as a removal: the declaration of the chosen configuration.
      if (marketStays)
        note = `Removed marketplace ${subject.name} from ${plan.layer === "base" ? "Base" : "Local"}${plan.removed.length ? ` and uninstalled ${plan.removed.length === 1 ? plan.removed[0].name : `${plan.removed.length} plugins`}` : ""}. ${otherName} still declares it.`;
      for (const p of plan.changed) {
        p.layers = this.layers(p).filter((layer) => layer !== plan.layer);
        // What runs stays as it is. The remaining configuration can hold another value, and
        // Pending shows that difference until it is applied.
        const declaration = structuredClone(p);
        if (p.enabledLayers) {
          delete p.enabledLayers[plan.layer];
          declaration.enabledLayers = { ...p.enabledLayers };
          declaration.enabled = p.enabledLayers.local ?? p.enabledLayers.base ?? true;
        }
        this.declarations.set(`${this.pluginId(p)}:${t.scope}`, declaration);
      }
      for (const p of plan.removed) {
        const id = `${this.pluginId(p)}:${t.scope}`;
        this.installations.delete(id);
        this.declarations.delete(id);
      }
      if (op === "uninstall" && t.prune && plan.removed.length)
        for (const p of this.pruneCandidates(t.scope)) {
          const id = `${this.pluginId(p)}:${t.scope}`;
          this.installations.delete(id);
          this.declarations.delete(id);
        }
      if (plan.market) {
        if (this.layers(plan.market).includes(plan.other)) {
          plan.market.layers = [plan.other];
          if (plan.market.autoLayers) {
            delete plan.market.autoLayers[plan.layer];
            plan.market.auto =
              plan.market.autoLayers[plan.other] ?? this.usual(plan.market, "auto");
          }
        } else this.markets = this.markets.filter((m) => m !== plan.market);
        const remaining = this.markets.filter((m) => m.name === subject.name);
        const catalog = this.plugins.filter((p) => p.market === subject.name);
        if (remaining.length) {
          for (const p of catalog) if (!this.marketIn(p, p.scope)) p.scope = remaining[0].scope;
          this.deselect(catalog.filter((p) => !this.installScopes(p).length));
        } else {
          this.deselect(catalog);
          this.plugins = this.plugins.filter((p) => p.market !== subject.name);
          this.selectedMarkets.delete(subject.name);
          // No scope can install its plugins now, so no declaration of them waits.
          for (const [id, p] of this.declarations)
            if (p.market === subject.name && !this.installations.has(id))
              this.declarations.delete(id);
        }
      }
      // A reload is due only when something that runs has changed.
      // A marketplace record alone is not one: only its removed plugins are.
      if (
        plan.removed.length ||
        plan.changed.some((p, index) => p.enabled !== enabledBefore[index])
      )
        this.reloadScopes.add(t.scope);
      if (this.page === "removal" && !this.detail.direct) this.back();
    } else if (op === "bootstrap") {
      this.markets.push({
        name: official,
        scope: "user",
        source: "anthropics/claude-plugins-official",
        auto: true,
      });
      this.selectedMarkets.add(official);
      this.plugins.unshift({
        name: "frontend-design",
        market: official,
        scope: "user",
        description: "Design and implement interfaces.",
        enabled: true,
      });
    } else if (op === "marketplace add") {
      // A catalog file or a repository names its marketplace by the folder that holds it.
      const name = String(subject)
        .trim()
        .replace(/\/+$/, "")
        .replace(/\/marketplace\.json$/, "")
        .replace(/\.git$/, "")
        .split("/")
        .filter(Boolean)
        .at(-1);
      if (!name?.trim()) {
        this.notify("Cannot determine the marketplace name from this source.", true, command);
        return;
      }
      const existing = this.markets.find((m) => m.name === name && m.scope === t.scope);
      const layer = t.local ? "local" : "base";
      if (existing && existing.source !== subject) {
        this.notify(
          `Another marketplace named ${name} is added in ${this.scopeName(t.scope)}.`,
          true,
          command,
        );
        return;
      }
      added = name;
      if (!this.markets.some((m) => m.name === name)) this.selectedMarkets.add(name);
      if (!existing)
        this.markets.push({
          name,
          scope: t.scope,
          source: subject,
          auto: name === official,
          local: t.local,
          layers: [layer],
        });
      else if (this.layers(existing).includes(layer))
        // The same marketplace in the same configuration: nothing to do, and no error.
        note = `Marketplace ${name} is already added in ${this.scopeName(t.scope)}.`;
      else {
        // Both configurations of a scope may declare one marketplace (LAYER-01).
        existing.layers = [...this.layers(existing), layer];
        note = `Declared marketplace ${name} in ${t.local ? "Local" : "Base"}${this.markets.some((m) => m.name === name && m.scope !== t.scope) ? ` of ${this.scopeName(t.scope)}` : ""}.`;
      }
    } else if (op === "marketplace autoupdate" || op === "marketplace noautoupdate") {
      const markets = this.markets.filter(
        (m) => (!subject || m.name === subject.name) && (!t.scope || m.scope === t.scope),
      );
      if (!markets.length) {
        this.notify(`No matching marketplaces in ${this.scopeName(t.scope)}.`, true, command);
        return;
      }
      const layer = t.local ? "local" : "base";
      if (subject && !this.layers(markets[0]).includes(layer)) {
        this.notify(
          `Marketplace is not declared in ${t.local ? "Local" : "Base"}. Select its configuration.`,
          true,
          command,
        );
        return;
      }
      const on = op === "marketplace autoupdate";
      // A Base entry without a value has the default for its name.
      const had =
        subject && !t.local
          ? (this.layerValues(markets[0], "auto").base ?? this.usual(markets[0], "auto"))
          : undefined;
      for (const m of markets) {
        const declared = this.layers(m);
        if (subject) {
          if (had !== on) this.setLayerValue(m, "auto", t.local, on);
        } else if (t.local) {
          if (declared.includes("local") && !!m.auto !== on)
            this.setLayerValue(m, "auto", true, on);
        } else {
          if (declared.includes("base")) this.setLayerValue(m, "auto", false, on);
          if (declared.includes("local") && !!m.auto !== on)
            this.setLayerValue(m, "auto", true, on);
        }
      }
      if (subject && markets[0].auto !== on) {
        // Base took the value, and Local holds the other one. The result says what holds.
        const where = `autoupdate for ${subject.name} in Base`;
        note =
          (had === on
            ? `Autoupdate for ${subject.name} is already ${on ? "on" : "off"} in Base.`
            : `${on ? "Enabled" : "Disabled"} ${where}.`) + ` Local keeps it ${on ? "off" : "on"}.`;
      }
    } else if (op === "apply") {
      for (const scope of t.scope ? [t.scope] : ["project", "user"]) this.applyScope(scope);
    } else if (op === "reset") {
      const idle = resetScopes.every(
        (scope) =>
          !this.incompatibleScopes.has(scope) &&
          !this.markets.some((m) => m.scope === scope) &&
          ![...this.installations.values(), ...this.declarations.values()].some(
            (p) => p.scope === scope,
          ),
      );
      const rebuilt = (scope) =>
        [...this.installations.values(), ...this.declarations.values()].some(
          (p) => p.scope === scope,
        );
      if (idle) note = "Reset: nothing to change.";
      else {
        const waiting = new Set(this.reloadScopes);
        const plugins = resetScopes.filter(rebuilt);
        for (const scope of resetScopes) {
          this.applyScope(scope);
          this.incompatibleScopes.delete(scope);
          // A marketplace record alone asks for no reload (TUI-S57).
          if (!plugins.includes(scope) && !waiting.has(scope)) this.reloadScopes.delete(scope);
        }
        if (!plugins.length)
          note = this.resultText(op, subject, targets, t, added, resetScopes).replace(
            " Reload to activate.",
            "",
          );
      }
      if (this.page === "removal" && !this.detail.direct) this.back();
    } else if (op === "prune") {
      const candidates = this.pruneCandidates(t.scope);
      if (!t.dry)
        for (const p of candidates) {
          const id = `${this.pluginId(p)}:${p.scope}`;
          this.installations.delete(id);
          this.declarations.delete(id);
        }
      if (!t.dry && candidates.length) this.reloadScopes.add(t.scope);
      this.back();
      this.notify(
        candidates.length
          ? `${t.dry ? "Would prune" : "Pruned"} ${candidates.length} unused dependenc${candidates.length === 1 ? "y" : "ies"}: ${candidates.map((p) => this.pluginId(p)).join(", ")}`
          : "No unused dependencies to prune.",
        false,
        command,
      );
      return;
    } else if (op !== "import" && !op.startsWith("marketplace")) {
      for (const p of targets)
        for (const scope of t.scope ? [t.scope] : [p.scope]) {
          const id = `${this.pluginId(p)}:${scope}`,
            record = this.installations.get(id);
          if ((op === "enable" || op === "disable") && record) {
            this.setLayerValue(record, "enabled", t.local, op === "enable");
            this.declarations.set(id, structuredClone(record));
          } else if (op === "fetch" || op === "info --fetch") {
            const catalog = this.plugins.find((c) => this.pluginId(c) === this.pluginId(p));
            if (catalog)
              Object.assign(catalog, p, {
                installed: catalog.installed,
                description: catalog.description.replace(
                  /^Remote manifest.*/,
                  summaries[catalog.name] ?? p.description,
                ),
              });
          } else if (op === "install" || record) {
            if (op === "reinstall" && record?.enabled === false) continue;
            if (op === "install" && record) {
              const layer = t.local ? "local" : "base";
              if (this.layers(record).includes(layer)) already.push(p);
              else {
                // The scope installs a plugin once. The other configuration only declares it.
                record.layers = [...this.layers(record), layer];
                this.declareMarket(p, scope, t.local);
                this.declarations.set(id, structuredClone(record));
                declared.push(p);
              }
              continue;
            }
            // The other configuration may already declare this plugin while Apply is pending.
            const pending = record ? undefined : this.declarations.get(id);
            const layers = record
              ? this.layers(record)
              : [
                  ...new Set([
                    ...(pending ? this.layers(pending) : []),
                    t.local ? "local" : "base",
                  ]),
                ].sort();
            if (op === "install") {
              fresh.push(p);
              for (const layer of layers) this.declareMarket(p, scope, layer === "local");
            }
            this.installations.set(id, {
              ...p,
              // A new record has its own state: not the layer values of the record on the page.
              ...(record
                ? {}
                : {
                    enabledLayers: structuredClone(pending?.enabledLayers),
                    updateAvailable: false,
                    version: p.candidateVersion || p.version,
                    partial: p.updateAvailable ? (p.candidatePartial ?? p.partial) : p.partial,
                    components: p.candidateComponents || p.components,
                    candidatePartial: false,
                  }),
              installed: true,
              scope,
              // An update or a reinstall writes no declaration.
              local: record ? record.local : t.local,
              layers,
              enabled: record?.enabled ?? pending?.enabled ?? true,
              ...(op === "update" || (op === "reinstall" && p.updateAvailable)
                ? {
                    partial: p.updateAvailable ? (p.candidatePartial ?? p.partial) : p.partial,
                    components: p.candidateComponents || p.components,
                    version: p.candidateVersion || p.version,
                    updateAvailable: false,
                    candidatePartial: false,
                  }
                : {}),
            });
            if (op === "install")
              this.declarations.set(id, structuredClone(this.installations.get(id)));
          }
        }
      if (op === "install" && already.length + declared.length) {
        if (!fresh.length && !declared.length) {
          this.notify(
            `Already installed in ${this.scopeName(t.scope)}: ${names(already)}.${suffix}`,
            true,
            command,
          );
          return;
        }
        note = [
          fresh.length ? `Installed ${names(fresh)}.` : "",
          declared.length
            ? `Declared ${names(declared)} in ${t.local ? "Local" : "Base"}: already installed.`
            : "",
          already.length ? `Already installed: ${names(already)}.` : "",
        ]
          .filter(Boolean)
          .join(" ");
      }
      // A reload is due only when something was installed or changed.
      if (!["fetch", "info --fetch"].includes(op) && (op !== "install" || fresh.length))
        for (const scope of t.scope ? [t.scope] : new Set(targets.map((p) => p.scope)))
          this.reloadScopes.add(scope);
    }
    if (op === "reinstall" && subject?.market && targets[0]?.updateAvailable) {
      // The marketplace has moved on, and a reinstall takes what it offers now (REI-04).
      const p = targets[0];
      note =
        `Reinstalled ${p.name}: ${p.version} → ${p.candidateVersion}.` +
        (p.candidatePartial && !p.partial ? " Unsupported content left out; see Info." : "");
    }
    if (op === "install") this.deselect(targets);
    this.back();
    if (intent.detail.fixed && this.page === "root" && this.tab === 4) this.top(false);
    this.keepRow(survivor, "root");
    if (this.page === "plugin") {
      const shown = this.detail.plugin;
      const mine = !shown.installed || !t.scope || t.scope === shown.scope;
      // After an uninstall the plugin's page has nothing left to act on: return to the list.
      if (op === "uninstall" && !stays && mine) this.back();
      else {
        // The page keeps the record that it showed, also when the form chose the other scope.
        this.detail.plugin = this.pluginView(shown, shown.installed ? shown.scope : t.scope);
        if (op === "install" && !shown.installed && !stays) {
          // The first row is now Disable. A second Enter must not undo what the first one did.
          const info = this.items().findIndex((item) => this.text(item) === "Info");
          if (info !== -1) {
            this.cursor = info;
            this.seekAction = false;
          }
        }
      }
    }
    const addedId = added
      ? `${added}:${t.scope}`
      : op === "bootstrap" && this.tab === 2
        ? `${official}:user`
        : null;
    if (addedId && this.page === "root" && this.tab === 2) {
      // The new marketplace takes the cursor, wherever its name puts it in the list.
      const market = this.markets.find((m) => m.name + ":" + m.scope === addedId);
      if (market && !this.marketMatches(market, this.query)) this.query = "";
      if (market && !["all", market.scope].includes(this.scopes.Marketplaces))
        this.scopes.Marketplaces = "all";
      const row = this.rootItems().findIndex((item) => item.id === addedId);
      if (row !== -1) {
        this.cursor = row;
        this.seekAction = false;
      }
    }
    if (
      ["marketplace remove", "marketplace autoupdate", "marketplace noautoupdate"].includes(op) &&
      this.page === "market"
    ) {
      // The page keeps the record that it showed, also when the form chose the other scope.
      const shownScope = this.detail.market?.scope ?? t.scope;
      const remaining = this.markets.find((m) => m.name === subject.name && m.scope === shownScope);
      if (remaining) this.detail.market = remaining;
      // The list keeps its place: the row that follows the removed one takes the cursor.
      else while (this.page !== "root" && this.stack.length) this.back();
    }
    if (stays) {
      this.notify(stays, true, command, { ...intent, noRetry: true });
      return;
    }
    const named =
      op === "bootstrap"
        ? { name: official }
        : added
          ? { name: added }
          : Array.isArray(subject)
            ? targets.length === 1 && targets[0]
            : subject;
    this.notify(
      (note ?? this.resultText(op, subject, targets, t, added, resetScopes, !!suffix)) + suffix,
      false,
      command,
      // The message of a result can open what it names.
      named?.name ? { ...intent, detail: { ...intent.detail, subject: named } } : null,
      resultScope,
    );
  }
  /** What a finished operation says: what it did, and to what. */
  resultText(op, subject, targets, t, added, resetScopes, partial = false) {
    const market =
      subject && typeof subject === "object" && !Array.isArray(subject) && !subject.market
        ? subject.name
        : null;
    const where = t.scope ? this.scopeName(t.scope) : "both scopes";
    // Two records can have one name, one in each scope. The result then says which one.
    const twin =
      t.scope &&
      (market
        ? this.markets.some((m) => m.name === market && m.scope !== t.scope)
        : subject?.market &&
          [...this.installations.values()].some(
            (p) => this.pluginId(p) === this.pluginId(subject) && p.scope !== t.scope,
          ));
    const scoped = (word) => (twin ? ` ${word} ${where}` : "");
    if (op === "bootstrap") return `Added marketplace ${official}.`;
    if (op === "marketplace add")
      return `Added marketplace ${added}${this.markets.some((m) => m.name === added && m.scope !== t.scope) ? ` in ${where}` : ""}.`;
    if (op === "marketplace remove") {
      const gone = targets.length === 1 ? targets[0].name : `${targets.length} plugins`;
      return `Removed marketplace ${market}${scoped("from")}${targets.length ? ` and uninstalled ${gone}` : ""}.`;
    }
    if (op === "marketplace update") {
      if (!market && !this.markets.some((m) => !t.scope || m.scope === t.scope))
        return `Nothing to update: no marketplaces${t.scope ? ` in ${where}` : ""}.`;
      return market
        ? `Updated marketplace ${market}${scoped("in")}.`
        : `Updated the marketplaces of ${where}.`;
    }
    if (op === "marketplace autoupdate" || op === "marketplace noautoupdate") {
      const record = market && this.markets.find((m) => m.name === market && m.scope === t.scope);
      const layer =
        record && this.layers(record).length > 1 ? ` in ${t.local ? "Local" : "Base"}` : "";
      return `${op === "marketplace autoupdate" ? "Enabled" : "Disabled"} autoupdate ${market ? `for ${market}${layer || scoped("in")}` : `in ${where}${t.local ? " (Local)" : ""}`}.`;
    }
    if (op === "import") return `Imported from Claude Code into ${where}.`;
    if (op === "apply") return `Applied the changes of ${where}. Reload to activate.`;
    if (op === "reset")
      return `Reset ${resetScopes.map((scope) => scope[0].toUpperCase() + scope.slice(1)).join(" and ")} scope${resetScopes.length === 1 ? "" : "s"}. Reload to activate.`;
    // Compare the original selection with the destination, even when some rows were skipped.
    const apart =
      op === "install" &&
      Array.isArray(subject) &&
      subject.some(
        (p) => (this.page === "market-plugins" ? this.detail.market.scope : p.scope) !== t.scope,
      )
        ? ` in ${where}`
        : "";
    if (
      op === "install" &&
      Array.isArray(subject) &&
      (partial || targets.length !== subject.length)
    )
      return `Installed ${targets.length === 1 ? targets[0].name : `${targets.length} plugins`}${apart}.`;
    const verb = {
      install: "Installed",
      uninstall: "Uninstalled",
      enable: "Enabled",
      disable: "Disabled",
      update: "Updated",
      reinstall: "Reinstalled",
      fetch: "Fetched",
      "info --fetch": "Fetched",
    }[op];
    const changed = op === "update" ? targets.filter((p) => p.updateAvailable) : targets;
    const single = subject?.market
      ? subject.name
      : Array.isArray(subject) && subject.length === 1
        ? subject[0].name
        : null;
    const what = single ?? `${changed.length} plugin${changed.length === 1 ? "" : "s"}`;
    const record =
      ["enable", "disable"].includes(op) &&
      subject?.market &&
      this.installations.get(`${this.pluginId(subject)}:${t.scope}`);
    const layer =
      record && this.layers(record).length > 1 ? ` in ${t.local ? "Local" : "Base"}` : "";
    return `${verb} ${what}${market ? ` of ${market}` : ""}${layer || apart || (single || market ? scoped(op === "uninstall" ? "from" : "in") : "")}.`;
  }
  addMarketplace() {
    if (!this.source.trim()) {
      this.edit("source");
      this.notify(SOURCE_REQUIRED, true);
      return;
    }
    this.editing = null;
    this.detail = { operation: "marketplace add", subject: this.source };
    const form = this.page;
    this.execute();
    // A refusal leaves the form open, and the field keeps the keyboard for the correction.
    if (this.page === form && this.notice?.error) this.edit("source");
  }
  reload() {
    this.reloadScopes.clear();
    this.log("reload", {});
    this.close();
  }
  header() {
    if (this.page === "root") return tabs[this.tab];
    if (this.page === "document") return this.detail.title;
    if (this.page === "plugin") return this.detail.plugin.name;
    if (this.page === "market-plugins" || this.page === "market")
      return this.marketLabel(this.detail.market, (this.width ?? 100) - 5);
    if (this.page === "removal") {
      if (this.detail.operation === "clear messages") return "Clear all messages?";
      if (this.detail.operation === "reset") return `Reset ${this.scopeList(this.resetScopes())}?`;
      const what =
        this.detail.subject?.name ||
        (this.target.scope ? this.scopeName(this.target.scope) : "affected scopes");
      return `${this.operationLabel(this.detail.operation)} ${what}?`;
    }
    if (this.page === "operation")
      return (
        this.operationLabel(this.operation()) +
        // A bulk action names what it acts on, as `Update marketplace` does.
        (["update", "reinstall", "fetch"].includes(this.operation()) &&
        !Array.isArray(this.detail.subject) &&
        !this.detail.subject?.market
          ? " plugins"
          : "") +
        (Array.isArray(this.detail.subject)
          ? ` · ${this.detail.subject.length} plugin${this.detail.subject.length === 1 ? "" : "s"}`
          : this.detail.subject?.name
            ? ` · ${this.detail.subject.name}`
            : "")
      );
    return (
      {
        filters: "Filters",
        targets: "Selected plugins",
        add: "Add marketplace",
        bulk: "Plugin actions",
        "market-bulk": "Marketplace actions",
        "market-auto": "Autoupdate",
        autoapply: "Autoapply",
        message: "Message",
        "command-help": "Command help",
        help: "Help",
      }[this.page] || this.page
    );
  }
  /** What an empty list says: what is empty, and the next action. */
  /** The rows of the current tab without its search. */
  unsearched() {
    const query = this.query;
    this.query = "";
    try {
      return this.rootItems();
    } finally {
      this.query = query;
    }
  }
  emptyText() {
    if (this.page === "filters") return "Nothing to filter.";
    if (this.page === "market-plugins")
      return this.pluginQuery
        ? `No plugins match “${this.pluginQuery}”. Esc clears the search.`
        : "No plugins in this marketplace. Update marketplace refreshes its catalog.";
    if (this.page !== "root") return "Nothing to show.";
    const scope = this.scopes[tabs[this.tab]];
    // The scope is named only where the Scope choice shows.
    const inScope =
      scope && scope !== "all" && this.tabHasData() ? ` in ${this.scopeName(scope)}` : "";
    if (this.tab === 4) return `No messages${inScope}. Operation results appear here.`;
    if (this.tab === 3)
      return (
        `No pending changes${inScope}.` +
        (this.reloadScopes.size ? "" : " Configuration edits appear here.")
      );
    if (this.tab > 2) return "Nothing to show.";
    if (!this.markets.length && this.tab === 0)
      return "No marketplaces. Run Bootstrap, or add one in Marketplaces.";
    if (!this.markets.length && this.tab === 2) return "No marketplaces. Add one or run Bootstrap.";
    const noun = ["plugins", "installed plugins", "marketplaces"][this.tab];
    if (this.query && this.tab === 0 && this.activeFilters() && !this.unsearched().length)
      // The filters hide every row, so clearing the search would show nothing either.
      return `No plugins match the filters${inScope}. Ctrl+F changes them.`;
    if (this.query) return `No ${noun} match “${this.query}”${inScope}. Esc clears the search.`;
    if (this.tab === 1) return `No plugins installed${inScope}. Install one from Browse.`;
    if (this.tab === 0 && this.activeFilters())
      return `No plugins match the filters${inScope}. Ctrl+F changes them.`;
    if (this.tab === 0 && inScope && !this.markets.some((m) => m.scope === scope))
      return `No marketplaces${inScope}. Ctrl+S shows the other scope.`;
    if (this.tab === 0 && this.plugins.length)
      return `No plugins to install${inScope}. Ctrl+F shows installed and unavailable plugins.`;
    if (this.tab === 0)
      return "No plugins in your marketplaces. Add a marketplace, or update the ones you have.";
    return `No ${noun}${inScope}. Ctrl+S shows the other scope.`;
  }
  /** The two footer rows: keys for the current row, then keys for the page. */
  footer(width, readOnly, escapeAction) {
    const wide = width >= 70;
    const root = this.page === "root";
    const inControls = this.focus !== -1;
    const current = inControls ? this.activeControls[this.focus] : this.activeItems[this.cursor];
    const arrows = wide ? "↑ ↓ navigate" : "↑↓ move";
    const plugins = (root && this.tab === 0) || this.page === "market-plugins";
    const picked = plugins && !this.editing ? this.selection() : [];
    const hidden = picked.filter(
      (p) => !this.activeItems.some((item) => item.id?.startsWith(`${this.pluginId(p)}:`)),
    ).length;
    const install = picked.length
      ? `i install ${picked.length}${hidden ? ` (${hidden} hidden)` : ""}`
      : "";
    const search = "type to search";
    // Paging keys show only where the rows do not fit on one page.
    const paged = this.activeItems.length > this.capacity;
    // A page of text only: nothing on it takes the cursor.
    const reading = readOnly || this.activeItems.every((item) => item.readOnly);
    const scrolling = wide
      ? "↑ ↓ scroll · PgUp/PgDn page · Home/End"
      : "↑↓ scroll · PgUp/Dn page · Home/End";
    let row;
    if (this.editing === "source") row = "Type the source · ← → caret · Enter add · ↓ options";
    else if (this.editing)
      row = [
        "Type to search",
        // An empty field has no caret to move, so the arrows keep their meaning on the page.
        ...(this[this.editing] ? ["← → caret"] : root ? [wide ? "← → tabs" : "←→ tabs"] : []),
        ...(this.page === "filters" &&
        !(this.marketQuery && this.activeItems.some((item) => item.match))
          ? ["↓ / Enter filters"]
          : this.activeItems.some((item) => !item.readOnly)
            ? ["↓ / Enter results"]
            : []),
      ].join(" · ");
    else if (inControls) row = `Enter select${this.searchField() ? ` · ${search}` : ""}`;
    else if (!current) {
      row =
        root &&
        this.tab === 0 &&
        this.plugins.length &&
        (!this.query || (this.activeFilters() && !this.unsearched().length))
          ? "Ctrl+F filters"
          : this.searchField()
            ? search
            : "";
      if (install) row = [install, row].filter(Boolean).join(" · ");
    } else if (reading) row = paged ? scrolling : "";
    else if (current?.readOnly)
      row = wide ? "↑ ↓ scroll · Home/End bounds" : "↑↓ scroll · Home/End";
    else if (current.scopeAction)
      row = `${arrows} · Enter ${this.operation() === "reset" ? "preview" : this.operation().split(" ").at(-1)}`;
    else if (this.page === "autoapply") row = "↑ ↓ scope · ← → column · Space/Enter change";
    else if (current?.choice) row = `${arrows} · ← → choose · Space/Enter next`;
    else if (this.page === "filters")
      row =
        `${arrows} · ${current.toggle ? "Space toggle" : "Enter select"}` +
        (this.searchField() ? ` · type to search${wide ? " marketplaces" : ""}` : "");
    else if (plugins) {
      const select = current.select ? `Space ${current.checked ? "deselect" : "select"}` : "";
      const details = wide ? "Enter details" : "Enter open";
      const hints = [arrows, select, install, details, search].filter(Boolean);
      // Keep complete hints. Movement and search also appear in Help.
      if (visibleWidth(hints.join(" · ")) > width - 3) hints.pop();
      if (visibleWidth(hints.join(" · ")) > width - 3) hints.shift();
      row = hints.join(" · ");
    } else if (root && this.tab === 1)
      row = `${arrows} · Space ${current.enabled ? "disable" : "enable"} · Enter ${wide ? "details" : "open"} · ${search}`;
    else if (root && this.tab === 2)
      row = `${arrows} · Enter ${wide ? "details" : "open"} · ${search}`;
    else if (root && this.tab === 3 && current.id === "pending:apply")
      row = paged
        ? "↑ ↓ scroll · Enter apply"
        : this.reloadScopes.size
          ? "↑ ↓ navigate · Enter apply"
          : "Enter apply";
    else if (root && this.tab === 4) row = `${arrows} · Enter ${wide ? "details" : "open"}`;
    else if (current.toggle) row = `${arrows} · Space toggle`;
    else row = `${arrows} · Enter select`;
    // Help is one page: it does not offer itself, nor do the pages under it.
    const help = this.page !== "help" && !this.stack.some((entry) => entry.page === "help");
    const page =
      this.page === "removal" && !this.removalPlan().error
        ? "Tab/←→ choose · Enter select · Esc back · ? help"
        : [
            ...(this.infoWindow ? ["PgUp/PgDn info"] : []),
            ...(paged && !reading && !this.editing ? [wide ? "PgUp/PgDn page" : "PgUp/Dn"] : []),
            ...(root && !this.editing ? [wide ? "← → tabs" : "←→ tabs"] : []),
            ...(this.editing && this.cuts.length ? ["Ctrl+Y paste deleted text"] : []),
            `Esc ${wide || escapeAction !== "clear search" ? escapeAction : "clear"}`,
            // A text field types `?`, so it does not offer help.
            ...(this.editing || !help ? [] : ["? help"]),
          ].join(" · ");
    return [row, page];
  }
  render(width = this.size().columns) {
    // If the last record leaves a tab there is no field left to clear its search.
    if (!this.plugins.length) this.queries.Browse = "";
    if (!this.installations.size) this.queries.Installed = "";
    if (!this.markets.length) this.queries.Marketplaces = this.marketQuery = "";
    const height = this.size().rows;
    const action = this.returnAction ?? (width !== this.width ? this.cursorId() : null);
    const { accent, muted, track, danger, logo, inverse, bold } = this.palette;
    if (width !== this.width || height !== this.height) this.armed = this.drag = null;
    this.width = width;
    this.height = height;
    this.hits = [];
    this.tooSmall = width < MIN_COLUMNS || height < MIN_ROWS;
    if (this.tooSmall) {
      return [
        "",
        accent("Plugin browser"),
        `Resize to at least ${MIN_COLUMNS} columns × ${MIN_ROWS} rows.`,
        `Current: ${width} × ${height}. Escape closes.`,
      ]
        .slice(height > 3 ? 0 : 1, height > 3 ? 4 : 1 + height)
        .map((l) => cut(l && "  " + l, width));
    }
    const lines = [];
    const put = (text, run) => {
      if (run) this.hits.push({ x: 2, y: lines.length, width: width - 3, run });
      lines.push("  " + cut(text, width - 3));
    };
    const spacious = height >= 24;
    // The widest form of the tab row decides the layout, so a new message never moves it.
    const count = this.messages.length > 100 ? "100+" : String(this.messages.length);
    const tabLabel = (i) => (i === 4 && this.messages.length ? `${tabs[i]} (${count})` : tabs[i]);
    const widest = 8 + tabs.reduce((n, t) => n + t.length + 2, 0) + 7;
    const showLogo = widest > width - 3 || widest + 2 <= width - 9;
    put("");
    const tabRow = lines.length;
    let tabLine = bold("Plugins") + " ";
    if (widest <= width - 3) {
      for (let i = 0; i < tabs.length; i++) {
        const text = ` ${tabLabel(i)} `;
        this.hits.push({
          x: visibleWidth(tabLine) + 2,
          y: tabRow,
          width: text.length,
          run: () => this.switchTab(i),
        });
        tabLine += i === this.tab ? inverse(text) : text;
      }
    } else {
      // Too narrow for every tab: show the current one and its position.
      const previous = "‹ ",
        name = tabLabel(this.tab),
        text = `${name} ${this.tab + 1}/${tabs.length}`,
        next = " ›";
      tabLine += " ";
      const x = visibleWidth(tabLine) + 2;
      this.hits.push(
        { x, y: tabRow, width: 2, run: () => this.switchTab(this.tab - 1) },
        { x: x + 2 + text.length, y: tabRow, width: 2, run: () => this.switchTab(this.tab + 1) },
      );
      // The inverse block marks the name. The position is a count beside it.
      tabLine += muted(previous) + inverse(name) + text.slice(name.length) + muted(next);
      if (this.tab !== 4 && this.messages.length) {
        const label = `Messages (${count})`;
        this.hits.push({
          x: visibleWidth(tabLine) + 4,
          y: tabRow,
          width: label.length,
          run: () => this.switchTab(4),
        });
        tabLine += "  " + muted(label);
      }
    }
    put(tabLine);
    put("");
    const escapeAction =
      this.editing === "source"
        ? "back"
        : this.editing
          ? this[this.editing]
            ? "clear"
            : this.items().some((item) => !item.readOnly)
              ? "results"
              : "back"
          : this.committedSearch()
            ? "clear search"
            : this.page === "root"
              ? "close"
              : "back";
    if (this.page !== "root") put(accent(`‹ ${this.header()}`), () => this.back());
    if (spacious && this.page !== "root") put("");
    this.activeControls = this.controls();
    if (!this.editing)
      // The list has the keyboard. An empty list cannot take it, so the control that fills it does.
      this.focus = this.items().length
        ? -1
        : this.activeControls.findIndex((control) => control.primary);
    const activate = (i) => (part) => {
      const item = this.activeControls[i];
      const id = this.cursorId(),
        page = this.page;
      if (item.choice) item.pick(part);
      else item.run();
      this.top();
      this.keepRow(id, page);
    };
    // The controls share rows and wrap between controls. The search field takes the row under
    // them, next to the list that it filters.
    let flow = "";
    const flush = () => {
      if (flow) put(flow);
      flow = "";
    };
    this.activeControls.forEach((item, i) => {
      if (item.search) return;
      const focused = this.focus === i;
      const text = this.text(item);
      const cell = (focused ? accent("❯ ") : "  ") + (focused ? inverse(text) : text);
      if (flow && visibleWidth(flow) + 1 + visibleWidth(cell) > width - 3) flush();
      const x = 2 + (flow ? visibleWidth(flow) + 1 : 0);
      this.hits.push({
        x,
        y: lines.length,
        width: visibleWidth(cell),
        part: item.choice ? (column) => item.optionAt(column - x - 2) : undefined,
        run: activate(i),
      });
      flow += (flow ? " " : "") + cell;
    });
    flush();
    const field = this.activeControls.findIndex((item) => item.search);
    if (field !== -1) {
      const item = this.activeControls[field];
      const value = this[item.search];
      const editing = this.editing === item.search;
      const hint = this.text(item);
      put(
        (editing ? accent("❯ ⌕ ") : "  " + muted("⌕ ")) +
          (value
            ? editing
              ? this.withCaret(value, width - 7)
              : value
            : editing
              ? this.placeholder(hint)
              : muted(hint)),
        activate(field),
      );
    }
    if (spacious && this.activeControls.length) put("");
    /** One field on each row when the rows are free, and the packed rows when they are not. */
    const putFields = (fields, packed, tall) => {
      const cell = ([name, value]) => `${bold(`${name}:`)} ${value}`;
      if (!tall) {
        for (const names of packed)
          put(names.map((name) => cell(fields.find(([n]) => n === name))).join(" · "));
        return;
      }
      const lead = Math.max(...fields.map(([name]) => name.length)) + 3;
      for (const [name, value] of fields)
        put(bold(`${name}:`) + " ".repeat(lead - name.length - 1) + value);
    };
    const pointer = " See Messages.";
    const noticeText =
      this.notice?.text.endsWith(pointer) && visibleWidth(this.notice.text) + 2 > width - 3
        ? this.notice.text.slice(0, -pointer.length)
        : this.notice?.text;
    const noticeRows = this.notice
      ? wrapTextWithAnsi(noticeText, width - 5).map((row, index) =>
          index ? `  ${row}` : `${this.notice.error ? "⊘" : "✓"} ${row}`,
        )
      : [""];
    const wraps = noticeRows.length > 1 ? 1 : 0;
    if (this.page === "plugin") {
      const p = this.detail.plugin;
      const fields = [
        ["Status", `${icon(p)} ${supportStatus(p)}`],
        ["Marketplace", p.market],
        // A plugin that is not installed has no scope yet: the install form asks for one.
        ...(p.installed ? [["Scope", p.scope + this.layerTag(p)]] : []),
        ["Version", p.version || "unknown"],
      ];
      const note = p.blocked
        ? p.reasons?.[0] || "Unavailable; see Info."
        : p.candidatePartial && !p.partial
          ? "Update introduces unsupported content; see Info."
          : !p.partial
            ? ""
            : p.installed
              ? "Installed without its unsupported content; see Info."
              : "Install shows what Partial will omit.";
      // The actions keep their rows. The text takes the rows that are left, and a cut shows.
      const body = wrapTextWithAnsi(p.description || "", width - 3).filter(Boolean);
      const summary = componentSummary(p);
      let room = height - lines.length - 4 - this.items().length - 1 - wraps;
      const least = (note ? 1 : 0) + (body.length ? 1 : 0) + (summary ? 1 : 0);
      const tall = room - least >= fields.length;
      putFields(
        fields,
        [
          ["Status", "Version"],
          ["Marketplace", ...(p.installed ? ["Scope"] : [])],
        ],
        tall,
      );
      room -= tall ? fields.length : 2;
      // Blank rows separate the fields, the text and the components where the rows are free.
      const gapAfterFields = tall && least > 0 && room > least;
      if (gapAfterFields) room--;
      const gapBeforeKinds = tall && summary && least > 1 && room > least;
      if (gapBeforeKinds) room--;
      const gapAfterNote = tall && note && body.length && room > least;
      if (gapAfterNote) room--;
      const text = [];
      if (note && room-- > 0) text.push(cut(note, width - 3), ...(gapAfterNote ? [""] : []));
      const kinds = summary && room > (body.length ? 1 : 0) ? [cut(summary, width - 3)] : [];
      room -= kinds.length;
      if (body.length > room && room > 0)
        text.push(...body.slice(0, room - 1), cut(body.slice(room - 1).join(" "), width - 3));
      else if (room > 0) text.push(...body);
      if (gapAfterFields) put("");
      for (const line of text) put(line);
      if (gapBeforeKinds && kinds.length) put("");
      for (const line of kinds) put(line);
      if (text.length + kinds.length || spacious) put("");
    }
    if (this.page === "market") {
      const m = this.detail.market;
      const installed = [...this.installations.values()]
        .filter((p) => p.market === m.name && p.scope === m.scope)
        .map((p) => p.name);
      const count = this.plugins.filter((p) => p.market === m.name).length;
      // The page names its installed plugins, as Claude Code's page does.
      const fields = [
        ["Source", m.source],
        ["Available", `${count} plugin${count === 1 ? "" : "s"}`],
        ["Installed", installed.join(", ") || "none"],
        ["Autoupdate", m.auto ? "on" : "off"],
      ];
      const tall = height - lines.length - 4 - this.items().length - 1 - wraps >= fields.length;
      putFields(fields, [["Source"], ["Available", "Installed", "Autoupdate"]], tall);
      if (tall || spacious) put("");
    }
    const readOnly = this.page === "document" || this.page === "removal";
    // One feedback row is always reserved, so a result never moves the list.
    // A confirmation keeps two more rows, for the blank row and the choices under its text.
    const footerRows = 4 + (this.page === "removal" ? 2 : 0);
    this.activeItems = this.items().flatMap((item) => {
      if (!item.readOnly || !(item.description || item.entries)) return [item];
      return [
        { label: this.text(item), readOnly: true, heading: true, run: () => {} },
        ...(item.entries
          ? pack(item.entries, width - 11)
          : wrapTextWithAnsi(item.description, width - 11)
        ).map((label) => ({ label: "  " + label, readOnly: true, run: () => {} })),
      ];
    });
    // Info appears only while Source is clipped. If it disappears, focus Browse.
    if (action?.startsWith(this.page + "-action:"))
      this.cursor = this.activeItems.findIndex((item) => item.id === action);
    this.returnAction = undefined;
    this.cursor = clamp(this.cursor, 0, Math.max(0, this.activeItems.length - 1));
    /** Two rows of description at most, and a cut shows. */
    const describe = (text) => {
      const rows = wrapTextWithAnsi(text, width - 11);
      return (rows.length > 2 ? [rows[0], cut(rows.slice(1).join(" "), width - 11)] : rows).map(
        (line) => "  " + muted(line),
      );
    };
    const rendered = this.activeItems.map((item) => {
      const indent = item.descriptionIndent ?? 2;
      return [
        ...(item.compact
          ? [cut(this.text(item).replace(/[\r\n]+/g, " "), width - 9)]
          : item.choice
            ? item.rows(width - 9)
            : wrapTextWithAnsi(this.text(item), width - 9)),
        ...(item.description
          ? item.compact
            ? [
                " ".repeat(indent) +
                  muted(cut(item.description.replace(/\s+/g, " "), width - 9 - indent)),
              ]
            : describe(item.description)
          : []),
      ];
    });
    // Rows of one height fill the list exactly; a spare row would hold only the scrollbar arrow.
    // On a narrow row the pointer to Messages goes first: the tab row shows the count anyway.
    // A result that does not fit takes one row of the list while it shows, so that its remedy
    // is not cut. A page gives that row from its facts, and keeps every action on screen.
    const noticeExtra =
      noticeRows.length > 1 &&
      height - lines.length - footerRows - 1 >= Math.min(4, this.items().length)
        ? 1
        : 0;
    this.infoWindow = null;
    if (
      this.page === "operation" &&
      this.detail.operation === "install" &&
      (this.detail.subject?.market || this.detail.subject?.length === 1)
    ) {
      const room =
        height -
        lines.length -
        footerRows -
        noticeExtra -
        rendered.reduce((sum, rows) => sum + rows.length, 0);
      if (room > 0) {
        const info = this.installInfo(width, room);
        for (const row of info) put("  " + row);
        if (room > info.length) put("");
      }
    }
    this.listTop = lines.length;
    const available = Math.max(1, height - lines.length - footerRows - noticeExtra);
    const unit = rendered[0]?.length ?? 1;
    const spare =
      unit > 1 && available >= unit && rendered.every((rows) => rows.length === unit)
        ? available % unit
        : 0;
    // The text of a confirmation takes only the rows it needs, so its choices follow it.
    this.listHeight =
      this.page === "removal" ? clamp(rendered.length, 1, available) : available - spare;
    const slack = this.page === "removal" ? available - this.listHeight : spare;
    const countAt = (start) => {
      let used = 0,
        count = 0;
      for (let i = start; i < rendered.length; i++) {
        if (count && used + rendered[i].length > this.listHeight) break;
        used += rendered[i].length;
        count++;
      }
      return count;
    };
    let tailHeight = 0;
    this.maxOffset = rendered.length;
    while (this.maxOffset > 0) {
      const next = rendered[this.maxOffset - 1].length;
      if (tailHeight && tailHeight + next > this.listHeight) break;
      tailHeight += next;
      this.maxOffset--;
    }
    this.offset = clamp(this.offset, 0, this.maxOffset);
    if (this.seekAction) {
      // A new page starts on its first action when that action is on the first screen.
      // After a search the cursor goes to the first row that the search found.
      const match =
        this.seekAction === "match" ? this.activeItems.findIndex((item) => item.match) : -1;
      const last = this.seekAction === "last";
      this.seekAction = false;
      const first = this.activeItems.findIndex((item) => !item.readOnly);
      if (last) this.cursor = this.activeItems.findLastIndex((item) => !item.readOnly);
      else if (match !== -1) this.cursor = match;
      else if (!readOnly && first > 0 && first < countAt(0)) this.cursor = first;
    }
    if (this.focus === -1) {
      if (this.cursor < this.offset) this.offset = this.cursor;
      while (this.offset < this.maxOffset && this.cursor >= this.offset + countAt(this.offset))
        this.offset++;
    }
    const shown = countAt(this.offset);
    if (!readOnly && this.focus === -1 && this.activeItems[this.cursor]?.readOnly) {
      // The cursor is on text. The nearest row on screen that does something takes it.
      const onScreen = (index) =>
        index >= this.offset && index < this.offset + shown && !this.activeItems[index].readOnly;
      for (let distance = 1; distance < shown; distance++) {
        const near = [this.cursor - distance, this.cursor + distance].find(onScreen);
        if (near !== undefined) {
          this.cursor = near;
          break;
        }
      }
    }
    this.capacity = Math.max(1, shown);
    const viewport = [];
    for (let index = this.offset; index < this.offset + shown; index++)
      rendered[index].forEach((text, sub) => viewport.push({ index, text, sub }));
    const trackSize = Math.max(1, this.listHeight - 2);
    const thumbSize = Math.max(
      1,
      Math.floor((trackSize * this.capacity) / Math.max(this.activeItems.length, 1)),
    );
    this.thumbTravel = trackSize - thumbSize;
    this.thumbStart =
      1 + Math.round(this.maxOffset ? (this.offset / this.maxOffset) * this.thumbTravel : 0);
    this.thumbSize = thumbSize;
    // The sentence of an empty page is its one instruction, so it wraps and is never cut.
    const emptyLines = this.activeItems.length ? [] : wrapTextWithAnsi(this.emptyText(), width - 9);
    for (let row = 0; row < this.listHeight; row++) {
      const entry = viewport[row];
      let line = "";
      if (entry) {
        const { index, text, sub } = entry;
        const item = this.activeItems[index];
        const selected =
          sub === 0 && !readOnly && !item.readOnly && this.focus === -1 && this.cursor === index;
        // A plugin row has its name in full weight and the rest dim, focused or not.
        const at = sub === 0 && item.emphasis ? text.indexOf(item.emphasis) : -1;
        // A matrix puts the cursor beside the focused cell.
        line =
          selected && item.focused
            ? "  " + item.focused(accent)
            : (selected ? accent("❯ ") : "  ") +
              (at !== -1
                ? text.slice(0, at) +
                  (selected ? accent(item.emphasis) : item.emphasis) +
                  muted(text.slice(at + item.emphasis.length))
                : item.mark && sub === 0
                  ? // The mark of a failure keeps its color, focused or not.
                    danger(text.slice(0, 1)) + (selected ? accent(text.slice(1)) : text.slice(1))
                  : selected
                    ? accent(text)
                    : item.heading
                      ? bold(text)
                      : item.dim
                        ? muted(text)
                        : text);
        // Every row of an item is one target for the pointer.
        if (!item.readOnly && (!item.choice || sub === 0 || text))
          this.hits.push({
            x: 2,
            y: lines.length,
            width: width - 6,
            part: (x) => {
              if (item.choice) return item.optionAt(x - 4, sub, width - 9);
              if (
                sub === 0 &&
                (item.select || item.toggle) &&
                /^\[[x ]\]/.test(this.text(item)) &&
                x >= 4 &&
                x < 7
              )
                return "box";
              return "row";
            },
            run: (part) => {
              // The list has the keyboard now, and the only marker (TUI-S42).
              this.editing = null;
              if (item.choice) {
                item.pick(part);
                this.cursor = index;
                this.focus = -1;
              } else if (part === "box") {
                // A click on the box changes it, on any page.
                (item.select ?? item.run)();
                this.cursor = index;
                this.focus = -1;
              } else if (this.page === "add" && index === 0) this.edit("source");
              else if (this.cursor === index && this.focus === -1) item.run();
              else {
                this.cursor = index;
                this.focus = -1;
              }
            },
          });
      } else if (!this.activeItems.length && row < emptyLines.length)
        line = muted("  " + emptyLines[row]);
      line += " ".repeat(Math.max(0, width - 6 - visibleWidth(line)));
      if (this.activeItems.length > this.capacity)
        line +=
          row === 0
            ? track("↑")
            : row === this.listHeight - 1
              ? track("↓")
              : row >= this.thumbStart && row < this.thumbStart + thumbSize
                ? "┃"
                : track("│");
      put(line);
    }
    if (this.page === "removal") {
      put("");
      if (this.removalPlan().error)
        put(muted("  Go back and choose the configuration that declares it."));
      else {
        const cancel = " Cancel ",
          confirm =
            this.detail.operation === "uninstall"
              ? " Uninstall "
              : this.detail.operation === "reset"
                ? " Reset "
                : this.detail.operation === "clear messages"
                  ? " Clear "
                  : " Remove ";
        const y = lines.length;
        // The words of the buttons start in the column of the text above them.
        put(
          " " +
            (this.confirmRemoval ? cancel : inverse(cancel)) +
            "  " +
            (this.confirmRemoval ? inverse(confirm) : confirm),
        );
        this.hits.push(
          { x: 3, y, width: cancel.length, run: () => this.back() },
          { x: cancel.length + 5, y, width: confirm.length, run: () => this.execute() },
        );
      }
    }
    for (let row = 0; row < slack; row++) put("");
    const paint = this.notice?.error ? danger : accent;
    for (const text of [
      ...noticeRows.slice(0, noticeExtra),
      noticeRows
        .slice(noticeExtra)
        .map((row, index) => (index ? row.trimStart() : row))
        .join(" "),
    ])
      put(text && paint(text));
    // A range belongs to a list of data, and to any page that does not fit. A form of six rows
    // that all show needs none.
    const total = this.activeItems.length;
    const data =
      (this.page === "root" && this.tab !== 3 && this.tab !== 5) ||
      ["market-plugins", "targets"].includes(this.page);
    const infoPage = this.infoWindow;
    const range = infoPage
      ? `Info ${infoPage.offset + 1}–${infoPage.offset + infoPage.size} of ${infoPage.total}`
      : total > shown || (data && total)
        ? `${this.offset + 1}–${this.offset + shown} of ${total}`
        : "";
    const reload = "Changes applied. Reload now ^R";
    if (this.reloadScopes.size)
      this.hits.push({
        x: 2 + (range ? range.length + 3 : 0),
        y: lines.length,
        width: reload.length,
        run: () => this.reload(),
      });
    put(muted(range) + (this.reloadScopes.size ? (range ? "   " : "") + accent(reload) : ""));
    for (const row of this.footer(width, readOnly, escapeAction)) put(muted(row));
    // The logo shows whole or not at all: only when every header row leaves it room.
    if (showLogo && lines.slice(0, 3).every((line) => visibleWidth(line) <= width - 9))
      for (let row = 0; row < 3; row++)
        lines[row] += " ".repeat(width - 9 - visibleWidth(lines[row])) + logo(this.logo[row]);
    return lines.slice(0, height);
  }
  scroll(step) {
    this.offset = clamp(this.offset + step, 0, this.maxOffset);
    this.cursor = clamp(
      this.cursor,
      this.offset,
      Math.min(this.activeItems.length - 1, this.offset + this.capacity - 1),
    );
  }
  /** Moves to the next action. Returns false when nothing lies that way. */
  move(step) {
    const items = this.activeItems;
    let next = this.cursor + step;
    while (items[next]?.readOnly) next += step;
    const visible = next >= this.offset && next < this.offset + this.capacity;
    if (items[next] && (visible || next === this.cursor + step)) {
      this.cursor = next;
      if (this.cursor < this.offset) this.offset = this.cursor;
      if (this.cursor >= this.offset + this.capacity) this.offset = this.cursor - this.capacity + 1;
      return true;
    }
    // Text lies between here and the next action, or ends the page: read it a row at a time.
    if (clamp(this.offset + step, 0, this.maxOffset) === this.offset) return false;
    this.scroll(step);
    return true;
  }
  mouse(data) {
    const m = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])$/.exec(data);
    if (!m) return false;
    const [, bs, xs, ys, end] = m,
      b = Number(bs),
      x = Number(xs) - 1,
      y = Number(ys) - 1;
    const hit = () => this.hits.find((h) => y === h.y && x >= h.x && x < h.x + h.width);
    if (end === "m") {
      const armed = this.armed;
      this.armed = null;
      if (this.drag) this.drag = null;
      // A release away from the target cancels, even without a drag report (TUI-S83).
      else if (armed && b === 0) {
        const target = hit();
        if (
          target &&
          target.y === armed.y &&
          target.x === armed.x &&
          target.part?.(x) === armed.part
        ) {
          const field = this.editing,
            caret = this.caret,
            value = this[field];
          target.run(armed.part);
          if (field !== this.editing || caret !== this.caret || value !== this[field]) {
            this.cutting = false;
            this.lastPaste = null;
          }
        }
      }
      return true;
    }
    if (b !== 35) this.armed = null;
    if (b === 64 || b === 65) {
      this.drag = null;
      if (this.infoWindow) this.scrollInfo(b === 64 ? -1 : 1);
      else this.scroll(b === 64 ? -1 : 1);
      return true;
    }
    if (this.drag && b === 32) {
      const fraction = (y - this.listTop - 1 - this.drag.grab) / Math.max(1, this.thumbTravel);
      this.offset = clamp(Math.round(fraction * this.maxOffset), 0, this.maxOffset);
      this.cursor = clamp(this.cursor, this.offset, this.offset + this.capacity - 1);
      return true;
    }
    if (b !== 0) return true;
    if (
      x === this.width - 4 &&
      y >= this.listTop &&
      y < this.listTop + this.listHeight &&
      this.maxOffset > 0
    ) {
      const relative = y - this.listTop;
      if (relative === 0) this.scroll(-1);
      else if (relative === this.listHeight - 1) this.scroll(1);
      else if (relative >= this.thumbStart && relative < this.thumbStart + this.thumbSize)
        this.drag = { grab: relative - this.thumbStart };
      else {
        this.offset = clamp(
          Math.round(((relative - 1) / Math.max(1, this.thumbTravel)) * this.maxOffset),
          0,
          this.maxOffset,
        );
        this.cursor = this.offset;
        // The thumb is under the pointer now, so a drag from here moves it.
        const start = 1 + Math.round((this.offset / this.maxOffset) * this.thumbTravel);
        this.drag = { grab: clamp(relative - start, 0, this.thumbSize - 1) };
      }
      return true;
    }
    // A press arms its target, and the release on it runs it. The scrollbar above acts on the press.
    const target = hit();
    if (target) this.armed = { x: target.x, y, part: target.part?.(x) };
    return true;
  }
  handleMouse(event) {
    if (this.tooSmall || event.type === "move" || event.type === "click") return { handled: true };
    if (event.button === "middle" || event.button === "right") return { handled: true };
    const button =
      event.type === "wheel" ? (event.wheelDelta < 0 ? 64 : 65) : event.type === "drag" ? 32 : 0;
    // A press starts an interaction and clears the last result. Its release completes it.
    if (event.type !== "release" && event.type !== "drag") this.settleNotice();
    this.mouse(
      `\x1b[<${button};${event.x + 1};${event.y + 1}${event.type === "release" ? "m" : "M"}`,
    );
    this.redraw();
    return { handled: true, capture: !!this.drag || !!this.armed, focus: true, render: true };
  }
  handleInput(data) {
    if (isKeyRelease(data)) return;
    if (this.tooSmall) {
      if (matchesKey(data, "escape") || matchesKey(data, "ctrl+c")) this.close();
      return;
    }
    if (/^\x1b\[[?\d;]*[cR]$/.test(data)) return;
    // A press starts an interaction and clears the last result. Its release completes it.
    const report = /^\x1b\[<(\d+);\d+;\d+([Mm])$/.exec(data);
    if (!report || (report[2] === "M" && !(Number(report[1]) & 32))) this.settleNotice();
    this.log("input", { input: data });
    if (this.mouse(data)) {
      this.redraw();
      return;
    }
    const consecutive = this.cutting;
    const pasted = this.lastPaste;
    this.lastPaste = null;
    this.cutting = false;
    this.armed = this.drag = null;
    if (matchesKey(data, "ctrl+c")) {
      this.close();
      return;
    }
    if (matchesKey(data, "escape")) {
      this.back();
      this.redraw();
      return;
    }
    if (matchesKey(data, "ctrl+r")) {
      // Reload is not a letter key, so a search can hold any letter.
      if (this.reloadScopes.size) this.reload();
      this.redraw();
      return;
    }
    const hot = this.activeControls?.find(
      (control) => control.key && matchesKey(data, control.key),
    );
    if (hot) {
      // A control key is not a character, so it also works from the search field.
      const id = this.cursorId(),
        page = this.page;
      hot.run();
      this.top();
      // A new scope keeps the cursor on its plugin while the plugin is still listed.
      this.keepRow(id, page);
      this.redraw();
      return;
    }
    if (this.editing) {
      const field = this.editing;
      const value = this[field];
      const search = field !== "source";
      const caret = clamp(this.caret, 0, value.length);
      const parts = graphemes.segment(value);
      const previous = parts.containing(caret - 1)?.index ?? 0;
      const current = parts.containing(caret);
      const next = current ? current.index + current.segment.length : value.length;
      const key = fieldKey(data, search);
      const cutBack = ["alt+backspace", "ctrl+backspace", "ctrl+alt+backspace"].includes(key);
      const cutNext = matchesKey(data, "alt+d");
      const altDelete = key === "alt+delete" || key === "ctrl+alt+delete";
      const cutEnd = matchesKey(data, "ctrl+k") || (!search && altDelete);
      if (matchesKey(data, "enter") && !search) this.addMarketplace();
      else if (matchesKey(data, "enter") || matchesKey(data, "down")) {
        // Enter and Down leave the field for the rows under it.
        this.editing = null;
        this.focus = -1;
        if (!search) this.cursor = 1;
        else this.seekAction = value ? "match" : true;
      } else if (matchesKey(data, "up")) {
        // Nothing above a text field takes the keyboard: the controls there have their own keys.
      } else if (
        search &&
        !value &&
        this.page === "root" &&
        (matchesKey(data, "left") ||
          matchesKey(data, "right") ||
          matchesKey(data, "tab") ||
          matchesKey(data, "shift+tab"))
      )
        // An empty field has no caret to move, so the arrows and Tab switch tabs, as in Claude Code.
        this.switchTab(
          this.tab + (matchesKey(data, "left") || matchesKey(data, "shift+tab") ? -1 : 1),
        );
      else if (key === "left" || matchesKey(data, "ctrl+b")) this.caret = previous;
      else if (key === "right" || matchesKey(data, "ctrl+f")) this.caret = next;
      else if (key === "home" || key === "alt+home" || matchesKey(data, "ctrl+a")) this.caret = 0;
      else if (key === "end" || key === "alt+end" || matchesKey(data, "ctrl+e"))
        this.caret = value.length;
      else if (
        ["ctrl+left", "alt+left", "ctrl+alt+left"].includes(key) ||
        matchesKey(data, "alt+b")
      )
        this.caret = wordEdge(parts, caret, false);
      else if (
        ["ctrl+right", "alt+right", "ctrl+alt+right"].includes(key) ||
        matchesKey(data, "alt+f")
      )
        this.caret = wordEdge(parts, caret, true);
      else if (!cutBack && (key === "backspace" || matchesKey(data, "backspace"))) {
        this[field] = value.slice(0, previous) + value.slice(caret);
        this.caret = previous;
      } else if (key === "delete" || key === "ctrl+delete" || (search && altDelete))
        this[field] = value.slice(0, caret) + value.slice(next);
      else if (
        matchesKey(data, "ctrl+w") ||
        matchesKey(data, "ctrl+u") ||
        cutEnd ||
        cutBack ||
        cutNext
      ) {
        const forward = cutEnd || cutNext;
        const start = forward
          ? caret
          : cutBack
            ? wordEdge(parts, caret, false)
            : matchesKey(data, "ctrl+w")
              ? value.slice(0, caret).replace(/\S*\s*$/, "").length
              : 0;
        const end = cutNext ? wordEdge(parts, caret, true) : cutEnd ? value.length : caret;
        const removed = value.slice(start, end);
        if (removed) {
          // Consecutive cuts share a buffer in reading order, including cuts in opposite directions.
          const kept = consecutive ? this.cuts.shift() : "";
          this.cuts.unshift(forward ? kept + removed : removed + kept);
          if (this.cuts.length > 10) this.cuts.pop();
          this.cutting = true;
          this[field] = value.slice(0, start) + value.slice(end);
          this.caret = start;
        }
      } else if (matchesKey(data, "ctrl+y") && this.cuts.length) {
        this.lastPaste = { at: caret, index: 0 };
        this.insert(this.cuts[0]);
      } else if (matchesKey(data, "alt+y") && pasted) {
        // A pasted character may have joined a neighbour. Replace only the original span.
        const { at, index } = pasted;
        const older = (index + 1) % this.cuts.length;
        this[field] = value.slice(0, at) + value.slice(at + this.cuts[index].length);
        this.caret = at;
        this.lastPaste = { at, index: older };
        this.insert(this.cuts[older]);
      } else {
        const text = this.printable(data);
        if (text) this.insert(text);
      }
      // An edit can join characters on either side of the caret into one grapheme.
      if (this.editing === field && this[field] !== value) {
        const joined = graphemes.segment(this[field]).containing(this.caret);
        if (joined && joined.index < this.caret) this.caret = joined.index + joined.segment.length;
      }
      if (search) {
        this.offset = 0;
        this.cursor = 0;
      }
      this.redraw();
      return;
    }
    const inControls = this.focus !== -1;
    const current = inControls
      ? this.activeControls?.[this.focus]
      : this.activeItems?.[this.cursor];
    const root = this.page === "root";
    const field = this.searchField();
    const tabStep = matchesKey(data, "tab") ? 1 : matchesKey(data, "shift+tab") ? -1 : 0;
    const runCurrent = () => current?.run();
    const character = decodePrintableKey(data) ?? data;
    if (
      this.page === "removal" &&
      (tabStep || matchesKey(data, "left") || matchesKey(data, "right"))
    ) {
      if (matchesKey(data, "left")) this.confirmRemoval = false;
      else if (matchesKey(data, "right")) this.confirmRemoval = true;
      else this.confirmRemoval = !this.confirmRemoval;
    } else if (tabStep) {
      // Tab switches tabs, as Left and Right do. A nested page keeps its place.
      if (root) this.switchTab(this.tab + tabStep);
    } else if (matchesKey(data, "up") || matchesKey(data, "down")) {
      const step = matchesKey(data, "up") ? -1 : 1;
      if (this.page === "document" || this.page === "removal") this.scroll(step);
      else if (!inControls && !this.move(step) && step < 0 && field) {
        // Above the list comes its search field.
        this.edit(field);
      }
    } else if (matchesKey(data, "left") || matchesKey(data, "right")) {
      const step = matchesKey(data, "left") ? -1 : 1;
      if (!inControls && current?.choice) current.shift(step);
      else if (root) this.switchTab(this.tab + step);
      // A nested page keeps its place: only a root page switches tabs.
    } else if (matchesKey(data, "pageUp") || matchesKey(data, "pageDown")) {
      const up = matchesKey(data, "pageUp");
      if (this.infoWindow) {
        this.scrollInfo(up ? -this.infoWindow.size : this.infoWindow.size);
        this.redraw();
        return;
      }
      const step = up ? -this.capacity : this.capacity;
      const target = clamp(this.cursor + step, 0, Math.max(0, this.activeItems.length - 1));
      const before = this.offset;
      this.scroll(step);
      // The cursor moves a page too, so each press moves it by the same count.
      if (this.offset !== before && !this.activeItems[target]?.readOnly)
        this.cursor = clamp(target, this.offset, this.offset + this.capacity - 1);
      if (this.offset === before) {
        // The list is at its end already, so the cursor goes to the last row, or the first.
        const actions = this.activeItems.map((item, index) => (item.readOnly ? -1 : index));
        const bound = up ? actions.find((i) => i !== -1) : actions.findLast((i) => i !== -1);
        if (bound !== undefined && bound >= this.offset && bound < this.offset + this.capacity)
          this.cursor = bound;
      }
    } else if (matchesKey(data, "home")) {
      this.cursor = 0;
      this.offset = 0;
    } else if (matchesKey(data, "end")) {
      this.cursor = Math.max(0, this.activeItems.length - 1);
      this.offset = this.maxOffset;
    } else if (matchesKey(data, "enter")) {
      if (this.page === "removal") {
        if (!this.confirmRemoval) this.back();
        else if (!this.removalPlan().error) this.execute();
      } else if (this.page !== "document") runCurrent();
    } else if (character === " ") {
      if (current?.select) current.select();
      else if (current?.toggle || current?.choice) runCurrent();
    } else if (character === "/") {
      // A new search starts empty. Up from the first row is the way back into the old one.
      if (field) {
        this[field] = "";
        this.top();
        this.edit(field);
      }
    } else if (character === "?") {
      if (this.page !== "help" && !this.stack.some((entry) => entry.page === "help"))
        this.go("help");
    } else if (
      character === "i" &&
      ((root && this.tab === 0) || this.page === "market-plugins") &&
      this.selection().length
    )
      this.installSelected();
    else {
      const text = this.printable(data);
      if (text && field) {
        // A character typed on a list starts a new search. It does not add to the last one.
        this[field] = "";
        this.top();
        this.edit(field);
        this.insert(text);
      }
    }
    // Every route back to Source enters the field before the next key arrives.
    if (this.page === "add" && this.cursor === 0 && !this.editing) this.edit("source");
    this.redraw();
  }
}

// Pi extension entry: the same render/input component can be tried inside Pi.
export default function registerPrototype(pi) {
  pi.registerCommand("browser-prototype", {
    description: "Try the fixture plugin browser",
    handler: async (args, ctx) => {
      await ctx.ui.custom(
        (tui, theme, _keys, done) => {
          const app = new BrowserPrototype(
            () => tui.requestRender(),
            () => {
              app.dispose();
              done();
            },
            () => ({ columns: tui.terminal.columns, rows: tui.terminal.rows }),
            args.trim() || "mixed",
            themePalette(theme),
          );
          return app;
        },
        { overlay: true, overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" } },
      );
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write("Run the plugin browser in an interactive terminal.\n");
    process.exit(1);
  }
  const terminal = new ProcessTerminal();
  let finished = false;
  let suspended = false;
  const restore = () => {
    terminal.write(`${ESC}?1000l${ESC}?1002l${ESC}?1006l${ESC}?25h${ESC}?1049l`);
    terminal.stop();
  };
  const app = new BrowserPrototype(
    () => {
      if (!finished && !suspended)
        terminal.write(
          `${ESC}H` +
            app
              .render()
              .map((line) => line + `${ESC}K`)
              .join("\r\n") +
            `${ESC}J`,
        );
    },
    () => {
      if (finished) return;
      finished = true;
      app.dispose();
      restore();
      process.exit(0);
    },
    () => ({ columns: terminal.columns, rows: terminal.rows }),
    process.argv[2],
  );
  process.once("SIGTERM", () => app.close());
  process.once("SIGINT", () => app.close());
  process.once("SIGHUP", () => app.close());
  // A failed render must still give the shell back its screen, cursor and mouse.
  process.once("uncaughtException", (error) => {
    finished = true;
    restore();
    process.stderr.write(`${error?.stack || error}\n`);
    process.exit(1);
  });
  // Only the standalone program owns job control. Pi manages its own terminal.
  const suspend = () => {
    if (suspended || finished) return;
    suspended = true;
    app.armed = app.drag = null;
    restore();
    // Once stdin is paused, the signal listener alone cannot keep Node alive
    // long enough to dispatch SIGCONT when the shell resumes the job.
    const keepAlive = setInterval(() => {}, 60_000);
    process.once("SIGCONT", () => {
      clearInterval(keepAlive);
      start();
    });
    process.kill(process.pid, "SIGSTOP");
  };
  const start = () => {
    suspended = false;
    terminal.start(
      (data) => {
        if (process.platform !== "win32" && !isKeyRelease(data) && matchesKey(data, "ctrl+z"))
          suspend();
        else app.handleInput(data);
      },
      () => app.redraw(),
    );
    terminal.write(`${ESC}?1049h${ESC}?25l${ESC}?1000h${ESC}?1002h${ESC}?1006h`);
    app.redraw();
  };
  if (process.platform !== "win32") process.on("SIGTSTP", suspend);
  start();
}
