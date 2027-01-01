// edge/flag-catalog.ts
//
// Single source of truth for the PER-VERB CLI flags of `/claude:plugin`.
//
// Derived BY CONSTRUCTION from this catalog:
//   - the completion candidate list (provider.ts flagCompletions, via
//     `completionFlagEntries` + `isCatalogVerb`);
//   - the list/info/search handler parse sets (list.ts BOOLEAN_FLAGS, info.ts
//     and search.ts ACCEPTED_FLAGS, via `parseFlagNames`);
//   - the install/update long-flag gates (the `extractLocalFlag` pass-through
//     lists and the `parsePositionalsWithFlags` recognized set, via
//     `passThroughFlagNames`);
//   - the uninstall long-flag gate (the `extractLocalFlag` CONSUMING list, also
//     via `passThroughFlagNames`);
//   - the scope-target flag name consumed by `extractLocalFlag`
//     (`SCOPE_TARGET_FLAG`).
//
// Guarded BY TEST (test/architecture/flag-catalog-drift.test.ts): the
// reinstall/enable/disable/fetch/pending/apply/import/bootstrap handlers
// hard-reject unknown long flags inline rather than consuming the catalog, so
// the drift guard pins every verb's parse-set to the exact flags its handler
// accepts (and reconciles catalog vs emitted completions per verb).
//
// SCOPE: this catalog models ONLY the per-verb EXTRA flags. `--scope` is a
// global base flag consumed by the parseArgs tokenizer and hard-coded as the
// base entry in flagCompletions; it is deliberately EXCLUDED here (and from both
// sides of the drift guard). Bootstrap rejects it explicitly.
//
// Each entry carries two orthogonal visibility bits:
//   - parse:    the handler accepts the flag during argv parsing.
//   - complete: the completion offers the flag as a suggestion.
// Every entry currently sets both the same. The bits stay separate because a
// flag MAY legitimately be parse-only, not because one is today.

/**
 * A single per-verb flag: its long-flag name, its completion description, and
 * the parse/complete visibility bits. The description is REQUIRED so that a
 * completable entry without one cannot be constructed; `completionFlagEntries`
 * therefore needs no presence test.
 */
interface FlagEntry {
  readonly name: string;
  readonly description: string;
  readonly parse: boolean;
  readonly complete: boolean;
}

/**
 * Verb keys the catalog is indexed by. `ls` is the router alias for `list` and
 * maps to the `list` key at the call site (it is not a separate catalog entry).
 */
export type CatalogVerb =
  | "install"
  | "update"
  | "list"
  | "info"
  | "search"
  | "uninstall"
  | "prune"
  | "reinstall"
  | "fetch"
  | "enable"
  | "disable"
  | "configure"
  | "pending"
  | "apply"
  | "reset"
  | "autoapply"
  | "import"
  | "bootstrap"
  | "browse"
  | "manage"
  | "errors"
  | "reload"
  | "help"
  | "marketplace help"
  | "marketplace add"
  | "marketplace remove"
  | "marketplace info"
  | "marketplace list"
  | "marketplace update"
  | "marketplace autoupdate"
  | "marketplace noautoupdate";

/**
 * Verbs that accept no flag at all, not even the global `--scope`. `bootstrap`,
 * `browse`, `reload` (RELOADCMD-D1), and `marketplace help` reject every
 * argument; `help` takes one topic name and rejects every flag. `configure` has
 * no scope to choose, because there is one set of values (D-PO1-07). Suggesting
 * `--scope` for any of them would offer a token its handler answers with a
 * usage error.
 */
export const NO_FLAG_VERBS: ReadonlySet<CatalogVerb> = new Set([
  "bootstrap",
  "browse",
  "manage",
  "errors",
  "reload",
  "help",
  "configure",
  "marketplace help",
]);

// The write-target flag, shared by install/update/uninstall/reinstall/enable/
// disable. It selects the PHYSICAL config file within a scope: the local
// config `claude-plugins.local.json` instead of the base config
// `claude-plugins.json`, so a change can stay out of a git-tracked config. It
// is orthogonal to `--scope`, which selects the scope's state tree rather than
// the file inside it, and it is valid at both scopes.
//
// Completion offers it because every one of those six verbs documents
// `[--local]` in its `USAGE` string.
const WRITE_TARGET_FLAG_ENTRY: FlagEntry = {
  name: "--local",
  description:
    "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)",
  parse: true,
  complete: true,
};

// DATA-01 / D-02-02 / D-RG17-17: `--keep-data` opts out of the default data
// deletion of uninstall and reinstall. Nothing else about the command changes.
//
// WR-01: the name is EXPORTED (as `KEEP_DATA_FLAG` below) because each handler
// must map the consumed flag onto its `keepData` option field, and a
// hand-written literal at that mapping site fails OPEN -- a catalog rename would
// leave `consumedFlags.has("--keep-data")` false, so the command would delete
// the data the operator asked to keep while reporting success. Reading the name
// from here makes a rename a compile-time break at the mapping site instead.
const KEEP_DATA_FLAG_ENTRY: FlagEntry = {
  name: "--keep-data",
  description: "Preserve the plugin's persistent data directory",
  parse: true,
  complete: true,
};

// FLAG-01 / D-05-10: `--prune` also removes, after the named plugin, every
// dependency-installed record in the scope that no remaining installed plugin
// declares. A plugin the operator installed by name is never pruned.
//
// WR-01 applies here exactly as it does to `--keep-data`: the name is EXPORTED
// (as `PRUNE_FLAG` below) because the uninstall handler maps the consumed flag
// onto its `prune` option field, and a hand-written literal there fails OPEN --
// a catalog rename would leave `consumedFlags.has("--prune")` false, so the
// sweep the operator asked for would silently not run while the command
// reported success.
const PRUNE_FLAG_ENTRY: FlagEntry = {
  name: "--prune",
  description: "Also remove dependency-installed plugins no remaining plugin needs",
  parse: true,
  complete: true,
};

const DRY_RUN_FLAG_ENTRY: FlagEntry = {
  name: "--dry-run",
  description: "Preview dependency plugins that prune would remove",
  parse: true,
  complete: true,
};

// D-NBC-01 / RST-01: reset's `--keep-data` keeps the scope's plugin data. Its
// own entry carries reset's wording, because uninstall's entry speaks of one
// plugin. WR-01 applies as it does to uninstall's flag (`RESET_KEEP_DATA_FLAG`
// below).
const RESET_KEEP_DATA_FLAG_ENTRY: FlagEntry = {
  name: "--keep-data",
  description: "Keep the scope's plugin data; data/_shared is always kept",
  parse: true,
  complete: true,
};

// SRCH-10: the status filters of `list`, which `search` shares, so the two
// verbs accept, complete, and describe the same five flags.
const STATUS_FILTER_FLAG_ENTRIES: readonly FlagEntry[] = [
  // LIST-01 / D-67-01: the PL-1 filter family.
  { name: "--installed", description: "Show installed plugins", parse: true, complete: true },
  { name: "--available", description: "Show available plugins", parse: true, complete: true },
  {
    name: "--unavailable",
    description: "Show unavailable plugins",
    parse: true,
    complete: true,
  },
  {
    name: "--partial",
    description: "Show partially available plugins",
    parse: true,
    complete: true,
  },
  // RSTA-07 / D-80-07: `--remote` joins the filter family (the `(remote)` bucket).
  { name: "--remote", description: "Show remote plugins", parse: true, complete: true },
];

/** SRCH-09: the rows that a search shows when the user gives no `--limit`. */
export const DEFAULT_SEARCH_LIMIT = 20;

const LIMIT_FLAG_ENTRY: FlagEntry = {
  name: "--limit",
  description: `Show at most <n> matches (default: ${DEFAULT_SEARCH_LIMIT})`,
  parse: true,
  complete: true,
};

// D-PO3-03, D-PO3-07: `--config` takes one `KEY=VALUE` pair. The edge takes the
// flag and its pairs out of an install line before any other step reads it.
const CONFIG_FLAG_ENTRY: FlagEntry = {
  name: "--config",
  description: "Set an option of the plugin, KEY=VALUE",
  parse: true,
  complete: true,
};

// D-CPL4-01: the handlers accept the flag, so that a script that passes it still
// runs, and read nothing from it.
const MAP_MODEL_FLAG_ENTRY: FlagEntry = {
  name: "--map-model",
  description: "Accepted, but has no effect: an agent runs on the model of its file",
  parse: true,
  complete: true,
};

const CATALOG: Record<CatalogVerb, readonly FlagEntry[]> = {
  install: [
    MAP_MODEL_FLAG_ENTRY,
    // LIST-02 / D-67-02: `--partial` widens the install candidate set (available +
    // partially-available); FORCE-05 excludes unavailable.
    {
      name: "--partial",
      description: "Install over collisions and unsupported components (not unavailable)",
      parse: true,
      complete: true,
    },
    WRITE_TARGET_FLAG_ENTRY,
    {
      name: "--marketplace",
      description: "Add a marketplace source and install from it",
      parse: true,
      complete: true,
    },
    CONFIG_FLAG_ENTRY,
  ],
  update: [
    MAP_MODEL_FLAG_ENTRY,
    {
      name: "--partial",
      description: "Install over collisions and unsupported components (not unavailable)",
      parse: true,
      complete: true,
    },
    WRITE_TARGET_FLAG_ENTRY,
  ],
  list: [
    ...STATUS_FILTER_FLAG_ENTRIES,
    { name: "--enabled", description: "Show enabled plugins", parse: true, complete: true },
    { name: "--disabled", description: "Show disabled plugins", parse: true, complete: true },
    { name: "--json", description: "Return one JSON result", parse: true, complete: true },
    {
      name: "--data-size",
      description: "Measure saved data with --json",
      parse: true,
      complete: true,
    },
  ],
  info: [
    // FTCH-03: `info --fetch` warms the git-source clone cache, then resolves.
    {
      name: "--fetch",
      description: "Warm the plugin cache before showing info",
      parse: true,
      complete: true,
    },
  ],
  search: [...STATUS_FILTER_FLAG_ENTRIES, LIMIT_FLAG_ENTRY],
  uninstall: [KEEP_DATA_FLAG_ENTRY, PRUNE_FLAG_ENTRY, WRITE_TARGET_FLAG_ENTRY],
  prune: [DRY_RUN_FLAG_ENTRY],
  reinstall: [KEEP_DATA_FLAG_ENTRY, WRITE_TARGET_FLAG_ENTRY],
  fetch: [],
  enable: [WRITE_TARGET_FLAG_ENTRY],
  disable: [
    WRITE_TARGET_FLAG_ENTRY,
    { name: "--all", description: "Disable all enabled plugins", parse: true, complete: true },
  ],
  configure: [],
  pending: [],
  apply: [],
  reset: [RESET_KEEP_DATA_FLAG_ENTRY],
  // AAP-04: `--local` picks the local config to write, or lists only it.
  autoapply: [
    {
      name: "--local",
      description: "Set or show the local config (claude-plugins.local.json), not the base config",
      parse: true,
      complete: true,
    },
  ],
  import: [],
  bootstrap: [],
  // The three documentation/navigation verbs take no flags at all, not even
  // the global `--scope`: `browse` and `marketplace help` reject any argument,
  // and `help` reads whatever follows as a topic name. `reload` rejects every
  // argument too (RELOADCMD-D1). They are catalog members so the drift guard
  // sees them; `NO_FLAG_VERBS` is what keeps
  // `--scope` off their suggestions.
  browse: [],
  manage: [],
  errors: [],
  reload: [],
  help: [],
  "marketplace help": [],
  "marketplace add": [
    WRITE_TARGET_FLAG_ENTRY,
    {
      name: "--sparse",
      description: "Check out only the named git directories",
      parse: true,
      complete: true,
    },
  ],
  "marketplace remove": [WRITE_TARGET_FLAG_ENTRY],
  "marketplace info": [],
  "marketplace list": [],
  "marketplace update": [],
  "marketplace autoupdate": [WRITE_TARGET_FLAG_ENTRY],
  "marketplace noautoupdate": [WRITE_TARGET_FLAG_ENTRY],
};

/** Type guard narrowing a raw completion head to a catalog verb key. */
export function isCatalogVerb(value: string): value is CatalogVerb {
  return Object.hasOwn(CATALOG, value);
}

/**
 * The scope-target flag name (`--local`). The shared argv scanner
 * (edge/handlers/shared.ts `extractLocalFlag`) consumes this constant so the
 * catalog owns the name rather than a duplicated literal.
 */
export const SCOPE_TARGET_FLAG = WRITE_TARGET_FLAG_ENTRY.name;

/**
 * WR-01 / DATA-01: the data-preservation flag name (`--keep-data`). The
 * uninstall and reinstall handlers read this constant when mapping the scanner's
 * consumed flags onto the `keepData` option, so the catalog owns the name rather than a
 * duplicated literal whose desynchronization would silently delete data.
 */
export const KEEP_DATA_FLAG = KEEP_DATA_FLAG_ENTRY.name;

/**
 * WR-01 / FLAG-01 / D-05-10: the orphan-sweep flag name (`--prune`). The
 * uninstall handler reads this constant when mapping the scanner's consumed
 * flags onto the `prune` option, so the catalog owns the name rather than a
 * duplicated literal whose desynchronization would silently skip the sweep.
 */
export const PRUNE_FLAG = PRUNE_FLAG_ENTRY.name;

/**
 * WR-01 / D-NBC-01: the reset data-preservation flag name (`--keep-data`). The
 * reset handler reads this constant when mapping the scanner's consumed flags
 * onto the `keepData` option, so a catalog rename breaks the mapping site at
 * compile time instead of silently deleting the data the user asked to keep.
 */
export const RESET_KEEP_DATA_FLAG = RESET_KEEP_DATA_FLAG_ENTRY.name;

/**
 * WR-01 / SRCH-09: the search row-limit flag name (`--limit`). The search
 * handler maps the flag through this constant, so a catalog rename breaks the
 * mapping site at compile time.
 */
export const LIMIT_FLAG = LIMIT_FLAG_ENTRY.name;

/** D-PO3-03: the flag of install that takes one `KEY=VALUE` pair. */
export const CONFIG_FLAG = CONFIG_FLAG_ENTRY.name;

/**
 * Whether an argument is `--config` in one of the forms that a user types: the
 * flag alone, joined with its pair by `=`, or in one pair of quotes with it.
 */
export function isConfigFlag(argument: string): boolean {
  return argument === CONFIG_FLAG || /^--config[=\s]/.test(argument);
}

/**
 * Whether an argument is `--config`, or holds it as a word after white space, as
 * one quote around a reference, the flag, and its pair makes it (D-PO1-09). A
 * path or a URL with spaces is no such argument.
 */
export function holdsConfigFlag(argument: string): boolean {
  return isConfigFlag(argument) || /\s--config(?:[=\s]|$)/.test(argument);
}

/** The standalone prune preview flag name. */
export const DRY_RUN_FLAG = DRY_RUN_FLAG_ENTRY.name;

/**
 * Ordered completion entries (name + description) for a verb -- the entries
 * flagged `complete: true`, in catalog order. `flagCompletions` spreads these
 * after the global `--scope` base entry. Every entry carries a description
 * because `FlagEntry` requires one, so no presence test is needed here.
 */
export function completionFlagEntries(verb: CatalogVerb): { name: string; description: string }[] {
  return CATALOG[verb]
    .filter((f) => f.complete)
    .map((f) => ({ name: f.name, description: f.description }));
}

/**
 * The set of parse-accepted flag names for a verb -- the entries flagged
 * `parse: true`. The handlers and the drift guard reconcile against this set.
 */
export function parseFlagNames(verb: CatalogVerb): Set<string> {
  return new Set(CATALOG[verb].filter((f) => f.parse).map((f) => f.name));
}

/**
 * The parse-accepted long flags a handler passes through `extractLocalFlag`
 * for downstream consumption -- the verb's parse-set minus the scope-target
 * flag (which `extractLocalFlag` consumes itself) and minus `--config`, whose
 * pairs leave the line before that scan (D-PO3-03). The scanner that install
 * and update share would take it as a flag without a value.
 */
export function passThroughFlagNames(verb: CatalogVerb): readonly string[] {
  return CATALOG[verb]
    .filter(
      (f) =>
        f.parse &&
        f.name !== SCOPE_TARGET_FLAG &&
        f.name !== CONFIG_FLAG &&
        f.name !== "--marketplace",
    )
    .map((f) => f.name);
}
