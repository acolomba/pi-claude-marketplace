import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  aliasPiName,
  createPluginNamesCache,
  loadPluginNames,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type {
  AliasMenuText,
  PluginAliasTarget,
  PluginNames,
  SkillAliasDependencies,
  SkillAliasState,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Command = ReturnType<ExtensionAPI["getCommands"]>[number];

const AGENT_DIR = "/agent";
const CWD = "/work";
const PROJECT_ROOT = path.join(CWD, ".pi");

/** The menu text of the staged skill and command files of these cases. */
const SKILL_MENU: AliasMenuText = { description: "A skill.", argumentHint: undefined };
const COMMAND_MENU: AliasMenuText = { description: "A command.", argumentHint: undefined };

/** The alias table of the plugin names that `loadPluginNames` gives. */
async function loadPluginAliases(
  ...args: Parameters<typeof loadPluginNames>
): Promise<PluginNames["aliases"]> {
  return (await loadPluginNames(...args)).aliases;
}

/** The staged `SKILL.md` path of `generatedName` under the scope root `root`. */
function stagedPath(root: string, generatedName: string): string {
  return path.join(root, "pi-claude-marketplace", "resources", "skills", generatedName, "SKILL.md");
}

/** A staged `SKILL.md` whose record stores `names`, with the frontmatter lines `menuLines`. */
function recordedSkill(
  generatedName: string,
  names: readonly string[],
  menuLines: readonly string[] = ["description: A skill."],
): string {
  return [
    "---",
    `name: ${generatedName}`,
    ...menuLines,
    `pi-claude-marketplace: {"names":${JSON.stringify(names)},"pluginRoot":"/plugin","pluginData":"/data"}`,
    "---",
    "",
    "Body.",
    "",
  ].join("\n");
}

/** A staged `SKILL.md` written before install stored the record. */
function unrecordedSkill(generatedName: string): string {
  return `---\nname: ${generatedName}\ndescription: A skill.\n---\n\nBody.\n`;
}

/** A command Pi loaded from the skill file `file`. */
function skillCommand(generatedName: string, file: string): Command {
  return {
    name: `skill:${generatedName}`,
    source: "skill",
    sourceInfo: { path: file, source: "user", scope: "user", origin: "top-level" },
  };
}

/** A prompt-template command named `name`. */
function promptCommand(name: string): Command {
  return {
    name,
    source: "prompt",
    sourceInfo: {
      path: `/agent/prompts/${name}.md`,
      source: "user",
      scope: "user",
      origin: "top-level",
    },
  };
}

/** One marketplace whose plugins hold the given generated skill names. */
function stateWith(plugins: Readonly<Record<string, readonly string[]>>): SkillAliasState {
  return {
    marketplaces: {
      fixtures: {
        plugins: Object.fromEntries(
          Object.entries(plugins).map(([plugin, skills]) => [plugin, { resources: { skills } }]),
        ),
      },
    },
  };
}

/** Dependencies over in-memory states per scope root and in-memory files. */
function dependencies(
  states: Readonly<Record<string, SkillAliasState>>,
  files: Readonly<Record<string, string>>,
): SkillAliasDependencies {
  return {
    getAgentDir: () => AGENT_DIR,
    loadState: (extensionRoot) => {
      const state = states[path.dirname(extensionRoot)];
      return state === undefined
        ? Promise.reject(new Error(`no state under ${extensionRoot}`))
        : Promise.resolve(state);
    },
    readFile: (file) => {
      const text = files[file];
      return text === undefined
        ? Promise.reject(new Error(`unreadable ${file}`))
        : Promise.resolve(text);
    },
  };
}

/** Pi, answering `getCommands()` once with `commands`. */
function piWith(commands: readonly Command[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn([...commands])
    .times(1);
  return pi;
}

test("D-CF2-02: maps each name a loaded skill stored to its generated name", async () => {
  // arrange
  const file = stagedPath(PROJECT_ROOT, "demo-review");
  const pi = piWith([skillCommand("demo-review", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [PROJECT_ROOT]: stateWith({ demo: ["demo-review"] }) },
      { [file]: recordedSkill("demo-review", ["demo:review", "demo:fancy", "fancy"]) },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review")],
      ["demo:fancy", skill("demo-review")],
      ["fancy", skill("demo-review")],
    ],
  );
  verify(pi);
});

test("D-CF2-02: a skill with a record answers only to its stored names, not to the name its plugin prefix was cut from", async () => {
  // arrange
  const file = stagedPath(PROJECT_ROOT, "demo-tool");
  const pi = piWith([skillCommand("demo-tool", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [PROJECT_ROOT]: stateWith({ demo: ["demo-tool"] }) },
      { [file]: recordedSkill("demo-tool", ["demo:demo-tool", "demo-tool"]) },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:demo-tool", skill("demo-tool")],
      ["demo-tool", skill("demo-tool")],
    ],
  );
  verify(pi);
});

test("RMV-04 / D-CF2-02: a skill staged without a record has no alias", async () => {
  // arrange
  const skills = ["foo-bar", "foo", "other"];
  const files = Object.fromEntries(
    skills.map((name) => [stagedPath(AGENT_DIR, name), unrecordedSkill(name)]),
  );
  const pi = piWith(skills.map((name) => skillCommand(name, stagedPath(AGENT_DIR, name))));

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies({ [AGENT_DIR]: stateWith({ foo: skills }) }, files),
  );

  // assert
  assert.deepStrictEqual([...aliases], []);
  verify(pi);
});

const BROKEN_FILE = stagedPath(PROJECT_ROOT, "demo-broken");

for (const { problem, brokenFiles } of [
  { problem: "cannot be read", brokenFiles: {} },
  {
    problem: "has frontmatter that does not parse",
    brokenFiles: { [BROKEN_FILE]: "---\nname: [unclosed\n---\n\nBody.\n" },
  },
]) {
  test(`D-CF2-02: a loaded skill whose staged file ${problem} adds no alias`, async () => {
    // arrange
    const kept = stagedPath(PROJECT_ROOT, "demo-greet");
    const files = { ...brokenFiles, [kept]: recordedSkill("demo-greet", ["demo:greet"]) };
    const pi = piWith([skillCommand("demo-broken", BROKEN_FILE), skillCommand("demo-greet", kept)]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      true,
      dependencies({ [PROJECT_ROOT]: stateWith({ demo: ["demo-broken", "demo-greet"] }) }, files),
    );

    // assert
    assert.deepStrictEqual([...aliases], [["demo:greet", skill("demo-greet")]]);
    verify(pi);
  });
}

test("D-CF2-02: a skill whose staged file Pi did not load adds no alias", async () => {
  // arrange
  const file = stagedPath(PROJECT_ROOT, "demo-review");
  const pi = piWith([skillCommand("demo-review", "/elsewhere/demo-review/SKILL.md")]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [PROJECT_ROOT]: stateWith({ demo: ["demo-review"] }) },
      { [file]: recordedSkill("demo-review", ["demo:review", "demo:fancy", "fancy"]) },
    ),
  );

  // assert
  assert.deepStrictEqual([...aliases], []);
  verify(pi);
});

test("T-02-17: an untrusted project adds no alias, while the user scope still does", async () => {
  // arrange
  const projectFile = stagedPath(PROJECT_ROOT, "demo-review");
  const userFile = stagedPath(AGENT_DIR, "tools-lint");
  const pi = piWith([
    skillCommand("demo-review", projectFile),
    skillCommand("tools-lint", userFile),
  ]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    false,
    dependencies(
      {
        [AGENT_DIR]: stateWith({ tools: ["tools-lint"] }),
        [PROJECT_ROOT]: stateWith({ demo: ["demo-review"] }),
      },
      {
        [userFile]: recordedSkill("tools-lint", ["tools:lint"]),
        [projectFile]: recordedSkill("demo-review", ["demo:review", "review"]),
      },
    ),
  );

  // assert
  assert.deepStrictEqual([...aliases], [["tools:lint", skill("tools-lint")]]);
  verify(pi);
});

test("T-02-17: keeps only the stored names install writes: the plugin's own prefix and one bare name", async () => {
  // arrange
  const file = stagedPath(PROJECT_ROOT, "demo-review");
  const pi = piWith([skillCommand("demo-review", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [PROJECT_ROOT]: stateWith({ demo: ["demo-review"] }) },
      {
        [file]: recordedSkill("demo-review", [
          "demo:review",
          "other:review",
          "review",
          "commit",
          "demo:other:thing",
        ]),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review")],
      ["review", skill("demo-review")],
      ["demo:other:thing", skill("demo-review")],
    ],
  );
  verify(pi);
});

test("SK-6: a name that a command of another source has stays with that command", async () => {
  // arrange
  const file = stagedPath(PROJECT_ROOT, "demo-review");
  const pi = piWith([skillCommand("demo-review", file), promptCommand("fancy")]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [PROJECT_ROOT]: stateWith({ demo: ["demo-review"] }) },
      { [file]: recordedSkill("demo-review", ["demo:review", "demo:fancy", "fancy"]) },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review")],
      ["demo:fancy", skill("demo-review")],
    ],
  );
  verify(pi);
});

test("D-CF2-02: a name the user scope claimed is not mapped again by the project scope", async () => {
  // arrange
  const userFile = stagedPath(AGENT_DIR, "tools-same");
  const projectFile = stagedPath(PROJECT_ROOT, "demo-same");
  const pi = piWith([skillCommand("tools-same", userFile), skillCommand("demo-same", projectFile)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      {
        [AGENT_DIR]: stateWith({ tools: ["tools-same"] }),
        [PROJECT_ROOT]: stateWith({ demo: ["demo-same"] }),
      },
      {
        [userFile]: recordedSkill("tools-same", ["tools:same", "same"]),
        [projectFile]: recordedSkill("demo-same", ["demo:same", "same"]),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["tools:same", skill("tools-same")],
      ["same", skill("tools-same")],
      ["demo:same", skill("demo-same")],
    ],
  );
  verify(pi);
});

test("D-CF2-02: reads the project scope when the user scope state cannot be read", async () => {
  // arrange
  const file = stagedPath(PROJECT_ROOT, "foo-bar");
  const pi = piWith([skillCommand("foo-bar", file)]);
  const loadedRoots: string[] = [];
  const projectOnly = dependencies(
    { [PROJECT_ROOT]: stateWith({ foo: ["foo-bar"] }) },
    { [file]: recordedSkill("foo-bar", ["foo:foo-bar"]) },
  );

  // act
  const aliases = await loadPluginAliases(pi, CWD, true, {
    ...projectOnly,
    loadState: (extensionRoot) => {
      loadedRoots.push(extensionRoot);
      return projectOnly.loadState(extensionRoot);
    },
  });

  // assert
  assert.deepStrictEqual([...aliases], [["foo:foo-bar", skill("foo-bar")]]);
  assert.deepStrictEqual(loadedRoots, [
    path.join(AGENT_DIR, "pi-claude-marketplace"),
    path.join(PROJECT_ROOT, "pi-claude-marketplace"),
  ]);
  verify(pi);
});

test("D-CF2-02: logs the scope root whose state cannot be read", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = piWith([]);

  // act
  await loadPluginAliases(pi, CWD, false, dependencies({}, {}));

  // assert
  assert.deepStrictEqual(diagnostics, [
    `[skills] skill aliases skip the state under ${AGENT_DIR}: no state under pi-claude-marketplace`,
  ]);
  verify(pi);
});

for (const { label, states, unread } of [
  { label: "both scope states read", states: [AGENT_DIR, PROJECT_ROOT], unread: false },
  { label: "the user scope state cannot be read", states: [PROJECT_ROOT], unread: true },
  { label: "the project scope state cannot be read", states: [AGENT_DIR], unread: true },
]) {
  test(`D-RG5-04: the table says incomplete ${String(unread)} when ${label}`, async () => {
    // arrange
    const pi = piWith([]);
    const readable = Object.fromEntries(states.map((root) => [root, stateWith({})]));

    // act
    const names = await loadPluginNames(pi, CWD, true, dependencies(readable, {}));

    // assert
    assert.strictEqual(names.incomplete, unread);
    verify(pi);
  });
}

test("D-CF2-02: logs the staged file that cannot be read", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const file = stagedPath(PROJECT_ROOT, "demo-broken");
  const pi = piWith([skillCommand("demo-broken", file)]);

  // act
  await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies({ [PROJECT_ROOT]: stateWith({ demo: ["demo-broken"] }) }, {}),
  );

  // assert
  assert.deepStrictEqual(diagnostics, [
    `[skills] skill aliases skip the state under ${AGENT_DIR}: no state under pi-claude-marketplace`,
    `[skills] skill aliases skip ${path.basename(file)}: unreadable ${path.basename(file)}`,
  ]);
  verify(pi);
});

for (const { label, files } of [
  { label: "no longer reads", files: {} },
  { label: "no longer parses", files: { "demo-broken": "---\nname: [\n---\n" } },
]) {
  test(`D-RG5-04: a table is incomplete when a loaded staged file ${label}`, async () => {
    // arrange
    const file = stagedPath(PROJECT_ROOT, "demo-broken");
    const pi = piWith([skillCommand("demo-broken", file)]);
    const contents = Object.fromEntries(Object.values(files).map((text) => [file, text] as const));

    // act
    const names = await loadPluginNames(
      pi,
      CWD,
      true,
      dependencies(
        { [AGENT_DIR]: stateWith({}), [PROJECT_ROOT]: stateWith({ demo: ["demo-broken"] }) },
        contents,
      ),
    );

    // assert
    assert.strictEqual(names.incomplete, true);
    verify(pi);
  });
}

// The invariant: every stored name of every loaded skill maps to that skill
// unless a command of another source or an earlier claim holds it.
for (const { claimants, reservedNames, expectedAliases } of [
  {
    claimants: [{ skill: "demo-a", names: ["demo:a", "demo:x", "x"] }],
    reservedNames: [],
    expectedAliases: [
      ["demo:a", skill("demo-a")],
      ["demo:x", skill("demo-a")],
      ["x", skill("demo-a")],
    ],
  },
  {
    claimants: [
      { skill: "demo-a", names: ["demo:a", "demo:same", "same"] },
      { skill: "demo-b", names: ["demo:b", "demo:same", "same"] },
    ],
    reservedNames: [],
    expectedAliases: [
      ["demo:a", skill("demo-a")],
      ["demo:same", skill("demo-a")],
      ["same", skill("demo-a")],
      ["demo:b", skill("demo-b")],
    ],
  },
  {
    claimants: [
      { skill: "demo-a", names: ["demo:a", "demo:b"] },
      { skill: "demo-b", names: ["demo:b"] },
    ],
    reservedNames: ["demo:a"],
    expectedAliases: [["demo:b", skill("demo-a")]],
  },
  {
    claimants: [{ skill: "demo-a", names: [] }],
    reservedNames: [],
    expectedAliases: [],
  },
]) {
  test(`D-CF2-02: ${claimants.map(({ skill, names }) => `${skill} [${names.join(" ")}]`).join(", ")} with [${reservedNames.join(" ")}] reserved maps ${expectedAliases.length} name(s)`, async () => {
    // arrange
    const files = Object.fromEntries(
      claimants.map(({ skill, names }) => [
        stagedPath(PROJECT_ROOT, skill),
        recordedSkill(skill, names),
      ]),
    );
    const pi = piWith([
      ...claimants.map(({ skill }) => skillCommand(skill, stagedPath(PROJECT_ROOT, skill))),
      ...reservedNames.map(promptCommand),
    ]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      true,
      dependencies(
        { [PROJECT_ROOT]: stateWith({ demo: claimants.map(({ skill }) => skill) }) },
        files,
      ),
    );

    // assert
    assert.deepStrictEqual([...aliases], expectedAliases);
    verify(pi);
  });
}

test("D-CF2-02: reads the staged skill file from disk with the production reader", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "skill-alias-state-");
  const projectRoot = path.join(cwd, ".pi");
  const file = stagedPath(projectRoot, "demo-review");
  await mkdir(path.dirname(file), { recursive: true });
  const content = recordedSkill("demo-review", ["demo:review", "fancy"]);
  await writeFile(file, content, "utf8");
  const pi = piWith([skillCommand("demo-review", file)]);

  // act
  const aliases = await loadPluginAliases(pi, cwd, true, {
    getAgentDir: () => agentDir,
    loadState: (extensionRoot) =>
      extensionRoot === path.join(projectRoot, "pi-claude-marketplace")
        ? Promise.resolve(stateWith({ demo: ["demo-review"] }))
        : Promise.reject(new Error(`no state under ${extensionRoot}`)),
  });

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review")],
      ["fancy", skill("demo-review")],
    ],
  );
  verify(pi);
});

/** The table target of the bridged skill `generatedName`. */
function skill(generatedName: string, menu: AliasMenuText = SKILL_MENU): PluginAliasTarget {
  return { kind: "skill", generatedName, menu };
}

/** The table target of the bridged command `name`. */
function command(name: string, menu: AliasMenuText = COMMAND_MENU): PluginAliasTarget {
  return { kind: "command", name, menu };
}

/** The staged command file of `name` under the scope root `root`. */
function stagedCommandPath(root: string, name: string): string {
  return path.join(root, "pi-claude-marketplace", "resources", "prompts", `${name}.md`);
}

/** A staged command file whose frontmatter `name` is `frontmatterName`. */
function namedCommand(frontmatterName: string): string {
  return `---\nname: ${frontmatterName}\ndescription: A command.\n---\n\nBody.\n`;
}

/**
 * A staged command file whose record stores `claudeName`, or no Claude Code
 * name when it is `undefined`, with the frontmatter `name` `frontmatterName`
 * when one is given.
 */
function recordedCommand(claudeName: string | undefined, frontmatterName?: string): string {
  const record = {
    pluginRoot: "/plugin",
    pluginData: "/data",
    ...(claudeName !== undefined && { claudeName }),
  };
  return [
    "---",
    ...(frontmatterName === undefined ? [] : [`name: ${frontmatterName}`]),
    "description: A command.",
    `pi-claude-marketplace: ${JSON.stringify(record)}`,
    "---",
    "",
    "Body.",
    "",
  ].join("\n");
}

/** A command Pi loaded from the prompt file `file`. */
function stagedPromptCommand(name: string, file: string): Command {
  return {
    name,
    source: "prompt",
    sourceInfo: { path: file, source: "user", scope: "user", origin: "top-level" },
  };
}

/** One marketplace whose plugins hold the given skills and command (prompt) names. */
function stateWithCommands(
  plugins: Readonly<Record<string, { skills?: readonly string[]; prompts: readonly string[] }>>,
): SkillAliasState {
  return {
    marketplaces: {
      fixtures: {
        plugins: Object.fromEntries(
          Object.entries(plugins).map(([plugin, { skills = [], prompts }]) => [
            plugin,
            { resources: { skills, prompts } },
          ]),
        ),
      },
    },
  };
}

test("D-CF2-02: maps a loaded command's frontmatter name aliases to the command's Pi name", async () => {
  // arrange
  const file = stagedCommandPath(AGENT_DIR, "demo:ship");
  const pi = piWith([stagedPromptCommand("demo:ship", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [AGENT_DIR]: stateWithCommands({ demo: { prompts: ["demo:ship"] } }) },
      { [file]: namedCommand("fancy") },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:fancy", command("demo:ship")],
      ["fancy", command("demo:ship")],
    ],
  );
  verify(pi);
});

test("D-PG11-01: maps the Claude Code name a loaded command's record stores to the command's Pi name", async () => {
  // arrange
  const file = stagedCommandPath(AGENT_DIR, "demo:lint");
  const pi = piWith([stagedPromptCommand("demo:lint", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [AGENT_DIR]: stateWithCommands({ demo: { prompts: ["demo:lint"] } }) },
      { [file]: recordedCommand("demo:demo-lint") },
    ),
  );

  // assert
  assert.deepStrictEqual([...aliases], [["demo:demo-lint", command("demo:lint")]]);
  verify(pi);
});

for (const { title, claudeName, otherCommands } of [
  { title: "is the command's own Pi name", claudeName: "demo:lint", otherCommands: [] },
  {
    title: "is the Pi name of another loaded command",
    claudeName: "demo:demo-lint",
    otherCommands: [promptCommand("demo:demo-lint")],
  },
  { title: "is under another plugin's prefix", claudeName: "other:lint", otherCommands: [] },
  { title: "holds whitespace", claudeName: "demo:demo lint", otherCommands: [] },
]) {
  test(`D-PG11-01 / T-02-17: a stored Claude Code name that ${title} adds no alias`, async () => {
    // arrange
    const file = stagedCommandPath(AGENT_DIR, "demo:lint");
    const pi = piWith([stagedPromptCommand("demo:lint", file), ...otherCommands]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      true,
      dependencies(
        { [AGENT_DIR]: stateWithCommands({ demo: { prompts: ["demo:lint"] } }) },
        { [file]: recordedCommand(claudeName) },
      ),
    );

    // assert
    assert.deepStrictEqual([...aliases], []);
    verify(pi);
  });
}

for (const { title, frontmatterName, expectedAliases } of [
  {
    title: "a plain name answers to its frontmatter name aliases only",
    frontmatterName: "fancy",
    expectedAliases: ["demo:fancy", "fancy"],
  },
  {
    title: "a name with whitespace answers to no alias",
    frontmatterName: "fancy name",
    expectedAliases: [],
  },
  { title: "a list answers to no alias", frontmatterName: "[a, b]", expectedAliases: [] },
  {
    title: "an empty name keeps the stored name",
    frontmatterName: '""',
    expectedAliases: ["demo:demo-ship"],
  },
  {
    title: "a name over 256 characters keeps the stored name",
    frontmatterName: "a".repeat(257),
    expectedAliases: ["demo:demo-ship"],
  },
]) {
  test(`D-PG11-01: a command whose frontmatter sets ${title}, as Claude Code 2.1.323 replaces the path name`, async () => {
    // arrange
    const file = stagedCommandPath(AGENT_DIR, "demo:ship");
    const pi = piWith([stagedPromptCommand("demo:ship", file)]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      true,
      dependencies(
        { [AGENT_DIR]: stateWithCommands({ demo: { prompts: ["demo:ship"] } }) },
        { [file]: recordedCommand("demo:demo-ship", frontmatterName) },
      ),
    );

    // assert
    assert.deepStrictEqual(
      [...aliases],
      expectedAliases.map((alias) => [alias, command("demo:ship")]),
    );
    verify(pi);
  });
}

test("D-PG11-01: a command staged with no stored Claude Code name answers to its frontmatter name aliases only", async () => {
  // arrange
  const file = stagedCommandPath(AGENT_DIR, "demo:lint");
  const pi = piWith([stagedPromptCommand("demo:lint", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [AGENT_DIR]: stateWithCommands({ demo: { prompts: ["demo:lint"] } }) },
      { [file]: recordedCommand(undefined, "fancy") },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:fancy", command("demo:lint")],
      ["fancy", command("demo:lint")],
    ],
  );
  verify(pi);
});

test("D-PG11-01: a stored Claude Code name a skill already claimed stays with the skill", async () => {
  // arrange
  const skillFile = stagedPath(AGENT_DIR, "demo-review");
  const commandFile = stagedCommandPath(AGENT_DIR, "demo:lint");
  const pi = piWith([
    skillCommand("demo-review", skillFile),
    stagedPromptCommand("demo:lint", commandFile),
  ]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { skills: ["demo-review"], prompts: ["demo:lint"] },
        }),
      },
      {
        [skillFile]: recordedSkill("demo-review", ["demo:review", "demo:demo-lint"]),
        [commandFile]: recordedCommand("demo:demo-lint"),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review")],
      ["demo:demo-lint", skill("demo-review")],
    ],
  );
  verify(pi);
});

test("D-CF2-02: a command whose frontmatter name is its own file name answers to the bare name only", async () => {
  // arrange
  const file = stagedCommandPath(AGENT_DIR, "demo:ship");
  const pi = piWith([stagedPromptCommand("demo:ship", file)]);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      { [AGENT_DIR]: stateWithCommands({ demo: { prompts: ["demo:ship"] } }) },
      { [file]: namedCommand("ship") },
    ),
  );

  // assert
  assert.deepStrictEqual([...aliases], [["ship", command("demo:ship")]]);
  verify(pi);
});

for (const { title, projectTrusted, expectedAliases } of [
  {
    title: "Pi trusts the project",
    projectTrusted: true,
    expectedAliases: [
      ["demo:fancy", command("demo:ship")],
      ["fancy", command("demo:ship")],
    ],
  },
  { title: "Pi does not trust the project", projectTrusted: false, expectedAliases: [] },
]) {
  test(`D-LOC-01: a project command claims its names only when ${title}`, async () => {
    // arrange
    const file = stagedCommandPath(PROJECT_ROOT, "demo:ship");
    const pi = piWith([stagedPromptCommand("demo:ship", file)]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      projectTrusted,
      dependencies(
        { [PROJECT_ROOT]: stateWithCommands({ demo: { prompts: ["demo:ship"] } }) },
        { [file]: namedCommand("fancy") },
      ),
    );

    // assert
    assert.deepStrictEqual([...aliases], expectedAliases);
    verify(pi);
  });
}

test("D-CF2-02: the plugin table keeps every skill alias and gives a command the names no skill claimed", async () => {
  // arrange
  const skillFile = stagedPath(AGENT_DIR, "demo-review");
  const shipFile = stagedCommandPath(AGENT_DIR, "demo:ship");
  const deployFile = stagedCommandPath(AGENT_DIR, "demo:deploy");
  const commands = [
    skillCommand("demo-review", skillFile),
    stagedPromptCommand("demo:ship", shipFile),
    stagedPromptCommand("demo:deploy", deployFile),
  ];
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn(commands)
    .times(1);

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    true,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { skills: ["demo-review"], prompts: ["demo:ship", "demo:deploy"] },
        }),
      },
      {
        [skillFile]: recordedSkill("demo-review", ["demo:review", "demo:fancy", "fancy"]),
        [shipFile]: namedCommand("fancy"),
        [deployFile]: namedCommand("release"),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review")],
      ["demo:fancy", skill("demo-review")],
      ["fancy", skill("demo-review")],
      ["demo:release", command("demo:deploy")],
      ["release", command("demo:deploy")],
    ],
  );
  verify(pi);
});

test("D-PG6-19: gives each loaded skill its stored identity, and a skill with no record or an unreadable file no name", async () => {
  // arrange
  const recorded = stagedPath(AGENT_DIR, "demo-review");
  const unrecorded = stagedPath(AGENT_DIR, "demo-status");
  const unreadable = stagedPath(AGENT_DIR, "demo-broken");
  const pi = piWith([
    skillCommand("demo-review", recorded),
    skillCommand("demo-status", unrecorded),
    skillCommand("demo-broken", unreadable),
  ]);

  // act
  const names = await loadPluginNames(
    pi,
    CWD,
    false,
    dependencies(
      { [AGENT_DIR]: stateWith({ demo: ["demo-review", "demo-status", "demo-broken"] }) },
      {
        [recorded]: recordedSkill("demo-review", ["demo:review", "fancy"]),
        [unrecorded]: unrecordedSkill("demo-status"),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...names.skills],
    [["demo-review", { name: "demo:review", prefix: "demo" }]],
  );
  verify(pi);
});

test("D-PG6-19: a skill keeps its own name when another skill or a command of another source took it", async () => {
  // arrange
  const first = stagedPath(AGENT_DIR, "demo-first");
  const second = stagedPath(AGENT_DIR, "demo-second");
  const pi = piWith([
    skillCommand("demo-first", first),
    skillCommand("demo-second", second),
    { ...promptCommand("demo:taken"), source: "extension" },
  ]);

  // act
  const names = await loadPluginNames(
    pi,
    CWD,
    false,
    dependencies(
      { [AGENT_DIR]: stateWith({ demo: ["demo-first", "demo-second"] }) },
      {
        [first]: recordedSkill("demo-first", ["demo:taken", "demo:second"]),
        [second]: recordedSkill("demo-second", ["demo:second"]),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    { aliases: [...names.aliases], skills: [...names.skills] },
    {
      aliases: [["demo:second", skill("demo-first")]],
      skills: [
        ["demo-first", { name: "demo:taken", prefix: "demo" }],
        ["demo-second", { name: "demo:second", prefix: "demo" }],
      ],
    },
  );
  verify(pi);
});

test("D-PG6-19: lists each loaded bridged command, with or without a frontmatter name, and no command Pi did not load", async () => {
  // arrange
  const named = stagedCommandPath(AGENT_DIR, "demo:ship");
  const plain = stagedCommandPath(AGENT_DIR, "demo:deploy");
  const pi = piWith([
    stagedPromptCommand("demo:ship", named),
    stagedPromptCommand("demo:deploy", plain),
  ]);

  // act
  const names = await loadPluginNames(
    pi,
    CWD,
    false,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { prompts: ["demo:ship", "demo:deploy", "demo:unloaded"] },
        }),
      },
      { [named]: namedCommand("fancy"), [plain]: "Deploy.\n" },
    ),
  );

  // assert
  assert.deepStrictEqual([...names.commands], ["demo:ship", "demo:deploy"]);
  verify(pi);
});

test("D-RG5-04: gives each loaded command its Claude Code name: the stored name, the frontmatter name, or none", async () => {
  // arrange
  const lint = stagedCommandPath(AGENT_DIR, "demo:lint");
  const ship = stagedCommandPath(AGENT_DIR, "demo:ship");
  const old = stagedCommandPath(AGENT_DIR, "demo:old");
  const pi = piWith([
    stagedPromptCommand("demo:lint", lint),
    stagedPromptCommand("demo:ship", ship),
    stagedPromptCommand("demo:old", old),
  ]);

  // act
  const names = await loadPluginNames(
    pi,
    CWD,
    false,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { prompts: ["demo:lint", "demo:ship", "demo:old"] },
        }),
      },
      {
        [lint]: recordedCommand("demo:demo-lint"),
        [ship]: recordedCommand("demo:ship", "fancy"),
        [old]: recordedCommand(undefined),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...names.commandClaudeNames],
    [
      ["demo:lint", { name: "demo:demo-lint", prefix: "demo" }],
      ["demo:ship", { name: "demo:fancy", prefix: "demo" }],
    ],
  );
  verify(pi);
});

test("D-RG8-03 / D-RG8-04: lists the loaded skills and commands that are not user-invocable by their Pi names and keeps their aliases", async () => {
  // arrange
  const quiet = stagedPath(AGENT_DIR, "demo-quiet");
  const review = stagedPath(AGENT_DIR, "demo-review");
  const hidden = stagedCommandPath(AGENT_DIR, "demo:hidden");
  const ship = stagedCommandPath(AGENT_DIR, "demo:ship");
  const pi = piWith([
    skillCommand("demo-quiet", quiet),
    skillCommand("demo-review", review),
    stagedPromptCommand("demo:hidden", hidden),
    stagedPromptCommand("demo:ship", ship),
  ]);

  // act
  const names = await loadPluginNames(
    pi,
    CWD,
    false,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { skills: ["demo-quiet", "demo-review"], prompts: ["demo:hidden", "demo:ship"] },
        }),
      },
      {
        [quiet]: recordedSkill(
          "demo-quiet",
          ["demo:quiet"],
          ["description: A skill.", "user-invocable: false"],
        ),
        [review]: recordedSkill(
          "demo-review",
          ["demo:review"],
          ["description: A skill.", "user-invocable: true"],
        ),
        [hidden]: "---\nname: hush\ndescription: A command.\nuser-invocable: no\n---\n\nBody.\n",
        [ship]: namedCommand("fancy"),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    { aliases: [...names.aliases], notUserInvocable: [...names.notUserInvocable] },
    {
      aliases: [
        ["demo:quiet", skill("demo-quiet")],
        ["demo:review", skill("demo-review")],
        ["demo:hush", command("demo:hidden")],
        ["hush", command("demo:hidden")],
        ["demo:fancy", command("demo:ship")],
        ["fancy", command("demo:ship")],
      ],
      notUserInvocable: ["skill:demo-quiet", "command:demo:hidden"],
    },
  );
  verify(pi);
});

test("D-RG8-03: a staged skill or command that cannot be read is not listed as not user-invocable", async () => {
  // arrange
  const skillFile = stagedPath(AGENT_DIR, "demo-broken");
  const commandFile = stagedCommandPath(AGENT_DIR, "demo:broken");
  const pi = piWith([
    skillCommand("demo-broken", skillFile),
    stagedPromptCommand("demo:broken", commandFile),
  ]);

  // act
  const names = await loadPluginNames(
    pi,
    CWD,
    false,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { skills: ["demo-broken"], prompts: ["demo:broken"] },
        }),
      },
      {},
    ),
  );

  // assert
  assert.deepStrictEqual([...names.notUserInvocable], []);
  verify(pi);
});

test("D-RG8-04: the Pi name of a skill alias target is its /skill: command", () => {
  // act
  const piName = aliasPiName(skill("demo-quiet"));

  // assert
  assert.strictEqual(piName, "skill:demo-quiet");
});

test("D-RG8-04: the Pi name of a command alias target is its template name", () => {
  // act
  const piName = aliasPiName(command("demo:hidden"));

  // assert
  assert.strictEqual(piName, "demo:hidden");
});

/** A plugin name table that holds the one alias `alias`. */
function namesWith(alias: string): PluginNames {
  return {
    aliases: new Map([[alias, skill("demo-review")]]),
    skills: new Map(),
    commands: new Set(),
    commandClaudeNames: new Map(),
    notUserInvocable: new Set(),
    incomplete: false,
  };
}

test("D-PG6-18: the name cache loads once for a directory and trust state, keeps trusted and untrusted apart, and loads again after clear", async () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const loads: string[] = [];
  const cache = createPluginNamesCache(pi, (loadPi, cwd, projectTrusted) => {
    assert.equal(loadPi, pi);
    loads.push(`${cwd} ${projectTrusted}`);
    return Promise.resolve(namesWith(`${cwd}:${loads.length}`));
  });

  // act
  const trusted = await cache.get(CWD, true);
  const again = await cache.get(CWD, true);
  const untrusted = await cache.get(CWD, false);
  cache.clear();
  const reloaded = await cache.get(CWD, true);

  // assert
  assert.deepStrictEqual(
    {
      loads,
      same: again === trusted,
      aliases: [trusted, untrusted, reloaded].map((names) => [...names.aliases.keys()]),
    },
    {
      loads: [`${CWD} true`, `${CWD} false`, `${CWD} true`],
      same: true,
      aliases: [[`${CWD}:1`], [`${CWD}:2`], [`${CWD}:3`]],
    },
  );
  verify(pi);
});

test("D-PG6-18: the name cache does not keep a rejected load", async () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  let loads = 0;
  const cache = createPluginNamesCache(pi, () => {
    loads += 1;
    return loads === 1
      ? Promise.reject(new Error("state unreadable"))
      : Promise.resolve(namesWith("demo:review"));
  });

  // act
  const failed = await cache.get(CWD, true).then(
    () => "loaded",
    (err: unknown) => (err instanceof Error ? err.message : "not an error"),
  );
  const names = await cache.get(CWD, true);

  // assert
  assert.deepStrictEqual(
    { failed, loads, aliases: [...names.aliases.keys()] },
    { failed: "state unreadable", loads: 2, aliases: ["demo:review"] },
  );
  verify(pi);
});

test("D-PG11-09: a skill alias and a command alias carry the target's staged description and argument hint", async () => {
  // arrange
  const skillFile = stagedPath(AGENT_DIR, "demo-review");
  const commandFile = stagedCommandPath(AGENT_DIR, "demo:ship");
  const pi = piWith([
    skillCommand("demo-review", skillFile),
    stagedPromptCommand("demo:ship", commandFile),
  ]);
  const reviewMenu = { description: "Reviews a change.", argumentHint: "<change>" };
  const shipMenu = { description: "Ships the branch.", argumentHint: "<environment>" };

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    false,
    dependencies(
      {
        [AGENT_DIR]: stateWithCommands({
          demo: { skills: ["demo-review"], prompts: ["demo:ship"] },
        }),
      },
      {
        [skillFile]: recordedSkill(
          "demo-review",
          ["demo:review", "demo:fancy"],
          [
            'description: "\\u001b[31mReviews\\n a change."',
            'argument-hint: "\\u001b[32m<change>\\n"',
          ],
        ),
        [commandFile]: [
          "---",
          "name: release",
          "description: Ships the branch.",
          "argument-hint: <environment>",
          "---",
          "",
          "Body.",
          "",
        ].join("\n"),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review", reviewMenu)],
      ["demo:fancy", skill("demo-review", reviewMenu)],
      ["demo:release", command("demo:ship", shipMenu)],
      ["release", command("demo:ship", shipMenu)],
    ],
  );
  verify(pi);
});

for (const { title, menuLines } of [
  { title: "absent", menuLines: [] },
  { title: "empty", menuLines: ['description: ""', 'argument-hint: ""'] },
  { title: "not text", menuLines: ["description: 3", "argument-hint: { name: change }"] },
]) {
  test(`D-PG11-09: a description and an argument hint that are ${title} give no menu text`, async () => {
    // arrange
    const file = stagedPath(AGENT_DIR, "demo-review");
    const pi = piWith([skillCommand("demo-review", file)]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      false,
      dependencies(
        { [AGENT_DIR]: stateWith({ demo: ["demo-review"] }) },
        { [file]: recordedSkill("demo-review", ["demo:review"], menuLines) },
      ),
    );

    // assert
    assert.deepStrictEqual(
      [...aliases],
      [["demo:review", skill("demo-review", { description: undefined, argumentHint: undefined })]],
    );
    verify(pi);
  });
}

test("D-PG11-09: an alias that a second skill also claims keeps the first skill's menu text", async () => {
  // arrange
  const first = stagedPath(AGENT_DIR, "demo-review");
  const second = stagedPath(AGENT_DIR, "demo-audit");
  const pi = piWith([skillCommand("demo-review", first), skillCommand("demo-audit", second)]);
  const reviewMenu = { description: "Reviews a change.", argumentHint: undefined };
  const auditMenu = { description: "Audits a change.", argumentHint: undefined };

  // act
  const aliases = await loadPluginAliases(
    pi,
    CWD,
    false,
    dependencies(
      { [AGENT_DIR]: stateWith({ demo: ["demo-review", "demo-audit"] }) },
      {
        [first]: recordedSkill(
          "demo-review",
          ["demo:review", "fancy"],
          ["description: Reviews a change."],
        ),
        [second]: recordedSkill(
          "demo-audit",
          ["demo:audit", "fancy"],
          ["description: Audits a change."],
        ),
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    [...aliases],
    [
      ["demo:review", skill("demo-review", reviewMenu)],
      ["fancy", skill("demo-review", reviewMenu)],
      ["demo:audit", skill("demo-audit", auditMenu)],
    ],
  );
  verify(pi);
});

for (const { written, argumentHint } of [
  { written: "3", argumentHint: "3" },
  { written: "true", argumentHint: "true" },
  { written: "[change]", argumentHint: "change" },
  { written: "[a, b]", argumentHint: "a,b" },
  { written: "{ name: change }", argumentHint: undefined },
  { written: "[{ name: change }]", argumentHint: undefined },
  { written: "[[change]]", argumentHint: undefined },
  { written: "[]", argumentHint: undefined },
  { written: "null", argumentHint: undefined },
]) {
  test(`D-PG11-09: a staged argument hint written as ${written} reads as Claude Code 2.1.323 reads it`, async () => {
    // arrange
    const file = stagedPath(AGENT_DIR, "demo-review");
    const pi = piWith([skillCommand("demo-review", file)]);

    // act
    const aliases = await loadPluginAliases(
      pi,
      CWD,
      false,
      dependencies(
        { [AGENT_DIR]: stateWith({ demo: ["demo-review"] }) },
        {
          [file]: recordedSkill(
            "demo-review",
            ["demo:review"],
            ["description: A skill.", `argument-hint: ${written}`],
          ),
        },
      ),
    );

    // assert
    assert.deepStrictEqual(
      [...aliases],
      [["demo:review", skill("demo-review", { description: "A skill.", argumentHint })]],
    );
    verify(pi);
  });
}

test("D-RG5-04: the name cache does not keep an incomplete table", async () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  let loads = 0;
  const cache = createPluginNamesCache(pi, () => {
    loads += 1;
    return Promise.resolve({ ...namesWith(`demo:${loads}`), incomplete: loads === 1 });
  });

  // act
  const tables = [
    await cache.get(CWD, true),
    await cache.get(CWD, true),
    await cache.get(CWD, true),
  ];

  // assert
  assert.deepStrictEqual(
    { loads, unread: tables.map((names) => names.incomplete) },
    { loads: 2, unread: [true, false, false] },
  );
  verify(pi);
});

for (const kind of ["skill", "command"]) {
  for (const prefix of ["team:demo", "old"]) {
    test(
      "reads a " + kind + " staged under team:demo with the recorded prefix " + prefix,
      async () => {
        // arrange
        const skillFile = stagedPath(AGENT_DIR, "team-demo-review");
        const commandFile = stagedCommandPath(AGENT_DIR, "team:demo:deploy");
        const isSkill = kind === "skill";
        const pi = piWith([
          isSkill
            ? skillCommand("team-demo-review", skillFile)
            : stagedPromptCommand("team:demo:deploy", commandFile),
        ]);
        const state = {
          marketplaces: {
            fixtures: {
              plugins: {
                demo: {
                  manifestName: prefix,
                  resources: { skills: ["team-demo-review"], prompts: ["team:demo:deploy"] },
                },
              },
            },
          },
        };
        const files = {
          [skillFile]: recordedSkill("team-demo-review", ["team:demo:review", "review"]),
          [commandFile]: recordedCommand("team:demo:deploy", "deploy"),
        };

        // act
        const names = await loadPluginNames(
          pi,
          CWD,
          false,
          dependencies({ [AGENT_DIR]: state }, files),
        );

        // assert
        const actual = isSkill ? names.skills : names.commandClaudeNames;
        const name = isSkill ? "team:demo:review" : "team:demo:deploy";
        assert.deepStrictEqual(
          { incomplete: names.incomplete, values: [...actual.values()] },
          prefix === "old"
            ? { incomplete: true, values: [] }
            : { incomplete: false, values: [{ name, prefix }] },
        );
        verify(pi);
      },
    );
  }
}
