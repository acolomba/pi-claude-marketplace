import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { memoryServerKeys } from "../../../extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { ResolvedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

/** The options of a plugin with the secret `token` and the text `region`. */
function secretOptions(
  saved: Readonly<Record<string, string>>,
  { required = true }: { readonly required?: boolean } = {},
): ResolvedOptions {
  const option = { type: "string", title: "Option", description: "An option.", required } as const;
  return resolveOptions(
    { token: { ...option, sensitive: true }, region: { ...option, required: false } },
    { kind: "values", values: new Map(Object.entries(saved)) },
  );
}

describe("memoryServerKeys", () => {
  for (const { label, server, saved, required, expected } of [
    {
      label: "a secret with a value in the command",
      server: { command: "/opt/${user_config.token}/run" },
      saved: { token: "core-7" },
      required: true,
      expected: ["plugin_demo_stub_"],
    },
    {
      label: "a secret with a value in an argument",
      server: { command: "node", args: ["--key", "${user_config.token}"] },
      saved: { token: "core-7" },
      required: true,
      expected: ["plugin_demo_stub_"],
    },
    {
      label: "a secret with a value in the address",
      server: { type: "http", url: "https://stub.example/${user_config.token}" },
      saved: { token: "core-7" },
      required: true,
      expected: ["plugin_demo_stub_"],
    },
    {
      label: "a secret with a value only in the environment",
      server: { command: "node", env: { KEY: "${user_config.token}" } },
      saved: { token: "core-7" },
      required: true,
      expected: [],
    },
    {
      label: "a secret with a value only in a header",
      server: {
        type: "http",
        url: "https://stub.example/",
        headers: { "X-Key": "${user_config.token}" },
      },
      saved: { token: "core-7" },
      required: true,
      expected: [],
    },
    {
      label: "a text that is no secret in an argument",
      server: { command: "node", args: ["${user_config.region}"] },
      saved: { region: "north" },
      required: false,
      expected: [],
    },
    {
      label: "a required secret without a value in an argument",
      server: { command: "node", args: ["${user_config.token}"] },
      saved: {},
      required: true,
      expected: [],
    },
    {
      label: "an optional secret without a value in an argument",
      server: { command: "node", args: ["${user_config.token}"] },
      saved: {},
      required: false,
      expected: [],
    },
    {
      label: "a secret that would become a path under the user's home",
      server: { command: "node", args: ["${user_config.token}"] },
      saved: { token: "~/key" },
      required: true,
      expected: [],
    },
    {
      label: "a server of an unknown type",
      server: { type: "carrier", url: "https://stub.example/${user_config.token}" },
      saved: { token: "core-7" },
      required: true,
      expected: [],
    },
  ]) {
    test(`D-PO5-01: gives ${expected.length === 0 ? "no key" : "the key"} for ${label}`, () => {
      // act
      const keys = memoryServerKeys({
        pluginName: "demo",
        servers: [["stub", server]],
        options: secretOptions(saved, { required }),
        env: {},
      });

      // assert
      assert.deepStrictEqual(keys, new Set(expected));
    });
  }

  for (const { label, options } of [
    { label: "no options", options: undefined },
    {
      label: "options that it does not declare",
      options: resolveOptions(undefined, {
        kind: "values",
        values: new Map([["token", "core-7"]]),
      }),
    },
  ]) {
    test(`D-PG10-21: gives no key for a plugin with ${label}`, () => {
      // act
      const keys = memoryServerKeys({
        pluginName: "demo",
        servers: [["stub", { command: "node", args: ["${user_config.token}"] }]],
        options,
        env: {},
      });

      // assert
      assert.deepStrictEqual(keys, new Set());
    });
  }

  test("ANAME-01: gives the generated key of each server, also of one named __proto__ and with a hyphen", () => {
    // arrange
    const server = { command: "node", args: ["${user_config.token}"] };

    // act
    const keys = memoryServerKeys({
      pluginName: "my-demo",
      servers: [
        ["__proto__", server],
        ["plain", { command: "node" }],
        ["my-stub", server],
      ],
      options: secretOptions({ token: "core-7" }),
      env: {},
    });

    // assert
    assert.deepStrictEqual(keys, new Set(["plugin_my-demo___proto___", "plugin_my-demo_my-stub_"]));
  });

  test("D-PO1-05: judges the text of a secret with the variable names inside it filled", () => {
    // arrange
    const options = secretOptions({ token: "${PI_CM_TOOLS}/key" });
    const servers = [["stub", { command: "node", args: ["${user_config.token}"] }]] as const;

    // act
    const underFolder = memoryServerKeys({
      pluginName: "demo",
      servers,
      options,
      env: { PI_CM_TOOLS: "/opt" },
    });
    const underHome = memoryServerKeys({
      pluginName: "demo",
      servers,
      options,
      env: { PI_CM_TOOLS: "~" },
    });

    // assert
    assert.deepStrictEqual(underFolder, new Set(["plugin_demo_stub_"]));
    assert.deepStrictEqual(underHome, new Set());
  });
});

test("A server with a header command stays in memory without plugin options", () => {
  // arrange
  const config = { type: "http", url: "https://example.org", headersHelper: "sign" };

  // act
  const keys = memoryServerKeys({
    pluginName: "demo",
    servers: [["web", config]],
    options: undefined,
    env: {},
  });

  // assert
  assert.deepStrictEqual([...keys], ["plugin_demo_web_"]);
});
