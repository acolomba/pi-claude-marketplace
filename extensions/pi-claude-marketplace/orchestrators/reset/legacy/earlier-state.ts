// orchestrators/reset/legacy/earlier-state.ts
//
// RST-06: reset's own reader of the `state.json` that an earlier release
// wrote (schema version 1, 2, 3, or none), and its projection of that state
// to a base config. The reader parses raw JSON and walks only the members
// reset needs: each marketplace's name and source text, each plugin's name,
// enabled flag, provenance, dependency hold, workflow names, and version. It
// fails closed (D-NBC-05): one malformed member refuses the whole file, because
// a corrupt state rebuilt into a smaller config would lose the user's plugins.

import { readFile } from "node:fs/promises";

import { isPlainObject } from "../../../bridges/mcp/marker.ts";
import { assertSafeName, isReservedRecordKey } from "../../../domain/name.ts";
import {
  marketplaceOptions,
  optionFields,
  type MarketplaceOptions,
} from "../../../domain/source.ts";
import { STATE_SCHEMA_VERSION, storedGeneration } from "../../../persistence/state-io.ts";
import { errorMessage } from "../../../shared/errors.ts";
import { ownValue } from "../../../shared/own-key.ts";
import { isEarlierReleaseGeneration } from "../../../shared/state-generation-remedy.ts";

import type {
  MarketplaceConfigEntry,
  PluginConfigEntry,
  ScopeConfig,
} from "../../../persistence/config-io.ts";

/** What reset reads from an earlier release's `state.json` (RST-06). */
export interface EarlierStateView {
  readonly declinedOptionalDependencies?: readonly string[];
  readonly marketplaces: readonly {
    readonly name: string;
    readonly sourceText: string;
    readonly options?: MarketplaceOptions;
    readonly plugins: readonly {
      readonly name: string;
      readonly enabled: boolean;
      readonly provenance: "explicit" | "dependency";
      readonly dependencyDisabled: boolean;
      readonly workflows: readonly string[];
      readonly version?: string;
    }[];
  }[];
  /**
   * The workflows that have a file, each name once. A disabled record keeps its
   * names (ENBL-18) but has no file, so its names are left out (D-SI-02).
   */
  readonly workflowNames: readonly string[];
}

// D-NBC-05: every refusal names the file and how to get past it. Each message
// keeps one of the frames `redactAbsolutePaths` reduces to `state.json`.
const REMEDY = "move state.json aside, then run /claude:plugin reset again with --keep-data";

// The current generation and the ones an earlier release wrote, the earliest
// files having none, so a reset still reads a scope this build wrote and
// refuses a newer one (GEN-01). The generation remedy asks the same question
// to decide whether it names reset alone.
function readsSchemaVersion(document: Member): boolean {
  return (
    ownValue(document, "schemaVersion") === STATE_SCHEMA_VERSION ||
    isEarlierReleaseGeneration(storedGeneration(document))
  );
}

type EarlierMarketplace = EarlierStateView["marketplaces"][number];
type EarlierPlugin = EarlierMarketplace["plugins"][number];
type Refuse = (detail: string) => never;
type Member = Readonly<Record<string, unknown>>;

/**
 * Reads the `state.json` at `stateJsonPath`. A missing file reads as
 * `undefined`; any other read error reaches the caller unchanged. Every
 * defect throws before the caller changes anything (D-NBC-05).
 */
export async function readEarlierState(
  stateJsonPath: string,
): Promise<EarlierStateView | undefined> {
  const text = await readStateText(stateJsonPath);
  if (text === undefined) {
    return undefined;
  }

  const refuse = refusalFor(stateJsonPath);
  const document = requireObject(parseState(text, stateJsonPath), "the document", refuse);
  if (!readsSchemaVersion(document)) {
    throw new Error(`state.json at ${stateJsonPath} has an unsupported schema version; ${REMEDY}`);
  }

  const declined = ownValue(document, "declinedOptionalDependencies");
  if (
    declined !== undefined &&
    (!Array.isArray(declined) || !declined.every((key): key is string => typeof key === "string"))
  ) {
    return refuse("declinedOptionalDependencies is not an array of strings");
  }

  const marketplaces = Object.entries(optionalObject(document, "marketplaces", "", refuse)).map(
    ([name, record]) => readMarketplace(name, record, refuse),
  );
  const enabled = marketplaces.flatMap(({ plugins }) => plugins.filter((plugin) => plugin.enabled));
  return {
    marketplaces,
    ...(declined !== undefined && { declinedOptionalDependencies: declined }),
    workflowNames: [...new Set(enabled.flatMap((plugin) => plugin.workflows))],
  };
}

/**
 * The base config MIG-01's entry rules give `view`, or `undefined` when it
 * declares nothing (UAT-01). What `local` declares stays only there (FIX-02).
 * No marketplace `autoupdate` and no version pin is carried: plugins
 * reinstall at the catalog's current version (RST-03).
 */
export function configFromEarlierState(
  view: EarlierStateView,
  local: ScopeConfig,
): ScopeConfig | undefined {
  const kept = view.marketplaces.filter(
    (marketplace) => ownValue(local.marketplaces, marketplace.name) === undefined,
  );
  if (kept.length === 0) {
    return undefined;
  }

  const marketplaces = Object.fromEntries(
    kept.map((marketplace): [string, MarketplaceConfigEntry] => [
      marketplace.name,
      { source: marketplace.sourceText, ...optionFields(marketplace.options) },
    ]),
  );
  const plugins = Object.fromEntries(
    kept.flatMap((marketplace) => pluginEntries(marketplace, local)),
  );
  return { schemaVersion: 1, marketplaces, plugins };
}

function pluginEntries(
  marketplace: EarlierMarketplace,
  local: ScopeConfig,
): Array<[string, PluginConfigEntry]> {
  return marketplace.plugins.flatMap((plugin): Array<[string, PluginConfigEntry]> => {
    const key = `${plugin.name}@${marketplace.name}`;
    const entry = ownValue(local.plugins, key) === undefined ? declaredEntry(plugin) : undefined;
    return entry === undefined ? [] : [[key, entry]];
  });
}

// D-BG-801: `disable` wrote `{ enabled: false }`, also for a dependency the
// user disabled by name. D-BG-802: a plugin only a dependency cascade
// installed was never declared. D-BG-803: a record the dependency check holds
// gets `{}`, so the hold stays liftable. The view is reset's own, so it reads
// its flags directly rather than through the current state's predicate.
function declaredEntry(plugin: EarlierPlugin): PluginConfigEntry | undefined {
  if (plugin.enabled || plugin.dependencyDisabled) {
    return plugin.provenance === "dependency" ? undefined : {};
  }

  return { enabled: false };
}

async function readStateText(stateJsonPath: string): Promise<string | undefined> {
  try {
    return await readFile(stateJsonPath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }

    throw err;
  }
}

// The `SyntaxError` stays the cause, so the failure row reads `unparseable`.
function parseState(text: string, stateJsonPath: string): unknown {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(
      `state.json at ${stateJsonPath} is not valid JSON: ${errorMessage(err)}; ${REMEDY}`,
      { cause: err },
    );
  }
}

function refusalFor(stateJsonPath: string): Refuse {
  return (detail: string): never => {
    throw new Error(
      `state.json at ${stateJsonPath} failed schema validation: ${detail}; ${REMEDY}`,
    );
  };
}

function checkName(name: string, label: string, refuse: Refuse): void {
  try {
    assertSafeName(name, label);
  } catch (err) {
    refuse(errorMessage(err).replace(/\.$/, ""));
  }
}

// D-08-07: `marketplace add` and the resolver refuse `__proto__`, so a record
// key with that name cannot come from them.
function checkRecordName(name: string, label: string, refuse: Refuse): void {
  checkName(name, label, refuse);
  if (isReservedRecordKey(name)) {
    refuse(`${label} ${JSON.stringify(name)} is reserved`);
  }
}

function readMarketplace(name: string, record: unknown, refuse: Refuse): EarlierMarketplace {
  checkRecordName(name, "marketplace name", refuse);
  const label = `marketplace ${JSON.stringify(name)}`;
  const marketplace = requireObject(record, label, refuse);
  const plugins = Object.entries(
    optionalObject(marketplace, "plugins", ` of ${label}`, refuse),
  ).map(([pluginName, pluginRecord]) => readPlugin(pluginName, pluginRecord, label, refuse));
  const options = marketplaceOptions(ownValue(marketplace, "source"));
  return {
    name,
    ...optionFields(Object.keys(options).length > 0 ? options : undefined),
    sourceText:
      sourceText(ownValue(marketplace, "source")) ?? refuse(`${label} has no source text`),
    plugins,
  };
}

// SP-7: the user's verbatim input is the source text: a bare string in the
// earliest records, or the own string `raw` of a source object of any kind.
function sourceText(source: unknown): string | undefined {
  const text = isPlainObject(source) ? ownValue(source, "raw") : source;
  return typeof text === "string" && text !== "" ? text : undefined;
}

function readPlugin(
  name: string,
  record: unknown,
  marketplaceLabel: string,
  refuse: Refuse,
): EarlierPlugin {
  checkRecordName(name, "plugin name", refuse);
  // The config key `<plugin>@<marketplace>` cannot carry an `@` in the name.
  if (name.includes("@")) {
    refuse(`plugin name ${JSON.stringify(name)} must not contain "@"`);
  }

  const label = `plugin ${JSON.stringify(name)} of ${marketplaceLabel}`;
  const plugin = requireObject(record, label, refuse);
  const version = ownValue(plugin, "version");
  return {
    name,
    enabled: readFlag(plugin, "enabled", true, label, refuse),
    provenance: readProvenance(plugin, label, refuse),
    dependencyDisabled: readFlag(plugin, "dependencyDisabled", false, label, refuse),
    workflows: readWorkflows(plugin, label, refuse),
    ...(typeof version === "string" ? { version } : {}),
  };
}

// Schema version 1 records have no `enabled` and count as enabled.
function readFlag(
  plugin: Member,
  member: string,
  absent: boolean,
  label: string,
  refuse: Refuse,
): boolean {
  const flag = ownValue(plugin, member);
  if (flag === undefined) {
    return absent;
  }

  return typeof flag === "boolean" ? flag : refuse(`${member} of ${label} is not a boolean`);
}

function readProvenance(
  plugin: Member,
  label: string,
  refuse: Refuse,
): EarlierPlugin["provenance"] {
  const provenance = ownValue(plugin, "provenance");
  if (provenance === undefined) {
    return "explicit";
  }

  return provenance === "explicit" || provenance === "dependency"
    ? provenance
    : refuse(`provenance of ${label} is not "explicit" or "dependency"`);
}

function readWorkflows(plugin: Member, label: string, refuse: Refuse): readonly string[] {
  const workflows = ownValue(
    optionalObject(plugin, "resources", ` of ${label}`, refuse),
    "workflows",
  );
  if (workflows === undefined) {
    return [];
  }

  if (
    !Array.isArray(workflows) ||
    !workflows.every((name): name is string => typeof name === "string")
  ) {
    return refuse(`workflows of ${label} is not an array of strings`);
  }

  for (const name of workflows) {
    checkName(name, "workflow name", refuse);
  }

  return workflows;
}

function requireObject(value: unknown, label: string, refuse: Refuse): Member {
  return isPlainObject(value) ? value : refuse(`${label} is not an object`);
}

// An absent member reads as an empty object; any other non-object refuses.
function optionalObject(owner: Member, member: string, of: string, refuse: Refuse): Member {
  const value = ownValue(owner, member);
  return value === undefined ? {} : requireObject(value, `${member}${of}`, refuse);
}
