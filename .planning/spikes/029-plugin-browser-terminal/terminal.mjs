/** Interactive design fixture. Run directly, or load as a Pi extension. */
import { pathToFileURL } from "node:url";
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
    }));
    this.installations = new Map(
      this.plugins
        .filter((p) => p.installed)
        .map((p) => [`${p.name}@${p.market}:${p.scope}`, { ...p }]),
    );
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
        this.go("add");
      });
      button("Actions", () => this.go("market-bulk"));
    }
    if ((this.tab === 0 || this.tab === 2) && !this.markets.some((m) => m.name === official))
      button("Add official marketplace", () => this.openOperation("bootstrap"));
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
      : [...this.installations.values()].find((r) => this.pluginId(r) === this.pluginId(p));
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
                p.partial ? "partial" : "",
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
          descriptionIndent: this.tab === 0 ? 6 : 2,
          select: () => {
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
        ...(this.pending.length > 1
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
                this.pending = this.pending.filter((s) => s !== scope);
                this.reloadScopes.add(scope);
                this.notify(
                  `Applied ${scope} changes. Reload to activate.`,
                  false,
                  `/claude:plugin apply --scope ${scope}`,
                );
              },
              "1 declared plugin awaiting application",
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
      this.action("Import Claude configuration", () => this.openOperation("import")),
      this.action("Import Claude configuration · both scopes", () =>
        this.openOperation("import", undefined, true),
      ),
      this.action(
        "Reset affected scopes",
        () => this.openOperation("reset", undefined, true),
        "Preview which scopes need recovery",
      ),
      this.action(
        "Reset scope",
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
        ...(!p.remote
          ? [this.action("Components and support", () => this.go("components", { plugin: p }))]
          : []),
        this.action("Read full details", () =>
          this.go("document", {
            title: "Plugin details",
            paragraphs: [
              `${icon(p)} ${this.pluginId(p)} [${p.scope}]`,
              `Version: ${p.version || "1.0.0"}`,
              `Status: ${p.installed ? (p.enabled === false ? "disabled" : p.partial ? "partially installed" : "installed") : p.remote ? "remote" : p.blocked ? "unavailable" : p.partial ? "partially available" : "available"}`,
              p.partial
                ? "⊖ LSP unsupported · skills and agents supported"
                : p.remote
                  ? "Fetch to inspect components."
                  : p.blocked
                    ? "Components unavailable."
                    : "Components supported",
              p.description || "No description provided.",
            ],
          }),
        ),
        this.action("Back to plugins", () => this.back()),
      ];
    }
    if (this.page === "components") {
      const p = d.plugin;
      return [
        this.action("Skills · supported", () => {}, "Review instructions and reusable prompts"),
        this.action("Agents · supported", () => {}, "Claude agents translated to Pi agents"),
        ...(p.partial
          ? [
              this.action(
                "⊖ LSP servers · unsupported",
                () => {},
                "Install supported components with the Partial option.",
              ),
            ]
          : []),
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
        this.action("Read full details", () =>
          this.go("document", {
            title: "Marketplace details",
            paragraphs: [
              `● ${m.name} [${m.scope}]`,
              `Source: ${m.source}`,
              `Automatic updates: ${m.auto ? "on" : "off"}`,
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
              "marketplace update": "Refresh catalog",
              update: "Update plugins",
              fetch: this.sourceLabel(this.plugins.filter((p) => p.market === m.name)),
              reinstall: "Reinstall plugins",
              "marketplace autoupdate": "Enable automatic updates",
              "marketplace noautoupdate": "Disable automatic updates",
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
              this.action(
                "Add the official marketplace in User scope",
                () => {},
                "Download the official catalog.",
              ),
            ]
          : d.allScopes
            ? [
                this.action(
                  op === "reset"
                    ? "Affected scopes: Project and User"
                    : "Targets: Project and User",
                  () => {},
                  op === "reset"
                    ? "No incompatible generations in this fixture; reset covers both."
                    : "One operation using the command’s no-scope behavior.",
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
              this.toggle("Allow unsupported components and collisions (Partial)", "partial"),
              this.toggle("Map Claude models to Pi models", "map"),
            ]
          : []),
        ...(["uninstall", "reset"].includes(op) ? [this.toggle("Keep plugin data", "keep")] : []),
        ...(op === "uninstall" ? [this.toggle("Prune unused dependencies", "prune")] : []),
        ...(op === "prune" ? [this.toggle("Preview only (dry run)", "dry")] : []),
        ...(Array.isArray(d.subject)
          ? [
              this.action(`Review selected plugins (${d.subject.length})`, () =>
                this.go("targets", d),
              ),
            ]
          : []),
        ...(noSources
          ? [{ ...this.action("No sources need fetching in this scope", () => {}), readOnly: true }]
          : [
              this.action(
                `${["uninstall", "marketplace remove"].includes(op) ? "Review " : op === "reset" ? "Confirm " : ""}${this.operationLabel(op)}${Array.isArray(d.subject) ? ` ${d.subject.length} plugin${d.subject.length === 1 ? "" : "s"}` : ""}`,
                () =>
                  ["uninstall", "marketplace remove"].includes(op)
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
          this.action(
            (op === "fetch" ? this.sourceLabel(this.plugins) : this.operationLabel(op)) +
              (op === "fetch" ? " · one scope" : " plugins in one scope"),
            () => this.openOperation(op),
          ),
          this.action(
            (op === "fetch" ? this.sourceLabel(this.plugins) : this.operationLabel(op)) +
              (op === "fetch" ? " · both scopes" : " all plugins · both scopes"),
            () => this.openOperation(op, undefined, true),
          ),
        ]),
        this.action("Prune unused dependencies", () => this.openOperation("prune")),
      ];
    if (this.page === "market-bulk")
      return [
        this.action("Refresh catalogs · all marketplaces", () =>
          this.openOperation("marketplace update"),
        ),
        this.action("Automatic updates · all marketplaces", () => {
          this.target = { scope: "user", local: false };
          this.go("market-auto");
        }),
      ];
    if (this.page === "market-auto") {
      const markets = this.markets.filter((m) => m.scope === this.target.scope);
      const on = markets.filter((m) => m.auto).length,
        off = markets.length - on;
      return [
        ...this.options(),
        ...[false, true].flatMap((enabled) => {
          const count = enabled ? on : off;
          return count
            ? [
                this.action(
                  `${enabled ? "Disable" : "Enable"} automatic updates (${count})`,
                  () => {
                    this.detail = {
                      operation: enabled ? "marketplace noautoupdate" : "marketplace autoupdate",
                    };
                    this.execute();
                  },
                  `${count} marketplace${count === 1 ? "" : "s"} currently ${enabled ? "on" : "off"}; set all ${enabled ? "off" : "on"}.`,
                ),
              ]
            : [];
        }),
        ...(!markets.length ? [this.action("No marketplaces in this scope", () => {})] : []),
        this.action("Back", () => this.back()),
      ];
    }
    if (this.page === "autoapply")
      return [
        ...this.options(),
        this.action(
          `[${this.autoapply[`${this.target.scope}:${this.target.local}`] ? "x" : " "}] Autoapply`,
          () => {
            const key = `${this.target.scope}:${this.target.local}`;
            this.autoapply[key] = !this.autoapply[key];
            this.notify(
              `Autoapply ${this.autoapply[key] ? "on" : "off"} for ${this.target.scope}.`,
              false,
              `/claude:plugin autoapply ${this.autoapply[key] ? "on" : "off"} --scope ${this.target.scope}${this.target.local ? " --local" : ""}`,
            );
          },
        ),
        this.action("Back", () => this.back()),
      ];
    if (this.page === "message") {
      const m = d.message;
      return [
        this.action(
          "Read full message",
          () =>
            this.go("document", {
              title: "Message",
              paragraphs: [m.text, `Scope: [${m.scope}]`, m.command || ""],
            }),
          m.text,
        ),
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
        this.action(
          "Navigation",
          () => {},
          "← → tabs · ↑ ↓ rows · Enter open · Escape back · Tab controls",
        ),
        this.action(
          "Search and choices",
          () => {},
          "/ search · Space select/toggle · ← → change radio choice",
        ),
        this.action(
          "Long lists",
          () => {},
          "Page Up/Down page · Home/End bounds · scrollbar arrows one row · drag thumb",
        ),
        this.action(
          "Plugin states",
          () => {},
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
        this.action(
          `/claude:plugin ${d.operation}${this.signature(d.operation)}`,
          () => {},
          d.operation === "search"
            ? "Every term must match name, display name, description or marketplace; quotes group a phrase."
            : "Read views offer All, Project and User. Writes use an explicit scope or the command’s no-scope behavior.",
        ),
        ...completionFlagEntries(d.operation).map((flag) =>
          this.action(
            flag.name,
            () => {},
            flag.name === "--limit"
              ? flag.description + " The browser provides pagination instead."
              : flag.description,
          ),
        ),
        ...(!["bootstrap", "reload"].includes(d.operation)
          ? [
              this.action(
                "--scope user|project",
                () => {},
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
    if (plugin.remote) return "Fetch and inspect";
    return plugin.sourceType === "git" && !plugin.pinned ? "Refresh source" : null;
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
  sourceLabel(plugins) {
    const missing = plugins.some((p) => p.remote);
    const warm = plugins.some((p) => !p.remote && this.sourceAction(p));
    return missing ? (warm ? "Fetch and refresh sources" : "Fetch sources") : "Refresh sources";
  }
  operationLabel(op) {
    return (
      {
        "info --fetch": "Fetch and inspect",
        fetch: this.sourceLabel(this.sourceTargets()),
        bootstrap: "Add official marketplace",
        "marketplace add": "Add marketplace",
        "marketplace remove": "Remove marketplace",
        "marketplace update": "Refresh catalogs",
        "marketplace autoupdate": "Enable automatic updates",
        "marketplace noautoupdate": "Disable automatic updates",
      }[op] || op[0].toUpperCase() + op.slice(1)
    );
  }
  operation() {
    const { operation, subject } = this.detail;
    if (subject && ["enable", "disable"].includes(operation)) {
      const record = this.installations.get(`${this.pluginId(subject)}:${this.target.scope}`);
      if (record) return record.enabled === false ? "enable" : "disable";
    }
    if (subject && ["marketplace autoupdate", "marketplace noautoupdate"].includes(operation)) {
      const market = this.markets.find(
        (m) => m.name === subject.name && m.scope === this.target.scope,
      );
      if (market) return market.auto ? "marketplace noautoupdate" : "marketplace autoupdate";
    }
    return operation;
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
    if (op === "marketplace remove" && !error)
      lines.push(
        "Dependency installations still needed by remaining plugins are retained, along with the marketplace data they need.",
        "Plugins that lose a required dependency will be disabled on the next load.",
      );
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
    const targets = sourceOperation
      ? this.sourceTargets()
      : Array.isArray(subject)
        ? subject
        : subject?.market
          ? [subject]
          : this.plugins.filter((p) => !subject || p.market === subject.name);
    if (sourceOperation && !targets.length) {
      this.notify("No sources need fetching in this scope.", true, command);
      return;
    }
    if (this.failNext) {
      this.failNext = false;
      this.notify("Operation failed. Open Messages to inspect and retry.", true, command, intent);
      return;
    }
    if (op === "install" && targets.some((p) => p.partial) && !t.partial) {
      this.notify(
        "This plugin has unsupported components. Select Partial to continue.",
        true,
        command,
      );
      return;
    }
    if (["install", "update"].includes(op) && targets.some((p) => p.blocked)) {
      this.notify(
        "An unavailable plugin cannot be installed. Review its support details.",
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
      for (const p of plan.changed)
        p.layers = this.layers(p).filter((layer) => layer !== plan.layer);
      for (const p of plan.removed) this.installations.delete(`${this.pluginId(p)}:${t.scope}`);
      if (plan.market) {
        if (this.layers(plan.market).includes(plan.other)) plan.market.layers = [plan.other];
        else this.markets = this.markets.filter((m) => m !== plan.market);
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
      this.markets.push({ name, scope: t.scope, source: subject, auto: false });
      this.selectedMarkets.add(name);
    } else if (op === "marketplace autoupdate" || op === "marketplace noautoupdate") {
      const markets = this.markets.filter(
        (m) => (!subject || m.name === subject.name) && m.scope === t.scope,
      );
      if (!markets.length) {
        this.notify(`No matching marketplaces in ${t.scope} scope.`, true, command);
        return;
      }
      markets.forEach((m) => (m.auto = op === "marketplace autoupdate"));
    } else if (op === "import") {
      for (const scope of t.scope ? [t.scope] : ["project", "user"])
        if (!this.pending.includes(scope)) this.pending.push(scope);
    } else if (op === "apply") {
      for (const scope of t.scope ? [t.scope] : ["project", "user"]) {
        this.pending = this.pending.filter((s) => s !== scope);
        this.reloadScopes.add(scope);
      }
    } else if (op === "reset") {
      for (const [key, p] of this.installations)
        if (!t.scope || p.scope === t.scope) this.installations.delete(key);
      for (const scope of t.scope ? [t.scope] : ["project", "user"]) this.reloadScopes.add(scope);
    } else if (op !== "prune" && !op.startsWith("marketplace")) {
      for (const p of targets)
        for (const scope of t.scope ? [t.scope] : ["project", "user"]) {
          const id = `${this.pluginId(p)}:${scope}`,
            record = this.installations.get(id);
          if ((op === "enable" || op === "disable") && record) record.enabled = op === "enable";
          else if (op === "fetch" || op === "info --fetch") {
            const catalog = this.plugins.find((c) => this.pluginId(c) === this.pluginId(p));
            if (catalog) catalog.remote = false;
          } else if (op === "install" || record)
            this.installations.set(id, {
              ...p,
              installed: true,
              scope,
              local: t.local,
              layers: [
                ...new Set([...(record ? this.layers(record) : []), t.local ? "local" : "base"]),
              ],
              enabled: true,
            });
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
      return `Review ${this.operationLabel(this.detail.operation).toLowerCase()}`;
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
        "market-auto": "Automatic updates · all marketplaces",
        autoapply: "Autoapply",
        message: "Message",
        components: "Components and support",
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
      put(
        muted(
          `Status: ${p.installed ? (p.enabled === false ? "disabled" : p.partial ? "partially installed" : "installed") : p.remote ? "remote" : p.blocked ? "unavailable" : p.partial ? "partially available" : "available"} · Version: ${p.version || "1.0.0"}`,
        ),
      );
      if (p.partial && spacious) put("⊖ LSP unsupported · skills and agents supported");
      const description = wrapTextWithAnsi(p.description || "", width - 3);
      if (spacious)
        for (const line of description.slice(0, description.length > 2 ? 1 : 2)) put(line);
      if (!spacious || description.length > 2)
        put(cyan("… Read full details"), () =>
          this.items()
            .find((item) => this.text(item) === "Read full details")
            .run(),
        );
    }
    if (this.page === "market") {
      const m = this.detail.market;
      put(`● ${m.name} [${m.scope}]`);
      put(muted(`Source: ${m.source}`));
      put(
        muted(
          `${this.plugins.filter((p) => p.market === m.name).length} plugins · ${[...this.installations.values()].filter((p) => p.market === m.name && p.scope === m.scope).length} installed · automatic updates ${m.auto ? "on" : "off"}`,
        ),
      );
    }
    const readOnly = this.page === "document" || this.page === "removal";
    const footerRows =
      3 +
      (this.page === "removal" ? 1 : 0) +
      (this.notice ? 1 : 0) +
      (this.reloadScopes.size ? 1 : 0);
    this.listTop = lines.length;
    this.listHeight = Math.max(1, height - lines.length - footerRows);
    this.activeItems = this.items();
    this.cursor = clamp(this.cursor, 0, Math.max(0, this.activeItems.length - 1));
    const rendered = this.activeItems.map((item) => {
      const indent = item.descriptionIndent ?? 2;
      return [
        ...(item.compact
          ? [truncateToWidth(this.text(item).replace(/[\r\n]+/g, " "), width - 8)]
          : wrapTextWithAnsi(this.text(item), width - 8)),
        ...(item.description
          ? item.compact
            ? [
                " ".repeat(indent) +
                  muted(truncateToWidth(item.description.replace(/\s+/g, " "), width - 8 - indent)),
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
            ? cyan(text)
            : text);
        if (sub === 0 || (item.choice && text))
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
          confirm = " Confirm removal ";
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
            ? `↑ ↓ navigate · Space select · ${this.selected.size ? "i install " + this.selected.size : "Enter details"} · / search`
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
          ? "Enter open · Space select · / search"
          : this.page === "root" && this.tab === 1
            ? "Enter open · Space toggle · / search"
            : this.page === "root" && this.tab === 2
              ? "↑↓ move · Enter open · / search"
              : this.activeItems[this.cursor]?.toggle
                ? "↑↓ move · Space toggle · Enter select"
                : "↑↓ move · Enter select";
    put(
      muted(
        readOnly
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
              ? `Tab controls · PgUp/Dn page · Esc ${escapeAction}`
              : `Tab controls · PgUp/PgDn page · Esc ${escapeAction} · ? help`,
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
    this.cursor = clamp(this.cursor + step, 0, Math.max(0, this.activeItems.length - 1));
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
