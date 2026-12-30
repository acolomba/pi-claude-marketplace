// edge/completions/provider.ts
//
// `getArgumentCompletions(prefix, resolver, completionCache)` dispatcher -- the single entry
// point Pi calls per keystroke. Five branches implement PRD §6.7 TC-1..TC-6
// with status-aware refinements per D-03 corollary.
//
// Branches in priority order:
//
//   1. TC-1 -- tokens.length === 0 -> top-level keywords
//      (install / uninstall / update / reinstall / reload / list / ls /
//       marketplace / bootstrap / import). Pi asks for argument completions
//      only in its terminal, which takes later commands, so `reload` is
//      always offered (RELOADCMD-D1).
//   1a. D-PO3-07 -- `configure` or `config` -> the installed plugins that
//      declare options, then the option keys of the typed plugin as `KEY=`,
//      without the keys that stand on the line. `configure` takes no flag, and
//      a quoted value can hold the text of one, so this branch stands before
//      the flag branches.
//   1b. D-PO3-03 -- tokens[0] === "install" on a line that holds `--config` ->
//      the branches below, read without the pairs, and nothing where a pair or
//      an open quote stands. The typed text stays as it is, because it can hold
//      values.
//   2. TC-4 -- prevToken === "--scope" -> user / project.
//   2a. SCMD-02 -- prevToken === "--limit" for a verb that parses it -> [].
//   2b. TC-3 -- current.startsWith("-") -> --scope plus the verb's catalog
//      flags (`flagCompletions`).
//   3. TC-2 -- head === "marketplace" && tokens.length === 1 -> nested
//      marketplace subcommand keywords, including aliases (`rm`, `ls`).
//   4. TC-6 -- head in {install, uninstall, update, reinstall, fetch, info}
//      && tokens.length === 1 -> `<plugin>@<marketplace>` via
//      `getPluginRefCompletions`. The `info` mode unions every status
//      across both scopes; the orchestrator handles scope-mismatch via
//      the `{marketplace not added}` row.
//   5. TC-5 -- (head in {list, ls} && tokens.length === 1) ||
//             (head === "marketplace" && tokens.length === 2 && verb in
//              {remove, rm, info, update, autoupdate, noautoupdate}) ->
//      marketplace names union across both scopes. `info` is in the
//      verbs-with-name-arg set; `--scope` does not narrow the candidate
//      set (the orchestrator handles scope-mismatch).
//
// Returns `null` when no completion makes sense at the cursor position --
// Pi-tui contract; NOT `[]`.
//
// `resolver` is the LocationsResolver from data.ts; constructed by
// register.ts from persistence/ + domain/ surfaces and threaded through
// this dispatcher. Tests inject a hermetic mock resolver.

import { SCOPES } from "../../shared/types.ts";
import { tokenizeArgs } from "../args.ts";
import {
  completionFlagEntries,
  isCatalogVerb,
  CONFIG_FLAG,
  LIMIT_FLAG,
  parseFlagNames,
} from "../flag-catalog.ts";
import { quotesEncloseWholeValues, readInstallWords } from "../handlers/plugin/option-pairs.ts";
import { MARKETPLACE_SUBCOMMANDS, TOP_LEVEL_SUBCOMMANDS } from "../router.ts";

import {
  extractPositionals,
  extractScope,
  getMarketplaceCompletions,
  getMarketplaceNamesAcrossScopes,
  getOptionKeyCompletions,
  getPluginRefCompletions,
  splitCompletionInput,
} from "./data.ts";

import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { Scope } from "../../shared/types.ts";
import type { CatalogVerb } from "../flag-catalog.ts";
import type { LocationsResolver } from "./data.ts";
import type { AutocompleteItem } from "@earendil-works/pi-tui";

/**
 * Verbs (after `marketplace`) that take a marketplace-name positional.
 * `add` and `list` are excluded (`add` takes a source URL; `list` has
 * no positional). `rm` is the router alias for `remove`. `info` takes
 * a marketplace-name positional and surfaces the TC-5 union; `--scope`
 * does not narrow it.
 */
const MARKETPLACE_VERBS_WITH_NAME_ARG = new Set([
  "remove",
  "rm",
  "info",
  "update",
  "autoupdate",
  "noautoupdate",
]);

function topLevelCompletions(current: string): AutocompleteItem[] {
  return TOP_LEVEL_SUBCOMMANDS.filter((s) => s.startsWith(current)).map((label) => ({
    label,
    value: label + " ",
  }));
}

function scopeValueCompletions(current: string, headPrefix: string): AutocompleteItem[] {
  // Enumerate via the canonical `SCOPES` constant; the architecture drift
  // guard (scope-order-drift.test.ts) enforces import-and-reuse here.
  return SCOPES.filter((v) => v.startsWith(current)).map((v) => ({
    label: v,
    value: `${headPrefix}${v} `,
  }));
}

// Canonical command keys shared by flag and positional completion.
const CATALOG_ALIASES = new Map<string, CatalogVerb>([
  ["ls", "list"],
  ["config", "configure"],
  ["marketplace ls", "marketplace list"],
  ["marketplace rm", "marketplace remove"],
]);

function catalogVerbForPositionals(positionals: readonly string[]): CatalogVerb | null {
  const [head = "", subcommand = ""] = positionals;
  const command = head === "marketplace" ? `marketplace ${subcommand}` : head;
  const key = CATALOG_ALIASES.get(command) ?? command;
  return isCatalogVerb(key) ? key : null;
}

/**
 * Verbs that accept no flag at all, not even the global `--scope`. `bootstrap`,
 * `browse`, `reload` (RELOADCMD-D1), and `marketplace help` reject every
 * argument; `help` takes one topic name and rejects every flag. `configure` has
 * no scope to choose, because there is one set of values (D-PO1-07). Suggesting
 * `--scope` for any of them would offer a token its handler answers with a
 * usage error.
 */
const NO_FLAG_VERBS: ReadonlySet<CatalogVerb> = new Set([
  "bootstrap",
  "browse",
  "reload",
  "help",
  "configure",
  "marketplace help",
]);

function flagCompletions(
  current: string,
  positionals: readonly string[],
  headPrefix: string,
): AutocompleteItem[] {
  const verb = catalogVerbForPositionals(positionals);
  if (verb !== null && NO_FLAG_VERBS.has(verb)) {
    return [];
  }

  // The no-flag verbs reject scope; all other commands use the global base flag.
  const flags: { name: string; description: string }[] = [
    { name: "--scope", description: "Scope: user or project" },
  ];

  if (verb !== null) {
    flags.push(...(completionFlagEntries(verb) as { name: string; description: string }[]));
  }

  return flags
    .filter((f) => f.name.startsWith(current))
    .map((f) => ({
      label: f.name,
      value: `${headPrefix}${f.name} `,
      description: f.description,
    }));
}

function marketplaceSubcommandCompletions(current: string, headPrefix: string): AutocompleteItem[] {
  return MARKETPLACE_SUBCOMMANDS.filter((s) => s.startsWith(current)).map((label) => ({
    label,
    value: `${headPrefix}${label} `,
  }));
}

function isTopLevelSubcommand(token: string): token is (typeof TOP_LEVEL_SUBCOMMANDS)[number] {
  return TOP_LEVEL_SUBCOMMANDS.includes(token as (typeof TOP_LEVEL_SUBCOMMANDS)[number]);
}

function isMarketplaceSubcommand(token: string): token is (typeof MARKETPLACE_SUBCOMMANDS)[number] {
  return MARKETPLACE_SUBCOMMANDS.includes(token as (typeof MARKETPLACE_SUBCOMMANDS)[number]);
}

function promoteExactSubcommandToken(parts: { tokens: string[]; current: string }): {
  tokens: string[];
  current: string;
} {
  const { tokens, current } = parts;
  if (tokens.length === 0 && isTopLevelSubcommand(current)) {
    return { tokens: [current], current: "" };
  }

  if (tokens.length === 1 && tokens[0] === "marketplace" && isMarketplaceSubcommand(current)) {
    return { tokens: [tokens[0], current], current: "" };
  }

  return parts;
}

/**
 * D-PL5-11: the router reads a leading `market` as `marketplace`, so completion
 * reads it that way too. The argument text keeps the head as typed, so the value
 * for `market a` is `market add `.
 */
function readCompletionInput(prefix: string): {
  tokens: string[];
  current: string;
  argumentTextPrefix: string;
} {
  const typed = promoteExactSubcommandToken(splitCompletionInput(prefix));
  const [head, ...rest] = typed.tokens;
  if (head !== "market") {
    return { ...typed, argumentTextPrefix: typed.tokens.join(" ") };
  }

  const { tokens, current } = promoteExactSubcommandToken({
    tokens: ["marketplace", ...rest],
    current: typed.current,
  });
  return { tokens, current, argumentTextPrefix: ["market", ...tokens.slice(1)].join(" ") };
}

function marketplaceNameWanted(positionals: readonly string[]): boolean {
  const positionalHead = positionals[0] ?? "";
  return (
    ((positionalHead === "list" || positionalHead === "ls") && positionals.length === 1) ||
    (positionalHead === "marketplace" &&
      positionals.length === 2 &&
      positionals[1] !== undefined &&
      MARKETPLACE_VERBS_WITH_NAME_ARG.has(positionals[1]))
  );
}

type PluginRefMode =
  "install" | "uninstall" | "update" | "fetch" | "reinstall" | "info" | "enable" | "disable";

interface PluginRefBranchConfig {
  readonly mode: PluginRefMode;
  readonly allowMarketplaceOnly: boolean;
  readonly targetScope?: Scope;
  /**
   * LIST-02 / D-67-02: `--partial` preceded the plugin positional. Narrows the
   * candidate set (install -> available + partially-available; update -> upgradable +
   * partially-upgradable). Only ever set for the install/update heads.
   */
  readonly partial?: boolean;
}

function pluginRefBranchConfig(
  positionalHead: string,
  explicitScope: Scope | undefined,
  partial: boolean,
): PluginRefBranchConfig | null {
  switch (positionalHead) {
    case "install":
      return {
        mode: "install",
        allowMarketplaceOnly: false,
        targetScope: explicitScope ?? "user",
        partial,
      };
    case "uninstall":
      return {
        mode: "uninstall",
        allowMarketplaceOnly: false,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    case "update":
      return {
        mode: "update",
        allowMarketplaceOnly: true,
        partial,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    case "fetch":
      // FTCH-07: fetch mirrors update's ref surface -- it accepts the bare
      // `@<marketplace>` form (allowMarketplaceOnly) as well as
      // `<plugin>@<marketplace>`. The fetchable candidate set (D-81-03) is
      // applied in data.ts via FETCH_STATUSES.
      return {
        mode: "fetch",
        allowMarketplaceOnly: true,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    case "reinstall":
      return {
        mode: "reinstall",
        allowMarketplaceOnly: true,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    case "info":
      // `info` requires both halves of the `<plugin>@<marketplace>` ref
      // (no bare `@<marketplace>` form). `--scope` does not narrow the
      // candidate set -- the orchestrator handles scope mismatch via
      // the `{marketplace not added}` row.
      return {
        mode: "info",
        allowMarketplaceOnly: false,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    case "enable":
      // D-54-01 / ENBL-01: enable targets recorded plugins (the state record
      // exists; the empty-resources marker discriminates disabled from
      // populated, but the completion surface accepts any installed plugin).
      // Reuse the installed-only completion (mirrors `uninstall`).
      return {
        mode: "enable",
        allowMarketplaceOnly: false,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    case "disable":
      // D-54-01 / ENBL-02: disable targets installed plugins (the state
      // record must exist). Reuse the installed-only completion.
      return {
        mode: "disable",
        allowMarketplaceOnly: false,
        ...(explicitScope !== undefined && { targetScope: explicitScope }),
      };
    default:
      return null;
  }
}

/**
 * The completions for the value of the flag in `prevToken`, or `undefined` when
 * `prevToken` is not a flag that takes a value.
 */
function flagValueCompletions(
  prevToken: string | undefined,
  verb: CatalogVerb | null,
  verbFlags: readonly string[],
  current: string,
  headPrefix: string,
): AutocompleteItem[] | undefined {
  if (prevToken === "--scope") {
    return verb === "bootstrap" ? [] : scopeValueCompletions(current, headPrefix);
  }

  // SCMD-02, ER-F05: the next token is the limit's value, so `[]`, not `null`,
  // keeps Pi from offering anything there.
  if (prevToken === LIMIT_FLAG && verbFlags.includes(LIMIT_FLAG)) {
    return [];
  }

  return undefined;
}

/** A line of arguments, cut at the start of the word under the cursor. */
interface TypedLine {
  /** The typed text before the word under the cursor. */
  readonly before: string;
  /** The word under the cursor as typed, with its quotes. */
  readonly current: string;
}

/**
 * Cuts the line where the commands do, so a quoted value with spaces is one
 * word. `splitCompletionInput` cuts such a value and loses its spaces.
 */
function cutAtCurrentWord(typed: string): TypedLine {
  const start = tokenizeArgs(typed).find(({ end }) => end === typed.length)?.start ?? typed.length;
  return { before: typed.slice(0, start), current: typed.slice(start) };
}

/**
 * D-PO3-07: after `configure`, the installed plugins of both scopes that declare
 * options, a disabled one too, and after the plugin its option keys. An option
 * key holds no `=` and no quote, so a pair and a word in an open quote match
 * none. Each item keeps the text before the cursor's word as typed, because a
 * completion replaces the whole argument text, and that text can hold values.
 */
async function configureCompletions(
  prefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
): Promise<AutocompleteItem[]> {
  const { before, current } = cutAtCurrentWord(prefix);
  const [, ref, ...pairs] = tokenizeArgs(before).map(({ value }) => value);
  const items =
    ref === undefined
      ? await getPluginRefCompletions("configure", current, "", resolver, completionCache, {
          allowMarketplaceOnly: false,
        })
      : await getOptionKeyCompletions(ref, current, keysOf(pairs), resolver);
  return items.map(({ label, value }) => ({ label, value: before + value }));
}

/** The text before the first `=` of each word. */
function keysOf(words: readonly string[]): ReadonlySet<string> {
  return new Set(words.map((word) => word.replace(/=.*/s, "")));
}

/** An install line without its option pairs, cut at the word under the cursor. */
interface InstallLine extends TypedLine {
  /** The finished words, `install` included, without the pairs and their flags. */
  readonly words: readonly string[];
}

function isInstallWithConfigFlag(tokens: readonly string[], typed: string): boolean {
  return tokens[0] === "install" && typed.includes(CONFIG_FLAG);
}

/**
 * Reads an install line that holds `--config` as the install does, or gives
 * nothing where completion must stay out: at a pair, in a word that breaks the
 * quote rule, an open quote included, and on a line that the install refuses.
 */
function readInstallLine(typed: string): InstallLine | undefined {
  const { before, current } = cutAtCurrentWord(typed);
  const read = readInstallWords(before);
  return read.kind === "refused" || read.awaitsPair || !quotesEncloseWholeValues(current)
    ? undefined
    : { words: read.rest.map(({ value }) => value), before, current };
}

/**
 * The completions of an install line that holds `--config`. Each item keeps the
 * text before the cursor's word as typed, as in `configureCompletions`, because
 * a pair there can hold any white space (D-PO3-03).
 */
async function installPairCompletions(
  prefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
): Promise<AutocompleteItem[] | null> {
  const line = readInstallLine(prefix);
  if (line === undefined) {
    return [];
  }

  const { words, before, current } = line;
  const items = await commandCompletions(words, current, "", resolver, completionCache);
  return items?.map((item) => ({ ...item, value: before + item.value })) ?? null;
}

/** The completions for `prefix`. */
export async function getArgumentCompletions(
  prefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
): Promise<AutocompleteItem[] | null> {
  const { tokens, current, argumentTextPrefix } = readCompletionInput(prefix);

  // Branch 1 (TC-1): top-level subcommand keyword.
  if (tokens.length === 0) {
    return topLevelCompletions(current);
  }

  // Branch 1a (D-PO3-07): the plugin of `configure`, then its option keys.
  if (tokens[0] === "configure" || tokens[0] === "config") {
    // Tab right after either spelling asks for the first argument.
    const typed = prefix.trimStart() === tokens[0] ? `${prefix} ` : prefix;
    return configureCompletions(typed, resolver, completionCache);
  }

  // Branch 1b (D-PO3-03): an install line whose pairs stay as typed.
  if (isInstallWithConfigFlag(tokens, prefix)) {
    return installPairCompletions(prefix, resolver, completionCache);
  }

  return commandCompletions(tokens, current, argumentTextPrefix, resolver, completionCache);
}

/**
 * Branches 2 to 6: the completions for the word `current` after the finished
 * words `tokens`. Each value starts with `argumentTextPrefix`.
 */
async function commandCompletions(
  tokens: readonly string[],
  current: string,
  argumentTextPrefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
): Promise<AutocompleteItem[] | null> {
  const headPrefix = argumentTextPrefix === "" ? "" : argumentTextPrefix + " ";

  // Resolve the complete command before stripping its accepted boolean flags.
  // This preserves marketplace names after --local and plugin refs after flags.
  const verb = catalogVerbForPositionals(extractPositionals(tokens));
  const booleanFlags = verb === null ? [] : [...parseFlagNames(verb)];
  const positionals = extractPositionals(tokens, booleanFlags);
  const positionalHead = positionals[0] ?? "";
  const explicitScope = extractScope(tokens);
  const partial = booleanFlags.includes("--partial") && tokens.includes("--partial");

  // Branch 2a (TC-4, SCMD-02): the value of `--scope` or `--limit`.
  const valueCompletions = flagValueCompletions(
    tokens.at(-1),
    verb,
    booleanFlags,
    current,
    headPrefix,
  );
  if (valueCompletions !== undefined) {
    return valueCompletions;
  }

  // Branch 2b (TC-3): flag-name completion (- or -- prefix; pi only has
  // long flags so both behave identically).
  if (current.startsWith("-")) {
    return flagCompletions(current, positionals, headPrefix);
  }

  // Branch 3 (TC-2): nested marketplace subcommand keyword. The completion
  // value rebuilds the entire argumentText as `marketplace <chosen> ` --
  // the existing `marketplace` head is already in argumentTextPrefix, so
  // `headPrefix + label + " "` produces the correct shape.
  if (positionalHead === "marketplace" && positionals.length === 1) {
    return marketplaceSubcommandCompletions(current, headPrefix);
  }

  // Branch 4 (TC-6): <plugin>@<marketplace> for install / uninstall / update / reinstall.
  // CMP-6..8: install completion follows target-scope/source-marketplace
  // visibility and is available-only. Uninstall/update/reinstall consume installed
  // plugins, with project precedence when --scope is omitted. `allowMarketplaceOnly`
  // is true for update and reinstall (bare `@<marketplace>` operates on every
  // installed plugin in that marketplace).
  const pluginRefConfig = pluginRefBranchConfig(positionalHead, explicitScope, partial);
  if (pluginRefConfig !== null && positionals.length === 1) {
    const { mode, ...options } = pluginRefConfig;
    return getPluginRefCompletions(
      mode,
      current,
      argumentTextPrefix,
      resolver,
      completionCache,
      options,
    );
  }

  // Branch 5 (TC-5): marketplace-name positional for `list <here>` / `ls <here>` and
  // `marketplace <verb> <here>`. Skip `marketplace add` (free-form source)
  // and `marketplace list` (no positional).
  if (marketplaceNameWanted(positionals)) {
    return getMarketplaceCompletions(
      await getMarketplaceNamesAcrossScopes(resolver),
      current,
      argumentTextPrefix,
    );
  }

  // Branch 6 (AAP-04): the value `autoapply` sets, else no completion.
  return autoapplyValueCompletions(positionals, current, headPrefix);
}

/**
 * How many arguments a verb needs before it does more than report an error.
 * `configure` needs only a plugin to open the option editor. A verb
 * that is not here needs none.
 */
const REQUIRED_ARG_COUNTS: ReadonlyMap<CatalogVerb, number> = new Map([
  ["install", 1],
  ["uninstall", 1],
  ["info", 1],
  ["search", 1],
  ["enable", 1],
  ["disable", 1],
  ["configure", 1],
  ["marketplace add", 1],
  ["marketplace remove", 1],
  ["marketplace info", 1],
]);

/** The flags whose value only the user knows, so completion offers none. */
const FLAGS_WITH_TYPED_VALUE: ReadonlySet<string> = new Set([LIMIT_FLAG, CONFIG_FLAG]);

/** Verbs that take a bare `@<marketplace>`, which Pi's menu reads as a file name. */
const VERBS_WITH_MARKETPLACE_REF: ReadonlySet<CatalogVerb> = new Set([
  "update",
  "fetch",
  "reinstall",
]);

/** The finished words of `typed` and its last word, without the option pairs of an install. */
function readWords(typed: string): {
  readonly tokens: readonly string[];
  readonly current: string;
} {
  const input = readCompletionInput(typed);
  const line = isInstallWithConfigFlag(input.tokens, typed) ? readInstallLine(typed) : undefined;
  return line === undefined ? input : { tokens: line.words, current: line.current };
}

/**
 * TC-10: reports whether the arguments `typed` are a command that can run as typed,
 * with its last word finished. `suggestions` are the completions for `typed`:
 * a last word that is not a command name is finished when one of them equals
 * it. A bare `@<marketplace>` always is, because Pi offers file names for it.
 * A trailing space asks for the next argument, so it is never finished.
 */
export function runsAsTyped(typed: string, suggestions: readonly AutocompleteItem[]): boolean {
  const lastWord = splitCompletionInput(typed).current;
  if (lastWord === "" || lastWord === "--scope" || FLAGS_WITH_TYPED_VALUE.has(lastWord)) {
    return false;
  }

  const { tokens, current } = readWords(typed);
  // `readCompletionInput` moves an exact command name out of `current`.
  const words = current === "" ? tokens : [...tokens, current];
  const verb = catalogVerbForPositionals(extractPositionals(words));
  if (verb === null) {
    return false;
  }

  const finished =
    current === "" ||
    (current.startsWith("@") && VERBS_WITH_MARKETPLACE_REF.has(verb)) ||
    suggestions.some(({ label }) => label === current);
  if (!finished) {
    return false;
  }

  const verbWords = verb.startsWith("marketplace ") ? 2 : 1;
  // The value of `--limit` or `--config` is not an argument that a verb needs.
  const args = words.filter(
    (word, i) =>
      !FLAGS_WITH_TYPED_VALUE.has(word) && !FLAGS_WITH_TYPED_VALUE.has(words[i - 1] ?? ""),
  );
  const positionals = extractPositionals(args, [...parseFlagNames(verb)]);
  return positionals.length >= verbWords + (REQUIRED_ARG_COUNTS.get(verb) ?? 0);
}

/**
 * AAP-04: `on` and `off` after `autoapply`. Anywhere else no completion makes
 * sense -- Pi-tui contract requires `null` there, NOT `[]` (the latter would
 * suppress the file-completion fallback when irrelevant; null lets Pi-tui try
 * other providers).
 */
function autoapplyValueCompletions(
  positionals: readonly string[],
  current: string,
  headPrefix: string,
): AutocompleteItem[] | null {
  if (positionals[0] !== "autoapply" || positionals.length !== 1) {
    return null;
  }

  return ["on", "off"]
    .filter((value) => value.startsWith(current))
    .map((label) => ({ label, value: `${headPrefix}${label} ` }));
}
