import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  asksForReachedTool,
  claudeFormToolName,
  claudeToolName,
  cutNameFitsPattern,
  cutNameMayBe,
  hookPatternNames,
  isMcpProxyCall,
  isMcpProxyToolName,
  isProxiedTool,
  looksLikeCutAdapterToolName,
  mayReachTool,
  memoryProxyKey,
  memoryToolExcludes,
  proxiedIdentity,
  proxiedToolOf,
  reachedToolIdentity,
  readProxiedTools,
  recoverAdapterToolName,
  serverPrefixNames,
  toolLiteralNames,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";

import type { McpToolIdentity } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";

const LONG_SERVER = "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server";
const LONG_PI_NAME = "mcp__plugin_hook_proxy_shaped_tool_names_of_a_long_plug_b152d32d";
const NO_KEYS: ReadonlySet<string> = new Set();
const HASHED_KEY = `plugin_demo_${"s".repeat(47)}_`;
const HASHED_PROXY = `mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a466835b6c3`;
const EDGE_SERVER = `edge-server-${"a".repeat(37)}`;
const EDGE_NAMESPACE = `mcp__edge_server_${"a".repeat(37)}`;

function hookDemoTool(piName = "mcp__plugin_hook_demo_stub_server__echo"): McpToolIdentity {
  return { piName, builtinServer: "plugin_hook-demo_stub-server" };
}

// A tool of the server that is registered in memory under `key`.
function memoryTool(piName: string, key = "plugin_my-demo_srv_"): McpToolIdentity {
  return { piName, builtinServer: undefined, memoryServer: key };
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
      const proxyName = isMcpProxyToolName(toolName, NO_KEYS);

      // assert
      assert.strictEqual(proxyName, proxy);
    });
  }

  for (const { toolName, proxy } of [
    { toolName: "mcp__plugin_demo_a__b_", proxy: true },
    { toolName: HASHED_PROXY, proxy: true },
    { toolName: "mcp", proxy: true },
    { toolName: "mcp__plugin_demo_a__b___echo", proxy: false },
    { toolName: "mcp__plugin_demo_a__c_", proxy: false },
    { toolName: "read", proxy: false },
  ]) {
    test(`reads ${toolName} as a proxy name beside registered keys: ${proxy} (D-PO5-04)`, () => {
      // arrange
      const memoryServers = new Set(["plugin_demo_a__b_", HASHED_KEY]);

      // act
      const proxyName = isMcpProxyToolName(toolName, memoryServers);

      // assert
      assert.strictEqual(proxyName, proxy);
    });
  }
});

describe("memoryProxyKey", () => {
  for (const { toolName, key } of [
    { toolName: "mcp__plugin_my_demo_srv_", key: "plugin_my-demo_srv_" },
    { toolName: HASHED_PROXY, key: HASHED_KEY },
    { toolName: "mcp__plugin_my_demo_srv___echo", key: undefined },
    { toolName: "mcp", key: undefined },
  ]) {
    test(`gives the key ${key} for the tool ${toolName} (D-PO5-04)`, () => {
      // act
      const proxied = memoryProxyKey(toolName, new Set(["plugin_my-demo_srv_", HASHED_KEY]));

      // assert
      assert.strictEqual(proxied, key);
    });
  }
});

describe("proxiedToolOf", () => {
  for (const { title, toolName, input, proxied } of [
    {
      title: "a call of a server's own proxy that names a tool",
      toolName: "mcp__plugin_my_demo_srv_",
      input: { tool: "get-it", args: {} },
      proxied: { serverKey: "plugin_my-demo_srv_", spelling: "get-it" },
    },
    {
      title: "such a call with an action, which this proxy does not read",
      toolName: "mcp__plugin_my_demo_srv_",
      input: { tool: "get-it", action: "describe" },
      proxied: { serverKey: "plugin_my-demo_srv_", spelling: "get-it" },
    },
    {
      title: "a call of a server's own proxy that names no tool",
      toolName: "mcp__plugin_my_demo_srv_",
      input: { search: "get" },
      proxied: undefined,
    },
    {
      title: "a call of a server's own proxy with an empty name",
      toolName: "mcp__plugin_my_demo_srv_",
      input: { tool: "" },
      proxied: undefined,
    },
    {
      title: "a call of the mcp proxy",
      toolName: "mcp",
      input: { tool: "get-it" },
      proxied: undefined,
    },
  ]) {
    test(`gives ${proxied === undefined ? "no tool" : "the tool"} for ${title} (D-PO5-04)`, () => {
      // act
      const asked = proxiedToolOf({ toolName, input }, new Set(["plugin_my-demo_srv_"]));

      // assert
      assert.deepStrictEqual(asked, proxied);
    });
  }
});

describe("proxiedIdentity", () => {
  test("names the server and the tool that the proxy is asked for (D-PO5-04)", () => {
    // arrange
    const proxied = { serverKey: "plugin_my-demo_srv_", spelling: "get-it" };

    // act
    const identity = proxiedIdentity("mcp__plugin_my_demo_srv_", proxied);

    // assert
    assert.deepStrictEqual(identity, {
      piName: "mcp__plugin_my_demo_srv_",
      builtinServer: undefined,
      memoryServer: "plugin_my-demo_srv_",
      proxied,
    });
  });
});

describe("claudeToolName", () => {
  for (const { server, tool, name } of [
    { server: "plugin_my-demo_srv", tool: "get-it", name: "mcp__plugin_my-demo_srv__get-it" },
    { server: "my.server", tool: "get.it/now", name: "mcp__my_server__get_it_now" },
    { server: "srv", tool: "x".repeat(70), name: `mcp__srv__${"x".repeat(70)}` },
  ]) {
    test(`gives Claude Code's name of the tool ${tool} of ${server}, whole (D-PO5-04)`, () => {
      // act
      const toolName = claudeToolName(server, tool);

      // assert
      assert.strictEqual(toolName, name);
    });
  }
});

describe("reachedToolIdentity", () => {
  test("compares the one name that is known (D-PO5-04)", () => {
    // act
    const identity = reachedToolIdentity("mcp__my-server__get-it", "my-server");

    // assert
    assert.deepStrictEqual(identity, {
      piName: "mcp__my-server__get-it",
      claudeName: "mcp__my-server__get-it",
      builtinServer: undefined,
      reachedServer: "my-server",
    });
  });
});

// A tool of a server from the adapter's file.
function entryTool(piName: string): McpToolIdentity {
  return { piName, builtinServer: undefined };
}

for (const { title, tool, reached, asks, may } of [
  {
    title: "Pi's folded name of the tool",
    tool: memoryTool("mcp__plugin_my_demo_srv___get_it"),
    asks: true,
    may: true,
  },
  {
    title: "Pi's name of another tool",
    tool: memoryTool("mcp__plugin_my_demo_srv___put_it"),
    asks: false,
    may: false,
  },
  {
    title: "a name with the hash of another tool",
    tool: memoryTool("mcp__plugin_my_demo_srv___get_it_0a1b2c3d"),
    asks: false,
    may: true,
  },
  {
    title: "a name on another server",
    tool: memoryTool("mcp__plugin_other_srv___get_it", "plugin_other_srv_"),
    asks: false,
    may: false,
  },
  {
    title: "a proxy's call of the tool",
    tool: proxiedIdentity("mcp", { serverKey: "plugin_my-demo_srv_", spelling: "get_it" }),
    asks: true,
    may: true,
  },
  {
    title: "a proxy's call of another tool",
    tool: proxiedIdentity("mcp", { serverKey: "plugin_my-demo_srv_", spelling: "put_it" }),
    asks: false,
    may: false,
  },
  {
    title: "a proxy's call of another server",
    tool: proxiedIdentity("mcp", { serverKey: "plugin_other_srv_", spelling: "get_it" }),
    asks: false,
    may: false,
  },
  {
    title: "the folded name of a tool that the adapter does not register directly",
    tool: entryTool("mcp__my_server__get_it"),
    reached: { server: "my-server", tool: "get-it" },
    asks: true,
    may: true,
  },
  {
    title: "the folded name of another tool of that server",
    tool: entryTool("mcp__my_server__put_it"),
    reached: { server: "my-server", tool: "get-it" },
    asks: false,
    may: false,
  },
  {
    title: "a name of that server with the hash of another tool",
    tool: entryTool("mcp__my_server__get_it_0a1b2c3d"),
    reached: { server: "my-server", tool: "get-it" },
    asks: false,
    may: true,
  },
  {
    title: "a name that the adapter shows of the tool",
    tool: entryTool("my-server_get-it"),
    reached: { server: "my-server", tool: "get-it", shownName: "my-server_get-it" },
    asks: true,
    may: true,
  },
  {
    title: "another name than the one that the adapter shows of the tool",
    tool: entryTool("my-server_put-it"),
    reached: { server: "my-server", tool: "get-it", shownName: "my-server_get-it" },
    asks: false,
    may: false,
  },
]) {
  const target = reached ?? { server: "plugin_my-demo_srv_", tool: "get-it" };

  test(`says for ${title} whether it asks for the tool: ${asks} (D-PO5-04)`, () => {
    // act
    const isAsking = asksForReachedTool(tool, target);

    // assert
    assert.strictEqual(isAsking, asks);
  });

  test(`says for ${title} whether its call can reach the tool: ${may} (D-PO5-04)`, () => {
    // act
    const isAble = mayReachTool(tool, target);

    // assert
    assert.strictEqual(isAble, may);
  });
}

describe("a tool of a server from the adapter's file whose own name the adapter told", () => {
  const TOLD: McpToolIdentity = {
    piName: "mcp__my_server__get_it",
    builtinServer: undefined,
    ownName: "mcp__my-server__get-it",
  };

  for (const { literal, names } of [
    { literal: "mcp__my-server__get-it", names: true },
    { literal: "mcp__my_server__get_it", names: true },
    { literal: "mcp__my-server__put-it", names: false },
  ]) {
    test(`says for the literal ${literal} whether it names the tool: ${names} (D-PO5-04)`, () => {
      // act
      const isNamed = toolLiteralNames(literal, TOLD);

      // assert
      assert.strictEqual(isNamed, names);
    });
  }

  for (const { prefix, names } of [
    { prefix: "mcp__my-server__", names: true },
    { prefix: "mcp__my_server__", names: true },
    { prefix: "mcp__my__", names: false },
  ]) {
    test(`says for the prefix ${prefix} whether it names the server: ${names} (D-PO5-04)`, () => {
      // act
      const isNamed = serverPrefixNames(prefix, TOLD);

      // assert
      assert.strictEqual(isNamed, names);
    });
  }

  test("a pattern is tested against Claude Code's name after the one that Pi has (D-PO5-04)", () => {
    // act
    const names = hookPatternNames(TOLD, "mcp__.*");

    // assert
    assert.deepStrictEqual(names, ["mcp__my_server__get_it", "mcp__my-server__get-it"]);
  });
});

describe("isProxiedTool", () => {
  for (const { title, tool, same } of [
    {
      title: "the tool that the proxy was asked for",
      tool: memoryTool("mcp__plugin_my_demo_srv___get_it"),
      same: true,
    },
    {
      title: "another tool of the server",
      tool: memoryTool("mcp__plugin_my_demo_srv___put_it"),
      same: false,
    },
    {
      title: "a tool whose name Pi cut inside the server's part",
      tool: memoryTool("mcp__plugin_my_demo_0a1b2c3d"),
      same: true,
    },
    {
      title: "a tool of another server",
      tool: memoryTool("mcp__plugin_other_srv___get_it", "plugin_other_srv_"),
      same: false,
    },
  ]) {
    test(`says of ${title} whether its hooks were the proxy's: ${same} (D-PO5-04)`, () => {
      // act
      const proxied = isProxiedTool(tool, {
        serverKey: "plugin_my-demo_srv_",
        spelling: "get-it",
      });

      // assert
      assert.strictEqual(proxied, same);
    });
  }
});

const LONG_KEY = "plugin_kubernetes-operations_kubernetes-cluster-admin_";
const CUT_DELETE = {
  serverKey: LONG_KEY,
  spelling: "mcp__plugin_kubernetes-operations_kubernetes-cluster-ad_b5359fe7",
  otherServers: true,
} as const;

describe("readProxiedTools", () => {
  const listPods = "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__list_pods";
  const deleteNamespace =
    "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace";
  const otherServer = { ...CUT_DELETE, serverKey: "plugin_kubernetes-operations_other_" };
  for (const { title, proxied, literals, read } of [
    {
      title: "the own name of the tool that a hook names in place of a cut spelling",
      proxied: [CUT_DELETE],
      literals: [listPods, "Edit", deleteNamespace],
      read: [{ serverKey: LONG_KEY, spelling: "delete_namespace" }],
    },
    {
      title: "only the server whose tool the hash proves",
      proxied: [otherServer, CUT_DELETE],
      literals: [deleteNamespace],
      read: [{ serverKey: LONG_KEY, spelling: "delete_namespace" }],
    },
    {
      title: "the cut spelling when the hooks name only other tools",
      proxied: [CUT_DELETE],
      literals: [listPods],
      read: [CUT_DELETE],
    },
    {
      title: "a whole name as the call spells it",
      proxied: [{ serverKey: LONG_KEY, spelling: "delete-namespace" }],
      literals: [deleteNamespace],
      read: [{ serverKey: LONG_KEY, spelling: "delete-namespace" }],
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const tools = readProxiedTools(proxied, () => literals);

      // assert
      assert.deepStrictEqual(tools, read);
    });
  }
});

describe("cutNameFitsPattern", () => {
  for (const { title, tool, source, fits } of [
    {
      title: "a tool that a cut spelling hides",
      tool: proxiedIdentity("mcp", CUT_DELETE),
      source: "delete_.*",
      fits: true,
    },
    {
      title: "a tool that a cut spelling hides, for a pattern of another server",
      tool: proxiedIdentity("mcp", CUT_DELETE),
      source: "mcp__github__.*",
      fits: false,
    },
    {
      title: "a tool with a whole name",
      tool: proxiedIdentity("mcp", { serverKey: LONG_KEY, spelling: "get-it" }),
      source: "delete_.*",
      fits: false,
    },
    {
      title: "a tool that no proxy is asked for",
      tool: memoryTool("mcp__plugin_my_demo_srv___get_it"),
      source: "delete_.*",
      fits: false,
    },
  ]) {
    test(`says of ${title} whether the pattern can name it: ${fits} (D-PO5-04)`, () => {
      // act
      const canName = cutNameFitsPattern(source, tool);

      // assert
      assert.strictEqual(canName, fits);
    });
  }
});

describe("hookPatternNames", () => {
  for (const { title, tool, names } of [
    {
      title: "one name for a tool of Pi's built-in MCP",
      tool: hookDemoTool(),
      names: ["mcp__plugin_hook-demo_stub-server__echo"],
    },
    {
      title: "each name that a _ of a tool of Pi's built-in MCP can stand for",
      tool: hookDemoTool("mcp__plugin_hook_demo_stub_server__get_it"),
      names: [
        "mcp__plugin_hook-demo_stub-server__get_it",
        "mcp__plugin_hook-demo_stub-server__get-it",
      ],
    },
    {
      title: "each name that a _ of a tool of a server in memory can stand for",
      tool: memoryTool("mcp__plugin_my_demo_srv___get_it"),
      names: ["mcp__plugin_my-demo_srv__get_it", "mcp__plugin_my-demo_srv__get-it"],
    },
    {
      title: "the names without the hash that Pi adds to a name that another tool has",
      tool: memoryTool("mcp__plugin_my_demo_srv___get_it_0a1b2c3d"),
      names: [
        "mcp__plugin_my-demo_srv__get_it_0a1b2c3d",
        "mcp__plugin_my-demo_srv__get_it-0a1b2c3d",
        "mcp__plugin_my-demo_srv__get-it_0a1b2c3d",
        "mcp__plugin_my-demo_srv__get-it-0a1b2c3d",
        "mcp__plugin_my-demo_srv__get_it",
        "mcp__plugin_my-demo_srv__get-it",
      ],
    },
    {
      title: "only names with the hash for a cut name",
      tool: memoryTool(`mcp__plugin_my_demo_srv___${"a".repeat(29)}_0a1b2c3d`),
      names: [
        `mcp__plugin_my-demo_srv__${"a".repeat(29)}_0a1b2c3d`,
        `mcp__plugin_my-demo_srv__${"a".repeat(29)}-0a1b2c3d`,
      ],
    },
    {
      title: "Pi's name of a tool whose name is cut inside the server's part",
      tool: { piName: LONG_PI_NAME, builtinServer: LONG_SERVER },
      names: [LONG_PI_NAME],
    },
    {
      title: "Pi's name of a tool of the adapter's file",
      tool: { piName: "mcp__github__get_it", builtinServer: undefined },
      names: ["mcp__github__get_it"],
    },
    {
      title: "each spelling of the tool that a server's own proxy is asked for",
      tool: proxiedIdentity("mcp__plugin_my_demo_srv_", {
        serverKey: "plugin_my-demo_srv_",
        spelling: "get_it",
      }),
      names: ["mcp__plugin_my-demo_srv__get_it", "mcp__plugin_my-demo_srv__get-it"],
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const patternNames = hookPatternNames(tool, ".*");

      // assert
      assert.deepStrictEqual(patternNames, names);
    });
  }

  for (const { source, hyphens } of [
    { source: "mcp__plugin_my-demo_srv__(?!get_).*", hyphens: false },
    { source: "mcp__plugin_my-demo_srv__.*(?<!_it)$", hyphens: false },
    { source: "mcp__plugin_my-demo_srv__get-.*", hyphens: true },
    { source: "mcp__plugin_my-demo_srv__get-.*|mcp__github__.*", hyphens: true },
    { source: "mcp__plugin.*get-it|mcp__github__.*", hyphens: true },
    { source: "mcp__.*__get[^_]it", hyphens: true },
    { source: "mcp__plugin_my-demo_srv__(?!get-).*", hyphens: true },
    { source: "mcp__plugin_my-demo_srv__(?!get_)[A-Za-z0-9_]+", hyphens: false },
    { source: "mcp__plugin_my-demo_srv__(?!list_)[a-z_-]+", hyphens: true },
    { source: "mcp__plugin_my-demo_srv__(?!list_)get[-_]it", hyphens: true },
    { source: "get-it$", hyphens: true },
  ]) {
    test(`gives the names with a - ${hyphens ? "" : "not "}to the pattern ${source} (D-PO5-04)`, () => {
      // arrange
      const direct = memoryTool("mcp__plugin_my_demo_srv___get_it");
      const proxied = proxiedIdentity("mcp__plugin_my_demo_srv_", {
        serverKey: "plugin_my-demo_srv_",
        spelling: "get_it",
      });
      const names = ["mcp__plugin_my-demo_srv__get_it", "mcp__plugin_my-demo_srv__get-it"];
      const expected = hyphens ? names : names.slice(0, 1);

      // act
      const directNames = hookPatternNames(direct, source);
      const proxiedNames = hookPatternNames(proxied, source);

      // assert
      assert.deepStrictEqual(directNames, expected);
      assert.deepStrictEqual(proxiedNames, expected);
    });
  }

  test("gives a - that the call of a proxy spells to a pattern without one (D-PO5-04)", () => {
    // arrange
    const tool = proxiedIdentity("mcp__plugin_my_demo_srv_", {
      serverKey: "plugin_my-demo_srv_",
      spelling: "get-it",
    });

    // act
    const patternNames = hookPatternNames(tool, "mcp__.*__(?!list_).*");

    // assert
    assert.deepStrictEqual(patternNames, [
      "mcp__plugin_my-demo_srv__get_it",
      "mcp__plugin_my-demo_srv__get-it",
    ]);
  });
});

describe("isMcpProxyCall", () => {
  test("reads a call of the own proxy of a key that holds __ as a proxy call (D-PO5-04)", () => {
    // arrange
    const event = { toolName: "mcp__plugin_demo_a__b_", input: { tool: "echo" } };

    // act
    const shaped = isMcpProxyCall(event, new Set(["plugin_demo_a__b_"]));

    // assert
    assert.strictEqual(shaped, true);
  });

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
      const shaped = isMcpProxyCall(event, NO_KEYS);

      // assert
      assert.strictEqual(shaped, proxy);
    });
  }
});

describe("toolLiteralNames", () => {
  for (const { literal, fires } of [
    { literal: "mcp__plugin_my-demo_srv__get-it", fires: true },
    { literal: "mcp__plugin_my-demo_srv__put-it", fires: false },
    { literal: "mcp__plugin_my_demo_srv__get-it", fires: false },
  ]) {
    test(`compares ${literal} with the tool that a server's own proxy is asked for: ${fires} (D-PO5-04)`, () => {
      // arrange
      const tool = proxiedIdentity("mcp__plugin_my_demo_srv_", {
        serverKey: "plugin_my-demo_srv_",
        spelling: "get-it",
      });

      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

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

  for (const { literal, piName, fires } of [
    {
      literal: "mcp__plugin_my-demo_srv__get-it",
      piName: "mcp__plugin_my_demo_srv___get_it",
      fires: true,
    },
    {
      literal: "mcp__plugin_my-demo_srv__get-it",
      piName: "mcp__plugin_my_demo_srv___get_it_6cb989b8",
      fires: true,
    },
    {
      literal: "mcp__plugin_my-demo_srv__get_it",
      piName: "mcp__plugin_my_demo_srv___get_it_6cb989b8",
      fires: false,
    },
    {
      literal: "mcp__plugin_my_demo_srv__get_it",
      piName: "mcp__plugin_my_demo_srv___get_it",
      fires: false,
    },
    {
      literal: "mcp__plugin_my-demo_srv__other",
      piName: "mcp__plugin_my_demo_srv___get_it",
      fires: false,
    },
  ]) {
    test(`fires ${literal} on ${piName}: ${fires} (D-PO5-04)`, () => {
      // act
      const named = toolLiteralNames(literal, memoryTool(piName));

      // assert
      assert.strictEqual(named, fires);
    });
  }

  test("fires the full name on a tool whose server's namespace is a hash (D-PO5-04)", () => {
    // arrange
    const tool = memoryTool(
      `mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a4_e1a133dd`,
      HASHED_KEY,
    );

    // act
    const named = toolLiteralNames(`mcp__plugin_demo_${"s".repeat(47)}__echo`, tool);

    // assert
    assert.strictEqual(named, true);
  });
});

describe("a tool of a memory server whose result gives its own name", () => {
  const tool = {
    piName: "mcp__plugin_my_demo_srv___get_it_0a1b2c3d",
    builtinServer: undefined,
    memoryServer: "plugin_my-demo_srv_",
    ownName: "mcp__plugin_my-demo_srv__get_it",
  };

  for (const { literal, fires } of [
    { literal: "mcp__plugin_my-demo_srv__get_it", fires: true },
    { literal: "mcp__plugin_my-demo_srv__get-it", fires: false },
  ]) {
    test(`${literal} names it: ${fires} (D-PO5-04)`, () => {
      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  test("a pattern is tested against its own name after the names that Pi's name can stand for (D-PO5-04)", () => {
    // act
    const names = hookPatternNames(
      { ...tool, ownName: "mcp__plugin_my-demo_srv__get-it" },
      "(?!get_).*",
    );

    // assert
    assert.deepStrictEqual(names, [
      "mcp__plugin_my-demo_srv__get_it_0a1b2c3d",
      "mcp__plugin_my-demo_srv__get_it",
      "mcp__plugin_my-demo_srv__get-it",
    ]);
  });

  test("a pattern is tested against its own name when Pi cut the server's part (D-PO5-04)", () => {
    // arrange
    const server = `plugin_${"p".repeat(60)}`;
    const piName = `mcp__plugin_${"p".repeat(43)}_0a1b2c3d`;
    const ownName = `mcp__${server}__echo`;

    // act
    const names = hookPatternNames(
      { piName, builtinServer: undefined, memoryServer: `${server}_`, ownName },
      ".*",
    );

    // assert
    assert.deepStrictEqual(names, [piName, ownName]);
  });
});

describe("a tool of a server from the adapter's file whose own name holds other characters", () => {
  const tool = { piName: "mcp__plugin_my-demo_srv__get/it", builtinServer: undefined };

  for (const { literal, fires } of [
    { literal: "mcp__plugin_my-demo_srv__get_it", fires: true },
    { literal: "mcp__plugin_my-demo_srv__get/it", fires: true },
    { literal: "mcp__plugin_my-demo_srv__get-it", fires: false },
  ]) {
    test(`${literal} names it: ${fires} (D-PG1-08)`, () => {
      // act
      const named = toolLiteralNames(literal, tool);

      // assert
      assert.strictEqual(named, fires);
    });
  }

  test("a pattern is tested against Claude Code's name and the adapter's (D-PG1-08)", () => {
    // act
    const names = hookPatternNames(tool, ".*");

    // assert
    assert.deepStrictEqual(names, [
      "mcp__plugin_my-demo_srv__get_it",
      "mcp__plugin_my-demo_srv__get/it",
    ]);
  });

  for (const { piName, seen } of [
    { piName: tool.piName, seen: "mcp__plugin_my-demo_srv__get_it" },
    { piName: "demo/run", seen: "demo/run" },
  ]) {
    test(`a hook sees the tool ${piName} as ${seen} (D-PG1-08)`, () => {
      // act
      const name = claudeFormToolName({ piName, builtinServer: undefined });

      // assert
      assert.strictEqual(name, seen);
    });
  }
});

describe("cutNameMayBe", () => {
  const longTool = "long_tool_name_".repeat(5);
  const cutLongName = "mcp__plugin_demo_srv___long_tool_name_long_tool_name_lo_0e97962d";
  for (const { title, literal, tool, covered } of [
    {
      title: "a cut name with the kept part of the limited tool",
      literal: `mcp__plugin_demo_srv__${longTool}`,
      tool: memoryTool(cutLongName, "plugin_demo_srv_"),
      covered: true,
    },
    {
      title: "a short name with a hash after the limited tool",
      literal: "mcp__plugin_demo_srv__echo",
      tool: memoryTool("mcp__plugin_demo_srv___echo_00000000", "plugin_demo_srv_"),
      covered: true,
    },
    {
      title: "a name with a hash whose kept part only starts the limited tool's name",
      literal: "mcp__plugin_demo_srv__echoes",
      tool: memoryTool("mcp__plugin_demo_srv___echo_00000000", "plugin_demo_srv_"),
      covered: false,
    },
    {
      title: "a name without a hash",
      literal: "mcp__plugin_demo_srv__echo",
      tool: memoryTool("mcp__plugin_demo_srv___echo", "plugin_demo_srv_"),
      covered: false,
    },
    {
      title: "a cut name of another server",
      literal: `mcp__plugin_demo_other__${longTool}`,
      tool: memoryTool(cutLongName, "plugin_demo_srv_"),
      covered: false,
    },
    {
      title: "a cut name of a server from the file",
      literal: `mcp__plugin_demo_srv__${longTool}`,
      tool: { piName: cutLongName, builtinServer: undefined },
      covered: false,
    },
  ]) {
    test(`counts ${title} as the limited tool: ${covered} (D-PO5-04)`, () => {
      // act
      const mayBe = cutNameMayBe(literal, tool);

      // assert
      assert.strictEqual(mayBe, covered);
    });
  }
});

describe("serverPrefixNames", () => {
  for (const { prefix, fires } of [
    { prefix: "mcp__plugin_my-demo_srv__", fires: true },
    { prefix: "mcp__plugin_my_demo_srv__", fires: false },
    { prefix: "mcp__plugin_my-demo_sr", fires: false },
  ]) {
    test(`fires ${prefix} on a tool of a server in memory only under its key: ${fires} (D-PO5-04)`, () => {
      // act
      const named = serverPrefixNames(prefix, memoryTool("mcp__plugin_my_demo_srv___get_it"));

      // assert
      assert.strictEqual(named, fires);
    });
  }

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
  test("names the tool that a server's own proxy is asked for, whatever its spelling (D-PO5-04)", () => {
    // arrange
    const tool = proxiedIdentity("mcp__plugin_my_demo_srv_", {
      serverKey: "plugin_my-demo_srv_",
      spelling: "plugin_my-demo_srv__get-it",
    });

    // act
    const name = claudeFormToolName(tool);

    // assert
    assert.strictEqual(name, "mcp__plugin_my-demo_srv__get-it");
  });

  for (const { title, tool, hookName } of [
    {
      title: "gives a tool of a server in memory Claude's server segment",
      tool: memoryTool("mcp__plugin_my_demo_srv___get_it"),
      hookName: "mcp__plugin_my-demo_srv__get_it",
    },
    {
      title: "keeps the hash at the end of the name of such a tool",
      tool: memoryTool("mcp__plugin_my_demo_srv___get_it_6cb989b8"),
      hookName: "mcp__plugin_my-demo_srv__get_it_6cb989b8",
    },
    {
      title: "keeps Pi's name when the server's namespace is a hash",
      tool: memoryTool(`mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a4_e1a133dd`, HASHED_KEY),
      hookName: `mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a4_e1a133dd`,
    },
  ]) {
    test(`${title} (D-PO5-04)`, () => {
      // act
      const hookToolName = claudeFormToolName(tool);

      // assert
      assert.strictEqual(hookToolName, hookName);
    });
  }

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
  test("keeps a cut name of a server in memory without reading candidates (D-PO5-04)", () => {
    // arrange
    const tool = memoryTool(
      "mcp__plugin_demo_srv___long_tool_name_long_tool_name_lo_8e33430d",
      "plugin_demo_srv_",
    );
    const candidates = (): string[] => {
      throw new Error("unexpected candidate read");
    };

    // act
    const recovered = recoverAdapterToolName(tool, candidates);

    // assert
    assert.strictEqual(recovered, tool);
  });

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

describe("memoryToolExcludes", () => {
  for (const { title, key, tool, names } of [
    {
      title: "a plain tool",
      key: "plugin_demo_srv_",
      tool: "echo",
      names: [
        "mcp__plugin_demo_srv___echo",
        "mcp__plugin_demo_srv___echo_de6732f1",
        "mcp__plugin_demo_srv_",
      ],
    },
    {
      title: "a tool with a hyphen",
      key: "plugin_demo_srv_",
      tool: "get-it",
      names: [
        "mcp__plugin_demo_srv___get_it",
        "mcp__plugin_demo_srv___get_it_8747b671",
        "mcp__plugin_demo_srv_",
      ],
    },
    {
      title: "a tool with a dot",
      key: "plugin_demo_srv_",
      tool: "get.it",
      names: [
        "mcp__plugin_demo_srv___get_it",
        "mcp__plugin_demo_srv___get_it_9fffc66c",
        "mcp__plugin_demo_srv_",
      ],
    },
    {
      title: "a tool of a server whose key has a hyphen",
      key: "plugin_my-demo_srv_",
      tool: "echo",
      names: [
        "mcp__plugin_my_demo_srv___echo",
        "mcp__plugin_my_demo_srv___echo_2dea2a52",
        "mcp__plugin_my_demo_srv_",
      ],
    },
    {
      title: "a tool whose joined name has 64 characters",
      key: "plugin_demo_srv_",
      tool: "t".repeat(41),
      names: [
        `mcp__plugin_demo_srv___${"t".repeat(41)}`,
        `mcp__plugin_demo_srv___${"t".repeat(32)}_9329d218`,
        "mcp__plugin_demo_srv_",
      ],
    },
    {
      title: "a tool whose joined name has 65 characters",
      key: "plugin_demo_srv_",
      tool: "t".repeat(42),
      names: [`mcp__plugin_demo_srv___${"t".repeat(32)}_*`, "mcp__plugin_demo_srv_"],
    },
    {
      title: "a pattern over tools",
      key: "plugin_demo_srv_",
      tool: "get-*",
      names: ["mcp__plugin_demo_srv___get_*", "mcp__plugin_demo_srv_"],
    },
    {
      title: "a pattern over tools whose names are all cut before its *",
      key: "plugin_demo_srv_",
      tool: `${"t".repeat(33)}*`,
      names: [
        `mcp__plugin_demo_srv___${"t".repeat(33)}*`,
        `mcp__plugin_demo_srv___${"t".repeat(32)}_*`,
        "mcp__plugin_demo_srv_",
      ],
    },
  ]) {
    test(`gives the names in Pi that ${title} can have, and the server's own proxy (D-PO5-04)`, () => {
      // act
      const excludes = memoryToolExcludes(key, tool);

      // assert
      assert.deepStrictEqual(excludes, names);
    });
  }
});
