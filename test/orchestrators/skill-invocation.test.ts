import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createContentStartDependencies } from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import {
  fillSkillRead,
  invokeBridgedSkill,
  skillReadPath,
  stagedSkillFork,
  stagedSkillName,
  stagedSkillStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts";
import { parseFrontmatter } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import { ContentOptionsUnavailableError } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { ContentOptions } from "../../extensions/pi-claude-marketplace/domain/option-fill.ts";
import type { SavedPluginOptions } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { ContentStartDependencies } from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import type { ContentItem } from "../../extensions/pi-claude-marketplace/orchestrators/content-options.ts";
import type { MentionFileReader } from "../../extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts";
import type {
  SkillInvocationRequest,
  SkillReadRequest,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts";
import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type {
  PromptShellHost,
  PromptShellRequest,
  PromptShellResult,
} from "../../extensions/pi-claude-marketplace/platform/prompt-shell.ts";

type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

const AGENT_DIR = "/agent";
const CWD = "/work";
const PROJECT_SKILL_DIR = "/work/.pi/pi-claude-marketplace/resources/skills/demo-greet";
const PROJECT_SKILL = `${PROJECT_SKILL_DIR}/SKILL.md`;
const USER_SKILL_DIR = "/agent/pi-claude-marketplace/resources/skills/demo-greet";
const USER_SKILL = `${USER_SKILL_DIR}/SKILL.md`;
const RECORD =
  'pi-claude-marketplace: {"names":["demo:greet"],"pluginRoot":"/plugins/demo","pluginData":"/data/demo"}';

/** A staged skill whose body runs a command that a forged copy would run. */
const STATUS_SKILL = [
  "---",
  "name: demo-greet",
  "description: Greets.",
  "---",
  "",
  "Status: !`printf ran`",
].join("\n");

const host = {
  platform: "linux",
  env: { PATH: "/usr/bin" },
  isFile: () => false,
  signalGroup: () => {
    throw new Error("an invocation without a command must not signal a process");
  },
} satisfies PromptShellHost;

function skillCommand(name: string, file: string, baseDir?: string): PiCommand {
  return {
    name,
    source: "skill",
    sourceInfo: {
      path: file,
      source: "extension",
      scope: "temporary",
      origin: "top-level",
      ...(baseDir === undefined ? {} : { baseDir }),
    },
  };
}

function skillFile(body: string, frontmatter: readonly string[] = []): string {
  return ["---", "name: demo-greet", "description: Greets.", ...frontmatter, "---", "", body].join(
    "\n",
  );
}

/**
 * A mention reader over in-memory regular files that records each path that
 * `stat` and `read` are asked for in `asked`; a path it does not hold rejects.
 */
function recordingMentions(files: Readonly<Record<string, string>> = {}): {
  readonly asked: string[];
  readonly reader: MentionFileReader;
} {
  const asked: string[] = [];
  const bytesOf = (file: string): Uint8Array => new TextEncoder().encode(files[file] ?? "");
  return {
    asked,
    reader: {
      stat: (file) => {
        asked.push(`stat ${file}`);
        return files[file] === undefined
          ? Promise.reject(new Error(`no file ${file}`))
          : Promise.resolve({ isFile: true, size: bytesOf(file).length });
      },
      read: (file, maxBytes) => {
        asked.push(`read ${file}`);
        return Promise.resolve(bytesOf(file).subarray(0, maxBytes));
      },
      homeDir: () => "/home/ada",
    },
  };
}

/**
 * Reads only the named files; any other read fails the case, and a shell run
 * and a read of the option values fail it too. The mention reader holds no file unless a case passes one.
 */
function dependencies(
  files: Readonly<Record<string, string>>,
  mentions: MentionFileReader = recordingMentions().reader,
): ContentStartDependencies {
  return {
    getAgentDir: () => AGENT_DIR,
    readFile: (file) => {
      const content = files[file];
      return content === undefined
        ? Promise.reject(new Error(`unexpected read of ${file}`))
        : Promise.resolve(content);
    },
    host,
    runShell: () => Promise.reject(new Error("a body without a ! command must not run a shell")),
    mentions,
    optionsOf: () =>
      Promise.reject(new Error("a body that names no option must not read the options")),
    token: () => "0f0f",
  };
}

function request(overrides: Partial<SkillInvocationRequest> = {}): SkillInvocationRequest {
  return {
    commands: [skillCommand("skill:demo-greet", PROJECT_SKILL)],
    generatedName: "demo-greet",
    typed: "/skill:demo-greet",
    args: "Ada",
    cwd: CWD,
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "medium",
    reloadCommand: "/reload",
    ...overrides,
  };
}

function block(location: string, baseDir: string, body: string): string {
  return (
    `<skill name="demo-greet" location="${location}">\n` +
    `References are relative to ${baseDir}.\n\n${body}\n</skill>`
  );
}

/** The options of a plugin that declares `word` and `size`, with what the user saved. */
function optionsWith(saved: SavedPluginOptions): ContentOptions {
  return {
    plugin: "demo@catalog",
    options: resolveOptions(
      {
        word: { type: "string", title: "Word", description: "A word.", required: false },
        size: {
          type: "number",
          title: "Size",
          description: "A size.",
          min: 1,
          max: 5,
          required: false,
        },
        token: { type: "string", title: "Token", description: "A token.", sensitive: true },
      },
      saved,
    ),
  };
}

/** An option read that records each item it is asked for and answers with `values` as saved. */
function recordingOptions(values: Readonly<Record<string, unknown>>): {
  readonly asked: ContentItem[];
  readonly optionsOf: ContentStartDependencies["optionsOf"];
} {
  const asked: ContentItem[] = [];
  const options = optionsWith({ kind: "values", values: new Map(Object.entries(values)) });
  return {
    asked,
    optionsOf: (item) => {
      asked.push(item);
      return Promise.resolve(options);
    },
  };
}

describe("invokeBridgedSkill", () => {
  test("D-CF2-06: frames a project skill's body with the typed arguments in Pi's skill block", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Greet the person named in the arguments.\n") };

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(
        PROJECT_SKILL,
        PROJECT_SKILL_DIR,
        "Greet the person named in the arguments.\n\nARGUMENTS: Ada",
      ),
    });
  });

  for (const { effort, settings, filled } of [
    { effort: "High", settings: { effort: "high", limits: [] }, filled: "high" },
    { effort: "banana", settings: undefined, filled: "medium" },
  ] as const) {
    test(`FMRUN-01: a skill whose frontmatter effort is ${effort} runs with settings ${JSON.stringify(settings)} and fills the effort ${filled}`, async () => {
      // arrange
      const files = {
        [PROJECT_SKILL]: skillFile("Effort ${CLAUDE_EFFORT}.", [`effort: ${effort}`]),
      };

      // act
      const outcome = await invokeBridgedSkill(request({ args: "" }), dependencies(files));

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "ok",
        hooks: undefined,
        fork: undefined,
        settings,
        text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, `Effort ${filled}.`),
      });
    });
  }

  test("D-RG8-06: a typed skill with disable-model-invocation: true still runs with its settings and its fork", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.", [
        "disable-model-invocation: true",
        "effort: high",
        "context: fork",
        "background: false",
      ]),
    };

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: {
        frontmatter: { agent: undefined, waits: true },
        task: `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\nGreet Ada.`,
      },
      settings: { effort: "high", limits: [] },
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("FMRUN-04: a skill that forks carries its fork, whose task is the same filled body", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.", ["context: fork", "background: false"]),
    };

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      settings: undefined,
      fork: {
        frontmatter: { agent: undefined, waits: true },
        task: `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\nGreet Ada.`,
      },
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("D-RG10-01: a typed skill whose record holds hooks carries their start with its staged file", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.", [
        'hooks: {"PreToolUse": [{"hooks": [{"type": "command", "command": "/plugins/demo/pre"}]}]}',
        'pi-claude-marketplace: {"names":["demo:greet"],"pluginRoot":"/plugins/demo","pluginData":"/data/demo","hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"${CLAUDE_PLUGIN_ROOT}/pre"}]}]}}',
      ]),
    };

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: {
        skill: "demo-greet",
        file: PROJECT_SKILL,
        hooks: {
          PreToolUse: [{ hooks: [{ type: "command", command: "${CLAUDE_PLUGIN_ROOT}/pre" }] }],
        },
        declared: true,
      },
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("D-RG10-01: a typed skill whose frontmatter forks carries no hooks start, whatever hooks it holds", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.", [
        "context: fork",
        "background: false",
        'hooks: {"PreToolUse": [{"hooks": [{"type": "command", "command": "/plugins/demo/pre"}]}]}',
        'pi-claude-marketplace: {"names":["demo:greet"],"pluginRoot":"/plugins/demo","pluginData":"/data/demo","hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"${CLAUDE_PLUGIN_ROOT}/pre"}]}]}}',
      ]),
    };

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      settings: undefined,
      fork: {
        frontmatter: { agent: undefined, waits: true },
        task: `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\nGreet Ada.`,
      },
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("D-RG10-01: a typed skill with no hooks key and no record member carries no hooks start", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.", [RECORD]) };

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("D-CF2-06: frames a user skill under the agent directory", async () => {
    // arrange
    const files = { [USER_SKILL]: skillFile("Greet $ARGUMENTS.") };
    const commands = [skillCommand("skill:demo-greet", USER_SKILL)];

    // act
    const outcome = await invokeBridgedSkill(request({ commands }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(USER_SKILL, USER_SKILL_DIR, "Greet Ada."),
    });
  });

  test("T-02-17: aborts a project skill in an untrusted project without reading its file", async () => {
    // arrange
    const files = {};

    // act
    const outcome = await invokeBridgedSkill(
      request({ projectTrusted: false, typed: "/fancy" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message:
        "The skill /fancy belongs to the project /work, which Pi does not trust. " +
        "Trust the project folder, then run /reload to use it.",
    });
  });

  test("T-02-17: frames a user skill in an untrusted project", async () => {
    // arrange
    const files = { [USER_SKILL]: skillFile("Greet $ARGUMENTS.") };
    const commands = [skillCommand("skill:demo-greet", USER_SKILL)];

    // act
    const outcome = await invokeBridgedSkill(
      request({ commands, projectTrusted: false }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(USER_SKILL, USER_SKILL_DIR, "Greet Ada."),
    });
  });

  test("ISO-01: frames a skill of a shared store as the user's in an untrusted project", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.") };
    const shared = { ...dependencies(files), getAgentDir: () => "/work/.pi" };

    // act
    const outcome = await invokeBridgedSkill(request({ projectTrusted: false }), shared);

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
      settings: undefined,
      fork: undefined,
    });
  });

  test("D-CF2-06: frames the skill with the directory of its file, not the discovering extension's", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.") };
    const commands = [skillCommand("skill:demo-greet", PROJECT_SKILL, "/extensions/marketplace")];

    // act
    const outcome = await invokeBridgedSkill(request({ commands }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("D-CF2-06: passes no arguments as an empty text, so nothing is appended", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Greet everyone.") };

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet everyone."),
    });
  });

  test("D-CF2-06: frames an empty block for a body with no text", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("\n\n") };

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, ""),
    });
  });

  test("D-CF1-01: fills named arguments from the frontmatter arguments list", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Hello $name from $place.", ["arguments: [name, place]"]),
    };

    // act
    const outcome = await invokeBridgedSkill(
      request({ args: "Ada 'New York'" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Hello Ada from New York."),
    });
  });

  test("D-CF2-06: fills the session, effort, skill, project, and plugin variables of a project skill", async () => {
    // arrange
    const body = [
      "session ${CLAUDE_SESSION_ID}",
      "effort ${CLAUDE_EFFORT}",
      "skill ${CLAUDE_SKILL_DIR}",
      "project ${CLAUDE_PROJECT_DIR}",
      "root ${CLAUDE_PLUGIN_ROOT}",
      "data ${CLAUDE_PLUGIN_DATA}",
    ].join("\n");
    const files = { [PROJECT_SKILL]: skillFile(body, [RECORD]) };

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(
        PROJECT_SKILL,
        PROJECT_SKILL_DIR,
        [
          "session session-1",
          "effort medium",
          `skill ${PROJECT_SKILL_DIR}`,
          "project /work",
          "root /plugins/demo",
          "data /data/demo",
        ].join("\n"),
      ),
    });
  });

  test("D-PG10-16: fills the project directory of a user skill without a record and leaves its plugin variables literal", async () => {
    // arrange
    const body = "project ${CLAUDE_PROJECT_DIR} root ${CLAUDE_PLUGIN_ROOT} effort ${CLAUDE_EFFORT}";
    const files = { [USER_SKILL]: skillFile(body) };
    const commands = [skillCommand("skill:demo-greet", USER_SKILL)];

    // act
    const outcome = await invokeBridgedSkill(
      request({ commands, args: "", thinkingLevel: undefined }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(
        USER_SKILL,
        USER_SKILL_DIR,
        "project /work root ${CLAUDE_PLUGIN_ROOT} effort high",
      ),
    });
  });

  test("D-CF2-06: expands a variable that a typed argument names", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Echo: $ARGUMENTS") };

    // act
    const outcome = await invokeBridgedSkill(
      request({ args: "${CLAUDE_SESSION_ID} ${CLAUDE_EFFORT}", thinkingLevel: "off" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Echo: session-1 low"),
    });
  });

  for (const { title, commands } of [
    {
      title: "a user's own Pi skill outside the staged skills directories",
      commands: [skillCommand("skill:demo-greet", "/agent/skills/demo-greet/SKILL.md")],
    },
    {
      title: "a staged skill file of another generated name",
      commands: [
        skillCommand(
          "skill:demo-greet",
          "/work/.pi/pi-claude-marketplace/resources/skills/x/SKILL.md",
        ),
      ],
    },
    { title: "a name Pi does not report", commands: [] },
    {
      title: "a name only a prompt template reports",
      commands: [{ ...skillCommand("skill:demo-greet", PROJECT_SKILL), source: "prompt" as const }],
    },
  ]) {
    test(`D-CF1-03: leaves ${title} to Pi without reading a file`, async () => {
      // arrange
      const files = {};

      // act
      const outcome = await invokeBridgedSkill(request({ commands }), dependencies(files));

      // assert
      assert.deepStrictEqual(outcome, { kind: "not-bridged" });
    });
  }

  test("aborts with a /reload hint when the staged skill file cannot be read", async () => {
    // arrange
    const files = {};

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message:
        `Cannot read the skill /skill:demo-greet: unexpected read of ${PROJECT_SKILL}. ` +
        "Run /reload to load the installed skills again.",
    });
  });

  test("aborts with a /reload hint when the staged skill frontmatter does not parse", async () => {
    // arrange
    const content = "---\nname: [demo\n---\n\nStatus: !`printf ok`\n";
    const files = { [PROJECT_SKILL]: content };
    let parseFailure = "";
    try {
      parseFrontmatter(content);
    } catch (error) {
      parseFailure = error instanceof Error ? error.message : String(error);
    }

    // act
    const outcome = await invokeBridgedSkill(
      request({ typed: "/demo:greet" }),
      dependencies(files),
    );

    // assert
    assert.notStrictEqual(parseFailure, "");
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message: `Cannot read the skill /demo:greet: ${parseFailure}. Run /reload to load the installed skills again.`,
    });
  });

  for (const { reloadCommand, untrusted, unreadable } of [
    {
      reloadCommand: "/claude:plugin reload",
      untrusted: "Trust the project folder, then run /claude:plugin reload to use it.",
      unreadable: " Run /claude:plugin reload to load the installed skills again.",
    },
    { reloadCommand: undefined, untrusted: "Trust the project folder to use it.", unreadable: "" },
  ] as const) {
    test(`RELOADCMD-D1: an untrusted project skill names ${String(reloadCommand)} to reload`, async () => {
      // act
      const outcome = await invokeBridgedSkill(
        request({ projectTrusted: false, typed: "/fancy", reloadCommand }),
        dependencies({}),
      );

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "abort",
        message: `The skill /fancy belongs to the project /work, which Pi does not trust. ${untrusted}`,
      });
    });

    test(`RELOADCMD-D1: an unreadable skill names ${String(reloadCommand)} to reload`, async () => {
      // act
      const outcome = await invokeBridgedSkill(request({ reloadCommand }), dependencies({}));

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "abort",
        message: `Cannot read the skill /skill:demo-greet: unexpected read of ${PROJECT_SKILL}.${unreadable}`,
      });
    });
  }

  test("D-CF2-06: reads the staged skill file from disk with the production dependencies", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "skill-invocation-");
    const skillDir = path.join(
      cwd,
      ".pi",
      "pi-claude-marketplace",
      "resources",
      "skills",
      "demo-greet",
    );
    const file = path.join(skillDir, "SKILL.md");
    await mkdir(skillDir, { recursive: true });
    await writeFile(file, skillFile("Greet $0."), "utf8");
    const optionsOf = (): Promise<never> =>
      Promise.reject(new Error("a body that names no option must not read the options"));

    // act
    const outcome = await invokeBridgedSkill(
      request({ commands: [skillCommand("skill:demo-greet", file)], cwd }),
      createContentStartDependencies(optionsOf),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(file, skillDir, "Greet Ada."),
    });
  });

  /** A shell that records each request and answers with `result`. */
  function recordingShell(result: PromptShellResult): {
    readonly requests: PromptShellRequest[];
    readonly runShell: ContentStartDependencies["runShell"];
  } {
    const requests: PromptShellRequest[] = [];
    return {
      requests,
      runShell: (shellRequest) => {
        requests.push(shellRequest);
        return Promise.resolve(result);
      },
    };
  }

  test("a hook sees the canonical skill name and the chosen shell before a fork", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("!`echo $ARGUMENTS`", [
        RECORD,
        "shell: powershell",
        "context: fork",
      ]),
    };
    const checks: unknown[] = [];

    // act
    const outcome = await invokeBridgedSkill(request(), {
      ...dependencies(files),
      host: { ...host, platform: "win32", env: {} },
      preflight: (input) => {
        checks.push(input);
        return Promise.resolve({ kind: "stop", reason: "review first" });
      },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message: "Operation stopped by hook: review first",
    });
    assert.deepStrictEqual(checks, [
      {
        commandName: "demo:greet",
        toolName: "PowerShell",
        command: "echo Ada",
        displayCommand: "echo Ada",
        index: 1,
      },
    ]);
  });

  test("D-CF1-02: replaces a context command with its output, run by the chosen shell in the session directory", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Status: !`printf ok`", ["shell: bash"]) };
    const shell = recordingShell({
      kind: "exited",
      code: 0,
      stdout: "ok",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Status: ok"),
    });
    assert.deepStrictEqual(shell.requests, [
      { command: "printf ok", shell: "bash", cwd: CWD, env: { PATH: "/usr/bin" } },
    ]);
  });

  test("T-01-22: substitutes before injection, so an argument that starts with ! runs nothing", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Echo: $ARGUMENTS") };

    // act
    const outcome = await invokeBridgedSkill(
      request({ args: "!`printf pwned`" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Echo: \\! `printf pwned`"),
    });
  });

  test("T-01-24: aborts with Claude Code's message when a context command fails", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Check: !`exit 3`") };
    const shell = recordingShell({
      kind: "exited",
      code: 3,
      stdout: "partial",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message: 'Shell command failed for pattern "!`exit 3`": partial',
    });
  });

  test("T-01-24: aborts without running a command when the frontmatter asks for a missing Bash", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Check: !`exit 3`", ["shell: bash"]) };
    const windows = { ...host, platform: "win32", env: {} } satisfies PromptShellHost;

    // act
    const outcome = await invokeBridgedSkill(request({ typed: "/demo:greet", args: "" }), {
      ...dependencies(files),
      host: windows,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message:
        "Skill /demo:greet requires bash (`shell: bash` in frontmatter) but Git Bash was not " +
        "found. Install Git for Windows (https://git-scm.com/downloads/win), or change the " +
        "skill's frontmatter to `shell: powershell`.",
    });
  });

  test("T-01-24: aborts with Claude Code's message when the arguments pass the size limit", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Echo: $ARGUMENTS") };

    // act
    const outcome = await invokeBridgedSkill(
      request({ args: "a".repeat(4_000_001) }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message:
        "This skill, command or hook and the arguments filled into it add up to more than " +
        "4,000,000 characters. Use shorter arguments or fewer placeholders such as $ARGUMENTS.",
    });
  });

  for (const { scope, file, baseDir } of [
    { scope: "project", file: PROJECT_SKILL, baseDir: PROJECT_SKILL_DIR },
    { scope: "user", file: USER_SKILL, baseDir: USER_SKILL_DIR },
  ] as const) {
    test(`D-PO2-02: fills a saved value of the ${scope} scope's record into the text and its command, and adds nothing to the command's environment`, async () => {
      // arrange
      const files = {
        [file]: skillFile("Word: ${user_config.word}. !`print ${user_config.word}`"),
      };
      const shell = recordingShell({
        kind: "exited",
        code: 0,
        stdout: "printed",
        stderr: "",
        shell: "bash",
      });
      const saved = recordingOptions({ word: "$ARGUMENTS" });

      // act
      const outcome = await invokeBridgedSkill(
        request({ args: "", commands: [skillCommand("skill:demo-greet", file)] }),
        { ...dependencies(files), runShell: shell.runShell, optionsOf: saved.optionsOf },
      );

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "ok",
        hooks: undefined,
        fork: undefined,
        settings: undefined,
        text: block(file, baseDir, "Word: $ARGUMENTS. printed"),
      });
      assert.deepStrictEqual(shell.requests, [
        { command: "print $ARGUMENTS", shell: "bash", cwd: CWD, env: { PATH: "/usr/bin" } },
      ]);
      assert.deepStrictEqual(saved.asked, [
        { kind: "skills", name: "demo-greet", scope, cwd: CWD },
      ]);
    });
  }

  test("D-PO2-03: aborts with a message that names the option, and runs nothing, when a value cannot go into a command", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("!`print ${user_config.word}`") };
    const { optionsOf } = recordingOptions({ word: "a $(b)" });

    // act
    const outcome = await invokeBridgedSkill(request(), { ...dependencies(files), optionsOf });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "abort",
      message:
        `Plugin option "word" can't go into a shell command, because its value holds "$(", ` +
        "a backtick, or a line break.",
    });
  });

  test("lets a failure other than the cores' own propagate", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Status: !`printf ok`") };
    const failure = new Error("spawn failed");

    // act & assert
    await assert.rejects(
      () =>
        invokeBridgedSkill(request({ args: "" }), {
          ...dependencies(files),
          runShell: () => Promise.reject(failure),
        }),
      (error: unknown) => {
        assert.strictEqual(error, failure);
        return true;
      },
    );
  });

  test("D-LOC-01: runs the context command of a project skill in a project Pi trusts", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: STATUS_SKILL };
    const shell = recordingShell({
      kind: "exited",
      code: 0,
      stdout: "ran",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Status: ran"),
    });
  });

  test("PG-SKILL-01: puts the file a body mentions inside the skill block, before its closing line", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Review @/work/x.md for $0.") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await invokeBridgedSkill(request(), dependencies(files, mentions.reader));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text:
        `<skill name="demo-greet" location="${PROJECT_SKILL}">\n` +
        `References are relative to ${PROJECT_SKILL_DIR}.\n\n` +
        'Review @/work/x.md for Ada.\n\n<file name="/work/x.md">\nCheck.\n</file>\n</skill>',
    });
    assert.deepStrictEqual(mentions.asked, ["stat /work/x.md", "read /work/x.md"]);
  });

  test("returns only the pictures that this skill mentions", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Compare @logo.png with $0") };
    // A NUL byte marks the file as binary.
    const mentions = recordingMentions({ "/work/logo.png": "\0", "/work/photo.png": "\0" });
    const logo = { type: "image", data: "YQ==", mimeType: "image/png" } as const;
    const start = dependencies(files, { ...mentions.reader, image: () => Promise.resolve(logo) });

    // act
    const outcome = await invokeBridgedSkill(request({ args: "@photo.png" }), start);

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Compare @logo.png with @photo.png"),
      images: [logo],
    });
    assert.deepStrictEqual(mentions.asked, ["stat /work/logo.png", "read /work/logo.png"]);
  });

  test("D-PG11-02: reads only the literal placeholder of a mention that an argument fills", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("@$ARGUMENTS") };
    const mentions = recordingMentions({ "/work/secret.md": "Secret." });

    // act
    const outcome = await invokeBridgedSkill(
      request({ args: "/work/secret.md" }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "@/work/secret.md"),
    });
    assert.deepStrictEqual(mentions.asked, ["stat /work/$ARGUMENTS"]);
  });

  test("PG-SKILL-01: reads a skill-directory mention in the skill's own folder", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Follow @${CLAUDE_SKILL_DIR}/role.md") };
    const role = `${PROJECT_SKILL_DIR}/role.md`;
    const mentions = recordingMentions({ [role]: "Edit." });

    // act
    const outcome = await invokeBridgedSkill(
      request({ args: "" }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(
        PROJECT_SKILL,
        PROJECT_SKILL_DIR,
        `Follow @${role}\n\n<file name="${role}">\nEdit.\n</file>`,
      ),
    });
    assert.deepStrictEqual(mentions.asked, [`stat ${role}`, `read ${role}`]);
  });

  test("PG-SKILL-01: reads a mentioned file after the context command ran", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Status: !`printf ok` @/work/x.md") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), {
      ...dependencies(files, mentions.reader),
      runShell: () => {
        mentions.asked.push("shell");
        return Promise.resolve({
          kind: "exited",
          code: 0,
          stdout: "ok",
          stderr: "",
          shell: "bash",
        });
      },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      fork: undefined,
      settings: undefined,
      text: block(
        PROJECT_SKILL,
        PROJECT_SKILL_DIR,
        'Status: ok @/work/x.md\n\n<file name="/work/x.md">\nCheck.\n</file>',
      ),
    });
    assert.deepStrictEqual(mentions.asked, ["shell", "stat /work/x.md", "read /work/x.md"]);
  });

  test("T-02-17: reads no mentioned file of a project skill in a project Pi does not trust", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Review @/work/x.md") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await invokeBridgedSkill(
      request({ projectTrusted: false }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.strictEqual(outcome.kind, "abort");
    assert.deepStrictEqual(mentions.asked, []);
  });

  test("T-01-24: reads no mentioned file when the frontmatter asks for a missing Bash", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Review @/work/x.md", ["shell: bash"]) };
    const mentions = recordingMentions({ "/work/x.md": "Check." });
    const windows = { ...host, platform: "win32", env: {} } satisfies PromptShellHost;

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), {
      ...dependencies(files, mentions.reader),
      host: windows,
    });

    // assert
    assert.strictEqual(outcome.kind, "abort");
    assert.deepStrictEqual(mentions.asked, []);
  });

  test("T-01-24: reads no mentioned file when a context command fails", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Check: !`exit 3` @/work/x.md") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });
    const shell = recordingShell({
      kind: "exited",
      code: 3,
      stdout: "",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeBridgedSkill(request({ args: "" }), {
      ...dependencies(files, mentions.reader),
      runShell: shell.runShell,
    });

    // assert
    assert.strictEqual(outcome.kind, "abort");
    assert.deepStrictEqual(mentions.asked, []);
  });
});

function readRequest(overrides: Partial<SkillReadRequest> = {}): SkillReadRequest {
  return {
    commands: [skillCommand("skill:demo-greet", PROJECT_SKILL)],
    file: PROJECT_SKILL,
    text: "",
    offset: undefined,
    limit: undefined,
    cwd: CWD,
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "medium",
    ...overrides,
  };
}

/** A staged skill whose body names every variable, argument form, and a context command. */
const VARIABLES_SKILL = skillFile(
  [
    "Session ${CLAUDE_SESSION_ID} at ${CLAUDE_EFFORT} in ${CLAUDE_SKILL_DIR} for ${CLAUDE_PROJECT_DIR}.",
    "Args [$ARGUMENTS] [$who] [$0] [$ARGUMENTS[0]].",
    "Root ${CLAUDE_PLUGIN_ROOT}, data ${CLAUDE_PLUGIN_DATA}.",
    "Status: !`printf ran`",
  ].join("\n"),
  ["arguments: [who]", RECORD],
);

const VARIABLES_FRONTMATTER = [
  "---",
  "name: demo-greet",
  "description: Greets.",
  "arguments: [who]",
  RECORD,
  "---",
  "",
];

describe("fillSkillRead", () => {
  test("D-PG11-07: asks the mention reader for nothing for a body that mentions a file", async () => {
    // arrange
    const content = skillFile("Review @/work/x.md and @logo.png");
    const files = { [PROJECT_SKILL]: content };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const fill = await fillSkillRead(
      readRequest({ text: content }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.deepStrictEqual(fill, { kind: "text", text: content });
    assert.deepStrictEqual(mentions.asked, []);
  });

  test("D-CF1-03: fills a whole project skill read as a typed invocation with no arguments, running no command", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: VARIABLES_SKILL };

    // act
    const fill = await fillSkillRead(readRequest({ text: VARIABLES_SKILL }), dependencies(files));

    // assert
    assert.deepStrictEqual(fill, {
      kind: "text",
      text: [
        ...VARIABLES_FRONTMATTER,
        `Session session-1 at medium in ${PROJECT_SKILL_DIR} for /work.`,
        "Args [] [] [$0] [$ARGUMENTS[0]].",
        "Root /plugins/demo, data /data/demo.",
        "Status: !`printf ran`",
      ].join("\n"),
    });
  });

  for (const { value, filled } of [
    { value: "true", filled: false },
    { value: '"true"', filled: false },
    { value: "Yes", filled: false },
    { value: "off", filled: true },
  ]) {
    test(`D-RG8-06: a read of a skill whose disable-model-invocation is ${value} is ${filled ? "filled" : "kept as the plain file"}`, async () => {
      // arrange
      const content = skillFile("Session ${CLAUDE_SESSION_ID}.", [
        `disable-model-invocation: ${value}`,
      ]);
      const files = { [PROJECT_SKILL]: content };

      // act
      const fill = await fillSkillRead(readRequest({ text: content }), dependencies(files));

      // assert
      assert.deepStrictEqual(
        fill,
        filled
          ? { kind: "text", text: content.replace("${CLAUDE_SESSION_ID}", "session-1") }
          : undefined,
      );
    });
  }

  test("FMRUN-01: fills the effort of the skill's own frontmatter in a read", async () => {
    // arrange
    const content = skillFile("Effort ${CLAUDE_EFFORT}.", ["effort: low"]);
    const files = { [PROJECT_SKILL]: content };

    // act
    const fill = await fillSkillRead(readRequest({ text: content }), dependencies(files));

    // assert
    assert.deepStrictEqual(fill, {
      kind: "text",
      text: content.replace("${CLAUDE_EFFORT}", "low"),
    });
  });

  test("D-PG10-16: fills the project directory of a user skill the model reads in a project pi does not trust", async () => {
    // arrange
    const files = { [USER_SKILL]: VARIABLES_SKILL };

    // act
    const fill = await fillSkillRead(
      readRequest({
        commands: [skillCommand("skill:demo-greet", USER_SKILL)],
        file: USER_SKILL,
        text: VARIABLES_SKILL,
        projectTrusted: false,
        thinkingLevel: undefined,
      }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(fill, {
      kind: "text",
      text: [
        ...VARIABLES_FRONTMATTER,
        `Session session-1 at high in ${USER_SKILL_DIR} for /work.`,
        "Args [] [] [$0] [$ARGUMENTS[0]].",
        "Root /plugins/demo, data /data/demo.",
        "Status: !`printf ran`",
      ].join("\n"),
    });
  });

  for (const { part, offset, limit, read, filled } of [
    {
      part: "from inside its frontmatter",
      offset: 4,
      limit: 5,
      read: [
        "arguments: [who]",
        RECORD,
        "---",
        "",
        "Session ${CLAUDE_SESSION_ID} at ${CLAUDE_EFFORT} in ${CLAUDE_SKILL_DIR} for ${CLAUDE_PROJECT_DIR}.",
        "",
        "[3 more lines in file. Use offset=9 to continue.]",
      ].join("\n"),
      filled: [
        "arguments: [who]",
        RECORD,
        "---",
        "",
        `Session session-1 at medium in ${PROJECT_SKILL_DIR} for /work.`,
        "",
        "[3 more lines in file. Use offset=9 to continue.]",
      ].join("\n"),
    },
    {
      part: "from inside its body",
      offset: 9,
      limit: 1,
      read: "Args [$ARGUMENTS] [$who] [$0] [$ARGUMENTS[0]].\n\n[2 more lines in file. Use offset=10 to continue.]",
      filled:
        "Args [] [] [$0] [$ARGUMENTS[0]].\n\n[2 more lines in file. Use offset=10 to continue.]",
    },
    {
      part: "inside its body and runs to its end",
      offset: 10,
      limit: undefined,
      read: "Root ${CLAUDE_PLUGIN_ROOT}, data ${CLAUDE_PLUGIN_DATA}.\nStatus: !`printf ran`",
      filled: "Root /plugins/demo, data /data/demo.\nStatus: !`printf ran`",
    },
    {
      part: "at a negative offset",
      offset: -3,
      limit: undefined,
      read: VARIABLES_SKILL,
      filled: [
        ...VARIABLES_FRONTMATTER,
        `Session session-1 at medium in ${PROJECT_SKILL_DIR} for /work.`,
        "Args [] [] [$0] [$ARGUMENTS[0]].",
        "Root /plugins/demo, data /data/demo.",
        "Status: !`printf ran`",
      ].join("\n"),
    },
    {
      part: "at offset 0",
      offset: 0,
      limit: undefined,
      read: VARIABLES_SKILL,
      filled: [
        ...VARIABLES_FRONTMATTER,
        `Session session-1 at medium in ${PROJECT_SKILL_DIR} for /work.`,
        "Args [] [] [$0] [$ARGUMENTS[0]].",
        "Root /plugins/demo, data /data/demo.",
        "Status: !`printf ran`",
      ].join("\n"),
    },
  ]) {
    test(`D-CF1-03: fills only the body lines of a read that starts ${part}`, async () => {
      // arrange
      const files = { [PROJECT_SKILL]: VARIABLES_SKILL };

      // act
      const fill = await fillSkillRead(
        readRequest({ text: read, offset, limit }),
        dependencies(files),
      );

      // assert
      assert.deepStrictEqual(fill, { kind: "text", text: filled });
    });
  }

  test("D-CF1-03: fills a whole read that Pi's read tool cut at 2000 lines, keeping its notice", async () => {
    // arrange
    const content = ["Greet $ARGUMENTS.", ...Array.from({ length: 2001 }, () => "line")].join("\n");
    const kept = Array.from({ length: 1999 }, () => "line");
    const notice = "[Showing lines 1-2000 of 2002. Use offset=2001 to continue.]";
    const files = { [USER_SKILL]: content };

    // act
    const fill = await fillSkillRead(
      readRequest({
        commands: [skillCommand("skill:demo-greet", USER_SKILL)],
        file: USER_SKILL,
        text: ["Greet $ARGUMENTS.", ...kept, "", notice].join("\n"),
      }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(fill, {
      kind: "text",
      text: ["Greet .", ...kept, "", notice].join("\n"),
    });
  });

  for (const { form, content, filled } of [
    { form: "no frontmatter", content: "Greet $ARGUMENTS.", filled: "Greet ." },
    {
      form: "a frontmatter with no closing fence",
      content: "---\nname: demo-greet\nGreet $ARGUMENTS.",
      filled: "---\nname: demo-greet\nGreet .",
    },
  ]) {
    test(`D-CF1-03: fills every line of a skill file with ${form}`, async () => {
      // arrange
      const files = { [USER_SKILL]: content };

      // act
      const fill = await fillSkillRead(
        readRequest({
          commands: [skillCommand("skill:demo-greet", USER_SKILL)],
          file: USER_SKILL,
          text: content,
        }),
        dependencies(files),
      );

      // assert
      assert.deepStrictEqual(fill, { kind: "text", text: filled });
    });
  }

  for (const { title, overrides, files } of [
    {
      title: "a read of its frontmatter lines alone",
      overrides: {
        text: "---\nname: demo-greet\n\n[9 more lines in file. Use offset=3 to continue.]",
        offset: 1,
        limit: 2,
      },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a whole read whose text a hook replaced",
      overrides: { text: "Hook: ${CLAUDE_EFFORT} [$ARGUMENTS]" },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a hook text that starts with the staged text and adds a line",
      overrides: { text: `${VARIABLES_SKILL}\nHook: \${CLAUDE_EFFORT} [$ARGUMENTS]` },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a partial read whose hook text drops the continuation notice",
      overrides: { text: "Args [$ARGUMENTS] [$who] [$0] [$ARGUMENTS[0]].", offset: 9, limit: 1 },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a read text that matches the staged file at another offset",
      overrides: {
        text: "Root ${CLAUDE_PLUGIN_ROOT}, data ${CLAUDE_PLUGIN_DATA}.\n\n[1 more lines in file. Use offset=11 to continue.]",
        offset: 9,
        limit: 1,
      },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a read whose offset is past the end of the staged file",
      overrides: { text: "Args [$ARGUMENTS].", offset: 50 },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a file that is not a SKILL.md",
      overrides: { file: `${PROJECT_SKILL_DIR}/notes.md`, text: "Args [$ARGUMENTS]." },
      files: {},
    },
    {
      title: "a SKILL.md that Pi did not load as a skill",
      overrides: { commands: [], text: "Args [$ARGUMENTS]." },
      files: {},
    },
    {
      title: "a SKILL.md under the other scope root of a loaded skill",
      overrides: { file: USER_SKILL, text: "Args [$ARGUMENTS]." },
      files: {},
    },
    {
      title: "a project skill in a project Pi does not trust",
      overrides: { projectTrusted: false, text: "Args [$ARGUMENTS]." },
      files: {},
    },
    {
      title: "a staged file that cannot be read",
      overrides: { text: "Args [$ARGUMENTS]." },
      files: {},
    },
    {
      title: "a staged file whose frontmatter does not parse",
      overrides: { text: "Args [$ARGUMENTS]." },
      files: { [PROJECT_SKILL]: "---\nname: [unclosed\n---\n\nArgs [$ARGUMENTS]." },
    },
    {
      title: "a fill past Claude Code's size limit",
      overrides: { text: "${CLAUDE_SESSION_ID} [$ARGUMENTS]", sessionId: "s".repeat(4_000_001) },
      files: { [PROJECT_SKILL]: "${CLAUDE_SESSION_ID} [$ARGUMENTS]" },
    },
  ]) {
    test(`D-CF1-03: keeps the read text for ${title}`, async () => {
      // arrange
      const resolved = dependencies(files);

      // act
      const fill = await fillSkillRead(readRequest(overrides), resolved);

      // assert
      assert.strictEqual(fill, undefined);
    });
  }

  for (const { title, overrides, files, expectedLog } of [
    {
      title: "a staged file that cannot be read",
      overrides: { text: "Args [$ARGUMENTS]." },
      files: {},
      expectedLog: new RegExp(
        String.raw`^\[skills\] a skill read fill could not read SKILL\.md: unexpected read of `,
      ),
    },
    {
      title: "a staged file whose frontmatter does not parse",
      overrides: { text: "Args [$ARGUMENTS]." },
      files: { [PROJECT_SKILL]: "---\nname: [unclosed\n---\n\nArgs [$ARGUMENTS]." },
      expectedLog: new RegExp(String.raw`^\[skills\] a skill read fill could not read SKILL\.md: `),
    },
    {
      title: "a fill past Claude Code's size limit",
      overrides: { text: "${CLAUDE_SESSION_ID} [$ARGUMENTS]", sessionId: "s".repeat(4_000_001) },
      files: { [PROJECT_SKILL]: "${CLAUDE_SESSION_ID} [$ARGUMENTS]" },
      expectedLog: new RegExp(
        String.raw`^\[skills\] a skill read fill could not substitute SKILL\.md: `,
      ),
    },
  ]) {
    test(`logs the error when it keeps the read text for ${title}`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);

      // act
      await fillSkillRead(readRequest(overrides), dependencies(files));

      // assert
      assert.strictEqual(diagnostics.length, 1);
      assert.match(diagnostics[0] ?? "", expectedLog);
    });
  }

  test("D-PO2-02: fills a saved value letter for letter and the fixed text of a sensitive option, and reads the options of the skill once", async () => {
    // arrange
    const content = skillFile("Word: ${user_config.word}\nToken: ${user_config.token}", [
      "when_to_use: For ${user_config.word}.",
    ]);
    const files = { [PROJECT_SKILL]: content };
    const { asked, optionsOf } = recordingOptions({ word: "$ARGUMENTS $1 !`touch x`" });

    // act
    const fill = await fillSkillRead(readRequest({ text: content }), {
      ...dependencies(files),
      optionsOf,
    });

    // assert
    assert.deepStrictEqual(fill, {
      kind: "text",
      text: skillFile(
        "Word: $ARGUMENTS $1 !`touch x`\n" +
          "Token: [sensitive option 'token' not available in skill content]",
        ["when_to_use: For ${user_config.word}."],
      ),
    });
    assert.deepStrictEqual(asked, [
      { kind: "skills", name: "demo-greet", scope: "project", cwd: CWD },
    ]);
  });

  test("D-PO2-02: gives a part of a skill file the lines that a whole read gives", async () => {
    // arrange
    const content = skillFile("First ${user_config.word}.\nSecond ${user_config.word}.\nThird.");
    const files = { [PROJECT_SKILL]: content };
    const notice = "[1 more lines in file. Use offset=8 to continue.]";

    // act
    const fill = await fillSkillRead(
      readRequest({
        text: `First \${user_config.word}.\nSecond \${user_config.word}.\n\n${notice}`,
        offset: 6,
        limit: 2,
      }),
      { ...dependencies(files), optionsOf: recordingOptions({ word: "a $1" }).optionsOf },
    );

    // assert
    assert.deepStrictEqual(fill, {
      kind: "text",
      text: `First a $1.\nSecond a $1.\n\n${notice}`,
    });
  });

  const SIZED_SKILL = skillFile("Plain.\nSize ${user_config.size}.", ["effort: high"]);

  for (const { title, overrides } of [
    { title: "a whole read", overrides: { text: SIZED_SKILL } },
    {
      title: "a part that names no option",
      overrides: {
        text: "Plain.\n\n[1 more lines in file. Use offset=8 to continue.]",
        offset: 7,
        limit: 1,
      },
    },
    {
      title: "a part that holds frontmatter lines alone",
      overrides: {
        text: "---\nname: demo-greet\n\n[6 more lines in file. Use offset=3 to continue.]",
        limit: 2,
      },
    },
    { title: "a read whose text a hook replaced", overrides: { text: "Hook text." } },
  ]) {
    test(`D-PO2-07: refuses ${title} of a skill whose body names an option with a refused value`, async () => {
      // arrange
      const files = { [PROJECT_SKILL]: SIZED_SKILL };

      // act
      const fill = await fillSkillRead(readRequest(overrides), {
        ...dependencies(files),
        optionsOf: recordingOptions({ size: 9 }).optionsOf,
      });

      // assert
      assert.deepStrictEqual(fill, {
        kind: "refused",
        message:
          'Plugin option "size" has no usable value. size: It takes a number between 1 and 5. ' +
          "Run /claude:plugin configure demo@catalog KEY=VALUE to save a new value, and then run /reload.",
      });
    });
  }

  for (const { title, optionsOf, message } of [
    {
      title: "the saved values cannot be read",
      optionsOf: () => Promise.resolve(optionsWith({ kind: "unreadable", reason: "a reason" })),
      message:
        'Plugin option "size" has no usable value. a reason. ' +
        "Correct the user's claude-plugins.json, and then run /reload.",
    },
    {
      title: "the options of the record do not parse",
      optionsOf: () =>
        Promise.resolve({
          plugin: "demo@catalog",
          options: { ...optionsWith({ kind: "none" }).options, unreadable: true },
        }),
      message:
        'Plugin option "size" can\'t be read: the options in the install record of demo@catalog ' +
        "do not parse. Disable and enable the plugin to restore them.",
    },
    {
      title: "no record gives the options",
      optionsOf: () =>
        Promise.reject(new ContentOptionsUnavailableError("demo-greet", "a reason.")),
      message: 'Can\'t read the plugin options that "demo-greet" names: a reason.',
    },
  ] satisfies {
    title: string;
    optionsOf: ContentStartDependencies["optionsOf"];
    message: string;
  }[]) {
    test(`D-PO2-07: refuses a read with the reason when ${title}`, async () => {
      // arrange
      const files = { [PROJECT_SKILL]: SIZED_SKILL };

      // act
      const fill = await fillSkillRead(readRequest({ text: SIZED_SKILL }), {
        ...dependencies(files),
        optionsOf,
      });

      // assert
      assert.deepStrictEqual(fill, { kind: "refused", message });
    });
  }

  test("D-PO2-06: refuses nothing for a refused option that only the frontmatter names, and reads no option", async () => {
    // arrange
    const content = skillFile("Plain.", ["when_to_use: For ${user_config.size}."]);
    const files = { [PROJECT_SKILL]: content };
    const { asked, optionsOf } = recordingOptions({ size: 9 });

    // act
    const fill = await fillSkillRead(readRequest({ text: content }), {
      ...dependencies(files),
      optionsOf,
    });

    // assert
    assert.deepStrictEqual(fill, { kind: "text", text: content });
    assert.deepStrictEqual(asked, []);
  });

  for (const { title, content, projectTrusted } of [
    {
      title: "a skill that the model may not start",
      content: skillFile("Size ${user_config.size}.", ["disable-model-invocation: true"]),
      projectTrusted: true,
    },
    {
      title: "a project skill in a project Pi does not trust",
      content: SIZED_SKILL,
      projectTrusted: false,
    },
  ]) {
    test(`D-PO2-07: keeps the read text of ${title}, and reads no option`, async () => {
      // arrange
      const { asked, optionsOf } = recordingOptions({ size: 9 });

      // act
      const fill = await fillSkillRead(readRequest({ text: content, projectTrusted }), {
        ...dependencies({ [PROJECT_SKILL]: content }),
        optionsOf,
      });

      // assert
      assert.strictEqual(fill, undefined);
      assert.deepStrictEqual(asked, []);
    });
  }

  test("D-CF1-03: keeps a hook's text as the hook wrote it when every option has a usable value", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Word: ${user_config.word}") };

    // act
    const fill = await fillSkillRead(readRequest({ text: "Hook: ${user_config.word}" }), {
      ...dependencies(files),
      optionsOf: recordingOptions({ word: "a" }).optionsOf,
    });

    // assert
    assert.strictEqual(fill, undefined);
  });

  test("lets a failure other than a start refusal propagate", async () => {
    // arrange
    const failure = new TypeError("a fault");

    // act & assert
    await assert.rejects(
      () =>
        fillSkillRead(readRequest({ text: SIZED_SKILL }), {
          ...dependencies({ [PROJECT_SKILL]: SIZED_SKILL }),
          optionsOf: () => Promise.reject(failure),
        }),
      (error: unknown) => {
        assert.strictEqual(error, failure);
        return true;
      },
    );
  });
});

/** A staged skill that forks and waits, whose body names variables, arguments, and a command. */
const FORK_SKILL = skillFile(
  [
    "Session ${CLAUDE_SESSION_ID} in ${CLAUDE_SKILL_DIR}.",
    "Args [$ARGUMENTS].",
    "Status: !`printf ran`",
  ].join("\n"),
  ["context: fork", "background: false", "disallowed-tools: Write"],
);

const FORK_BODY = [
  `Session session-1 in ${PROJECT_SKILL_DIR}.`,
  "Args [].",
  "Status: !`printf ran`",
].join("\n");

describe("stagedSkillFork", () => {
  for (const offset of [undefined, 1]) {
    test(`D-RG6-01: a whole read at offset ${String(offset)} of a skill that forks starts its fork with the skill's settings`, async () => {
      // arrange
      const files = { [PROJECT_SKILL]: FORK_SKILL };

      // act
      const read = await stagedSkillFork(
        readRequest({ text: FORK_SKILL, offset }),
        dependencies(files),
      );

      // assert
      assert.deepStrictEqual(read, {
        name: "demo-greet",
        fork: {
          frontmatter: { agent: undefined, waits: true },
          task: `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\n${FORK_BODY}`,
        },
        settings: { effort: undefined, limits: ["Write"] },
      });
    });
  }

  test("D-RG8-06: a whole read of a skill that forks with disable-model-invocation: true starts no fork", async () => {
    // arrange
    const content = FORK_SKILL.replace(
      "context: fork",
      "context: fork\ndisable-model-invocation: true",
    );
    const files = { [PROJECT_SKILL]: content };

    // act
    const read = await stagedSkillFork(readRequest({ text: content }), dependencies(files));

    // assert
    assert.equal(read, undefined);
  });

  test("D-CF1-03: the fork's task holds the body that the read fill gives, with no command run", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: FORK_SKILL };

    // act
    const read = await stagedSkillFork(readRequest({ text: FORK_SKILL }), dependencies(files));
    const filled = await fillSkillRead(readRequest({ text: FORK_SKILL }), dependencies(files));

    // assert
    assert.deepStrictEqual(
      [read?.fork.task, filled],
      [
        `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\n${FORK_BODY}`,
        {
          kind: "text",
          text: [
            "---",
            "name: demo-greet",
            "description: Greets.",
            "context: fork",
            "background: false",
            "disallowed-tools: Write",
            "---",
            "",
            FORK_BODY,
          ].join("\n"),
        },
      ],
    );
  });

  test("D-PO2-02: the fork's task holds a saved value letter for letter", async () => {
    // arrange
    const content = FORK_SKILL.replace("Args [$ARGUMENTS].", "Word: ${user_config.word}");

    // act
    const read = await stagedSkillFork(readRequest({ text: content }), {
      ...dependencies({ [PROJECT_SKILL]: content }),
      optionsOf: recordingOptions({ word: "$ARGUMENTS !`touch x`" }).optionsOf,
    });

    // assert
    assert.strictEqual(
      read?.fork.task,
      `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\n` +
        `Session session-1 in ${PROJECT_SKILL_DIR}.\n` +
        "Word: $ARGUMENTS !`touch x`\nStatus: !`printf ran`",
    );
  });

  test("D-PO2-07: a whole read of a refused skill that forks starts no fork", async () => {
    // arrange
    const content = FORK_SKILL.replace("Args [$ARGUMENTS].", "Size: ${user_config.size}");

    // act
    const read = await stagedSkillFork(readRequest({ text: content }), {
      ...dependencies({ [PROJECT_SKILL]: content }),
      optionsOf: recordingOptions({ size: 9 }).optionsOf,
    });

    // assert
    assert.strictEqual(read, undefined);
  });

  test("D-RG6-01: a whole read that Pi's read tool cut leaves one debug line for a skill that forks", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const content = [...FORK_SKILL.split("\n"), ...Array.from({ length: 2000 }, () => "line")];
    const text = [
      ...content.slice(0, 2000),
      "",
      `[Showing lines 1-2000 of ${content.length}. Use offset=2001 to continue.]`,
    ].join("\n");

    // act
    const read = await stagedSkillFork(
      readRequest({ text }),
      dependencies({ [PROJECT_SKILL]: content.join("\n") }),
    );

    // assert
    assert.strictEqual(read, undefined);
    assert.deepStrictEqual(lines, [
      "[fork] skill demo-greet forks, but the read did not return its whole file, so it runs in the session",
    ]);
  });

  for (const { title, overrides, files } of [
    {
      title: "a read that starts at line 2",
      overrides: {
        text: "name: demo-greet\ndescription: Greets.\ncontext: fork\nbackground: false\ndisallowed-tools: Write\n---\n\nSession ${CLAUDE_SESSION_ID} in ${CLAUDE_SKILL_DIR}.\nArgs [$ARGUMENTS].\nStatus: !`printf ran`",
        offset: 2,
      },
      files: { [PROJECT_SKILL]: FORK_SKILL },
    },
    {
      title: "a read with a limit that covers the whole file",
      overrides: { text: FORK_SKILL, limit: 50 },
      files: { [PROJECT_SKILL]: FORK_SKILL },
    },
    {
      title: "a read whose text a hook replaced",
      overrides: { text: "Hook: [$ARGUMENTS]" },
      files: { [PROJECT_SKILL]: FORK_SKILL },
    },
    {
      title: "a whole read that Pi's read tool cut at 2000 lines",
      overrides: {
        text: [
          ...FORK_SKILL.split("\n"),
          ...Array.from({ length: 2000 - FORK_SKILL.split("\n").length }, () => "line"),
          "",
          "[Showing lines 1-2000 of 2001. Use offset=2001 to continue.]",
        ].join("\n"),
      },
      files: {
        [PROJECT_SKILL]: [
          ...FORK_SKILL.split("\n"),
          ...Array.from({ length: 2001 - FORK_SKILL.split("\n").length }, () => "line"),
        ].join("\n"),
      },
    },
    {
      title: "a skill that does not fork",
      overrides: { text: VARIABLES_SKILL },
      files: { [PROJECT_SKILL]: VARIABLES_SKILL },
    },
    {
      title: "a file that is not a SKILL.md",
      overrides: { file: `${PROJECT_SKILL_DIR}/notes.md`, text: FORK_SKILL },
      files: {
        [PROJECT_SKILL]: FORK_SKILL,
        [`${PROJECT_SKILL_DIR}/notes.md`]: FORK_SKILL,
      },
    },
    {
      title: "a project skill in a project Pi does not trust",
      overrides: { projectTrusted: false, text: FORK_SKILL },
      files: { [PROJECT_SKILL]: FORK_SKILL },
    },
  ]) {
    test(`D-RG6-01: ${title} starts no fork`, async () => {
      // act
      const read = await stagedSkillFork(readRequest(overrides), dependencies(files));

      // assert
      assert.strictEqual(read, undefined);
    });
  }
});

/** A staged skill whose frontmatter sets an effort and a tool limit. */
const LIMITED_SKILL = skillFile("Guard.", ["effort: High", "disallowed-tools: Write, Bash"]);

/** The frontmatter lines of a skill that declares a hook its staged record holds. */
const HOOKED_LINES = [
  'hooks: {"PreToolUse": [{"hooks": [{"type": "command", "command": "/plugins/demo/pre"}]}]}',
  'pi-claude-marketplace: {"names":["demo:greet"],"pluginRoot":"/plugins/demo","pluginData":"/data/demo","hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"${CLAUDE_PLUGIN_ROOT}/pre"}]}]}}',
];

describe("stagedSkillStart", () => {
  test("D-RG5-05: gives the settings of a project skill the model reads, with no hooks start", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: LIMITED_SKILL };

    // act
    const start = await stagedSkillStart(readRequest(), dependencies(files));

    // assert
    assert.deepStrictEqual(start, {
      settings: { effort: "high", limits: ["Write", "Bash"] },
      hooks: undefined,
    });
  });

  test("D-RG10-01: gives the settings and the hooks start of a skill whose record holds hooks, from its staged file", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Guard.", ["effort: High", ...HOOKED_LINES]),
    };

    // act
    const start = await stagedSkillStart(readRequest(), dependencies(files));

    // assert
    assert.deepStrictEqual(start, {
      settings: { effort: "high", limits: [] },
      hooks: {
        skill: "demo-greet",
        file: PROJECT_SKILL,
        hooks: {
          PreToolUse: [{ hooks: [{ type: "command", command: "${CLAUDE_PLUGIN_ROOT}/pre" }] }],
        },
        declared: true,
      },
    });
  });

  test("D-RG5-05 / D-RG10-01: gives neither settings nor a hooks start for a skill whose frontmatter sets neither", async () => {
    // arrange
    const files = { [PROJECT_SKILL]: skillFile("Greet.") };

    // act
    const start = await stagedSkillStart(readRequest(), dependencies(files));

    // assert
    assert.deepStrictEqual(start, { settings: undefined, hooks: undefined });
  });

  test("D-RG10-01: neither a read nor a typed start of a skill whose frontmatter forks gives a hooks start, whatever hooks it holds", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Greet $ARGUMENTS.", [
        "context: fork",
        "background: false",
        ...HOOKED_LINES,
      ]),
    };

    // act
    const start = await stagedSkillStart(readRequest(), dependencies(files));
    const outcome = await invokeBridgedSkill(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(start, { settings: undefined, hooks: undefined });
    assert.deepStrictEqual(outcome, {
      kind: "ok",
      hooks: undefined,
      settings: undefined,
      fork: {
        frontmatter: { agent: undefined, waits: true },
        task: `Base directory for this skill: ${PROJECT_SKILL_DIR}\n\nGreet Ada.`,
      },
      text: block(PROJECT_SKILL, PROJECT_SKILL_DIR, "Greet Ada."),
    });
  });

  test("D-RG8-06: gives no start for a skill with disable-model-invocation: true, whatever settings and hooks it holds", async () => {
    // arrange
    const files = {
      [PROJECT_SKILL]: skillFile("Guard.", [
        "effort: High",
        "disallowed-tools: Write, Bash",
        "disable-model-invocation: true",
        ...HOOKED_LINES,
      ]),
    };

    // act
    const start = await stagedSkillStart(readRequest(), dependencies(files));

    // assert
    assert.equal(start, undefined);
  });

  test("D-RG5-05: gives the settings of a user skill in a project Pi does not trust", async () => {
    // arrange
    const files = { [USER_SKILL]: LIMITED_SKILL };

    // act
    const start = await stagedSkillStart(
      readRequest({
        commands: [skillCommand("skill:demo-greet", USER_SKILL)],
        file: USER_SKILL,
        projectTrusted: false,
      }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(start, {
      settings: { effort: "high", limits: ["Write", "Bash"] },
      hooks: undefined,
    });
  });

  for (const { title, overrides, files } of [
    {
      title: "a SKILL.md outside the staged directories with the skill's name",
      overrides: { file: "/work/skills/demo-greet/SKILL.md" },
      files: { "/work/skills/demo-greet/SKILL.md": LIMITED_SKILL, [PROJECT_SKILL]: LIMITED_SKILL },
    },
    {
      title: "a file of the staged skill that is not its SKILL.md",
      overrides: { file: `${PROJECT_SKILL_DIR}/notes.md` },
      files: { [`${PROJECT_SKILL_DIR}/notes.md`]: LIMITED_SKILL },
    },
    {
      title: "a staged SKILL.md that Pi did not load as a skill",
      overrides: { commands: [] },
      files: { [PROJECT_SKILL]: LIMITED_SKILL },
    },
    {
      title: "a project skill in a project Pi does not trust",
      overrides: { projectTrusted: false },
      files: { [PROJECT_SKILL]: skillFile("Guard.", ["effort: High", ...HOOKED_LINES]) },
    },
    {
      title: "a staged file whose frontmatter does not parse",
      overrides: {},
      files: { [PROJECT_SKILL]: "---\nname: [unclosed\n---\n\nGreet." },
    },
  ]) {
    test(`D-RG5-05 / D-RG10-01: gives no start for ${title}`, async () => {
      // arrange
      const resolved = dependencies(files);

      // act
      const start = await stagedSkillStart(readRequest(overrides), resolved);

      // assert
      assert.strictEqual(start, undefined);
    });
  }

  for (const { title, failure, expectedLog } of [
    {
      title: "an error",
      failure: new Error("EACCES"),
      expectedLog: "[run-settings] a skill read start could not read the skill: Error",
    },
    {
      title: "a value that is no error",
      failure: "EACCES",
      expectedLog: "[run-settings] a skill read start could not read the skill: string",
    },
  ]) {
    test(`NFR-2: gives no start with one debug line when the read rejects with ${title}`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const resolved: ContentStartDependencies = {
        ...dependencies({}),
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- NFR-2: a rejection that is no Error
        readFile: () => Promise.reject(failure),
      };

      // act
      const start = await stagedSkillStart(readRequest(), resolved);

      // assert
      assert.strictEqual(start, undefined);
      assert.deepStrictEqual(diagnostics, [expectedLog]);
    });
  }
});

describe("skillReadPath", () => {
  for (const { requested, file } of [
    { requested: PROJECT_SKILL, file: PROJECT_SKILL },
    { requested: `@${PROJECT_SKILL}`, file: `/work/@${PROJECT_SKILL}` },
    {
      requested: ".pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md",
      file: PROJECT_SKILL,
    },
    {
      requested: "/work/sub/../.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md",
      file: PROJECT_SKILL,
    },
    { requested: "~/skills/SKILL.md", file: "/home/ada/skills/SKILL.md" },
    { requested: "@~/skills/SKILL.md", file: "/work/@~/skills/SKILL.md" },
    { requested: "~", file: "/home/ada" },
    { requested: "~ada/SKILL.md", file: "/work/~ada/SKILL.md" },
  ]) {
    test(`D-RG5-05: resolves the read path ${requested} as Pi's read tool does`, () => {
      // act
      const resolved = skillReadPath(
        { commands: readRequest().commands, requested, cwd: CWD, home: "/home/ada" },
        dependencies({}),
      );

      // assert
      assert.strictEqual(resolved, file);
    });
  }
});

test("D-PO2-01: a relative path starts at the reader's folder, and the project of the session holds the staged skill", () => {
  // act
  const resolve = (from: string): string =>
    skillReadPath(
      {
        commands: readRequest().commands,
        requested: "resources/skills/demo-greet/SKILL.md",
        cwd: CWD,
        home: "/home/ada",
        from,
      },
      dependencies({}),
    );

  // assert
  assert.deepStrictEqual(
    [resolve("/work/.pi/pi-claude-marketplace"), resolve("/other")],
    [PROJECT_SKILL, "/other/resources/skills/demo-greet/SKILL.md"],
  );
});

test("D-RG5-05: finds the staged skill under another spelling that Pi's read tool tries", () => {
  // arrange
  const cwd = "/my work";
  const file = `${cwd}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md`;

  // act
  const resolved = skillReadPath(
    {
      commands: [skillCommand("skill:demo-greet", file)],
      requested: file.replace(" ", "\u00a0"),
      cwd,
      home: "/home/ada",
    },
    dependencies({}),
  );

  // assert
  assert.strictEqual(resolved, file);
});

describe("stagedSkillName", () => {
  test("D-RG5-05: names the staged skill whose loaded SKILL.md the file is", () => {
    // act
    const name = stagedSkillName(readRequest(), dependencies({}));

    // assert
    assert.strictEqual(name, "demo-greet");
  });

  test("D-RG5-05: names a user skill under the agent directory", () => {
    // act
    const name = stagedSkillName(
      readRequest({ commands: [skillCommand("skill:demo-greet", USER_SKILL)], file: USER_SKILL }),
      dependencies({}),
    );

    // assert
    assert.strictEqual(name, "demo-greet");
  });

  for (const { title, overrides } of [
    {
      title: "a SKILL.md outside the staged directories with the skill's name",
      overrides: { file: "/work/skills/demo-greet/SKILL.md" },
    },
    {
      title: "a file of the staged skill that is not its SKILL.md",
      overrides: { file: `${PROJECT_SKILL_DIR}/notes.md` },
    },
    { title: "a staged SKILL.md that Pi did not load as a skill", overrides: { commands: [] } },
    {
      title: "one of Pi's own skills",
      overrides: {
        commands: [skillCommand("skill:review", "/work/.pi/skills/review/SKILL.md")],
        file: "/work/.pi/skills/review/SKILL.md",
      },
    },
  ]) {
    test(`D-RG5-05: names no skill for ${title}`, () => {
      // act
      const name = stagedSkillName(readRequest(overrides), dependencies({}));

      // assert
      assert.strictEqual(name, undefined);
    });
  }
});

test("A typed skill and a read of the same skill identify its staged file to monitors", async () => {
  const content = skillFile("Check the build.");
  const starts: string[] = [];
  const ports = {
    ...dependencies({ [PROJECT_SKILL]: content }),
    skillStarted: (file: string) => {
      starts.push(file);
    },
  };

  await invokeBridgedSkill(request(), ports);
  await fillSkillRead(
    readRequest({ text: content, file: PROJECT_SKILL, commands: request().commands }),
    ports,
  );

  assert.deepStrictEqual(starts, [PROJECT_SKILL, PROJECT_SKILL]);
});
