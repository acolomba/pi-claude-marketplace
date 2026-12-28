import assert from "node:assert/strict";
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  abortPreparedCommands,
  commitPreparedCommands,
  prepareStageCommands,
} from "../../../extensions/pi-claude-marketplace/bridges/commands/stage.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createRemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import {
  PathContainmentError,
  SymlinkRefusedError,
} from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ResolvedPluginInstallable } from "../../../extensions/pi-claude-marketplace/domain/resolver-types.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

const PLUGIN_NAME = "acme";

async function createProjectLocations(t: TestContext, prefix: string): Promise<ScopedLocations> {
  const scopeRoot = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(scopeRoot, { recursive: true, force: true, maxRetries: 3 }));
  const locations = locationsFor("project", scopeRoot);
  await mkdir(locations.extensionRoot, { recursive: true });
  return locations;
}

async function createPluginRoot(t: TestContext, prefix: string): Promise<string> {
  const pluginRoot = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(pluginRoot, { recursive: true, force: true, maxRetries: 3 }));
  return pluginRoot;
}

function resolvedFor(
  pluginRoot: string,
  commandPaths: readonly string[] = ["commands"],
): ResolvedPluginInstallable {
  return {
    installable: true,
    state: "installable",
    name: PLUGIN_NAME,
    pluginRoot,
    supported: commandPaths.length === 0 ? [] : ["commands"],
    unsupported: [],
    notes: [],
    componentPaths: {
      skills: [],
      commands: [...commandPaths],
      agents: [],
      workflows: [],
    },
    mcpServers: {},
    declaredMcpServers: {},
    defaultEnabled: true,
  };
}

/** The D-CF3-06 / D-PG11-01 record line a staged command ends its frontmatter with. */
function recordLine(pluginRoot: string, pluginData: string, claudeName: string): string {
  return `"pi-claude-marketplace": {"pluginRoot":"${pluginRoot}","pluginData":"${pluginData}","claudeName":"${claudeName}"}\n`;
}

async function pathIsPresent(filePath: string): Promise<boolean> {
  return access(filePath).then(
    () => true,
    () => false,
  );
}

test("stages recursive commands with exact names, records, substitutions, and prompt bytes", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-complete-");
  const pluginRoot = await createPluginRoot(t, "commands-source-complete-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const pluginDataDir = path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME);
  const deploySource =
    "---\ndescription: Deploy the service\n---\n" +
    "Deploy from ${CLAUDE_PLUGIN_ROOT} in ${CLAUDE_PROJECT_DIR}.\n";
  const statusSource =
    "---\ndescription: Show status\n---\n" + "Read ${CLAUDE_PLUGIN_DATA}/status.json.\n";
  const nestedSource = "---\ndescription: Build the web app\n---\nBuild web.\n";
  const expectedDeploy =
    '---\n"description": "Deploy the service"\n' +
    recordLine(pluginRoot, pluginDataDir, "acme:acme-deploy") +
    "---\n" +
    `Deploy from ${pluginRoot} in ${locations.scopeRoot}.\n`;
  const expectedStatus =
    '---\n"description": "Show status"\n' +
    recordLine(pluginRoot, pluginDataDir, "acme:status") +
    "---\n" +
    `Read ${pluginDataDir}/status.json.\n`;
  await mkdir(path.join(commandsRoot, "build"), { recursive: true });
  await writeFile(path.join(commandsRoot, "acme-deploy.md"), deploySource);
  await writeFile(path.join(commandsRoot, "status.md"), statusSource);
  await writeFile(path.join(commandsRoot, "build", "web.md"), nestedSource);

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir,
    resolved: resolvedFor(pluginRoot),
  });
  const commitLeak = await commitPreparedCommands(createRemovalOps(), prepared);
  const promptNames = (await readdir(locations.promptsTargetDir)).sort();
  const deployBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:deploy.md"),
    "utf8",
  );
  const nestedBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:build:web.md"),
    "utf8",
  );
  const statusBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:status.md"),
    "utf8",
  );

  // assert
  assert.strictEqual(prepared.kind, "staged");
  assert.deepStrictEqual(prepared.result, {
    stagedNames: ["acme:deploy", "acme:build:web", "acme:status"],
    recorded: [
      {
        generatedName: "acme:deploy",
        sourcePath: path.join(commandsRoot, "acme-deploy.md"),
        targetPath: path.join(locations.promptsTargetDir, "acme:deploy.md"),
      },
      {
        generatedName: "acme:build:web",
        sourcePath: path.join(commandsRoot, "build", "web.md"),
        targetPath: path.join(locations.promptsTargetDir, "acme:build:web.md"),
      },
      {
        generatedName: "acme:status",
        sourcePath: path.join(commandsRoot, "status.md"),
        targetPath: path.join(locations.promptsTargetDir, "acme:status.md"),
      },
    ],
    warnings: [],
    degraded: [],
  });
  assert.strictEqual(commitLeak, undefined);
  assert.deepStrictEqual(promptNames, ["acme:build:web.md", "acme:deploy.md", "acme:status.md"]);
  assert.strictEqual(deployBytes, expectedDeploy);
  assert.strictEqual(
    nestedBytes,
    '---\n"description": "Build the web app"\n' +
      recordLine(pluginRoot, pluginDataDir, "acme:build:web") +
      "---\nBuild web.\n",
  );
  assert.strictEqual(statusBytes, expectedStatus);
});

test("D-PG10-13 writes the options of its input into each staged command", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-options-");
  const pluginRoot = await createPluginRoot(t, "commands-source-options-");
  const pluginDataDir = path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME);
  await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "commands", "opts.md"),
    "---\ndescription: Options\n---\nMode ${user_config.mode}, token ${user_config.token}.\n",
  );

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: { values: new Map([["mode", "fast"]]), sensitive: new Set(["token"]) },
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir,
    resolved: resolvedFor(pluginRoot),
  });
  await commitPreparedCommands(createRemovalOps(), prepared);
  const staged = await readFile(path.join(locations.promptsTargetDir, "acme:opts.md"), "utf8");

  // assert
  assert.strictEqual(
    staged,
    '---\n"description": "Options"\n' +
      recordLine(pluginRoot, pluginDataDir, "acme:opts") +
      "---\nMode fast, token [sensitive option 'token' not available in skill content].\n",
  );
});

test("rewrites skill and command references in staged command Markdown", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-cross-references-");
  const pluginRoot = await createPluginRoot(t, "commands-cross-references-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(
    path.join(commandsRoot, "review.md"),
    "---\ndescription: Review\n---\nUse tools:helper, then /tools:review or acme:helper.\n",
  );

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data"),
    resolved: { ...resolvedFor(pluginRoot), manifestName: "tools" },
    referenceNames: {
      skills: ["tools-helper"],
      skillsByFolderName: new Map(),
      commands: ["tools:review"],
      workflows: [],
    },
  });
  assert.strictEqual(prepared.kind, "staged");
  const content = await readFile(path.join(prepared.stagingRoot, "tools:review.md"), "utf8");

  // assert
  assert.strictEqual(
    content,
    '---\n"description": "Review"\n' +
      recordLine(pluginRoot, path.join(locations.scopeRoot, "plugin-data"), "tools:review") +
      "---\nUse /skill:tools-helper, then /tools:review or acme:helper.\n",
  );
});

test("stages a source led by a byte-order mark without the marker or a duplicated fence", async (t) => {
  // arrange
  // FMBOM-01: a marker raises no gate-1 throw, so no CMD-01 degrade fires and
  // the marker would ride into the staged prompt, where Pi's loader drops
  // the whole block at load time. The assertion reads
  // the COMMITTED bytes, not a parse result: the installed peer tolerates a
  // leading marker in its own parser, so a parse-only check would pass without
  // the strip.
  const locations = await createProjectLocations(t, "commands-stage-bom-");
  const pluginRoot = await createPluginRoot(t, "commands-source-bom-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const pluginDataDir = path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME);
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(
    path.join(commandsRoot, "deploy.md"),
    "\uFEFF---\ndescription: Deploy the service\npaths: src\n---\nDeploy carefully.\n",
  );
  const expectedDeploy =
    '---\n"description": "Deploy the service"\n"paths": "src"\n' +
    recordLine(pluginRoot, pluginDataDir, "acme:deploy") +
    "---\nDeploy carefully.\n";

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir,
    resolved: resolvedFor(pluginRoot),
  });
  const commitLeak = await commitPreparedCommands(createRemovalOps(), prepared);
  const deployBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:deploy.md"),
    "utf8",
  );

  // assert
  assert.strictEqual(commitLeak, undefined);
  assert.deepStrictEqual(prepared.result, {
    stagedNames: ["acme:deploy"],
    recorded: [
      {
        generatedName: "acme:deploy",
        sourcePath: path.join(commandsRoot, "deploy.md"),
        targetPath: path.join(locations.promptsTargetDir, "acme:deploy.md"),
      },
    ],
    warnings: [{ kind: "discovery", message: "[deploy] dropped fields: paths" }],
    degraded: [],
  });
  assert.strictEqual(deployBytes, expectedDeploy);
});

test("returns a complete no-op and materializes no command directories", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-noop-");
  const pluginRoot = await createPluginRoot(t, "commands-source-noop-");

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot, []),
  });
  const commitLeak = await commitPreparedCommands(createRemovalOps(), prepared);
  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);
  const stagingExists = await pathIsPresent(locations.commandsStagingDir);
  const promptsExist = await pathIsPresent(locations.promptsTargetDir);

  // assert
  assert.deepStrictEqual(prepared, {
    kind: "noop",
    result: { stagedNames: [], recorded: [], warnings: [], degraded: [] },
  });
  assert.strictEqual(commitLeak, undefined);
  assert.strictEqual(abortLeak, undefined);
  assert.strictEqual(stagingExists, false);
  assert.strictEqual(promptsExist, false);
});

test("refuses an outside previous command before changing its complete target tree", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-outside-target-");
  const resourcesRoot = path.dirname(locations.promptsTargetDir);
  const outsideFile = path.join(resourcesRoot, "outside", "command.md");
  await mkdir(path.dirname(outsideFile), { recursive: true });
  await writeFile(outsideFile, "outside command\n");
  const targetTreeBefore = (await readdir(resourcesRoot, { recursive: true })).sort();
  const outsideBytesBefore = await readFile(outsideFile);
  const expectedError = {
    name: "PathContainmentError",
    message: `previous command file escapes ${locations.promptsTargetDir} (resolved: ${outsideFile}).`,
    parent: locations.promptsTargetDir,
    child: outsideFile,
  };
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot: path.join(locations.scopeRoot, "plugin"),
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(path.join(locations.scopeRoot, "plugin"), []),
    previousCommandNames: ["../outside/command"],
  });
  let containmentError: unknown;

  // act
  try {
    await commitPreparedCommands(createRemovalOps(), prepared);
  } catch (error) {
    containmentError = error;
  }

  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);

  // assert
  assert.strictEqual(prepared.kind, "staged");
  assert.deepStrictEqual(prepared.result, {
    stagedNames: [],
    recorded: [],
    warnings: [],
    degraded: [],
  });
  assert.ok(containmentError instanceof PathContainmentError);
  assert.strictEqual(containmentError instanceof SymlinkRefusedError, false);
  assert.deepStrictEqual(
    {
      name: containmentError.name,
      message: containmentError.message,
      parent: containmentError.parent,
      child: containmentError.child,
    },
    expectedError,
  );
  assert.strictEqual(abortLeak, undefined);
  assert.deepStrictEqual(
    (await readdir(resourcesRoot, { recursive: true })).sort(),
    targetTreeBefore,
  );
  assert.deepStrictEqual(await readFile(outsideFile), outsideBytesBefore);
});

test("refuses an intermediate symlink before changing its complete target tree", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-symlink-target-");
  const outsideRoot = path.join(locations.extensionRoot, "outside-prompts");
  const outsideFile = path.join(outsideRoot, "command.md");
  const linkPath = path.join(locations.promptsTargetDir, "link");
  const child = path.join(linkPath, "command.md");
  await mkdir(locations.promptsTargetDir, { recursive: true });
  await mkdir(outsideRoot);
  await writeFile(outsideFile, "outside command\n");
  await symlink(outsideRoot, linkPath);
  const targetTreeBefore = await readdir(locations.promptsTargetDir);
  const outsideTreeBefore = await readdir(outsideRoot);
  const outsideBytesBefore = await readFile(outsideFile);
  const expectedError = {
    name: "SymlinkRefusedError",
    message: `previous command file contains symlink ${linkPath} -> ${outsideRoot} (parent: ${locations.promptsTargetDir}, target: ${child}).`,
    parent: locations.promptsTargetDir,
    child,
    linkPath,
    linkTarget: outsideRoot,
  };
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot: path.join(locations.scopeRoot, "plugin"),
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(path.join(locations.scopeRoot, "plugin"), []),
    previousCommandNames: ["link/command"],
  });
  let symlinkError: unknown;

  // act
  try {
    await commitPreparedCommands(createRemovalOps(), prepared);
  } catch (error) {
    symlinkError = error;
  }

  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);

  // assert
  assert.strictEqual(prepared.kind, "staged");
  assert.deepStrictEqual(prepared.result, {
    stagedNames: [],
    recorded: [],
    warnings: [],
    degraded: [],
  });
  assert.ok(symlinkError instanceof SymlinkRefusedError);
  assert.ok(symlinkError instanceof PathContainmentError);
  assert.deepStrictEqual(
    {
      name: symlinkError.name,
      message: symlinkError.message,
      parent: symlinkError.parent,
      child: symlinkError.child,
      linkPath: symlinkError.linkPath,
      linkTarget: symlinkError.linkTarget,
    },
    expectedError,
  );
  assert.strictEqual(abortLeak, undefined);
  assert.deepStrictEqual(await readdir(locations.promptsTargetDir), targetTreeBefore);
  assert.deepStrictEqual(await readdir(outsideRoot), outsideTreeBefore);
  assert.deepStrictEqual(await readFile(outsideFile), outsideBytesBefore);
});

test("aborts staged commands without creating target prompts", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-abort-");
  const pluginRoot = await createPluginRoot(t, "commands-source-abort-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const commandSource = "---\ndescription: Abort me\n---\nDo not commit.\n";
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "abort.md"), commandSource);

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  assert.strictEqual(prepared.kind, "staged");
  const stagedBytes = await readFile(path.join(prepared.stagingRoot, "acme:abort.md"), "utf8");
  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);
  const stagingExists = await pathIsPresent(prepared.stagingRoot);
  const targetExists = await pathIsPresent(path.join(locations.promptsTargetDir, "acme:abort.md"));

  // assert
  assert.strictEqual(
    stagedBytes,
    '---\n"description": "Abort me"\n' +
      recordLine(
        pluginRoot,
        path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
        "acme:abort",
      ) +
      "---\nDo not commit.\n",
  );
  assert.strictEqual(abortLeak, undefined);
  assert.strictEqual(stagingExists, false);
  assert.strictEqual(targetExists, false);
});

test("removes prior owned prompts and tolerates a missing prior prompt during commit", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-restage-");
  const pluginRoot = await createPluginRoot(t, "commands-source-restage-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const currentSource = "---\ndescription: Current\n---\nCurrent prompt.\n";
  const priorTarget = path.join(locations.promptsTargetDir, "acme:old.md");
  await mkdir(commandsRoot, { recursive: true });
  await mkdir(locations.promptsTargetDir, { recursive: true });
  await writeFile(path.join(commandsRoot, "current.md"), currentSource);
  await writeFile(priorTarget, "old prompt bytes\n");

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
    previousCommandNames: ["acme:old", "acme:already-missing"],
  });
  const commitLeak = await commitPreparedCommands(createRemovalOps(), prepared);
  const priorExists = await pathIsPresent(priorTarget);
  const currentBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:current.md"),
    "utf8",
  );

  // assert
  assert.strictEqual(commitLeak, undefined);
  assert.strictEqual(priorExists, false);
  assert.strictEqual(
    currentBytes,
    '---\n"description": "Current"\n' +
      recordLine(
        pluginRoot,
        path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
        "acme:current",
      ) +
      "---\nCurrent prompt.\n",
  );
});

test("neutralizes malformed frontmatter and preserves exact substituted body bytes", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-malformed-");
  const pluginRoot = await createPluginRoot(t, "commands-source-malformed-");
  const commandsRoot = path.join(pluginRoot, "commands");
  // The fallback description is the first body line, cut at 100 characters,
  // so that line names no path: a temporary directory can be longer.
  const malformedSource =
    "---\ntitle: 'Deploy' the whole thing\ndescription: never reached\n---\n\n" +
    "Run the deployment.\n\nRoot: ${CLAUDE_PLUGIN_ROOT}\n";
  const expectedBytes =
    '---\n"description": "Run the deployment."\n' +
    recordLine(
      pluginRoot,
      path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
      "acme:bad-command",
    ) +
    "---\n" +
    `\nRun the deployment.\n\nRoot: ${pluginRoot}\n`;
  const expectedParseError =
    "Unexpected scalar at node end at line 1, column 17:\n\n" +
    "title: 'Deploy' the whole thing\n                ^^^^^^^^^^^^^^^\n";
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "bad-command.md"), malformedSource);

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  const commitLeak = await commitPreparedCommands(createRemovalOps(), prepared);
  const stagedBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:bad-command.md"),
    "utf8",
  );

  // assert
  assert.strictEqual(prepared.kind, "staged");
  assert.deepStrictEqual(prepared.result.degraded, [
    { generatedName: "acme:bad-command", parseError: expectedParseError },
  ]);
  assert.strictEqual(commitLeak, undefined);
  assert.strictEqual(stagedBytes, expectedBytes);
});

test("substitutes project variables and retains command-inapplicable skill variables", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-project-vars-");
  const pluginRoot = await createPluginRoot(t, "commands-source-project-vars-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const pluginDataDir = path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME);
  const commandSource =
    "Root: ${CLAUDE_PLUGIN_ROOT}\n" +
    "Data: ${CLAUDE_PLUGIN_DATA}\n" +
    "Project: ${CLAUDE_PROJECT_DIR}\n" +
    "Skill: ${CLAUDE_SKILL_DIR}\n";
  const expectedBytes =
    `---\n"description": "Root: ${pluginRoot}"\n` +
    recordLine(pluginRoot, pluginDataDir, "acme:vars") +
    "---\n" +
    `Root: ${pluginRoot}\n` +
    `Data: ${pluginDataDir}\n` +
    `Project: ${locations.scopeRoot}\n` +
    "Skill: ${CLAUDE_SKILL_DIR}\n";
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "vars.md"), commandSource);

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir,
    resolved: resolvedFor(pluginRoot),
  });
  await commitPreparedCommands(createRemovalOps(), prepared);
  const stagedBytes = await readFile(path.join(locations.promptsTargetDir, "acme:vars.md"), "utf8");

  // assert
  assert.strictEqual(stagedBytes, expectedBytes);
});

test("retains the project variable for user scope and restores the user directory", async (t) => {
  // arrange
  const { agentDir: scopeRoot } = await createHermeticEnvironment(t, "commands-stage-user-vars-");
  const locations = locationsFor("user", scopeRoot);
  const pluginRoot = await createPluginRoot(t, "commands-source-user-vars-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const pluginDataDir = path.join(scopeRoot, "plugin-data", PLUGIN_NAME);
  const commandSource =
    "Root: ${CLAUDE_PLUGIN_ROOT}\n" +
    "Data: ${CLAUDE_PLUGIN_DATA}\n" +
    "Project: ${CLAUDE_PROJECT_DIR}\n";
  const expectedBytes =
    `---\n"description": "Root: ${pluginRoot}"\n` +
    recordLine(pluginRoot, pluginDataDir, "acme:vars") +
    "---\n" +
    `Root: ${pluginRoot}\n` +
    `Data: ${pluginDataDir}\n` +
    "Project: ${CLAUDE_PROJECT_DIR}\n";
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "vars.md"), commandSource);

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir,
    resolved: resolvedFor(pluginRoot),
  });
  await commitPreparedCommands(createRemovalOps(), prepared);
  const stagedBytes = await readFile(path.join(locations.promptsTargetDir, "acme:vars.md"), "utf8");

  // assert
  assert.strictEqual(stagedBytes, expectedBytes);
});

test("D-CF3-06 records the same plugin root and data at user and project scope", async (t) => {
  // arrange
  const { agentDir } = await createHermeticEnvironment(t, "commands-stage-record-user-");
  const userLocations = locationsFor("user", agentDir);
  const projectLocations = await createProjectLocations(t, "commands-stage-record-project-");
  const pluginRoot = await createPluginRoot(t, "commands-source-record-");
  const pluginDataDir = path.join(pluginRoot, "data");
  await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
  await writeFile(path.join(pluginRoot, "commands", "scoped.md"), "Scope check.\n");
  const expectedBytes =
    '---\n"description": "Scope check."\n' +
    recordLine(pluginRoot, pluginDataDir, "acme:scoped") +
    "---\nScope check.\n";

  // act
  const stagedBytes = await Promise.all(
    [userLocations, projectLocations].map(async (locations) => {
      const prepared = await prepareStageCommands(createRemovalOps(), {
        locations,
        cwd: locations.scopeRoot,
        options: undefined,
        pluginName: PLUGIN_NAME,
        pluginRoot,
        pluginDataDir,
        resolved: resolvedFor(pluginRoot),
      });
      await commitPreparedCommands(createRemovalOps(), prepared);
      return readFile(path.join(locations.promptsTargetDir, "acme:scoped.md"), "utf8");
    }),
  );

  // assert
  assert.deepStrictEqual(stagedBytes, [expectedBytes, expectedBytes]);
});

test("preserves first-wins discovery warnings on a staged result", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-warning-");
  const pluginRoot = await createPluginRoot(t, "commands-source-warning-");
  const commandsRoot = path.join(pluginRoot, "commands");
  await mkdir(path.join(commandsRoot, "acme-tools"), { recursive: true });
  await mkdir(path.join(commandsRoot, "tools"), { recursive: true });
  await writeFile(path.join(commandsRoot, "acme-tools", "lint.md"), "first prompt\n");
  await writeFile(path.join(commandsRoot, "tools", "lint.md"), "second prompt\n");

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);

  // assert
  assert.strictEqual(prepared.kind, "staged");
  assert.deepStrictEqual(prepared.result.stagedNames, ["acme:tools:lint"]);
  assert.deepStrictEqual(prepared.result.warnings, [
    {
      kind: "discovery",
      message: `command source "tools/lint" in "${commandsRoot}" elides to generated name "acme:tools:lint", already produced by command source "acme-tools/lint"; ignoring duplicate.`,
    },
  ]);
  assert.strictEqual(abortLeak, undefined);
});

test("skips a command that a workflow of its plugin names and stages the others", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-workflow-");
  const pluginRoot = await createPluginRoot(t, "commands-source-workflow-");
  const commandsRoot = path.join(pluginRoot, "commands");
  await mkdir(path.join(commandsRoot, "tools"), { recursive: true });
  await writeFile(path.join(commandsRoot, "hello.md"), "Hello command.\n");
  await writeFile(path.join(commandsRoot, "tools", "lint.md"), "Lint command.\n");
  await writeFile(path.join(commandsRoot, "zeta.md"), "Zeta command.\n");

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
    workflowNames: ["acme:hello", "acme:tools:lint", "acme:other"],
  });
  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);

  // assert
  assert.deepStrictEqual(
    {
      kind: prepared.kind,
      stagedNames: prepared.result.stagedNames,
      recorded: prepared.result.recorded.map((record) => record.generatedName),
      warnings: prepared.result.warnings,
    },
    {
      kind: "staged",
      stagedNames: ["acme:zeta"],
      recorded: ["acme:zeta"],
      warnings: [
        {
          kind: "discovery",
          message:
            'command source "hello" has the same name "acme:hello" as a workflow of the plugin; ignoring the command.',
        },
        {
          kind: "discovery",
          message:
            'command source "tools/lint" has the same name "acme:tools:lint" as a workflow of the plugin; ignoring the command.',
        },
      ],
    },
  );
  assert.strictEqual(abortLeak, undefined);
});

test("returns a no-op with the warning when a workflow names the only command", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-workflow-noop-");
  const pluginRoot = await createPluginRoot(t, "commands-source-workflow-noop-");
  await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
  await writeFile(path.join(pluginRoot, "commands", "hello.md"), "Hello command.\n");

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
    workflowNames: ["acme:hello"],
  });
  const stagingExists = await pathIsPresent(locations.commandsStagingDir);

  // assert
  assert.deepStrictEqual(prepared, {
    kind: "noop",
    result: {
      stagedNames: [],
      recorded: [],
      warnings: [
        {
          kind: "discovery",
          message:
            'command source "hello" has the same name "acme:hello" as a workflow of the plugin; ignoring the command.',
        },
      ],
      degraded: [],
    },
  });
  assert.strictEqual(stagingExists, false);
});

test("D-CF3-09 and D-RG5-06 return the discover warnings, then every install line in command order", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-dropped-");
  const pluginRoot = await createPluginRoot(t, "commands-source-dropped-");
  const commandsRoot = path.join(pluginRoot, "commands");
  await mkdir(path.join(commandsRoot, "acme-tools"), { recursive: true });
  await mkdir(path.join(commandsRoot, "tools"), { recursive: true });
  await writeFile(
    path.join(commandsRoot, "acme-tools", "lint.md"),
    "---\ndescription: Lints.\npaths: src\neffort: high\n---\nLint.\n",
  );
  await writeFile(path.join(commandsRoot, "tools", "lint.md"), "second prompt\n");
  await writeFile(
    path.join(commandsRoot, "deploy.md"),
    "---\ndescription: Deploys.\nargument-hint: <env>\neffort: turbo\nagent: helper\n---\nDeploy.\n",
  );

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);

  // assert
  assert.deepStrictEqual(
    { stagedNames: prepared.result.stagedNames, warnings: prepared.result.warnings },
    {
      stagedNames: ["acme:tools:lint", "acme:deploy"],
      warnings: [
        {
          kind: "discovery",
          message: `command source "tools/lint" in "${commandsRoot}" elides to generated name "acme:tools:lint", already produced by command source "acme-tools/lint"; ignoring duplicate.`,
        },
        { kind: "discovery", message: "[acme-tools/lint] dropped fields: paths" },
        {
          kind: "discovery",
          message: `[deploy] unknown effort value "turbo" -- the session's thinking level applies`,
        },
      ],
    },
  );
  assert.strictEqual(abortLeak, undefined);
});

for (const { label, sources, forkCount } of [
  {
    label: "counts the staged commands whose frontmatter forks",
    sources: {
      "scan.md": "---\ndescription: Scans.\ncontext: fork\n---\nScan.\n",
      "plan.md": "---\ndescription: Plans.\ncontext: fork\nbackground: false\n---\nPlan.\n",
      "tidy.md": "---\ndescription: Tidies.\ncontext: inline\n---\nTidy.\n",
    },
    forkCount: 2,
  },
  {
    label: "leaves the fork count out when no staged command forks",
    sources: { "tidy.md": "---\ndescription: Tidies.\n---\nTidy.\n" },
    forkCount: undefined,
  },
]) {
  test(`D-RG6-07 ${label}`, async (t) => {
    // arrange
    const locations = await createProjectLocations(t, "commands-stage-forks-");
    const pluginRoot = await createPluginRoot(t, "commands-source-forks-");
    const commandsRoot = path.join(pluginRoot, "commands");
    await mkdir(commandsRoot, { recursive: true });
    await Promise.all(
      Object.entries(sources).map(([file, text]) => writeFile(path.join(commandsRoot, file), text)),
    );

    // act
    const prepared = await prepareStageCommands(createRemovalOps(), {
      locations,
      cwd: locations.scopeRoot,
      options: undefined,
      pluginName: PLUGIN_NAME,
      pluginRoot,
      pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
      resolved: resolvedFor(pluginRoot),
    });
    const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);

    // assert
    assert.deepStrictEqual(
      { has: Object.hasOwn(prepared.result, "forkCount"), forkCount: prepared.result.forkCount },
      { has: forkCount !== undefined, forkCount },
    );
    assert.strictEqual(abortLeak, undefined);
  });
}

test("rolls back a partial command commit and removes the staging tree", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-commit-rollback-");
  const pluginRoot = await createPluginRoot(t, "commands-rollback-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const alphaTarget = path.join(locations.promptsTargetDir, "acme:alpha.md");
  const betaTarget = path.join(locations.promptsTargetDir, "acme:beta.md");
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "alpha.md"), "alpha prompt\n");
  await writeFile(path.join(commandsRoot, "beta.md"), "beta prompt\n");
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  assert.strictEqual(prepared.kind, "staged");
  await mkdir(betaTarget, { recursive: true });
  await writeFile(path.join(betaTarget, "blocker.txt"), "keep blocker\n");

  // act
  const error = await commitPreparedCommands(createRemovalOps(), prepared).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const alphaExists = await pathIsPresent(alphaTarget);
  const stagingExists = await pathIsPresent(prepared.stagingRoot);
  const blockerBytes = await readFile(path.join(betaTarget, "blocker.txt"), "utf8");

  // assert
  assert.ok(error instanceof Error);
  assert.strictEqual(alphaExists, false);
  assert.strictEqual(stagingExists, false);
  assert.strictEqual(blockerBytes, "keep blocker\n");
});

test("reports a commit rollback leak without promoting it to manual recovery", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-commit-leak-");
  const pluginRoot = await createPluginRoot(t, "commands-leak-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "alpha.md"), "alpha prompt\n");
  await writeFile(path.join(commandsRoot, "beta.md"), "beta prompt\n");
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  assert.strictEqual(prepared.kind, "staged");
  const betaTarget = path.join(locations.promptsTargetDir, "acme:beta.md");
  await mkdir(betaTarget, { recursive: true });
  await writeFile(path.join(betaTarget, "blocker.txt"), "keep blocker\n");
  const rollbackBlocker = path.join(prepared.stagingRoot, "rollback-blocker.md");
  await mkdir(rollbackBlocker, { recursive: true });
  await writeFile(path.join(rollbackBlocker, "child.txt"), "keep child\n");
  const alphaPair = prepared._renamePairs.find((pair) => pair.to.endsWith("acme:alpha.md"));
  assert.ok(alphaPair);
  const actualFrom = alphaPair.from;
  let fromReads = 0;
  const shiftingAlphaPair = {
    get from(): string {
      fromReads += 1;
      return fromReads === 1 ? actualFrom : rollbackBlocker;
    },
    to: alphaPair.to,
  };
  const shiftingPrepared = {
    ...prepared,
    _renamePairs: prepared._renamePairs.map((pair) =>
      pair === alphaPair ? shiftingAlphaPair : pair,
    ),
  };

  // act
  const error = await commitPreparedCommands(createRemovalOps(), shiftingPrepared).then(
    () => undefined,
    (reason: unknown) => reason,
  );

  // assert
  assert.ok(error instanceof Error);
  assert.notStrictEqual(error.name, "ManualRecoveryError");
  assert.match(error.message, /\(additionally: failed to roll back command rename/);
});

test("propagates a non-missing previous-prompt removal failure", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-commit-unlink-");
  const pluginRoot = await createPluginRoot(t, "commands-unlink-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const blockedPreviousTarget = path.join(locations.promptsTargetDir, "acme:blocked.md");
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "current.md"), "current prompt\n");
  await mkdir(blockedPreviousTarget, { recursive: true });
  await writeFile(path.join(blockedPreviousTarget, "child.txt"), "keep child\n");
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
    previousCommandNames: ["acme:blocked"],
  });

  // act
  const error = await commitPreparedCommands(createRemovalOps(), prepared).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const abortLeak = await abortPreparedCommands(createRemovalOps(), prepared);
  const childBytes = await readFile(path.join(blockedPreviousTarget, "child.txt"), "utf8");

  // assert
  assert.ok(error instanceof Error);
  assert.match(error.message, /(EISDIR|EPERM)/);
  assert.strictEqual(abortLeak, undefined);
  assert.strictEqual(childBytes, "keep child\n");
});

test("names the plugin and generated command when an overlong target cannot be staged", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-long-name-");
  const pluginRoot = await createPluginRoot(t, "commands-long-name-source-");
  const outer = "d".repeat(200);
  const inner = "c".repeat(200);
  const generatedName = `tools:${outer}:${inner}`;
  const commandsRoot = path.join(pluginRoot, "commands");
  await mkdir(path.join(commandsRoot, outer), { recursive: true });
  await writeFile(path.join(commandsRoot, outer, `${inner}.md`), "long command prompt\n");

  // act
  const error = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: { ...resolvedFor(pluginRoot), manifestName: "tools" },
  }).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const stagingChildren = await readdir(locations.commandsStagingDir);

  // assert
  assert.ok(error instanceof Error);
  assert.strictEqual(error.name, "BridgeStagingError");
  assert.strictEqual(
    error.message,
    `command "${generatedName}" of plugin "acme" could not be staged`,
  );
  assert.ok(error.cause instanceof Error);
  assert.match(error.cause.message, /ENAMETOOLONG/);
  assert.deepStrictEqual(stagingChildren, []);
});

test("passes through a non-filesystem staging error and cleans staging", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-name-error-");
  const pluginRoot = await createPluginRoot(t, "commands-name-error-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  let generatedNameSlashChecks = 0;
  t.mock.method(
    String.prototype,
    "includes",
    function (this: string, searchString: string, position?: number) {
      if (this === "acme:current" && searchString === "/") {
        generatedNameSlashChecks += 1;
        return generatedNameSlashChecks >= 2;
      }

      const start = Math.max(position ?? 0, 0);
      for (let index = start; index <= this.length - searchString.length; index += 1) {
        if (this.slice(index, index + searchString.length) === searchString) {
          return true;
        }
      }

      return searchString === "" && start <= this.length;
    },
  );
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "current.md"), "current prompt\n");

  // act
  const error = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  }).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const stagingChildren = await readdir(locations.commandsStagingDir);

  // assert
  assert.ok(error instanceof Error);
  assert.deepStrictEqual(
    { name: error.name, message: error.message, cause: error.cause },
    {
      name: "Error",
      message: 'generated command name "acme:current" must not contain path separators.',
      cause: undefined,
    },
  );
  assert.deepStrictEqual(stagingChildren, []);
});

test("normalizes lone-CR and repeated malformed blocks to exact body bytes", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-malformed-rows-");
  const pluginRoot = await createPluginRoot(t, "commands-malformed-rows-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const loneCrSource = "---\rbad: 'one' two\r---\r\rLone CR body.\r";
  const repeatedSource =
    "---\nalpha: 'one' two\n---\n---\nbeta: 'three' four\n---\nRepeated body.\n";
  const frontmatterOnlySource = "---\nbad: 'one' two\n---";
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "lone-cr.md"), loneCrSource);
  await writeFile(path.join(commandsRoot, "repeated.md"), repeatedSource);
  await writeFile(path.join(commandsRoot, "frontmatter-only.md"), frontmatterOnlySource);

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  });
  await commitPreparedCommands(createRemovalOps(), prepared);
  const loneCrBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:lone-cr.md"),
    "utf8",
  );
  const repeatedBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:repeated.md"),
    "utf8",
  );
  const frontmatterOnlyBytes = await readFile(
    path.join(locations.promptsTargetDir, "acme:frontmatter-only.md"),
    "utf8",
  );

  // assert
  assert.deepStrictEqual(
    prepared.result.degraded.map(({ generatedName }) => generatedName),
    ["acme:frontmatter-only", "acme:lone-cr", "acme:repeated"],
  );
  const pluginDataDir = path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME);
  assert.strictEqual(
    loneCrBytes,
    '---\n"description": "Lone CR body."\n' +
      recordLine(pluginRoot, pluginDataDir, "acme:lone-cr") +
      "---\n\nLone CR body.\n",
  );
  assert.strictEqual(
    repeatedBytes,
    '---\n"description": "Repeated body."\n' +
      recordLine(pluginRoot, pluginDataDir, "acme:repeated") +
      "---\nRepeated body.\n",
  );
  assert.strictEqual(
    frontmatterOnlyBytes,
    '---\n"description": "Plugin command"\n' +
      recordLine(pluginRoot, pluginDataDir, "acme:frontmatter-only") +
      "---\n",
  );
});

test("cleans staging when a repeated malformed block reaches the no-opening safeguard", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-no-opening-");
  const pluginRoot = await createPluginRoot(t, "commands-no-opening-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const repeatedRemainder = "---\nbeta: 'three' four\n---\nPlain body.\n";
  const commandSource = `---\nalpha: 'one' two\n---\n${repeatedRemainder}`;
  let remainderOpeningChecks = 0;
  t.mock.method(
    String.prototype,
    "startsWith",
    function (this: string, searchString: string, position?: number) {
      if (this === repeatedRemainder && searchString === "---") {
        remainderOpeningChecks += 1;
        if (remainderOpeningChecks === 2) {
          return false;
        }
      }

      const start = position ?? 0;
      return this.slice(start, start + searchString.length) === searchString;
    },
  );
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "repeated.md"), commandSource);

  // act
  const error = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  }).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const stagingChildren = await readdir(locations.commandsStagingDir);

  // assert
  assert.ok(error instanceof Error);
  assert.strictEqual(error.name, "BridgeStagingError");
  assert.strictEqual(remainderOpeningChecks, 3);
  assert.deepStrictEqual(stagingChildren, []);
});

test("cleans staging when a repeated malformed block reaches the no-close safeguard", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-no-close-");
  const pluginRoot = await createPluginRoot(t, "commands-no-close-source-");
  const commandsRoot = path.join(pluginRoot, "commands");
  const repeatedRemainder = "---\nbeta: 'three' four\n---\nPlain body.\n";
  const commandSource = `---\nalpha: 'one' two\n---\n${repeatedRemainder}`;
  let remainderCloseSearches = 0;
  t.mock.method(
    String.prototype,
    "indexOf",
    function (this: string, searchString: string, position?: number) {
      if (this === repeatedRemainder && searchString === "\n---") {
        remainderCloseSearches += 1;
        if (remainderCloseSearches === 2) {
          return -1;
        }
      }

      const start = Math.max(position ?? 0, 0);
      if (searchString === "") {
        return Math.min(start, this.length);
      }

      for (let index = start; index <= this.length - searchString.length; index += 1) {
        if (this.slice(index, index + searchString.length) === searchString) {
          return index;
        }
      }

      return -1;
    },
  );
  await mkdir(commandsRoot, { recursive: true });
  await writeFile(path.join(commandsRoot, "repeated.md"), commandSource);

  // act
  const error = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir: path.join(locations.scopeRoot, "plugin-data", PLUGIN_NAME),
    resolved: resolvedFor(pluginRoot),
  }).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const stagingChildren = await readdir(locations.commandsStagingDir);

  // assert
  assert.ok(error instanceof Error);
  assert.strictEqual(error.name, "BridgeStagingError");
  assert.strictEqual(remainderCloseSearches, 3);
  assert.deepStrictEqual(stagingChildren, []);
});

test("D-CF3-03 stages an inline command map entry and records it under the plugin root's commands key", async (t) => {
  // arrange
  const locations = await createProjectLocations(t, "commands-stage-inline-");
  const pluginRoot = await createPluginRoot(t, "commands-source-inline-");
  const pluginDataDir = path.join(pluginRoot, "data");
  const expectedBeta =
    '---\n"description": "Beta from the manifest."\n' +
    recordLine(pluginRoot, pluginDataDir, "acme:beta") +
    "---\nBeta inline body in ${CLAUDE_PLUGIN_ROOT}".replace("${CLAUDE_PLUGIN_ROOT}", pluginRoot);
  const resolved: ResolvedPluginInstallable = {
    ...resolvedFor(pluginRoot, []),
    supported: ["commands"],
    componentPaths: {
      ...resolvedFor(pluginRoot, []).componentPaths,
      commandMap: [
        {
          key: "beta",
          content: "Beta inline body in ${CLAUDE_PLUGIN_ROOT}",
          origin: "manifest",
          description: "Beta from the manifest.",
        },
      ],
    },
  };

  // act
  const prepared = await prepareStageCommands(createRemovalOps(), {
    locations,
    cwd: locations.scopeRoot,
    options: undefined,
    pluginName: PLUGIN_NAME,
    pluginRoot,
    pluginDataDir,
    resolved,
  });
  const commitLeak = await commitPreparedCommands(createRemovalOps(), prepared);

  // assert
  assert.deepStrictEqual(
    { commitLeak, recorded: prepared.result.recorded, warnings: prepared.result.warnings },
    {
      commitLeak: undefined,
      recorded: [
        {
          generatedName: "acme:beta",
          sourcePath: `${pluginRoot}#commands.beta`,
          targetPath: path.join(locations.promptsTargetDir, "acme:beta.md"),
        },
      ],
      warnings: [],
    },
  );
  assert.strictEqual(
    await readFile(path.join(locations.promptsTargetDir, "acme:beta.md"), "utf8"),
    expectedBeta,
  );
});
