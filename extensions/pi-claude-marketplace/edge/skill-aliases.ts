import { randomUUID } from "node:crypto";

import { projectScopeLoads } from "../orchestrators/scope-roots.ts";
import { aliasPiName } from "../orchestrators/skill-alias-state.ts";
import { NO_SKILL_HOOK_STARTER } from "../orchestrators/skill-hooks.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyUsageError } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";
import { reloadCommandFor } from "../shared/session-host.ts";

import { runTypedFork } from "./fork-output.ts";
import { finishedTransform } from "./input-transform.ts";
import { resolveRunModel } from "./run-model.ts";

import type { ForkRunner } from "../orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../orchestrators/run-settings/run-record.ts";
import type {
  AliasMenuText,
  PluginAliasTarget,
  PluginNamesCache,
} from "../orchestrators/skill-alias-state.ts";
import type { SkillHookStarter } from "../orchestrators/skill-hooks.ts";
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
  PiModel,
} from "../platform/pi-api.ts";
import type { ForkSubject } from "./fork-output.ts";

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

/**
 * Checks whether `alias` is a command's name with only the separators changed.
 * Pi joins a command's name with dots on Windows, where the alias has colons.
 */
function isRespelledCommand(alias: string, target: PluginAliasTarget): boolean {
  return (
    target.kind === "command" && target.name.replaceAll(".", ":") === alias.replaceAll(".", ":")
  );
}

/**
 * Adds the matching aliases to Pi's own suggestions. The rows of a skill's
 * aliases take the place of Pi's `skill:` row of it, so the menu does not list
 * the skill in two forms; any other alias follows Pi's rows. An alias that only
 * respells a command that Pi lists is left out. An alias typed in full goes
 * first, because Enter runs the first row.
 */
function mergeAliasSuggestions(
  typed: string,
  suggestions: Suggestions,
  aliases: Iterable<[string, PluginAliasTarget]>,
): Suggestions {
  const query = typed.slice(1).toLowerCase();
  const nativeItems = suggestions?.items ?? [];
  const nativeRanks = new Map(nativeItems.map((item, index) => [item.value, index]));
  const matches = [...aliases].filter(
    ([alias, target]) =>
      alias.toLowerCase().includes(query) &&
      !nativeRanks.has(alias) &&
      !(nativeRanks.has(aliasPiName(target)) && isRespelledCommand(alias, target)),
  );
  if (matches.length === 0) {
    return suggestions;
  }

  const replaced = new Set(
    matches
      .filter(([, target]) => target.kind === "skill")
      .map(([, target]) => aliasPiName(target)),
  );
  const nativeRows = nativeItems
    .map((item, rank) => ({ rank, item }))
    .filter(({ item }) => !replaced.has(item.value));
  const aliasRows = matches.map(([alias, target]) => {
    const description = menuDescription(target.menu);
    const skillRank = target.kind === "skill" ? nativeRanks.get(aliasPiName(target)) : undefined;
    return {
      rank: alias.toLowerCase() === query ? -1 : (skillRank ?? nativeItems.length),
      item: { value: alias, label: alias, ...(description !== undefined && { description }) },
    };
  });

  return {
    items: [...nativeRows, ...aliasRows]
      .sort((left, right) => left.rank - right.rank)
      .map(({ item }) => item),
    prefix: suggestions?.prefix ?? typed,
  };
}

/**
 * Pi lists templates before extension commands and skills last. Remove only
 * the plugin row when another source offers the same name. Pi uses null for
 * an empty menu.
 */
function visibleSuggestions(
  pi: ExtensionAPI,
  suggestions: Suggestions,
  hidden: ReadonlySet<string>,
): Suggestions {
  if (suggestions === null || hidden.size === 0) {
    return suggestions;
  }

  const skillsEnabled = pi.getSettings().enableSkillCommands !== false;
  const rows = new Map<string, number>();
  for (const [index, { value }] of suggestions.items.entries()) {
    const command = `command:${value}`;
    if (hidden.has(command) && !rows.has(command)) {
      rows.set(command, index);
    }

    if (skillsEnabled && value.startsWith("skill:") && hidden.has(value)) {
      rows.set(value, index);
    }
  }

  const removed = new Set(rows.values());
  const items = suggestions.items.filter((_, index) => !removed.has(index));
  return items.length === 0 ? null : { ...suggestions, items };
}

/** The menu key of an alias target in the plugin name table. */
function menuKey(target: PluginAliasTarget): string {
  return target.kind === "skill" ? aliasPiName(target) : `command:${target.name}`;
}

function refusedToken(
  token: string,
  alias: PluginAliasTarget | undefined,
  hidden: ReadonlySet<string>,
): boolean {
  return (
    hidden.has(`command:${token}`) ||
    (token.startsWith("skill:") && hidden.has(token)) ||
    (alias !== undefined && hidden.has(menuKey(alias)))
  );
}

/** Wraps Pi's suggestions with the skill and command aliases, qualified and bare. */
function aliasProvider(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  current: AutocompleteProvider,
  names: PluginNamesCache,
): AutocompleteProvider {
  return {
    getSuggestions: async (lines, line, col, options) => {
      const suggestions = await current.getSuggestions(lines, line, col, options);
      // Pi's own provider also ignores spaces before the slash, and completes a
      // file path instead of a command when `force` is set.
      const typed = (lines[line] ?? "").slice(0, col).trimStart();
      if (options.force === true || !typed.startsWith("/") || typed.includes(" ")) {
        return suggestions;
      }

      // A table that cannot be loaded adds no suggestion, so Pi's stay.
      // ISO-04: a shared store's aliases are the user scope's.
      try {
        const cwd = ctx.cwd;
        const { aliases, notUserInvocable } = await names.get(
          cwd,
          await projectScopeLoads(cwd, ctx.isProjectTrusted()),
        );
        const visible = visibleSuggestions(pi, suggestions, notUserInvocable);
        // Enter submits the first suggestion. At a complete refused name,
        // keep an exact native match but never substitute a longer command.
        const token = typed.slice(1);
        const exact = aliases.get(token);
        if (refusedToken(token, exact, notUserInvocable)) {
          return visible?.items[0]?.value === token ? visible : null;
        }

        if (typed.startsWith("/skill:")) {
          return visible;
        }

        const offered = [...aliases].filter(([, target]) => !notUserInvocable.has(menuKey(target)));
        return mergeAliasSuggestions(typed, visible, offered);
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
 * reaches the model. FMRUN-01: a skill with run settings starts them at the
 * user message that holds the returned text, on `target` when the typed skill
 * names a model that can run (FMRUN-05).
 */
function inputResult(
  outcome: SkillInvocationOutcome,
  event: InputEvent,
  record: Pick<RunRecord, "expect">,
  reportAbort: (message: string) => void,
  target?: PiModel,
): InputEventResult {
  switch (outcome.kind) {
    case "ok": {
      const result = finishedTransform(outcome.text, event);
      if (outcome.settings !== undefined) {
        record.expect(result.text, outcome.settings, target);
      }

      return result;
    }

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
 * FMRUN-04: a skill that forks runs through `forks`, with the inline run as
 * its fallback. D-RG10-01: a skill that runs inline starts its frontmatter
 * hooks through `startHooks`.
 */
export function registerSkillAliases(
  pi: ExtensionAPI,
  record: Pick<RunRecord, "expect">,
  forks: ForkRunner,
  names: PluginNamesCache,
  invokeSkill: (request: SkillInvocationRequest) => Promise<SkillInvocationOutcome>,
  createInvocationId: () => string = randomUUID,
  startHooks: SkillHookStarter = NO_SKILL_HOOK_STARTER,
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
    ctx.ui.addAutocompleteProvider((current) => aliasProvider(pi, ctx, current, names));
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
    const typed = `/${token}`;
    const { cwd, mode } = ctx;
    const piTrusts = ctx.isProjectTrusted();
    const sessionId = ctx.sessionManager.getSessionId();
    // ISO-04: a project of a shared store is not loaded, so its skills read as
    // the user scope's.
    const projectTrusted = await projectScopeLoads(cwd, piTrusts);
    let outcome: SkillInvocationOutcome;
    try {
      outcome = await invokeSkill({
        commands,
        generatedName,
        typed,
        args: event.text.slice(token.length + 1).trim(),
        cwd,
        projectTrusted,
        sessionId,
        thinkingLevel: pi.getThinkingLevel(),
        reloadCommand: reloadCommandFor(mode, ctx),
      });
    } catch (error) {
      outcome = { kind: "abort", message: errorMessage(error) };
    }

    const inline = (target?: PiModel): InputEventResult =>
      inputResult(
        outcome,
        event,
        record,
        (message) => {
          reportAbort(ctx, message);
        },
        target,
      );
    if (outcome.kind !== "ok") {
      return inline();
    }

    // FMRUN-05 / D-RG7-01: a typed skill runs on its model, resolved once per
    // start; D-RG7-03: one that cannot run warns once. D-RG7-06: a fork's
    // child runs on it, and a fork that ends in the session runs there on it.
    const subject: ForkSubject = { kind: "skill", shown: typed, commandId: "skill" };
    const { fork, settings } = outcome;
    const model = resolveRunModel(pi, ctx, settings?.model, subject, createInvocationId);
    if (fork === undefined) {
      // D-RG10-01: this `input` handler runs after the hooks bridge's, so the
      // typed line's own UserPromptSubmit and UserPromptExpansion hooks do not
      // see the skill's hooks. A fork, its inline fallback, and an abort start
      // none.
      await startHooks.start(outcome.hooks, ctx);
      return inline(model);
    }

    try {
      return await runTypedFork(
        pi,
        ctx,
        forks,
        {
          name: generatedName,
          task: fork.task,
          fork: fork.frontmatter,
          settings,
          sessionId,
          cwd,
          projectTrusted,
          mode,
          model,
        },
        subject,
        () => inline(model),
        createInvocationId,
      );
    } catch (error) {
      reportAbort(ctx, errorMessage(error));
      return { action: "handled" };
    }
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
