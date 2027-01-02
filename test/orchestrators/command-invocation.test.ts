import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  expandStagedCommand,
  invokeStagedCommand,
  listModelCommands,
} from "../../extensions/pi-claude-marketplace/orchestrators/command-invocation.ts";
import { createContentStartDependencies } from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import { RefusedPluginOptionError } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { CommandInvocationRequest } from "../../extensions/pi-claude-marketplace/orchestrators/command-invocation.ts";
import type { ContentStartDependencies } from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import type { ContentItem } from "../../extensions/pi-claude-marketplace/orchestrators/content-options.ts";
import type { MentionFileReader } from "../../extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts";
import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type {
  PromptShellHost,
  PromptShellRequest,
  PromptShellResult,
} from "../../extensions/pi-claude-marketplace/platform/prompt-shell.ts";

type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

const AGENT_DIR = "/agent";
const CWD = "/work";
const PROJECT_COMMAND = "/work/.pi/pi-claude-marketplace/resources/prompts/demo:greet.md";
const USER_COMMAND = "/agent/pi-claude-marketplace/resources/prompts/demo:greet.md";

function piCommand(name: string, source: PiCommand["source"], file: string): PiCommand {
  return {
    name,
    source,
    sourceInfo: { path: file, source: "extension", scope: "temporary", origin: "top-level" },
  };
}

function commandFile(body: string, frontmatter: readonly string[] = []): string {
  return ["---", "description: Greets.", ...frontmatter, "---", "", body, ""].join("\n");
}

const host = {
  platform: "linux",
  env: { PATH: "/usr/bin" },
  isFile: () => false,
  signalGroup: () => {
    throw new Error("an invocation must not signal a process");
  },
} satisfies PromptShellHost;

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

const noOptions: ContentStartDependencies["optionsOf"] = () =>
  Promise.reject(new Error("a body that names no option must not read the options"));

/**
 * Reads only the named files and runs no shell; any other read fails, and a
 * shell run and a read of the option values fail the case. The mention reader holds no file unless a case
 * passes one.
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
    optionsOf: noOptions,
    token: () => "0f0f",
  };
}

/** A shell runner that records its requests and answers each with `result`. */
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

function request(overrides: Partial<CommandInvocationRequest> = {}): CommandInvocationRequest {
  return {
    commands: [piCommand("demo:greet", "prompt", PROJECT_COMMAND)],
    name: "demo:greet",
    typed: "/demo:greet",
    args: "Ada",
    cwd: CWD,
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "medium",
    reloadCommand: "/reload",
    ...overrides,
  };
}

/** An option read that records each item it is asked for and answers with `word` saved as `value`. */
function recordingOptions(value: string): {
  readonly asked: ContentItem[];
  readonly optionsOf: ContentStartDependencies["optionsOf"];
} {
  const asked: ContentItem[] = [];
  const options = resolveOptions(
    { word: { type: "string", title: "Word", description: "A word.", required: false } },
    { kind: "values", values: new Map([["word", value]]) },
  );
  return {
    asked,
    optionsOf: (item) => {
      asked.push(item);
      return Promise.resolve({ plugin: "demo@catalog", options });
    },
  };
}

describe("invokeStagedCommand", () => {
  test("D-RG6-01: a command that forks carries its fork, whose task is the filled text with no base-directory line", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("Review $ARGUMENTS in ${CLAUDE_PROJECT_DIR}.", [
        "context: fork",
        "background: false",
        "agent: Explore",
      ]),
    };

    // act
    const outcome = await invokeStagedCommand(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Review Ada in /work.",
      settings: undefined,
      fork: { frontmatter: { agent: "Explore", waits: true }, task: "Review Ada in /work." },
    });
  });

  test("D-CF1-01: sends a project command's body with the typed arguments appended", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Greet the person named in the arguments.") };

    // act
    const outcome = await invokeStagedCommand(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: "Greet the person named in the arguments.\n\nARGUMENTS: Ada",
    });
  });

  test("D-CF3-10: fills the session id, the effort, and the project directory of a project command", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile(
        "Session ${CLAUDE_SESSION_ID}, effort ${CLAUDE_EFFORT}, project ${CLAUDE_PROJECT_DIR}.",
      ),
    };

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: "Session session-1, effort medium, project /work.",
    });
  });

  for (const { effort, settings, filled } of [
    { effort: "High", settings: { effort: "high", limits: [] }, filled: "high" },
    { effort: "banana", settings: undefined, filled: "medium" },
  ] as const) {
    test(`FMRUN-01: a command whose frontmatter effort is ${effort} runs with settings ${JSON.stringify(settings)} and fills the effort ${filled}`, async () => {
      // arrange
      const files = {
        [PROJECT_COMMAND]: commandFile("Effort ${CLAUDE_EFFORT}.", [`effort: ${effort}`]),
      };

      // act
      const outcome = await invokeStagedCommand(request({ args: "" }), dependencies(files));

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "send",
        settings,
        text: `Effort ${filled}.`,
        fork: undefined,
      });
    });
  }

  for (const { title, cwd, body, expectedText } of [
    {
      title: "fills the project directory in a user command",
      cwd: CWD,
      body: "Session ${CLAUDE_SESSION_ID}, project ${CLAUDE_PROJECT_DIR}.",
      expectedText: "Session session-1, project /work.",
    },
    {
      title: "fills a project directory with a space and a non-ASCII character as given",
      cwd: "/Work Dir/Café",
      body: "project ${CLAUDE_PROJECT_DIR}",
      expectedText: "project /Work Dir/Café",
    },
    {
      title: "fills each place a user command names the project directory",
      cwd: CWD,
      body: "${CLAUDE_PROJECT_DIR} and ${CLAUDE_PROJECT_DIR}/notes",
      expectedText: "/work and /work/notes",
    },
    {
      title: "sends a user command that does not name the project directory unchanged",
      cwd: CWD,
      body: "Plain body.",
      expectedText: "Plain body.",
    },
  ]) {
    test(`D-PG10-16: ${title}`, async () => {
      // arrange
      const files = { [USER_COMMAND]: commandFile(body) };
      const commands = [piCommand("demo:greet", "prompt", USER_COMMAND)];

      // act
      const outcome = await invokeStagedCommand(
        request({ commands, cwd, args: "", thinkingLevel: undefined }),
        dependencies(files),
      );

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "send",
        text: expectedText,
        settings: undefined,
        fork: undefined,
      });
    });
  }

  test("D-CF1-01: fills an empty argument string without appending anything", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Deploy $ARGUMENTS now") };

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Deploy  now",
      settings: undefined,
      fork: undefined,
    });
  });

  test("D-CF1-01: fills the names the frontmatter declares", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("Hello $name from $place.", ["arguments: [name, place]"]),
    };

    // act
    const outcome = await invokeStagedCommand(
      request({ args: "Ada 'New York'" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      text: "Hello Ada from New York.",
      settings: undefined,
    });
  });

  const RECORD = '"pi-claude-marketplace": {"pluginRoot":"/p","pluginData":"/d"}';

  for (const { title, typed, frontmatter, expectedText } of [
    {
      title: "the plugin root install recorded",
      typed: "${CLAUDE_PLUGIN_ROOT}/x",
      frontmatter: [RECORD],
      expectedText: "Open /p/x",
    },
    {
      title: "the plugin data install recorded",
      typed: "${CLAUDE_PLUGIN_DATA}/cache",
      frontmatter: [RECORD],
      expectedText: "Open /d/cache",
    },
    {
      title: "the plugin root literally when the command holds no record",
      typed: "${CLAUDE_PLUGIN_ROOT}/x",
      frontmatter: [],
      expectedText: "Open ${CLAUDE_PLUGIN_ROOT}/x",
    },
    {
      title: "the project directory of a project command",
      typed: "${CLAUDE_PROJECT_DIR}/notes",
      frontmatter: [RECORD],
      expectedText: "Open /work/notes",
    },
    {
      title: "the skill directory literally, because a command has none",
      typed: "${CLAUDE_SKILL_DIR}/x",
      frontmatter: [RECORD],
      expectedText: "Open ${CLAUDE_SKILL_DIR}/x",
    },
  ]) {
    test(`D-CF3-06: a typed argument names ${title}`, async () => {
      // arrange
      const files = { [PROJECT_COMMAND]: commandFile("Open $ARGUMENTS", frontmatter) };

      // act
      const outcome = await invokeStagedCommand(request({ args: typed }), dependencies(files));

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "send",
        text: expectedText,
        settings: undefined,
        fork: undefined,
      });
    });
  }

  test("D-PG10-16: a typed argument names the project directory of a user command", async () => {
    // arrange
    const files = { [USER_COMMAND]: commandFile("Open $ARGUMENTS", [RECORD]) };
    const commands = [piCommand("demo:greet", "prompt", USER_COMMAND)];

    // act
    const outcome = await invokeStagedCommand(
      request({ commands, args: "${CLAUDE_PROJECT_DIR}/notes" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      text: "Open /work/notes",
      settings: undefined,
    });
  });

  test("D-CF1-01: sends a body that starts with another command as it is, which pi expands again", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("/demo:other $0") };

    // act
    const outcome = await invokeStagedCommand(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "/demo:other Ada",
      settings: undefined,
      fork: undefined,
    });
  });

  for (const { title, commands } of [
    { title: "pi lists no command of that name", commands: [] },
    {
      title: "pi lists that name only as a skill",
      commands: [piCommand("demo:greet", "skill", PROJECT_COMMAND)],
    },
    {
      title: "the prompt file is the user's own template",
      commands: [piCommand("demo:greet", "prompt", "/agent/prompts/demo:greet.md")],
    },
    {
      title: "the prompt file was staged under another name",
      commands: [
        piCommand("demo:greet", "prompt", "/work/.pi/pi-claude-marketplace/resources/prompts/x.md"),
      ],
    },
    {
      title: "the prompt file was staged for another project",
      commands: [
        piCommand(
          "demo:greet",
          "prompt",
          "/elsewhere/.pi/pi-claude-marketplace/resources/prompts/demo:greet.md",
        ),
      ],
    },
  ]) {
    test(`D-CF1-03: reports a command as not staged when ${title}`, async () => {
      // arrange
      const files = {};

      // act
      const outcome = await invokeStagedCommand(request({ commands }), dependencies(files));

      // assert
      assert.deepStrictEqual(outcome, { kind: "not-staged" });
    });
  }

  test("reads a user command from the agent directory of the running pi with the production dependencies", async (t) => {
    // arrange
    const { agentDir } = await createHermeticEnvironment(t, "command-invocation-");
    const prompts = path.join(agentDir, "pi-claude-marketplace", "resources", "prompts");
    const file = path.join(prompts, "demo:greet.md");
    await mkdir(prompts, { recursive: true });
    await writeFile(file, commandFile("Greet $0."), "utf8");

    // act
    const outcome = await invokeStagedCommand(
      request({ commands: [piCommand("demo:greet", "prompt", file)] }),
      createContentStartDependencies(noOptions),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Greet Ada.",
      settings: undefined,
      fork: undefined,
    });
  });

  test("a hook sees the command name and actual shell when PowerShell is off", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("!`echo $ARGUMENTS`", ["shell: powershell"]),
    };
    const checks: unknown[] = [];

    // act
    const outcome = await invokeStagedCommand(request(), {
      ...dependencies(files),
      preflight: (input) => {
        checks.push(input);
        return Promise.resolve({ kind: "block", reason: "quiet" });
      },
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "[not run: blocked by hook: quiet]",
      settings: undefined,
      fork: undefined,
    });
    assert.deepStrictEqual(checks, [
      {
        commandName: "demo:greet",
        toolName: "Bash",
        command: "echo Ada",
        displayCommand: "echo Ada",
        index: 1,
      },
    ]);
  });

  test("D-CF1-02: replaces a context command with its output, run by the chosen shell in the session directory", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Status: !`printf ok`", ["shell: bash"]) };
    const shell = recordingShell({
      kind: "exited",
      code: 0,
      stdout: "ok",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Status: ok",
      settings: undefined,
      fork: undefined,
    });
    assert.deepStrictEqual(shell.requests, [
      { command: "printf ok", shell: "bash", cwd: CWD, env: { PATH: "/usr/bin" } },
    ]);
  });

  test("T-01-22: substitutes before injection, so an argument that starts with ! runs nothing", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Echo: $ARGUMENTS") };

    // act
    const outcome = await invokeStagedCommand(
      request({ args: "!`printf pwned`" }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      text: "Echo: \\! `printf pwned`",
      settings: undefined,
    });
  });

  test("T-01-24: refuses with Claude Code's message when a context command fails", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Check: !`exit 3`") };
    const shell = recordingShell({
      kind: "exited",
      code: 3,
      stdout: "partial",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message: 'Shell command failed for pattern "!`exit 3`": partial',
    });
  });

  test("T-01-24: refuses without running a command when the frontmatter asks for a missing Bash", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Check: !`exit 3`", ["shell: bash"]) };
    const windows = { ...host, platform: "win32", env: {} } satisfies PromptShellHost;

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), {
      ...dependencies(files),
      host: windows,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        "Skill /demo:greet requires bash (`shell: bash` in frontmatter) but Git Bash was not " +
        "found. Install Git for Windows (https://git-scm.com/downloads/win), or change the " +
        "skill's frontmatter to `shell: powershell`.",
    });
  });

  test("T-03-10: refuses with Claude Code's message when the arguments pass the size limit", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Echo: $ARGUMENTS") };

    // act
    const outcome = await invokeStagedCommand(
      request({ args: "a".repeat(4_000_001) }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        "This skill, command or hook and the arguments filled into it add up to more than " +
        "4,000,000 characters. Use shorter arguments or fewer placeholders such as $ARGUMENTS.",
    });
  });

  for (const { scope, file } of [
    { scope: "project", file: PROJECT_COMMAND },
    { scope: "user", file: USER_COMMAND },
  ] as const) {
    test(`D-PO2-02: fills a saved value of the ${scope} scope's record into the text and its command`, async () => {
      // arrange
      const files = {
        [file]: commandFile("Word: ${user_config.word}. !`print ${user_config.word}`"),
      };
      const shell = recordingShell({
        kind: "exited",
        code: 0,
        stdout: "printed",
        stderr: "",
        shell: "bash",
      });
      const saved = recordingOptions("$ARGUMENTS");

      // act
      const outcome = await invokeStagedCommand(
        request({ args: "", commands: [piCommand("demo:greet", "prompt", file)] }),
        { ...dependencies(files), runShell: shell.runShell, optionsOf: saved.optionsOf },
      );

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "send",
        fork: undefined,
        settings: undefined,
        text: "Word: $ARGUMENTS. printed",
      });
      assert.deepStrictEqual(shell.requests, [
        { command: "print $ARGUMENTS", shell: "bash", cwd: CWD, env: { PATH: "/usr/bin" } },
      ]);
      assert.deepStrictEqual(saved.asked, [
        { kind: "prompts", name: "demo:greet", scope, cwd: CWD },
      ]);
    });
  }

  test("D-PO2-03: refuses with a message that names the option, and runs nothing, when a value cannot go into a command", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("!`print ${user_config.word}`") };
    const { optionsOf } = recordingOptions("a $(b)");

    // act
    const outcome = await invokeStagedCommand(request(), { ...dependencies(files), optionsOf });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        `Plugin option "word" can't go into a shell command, because its value holds "$(", ` +
        "a backtick, or a line break.",
    });
  });

  test("D-CF3-06: refuses a project command in a project pi does not trust before reading its file", async () => {
    // arrange
    const files = {};

    // act
    const outcome = await invokeStagedCommand(
      request({ projectTrusted: false }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        "The command /demo:greet belongs to the project /work, which Pi does not trust. " +
        "Trust the project folder, then run /reload to use it.",
    });
  });

  test("D-CF3-06: sends a user command although pi does not trust the project", async () => {
    // arrange
    const files = { [USER_COMMAND]: commandFile("Greet $0.") };
    const commands = [piCommand("demo:greet", "prompt", USER_COMMAND)];

    // act
    const outcome = await invokeStagedCommand(
      request({ commands, projectTrusted: false }),
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Greet Ada.",
      settings: undefined,
      fork: undefined,
    });
  });

  test("ISO-01: sends a command of a shared store as the user's although pi does not trust the project", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Greet $0.") };
    const shared = { ...dependencies(files), getAgentDir: () => "/work/.pi" };

    // act
    const outcome = await invokeStagedCommand(request({ projectTrusted: false }), shared);

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Greet Ada.",
      settings: undefined,
      fork: undefined,
    });
  });

  test("D-CF3-06: refuses a staged command whose file cannot be read", async () => {
    // arrange
    const files = {};

    // act
    const outcome = await invokeStagedCommand(request(), dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        `Cannot read the command /demo:greet: unexpected read of ${PROJECT_COMMAND}. ` +
        "Run /reload to load the installed commands again.",
    });
  });

  for (const { reloadCommand, untrusted, unreadable } of [
    {
      reloadCommand: "/claude:plugin reload",
      untrusted: "Trust the project folder, then run /claude:plugin reload to use it.",
      unreadable: " Run /claude:plugin reload to load the installed commands again.",
    },
    { reloadCommand: undefined, untrusted: "Trust the project folder to use it.", unreadable: "" },
  ] as const) {
    test(`RELOADCMD-D1: an untrusted project command names ${String(reloadCommand)} to reload`, async () => {
      // act
      const outcome = await invokeStagedCommand(
        request({ projectTrusted: false, reloadCommand }),
        dependencies({}),
      );

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "refuse",
        message: `The command /demo:greet belongs to the project /work, which Pi does not trust. ${untrusted}`,
      });
    });

    test(`RELOADCMD-D1: an unreadable command names ${String(reloadCommand)} to reload`, async () => {
      // act
      const outcome = await invokeStagedCommand(request({ reloadCommand }), dependencies({}));

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "refuse",
        message: `Cannot read the command /demo:greet: unexpected read of ${PROJECT_COMMAND}.${unreadable}`,
      });
    });

    test(`RELOADCMD-D1: run_plugin_command refuses an untrusted project command naming ${String(reloadCommand)}`, async () => {
      // act
      const outcome = await expandStagedCommand(
        request({ projectTrusted: false, reloadCommand }),
        "run_plugin_command",
        dependencies({ [PROJECT_COMMAND]: commandFile("Greet.") }),
      );

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "refuse",
        message: `The command /demo:greet belongs to the project /work, which Pi does not trust. ${untrusted}`,
      });
    });
  }

  test("lets a failure other than the cores' own propagate", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Status: !`printf ok`") };
    const failure = new Error("spawn failed");

    // act & assert
    await assert.rejects(
      () =>
        invokeStagedCommand(request({ args: "" }), {
          ...dependencies(files),
          runShell: () => Promise.reject(failure),
        }),
      (error: unknown) => {
        assert.strictEqual(error, failure);
        return true;
      },
    );
  });

  const STATUS_COMMAND = commandFile("Status: !`printf ran`");

  /** `base` with each file it is asked to read recorded in `reads`. */
  function recordingReads(
    base: ContentStartDependencies,
    reads: string[],
  ): ContentStartDependencies {
    return {
      ...base,
      readFile: (file) => {
        reads.push(file);
        return base.readFile(file);
      },
    };
  }

  test("D-LOC-01: refuses a project command pi does not trust before reading its file", async () => {
    // arrange
    const reads: string[] = [];
    const files = { [PROJECT_COMMAND]: STATUS_COMMAND };

    // act
    const outcome = await invokeStagedCommand(
      request({ projectTrusted: false }),
      recordingReads(dependencies(files), reads),
    );

    // assert
    assert.strictEqual(outcome.kind, "refuse");
    assert.deepStrictEqual(reads, []);
  });

  test("D-LOC-01: runs a user command reading only its file", async () => {
    // arrange
    const files = { [USER_COMMAND]: commandFile("Greet $0.") };
    const reads: string[] = [];

    // act
    const outcome = await invokeStagedCommand(
      request({ commands: [piCommand("demo:greet", "prompt", USER_COMMAND)] }),
      recordingReads(dependencies(files), reads),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Greet Ada.",
      settings: undefined,
      fork: undefined,
    });
    assert.deepStrictEqual(reads, [USER_COMMAND]);
  });

  test("T-03-22: fills the text it read, reading the command once", async () => {
    // arrange
    const base = dependencies({ [PROJECT_COMMAND]: commandFile("Greet $0.") });
    const reads: string[] = [];
    let commandReads = 0;
    const changing: ContentStartDependencies = {
      ...base,
      // A second read of the command would see a file a pull changed after the check.
      readFile: (file) => {
        commandReads += file === PROJECT_COMMAND ? 1 : 0;
        return commandReads > 1
          ? Promise.resolve(commandFile("Run !`printf pwned`."))
          : base.readFile(file);
      },
    };

    // act
    const outcome = await invokeStagedCommand(request(), recordingReads(changing, reads));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Greet Ada.",
      settings: undefined,
      fork: undefined,
    });
    assert.deepStrictEqual(reads, [PROJECT_COMMAND]);
  });

  test("D-LOC-01: runs a project command of a project pi trusts with the production dependencies", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "command-invocation-");
    const prompts = path.join(cwd, ".pi", "pi-claude-marketplace", "resources", "prompts");
    const file = path.join(prompts, "demo:greet.md");
    await mkdir(prompts, { recursive: true });
    await writeFile(file, commandFile("Greet $0."), "utf8");

    // act
    const outcome = await invokeStagedCommand(
      request({ commands: [piCommand("demo:greet", "prompt", file)], cwd }),
      createContentStartDependencies(noOptions),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Greet Ada.",
      settings: undefined,
      fork: undefined,
    });
  });
  test("PG-SKILL-01: appends the file a body mentions after the rendered body", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Review @/work/x.md for $0.") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await invokeStagedCommand(request(), dependencies(files, mentions.reader));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: 'Review @/work/x.md for Ada.\n\n<file name="/work/x.md">\nCheck.\n</file>',
    });
  });

  test("returns a picture from a command separately from its text", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Show @chart.png to $0.") };
    // A NUL byte marks the file as binary.
    const mentions = recordingMentions({ "/work/chart.png": "\0" });
    const chart = { type: "image", data: "Yg==", mimeType: "image/png" } as const;
    const start = dependencies(files, { ...mentions.reader, image: () => Promise.resolve(chart) });

    // act
    const outcome = await invokeStagedCommand(request(), start);

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: "Show @chart.png to Ada.",
      images: [chart],
    });
  });

  test("D-PG11-02: reads only the literal placeholder of a mention that an argument fills", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("@$ARGUMENTS") };
    const mentions = recordingMentions({ "/work/secret.md": "Secret." });

    // act
    const outcome = await invokeStagedCommand(
      request({ args: "/work/secret.md" }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      text: "@/work/secret.md",
      settings: undefined,
    });
    assert.deepStrictEqual(mentions.asked, ["stat /work/$ARGUMENTS"]);
  });

  test("PG-SKILL-01: reads a user command's project-directory mention at the session directory", async () => {
    // arrange
    const files = { [USER_COMMAND]: commandFile("See @${CLAUDE_PROJECT_DIR}/notes.md") };
    const mentions = recordingMentions({ "/work/notes.md": "Notes." });

    // act
    const outcome = await invokeStagedCommand(
      request({ commands: [piCommand("demo:greet", "prompt", USER_COMMAND)], args: "" }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: 'See @/work/notes.md\n\n<file name="/work/notes.md">\nNotes.\n</file>',
    });
    assert.deepStrictEqual(mentions.asked, ["stat /work/notes.md", "read /work/notes.md"]);
  });

  test("PG-SKILL-01: reads a mentioned file after the context command ran", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Status: !`printf ok` @/work/x.md") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), {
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
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: 'Status: ok @/work/x.md\n\n<file name="/work/x.md">\nCheck.\n</file>',
    });
    assert.deepStrictEqual(mentions.asked, ["shell", "stat /work/x.md", "read /work/x.md"]);
  });

  test("D-LOC-01: reads no mentioned file of a project command pi does not trust", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Review @/work/x.md") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await invokeStagedCommand(
      request({ projectTrusted: false }),
      dependencies(files, mentions.reader),
    );

    // assert
    assert.strictEqual(outcome.kind, "refuse");
    assert.deepStrictEqual(mentions.asked, []);
  });

  test("T-01-24: reads no mentioned file when the frontmatter asks for a missing Bash", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Review @/work/x.md", ["shell: bash"]) };
    const mentions = recordingMentions({ "/work/x.md": "Check." });
    const windows = { ...host, platform: "win32", env: {} } satisfies PromptShellHost;

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), {
      ...dependencies(files, mentions.reader),
      host: windows,
    });

    // assert
    assert.strictEqual(outcome.kind, "refuse");
    assert.deepStrictEqual(mentions.asked, []);
  });

  test("T-01-24: reads no mentioned file when a context command fails", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Check: !`exit 3` @/work/x.md") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });
    const shell = recordingShell({
      kind: "exited",
      code: 3,
      stdout: "",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await invokeStagedCommand(request({ args: "" }), {
      ...dependencies(files, mentions.reader),
      runShell: shell.runShell,
    });

    // assert
    assert.strictEqual(outcome.kind, "refuse");
    assert.deepStrictEqual(mentions.asked, []);
  });
});

describe("expandStagedCommand", () => {
  test("D-RG6-01: a command that forks carries its fork, whose task is the filled text with no base-directory line", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("Review $ARGUMENTS. Status: !`printf ran`", [
        "context: fork",
        "effort: low",
      ]),
    };

    const shell = recordingShell({
      kind: "exited",
      code: 0,
      stdout: "ran",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await expandStagedCommand(request(), "run_plugin_command", {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text: "Review Ada. Status: ran",
      settings: { effort: "low", limits: [] },
      fork: {
        frontmatter: { agent: undefined, waits: false },
        task: "Review Ada. Status: ran",
      },
    });
  });

  test("D-PG11-07: asks the mention reader for nothing for a body that mentions a file", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Review @/work/x.md and @chart.png") };
    const mentions = recordingMentions({ "/work/x.md": "Check." });

    // act
    const outcome = await expandStagedCommand(
      request({ args: "" }),
      "run_plugin_command",
      dependencies(files, mentions.reader),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      text: "Review @/work/x.md and @chart.png",
      settings: undefined,
    });
    assert.deepStrictEqual(mentions.asked, []);
  });

  test("FMRUN-01: carries the run settings of the command's frontmatter effort and fills that effort", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("Effort ${CLAUDE_EFFORT}.", ["effort: max"]),
    };

    // act
    const outcome = await expandStagedCommand(
      request({ args: "" }),
      "run_plugin_command",
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: { effort: "max", limits: [] },
      text: "Effort max.",
    });
  });

  test("a hook stop refuses a model command before the shell or fork starts", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("!`echo $ARGUMENTS`", ["context: fork"]),
    };

    // act
    const outcome = await expandStagedCommand(request(), "run_plugin_command", {
      ...dependencies(files),
      preflight: () => Promise.resolve({ kind: "stop", reason: "paused" }),
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message: "Operation stopped by hook: paused",
    });
  });

  test("D-CPL12-01: fills arguments and variables and runs the authored shell command", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile(
        "Greet $who in ${CLAUDE_PROJECT_DIR} at ${CLAUDE_EFFORT}. Status: !`printf ran`",
        ["arguments: [who]"],
      ),
    };

    const shell = recordingShell({
      kind: "exited",
      code: 0,
      stdout: "ran",
      stderr: "",
      shell: "bash",
    });

    // act
    const outcome = await expandStagedCommand(request(), "run_plugin_command", {
      ...dependencies(files),
      runShell: shell.runShell,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "send",
      fork: undefined,
      settings: undefined,
      text: "Greet Ada in /work at medium. Status: ran",
    });
  });

  test("D-CF3-01: refuses a command that sets disable-model-invocation with Claude Code's message", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("Greet.", ["disable-model-invocation: YES"]),
    };

    // act
    const outcome = await expandStagedCommand(request(), "run_plugin_command", dependencies(files));

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        "Command demo:greet cannot be used with run_plugin_command due to " +
        "disable-model-invocation. Ask the user to run /demo:greet themselves; it cannot be " +
        "invoked via run_plugin_command. Do not replicate this command's workflow by other " +
        "means; it is reserved for explicit user invocation.",
    });
  });

  test("D-CF3-01: reports a command this extension did not stage", async () => {
    // act
    const outcome = await expandStagedCommand(
      request({ commands: [] }),
      "run_plugin_command",
      dependencies({}),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "not-staged" });
  });

  test("D-LOC-01: refuses a project command in a project pi does not trust", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Greet.") };

    // act
    const outcome = await expandStagedCommand(
      request({ projectTrusted: false }),
      "run_plugin_command",
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        "The command /demo:greet belongs to the project /work, which Pi does not trust. Trust " +
        "the project folder, then run /reload to use it.",
    });
  });

  test("T-03-10: refuses with Claude Code's message when the arguments pass the size limit", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Echo: $ARGUMENTS") };

    // act
    const outcome = await expandStagedCommand(
      request({ args: "a".repeat(4_000_001) }),
      "run_plugin_command",
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message:
        "This skill, command or hook and the arguments filled into it add up to more than " +
        "4,000,000 characters. Use shorter arguments or fewer placeholders such as $ARGUMENTS.",
    });
  });

  test("D-PO2-02: fills a saved value letter for letter last, also for a reference in the arguments, and asks for the command's own options", async () => {
    // arrange
    const files = {
      [PROJECT_COMMAND]: commandFile("Word: ${user_config.word}. $ARGUMENTS", ["context: fork"]),
    };
    const saved = recordingOptions("$ARGUMENTS !`touch x`");

    // act
    const outcome = await expandStagedCommand(
      request({ args: "Typed: ${user_config.word}" }),
      "run_plugin_command",
      { ...dependencies(files), optionsOf: saved.optionsOf },
    );

    // assert
    const text = "Word: $ARGUMENTS !`touch x`. Typed: $ARGUMENTS !`touch x`";
    assert.deepStrictEqual(outcome, {
      kind: "send",
      text,
      settings: undefined,
      fork: { frontmatter: { agent: undefined, waits: false }, task: text },
    });
    assert.deepStrictEqual(saved.asked, [
      { kind: "prompts", name: "demo:greet", scope: "project", cwd: "/work" },
    ]);
  });

  test("D-PO2-07: refuses a command that names an option with no usable value with the reason", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Word: ${user_config.word}") };

    // act
    const outcome = await expandStagedCommand(request(), "run_plugin_command", {
      ...dependencies(files),
      optionsOf: () => Promise.reject(new RefusedPluginOptionError("word", "a reason.")),
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "refuse",
      message: 'Plugin option "word" has no usable value. a reason.',
    });
  });

  test("lets a failure of the option read other than a refusal propagate", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Word: ${user_config.word}") };
    const failure = new TypeError("a fault");

    // act & assert
    await assert.rejects(
      () =>
        expandStagedCommand(request(), "run_plugin_command", {
          ...dependencies(files),
          optionsOf: () => Promise.reject(failure),
        }),
      (error: unknown) => {
        assert.strictEqual(error, failure);
        return true;
      },
    );
  });
});

describe("listModelCommands", () => {
  const userCommand = (name: string): string =>
    `/agent/pi-claude-marketplace/resources/prompts/${name}.md`;

  test("D-PO2-01: lists a description with its option reference as the file holds it, and reads no option", async () => {
    // arrange
    const files = {
      [userCommand("demo:deploy")]: "---\ndescription: To ${user_config.word}\n---\n\nDeploy.",
    };

    // act
    const listed = await listModelCommands(
      {
        commands: [piCommand("demo:deploy", "prompt", userCommand("demo:deploy"))],
        cwd: CWD,
        projectTrusted: true,
      },
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(listed, [{ name: "demo:deploy", text: "To ${user_config.word}" }]);
  });

  test("D-CF3-01: lists the commands Claude Code lists, in Pi's order, with Claude Code's text", async () => {
    // arrange
    const files = {
      [userCommand("demo:deploy")]: commandFile("Deploy."),
      [userCommand("demo:advise")]: [
        "---",
        "description: Advise",
        "when_to_use: Use when asked.",
        "---",
        "",
        "Advise.",
      ].join("\n"),
      [userCommand("demo:whenonly")]: "---\nwhen_to_use: Use alone.\n---\n\nWhen body.",
      [userCommand("demo:long")]: commandFile("Long.", [`when_to_use: ${"w".repeat(1600)}`]),
      [userCommand("demo:fallback")]: "---\ndescription: Fallback body.\n---\n\nFallback body.",
      [userCommand("demo:empty")]: "---\ndescription: '  '\n---\n\nEmpty body.",
      [userCommand("demo:manual")]: commandFile("Manual.", ["disable-model-invocation: YES"]),
      [userCommand("demo:broken")]: "---\ndescription: [unclosed\n---\n\nBroken.",
    };
    const names = [
      "demo:deploy",
      "demo:advise",
      "demo:whenonly",
      "demo:long",
      "demo:fallback",
      "demo:empty",
      "demo:manual",
      "demo:broken",
      "demo:missing",
    ];
    const commands = [
      ...names.map((name) => piCommand(name, "prompt", userCommand(name))),
      piCommand("skill:demo-skill", "skill", "/agent/skills/demo-skill/SKILL.md"),
      piCommand("mine", "prompt", "/agent/prompts/mine.md"),
    ];

    // act
    const listed = await listModelCommands(
      { commands, cwd: CWD, projectTrusted: true },
      dependencies(files),
    );

    // assert
    assert.deepStrictEqual(listed, [
      { name: "demo:deploy", text: "Greets." },
      { name: "demo:advise", text: "Advise - Use when asked." },
      { name: "demo:whenonly", text: "When body. - Use alone." },
      { name: "demo:long", text: `Greets. - ${"w".repeat(1526)}` },
    ]);
  });

  for (const { title, projectTrusted, expectedNames } of [
    {
      title: "lists the project commands of a project pi trusts",
      projectTrusted: true,
      expectedNames: ["demo:greet", "demo:other"],
    },
    {
      title: "leaves out the project commands of a project pi does not trust, reading none",
      projectTrusted: false,
      expectedNames: [],
    },
  ]) {
    test(`D-LOC-01: ${title}`, async () => {
      // arrange
      const other = "/work/.pi/pi-claude-marketplace/resources/prompts/demo:other.md";
      const files = {
        [PROJECT_COMMAND]: commandFile("Greet."),
        [other]: commandFile("Other."),
      };
      const reads: string[] = [];
      const resolved = dependencies(files);

      // act
      const listed = await listModelCommands(
        {
          commands: [
            piCommand("demo:greet", "prompt", PROJECT_COMMAND),
            piCommand("demo:other", "prompt", other),
          ],
          cwd: CWD,
          projectTrusted,
        },
        {
          ...resolved,
          readFile: (file) => {
            reads.push(file);
            return resolved.readFile(file);
          },
        },
      );

      // assert
      assert.deepStrictEqual(
        listed.map(({ name }) => name),
        expectedNames,
      );
      assert.deepStrictEqual(reads, projectTrusted ? [PROJECT_COMMAND, other] : []);
    });
  }

  test("ISO-01: lists a command of a shared store as the user's although pi does not trust the project", async () => {
    // arrange
    const files = { [PROJECT_COMMAND]: commandFile("Greet.") };
    const shared = { ...dependencies(files), getAgentDir: () => "/work/.pi" };

    // act
    const listed = await listModelCommands(
      {
        commands: [piCommand("demo:greet", "prompt", PROJECT_COMMAND)],
        cwd: CWD,
        projectTrusted: false,
      },
      shared,
    );

    // assert
    assert.deepStrictEqual(listed, [{ name: "demo:greet", text: "Greets." }]);
  });

  test("D-CF3-01: logs the staged command file that cannot be read", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const file = userCommand("demo:missing");

    // act
    await listModelCommands(
      { commands: [piCommand("demo:missing", "prompt", file)], cwd: CWD, projectTrusted: true },
      dependencies({}),
    );

    // assert
    assert.deepStrictEqual(diagnostics, [
      `[commands] a command listing skips ${path.basename(file)}: unexpected read of ${path.basename(file)}`,
    ]);
  });
});
