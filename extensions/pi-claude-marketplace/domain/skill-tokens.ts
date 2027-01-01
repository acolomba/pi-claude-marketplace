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

import { isDeepStrictEqual } from "node:util";

import { errorMessage } from "../shared/errors.ts";
import { mapBodyAndNodes, topLevelNodeSpan } from "../shared/frontmatter-repair.ts";
import { escapeRegExp } from "../shared/regexp.ts";

import { generatedCommandName, generatedSkillName, generatedWorkflowName } from "./name.ts";
import { parseSkillSourceFrontmatter } from "./skill-source-frontmatter.ts";

/** The frontmatter fields of a skill or command whose value a model or a user reads as text. */
const PROSE_FIELDS: ReadonlySet<string> = new Set(["description", "when_to_use", "argument-hint"]);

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
  let sourceName = reference;
  if (reference.includes(":")) {
    const qualified = reference.trimStart();
    const rest = qualified.slice(pluginName.length).trimStart();
    if (!qualified.startsWith(pluginName) || !rest.startsWith(":")) {
      return { kind: "foreign" };
    }

    sourceName = rest.slice(1).trim();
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

/** The rewrite of the known references in one line to the invocation Pi actually loads. */
function referenceRewrite(
  pluginName: string,
  names: InstalledReferenceNames,
): (line: string) => string {
  const skills = new Set(names.skills);
  const commands = new Set(names.commands);
  const workflows = new Set(names.workflows);
  const tokenRe = new RegExp(
    `(?<![A-Za-z0-9_.:/-])/?(?:(${escapeRegExp(pluginName)}):|skill:)([A-Za-z0-9_-]+(?:[:.][A-Za-z0-9_-]+)*)`,
    "g",
  );

  return (line) =>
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
}

/** What Pi reads in the fields of a source that are not `PROSE_FIELDS`. */
function keptFields(content: string): readonly (readonly [string, unknown])[] {
  return Object.entries(parseSkillSourceFrontmatter(content).parsed.frontmatter).filter(
    ([key]) => !PROSE_FIELDS.has(key),
  );
}

/** Whether `rewritten` parses and keeps every field of `content` that is not text. */
function keepsFields(content: string, rewritten: string): boolean {
  try {
    return isDeepStrictEqual(keptFields(rewritten), keptFields(content));
  } catch {
    // YAML refuses the rewritten text, so the rewrite does not hold.
    return false;
  }
}

/**
 * Rewrites the known references of a skill's or command's source in its body
 * and in the frontmatter fields that a model or a user reads as text. Every
 * other field keeps the names that the plugin wrote, because code compares its
 * value with Claude Code's names: `agent` names an agent, also when a skill or
 * command has the same name, and `disallowed-tools` names what a tool limit
 * refuses (D-RG5-04, D-RG6-03). A YAML alias can give another field the value
 * of a text field, so a text field whose rewrite changes what Pi reads in
 * another field keeps its names too.
 */
export function rewriteSourceReferences(
  content: string,
  pluginName: string,
  names: InstalledReferenceNames,
): string {
  const change = referenceRewrite(pluginName, names);
  const rewritable = [...PROSE_FIELDS].filter((field) =>
    keepsFields(content, mapBodyAndNodes(content, new Set([field]), change)),
  );
  return mapBodyAndNodes(content, new Set(rewritable), change);
}

/**
 * Rewrites the known references of any other text: an agent's body, one value,
 * or a Markdown file beside a skill. Such a file can be the template of a
 * skill, so the `disallowed-tools` value of a leading frontmatter keeps the
 * names that the plugin wrote (D-RG5-04).
 */
export function rewriteMarkdownReferences(
  content: string,
  pluginName: string,
  names: InstalledReferenceNames,
): string {
  const rewriteLine = referenceRewrite(pluginName, names);
  const lines = content.split("\n");
  const limit = topLevelNodeSpan(lines, "disallowed-tools");
  return lines
    .map((line, index) =>
      limit !== undefined && index >= limit.start && index <= limit.end ? line : rewriteLine(line),
    )
    .join("\n");
}
