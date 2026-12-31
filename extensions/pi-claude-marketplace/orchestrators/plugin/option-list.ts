// orchestrators/plugin/option-list.ts
//
// D-PO7-01: `configure` lists all installed plugins with options. A plugin
// reference limits the list to that plugin, even when it has no options.
//
// The list only reads. It takes no lock, as `list` and `info` take none, and it
// works for a disabled plugin too. For a named plugin it uses the same
// lookup as a save. A failed read stops the entire list. Two scopes that have
// the plugin from one source, with the same options, share one list. Two sources
// have two sets of values, so each has its own list (D-PO-06).
//
// The list says that an option is set and never what its value is (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import { optionStatesOf } from "../../domain/option-state.ts";
import { unreadFilesOf } from "../../domain/option-values.ts";
import {
  parseUserConfig,
  resolveOptions,
  type UserConfigOption,
  type UserConfigSchema,
} from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import {
  type MarketplaceOrigin,
  optionOwnerOf,
  optionOwnersOf,
} from "../../persistence/option-owner.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { loadState } from "../../persistence/state-io.ts";
import { compareNames } from "../../shared/compare-name-scope.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyPluginOptions } from "../../shared/notification-dispatch.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { OPTION_STORE_FILES, type OptionStoreFile } from "../../shared/option-remedies.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { notifyWriteRefusal } from "../reconcile/config-setting.ts";
import { unreadableOptionsCause } from "../reconcile/delisted-plugins.ts";

import { CONFIGURE_CONTEXT, configureFailedRow } from "./configure.messaging.ts";
import { hasEditableOptions } from "./option-edit.ts";
import {
  installedPlugins,
  optionExpectation,
  optionPreview,
  privateOptionReason,
} from "./option-save.ts";

import type { OptionOwner, SavedPluginOptions } from "../../domain/option-values.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type {
  PluginOptionGroup,
  PluginOptionList,
  PluginOptionState,
} from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { DeclaringPlugin, InstalledPlugin } from "./option-save.ts";

type Target = NonNullable<OptionListRequest["target"]>;

type Installation = InstalledPlugin & Target;

/** The scopes to search, the optional plugin filter, and where the list goes. */
export interface OptionListRequest {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  readonly target: { readonly plugin: string; readonly marketplace: string } | undefined;
  /** The scopes to read, in the order of their lists. */
  readonly scopes: readonly Scope[];
  /** Receives the overview in place of a public list. */
  readonly interactive?: (
    entries: readonly OptionEntry[],
    unread: readonly OptionStoreFile[],
  ) => Promise<void>;
}

/** One row in the overview. Only opening a row reads values for display. */
export interface OptionEntry extends PluginOptionList {
  readonly plugin: string;
  readonly marketplace: string;
  readonly open: (
    scope: Scope,
    ownsOptions?: (plugin: string, key: string) => boolean,
    origin?: "manual" | "install" | "enable",
  ) => Promise<OptionSelection | undefined>;
}

/** A field in manifest order. Only ordinary fields can carry display text. */
export type OptionField = PluginOptionState & {
  readonly type: UserConfigOption["type"];
  readonly description: string;
  readonly multiple: boolean;
  readonly usableDefault?: true;
  readonly choices?: readonly string[];
  readonly defaultText?: string;
  readonly current?: string;
};

/** The editor's private read of one installation. */
export interface OptionSelection {
  readonly expectedFingerprint: string;
  readonly fields: readonly OptionField[];
  readonly unread: readonly OptionStoreFile[];
  readonly preview: ReturnType<typeof optionPreview>;
}

/** The options that the record of each scope in `scopes` declares, and whose values they get. */
interface Declaration extends Target {
  readonly scopes: Scope[];
  readonly owner: OptionOwner;
  readonly schema: UserConfigSchema;
}

/** Sends the one failed row of a list that was not made. */
function notifyRefusal(
  { ctx, run }: OptionListRequest,
  { plugin, marketplace }: Target,
  scope: Scope,
  reason: "not installed" | "unreadable" | "source mismatch",
  cause?: Error,
): void {
  const row = configureFailedRow(plugin, scope, reason, cause);
  const blocks = [{ name: marketplace, scope, plugins: [row] }];
  notifyWithContext(ctx, run, CONFIGURE_CONTEXT, blocks, undefined, "single");
}

/** Sends the row of a state.json that does not load, as a save does for the same scope. */
function notifyStateFailure(request: OptionListRequest, scope: Scope, error: unknown): void {
  if (scope === "user" || request.target === undefined) {
    const loc = locationsFor(scope, request.cwd);
    notifyWriteRefusal(request, loc, { kind: "state-unreadable", error });
  } else {
    const cause = new Error(redactAbsolutePaths(errorMessage(error)));
    notifyRefusal(request, request.target, "user", "unreadable", cause);
  }
}

/** The overview walks each state once, including disabled plugins. */
async function installationsIn(
  { cwd, target, interactive }: OptionListRequest,
  scope: Scope,
): Promise<readonly Installation[]> {
  if (target !== undefined) {
    const records = await installedPlugins(
      interactive ? { cwd, plugin: target.plugin } : { cwd, ...target },
      [scope],
    );
    return records.map((record) => ({
      plugin: target.plugin,
      marketplace: record.owner.marketplace,
      ...record,
    }));
  }

  const state = await loadState(locationsFor(scope, cwd).extensionRoot);
  const found: Installation[] = [];
  for (const [marketplace, origin] of Object.entries(state.marketplaces)) {
    for (const [plugin, record] of Object.entries(origin.plugins)) {
      if (record.userConfig !== null) {
        found.push({ marketplace, plugin, scope, record, owner: optionOwnerOf(plugin, origin) });
      }
    }
  }

  return found;
}

/** Preserve the order of scopes within each plugin. A failed read stops the entire list. */
async function readInstallations(
  request: OptionListRequest,
): Promise<readonly Installation[] | undefined> {
  const installed: Installation[] = [];
  for (const scope of request.scopes) {
    try {
      // eslint-disable-next-line no-await-in-loop -- the first scope that does not load gives the one row
      installed.push(...(await installationsIn(request, scope)));
    } catch (error: unknown) {
      notifyStateFailure(request, scope, error);
      return undefined;
    }
  }

  return installed.sort(
    (a, b) => compareNames(a.marketplace, b.marketplace) || compareNames(a.plugin, b.plugin),
  );
}

/** The name selects the row. The source determines which rules protect its values. */
interface DeclarationGroups {
  readonly byName: ReadonlyMap<string, Declaration[]>;
  readonly byOwner: ReadonlyMap<string, Declaration[]>;
}

/** Identical declarations share one row only when they read from the same source. */
function groupDeclarations(
  request: OptionListRequest,
  installed: readonly Installation[],
): DeclarationGroups | undefined {
  const groups = new Map<string, Declaration[]>();
  const byOwner = new Map<string, Declaration[]>();
  for (const entry of installed) {
    const { plugin, marketplace, scope, record, owner } = entry;
    const id = `${plugin}@${marketplace}`;
    // D-PG10-14: `null` records a plugin that declares no options.
    const declared = parseUserConfig(record.userConfig ?? {}, "installed");
    if (declared.kind === "malformed") {
      const cause = unreadableOptionsCause(id, scope, declared.detail);
      notifyRefusal(request, entry, scope, "unreadable", cause);
      return undefined;
    }

    const { schema } = declared;
    if (request.target === undefined && Object.keys(schema).length === 0) {
      continue;
    }

    const declarations = groups.get(id) ?? [];
    const equal = declarations.find(
      (other) => other.owner.key === owner.key && isDeepStrictEqual(other.schema, schema),
    );
    if (equal === undefined) {
      const declaration = { plugin, marketplace, scopes: [scope], owner, schema };
      declarations.push(declaration);
      byOwner.set(owner.key, [...(byOwner.get(owner.key) ?? []), declaration]);
      groups.set(id, declarations);
    } else {
      equal.scopes.push(scope);
    }
  }

  const { target } = request;
  const byName =
    target === undefined
      ? groups
      : new Map([...groups].filter(([id]) => id === `${target.plugin}@${target.marketplace}`));
  return { byName, byOwner };
}

async function collect(request: OptionListRequest): Promise<DeclarationGroups | undefined> {
  const installed = await readInstallations(request);
  if (installed === undefined) {
    return undefined;
  }

  const { target } = request;
  if (target === undefined) {
    return groupDeclarations(request, installed);
  }

  const named = installed.filter(({ marketplace }) => marketplace === target.marketplace);
  const keys = new Set(named.map(({ owner }) => owner.key));
  return groupDeclarations(
    request,
    installed.filter(({ owner }) => keys.has(owner.key)),
  );
}

function protectedStates(
  selected: Declaration,
  declarations: readonly Declaration[],
  saved: SavedPluginOptions,
): readonly PluginOptionState[] {
  const sensitive = new Set(
    declarations.flatMap(({ schema }) => [...resolveOptions(schema, saved).sensitive]),
  );
  return optionStatesOf(selected.schema, saved).map((state) => {
    if (!sensitive.has(state.key)) {
      return state;
    }

    return {
      ...state,
      sensitive: true,
      ...("reason" in state ? { reason: privateOptionReason(state.key, state.reason) } : {}),
    };
  });
}

/** Keep paths and source identities private when a browser remembers the offer it displayed. */
export function optionSourceCheck(
  marketplace: MarketplaceOrigin,
): (plugin: string, key: string) => boolean {
  const owner = optionOwnersOf(marketplace);
  return (plugin, key) => owner(plugin).key === key;
}

async function readSelection(
  request: OptionListRequest,
  target: Target,
  ownerKey: string,
  scope: Scope,
  origin: "manual" | "install" | "enable",
): Promise<OptionSelection | undefined> {
  const groups = await collect({ ...request, target });
  if (groups === undefined) {
    return undefined;
  }

  const matching = groups.byOwner.get(ownerKey) ?? [];
  const selected = matching.find(
    ({ marketplace, scopes }) => marketplace === target.marketplace && scopes.includes(scope),
  );
  if (selected === undefined) {
    notifyRefusal(request, target, scope, "not installed");
    return undefined;
  }

  const store = await readSavedOptions(locationsFor("user", request.cwd));
  const saved = store.of(selected.owner);
  const { values } = resolveOptions(selected.schema, saved);
  const fixed = Object.fromEntries(
    Object.entries(selected.schema).filter(
      ([, option]) => option.options?.length === 1 && option.default === option.options[0],
    ),
  );
  let showFixed = origin !== "manual" || Object.keys(fixed).length === 0;
  if (!showFixed) {
    const records = await installedPlugins({ cwd: request.cwd, plugin: target.plugin }, [scope]);
    const record = records.find((item) => item.owner.key === ownerKey)?.record;
    showFixed =
      record !== undefined &&
      (await hasEditableOptions(request.cwd, scope, target.plugin, {
        ...record,
        userConfig: fixed,
      }));
  }

  const fields = protectedStates(selected, matching, saved)
    .filter(({ key }) => showFixed || !Object.hasOwn(fixed, key))
    .map((state): OptionField => {
      // optionStatesOf returns exactly the keys in this schema.
      const option = selected.schema[state.key];
      assert.ok(option);
      const current = values.get(state.key);
      const isSaved = [saved, saved.secrets].some(
        (file) => file?.kind === "values" && file.values.has(state.key),
      );
      return {
        ...state,
        type: option.type,
        description: option.description,
        multiple: option.multiple === true,
        ...(option.default !== undefined && !isSaved && current !== undefined && current !== ""
          ? { usableDefault: true as const }
          : {}),
        ...(!state.sensitive && option.options !== undefined ? { choices: option.options } : {}),
        ...(!state.sensitive && option.default !== undefined
          ? { defaultText: String(option.default) }
          : {}),
        ...(!state.sensitive && state.state === "set" && current !== undefined ? { current } : {}),
      };
    });
  const installed: DeclaringPlugin[] = matching.flatMap(({ schema, scopes }) =>
    scopes.map((name) => ({ scope: name, options: schema })),
  );
  return {
    fields,
    unread: unreadFilesOf(saved),
    preview: optionPreview(installed, saved),
    expectedFingerprint: optionExpectation(selected.owner, scope, installed, saved.secrets),
  };
}

/** Keep the store and the declarations out of the callback that goes to the terminal. */
function entryFor(
  request: OptionListRequest,
  { plugin, marketplace, scopes, owner: { key } }: Declaration,
  options: readonly PluginOptionState[],
): OptionEntry {
  return {
    plugin,
    marketplace,
    scopes,
    options,
    open(scope, ownsOptions, origin = "manual") {
      if (ownsOptions && !ownsOptions(plugin, key)) {
        const cause = new Error("The installation or its options changed. Open Configure again.");
        notifyRefusal(request, { plugin, marketplace }, scope, "source mismatch", cause);
        return Promise.resolve(undefined);
      }

      return readSelection(request, { plugin, marketplace }, key, scope, origin);
    },
  };
}

/** Lists one plugin or all installed plugins from a single read of the user's saved options. */
export async function listPluginOptions(request: OptionListRequest): Promise<void> {
  const { ctx, run, cwd, target, interactive } = request;

  const groups = await collect(request);
  if (groups === undefined) {
    return;
  }

  if (groups.byName.size === 0) {
    if (target !== undefined) {
      notifyRefusal(request, target, "user", "not installed");
    } else if (interactive !== undefined) {
      await interactive([], []);
    } else {
      notifyPluginOptions(ctx, run, { kind: "plugin-options", plugins: [], unread: [] });
    }

    return;
  }

  const store = await readSavedOptions(locationsFor("user", cwd));
  const files = new Set<OptionStoreFile>();
  const plugins: PluginOptionGroup[] = [];
  const entries: OptionEntry[] = [];
  for (const [plugin, declarations] of groups.byName) {
    const lists = declarations.map((declaration) => {
      const { scopes, owner, schema } = declaration;
      const saved = store.of(owner);
      for (const file of unreadFilesOf(saved)) {
        files.add(file);
      }

      const shared = groups.byOwner.get(owner.key);
      assert.ok(shared);
      const options =
        interactive === undefined
          ? optionStatesOf(schema, saved)
          : protectedStates(declaration, shared, saved);
      entries.push(entryFor(request, declaration, options));
      return { scopes, options };
    });
    plugins.push({ plugin, lists });
  }

  const unread = OPTION_STORE_FILES.filter((file) => files.has(file));
  const [first] = plugins;
  if (interactive !== undefined) {
    await interactive(entries, unread);
  } else if (target !== undefined && first !== undefined) {
    notifyPluginOptions(ctx, run, { kind: "plugin-options", ...first, unread });
  } else {
    notifyPluginOptions(ctx, run, { kind: "plugin-options", plugins, unread });
  }
}
