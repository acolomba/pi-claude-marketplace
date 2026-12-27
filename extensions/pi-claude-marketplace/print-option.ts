// print-option.ts
//
// D-PO5-02: a program of its own, and no entry of the extension. pi-mcp-adapter
// starts it when it connects a server whose `env` names a secret, and the output
// is the text of that value (`bridges/mcp/secret-command.ts`). Its one argument
// says what to print and where the user's two files are
// (`domain/secret-field.ts`).
//
// pi-mcp-adapter drops the error output of the program, and another caller may
// not. The error of a JSON parser and the error of a write can hold a piece of a
// secret. So every failure ends with exit code 1 and not one character on either
// stream, and the server then does not connect.
//
// Pi stands still while the program runs, so it loads few modules: no parser of a
// manifest, and nothing that writes a file.

import { readFileSync, writeSync } from "node:fs";

import { decodeSecretField, secretFieldText } from "./domain/secret-field.ts";

const STANDARD_OUTPUT = 1;

/** The text of `file`, or nothing when it cannot be read. */
function storeText(file: string): string | undefined {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}

/** Writes the whole of `text`. One call can write a part of it only. */
function print(text: string): void {
  let rest = Buffer.from(text, "utf8");
  while (rest.length > 0) {
    rest = rest.subarray(writeSync(STANDARD_OUTPUT, rest));
  }
}

try {
  const field = decodeSecretField(process.argv[2] ?? "");
  const text =
    field === undefined
      ? undefined
      : secretFieldText(
          field,
          { secrets: storeText(field.secretsFile), config: storeText(field.configFile) },
          process.env,
        );
  if (text === undefined) {
    process.exitCode = 1;
  } else {
    print(text);
  }
} catch {
  process.exitCode = 1;
}
