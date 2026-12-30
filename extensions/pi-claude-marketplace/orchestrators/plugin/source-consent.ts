import { realpath } from "node:fs/promises";
import { homedir } from "node:os";

import { locationsFor } from "../../persistence/locations.ts";
import { producerApproval, type ProducerTarget } from "../../persistence/source-approvals.ts";
import { NODE_PROCESS_HOST, type ProcessSpawn } from "../../platform/process-run.ts";
import { NODE_PROMPT_SHELL_SPAWN } from "../../platform/prompt-shell.ts";
import { helperHeaders, producerDirectory } from "../../platform/source-command.ts";
import { copySourceDirectory } from "../../platform/source-directory.ts";

/** Only a direct command in Pi's terminal can ask about its own target. */
export interface ConfirmSource {
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: ProducerTarget["scope"];
  readonly confirm: (title: string, message: string) => Promise<boolean>;
}

export interface SourceRequest extends ProducerTarget {
  readonly confirmSource?: ConfirmSource;
  readonly signal?: AbortSignal;
}

export interface Producer extends SourceRequest {
  readonly timeout?: number;
  readonly mode?: string;
}

export interface Helper extends SourceRequest {
  readonly url: string;
  readonly strict?: boolean;
}

// The same Node spawn backs both contracts. This run always closes stdin.
const LAUNCHER = { spawn: NODE_PROMPT_SHELL_SPAWN as ProcessSpawn, host: NODE_PROCESS_HOST };
const REFUSAL = "The plugin source command needs your approval.";
const WARNING = "It runs with your permissions and can access files and the network.";

function eligible(request: SourceRequest): ConfirmSource {
  const { confirmSource, scope, plugin, marketplace, command } = request;
  if (
    confirmSource?.plugin !== plugin ||
    confirmSource.marketplace !== marketplace ||
    confirmSource.scope !== scope ||
    !/^[ -~]{1,500}$/u.test(command) ||
    command.includes("    ") ||
    request.signal?.aborted === true
  ) {
    throw new Error(REFUSAL);
  }

  return confirmSource;
}

async function approve(request: Producer | Helper): Promise<void> {
  const { confirm } = eligible(request);
  const bound = { ...request };
  const { plugin, marketplace, command } = bound;
  const scopeRoot = await realpath(bound.scopeRoot);
  const approval = "url" in bound ? undefined : await producerApproval({ ...bound, scopeRoot });
  const details = [command];
  if ("url" in bound) {
    const url = new URL(bound.url);
    details.push(url.origin + url.pathname + (url.search === "" ? "" : "?[redacted]"));
  } else if (approval?.matches === true) {
    // Pi does not identify the author of a slash command. Even a match needs a fresh answer.
    details.push("You approved this command before.");
  }

  const title = `Run this command for ${plugin}@${marketplace}?`;
  if (!(await confirm(title, [...details, WARNING].join("\n")))) {
    throw new Error(REFUSAL);
  }

  if (
    eligible(request).confirm !== confirm ||
    JSON.stringify(bound) !== JSON.stringify(request) ||
    (await realpath(request.scopeRoot)) !== scopeRoot
  ) {
    throw new Error(REFUSAL);
  }

  await approval?.remember();
}

/** Copies an approved producer's output into the operation's own staging directory. */
export async function materializeCommand(request: Producer, tree: string): Promise<string> {
  const bound = { ...request };
  await approve(request);
  const directory = await producerDirectory({
    ...bound,
    home: homedir(),
    env: process.env,
    launcher: LAUNCHER,
  });
  return copySourceDirectory(directory, tree, bound.cwd, bound.signal);
}

/** Asks for each archive helper run. The caller has already checked the destination. */
export async function sourceHelperHeaders(request: Helper): Promise<Record<string, string>> {
  if (request.strict !== false) {
    throw new Error(REFUSAL);
  }

  const bound = { ...request };
  await approve(request);
  return helperHeaders({
    ...bound,
    agentDir: locationsFor("user", bound.cwd).scopeRoot,
    env: process.env,
    launcher: LAUNCHER,
  });
}
