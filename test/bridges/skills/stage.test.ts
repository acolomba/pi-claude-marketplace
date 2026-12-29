import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { readSkillRecord } from "../../../extensions/pi-claude-marketplace/bridges/skills/skill-names.ts";
import {
  abortPreparedSkills,
  commitPreparedSkills,
  prepareStageSkills,
} from "../../../extensions/pi-claude-marketplace/bridges/skills/stage.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { parseFrontmatter } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import {
  SkillFrontmatterNodeError,
  StagedFrontmatterChangedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { createRemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { SymlinkRefusedError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { createRemovalOpsFake } from "../../platform/removal-ops-fake.ts";

import type {
  PreparedSkillsStaging,
  StageSkillsCommitResult,
  StageSkillsInput,
} from "../../../extensions/pi-claude-marketplace/bridges/skills/types.ts";
import type { ResolvedPluginInstallable } from "../../../extensions/pi-claude-marketplace/domain/resolver-types.ts";

// Builtin-module patching that remains in this file, and why. The removal port
// carries cleanupStaging's removals only. Every fault that reaches that helper
// is injected through the collaborator; four faults land on calls the port
// does not carry:
//
//   - `cp` in prepareStageSkills' per-skill copy, and `stat` in
//     commitPreparedSkills' target inspection: both verbs are outside the
//     port's membership (D-08-13), so neither has an injected seam.
//   - the `rm` of a previous-named target dir and the staged `rename`, both
//     inside commitPreparedSkills: direct calls the port deliberately does not
//     carry, so faulting them still needs the builtin.
//
const filesystemPromises = createRequire(import.meta.url)(
  "node:fs/promises",
) as typeof import("node:fs/promises");

async function allocateCasePaths(
  t: TestContext,
  prefix: string,
): Promise<{
  scopeRoot: string;
  pluginRoot: string;
  pluginDataDir: string;
  locations: ReturnType<typeof locationsFor>;
}> {
  const scopeRoot = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(scopeRoot, { recursive: true, force: true, maxRetries: 3 }));
  const locations = locationsFor("project", scopeRoot);

  return {
    scopeRoot,
    pluginRoot: path.join(scopeRoot, "plugin"),
    pluginDataDir: path.join(scopeRoot, "plugin-data"),
    locations,
  };
}

/**
 * The installable plugin `acme` at `pluginRoot` whose skills live in
 * `skillsDirectories`, with no other component.
 */
function installableSkillsPlugin(
  pluginRoot: string,
  skillsDirectories: readonly string[],
): ResolvedPluginInstallable {
  return {
    installable: true,
    state: "installable",
    name: "acme",
    pluginRoot,
    supported: skillsDirectories.length === 0 ? [] : ["skills"],
    unsupported: [],
    notes: [],
    componentPaths: { skills: [...skillsDirectories], commands: [], agents: [], workflows: [] },
    mcpServers: {},
    declaredMcpServers: {},
    defaultEnabled: true,
  };
}

/**
 * The D-CF2-02 record line a staged `SKILL.md` carries as its last
 * frontmatter line, with its trailing newline.
 */
function recordLine(names: readonly string[], pluginRoot: string, pluginData: string): string {
  return `pi-claude-marketplace: ${JSON.stringify({ names, pluginRoot, pluginData })}\n`;
}

/**
 * Stages the one skill directory `directory` of the plugin `acme`, whose
 * `SKILL.md` holds `source`, and returns the staged `SKILL.md` bytes with the
 * plugin root and data directory the stage was given.
 */
async function stageSingleSkill(
  t: TestContext,
  directory: string,
  source: string,
  options?: StageSkillsInput["options"],
): Promise<{ stagedBytes: string; pluginRoot: string; pluginDataDir: string }> {
  const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
    t,
    "skills-stage-single-",
  );
  const skillsDirectory = path.join(pluginRoot, "skills");
  await mkdir(path.join(skillsDirectory, directory), { recursive: true });
  await writeFile(path.join(skillsDirectory, directory, "SKILL.md"), source);
  const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
  const prepared = await prepareStageSkills(createRemovalOps(), {
    locations,
    cwd: scopeRoot,
    knownWorkflowNames: [],
    options,
    pluginName: "acme",
    pluginRoot,
    pluginDataDir,
    resolved,
  });
  assert.strictEqual(prepared.kind, "staged");
  const stagedBytes = await readFile(
    path.join(prepared.stagingRoot, `acme-${directory}`, "SKILL.md"),
    "utf8",
  );
  return { stagedBytes, pluginRoot, pluginDataDir };
}

/** The paths of one case's plugin `acme`, whose skills sit in `skillsDirectory`. */
interface SkillCasePaths {
  readonly scopeRoot: string;
  readonly skillsDirectory: string;
  readonly pluginRoot: string;
  readonly pluginDataDir: string;
  readonly locations: ReturnType<typeof locationsFor>;
}

/** Writes `files` (path under the plugin's `skills` folder to text) into the plugin `acme`. */
async function writeSkillFiles(
  t: TestContext,
  files: Readonly<Record<string, string>>,
): Promise<SkillCasePaths> {
  const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
    t,
    "skills-stage-files-",
  );
  const skillsDirectory = path.join(pluginRoot, "skills");
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(skillsDirectory, file)), { recursive: true });
    await writeFile(path.join(skillsDirectory, file), text);
  }

  return { scopeRoot, skillsDirectory, pluginRoot, pluginDataDir, locations };
}

/** Stages the skills of the plugin `acme` that `writeSkillFiles` wrote. */
async function stageWrittenSkills(
  paths: SkillCasePaths,
  options?: StageSkillsInput["options"],
): Promise<Extract<PreparedSkillsStaging, { kind: "staged" }>> {
  const prepared = await prepareStageSkills(createRemovalOps(), {
    locations: paths.locations,
    cwd: paths.scopeRoot,
    knownWorkflowNames: [],
    options,
    pluginName: "acme",
    pluginRoot: paths.pluginRoot,
    pluginDataDir: paths.pluginDataDir,
    resolved: installableSkillsPlugin(paths.pluginRoot, [paths.skillsDirectory]),
  });
  assert.strictEqual(prepared.kind, "staged");
  return prepared;
}

/**
 * Writes `files` into the plugin `acme`, stages its skills, and returns the
 * staged handle with the case's paths.
 */
async function stageSkillFiles(
  t: TestContext,
  files: Readonly<Record<string, string>>,
  options?: StageSkillsInput["options"],
): Promise<SkillCasePaths & { prepared: Extract<PreparedSkillsStaging, { kind: "staged" }> }> {
  const paths = await writeSkillFiles(t, files);
  return { ...paths, prepared: await stageWrittenSkills(paths, options) };
}

/**
 * Stages every skill directory of `sources` (directory name to `SKILL.md`
 * text) of the plugin `acme` and returns the warnings of the staged result
 * with the plugin's skills directory.
 */
async function stagedSkillWarnings(
  t: TestContext,
  sources: Readonly<Record<string, string>>,
): Promise<{ warnings: StageSkillsCommitResult["warnings"]; skillsDirectory: string }> {
  const { prepared, skillsDirectory } = await stageSkillFiles(
    t,
    Object.fromEntries(
      Object.entries(sources).map(([directory, source]) => [`${directory}/SKILL.md`, source]),
    ),
  );
  return { warnings: prepared.result.warnings, skillsDirectory };
}

describe("prepareStageSkills", () => {
  test("stores the manifest name and rewrites only references under it", async (t) => {
    // arrange
    const paths = await writeSkillFiles(t, {
      "review/SKILL.md":
        "---\nname: review\ndescription: Review\n---\n\nUse tools:other or acme:other.\n",
      "other/SKILL.md": "---\nname: other\ndescription: Other\n---\nOther.\n",
    });
    const { locations, scopeRoot, pluginRoot, pluginDataDir, skillsDirectory } = paths;

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved: {
        ...installableSkillsPlugin(pluginRoot, [skillsDirectory]),
        manifestName: "tools",
      },
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.strictEqual(
      await readFile(path.join(prepared.stagingRoot, "tools-review", "SKILL.md"), "utf8"),
      "---\nname: tools-review\ndescription: Review\n" +
        recordLine(["tools:review", "review"], pluginRoot, pluginDataDir) +
        "---\n\nUse /skill:tools-other or acme:other.\n",
    );
  });

  test("returns a complete no-op without materializing bridge directories", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-noop-",
    );
    await mkdir(pluginRoot, { recursive: true });
    const resolved = installableSkillsPlugin(pluginRoot, []);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    const stagingDirectory = await stat(locations.skillsStagingDir).catch(() => undefined);
    const targetDirectory = await stat(locations.skillsTargetDir).catch(() => undefined);

    // assert
    assert.deepStrictEqual(prepared, {
      kind: "noop",
      result: { stagedNames: [], recorded: [], warnings: [], degraded: [] },
    });
    assert.strictEqual(stagingDirectory, undefined);
    assert.strictEqual(targetDirectory, undefined);
  });

  test("copies recursive skill trees and authors complete staged bytes", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-recursive-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const alphaDirectory = path.join(skillsDirectory, "alpha");
    const betaDirectory = path.join(skillsDirectory, "beta");
    await mkdir(path.join(alphaDirectory, "resources"), { recursive: true });
    await mkdir(betaDirectory, { recursive: true });
    await writeFile(
      path.join(alphaDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha skill\nlicense: MIT\n---\n\n" +
        "Root: ${CLAUDE_PLUGIN_ROOT}\nData: ${CLAUDE_PLUGIN_DATA}\n" +
        "Skill: ${CLAUDE_SKILL_DIR}\nProject: ${CLAUDE_PROJECT_DIR}\n",
    );
    await writeFile(
      path.join(betaDirectory, "SKILL.md"),
      "---\nname: beta\ndescription: Beta skill\n---\n\nUnchanged beta body.\n",
    );
    await writeFile(path.join(alphaDirectory, "resources", "lookup.json"), '{"keys":["a","b"]}\n');
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const alphaTarget = path.join(locations.skillsTargetDir, "acme-alpha");
    const betaTarget = path.join(locations.skillsTargetDir, "acme-beta");
    const expectedAlphaBytes =
      "---\nname: acme-alpha\ndescription: Alpha skill\nlicense: MIT\n" +
      recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
      "---\n\nRoot: " +
      pluginRoot +
      "\nData: " +
      pluginDataDir +
      "\nSkill: " +
      alphaTarget +
      "\nProject: " +
      scopeRoot +
      "\n";

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));
    const betaBytes = await readFile(path.join(prepared.stagingRoot, "acme-beta", "SKILL.md"));
    const resourceBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-alpha", "resources", "lookup.json"),
    );
    const stagedTree = await readdir(prepared.stagingRoot);

    // assert
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["acme-alpha", "acme-beta"],
      recorded: [
        { generatedName: "acme-alpha", sourcePath: alphaDirectory, targetPath: alphaTarget },
        { generatedName: "acme-beta", sourcePath: betaDirectory, targetPath: betaTarget },
      ],
      warnings: [],
      degraded: [],
    });
    assert.deepStrictEqual(prepared._previousNames, []);
    assert.deepStrictEqual(stagedTree, ["acme-alpha", "acme-beta"]);
    assert.deepStrictEqual(alphaBytes, Buffer.from(expectedAlphaBytes));
    assert.deepStrictEqual(
      betaBytes,
      Buffer.from(
        "---\nname: acme-beta\ndescription: Beta skill\n" +
          recordLine(["acme:beta", "beta"], pluginRoot, pluginDataDir) +
          "---\n\nUnchanged beta body.\n",
      ),
    );
    assert.deepStrictEqual(resourceBytes, Buffer.from('{"keys":["a","b"]}\n'));
  });

  test("keeps the first generated name and returns the complete collision warning", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-collision-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const winningDirectory = path.join(skillsDirectory, "acme-tool");
    const losingDirectory = path.join(skillsDirectory, "tool");
    await mkdir(winningDirectory, { recursive: true });
    await mkdir(losingDirectory, { recursive: true });
    await writeFile(
      path.join(winningDirectory, "SKILL.md"),
      "---\nname: acme-tool\ndescription: Winning skill\n---\n",
    );
    await writeFile(
      path.join(losingDirectory, "SKILL.md"),
      "---\nname: tool\ndescription: Losing skill\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedWarning =
      'skill source "tool" in "' +
      skillsDirectory +
      '" elides to generated name "acme-tool", already produced by skill source ' +
      '"acme-tool"; ignoring duplicate.';

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["acme-tool"],
      recorded: [
        {
          generatedName: "acme-tool",
          sourcePath: winningDirectory,
          targetPath: path.join(locations.skillsTargetDir, "acme-tool"),
        },
      ],
      warnings: [{ kind: "discovery", message: expectedWarning }],
      degraded: [],
    });
    assert.strictEqual(
      await readFile(path.join(prepared.stagingRoot, "acme-tool", "SKILL.md"), "utf8"),
      "---\nname: acme-tool\ndescription: Winning skill\n" +
        recordLine(["acme:acme-tool", "acme-tool"], pluginRoot, pluginDataDir) +
        "---\n",
    );
  });

  test("rewrites same-plugin references including fenced examples", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-tokens-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const alphaDirectory = path.join(skillsDirectory, "alpha");
    const toolDirectory = path.join(skillsDirectory, "tool");
    await mkdir(alphaDirectory, { recursive: true });
    await mkdir(toolDirectory, { recursive: true });
    await writeFile(
      path.join(alphaDirectory, "SKILL.md"),
      '---\nname: alpha\ndescription: "Wraps acme:acme-tool for cleanup"\n---\n\n' +
        "Run acme:acme-tool before acme:ghost.\n\n```text\nacme:acme-tool stays verbatim\n```\n",
    );
    await writeFile(
      path.join(toolDirectory, "SKILL.md"),
      "---\nname: tool\ndescription: Cleanup tool\n---\n\nTool body.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));

    // assert
    assert.deepStrictEqual(prepared.result.stagedNames, ["acme-alpha", "acme-tool"]);
    assert.deepStrictEqual(
      alphaBytes,
      Buffer.from(
        '---\nname: acme-alpha\ndescription: "Wraps /skill:acme-tool for cleanup"\n' +
          recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
          "---\n\n" +
          "Run /skill:acme-tool before acme:ghost.\n\n```text\n/skill:acme-tool stays verbatim\n```\n",
      ),
    );
  });

  test("PG-SKILL-04: points a SKILL.md link to a sibling skill at the staged folder of the sibling", async (t) => {
    // arrange
    const files = {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\nSee ../beta/ref.md.\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
      "beta/ref.md": "Beta reference.\n",
    };

    // act
    const { prepared, pluginRoot, pluginDataDir } = await stageSkillFiles(t, files);
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));

    // assert
    assert.deepStrictEqual(
      alphaBytes,
      Buffer.from(
        "---\nname: acme-alpha\ndescription: Alpha\n" +
          recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
          "---\nSee ../acme-beta/ref.md.\n",
      ),
    );
  });

  test("PG-SKILL-04: rewrites a skill directory variable path before substitution, so it ends in the sibling's target folder", async (t) => {
    // arrange
    const files = {
      "alpha/SKILL.md":
        "---\nname: alpha\ndescription: Alpha\n---\nLoad ${CLAUDE_SKILL_DIR}/../beta/x.md.\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    };

    // act
    const { prepared, pluginRoot, pluginDataDir, locations } = await stageSkillFiles(t, files);
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));

    // assert
    assert.deepStrictEqual(
      alphaBytes,
      Buffer.from(
        "---\nname: acme-alpha\ndescription: Alpha\n" +
          recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
          "---\nLoad " +
          path.join(locations.skillsTargetDir, "acme-alpha") +
          "/../acme-beta/x.md.\n",
      ),
    );
  });

  test("PG-SKILL-04: points the paths of a tool limit at the staged folder of the sibling and keeps its names", async (t) => {
    // arrange
    const files = {
      "alpha/SKILL.md":
        "---\nname: alpha\ndescription: Alpha\ndisallowed-tools: Edit(${CLAUDE_SKILL_DIR}/../beta/**), Skill(acme:beta)\n---\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    };

    // act
    const { prepared, pluginRoot, pluginDataDir, locations } = await stageSkillFiles(t, files);
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));

    // assert
    assert.deepStrictEqual(
      alphaBytes,
      Buffer.from(
        "---\nname: acme-alpha\ndescription: Alpha\ndisallowed-tools: Edit(" +
          path.join(locations.skillsTargetDir, "acme-alpha") +
          "/../acme-beta/**), Skill(acme:beta)\n" +
          recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
          "---\n",
      ),
    );
  });

  test("PG-SKILL-04: leaves a SKILL.md link to a skill that discovery dropped as written", async (t) => {
    // arrange
    const files = {
      "acme-tool/SKILL.md": "---\nname: acme-tool\ndescription: Winning skill\n---\n",
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\nSee ../tool/x.md.\n",
      "tool/SKILL.md": "---\nname: tool\ndescription: Losing skill\n---\n",
    };

    // act
    const { prepared, pluginRoot, pluginDataDir } = await stageSkillFiles(t, files);
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));

    // assert
    assert.deepStrictEqual(prepared.result.stagedNames, ["acme-tool", "acme-alpha"]);
    assert.deepStrictEqual(
      alphaBytes,
      Buffer.from(
        "---\nname: acme-alpha\ndescription: Alpha\n" +
          recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
          "---\nSee ../tool/x.md.\n",
      ),
    );
  });

  test("PG-SKILL-04: rewrites a sibling path in supporting Markdown from the folder of the file", async (t) => {
    // arrange
    const files = {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\n",
      "alpha/references/deep.md": "Deep link ../../beta/ref.md here.\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    };

    // act
    const { prepared } = await stageSkillFiles(t, files);
    const deepBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-alpha", "references", "deep.md"),
    );

    // assert
    assert.deepStrictEqual(deepBytes, Buffer.from("Deep link ../../acme-beta/ref.md here.\n"));
  });

  test("PG-SKILL-04: climbs three folders from supporting Markdown two folders deep", async (t) => {
    // arrange
    const files = {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\n",
      "alpha/references/deep/notes.md": "See `../../../beta/`.\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    };

    // act
    const { prepared } = await stageSkillFiles(t, files);
    const notesBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-alpha", "references", "deep", "notes.md"),
    );

    // assert
    assert.deepStrictEqual(notesBytes, Buffer.from("See `../../../acme-beta/`.\n"));
  });

  test("PG-SKILL-04: leaves a link from supporting Markdown to its own SKILL.md as written", async (t) => {
    // arrange
    const files = {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\n",
      "alpha/references/deep.md": "Back to ../SKILL.md and ../../alpha/x.md.\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    };

    // act
    const { prepared } = await stageSkillFiles(t, files);
    const deepBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-alpha", "references", "deep.md"),
    );

    // assert
    assert.deepStrictEqual(deepBytes, Buffer.from("Back to ../SKILL.md and ../../alpha/x.md.\n"));
  });

  test("PG-SKILL-04: leaves a sibling path in a non-Markdown file and behind a symbolic link as written", async (t) => {
    // arrange
    const paths = await writeSkillFiles(t, {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\n",
      "alpha/run.txt": "cat ../beta/ref.md\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    });
    const outsideFile = path.join(paths.pluginRoot, "outside.md");
    await writeFile(outsideFile, "See ../beta/ref.md\n");
    await symlink(outsideFile, path.join(paths.skillsDirectory, "alpha", "linked.md"));

    // act
    const prepared = await stageWrittenSkills(paths);
    const runBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "run.txt"));

    // assert
    assert.deepStrictEqual(runBytes, Buffer.from("cat ../beta/ref.md\n"));
    assert.strictEqual(await readFile(outsideFile, "utf8"), "See ../beta/ref.md\n");
  });

  test("PG-SKILL-04: writes each SKILL.md once and a supporting file only when its text changed", async (t) => {
    // arrange
    const paths = await writeSkillFiles(t, {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Alpha\n---\n",
      "alpha/references/deep.md": "Deep link ../../beta/ref.md here.\n",
      "alpha/references/plain.md": "No link here.\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Beta\n---\n",
    });
    const originalWriteFile = filesystemPromises.writeFile.bind(filesystemPromises);
    const writtenFiles: Parameters<typeof originalWriteFile>[0][] = [];
    const writes = t.mock.method(
      filesystemPromises,
      "writeFile",
      async (
        file: Parameters<typeof originalWriteFile>[0],
        data: Parameters<typeof originalWriteFile>[1],
        options?: Parameters<typeof originalWriteFile>[2],
      ) => {
        writtenFiles.push(file);
        await originalWriteFile(file, data, options);
      },
    );
    t.after(() => {
      writes.mock.restore();
      syncBuiltinESMExports();
    });
    syncBuiltinESMExports();

    // act
    const prepared = await stageWrittenSkills(paths);

    // assert
    assert.deepStrictEqual(writtenFiles, [
      path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"),
      path.join(prepared.stagingRoot, "acme-alpha", "references", "deep.md"),
      path.join(prepared.stagingRoot, "acme-beta", "SKILL.md"),
    ]);
  });

  test("leaves a non-Markdown supporting file byte for byte, though it holds a skill reference", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-text-file-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const alphaDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(alphaDirectory, { recursive: true });
    await writeFile(
      path.join(alphaDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n\nSee acme:acme-tool.\n",
    );
    await writeFile(path.join(alphaDirectory, "notes.txt"), "Run acme:acme-tool next.\n");
    await mkdir(path.join(skillsDirectory, "tool"), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, "tool", "SKILL.md"),
      "---\nname: tool\ndescription: Tool\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const noteBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "notes.txt"));

    // assert
    assert.deepStrictEqual(noteBytes, Buffer.from("Run acme:acme-tool next.\n"));
  });

  test("SKTK-01: rewrites a sibling-workflow reference onto the name the caller says will be staged", async (t) => {
    // arrange -- the skill names a workflow by its upstream spelling. The
    // workflows bridge has not run yet, so the installed name is whatever the
    // caller threads in; a workflow the caller does not name stays verbatim.
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-workflow-tokens-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const alphaDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(alphaDirectory, { recursive: true });
    await writeFile(
      path.join(alphaDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Runs the audit\n---\n\n" +
        "Run /acme:acme-audit, then /acme:acme-release.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: ["acme:audit"],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const alphaBytes = await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"));

    // assert
    assert.deepStrictEqual(
      alphaBytes,
      Buffer.from(
        "---\nname: acme-alpha\ndescription: Runs the audit\n" +
          recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
          "---\n\nRun /acme:audit, then /acme:acme-release.\n",
      ),
    );
  });

  test("rewrites command references in a skill and its supporting Markdown", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-cross-references-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const helperDirectory = path.join(skillsDirectory, "helper");
    await mkdir(helperDirectory, { recursive: true });
    await writeFile(
      path.join(helperDirectory, "SKILL.md"),
      "---\nname: helper\ndescription: Helper\n---\nRun /acme:review.\n",
    );
    await writeFile(path.join(helperDirectory, "notes.md"), "Then use acme:review.\n");
    const outsideFile = path.join(pluginRoot, "outside.md");
    await writeFile(outsideFile, "Run acme:review.\n");
    await symlink(outsideFile, path.join(helperDirectory, "linked.md"));
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
      referenceNames: {
        skills: ["acme-helper"],
        skillsByFolderName: new Map(),
        commands: ["acme:review"],
        workflows: [],
      },
    });
    assert.strictEqual(prepared.kind, "staged");
    const skill = await readFile(
      path.join(prepared.stagingRoot, "acme-helper", "SKILL.md"),
      "utf8",
    );
    const notes = await readFile(
      path.join(prepared.stagingRoot, "acme-helper", "notes.md"),
      "utf8",
    );

    // assert
    assert.strictEqual(
      skill,
      "---\nname: acme-helper\ndescription: Helper\n" +
        recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
        "---\nRun /acme:review.\n",
    );
    assert.strictEqual(notes, "Then use /acme:review.\n");
    assert.strictEqual(await readFile(outsideFile, "utf8"), "Run acme:review.\n");
  });

  test("D-SKN-01: stages a skill under the name of its frontmatter and keeps its Claude Code names", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-frontmatter-name-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const barDirectory = path.join(skillsDirectory, "bar");
    const userDirectory = path.join(skillsDirectory, "user");
    await mkdir(barDirectory, { recursive: true });
    await mkdir(userDirectory, { recursive: true });
    await writeFile(
      path.join(barDirectory, "SKILL.md"),
      "---\nname: baz\ndescription: Bar\n---\nBar body.\n",
    );
    await writeFile(
      path.join(userDirectory, "SKILL.md"),
      "---\nname: user\ndescription: User\n---\nRun acme:bar, then skill:bar.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const bar = await readFile(path.join(prepared.stagingRoot, "acme-baz", "SKILL.md"), "utf8");
    const user = await readFile(path.join(prepared.stagingRoot, "acme-user", "SKILL.md"), "utf8");

    // assert
    assert.deepStrictEqual(prepared.result.recorded, [
      {
        generatedName: "acme-baz",
        sourcePath: barDirectory,
        targetPath: path.join(locations.skillsTargetDir, "acme-baz"),
      },
      {
        generatedName: "acme-user",
        sourcePath: userDirectory,
        targetPath: path.join(locations.skillsTargetDir, "acme-user"),
      },
    ]);
    assert.strictEqual(
      bar,
      "---\nname: acme-baz\ndescription: Bar\n" +
        recordLine(["acme:bar", "acme:baz", "baz"], pluginRoot, pluginDataDir) +
        "---\nBar body.\n",
    );
    assert.strictEqual(
      user,
      "---\nname: acme-user\ndescription: User\n" +
        recordLine(["acme:user", "user"], pluginRoot, pluginDataDir) +
        "---\nRun /skill:acme-baz, then /skill:acme-baz.\n",
    );
  });

  test("D-SKN-01: resolves a folder reference through the supplied reference names", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-supplied-folder-names-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const userDirectory = path.join(skillsDirectory, "user");
    await mkdir(userDirectory, { recursive: true });
    await writeFile(
      path.join(userDirectory, "SKILL.md"),
      "---\nname: user\ndescription: User\n---\nRun acme:ext.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
      referenceNames: {
        skills: ["acme-user", "acme-other"],
        skillsByFolderName: new Map([["acme-ext", "acme-other"]]),
        commands: [],
        workflows: [],
      },
    });
    assert.strictEqual(prepared.kind, "staged");
    const user = await readFile(path.join(prepared.stagingRoot, "acme-user", "SKILL.md"), "utf8");

    // assert
    assert.strictEqual(
      user,
      "---\nname: acme-user\ndescription: User\n" +
        recordLine(["acme:user", "user"], pluginRoot, pluginDataDir) +
        "---\nRun /skill:acme-other.\n",
    );
  });

  test("SKTK-01: rewrites references in a degraded skill's preserved body", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-tokens-degraded-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const brokenDirectory = path.join(skillsDirectory, "broken");
    const toolDirectory = path.join(skillsDirectory, "tool");
    await mkdir(brokenDirectory, { recursive: true });
    await mkdir(toolDirectory, { recursive: true });
    await writeFile(
      path.join(brokenDirectory, "SKILL.md"),
      "---\nname: 'one' two\ndescription: discarded\n---\n\nRun acme:acme-tool after the break.\n",
    );
    await writeFile(
      path.join(toolDirectory, "SKILL.md"),
      "---\nname: tool\ndescription: Cleanup tool\n---\n\nTool body.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const brokenBytes = await readFile(path.join(prepared.stagingRoot, "acme-broken", "SKILL.md"));

    // assert
    assert.deepStrictEqual(prepared.result.stagedNames, ["acme-broken", "acme-tool"]);
    assert.deepStrictEqual(
      prepared.result.degraded.map((record) => record.generatedName),
      ["acme-broken"],
    );
    assert.deepStrictEqual(
      brokenBytes,
      Buffer.from(
        "---\nname: acme-broken\n" +
          "description: Source frontmatter could not be parsed.\n" +
          "disable-model-invocation: true\n" +
          recordLine(["acme:broken"], pluginRoot, pluginDataDir) +
          "---\n\nRun /skill:acme-tool after the break.",
      ),
    );
  });

  test("degrades malformed frontmatter and preserves the normalized body bytes", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-malformed-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "broken");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\rname: 'one' two\rdescription: discarded\r---\r\r" + "# Broken\r\rBody bytes survive.\r",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedBytes =
      "---\nname: acme-broken\n" +
      "description: Source frontmatter could not be parsed.\n" +
      "disable-model-invocation: true\n" +
      recordLine(["acme:broken"], pluginRoot, pluginDataDir) +
      "---\n\n# Broken\n\nBody bytes survive.";
    const expectedResult = {
      stagedNames: ["acme-broken"],
      recorded: [
        {
          generatedName: "acme-broken",
          sourcePath: skillDirectory,
          targetPath: path.join(locations.skillsTargetDir, "acme-broken"),
        },
      ],
      warnings: [],
      degraded: [
        {
          generatedName: "acme-broken",
          parseError:
            "Unexpected scalar at node end at line 1, column 13:\n\n" +
            "name: 'one' two\n            ^^^\n",
        },
      ],
    };

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-broken", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.deepStrictEqual(prepared.result, expectedResult);
    assert.strictEqual(stagedBytes, expectedBytes);
  });

  test("SKFM-01 stages the author description when only an unquoted colon broke the parse", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-colon-repair-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "helper");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: helper\ndescription: Use this: when reviewing pull requests\n---\n\nBody prose.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedBytes =
      "---\nname: acme-helper\n" +
      'description: "Use this: when reviewing pull requests"\n' +
      recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
      "---\n\nBody prose.\n";
    const expectedResult = {
      stagedNames: ["acme-helper"],
      recorded: [
        {
          generatedName: "acme-helper",
          sourcePath: skillDirectory,
          targetPath: path.join(locations.skillsTargetDir, "acme-helper"),
        },
      ],
      warnings: [],
      degraded: [],
    };

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-helper", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.deepStrictEqual(prepared.result, expectedResult);
    assert.strictEqual(stagedBytes, expectedBytes);
  });

  for (const { title, sourceLines, stagedLines } of [
    {
      title: "a bare * in a tool list",
      sourceLines: "description: Helps\ndisallowed-tools: *\n",
      stagedLines: 'description: Helps\ndisallowed-tools: "*"\n',
    },
    {
      title: "a bare * above a comment line",
      sourceLines: "description: Helps\ndisallowed-tools: *\n  # every tool\n",
      stagedLines: 'description: Helps\ndisallowed-tools: "*"\n  # every tool\n',
    },
    {
      title: "an argument hint of two brackets beside a tool list",
      sourceLines:
        "description: Helps\nargument-hint: [a] [b]\ndisallowed-tools: [Read, Bash]\nmetadata:\n  kind: [a, b]\n",
      stagedLines:
        'description: Helps\nargument-hint: "[a] [b]"\ndisallowed-tools: [Read, Bash]\nmetadata:\n  kind: [a, b]\n',
    },
    {
      title: "a repeated key",
      sourceLines: "description: Helps\ndisallowed-tools: Read\ndisallowed-tools: Bash\n",
      stagedLines: "description: Helps\n\ndisallowed-tools: Bash\n",
    },
  ]) {
    test(`D-RG17-09 stages the repaired frontmatter of a skill with ${title}`, async (t) => {
      // act
      const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
        t,
        "helper",
        `---\nname: helper\n${sourceLines}---\n\nBody prose.\n`,
      );

      // assert
      assert.strictEqual(
        stagedBytes,
        `---\nname: acme-helper\n${stagedLines}` +
          recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
          "---\n\nBody prose.\n",
      );
    });
  }

  test("D-RG17-09 escapes an option value that the repair puts in quote marks", async (t) => {
    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "helper",
      "---\nname: helper\ndescription: Helps\nargument-hint: Use this: ${user_config.folder}\n---\n\nIn ${user_config.folder}.\n",
      { values: new Map([["folder", 'C:\\new "one"']]), sensitive: new Set<string>() },
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      '---\nname: acme-helper\ndescription: Helps\nargument-hint: "Use this: C:\\\\new \\"one\\""\n' +
        recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
        '---\n\nIn C:\\new "one".\n',
    );
  });

  for (const { title, value, hint } of [
    { title: "a repeated key", value: "a\ndisallowed-tools: Foo", hint: "a disallowed-tools: Foo" },
    { title: "a closing fence", value: "a\n---\nb", hint: "a --- b" },
    { title: "a new key", value: "a\ncontext: fork", hint: "a context: fork" },
    { title: "a reference to another option", value: "${user_config.y}", hint: "${user_config.y}" },
  ]) {
    test(`D-RG17-09 keeps the limit of a repaired skill whose hint gets ${title}`, async (t) => {
      // act
      const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
        t,
        "helper",
        "---\nname: helper\ndescription: Helps\nargument-hint: Use: ${user_config.x}\ndisallowed-tools: Read\n---\nBody.\n",
        {
          values: new Map([
            ["x", value],
            ["y", 'q"q\n'],
          ]),
          sensitive: new Set<string>(),
        },
      );

      // assert
      assert.strictEqual(
        stagedBytes,
        `---\nname: acme-helper\ndescription: Helps\nargument-hint: "Use: ${hint}"\ndisallowed-tools: Read\n` +
          recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
          "---\nBody.\n",
      );
    });
  }

  for (const { title, sourceLines, value, message } of [
    {
      title: "repeats the limit of a source that parses",
      sourceLines: "disallowed-tools: Read\nargument-hint: ${user_config.x}\n",
      value: "a\ndisallowed-tools: Foo",
      message:
        /^skill "acme-helper" cannot be staged, because .* -> Map keys must be unique at line /s,
    },
    {
      title: "adds a key to a repaired source",
      sourceLines: "argument-hint: [a] [b]\nlicense: ${user_config.x}\n",
      value: "a\ncontext: fork",
      message: /^skill "acme-helper" cannot be staged, because /,
    },
    {
      title: "ends the block of a source that parses",
      sourceLines: "argument-hint: ${user_config.x}\ndisallowed-tools: Read\n",
      value: "a\n---\nb",
      message: /^skill "acme-helper" cannot be staged, because /,
    },
    {
      title: "ends the author's quote marks in a repaired source",
      sourceLines:
        "argument-hint: [a] [b]\nwhen_to_use: 'in ${user_config.x}'\ndisallowed-tools: Read\n",
      value: "/o'b",
      message:
        /^skill "acme-helper" cannot be staged, because .* -> Unexpected scalar at node end at line /s,
    },
    {
      title: "is a mapping entry in place of a text",
      sourceLines: "argument-hint: ${user_config.x}\ndisallowed-tools: Read\n",
      value: "a: b",
      message:
        /^skill "acme-helper" cannot be staged, because .* -> Nested mappings are not allowed in compact mappings at line /s,
    },
    {
      title: "adds a tool limit",
      sourceLines: "disallowed-tools: Edit(${user_config.x}/**)\n",
      value: "a), Read",
      message: /^skill "acme-helper" cannot be staged, because /,
    },
  ]) {
    test(`D-RG17-09 refuses a skill when an option value ${title}`, async (t) => {
      // act & assert
      await assert.rejects(
        stageSingleSkill(
          t,
          "helper",
          `---\nname: helper\ndescription: Helps\n${sourceLines}---\nBody.\n`,
          { values: new Map([["x", value]]), sensitive: new Set<string>() },
        ),
        (error: unknown) => {
          assert.ok(error instanceof StagedFrontmatterChangedError);
          assert.match(
            [error.message, ...(error.cause instanceof Error ? [error.cause.message] : [])].join(
              " -> ",
            ),
            message,
          );
          return true;
        },
      );
    });
  }

  for (const { title, sourceLines, value, stagedLines } of [
    {
      title: "a folder with a comment mark in two tool limits",
      sourceLines: "disallowed-tools: Edit(${user_config.x}/**), Write(${user_config.x}/**)\n",
      value: "docs #1",
      stagedLines: 'disallowed-tools: "Edit(docs #1/**), Write(docs #1/**)"\n',
    },
    {
      title: "a bare * as its tool limit",
      sourceLines: "disallowed-tools: ${user_config.x}\n",
      value: "*",
      stagedLines: 'disallowed-tools: "*"\n',
    },
    {
      title: "a mapping as an item of its allowed tools",
      sourceLines: "allowed-tools:\n  - Bash(echo ${user_config.x})\n",
      value: "Note: hi",
      stagedLines: "allowed-tools:\n  - Bash(echo Note: hi)\n",
    },
  ]) {
    test(`D-RG17-09 stages a skill that an option value gives ${title}`, async (t) => {
      // act
      const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
        t,
        "helper",
        `---\nname: helper\ndescription: Helps\n${sourceLines}---\nBody.\n`,
        { values: new Map([["x", value]]), sensitive: new Set<string>() },
      );

      // assert
      assert.strictEqual(
        stagedBytes,
        `---\nname: acme-helper\ndescription: Helps\n${stagedLines}` +
          recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
          "---\nBody.\n",
      );
    });
  }

  for (const { form, sourceLines, stagedLines } of [
    {
      form: "on a plain line, which keeps its bytes",
      sourceLines: "disallowed-tools: Skill(acme:helper) # itself\n",
      stagedLines: "disallowed-tools: Skill(acme:helper) # itself\n",
    },
    {
      form: "that is the alias of another field",
      sourceLines: "metadata: &l Skill(acme:helper)\ndisallowed-tools: *l\n",
      stagedLines: "metadata: &l Skill(acme:helper)\ndisallowed-tools: *l\n",
    },
    {
      form: "behind an explicit key",
      sourceLines: "? disallowed-tools\n: Skill(acme:helper)\n",
      stagedLines: "? disallowed-tools\n: Skill(acme:helper)\n",
    },
  ]) {
    test(`D-RG5-04 keeps the Claude Code name of a tool limit ${form}`, async (t) => {
      // act
      const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
        t,
        "helper",
        `---\nname: helper\ndescription: Helps\n${sourceLines}---\nBody.\n`,
      );

      // assert
      assert.strictEqual(
        stagedBytes,
        `---\nname: acme-helper\ndescription: Helps\n${stagedLines}` +
          recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
          "---\nBody.\n",
      );
    });
  }

  for (const { field, sourceLines } of [
    { field: "agent", sourceLines: "context: fork\nagent: acme:helper\n" },
    { field: "allowed-tools", sourceLines: "allowed-tools: Agent(acme:helper), Read\n" },
    { field: "arguments", sourceLines: "arguments: [acme:helper]\n" },
    { field: "model", sourceLines: "model: acme:helper\n" },
    { field: "metadata", sourceLines: "metadata: acme:helper\n" },
  ]) {
    test(`D-RG6-03 stages the ${field} of a skill as the author wrote it when a skill has the same name`, async (t) => {
      // arrange
      const files = {
        "caller/SKILL.md": `---\nname: caller\ndescription: Runs acme:helper.\n${sourceLines}---\nRun acme:helper.\n`,
        "helper/SKILL.md": "---\nname: helper\ndescription: Helps\n---\n",
      };

      // act
      const { prepared } = await stageSkillFiles(t, files);
      const staged = await readFile(
        path.join(prepared.stagingRoot, "acme-caller", "SKILL.md"),
        "utf8",
      );

      // assert
      assert.strictEqual(
        staged.replace(/^pi-claude-marketplace: .*\n/m, ""),
        `---\nname: acme-caller\ndescription: Runs /skill:acme-helper.\n${sourceLines}---\nRun /skill:acme-helper.\n`,
      );
    });
  }

  for (const { form, source, staged, x } of [
    {
      form: "whose last line ends in a lone CR",
      source:
        "---\ndescription: Helps\nwhen_to_use: Now\ncontext: fork\nagent: acme:helper\ndisallowed-tools: Bash\r---\nBody.\n",
      staged:
        '---\nname: acme-caller\ndescription: "Helps Now"\nwhen_to_use: Now\ncontext: fork\nagent: acme:helper\ndisallowed-tools: Bash\n---\nBody.\n',
      x: "",
    },
    {
      form: "whose lines all end in a lone CR",
      source:
        "---\rdescription: Helps\rwhen_to_use: Now\ragent: acme:helper\rdisallowed-tools: Bash\r---\rBody.\r",
      staged:
        '---\nname: acme-caller\ndescription: "Helps Now"\nwhen_to_use: Now\nagent: acme:helper\ndisallowed-tools: Bash\n---\nBody.\n',
      x: "",
    },
    {
      form: "whose limit is the alias of its name",
      source: "---\na: &x Read\nname: &x Bash\ndescription: Helps\ndisallowed-tools: *x\n---\n",
      staged:
        '---\na: &x Read\nname: acme-bash\ndescription: Helps\ndisallowed-tools: "Bash"\n---\n',
      x: "",
    },
    {
      form: "whose limit is the alias of its description",
      source:
        "---\na: &x Read\ndescription: &x Bash\nwhen_to_use: Now\ndisallowed-tools: *x\n---\n",
      staged:
        '---\nname: acme-caller\na: &x Read\ndescription: "Bash Now"\nwhen_to_use: Now\ndisallowed-tools: "Bash"\n---\n',
      x: "",
    },
    {
      form: "whose limit is the alias of the field that install writes over",
      source:
        "---\nname: caller\ndescription: Helps\na: &x Read\npi-claude-marketplace: &x Bash\ndisallowed-tools: *x\n---\n",
      staged:
        '---\nname: acme-caller\ndescription: Helps\na: &x Read\ndisallowed-tools: "Bash"\n---\n',
      x: "",
    },
    {
      form: "whose limit is the only alias of its description",
      source:
        "---\nname: caller\ndescription: &x Bash\nwhen_to_use: Now\ndisallowed-tools: *x\n---\n",
      staged:
        '---\nname: acme-caller\ndescription: "Bash Now"\nwhen_to_use: Now\ndisallowed-tools: "Bash"\n---\n',
      x: "",
    },
    {
      form: "whose agent is the alias of its name",
      source:
        "---\na: &x acme:helper\nname: &x Explore\ndescription: Helps\ncontext: fork\nagent: *x\n---\n",
      staged:
        '---\na: &x acme:helper\nname: acme-explore\ndescription: Helps\ncontext: fork\nagent: "Explore"\n---\n',
      x: "",
    },
    {
      form: "whose limit is the alias of a tagged argument hint",
      source:
        "---\nname: caller\ndescription: Runs acme:helper.\nargument-hint: !!str &x Skill(acme:helper)\ndisallowed-tools: *x\n---\n",
      staged:
        "---\nname: acme-caller\ndescription: Runs /skill:acme-helper.\nargument-hint: !!str &x Skill(acme:helper)\ndisallowed-tools: *x\n---\n",
      x: "",
    },
    {
      form: "whose agent is the alias of a later line of its description",
      source:
        "---\nname: caller\ndescription:\n  &x acme:helper\ncontext: fork\nagent: *x\n---\nRun acme:helper.\n",
      staged:
        "---\nname: acme-caller\ndescription:\n  &x acme:helper\ncontext: fork\nagent: *x\n---\nRun /skill:acme-helper.\n",
      x: "",
    },
    {
      form: "whose agent is the alias of an item of its argument hint",
      source:
        "---\nname: caller\ndescription: Helps\nargument-hint:\n  - &x acme:helper\ncontext: fork\nagent: *x\n---\n",
      staged:
        "---\nname: acme-caller\ndescription: Helps\nargument-hint:\n  - &x acme:helper\ncontext: fork\nagent: *x\n---\n",
      x: "",
    },
    {
      form: "whose limit has an anchor that a later field uses",
      source:
        "---\nname: caller\ndescription: Helps\ndisallowed-tools: &n Edit(${user_config.x}/y)\nallowed-tools: *n\n---\n",
      staged:
        "---\nname: acme-caller\ndescription: Helps\ndisallowed-tools: &n Edit(/a/y)\nallowed-tools: *n\n---\n",
      x: "/a",
    },
    {
      form: "whose agent stands under a comment that an option value breaks",
      source:
        "---\nname: caller\ndescription: Helps\ncontext: fork\nagent: # ${user_config.x}\n  acme:helper\n---\n",
      staged:
        '---\nname: acme-caller\ndescription: Helps\ncontext: fork\nagent: "acme:helper"\n\n---\n',
      x: "a\n  b",
    },
  ]) {
    test(`D-RG17-09 keeps the tool limits and the agent of a skill ${form}`, async (t) => {
      // arrange
      const files = {
        "caller/SKILL.md": source,
        "helper/SKILL.md": "---\nname: helper\ndescription: Helps\n---\n",
      };
      const options = { values: new Map([["x", x]]), sensitive: new Set<string>() };

      // act
      const { prepared } = await stageSkillFiles(t, files, options);
      const stagedBytes = await readFile(
        path.join(prepared.stagingRoot, String(prepared.result.stagedNames[0]), "SKILL.md"),
        "utf8",
      );

      // assert
      assert.strictEqual(stagedBytes.replace(/^pi-claude-marketplace: .*\n/m, ""), staged);
    });
  }

  test("D-RG17-09 refuses a skill whose agent, in a form that no line can replace, is the alias of its name", async (t) => {
    // arrange
    const source =
      "---\na: &x acme:helper\nname: &x Explore\ndescription: Helps\ncontext: fork\n? agent\n: *x\n---\n";

    // act & assert
    await assert.rejects(stageSingleSkill(t, "helper", source), {
      name: "StagedFrontmatterChangedError",
      message:
        'skill "acme-explore" cannot be staged, because writing plugin options, paths and names into its frontmatter would change its keys, its tool limits or its agent',
    });
  });

  test("D-RG10-02 keeps the names in a skill's hooks as the author wrote them, in the staged field and in the record", async (t) => {
    // arrange
    const hooksLines =
      "hooks:\n" +
      "  PreToolUse:\n" +
      "    - matcher: mcp__x|acme:helper\n" +
      "      hooks:\n" +
      "        - { type: command, if: Skill(acme:helper), command: run acme:helper }\n" +
      "        - { type: prompt, prompt: Judge acme:helper }\n" +
      "        - { type: mcp_tool, server: s, tool: t, input: { name: acme:helper } }\n";
    const recordedHooks =
      '{"PreToolUse":[{"matcher":"mcp__x|acme:helper","hooks":[' +
      '{"type":"command","if":"Skill(acme:helper)","command":"run acme:helper"},' +
      '{"type":"prompt","prompt":"Judge acme:helper"},' +
      '{"type":"mcp_tool","server":"s","tool":"t","input":{"name":"acme:helper"}}]}]}';

    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "helper",
      `---\nname: helper\ndescription: Runs acme:helper.\n${hooksLines}---\nBody.\n`,
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      `---\nname: acme-helper\ndescription: Runs /skill:acme-helper.\n${hooksLines}` +
        `pi-claude-marketplace: {"names":["acme:helper","helper"],"pluginRoot":${JSON.stringify(pluginRoot)},` +
        `"pluginData":${JSON.stringify(pluginDataDir)},"hooks":${recordedHooks}}\n---\nBody.\n`,
    );
  });

  test("SKTK-01 rewrites a reference in the when_to_use and the argument hint of a skill", async (t) => {
    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "helper",
      "---\nname: helper\ndescription: Helps\nwhen_to_use: Before acme:helper\nargument-hint: for acme:helper\n---\nBody.\n",
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      '---\nname: acme-helper\ndescription: "Helps Before /skill:acme-helper"\n' +
        "when_to_use: Before /skill:acme-helper\nargument-hint: for /skill:acme-helper\n" +
        recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
        "---\nBody.\n",
    );
  });

  test("T-03-01 fills the description of a skill once", async (t) => {
    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "helper",
      "---\nname: helper\ndescription: Use ${user_config.x}\n---\nBody.\n",
      {
        values: new Map([
          ["x", "${user_config.y}"],
          ["y", 'q"q'],
        ]),
        sensitive: new Set<string>(),
      },
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      '---\nname: acme-helper\ndescription: "Use ${user_config.y}"\n' +
        recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
        "---\nBody.\n",
    );
  });

  test("SKFM-01 degrades with the source error when the colon was not the only defect", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-colon-still-broken-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "broken");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: 'one' two\ndescription: Use this: when reviewing\n---\n\n" +
        "# Broken\n\nBody bytes survive.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedBytes =
      "---\nname: acme-broken\n" +
      "description: Source frontmatter could not be parsed.\n" +
      "disable-model-invocation: true\n" +
      recordLine(["acme:broken"], pluginRoot, pluginDataDir) +
      "---\n\n# Broken\n\nBody bytes survive.";
    const expectedResult = {
      stagedNames: ["acme-broken"],
      recorded: [
        {
          generatedName: "acme-broken",
          sourcePath: skillDirectory,
          targetPath: path.join(locations.skillsTargetDir, "acme-broken"),
        },
      ],
      warnings: [],
      degraded: [
        {
          generatedName: "acme-broken",
          parseError:
            "Unexpected scalar at node end at line 1, column 13:\n\n" +
            "name: 'one' two\n            ^^^\n",
        },
      ],
    };

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-broken", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.deepStrictEqual(prepared.result, expectedResult);
    assert.strictEqual(stagedBytes, expectedBytes);
  });

  test("SKFM-01 folds when_to_use into a repaired description", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-colon-augment-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "helper");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: helper\ndescription: Use this: when reviewing\n" +
        "when_to_use: For pull requests\n---\n\nBody.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedBytes =
      "---\nname: acme-helper\n" +
      'description: "Use this: when reviewing For pull requests"\n' +
      "when_to_use: For pull requests\n" +
      recordLine(["acme:helper", "helper"], pluginRoot, pluginDataDir) +
      "---\n\nBody.\n";

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-helper", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.deepStrictEqual(prepared.result.degraded, []);
    assert.strictEqual(stagedBytes, expectedBytes);
  });

  test("fills and caps descriptions without changing sibling frontmatter", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-description-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const emptyDirectory = path.join(skillsDirectory, "empty");
    const proseDirectory = path.join(skillsDirectory, "prose");
    const foldedDirectory = path.join(skillsDirectory, "folded");
    await mkdir(emptyDirectory, { recursive: true });
    await mkdir(proseDirectory, { recursive: true });
    await mkdir(foldedDirectory, { recursive: true });
    await writeFile(path.join(emptyDirectory, "SKILL.md"), "---\nname: empty\nversion: 1\n---\n");
    await writeFile(
      path.join(proseDirectory, "SKILL.md"),
      "---\nname: prose\nversion: 2\n---\n\n# Heading\n\n" +
        "First prose line.\nSecond prose line.\n\nLater.\n",
    );
    const description = "a".repeat(1000);
    const whenToUse = "b".repeat(536);
    await writeFile(
      path.join(foldedDirectory, "SKILL.md"),
      "---\nname: folded\ndescription: >-\n  " +
        description +
        "\nversion: 3\nwhen_to_use: " +
        whenToUse +
        "\n---\n\nBody.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedEmpty =
      '---\nname: acme-empty\nversion: 1\ndescription: "Plugin skill"\n' +
      recordLine(["acme:empty", "empty"], pluginRoot, pluginDataDir) +
      "---\n";
    const expectedProse =
      '---\nname: acme-prose\nversion: 2\ndescription: "Heading"\n' +
      recordLine(["acme:prose", "prose"], pluginRoot, pluginDataDir) +
      "---\n\n# Heading\n\nFirst prose line.\nSecond prose line.\n\nLater.\n";
    const expectedFoldedDescription = description + " " + "b".repeat(535);
    const expectedFolded =
      "---\nname: acme-folded\n" +
      'description: "' +
      expectedFoldedDescription +
      '"\nversion: 3\nwhen_to_use: ' +
      whenToUse +
      "\n" +
      recordLine(["acme:folded", "folded"], pluginRoot, pluginDataDir) +
      "---\n\nBody.\n";

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const emptyBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-empty", "SKILL.md"),
      "utf8",
    );
    const proseBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-prose", "SKILL.md"),
      "utf8",
    );
    const foldedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-folded", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.strictEqual(emptyBytes, expectedEmpty);
    assert.strictEqual(proseBytes, expectedProse);
    assert.strictEqual(foldedBytes, expectedFolded);
    assert.deepStrictEqual(prepared.result.degraded, []);
  });

  for (const { behavior, source, expectedFrontmatter, expectedBody } of [
    {
      behavior: "the first line of the body, without the rest of its paragraph",
      source:
        "---\nname: brief\n---\n\nFirst line of the brief.\nSecond line of the same paragraph.\n",
      expectedFrontmatter: '---\nname: acme-brief\ndescription: "First line of the brief."\n',
      expectedBody: "\nFirst line of the brief.\nSecond line of the same paragraph.\n",
    },
    {
      behavior: "the text of a leading heading without its marks",
      source: "---\nname: brief\n---\n\n# Review a change\n\nRead the diff.\n",
      expectedFrontmatter: '---\nname: acme-brief\ndescription: "Review a change"\n',
      expectedBody: "\n# Review a change\n\nRead the diff.\n",
    },
    {
      behavior: "Plugin skill for an empty body",
      source: "---\nname: brief\n---\n",
      expectedFrontmatter: '---\nname: acme-brief\ndescription: "Plugin skill"\n',
      expectedBody: "",
    },
  ]) {
    test(`D-CF2-07: fills a missing description with ${behavior}`, async (t) => {
      // act
      const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(t, "brief", source);

      // assert
      assert.strictEqual(
        stagedBytes,
        expectedFrontmatter +
          recordLine(["acme:brief", "brief"], pluginRoot, pluginDataDir) +
          "---\n" +
          expectedBody,
      );
    });
  }

  test("NREG-01: keeps a present description byte for byte", async (t) => {
    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "brief",
      "---\nname: brief\ndescription:   Kept as written  \n---\n\nFirst line.\n",
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      "---\nname: acme-brief\ndescription:   Kept as written  \n" +
        recordLine(["acme:brief", "brief"], pluginRoot, pluginDataDir) +
        "---\n\nFirst line.\n",
    );
  });

  test("WTU-01: stages when_to_use after the fallback as one double-quoted scalar", async (t) => {
    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "greet",
      "---\nname: greet\nwhen_to_use: Use it when greeting.\n---\n\nGreets.\n",
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      "---\nname: acme-greet\nwhen_to_use: Use it when greeting.\n" +
        'description: "Greets. Use it when greeting."\n' +
        recordLine(["acme:greet", "greet"], pluginRoot, pluginDataDir) +
        "---\n\nGreets.\n",
    );
  });

  test("WTU-01: folds when_to_use onto the fallback and cuts the result at 1,536", async (t) => {
    // arrange
    const whenToUse = "w".repeat(1600);
    const expectedDescription = "First line. " + "w".repeat(1536 - "First line.\n".length);

    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "brief",
      "---\nname: brief\nwhen_to_use: " + whenToUse + "\n---\n\nFirst line.\n",
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      "---\nname: acme-brief\nwhen_to_use: " +
        whenToUse +
        '\ndescription: "' +
        expectedDescription +
        '"\n' +
        recordLine(["acme:brief", "brief"], pluginRoot, pluginDataDir) +
        "---\n\nFirst line.\n",
    );
  });

  test("D-CF2-02: stores each skill's names, a shared alias going to the first claimant", async (t) => {
    // arrange
    // D-SKN-01: `dupe-a` takes the Pi name of the shared `same`, `dupe-b`
    // keeps its folder name, and so does `helper`, whose `name` is the folder
    // name of `dupe-b`.
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-names-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const sources = {
      "dupe-a": "---\nname: same\ndescription: First\n---\n",
      "dupe-b": "---\nname: same\ndescription: Second\n---\n",
      helper: "---\nname: acme:dupe-b\ndescription: Helper\n---\n\nRun acme:review first.\n",
      review: "---\nname: fancy\ndescription: Review\n---\n",
    };
    for (const [directory, source] of Object.entries(sources)) {
      await mkdir(path.join(skillsDirectory, directory), { recursive: true });
      await writeFile(path.join(skillsDirectory, directory, "SKILL.md"), source);
    }

    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedFiles = {
      "acme-same":
        "---\nname: acme-same\ndescription: First\n" +
        recordLine(["acme:dupe-a", "acme:same", "same"], pluginRoot, pluginDataDir) +
        "---\n",
      "acme-dupe-b":
        "---\nname: acme-dupe-b\ndescription: Second\n" +
        recordLine(["acme:dupe-b"], pluginRoot, pluginDataDir) +
        "---\n",
      "acme-helper":
        "---\nname: acme-helper\ndescription: Helper\n" +
        recordLine(["acme:helper"], pluginRoot, pluginDataDir) +
        "---\n\nRun /skill:acme-fancy first.\n",
      "acme-fancy":
        "---\nname: acme-fancy\ndescription: Review\n" +
        recordLine(["acme:review", "acme:fancy", "fancy"], pluginRoot, pluginDataDir) +
        "---\n",
    };

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedFiles = Object.fromEntries(
      await Promise.all(
        prepared.result.stagedNames.map(
          async (name) =>
            [
              name,
              await readFile(path.join(prepared.stagingRoot, name, "SKILL.md"), "utf8"),
            ] as const,
        ),
      ),
    );

    // assert
    assert.deepStrictEqual(stagedFiles, expectedFiles);
  });

  test("D-CF2-03: stores no qualified alias that a command of the plugin is named", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-command-names-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    await mkdir(path.join(skillsDirectory, "review"), { recursive: true });
    await writeFile(
      path.join(skillsDirectory, "review", "SKILL.md"),
      "---\nname: clash\ndescription: Review\n---\n",
    );
    await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
    await writeFile(path.join(pluginRoot, "commands", "clash.md"), "Clash command.\n");
    const resolved = {
      installable: true,
      state: "installable",
      name: "acme",
      pluginRoot,
      supported: ["skills", "commands"],
      unsupported: [],
      notes: [],
      componentPaths: {
        skills: [skillsDirectory],
        commands: ["commands"],
        agents: [],
        workflows: [],
      },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    } satisfies ResolvedPluginInstallable;

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-clash", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      "---\nname: acme-clash\ndescription: Review\n" +
        recordLine(["acme:review", "clash"], pluginRoot, pluginDataDir) +
        "---\n",
    );
  });

  test("D-CF2-08: follows the discovery warnings with each skill's dropped fields in skill order", async (t) => {
    // arrange
    const sources = {
      "acme-tool": "---\nname: acme-tool\ndescription: Winning\npaths: src\n---\n",
      review: "---\nname: review\npaths: src\ndescription: Reviews\neffort: high\n---\n",
      tool: "---\nname: tool\ndescription: Losing\nhooks: {}\n---\n",
    };

    // act
    const { warnings, skillsDirectory } = await stagedSkillWarnings(t, sources);

    // assert
    assert.deepStrictEqual(warnings, [
      {
        kind: "discovery",
        message:
          'skill source "tool" in "' +
          skillsDirectory +
          '" elides to generated name "acme-tool", already produced by skill source ' +
          '"acme-tool"; ignoring duplicate.',
      },
      { kind: "discovery", message: "[acme-tool] dropped fields: paths" },
      { kind: "discovery", message: "[review] dropped fields: paths" },
    ]);
  });

  test("D-RG6-07: counts the staged skills whose frontmatter forks", async (t) => {
    // act
    const { prepared } = await stageSkillFiles(t, {
      "scan/SKILL.md": "---\nname: scan\ndescription: Scans\ncontext: fork\n---\nScan.\n",
      "plan/SKILL.md": "---\nname: plan\ndescription: Plans\ncontext: fork\nagent: Plan\n---\n",
      "tidy/SKILL.md": "---\nname: tidy\ndescription: Tidies\ncontext: inline\n---\n",
      "broken/SKILL.md": "---\ncontext: fork\nkey: 'one' two\n---\nBody.\n",
    });

    // assert
    assert.strictEqual(prepared.result.forkCount, 2);
  });

  test("D-RG6-07: leaves the fork count out when no staged skill forks", async (t) => {
    // act
    const { prepared } = await stageSkillFiles(t, {
      "tidy/SKILL.md": "---\nname: tidy\ndescription: Tidies\n---\n",
    });

    // assert
    assert.strictEqual(Object.hasOwn(prepared.result, "forkCount"), false);
  });

  test("D-RG5-06: reports each install line of a skill as one warning, the effort line after the dropped fields", async (t) => {
    // act
    const { warnings } = await stagedSkillWarnings(t, {
      review: "---\nname: review\ndescription: Reviews\neffort: turbo\npaths: src\n---\n",
    });

    // assert
    assert.deepStrictEqual(warnings, [
      { kind: "discovery", message: "[review] dropped fields: paths" },
      {
        kind: "discovery",
        message: `[review] unknown effort value "turbo" -- the session's thinking level applies`,
      },
    ]);
  });

  test("D-CF2-08: reports the dropped fields of a skill whose frontmatter was repaired", async (t) => {
    // act
    const { warnings } = await stagedSkillWarnings(t, {
      helper: "---\nname: helper\ndescription: Use this: when reviewing\npaths: src\n---\n",
    });

    // assert
    assert.deepStrictEqual(warnings, [
      { kind: "discovery", message: "[helper] dropped fields: paths" },
    ]);
  });

  test("D-CF2-08: reports no dropped fields for a skill whose frontmatter does not parse", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-degraded-dropped-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "broken");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: 'one' two\npaths: src\n---\n\nBody.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["acme-broken"],
      recorded: [
        {
          generatedName: "acme-broken",
          sourcePath: skillDirectory,
          targetPath: path.join(locations.skillsTargetDir, "acme-broken"),
        },
      ],
      warnings: [],
      degraded: [
        {
          generatedName: "acme-broken",
          parseError:
            "Unexpected scalar at node end at line 1, column 13:\n\n" +
            "name: 'one' two\n            ^^^\n",
        },
      ],
    });
  });

  test("D-CF2-08: reports nothing for a skill that sets none of the dropped fields", async (t) => {
    // act
    const { warnings } = await stagedSkillWarnings(t, {
      plain: "---\nname: plain\ndescription: Plain\nallowed-tools: Read\n---\n",
    });

    // assert
    assert.deepStrictEqual(warnings, []);
  });

  test("D-CF2-02: replaces an author's own record key with the stored record", async (t) => {
    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "brief",
      "---\nname: brief\npi-claude-marketplace:\n  names: [forged]\ndescription: Brief\n---\n",
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      "---\nname: acme-brief\ndescription: Brief\n" +
        recordLine(["acme:brief", "brief"], pluginRoot, pluginDataDir) +
        "---\n",
    );
  });

  test("D-RG10-02: stores the raw hooks in the record while the staged hooks key is substituted", async (t) => {
    // arrange
    const rawHooks = {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [{ type: "command", command: "${CLAUDE_PLUGIN_ROOT}/check.sh" }],
        },
      ],
    };

    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "guard",
      "---\nname: guard\ndescription: Guards\nhooks:\n  PreToolUse:\n    - matcher: Bash\n" +
        "      hooks:\n        - type: command\n          command: ${CLAUDE_PLUGIN_ROOT}/check.sh\n---\n",
    );

    // assert
    const record = { names: ["acme:guard", "guard"], pluginRoot, pluginData: pluginDataDir };
    assert.ok(
      stagedBytes.endsWith(
        `\npi-claude-marketplace: ${JSON.stringify({ ...record, hooks: rawHooks })}\n---\n`,
      ),
    );
    const { frontmatter } = parseFrontmatter(stagedBytes);
    assert.deepStrictEqual(frontmatter.hooks, {
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "command", command: `${pluginRoot}/check.sh` }] },
      ],
    });
    assert.deepStrictEqual(readSkillRecord(frontmatter), { ...record, hooks: rawHooks });
  });

  test("D-RG10-02: stores a hooks key with no value as null", async (t) => {
    // act
    const { stagedBytes } = await stageSingleSkill(
      t,
      "empty",
      "---\nname: empty\ndescription: Empty\nhooks:\n---\n",
    );

    // assert
    const record = readSkillRecord(parseFrontmatter(stagedBytes).frontmatter);
    assert.ok(record !== undefined);
    assert.strictEqual(Object.hasOwn(record, "hooks"), true);
    assert.strictEqual(record.hooks, null);
  });

  test("D-RG10-02: stages a skill whose hooks refer to themselves without hooks, and its later sibling with its own", async (t) => {
    // act
    const { prepared, pluginRoot, pluginDataDir } = await stageSkillFiles(t, {
      "alpha/SKILL.md": "---\nname: alpha\ndescription: Loops\nhooks: &loop {Stop: *loop}\n---\n",
      "beta/SKILL.md": "---\nname: beta\ndescription: Stops\nhooks: {Stop: []}\n---\n",
    });

    // assert
    const staged = (directory: string): Promise<string> =>
      readFile(path.join(prepared.stagingRoot, `acme-${directory}`, "SKILL.md"), "utf8");
    assert.ok(
      (await staged("alpha")).endsWith(
        `\n${recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir)}---\n`,
      ),
    );
    assert.deepStrictEqual(readSkillRecord(parseFrontmatter(await staged("beta")).frontmatter), {
      names: ["acme:beta", "beta"],
      pluginRoot,
      pluginData: pluginDataDir,
      hooks: { Stop: [] },
    });
  });

  test("D-RG10-02: stores no hooks for a skill whose frontmatter does not parse", async (t) => {
    // act
    const { stagedBytes } = await stageSingleSkill(
      t,
      "broken",
      "---\nname: 'one' two\nhooks: {Stop: []}\n---\n\nBody.\n",
    );

    // assert
    const record = readSkillRecord(parseFrontmatter(stagedBytes).frontmatter);
    assert.ok(record !== undefined);
    assert.strictEqual(Object.hasOwn(record, "hooks"), false);
  });

  test("escapes substituted backslashes in an authored description", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-backslashes-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "windows");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: windows\n---\nUses ${CLAUDE_PLUGIN_ROOT}.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const windowsRoot = "C:\\Users\\case\\plugin";
    const expectedBytes =
      '---\nname: acme-windows\ndescription: "Uses C:\\\\Users\\\\case\\\\plugin."\n' +
      recordLine(["acme:windows", "windows"], windowsRoot, pluginDataDir) +
      "---\nUses C:\\Users\\case\\plugin.\n";

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot: windowsRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-windows", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.strictEqual(stagedBytes, expectedBytes);
    assert.deepStrictEqual(prepared.result.degraded, []);
  });

  test("writes each option into the staged description and body (D-PG10-08, D-PG10-09, D-PG10-13)", async (t) => {
    // arrange
    const source =
      "---\nname: opts\ndescription: Mode ${user_config.mode}.\n---\n" +
      "Mode ${user_config.mode} token ${user_config.token} note ${user_config.note}.\n";
    const options = {
      values: new Map([
        ["mode", "fast"],
        ["token", "abc123"],
      ]),
      sensitive: new Set(["token"]),
    };

    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "opts",
      source,
      options,
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      '---\nname: acme-opts\ndescription: "Mode fast."\n' +
        recordLine(["acme:opts", "opts"], pluginRoot, pluginDataDir) +
        "---\nMode fast token [sensitive option 'token' not available in skill content] " +
        "note ${user_config.note}.\n",
    );
  });

  test("keeps every option reference as written for a plugin with no options (D-PG10-21)", async (t) => {
    // arrange
    const source =
      "---\nname: opts\ndescription: Mode ${user_config.mode}.\n---\n" +
      "Mode ${user_config.mode} token ${user_config.token}.\n";

    // act
    const { stagedBytes, pluginRoot, pluginDataDir } = await stageSingleSkill(
      t,
      "opts",
      source,
      undefined,
    );

    // assert
    assert.strictEqual(
      stagedBytes,
      "---\nname: acme-opts\ndescription: Mode ${user_config.mode}.\n" +
        recordLine(["acme:opts", "opts"], pluginRoot, pluginDataDir) +
        "---\nMode ${user_config.mode} token ${user_config.token}.\n",
    );
  });

  test("keeps the project token literal for a user-scope install", async (t) => {
    // arrange
    const { agentDir: scopeRoot } = await createHermeticEnvironment(t, "skills-stage-user-");
    const locations = locationsFor("user", scopeRoot);
    const pluginRoot = path.join(scopeRoot, "plugin");
    const pluginDataDir = path.join(scopeRoot, "plugin-data");
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "vars");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: vars\ndescription: Variables\n---\n" +
        "Root: ${CLAUDE_PLUGIN_ROOT}\nData: ${CLAUDE_PLUGIN_DATA}\n" +
        "Skill: ${CLAUDE_SKILL_DIR}\nProject: ${CLAUDE_PROJECT_DIR}\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const targetDirectory = path.join(locations.skillsTargetDir, "acme-vars");
    const expectedBytes =
      "---\nname: acme-vars\ndescription: Variables\n" +
      recordLine(["acme:vars", "vars"], pluginRoot, pluginDataDir) +
      "---\nRoot: " +
      pluginRoot +
      "\nData: " +
      pluginDataDir +
      "\nSkill: " +
      targetDirectory +
      "\nProject: ${CLAUDE_PROJECT_DIR}\n";

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: path.join(scopeRoot, "ignored-project"),
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const stagedBytes = await readFile(
      path.join(prepared.stagingRoot, "acme-vars", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.strictEqual(stagedBytes, expectedBytes);
  });

  test("cleans the partial staging tree when substituted frontmatter is invalid", async (t) => {
    // arrange
    const { locations, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-invalid-output-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "invalid");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: invalid\ndescription: static\nlicense: ${CLAUDE_PLUGIN_DATA}\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const expectedCause = {
      name: "YAMLParseError",
      message:
        "Flow sequence in block collection must be sufficiently indented and end with a ] at line 3, column 23:\n\n" +
        "license: [unterminated\n                      ^\n",
    };

    // act
    let prepareError: unknown;
    try {
      await prepareStageSkills(createRemovalOps(), {
        locations,
        cwd: scopeRoot,
        knownWorkflowNames: [],
        options: undefined,
        pluginName: "acme",
        pluginRoot: "/plugin",
        pluginDataDir: "[unterminated",
        resolved,
      });
    } catch (error) {
      prepareError = error;
    }

    // assert
    assert.ok(prepareError instanceof StagedFrontmatterChangedError);
    assert.ok(prepareError.cause instanceof Error);
    assert.deepStrictEqual(
      { name: prepareError.cause.name, message: prepareError.cause.message },
      expectedCause,
    );
    assert.deepStrictEqual(await readdir(locations.skillsStagingDir), []);
  });

  test("propagates a copy error and removes its partial staging tree", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-copy-error-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const copyError = Object.assign(new Error("skill copy denied"), { code: "EACCES" });
    const copy = t.mock.method(filesystemPromises, "cp", (): Promise<never> =>
      Promise.reject(copyError),
    );
    t.after(() => {
      copy.mock.restore();
      syncBuiltinESMExports();
    });
    syncBuiltinESMExports();

    // act
    let prepareError: unknown;
    try {
      await prepareStageSkills(createRemovalOps(), {
        locations,
        cwd: scopeRoot,
        knownWorkflowNames: [],
        options: undefined,
        pluginName: "acme",
        pluginRoot,
        pluginDataDir,
        resolved,
      });
    } catch (error) {
      prepareError = error;
    }

    // assert
    assert.strictEqual(prepareError, copyError);
    assert.deepStrictEqual(await readdir(locations.skillsStagingDir), []);
    assert.strictEqual(
      await stat(path.join(locations.skillsTargetDir, "acme-alpha")).catch(() => undefined),
      undefined,
    );
  });

  test("rejects a symlinked target boundary and removes staged bytes", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-stage-symlink-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "safe");
    const outsideDirectory = path.join(scopeRoot, "outside");
    await mkdir(skillDirectory, { recursive: true });
    await mkdir(locations.skillsTargetDir, { recursive: true });
    await mkdir(outsideDirectory, { recursive: true });
    const hostileTarget = path.join(locations.skillsTargetDir, "acme-safe");
    await symlink(outsideDirectory, hostileTarget, "dir");
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: safe\ndescription: Safe skill\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);

    // act
    let prepareError: unknown;
    try {
      await prepareStageSkills(createRemovalOps(), {
        locations,
        cwd: scopeRoot,
        knownWorkflowNames: [],
        options: undefined,
        pluginName: "acme",
        pluginRoot,
        pluginDataDir,
        resolved,
      });
    } catch (error) {
      prepareError = error;
    }

    // assert
    assert.ok(prepareError instanceof SymlinkRefusedError);
    assert.strictEqual(prepareError.linkPath, hostileTarget);
    assert.strictEqual(prepareError.linkTarget, outsideDirectory);
    assert.deepStrictEqual(await readdir(locations.skillsStagingDir), []);
    assert.deepStrictEqual(await readdir(outsideDirectory), []);
  });

  test("WR-05: refuses a skill whose frontmatter holds its name in a flow mapping with other keys, and names the skill", async (t) => {
    // arrange
    const source =
      "---\n{name: review, description: Reviews a change., disable-model-invocation: true}\n---\n\nReview.\n";

    // act & assert
    await assert.rejects(stageSingleSkill(t, "review", source), (error: unknown) => {
      assert.ok(error instanceof SkillFrontmatterNodeError);
      assert.deepStrictEqual(
        [error.skill, error.key, error.line, error.keys],
        ["review", "name", 2, ["name", "description", "disable-model-invocation"]],
      );
      return true;
    });
  });
});

describe("commitPreparedSkills", () => {
  test("accepts a no-op handle without materializing a target", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-noop-",
    );
    await mkdir(pluginRoot, { recursive: true });
    const resolved = installableSkillsPlugin(pluginRoot, []);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });

    // act
    const leak = await commitPreparedSkills(createRemovalOps(), prepared);
    const targetDirectory = await stat(locations.skillsTargetDir).catch(() => undefined);

    // assert
    assert.strictEqual(leak, undefined);
    assert.strictEqual(targetDirectory, undefined);
  });

  test("commits a source led by a byte-order mark as one unmarked frontmatter block", async (t) => {
    // arrange
    // FMBOM-01: a marker makes `rewriteFrontmatterName` take the freshBlock
    // path, which emits a name-only block and leaves the source block -- with
    // its `description` -- as body text. The assertions read the COMMITTED
    // bytes, not a parse result: the installed peer tolerates a leading marker
    // in its own parser, so a parse-only check would pass without the strip.
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-bom-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "reviewer");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "\uFEFF---\nname: source-reviewer\ndescription: Reviews changes\n---\n\nReview carefully.\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const targetFile = path.join(locations.skillsTargetDir, "acme-source-reviewer", "SKILL.md");
    const expectedBytes = Buffer.from(
      "---\nname: acme-source-reviewer\ndescription: Reviews changes\n" +
        recordLine(
          ["acme:reviewer", "acme:source-reviewer", "source-reviewer"],
          pluginRoot,
          pluginDataDir,
        ) +
        "---\n\nReview carefully.\n",
    );

    // act
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    const placed: string[] = [];
    const leak = await commitPreparedSkills(createRemovalOps(), prepared, (name) =>
      placed.push(name),
    );
    assert.deepEqual(placed, [path.basename(path.dirname(targetFile))]);
    const committedBytes = await readFile(targetFile);

    // assert
    assert.strictEqual(leak, undefined);
    assert.deepStrictEqual(committedBytes, expectedBytes);
  });

  test("replaces previous and stale directories with complete staged trees", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-replace-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    const previousDirectory = path.join(locations.skillsTargetDir, "previous");
    const staleDirectory = path.join(locations.skillsTargetDir, "acme-alpha");
    await mkdir(path.join(skillDirectory, "resources"), { recursive: true });
    await mkdir(previousDirectory, { recursive: true });
    await mkdir(staleDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\nBody.\n",
    );
    await writeFile(path.join(skillDirectory, "resources", "a.txt"), "new resource\n");
    await writeFile(path.join(previousDirectory, "SKILL.md"), "previous bytes\n");
    await writeFile(path.join(staleDirectory, "leftover.txt"), "stale bytes\n");
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
      previousSkillNames: ["previous"],
    });
    assert.strictEqual(prepared.kind, "staged");

    // act
    const owned: string[] = [];
    const leak = await commitPreparedSkills(createRemovalOps(), prepared, (name) =>
      owned.push(name),
    );
    const targetBytes = await readFile(
      path.join(locations.skillsTargetDir, "acme-alpha", "SKILL.md"),
      "utf8",
    );
    const resourceBytes = await readFile(
      path.join(locations.skillsTargetDir, "acme-alpha", "resources", "a.txt"),
      "utf8",
    );
    const previousState = await stat(previousDirectory).catch(() => undefined);
    const staleState = await stat(
      path.join(locations.skillsTargetDir, "acme-alpha", "leftover.txt"),
    ).catch(() => undefined);
    const stagingState = await stat(prepared.stagingRoot).catch(() => undefined);

    // assert
    assert.strictEqual(leak, undefined);
    assert.strictEqual(
      targetBytes,
      "---\nname: acme-alpha\ndescription: Alpha\n" +
        recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
        "---\nBody.\n",
    );
    assert.strictEqual(resourceBytes, "new resource\n");
    assert.strictEqual(previousState, undefined);
    assert.strictEqual(staleState, undefined);
    assert.deepEqual(owned, ["acme-alpha"]);
    assert.strictEqual(stagingState, undefined);
  });

  test("propagates a previous-directory removal error without renaming staged bytes", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-remove-error-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    const previousDirectory = path.join(locations.skillsTargetDir, "previous");
    await mkdir(skillDirectory, { recursive: true });
    await mkdir(previousDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n",
    );
    await writeFile(path.join(previousDirectory, "SKILL.md"), "previous bytes\n");
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
      previousSkillNames: ["previous"],
    });
    assert.strictEqual(prepared.kind, "staged");
    const originalRm = filesystemPromises.rm.bind(filesystemPromises);
    const removalError = Object.assign(new Error("previous removal denied"), { code: "EACCES" });
    const removal = t.mock.method(
      filesystemPromises,
      "rm",
      async (
        target: Parameters<typeof originalRm>[0],
        options?: Parameters<typeof originalRm>[1],
      ) => {
        if (String(target) === previousDirectory) {
          throw removalError;
        }

        await originalRm(target, options);
      },
    );
    t.after(() => {
      removal.mock.restore();
      syncBuiltinESMExports();
    });
    syncBuiltinESMExports();

    // act
    let commitError: unknown;
    try {
      await commitPreparedSkills(createRemovalOps(), prepared);
    } catch (error) {
      commitError = error;
    }

    // assert
    assert.strictEqual(commitError, removalError);
    assert.strictEqual(
      await readFile(path.join(previousDirectory, "SKILL.md"), "utf8"),
      "previous bytes\n",
    );
    assert.strictEqual((await stat(prepared.stagingRoot)).isDirectory(), true);
  });

  test("propagates a target inspection error before the rename", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-stat-error-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const targetDirectory = path.join(locations.skillsTargetDir, "acme-alpha");
    const originalStat = filesystemPromises.stat.bind(filesystemPromises);
    const inspectionError = Object.assign(new Error("target inspection denied"), {
      code: "EACCES",
    });
    const inspection = t.mock.method(
      filesystemPromises,
      "stat",
      async (
        target: Parameters<typeof originalStat>[0],
        options?: Parameters<typeof originalStat>[1],
      ) => {
        if (String(target) === targetDirectory) {
          throw inspectionError;
        }

        return originalStat(target, options);
      },
    );
    t.after(() => {
      inspection.mock.restore();
      syncBuiltinESMExports();
    });
    syncBuiltinESMExports();

    // act
    let commitError: unknown;
    try {
      await commitPreparedSkills(createRemovalOps(), prepared);
    } catch (error) {
      commitError = error;
    }

    // assert
    assert.strictEqual(commitError, inspectionError);
    assert.strictEqual((await stat(prepared.stagingRoot)).isDirectory(), true);
    assert.strictEqual(await stat(targetDirectory).catch(() => undefined), undefined);
  });

  test("propagates a rename error and leaves the staged tree intact", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-rename-error-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const renameError = Object.assign(new Error("target rename denied"), { code: "EACCES" });
    const rename = t.mock.method(filesystemPromises, "rename", (): Promise<never> =>
      Promise.reject(renameError),
    );
    t.after(() => {
      rename.mock.restore();
      syncBuiltinESMExports();
    });
    syncBuiltinESMExports();

    // act
    let commitError: unknown;
    try {
      await commitPreparedSkills(createRemovalOps(), prepared);
    } catch (error) {
      commitError = error;
    }

    // assert
    assert.strictEqual(commitError, renameError);
    assert.strictEqual(
      await readFile(path.join(prepared.stagingRoot, "acme-alpha", "SKILL.md"), "utf8"),
      "---\nname: acme-alpha\ndescription: Alpha\n" +
        recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
        "---\n",
    );
  });

  test("returns the complete cleanup leak after a successful rename", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-commit-cleanup-leak-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");
    const cleanupError = Object.assign(new Error("staging cleanup denied"), { code: "EACCES" });
    // The fault is keyed on this one staging root, so a sibling cleanup in the
    // same commit would still succeed. The staged rename below is NOT a port
    // call, so it still moves real bytes and the target read still holds.
    const removal = createRemovalOpsFake({
      boundary: "memory",
      rmErrors: [[prepared.stagingRoot, cleanupError]],
    });
    const expectedLeak =
      "failed to clean up skills staging directory at " +
      prepared.stagingRoot +
      ": staging cleanup denied";

    // act
    const leak = await commitPreparedSkills(removal.removalOps, prepared);
    const targetBytes = await readFile(
      path.join(locations.skillsTargetDir, "acme-alpha", "SKILL.md"),
      "utf8",
    );

    // assert
    assert.strictEqual(leak, expectedLeak);
    assert.strictEqual(
      targetBytes,
      "---\nname: acme-alpha\ndescription: Alpha\n" +
        recordLine(["acme:alpha", "alpha"], pluginRoot, pluginDataDir) +
        "---\n",
    );
    assert.strictEqual((await stat(prepared.stagingRoot)).isDirectory(), true);
  });
});

describe("abortPreparedSkills", () => {
  test("accepts a no-op handle without materializing a directory", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-abort-noop-",
    );
    await mkdir(pluginRoot, { recursive: true });
    const resolved = installableSkillsPlugin(pluginRoot, []);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });

    // act
    const leak = await abortPreparedSkills(createRemovalOps(), prepared);

    // assert
    assert.strictEqual(leak, undefined);
    assert.strictEqual(await stat(locations.skillsStagingDir).catch(() => undefined), undefined);
  });

  test("removes an uncommitted staged tree and is idempotent", async (t) => {
    // arrange
    const { locations, pluginDataDir, pluginRoot, scopeRoot } = await allocateCasePaths(
      t,
      "skills-abort-staged-",
    );
    const skillsDirectory = path.join(pluginRoot, "skills");
    const skillDirectory = path.join(skillsDirectory, "alpha");
    await mkdir(skillDirectory, { recursive: true });
    await writeFile(
      path.join(skillDirectory, "SKILL.md"),
      "---\nname: alpha\ndescription: Alpha\n---\n",
    );
    const resolved = installableSkillsPlugin(pluginRoot, [skillsDirectory]);
    const prepared = await prepareStageSkills(createRemovalOps(), {
      locations,
      cwd: scopeRoot,
      knownWorkflowNames: [],
      options: undefined,
      pluginName: "acme",
      pluginRoot,
      pluginDataDir,
      resolved,
    });
    assert.strictEqual(prepared.kind, "staged");

    // act
    const firstLeak = await abortPreparedSkills(createRemovalOps(), prepared);
    const secondLeak = await abortPreparedSkills(createRemovalOps(), prepared);
    const stagingState = await stat(prepared.stagingRoot).catch(() => undefined);
    const targetState = await stat(locations.skillsTargetDir).catch(() => undefined);

    // assert
    assert.strictEqual(firstLeak, undefined);
    assert.strictEqual(secondLeak, undefined);
    assert.strictEqual(stagingState, undefined);
    assert.strictEqual(targetState, undefined);
  });
});
