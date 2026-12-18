import { randomUUID } from "node:crypto";

import { projectScopeLoads } from "../orchestrators/scope-roots.ts";
import { createPluginNamesCache, loadPluginNames } from "../orchestrators/skill-alias-state.ts";
import { invokeBridgedSkill } from "../orchestrators/skill-invocation.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyUsageError } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";
import { reloadCommandFor } from "../shared/session-host.ts";

import { finishedTransform } from "./input-transform.ts";

import type {
  AliasMenuText,
  PluginAliasTarget,
  PluginNamesCache,
} from "../orchestrators/skill-alias-state.ts";
import type {
  SkillInvocationOutcome,
  SkillInvocationRequest,
} from "../orchestrators/skill-invocation.ts";
import type {
  AutocompleteProvider,
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
} from "../platform/pi-api.ts";

type Suggestions = Awaited<ReturnType<AutocompleteProvider["getSuggestions"]>>;

// D-PG11-09: pi-tui 1.5.0 joins a command's argument hint and description
// with an em dash between spaces. It stays escaped because the
// fix-unicode-dashes hook rewrites a literal one.
const HINT_SEPARATOR = " \u2014 ";

/**
 * D-PG11-09: the description of an alias suggestion, built as pi-tui 1.5.0
 * builds a native command's: the hint and the description joined, or either
 * part alone.
 */
function menuDescription({ description, argumentHint }: AliasMenuText): string | undefined {
  if (argumentHint === undefined) {
    return description;
  }

  return description === undefined
    ? argumentHint
    : `${argumentHint}${HINT_SEPARATOR}${description}`;
}

/** Adds unclaimed skill aliases alongside Pi's native suggestions. */
function appendAliasSuggestions(
  typed: string,
  suggestions: Suggestions,
  aliases: Iterable<[string, PluginAliasTarget]>,
): Suggestions {
  const query = typed.slice(1).toLowerCase();
  const nativeItems = suggestions?.items ?? [];
  const existing = new Set(nativeItems.map((item) => item.value));
  const matches = [...aliases].filter(
    ([alias]) => alias.toLowerCase().includes(query) && !existing.has(alias),
  );

  return matches.length === 0
    ? suggestions
    : {
        items: [
          ...nativeItems,
          ...matches.map(([alias, target]) => {
            const description = menuDescription(target.menu);
            return {
              value: alias,
              label: alias,
              ...(description !== undefined && { description }),
            };
          }),
        ],
        prefix: suggestions?.prefix ?? typed,
      };
}

/** Wraps Pi's suggestions with plugin-qualified skill and command aliases. */
function aliasProvider(
  ctx: ExtensionContext,
  current: AutocompleteProvider,
  names: PluginNamesCache,
): AutocompleteProvider {
  return {
    getSuggestions: async (lines, line, col, options) => {
      const suggestions = await current.getSuggestions(lines, line, col, options);
      const typed = (lines[line] ?? "").slice(0, col);
      if (
        !typed.startsWith("/") ||
        typed.startsWith("/skill:") ||
        typed.includes(" ") ||
        !typed.includes(":")
      ) {
        return suggestions;
      }

      // A table that cannot be loaded adds no suggestion, so Pi's stay.
      // ISO-04: a shared store's aliases are the user scope's.
      try {
        const cwd = ctx.cwd;
        const { aliases } = await names.get(
          cwd,
          await projectScopeLoads(cwd, ctx.isProjectTrusted()),
        );
        return appendAliasSuggestions(typed, suggestions, aliases.entries());
      } catch (err) {
        hookDebugLog(`alias completion skipped: ${errorMessage(err)}`, "skills");
        return suggestions;
      }
    },
    applyCompletion: (lines, line, col, item, prefix) =>
      current.applyCompletion(lines, line, col, item, prefix),
    shouldTriggerFileCompletion: (lines, line, col) =>
      current.shouldTriggerFileCompletion?.(lines, line, col) ?? true,
  };
}

/**
 * D-CF2-06: maps an invocation outcome onto Pi's input result. T-01-24: an
 * aborted invocation is reported to the user and handled, so nothing of it
 * reaches the model.
 */
function inputResult(
  outcome: SkillInvocationOutcome,
  event: InputEvent,
  reportAbort: (message: string) => void,
): InputEventResult {
  switch (outcome.kind) {
    case "ok":
      return finishedTransform(outcome.text, event);
    case "abort":
      reportAbort(outcome.message);
      return { action: "handled" };
    case "not-bridged":
      return { action: "continue" };
  }
}

/**
 * D-CF2-02: the typed line with a command alias replaced by the command's Pi
 * name. The command invocation handler, registered after this one, fills it.
 */
function commandAliasResult(name: string, token: string, event: InputEvent): InputEventResult {
  return {
    action: "transform",
    text: `/${name}${event.text.slice(token.length + 1)}`,
    ...(event.images !== undefined && { images: event.images }),
  };
}

/**
 * D-CF2-05 / D-CF2-06: resolves a typed `/skill:` token or plugin-qualified
 * alias, from interactive or RPC input, and sends a bridged skill through the
 * invocation; `extension` input passes through unchanged. D-CF2-02: a command
 * alias becomes the command's own name, for the command invocation handler.
 */
export function registerSkillAliases(
  pi: ExtensionAPI,
  names: PluginNamesCache = createPluginNamesCache(pi, loadPluginNames),
  invokeSkill: (
    request: SkillInvocationRequest,
  ) => Promise<SkillInvocationOutcome> = invokeBridgedSkill,
  createInvocationId: () => string = randomUUID,
): void {
  // A skill abort is a `usage-error` of the command `skill`, so RPC and JSON
  // clients receive it as a `claude-plugin` entry with that origin.
  const reportAbort = (ctx: ExtensionContext, message: string): void => {
    const run = openNotificationRun(pi, {
      kind: "command",
      commandId: "skill",
      invocationId: createInvocationId(),
    });
    notifyUsageError(ctx, run, { message, usage: "" });
  };

  pi.on("session_start", (_event, ctx) => {
    names.clear();
    ctx.ui.addAutocompleteProvider((current) => aliasProvider(ctx, current, names));
  });

  // D-CF2-05: one path for a `/skill:` token and for every alias the table
  // resolves, qualified or bare, from interactive and RPC input alike. An
  // unexpected failure is reported and the prompt handled: Pi would otherwise
  // send its own expansion, with the `!` commands not run, or the literal
  // alias text to the model.
  const invoke = async (
    generatedName: string,
    token: string,
    commands: ReturnType<ExtensionAPI["getCommands"]>,
    event: InputEvent,
    ctx: ExtensionContext,
  ): Promise<InputEventResult> => {
    let outcome: SkillInvocationOutcome;
    try {
      // ISO-04: a project of a shared store is not loaded, so its skills
      // read as the user scope's.
      const cwd = ctx.cwd;
      const projectTrusted = await projectScopeLoads(cwd, ctx.isProjectTrusted());
      outcome = await invokeSkill({
        commands,
        generatedName,
        typed: `/${token}`,
        args: event.text.slice(token.length + 1).trim(),
        cwd,
        projectTrusted,
        sessionId: ctx.sessionManager.getSessionId(),
        thinkingLevel: pi.getThinkingLevel(),
        reloadCommand: reloadCommandFor(ctx.mode, ctx),
      });
    } catch (error) {
      outcome = { kind: "abort", message: errorMessage(error) };
    }

    return inputResult(outcome, event, (message) => {
      reportAbort(ctx, message);
    });
  };

  pi.on("input", (event, ctx) => {
    if (event.source === "extension") {
      return { action: "continue" };
    }

    const token = /^\/(\S+)(?=\s|$)/.exec(event.text)?.[1];
    if (token === undefined) {
      return { action: "continue" };
    }

    const commands = pi.getCommands();
    if (commands.some((command) => command.source !== "skill" && command.name === token)) {
      return { action: "continue" };
    }

    if (token.startsWith("skill:")) {
      return invoke(token.slice("skill:".length), token, commands, event, ctx);
    }

    // D-CF2-02 residual: a bare alias that equals a Pi built-in command name is
    // not reserved here, because Pi does not export its built-in list.
    // A table that cannot be loaded holds no alias, so the token stays Pi's.
    const cwd = ctx.cwd;
    const table = projectScopeLoads(cwd, ctx.isProjectTrusted()).then((projectLoads) =>
      names.get(cwd, projectLoads),
    );
    return table.then(
      ({ aliases }) => {
        const target = aliases.get(token);
        if (target === undefined) {
          return { action: "continue" };
        }

        return target.kind === "skill"
          ? invoke(target.generatedName, token, commands, event, ctx)
          : commandAliasResult(target.name, token, event);
      },
      (err: unknown): InputEventResult => {
        hookDebugLog(`alias input skipped: ${errorMessage(err)}`, "skills");
        return { action: "continue" };
      },
    );
  });
}
