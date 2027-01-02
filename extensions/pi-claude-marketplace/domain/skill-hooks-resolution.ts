// D-RG10-05: use staging's discovery so a shadowed or duplicate skill cannot
// make a plugin partial. Only dropped events, groups and handlers count.
// readSkillHooks filters out events Claude Code never runs from a skill.

import path from "node:path";

import { stripBom } from "../shared/bom.ts";

import { recordMcpToolHook } from "./components/hooks/mcp-tool-need.ts";
import { matcherMismatchedHooks } from "./components/hooks/partition.ts";
import { recordAgentHook } from "./components/hooks/pi-subagents-need.ts";
import { forkFrontmatterOf } from "./fork-plan.ts";
import { httpHookHosts, type HooksResolution } from "./hooks-resolution.ts";
import { discoverPluginSkills } from "./skill-discovery.ts";
import { readSkillHooks } from "./skill-hooks.ts";
import { parseSkillSourceFrontmatter } from "./skill-source-frontmatter.ts";

import type { ComponentPathResolution } from "./component-paths.ts";
import type { HooksConfig } from "./components/hooks/schema.ts";

async function skillHooksValue(
  skillFile: string,
  readFileText: (file: string) => Promise<string>,
): Promise<unknown> {
  try {
    const source = await readFileText(skillFile);
    const { frontmatter } = parseSkillSourceFrontmatter(stripBom(source)).parsed;
    if (forkFrontmatterOf(frontmatter) !== undefined) {
      return undefined;
    }

    return Object.hasOwn(frontmatter, "hooks") ? frontmatter.hooks : undefined;
  } catch {
    // Staging reports unreadable or malformed skills.
    return undefined;
  }
}

// HEVT-02 / D-RG3-02: one call for all skills, so their regular expressions
// share one time limit. A skill never runs a Notification hook (D-RG10-03).
function recordMatcherMismatches(
  resolution: HooksResolution,
  skillHooks: readonly HooksConfig[],
): void {
  const mismatched = matcherMismatchedHooks({
    PreModelSwitch: skillHooks.flatMap((hooks) => hooks.PreModelSwitch ?? []),
    PostModelSwitch: skillHooks.flatMap((hooks) => hooks.PostModelSwitch ?? []),
  });
  if (mismatched.length > 0) {
    resolution.hookMatcherMismatches ??= [];
    resolution.hookMatcherMismatches.push(...mismatched);
  }
}

/** Dropped skill hooks need consent but never signal a structural defect. */
export async function resolveSkillHooks(
  args: {
    readonly prefix: string;
    readonly pluginRoot: string;
    readonly resolution: HooksResolution & Pick<ComponentPathResolution, "componentPaths">;
  },
  readers: { readonly readFileText: (file: string) => Promise<string> },
): Promise<boolean> {
  const { prefix, pluginRoot, resolution } = args;
  const { discovered } = await discoverPluginSkills({
    pluginName: prefix,
    resolved: { pluginRoot, ...resolution },
  });
  const values = await Promise.all(
    discovered.map(({ skillDir, skillFile }) =>
      skillHooksValue(skillFile ?? path.join(skillDir, "SKILL.md"), readers.readFileText),
    ),
  );

  // Resolution needs the partition only. The runtime compiles the predicates.
  const context = { homedir: pluginRoot, cwd: pluginRoot, projectRoot: pluginRoot };
  const hosts = new Set<string>();
  const skillHooks: HooksConfig[] = [];
  for (const hooks of values) {
    if (hooks === undefined) {
      continue;
    }

    const parsed = readSkillHooks(hooks, context, (rawIf) => rawIf);
    if (!parsed.ok) {
      continue;
    }

    recordAgentHook(resolution, parsed.value, "skillAgentHook");
    recordMcpToolHook(resolution, parsed.value, "skillMcpToolHook");
    skillHooks.push(parsed.value);
    for (const host of httpHookHosts(parsed.value)) {
      hosts.add(host);
    }

    if (parsed.dropped.length > 0) {
      if (!resolution.unsupported.includes("hooks")) {
        resolution.unsupported.push("hooks");
      }

      resolution.droppedHooks ??= [];
      resolution.droppedHooks.push(...parsed.dropped);
    }

    if (parsed.mismatched.length > 0) {
      resolution.hookTypeMismatches ??= [];
      resolution.hookTypeMismatches.push(...parsed.mismatched);
    }
  }

  recordMatcherMismatches(resolution, skillHooks);
  if (hosts.size > 0) {
    resolution.skillHttpHookHosts = [...hosts];
  }

  return false;
}
