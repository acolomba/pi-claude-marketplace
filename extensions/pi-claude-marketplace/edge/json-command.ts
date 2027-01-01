import { notifyCommandJson } from "../shared/notification-dispatch.ts";
import { rowId } from "../shared/notification-json.ts";

import { tokenizeArgs } from "./args.ts";
import { CONFIG_FLAG } from "./flag-catalog.ts";

import type { NotificationContext } from "../platform/pi-api.ts";
import type { TuiPresentation } from "../shared/notification-dispatch.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { CommandId, SelectedCommandRoute } from "./router.ts";

const JSON_COMMANDS: ReadonlySet<CommandId> = new Set([
  "plugin install",
  "plugin update",
  "plugin uninstall",
  "plugin enable",
  "plugin disable",
  "plugin list",
  "plugin configure",
  "marketplace add",
  "marketplace list",
  "marketplace update",
  "marketplace remove",
]);

function pluginFields(items: readonly TuiPresentation[], args: readonly string[]): object {
  const rows = items.flatMap(({ presentation }) =>
    presentation.kind === "cascade"
      ? presentation.marketplaces.flatMap((mp) =>
          mp.plugins.map((row) => ({
            pluginId: rowId(row, mp),
            scope: "scope" in row ? row.scope : mp.scope,
            row,
          })),
        )
      : [],
  );
  // Cascade dependencies have qualified names and may sort after the root.
  const target =
    rows.find(({ pluginId }) => args.includes(pluginId)) ??
    rows.find(({ row }) => args.includes(row.name)) ??
    rows.find(({ row }) => !row.name.includes("@")) ??
    rows.at(-1);
  if (target === undefined || args.includes("--all") || args.includes("-a")) {
    return {};
  }

  const { pluginId, scope, row } = target;
  const alreadyInGoalState =
    row.reasons.includes("already disabled") || row.reasons.includes("already enabled");
  return {
    plugin: args.includes(row.name) ? row.name : pluginId,
    pluginId,
    scope,
    ...(alreadyInGoalState && {
      outcome: "failed",
      failureCode: "already_in_goal_state",
      alreadyInGoalState,
    }),
    ...(row.reasons.includes("not installed") && {
      outcome: "failed",
      failureCode: "not_installed",
    }),
    ...(row.status === "uninstalled" && { keptData: row.reasons.includes("data kept") }),
    ...(row.reasons.includes("up-to-date") && { updateOutcome: "up_to_date" }),
  };
}

function commandResult(
  command: string,
  items: readonly TuiPresentation[],
  args: readonly string[],
): object {
  const failed =
    !items.some((item) => item.isOutcome) || items.some((item) => item.severity === "error");
  const message = items.map((item) => item.text).join("\n");
  const result = { command, outcome: failed ? "failed" : "ok", message };
  if (command.startsWith("marketplace-")) {
    const names = items.flatMap(({ presentation }) =>
      presentation.kind === "cascade" ? presentation.marketplaces.map((mp) => mp.name) : [],
    );
    return { ...result, ...(names.length === 1 && { marketplace: names[0] }) };
  }

  const options = items.find((item) => item.presentation.kind === "plugin-options");
  return {
    ...result,
    ...pluginFields(items, args),
    ...(options && { options: options.presentation }),
  };
}

/** Captures the gate and the handler together so refusals also return one JSON value. */
export async function runJsonCommand(
  route: SelectedCommandRoute,
  ctx: NotificationContext,
  run: NotificationRun,
  execute: (route: SelectedCommandRoute, run: NotificationRun) => Promise<void>,
  requestedBeforeRedaction = false,
): Promise<void> {
  if (!("args" in route) || !JSON_COMMANDS.has(route.commandId)) {
    return execute(route, run);
  }

  const tokens = tokenizeArgs(route.args);
  const flags = tokens.filter((token) => token.value === "--json");
  if (!requestedBeforeRedaction && flags.length === 0) {
    return execute(route, run);
  }

  let args = route.args;
  for (const flag of flags.reverse()) {
    // A missing value must stay missing when the JSON flag is removed.
    const previous = tokens[tokens.indexOf(flag) - 1]?.value;
    if (previous === CONFIG_FLAG || previous === "--marketplace" || previous === "--scope") {
      continue;
    }

    args = args.slice(0, flag.start) + args.slice(flag.end);
  }

  const command = route.commandId.replace(/^plugin /u, "").replace(" ", "-");
  const jsonResult: NonNullable<NotificationRun["jsonResult"]> = { items: [] };
  let result: object;
  try {
    await execute({ ...route, args: args.trim() }, { ...run, jsonResult });
    result =
      jsonResult.inventory ??
      commandResult(
        command,
        jsonResult.items,
        tokens.map((token) => token.value),
      );
  } catch {
    result = { command, outcome: "failed", message: "Command failed unexpectedly." };
  }

  notifyCommandJson(ctx, run, result);
}
