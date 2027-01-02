import assert from "node:assert/strict";
import { test } from "node:test";

import { startMonitorProcess } from "../../extensions/pi-claude-marketplace/platform/monitor-process.ts";

import { createProcessFake } from "./process-fake.ts";

import type { ProcessHost } from "../../extensions/pi-claude-marketplace/platform/process-run.ts";

function monitor(platform: NodeJS.Platform = "linux", env: NodeJS.ProcessEnv = {}) {
  const control = createProcessFake(42);
  const lines: string[] = [];
  const signals: Array<[number, string]> = [];
  const host: ProcessHost = {
    platform,
    isFile: () => assert.fail("unexpected file lookup"),
    signalGroup: (pid, signal) => {
      signals.push([pid, signal]);
    },
  };
  const { stop } = startMonitorProcess(
    {
      command: 'watch "${CLAUDE_PLUGIN_ROOT}" "$CLAUDE_PLUGIN_ROOT"',
      cwd: "/work",
      root: "/plugin dir",
      onLine: (line) => {
        lines.push(line);
      },
    },
    { spawn: control.spawn, host },
    env,
  );
  return { control, lines, signals, stop };
}

test("the monitor gets the session directory and its root without option, login or telemetry secrets", async () => {
  // arrange
  const env = {
    PATH: "/bin",
    CLAUDE_PLUGIN_ROOT: "/stale",
    CLAUDE_PLUGIN_OPTION_PASSWORD: "option",
    CLAUDE_CODE_OAUTH_TOKEN: "login",
    OTEL_HEADERS: "telemetry",
  };

  // act
  const { control, stop } = monitor("linux", env);
  control.close(0);
  await stop();

  // assert
  assert.deepStrictEqual(control.launches(), [
    [
      "/bin/sh",
      ["-c", 'watch "${CLAUDE_PLUGIN_ROOT}" "$CLAUDE_PLUGIN_ROOT"'],
      {
        cwd: "/work",
        env: { PATH: "/bin", CLAUDE_PLUGIN_ROOT: "/plugin dir" },
        shell: false,
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
        windowsHide: true,
      },
    ],
  ]);
  assert.equal(env.CLAUDE_PLUGIN_OPTION_PASSWORD, "option");
});

for (const [env, root] of [
  [{}, "C:\\Windows"],
  [{ SystemRoot: "D:\\System", claude_plugin_option_key: "private" }, "D:\\System"],
] as const) {
  test(`on Windows the monitor uses the command interpreter in ${root}`, async () => {
    // arrange
    const { control, stop } = monitor("win32", env);

    // act
    control.close(0);
    await stop();

    // assert
    assert.deepStrictEqual(control.launches(), [
      [
        root + "\\System32\\cmd.exe",
        ["/d", "/s", "/c", 'watch "%CLAUDE_PLUGIN_ROOT%" "%CLAUDE_PLUGIN_ROOT%"'],
        {
          cwd: "/work",
          env: {
            ...("SystemRoot" in env && { SystemRoot: root }),
            CLAUDE_PLUGIN_ROOT: "/plugin dir",
          },
          shell: false,
          stdio: ["ignore", "pipe", "pipe"],
          detached: false,
          windowsHide: true,
        },
      ],
    ]);
  });
}

test("streams complete UTF-8 stdout lines and delivers the last partial line on exit", async () => {
  // arrange
  const { control, lines, stop } = monitor();
  const bytes = Buffer.from("🪲");

  // act
  control.writeStderr("private\n");
  control.writeStdout(bytes.subarray(0, 1));
  control.writeStdout(bytes.subarray(1));
  control.writeStdout("\r");
  control.writeStdout("\nsecond\nlast");
  const beforeExit = [...lines];
  control.close(0);
  await stop();

  // assert
  assert.deepStrictEqual(beforeExit, ["🪲", "second"]);
  assert.deepStrictEqual(lines, ["🪲", "second", "last"]);
});

test("bounds a long line without splitting a Unicode character or dropping the next line", async () => {
  // arrange
  const { control, lines, stop } = monitor();
  const prefix = "x".repeat(65_535);

  // act
  control.writeStdout(prefix + "🪲");
  control.writeStdout("more\nnext\n");
  control.close(0);
  await stop();

  // assert
  assert.deepStrictEqual(lines, [prefix, "next"]);
});

test("stopping twice suppresses late output and escalates once even after the shell exits", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { control, lines, signals, stop } = monitor();
  control.writeStdout("early\n");

  // act
  const first = stop();
  const second = stop();
  control.writeStdout("late\n");
  control.close(null);
  t.mock.timers.tick(250);
  t.mock.timers.tick(250);
  await Promise.all([first, second]);

  // assert
  assert.deepStrictEqual(lines, ["early"]);
  assert.deepStrictEqual(signals, [
    [42, "SIGTERM"],
    [42, "SIGKILL"],
  ]);
});

test("a failed launch can be stopped without sending output to Pi", async () => {
  // arrange
  const { control, lines, stop } = monitor();

  // act
  control.close(127);
  await stop();

  // assert
  assert.deepStrictEqual(lines, []);
});
