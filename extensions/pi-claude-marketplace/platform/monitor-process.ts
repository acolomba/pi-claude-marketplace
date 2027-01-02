import path from "node:path";

import { withoutRemovedVariables } from "../shared/subprocess-env.ts";

import {
  NODE_PROCESS_HOST,
  runProcess,
  type ProcessLauncher,
  type ProcessSpawn,
} from "./process-run.ts";
import { NODE_PROMPT_SHELL_SPAWN } from "./prompt-shell.ts";

const MAX_LINE_LENGTH = 65_536;
// The shell binding is Node's spawn. The shared launcher also uses it for taskkill on Windows.
const LAUNCHER = { host: NODE_PROCESS_HOST, spawn: NODE_PROMPT_SHELL_SPAWN as ProcessSpawn };

export interface MonitorRequest {
  readonly command: string;
  readonly cwd: string;
  readonly root: string;
  readonly onLine: (line: string) => void;
}

function monitorEnvironment(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  root: string,
): NodeJS.ProcessEnv {
  const entries = Object.entries(withoutRemovedVariables(env, platform));
  const filtered = entries.filter(([name]) => !/^CLAUDE_PLUGIN_(?:OPTION_|ROOT$)/iu.test(name));
  return { ...Object.fromEntries(filtered), CLAUDE_PLUGIN_ROOT: root };
}

// Keep a bounded prefix even if the monitor never writes a newline.
function monitorLines(
  onLine: MonitorRequest["onLine"],
  signal: AbortSignal,
): (text: string, end: boolean) => void {
  let pending = "";
  return (text, end) => {
    if (signal.aborted) {
      return;
    }

    const chunk = pending + text;
    const tail = chunk.lastIndexOf("\n") + 1;
    pending = chunk.slice(tail, tail + MAX_LINE_LENGTH);
    if (tail > 0) {
      for (const line of chunk.slice(0, tail - 1).split("\n")) {
        onLine(line.slice(0, MAX_LINE_LENGTH).replace(/[\r\uD800-\uDBFF]$/u, ""));
      }
    }

    if (end && pending !== "") {
      onLine(pending.replace(/[\r\uD800-\uDBFF]$/u, ""));
    }
  };
}

/** Starts one session monitor and stops its process tree on request. */
export function startMonitorProcess(
  input: MonitorRequest,
  launcher: ProcessLauncher = LAUNCHER,
  env: NodeJS.ProcessEnv = process.env,
): { readonly stop: () => Promise<void> } {
  const controller = new AbortController();
  const { signal } = controller;
  const { platform } = launcher.host;
  const windows = platform === "win32";
  const write = monitorLines(input.onLine, signal);
  const done = runProcess(launcher, {
    command: windows
      ? path.win32.join(env.SystemRoot ?? String.raw`C:\Windows`, "System32", "cmd.exe")
      : "/bin/sh",
    args: windows
      ? [
          "/d",
          "/s",
          "/c",
          input.command.replaceAll(
            /\$\{CLAUDE_PLUGIN_ROOT\}|\$CLAUDE_PLUGIN_ROOT\b/gu,
            "%CLAUDE_PLUGIN_ROOT%",
          ),
        ]
      : ["-c", input.command],
    cwd: input.cwd,
    env: monitorEnvironment(env, platform, input.root),
    timeoutMs: null,
    killGraceMs: 250,
    signal,
    stdout: { keep: "head", limit: 0, onText: write },
    stderr: { keep: "head", limit: 0 },
    windowsHide: true,
  });
  return {
    stop: async () => {
      controller.abort();
      await done;
    },
  };
}
