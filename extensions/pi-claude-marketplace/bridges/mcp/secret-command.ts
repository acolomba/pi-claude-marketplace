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
// come from this machine, and they are quoted. The backslash before `$` and
// before a backquote is for Git Bash, which reads both in double quotes.
//
// Pi can run on Bun, whose executable does not run the program as Node does. The
// command then names `node`, which the shell finds in PATH.

import { fileURLToPath } from "node:url";

import {
  decodeSecretField,
  encodeSecretField,
  type SecretField,
} from "../../domain/secret-field.ts";

/** What the command text depends on, beside the field. */
export interface ShellHost {
  readonly execPath: string;
  readonly bun: boolean;
  readonly windows: boolean;
}

const PROGRAM = fileURLToPath(new URL("../../print-option.ts", import.meta.url));

const THIS_HOST: ShellHost = {
  execPath: process.execPath,
  bun: process.versions.bun !== undefined,
  windows: process.platform === "win32",
};

function quotedPath(file: string, windows: boolean): string {
  if (windows) {
    const escaped = file.replaceAll("\\", "/").replaceAll(/[$`]/g, String.raw`\$&`);
    return `"${escaped}"`;
  }

  const escaped = file.replaceAll("'", String.raw`'\''`);
  return `'${escaped}'`;
}

/** The `env` or `headers` value whose command prints `field`. */
export function secretFieldCommand(field: SecretField, host: ShellHost = THIS_HOST): string {
  const node = host.bun ? "node" : host.execPath;
  const program = [node, PROGRAM].map((file) => quotedPath(file, host.windows)).join(" ");
  return `!${program} ${encodeSecretField(field)}`;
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
