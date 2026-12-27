// orchestrators/plugin/configure.ts
//
// D-PO1-07: `/claude:plugin configure` saves option values of one plugin.
// `savePluginOptions` judges the pairs, saves each value in its file, and brings
// the plugin's MCP servers up to date. This module turns its answer into rows:
// one for each scope that has the plugin, or the one row that says why a value
// was not saved. A save that stopped between the two files is one failed row
// too, because the command did not do all that the user asked (D-PO4-03). A
// scope whose servers could not follow gets a warning, and the values stay
// saved.
//
// No message repeats a value that the user typed or saved (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import { locationsFor } from "../../persistence/locations.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
import { CauseListError } from "../../shared/errors.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { notifyWriteRefusal } from "../reconcile/config-setting.ts";

import {
  CONFIGURE_CONTEXT,
  configuredRow,
  configureFailedRow,
  unsyncedRow,
  type ConfigureMsg,
} from "./configure.messaging.ts";
import { savePluginOptions } from "./option-save.ts";

import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  OptionSaveAnswer,
  OptionSaveRequest,
  SavedScope,
  SyncPluginServers,
} from "./option-save.ts";

/** One `configure` command: the pairs to save, and where its result goes. */
export interface ConfigurePluginOptions extends OptionSaveRequest {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
}

/** A row, and the scope whose block it stands in. */
interface ScopedRow {
  readonly scope: Scope;
  readonly row: ConfigureMsg;
}

/** The row of one scope that has the plugin, after a save. */
function savedRow(plugin: string, { scope, version, enabled, failure }: SavedScope): ScopedRow {
  const row = configuredRow(plugin, scope, version, enabled);
  return {
    scope,
    row: failure === undefined ? row : unsyncedRow(row, scope, failure.reason, failure.error),
  };
}

/** The rows of a save, or the one row of a save that was refused or stopped halfway. */
function answerRows(
  plugin: string,
  answer: Exclude<OptionSaveAnswer, { kind: "not-written" }>,
): readonly ScopedRow[] {
  if (answer.kind === "saved") {
    return answer.scopes.map((saved) => savedRow(plugin, saved));
  }

  const { scope, reason, sentences } = answer;
  const cause = sentences.length === 0 ? undefined : new CauseListError(sentences);
  return [{ scope, row: configureFailedRow(plugin, scope, reason, cause) }];
}

/**
 * Saves the option values of `pairs` for one installed plugin, and sends one row
 * for each scope that has the plugin, or one row that says why a value was not
 * saved. The sentences about a save follow the rows, and then the notices about
 * the plugin's MCP servers (D-PO1-07). A plugin with no record and a held lock
 * have their row in the user scope, whose lock and file it is.
 */
export async function configurePlugin(
  request: ConfigurePluginOptions,
  sync?: SyncPluginServers,
): Promise<void> {
  const { ctx, run, cwd, plugin, marketplace } = request;
  const answer = await savePluginOptions(request, sync);
  if (answer.kind === "not-written") {
    notifyWriteRefusal({ ctx, run }, locationsFor("user", cwd), answer.refusal);
    return;
  }

  const blocks = answerRows(plugin, answer)
    .map(({ scope, row }) => ({ name: marketplace, scope, plugins: [row] }))
    .sort(compareByNameThenScope);
  // One call is one operation, so two rows of one plugin get no tally.
  notifyWithContext(
    ctx,
    run,
    CONFIGURE_CONTEXT,
    blocks,
    undefined,
    "single",
    answer.kind === "saved" && answer.advisories !== undefined
      ? { advisories: answer.advisories }
      : {},
  );
  notifyMcpConfigNotices(ctx, run, answer.kind === "saved" ? answer.notices : []);
}
