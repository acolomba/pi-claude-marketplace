// edge/router.ts
//
// AP-3 dispatch + Usage emission.
//
// Direct Pi notify calls are replaced with notifyUsageError(ctx, message,
// usageBlock) from shared/notification-dispatch.ts. The fallow rule
// `architecture/notify-chokepoint` forbids direct notify on the Pi context
// outside of shared/notification-dispatch.ts.
//
// `topLevelUsage` builds the PRD-stable top-level usage for the host: it lists
// `reload` only where the host takes later commands (RELOADCMD-D1), and
// without it its bytes are the PRD string. `MARKETPLACE_USAGE` is built from
// one signature row per marketplace verb (USE-01). The same row also builds
// that verb's own usage line through `marketplaceUsage`, and the rows supply
// the marketplace spelling list in both help texts and the `MarketplaceVerb`
// type.
//
// `routeClaudePlugin` accepts `ls` for `list` and `config` for `configure`.
// `routeMarketplace` accepts `rm` and `ls` for `remove` and `list`.
//
// Router signature is pure-functional
// (`routeClaudePlugin(args, handlers, ctx, run)`) so handlers, ctx, and the
// notification run can be mocked without an `ExtensionAPI` instance.
// `register.ts` builds the `SubcommandHandlers` record from `EdgeDeps`, opens
// one notification run per command invocation (D-05, D-07), and passes both
// in. The router hands that run to whichever handler it dispatches.

import { notifyUsageError } from "../shared/notification-dispatch.ts";
import { acceptsLaterCommands } from "../shared/session-host.ts";

import { tokenizeArgs } from "./args.ts";
import { CONFIG_FLAG, holdsConfigFlag, isConfigFlag } from "./flag-catalog.ts";

import type { ExtensionCommandContext } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { SessionHost } from "../shared/session-host.ts";

/**
 * ISO-01: the scope a read-only handler reads while the scope roots are shared
 * or uncertain. The project scope is then the user scope or may be, so the
 * handler reads the user scope only.
 */
export interface ScopeReadView {
  readonly scope: "user";
}

/**
 * One subcommand handler: the argument text after the subcommand, the Pi
 * command context, the command's notification run, and, for a read-only
 * command while the scope roots are not two folders, the scope it reads.
 */
export type SubcommandHandler = (
  args: string,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  view?: ScopeReadView,
) => Promise<void>;

export interface SubcommandHandlers {
  bootstrap: SubcommandHandler;
  install: SubcommandHandler;
  uninstall: SubcommandHandler;
  prune: SubcommandHandler;
  update: SubcommandHandler;
  // FTCH-01: pi-only `fetch` verb (upstream `/plugin` has no fetch). Warms a
  // git-source plugin's clone/mirror cache without installing.
  fetch: SubcommandHandler;
  reinstall: SubcommandHandler;
  list: SubcommandHandler;
  // Named `pluginInfo` (NOT `info`) to disambiguate from
  // `marketplaceInfo`. The router dispatches `"info"` here.
  pluginInfo: SubcommandHandler;
  // SRCH-02 / D-PS-02: `/claude:plugin search`, a Pi-side addition with no
  // upstream subcommand.
  search: SubcommandHandler;
  // DIFF-01 SC #2 / D-53-01: `/claude:plugin pending` read-only diff command.
  pending: SubcommandHandler;
  // APL-01 / D-07: `/claude:plugin apply` makes the changes `pending` lists.
  // Named `pluginApply` (NOT `apply`): strong-mock reserves `apply`, `call`
  // and `bind` on every mock, so a `SubcommandHandlers` mock could not state
  // an `apply` member.
  pluginApply: SubcommandHandler;
  // D-NBC-01 / RST-01: `/claude:plugin reset` deletes what the extension
  // derived for a scope and rebuilds it from the scope's config. Named
  // `pluginReset` beside `pluginApply`, so the plugin-level handlers read alike.
  pluginReset: SubcommandHandler;
  // AAP-04: `/claude:plugin autoapply` shows or sets the autoapply setting.
  autoapply: SubcommandHandler;
  // D-54-01 / ENBL-01..04: enable/disable commands.
  enable: SubcommandHandler;
  disable: SubcommandHandler;
  // List options for all installed plugins or one plugin, or save values for one plugin.
  configure: SubcommandHandler;
  import: SubcommandHandler;
  marketplaceAdd: SubcommandHandler;
  marketplaceRemove: SubcommandHandler;
  marketplaceList: SubcommandHandler;
  marketplaceInfo: SubcommandHandler;
  marketplaceUpdate: SubcommandHandler;
  marketplaceAutoupdate: SubcommandHandler;
  marketplaceNoautoupdate: SubcommandHandler;
  // Interactive SelectList browser; non-TUI modes receive a refusal.
  browse: SubcommandHandler;
  errors: SubcommandHandler;
  // RELOADCMD-D1: Pi's reload where the host takes later commands.
  reload: SubcommandHandler;
  help: SubcommandHandler;
}

/**
 * All top-level subcommands accepted by routeClaudePlugin, including
 * aliases. Imported by the completion provider so both systems stay in sync.
 */
export const TOP_LEVEL_SUBCOMMANDS = [
  "bootstrap",
  "install",
  "uninstall",
  "prune",
  "update",
  "fetch",
  "reinstall",
  "list",
  "ls",
  "info",
  "search",
  "pending",
  "apply",
  "reset",
  "autoapply",
  "enable",
  "disable",
  "configure",
  "config",
  "import",
  "browse",
  "manage",
  "errors",
  "reload",
  "marketplace",
  "market",
  "help",
] as const;

/**
 * All subcommands accepted by routeMarketplace, including aliases.
 * Imported by the completion provider so both systems stay in sync.
 */
export const MARKETPLACE_SUBCOMMANDS = [
  "add",
  "remove",
  "rm",
  "list",
  "ls",
  "info",
  "update",
  "autoupdate",
  "noautoupdate",
  "help",
] as const;

interface MarketplaceVerbSignature {
  readonly alias?: string;
  readonly args: string;
}

const MARKETPLACE_VERB_SIGNATURES = {
  add: { args: "<source> [--scope user|project] [--local] [--sparse <paths...>]" },
  remove: { alias: "rm", args: "<name> [--scope user|project] [--local]" },
  list: { alias: "ls", args: "[--scope user|project]" },
  info: { args: "<name> [--scope user|project]" },
  update: { args: "[<name>] [--scope user|project]" },
  autoupdate: { args: "[<name>] [--scope user|project] [--local]" },
  noautoupdate: { args: "[<name>] [--scope user|project] [--local]" },
} as const satisfies Record<string, MarketplaceVerbSignature>;

export type MarketplaceVerb = keyof typeof MARKETPLACE_VERB_SIGNATURES;

const MARKETPLACE_VERB_ROWS = Object.entries<MarketplaceVerbSignature>(MARKETPLACE_VERB_SIGNATURES);

const MARKETPLACE_SPELLINGS = MARKETPLACE_VERB_ROWS.flatMap(([verb, { alias }]) =>
  alias === undefined ? [verb] : [verb, alias],
).join("|");

// RELOADCMD-D1: the top-level spellings and lines before `reload`, which a
// host that takes no later commands leaves out of its usage.
const SPELLINGS_BEFORE_RELOAD =
  "bootstrap|install|uninstall|prune|update|fetch|reinstall|list|ls|info|search|pending|apply|reset|autoapply|enable|disable|configure|config|import|browse|manage|errors";

const USAGE_LINES_BEFORE_RELOAD = [
  "  bootstrap                                          add anthropics/claude-plugins-official to user scope",
  "  install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project]",
  "  uninstall <plugin>@<marketplace> [--scope user|project] [--keep-data] [--local] [--prune]",
  "  prune [--scope user|project] [--dry-run]",
  "  update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]",
  "  fetch [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]",
  "  reinstall [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--keep-data]",
  "  list [<marketplace>] [--scope user|project]   (alias: ls)",
  "  info <plugin>@<marketplace> [--scope user|project]",
  "  search <term>... [--scope user|project]",
  "  pending [--scope user|project]",
  "  apply [--scope user|project]",
  "  reset [--scope user|project] [--keep-data]",
  "  autoapply [on|off|inherit] [--scope user|project] [--local]",
  "  enable <plugin>@<marketplace> [--scope user|project] [--local]",
  "  disable <plugin>@<marketplace> | --all [--scope user|project] [--local]",
  "  configure [<plugin>@<marketplace> [KEY=VALUE ...]]   (alias: config)",
  "  import [--scope user|project]",
  "  browse",
  "  manage",
  "  errors",
];

const RELOAD_USAGE_LINE =
  "  reload                                             activate pending plugin changes in the current session";

/** The top-level usage for `host`, with `reload` only where the host takes later commands (RELOADCMD-D1). */
export function topLevelUsage(host: SessionHost): string {
  const reload = acceptsLaterCommands(host);
  return [
    `Usage: /claude:plugin <${SPELLINGS_BEFORE_RELOAD}${reload ? "|reload" : ""}|marketplace|market|help> ...`,
    ...USAGE_LINES_BEFORE_RELOAD,
    ...(reload ? [RELOAD_USAGE_LINE] : []),
    `  marketplace <${MARKETPLACE_SPELLINGS}> ...   (alias: market)`,
    "  help [marketplace|search]",
  ].join("\n");
}

/** The usage line of one marketplace verb, built from its signature row. */
export function marketplaceUsage(verb: MarketplaceVerb): string {
  const { alias, args }: MarketplaceVerbSignature = MARKETPLACE_VERB_SIGNATURES[verb];
  const spelling = alias === undefined ? verb : `<${verb}|${alias}>`;
  return `Usage: /claude:plugin marketplace ${spelling} ${args}`;
}

// The alias notes share one column, three spaces past the longest line that
// carries one.
function marketplaceHelp(): string {
  const rows = MARKETPLACE_VERB_ROWS.map(([verb, { alias, args }]) => ({
    line: `  ${verb} ${args}`,
    alias,
  }));
  const aliasColumn =
    Math.max(...rows.filter((row) => row.alias !== undefined).map((row) => row.line.length)) + 3;
  return [
    `Usage: /claude:plugin marketplace <${MARKETPLACE_SPELLINGS}> ...`,
    ...rows.map(({ line, alias }) =>
      alias === undefined ? line : `${line.padEnd(aliasColumn)}(alias: ${alias})`,
    ),
  ].join("\n");
}

export const MARKETPLACE_USAGE = marketplaceHelp();

/**
 * Peel off the first whitespace-delimited token from `args`. Returns
 * `[head, rest]` where `rest` is the remainder with leading whitespace
 * stripped. If `args` has no non-whitespace content, returns `["", ""]`.
 */
function peelToken(args: string): [string, string] {
  const trimmed = args.trimStart();
  if (trimmed === "") {
    return ["", ""];
  }

  const match = /\s+/.exec(trimmed);
  if (match === null) {
    return [trimmed, ""];
  }

  return [trimmed.slice(0, match.index), trimmed.slice(match.index + match[0].length)];
}

/**
 * The canonical identity of every route the router selects. `plugin` and
 * `marketplace` name the usage errors of an unknown or missing subcommand.
 */
export type CommandId =
  | "plugin"
  | "plugin bootstrap"
  | "plugin install"
  | "plugin uninstall"
  | "plugin prune"
  | "plugin update"
  | "plugin fetch"
  | "plugin reinstall"
  | "plugin list"
  | "plugin info"
  | "plugin search"
  | "plugin pending"
  | "plugin apply"
  | "plugin reset"
  | "plugin autoapply"
  | "plugin enable"
  | "plugin disable"
  | "plugin configure"
  | "plugin import"
  | "plugin browse"
  | "plugin manage"
  | "plugin errors"
  | "plugin reload"
  | "plugin help"
  | "marketplace"
  | "marketplace add"
  | "marketplace remove"
  | "marketplace list"
  | "marketplace info"
  | "marketplace update"
  | "marketplace autoupdate"
  | "marketplace noautoupdate"
  | "marketplace help";

/** One canonical identity and the executable route selected from command text. */
export type SelectedCommandRoute =
  | { readonly commandId: CommandId; readonly handler: SubcommandHandler; readonly args: string }
  | { readonly commandId: CommandId; readonly message: string; readonly usage: string };

/** Executes a selected route, or selects command text for callers with a run. */
export async function routeClaudePlugin(
  args: string | SelectedCommandRoute,
  handlers: SubcommandHandlers,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  view?: ScopeReadView,
): Promise<void> {
  const route = typeof args === "string" ? selectClaudePluginRoute(args, handlers, ctx) : args;
  if ("handler" in route) {
    // ISO-01: a handler gets a view only from a command that has one.
    return view === undefined
      ? route.handler(route.args, ctx, run)
      : route.handler(route.args, ctx, run, view);
  }

  notifyUsageError(ctx, run, { message: route.message, usage: route.usage });
}

interface VerbRoute {
  readonly commandId: CommandId;
  readonly handler: keyof SubcommandHandlers;
}

// The top-level spellings whose identity and handler depend on the spelling
// alone. `marketplace` and `help` read the rest of the text, so they stay in
// `selectClaudePluginRoute`'s switch.
const TOP_LEVEL_VERB_ROUTES: ReadonlyMap<string, VerbRoute> = new Map([
  ["bootstrap", { commandId: "plugin bootstrap", handler: "bootstrap" }],
  ["install", { commandId: "plugin install", handler: "install" }],
  ["uninstall", { commandId: "plugin uninstall", handler: "uninstall" }],
  ["prune", { commandId: "plugin prune", handler: "prune" }],
  ["update", { commandId: "plugin update", handler: "update" }],
  ["fetch", { commandId: "plugin fetch", handler: "fetch" }],
  ["reinstall", { commandId: "plugin reinstall", handler: "reinstall" }],
  ["list", { commandId: "plugin list", handler: "list" }],
  ["ls", { commandId: "plugin list", handler: "list" }],
  ["info", { commandId: "plugin info", handler: "pluginInfo" }],
  ["search", { commandId: "plugin search", handler: "search" }],
  ["pending", { commandId: "plugin pending", handler: "pending" }],
  ["apply", { commandId: "plugin apply", handler: "pluginApply" }],
  ["reset", { commandId: "plugin reset", handler: "pluginReset" }],
  ["autoapply", { commandId: "plugin autoapply", handler: "autoapply" }],
  ["enable", { commandId: "plugin enable", handler: "enable" }],
  ["disable", { commandId: "plugin disable", handler: "disable" }],
  ["configure", { commandId: "plugin configure", handler: "configure" }],
  ["config", { commandId: "plugin configure", handler: "configure" }],
  ["import", { commandId: "plugin import", handler: "import" }],
  ["manage", { commandId: "plugin manage", handler: "browse" }],
  ["errors", { commandId: "plugin errors", handler: "errors" }],
  ["browse", { commandId: "plugin browse", handler: "browse" }],
  ["reload", { commandId: "plugin reload", handler: "reload" }],
]);

// The commands that read `--config` themselves. Both answer a wrong line with
// fixed sentences that repeat nothing of it (D-PO3-03, D-PO1-09).
const CONFIG_FLAG_READERS: ReadonlySet<string> = new Set(["install", "configure", "config"]);

/**
 * The line of the command `head` up to and with its first `--config`. A command
 * that takes the flag, and any line without it, gets the line as it is.
 *
 * What stands after the flag can be a secret (D-PO1-09), and many places build
 * a text from a line: the unknown flag errors, the values of `--scope` and
 * `--limit`, and the unknown subcommands. So the rest of the line goes before
 * any of them can read it, and a command that comes later is covered too. The
 * flag stays, and every such command refuses it, so no refused line runs.
 *
 * A quote can hide the flag behind other text of its argument, and that whole
 * argument goes. Only a term of `search` can hold such text.
 */
function upToConfigFlag(head: string, args: string): string {
  if (CONFIG_FLAG_READERS.has(head)) {
    return args;
  }

  const isRefused = head === "search" ? isConfigFlag : holdsConfigFlag;
  const flag = tokenizeArgs(args).find((token) => isRefused(token.value));
  return flag === undefined ? args : `${args.slice(0, flag.start)}${CONFIG_FLAG}`;
}

/**
 * Selects canonical identity and dispatch together. The handler gets the rest
 * of the line as typed, but a command that does not take `--config` gets
 * nothing that stands after that flag (D-PO3-03). Only the unknown-subcommand
 * arm reads `host`, for its usage (RELOADCMD-D1).
 */
export function selectClaudePluginRoute(
  args: string,
  handlers: SubcommandHandlers,
  host: SessionHost,
): SelectedCommandRoute {
  const [typedHead] = peelToken(args);
  const [head, rest] = peelToken(upToConfigFlag(typedHead, args));

  if (head === "") {
    // Bare `/claude:plugin` selects browse, including its mode admission.
    // `rest` is "" here (peelToken of empty input).
    return { commandId: "plugin browse", handler: handlers.browse, args: rest };
  }

  const verbRoute = TOP_LEVEL_VERB_ROUTES.get(head);
  if (verbRoute !== undefined) {
    return { commandId: verbRoute.commandId, handler: handlers[verbRoute.handler], args: rest };
  }

  switch (head) {
    case "marketplace":
    case "market":
      return selectMarketplaceRoute(rest, handlers);
    case "help":
      return {
        commandId: isMarketplaceHelpTopic(rest) ? "marketplace help" : "plugin help",
        handler: handlers.help,
        args: rest,
      };
    default:
      return {
        commandId: "plugin",
        message: `Unknown subcommand: "${head}".`,
        usage: topLevelUsage(host),
      };
  }
}

// The help handler tokenizes its topic, so the identity reads the same tokens:
// `help "marketplace"` is the marketplace topic too, and so is `help market`.
function isMarketplaceHelpTopic(args: string): boolean {
  const tokens = tokenizeArgs(args);
  const topic = tokens.length === 1 ? tokens[0]?.value : undefined;
  return topic === "marketplace" || topic === "market";
}

const MARKETPLACE_HELP_USAGE = "Usage: /claude:plugin marketplace help";

function selectMarketplaceRoute(args: string, handlers: SubcommandHandlers): SelectedCommandRoute {
  const [head, rest] = peelToken(args);

  if (head === "") {
    return {
      commandId: "marketplace",
      message: "marketplace requires a subcommand.",
      usage: MARKETPLACE_USAGE,
    };
  }

  switch (head) {
    case "add":
      return { commandId: "marketplace add", handler: handlers.marketplaceAdd, args: rest };
    case "remove":
    case "rm":
      return { commandId: "marketplace remove", handler: handlers.marketplaceRemove, args: rest };
    case "list":
    case "ls":
      return { commandId: "marketplace list", handler: handlers.marketplaceList, args: rest };
    case "info":
      return { commandId: "marketplace info", handler: handlers.marketplaceInfo, args: rest };
    case "update":
      return { commandId: "marketplace update", handler: handlers.marketplaceUpdate, args: rest };
    case "autoupdate":
      return {
        commandId: "marketplace autoupdate",
        handler: handlers.marketplaceAutoupdate,
        args: rest,
      };
    case "noautoupdate":
      return {
        commandId: "marketplace noautoupdate",
        handler: handlers.marketplaceNoautoupdate,
        args: rest,
      };
    case "help":
      // The topic is fixed by the spelling, so there is nothing left to
      // consume. Every sibling verb rejects what it cannot use; silently
      // discarding `rest` here would make this the one spelling where a
      // mistyped argument reads as success. MPA-03: a flag is named first, as
      // `help marketplace` and `bootstrap` name it.
      if (rest.trim() !== "") {
        const flag = tokenizeArgs(rest).find((token) => token.value.startsWith("--"));
        return {
          commandId: "marketplace help",
          message:
            flag === undefined
              ? "marketplace help takes no arguments."
              : `Unknown flag: "${flag.value}".`,
          usage: MARKETPLACE_HELP_USAGE,
        };
      }

      return { commandId: "marketplace help", handler: handlers.help, args: "marketplace" };
    default:
      return {
        commandId: "marketplace",
        message: `Unknown marketplace subcommand: "${head}".`,
        usage: MARKETPLACE_USAGE,
      };
  }
}
