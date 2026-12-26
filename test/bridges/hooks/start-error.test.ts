import assert from "node:assert/strict";
import { test } from "node:test";

import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { startErrorText } from "../../../extensions/pi-claude-marketplace/bridges/hooks/start-error.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";

const SAVED = "canary-program";

function commandEntry(handler: Readonly<Record<string, unknown>>): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId: "guard-plugin",
    resolvedSource: asAbsolutePluginRoot("/plugins/guard-plugin"),
    claudeEvent: "UserPromptSubmit",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", ...handler },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(
      { tool: { type: "string", title: "Tool", description: "The program." } },
      { kind: "values", values: new Map([["tool", SAVED]]) },
    ),
  };
}

function nodeError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

for (const { name, handler, error, text } of [
  {
    name: "the option and the code for a command that is an option",
    handler: { command: "${user_config.tool}", args: [] },
    error: nodeError(`spawn ${SAVED} ENOENT`, "ENOENT"),
    text: "spawn ${user_config.tool} ENOENT",
  },
  {
    name: "the whole declared command around an option",
    handler: { command: "${CLAUDE_PLUGIN_ROOT}/bin/run-${user_config.tool}.sh", args: [] },
    error: nodeError(`spawn /plugins/guard-plugin/bin/run-${SAVED}.sh EACCES`, "EACCES"),
    text: "spawn ${CLAUDE_PLUGIN_ROOT}/bin/run-${user_config.tool}.sh EACCES",
  },
  {
    name: "the option alone for an error with no code",
    handler: { command: "${user_config.tool}", args: [] },
    error: new Error(`refusing ${SAVED}`),
    text: "spawn ${user_config.tool}",
  },
  {
    name: "Node's text with a cut path for a command that names no option",
    handler: { command: "/opt/hooks/guard.sh", args: [] },
    error: nodeError("spawn /opt/hooks/guard.sh ENOENT", "ENOENT"),
    text: "spawn guard.sh ENOENT",
  },
  {
    name: "Node's text with a cut path when only an argument names an option",
    handler: { command: "/opt/hooks/guard.sh", args: ["${user_config.tool}"] },
    error: nodeError("spawn /opt/hooks/guard.sh ENOENT", "ENOENT"),
    text: "spawn guard.sh ENOENT",
  },
  {
    name: "Node's text with a cut path for an exec-form hook with no command",
    handler: { args: [] },
    error: nodeError("refusing /opt/hooks/guard.sh", "ERR_INVALID_ARG_VALUE"),
    text: "refusing guard.sh",
  },
  {
    name: "Node's text with a cut path for a shell-form hook",
    handler: { command: "guard.sh --strict" },
    error: nodeError("spawn /bin/sh ENOENT", "ENOENT"),
    text: "spawn sh ENOENT",
  },
]) {
  test(`D-PO1-09: gives ${name}`, () => {
    // arrange
    const entry = commandEntry(handler);

    // act
    const shown = startErrorText(entry, error);

    // assert
    assert.strictEqual(shown, text);
  });
}
