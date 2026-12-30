import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { describe, type TestContext } from "node:test";

import {
  commandUpstreamNames,
  discoverPluginSkills,
  skillIdentityName,
} from "../../extensions/pi-claude-marketplace/domain/skill-discovery.ts";

import type {
  CommandMapEntry,
  ResolvedPluginInstallable,
} from "../../extensions/pi-claude-marketplace/domain/resolver-types.ts";

async function createPluginRoot(t: TestContext, prefix: string): Promise<string> {
  const pluginRoot = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(pluginRoot, { recursive: true, force: true }));
  return pluginRoot;
}

function resolvedPlugin(
  pluginRoot: string,
  skills: readonly string[],
  commands: readonly string[] = [],
  commandMap?: CommandMapEntry[],
): ResolvedPluginInstallable {
  return {
    installable: true,
    state: "installable",
    name: "acme",
    pluginRoot,
    supported: ["skills"],
    unsupported: [],
    notes: [],
    componentPaths: {
      skills: [...skills],
      commands: [...commands],
      agents: [],
      workflows: [],
      ...(commandMap !== undefined && { commandMap }),
    },
    mcpServers: {},
    declaredMcpServers: {},
    defaultEnabled: true,
  };
}

async function writeSkill(skillDirectory: string, name: string): Promise<void> {
  await mkdir(skillDirectory, { recursive: true });
  await writeFile(
    path.join(skillDirectory, "SKILL.md"),
    `---\nname: ${name}\ndescription: The ${name} skill.\n---\n\nThe ${name} body.\n`,
  );
}

async function writeCommand(commandFile: string): Promise<void> {
  await mkdir(path.dirname(commandFile), { recursive: true });
  await writeFile(commandFile, "---\ndescription: A command.\n---\n\nThe command body.\n");
}

test("returns no skills when the plugin declares no skill paths", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-empty-");
  const resolved = resolvedPlugin(pluginRoot, []);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("returns no skills when a relative skill parent is absent", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-missing-");
  const resolved = resolvedPlugin(pluginRoot, [path.join("catalog", "skills")]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("discovers a relative skill parent in stable source-name order", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-relative-");
  const skillsRelative = path.join("catalog", "skills");
  const skillsDirectory = path.join(pluginRoot, skillsRelative);
  const knowledgeDirectory = path.join(skillsDirectory, "acme-knowledge");
  const helperDirectory = path.join(skillsDirectory, "helper");
  await mkdir(path.join(knowledgeDirectory, "resources"), { recursive: true });
  await writeFile(
    path.join(knowledgeDirectory, "SKILL.md"),
    "---\nname: acme-knowledge\ndescription: Consult the knowledge base.\n---\n\nUse the bundled lookup.\n",
  );
  await writeFile(
    path.join(knowledgeDirectory, "resources", "lookup.json"),
    '{"answer":"local"}\n',
  );
  await mkdir(helperDirectory, { recursive: true });
  await writeFile(
    path.join(helperDirectory, "SKILL.md"),
    "---\nname: helper\ndescription: Run the helper.\n---\n\nUse the helper procedure.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [skillsRelative]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      {
        sourceName: "acme-knowledge",
        generatedName: "acme-knowledge",
        skillDir: knowledgeDirectory,
      },
      {
        sourceName: "helper",
        generatedName: "acme-helper",
        skillDir: helperDirectory,
      },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("preserves declared parent order while sorting each absolute parent", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-absolute-");
  const firstParent = path.join(pluginRoot, "first-declared");
  const secondParent = path.join(pluginRoot, "second-declared");
  const betaDirectory = path.join(firstParent, "beta");
  const zetaDirectory = path.join(firstParent, "zeta");
  const alphaDirectory = path.join(secondParent, "alpha");
  await mkdir(betaDirectory, { recursive: true });
  await writeFile(
    path.join(betaDirectory, "SKILL.md"),
    "---\nname: beta\ndescription: Beta skill.\n---\n\nBeta body.\n",
  );
  await mkdir(zetaDirectory, { recursive: true });
  await writeFile(
    path.join(zetaDirectory, "SKILL.md"),
    "---\nname: zeta\ndescription: Zeta skill.\n---\n\nZeta body.\n",
  );
  await mkdir(alphaDirectory, { recursive: true });
  await writeFile(
    path.join(alphaDirectory, "SKILL.md"),
    "---\nname: alpha\ndescription: Alpha skill.\n---\n\nAlpha body.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [firstParent, secondParent]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "beta", generatedName: "acme-beta", skillDir: betaDirectory },
      { sourceName: "zeta", generatedName: "acme-zeta", skillDir: zetaDirectory },
      { sourceName: "alpha", generatedName: "acme-alpha", skillDir: alphaDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("discovers a declared relative path that is itself a skill directory", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-self-");
  const skillRelative = path.join("catalog", "implement");
  const skillDirectory = path.join(pluginRoot, skillRelative);
  const nestedDirectory = path.join(skillDirectory, "nested");
  await mkdir(nestedDirectory, { recursive: true });
  await writeFile(
    path.join(skillDirectory, "SKILL.md"),
    "---\nname: implement\ndescription: Implement a task.\n---\n\nFollow the task contract.\n",
  );
  await writeFile(
    path.join(nestedDirectory, "SKILL.md"),
    "---\nname: nested\ndescription: Nested skill.\n---\n\nThis directory is not a second root.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [skillRelative]);

  // act
  const discovery = await discoverPluginSkills({
    pluginName: "mattpocock-skills",
    resolved,
  });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      {
        sourceName: "implement",
        generatedName: "mattpocock-skills-implement",
        skillDir: skillDirectory,
      },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("follows a linked folder and filters hidden, non-regular, nested-only, and undeclared entries", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-filter-");
  const skillsDirectory = path.join(pluginRoot, "skills");
  const hiddenDirectory = path.join(skillsDirectory, ".hidden");
  const missingDocumentDirectory = path.join(skillsDirectory, "missing-document");
  const directoryDocumentDirectory = path.join(skillsDirectory, "directory-document");
  const nestedOnlyDirectory = path.join(skillsDirectory, "nested-only");
  const opaqueDirectory = path.join(skillsDirectory, "opaque");
  const visibleDirectory = path.join(skillsDirectory, "visible");
  const externalDirectory = path.join(pluginRoot, "external-skill");
  const undeclaredDirectory = path.join(pluginRoot, "undeclared", "outside");
  await mkdir(hiddenDirectory, { recursive: true });
  await writeFile(
    path.join(hiddenDirectory, "SKILL.md"),
    "---\nname: hidden\ndescription: Hidden skill.\n---\n\nHidden body.\n",
  );
  await mkdir(missingDocumentDirectory, { recursive: true });
  await writeFile(path.join(missingDocumentDirectory, "README.md"), "No skill document.\n");
  await mkdir(path.join(directoryDocumentDirectory, "SKILL.md"), { recursive: true });
  await mkdir(path.join(nestedOnlyDirectory, "deep"), { recursive: true });
  await writeFile(
    path.join(nestedOnlyDirectory, "deep", "SKILL.md"),
    "---\nname: deep\ndescription: Nested-only skill.\n---\n\nNested body.\n",
  );
  await mkdir(opaqueDirectory, { recursive: true });
  const opaqueDocument = path.join(opaqueDirectory, "SKILL.md");
  await writeFile(
    opaqueDocument,
    "---\nname: opaque\ndescription: Metadata-only discovery.\n---\n\nOpaque body.\n",
  );
  if (process.platform !== "win32") {
    await chmod(opaqueDocument, 0o000);
  }

  await mkdir(visibleDirectory, { recursive: true });
  await writeFile(
    path.join(visibleDirectory, "SKILL.md"),
    "---\nname: visible\ndescription: Visible skill.\n---\n\nVisible body.\n",
  );
  await writeFile(path.join(skillsDirectory, "loose.md"), "Not a skill directory.\n");
  await mkdir(externalDirectory, { recursive: true });
  await writeFile(
    path.join(externalDirectory, "SKILL.md"),
    "---\nname: linked\ndescription: Linked skill.\n---\n\nLinked body.\n",
  );
  await symlink(
    externalDirectory,
    path.join(skillsDirectory, "linked-directory"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await mkdir(undeclaredDirectory, { recursive: true });
  await writeFile(
    path.join(undeclaredDirectory, "SKILL.md"),
    "---\nname: outside\ndescription: Undeclared skill.\n---\n\nOutside body.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [skillsDirectory]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "linked-directory", generatedName: "acme-linked", skillDir: externalDirectory },
      { sourceName: "opaque", generatedName: "acme-opaque", skillDir: opaqueDirectory },
      { sourceName: "visible", generatedName: "acme-visible", skillDir: visibleDirectory },
    ],
    skillsByFolderName: new Map([["acme-linked-directory", "acme-linked"]]),
    warnings: [],
  });
});

test("keeps the first generated name when sources collide within one parent", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-local-collision-");
  const skillsDirectory = path.join(pluginRoot, "skills");
  const prefixedDirectory = path.join(skillsDirectory, "acme-foo");
  const bareDirectory = path.join(skillsDirectory, "foo");
  await mkdir(prefixedDirectory, { recursive: true });
  await writeFile(
    path.join(prefixedDirectory, "SKILL.md"),
    "---\nname: acme-foo\ndescription: Prefixed skill.\n---\n\nPrefixed body.\n",
  );
  await mkdir(bareDirectory, { recursive: true });
  await writeFile(
    path.join(bareDirectory, "SKILL.md"),
    "---\nname: foo\ndescription: Bare skill.\n---\n\nBare body.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [skillsDirectory]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      {
        sourceName: "acme-foo",
        generatedName: "acme-foo",
        skillDir: prefixedDirectory,
      },
    ],
    skillsByFolderName: new Map(),
    warnings: [
      `skill source "foo" in "${skillsDirectory}" elides to generated name ` +
        `"acme-foo", already produced by skill source "acme-foo"; ignoring duplicate.`,
    ],
  });
});

test("keeps the first generated name when sources collide across parents", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-parent-collision-");
  const winningParent = path.join(pluginRoot, "winning-parent");
  const losingParent = path.join(pluginRoot, "losing-parent");
  const winningDirectory = path.join(winningParent, "acme-shared");
  const losingDirectory = path.join(losingParent, "shared");
  await mkdir(winningDirectory, { recursive: true });
  await writeFile(
    path.join(winningDirectory, "SKILL.md"),
    "---\nname: acme-shared\ndescription: Winning skill.\n---\n\nWinning body.\n",
  );
  await mkdir(losingDirectory, { recursive: true });
  await writeFile(
    path.join(losingDirectory, "SKILL.md"),
    "---\nname: shared\ndescription: Losing skill.\n---\n\nLosing body.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [winningParent, losingParent]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      {
        sourceName: "acme-shared",
        generatedName: "acme-shared",
        skillDir: winningDirectory,
      },
    ],
    skillsByFolderName: new Map(),
    warnings: [
      `skill source "shared" in "${losingParent}" elides to generated name ` +
        `"acme-shared", already produced by skill source "acme-shared"; ignoring duplicate.`,
    ],
  });
});

test("keeps a self skill when a later parent produces the same generated name", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-self-wins-");
  const selfDirectory = path.join(pluginRoot, "implement");
  const parentDirectory = path.join(pluginRoot, "skills");
  const duplicateDirectory = path.join(parentDirectory, "implement");
  await mkdir(selfDirectory, { recursive: true });
  await writeFile(
    path.join(selfDirectory, "SKILL.md"),
    "---\nname: implement\ndescription: Direct skill.\n---\n\nDirect body.\n",
  );
  await mkdir(duplicateDirectory, { recursive: true });
  await writeFile(
    path.join(duplicateDirectory, "SKILL.md"),
    "---\nname: implement\ndescription: Duplicate skill.\n---\n\nDuplicate body.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [selfDirectory, parentDirectory]);

  // act
  const discovery = await discoverPluginSkills({
    pluginName: "mattpocock-skills",
    resolved,
  });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      {
        sourceName: "implement",
        generatedName: "mattpocock-skills-implement",
        skillDir: selfDirectory,
      },
    ],
    skillsByFolderName: new Map(),
    warnings: [
      `skill source "implement" in "${parentDirectory}" elides to generated name ` +
        `"mattpocock-skills-implement", already produced by skill source "implement"; ` +
        `ignoring duplicate.`,
    ],
  });
});

test("reports a self skill loss without traversing its nested directories", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-self-loses-");
  const parentDirectory = path.join(pluginRoot, "skills");
  const winningDirectory = path.join(parentDirectory, "mattpocock-skills-implement");
  const selfDirectory = path.join(pluginRoot, "implement");
  const nestedDirectory = path.join(selfDirectory, "nested");
  await mkdir(winningDirectory, { recursive: true });
  await writeFile(
    path.join(winningDirectory, "SKILL.md"),
    "---\nname: implement\ndescription: Winning skill.\n---\n\nWinning body.\n",
  );
  await mkdir(nestedDirectory, { recursive: true });
  await writeFile(
    path.join(selfDirectory, "SKILL.md"),
    "---\nname: implement\ndescription: Losing direct skill.\n---\n\nLosing body.\n",
  );
  await writeFile(
    path.join(nestedDirectory, "SKILL.md"),
    "---\nname: nested\ndescription: Nested skill.\n---\n\nNested body.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, [parentDirectory, selfDirectory]);

  // act
  const discovery = await discoverPluginSkills({
    pluginName: "mattpocock-skills",
    resolved,
  });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      {
        sourceName: "mattpocock-skills-implement",
        generatedName: "mattpocock-skills-implement",
        skillDir: winningDirectory,
      },
    ],
    skillsByFolderName: new Map(),
    warnings: [
      `skill source "implement" in "${selfDirectory}" elides to generated name ` +
        `"mattpocock-skills-implement", already produced by skill source ` +
        `"mattpocock-skills-implement"; ignoring duplicate.`,
    ],
  });
});

test("MANF-03 a declared skill subdir and its conventional parent yield one skill", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-overlap-subdir-");
  const helpDirectory = path.join(pluginRoot, "skills", "help");
  const tokensDirectory = path.join(pluginRoot, "skills", "tokens");
  await writeSkill(helpDirectory, "help");
  await writeSkill(tokensDirectory, "tokens");
  const resolved = resolvedPlugin(pluginRoot, [
    path.join("skills", "help"),
    path.join("skills", "tokens"),
    "skills",
  ]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "help", generatedName: "acme-help", skillDir: helpDirectory },
      { sourceName: "tokens", generatedName: "acme-tokens", skillDir: tokensDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("MANF-03 keeps an undeclared sibling skill when a subdir is also declared", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-overlap-sibling-");
  const helpDirectory = path.join(pluginRoot, "skills", "help");
  const otherDirectory = path.join(pluginRoot, "skills", "other");
  await writeSkill(helpDirectory, "help");
  await writeSkill(otherDirectory, "other");
  const resolved = resolvedPlugin(pluginRoot, [path.join("skills", "help"), "skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "help", generatedName: "acme-help", skillDir: helpDirectory },
      { sourceName: "other", generatedName: "acme-other", skillDir: otherDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("silently skips a direct skill already discovered through its parent", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-parent-first-");
  const helpDirectory = path.join(pluginRoot, "skills", "help");
  await writeSkill(helpDirectory, "help");
  const resolved = resolvedPlugin(pluginRoot, ["skills", path.join("skills", "help")]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "help", generatedName: "acme-help", skillDir: helpDirectory }],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("MANF-03 a trailing separator keys the same directory as one already seen", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-overlap-trailing-");
  const helpDirectory = path.join(pluginRoot, "skills", "help");
  await writeSkill(helpDirectory, "help");
  const resolved = resolvedPlugin(pluginRoot, [path.join("skills", "help") + path.sep, "skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "help", generatedName: "acme-help", skillDir: helpDirectory }],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("D-CF2-04: keeps the skills folder's copy over a declared path's copy", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-folder-first-");
  const extraDirectory = path.join(pluginRoot, "extra");
  const folderTwinDirectory = path.join(pluginRoot, "skills", "twin");
  await writeSkill(path.join(extraDirectory, "twin"), "twin");
  await writeSkill(folderTwinDirectory, "twin");
  const resolved = resolvedPlugin(pluginRoot, ["extra", "skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "twin", generatedName: "acme-twin", skillDir: folderTwinDirectory }],
    skillsByFolderName: new Map(),
    warnings: [
      `skill source "twin" in "${extraDirectory}" elides to generated name ` +
        `"acme-twin", already produced by skill source "twin"; ignoring duplicate.`,
    ],
  });
});

test("D-CF2-04: declared skills inside the skills folder take the folder's order", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-folder-order-");
  const alphaDirectory = path.join(pluginRoot, "skills", "alpha");
  const bravoDirectory = path.join(pluginRoot, "skills", "bravo");
  await writeSkill(alphaDirectory, "alpha");
  await writeSkill(bravoDirectory, "bravo");
  const resolved = resolvedPlugin(pluginRoot, [
    path.join("skills", "bravo"),
    path.join("skills", "alpha"),
    "skills",
  ]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "alpha", generatedName: "acme-alpha", skillDir: alphaDirectory },
      { sourceName: "bravo", generatedName: "acme-bravo", skillDir: bravoDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("D-CF2-04: entries other than the skills folder keep their declared order", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-declared-order-");
  const folderDirectory = path.join(pluginRoot, "skills", "folder");
  const zuluDirectory = path.join(pluginRoot, "zulu", "zulu-skill");
  const alphaDirectory = path.join(pluginRoot, "alpha", "alpha-skill");
  await writeSkill(folderDirectory, "folder");
  await writeSkill(zuluDirectory, "zulu-skill");
  await writeSkill(alphaDirectory, "alpha-skill");
  const resolved = resolvedPlugin(pluginRoot, ["zulu", "skills", "alpha"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "folder", generatedName: "acme-folder", skillDir: folderDirectory },
      { sourceName: "zulu-skill", generatedName: "acme-zulu-skill", skillDir: zuluDirectory },
      { sourceName: "alpha-skill", generatedName: "acme-alpha-skill", skillDir: alphaDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("D-CF2-03: skips a skill that a command of its plugin is named, with a warning", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-shadow-");
  const reviewDirectory = path.join(pluginRoot, "skills", "review");
  await writeSkill(path.join(pluginRoot, "skills", "clash"), "clash");
  await writeSkill(reviewDirectory, "review");
  await writeCommand(path.join(pluginRoot, "commands", "clash.md"));
  const resolved = resolvedPlugin(pluginRoot, ["skills"], ["commands"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "demo", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "review", generatedName: "demo-review", skillDir: reviewDirectory }],
    skillsByFolderName: new Map(),
    warnings: [
      'skill source "clash" has the same name "demo:clash" as a command of the plugin; ' +
        "ignoring the skill.",
    ],
  });
});

test("D-CF3-05: skips a skill that a declared single command file is named", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-shadow-file-");
  const reviewDirectory = path.join(pluginRoot, "skills", "review");
  await writeSkill(path.join(pluginRoot, "skills", "clash"), "clash");
  await writeSkill(reviewDirectory, "review");
  await writeCommand(path.join(pluginRoot, "cmds", "clash.md"));
  const resolved = resolvedPlugin(pluginRoot, ["skills"], [path.join("cmds", "clash.md")]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "demo", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "review", generatedName: "demo-review", skillDir: reviewDirectory }],
    skillsByFolderName: new Map(),
    warnings: [
      'skill source "clash" has the same name "demo:clash" as a command of the plugin; ' +
        "ignoring the skill.",
    ],
  });
});

test("D-CF3-03: skips a skill that a command map key is named", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-shadow-map-");
  const reviewDirectory = path.join(pluginRoot, "skills", "review");
  await writeSkill(path.join(pluginRoot, "skills", "clash"), "clash");
  await writeSkill(reviewDirectory, "review");
  const resolved = resolvedPlugin(
    pluginRoot,
    ["skills"],
    [],
    [{ key: "clash", content: "Inline.", origin: "manifest" }],
  );

  // act
  const discovery = await discoverPluginSkills({ pluginName: "demo", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "review", generatedName: "demo-review", skillDir: reviewDirectory }],
    skillsByFolderName: new Map(),
    warnings: [
      'skill source "clash" has the same name "demo:clash" as a command of the plugin; ' +
        "ignoring the skill.",
    ],
  });
});

test("D-CF2-03: skips a declared skill directory a command is named, once", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-shadow-self-");
  const catalogDirectory = path.join(pluginRoot, "catalog");
  await writeSkill(path.join(catalogDirectory, "clash"), "clash");
  await writeCommand(path.join(pluginRoot, "commands", "clash.md"));
  const resolved = resolvedPlugin(
    pluginRoot,
    [path.join("catalog", "clash"), "catalog"],
    ["commands"],
  );

  // act
  const discovery = await discoverPluginSkills({ pluginName: "demo", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [],
    skillsByFolderName: new Map(),
    warnings: [
      'skill source "clash" has the same name "demo:clash" as a command of the plugin; ' +
        "ignoring the skill.",
    ],
  });
});

test("D-CF2-03: a shadowed skill leaves its generated name to the next skill", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-shadow-elided-");
  const prefixedDirectory = path.join(pluginRoot, "skills", "demo-clash");
  await writeSkill(path.join(pluginRoot, "skills", "clash"), "clash");
  await writeSkill(prefixedDirectory, "demo-clash");
  await writeCommand(path.join(pluginRoot, "commands", "clash.md"));
  const resolved = resolvedPlugin(pluginRoot, ["skills"], ["commands"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "demo", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "demo-clash", generatedName: "demo-clash", skillDir: prefixedDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [
      'skill source "clash" has the same name "demo:clash" as a command of the plugin; ' +
        "ignoring the skill.",
    ],
  });
});

for (const { commandsCase, commandFiles } of [
  { commandsCase: "a command of another name", commandFiles: ["other.md"] },
  { commandsCase: "a missing commands directory", commandFiles: [] },
  { commandsCase: "a nested command of the same basename", commandFiles: ["sub/clash.md"] },
]) {
  test(`D-CF2-03: ${commandsCase} shadows no skill`, async (t) => {
    // arrange
    const pluginRoot = await createPluginRoot(t, "skill-discover-unshadowed-");
    const clashDirectory = path.join(pluginRoot, "skills", "clash");
    await writeSkill(clashDirectory, "clash");
    for (const commandFile of commandFiles) {
      await writeCommand(path.join(pluginRoot, "commands", commandFile));
    }

    const resolved = resolvedPlugin(pluginRoot, ["skills"], ["commands"]);

    // act
    const discovery = await discoverPluginSkills({ pluginName: "demo", resolved });

    // assert
    assert.deepStrictEqual(discovery, {
      discovered: [{ sourceName: "clash", generatedName: "demo-clash", skillDir: clashDirectory }],
      skillsByFolderName: new Map(),
      warnings: [],
    });
  });
}

async function writeSkillSource(skillDirectory: string, source: string): Promise<void> {
  await mkdir(skillDirectory, { recursive: true });
  await writeFile(path.join(skillDirectory, "SKILL.md"), source);
}

for (const { name, generatedName } of [
  { name: "baz", generatedName: "acme-baz" },
  { name: "acme-baz", generatedName: "acme-baz" },
  { name: "acme:baz", generatedName: "acme-baz" },
  { name: "My Skill", generatedName: "acme-my-skill" },
]) {
  test(`D-SKN-01: names a skill ${generatedName} from the frontmatter name ${JSON.stringify(name)}`, async (t) => {
    // arrange
    const pluginRoot = await createPluginRoot(t, "skill-discover-named-");
    const barDirectory = path.join(pluginRoot, "skills", "bar");
    await writeSkill(barDirectory, name);
    const resolved = resolvedPlugin(pluginRoot, ["skills"]);

    // act
    const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

    // assert
    assert.deepStrictEqual(discovery, {
      discovered: [{ sourceName: "bar", generatedName, skillDir: barDirectory }],
      skillsByFolderName: new Map([["acme-bar", generatedName]]),
      warnings: [],
    });
  });
}

for (const { sourceCase, source } of [
  {
    sourceCase: "a name that is a number",
    source: "---\nname: 12\ndescription: d\n---\n\nBody.\n",
  },
  {
    sourceCase: "a name with no letter or digit",
    source: '---\nname: "***"\ndescription: d\n---\n\nBody.\n',
  },
  {
    sourceCase: "a name with a path separator",
    source: "---\nname: a/b\ndescription: d\n---\n\nBody.\n",
  },
  {
    sourceCase: "a name that is its folder name",
    source: "---\nname: bar\ndescription: d\n---\n\nBody.\n",
  },
  {
    sourceCase: "a frontmatter that does not parse",
    source: "---\nname: 'baz' tool\ndescription: d\n---\n\nBody.\n",
  },
  { sourceCase: "no frontmatter", source: "Body.\n" },
]) {
  test(`D-SKN-01: names a skill with ${sourceCase} from its folder`, async (t) => {
    // arrange
    const pluginRoot = await createPluginRoot(t, "skill-discover-folder-named-");
    const barDirectory = path.join(pluginRoot, "skills", "bar");
    await writeSkillSource(barDirectory, source);
    const resolved = resolvedPlugin(pluginRoot, ["skills"]);

    // act
    const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

    // assert
    assert.deepStrictEqual(discovery, {
      discovered: [{ sourceName: "bar", generatedName: "acme-bar", skillDir: barDirectory }],
      skillsByFolderName: new Map(),
      warnings: [],
    });
  });
}

test("D-SKN-01: reads the frontmatter name behind a byte order mark", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-bom-");
  const barDirectory = path.join(pluginRoot, "skills", "bar");
  await writeSkillSource(barDirectory, "\uFEFF---\nname: baz\ndescription: d\n---\n\nBody.\n");
  const resolved = resolvedPlugin(pluginRoot, ["skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "bar", generatedName: "acme-baz", skillDir: barDirectory }],
    skillsByFolderName: new Map([["acme-bar", "acme-baz"]]),
    warnings: [],
  });
});

test("SKFM-01: reads the frontmatter name of a source that only an unquoted colon broke", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-colon-");
  const barDirectory = path.join(pluginRoot, "skills", "bar");
  await writeSkillSource(
    barDirectory,
    "---\nname: baz\ndescription: Use when: the build fails\n---\n\nBody.\n",
  );
  const resolved = resolvedPlugin(pluginRoot, ["skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "bar", generatedName: "acme-baz", skillDir: barDirectory }],
    skillsByFolderName: new Map([["acme-bar", "acme-baz"]]),
    warnings: [],
  });
});

test("D-SKN-01: a skill keeps its folder name when its frontmatter name is the folder of another skill", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-folder-taken-");
  const barDirectory = path.join(pluginRoot, "skills", "bar");
  const bazDirectory = path.join(pluginRoot, "skills", "baz");
  await writeSkill(barDirectory, "baz");
  await writeSkill(bazDirectory, "baz");
  const resolved = resolvedPlugin(pluginRoot, ["skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "bar", generatedName: "acme-bar", skillDir: barDirectory },
      { sourceName: "baz", generatedName: "acme-baz", skillDir: bazDirectory },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("D-SKN-01: the first skill takes a frontmatter name that two skills share", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-shared-name-");
  const oneDirectory = path.join(pluginRoot, "skills", "one");
  const twoDirectory = path.join(pluginRoot, "skills", "two");
  await writeSkill(oneDirectory, "shared");
  await writeSkill(twoDirectory, "shared");
  const resolved = resolvedPlugin(pluginRoot, ["skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "one", generatedName: "acme-shared", skillDir: oneDirectory },
      { sourceName: "two", generatedName: "acme-two", skillDir: twoDirectory },
    ],
    skillsByFolderName: new Map([["acme-one", "acme-shared"]]),
    warnings: [],
  });
});

async function allocateRoot(t: TestContext): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "skill-names-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 3 }));
  return root;
}

describe("skillIdentityName", () => {
  for (const { directory, expectedName } of [
    { directory: "foo.bar", expectedName: "demo:foo-bar" },
    { directory: "Mixed", expectedName: "demo:Mixed" },
    { directory: "demo-pre", expectedName: "demo:demo-pre" },
    { directory: "a b+c_d", expectedName: "demo:a-b-c_d" },
  ]) {
    test(`names the directory ${directory} as ${expectedName}`, () => {
      // act
      const name = skillIdentityName("demo", directory);

      // assert
      assert.strictEqual(name, expectedName);
    });
  }
});

describe("commandUpstreamNames", () => {
  test("names each top-level plain Markdown file of each existing directory", async (t) => {
    // arrange
    const root = await allocateRoot(t);
    const pluginRoot = path.join(root, "plugin");
    const extra = path.join(pluginRoot, "extra");
    await mkdir(path.join(pluginRoot, "commands", "nested"), { recursive: true });
    await mkdir(extra, { recursive: true });
    await writeFile(path.join(pluginRoot, "commands", "deploy.md"), "Deploy.\n");
    await writeFile(path.join(pluginRoot, "commands", ".hidden.md"), "Hidden.\n");
    await writeFile(path.join(pluginRoot, "commands", "notes.txt"), "Notes.\n");
    await writeFile(path.join(pluginRoot, "commands", "nested", "inner.md"), "Inner.\n");
    await symlink(
      path.join(pluginRoot, "commands", "deploy.md"),
      path.join(pluginRoot, "commands", "linked.md"),
    );
    await writeFile(path.join(extra, "review.md"), "Review.\n");

    // act
    const names = await commandUpstreamNames("demo", pluginRoot, ["commands", extra, "missing"]);

    // assert
    assert.deepStrictEqual(
      names,
      new Set(["demo:deploy", "demo:review", "demo:.hidden", "demo:linked"]),
    );
  });

  test("D-CF3-05: names a declared single Markdown file, and no other declared file", async (t) => {
    // arrange
    const root = await allocateRoot(t);
    await mkdir(path.join(root, "cmds"), { recursive: true });
    await writeFile(path.join(root, "cmds", "solo.md"), "Solo.\n");
    await writeFile(path.join(root, "cmds", ".hidden.md"), "Hidden.\n");
    await writeFile(path.join(root, "cmds", "notes.txt"), "Notes.\n");
    await symlink(path.join(root, "cmds", "solo.md"), path.join(root, "cmds", "linked.md"));

    // act
    const names = await commandUpstreamNames("demo", root, [
      path.join("cmds", "solo.md"),
      path.join("cmds", ".hidden.md"),
      path.join("cmds", "notes.txt"),
      path.join("cmds", "linked.md"),
      "a".repeat(300),
    ]);

    // assert
    assert.deepStrictEqual(names, new Set(["demo:solo", "demo:.hidden", "demo:linked"]));
  });

  test("D-CF3-03: names each valid command map key, whatever its source", async (t) => {
    // arrange
    const root = await allocateRoot(t);
    await mkdir(path.join(root, "dir"), { recursive: true });
    await writeFile(path.join(root, "dir", "walked.md"), "Walked.\n");
    await writeFile(path.join(root, "file.md"), "File.\n");
    await writeFile(path.join(root, "plain.txt"), "Plain.\n");

    // act
    const names = await commandUpstreamNames(
      "demo",
      root,
      [],
      [
        { key: "inline", content: "Inline.", origin: "manifest" },
        { key: "dropped", content: "Dropped.", origin: "entry" },
        { key: "bad key", content: "Bad.", origin: "manifest" },
        { key: "ends:", content: "Bad.", origin: "manifest" },
        { key: "..", content: "Bad.", origin: "manifest" },
        { key: "..", source: "file.md", origin: "manifest" },
        { key: "mapped", source: "file.md", origin: "manifest" },
        { key: "ignored", source: "dir", origin: "manifest" },
        { key: "text", source: "plain.txt", origin: "manifest" },
        { key: "absent", source: "absent.md", origin: "manifest" },
      ],
    );

    // assert
    assert.deepStrictEqual(names, new Set(["demo:inline", "demo:mapped", "demo:walked"]));
  });

  test("an unreadable declared or mapped file claims no name", async (t) => {
    // arrange
    const root = await createPluginRoot(t, "skill-unreadable-command-");
    const file = path.join(root, "deploy.md");
    await writeCommand(file);
    await chmod(file, 0o000);

    // act
    const names = await commandUpstreamNames(
      "demo",
      root,
      ["deploy.md"],
      [{ key: "mapped", source: "deploy.md", origin: "manifest" }],
    );

    // assert
    assert.deepStrictEqual(names, new Set());
  });

  test("names no file it cannot inspect", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(tmpdir(), "skill-names-"));
    const commands = path.join(root, "commands");
    t.after(async () => {
      await chmod(commands, 0o755);
      await rm(root, { recursive: true, force: true, maxRetries: 3 });
    });
    await mkdir(commands, { recursive: true });
    await writeFile(path.join(commands, "deploy.md"), "Deploy.\n");
    await chmod(commands, 0o444);

    // act
    const names = await commandUpstreamNames("demo", root, ["commands"]);

    // assert
    assert.deepStrictEqual(names, new Set());
  });
});

test("skips a skill whose frontmatter exceeds 64 KB before naming it", async (t) => {
  // arrange
  const pluginRoot = await createPluginRoot(t, "skill-discover-large-");
  const folder = path.join(pluginRoot, "skills", "slow");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, "SKILL.md"), `---\nname: ${"x".repeat(65536)}\n---`);
  const resolved = resolvedPlugin(pluginRoot, ["skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [],
    skillsByFolderName: new Map(),
    warnings: ['Skipped "slow/SKILL.md" because its frontmatter exceeds 64 KB.'],
  });
});

test("names a root skill from the plugin and reads the checked target of its file", async (t) => {
  // arrange
  const root = await createPluginRoot(t, "skill-root-");
  const target = path.join(root, "shared.md");
  await writeFile(target, "Root skill.\n");
  await symlink("shared.md", path.join(root, "SKILL.md"));
  const resolved = resolvedPlugin(root, ["."]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "notes", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [
      { sourceName: "notes", generatedName: "notes", skillDir: root, skillFile: target },
    ],
    skillsByFolderName: new Map(),
    warnings: [],
  });
});

test("an oversized skill cannot take the folder name of a later skill", async (t) => {
  // arrange
  const root = await createPluginRoot(t, "skill-discover-elision-");
  const skills = path.join(root, "skills");
  const first = path.join(skills, "acme-lint");
  const second = path.join(skills, "lint");
  await mkdir(first, { recursive: true });
  await writeFile(path.join(first, "SKILL.md"), `---\nname: ${"x".repeat(65536)}\n---`);
  await writeSkill(second, "lint");
  const resolved = resolvedPlugin(root, ["skills"]);

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: [{ sourceName: "lint", generatedName: "acme-lint", skillDir: second }],
    skillsByFolderName: new Map(),
    warnings: ['Skipped "acme-lint/SKILL.md" because its frontmatter exceeds 64 KB.'],
  });
});

test("oversized file, linked, declared and mapped commands leave their skills available", async (t) => {
  // arrange
  const root = await createPluginRoot(t, "skill-discover-command-size-");
  const content = `---\ndescription: ${"x".repeat(65536)}\n---`;
  const commands = path.join(root, "commands");
  await mkdir(commands);
  await writeFile(path.join(commands, "flat.md"), content);
  await writeFile(path.join(root, "declared.md"), content);
  await symlink("../declared.md", path.join(commands, "linked.md"));
  const names = ["declared", "flat", "inline", "linked", "mapped"];
  await Promise.all(names.map((name) => writeSkill(path.join(root, "skills", name), name)));
  const resolved = resolvedPlugin(
    root,
    ["skills"],
    ["commands", "declared.md"],
    [
      { key: "inline", origin: "manifest", content },
      { key: "mapped", origin: "manifest", source: "declared.md" },
    ],
  );

  // act
  const discovery = await discoverPluginSkills({ pluginName: "acme", resolved });

  // assert
  assert.deepStrictEqual(discovery, {
    discovered: names.map((sourceName) => ({
      sourceName,
      generatedName: `acme-${sourceName}`,
      skillDir: path.join(root, "skills", sourceName),
    })),
    skillsByFolderName: new Map(),
    warnings: [],
  });
});
