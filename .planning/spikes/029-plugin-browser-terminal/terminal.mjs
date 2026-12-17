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
  matchesKey,
  decodePrintableKey,
  truncateToWidth,
  visibleWidth,
  wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

const ESC = "\x1b[";
const reset = `${ESC}0m`;
const cyan = (s) => `${ESC}38;5;117m${s}${reset}`;
const muted = (s) => `${ESC}38;5;245m${s}${reset}`;
const scrollbarTrack = (s) => `${ESC}38;2;168;168;168m${s}${reset}`;
const red = (s) => `${ESC}38;2;255;82;82m${s}${reset}`;
const inverse = (s) => `${ESC}7m${s}${reset}`;
const tabs = ["Browse", "Installed", "Marketplaces", "Changes", "Messages", "Settings"];
const official = "claude-plugins-official";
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
const currentChoice = (app) =>
  (app.focus === -1 ? app.activeItems?.[app.cursor] : app.activeControls?.[app.focus])?.choice;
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
  ) {
    this.redraw = redraw;
    this.close = close;
    this.size = size;
    this.capturesViewportInput = true;
    this.tab = 0;
    this.page = "root";
    this.stack = [];
    this.cursor = 0;
    this.offset = 0;
    this.focus = -1;
    this.queries = Object.fromEntries(tabs.map((t) => [t, ""]));
    this.marketQuery = "";
    this.scopes = Object.fromEntries(tabs.map((t) => [t, "all"]));
    this.markets = Array.from({ length: 31 }, (_, i) => ({
      name: i === 0 ? "community-tools" : `marketplace-${String(i).padStart(2, "0")}`,
      scope: i % 2 ? "user" : "project",
      source: `example/team-${i}`,
      auto: false,
    }));
    this.plugins = this.markets.map((m, i) => ({
      name:
        i === 0
          ? "review-kit"
          : i === 1
            ? "formatter"
            : i === 2
              ? "research-tools"
              : i === 3
                ? "language-tools"
                : `tool-${String(i).padStart(2, "0")}`,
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
            : `Skills and commands from ${m.name}.`,
      partial: i === 0,
      remote: i === 2,
      sourceType: i === 2 ? "git" : "path",
      blocked: i === 3,
      installed: i === 1,
      enabled: true,
      ...supportFixture(i),
    }));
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
    this.statusFilters = new Set();
    this.selected = new Set();
    this.messages = [];
    this.pending = ["project"];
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
    if (scenario === "messages") {
      this.tab = 4;
      this.messages = Array.from({ length: 105 }, (_, i) => ({
        id: i,
        text: `${i % 5 === 0 ? "Catalog refresh failed" : "Plugin operation completed"} ${i + 1}`,
        scope: i % 2 ? "user" : "project",
        error: i % 5 === 0,
        command: "/claude:plugin update",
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
      this.pending = [];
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
  notify(text, error = false, command = "", intent = null) {
    this.dismissNotice();
    this.notice = { text, error };
    this.messages.unshift({
      id: Date.now(),
      text,
      error,
      scope: this.target.scope || "all",
      command,
      intent,
      time: new Date().toISOString(),
    });
    this.log("operation", { text, error, command });
    this.timer = setTimeout(() => {
      this.notice = null;
      this.redraw();
    }, 10000);
    this.timer.unref?.();
    this.redraw();
  }
  go(page, extra = {}) {
    this.stack.push({
      page: this.page,
      cursor: this.cursor,
      offset: this.offset,
      focus: this.focus,
      extra: this.detail,
    });
    this.page = page;
    if (page === "removal") this.confirmRemoval = false;
    this.detail = extra;
    this.cursor = 0;
    this.offset = 0;
    this.focus = -1;
    this.editing = null;
  }
  back() {
    if (this.editing) {
      if (["query", "marketQuery"].includes(this.editing) && this[this.editing]) {
        this[this.editing] = "";
        this.cursor = 0;
        this.offset = 0;
      } else {
        this.editing = null;
        this.focus = -1;
      }
      return;
    }
    const previous = this.stack.pop();
    if (previous) {
      this.page = previous.page;
      this.cursor = previous.cursor;
      this.offset = previous.offset;
      this.focus = previous.focus;
      this.detail = previous.extra;
    } else this.close();
  }
  switchTab(index) {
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
  choice(label, object, key, values) {
    return {
      label: () =>
        `${label}: ${values.map(([value, name]) => `(${object[key] === value ? "x" : " "}) ${name}`).join("  ")}`,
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
      pick: (column) => {
        let start = visibleWidth(label) + 2;
        for (const [value, name] of values) {
          const length = visibleWidth(`( ) ${name}`);
          if (column >= start && column < start + length) {
            object[key] = value;
            return;
          }
          start += length + 2;
        }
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
  options(local = true) {
    return [
      this.choice("Scope", this.target, "scope", [
        ["project", "Project (this repository)"],
        ["user", "User (all projects)"],
      ]),
      ...(local
        ? [
            this.choice("Configuration", this.target, "local", [
              [false, "Base"],
              [true, "Local"],
            ]),
          ]
        : []),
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
    if (this.page !== "root" && this.page !== "filters") return [];
    if (this.page === "filters")
      return [
        {
          ...this.action(`⌕ ${this.marketQuery || "Search marketplaces…"}`, () => {
            this.editing = "marketQuery";
          }),
          search: true,
        },
      ];
    const result = [];
    if (this.tab < 3)
      result.push({
        ...this.action(
          `⌕ ${this.query || (this.tab === 2 ? "Search marketplaces…" : "Search plugins…")}`,
          () => {
            this.editing = "query";
          },
        ),
        search: true,
      });
    if (this.tab < 5)
      result.push(
        this.choice("Scope", this.scopes, tabs[this.tab], [
          ["all", "All"],
          ["project", "Project"],
          ["user", "User"],
        ]),
      );
    const button = (label, run) => result.push(this.action(label, run));
    if (this.tab === 0) {
      button("Filters", () => this.go("filters"));
      if (this.selected.size)
        button(`Install selected (${this.selected.size})`, () =>
          this.openOperation(
            "install",
            this.plugins.filter((p) => this.selected.has(this.pluginId(p))),
          ),
        );
    }
    if (this.tab === 1) button("Actions", () => this.go("bulk"));
    if (this.tab === 2) {
      button("Add marketplace", () => {
        this.source = "";
        this.target = { scope: "user", local: false };
        this.go("add");
      });
      button("Actions", () => this.go("market-bulk"));
    }
    if ((this.tab === 0 || this.tab === 2) && !this.markets.some((m) => m.name === official))
      button("Bootstrap", () => this.openOperation("bootstrap"));
    if (this.tab === 4 && this.messages.length)
      button("Clear messages", () => this.go("clear-messages"));
    return result;
  }
  openOperation(operation, subject, allScopes = false) {
    this.target = {
      scope: subject?.installed
        ? subject.scope
        : operation.startsWith("marketplace") && subject?.scope
          ? subject.scope
          : "user",
      local: false,
      partial: false,
      map: false,
      keep: false,
      prune: true,
      dry: false,
    };
    if (["fetch", "info --fetch"].includes(operation))
      this.target.scope =
        subject?.scope || this.plugins.find((p) => this.sourceAction(p))?.scope || "user";
    if (allScopes) this.target.scope = undefined;
    this.go("operation", { operation, subject, allScopes });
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
        ? [...this.installations.values()].map((p) => ({ ...p, installed: true }))
        : this.plugins.map((p) =>
            this.pluginView(p, this.scopes.Browse === "all" ? undefined : this.scopes.Browse),
          );
    const terms = tokenizeArgs(this.query).map((t) => t.value);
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
  rootItems() {
    if (this.tab <= 1)
      return this.filtered(this.pluginRows())
        .filter(
          (p) =>
            (this.tab !== 0 || this.selectedMarkets.has(p.market)) &&
            (this.tab !== 0 ||
              !this.statusFilters.size ||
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
        .map((p) => ({
          ...this.action(
            `${this.tab === 0 ? (p.installed || p.blocked ? "    " : `[${this.selected.has(this.pluginId(p)) ? "x" : " "}] `) : ""}${icon(p)} ${p.name}  @${p.market}  [${p.scope}]`,
            () => this.go("plugin", { plugin: p }),
            p.description,
          ),
          compact: true,
          emphasis: p.name,
          descriptionIndent: this.tab === 0 ? 6 : 2,
          select:
            this.tab === 0 && (p.installed || p.blocked)
              ? undefined
              : () => {
                  if (this.tab === 1) {
                    this.openOperation(p.enabled === false ? "enable" : "disable", p);
                    this.execute();
                  } else if (!p.installed && !p.blocked) {
                    const id = this.pluginId(p);
                    if (this.selected.has(id)) this.selected.delete(id);
                    else this.selected.add(id);
                  }
                },
        }));
    if (this.tab === 2)
      return this.filtered(this.markets)
        .filter((m) => m.name.includes(this.query))
        .map((m) => ({
          ...this.action(
            `● ${m.name} [${m.scope}]`,
            () => this.go("market", { market: m }),
            m.source,
          ),
          compact: true,
          descriptionIndent: 2,
        }));
    if (this.tab === 3)
      return [
        this.action("Pending", () =>
          this.go("document", {
            title: "Pending",
            paragraphs: this.pendingPlan(
              this.scopes.Changes === "all" ? undefined : this.scopes.Changes,
            ),
          }),
        ),
        ...(this.pending.length > 1 && this.scopes.Changes === "all"
          ? [
              this.action("Apply all pending changes", () =>
                this.openOperation("apply", undefined, true),
              ),
            ]
          : []),
        ...this.pending
          .filter((scope) => this.scopes.Changes === "all" || this.scopes.Changes === scope)
          .map((scope) =>
            this.action(
              `Apply ${scope} changes`,
              () => {
                this.target.scope = scope;
                this.applyScope(scope);
                this.notify(
                  `Applied ${scope} changes. Reload to activate.`,
                  false,
                  `/claude:plugin apply --scope ${scope}`,
                );
              },
              `${this.pendingPlan(scope).filter((line) => line.startsWith("  ")).length} pending change(s) · Pending shows the plan`,
            ),
          ),
        ...(this.reloadScopes.size
          ? [this.action("Reload now", () => this.reload(), "Activate applied changes in Pi")]
          : []),
      ];
    if (this.tab === 4)
      return this.filtered(this.messages).map((m) =>
        this.action(
          `${m.error ? "⊘" : "●"} ${m.text}  [${m.scope}]`,
          () => this.go("message", { message: m }),
          m.command,
        ),
      );
    return [
      this.action(
        "Autoapply",
        () => {
          this.target.scope = "user";
          this.target.local = false;
          this.go("autoapply");
        },
        "Choose scope and configuration layer",
      ),
      this.action("Import", () => this.openOperation("import")),
      this.action("Import · both scopes", () => this.openOperation("import", undefined, true)),
      this.action(
        "Reset · affected scopes",
        () => this.openOperation("reset", undefined, true),
        "Preview which scopes need recovery",
      ),
      this.action(
        "Reset · one scope",
        () => this.openOperation("reset"),
        "Remove generated state and rebuild the chosen scope",
      ),
      this.action(
        "Reload now",
        () => this.reload(),
        "Reload Pi even when no plugin changes are pending",
      ),
      this.action("Help", () => this.go("help")),
    ];
  }
  items() {
    const d = this.detail || {};
    if (this.page === "root") return this.rootItems();
    if (this.page === "document" || this.page === "removal") {
      const paragraphs = this.page === "removal" ? this.removalPlan().lines : d.paragraphs;
      return paragraphs.flatMap((text) =>
        wrapTextWithAnsi(text || " ", this.width - 8).map((label) => ({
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
              this.action("Reinstall", () => this.openOperation("reinstall", p)),
              this.action("Uninstall", () => this.openOperation("uninstall", p)),
              this.action("Install in another scope", () => {
                this.openOperation("install", p);
                this.target.scope = p.scope === "project" ? "user" : "project";
              }),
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
        this.action("Info", () =>
          this.go("document", {
            title: "Info",
            paragraphs: [
              `${icon(p)} ${this.pluginId(p)} [${p.scope}]`,
              `Version: ${p.version || "unknown"}`,
              `Status: ${supportStatus(p)}`,
              p.description || "No description provided.",
              ...supportInfo(p),
            ],
          }),
        ),
        this.action("Back to plugins", () => this.back()),
      ];
    }
    if (this.page === "market") {
      const m = d.market;
      return [
        this.action("Browse plugins", () => {
          this.selectedMarkets = new Set([m.name]);
          this.switchTab(0);
          this.query = "";
          this.scopes.Browse = "all";
          this.statusFilters.clear();
        }),
        this.action("Info", () =>
          this.go("document", {
            title: "Info",
            paragraphs: [
              `● ${m.name} [${m.scope}]`,
              `Source: ${m.source}`,
              `Autoupdate: ${m.auto ? "on" : "off"}`,
            ],
          }),
        ),
        ...[
          "marketplace update",
          "update",
          ...(this.plugins.some((p) => p.market === m.name && this.sourceAction(p))
            ? ["fetch"]
            : []),
          "reinstall",
          m.auto ? "marketplace noautoupdate" : "marketplace autoupdate",
          "marketplace remove",
        ].map((op) =>
          this.action(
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
    if (this.page === "filters")
      return [
        ...(!this.markets.every((m) => this.selectedMarkets.has(m.name))
          ? [
              this.action("Select all marketplaces", () => {
                this.selectedMarkets = new Set(this.markets.map((m) => m.name));
              }),
            ]
          : []),
        ...(this.selectedMarkets.size
          ? [this.action("Clear marketplace selection", () => this.selectedMarkets.clear())]
          : []),
        ...["installed", "available", "unavailable", "partial", "remote"].map((s) => ({
          label: () =>
            `[${this.statusFilters.has(s) ? "x" : " "}] ${s[0].toUpperCase() + s.slice(1)}`,
          run: () =>
            this.statusFilters.has(s) ? this.statusFilters.delete(s) : this.statusFilters.add(s),
          toggle: true,
        })),
        ...this.markets
          .filter((m) => m.name.includes(this.marketQuery))
          .map((m) => ({
            label: () =>
              `[${this.selectedMarkets.has(m.name) ? "x" : " "}] ● ${m.name} [${m.scope}]`,
            run: () =>
              this.selectedMarkets.has(m.name)
                ? this.selectedMarkets.delete(m.name)
                : this.selectedMarkets.add(m.name),
            toggle: true,
          })),
        this.action("Done", () => {
          this.back();
          this.offset = 0;
          this.cursor = 0;
        }),
      ];
    if (this.page === "operation") {
      const op = this.operation();
      const fixed = op === "bootstrap";
      const noSources = ["fetch", "info --fetch"].includes(op) && !this.sourceTargets().length;
      return [
        ...(fixed
          ? [
              this.reference(
                "Add the official marketplace in User scope",
                "Download the official catalog.",
              ),
            ]
          : d.allScopes
            ? [
                this.reference(
                  op === "reset"
                    ? `Affected scopes: ${this.resetScopes().join(", ")}`
                    : "Targets: Project and User",
                  op === "reset"
                    ? "Reset scopes that need recovery."
                    : "Apply to User and Project.",
                ),
                ...(["update", "reinstall"].includes(op) ? this.options().slice(1) : []),
              ]
            : this.options(
                ![
                  "fetch",
                  "info --fetch",
                  "prune",
                  "reset",
                  "import",
                  "apply",
                  "marketplace update",
                ].includes(op),
              )),
        ...(["install", "update"].includes(op)
          ? [
              this.toggle("Partial (omit unsupported components)", "partial"),
              this.toggle("Map model (Claude to Pi)", "map"),
            ]
          : []),
        ...(["uninstall", "reset"].includes(op) ? [this.toggle("Keep data", "keep")] : []),
        ...(op === "uninstall" ? [this.toggle("Prune unused dependencies", "prune")] : []),
        ...(op === "prune" ? [this.toggle("Dry run", "dry")] : []),
        ...(d.subject?.market && ["install", "update"].includes(op)
          ? [
              this.action("Info", () =>
                this.go("document", {
                  title: "Info",
                  paragraphs: [this.pluginId(d.subject), ...supportInfo(d.subject)],
                }),
              ),
            ]
          : []),
        ...(Array.isArray(d.subject)
          ? [this.action(`Selected plugins (${d.subject.length})`, () => this.go("targets", d))]
          : []),
        ...(noSources
          ? [{ ...this.action("No sources need fetching in this scope", () => {}), readOnly: true }]
          : [
              this.action(
                `${this.operationLabel(op)}${Array.isArray(d.subject) ? ` ${d.subject.length} plugin${d.subject.length === 1 ? "" : "s"}` : ""}`,
                () =>
                  ["uninstall", "marketplace remove", "reset"].includes(op)
                    ? this.go("removal", d)
                    : this.execute(),
              ),
            ]),
        this.action("Cancel", () => this.back()),
      ];
    }
    if (this.page === "targets")
      return d.subject.map((p) =>
        this.action(this.pluginId(p), () => this.go("plugin", { plugin: p }), p.description),
      );
    if (this.page === "add")
      return [
        this.action(
          `Source: ${this.source || "owner/repo, Git URL, catalog URL or local path"}`,
          () => {
            this.editing = "source";
          },
        ),
        ...this.options(),
        this.action("Add marketplace", () => {
          if (!this.source.trim()) {
            this.notify("Enter a marketplace source.", true);
            return;
          }
          this.detail = { operation: "marketplace add", subject: this.source };
          this.execute();
        }),
        this.action("Cancel", () => this.back()),
      ];
    if (this.page === "bulk")
      return [
        ...[
          "update",
          ...(this.plugins.some((p) => this.sourceAction(p)) ? ["fetch"] : []),
          "reinstall",
        ].flatMap((op) => [
          this.action(this.operationLabel(op) + " plugins · one scope", () =>
            this.openOperation(op),
          ),
          this.action(this.operationLabel(op) + " all plugins · both scopes", () =>
            this.openOperation(op, undefined, true),
          ),
        ]),
        this.action("Prune unused dependencies", () => this.openOperation("prune")),
      ];
    if (this.page === "market-bulk")
      return [
        this.action("Update marketplaces · one scope", () =>
          this.openOperation("marketplace update"),
        ),
        this.action("Update all marketplaces · both scopes", () =>
          this.openOperation("marketplace update", undefined, true),
        ),
        this.action("Autoupdate · all marketplaces", () => {
          this.target = { scope: "user", local: false };
          this.go("market-auto");
        }),
        this.action("Autoupdate · both scopes", () => {
          this.target = { scope: undefined, local: false };
          this.go("market-auto", { allScopes: true });
        }),
      ];
    if (this.page === "market-auto") {
      const markets = this.markets.filter(
        (m) => !this.target.scope || m.scope === this.target.scope,
      );
      const declarations = markets.flatMap((m) =>
        this.layers(m)
          .filter((layer) => !this.target.local || layer === "local")
          .map((layer) => ({ market: m, layer })),
      );
      const on = declarations.filter(({ market, layer }) =>
          this.layerValue(market, "auto", layer === "local"),
        ).length,
        off = declarations.length - on;
      return [
        ...(d.allScopes ? [this.reference("Targets: Project and User")] : this.options(false)),
        this.choice("Configurations", this.target, "local", [
          [false, "All"],
          [true, "Local only"],
        ]),
        ...[false, true].flatMap((enabled) => {
          const count = enabled ? on : off;
          return count
            ? [
                this.action(
                  `${enabled ? "Disable" : "Enable"} autoupdate (${count})`,
                  () => {
                    this.detail = {
                      operation: enabled ? "marketplace noautoupdate" : "marketplace autoupdate",
                    };
                    this.execute();
                  },
                  `${count} configuration${count === 1 ? "" : "s"} currently ${enabled ? "on" : "off"}; set matching declarations ${enabled ? "off" : "on"}.`,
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
        this.action("Back", () => this.back()),
      ];
    }
    if (this.page === "autoapply") {
      const key = `${this.target.scope}:${this.target.local}`;
      const selected = this.autoapply[key];
      const effective = this.autoapplyState();
      return [
        ...this.options(),
        this.action(
          `[${(selected ?? effective.value) ? "x" : " "}] Autoapply`,
          () => {
            this.autoapply[key] = !(selected ?? effective.value);
            this.notify(
              `Autoapply ${this.autoapply[key] ? "on" : "off"} for ${this.target.scope}.`,
              false,
              `/claude:plugin autoapply ${this.autoapply[key] ? "on" : "off"} --scope ${this.target.scope}${this.target.local ? " --local" : ""}`,
            );
          },
          selected === undefined
            ? `Not set here. Effective: ${effective.value ? "on" : "off"} (${effective.source}).`
            : `Set here: ${selected ? "on" : "off"}. Effective: ${effective.value ? "on" : "off"} (${effective.source}).`,
        ),
        this.action("Info", () =>
          this.go("document", {
            title: "Autoapply",
            paragraphs: [
              `Effective: ${effective.value ? "on" : "off"} (${effective.source})`,
              ...["project:true", "project:false", "user:true", "user:false"].map((k) => {
                const [scope, local] = k.split(":");
                return `[${scope}] ${local === "true" ? "Local" : "Base"}: ${this.autoapply[k] === undefined ? "not set" : this.autoapply[k] ? "on" : "off"}`;
              }),
              "Read command: /claude:plugin autoapply",
            ],
          }),
        ),
        this.action("Back", () => this.back()),
      ];
    }
    if (this.page === "message") {
      const m = d.message;
      return [
        ...[m.text, `Scope: [${m.scope}]`, m.command || ""]
          .flatMap((text) => wrapTextWithAnsi(text || " ", this.width - 8))
          .map((label) => ({ label, readOnly: true, run: () => {} })),
        ...(m.intent?.detail.subject?.market
          ? [
              this.action("Open plugin", () =>
                this.go("plugin", {
                  plugin: this.pluginView(m.intent.detail.subject, m.intent.target.scope),
                }),
              ),
            ]
          : []),
        ...(m.intent?.detail.subject?.name && !m.intent.detail.subject.market
          ? [
              this.action("Open marketplace", () =>
                this.go("market", { market: m.intent.detail.subject }),
              ),
            ]
          : []),
        ...(m.error && m.intent
          ? [
              this.action("Retry", () => {
                this.back();
                this.go("operation", m.intent.detail);
                this.target = { ...m.intent.target };
                this.execute();
              }),
            ]
          : []),
        this.action("Dismiss message", () => {
          this.messages = this.messages.filter((x) => x !== m);
          this.back();
        }),
      ];
    }
    if (this.page === "clear-messages")
      return [
        this.action("Clear all message history", () => {
          this.messages = [];
          this.back();
        }),
        this.action("Cancel", () => this.back()),
      ];
    if (this.page === "help")
      return [
        this.reference(
          "Navigation",
          "← → tabs · ↑ ↓ rows · Enter open · Escape back · Tab controls",
        ),
        this.reference(
          "Search and choices",
          "/ search · Space select/toggle · ← → change radio choice",
        ),
        this.reference(
          "Long lists",
          "Page Up/Down page · Home/End bounds · scrollbar arrows one row · drag thumb",
        ),
        this.reference(
          "Plugin states",
          "● installed · ○ available · ◍ disabled · ◌ remote · ◉ partially installed · ⊖ partially available · ⊘ unavailable",
        ),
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
        ].map((op) => this.action(op, () => this.go("command-help", { operation: op }))),
      ];
    if (this.page === "command-help")
      return [
        this.reference(
          `/claude:plugin ${d.operation}${this.signature(d.operation)}`,
          d.operation === "search"
            ? "Every term must match name, display name, description or marketplace; quotes group a phrase."
            : "Read views offer All, Project and User. Writes use an explicit scope or the command’s no-scope behavior.",
        ),
        ...completionFlagEntries(d.operation).map((flag) =>
          this.reference(
            flag.name,
            flag.name === "--limit"
              ? flag.description + " The browser provides pagination instead."
              : flag.description,
          ),
        ),
        ...(!["bootstrap", "browse", "reload", "help", "marketplace help"].includes(d.operation)
          ? [
              this.reference(
                "--scope user|project",
                "Read filters default to All. Configuration Base / Local is independent of scope.",
              ),
            ]
          : []),
        this.action("Back", () => this.back()),
      ];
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
  sourceTargets() {
    const subject = this.detail?.subject;
    return this.plugins.filter(
      (p) =>
        this.sourceAction(p) &&
        (!this.target.scope || p.scope === this.target.scope) &&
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
    const { operation, subject } = this.detail;
    if (subject && ["enable", "disable"].includes(operation)) {
      const record = this.installations.get(`${this.pluginId(subject)}:${this.target.scope}`);
      if (record)
        return this.layerValue(record, "enabled", this.target.local) ? "disable" : "enable";
    }
    if (subject && ["marketplace autoupdate", "marketplace noautoupdate"].includes(operation)) {
      const market = this.markets.find(
        (m) => m.name === subject.name && m.scope === this.target.scope,
      );
      if (market)
        return this.layerValue(market, "auto", this.target.local)
          ? "marketplace noautoupdate"
          : "marketplace autoupdate";
    }
    return operation;
  }
  pendingPlan(scope) {
    const scopes = (scope ? [scope] : ["project", "user"]).filter((s) => this.pending.includes(s));
    return scopes.length
      ? scopes.flatMap((s) => [
          `[${s}]`,
          ...[...this.declarations]
            .filter(([, p]) => p.scope === s)
            .flatMap(([id, p]) => {
              const record = this.installations.get(id);
              return !record
                ? [`  Install ${this.pluginId(p)}`]
                : record.enabled !== p.enabled
                  ? [`  ${p.enabled === false ? "Disable" : "Enable"} ${this.pluginId(p)}`]
                  : [];
            }),
          ...[...this.installations]
            .filter(([id, p]) => p.scope === s && !this.declarations.has(id))
            .map(([, p]) => `  Uninstall ${this.pluginId(p)}`),
        ])
      : ["No pending changes."];
  }
  applyScope(scope) {
    for (const [id, record] of this.installations)
      if (record.scope === scope) this.installations.delete(id);
    for (const [id, declaration] of this.declarations)
      if (declaration.scope === scope)
        this.installations.set(id, { ...structuredClone(declaration), installed: true });
    this.pending = this.pending.filter((s) => s !== scope);
    this.reloadScopes.add(scope);
  }
  resetScopes() {
    return this.target.scope
      ? [this.target.scope]
      : this.incompatibleScopes.size
        ? [...this.incompatibleScopes]
        : ["project", "user"];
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
          source: `[${scope}] ${local === "true" ? "Local" : "Base"}`,
        };
      }
    return { value: false, source: "default" };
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
    record[`${field}Layers`] ||= { [this.layers(record)[0]]: !!record[field] };
    record[`${field}Layers`][layer] = value;
    record.layers = [...new Set([...this.layers(record), layer])];
    record[field] = record[`${field}Layers`].local ?? record[`${field}Layers`].base;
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
    if (op === "reset")
      return {
        lines: [
          `Affected scopes: ${this.resetScopes().join(", ")}`,
          ...this.resetScopes().flatMap((scope) =>
            [...this.declarations.values()]
              .filter((p) => p.scope === scope)
              .map((p) => `  Rebuild ${this.pluginId(p)} [${scope}]`),
          ),
          "Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace declarations.",
          t.keep ? "Keep saved plugin data." : "Delete saved plugin data before rebuilding.",
          "Reload after recovery to activate the rebuilt artifacts.",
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
      lines.push(
        "Dependency installations still needed by remaining plugins are retained, along with the marketplace data they need.",
        "Plugins that lose a required dependency will be disabled on the next load.",
      );
    }
    if (error) lines.push(`⊘ ${error}`);
    if (removed.length)
      lines.push("Will uninstall:", ...removed.map((p) => `  ${this.pluginId(p)}`));
    if (retained.length)
      lines.push("Will retain:", ...retained.map((p) => `  ${this.pluginId(p)}`));
    lines.push("Reload after removal to update the active session.");
    return { lines, removed, retained, changed, market, error, layer, other };
  }
  commandFor(op, subject, t) {
    let command = `/claude:plugin ${op}`;
    if (typeof subject === "string") command += ` ${JSON.stringify(subject)}`;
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
  execute() {
    const { subject } = this.detail;
    const op = this.operation();
    const operationLabel = this.operationLabel(op);
    const t = this.target;
    const intent = { detail: { ...this.detail, operation: op }, target: { ...t } };
    const command = (Array.isArray(subject) ? subject : [subject])
      .map((s) => this.commandFor(op, s, t))
      .join("\n");
    const sourceOperation = ["fetch", "info --fetch"].includes(op);
    let targets = sourceOperation
      ? this.sourceTargets()
      : Array.isArray(subject)
        ? subject
        : subject?.market
          ? [subject]
          : this.plugins.filter((p) => !subject || p.market === subject.name);
    if (["update", "reinstall", "enable", "disable", "uninstall"].includes(op)) {
      const wanted = new Set(targets.map((p) => this.pluginId(p)));
      targets = [...this.installations.values()]
        .filter((p) => wanted.has(this.pluginId(p)) && (!t.scope || p.scope === t.scope))
        .map((p) => ({
          ...p,
          ...(op === "update"
            ? Array.isArray(subject)
              ? subject.find((s) => this.pluginId(s) === this.pluginId(p))
              : subject?.market
                ? subject
                : this.plugins.find((s) => this.pluginId(s) === this.pluginId(p))
            : {}),
          scope: p.scope,
          enabled: p.enabled,
          recordedPartial: p.partial,
          layers: this.layers(p),
          local: p.local,
          autoInstalled: p.autoInstalled,
          installed: true,
        }));
    }
    if (["install", "update", "fetch", "info --fetch"].includes(op)) {
      targets = targets.map((p) => {
        const inspected = { ...p, ...inspectFixture(p) };
        if (p.remote) {
          const catalog = this.plugins.find((c) => this.pluginId(c) === this.pluginId(p));
          if (catalog) Object.assign(catalog, inspected, { installed: catalog.installed });
          if (subject === p || (subject?.market && this.pluginId(subject) === this.pluginId(p)))
            Object.assign(subject, inspected);
        }
        return inspected;
      });
    }
    if (sourceOperation && !targets.length) {
      this.notify("No sources need fetching in this scope.", true, command);
      return;
    }
    if (this.failNext) {
      this.failNext = false;
      this.notify("Operation failed. Open Messages to inspect and retry.", true, command, intent);
      return;
    }
    if (
      ["install", "update"].includes(op) &&
      targets.some(
        (p) =>
          (op === "update" && p.updateAvailable ? (p.candidatePartial ?? p.partial) : p.partial) &&
          !(op === "update" && p.enabled === false && p.recordedPartial),
      ) &&
      !t.partial
    ) {
      this.notify(
        "Unsupported content or unset options require Partial consent. Open Info for the exact losses.",
        true,
        command,
      );
      return;
    }
    if (["install", "update"].includes(op) && targets.some((p) => p.blocked)) {
      this.notify(
        "An unavailable plugin cannot be installed. Open Info for details.",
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
      this.notify(`Plugin is not installed in ${t.scope} scope.`, true, command);
      return;
    }
    if (["uninstall", "marketplace remove"].includes(op)) {
      const plan = this.removalPlan();
      if (plan.error) {
        this.notify(plan.error, true, command);
        return;
      }
      for (const p of plan.changed) {
        p.layers = this.layers(p).filter((layer) => layer !== plan.layer);
        if (p.enabledLayers) {
          delete p.enabledLayers[plan.layer];
          p.enabled = p.enabledLayers.local ?? p.enabledLayers.base ?? true;
        }
      }
      for (const p of plan.changed)
        this.declarations.set(`${this.pluginId(p)}:${t.scope}`, structuredClone(p));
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
            plan.market.auto = plan.market.autoLayers[plan.other] ?? false;
          }
        } else this.markets = this.markets.filter((m) => m !== plan.market);
        if (!this.markets.some((m) => m.name === subject.name))
          this.selectedMarkets.delete(subject.name);
      }
      this.reloadScopes.add(t.scope);
      if (this.page === "removal") this.back();
    } else if (op === "bootstrap") {
      this.markets.push({
        name: official,
        scope: "user",
        source: "anthropics/claude-plugins-official",
        auto: false,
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
      const name = String(subject).split("/").filter(Boolean).at(-1);
      this.markets.push({
        name,
        scope: t.scope,
        source: subject,
        auto: false,
        local: t.local,
        layers: [t.local ? "local" : "base"],
      });
      this.selectedMarkets.add(name);
    } else if (op === "marketplace autoupdate" || op === "marketplace noautoupdate") {
      const markets = this.markets.filter(
        (m) => (!subject || m.name === subject.name) && (!t.scope || m.scope === t.scope),
      );
      if (!markets.length) {
        this.notify(`No matching marketplaces in ${t.scope} scope.`, true, command);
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
      for (const m of markets) {
        const layers = subject ? [layer] : this.layers(m).filter((l) => !t.local || l === "local");
        for (const l of layers)
          this.setLayerValue(m, "auto", l === "local", op === "marketplace autoupdate");
      }
    } else if (op === "import") {
      for (const scope of t.scope ? [t.scope] : ["project", "user"])
        if (!this.pending.includes(scope)) this.pending.push(scope);
    } else if (op === "apply") {
      for (const scope of t.scope ? [t.scope] : ["project", "user"]) this.applyScope(scope);
    } else if (op === "reset") {
      for (const scope of this.resetScopes()) {
        this.applyScope(scope);
        this.incompatibleScopes.delete(scope);
      }
      if (this.page === "removal") this.back();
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
        `${t.dry ? "Would prune" : "Pruned"} ${candidates.length} unused dependenc${candidates.length === 1 ? "y" : "ies"}${candidates.length ? ": " + candidates.map((p) => this.pluginId(p)).join(", ") : "."}`,
        false,
        command,
      );
      return;
    } else if (!op.startsWith("marketplace")) {
      for (const p of targets)
        for (const scope of t.scope ? [t.scope] : [p.scope]) {
          const id = `${this.pluginId(p)}:${scope}`,
            record = this.installations.get(id);
          if ((op === "enable" || op === "disable") && record) {
            this.setLayerValue(record, "enabled", t.local, op === "enable");
            this.declarations.set(id, structuredClone(record));
          } else if (op === "fetch" || op === "info --fetch") {
            const catalog = this.plugins.find((c) => this.pluginId(c) === this.pluginId(p));
            if (catalog) Object.assign(catalog, p, { installed: catalog.installed });
          } else if (op === "install" || record) {
            if (op === "reinstall" && record?.enabled === false) continue;
            this.installations.set(id, {
              ...p,
              installed: true,
              scope,
              local: t.local,
              layers: [
                ...new Set([...(record ? this.layers(record) : []), t.local ? "local" : "base"]),
              ],
              enabled: record?.enabled ?? true,
              ...(op === "update"
                ? {
                    partial: p.updateAvailable ? (p.candidatePartial ?? p.partial) : p.partial,
                    components: p.candidateComponents || p.components,
                    version: p.candidateVersion || p.version,
                    updateAvailable: false,
                    candidatePartial: false,
                  }
                : {}),
            });
            this.declarations.set(id, structuredClone(this.installations.get(id)));
          }
        }
      if (!["fetch", "info --fetch"].includes(op))
        for (const scope of t.scope ? [t.scope] : ["project", "user"]) this.reloadScopes.add(scope);
    }
    this.selected.clear();
    this.back();
    if (this.page === "plugin") {
      this.detail.plugin = this.pluginView(this.detail.plugin, t.scope);
    }
    if (
      ["marketplace remove", "marketplace autoupdate", "marketplace noautoupdate"].includes(op) &&
      this.page === "market"
    ) {
      const remaining = this.markets.find((m) => m.name === subject.name && m.scope === t.scope);
      if (remaining) this.detail.market = remaining;
      else this.switchTab(2);
    }
    this.notify(`${operationLabel}${t.dry ? " preview" : ""} completed.`, false, command);
  }
  reload() {
    this.reloadScopes.clear();
    this.log("reload", {});
    this.close();
  }
  header() {
    if (this.page === "root") return tabs[this.tab];
    if (this.page === "document") return this.detail.title;
    if (this.page === "removal")
      return `${this.operationLabel(this.detail.operation)} ${this.detail.subject?.name || this.target.scope || "affected scopes"}?`;
    if (this.page === "operation")
      return (
        this.operationLabel(this.operation()) +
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
        plugin: "Plugin details",
        market: "Marketplace details",
        add: "Add marketplace",
        bulk: "Plugin actions",
        "market-bulk": "Marketplace actions",
        "market-auto": "Autoupdate · all marketplaces",
        autoapply: "Autoapply",
        message: "Message",
        "clear-messages": "Clear messages",
        "command-help": "Command help",
        help: "Help",
      }[this.page] || this.page
    );
  }
  render(width = this.size().columns) {
    const height = this.size().rows;
    this.width = width;
    this.height = height;
    this.hits = [];
    if (width < 44 || height < 16)
      return [
        cyan("Plugin browser"),
        `Resize to at least 44 columns × 16 rows.`,
        `Current: ${width} × ${height}. Escape closes.`,
      ]
        .slice(0, height)
        .map((l) => truncateToWidth(l, width));
    const lines = [];
    const put = (text, run) => {
      if (run) this.hits.push({ x: 2, y: lines.length, width: width - 3, run });
      lines.push("  " + truncateToWidth(text, width - 3));
    };
    const spacious = height >= 24;
    put(muted("─".repeat(width - 13)));
    let tabLine = "\x1b[1mPlugins\x1b[22m  ";
    for (let i = 0; i < tabs.length; i++) {
      const n =
        i === 4 && this.messages.length
          ? `${tabs[i]} (${this.messages.length > 100 ? "100+" : this.messages.length})`
          : tabs[i];
      const text = ` ${n} `;
      if (visibleWidth(tabLine) + text.length > width - 3) {
        put(tabLine);
        tabLine = "";
      }
      this.hits.push({
        x: visibleWidth(tabLine) + 2,
        y: lines.length,
        width: text.length,
        run: () => this.switchTab(i),
      });
      tabLine += i === this.tab ? inverse(text) : text;
    }
    put(tabLine);
    while (lines.length < 3) put("");
    const searchEditing = ["query", "marketQuery"].includes(this.editing);
    const escapeAction = searchEditing
      ? this[this.editing]
        ? "clear"
        : "results"
      : this.editing
        ? "done"
        : this.page === "root"
          ? "close"
          : "back";
    if (this.page !== "root") put(cyan(this.header()));
    if (spacious) put("");
    this.activeControls = this.controls();
    for (let i = 0; i < this.activeControls.length; i++) {
      const item = this.activeControls[i];
      put(
        item.search
          ? this.editing || this.focus === i
            ? cyan(this.text(item))
            : muted(this.text(item))
          : (this.focus === i ? cyan("❯ ") : "  ") +
              (this.focus === i ? inverse(this.text(item)) : this.text(item)),
        (x) => {
          this.focus = i;
          if (item.choice) item.pick(x - 4);
          else item.run();
          this.cursor = 0;
          this.offset = 0;
        },
      );
      if (item.search && spacious) put("");
    }
    if (this.activeControls.length && spacious) put("");
    if (this.page === "plugin") {
      const p = this.detail.plugin;
      put(`${icon(p)} ${p.name}@${p.market} [${p.scope}]`);
      put(muted(`Status: ${supportStatus(p)} · Version: ${p.version || "unknown"}`));
      if (spacious && (p.partial || p.blocked || p.candidatePartial))
        put(
          muted(
            truncateToWidth(
              p.blocked
                ? p.reasons?.[0] || "Unavailable; see Info."
                : p.candidatePartial && !p.partial
                  ? "Update introduces unsupported content; see Info."
                  : "Some content cannot be used; see Info before continuing.",
              width - 3,
            ),
          ),
        );
      const description = wrapTextWithAnsi(p.description || "", width - 3);
      if (spacious) {
        if (description.length > 2)
          put(truncateToWidth((p.description || "").replace(/\s+/g, " "), width - 3));
        else for (const line of description) put(line);
        put("");
      }
    }
    if (this.page === "market") {
      const m = this.detail.market;
      const pluginCount = this.plugins.filter((p) => p.market === m.name).length;
      put(`● ${m.name} [${m.scope}]`);
      put(muted(`Source: ${m.source}`));
      put(
        muted(
          `${pluginCount} plugin${pluginCount === 1 ? "" : "s"} · ${[...this.installations.values()].filter((p) => p.market === m.name && p.scope === m.scope).length} installed · autoupdate ${m.auto ? "on" : "off"}`,
        ),
      );
      if (spacious) put("");
    }
    const readOnly = this.page === "document" || this.page === "removal";
    const footerRows =
      3 +
      (this.page === "removal" ? 1 : 0) +
      (this.notice ? 1 : 0) +
      (this.reloadScopes.size ? 1 : 0);
    this.listTop = lines.length;
    this.listHeight = Math.max(1, height - lines.length - footerRows);
    this.activeItems = this.items().flatMap((item) => {
      if (!item.readOnly || !item.description) return [item];
      return [this.text(item), item.description]
        .flatMap((text) => wrapTextWithAnsi(text || " ", width - 8))
        .map((label) => ({ label, readOnly: true, run: () => {} }));
    });
    this.cursor = clamp(this.cursor, 0, Math.max(0, this.activeItems.length - 1));
    const rendered = this.activeItems.map((item) => {
      const indent = item.descriptionIndent ?? 2;
      return [
        ...(item.compact
          ? [truncateToWidth(this.text(item).replace(/[\r\n]+/g, " "), width - 9)]
          : wrapTextWithAnsi(this.text(item), width - 8)),
        ...(item.description
          ? item.compact
            ? [
                " ".repeat(indent) +
                  muted(truncateToWidth(item.description.replace(/\s+/g, " "), width - 9 - indent)),
              ]
            : wrapTextWithAnsi(muted(item.description), width - 10)
                .slice(0, 2)
                .map((line) => "  " + line)
          : []),
      ];
    });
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
    if (this.focus === -1) {
      if (this.cursor < this.offset) this.offset = this.cursor;
      while (this.offset < this.maxOffset && this.cursor >= this.offset + countAt(this.offset))
        this.offset++;
    }
    const count = countAt(this.offset);
    this.capacity = Math.max(1, count);
    const viewport = [];
    for (let index = this.offset; index < this.offset + count; index++)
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
    for (let row = 0; row < this.listHeight; row++) {
      const entry = viewport[row];
      let line = "";
      if (entry) {
        const { index, text, sub } = entry;
        const item = this.activeItems[index];
        line =
          (sub === 0
            ? !readOnly && !item.readOnly && this.focus === -1 && this.cursor === index
              ? cyan("❯ ")
              : "  "
            : "  ") +
          (sub === 0 && !readOnly && !item.readOnly && this.focus === -1 && this.cursor === index
            ? item.emphasis && text.includes(item.emphasis)
              ? text.slice(0, text.indexOf(item.emphasis)) +
                cyan(item.emphasis) +
                muted(text.slice(text.indexOf(item.emphasis) + item.emphasis.length))
              : cyan(text)
            : text);
        if (!item.readOnly && (sub === 0 || (item.choice && text)))
          this.hits.push({
            x: 2,
            y: lines.length,
            width: width - 6,
            run: (x) => {
              if (item.choice) {
                const start = this.text(item).indexOf(text);
                item.pick(visibleWidth(this.text(item).slice(0, start)) + x - 4);
                this.cursor = index;
                this.focus = -1;
              } else if (item.select && /^\[[x ]\]/.test(this.text(item)) && x >= 4 && x < 7) {
                item.select();
                this.cursor = index;
                this.focus = -1;
              } else if (this.cursor === index && this.focus === -1) item.run();
              else {
                this.cursor = index;
                this.focus = -1;
              }
            },
          });
      } else if (!this.activeItems.length && row === 0) line = muted("  No matching items.");
      line += " ".repeat(Math.max(0, width - 6 - visibleWidth(line)));
      if (this.activeItems.length > this.capacity)
        line +=
          row === 0
            ? scrollbarTrack("↑")
            : row === this.listHeight - 1
              ? scrollbarTrack("↓")
              : row >= this.thumbStart && row < this.thumbStart + thumbSize
                ? "┃"
                : scrollbarTrack("│");
      put(line);
    }
    if (this.reloadScopes.size) put(cyan("Changes applied. Reload now [r]"), () => this.reload());
    if (this.notice)
      put((this.notice.error ? red : cyan)(`${this.notice.error ? "⊘" : "●"} ${this.notice.text}`));
    const total = this.activeItems.length;
    const range = total ? `${this.offset + 1}–${this.offset + count} of ${total}` : "0 items";
    put(
      muted(range) +
        `   ${this.offset > 0 ? "‹ Previous" : "          "}   ${this.offset < this.maxOffset ? "Next ›" : ""}`,
    );
    this.hits.push(
      {
        x: range.length + 5,
        y: lines.length - 1,
        width: 10,
        run: () => this.scroll(-this.capacity),
      },
      {
        x: range.length + 18,
        y: lines.length - 1,
        width: 6,
        run: () => this.scroll(this.capacity),
      },
    );
    if (this.page === "removal") {
      if (this.removalPlan().error) put("Esc back · change scope or configuration");
      else {
        const cancel = " Cancel ",
          confirm =
            this.detail.operation === "uninstall"
              ? " Uninstall "
              : this.detail.operation === "reset"
                ? " Reset "
                : " Remove ";
        const y = lines.length;
        put(
          (this.confirmRemoval ? cancel : inverse(cancel)) +
            "  " +
            (this.confirmRemoval ? inverse(confirm) : confirm),
        );
        this.hits.push(
          { x: 2, y, width: cancel.length, run: () => this.back() },
          { x: cancel.length + 4, y, width: confirm.length, run: () => this.execute() },
        );
      }
    }
    const help = this.editing
      ? searchEditing
        ? "Type to search · ↓ / Enter results"
        : "Type to edit · Backspace delete · Enter done"
      : currentChoice(this)
        ? "↑ ↓ navigate · ← → choose · Enter/Space next choice"
        : this.page === "filters"
          ? "↑ ↓ navigate · Space toggle · / search marketplaces"
          : this.page === "root" && this.tab === 0
            ? `↑ ↓ navigate · ${this.activeItems[this.cursor]?.select ? "Space select · " : ""}${this.selected.size ? "i install " + this.selected.size : "Enter details"} · / search`
            : this.page === "root" && this.tab === 1
              ? "↑ ↓ navigate · Space enable/disable · Enter details · / search"
              : this.page === "root" && this.tab === 2
                ? "↑ ↓ navigate · Enter details · / search"
                : "↑ ↓ navigate · Enter select · ← → tabs";
    const compactHelp = currentChoice(this)
      ? "↑↓ move · ←→ choose · Space change"
      : this.page === "filters"
        ? "↑↓ move · Space toggle · / search"
        : this.page === "root" && this.tab === 0
          ? `Enter open · ${this.activeItems[this.cursor]?.select ? "Space select · " : ""}/ search`
          : this.page === "root" && this.tab === 1
            ? "Enter open · Space toggle · / search"
            : this.page === "root" && this.tab === 2
              ? "↑↓ move · Enter open · / search"
              : this.activeItems[this.cursor]?.toggle
                ? "↑↓ move · Space toggle · Enter select"
                : "↑↓ move · Enter select";
    put(
      muted(
        readOnly || (this.focus === -1 && this.activeItems[this.cursor]?.readOnly)
          ? "↑↓ scroll · PgUp/PgDn page · Home/End"
          : this.editing
            ? help
            : width < 70
              ? compactHelp
              : help,
      ),
    );
    put(
      muted(
        this.page === "removal"
          ? "Tab/←→ choose · Enter select · Esc back"
          : this.page === "document"
            ? "Enter / Esc back to actions"
            : width < 70
              ? `${this.activeControls.length ? "Tab controls · " : ""}PgUp/Dn page · Esc ${escapeAction}`
              : `${this.activeControls.length ? "Tab controls · " : ""}PgUp/PgDn page · Esc ${escapeAction} · ? help`,
      ),
    );
    // Keep the logo in the header. A narrow tab menu may cover it; body content cannot.
    for (let row = 0; row < 3; row++) {
      const index = row,
        line = lines[index] || "",
        used = visibleWidth(line),
        start = width - 9;
      if (used <= start) lines[index] = line + " ".repeat(start - used) + red(this.logo[row]);
    }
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
  move(step) {
    if (this.activeItems[this.cursor]?.readOnly) {
      if (clamp(this.offset + step, 0, this.maxOffset) !== this.offset) {
        this.scroll(step);
        return;
      }
      let next = this.cursor + step;
      while (this.activeItems[next]?.readOnly) next += step;
      if (!this.activeItems[next]) return;
      this.cursor = next;
    } else {
      this.cursor = clamp(this.cursor + step, 0, Math.max(0, this.activeItems.length - 1));
    }
    if (this.cursor < this.offset) this.offset = this.cursor;
    if (this.cursor >= this.offset + this.capacity) this.offset = this.cursor - this.capacity + 1;
  }
  mouse(data) {
    const m = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])$/.exec(data);
    if (!m) return false;
    const [, bs, xs, ys, end] = m,
      b = Number(bs),
      x = Number(xs) - 1,
      y = Number(ys) - 1;
    if (end === "m") {
      this.drag = null;
      return true;
    }
    if (b === 64 || b === 65) {
      this.scroll(b === 64 ? -1 : 1);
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
      }
      return true;
    }
    const hit = this.hits.find((h) => y === h.y && x >= h.x && x < h.x + h.width);
    hit?.run(x);
    return true;
  }
  handleMouse(event) {
    if (event.type === "move" || event.type === "click") return { handled: true };
    const button =
      event.type === "wheel" ? (event.wheelDelta < 0 ? 64 : 65) : event.type === "drag" ? 32 : 0;
    this.dismissNotice();
    this.mouse(
      `\x1b[<${button};${event.x + 1};${event.y + 1}${event.type === "release" ? "m" : "M"}`,
    );
    this.redraw();
    return { handled: true, capture: !!this.drag, focus: true, render: true };
  }
  handleInput(data) {
    if (/^\x1b\[[?\d;]*[cR]$/.test(data)) return;
    this.dismissNotice();
    this.log("input", { input: data });
    if (this.mouse(data)) {
      this.redraw();
      return;
    }
    if (matchesKey(data, "ctrl+c")) {
      this.close();
      return;
    }
    if (matchesKey(data, "escape")) {
      this.back();
      this.redraw();
      return;
    }
    if (this.editing) {
      if (
        matchesKey(data, "enter") ||
        (["query", "marketQuery"].includes(this.editing) && matchesKey(data, "down"))
      ) {
        this.editing = null;
        this.focus = -1;
      } else if (matchesKey(data, "backspace"))
        this[this.editing] = this[this.editing].slice(0, -1);
      else {
        const pasted = data.replace(/^\x1b\[200~/, "").replace(/\x1b\[201~$/, "");
        const text =
          decodePrintableKey(data) ?? (!/[\x00-\x1f\x7f]/.test(pasted) ? pasted : undefined);
        if (text) this[this.editing] += text;
      }
      this.offset = 0;
      this.cursor = 0;
      this.redraw();
      return;
    }
    const current =
      this.focus === -1 ? this.activeItems?.[this.cursor] : this.activeControls?.[this.focus];
    if (
      this.page === "removal" &&
      ["tab", "shift+tab", "left", "right"].some((key) => matchesKey(data, key))
    ) {
      if (matchesKey(data, "left")) this.confirmRemoval = false;
      else if (matchesKey(data, "right")) this.confirmRemoval = true;
      else this.confirmRemoval = !this.confirmRemoval;
    } else if (matchesKey(data, "tab") || matchesKey(data, "shift+tab")) {
      const n = this.activeControls.length + 1;
      this.focus = ((this.focus + 1 + (matchesKey(data, "tab") ? 1 : -1) + n) % n) - 1;
    } else if (matchesKey(data, "up") || matchesKey(data, "down")) {
      const step = matchesKey(data, "up") ? -1 : 1;
      if (this.page === "document" || this.page === "removal") this.scroll(step);
      else if (this.focus === -1) this.move(step);
      else this.focus = clamp(this.focus + step, 0, this.activeControls.length - 1);
    } else if (matchesKey(data, "left") || matchesKey(data, "right")) {
      const step = matchesKey(data, "left") ? -1 : 1;
      if (current?.choice) {
        current.shift(step);
        if (this.focus !== -1) {
          this.cursor = 0;
          this.offset = 0;
        }
      } else this.switchTab(this.tab + step);
    } else if (matchesKey(data, "pageUp") || matchesKey(data, "pageDown"))
      this.scroll(matchesKey(data, "pageUp") ? -this.capacity : this.capacity);
    else if (matchesKey(data, "home")) {
      this.cursor = 0;
      this.offset = 0;
    } else if (matchesKey(data, "end")) {
      this.cursor = Math.max(0, this.activeItems.length - 1);
      this.offset = this.maxOffset;
    } else if (matchesKey(data, "enter")) {
      if (this.page === "removal") {
        if (!this.confirmRemoval) this.back();
        else if (!this.removalPlan().error) this.execute();
      } else if (this.page === "document") this.back();
      else current?.run();
    } else if (data === " ") {
      if (current?.select) current.select();
      else if (current?.toggle || current?.choice) current.run();
    } else if (data === "/") {
      if (this.page === "root" && this.tab < 3) this.editing = "query";
      else if (this.page === "filters") this.editing = "marketQuery";
      if (this.editing) this.focus = 0;
    } else if (data === "?") this.go("help");
    else if (data === "f" && this.page === "root" && this.tab === 0) this.go("filters");
    else if (data === "i" && this.page === "root" && this.tab === 0 && this.selected.size)
      this.openOperation(
        "install",
        this.plugins.filter((p) => this.selected.has(this.pluginId(p))),
      );
    else if (data === "r" && this.reloadScopes.size) this.reload();
    this.redraw();
  }
}

// Pi extension entry: the same render/input component can be tried inside Pi.
export default function registerPrototype(pi) {
  pi.registerCommand("browser-prototype", {
    description: "Try the fixture plugin browser",
    handler: async (_args, ctx) => {
      await ctx.ui.custom(
        (tui, _theme, _keys, done) => {
          const app = new BrowserPrototype(
            () => tui.requestRender(),
            () => {
              app.dispose();
              done();
            },
            () => ({ columns: tui.terminal.columns, rows: tui.terminal.rows }),
          );
          return app;
        },
        { overlay: true, overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" } },
      );
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const terminal = new ProcessTerminal();
  let finished = false;
  const app = new BrowserPrototype(
    () => {
      if (!finished)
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
      terminal.write(`${ESC}?1000l${ESC}?1002l${ESC}?1006l${ESC}?25h${ESC}?1049l`);
      terminal.stop();
      process.exit(0);
    },
    () => ({ columns: terminal.columns, rows: terminal.rows }),
    process.argv[2],
  );
  terminal.start(
    (data) => app.handleInput(data),
    () => app.redraw(),
  );
  terminal.write(`${ESC}?1049h${ESC}?25l${ESC}?1000h${ESC}?1002h${ESC}?1006h`);
  app.redraw();
  process.once("SIGTERM", () => app.close());
  process.once("SIGINT", () => app.close());
}
