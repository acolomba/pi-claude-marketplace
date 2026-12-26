import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  claudeFormToolName,
  isMcpProxyCall,
  isMcpProxyToolName,
  looksLikeCutAdapterToolName,
  recoverAdapterToolName,
  serverPrefixNames,
  toolLiteralNames,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";

import type { McpToolIdentity } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";

const LONG_SERVER = "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server";
const LONG_PI_NAME = "mcp__plugin_hook_proxy_shaped_tool_names_of_a_long_plug_b152d32d";
const EDGE_SERVER = `edge-server-${"a".repeat(37)}`;
const EDGE_NAMESPACE = `mcp__edge_server_${"a".repeat(37)}`;

function hookDemoTool(piName = "mcp__plugin_hook_demo_stub_server__echo"): McpToolIdentity {
  return { piName, builtinServer: "plugin_hook-demo_stub-server" };
}

describe("looksLikeCutAdapterToolName", () => {
  for (const { title, name, cut } of [
    {
      title: "a 64-character name with a lowercase hash tail",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      cut: true,
    },
    {
      title: "a shorter name",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc",
      cut: false,
    },
    {
      title: "a 64-character name without a hash tail",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bcx",
      cut: false,
    },
    {
      title: "a 64-character name with uppercase hash digits",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_Aa6b8bc3",
      cut: false,
    },
    {
      title: "a 64-character name without the mcp prefix",
      name: "xxx__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      cut: false,
    },
  ]) {
    test(`recognizes ${title} as cut: ${cut} (D-PG1-08)`, () => {
      // arrange
      const toolName = name;

      // act
      const looksCut = looksLikeCutAdapterToolName(toolName);

      // assert
      assert.strictEqual(looksCut, cut);
    });
  }
});

describe("isMcpProxyToolName", () => {
  for (const { toolName, proxy } of [
    { toolName: "mcp", proxy: true },
    { toolName: "mcp__stub", proxy: true },
    { toolName: "mcp__stub__echo", proxy: false },
    { toolName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3", proxy: false },
    { toolName: "mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad72e4703f9", proxy: true },
    { toolName: "mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad_128e460f", proxy: false },
    { toolName: "read", proxy: false },
  ]) {
    test(`reads ${toolName} as a proxy name: ${proxy} (D-CF5-12)`, () => {
      // act
      const proxyName = isMcpProxyToolName(toolName);

      // assert
      assert.strictEqual(proxyName, proxy);
    });
  }
});

describe("isMcpProxyCall", () => {
  for (const { title, toolName, input, proxy } of [
    {
      title: "a call of the mcp proxy that names a tool",
      toolName: "mcp",
      input: { tool: "echo" },
      proxy: true,
    },
    {
      title: "a call of a namespace proxy that names a tool",
      toolName: "mcp__stub",
      input: { tool: "echo", args: {} },
      proxy: true,
    },
    {
      title: "a call of the namespace proxy of a server with a long name",
      toolName: "mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad72e4703f9",
      input: { tool: "echo", args: {} },
      proxy: true,
    },
    {
      title: "a tool of a server with a long name whose input names a tool",
      toolName: "mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad_128e460f",
      input: { tool: "echo" },
      proxy: false,
    },
    {
      title: "a search through the mcp proxy",
      toolName: "mcp",
      input: { search: "echo" },
      proxy: false,
    },
    {
      title: "a call of the mcp proxy with an action",
      toolName: "mcp",
      input: { tool: "echo", action: "describe" },
      proxy: false,
    },
    {
      title: "a call of the mcp proxy whose tool is no string",
      toolName: "mcp",
      input: { tool: 7 },
      proxy: false,
    },
    {
      title: "a direct tool whose input names a tool",
      toolName: "mcp__stub__echo",
      input: { tool: "echo" },
      proxy: false,
    },
    {
      title: "an adapter cut whose input names a tool",
      toolName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      input: { tool: "echo" },
      proxy: false,
    },
    {
      title: "another tool whose input names a tool",
      toolName: "read",
      input: { tool: "echo" },
      proxy: false,
    },
  ]) {
    test(`reads ${title} as a proxy call: ${proxy} (D-CF5-12)`, () => {
      // arrange
      const event = { toolName, input };

      // act
      const shaped = isMcpProxyCall(event);

      // assert
      assert.strictEqual(shaped, proxy);
    });
  }
});

describe("toolLiteralNames", () => {
  for (const { literal, fires } of [
    {
      literal: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo",
      fires: true,
    },
    {
      literal: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__other",
      fires: false,
    },
  ]) {
    test(`compares the adapter's cut name with ${literal}: ${fires} (D-PG1-08)`, () => {
      // arrange
      const tool = {
        piName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
        builtinServer: undefined,
      };

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  for (const { literal, fires } of [
    { literal: "mcp__plugin_demo_stub__echo", fires: true },
    { literal: "mcp__plugin_demo_stub__other", fires: false },
    { literal: "mcp__plugin_demo_stub__", fires: false },
  ]) {
    test(`compares ${literal} with Pi's name when no built-in server serves the tool (D-P5-05)`, () => {
      // arrange
      const tool = { piName: "mcp__plugin_demo_stub__echo", builtinServer: undefined };

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  for (const { literal, fires } of [
    { literal: "mcp__plugin_hook-demo_stub-server__echo", fires: true },
    { literal: "mcp__plugin_hook_demo_stub_server__echo", fires: false },
    { literal: "mcp__plugin_other_stub-server__echo", fires: false },
    { literal: "mcp__plugin_hook-demo_stub-server__", fires: false },
    { literal: "mcp__plugin_hook-demo_stub-server__other", fires: false },
  ]) {
    test(`fires ${literal} on a built-in tool only under its server's registered name: ${fires} (D-P5-04)`, () => {
      // arrange
      const tool = hookDemoTool();

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  for (const literal of ["mcp__echo-server__echo-text", "mcp__echo-server__echo_text"]) {
    test(`fires ${literal} on a tool whose segment Pi folded, with or without the fold (D-P5-04)`, () => {
      // arrange
      const tool = { piName: "mcp__echo_server__echo_text", builtinServer: "echo-server" };

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, true);
    });
  }

  for (const { piName, server, literal, fires } of [
    {
      piName: "mcp__plugin_hook_demo_stub_server__echo_9bab19c4",
      server: "plugin_hook-demo_stub-server",
      literal: "mcp__plugin_hook-demo_stub-server__echo",
      fires: true,
    },
    {
      piName: "mcp__docs_server__a_b_e1640312",
      server: "docs-server",
      literal: "mcp__docs-server__a-b",
      fires: true,
    },
    {
      piName: "mcp__docs_server__a_b_e1640312",
      server: "docs-server",
      literal: "mcp__docs-server__a_b",
      fires: false,
    },
    {
      piName: "mcp__docs_server__a_b_35d05d6d",
      server: "docs-server",
      literal: "mcp__docs-server__a_b",
      fires: true,
    },
    {
      piName: "mcp__docs_server__a_b_35d05d6d",
      server: "docs-server",
      literal: "mcp__docs-server__a-b",
      fires: false,
    },
    {
      piName: "mcp__echo_server__echo_text_ba79b118",
      server: "echo-server",
      literal: "mcp__echo-server__echo-text",
      fires: true,
    },
  ]) {
    test(`fires ${literal} on Pi's hashed name ${piName}: ${fires} (D-P5-04)`, () => {
      // arrange
      const tool = { piName, builtinServer: server };

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  test("fires the full name on a tool whose name Pi cut at 64 characters (D-P5-04)", () => {
    // arrange
    const tool = { piName: LONG_PI_NAME, builtinServer: LONG_SERVER };

    // act
    const named = toolLiteralNames(`mcp__${LONG_SERVER}__echo`, tool);

    // assert
    assert.strictEqual(named, true);
  });

  for (const { literal, fires } of [
    {
      literal: "mcp__echo-server__summarize-the-current-repository-state-and-history-now",
      fires: true,
    },
    {
      literal: "mcp__echo-server__summarize_the_current_repository_state_and_history_now",
      fires: false,
    },
  ]) {
    test(`fires ${literal} on a tool whose name Pi cut and hashed: ${fires} (D-P5-04)`, () => {
      // arrange
      const tool = {
        piName: "mcp__echo_server__summarize_the_current_repository_stat_03a79582",
        builtinServer: "echo-server",
      };

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }
});

describe("serverPrefixNames", () => {
  for (const { prefix, tool, fires } of [
    {
      prefix: "mcp__plugin_atlassian-confluence-tools_confluence-apis__",
      tool: {
        piName: "mcp__plugin_atlassian-confluence-tools_confluence-apis__d3b058ae",
        builtinServer: undefined,
      },
      fires: false,
    },
    {
      prefix: "mcp__plugin_atlassian-confluence-tools_confluence-api__",
      tool: {
        piName: "mcp__plugin_atlassian-confluence-tools_confluence-api___7c3d5b4c",
        builtinServer: undefined,
      },
      fires: true,
    },
  ]) {
    test(`guards the adapter's cut name from wrong server prefix ${prefix}: ${fires} (D-PG1-08)`, () => {
      // arrange
      const identity = tool;

      // act
      const named = serverPrefixNames(prefix, identity);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  test("compares a recovered full name against its server prefix (D-PG1-08)", () => {
    // arrange
    const tool = {
      piName: "mcp__plugin_atlassian-confluence-tools_confluence-apis__d3b058ae",
      builtinServer: undefined,
      claudeName: "mcp__plugin_atlassian-confluence-tools_confluence-apis_v2__search_pages",
    };

    // act
    const named = serverPrefixNames(
      "mcp__plugin_atlassian-confluence-tools_confluence-apis_v2__",
      tool,
    );

    // assert
    assert.strictEqual(named, true);
    assert.strictEqual(
      serverPrefixNames("mcp__plugin_atlassian-confluence-tools_confluence-apis__", tool),
      false,
    );
  });

  for (const { prefix, fires } of [
    { prefix: "mcp__plugin_demo_stub__", fires: true },
    { prefix: "mcp__plugin_demo_other__", fires: false },
  ]) {
    test(`compares ${prefix} with the start of Pi's name when no built-in server serves the tool (D-P5-05)`, () => {
      // arrange
      const tool = { piName: "mcp__plugin_demo_stub__echo", builtinServer: undefined };

      // act
      const named = serverPrefixNames(prefix, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  for (const { prefix, fires } of [
    { prefix: "mcp__plugin_hook-demo_stub-server__", fires: true },
    { prefix: "mcp__plugin_hook_demo_stub_server__", fires: false },
    { prefix: "mcp__plugin_hook-demo_stub-", fires: false },
  ]) {
    test(`fires ${prefix} on a built-in tool only under its server's registered name: ${fires} (D-P5-04)`, () => {
      // arrange
      const tool = hookDemoTool();

      // act
      const named = serverPrefixNames(prefix, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }
});

describe("claudeFormToolName", () => {
  test("gives every hook the recovered adapter name (D-PG1-08)", () => {
    // arrange
    const tool = {
      piName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      builtinServer: undefined,
      claudeName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo",
    };

    // act
    const hookToolName = claudeFormToolName(tool);

    // assert
    assert.strictEqual(hookToolName, tool.claudeName);
  });

  test("puts the registered server name in place of Pi's namespace (D-P5-02)", () => {
    // arrange
    const tool = hookDemoTool();

    // act
    const hookToolName = claudeFormToolName(tool);

    // assert
    assert.strictEqual(hookToolName, "mcp__plugin_hook-demo_stub-server__echo");
  });

  test("keeps Pi's name when Pi cut it inside the namespace (D-P5-02)", () => {
    // arrange
    const tool = { piName: LONG_PI_NAME, builtinServer: LONG_SERVER };

    // act
    const hookToolName = claudeFormToolName(tool);

    // assert
    assert.strictEqual(hookToolName, LONG_PI_NAME);
  });

  test("keeps the hash as the tool segment when Pi's cut ends just past the namespace (D-P5-02)", () => {
    // arrange
    const tool = { piName: `${EDGE_NAMESPACE}__f5437d26`, builtinServer: EDGE_SERVER };

    // act
    const hookToolName = claudeFormToolName(tool);

    // assert
    assert.strictEqual(hookToolName, `mcp__${EDGE_SERVER}__f5437d26`);
  });

  test("keeps Pi's name of a tool that no built-in server serves (D-P5-05)", () => {
    // arrange
    const tool = hookDemoTool();

    // act
    const hookToolName = claudeFormToolName({ ...tool, builtinServer: undefined });

    // assert
    assert.strictEqual(hookToolName, "mcp__plugin_hook_demo_stub_server__echo");
  });
});

describe("recoverAdapterToolName", () => {
  test("recovers a verified 64-character adapter name with a hash-shaped tail", () => {
    // arrange
    const piName = `mcp__plugin_demo_${"x".repeat(37)}__deadbeef`;
    const tool = { piName, builtinServer: undefined };

    // act
    const recovered = recoverAdapterToolName(tool, () => [], piName);

    // assert
    assert.strictEqual(piName.length, 64);
    assert.deepStrictEqual(recovered, { ...tool, claudeName: piName });
    assert.strictEqual(serverPrefixNames(`mcp__plugin_demo_${"x".repeat(37)}__`, recovered), true);
  });

  test("keeps the long-prefix guard when details disagree with a hash-shaped literal", () => {
    // arrange
    const piName = `mcp__plugin_demo_${"x".repeat(37)}__deadbeef`;
    const tool = { piName, builtinServer: undefined };
    const otherName = `mcp__plugin_demo_${"x".repeat(37)}__deadbeea`;

    // act
    const recovered = recoverAdapterToolName(tool, () => [piName], otherName);

    // assert
    assert.strictEqual(recovered, tool);
    assert.strictEqual(serverPrefixNames(`mcp__plugin_demo_${"x".repeat(37)}__`, recovered), false);
  });

  test("recovers the first full name whose adapter cut equals Pi's name (D-PG1-08)", () => {
    // arrange
    const tool = {
      piName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      builtinServer: undefined,
    };
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const candidates = () => [fullName.replace("__echo", "__other"), fullName];

    // act
    const recovered = recoverAdapterToolName(tool, candidates);

    // assert
    assert.deepStrictEqual(recovered, { ...tool, claudeName: fullName });
  });

  for (const { piName, builtinServer } of [
    { piName: "bash", builtinServer: undefined },
    { piName: "mcp__plugin_demo_stub__echo", builtinServer: undefined },
    {
      piName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      builtinServer: "demo",
    },
    {
      piName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bcX",
      builtinServer: undefined,
    },
    {
      piName: "notmc_plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      builtinServer: undefined,
    },
  ]) {
    test(`keeps ${piName} without reading candidates (D-PG1-08)`, () => {
      // arrange
      const tool = { piName, builtinServer };
      const candidates = (): string[] => {
        throw new Error("unexpected candidate read");
      };

      // act
      const recovered = recoverAdapterToolName(tool, candidates);

      // assert
      assert.strictEqual(recovered, tool);
    });
  }

  for (const candidates of [
    [],
    ["mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__other"],
    ["short"],
  ]) {
    test(`keeps Pi's cut name when ${candidates.length === 0 ? "no" : candidates[0]} candidate fits (D-PG1-08)`, () => {
      // arrange
      const tool = {
        piName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
        builtinServer: undefined,
      };

      // act
      const recovered = recoverAdapterToolName(tool, () => candidates);

      // assert
      assert.strictEqual(recovered, tool);
    });
  }
});
