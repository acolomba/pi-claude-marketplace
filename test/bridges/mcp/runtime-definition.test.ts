import assert from "node:assert/strict";
import { test } from "node:test";

import { runtimeDefinitions } from "../../../extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { RuntimeDefinitionInput } from "../../../extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts";

const KEY = "plugin_demo_srv_";
const UNUSED_TOOL = "pcm_0123456789abcdef0123456789abcdef";

/** The input for the one server `srv` of the plugin `demo`, whose saved secret is `token`. */
function definitionInput(
  server: unknown,
  token = "dummy-value-7",
  choices: RuntimeDefinitionInput["choices"] = {},
): RuntimeDefinitionInput {
  return {
    plugin: "demo",
    marketplace: "mp",
    substitution: {
      pluginRoot: "/plugins/demo",
      pluginData: "/data/mp/demo",
      projectDir: undefined,
      env: { HOME: "/home/dev", PI_CM_SET: "set" },
      options: resolveOptions(
        { token: { type: "string", title: "Token", description: "The token.", sensitive: true } },
        { kind: "values", values: new Map([["token", token]]) },
      ),
    },
    servers: { [KEY]: server },
    choices,
    description: "The demo plugin.",
    unusedTool: UNUSED_TOOL,
  };
}

test("D-PO5-03: gives a stdio server its secret in an argument and in env, and no marker", () => {
  // act
  const definitions = runtimeDefinitions(
    definitionInput({
      command: "${CLAUDE_PLUGIN_ROOT}/bin/serve",
      args: ["--token=${user_config.token}", "${PI_CM_SET}", "${PI_CM_UNSET:-none}"],
      env: { TOKEN: "${user_config.token}" },
    }),
  );

  // assert
  assert.deepStrictEqual(
    definitions,
    new Map([
      [
        KEY,
        {
          command: "/plugins/demo/bin/serve",
          args: ["--token=dummy-value-7", "${PI_CM_SET}", "${PI_CM_UNSET:-none}"],
          env: {
            CLAUDE_PLUGIN_ROOT: "/plugins/demo",
            CLAUDE_PLUGIN_DATA: "/data/mp/demo",
            TOKEN: "dummy-value-7",
          },
          directTools: "search",
          toolPrefix: "mcp",
          openUi: false,
          description: "The demo plugin.",
          requestTimeoutMs: 1_800_000,
          lifecycle: "lazy-keep-alive",
          excludeTools: [UNUSED_TOOL],
        },
      ],
    ]),
  );
});

test("D-PO5-03: gives a remote server its secret in url and in a header", () => {
  // act
  const definitions = runtimeDefinitions(
    definitionInput({
      type: "http",
      url: "https://example.com/${user_config.token}/mcp",
      headers: { Authorization: "Bearer ${user_config.token}" },
    }),
  );

  // assert
  assert.deepStrictEqual(
    definitions,
    new Map([
      [
        KEY,
        {
          url: "https://example.com/dummy-value-7/mcp",
          headers: { Authorization: "Bearer dummy-value-7" },
          directTools: "search",
          toolPrefix: "mcp",
          openUi: false,
          description: "The demo plugin.",
          requestTimeoutMs: 300_000,
          excludeTools: [UNUSED_TOOL],
        },
      ],
    ]),
  );
});

for (const { title, token, argument, value } of [
  {
    title: "a variable name, which is filled once",
    token: "${HOME}/key",
    argument: "/home/dev/key",
    value: "/home/dev/key",
  },
  {
    title: "the adapter's own markers, which stay text",
    token: "$env:HOME {env:HOME}",
    argument:
      "$env{env:PI_CLAUDE_MARKETPLACE_EMPTY}:HOME {env:{env:PI_CLAUDE_MARKETPLACE_EMPTY}HOME}",
    value: "$env{env:PI_CLAUDE_MARKETPLACE_EMPTY}:HOME {env:{env:PI_CLAUDE_MARKETPLACE_EMPTY}HOME}",
  },
  { title: "a quote", token: `a"b'c`, argument: `a"b'c`, value: `a"b'c` },
  { title: "spaces around it", token: "  key  ", argument: "  key  ", value: "  key  " },
  {
    title: "a leading !, which starts a command in env only",
    token: "!key",
    argument: "!key",
    value: "!!key",
  },
]) {
  test(`D-PO5-03: writes a secret with ${title}`, () => {
    // act
    const definitions = runtimeDefinitions(
      definitionInput(
        {
          command: "node",
          args: ["${user_config.token}"],
          env: { TOKEN: "${user_config.token}" },
        },
        token,
      ),
    );

    // assert
    assert.deepStrictEqual(
      [definitions.get(KEY)?.args, definitions.get(KEY)?.env],
      [
        [argument],
        {
          CLAUDE_PLUGIN_ROOT: "/plugins/demo",
          CLAUDE_PLUGIN_DATA: "/data/mp/demo",
          TOKEN: value,
        },
      ],
    );
  });
}

for (const { title, stored, excluded } of [
  { title: "a list", stored: ["echo"], excluded: ["echo", UNUSED_TOOL] },
  {
    title: "a text, which has no effect in the adapter",
    stored: "echo",
    excluded: [UNUSED_TOOL],
  },
]) {
  test(`D-08-02: keeps the user's choices, with excludeTools as ${title}`, () => {
    // act
    const definitions = runtimeDefinitions(
      definitionInput({ command: "node", args: ["${user_config.token}"] }, "dummy-value-7", {
        [KEY]: { disabled: true, excludeTools: stored, approveTools: ["echo"] },
      }),
    );

    // assert
    const { disabled, approveTools, excludeTools } = definitions.get(KEY) ?? {};
    assert.deepStrictEqual(
      { disabled, approveTools, excludeTools },
      { disabled: true, approveTools: ["echo"], excludeTools: excluded },
    );
  });
}
