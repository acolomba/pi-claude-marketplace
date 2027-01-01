// bridges/skills/stage.ts
//
// Skills bridge prepare/commit/abort with per-skill atomic dir rename.
//
// Behavior:
//   - D-04: bridge owns its own staging dir at
//     `<extensionRoot>/skills-staging/<uuid>/` -- staging and target both
//     live under `<extensionRoot>/`, guaranteeing same-FS atomicity for the
//     per-skill `rename`.
//   - D-08: substitution helper is `shared/vars.ts::substituteClaudeVars`
//     (uniform across skills/commands/agents). It fills the path variables
//     alone. The staged file keeps each `${user_config.KEY}`: every start of
//     the skill fills the body (D-PO2-01), and no field takes an option value
//     (D-PO2-06).
//   - RN-6: two source skills that elide to the same generated name are a
//     first-wins skip plus a warning, decided in `domain/skill-discovery.ts`
//     (D-141-04). Nothing here throws on a generated-name collision.
//   - T-03-15 hardening: cp uses `verbatimSymlinks: true, dereference: false`
//     so a plugin author cannot escape the source tree by planting a symlink.

import { randomUUID } from "node:crypto";
import { cp, lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { descriptionFallback } from "../../domain/description-fallback.ts";
import { forkFrontmatterOf } from "../../domain/fork-plan.ts";
import { invocationFieldWarnings } from "../../domain/invocation-frontmatter.ts";
import { assertSafeName, componentPrefix } from "../../domain/name.ts";
import {
  commandUpstreamNames,
  discoverPluginSkills,
  skillIdentityName,
} from "../../domain/skill-discovery.ts";
import { rewriteSiblingSkillPaths } from "../../domain/skill-sibling-paths.ts";
import {
  assertLimitsAndAgent,
  fillSkillSource,
  mapLimitsAndAgent,
  parseSkillSourceFrontmatter,
  resolveSkillRunFields,
  withoutLoneCr,
} from "../../domain/skill-source-frontmatter.ts";
import { rewriteMarkdownReferences, rewriteSourceReferences } from "../../domain/skill-tokens.ts";
import { parseFrontmatter } from "../../platform/pi-api.ts";
import { stripBom } from "../../shared/bom.ts";
import { SkillFrontmatterNodeError } from "../../shared/errors-bridges.ts";
import { appendLeakToError, errorMessage } from "../../shared/errors.ts";
import { extractBodyAfterFrontmatter } from "../../shared/frontmatter-repair.ts";
import { cleanupStaging } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { discoveryWarning } from "../../shared/staging-warnings.ts";
import { substituteClaudeVars } from "../../shared/vars.ts";

import {
  descriptionLine,
  foldWhenToUse,
  setDescriptionScalar,
  synthesizeUnparseableSkill,
  truncate1536,
} from "./frontmatter-degrade.ts";
import { rewriteFrontmatterName } from "./rewrite-frontmatter.ts";
import {
  createSkillNameClaims,
  frontmatterNameAliases,
  withoutSkillRecord,
  writeSkillRecord,
} from "./skill-names.ts";

import type { DiscoverPluginSkillsResult } from "../../domain/skill-discovery.ts";
import type {
  ParsedSkillFrontmatter,
  ReadableSkillSource,
} from "../../domain/skill-source-frontmatter.ts";
import type { InstalledReferenceNames } from "../../domain/skill-tokens.ts";
import type { RemovalOps } from "../../shared/fs-utils.ts";
import type { ClaudePluginVars } from "../../shared/vars.ts";
import type { SkillNameClaims } from "./skill-names.ts";
import type {
  DiscoveredSkill,
  PreparedSkillsStaging,
  SkillDegradeRecord,
  StagedSkillRecord,
  StageSkillsInput,
} from "./types.ts";

/** The text of a skill before SK-4 fills its variables, with the lines to fill inside quote marks. */
type SkillText = Pick<ReadableSkillSource, "content" | "quotedLines">;

/**
 * SKILL-02 / WTU-01 / WTU-02: augment the `description` on the well-formed
 * (gate-1 RETURN) arm. Reads the PARSED `description` / `when_to_use` values and
 * the parsed `body`:
 *   - D-CF2-07 / D-CF1-04: an absent or empty `description` is filled with
 *     Claude Code's fallback for the body, labelled `Plugin skill`. The
 *     fallback is never empty, so Pi, which drops a skill whose `description`
 *     is empty, still loads the skill.
 *   - WTU-01: a non-empty `when_to_use` is folded in after a single `\n`.
 *   - WTU-02 / D-86-05: the combined text is hard-cut at 1,536 code units
 *     (never Pi's 1,024 warning threshold).
 * The value is written back through `setDescriptionScalar` (full node-span
 * replace + safe double-quoted scalar), so a `>-`/`|` block-scalar source
 * `description` cannot be corrupted (the SKILL-03 class). Its line joins the
 * quoted lines, so SK-4 fills the value once and then escapes it (AG-8). The
 * cap is applied before that, because the WTU-02 listing budget measures the
 * authored text. NREG-01: when the filled value equals the source `description`
 * AND no `when_to_use` was folded, the frontmatter is left byte-identical (no
 * re-emit).
 */
function augmentSkillDescription(
  source: SkillText,
  parsed: ParsedSkillFrontmatter,
  rewrite: (text: string) => string,
  fill: (text: string) => string,
): SkillText {
  const rawDescription = parsed.frontmatter.description;
  const sourceDescription = typeof rawDescription === "string" ? rawDescription : "";
  const rawWhenToUse = parsed.frontmatter.when_to_use;
  const whenToUse = typeof rawWhenToUse === "string" ? rawWhenToUse : "";

  const base =
    sourceDescription === "" ? descriptionFallback(parsed.body, "Plugin skill") : sourceDescription;
  const folded = foldWhenToUse(base, whenToUse === "" ? undefined : whenToUse);
  const authored = truncate1536(folded);
  if (fill(authored) === sourceDescription) {
    return source;
  }

  const description = rewrite(authored);
  return {
    content: setDescriptionScalar(source.content, description),
    quotedLines: [...source.quotedLines, descriptionLine(description)],
  };
}

/** Rewrites the text of one staged Markdown file in the staged folder `stagedFileDir`. */
type SkillMarkdownRewrite = (content: string, stagedFileDir: string) => string;

/**
 * Rewrites copied supporting Markdown without following plugin symlinks.
 * D-CF2-02: it leaves the skill's own `SKILL.md`, `skillFile`, alone. The
 * stage loop has already rewritten that file, and a second pass would read
 * the stored names in its record as skill references (T-02-02).
 */
async function rewriteSupportingMarkdown(
  directory: string,
  skillFile: string,
  rewrite: SkillMarkdownRewrite,
): Promise<void> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (file === skillFile) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- the caller's staging cleanup needs no write in flight
    const fileStat = await lstat(file);
    if (fileStat.isSymbolicLink()) {
      continue;
    }

    if (fileStat.isDirectory()) {
      // eslint-disable-next-line no-await-in-loop -- the caller's staging cleanup needs no write in flight
      await rewriteSupportingMarkdown(file, skillFile, rewrite);
    } else if (fileStat.isFile() && entry.name.endsWith(".md")) {
      // eslint-disable-next-line no-await-in-loop -- the caller's staging cleanup needs no write in flight
      const content = await readFile(file, "utf8");
      const rewritten = rewrite(content, directory);
      if (rewritten !== content) {
        // eslint-disable-next-line no-await-in-loop -- the caller's staging cleanup needs no write in flight
        await writeFile(file, rewritten, "utf8");
      }
    }
  }
}

/**
 * Uses the orchestrator's cross-kind inventory when it is available. The
 * workflow names always come from the bridge's required `knownWorkflowNames`
 * input, so a caller that omits the inventory still retargets workflows.
 */
function skillReferenceNames(
  supplied: InstalledReferenceNames | undefined,
  discovery: DiscoverPluginSkillsResult,
  workflows: readonly string[],
): InstalledReferenceNames {
  return {
    skills: supplied?.skills ?? discovery.discovered.map((skill) => skill.generatedName),
    skillsByFolderName: supplied?.skillsByFolderName ?? discovery.skillsByFolderName,
    commands: supplied?.commands ?? [],
    workflows,
  };
}

/** A skill source after the PARSE-01 gate: the text to stage and what it parsed to. */
interface ParsedSkillSource {
  readonly content: string;
  /** `undefined` on the SKILL-01 degraded arm. */
  readonly parsed: ParsedSkillFrontmatter | undefined;
  readonly degraded: SkillDegradeRecord | undefined;
}

/**
 * PARSE-01: parse the SOURCE frontmatter BEFORE any rewrite/substitution to
 * establish attribution ground truth and the degrade trigger. A THROW means a
 * closed `---` block whose inner YAML is malformed (an author defect) and that
 * the SKFM-01 repair cannot mend; a RETURN (including absent/empty
 * frontmatter, and a repaired source) is the happy arm, where `parsed` is
 * DEFINED and nothing is degraded. The parse is READ-ONLY -- validate, never
 * eval (preserves T-03-17).
 */
function parseSkillSource(content: string, generatedName: string): ParsedSkillSource {
  try {
    return { content, parsed: parseSkillSourceFrontmatter(content).parsed, degraded: undefined };
  } catch (parseErr) {
    // SKILL-01 / D-86-02: unparseable source -> synthesize a known-good
    // `disable-model-invocation` block (body preserved verbatim) so the skill
    // still installs (no hard-fail), stays invocable by `/name`, and is never
    // auto-invoked. The actionable detail (plugin, component, parse error)
    // rides the install-time warning channel instead.
    return {
      content: synthesizeUnparseableSkill(extractBodyAfterFrontmatter(content), generatedName),
      parsed: undefined,
      degraded: { generatedName, parseError: errorMessage(parseErr) },
    };
  }
}

/**
 * D-PG4-05: rewrites the sibling paths of a Markdown file of `skill` staged
 * under `stagedDir`. The copy keeps the source tree, so a staged file's source
 * folder is the same relative path under the skill's source folder.
 */
function siblingPathRewrite(
  context: SkillStagingContext,
  skill: DiscoveredSkill,
  stagedDir: string,
): SkillMarkdownRewrite {
  const skillSourceDir = path.resolve(skill.skillDir);
  return (content, stagedFileDir) =>
    rewriteSiblingSkillPaths(content, {
      fileSourceDir: path.join(skillSourceDir, path.relative(stagedDir, stagedFileDir)),
      skillSourceDir,
      siblingSkills: context.siblingSkills,
    });
}

/** What every skill of one `prepareStageSkills` call is staged with. */
interface SkillStagingContext {
  readonly pluginName: string;
  readonly pluginRoot: string;
  readonly pluginDataDir: string;
  /** SUB-02: the install cwd at project scope, `undefined` at user scope. */
  readonly projectDir: string | undefined;
  readonly locations: StageSkillsInput["locations"];
  readonly stagingRoot: string;
  readonly referenceNames: InstalledReferenceNames;
  /**
   * D-PG4-07: the resolved source folder of each skill that stages, to its
   * generated name. Built from discovery, so a skipped sibling is absent.
   */
  readonly siblingSkills: ReadonlyMap<string, string>;
  readonly claims: SkillNameClaims;
}

/** One skill staged by `stageSkill`. */
interface StagedSkill {
  readonly stagedDir: string;
  readonly targetDir: string;
  readonly degraded: SkillDegradeRecord | undefined;
  /** D-CF2-08 / D-RG5-06: the install lines of its frontmatter fields, in order. */
  readonly fieldWarnings: readonly string[];
  /** D-RG6-07: whether the staged frontmatter forks, as a start reads it. */
  readonly forks: boolean;
}

/**
 * Copies one discovered skill into the staging root and writes its staged
 * `SKILL.md`: SKTK-01 references, PG-SKILL-04 sibling paths, SK-3 name,
 * description augment, SK-4 variables, and last the D-CF2-02 / D-CF2-06 record
 * of its names and install-time values.
 */
async function stageSkill(
  context: SkillStagingContext,
  skill: DiscoveredSkill,
): Promise<StagedSkill> {
  const { locations, pluginName, stagingRoot } = context;
  assertSafeName(skill.generatedName, "generated skill name");

  const stagedDir = path.join(stagingRoot, skill.generatedName);
  await assertPathInside(stagingRoot, stagedDir, "staged skill destination");

  const targetDir = path.join(locations.skillsTargetDir, skill.generatedName);
  await assertPathInside(locations.skillsTargetDir, targetDir, "skill target destination");

  // SUB-01: ${CLAUDE_SKILL_DIR} resolves to the skill's installed dir --
  // the same assertPathInside-guarded `targetDir` computed above.
  // SUB-02: ${CLAUDE_PROJECT_DIR} resolves to the install cwd only for
  // project scope; user scope leaves the token literal (undefined -> pass-through).
  const skillVars: ClaudePluginVars = {
    pluginRoot: context.pluginRoot,
    pluginData: context.pluginDataDir,
    skillDir: targetDir,
    projectDir: context.projectDir,
  };

  // T-03-15: copy with `verbatimSymlinks: true, dereference: false` so a
  // symlink inside the source tree is preserved as a symlink rather than
  // resolved (which could escape the source tree). errorOnExist=true is a
  // belt-and-braces guard; randomUUID ensures the staging dir is fresh.
  const sourceFile = path.join(skill.skillDir, "SKILL.md");
  await cp(skill.skillDir, stagedDir, {
    recursive: true,
    dereference: false,
    verbatimSymlinks: true,
    errorOnExist: true,
    force: false,
  });

  const skillMdPath = path.join(stagedDir, "SKILL.md");
  // FMBOM-01: strip a leading U+FEFF before anything reads these bytes. It
  // has to precede the PARSE-01 gate-1 parse AND the SK-3 name rewrite,
  // because `rewriteFrontmatterName` anchors on `startsWith("---")` and a
  // marker sends it down the freshBlock path, which buries the source
  // block in the body and drops its `description`. This same `content` is
  // what `writeFile` emits below, so one strip keeps the parse, the
  // rewrite, the augment and the staged bytes in agreement.
  // The line writers below split on LF alone, so each lone CR becomes one here.
  const source = parseSkillSource(
    withoutLoneCr(stripBom(await readFile(skill.skillFile ?? sourceFile, "utf8"))),
    skill.generatedName,
  );
  const { parsed } = source;

  // SKTK-01: retarget same-plugin `<plugin>:<skill>`, `<plugin>:<command>`
  // and `<plugin>:<workflow>` references (both arms -- a degraded skill's
  // body is prose too). It reads the author's text, before SK-4 fills a value
  // that could look like a reference. D-PG4-05: the sibling paths are
  // rewritten before it too, in every frontmatter field, so a
  // `${CLAUDE_SKILL_DIR}/../<sibling>/` path still reads as a token.
  const rewriteSiblingPaths = siblingPathRewrite(context, skill, stagedDir);
  const rewriteMarkdown: SkillMarkdownRewrite = (content, stagedFileDir) =>
    rewriteSiblingPaths(
      rewriteMarkdownReferences(content, pluginName, context.referenceNames),
      stagedFileDir,
    );
  const rewritten = parseSkillSourceFrontmatter(
    rewriteSiblingPaths(
      rewriteSourceReferences(source.content, pluginName, context.referenceNames),
      stagedDir,
    ),
  );
  let staged: SkillText = { ...rewritten, content: resolveSkillRunFields(rewritten) };
  const fill = (text: string): string => substituteClaudeVars(text, skillVars);

  // The parseable (gate-1 RETURN) arm applies the SK-3 name rewrite, then
  // layers the SKILL-02 / WTU-01 / WTU-02 augment arm on the parsed values;
  // the synthesized arm already emits the generated `name` + a placeholder
  // `description`, so it skips both. SK-4 runs on both arms, once.
  // D-CF2-02: the synthesized arm keeps no frontmatter `name`, so it claims
  // its identity alone.
  // D-CF2-08 / D-RG5-06: the install lines of the fields are read from the
  // source frontmatter. A degraded skill reports none, because its SKILL-01
  // record already names the parse failure.
  let frontmatterAliases: readonly string[] = [];
  let fieldWarnings: readonly string[] = [];
  let rawHooks: { readonly hooks?: unknown } = {};
  if (parsed !== undefined) {
    if (Object.hasOwn(parsed.frontmatter, "hooks")) {
      rawHooks = { hooks: parsed.frontmatter.hooks };
    }

    fieldWarnings = invocationFieldWarnings(skill.sourceName, parsed.frontmatter, "skill");
    staged = { ...staged, content: rewriteFrontmatterName(staged.content, skill.generatedName) };
    staged = augmentSkillDescription(
      staged,
      parsed,
      (text) => rewriteMarkdown(text, stagedDir),
      fill,
    );
    frontmatterAliases = frontmatterNameAliases(pluginName, parsed.frontmatter.name);
  }

  const names = context.claims.claim(
    skillIdentityName(pluginName, skill.sourceName),
    frontmatterAliases,
  );

  // D-RG17-09: the limits and the agent come from the author's file, because
  // each line that install writes can change what an alias in the staged text
  // reads. For the same reason, a record that the author wrote goes out before
  // the check in `fillSkillSource`.
  const label = `skill "${skill.generatedName}"`;
  const authored = mapLimitsAndAgent(parsed?.frontmatter ?? {}, (text) =>
    rewriteSiblingPaths(text, stagedDir),
  );

  // D-CF2-02 / D-CF2-06 / T-02-02: the record goes in last, after every
  // rewrite, so no reference rewrite reads its names. Its `pluginRoot` and
  // `pluginData` are the values the SK-4 substitution used. D-RG10-02: it
  // also keeps the raw hooks, read from the source frontmatter above, which
  // the substitution of the staged `hooks:` key does not reach.
  staged = { ...staged, content: withoutSkillRecord(staged.content) };
  const content = writeSkillRecord(fillSkillSource(label, staged, authored, fill), {
    names,
    pluginRoot: context.pluginRoot,
    pluginData: context.pluginDataDir,
    ...(parsed !== undefined &&
      ![parsed.frontmatter.description, parsed.frontmatter.when_to_use].some(
        (field) => typeof field === "string" && field.trim() !== "",
      ) && { preload: false }),
    ...rawHooks,
  });
  // Look up the staged name on disk so even a case variant on a
  // case-insensitive volume is removed. Never write through a copied link.
  await rm(skillMdPath, { force: true });
  await writeFile(skillMdPath, content, { encoding: "utf8", flag: "wx" });
  await rewriteSupportingMarkdown(stagedDir, skillMdPath, rewriteMarkdown);

  // PARSE-02 / D-86-04: re-parse the STAGED bytes as a Pi-acceptability
  // backstop. A THROW here means our OWN rewrite/substitution produced
  // bytes Pi would reject -- our defect, not the author's. Throw loudly so
  // it rides the caller's cleanup catch; never mask it as author degradation.
  // D-RG6-07: the same parse tells whether the staged skill forks.
  const stagedFrontmatter = parseFrontmatter(content).frontmatter;
  assertLimitsAndAgent(label, stagedFrontmatter, authored, fill);
  const forks = forkFrontmatterOf(stagedFrontmatter) !== undefined;

  return { stagedDir, targetDir, degraded: source.degraded, fieldWarnings, forks };
}

/**
 * WR-05: stages one skill, naming it in a frontmatter node error, which the
 * shared scanner raises without knowing which skill it reads.
 */
async function stageNamedSkill(
  context: SkillStagingContext,
  skill: DiscoveredSkill,
): Promise<StagedSkill> {
  try {
    return await stageSkill(context, skill);
  } catch (err) {
    if (err instanceof SkillFrontmatterNodeError) {
      throw new SkillFrontmatterNodeError(err.key, err.line, err.keys, skill.sourceName);
    }

    throw err;
  }
}

/**
 * Phase-1 of the skills bridge two-phase commit:
 *   1. Discover skills in the source plugin (SK-5). RN-6 / D-141-04:
 *      discovery already resolved any generated-name collision by first-wins
 *      and reported the loser as a warning, so nothing is refused here.
 *   2. If `discovered.length === 0 && previousSkillNames.length === 0`,
 *      return the noop variant (no staging dir created).
 *   3. Otherwise create `<skillsStagingDir>/<uuid>/` and per-skill copy +
 *      frontmatter rewrite (SK-3) + var substitution (SK-4) into it.
 *   4. Return the staged variant carrying internal `_renamePairs` for commit.
 *
 * On any error during step 3, the partial staging tree is best-effort
 * cleaned up via `cleanupStaging`; any leak message is appended to the
 * thrown error via `appendLeakToError` so the caller sees both the original
 * cause and a manual-cleanup hint in one notification.
 */
export async function prepareStageSkills(
  ops: RemovalOps,
  input: StageSkillsInput,
): Promise<PreparedSkillsStaging> {
  const { locations, pluginRoot, pluginDataDir, resolved, cwd } = input;
  const pluginName = componentPrefix(input.pluginName, resolved);
  const previousNames = input.previousSkillNames ?? [];

  // D-07: discover returns { discovered, warnings }. warnings surface
  // duplicate-generated-name first-wins skips. RN-6 / D-141-04: a
  // generated-name collision is that same skip whether the two sources sit
  // in one declared componentPaths.skills entry or in two, so `discovered`
  // is collision-free here by construction.
  const discovery = await discoverPluginSkills({ pluginName, resolved });
  const { discovered, warnings: discoverWarnings } = discovery;

  // AS-8-style materialization gate: nothing to stage AND nothing to clean
  // up -> noop. Mirrors mcp/agents bridge symmetry; no per-SK requirement.
  // D-07: discoverWarnings still surface even on noop -- a duplicate
  // generated name across array elements is observable.
  if (discovered.length === 0 && previousNames.length === 0) {
    return {
      kind: "noop",
      result: {
        stagedNames: Object.freeze([]),
        recorded: Object.freeze([]),
        warnings: Object.freeze(discoverWarnings.map(discoveryWarning)),
        degraded: Object.freeze([]),
      },
    };
  }

  // D-CF2-03: the command names a skill alias must not take, read before the
  // staging root exists so a failed read leaves nothing to clean up.
  const commandNames = await commandUpstreamNames(
    pluginName,
    resolved.pluginRoot,
    resolved.componentPaths.commands,
    resolved.componentPaths.commandMap,
    resolved.boundary,
  );
  const stagingRoot = path.join(locations.skillsStagingDir, randomUUID());
  await mkdir(stagingRoot, { recursive: true });
  await assertPathInside(locations.skillsStagingDir, stagingRoot, "skills staging root");

  const renamePairs: { from: string; to: string }[] = [];
  const stagedNames: string[] = [];
  const recorded: StagedSkillRecord[] = [];
  const degraded: SkillDegradeRecord[] = [];
  const fieldWarningLines: string[] = [];
  let forkCount = 0;
  const context: SkillStagingContext = {
    pluginName,
    pluginRoot,
    pluginDataDir,
    projectDir: locations.scope === "project" ? cwd : undefined,
    locations,
    stagingRoot,
    // SKTK-01: the same-plugin reference targets this install materializes.
    referenceNames: skillReferenceNames(input.referenceNames, discovery, input.knownWorkflowNames),
    siblingSkills: new Map(
      discovered.map((skill) => [path.resolve(skill.skillDir), skill.generatedName]),
    ),
    // D-CF2-02: every skill's identity is claimed before any
    // frontmatter alias, and the loop below claims aliases in discovery order.
    claims: createSkillNameClaims(
      discovered.map((skill) => skillIdentityName(pluginName, skill.sourceName)),
      commandNames,
    ),
  };

  try {
    for (const skill of discovered) {
      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      const staged = await stageNamedSkill(context, skill);
      if (staged.degraded !== undefined) {
        degraded.push(staged.degraded);
      }

      fieldWarningLines.push(...staged.fieldWarnings);
      forkCount += Number(staged.forks);
      renamePairs.push({ from: staged.stagedDir, to: staged.targetDir });
      stagedNames.push(skill.generatedName);
      recorded.push({
        generatedName: skill.generatedName,
        sourcePath: skill.skillDir,
        ...(skill.skillFile !== undefined && { skillFile: skill.skillFile }),
        targetPath: staged.targetDir,
      });
    }
  } catch (err) {
    throw appendLeakToError(
      err,
      await cleanupStaging(ops, stagingRoot, "skills staging directory"),
    );
  }

  return {
    kind: "staged",
    locations,
    stagingRoot,
    result: {
      stagedNames: Object.freeze(stagedNames),
      recorded: Object.freeze(recorded),
      // D-CF2-08: a discovery warning, so a standalone install shows it.
      warnings: Object.freeze([...discoverWarnings, ...fieldWarningLines].map(discoveryWarning)),
      degraded: Object.freeze(degraded),
      ...(forkCount > 0 && { forkCount }),
    },
    _previousNames: Object.freeze(previousNames),
    _renamePairs: Object.freeze(renamePairs),
  };
}

/**
 * Phase-2 of the skills bridge two-phase commit. For the staged variant:
 *   1. Remove every previous-named target dir (re-stage path; ENOENT-tolerant).
 *   2. mkdir target root recursively.
 *   3. Per-skill `rename(from, to)` -- atomic on same FS (D-04).
 *   4. Best-effort cleanup of the now-empty staging UUID dir; any leak
 *      message is RETURNED (not thrown) so the caller can fold it into a
 *      higher-level rollback marker without breaking the success path.
 *
 * For the noop variant: no-op; returns undefined.
 */
export async function commitPreparedSkills(
  ops: RemovalOps,
  prepared: PreparedSkillsStaging,
  onOwned?: (name: string) => void,
): Promise<string | undefined> {
  if (prepared.kind === "noop") {
    return undefined;
  }

  // Step 1: remove previous-named target dirs (re-stage path).
  for (const name of prepared._previousNames) {
    assertSafeName(name, "previous skill name");
    const dir = path.join(prepared.locations.skillsTargetDir, name);
    // eslint-disable-next-line no-await-in-loop -- the first containment or removal failure stops the rest
    await assertPathInside(prepared.locations.skillsTargetDir, dir, "previous skill dir");
    try {
      // eslint-disable-next-line no-await-in-loop -- the first containment or removal failure stops the rest
      await rm(dir, { recursive: true, force: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }

  // Step 2 + 3: ensure target root exists, then atomically rename each staged
  // dir into place. `rename` is per-OS atomic on same FS, which we guarantee
  // because both staging and target live under `<extensionRoot>/`.
  // If a stale target dir exists (e.g. from a previous failed uninstall), remove
  // it first -- POSIX rename(2) fails with ENOTEMPTY on non-empty directories.
  // PI-6 cross-plugin conflict guard already ran before staging, so any pre-existing
  // dir at pair.to is an orphan safe to discard.
  await mkdir(prepared.locations.skillsTargetDir, { recursive: true });
  for (const pair of prepared._renamePairs) {
    // eslint-disable-next-line no-await-in-loop -- stop at the first failed placement
    await placeSkill(pair, onOwned);
  }

  // Step 4: best-effort cleanup of the staging UUID dir.
  return cleanupStaging(ops, prepared.stagingRoot, "skills staging directory");
}

/**
 * Cleanup-only counterpart to commit. Called when prepare returned the
 * `staged` variant but the orchestrator decided not to commit (e.g. another
 * bridge in the same install transaction failed). After commit succeeds,
 * abort is a no-op because the staging dir is already cleaned.
 */
export async function abortPreparedSkills(
  ops: RemovalOps,
  prepared: PreparedSkillsStaging,
): Promise<string | undefined> {
  if (prepared.kind === "noop") {
    return undefined;
  }

  return cleanupStaging(ops, prepared.stagingRoot, "skills staging directory");
}

async function placeSkill(
  pair: { from: string; to: string },
  onOwned?: (name: string) => void,
): Promise<void> {
  // If a stale directory exists at the target (e.g. orphaned from a previous
  // failed uninstall), remove it before renaming -- POSIX rename(2) fails with
  // ENOTEMPTY on non-empty directories. Only remove if it is a directory; a
  // file at pair.to is unexpected and should surface as a commit error (ENOTDIR).
  // PI-6 cross-plugin conflict guard already ran before staging, so any
  // pre-existing directory here is an orphan safe to discard.
  let orphan = false;
  try {
    const targetStat = await stat(pair.to);
    if (targetStat.isDirectory()) {
      // Undo also retries removal of an orphan if this first cleanup fails.
      orphan = true;
      onOwned?.(path.basename(pair.to));
      await rm(pair.to, { recursive: true, force: true });
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") {
      throw e;
    }
  }

  await rename(pair.from, pair.to);
  if (!orphan) {
    onOwned?.(path.basename(pair.to));
  }
}
