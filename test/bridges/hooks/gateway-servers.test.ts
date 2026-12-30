import assert from "node:assert/strict";
import test from "node:test";

import { gatewayServers } from "../../../extensions/pi-claude-marketplace/bridges/hooks/gateway-servers.ts";
import { adapterProxyTool, toolInfo } from "../../platform/pi-inventory-seed.ts";

import type { ToolInfo } from "@earendil-works/pi-coding-agent";

const FIRST = "plugin_my-demo_srv_";
const SECOND = "plugin_my-demo_other_";
const LONG = `plugin_${"long-name-".repeat(5)}srv_`;

// A tool that pi-mcp-adapter lists as `name` in `namespace`.
function adapterTool(name: string, namespace?: string): ToolInfo {
  return {
    ...adapterProxyTool(),
    name,
    ...(namespace !== undefined && { namespace: { name: namespace } }),
  } satisfies ToolInfo;
}

const FIRST_GET = adapterTool("mcp__plugin_my_demo_srv___get_it", "mcp__plugin_my_demo_srv_");
const FILE_ECHO = adapterTool("mcp__plugin_my-demo_file__echo", "mcp__plugin_my_demo_file_");
const FILE_FOLDED_ECHO = adapterTool("mcp__github__echo", "mcp__github");

for (const { title, spelling, keys = [FIRST, SECOND, LONG], listed, servers } of [
  {
    title: "every server for a tool's own name, when Pi lists no tool of them",
    spelling: "get-it",
    listed: [],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "the server that the spelling names before the tool",
    spelling: "mcp__plugin_my-demo_other__get-it",
    listed: [],
    servers: { keys: [SECOND], certain: true },
  },
  {
    title: "the server whose name fills a cut spelling",
    spelling: `mcp__${LONG}`.slice(0, 55) + "_0a1b2c3d",
    listed: [],
    servers: { keys: [LONG], certain: true },
  },
  {
    title: "every server, when Pi lists another tool of one of them",
    spelling: "echo",
    listed: [FIRST_GET],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "the only server without certainty, when Pi lists another tool of it",
    spelling: "echo",
    keys: [FIRST],
    listed: [FIRST_GET],
    servers: { keys: [FIRST], certain: false },
  },
  {
    title: "every server, when Pi lists the tool for one of them",
    spelling: "get-it",
    listed: [FIRST_GET],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "the only server, when Pi lists the tool for it",
    spelling: "get-it",
    keys: [FIRST],
    listed: [FIRST_GET],
    servers: { keys: [FIRST], certain: true },
  },
  {
    title: "the only server without certainty, when Pi lists no tool of it",
    spelling: "get-it",
    keys: [FIRST],
    listed: [],
    servers: { keys: [FIRST], certain: false },
  },
  {
    title: "every server that a cut spelling can name",
    spelling: "mcp__plugin_my-demo_a-long-name-of-a-server-that-is-cut_0a1b2c3d",
    keys: [
      "plugin_my-demo_a-long-name-of-a-server-that-is-cut-one_",
      "plugin_my-demo_a-long-name-of-a-server-that-is-cut-two_",
    ],
    listed: [],
    servers: {
      keys: [
        "plugin_my-demo_a-long-name-of-a-server-that-is-cut-one_",
        "plugin_my-demo_a-long-name-of-a-server-that-is-cut-two_",
      ],
      certain: false,
    },
  },
  {
    title: "every server for a name that a tool from the adapter's file has too",
    spelling: "echo",
    listed: [FILE_FOLDED_ECHO],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "no server for Pi's name of a tool from the adapter's file",
    spelling: "mcp__plugin_my-demo_file__echo",
    listed: [FILE_ECHO],
    servers: { keys: [], certain: true },
  },
  {
    title: "every server for the folded name that Pi gives a tool from the adapter's file",
    spelling: "mcp__github__echo",
    listed: [FILE_FOLDED_ECHO],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "every server for the server and the tool of a folded name",
    spelling: "github_echo",
    listed: [FILE_FOLDED_ECHO],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "every server for a name that differs from the shown name of a tool only by a -",
    spelling: "my_server_x",
    listed: [adapterTool("my-server_x")],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
  {
    title: "no server for a tool from the adapter's file that has no namespace",
    spelling: "echo",
    listed: [adapterTool("echo")],
    servers: { keys: [], certain: true },
  },
  {
    title: "every server for the name of a tool that another extension registered",
    spelling: "echo",
    listed: [toolInfo("echo")],
    servers: { keys: [FIRST, SECOND, LONG], certain: false },
  },
]) {
  test(`gives ${title} (D-PO5-04)`, () => {
    // arrange
    const piTools = [adapterProxyTool(), ...listed];

    // act
    const reached = gatewayServers(spelling, keys, piTools);

    // assert
    assert.deepStrictEqual(reached, servers);
  });
}
