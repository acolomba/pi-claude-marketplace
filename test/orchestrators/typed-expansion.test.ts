import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { createPluginNamesCache } from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import {
  createTypedExpansionResolver,
  createTypedRefusalResolver,
} from "../../extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import type { TypedExpansion } from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import type {
  PluginNames,
  PluginNamesCache,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type { TypedRefusal } from "../../extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Command = ReturnType<ExtensionAPI["getCommands"]>[number];
type Scope = Command["sourceInfo"]["scope"];

const CWD = "/work";

function command(name: string, source: Command["source"], scope: Scope = "user"): Command {
  return {
    name,
    source,
    sourceInfo: { path: `/files/${name}.md`, source: "local", scope, origin: "top-level" },
  };
}

const BRIDGED_COMMANDS: readonly Command[] = [
  command("demo:cmd", "prompt", "temporary"),
  command("skill:demo-status", "skill", "temporary"),
  command("skill:demo-legacy", "skill", "temporary"),
];

const NO_MENU = { description: undefined, argumentHint: undefined };

const NAMES: PluginNames = {
  aliases: new Map([
    ["demo:status", { kind: "skill", generatedName: "demo-status", menu: NO_MENU }],
    ["demo:legacy", { kind: "skill", generatedName: "demo-legacy", menu: NO_MENU }],
    ["demo:fancy", { kind: "command", name: "demo:cmd", menu: NO_MENU }],
  ]),
  skills: new Map([["demo-status", { name: "demo:status", prefix: "demo" }]]),
  commands: new Set(["demo:cmd"]),
  commandClaudeNames: new Map(),
  notUserInvocable: new Set(),
  incomplete: false,
};

/** Pi, answering `getCommands()` once with `commands`. */
function piWith(commands: readonly Command[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn([...commands])
    .times(1);
  return pi;
}

/** A context whose directory and project trust the table lookup reads `reads` times. */
function contextReading(reads = 1): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn(CWD)
    .times(reads);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(reads);
  return ctx;
}

/** A cache over a stub load that gives `names` for the context's directory once trusted. */
function cacheOf(pi: ExtensionAPI, names: PluginNames = NAMES): PluginNamesCache {
  return createPluginNamesCache(pi, (_pi, cwd, projectTrusted) => {
    assert.deepStrictEqual({ cwd, projectTrusted }, { cwd: CWD, projectTrusted: true });
    return Promise.resolve(names);
  });
}

/** A cache whose table must not be read. */
const UNREAD_CACHE: PluginNamesCache = {
  get: () => {
    throw new Error("this line must not read the plugin names");
  },
  clear: () => {
    throw new Error("the resolver must not clear the cache");
  },
};

for (const { title, text, commands, expected } of [
  {
    title: "a bridged command typed by its Pi name",
    text: "/demo:cmd first second",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo:cmd", commandArgs: "first second", commandSource: "plugin" },
  },
  {
    title: "a bridged skill typed as /skill:<generated name>",
    text: "/skill:demo-status a",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo:status", commandArgs: "a", commandSource: "plugin" },
  },
  {
    title: "a bridged skill typed by its alias",
    text: "/demo:status a",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo:status", commandArgs: "a", commandSource: "plugin" },
  },
  {
    title: "an alias of a bridged command",
    text: "/demo:fancy a",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo:cmd", commandArgs: "a", commandSource: "plugin" },
  },
  {
    title: "a bridged skill with no Claude-form name",
    text: "/demo:legacy a",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo-legacy", commandArgs: "a", commandSource: "plugin" },
  },
  {
    title: "the user's own template of Pi's user scope",
    text: "/notes x",
    commands: [command("notes", "prompt", "user")],
    expected: { commandName: "notes", commandArgs: "x", commandSource: "userSettings" },
  },
  {
    title: "the user's own template of Pi's project scope",
    text: "/notes x",
    commands: [command("notes", "prompt", "project")],
    expected: { commandName: "notes", commandArgs: "x", commandSource: "projectSettings" },
  },
  {
    title: "a temporary template",
    text: "/notes x",
    commands: [command("notes", "prompt", "temporary")],
    expected: { commandName: "notes", commandArgs: "x" },
  },
  {
    title: "the user's own skill",
    text: "/skill:mine",
    commands: [command("skill:mine", "skill", "project")],
    expected: { commandName: "mine", commandArgs: "", commandSource: "projectSettings" },
  },
  {
    title: "a line with no arguments",
    text: "/demo:cmd",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo:cmd", commandArgs: "", commandSource: "plugin" },
  },
  {
    title: "arguments with spaces around them",
    text: "/demo:cmd   first second  ",
    commands: BRIDGED_COMMANDS,
    expected: { commandName: "demo:cmd", commandArgs: "first second", commandSource: "plugin" },
  },
  {
    title: "a /name that nothing lists and no alias resolves",
    text: "/missing a",
    commands: BRIDGED_COMMANDS,
    expected: undefined,
  },
  {
    title: "a /skill:name that Pi does not list",
    text: "/skill:missing a",
    commands: BRIDGED_COMMANDS,
    expected: undefined,
  },
  {
    title: "a token that differs from a listed name in case only",
    text: "/DEMO:CMD a",
    commands: BRIDGED_COMMANDS,
    expected: undefined,
  },
] satisfies {
  title: string;
  text: string;
  commands: readonly Command[];
  expected: TypedExpansion | undefined;
}[]) {
  test(`D-PG6-18 / D-PG6-19: resolves ${title}`, async () => {
    // arrange
    const pi = piWith(commands);
    const ctx = contextReading();
    const resolve = createTypedExpansionResolver(pi, cacheOf(pi));

    // act
    const resolved = await resolve(text, ctx);

    // assert
    assert.deepStrictEqual(resolved, expected);
    verify(pi);
    verify(ctx);
  });
}

for (const text of ["hello /demo:cmd", "/", " /demo:cmd", ""]) {
  test(`PG-HOOK-06: the line ${JSON.stringify(text)} names nothing and reads no table`, async () => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const resolve = createTypedExpansionResolver(pi, UNREAD_CACHE);

    // act
    const resolved = await resolve(text, ctx);

    // assert
    assert.equal(resolved, undefined);
    verify(pi);
    verify(ctx);
  });
}

test("SK-6: a token that a Pi command of another source has names nothing and reads no table", async () => {
  // arrange
  const pi = piWith([...BRIDGED_COMMANDS, command("demo:cmd", "extension")]);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const resolve = createTypedExpansionResolver(pi, UNREAD_CACHE);

  // act
  const resolved = await resolve("/demo:cmd a", ctx);

  // assert
  assert.equal(resolved, undefined);
  verify(pi);
  verify(ctx);
});

test("T-06-28: when the table cannot be loaded, a listed template and skill keep Pi's name and no source, and an alias names nothing", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn([...BRIDGED_COMMANDS])
    .times(3);
  const ctx = contextReading(3);
  const cache = createPluginNamesCache(pi, () => Promise.reject(new Error("state unreadable")));
  const resolve = createTypedExpansionResolver(pi, cache);

  // act
  const template = await resolve("/demo:cmd a", ctx);
  const skill = await resolve("/skill:demo-status a", ctx);
  const alias = await resolve("/demo:status a", ctx);

  // assert
  assert.deepStrictEqual(
    { template, skill, alias, diagnostics },
    {
      template: { commandName: "demo:cmd", commandArgs: "a" },
      skill: { commandName: "demo-status", commandArgs: "a" },
      alias: undefined,
      diagnostics: [
        "[skills] typed expansion without the plugin names: state unreadable",
        "[skills] typed expansion without the plugin names: state unreadable",
        "[skills] typed expansion without the plugin names: state unreadable",
      ],
    },
  );
  verify(pi);
  verify(ctx);
});

for (const { relation, agentDir, projectTrusted } of [
  { relation: "shared", agentDir: "/work/.pi", projectTrusted: false },
  { relation: "distinct", agentDir: "/agent", projectTrusted: true },
] as const) {
  test(`ISO-04: a trusted project whose scope roots are ${relation} asks the plugin names with the project ${projectTrusted ? "loaded" : "unloaded"}`, async (t) => {
    // arrange
    restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
    process.env.PI_CODING_AGENT_DIR = agentDir;
    const pi = piWith(BRIDGED_COMMANDS);
    const ctx = contextReading();
    const asked: boolean[] = [];
    const names = createPluginNamesCache(pi, (_pi, cwd, trusted) => {
      assert.strictEqual(cwd, CWD);
      asked.push(trusted);
      return Promise.resolve(NAMES);
    });
    const resolve = createTypedExpansionResolver(pi, names);

    // act
    const resolved = await resolve("/demo:status a", ctx);

    // assert
    assert.deepStrictEqual(resolved, {
      commandName: "demo:status",
      commandArgs: "a",
      commandSource: "plugin",
    });
    assert.deepStrictEqual(asked, [projectTrusted]);
    verify(pi);
    verify(ctx);
  });
}

test("D-PG6-18: creating the resolver calls nothing on Pi", () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });

  // act
  const resolve = createTypedExpansionResolver(pi, UNREAD_CACHE);

  // assert
  assert.equal(typeof resolve, "function");
  verify(pi);
});

const AGENT_DIR = "/agent";
const PROJECT_ROOT = `${CWD}/.pi`;

/** The staged `SKILL.md` of `generatedName` under the scope root `root`. */
function stagedSkillFile(root: string, generatedName: string): string {
  return `${root}/pi-claude-marketplace/resources/skills/${generatedName}/SKILL.md`;
}

/** The staged template of `name` under the scope root `root`. */
function stagedTemplateFile(root: string, name: string): string {
  return `${root}/pi-claude-marketplace/resources/prompts/${name}.md`;
}

/** A template or skill that Pi loaded from `file`. */
function loaded(name: string, source: "prompt" | "skill", file: string): Command {
  return {
    name,
    source,
    sourceInfo: { path: file, source: "local", scope: "temporary", origin: "top-level" },
  };
}

const NOT_USER_INVOCABLE = "---\nname: quiet\nuser-invocable: false\n---\n\nDo the quiet work.\n";
const USER_INVOCABLE = "---\nname: open\nuser-invocable: true\n---\n\nDo the open work.\n";

const REFUSED_COMMANDS: readonly Command[] = [
  loaded("demo:cmd", "prompt", stagedTemplateFile(AGENT_DIR, "demo:cmd")),
  loaded("demo:hidden", "prompt", stagedTemplateFile(AGENT_DIR, "demo:hidden")),
  loaded("skill:demo-status", "skill", stagedSkillFile(AGENT_DIR, "demo-status")),
  loaded("skill:demo-quiet", "skill", stagedSkillFile(PROJECT_ROOT, "demo-quiet")),
];

/** The staged files of `REFUSED_COMMANDS`, by path, as they are on disk now. */
const STAGED_FILES: ReadonlyMap<string, string> = new Map([
  [stagedTemplateFile(AGENT_DIR, "demo:cmd"), USER_INVOCABLE],
  [stagedTemplateFile(AGENT_DIR, "demo:hidden"), NOT_USER_INVOCABLE],
  [stagedSkillFile(AGENT_DIR, "demo-status"), USER_INVOCABLE],
  [stagedSkillFile(PROJECT_ROOT, "demo-quiet"), NOT_USER_INVOCABLE],
]);

/**
 * D-RG8-02: a table that knows the aliases and lists nothing as not
 * user-invocable, so every refusal below comes from a staged file.
 */
const REFUSING_NAMES: PluginNames = {
  ...NAMES,
  aliases: new Map([
    ...NAMES.aliases,
    ["demo:quiet", { kind: "skill", generatedName: "demo-quiet", menu: NO_MENU }],
    ["quiet", { kind: "skill", generatedName: "demo-quiet", menu: NO_MENU }],
    ["demo:hush", { kind: "command", name: "demo:hidden", menu: NO_MENU }],
    ["demo:gone", { kind: "skill", generatedName: "demo-gone", menu: NO_MENU }],
    ["demo:lost", { kind: "command", name: "demo:lost", menu: NO_MENU }],
  ]),
  commands: new Set(["demo:cmd", "demo:hidden"]),
  notUserInvocable: new Set(),
  incomplete: false,
};

/** The reads of a refusal: the user scope root `/agent` and `files` by path, each path recorded in `reads`. */
function stagedReads(
  files: ReadonlyMap<string, string>,
  reads: string[] = [],
): { getAgentDir: () => string; readFile: (file: string) => Promise<string> } {
  return {
    getAgentDir: () => AGENT_DIR,
    readFile: (file) => {
      reads.push(file);
      const content = files.get(file);
      return content === undefined
        ? Promise.reject(new Error(`no file ${file}`))
        : Promise.resolve(content);
    },
  };
}

/** A context whose directory the refusal reads `cwdReads` times and whose trust it reads once. */
function refusalContext(cwdReads: number): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn(CWD)
    .times(cwdReads);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  return ctx;
}

for (const { title, text, expected, cwdReads } of [
  {
    title: "a template typed with arguments, from its staged file, under its own name",
    text: "/demo:hidden x",
    expected: { typedName: "demo:hidden" },
    cwdReads: 2,
  },
  {
    title: "a project skill typed as /skill:<generated name> with arguments, from its staged file",
    text: "/skill:demo-quiet a b",
    expected: { typedName: "skill:demo-quiet" },
    cwdReads: 2,
  },
  {
    title: "a skill typed by its plugin-qualified alias, from its staged file, under the alias",
    text: "/demo:quiet",
    expected: { typedName: "demo:quiet" },
    cwdReads: 2,
  },
  {
    title: "a skill typed by its bare alias, from its staged file, under the alias",
    text: "/quiet",
    expected: { typedName: "quiet" },
    cwdReads: 2,
  },
  {
    title: "a command typed by its alias, from its staged file, under the alias",
    text: "/demo:hush",
    expected: { typedName: "demo:hush" },
    cwdReads: 2,
  },
  {
    title: "nothing for a staged template whose file lets the user type it",
    text: "/demo:cmd a",
    expected: undefined,
    cwdReads: 2,
  },
  {
    title: "nothing for a staged skill whose file lets the user type it",
    text: "/skill:demo-status",
    expected: undefined,
    cwdReads: 2,
  },
  {
    title: "nothing for an alias of a skill whose file lets the user type it",
    text: "/demo:status",
    expected: undefined,
    cwdReads: 2,
  },
  {
    title: "nothing for a /skill: name that Pi does not list",
    text: "/skill:demo-gone",
    expected: undefined,
    cwdReads: 1,
  },
  {
    title: "nothing for a skill alias whose target Pi does not list",
    text: "/demo:gone",
    expected: undefined,
    cwdReads: 1,
  },
  {
    title: "nothing for a command alias whose target Pi does not list",
    text: "/demo:lost",
    expected: undefined,
    cwdReads: 1,
  },
  {
    title: "nothing for a token that differs from a refused name in case only",
    text: "/DEMO:HIDDEN",
    expected: undefined,
    cwdReads: 1,
  },
] satisfies {
  title: string;
  text: string;
  expected: TypedRefusal | undefined;
  cwdReads: number;
}[]) {
  test(`D-RG8-02: the refusal resolver names ${title}`, async () => {
    // arrange
    const pi = piWith(REFUSED_COMMANDS);
    const ctx = refusalContext(cwdReads);
    const resolve = createTypedRefusalResolver(
      pi,
      cacheOf(pi, REFUSING_NAMES),
      stagedReads(STAGED_FILES),
    );

    // act
    const refusal = await resolve(text, ctx);

    // assert
    assert.deepStrictEqual(refusal, expected);
    verify(pi);
    verify(ctx);
  });
}

test("D-RG8-02: a staged file rewritten after the table was built is judged by what it says now", async () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn([...REFUSED_COMMANDS])
    .times(2);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn(CWD)
    .times(4);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(2);
  const staleTable: PluginNames = {
    ...REFUSING_NAMES,
    notUserInvocable: new Set(["skill:demo-status"]),
  };
  const rewritten = new Map([
    [stagedSkillFile(AGENT_DIR, "demo-status"), NOT_USER_INVOCABLE],
    [stagedSkillFile(PROJECT_ROOT, "demo-quiet"), USER_INVOCABLE],
  ]);
  const resolve = createTypedRefusalResolver(pi, cacheOf(pi, staleTable), stagedReads(rewritten));

  // act
  const nowRefused = await resolve("/skill:demo-status", ctx);
  const nowAllowed = await resolve("/skill:demo-quiet", ctx);

  // assert
  assert.deepStrictEqual(
    { nowRefused, nowAllowed },
    { nowRefused: { typedName: "skill:demo-status" }, nowAllowed: undefined },
  );
  verify(pi);
  verify(ctx);
});

test("D-RG8-02: a listed staged skill that the table does not hold is refused from its file", async () => {
  // arrange
  const pi = piWith([
    ...REFUSED_COMMANDS,
    loaded("skill:demo-new", "skill", stagedSkillFile(AGENT_DIR, "demo-new")),
  ]);
  const ctx = refusalContext(2);
  const files = new Map([[stagedSkillFile(AGENT_DIR, "demo-new"), NOT_USER_INVOCABLE]]);
  const resolve = createTypedRefusalResolver(pi, cacheOf(pi, NAMES), stagedReads(files));

  // act
  const refusal = await resolve("/skill:demo-new", ctx);

  // assert
  assert.deepStrictEqual(refusal, { typedName: "skill:demo-new" });
  verify(pi);
  verify(ctx);
});

test("D-RG8-02: when the table cannot be loaded, a /skill: and a template token are refused from their files and an alias names nothing", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn([...REFUSED_COMMANDS])
    .times(3);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn(CWD)
    .times(5);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(3);
  const reads: string[] = [];
  const cache = createPluginNamesCache(pi, () => Promise.reject(new Error("state unreadable")));
  const resolve = createTypedRefusalResolver(pi, cache, stagedReads(STAGED_FILES, reads));

  // act
  const skill = await resolve("/skill:demo-quiet", ctx);
  const template = await resolve("/demo:hidden x", ctx);
  const alias = await resolve("/demo:quiet", ctx);

  // assert
  assert.deepStrictEqual(
    { skill, template, alias, reads, diagnostics },
    {
      skill: { typedName: "skill:demo-quiet" },
      template: { typedName: "demo:hidden" },
      alias: undefined,
      reads: [
        stagedSkillFile(PROJECT_ROOT, "demo-quiet"),
        stagedTemplateFile(AGENT_DIR, "demo:hidden"),
      ],
      diagnostics: [
        "[skills] typed refusal without the plugin names: state unreadable",
        "[skills] typed refusal without the plugin names: state unreadable",
        "[skills] typed refusal without the plugin names: state unreadable",
      ],
    },
  );
  verify(pi);
  verify(ctx);
});

for (const { title, file } of [
  {
    title: "the user's own skill outside the staged directory",
    file: "/agent/skills/quiet/SKILL.md",
  },
  {
    title: "a skill whose path only shares a string prefix with the staged directory",
    file: "/agent/pi-claude-marketplace/resources/skills-old/demo-quiet/SKILL.md",
  },
]) {
  test(`D-RG8-02: ${title} is not refused, whatever its frontmatter says, and its file is not read`, async () => {
    // arrange
    const pi = piWith([loaded("skill:demo-quiet", "skill", file)]);
    const ctx = refusalContext(2);
    const reads: string[] = [];
    const resolve = createTypedRefusalResolver(
      pi,
      cacheOf(pi, NAMES),
      stagedReads(new Map([[file, NOT_USER_INVOCABLE]]), reads),
    );

    // act
    const refusal = await resolve("/skill:demo-quiet", ctx);

    // assert
    assert.deepStrictEqual({ refusal, reads }, { refusal: undefined, reads: [] });
    verify(pi);
    verify(ctx);
  });
}

test("D-RG8-02: a skill whose path from the staged directory is absolute, as on another Windows drive, is not refused and its file is not read", async (t) => {
  // arrange
  // Windows' path.relative from a root on one drive to a file on another returns the file itself.
  t.mock.method(path, "relative", (_from: string, to: string) => to);
  const file = "/work/.pi/skills/notes/SKILL.md";
  const pi = piWith([loaded("skill:notes", "skill", file)]);
  const ctx = refusalContext(2);
  const reads: string[] = [];
  const resolve = createTypedRefusalResolver(
    pi,
    cacheOf(pi, NAMES),
    stagedReads(new Map([[file, NOT_USER_INVOCABLE]]), reads),
  );

  // act
  const refusal = await resolve("/skill:notes", ctx);

  // assert
  assert.deepStrictEqual({ refusal, reads }, { refusal: undefined, reads: [] });
  verify(pi);
  verify(ctx);
});

test("D-RG8-02: a staged file that cannot be read refuses nothing and writes one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = piWith(REFUSED_COMMANDS);
  const ctx = refusalContext(2);
  const resolve = createTypedRefusalResolver(
    pi,
    cacheOf(pi, REFUSING_NAMES),
    stagedReads(new Map()),
  );

  // act
  const refusal = await resolve("/demo:hidden", ctx);

  // assert
  assert.deepStrictEqual(
    { refusal, diagnostics },
    {
      refusal: undefined,
      diagnostics: ["[skills] typed refusal cannot read demo:hidden.md: no file demo:hidden.md"],
    },
  );
  verify(pi);
  verify(ctx);
});

test("D-RG8-02: the refusal reads the staged file under Pi's agent directory from disk", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "typed-refusal-");
  const file = stagedSkillFile(agentDir, "demo-quiet");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, NOT_USER_INVOCABLE, "utf8");
  const pi = piWith([loaded("skill:demo-quiet", "skill", file)]);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(2);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  const resolve = createTypedRefusalResolver(
    pi,
    createPluginNamesCache(pi, () => Promise.resolve(NAMES)),
  );

  // act
  const refusal = await resolve("/skill:demo-quiet", ctx);

  // assert
  assert.deepStrictEqual(refusal, { typedName: "skill:demo-quiet" });
  verify(pi);
  verify(ctx);
});

for (const text of ["hello /demo:hidden", "/", " /demo:hidden", ""]) {
  test(`D-RG8-02: the line ${JSON.stringify(text)} refuses nothing and reads no table`, async () => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const resolve = createTypedRefusalResolver(pi, UNREAD_CACHE);

    // act
    const refusal = await resolve(text, ctx);

    // assert
    assert.equal(refusal, undefined);
    verify(pi);
    verify(ctx);
  });
}

test("D-RG8-02 / SK-6: a token that a Pi command of another source has refuses nothing and reads no table", async () => {
  // arrange
  const pi = piWith([...REFUSED_COMMANDS, command("demo:hidden", "extension")]);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const resolve = createTypedRefusalResolver(pi, UNREAD_CACHE);

  // act
  const refusal = await resolve("/demo:hidden x", ctx);

  // assert
  assert.equal(refusal, undefined);
  verify(pi);
  verify(ctx);
});

test("D-RG8-02: creating the refusal resolver calls nothing on Pi", () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });

  // act
  const resolve = createTypedRefusalResolver(pi, UNREAD_CACHE);

  // assert
  assert.equal(typeof resolve, "function");
  verify(pi);
});
