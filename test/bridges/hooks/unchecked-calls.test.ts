import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  compileIfPredicate,
  MATCH_ALL_IF,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { uncheckedCallNotice } from "../../../extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts";
import {
  parseMatcher,
  parseNameMatcher,
} from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { UncheckedCallFacts } from "../../../extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts";

const SERVER = "plugin_my-demo_srv_";
const IF_CONTEXT = { homedir: "/home/tester", cwd: "/project", projectRoot: "/project" };
const UNREADABLE = { cause: "unreadable", server: undefined } as const;
const UNREADABLE_NOTICE = {
  text: "pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update pi-claude-marketplace and pi-mcp-adapter, then run /reload.",
  startFailureKey: "mcp-unchecked",
};

function guard(hook: Partial<RoutingEntry>): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId: "guard",
    resolvedSource: asAbsolutePluginRoot("/plugins/guard"),
    claudeEvent: "PreToolUse",
    matcher: parseMatcher("*"),
    rawMatcher: "*",
    handlerDecl: { type: "command", command: "guard" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
    ...hook,
  };
}

function facts(hooks: readonly RoutingEntry[]) {
  return {
    hooks,
    claudeServerName: (key) => (key === SERVER ? "plugin_my-demo_srv" : key),
    nameOf: (key) => `name of ${key}`,
  } satisfies UncheckedCallFacts;
}

describe("uncheckedCallNotice", () => {
  test("names the server of a call that another extension answered (D-PO5-04)", () => {
    // act
    const notice = uncheckedCallNotice({ cause: "answered", server: SERVER }, facts([]));

    // assert
    assert.deepStrictEqual(notice, {
      text: `A PreToolUse hook did not run for a call to the MCP server "name of ${SERVER}", because another Pi extension answered or locked the approval request of pi-mcp-adapter. The hook did not stop the call. Remove that extension, or load it after pi-claude-marketplace, then run /reload.`,
      startFailureKey: `mcp-unchecked:${SERVER}`,
    });
  });

  for (const { matcher, notice } of [
    { matcher: "*", notice: UNREADABLE_NOTICE },
    { matcher: "Bash|mcp__plugin_my-demo_srv__get-it", notice: UNREADABLE_NOTICE },
    { matcher: "mcp__plugin_my-demo_other__get-it", notice: UNREADABLE_NOTICE },
    { matcher: "Bash", notice: undefined },
    { matcher: "mcp__.*__delete.*", notice: UNREADABLE_NOTICE },
    { matcher: ".*delete.*", notice: UNREADABLE_NOTICE },
    { matcher: "Write|.*delete.*", notice: UNREADABLE_NOTICE },
    { matcher: ".*Write.*", notice: undefined },
    { matcher: "[a-zA-Z_-]+", notice: UNREADABLE_NOTICE },
    { matcher: "^(Bash|Edit)$", notice: undefined },
    { matcher: "Edit|Write|Notebook.*", notice: undefined },
    { matcher: "^Web(Fetch|Search)$|^Task$", notice: undefined },
    { matcher: "^(Edit|Write|ApplyPatch)$", notice: undefined },
    { matcher: "Task(Create|Update).*", notice: undefined },
    { matcher: "Skill.*", notice: undefined },
    { matcher: "Exit.*", notice: undefined },
    { matcher: "Ask.*", notice: undefined },
    { matcher: "LSP.*", notice: undefined },
    { matcher: ".*Create.*", notice: UNREADABLE_NOTICE },
    { matcher: "List.*", notice: UNREADABLE_NOTICE },
    { matcher: "(", notice: undefined },
  ]) {
    test(`gives ${notice === undefined ? "no" : "a"} notice about an unreadable request for the matcher ${matcher} (D-PO5-04)`, () => {
      // arrange
      const hook = guard({ matcher: parseMatcher(matcher), rawMatcher: matcher });

      // act
      const shown = uncheckedCallNotice(UNREADABLE, facts([hook]));

      // assert
      assert.deepStrictEqual(shown, notice);
    });
  }

  for (const { condition, notice } of [
    { condition: "mcp__plugin_my-demo_srv__get-it", notice: UNREADABLE_NOTICE },
    { condition: "mcp__plugin_my-demo_srv", notice: UNREADABLE_NOTICE },
    { condition: "Bash(git *)", notice: undefined },
  ]) {
    test(`gives ${notice === undefined ? "no" : "a"} notice about an unreadable request for the \`if\` ${condition} (D-PO5-04)`, () => {
      // arrange
      const hook = guard({ ifPredicate: compileIfPredicate(condition, "PreToolUse", IF_CONTEXT) });

      // act
      const shown = uncheckedCallNotice(UNREADABLE, facts([hook]));

      // assert
      assert.deepStrictEqual(shown, notice);
    });
  }

  for (const { title, server, hooks, notice } of [
    { title: "a plugin's server", server: SERVER, hooks: [guard({})], notice: UNREADABLE_NOTICE },
    { title: "a user's server", server: "github", hooks: [guard({})], notice: UNREADABLE_NOTICE },
    {
      title: "a hook on the server",
      server: SERVER,
      hooks: [guard({ matcher: parseMatcher("mcp__plugin_my-demo_srv__get-it") })],
      notice: UNREADABLE_NOTICE,
    },
    {
      title: "a hook on another server",
      server: SERVER,
      hooks: [guard({ matcher: parseMatcher("mcp__github__get-it") })],
    },
    { title: "no hook", server: undefined, hooks: [] },
    {
      title: "a matcher that compares no tool",
      server: undefined,
      hooks: [guard({ matcher: parseNameMatcher("get-it") })],
    },
  ]) {
    test(`gives ${notice === undefined ? "no" : "a"} notice about an unreadable request with ${title} (D-PO5-04)`, () => {
      // act
      const shown = uncheckedCallNotice({ cause: "unreadable", server }, facts(hooks));

      // assert
      assert.deepStrictEqual(shown, notice);
    });
  }
});
