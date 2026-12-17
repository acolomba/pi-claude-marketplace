// domain/skill-tokens.ts
//
// Resolve references through the names selected by plugin discovery.
//
// A qualified sibling can be a command, a workflow, or a skill, and each
// installs under a name the upstream spelling does not predict. The token
// grammar cannot tell the kinds apart, so a candidate is resolved through each
// generator in turn -- command, then skill, then workflow -- and replaced by
// the first generated name the plugin stages. A command or skill reference
// becomes its `/` invocation. A workflow reference keeps the slash state its
// source wrote (D-PG4-08, PG-WF-01): a bare name inside a tool call such as
// `Workflow({ name: "plugin:wf" })` must stay the saved name the workflow
// engine loads, which holds no slash, while `/plugin:wf` stays the command.

import { errorMessage } from "../shared/errors.ts";
import { escapeRegExp } from "../shared/regexp.ts";

import { generatedCommandName, generatedSkillName, generatedWorkflowName } from "./name.ts";

/** A known same-plugin skill, or the reason a source reference cannot map. */
export type SkillReferenceResolution =
  | { readonly kind: "known"; readonly generatedName: string }
  | { readonly kind: "foreign" | "unknown" }
  | { readonly kind: "malformed"; readonly reason: string };

/**
 * Names selected by discovery for one plugin. Every member is required: a
 * caller that stages no workflows says so with an empty list rather than by
 * omission, which would let a bridge that forgot to thread the names compile.
 */
export interface InstalledReferenceNames {
  readonly skills: readonly string[];
  /**
   * D-SKN-01: the installed name of each skill that its frontmatter `name`
   * names, keyed by the name its folder alone would generate. A reference
   * spells the folder, so it reaches such a skill through this map.
   */
  readonly skillsByFolderName: ReadonlyMap<string, string>;
  readonly commands: readonly string[];
  readonly workflows: readonly string[];
}

/**
 * Resolves bare and qualified source references to installed Pi skill names.
 * D-SKN-01: a reference spells a skill's folder or its frontmatter `name`.
 * `skillsByFolderName` gives the installed name of a skill that its `name`
 * names, for the name its folder generates.
 */
export function resolveSkillReference(
  pluginName: string,
  reference: string,
  knownGeneratedNames: ReadonlySet<string>,
  skillsByFolderName: ReadonlyMap<string, string>,
): SkillReferenceResolution {
  const colon = reference.indexOf(":");
  let sourceName = reference;
  if (colon !== -1) {
    if (reference.slice(0, colon).trim() !== pluginName) {
      return { kind: "foreign" };
    }

    sourceName = reference.slice(colon + 1).trim();
  }

  let referenceName: string;
  try {
    referenceName = generatedSkillName(pluginName, sourceName);
  } catch (error) {
    return { kind: "malformed", reason: errorMessage(error) };
  }

  const generatedName = skillsByFolderName.get(referenceName) ?? referenceName;
  return knownGeneratedNames.has(generatedName)
    ? { kind: "known", generatedName }
    : { kind: "unknown" };
}

/**
 * Resolves a workflow reference, or `undefined` when the plugin stages no
 * workflow under it. A name the generator refuses is skipped rather than
 * thrown, so one malformed candidate cannot fail the whole rewrite. The full
 * name comes first, because a script whose elided name clashes installs under
 * it (D-PG8-18).
 */
function resolveWorkflowReference(
  pluginName: string,
  source: string,
  workflows: ReadonlySet<string>,
): string | undefined {
  const fullName = `${pluginName}:${source}`;

  if (workflows.has(fullName)) {
    return fullName;
  }

  let generated: string;
  try {
    generated = generatedWorkflowName(pluginName, source);
  } catch {
    return undefined;
  }

  return workflows.has(generated) ? generated : undefined;
}

const FRONTMATTER_FENCE = "---";
const LIMIT_KEY = /^disallowed-tools\s*:/;
const CONTINUED_VALUE = /^[\s-]/;

/**
 * D-RG5-04: the indexes of the lines that hold the `disallowed-tools` value of
 * a leading frontmatter: the key line and the indented or `-` lines after it.
 * The tool limit judge compares those names with the Claude Code name of each
 * skill and command, so they keep the spelling the plugin wrote.
 */
function limitLines(lines: readonly string[]): ReadonlySet<number> {
  const kept = new Set<number>();
  if (lines[0]?.trimEnd() !== FRONTMATTER_FENCE) {
    return kept;
  }

  let inLimit = false;
  for (const [index, line] of lines.entries()) {
    if (index > 0 && line.trimEnd() === FRONTMATTER_FENCE) {
      break;
    }

    inLimit = LIMIT_KEY.test(line) || (inLimit && CONTINUED_VALUE.test(line));
    if (inLimit) {
      kept.add(index);
    }
  }

  return kept;
}

/**
 * Rewrites known references to the invocation Pi actually loads, except in
 * the `disallowed-tools` value of a leading frontmatter (D-RG5-04).
 */
export function rewriteMarkdownReferences(
  content: string,
  pluginName: string,
  names: InstalledReferenceNames,
): string {
  const skills = new Set(names.skills);
  const commands = new Set(names.commands);
  const workflows = new Set(names.workflows);
  const tokenRe = new RegExp(
    `(?<![A-Za-z0-9_.:/-])/?(?:(${escapeRegExp(pluginName)}):|skill:)([A-Za-z0-9_-]+(?:[:.][A-Za-z0-9_-]+)*)`,
    "g",
  );

  const rewriteLine = (line: string): string =>
    line.replaceAll(tokenRe, (token, qualifiedPlugin: string | undefined, source: string) => {
      if (qualifiedPlugin === undefined) {
        const skill = resolveSkillReference(pluginName, source, skills, names.skillsByFolderName);
        return skill.kind === "known" ? `/skill:${skill.generatedName}` : token;
      }

      const commandName = generatedCommandName(pluginName, source.replaceAll(":", "/"));

      if (commands.has(commandName)) {
        return `/${commandName}`;
      }

      const skill = resolveSkillReference(
        pluginName,
        `${pluginName}:${source}`,
        skills,
        names.skillsByFolderName,
      );

      if (skill.kind === "known") {
        return `/skill:${skill.generatedName}`;
      }

      const workflowName = resolveWorkflowReference(pluginName, source, workflows);
      if (workflowName === undefined) {
        return token;
      }

      return token.startsWith("/") ? `/${workflowName}` : workflowName;
    });

  const lines = content.split("\n");
  const kept = limitLines(lines);
  return lines.map((line, index) => (kept.has(index) ? line : rewriteLine(line))).join("\n");
}
