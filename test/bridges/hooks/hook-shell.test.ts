import assert from "node:assert/strict";
import { test } from "node:test";

import {
  hookShell,
  MissingGuardShellError,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts";
import {
  NODE_PROMPT_SHELL_HOST,
  type PromptShellHost,
} from "../../../extensions/pi-claude-marketplace/platform/prompt-shell.ts";

const GIT_BASH = String.raw`C:\Program Files\Git\bin\bash.exe`;
const POWERSHELL = String.raw`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`;
const GUARD = "\n; if (-not $?) { if ($LASTEXITCODE -eq 2) { exit 2 }; exit 1 }";
const DEFAULT_FLAGS = ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command"];
const ARGS = [...DEFAULT_FLAGS, "check\n; if (-not $?) { if ($LASTEXITCODE -eq 2) { exit 2 } }"];

function windows(files: string[], env: NodeJS.ProcessEnv = {}): PromptShellHost {
  return {
    ...NODE_PROMPT_SHELL_HOST,
    platform: "win32",
    env,
    isFile: (file) => files.includes(file),
  };
}

for (const shell of ["bash", undefined]) {
  test(`uses Git Bash on Windows with shell ${String(shell)}`, () => {
    // arrange
    const host = windows([GIT_BASH]);

    // act
    const plan = hookShell("check", { type: "command", shell }, "PreToolUse", host);

    // assert
    assert.deepStrictEqual(plan, { command: "check", args: [], shell: GIT_BASH });
  });
}

test("blocks a tool call when the guard requires Bash and Git Bash is missing", () => {
  // arrange
  const host = windows([]);

  // act & assert
  assert.throws(
    () => hookShell("check", { type: "command", shell: "bash" }, "PreToolUse", host),
    MissingGuardShellError,
  );
});

test("refuses an explicit bash hook when Git Bash is missing", () => {
  // arrange
  const host = windows([]);

  // act & assert
  assert.throws(
    () => hookShell("check", { type: "command", shell: "bash" }, "UserPromptSubmit", host),
    {
      name: "Error",
      message:
        "This hook requires Git Bash. Install Git for Windows or set CLAUDE_CODE_GIT_BASH_PATH.",
    },
  );
});

test("uses PowerShell 7 on the absolute search path when Git Bash is absent", () => {
  // arrange
  const program = String.raw`D:\tools\pwsh.exe`;
  const host = windows([program, "pwsh.exe"], { PATH: String.raw`.;D:\tools` });

  // act
  const plan = hookShell("check", { type: "command" }, "PreToolUse", host);

  // assert
  assert.strictEqual(plan.command, program);
  assert.strictEqual(plan.shell, false);
  assert.strictEqual(plan.blockWithoutBash, true);
  assert.deepStrictEqual(plan.args.slice(0, -1), DEFAULT_FLAGS);
  const script = plan.args.at(-1) ?? "";
  assert.ok(script.startsWith("check" + GUARD));
  assert.match(script, /StartOffset -ge 5/);
  assert.match(script, /CommandExpressionAst/);
  assert.match(script, /SubExpressionAst/);
  assert.match(script, /StringConstantExpressionAst/);
  assert.match(script, /if \(\$hookOnlyStrings\) \{ exit 127 \}$/);
});

for (const { event, handler, block, args } of [
  {
    event: "PreToolUse",
    handler: { shell: "powershell" },
    block: true,
    args: [...DEFAULT_FLAGS, "check" + GUARD],
  },
  { event: "PreToolUse", handler: { onFailure: "continue" }, block: false, args: ARGS },
  { event: "UserPromptSubmit", handler: {}, block: false, args: ARGS },
] as const) {
  test(`uses Windows PowerShell for ${event} with ${JSON.stringify(handler)} when it is the only shell`, () => {
    // arrange
    const host = windows([]);

    // act
    const plan = hookShell("check", { type: "command", ...handler }, event, host);

    // assert
    assert.deepStrictEqual(plan, {
      command: POWERSHELL,
      args,
      shell: false,
      powerShell: true,
      blockWithoutBash: block,
    });
  });
}

for (const value of ["1", "true", "YES", "on"]) {
  test(`leaves Windows PowerShell policy in force when the user sets ${value}`, () => {
    // arrange
    const host = windows([], { CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY: value });

    // act
    const plan = hookShell("check", { type: "command" }, "UserPromptSubmit", host);

    // assert
    assert.deepStrictEqual(plan.args, [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "check\n; if (-not $?) { if ($LASTEXITCODE -eq 2) { exit 2 } }",
    ]);
  });
}

test("rewrites only braced path variables before PowerShell reads the hook", () => {
  // arrange
  const host = windows([]);
  const script =
    '& "${CLAUDE_PLUGIN_ROOT}/guard.ps1" ${CLAUDE_PLUGIN_DATA} ${CLAUDE_PROJECT_DIR} $CLAUDE_PROJECT_DIR ${CLAUDE_SESSION_ID}';

  // act
  const plan = hookShell(script, { type: "command", shell: "powershell" }, "PreToolUse", host);

  // assert
  assert.deepStrictEqual(plan.args, [
    ...DEFAULT_FLAGS,
    '& "${env:CLAUDE_PLUGIN_ROOT}/guard.ps1" ${env:CLAUDE_PLUGIN_DATA} ${env:CLAUDE_PROJECT_DIR} $CLAUDE_PROJECT_DIR ${CLAUDE_SESSION_ID}' +
      GUARD,
  ]);
});

test("uses pwsh directly on Linux even when a shell prefix is set", () => {
  // arrange
  const host = {
    ...NODE_PROMPT_SHELL_HOST,
    platform: "linux",
    env: { CLAUDE_CODE_SHELL_PREFIX: "wrapper" },
  } satisfies PromptShellHost;

  // act
  const plan = hookShell(
    "check",
    { type: "command", shell: "powershell" },
    "UserPromptSubmit",
    host,
  );

  // assert
  assert.deepStrictEqual(plan, {
    command: "pwsh",
    args: ARGS,
    shell: false,
    powerShell: true,
    blockWithoutBash: false,
  });
});

test("passes a quoted command to the prefix as one argument", () => {
  // arrange
  const host = {
    ...NODE_PROMPT_SHELL_HOST,
    platform: "darwin",
    env: { CLAUDE_CODE_SHELL_PREFIX: "wrap -v" },
  } satisfies PromptShellHost;

  // act
  const plan = hookShell(
    "echo 'one'; echo $HOME",
    { type: "command", shell: "bash" },
    "UserPromptSubmit",
    host,
  );

  // assert
  assert.deepStrictEqual(plan, {
    command: "wrap -v 'echo '\\''one'\\''; echo $HOME'",
    args: [],
    shell: true,
  });
});

for (const shell of ["/usr/local/bin/pwsh", String.raw`C:\Windows\PowerShell.EXE`]) {
  test(`identifies a custom PowerShell path at ${shell} without changing the command`, () => {
    // arrange
    const host = windows([]);

    // act
    const plan = hookShell("check", { type: "command", shell }, "SessionStart", host);

    // assert
    assert.deepStrictEqual(plan, { command: "check", args: [], shell, powerShell: true });
  });
}

test("uses the system shell for a non-string shell setting when Windows lacks Git Bash", () => {
  // arrange
  const host = windows([]);

  // act
  const plan = hookShell("check", { type: "command", shell: false }, "SessionStart", host);

  // assert
  assert.deepStrictEqual(plan, { command: "check", args: [], shell: true });
});

test("passes a custom shell path to the launcher", () => {
  // arrange
  const host = { ...NODE_PROMPT_SHELL_HOST, platform: "linux", env: {} } satisfies PromptShellHost;

  // act
  const plan = hookShell("check", { type: "command", shell: "/bin/zsh" }, "PreToolUse", host);

  // assert
  assert.deepStrictEqual(plan, { command: "check", args: [], shell: "/bin/zsh" });
});
