import path from "node:path";

import { withoutRemovedVariables } from "../shared/subprocess-env.ts";

import { runProcess, type ProcessLauncher } from "./process-run.ts";

export interface ShellRequest {
  readonly command: string;
  readonly env: NodeJS.ProcessEnv;
  readonly launcher: ProcessLauncher;
  readonly signal?: AbortSignal | undefined;
}

async function runShell(request: ShellRequest, cwd: string, timeoutMs: number): Promise<string> {
  const { launcher, command, signal } = request;
  const windows = launcher.host.platform === "win32";
  const run = await runProcess(launcher, {
    command: windows
      ? path.win32.join(request.env.SystemRoot ?? String.raw`C:\Windows`, "System32", "cmd.exe")
      : "/bin/sh",
    args: windows ? ["/d", "/s", "/c", command] : ["-c", command],
    cwd,
    env: request.env,
    timeoutMs,
    signal,
    killGraceMs: 500,
    stdout: { keep: "head", limit: 65536 },
    stderr: { keep: "head", limit: 4096 },
    windowsHide: true,
  });
  if (run.code !== 0 || run.timedOut || run.truncated !== undefined || signal?.aborted === true) {
    throw new Error("The plugin source command failed.");
  }

  return run.stdout;
}

/** Runs an approved producer and reads its single directory line. */
export async function producerDirectory(
  request: ShellRequest & {
    readonly home: string;
    readonly timeout?: number;
    readonly mode?: string;
  },
): Promise<string> {
  const { timeout = 60, mode = "copy" } = request;
  if (mode !== "copy" || !Number.isInteger(timeout) || timeout < 1 || timeout > 600) {
    throw new Error("Invalid plugin source command options.");
  }

  const output = await runShell(request, request.home, timeout * 1000);
  const directory = output.replace(/\r?\n$/u, "");
  if (
    !path.isAbsolute(directory) ||
    /(?:^[\\/]{2})|[\r\n]/u.test(directory) ||
    directory.includes("\0")
  ) {
    throw new Error("The command must print one absolute local directory.");
  }

  return directory;
}

function isHeaders(headers: unknown): headers is Record<string, string> {
  return (
    headers !== null &&
    typeof headers === "object" &&
    !Array.isArray(headers) &&
    Object.values(headers).every((header) => typeof header === "string")
  );
}

function scrubbedEnvironment(request: ShellRequest): NodeJS.ProcessEnv {
  const filtered = withoutRemovedVariables(request.env, request.launcher.host.platform);
  return Object.fromEntries(
    Object.entries(filtered).filter(
      ([name, value]) =>
        !/token|credential|secret|pass(?:word|wd|file)|key|auth|cookie|proxy|^CLAUDE_CODE_PLUGIN_/iu.test(
          name,
        ) &&
        !/(?:^|_)(?:pat|pwd|dsn|url|uri|connection_?string)(?:_|$)/iu.test(name) &&
        !/^[a-z][a-z0-9+.-]*:\/\/[^/\s]*@/iu.test(value ?? ""),
    ),
  );
}

/** Only a helper declared in user settings inherits the user's credentials. */
export async function helperHeaders(
  request: ShellRequest & { readonly agentDir: string } & (
      | { readonly plugin: string; readonly url: string }
      | {
          readonly marketplaceScope: "user" | "project";
          readonly marketplaceName: string | undefined;
          readonly marketplaceUrl: string;
        }
    ),
): Promise<Record<string, string>> {
  const env =
    "marketplaceScope" in request && request.marketplaceScope === "user"
      ? { ...request.env }
      : scrubbedEnvironment(request);
  if ("plugin" in request) {
    env.CLAUDE_CODE_PLUGIN_NAME = request.plugin;
    env.CLAUDE_CODE_PLUGIN_ARCHIVE_URL = request.url;
  } else {
    env.CLAUDE_CODE_MARKETPLACE_URL = request.marketplaceUrl;
    if (request.marketplaceName === undefined) {
      delete env.CLAUDE_CODE_MARKETPLACE_NAME;
    } else {
      env.CLAUDE_CODE_MARKETPLACE_NAME = request.marketplaceName;
    }
  }

  const output = await runShell({ ...request, env }, request.agentDir, 10000);
  let headers: unknown;
  try {
    headers = JSON.parse(output);
  } catch {
    // A parse error can include the helper's output.
    throw new Error("The archive helper did not return valid JSON.");
  }

  if (!isHeaders(headers)) {
    throw new Error("The archive helper must return an object of string headers.");
  }

  return headers;
}

/** D-CPL21-05. Failure leaves the static headers in place. Never log command output. */
export async function mcpHelperHeaders(
  request: ShellRequest & {
    readonly pluginRoot: string;
    readonly name: string;
    readonly url: string;
  },
): Promise<Record<string, string>> {
  const env = withoutRemovedVariables(request.env, request.launcher.host.platform);
  delete env.CLAUDE_PLUGIN_DATA;
  env.CLAUDE_PLUGIN_ROOT = request.pluginRoot;
  env.CLAUDE_CODE_MCP_SERVER_NAME = request.name;
  env.CLAUDE_CODE_MCP_SERVER_URL = request.url;
  try {
    const output = await runShell({ ...request, env }, request.pluginRoot, 10000);
    const headers: unknown = JSON.parse(output);
    return isHeaders(headers) ? Object.fromEntries(new Headers(headers)) : {};
  } catch {
    return {};
  }
}
