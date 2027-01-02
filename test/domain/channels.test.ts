import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import {
  readChannels,
  resolveChannels,
} from "../../extensions/pi-claude-marketplace/domain/channels.ts";
import { inPlaceManifestBoundary } from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";

import type { McpResolution } from "../../extensions/pi-claude-marketplace/domain/mcp-resolution.ts";

describe("readChannels", () => {
  test("a path plugin can link to a channel manifest inside its marketplace", async (t) => {
    // arrange
    const marketplace = await mkdtemp(path.join(tmpdir(), "channel-marketplace-"));
    t.after(() => rm(marketplace, { recursive: true, force: true }));
    const root = path.join(marketplace, "chat");
    await mkdir(root);
    const target = path.join(marketplace, "shared.json");
    await writeFile(target, '{"name":"chat","channels":[{"server":"chat"}]}');
    await symlink(target, path.join(root, "plugin.json"));

    // act
    const servers = await readChannels(inPlaceManifestBoundary(root, marketplace));

    // assert
    assert.deepStrictEqual(servers, ["chat"]);
  });

  for (const [scenario, manifest, expected] of [
    [
      "a channel is listed once per server",
      '{"channels":[{"server":"chat"},{"server":"chat"},{"server":"notify"}]}',
      ["chat", "notify"],
    ],
    ["a plugin without channels lists none", "{}", []],
    ["a broken manifest lists no channels", "{", []],
    ["a scalar manifest lists no channels", "false", []],
    ["a null manifest lists no channels", "null", []],
    [
      "a malformed channel declaration lists no channels",
      '{"channels":[{"server":"chat"},{"unknown":1}]}',
      [],
    ],
  ] as const) {
    test(scenario, async (t) => {
      // arrange
      const root = await mkdtemp(path.join(tmpdir(), "channel-"));
      t.after(() => rm(root, { recursive: true, force: true }));
      await writeFile(path.join(root, "plugin.json"), manifest);

      // act
      const servers = await readChannels(root);

      // assert
      assert.deepStrictEqual(servers, expected);
    });
  }
});

describe("resolveChannels", () => {
  const token = {
    type: "string",
    title: "Token",
    description: "Bot token",
    sensitive: true,
  } as const;

  test("only the channel server's environment uses its own token", () => {
    // arrange
    const config = {
      command: "bot",
      args: ["${user_config.token}"],
      env: { TOKEN: "Bearer ${user_config.token}", MODE: "${user_config.mode}" },
    };
    const servers = { chat: config, other: config };
    const resolution: McpResolution = {
      mcpServers: { ...servers },
      declaredMcpServers: { ...servers },
      declaredUserConfig: { token },
      notes: [],
      unsupported: [],
    };

    // act
    resolveChannels([{ server: "chat", displayName: "Chat", userConfig: { token } }], resolution);

    // assert
    const expected = {
      chat: {
        ...config,
        env: { TOKEN: "Bearer ${user_config.chat.token}", MODE: "${user_config.mode}" },
      },
      other: config,
    };
    assert.deepStrictEqual(resolution.mcpServers, expected);
    assert.deepStrictEqual(resolution.declaredMcpServers, expected);
    assert.deepStrictEqual(resolution.declaredUserConfig, {
      token,
      "chat.token": { ...token, title: "Chat · Token" },
    });
  });

  test("a dot in a server name cannot produce an invalid or ambiguous saved key", () => {
    // arrange
    const config = { command: "bot", env: { TOKEN: "${user_config.token}" } };
    const resolution: McpResolution = {
      declaredMcpServers: { "chat.tools": config, _channel_: config },
      mcpServers: {},
      notes: [],
      unsupported: [],
    };

    // act
    resolveChannels(
      [
        { server: "chat.tools", userConfig: { token } },
        { server: "_channel_", userConfig: { token } },
      ],
      resolution,
    );

    // assert
    assert.deepStrictEqual(resolution.declaredUserConfig, {
      "_channel_ImNoYXQudG9vbHMi.token": { ...token, title: "chat.tools · Token" },
      "_channel_Il9jaGFubmVsXyI.token": { ...token, title: "_channel_ · Token" },
    });
    assert.deepStrictEqual(resolution.declaredMcpServers["chat.tools"], {
      command: "bot",
      env: { TOKEN: "${user_config._channel_ImNoYXQudG9vbHMi.token}" },
    });
  });

  test("each known server keeps its options even when it has no environment", () => {
    // arrange
    const servers = {
      local: { command: "poll" },
      web: { type: "http", url: "https://example.test" },
    };
    const resolution: McpResolution = {
      mcpServers: { local: servers.local },
      declaredMcpServers: { ...servers },
      notes: [],
      unsupported: [],
    };

    // act
    resolveChannels(
      ["local", "web", "missing"].map((server) => ({ server, userConfig: { token } })),
      resolution,
    );

    // assert
    assert.deepStrictEqual(resolution.mcpServers, { local: servers.local });
    assert.deepStrictEqual(resolution.declaredMcpServers, servers);
    assert.deepStrictEqual(resolution.declaredUserConfig, {
      "local.token": { ...token, title: "local · Token" },
      "web.token": { ...token, title: "web · Token" },
    });
  });

  for (const channels of [undefined, [{ server: "chat" }]]) {
    test(`no options are added for ${JSON.stringify(channels)}`, () => {
      // arrange
      const resolution: McpResolution = {
        declaredMcpServers: { chat: { command: "bot" } },
        mcpServers: {},
        notes: [],
        unsupported: [],
      };

      // act
      resolveChannels(channels, resolution);

      // assert
      assert.strictEqual(resolution.declaredUserConfig, undefined);
    });
  }
});
