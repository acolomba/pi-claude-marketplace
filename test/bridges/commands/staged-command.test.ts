import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { buildStagedCommand } from "../../../extensions/pi-claude-marketplace/bridges/commands/staged-command.ts";
import { parseFrontmatter } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import {
  BridgeStagingError,
  StagedFrontmatterChangedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";

import type { StagedCommandContext } from "../../../extensions/pi-claude-marketplace/bridges/commands/staged-command.ts";
import type {
  CommandOverrides,
  DiscoveredCommand,
} from "../../../extensions/pi-claude-marketplace/bridges/commands/types.ts";

const context = {
  pluginName: "acme",
  pluginRoot: "/plugins/acme",
  pluginDataDir: "/data/acme",
  projectDir: undefined,
  referenceNames: { skills: [], skillsByFolderName: new Map(), commands: [], workflows: [] },
  options: undefined,
} satisfies StagedCommandContext;

type FileCommand = Extract<DiscoveredCommand, { kind: "file" }>;

function inlineCommand(content: string, overrides?: CommandOverrides): DiscoveredCommand {
  return {
    kind: "inline",
    sourceName: "beta",
    generatedName: "acme:beta",
    content,
    ...(overrides !== undefined && { overrides }),
  };
}

/** The record line the writer ends the staged frontmatter of the file command `deploy` with, for `context`. */
const RECORD_LINE =
  '"pi-claude-marketplace": {"pluginRoot":"/plugins/acme","pluginData":"/data/acme","claudeName":"acme:deploy"}\n';

/** The record line of the inline command `beta`, for `context`. */
const INLINE_RECORD_LINE =
  '"pi-claude-marketplace": {"pluginRoot":"/plugins/acme","pluginData":"/data/acme","claudeName":"acme:beta"}\n';

async function commandWithSource(t: TestContext, source: string): Promise<FileCommand> {
  const root = await mkdtemp(path.join(tmpdir(), "staged-command-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const commandFile = path.join(root, "deploy.md");
  await writeFile(commandFile, source);
  return { kind: "file", sourceName: "deploy", generatedName: "acme:deploy", commandFile };
}

test("D-CF3-08 describes a command with no frontmatter by its first body line", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "Deploy the current branch to the staging environment and report the result.\n\nSecond paragraph.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Deploy the current branch to the staging environment and report the result."\n' +
      RECORD_LINE +
      "---\n" +
      "Deploy the current branch to the staging environment and report the result.\n\nSecond paragraph.\n",
    fieldWarnings: [],
  });
});

test("D-CF3-08 describes a command by the first non-blank line after leading blank lines", async (t) => {
  // arrange
  const command = await commandWithSource(t, "\n\nRun after two blank lines.\n");

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Run after two blank lines."\n' +
      RECORD_LINE +
      "---\n\n\nRun after two blank lines.\n",
    fieldWarnings: [],
  });
});

test("D-CF3-08 describes a command whose body has no non-blank line as Plugin command", async (t) => {
  // arrange
  const command = await commandWithSource(t, "\n  \n");

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: '---\n"description": "Plugin command"\n' + RECORD_LINE + "---\n\n  \n",
    fieldWarnings: [],
  });
});

test("D-CF3-08 keeps a non-empty declared description", async (t) => {
  // arrange
  const command = await commandWithSource(t, "---\ndescription: Deploys.\n---\nShip it.\n");

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: '---\n"description": "Deploys."\n' + RECORD_LINE + "---\nShip it.\n",
    fieldWarnings: [],
  });
});

for (const { declared, frontmatter, text } of [
  {
    declared: "an empty string",
    frontmatter: 'description: ""\nmodel: sonnet\n',
    text: '---\n"description": "Ship it."\n"model": "sonnet"\n' + RECORD_LINE + "---\nShip it.\n",
  },
  {
    declared: "null",
    frontmatter: "description: null\nmodel: sonnet\n",
    text: '---\n"description": "Ship it."\n"model": "sonnet"\n' + RECORD_LINE + "---\nShip it.\n",
  },
  {
    declared: "a number",
    frontmatter: "description: 42\nmodel: sonnet\n",
    text: '---\n"description": "Ship it."\n"model": "sonnet"\n' + RECORD_LINE + "---\nShip it.\n",
  },
  {
    declared: "no key",
    frontmatter: "model: sonnet\n",
    text: '---\n"model": "sonnet"\n"description": "Ship it."\n' + RECORD_LINE + "---\nShip it.\n",
  },
]) {
  test(`D-CF3-08 replaces a description of ${declared} with the one fallback key`, async (t) => {
    // arrange
    const command = await commandWithSource(t, `---\n${frontmatter}---\nShip it.\n`);

    // act
    const staged = await buildStagedCommand(command, context);

    // assert
    assert.deepStrictEqual(staged, { text, fieldWarnings: [] });
  });
}

test("rebuilds every value as one JSON line that Pi reads back unchanged, in source key order", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\n" +
      "zeta: 'a: b \"quoted\"'\n" +
      "notes: |\n  first line\n  --- not a fence\n" +
      "nested:\n  list: [1, true, null]\n  map: {k: v}\n" +
      "path: 'C:\\x\\${y}'\n" +
      "description: Values.\n" +
      "---\nBody.\n",
  );
  const expectedFrontmatter = {
    zeta: 'a: b "quoted"',
    notes: "first line\n--- not a fence\n",
    nested: { list: [1, true, null], map: { k: "v" } },
    path: "C:\\x\\${y}",
    description: "Values.",
    "pi-claude-marketplace": {
      pluginRoot: "/plugins/acme",
      pluginData: "/data/acme",
      claudeName: "acme:deploy",
    },
  };

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      "---\n" +
      '"zeta": "a: b \\"quoted\\""\n' +
      '"notes": "first line\\n--- not a fence\\n"\n' +
      '"nested": {"list":[1,true,null],"map":{"k":"v"}}\n' +
      '"path": "C:\\\\x\\\\${y}"\n' +
      '"description": "Values."\n' +
      RECORD_LINE +
      "---\nBody.\n",
    fieldWarnings: [],
  });
  assert.deepStrictEqual(parseFrontmatter(staged.text), {
    frontmatter: expectedFrontmatter,
    body: "Body.",
  });
});

for (const { shape, source, text } of [
  {
    shape: "a list",
    source: "---\n- a\n- b\n---\nList body.\n",
    text: '---\n"description": "List body."\n' + RECORD_LINE + "---\nList body.\n",
  },
  {
    shape: "a scalar",
    source: "---\nhello\n---\nScalar body.\n",
    text: '---\n"description": "Scalar body."\n' + RECORD_LINE + "---\nScalar body.\n",
  },
]) {
  test(`rebuilds a frontmatter that parses to ${shape} from no keys`, async (t) => {
    // arrange
    const command = await commandWithSource(t, source);

    // act
    const staged = await buildStagedCommand(command, context);

    // assert
    assert.deepStrictEqual(staged, { text, fieldWarnings: [] });
  });
}

test("keeps the whole text as the body of a source whose opening fence never closes", async (t) => {
  // arrange
  const command = await commandWithSource(t, "---\nNo closing fence here.\n");

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: '---\n"description": "---"\n' + RECORD_LINE + "---\n---\nNo closing fence here.\n",
    fieldWarnings: [],
  });
});

test("reads a source behind two byte-order marks the way Pi does", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "\uFEFF\uFEFF---\ndescription: Twice marked.\n---\nBody.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: '---\n"description": "Twice marked."\n' + RECORD_LINE + "---\nBody.\n",
    fieldWarnings: [],
  });
});

test("substitutes the plugin variables and rewrites references before the rebuild", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: From ${CLAUDE_PLUGIN_ROOT}\n---\n" +
      "Use acme:helper with ${CLAUDE_PLUGIN_DATA} in ${CLAUDE_PROJECT_DIR}.\n",
  );

  // act
  const staged = await buildStagedCommand(command, {
    ...context,
    projectDir: "/work/project",
    referenceNames: {
      skills: ["acme-helper"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    },
  });

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "From /plugins/acme"\n' +
      RECORD_LINE +
      "---\n" +
      "Use /skill:acme-helper with /data/acme in /work/project.\n",
    fieldWarnings: [],
  });
});

test("D-PG10-09 writes an option's default, the sensitive-option text, and an unset reference as written", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Mode ${user_config.mode}\n---\n" +
      "Token ${user_config.token}, note ${user_config.note}.\n",
  );

  // act
  const staged = await buildStagedCommand(command, {
    ...context,
    options: {
      values: new Map([
        ["mode", "fast"],
        ["token", "abc123"],
      ]),
      sensitive: new Set(["token"]),
    },
  });

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Mode fast"\n' +
      RECORD_LINE +
      "---\n" +
      "Token [sensitive option 'token' not available in skill content], note ${user_config.note}.\n",
    fieldWarnings: [],
  });
});

test("D-PG10-21 keeps every option reference of a plugin that declares no options", async (t) => {
  // arrange
  const command = await commandWithSource(t, "Mode ${user_config.mode}.\n");

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Mode ${user_config.mode}."\n' +
      RECORD_LINE +
      "---\nMode ${user_config.mode}.\n",
    fieldWarnings: [],
  });
});

test("T-03-02 adds the record after the substitution and the reference rewrite", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Chains.\n---\nRun acme:other from ${CLAUDE_PLUGIN_ROOT}.\n",
  );

  // act
  const staged = await buildStagedCommand(command, {
    ...context,
    pluginRoot: "/plugins/${CLAUDE_PLUGIN_DATA}",
    pluginDataDir: "/data/x acme:other",
    referenceNames: {
      skills: [],
      skillsByFolderName: new Map(),
      commands: ["acme:other"],
      workflows: [],
    },
  });

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Chains."\n' +
      '"pi-claude-marketplace": {"pluginRoot":"/plugins/${CLAUDE_PLUGIN_DATA}","pluginData":"/data/x acme:other","claudeName":"acme:deploy"}\n' +
      "---\nRun /acme:other from /plugins/${CLAUDE_PLUGIN_DATA}.\n",
    fieldWarnings: [],
  });
});

test("D-CF3-06 / D-PG11-01 replaces an author's record key, a planted Claude Code name included, with the install-time record, last", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\npi-claude-marketplace: {pluginRoot: /author, claudeName: 'other:deploy'}\ndescription: Planted.\n---\nBody.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: '---\n"description": "Planted."\n' + RECORD_LINE + "---\nBody.\n",
    fieldWarnings: [],
  });
});

test("D-CF3-09 names the fields pi cannot honor that a command sets, in frontmatter order", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Deploys the branch.\nhooks: {}\neffort: high\nmodel: opus\npaths: src\n---\nDeploy the branch.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Deploys the branch."\n"hooks": {}\n"effort": "high"\n"model": "opus"\n"paths": "src"\n' +
      RECORD_LINE +
      "---\nDeploy the branch.\n",
    fieldWarnings: ["[deploy] dropped fields: hooks, paths"],
  });
});

test("D-RG5-06 names an effort value that does not apply after the dropped fields", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Deploys the branch.\neffort: turbo\npaths: src\n---\nDeploy the branch.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Deploys the branch."\n"effort": "turbo"\n"paths": "src"\n' +
      RECORD_LINE +
      "---\nDeploy the branch.\n",
    fieldWarnings: [
      "[deploy] dropped fields: paths",
      `[deploy] unknown effort value "turbo" -- the session's thinking level applies`,
    ],
  });
});

test("D-CF3-09 names a nested command by its source name", async (t) => {
  // arrange
  const command = {
    ...(await commandWithSource(
      t,
      "---\ndescription: Builds the web app.\npaths: src\n---\nBuild.\n",
    )),
    sourceName: "build/web",
    generatedName: "acme:build:web",
  } satisfies DiscoveredCommand;

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Builds the web app."\n"paths": "src"\n' +
      '"pi-claude-marketplace": {"pluginRoot":"/plugins/acme","pluginData":"/data/acme","claudeName":"acme:build:web"}\n' +
      "---\nBuild.\n",
    fieldWarnings: ["[build/web] dropped fields: paths"],
  });
});

for (const { sets, source, text } of [
  {
    sets: "no frontmatter",
    source: "Tidy the change.\n",
    text: '---\n"description": "Tidy the change."\n' + RECORD_LINE + "---\nTidy the change.\n",
  },
  {
    sets: "only fields pi honors or that have their own decision",
    source:
      "---\ndescription: Tidies.\nallowed-tools: Read\narguments: target\nshell: bash\n" +
      "argument-hint: <target>\nuser-invocable: false\ndisable-model-invocation: true\n" +
      "---\nTidy the change.\n",
    text:
      '---\n"description": "Tidies."\n"allowed-tools": "Read"\n"arguments": "target"\n' +
      '"shell": "bash"\n"argument-hint": "<target>"\n"user-invocable": false\n' +
      '"disable-model-invocation": true\n' +
      RECORD_LINE +
      "---\nTidy the change.\n",
  },
]) {
  test(`D-CF3-09 reports no dropped field for a source with ${sets}`, async (t) => {
    // arrange
    const command = await commandWithSource(t, source);

    // act
    const staged = await buildStagedCommand(command, context);

    // assert
    assert.deepStrictEqual(staged, { text, fieldWarnings: [] });
  });
}

for (const { title, sourceLines, stagedLines } of [
  {
    title: "a bare * in a tool list",
    sourceLines: "disallowed-tools: *\n",
    stagedLines: '"disallowed-tools": "*"\n',
  },
  {
    title: "a bare * above a comment line",
    sourceLines: "disallowed-tools: *\n  # every tool\n",
    stagedLines: '"disallowed-tools": "*"\n',
  },
  {
    title: "an argument hint of two brackets beside a tool list",
    sourceLines: "argument-hint: [a] [b]\ndisallowed-tools: [Read, Bash]\n",
    stagedLines: '"argument-hint": "[a] [b]"\n"disallowed-tools": ["Read","Bash"]\n',
  },
  {
    title: "a repeated key",
    sourceLines: "disallowed-tools: Read\ndisallowed-tools: Bash\n",
    stagedLines: '"disallowed-tools": "Bash"\n',
  },
]) {
  const source = `---\ndescription: Deploys.\n${sourceLines}---\nShip it.\n`;

  test(`D-RG17-09 stages the repaired frontmatter of a command file with ${title}`, async (t) => {
    // arrange
    const command = await commandWithSource(t, source);

    // act
    const staged = await buildStagedCommand(command, context);

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n"description": "Deploys."\n${stagedLines}${RECORD_LINE}---\nShip it.\n`,
      fieldWarnings: [],
    });
  });

  test(`D-RG17-09 stages the repaired frontmatter of inline content with ${title}`, async () => {
    // act
    const staged = await buildStagedCommand(inlineCommand(source), context);

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n"description": "Deploys."\n${stagedLines}${INLINE_RECORD_LINE}---\nShip it.\n`,
      fieldWarnings: [],
    });
  });
}

test("D-RG17-09 escapes a plugin path that the repair puts in quote marks", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Use this: ${CLAUDE_PLUGIN_ROOT}\n---\nIn ${CLAUDE_PLUGIN_ROOT}.\n",
  );

  // act
  const staged = await buildStagedCommand(command, { ...context, pluginRoot: "C:\\new" });

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Use this: C:\\\\new"\n' +
      '"pi-claude-marketplace": {"pluginRoot":"C:\\\\new","pluginData":"/data/acme","claudeName":"acme:deploy"}\n' +
      "---\nIn C:\\new.\n",
    fieldWarnings: [],
  });
});

for (const { title, value, hint } of [
  { title: "a repeated key", value: "a\ndisallowed-tools: Foo", hint: "a disallowed-tools: Foo" },
  { title: "a closing fence", value: "a\n---\nb", hint: "a --- b" },
  { title: "a new key", value: "a\ncontext: fork", hint: "a context: fork" },
  { title: "a reference to another option", value: "${user_config.y}", hint: "${user_config.y}" },
]) {
  test(`D-RG17-09 keeps the limit of a repaired command whose hint gets ${title}`, async (t) => {
    // arrange
    const command = await commandWithSource(
      t,
      "---\ndescription: Deploys.\nargument-hint: Use: ${user_config.x}\ndisallowed-tools: Read\n---\nShip it.\n",
    );
    const options = {
      values: new Map([
        ["x", value],
        ["y", 'q"q\n'],
      ]),
      sensitive: new Set<string>(),
    };

    // act
    const staged = await buildStagedCommand(command, { ...context, options });

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n"description": "Deploys."\n"argument-hint": "Use: ${hint}"\n"disallowed-tools": "Read"\n${RECORD_LINE}---\nShip it.\n`,
      fieldWarnings: [],
    });
  });
}

for (const { title, sourceLines, value, message } of [
  {
    title: "repeats the limit of a source that parses",
    sourceLines: "disallowed-tools: Read\nargument-hint: ${user_config.x}\n",
    value: "a\ndisallowed-tools: Foo",
    message:
      /^command "acme:deploy" cannot be staged, because .* -> Map keys must be unique at line /s,
  },
  {
    title: "adds a key to a repaired source",
    sourceLines: "argument-hint: [a] [b]\nlicense: ${user_config.x}\n",
    value: "a\ncontext: fork",
    message: /^command "acme:deploy" cannot be staged, because /,
  },
  {
    title: "ends the block of a source that parses",
    sourceLines: "argument-hint: ${user_config.x}\ndisallowed-tools: Read\n",
    value: "a\n---\nb",
    message: /^command "acme:deploy" cannot be staged, because /,
  },
  {
    title: "ends the author's quote marks in a repaired source",
    sourceLines:
      "argument-hint: [a] [b]\nwhen_to_use: 'in ${user_config.x}'\ndisallowed-tools: Read\n",
    value: "/o'b",
    message:
      /^command "acme:deploy" cannot be staged, because .* -> Unexpected scalar at node end at line /s,
  },
  {
    title: "is a mapping entry in place of a text",
    sourceLines: "argument-hint: ${user_config.x}\ndisallowed-tools: Read\n",
    value: "a: b",
    message:
      /^command "acme:deploy" cannot be staged, because .* -> Nested mappings are not allowed in compact mappings at line /s,
  },
  {
    title: "adds a tool limit",
    sourceLines: "disallowed-tools: Edit(${user_config.x}/**)\n",
    value: "a), Read",
    message: /^command "acme:deploy" cannot be staged, because /,
  },
]) {
  test(`D-RG17-09 refuses a command when an option value ${title}`, async (t) => {
    // arrange
    const command = await commandWithSource(
      t,
      `---\ndescription: Deploys.\n${sourceLines}---\nShip it.\n`,
    );
    const options = { values: new Map([["x", value]]), sensitive: new Set<string>() };

    // act & assert
    await assert.rejects(buildStagedCommand(command, { ...context, options }), (error: unknown) => {
      assert.ok(error instanceof StagedFrontmatterChangedError);
      assert.match(
        [error.message, ...(error.cause instanceof Error ? [error.cause.message] : [])].join(
          " -> ",
        ),
        message,
      );
      return true;
    });
  });
}

for (const { title, sourceLines, value, stagedLines } of [
  {
    title: "a folder with a comment mark in two tool limits",
    sourceLines: "disallowed-tools: Edit(${user_config.x}/**), Write(${user_config.x}/**)\n",
    value: "docs #1",
    stagedLines: '"disallowed-tools": "Edit(docs #1/**), Write(docs #1/**)"\n',
  },
  {
    title: "a bare * as its tool limit",
    sourceLines: "disallowed-tools: ${user_config.x}\n",
    value: "*",
    stagedLines: '"disallowed-tools": "*"\n',
  },
  {
    title: "a mapping as its argument hint",
    sourceLines: "argument-hint: ${user_config.x}\n",
    value: '{"level": 2}',
    stagedLines: '"argument-hint": {"level":2}\n',
  },
]) {
  test(`D-RG17-09 stages a command that an option value gives ${title}`, async (t) => {
    // arrange
    const command = await commandWithSource(
      t,
      `---\ndescription: Deploys.\n${sourceLines}---\nShip it.\n`,
    );
    const options = { values: new Map([["x", value]]), sensitive: new Set<string>() };

    // act
    const staged = await buildStagedCommand(command, { ...context, options });

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n"description": "Deploys."\n${stagedLines}${RECORD_LINE}---\nShip it.\n`,
      fieldWarnings: [],
    });
  });
}

for (const { form, limitLines } of [
  { form: "behind a quoted key", limitLines: '"disallowed-tools": Skill(acme:lint)\n' },
  { form: "behind an explicit key", limitLines: "? disallowed-tools\n: Skill(acme:lint)\n" },
  { form: "after a blank line", limitLines: "disallowed-tools:\n\n  Skill(acme:lint)\n" },
]) {
  test(`D-RG5-04 keeps the Claude Code name of a tool limit ${form}`, async (t) => {
    // arrange
    const command = await commandWithSource(
      t,
      `---\ndescription: Runs acme:lint.\n${limitLines}---\nShip it.\n`,
    );
    const referenceNames = {
      skills: [],
      skillsByFolderName: new Map<string, string>(),
      commands: ["acme:lint"],
      workflows: [],
    };

    // act
    const staged = await buildStagedCommand(command, { ...context, referenceNames });

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n"description": "Runs /acme:lint."\n"disallowed-tools": "Skill(acme:lint)"\n${RECORD_LINE}---\nShip it.\n`,
      fieldWarnings: [],
    });
  });
}

for (const { field, sourceLines, stagedLines, warnings, forks } of [
  {
    field: "agent",
    sourceLines: "context: fork\nagent: acme:lint\n",
    stagedLines: '"context": "fork"\n"agent": "acme:lint"\n',
    warnings: [],
    forks: { forks: true },
  },
  {
    field: "agent, with lines that end in a lone CR,",
    sourceLines: "context: fork\ragent: acme:lint\r",
    stagedLines: '"context": "fork"\n"agent": "acme:lint"\n',
    warnings: [],
    forks: { forks: true },
  },
  {
    field: "allowed-tools",
    sourceLines: "allowed-tools: Agent(acme:lint), Read\n",
    stagedLines: '"allowed-tools": "Agent(acme:lint), Read"\n',
    warnings: [],
    forks: {},
  },
  {
    field: "arguments",
    sourceLines: "arguments: [acme:lint]\n",
    stagedLines: '"arguments": ["acme:lint"]\n',
    warnings: [],
    forks: {},
  },
  {
    field: "hooks",
    sourceLines: "hooks: { SubagentStop: [{ matcher: acme:lint }] }\n",
    stagedLines: '"hooks": {"SubagentStop":[{"matcher":"acme:lint"}]}\n',
    warnings: ["[deploy] dropped fields: hooks"],
    forks: {},
  },
  {
    field: "model",
    sourceLines: "model: acme:lint\n",
    stagedLines: '"model": "acme:lint"\n',
    warnings: [],
    forks: {},
  },
  {
    field: "metadata",
    sourceLines: "metadata: acme:lint\n",
    stagedLines: '"metadata": "acme:lint"\n',
    warnings: [],
    forks: {},
  },
]) {
  test(`D-RG6-03 stages the ${field} of a command as the author wrote it when a command has the same name`, async (t) => {
    // arrange
    const command = await commandWithSource(
      t,
      `---\ndescription: Runs acme:lint.\n${sourceLines}---\nRun acme:lint.\n`,
    );
    const referenceNames = {
      skills: [],
      skillsByFolderName: new Map<string, string>(),
      commands: ["acme:lint"],
      workflows: [],
    };

    // act
    const staged = await buildStagedCommand(command, { ...context, referenceNames });

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n"description": "Runs /acme:lint."\n${stagedLines}${RECORD_LINE}---\nRun /acme:lint.\n`,
      fieldWarnings: warnings,
      ...forks,
    });
  });
}

for (const { form, sourceLines, stagedLines, x, forks } of [
  {
    form: "whose limit is the alias of a tagged argument hint",
    sourceLines:
      "description: Runs acme:lint.\nargument-hint: !!str &x Skill(acme:lint)\ndisallowed-tools: *x\n",
    stagedLines:
      '"description": "Runs /acme:lint."\n"argument-hint": "Skill(acme:lint)"\n"disallowed-tools": "Skill(acme:lint)"\n',
    x: "",
    forks: {},
  },
  {
    form: "whose agent is the alias of a later line of its description",
    sourceLines: "description:\n  &x acme:lint\ncontext: fork\nagent: *x\n",
    stagedLines: '"description": "acme:lint"\n"context": "fork"\n"agent": "acme:lint"\n',
    x: "",
    forks: { forks: true },
  },
  {
    form: "whose agent is the alias of an item of its argument hint",
    sourceLines:
      "description: Deploys.\nargument-hint:\n  - &x acme:lint\ncontext: fork\nagent: *x\n",
    stagedLines:
      '"description": "Deploys."\n"argument-hint": ["acme:lint"]\n"context": "fork"\n"agent": "acme:lint"\n',
    x: "",
    forks: { forks: true },
  },
  {
    form: "whose limit has an anchor that a later field uses",
    sourceLines:
      "description: Deploys.\ndisallowed-tools: &n Edit(${user_config.x}/y)\nallowed-tools: *n\n",
    stagedLines:
      '"description": "Deploys."\n"disallowed-tools": "Edit(/a/y)"\n"allowed-tools": "Edit(/a/y)"\n',
    x: "/a",
    forks: {},
  },
  {
    form: "whose agent stands under a comment that an option value breaks",
    sourceLines: "description: Deploys.\ncontext: fork\nagent: # ${user_config.x}\n  acme:lint\n",
    stagedLines: '"description": "Deploys."\n"context": "fork"\n"agent": "acme:lint"\n',
    x: "a\n  b",
    forks: { forks: true },
  },
]) {
  test(`D-RG17-09 keeps the tool limits and the agent of a command ${form}`, async (t) => {
    // arrange
    const command = await commandWithSource(t, `---\n${sourceLines}---\nRun acme:lint.\n`);
    const referenceNames = {
      skills: [],
      skillsByFolderName: new Map<string, string>(),
      commands: ["acme:lint"],
      workflows: [],
    };
    const options = { values: new Map([["x", x]]), sensitive: new Set<string>() };

    // act
    const staged = await buildStagedCommand(command, { ...context, referenceNames, options });

    // assert
    assert.deepStrictEqual(staged, {
      text: `---\n${stagedLines}${RECORD_LINE}---\nRun /acme:lint.\n`,
      fieldWarnings: [],
      ...forks,
    });
  });
}

test("SKTK-01 rewrites a reference in the when_to_use and the argument hint of a command", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Deploys.\nwhen_to_use: Before acme:lint\nargument-hint: for acme:lint\n---\nShip it.\n",
  );
  const referenceNames = {
    skills: [],
    skillsByFolderName: new Map<string, string>(),
    commands: ["acme:lint"],
    workflows: [],
  };

  // act
  const staged = await buildStagedCommand(command, { ...context, referenceNames });

  // assert
  assert.deepStrictEqual(staged, {
    text: `---\n"description": "Deploys."\n"when_to_use": "Before /acme:lint"\n"argument-hint": "for /acme:lint"\n${RECORD_LINE}---\nShip it.\n`,
    fieldWarnings: [],
  });
});

test("CMD-01 keeps the tool limit of the block that follows a malformed one", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ntitle: 'Deploy' it\n---\n---\ndescription: Deploys.\ndisallowed-tools: Read\n---\nShip it.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: `---\n"description": "Deploys."\n"disallowed-tools": "Read"\n${RECORD_LINE}---\nShip it.\n`,
    parseError:
      "Unexpected scalar at node end at line 1, column 17:\n\ntitle: 'Deploy' it\n                ^^\n",
    fieldWarnings: [],
  });
});

test("D-CF3-09 reports no dropped field for a source whose frontmatter does not parse", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\nmodel: opus\ntitle: 'Deploy' the whole thing\n---\nRun the deployment.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Run the deployment."\n' + RECORD_LINE + "---\nRun the deployment.\n",
    parseError:
      "Unexpected scalar at node end at line 2, column 17:\n\n" +
      "title: 'Deploy' the whole thing\n                ^^^^^^^^^^^^^^^\n",
    fieldWarnings: [],
  });
});

test("CMD-01 neutralizes a malformed frontmatter and describes the remaining body", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ntitle: 'Deploy' the whole thing\ndescription: never reached\n---\n\nRun the deployment.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Run the deployment."\n' + RECORD_LINE + "---\n\nRun the deployment.\n",
    parseError:
      "Unexpected scalar at node end at line 1, column 17:\n\n" +
      "title: 'Deploy' the whole thing\n                ^^^^^^^^^^^^^^^\n",
    fieldWarnings: [],
  });
});

for (const { source, text } of [
  {
    source: "---\ralpha: 'one' two\r---\r\rLone CR body.\r",
    text: '---\n"description": "Lone CR body."\n' + RECORD_LINE + "---\n\nLone CR body.\n",
  },
  {
    source: "---\nalpha: 'one' two\n---\n---\nbeta: 'three' four\n---\nRepeated body.\n",
    text: '---\n"description": "Repeated body."\n' + RECORD_LINE + "---\nRepeated body.\n",
  },
  {
    source: "---\nalpha: 'one' two\n---\n---\ndescription: Kept.\n---\nKept body.\n",
    text: '---\n"description": "Kept."\n' + RECORD_LINE + "---\nKept body.\n",
  },
  {
    source: "---\nalpha: 'one' two\n---",
    text: '---\n"description": "Plugin command"\n' + RECORD_LINE + "---\n",
  },
]) {
  test(`CMD-01 neutralizes ${JSON.stringify(source)} to its readable remainder`, async (t) => {
    // arrange
    const command = await commandWithSource(t, source);

    // act
    const staged = await buildStagedCommand(command, context);

    // assert
    assert.deepStrictEqual(staged, {
      text,
      parseError:
        "Unexpected scalar at node end at line 1, column 14:\n\n" +
        "alpha: 'one' two\n             ^^^\n",
      fieldWarnings: [],
    });
  });
}

test("propagates Pi's parse error when a repeated malformed block passes the opening check", async (t) => {
  // arrange
  const remainder = "---\nbeta: 'three' four\n---\nPlain body.\n";
  const command = await commandWithSource(t, `---\nalpha: 'one' two\n---\n${remainder}`);
  let openingChecks = 0;
  t.mock.method(
    String.prototype,
    "startsWith",
    function (this: string, searchString: string, position?: number) {
      if (this === remainder && searchString === "---") {
        openingChecks += 1;
        if (openingChecks === 2) {
          return false;
        }
      }

      const start = position ?? 0;
      return this.slice(start, start + searchString.length) === searchString;
    },
  );

  // act & assert
  await assert.rejects(
    () => buildStagedCommand(command, context),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, openingChecks },
        { name: "YAMLParseError", openingChecks: 3 },
      );
      return true;
    },
  );
});

test("propagates Pi's parse error when a repeated malformed block passes the closing check", async (t) => {
  // arrange
  const remainder = "---\nbeta: 'three' four\n---\nPlain body.\n";
  const command = await commandWithSource(t, `---\nalpha: 'one' two\n---\n${remainder}`);
  let closeSearches = 0;
  t.mock.method(
    String.prototype,
    "indexOf",
    function (this: string, searchString: string, position?: number) {
      if (this === remainder && searchString === "\n---") {
        closeSearches += 1;
        if (closeSearches === 2) {
          return -1;
        }
      }

      const start = Math.max(position ?? 0, 0);
      for (let index = start; index <= this.length - searchString.length; index += 1) {
        if (this.slice(index, index + searchString.length) === searchString) {
          return index;
        }
      }

      return -1;
    },
  );

  // act & assert
  await assert.rejects(
    () => buildStagedCommand(command, context),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, closeSearches },
        { name: "YAMLParseError", closeSearches: 3 },
      );
      return true;
    },
  );
});

test("D-CF3-03 stages an inline command's content as the same text as a file holding it", async (t) => {
  // arrange
  const content = "---\ndescription: FM in content\nargument-hint: <c>\n---\nFM body $ARGUMENTS";
  const fileCommand = {
    ...(await commandWithSource(t, content)),
    sourceName: "beta",
    generatedName: "acme:beta",
  } satisfies DiscoveredCommand;

  // act
  const stagedFile = await buildStagedCommand(fileCommand, context);
  const stagedInline = await buildStagedCommand(inlineCommand(content), context);

  // assert
  assert.deepStrictEqual(
    { stagedFile, stagedInline },
    {
      stagedFile: {
        text:
          '---\n"description": "FM in content"\n"argument-hint": "<c>"\n' +
          INLINE_RECORD_LINE +
          "---\nFM body $ARGUMENTS",
        fieldWarnings: [],
      },
      stagedInline: {
        text:
          '---\n"description": "FM in content"\n"argument-hint": "<c>"\n' +
          INLINE_RECORD_LINE +
          "---\nFM body $ARGUMENTS",
        fieldWarnings: [],
      },
    },
  );
});

test("D-CF3-03 describes inline content without frontmatter by the manifest description", async () => {
  // arrange
  const command = inlineCommand("Beta inline body $ARGUMENTS", {
    description: "Beta from the manifest.",
  });

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Beta from the manifest."\n' +
      INLINE_RECORD_LINE +
      "---\nBeta inline body $ARGUMENTS",
    fieldWarnings: [],
  });
});

test("D-CF3-03 writes the manifest description and argument hint over the command's own, in place, and keeps the command's model", async (t) => {
  // arrange
  const command: DiscoveredCommand = {
    ...(await commandWithSource(
      t,
      "---\nargument-hint: <file hint>\ndescription: From the file.\nmodel: sonnet\nshell: bash\n---\nBody.\n",
    )),
    overrides: { description: "From the manifest.", argumentHint: "<target>" },
  };

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"argument-hint": "<target>"\n"description": "From the manifest."\n"model": "sonnet"\n"shell": "bash"\n' +
      RECORD_LINE +
      "---\nBody.\n",
    fieldWarnings: [],
  });
});

test("D-CF3-10 adds a manifest argument hint the command does not set after its description", async (t) => {
  // arrange
  const command: DiscoveredCommand = {
    ...(await commandWithSource(t, "---\ndescription: From the file.\n---\nBody.\n")),
    overrides: { argumentHint: "<target>" },
  };

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "From the file."\n"argument-hint": "<target>"\n' +
      RECORD_LINE +
      "---\nBody.\n",
    fieldWarnings: [],
  });
});

test("D-RG7-07 stages a manifest model last when the command sets none, and names no dropped model", async (t) => {
  // arrange
  const command: DiscoveredCommand = {
    ...(await commandWithSource(t, "---\ndescription: From the file.\npaths: src\n---\nBody.\n")),
    overrides: { model: "opus" },
  };

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "From the file."\n"paths": "src"\n"model": "opus"\n' +
      RECORD_LINE +
      "---\nBody.\n",
    fieldWarnings: ["[deploy] dropped fields: paths"],
  });
});

test("D-RG7-07 writes a manifest model over the command's own model, in its place", async (t) => {
  // arrange
  const command: DiscoveredCommand = {
    ...(await commandWithSource(t, "---\nmodel: sonnet\npaths: src\n---\nBody.\n")),
    overrides: { model: "opus" },
  };

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"model": "opus"\n"paths": "src"\n"description": "Body."\n' +
      RECORD_LINE +
      "---\nBody.\n",
    fieldWarnings: ["[deploy] dropped fields: paths"],
  });
});

test("D-RG7-07 stages the manifest model of malformed inline content and reports no dropped field", async () => {
  // arrange
  const command = inlineCommand("---\nkey: 'one' two\n---\nBody.", { model: "opus" });

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text: '---\n"description": "Body."\n"model": "opus"\n' + INLINE_RECORD_LINE + "---\nBody.",
    parseError:
      "Unexpected scalar at node end at line 1, column 12:\n\nkey: 'one' two\n           ^^^\n",
    fieldWarnings: [],
  });
});

test("D-RG6-07 says that a command whose staged frontmatter forks forks", async (t) => {
  // arrange
  const command = await commandWithSource(
    t,
    "---\ndescription: Scans.\ncontext: fork\nagent: Explore\n---\nScan.\n",
  );

  // act
  const staged = await buildStagedCommand(command, context);

  // assert
  assert.deepStrictEqual(staged, {
    text:
      '---\n"description": "Scans."\n"context": "fork"\n"agent": "Explore"\n' +
      RECORD_LINE +
      "---\nScan.\n",
    fieldWarnings: [],
    forks: true,
  });
});

for (const { label, source } of [
  { label: "a context other than fork", source: "---\ncontext: Fork\n---\nScan.\n" },
  {
    label: "a fork whose frontmatter does not parse",
    source: "---\ncontext: fork\nkey: 'one' two\n---\nScan.\n",
  },
]) {
  test(`D-RG6-07 says nothing of a fork for ${label}`, async (t) => {
    // arrange
    const command = await commandWithSource(t, source);

    // act
    const staged = await buildStagedCommand(command, context);

    // assert
    assert.strictEqual(Object.hasOwn(staged, "forks"), false);
  });
}

test("T-03-01 refuses a rebuilt frontmatter that Pi cannot read back", async (t) => {
  // arrange
  const command = await commandWithSource(t, `---\n? ${"k".repeat(1100)}\n: 1\n---\nBody.\n`);

  // act & assert
  await assert.rejects(
    () => buildStagedCommand(command, context),
    (error: unknown) => {
      assert.ok(error instanceof BridgeStagingError);
      assert.deepStrictEqual(
        { message: error.message, cause: error.cause },
        {
          message:
            'command "acme:deploy" was staged with frontmatter or a body that Pi reads differently',
          cause: undefined,
        },
      );
      return true;
    },
  );
});
