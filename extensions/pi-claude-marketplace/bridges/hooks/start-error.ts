// bridges/hooks/start-error.ts
//
// D-PO1-09: the text for an error that Node gives when it starts a command
// hook. Node names the program in that error, and an option that the user
// saved can fill the program of an exec-form hook (D-PO1-04). So the text of
// such a hook is built from the declared command and the error code, and the
// saved value stays out of every message and debug line.
//
// Only the command decides. Node's error names the program and never an
// argument or a variable, so a hook that names an option only there keeps
// Node's text.
//
// The value is not searched for in Node's text and replaced, because a short
// or an empty value would garble the text.
//
// The declared command is the plugin's own text, which other hook messages
// show too, so it is not cut. `redactAbsolutePaths` would drop the slash
// before a name such as `run-${user_config.tool}.sh`.

import { replaceUserConfigReferences } from "../../domain/user-config.ts";
import { errorMessage, isErrnoException } from "../../shared/errors.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";

import type { RoutingEntry } from "./routing-state.ts";

/** What to say about `error`, which stopped the start of the hook of `entry`. */
export function startErrorText(entry: RoutingEntry, error: unknown): string {
  const { args, command } = entry.handlerDecl;
  if (!Array.isArray(args) || command === undefined || !namesOption(command)) {
    return redactAbsolutePaths(errorMessage(error));
  }

  return isErrnoException(error) ? `spawn ${command} ${error.code}` : `spawn ${command}`;
}

function namesOption(command: string): boolean {
  return replaceUserConfigReferences(command, () => "") !== command;
}
