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

import { isDeepStrictEqual } from "node:util";

import { optionStatesOf } from "../../domain/option-state.ts";
import { unreadFilesOf } from "../../domain/option-values.ts";
import { parseUserConfig, type UserConfigSchema } from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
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
import { installedPlugins } from "./option-save.ts";

import type { OptionOwner } from "../../domain/option-values.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { PluginOptionGroup } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { InstalledPlugin } from "./option-save.ts";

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
}

/** The options that the record of each scope in `scopes` declares, and whose values they get. */
interface Declaration {
  readonly scopes: Scope[];
  readonly owner: OptionOwner;
  readonly schema: UserConfigSchema;
}

/** Sends the one failed row of a list that was not made. */
function notifyRefusal(
  { ctx, run }: OptionListRequest,
  { plugin, marketplace }: Target,
  scope: Scope,
  reason: "not installed" | "unreadable",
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
  { cwd, target }: OptionListRequest,
  scope: Scope,
): Promise<readonly Installation[]> {
  if (target !== undefined) {
    const records = await installedPlugins({ cwd, ...target }, [scope]);
    return records.map((record) => ({ ...target, ...record }));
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

/** Identical declarations share one row only when they read from the same source. */
function groupDeclarations(
  request: OptionListRequest,
  installed: readonly Installation[],
): ReadonlyMap<string, Declaration[]> | undefined {
  const groups = new Map<string, Declaration[]>();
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
      declarations.push({ scopes: [scope], owner, schema });
      groups.set(id, declarations);
    } else {
      equal.scopes.push(scope);
    }
  }

  return groups;
}

/** Lists one plugin or all installed plugins from a single read of the user's saved options. */
export async function listPluginOptions(request: OptionListRequest): Promise<void> {
  const { ctx, run, cwd, target } = request;
  const installed = await readInstallations(request);
  if (installed === undefined) {
    return;
  }

  const groups = groupDeclarations(request, installed);
  if (groups === undefined) {
    return;
  }

  if (groups.size === 0) {
    if (target === undefined) {
      notifyPluginOptions(ctx, run, { kind: "plugin-options", plugins: [], unread: [] });
    } else {
      notifyRefusal(request, target, "user", "not installed");
    }

    return;
  }

  const store = await readSavedOptions(locationsFor("user", cwd));
  const files = new Set<OptionStoreFile>();
  const plugins: PluginOptionGroup[] = [];
  for (const [plugin, declarations] of groups) {
    const lists = declarations.map(({ scopes, owner, schema }) => {
      const saved = store.of(owner);
      for (const file of unreadFilesOf(saved)) {
        files.add(file);
      }

      return { scopes, options: optionStatesOf(schema, saved) };
    });
    plugins.push({ plugin, lists });
  }

  const unread = OPTION_STORE_FILES.filter((file) => files.has(file));
  const [first] = plugins;
  if (target !== undefined && first !== undefined) {
    notifyPluginOptions(ctx, run, { kind: "plugin-options", ...first, unread });
  } else {
    notifyPluginOptions(ctx, run, { kind: "plugin-options", plugins, unread });
  }
}
