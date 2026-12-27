// orchestrators/plugin/option-list.ts
//
// D-PO3-05: `/claude:plugin configure <plugin>@<marketplace>` lists the options
// of an installed plugin and says of each whether it is set.
//
// The list only reads. It takes no lock, as `list` and `info` take none, and it
// works for a disabled plugin too. It finds the records with the search of the
// save, so the list and the save always speak of the same installations. A
// plugin that it cannot read gets the row that a save gets. Two scopes that have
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
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyPluginOptions } from "../../shared/notification-dispatch.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { OPTION_STORE_FILES } from "../../shared/option-remedies.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { notifyWriteRefusal } from "../reconcile/config-setting.ts";
import { unreadableOptionsCause } from "../reconcile/delisted-plugins.ts";

import { CONFIGURE_CONTEXT, configureFailedRow } from "./configure.messaging.ts";
import { installedPlugins } from "./option-save.ts";

import type { OptionOwner } from "../../domain/option-values.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { InstalledPlugin } from "./option-save.ts";

/** The plugin whose options to list, and where the list goes. */
export interface OptionListRequest {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  readonly plugin: string;
  readonly marketplace: string;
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
  { ctx, run, plugin, marketplace }: OptionListRequest,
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
  if (scope === "user") {
    const user = locationsFor("user", request.cwd);
    notifyWriteRefusal(request, user, { kind: "state-unreadable", error });
  } else {
    const cause = new Error(redactAbsolutePaths(errorMessage(error)));
    notifyRefusal(request, "user", "unreadable", cause);
  }
}

/** The plugin's records, or nothing when a state.json does not load and its row went out. */
async function readInstallations(
  request: OptionListRequest,
): Promise<readonly InstalledPlugin[] | undefined> {
  const installed: InstalledPlugin[] = [];
  for (const scope of request.scopes) {
    try {
      // eslint-disable-next-line no-await-in-loop -- the first scope that does not load gives the one row
      installed.push(...(await installedPlugins(request, [scope])));
    } catch (err) {
      notifyStateFailure(request, scope, err);
      return undefined;
    }
  }

  return installed;
}

/**
 * Lists the options of one installed plugin, the project's before the user's,
 * or sends the one row that says why there is no list.
 */
export async function listPluginOptions(request: OptionListRequest): Promise<void> {
  const { ctx, run, cwd, plugin, marketplace } = request;
  const installed = await readInstallations(request);
  if (installed === undefined) {
    return;
  }

  if (installed.length === 0) {
    notifyRefusal(request, "user", "not installed");
    return;
  }

  const id = `${plugin}@${marketplace}`;
  const declarations: Declaration[] = [];
  for (const { scope, record, owner } of installed) {
    // D-PG10-14: `null` records a plugin that declares no options.
    const declared = parseUserConfig(record.userConfig ?? {});
    if (declared.kind === "malformed") {
      const cause = unreadableOptionsCause(id, scope, declared.detail);
      notifyRefusal(request, scope, "unreadable", cause);
      return;
    }

    const { schema } = declared;
    const equal = declarations.find(
      (other) => other.owner.key === owner.key && isDeepStrictEqual(other.schema, schema),
    );
    if (equal === undefined) {
      declarations.push({ scopes: [scope], owner, schema });
    } else {
      equal.scopes.push(scope);
    }
  }

  const store = await readSavedOptions(locationsFor("user", cwd));
  const lists = declarations.map(({ scopes, owner, schema }) => ({
    scopes,
    options: optionStatesOf(schema, store.of(owner)),
  }));
  const unread = new Set(declarations.flatMap(({ owner }) => unreadFilesOf(store.of(owner))));
  notifyPluginOptions(ctx, run, {
    kind: "plugin-options",
    plugin: id,
    lists,
    unread: OPTION_STORE_FILES.filter((file) => unread.has(file)),
  });
}
