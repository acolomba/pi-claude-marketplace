import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  HOOKS_VALIDATOR,
  type HookHandlerEntry,
  type HooksConfig,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/schema.ts";

void ({ type: "command", command: "/bin/true" } satisfies HookHandlerEntry);
void ({ type: "future-handler", futureHandlerField: true } satisfies HookHandlerEntry);
void ({
  type: "command",
  command: "/bin/true",
  once: true,
  onFailure: "block",
} satisfies HookHandlerEntry);
void ({
  PreToolUse: [
    {
      matcher: "Edit",
      hooks: [{ type: "command", command: "/bin/true" }],
    },
  ],
} satisfies HooksConfig);

// @ts-expect-error a hook handler requires its type
void ({ command: "/bin/true" } satisfies HookHandlerEntry);
// @ts-expect-error a hook handler type must be a string
void ({ type: 1 } satisfies HookHandlerEntry);
// @ts-expect-error a hook handler command must be a string when present
void ({ type: "command", command: 1 } satisfies HookHandlerEntry);
// @ts-expect-error a hook group requires its hooks array
void ({ PreToolUse: [{ matcher: "Edit" }] } satisfies HooksConfig);
// @ts-expect-error a hook group matcher must be a string when present
void ({ PreToolUse: [{ matcher: 1, hooks: [] }] } satisfies HooksConfig);

describe("HOOKS_VALIDATOR", () => {
  test("reports the HTTP handler location without exposing the invalid URL", () => {
    // arrange
    const handler = { type: "http", url: "https://user:secret@[::broken]/?key=canary" };
    const config = { Stop: [{ hooks: [handler] }] };

    // act
    const errors = HOOKS_VALIDATOR.Errors(config);

    // assert
    assert.deepStrictEqual(
      errors.map(({ instancePath, message }) => ({ instancePath, message })),
      [{ instancePath: "/Stop/0/hooks/0", message: "url must be a valid URL" }],
    );
  });

  test("D-RG14-05: reports the location of an MCP tool handler whose input is not an object", () => {
    // arrange
    const handler = { type: "mcp_tool", server: "s", tool: "t", input: "text" };
    const config = { Stop: [{ hooks: [handler] }] };

    // act
    const errors = HOOKS_VALIDATOR.Errors(config);

    // assert
    assert.deepStrictEqual(
      errors.map(({ instancePath, message }) => ({ instancePath, message })),
      [{ instancePath: "/Stop/0/hooks/0", message: "input must be an object" }],
    );
  });

  for (const { role, config } of [
    { role: "an empty configuration", config: {} },
    { role: "an empty event", config: { SessionStart: [] } },
    {
      role: "a command handler without extra properties",
      config: {
        PreToolUse: [
          {
            matcher: "Edit",
            hooks: [{ type: "command", command: "/bin/true" }],
          },
        ],
      },
    },
    {
      role: "a command handler with once and onFailure",
      config: {
        PreToolUse: [
          {
            matcher: "Bash",
            hooks: [{ type: "command", command: "/bin/true", once: true, onFailure: "block" }],
          },
        ],
      },
    },
    {
      role: "an unknown handler type without a command",
      config: {
        PreToolUse: [{ hooks: [{ type: "future-handler" }] }],
      },
    },
    {
      role: "a future_type handler with no other field (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "future_type" }] }] },
    },
    {
      role: "an http handler with a url (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "http", url: "https://hooks.invalid/" }] }] },
    },
    {
      role: "a parseable HTTP hook URL with a protocol checked at dispatch",
      config: {
        Stop: [
          {
            hooks: [
              {
                type: "http",
                url: "ftp://hooks.invalid/",
                headers: { "X-Token": "$TOKEN" },
                allowedEnvVars: ["TOKEN"],
              },
            ],
          },
        ],
      },
    },
    {
      role: "a non-HTTP handler with an unrelated url field",
      config: { Stop: [{ hooks: [{ type: "future", url: 1 }] }] },
    },
    {
      role: "a prompt handler with a prompt (HTYP-01)",
      config: { Stop: [{ hooks: [{ type: "prompt", prompt: "Check the turn." }] }] },
    },
    {
      role: "an agent handler with a prompt (HTYP-01)",
      config: { Stop: [{ hooks: [{ type: "agent", prompt: "Verify the turn." }] }] },
    },
    {
      role: "an mcp_tool handler with a server and a tool (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s", tool: "t" }] }] },
    },
    {
      role: "an mcp_tool handler with an object as its input (D-RG14-05)",
      config: {
        PreToolUse: [
          { hooks: [{ type: "mcp_tool", server: "s", tool: "t", input: { paths: ["a"] } }] },
        ],
      },
    },
    {
      role: "a handler of another type with a list as its input (D-RG14-05)",
      config: { PreToolUse: [{ hooks: [{ type: "command", command: "true", input: ["a"] }] }] },
    },
    {
      role: "a command handler with extra properties",
      config: {
        FutureEvent: [
          {
            matcher: "Edit",
            statusMessage: "running",
            once: true,
            async: false,
            shell: "/bin/bash",
            args: ["-c", "true"],
            futureGroupField: true,
            hooks: [
              {
                type: "command",
                command: "/bin/true",
                if: "tool == 'Edit'",
                statusMessage: "running",
                once: true,
                async: false,
                shell: "/bin/bash",
                args: ["-c", "true"],
                timeout: "30",
                asyncRewake: "yes",
                rewakeMessage: 42,
                rewakeSummary: null,
                futureHandlerField: { nested: true },
              },
            ],
          },
        ],
      },
    },
  ]) {
    test(`accepts ${role}`, () => {
      // arrange

      // act
      const accepted = HOOKS_VALIDATOR.Check(config);

      // assert
      assert.strictEqual(accepted, true);
    });
  }

  for (const { role, config } of [
    { role: "null", config: null },
    { role: "a top-level array", config: [] },
    { role: "a string primitive", config: "invalid" },
    { role: "a number primitive", config: 1 },
    { role: "a boolean primitive", config: true },
    { role: "a non-array event", config: { PreToolUse: "invalid" } },
    { role: "a group without handlers", config: { PreToolUse: [{}] } },
    {
      role: "a group with a non-string matcher",
      config: { PreToolUse: [{ matcher: 1, hooks: [] }] },
    },
    { role: "an empty handler object", config: { PreToolUse: [{ hooks: [{}] }] } },
    {
      role: "a handler with a non-string type",
      config: { PreToolUse: [{ hooks: [{ type: 1 }] }] },
    },
    {
      role: "a command handler without a command",
      config: { PreToolUse: [{ hooks: [{ type: "command" }] }] },
    },
    {
      role: "a command handler with a non-string command",
      config: { PreToolUse: [{ hooks: [{ type: "command", command: 1 }] }] },
    },
    {
      role: "an HTTP handler with a relative URL",
      config: { Stop: [{ hooks: [{ type: "http", url: "/relative" }] }] },
    },
    {
      role: "an HTTP handler with a malformed IPv6 address",
      config: { Stop: [{ hooks: [{ type: "http", url: "https://[::broken]/" }] }] },
    },
    {
      role: "an http handler without a url (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "http" }] }] },
    },
    {
      role: "an http handler with a non-string url (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "http", url: 1 }] }] },
    },
    {
      role: "a prompt handler without a prompt (HTYP-01)",
      config: { Stop: [{ hooks: [{ type: "prompt" }] }] },
    },
    {
      role: "an agent handler without a prompt (HTYP-01)",
      config: { Stop: [{ hooks: [{ type: "agent" }] }] },
    },
    {
      role: "an mcp_tool handler without a tool (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s" }] }] },
    },
    {
      role: "an mcp_tool handler without a server (HTYP-01)",
      config: { PreToolUse: [{ hooks: [{ type: "mcp_tool", tool: "t" }] }] },
    },
    {
      role: "an mcp_tool handler with a string as its input (D-RG14-05)",
      config: {
        PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s", tool: "t", input: "text" }] }],
      },
    },
    {
      role: "an mcp_tool handler with a number as its input (D-RG14-05)",
      config: {
        PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s", tool: "t", input: 1 }] }],
      },
    },
    {
      role: "an mcp_tool handler with a boolean as its input (D-RG14-05)",
      config: {
        PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s", tool: "t", input: true }] }],
      },
    },
    {
      role: "an mcp_tool handler with null as its input (D-RG14-05)",
      config: {
        PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s", tool: "t", input: null }] }],
      },
    },
    {
      role: "an mcp_tool handler with a list as its input (D-RG14-05)",
      config: {
        PreToolUse: [{ hooks: [{ type: "mcp_tool", server: "s", tool: "t", input: ["a"] }] }],
      },
    },
    {
      role: "a handler with a non-string if condition",
      config: {
        PreToolUse: [{ hooks: [{ type: "command", command: "/bin/true", if: true }] }],
      },
    },
  ]) {
    test(`rejects ${role}`, () => {
      // arrange

      // act
      const accepted = HOOKS_VALIDATOR.Check(config);

      // assert
      assert.strictEqual(accepted, false);
    });
  }
});

/**
 * Recursively walk a JSON-Schema-shaped object looking for any sub-object
 * carrying `additionalProperties: false`. Returns the dotted paths where
 * strict gates appear; an empty array means HOOK-03 lenience holds.
 */
function walkSchemaForStrictAdditionalProperties(schema: unknown, path: string[]): string[] {
  const offenders: string[] = [];
  if (typeof schema !== "object" || schema === null) {
    return offenders;
  }

  const properties = schema as Record<string, unknown>;
  if (properties.additionalProperties === false) {
    offenders.push(path.length === 0 ? "<root>" : path.join("."));
  }

  for (const [key, child] of Object.entries(properties)) {
    if (child === null || typeof child !== "object") {
      continue;
    }

    offenders.push(...walkSchemaForStrictAdditionalProperties(child, [...path, key]));
  }

  return offenders;
}

test("HOOK-03: the live hook validator schema carries NO `additionalProperties: false` at any nesting level", () => {
  // arrange
  const schema = HOOKS_VALIDATOR.Type();

  // act
  const offenders = walkSchemaForStrictAdditionalProperties(schema, []);

  // assert
  assert.deepStrictEqual(
    offenders,
    [],
    `HOOK-03 lenient stance violated -- strict gates found at: ${offenders.join(", ")}`,
  );
});

test("D-CF5-17 / D-CF5-18: the handler schema lists once and onFailure without constraining them", () => {
  // arrange
  const schema = JSON.parse(JSON.stringify(HOOKS_VALIDATOR.Type())) as {
    patternProperties: Record<
      string,
      { items: { properties: { hooks: { items: { properties: Record<string, unknown> } } } } }
    >;
  };

  // act
  const handlerProperties = Object.values(schema.patternProperties)[0]?.items.properties.hooks.items
    .properties;

  // assert
  assert.deepStrictEqual(handlerProperties, {
    type: { type: "string" },
    command: { type: "string" },
    if: { type: "string" },
    timeout: {},
    asyncRewake: {},
    rewakeMessage: {},
    rewakeSummary: {},
    once: {},
    onFailure: {},
  });
});
