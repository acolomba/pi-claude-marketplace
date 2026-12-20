// orchestrators/skill-hooks.ts
//
// D-RG10-01 / FMRUN-06: the start of a plugin skill's frontmatter hooks. The
// start reader (`skillHooksStartOf`) takes what a start needs from the
// skill's staged frontmatter; the starter finds the skill's plugin record in
// the scope that staged the file and hands the record's raw `hooks` value to
// the hooks routing, which parses and routes it (D-RG10-03). The trust gate
// and the off switch of the plugin's other hooks apply: a project scope is
// read only when Pi trusts the project, and a disabled plugin starts none.
// Every start of a skill whose scope is known ends the skill's earlier start,
// whatever its outcome (D-RG10-02). Every start that registers nothing writes
// one debug line, which names the skill and a reason and never a command, and
// no failure leaves the starter (NFR-2).

import path from "node:path";

import { readSkillRecord } from "../bridges/skills/skill-names.ts";
import { forkFrontmatterOf } from "../domain/fork-plan.ts";
import { asAbsolutePluginRoot } from "../domain/plugin-root.ts";
import { isRecordedButDisabled, loadState, recordedOptionsOf } from "../persistence/state-io.ts";
import { getAgentDir } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import { stagedResourcesDir } from "./skill-alias-state.ts";

import type { HooksRouting } from "../bridges/hooks/index.ts";
import type { PluginInstallRecord } from "../persistence/state-io.ts";
import type { ExtensionContext } from "../platform/pi-api.ts";
import type { Scope } from "../shared/types.ts";

/** What one start of a skill's hooks needs from the skill's staged file. */
export interface SkillHooksStart {
  /** The generated skill name, as the plugin record lists it. */
  readonly skill: string;
  /** The staged `SKILL.md`. */
  readonly file: string;
  /** The raw `hooks` value of the staged record; `undefined` when it has none. */
  readonly hooks: unknown;
  /** Whether the staged frontmatter has a `hooks` key. */
  readonly declared: boolean;
}

type StarterContext = Pick<ExtensionContext, "cwd" | "isProjectTrusted">;

export interface SkillHookStarter {
  readonly start: (
    start: SkillHooksStart | undefined,
    ctx: Pick<ExtensionContext, "cwd" | "isProjectTrusted">,
  ) => Promise<void>;
}

/** D-RG10-01: a pi-subagents child starts no skill hook. */
export const NO_SKILL_HOOK_STARTER: SkillHookStarter = {
  start: () => Promise.resolve(),
};

export interface SkillHookDependencies {
  readonly loadState: (extensionRoot: string) => Promise<{
    readonly marketplaces: Readonly<
      Record<
        string,
        {
          readonly scope: Scope;
          readonly plugins: Readonly<
            Record<
              string,
              Pick<PluginInstallRecord, "resolvedSource" | "enabled" | "userConfig"> & {
                readonly resources: { readonly skills: readonly string[] };
              }
            >
          >;
        }
      >
    >;
  }>;
  readonly getAgentDir: () => string;
}

const DEFAULT_DEPENDENCIES: SkillHookDependencies = { loadState, getAgentDir };

type SkillHookState = Awaited<ReturnType<SkillHookDependencies["loadState"]>>;

/**
 * D-RG10-01: the start of a skill's hooks that its staged frontmatter gives,
 * or `undefined` when there is nothing to start: the frontmatter has no
 * `hooks` key and the record holds no `hooks` member.
 */
export function skillHooksStartOf(
  skill: string,
  file: string,
  frontmatter: Readonly<Record<string, unknown>>,
): SkillHooksStart | undefined {
  // D-RG10-01: a skill whose frontmatter forks starts no hooks on any path.
  if (forkFrontmatterOf(frontmatter) !== undefined) {
    return undefined;
  }

  const record = readSkillRecord(frontmatter);
  const declared = Object.hasOwn(frontmatter, "hooks");
  if (!declared && (record === undefined || !Object.hasOwn(record, "hooks"))) {
    return undefined;
  }

  return { skill, file, hooks: record?.hooks, declared };
}

type StarterRouting = Pick<HooksRouting, "startSkillHooks" | "endSkillHooks" | "pluginHookDrops">;

interface FoundScope {
  readonly scope: Scope;
  readonly root: string;
}

/**
 * The scope whose staged skills directory holds the skill's own `SKILL.md`,
 * found by path alone; the caller applies the trust gate.
 */
function scopeOf(
  start: SkillHooksStart,
  ctx: StarterContext,
  dependencies: SkillHookDependencies,
): FoundScope | undefined {
  const scopes = [
    { scope: "user" as const, root: dependencies.getAgentDir() },
    { scope: "project" as const, root: path.join(ctx.cwd, ".pi") },
  ];
  const file = path.resolve(start.file);
  return scopes.find(
    ({ root }) => file === path.resolve(stagedResourcesDir(root, "skill"), start.skill, "SKILL.md"),
  );
}

/** The plugin of `scope` whose record lists `skill`, as the hooks hydrate reads a record. */
function pluginOf(state: SkillHookState, scope: Scope, skill: string) {
  for (const [marketplace, record] of Object.entries(state.marketplaces)) {
    if (record.scope !== scope) {
      continue;
    }

    for (const [pluginId, plugin] of Object.entries(record.plugins)) {
      if (plugin.resources.skills.includes(skill)) {
        return { marketplace, pluginId, plugin };
      }
    }
  }

  return undefined;
}

/**
 * The reason of a start whose routing registered nothing, or `undefined` when
 * it registered, when the hooks parser wrote the line, or when the skill
 * declares no hooks. D-RG10-02: a skill that declares hooks its staged record
 * does not hold was staged by an earlier release.
 */
function outcomeReason(
  start: SkillHooksStart,
  plugin: string,
  outcome: ReturnType<HooksRouting["startSkillHooks"]>,
): string | undefined {
  if (start.hooks === undefined) {
    return start.declared
      ? `the skill declares hooks that its staged copy does not hold; run /claude:plugin reinstall ${plugin}, or update the plugin to a new version, to stage them`
      : undefined;
  }

  return outcome.kind === "none" ? outcome.reason : undefined;
}

function failedReason(error: unknown): string {
  // T-10-12: the error's name only, as its message may hold a command.
  return `the start failed (${error instanceof Error ? error.name : "not an Error"})`;
}

/** One start in a known scope; its answer is as `startOnce`'s. */
async function startInScope(
  start: SkillHooksStart,
  found: FoundScope,
  ctx: StarterContext,
  routing: StarterRouting,
  dependencies: SkillHookDependencies,
): Promise<string | undefined> {
  const end = (reason: string): string => {
    routing.endSkillHooks(found.scope, start.skill);
    return reason;
  };

  if (found.scope === "project" && !ctx.isProjectTrusted()) {
    return end("Pi does not trust the project");
  }

  // D-RG10-02: taken before the read, so a plugin drop during the read makes
  // the routing refuse the start.
  const drops = routing.pluginHookDrops();
  const state = await dependencies.loadState(path.join(found.root, "pi-claude-marketplace"));
  const owner = pluginOf(state, found.scope, start.skill);
  if (owner === undefined) {
    return end(`no plugin of the ${found.scope} scope lists it`);
  }

  const plugin = `${owner.pluginId}@${owner.marketplace}`;
  if (isRecordedButDisabled(owner.plugin)) {
    return end(`its plugin ${plugin} is disabled`);
  }

  const outcome = routing.startSkillHooks({
    scope: found.scope,
    marketplace: owner.marketplace,
    pluginId: owner.pluginId,
    skill: start.skill,
    resolvedSource: asAbsolutePluginRoot(owner.plugin.resolvedSource),
    options: recordedOptionsOf(owner.plugin),
    hooks: start.hooks,
    cwd: ctx.cwd,
    drops,
  });
  return outcomeReason(start, plugin, outcome);
}

/** One start; its answer is the reason it registered nothing, if one is to be written. */
async function startOnce(
  start: SkillHooksStart,
  ctx: StarterContext,
  routing: StarterRouting,
  dependencies: SkillHookDependencies,
): Promise<string | undefined> {
  const found = scopeOf(start, ctx, dependencies);
  if (found === undefined) {
    // No scope is known, so no earlier start of the skill can be named.
    return "its file lies under no scope's staged skills directory";
  }

  try {
    return await startInScope(start, found, ctx, routing, dependencies);
  } catch (error) {
    routing.endSkillHooks(found.scope, start.skill);
    return failedReason(error);
  }
}

/**
 * D-RG10-01: the starter of a typed or read skill's hooks over the hooks
 * routing. The input it gives the routing names the plugin as the plugin's
 * own hooks hydrate does, so a dedupe sees the same plugin.
 */
export function createSkillHookStarter(
  routing: Pick<HooksRouting, "startSkillHooks" | "endSkillHooks" | "pluginHookDrops">,
  dependencies: SkillHookDependencies = DEFAULT_DEPENDENCIES,
): SkillHookStarter {
  return {
    async start(start, ctx) {
      if (start === undefined) {
        return;
      }

      let reason: string | undefined;
      try {
        reason = await startOnce(start, ctx, routing, dependencies);
      } catch (error) {
        reason = failedReason(error);
      }

      if (reason !== undefined) {
        hookDebugLog(`skill ${start.skill} starts no hooks: ${reason}`, "skill-hooks");
      }
    },
  };
}
