import path from "node:path";

import { loadPromptSettings } from "../persistence/config-merge.ts";
import { locationsFor } from "../persistence/locations.ts";
import { formatSkillsForPrompt, parseSkillBlock } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import { projectScopeLoads } from "./scope-roots.ts";

import type { BeforeAgentStartEvent, ExtensionContext, PiModel } from "../platform/pi-api.ts";
import type { RunRecord } from "./run-settings/run-record.ts";

/** One skill in Pi's prompt for the current turn. */
export type Skill = BeforeAgentStartEvent["systemPromptOptions"]["skills"][number];

/** The session data that sets the budget and ranks skill descriptions. */
export interface ListingContext extends Pick<
  ExtensionContext,
  "cwd" | "isProjectTrusted" | "model"
> {
  readonly sessionManager: Pick<ExtensionContext["sessionManager"], "getBranch">;
}

// Pi keeps the same skill block for a typed alias and a /skill: invocation.
// Read the active branch only when the descriptions compete for space.
function invocationCounts(ctx: ListingContext): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of ctx.sessionManager.getBranch()) {
    if (entry.type !== "message" || entry.message.role !== "user") {
      continue;
    }

    const { content } = entry.message;
    const text =
      typeof content === "string" ? content : content.find((part) => part.type === "text")?.text;
    const block = parseSkillBlock(text ?? "");
    if (block !== null) {
      counts.set(block.location, (counts.get(block.location) ?? 0) + 1);
    }
  }

  return counts;
}

function characterBudget(model: PiModel | undefined, fraction = 0.01): number {
  const fixed = Number(process.env.SLASH_COMMAND_TOOL_CHAR_BUDGET);
  if (Number.isSafeInteger(fixed) && fixed > 0) {
    return fixed;
  }

  const window = model?.contextWindow;
  return window === undefined ? 8000 : Math.floor(window * 4 * fraction);
}

// Count the XML escapes and paths that Pi sends. Names and locations stay
// even when the list would exceed the budget with every description empty.
function fitListing(skills: Skill[], budget: number, ctx: ListingContext): void {
  let size = formatSkillsForPrompt(skills).length;
  if (size <= budget) {
    return;
  }

  hookDebugLog(
    `Skill listing over budget: ${skills.length} skills, ${size} chars > ${budget} budget`,
    "skills",
  );
  const counts = invocationCounts(ctx);
  const uses = (skill: Skill) => counts.get(skill.filePath) ?? 0;
  for (const skill of skills.sort((left, right) => uses(left) - uses(right))) {
    const before = formatSkillsForPrompt([skill]).length;
    skill.description = "";
    size -= before - formatSkillsForPrompt([skill]).length;
    if (size <= budget) {
      break;
    }
  }
}

/**
 * Applies the skill budget to Pi's copy of the prompt for this turn.
 * Claude Code exempts marketplace skills from individual skillOverrides.
 */
export function applySkillListing(projectedModel: RunRecord["projectedModel"]) {
  return (
    event: {
      readonly messageType: "user" | "custom";
      readonly prompt?: string;
      readonly systemPromptOptions: { skills: Skill[] };
    },
    ctx: ListingContext,
  ): Promise<void> => {
    const prompt = event.messageType === "user" ? event.prompt : undefined;
    return fitPrompt(event.systemPromptOptions, ctx, projectedModel(prompt, ctx.model));
  };
}

async function fitPrompt(
  systemPromptOptions: { skills: Skill[] },
  ctx: ListingContext,
  model: PiModel | undefined,
): Promise<void> {
  if (systemPromptOptions.skills.length === 0) {
    return;
  }

  const { cwd } = ctx;
  const user = locationsFor("user", cwd);
  const project = (await projectScopeLoads(cwd, ctx.isProjectTrusted()))
    ? locationsFor("project", cwd)
    : undefined;
  const roots = project ? [user, project] : [user];
  const settings = await loadPromptSettings(user, project);
  const visible: Skill[] = [];
  systemPromptOptions.skills = systemPromptOptions.skills.map((skill) => {
    if (
      skill.disableModelInvocation ||
      !roots.some(
        (root) => path.join(root.skillsTargetDir, skill.name, "SKILL.md") === skill.filePath,
      )
    ) {
      return skill;
    }

    const listed = {
      ...skill,
      description: skill.description.slice(0, settings.skillListingMaxDescChars ?? 1536),
    };
    visible.push(listed);
    return listed;
  });

  fitListing(visible, characterBudget(model, settings.skillListingBudgetFraction), ctx);
}
