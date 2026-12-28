// bridges/mcp/secret-command.ts
//
// D-PO5-02: the text of an `env` or `headers` value that gives a server a
// secret. A value that starts with one `!` is a command for pi-mcp-adapter: it
// runs the rest in a shell at each connect and takes the output as the value.
// It uses `/bin/sh`, and on Windows Git Bash, or cmd.exe where there is no Git
// Bash.
//
// The command starts `print-option.ts` with one argument, which says what to
// print (`domain/secret-field.ts`). The argument has letters, digits, `-`, and
// `_` only, so no text of a plugin's manifest reaches the shell. The two paths
// come from this machine, and they are quoted.
//
// On Windows, the command does not know its shell. Double quotes work in both
// shells, but Git Bash replaces `$NAME` and a backquote in them, and cmd.exe
// replaces `%NAME%`, and no escape means the same to both. So a command does not
// show such a path of the program. Node then loads the program from an address
// in base64url. For such a path of Node itself, the command needs another Node.
//
// Pi can run on Bun, whose executable does not run the program as Node does, so
// the command needs another Node then too. On a POSIX system it names `node`,
// which the shell finds in PATH. On Windows it never does: cmd.exe looks for a
// name in the current folder first, and a `node.bat` of a project would run there.
// So the command names the full path of a `node.exe` that this module found
// (D-PL9-18). When there is none, it names the place where the installer of Node
// puts it. The server does not connect until a Node is there.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  decodeSecretField,
  encodeSecretField,
  type SecretField,
} from "../../domain/secret-field.ts";
import { windowsPathDirectories } from "../../platform/process-run.ts";

/** What the command text depends on, beside the field. */
export interface ShellHost {
  readonly execPath: string;
  /** The path of `print-option.ts`. */
  readonly program: string;
  readonly bun: boolean;
  readonly windows: boolean;
  /** Holds the PATH that Windows searches for Node. */
  readonly env: NodeJS.ProcessEnv;
  readonly fileExists: (file: string) => boolean;
}

const THIS_HOST: ShellHost = {
  execPath: process.execPath,
  program: fileURLToPath(new URL("../../print-option.ts", import.meta.url)),
  bun: process.versions.bun !== undefined,
  windows: process.platform === "win32",
  env: process.env,
  fileExists: existsSync,
};

/** Where the installer of Node puts it. Only an administrator can write there. */
const INSTALLED_WINDOWS_NODE = "C:/Program Files/nodejs/node.exe";

/**
 * What a Windows shell can replace in double quotes: a backquote, two `%`, and
 * each `$`, except one at the end of a name, which Git Bash leaves as it is.
 */
const REPLACED_ON_WINDOWS = /`|%.*%|\$(?![/. ])/;

function quotedPosixPath(file: string): string {
  const escaped = file.replaceAll("'", String.raw`'\''`);
  return `'${escaped}'`;
}

/** `file` in double quotes, or nothing when a Windows shell can read another path there. */
function quotedWindowsPath(file: string): string | undefined {
  const written = file.replaceAll("\\", "/");
  return REPLACED_ON_WINDOWS.test(written) ? undefined : `"${written}"`;
}

/**
 * The arguments that make Node load the program `file`, whose path no shell
 * sees. The word after the code has the place of the path, so the program finds
 * its own argument where it always does.
 */
function loadedProgram(file: string): string {
  const address = Buffer.from(pathToFileURL(file, { windows: true }).href).toString("base64url");
  return `-e "import(Buffer.from('${address}','base64url').toString())" print-option`;
}

/** The full path of a Node, in double quotes: the one that runs Pi, or one in PATH. */
function quotedWindowsNode({ execPath, bun, env, fileExists }: ShellHost): string {
  const own = bun ? undefined : quotedWindowsPath(execPath);
  return (
    own ??
    windowsPathDirectories(env)
      .map((directory) => path.win32.join(directory, "node.exe"))
      .filter((file) => fileExists(file))
      .map(quotedWindowsPath)
      .find((quoted) => quoted !== undefined) ??
    `"${INSTALLED_WINDOWS_NODE}"`
  );
}

/** The start of the command, up to the argument of the program. */
function programCall(host: ShellHost): string {
  const { execPath, program, bun, windows } = host;
  if (windows) {
    return `${quotedWindowsNode(host)} ${quotedWindowsPath(program) ?? loadedProgram(program)}`;
  }

  return `${quotedPosixPath(bun ? "node" : execPath)} ${quotedPosixPath(program)}`;
}

/** The `env` or `headers` value whose command prints `field`. */
export function secretFieldCommand(field: SecretField, host: ShellHost = THIS_HOST): string {
  return `!${programCall(host)} ${encodeSecretField(field)}`;
}

/**
 * The field of a command that `secretFieldCommand` wrote, or nothing for any
 * other value. The last word of the command tells it, so a command that names
 * another path of Node or of the program is still one of ours.
 */
export function secretFieldOf(value: unknown): SecretField | undefined {
  return typeof value === "string" && value.startsWith("!")
    ? decodeSecretField(value.slice(value.lastIndexOf(" ") + 1))
    : undefined;
}
