import assert from "node:assert/strict";
import { mkdir, readdir, readFile, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { InvocationTooLargeError } from "../../extensions/pi-claude-marketplace/domain/argument-substitution.ts";
import { ContextInjectionError } from "../../extensions/pi-claude-marketplace/domain/context-injection.ts";
import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  createContentStartDependencies,
  isStartRefusal,
  modelContentFill,
  renderInvocationContent,
  STAGED_FILES,
} from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import { NODE_MENTION_FILE_READER } from "../../extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts";
import { getAgentDir } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import {
  createPromptShellRunner,
  NODE_PROMPT_SHELL_HOST,
} from "../../extensions/pi-claude-marketplace/platform/prompt-shell.ts";
import {
  ContentOptionsUnavailableError,
  OptionInCommandError,
  RefusedPluginOptionError,
  UnreadablePluginOptionsError,
  UnsetPluginOptionError,
} from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type {
  ContentStartDependencies,
  InvocationContent,
} from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import type { ContentItem } from "../../extensions/pi-claude-marketplace/orchestrators/content-options.ts";
import type { MentionFileReader } from "../../extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts";
import type { InputEvent } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { PromptShellRunner } from "../../extensions/pi-claude-marketplace/platform/prompt-shell.ts";

type RenderDependencies = Parameters<typeof renderInvocationContent>[1];

const ITEM: ContentItem = { kind: "skills", name: "demo-greet", scope: "user", cwd: "/work" };

/** A mention reader over in-memory regular files. */
function mentionsOf(files: Readonly<Record<string, string>>): MentionFileReader {
  const bytes = (file: string): Uint8Array =>
    new TextEncoder().encode(files[file] ?? assert.fail(`unexpected mention of ${file}`));
  return {
    stat: (file) => Promise.resolve({ isFile: true, size: bytes(file).length }),
    read: (file) => Promise.resolve(bytes(file)),
    homeDir: () => "/home/ada",
  };
}

/** Dependencies over the saved values `values`, which record each option read and token in `calls`. */
function recording(
  values: Readonly<Record<string, string>>,
  files: Readonly<Record<string, string>> = {},
): { readonly calls: unknown[]; readonly dependencies: RenderDependencies } {
  const calls: unknown[] = [];
  const options = resolveOptions({}, { kind: "values", values: new Map(Object.entries(values)) });
  return {
    calls,
    dependencies: {
      host: NODE_PROMPT_SHELL_HOST,
      runShell: () => Promise.reject(new Error("this text must not run a command")),
      optionsOf: (item) => {
        calls.push(item);
        return Promise.resolve({ plugin: "demo@catalog", options });
      },
      token: () => {
        calls.push("token");
        return "0f0f";
      },
      mentions: mentionsOf(files),
    },
  };
}

function content(text: string, overrides: Partial<InvocationContent> = {}): InvocationContent {
  return {
    projectTrusted: false,
    commandName: "demo:greet",
    shell: "bash",
    authored: text,
    substituted: text,
    item: ITEM,
    ...overrides,
  };
}

describe("renderInvocationContent", () => {
  test("a tool call leaves file references alone", async () => {
    // arrange
    const { dependencies } = recording({});

    // act
    const text = await renderInvocationContent(content("@note.md", { authored: undefined }), {
      ...dependencies,
      mentions: mentionsOf({ "/work/note.md": "private" }),
    });

    // assert
    assert.strictEqual(text, "@note.md");
  });

  test("passes only authored images to the typed start", async () => {
    // arrange
    const { dependencies } = recording({});
    const image = { type: "image", data: "AAA=", mimeType: "image/png" } as const;
    const images: NonNullable<InputEvent["images"]> = [];
    const mentions = {
      ...mentionsOf({ "/work/photo.png": "\0", "/work/argument.png": "\0" }),
      image: () => Promise.resolve(image),
    };

    // act
    const text = await renderInvocationContent(
      content("@photo.png @argument.png", { authored: "@photo.png $1", images }),
      { ...dependencies, mentions },
    );

    // assert
    assert.strictEqual(text, "@photo.png @argument.png");
    assert.deepStrictEqual(images, [image]);
  });

  test("a cancellation while a hook is pending prevents shell launch", async () => {
    // arrange
    const { dependencies } = recording({});
    const cancellation = new AbortController();
    const runShell = createPromptShellRunner({
      host: dependencies.host,
      spawn: () => assert.fail("launched a cancelled shell command"),
    });

    // act
    const expanding = renderInvocationContent(content("!`echo hello`"), {
      ...dependencies,
      signal: cancellation.signal,
      runShell,
      preflight: async () => {
        await Promise.resolve();
        cancellation.abort();
        return { kind: "allow" };
      },
    });

    // assert
    await assert.rejects(expanding, {
      name: "ContextInjectionError",
      pattern: "!`echo hello`",
      reason: "interrupted",
      message: 'Shell command interrupted for pattern "!`echo hello`": [Command interrupted]',
    });
  });

  test("passes an already cancelled signal to the runner without a hook", async () => {
    // arrange
    const { dependencies } = recording({});
    const signal = AbortSignal.abort();

    // act
    const expanding = renderInvocationContent(content("!`pwd`"), {
      ...dependencies,
      signal,
      runShell: (request) => {
        assert.strictEqual(request.signal, signal);
        return Promise.resolve({ kind: "interrupted" });
      },
    });

    // assert
    await assert.rejects(expanding, {
      name: "ContextInjectionError",
      pattern: "!`pwd`",
      reason: "interrupted",
      message: 'Shell command interrupted for pattern "!`pwd`": [Command interrupted]',
    });
  });

  test("gives PowerShell the owning scope for output capture and the host environment", async () => {
    // arrange
    const { dependencies } = recording({});
    const item = { ...ITEM, scope: "project" } as const;
    const env = { PATH: "/bin" };
    const launches: unknown[] = [];

    // act
    const text = await renderInvocationContent(
      content("!`echo hello`", { shell: "powershell", item }),
      {
        ...dependencies,
        host: { ...dependencies.host, env },
        runShell: ({ command, shell, cwd, env: childEnv, capture }) => {
          launches.push({
            command,
            shell,
            cwd,
            env: childEnv,
            root: capture?.scopeRoot,
            data: capture?.dataRoot,
          });
          return Promise.resolve({ kind: "exited", code: 0, stdout: "hello", stderr: "", shell });
        },
      },
    );

    // assert
    assert.strictEqual(text, "hello");
    assert.deepStrictEqual(launches, [
      {
        command: "echo hello",
        shell: "powershell",
        cwd: "/work",
        env: { PATH: "/bin" },
        root: "/work/.pi",
        data: "/work/.pi/pi-claude-marketplace/data",
      },
    ]);
  });

  test("passes the selected shell, identity and filled command to the hook", async () => {
    // arrange
    const { dependencies } = recording({ word: "hello" });
    const checks: unknown[] = [];

    // act
    const text = await renderInvocationContent(
      content("!`echo ${user_config.word}`", { shell: "powershell" }),
      {
        ...dependencies,
        preflight: (input) => {
          checks.push(input);
          return Promise.resolve({ kind: "block", reason: "quiet" });
        },
      },
    );

    // assert
    assert.strictEqual(text, "[not run: blocked by hook: quiet]");
    assert.deepStrictEqual(checks, [
      {
        commandName: "demo:greet",
        toolName: "PowerShell",
        command: "echo hello",
        displayCommand: "echo ${user_config.word}",
        index: 1,
      },
    ]);
  });

  test("checks the policy in the invocation directory before running a command", async () => {
    // arrange
    const directories: string[] = [];
    const dependencies = createContentStartDependencies(
      recording({}).dependencies.optionsOf,
      (cwd, trusted) => {
        assert.strictEqual(trusted, false);
        directories.push(cwd);
        return Promise.resolve(true);
      },
    );

    // act
    const text = await renderInvocationContent(content("Status !`echo ok`"), dependencies);

    // assert
    assert.strictEqual(text, "Status [shell command execution disabled by policy]");
    assert.deepStrictEqual(directories, [ITEM.cwd]);
  });

  test("truncates long output without writing through a linked data folder", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "linked-shell-");
    const outside = path.join(cwd, "outside");
    const root = path.join(cwd, ".pi/pi-claude-marketplace");
    await mkdir(outside);
    await mkdir(root, { recursive: true });
    await symlink(outside, path.join(root, "data"), "dir");
    const item = { ...ITEM, cwd, scope: "project" } as const;
    const runShell: PromptShellRunner = () =>
      Promise.resolve({
        kind: "exited",
        code: 0,
        stdout: "x".repeat(30_001),
        stderr: "",
        shell: "bash",
      });

    // act
    const text = await renderInvocationContent(content("!`report`", { item }), {
      ...recording({}).dependencies,
      runShell,
    });

    // assert
    assert.match(text, /^x+\n\n\[Shell output truncated because the file could not be saved\]$/u);
    assert.deepStrictEqual(await readdir(outside), []);
  });

  test("saves long output under the project that owns the command", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "content-shell-");
    const output = "abc".repeat(10_001);
    const item = { ...ITEM, cwd, scope: "project" } as const;
    const runShell: PromptShellRunner = () =>
      Promise.resolve({
        kind: "exited",
        code: 0,
        stdout: output,
        stderr: "",
        shell: "bash",
      });

    // act
    const text = await renderInvocationContent(content("!`echo ok`", { item }), {
      ...recording({}).dependencies,
      runShell,
    });

    // assert
    const file = /Full output saved to: ([^\n]+)/u.exec(text)?.[1];
    assert.ok(file);
    assert.strictEqual(
      path.dirname(file),
      path.join(cwd, ".pi/pi-claude-marketplace/data/_shared/hook-output"),
    );
    assert.strictEqual(await readFile(file, "utf8"), output);
    assert.strictEqual((await stat(file)).mode & 0o777, 0o600);
  });

  test("D-PO2-01: reads no option value and makes no token for a text that names no option", async () => {
    // arrange
    const { calls, dependencies } = recording({ note: "a" });

    // act
    const text = await renderInvocationContent(content("Plain $note."), dependencies);

    // assert
    assert.strictEqual(text, "Plain $note.");
    assert.deepStrictEqual(calls, []);
  });

  test("D-PO2-02: reads the options once and runs nothing that a value holds", async () => {
    // arrange
    const { calls, dependencies } = recording({ note: "!`touch x` $1", other: "b" });

    // act
    const text = await renderInvocationContent(
      content("A: ${user_config.note} B: ${user_config.other}"),
      dependencies,
    );

    // assert
    assert.strictEqual(text, "A: !`touch x` $1 B: b");
    assert.deepStrictEqual(calls, [ITEM, "token"]);
  });

  test("D-PO2-02: fills neither the output of a command nor the content of a mentioned file", async () => {
    // arrange
    const { dependencies } = recording(
      { note: "saved" },
      { "/work/notes.md": "File: ${user_config.note}\n" },
    );
    const commands: string[] = [];
    const runShell: PromptShellRunner = ({ command }) => {
      commands.push(command);
      return Promise.resolve({
        kind: "exited",
        code: 0,
        stdout: "Output: ${user_config.note}",
        stderr: "",
        shell: "bash",
      });
    };

    // act
    const text = await renderInvocationContent(
      content("${user_config.note} !`print ${user_config.note}` @notes.md"),
      { ...dependencies, runShell },
    );

    // assert
    assert.strictEqual(
      text,
      "saved Output: ${user_config.note} @notes.md" +
        '\n\n<file name="/work/notes.md">\nFile: ${user_config.note}\n\n</file>',
    );
    assert.deepStrictEqual(commands, ["print saved"]);
  });

  test("D-PO2-04: attaches the file that a value names, and none that a typed reference names", async () => {
    // arrange
    const { dependencies } = recording(
      { note: "@/work/notes.md !`touch x`" },
      { "/work/notes.md": "Check." },
    );

    // act
    const named = await renderInvocationContent(
      content("Follow ${user_config.note}"),
      dependencies,
    );
    const typed = await renderInvocationContent(
      content("Follow ${user_config.note}", { authored: "Follow $ARGUMENTS" }),
      dependencies,
    );

    // assert
    const value = "Follow @/work/notes.md !`touch x`";
    assert.strictEqual(named, `${value}\n\n<file name="/work/notes.md">\nCheck.\n</file>`);
    assert.strictEqual(typed, value);
  });
});

describe("modelContentFill", () => {
  test("D-PO2-01: reads no option value for a content that names no option, and keeps each text as it is", async () => {
    // arrange
    const { calls, dependencies } = recording({ note: "a" });

    // act
    const fill = await modelContentFill("Plain $note.", ITEM, dependencies);

    // assert
    assert.strictEqual(fill("Part ${user_config.note}"), "Part ${user_config.note}");
    assert.deepStrictEqual(calls, []);
  });

  test("D-PO2-02: reads the options once and fills parts of the content letter for letter", async () => {
    // arrange
    const { calls, dependencies } = recording({ note: "!`touch x` $1 @notes.md", other: "b" });

    // act
    const fill = await modelContentFill(
      "A: ${user_config.note}\nB: ${user_config.other}",
      ITEM,
      dependencies,
    );

    // assert
    assert.deepStrictEqual(
      [fill("B: ${user_config.other}"), fill("A: ${user_config.note}"), fill("Plain.")],
      ["B: b", "A: !`touch x` $1 @notes.md", "Plain."],
    );
    assert.deepStrictEqual(calls, [ITEM, "token"]);
  });

  test("D-PO2-07: rejects before any part is filled when the content names a refused option", async () => {
    // arrange
    const options = resolveOptions(
      { note: { type: "string", title: "Note", description: "A note." } },
      { kind: "unreadable", reason: "a reason" },
    );
    const { dependencies } = recording({});

    // act & assert
    await assert.rejects(
      () =>
        modelContentFill("Plain.\nA: ${user_config.note}", ITEM, {
          ...dependencies,
          optionsOf: () => Promise.resolve({ plugin: "demo@catalog", options }),
        }),
      (error: unknown) => {
        assert.ok(error instanceof RefusedPluginOptionError);
        assert.deepStrictEqual([error.key, error.reason], ["note", "a reason"]);
        return true;
      },
    );
  });
});

describe("isStartRefusal", () => {
  for (const { error, refuses } of [
    { error: new ContextInjectionError("!`a`", "failed", "a failed"), refuses: true },
    { error: new InvocationTooLargeError(5), refuses: true },
    { error: new OptionInCommandError("note"), refuses: true },
    { error: new RefusedPluginOptionError("note", "a reason."), refuses: true },
    { error: new UnreadablePluginOptionsError("demo@catalog", "note"), refuses: true },
    { error: new UnsetPluginOptionError("note", ["Set it."]), refuses: true },
    { error: new ContentOptionsUnavailableError("demo-greet", "a reason."), refuses: true },
    { error: new TypeError("a fault"), refuses: false },
    { error: "a text", refuses: false },
  ]) {
    const kind = error instanceof Error ? error.name : typeof error;
    test(`D-PO2-07: ${refuses ? "takes" : "does not take"} a ${kind} for a refusal`, () => {
      // act
      const refusal = isStartRefusal(error);

      // assert
      assert.strictEqual(refusal, refuses);
    });
  }
});

test("createContentStartDependencies: reads real files, gives a new token each time, and passes the option read on", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "content-fill-");
  const file = path.join(cwd, "SKILL.md");
  await writeFile(file, "Hello.", "utf8");
  const optionsOf: ContentStartDependencies["optionsOf"] = () =>
    Promise.reject(new Error("this case must not read the options"));

  // act
  const dependencies = createContentStartDependencies(optionsOf);

  // assert
  const [first, second] = [dependencies.token(), dependencies.token()];
  assert.match(first, /^[0-9a-f]{32}$/);
  assert.match(second, /^[0-9a-f]{32}$/);
  assert.notStrictEqual(first, second);
  assert.strictEqual(await dependencies.readFile(file), "Hello.");
  assert.deepStrictEqual(
    {
      getAgentDir: dependencies.getAgentDir,
      readFile: dependencies.readFile,
      host: dependencies.host,
      mentions: dependencies.mentions,
      optionsOf: dependencies.optionsOf,
    },
    {
      getAgentDir,
      readFile: STAGED_FILES.readFile,
      host: NODE_PROMPT_SHELL_HOST,
      mentions: NODE_MENTION_FILE_READER,
      optionsOf,
    },
  );
});
