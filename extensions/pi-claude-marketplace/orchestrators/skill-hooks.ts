// orchestrators/skill-hooks.ts
//
// D-RG10-01 / FMRUN-06: the start of a plugin skill's frontmatter hooks. The
// start reader (`skillHooksStartOf`) takes what a start needs from the
// skill's staged frontmatter; the starter finds the skill's plugin record in
// the scope that staged the file and hands the record's raw `hooks` value to
// the hooks routing, which parses and routes it (D-RG10-03). The trust gate
// and the off switch of the plugin's other hooks apply: a project scope is
// read only when Pi trusts the project, and a disabled plugin starts none.

import path from "node:path";

import { readSkillRecord } from "../bridges/skills/skill-names.ts";
import { forkFrontmatterOf } from "../domain/fork-plan.ts";
import { asAbsolutePluginRoot } from "../domain/plugin-root.ts";
import { isRecordedButDisabled, loadState, recordedOptionsOf } from "../persistence/state-io.ts";
import { getAgentDir } from "../platform/pi-api.ts";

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

/** The scope whose staged skills directory holds the skill's own `SKILL.md`. */
function scopeOf(
  start: SkillHooksStart,
  ctx: Pick<ExtensionContext, "cwd" | "isProjectTrusted">,
  dependencies: SkillHookDependencies,
): { readonly scope: Scope; readonly root: string } | undefined {
  const scopes = [
    { scope: "user" as const, root: dependencies.getAgentDir() },
    ...(ctx.isProjectTrusted()
      ? [{ scope: "project" as const, root: path.join(ctx.cwd, ".pi") }]
      : []),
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
 * D-RG10-01: the starter of a typed or read skill's hooks over the hooks
 * routing. The input it gives the routing names the plugin as the plugin's
 * own hooks hydrate does, so a dedupe sees the same plugin.
 */
export function createSkillHookStarter(
  routing: Pick<HooksRouting, "startSkillHooks">,
  dependencies: SkillHookDependencies = DEFAULT_DEPENDENCIES,
): SkillHookStarter {
  return {
    async start(start, ctx) {
      if (start === undefined) {
        return;
      }

      const found = scopeOf(start, ctx, dependencies);
      if (found === undefined) {
        return;
      }

      const state = await dependencies.loadState(path.join(found.root, "pi-claude-marketplace"));
      const owner = pluginOf(state, found.scope, start.skill);
      if (owner === undefined || isRecordedButDisabled(owner.plugin)) {
        return;
      }

      routing.startSkillHooks({
        scope: found.scope,
        marketplace: owner.marketplace,
        pluginId: owner.pluginId,
        skill: start.skill,
        resolvedSource: asAbsolutePluginRoot(owner.plugin.resolvedSource),
        options: recordedOptionsOf(owner.plugin),
        hooks: start.hooks,
        cwd: ctx.cwd,
      });
    },
  };
}
