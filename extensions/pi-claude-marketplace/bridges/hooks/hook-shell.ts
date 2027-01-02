import path from "node:path";

import {
  NODE_PROMPT_SHELL_HOST,
  windowsGitBash,
  type PromptShellHost,
} from "../../platform/prompt-shell.ts";
import { upstreamFlagIsTrue } from "../../shared/upstream-flag.ts";

import type { BucketAEvent } from "../../domain/components/hook-events.ts";
import type { HookHandlerEntry } from "../../domain/components/hooks.ts";
import type { SpawnPlan } from "./spawn-helpers.ts";

/** The hook must guard a tool call but its requested Bash is missing. */
export class MissingGuardShellError extends Error {
  override readonly name = "MissingGuardShellError";
}

// A failed native program can set LASTEXITCODE to 2. PowerShell otherwise
// reports a generic failure and loses the hook's request to block.
const KEEP_BLOCK = "\n; if (-not $?) { if ($LASTEXITCODE -eq 2) { exit 2 } }";

// In PowerShell a quoted path can print the path and exit successfully.
// Check the statements of the original hook only. A command inside a
// subexpression can run a program, even inside a double-quoted string.
function requireProgram(length: number): string {
  return `
$hookOnlyStrings = $false
try {
  foreach ($hookStatement in $MyInvocation.MyCommand.ScriptBlock.Ast.EndBlock.Statements) {
    if ($hookStatement.Extent.StartOffset -ge ${length}) { break }
    $hookOnlyStrings = $false
    if ($hookStatement.PipelineElements.Count -ne 1) { break }
    $hookElement = $hookStatement.PipelineElements[0]
    if ($hookElement -isnot [System.Management.Automation.Language.CommandExpressionAst]) { break }
    $hookExpr = $hookElement.Expression
    if ($hookExpr -is [System.Management.Automation.Language.ExpandableStringExpressionAst]) {
      foreach ($hookItem in $hookExpr.NestedExpressions) {
        if ($hookItem -is [System.Management.Automation.Language.SubExpressionAst]) { return }
      }
    } elseif ($hookExpr -isnot [System.Management.Automation.Language.StringConstantExpressionAst]) { break }
    $hookOnlyStrings = $true
  }
} catch { $hookOnlyStrings = $false }
if ($hookOnlyStrings) { exit 127 }`;
}

function powerShellCommand(command: string, guard: boolean, implicit: boolean): string {
  const script = command.replaceAll(
    /\$\{(CLAUDE_PROJECT_DIR|CLAUDE_PLUGIN_ROOT|CLAUDE_PLUGIN_DATA)\}/g,
    "$${env:$1}",
  );
  if (!guard) {
    return script + KEEP_BLOCK;
  }

  // A successful final statement in the wrapper would hide a native failure.
  const checked = script + "\n; if (-not $?) { if ($LASTEXITCODE -eq 2) { exit 2 }; exit 1 }";

  return implicit ? checked + requireProgram(script.length) : checked;
}

function powerShellArgs(env: NodeJS.ProcessEnv, script: string): string[] {
  const respectPolicy = upstreamFlagIsTrue("CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY", env);
  return [
    "-NoProfile",
    "-NonInteractive",
    ...(respectPolicy ? [] : ["-ExecutionPolicy", "Bypass"]),
    "-Command",
    script,
  ];
}

function powerShell(host: PromptShellHost): string {
  if (host.platform !== "win32") {
    return "pwsh";
  }

  const folders = (host.env.PATH ?? "").split(";").map((dir) => dir.replaceAll('"', ""));
  const modern = folders
    .filter((dir) => path.win32.isAbsolute(dir))
    .map((dir) => path.win32.join(dir, "pwsh.exe"))
    .find((file) => host.isFile(file));

  return (
    modern ??
    path.win32.join(
      host.env.SystemRoot ?? String.raw`C:\Windows`,
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe",
    )
  );
}

/** Chooses an interpreter for a command hook without an argument list. */
export function hookShell(
  command: string,
  handler: HookHandlerEntry,
  event: BucketAEvent,
  host: PromptShellHost = NODE_PROMPT_SHELL_HOST,
): SpawnPlan {
  const bash = host.platform === "win32" ? windowsGitBash(host) : true;
  const missing = bash === undefined;
  const blockWithoutBash = missing && event === "PreToolUse" && handler.onFailure === undefined;
  if (handler.shell === "powershell" || (missing && handler.shell === undefined)) {
    return {
      command: powerShell(host),
      args: powerShellArgs(
        host.env,
        powerShellCommand(command, blockWithoutBash, handler.shell === undefined),
      ),
      shell: false,
      powerShell: true,
      blockWithoutBash,
    };
  }

  if (missing && handler.shell === "bash") {
    const message =
      "This hook requires Git Bash. Install Git for Windows or set CLAUDE_CODE_GIT_BASH_PATH.";
    throw blockWithoutBash ? new MissingGuardShellError(message) : new Error(message);
  }

  const prefix = host.env.CLAUDE_CODE_SHELL_PREFIX;
  const escapedQuote = String.raw`'\''`;
  const wrapped = prefix ? `${prefix} '${command.replaceAll("'", escapedQuote)}'` : command;
  const shell =
    typeof handler.shell === "string" && handler.shell !== "bash" ? handler.shell : (bash ?? true);

  if (
    typeof shell === "string" &&
    /^(?:pwsh|powershell)(?:\.exe)?$/i.test(path.win32.basename(shell))
  ) {
    return { command: wrapped, args: [], shell, powerShell: true };
  }

  return { command: wrapped, args: [], shell };
}
