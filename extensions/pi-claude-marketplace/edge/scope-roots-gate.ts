// edge/scope-roots-gate.ts
//
// ISO-01, ISO-03, D-SI-01: while this project's `.pi` folder is, or may be,
// the Pi agent folder, the two scopes share one record store, so a command
// that writes one scope also writes the other. Every such command refuses
// before its handler runs, for both scopes, and the refusal names the way out.
// A command that only reads warns once and then reads the user scope only. A
// command the tables below do not name refuses (default deny). The gate runs
// before the generation gate, so a shared store of another generation reports
// the overlap first. It computes the relation afresh for each command from the
// command's own working folder, takes no lock, and writes nothing.

import { scopeRootsProbe } from "../orchestrators/scope-roots.ts";
import { otherGenerationScopes } from "../orchestrators/state-generation.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import {
  notifyScopeRootsRefused,
  notifyScopeRootsShared,
} from "../shared/notification-dispatch.ts";

import { tokenizeArgs } from "./args.ts";

import type { ExtensionCommandContext } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { CommandId, ScopeReadView, SelectedCommandRoute } from "./router.ts";

// Help reads no state, and reload only asks Pi to reload; the load that
// follows reads the scopes on its own terms.
const UNGATED_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "plugin help",
  "plugin errors",
  "marketplace help",
  "plugin reload",
]);

// The commands that never write a scope's records, config, or files.
const READ_ONLY_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "plugin list",
  "plugin search",
  "plugin pending",
  "marketplace list",
  "marketplace info",
]);

// The commands that only read unless one of their tokens asks for a write:
// `info --fetch` fills the clone cache, and `autoapply on|off|inherit` changes a setting.
const WRITING_TOKENS: ReadonlyMap<CommandId, ReadonlySet<string>> = new Map<
  CommandId,
  ReadonlySet<string>
>([
  ["plugin info", new Set(["--fetch"])],
  ["plugin autoapply", new Set(["on", "off", "inherit"])],
]);

// In a shared store, the read view limits `configure` to listing options.
// Any second token can be a pair to save.
const CONFIGURE_COMMAND_ID: CommandId = "plugin configure";

const USER_VIEW: ScopeReadView = { scope: "user" };

/** A form submits its edits through its handler, so its arguments can be empty even on Save. */
export type GatedCommandRoute = SelectedCommandRoute & { readonly writeIntent?: true };

function isReadOnly(commandId: CommandId, args: string): boolean {
  if (READ_ONLY_COMMAND_IDS.has(commandId)) {
    return true;
  }

  const tokens = tokenizeArgs(args);
  if (commandId === CONFIGURE_COMMAND_ID) {
    return tokens.length <= 1;
  }

  const writing = WRITING_TOKENS.get(commandId);
  return writing !== undefined && tokens.every((token) => !writing.has(token.value));
}

// ISO-03: a probe that throws cannot tell two folders apart, so the command
// runs as if they may be one.
async function relationOf(
  cwd: string,
  probe: typeof scopeRootsProbe,
): Promise<Awaited<ReturnType<typeof scopeRootsProbe>>["kind"]> {
  try {
    return (await probe(cwd)).kind;
  } catch (error: unknown) {
    hookDebugLog(`scope roots check failed: ${errorMessage(error)}`, "state");
    return "uncertain";
  }
}

/**
 * Runs `dispatch` with no view while the scope roots are two folders.
 * Otherwise a read-only command warns once and runs with the user view, and
 * any other command emits one refusal as its outcome. A usage error and an
 * ungated command run with no probe.
 */
export async function runThroughScopeRootsGate(
  route: GatedCommandRoute,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  dispatch: (view?: ScopeReadView) => Promise<void>,
  probe: typeof scopeRootsProbe = scopeRootsProbe,
): Promise<void> {
  if (!("handler" in route) || UNGATED_COMMAND_IDS.has(route.commandId)) {
    return dispatch();
  }

  const relation = await relationOf(ctx.cwd, probe);
  if (relation === "distinct") {
    return dispatch();
  }

  if (route.writeIntent !== true && isReadOnly(route.commandId, route.args)) {
    notifyScopeRootsShared(ctx, run, relation);
    return dispatch(USER_VIEW);
  }

  notifyScopeRootsRefused(ctx, run, relation);
}

/**
 * ISO-01, GEN-03: the generation probe of a command. With a view, the project
 * scope is the user scope or may be, so only the user scope is probed.
 */
export function generationProbeFor(
  view: ScopeReadView | undefined,
  probe: typeof otherGenerationScopes = otherGenerationScopes,
): typeof otherGenerationScopes {
  if (view === undefined) {
    return probe;
  }

  return (cwd) => probe(cwd, { scopes: [view.scope] });
}
