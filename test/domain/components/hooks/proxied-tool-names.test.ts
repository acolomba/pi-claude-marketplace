import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  nestedToolIsProxied,
  proxiedPatternNames,
  proxiedToolIs,
  proxiedToolNames,
  spellingNamesServer,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/proxied-tool-names.ts";

const SERVER_KEY = "plugin_my-demo_srv_";
const LONG_TOOL = "long_tool_name_".repeat(5);
// The kept part of `mcp__plugin_my_demo_srv__` and `LONG_TOOL`, and a hash.
const CUT_SPELLING = "mcp__plugin_my_demo_srv__long_tool_name_long_tool_name__0a1b2c3d";
// The kept part of `LONG_TOOL` alone, and a hash.
const CUT_BARE_SPELLING = `${LONG_TOOL.slice(0, 55)}_0a1b2c3d`;

describe("spellingNamesServer", () => {
  const longKey = `plugin_${"long-name-".repeat(5)}srv_`;
  for (const { title, serverKey, spelling, named } of [
    {
      title: "the server's name before a tool",
      serverKey: SERVER_KEY,
      spelling: "plugin_my-demo_srv__get-it",
      named: true,
    },
    {
      title: "the server's name with no tool after it",
      serverKey: SERVER_KEY,
      spelling: "mcp__plugin_my-demo_srv__",
      named: false,
    },
    { title: "a tool's own name", serverKey: SERVER_KEY, spelling: "get-it", named: false },
    {
      title: "a cut name that ends inside the server's name",
      serverKey: longKey,
      spelling: `mcp__${longKey}`.slice(0, 55) + "_0a1b2c3d",
      named: true,
    },
    {
      title: "a cut name of another server",
      serverKey: longKey,
      spelling: `${LONG_TOOL.slice(0, 55)}_0a1b2c3d`,
      named: false,
    },
  ]) {
    test(`says of ${title} whether it names the server: ${named} (D-PO5-04)`, () => {
      // act
      const namesServer = spellingNamesServer(serverKey, spelling);

      // assert
      assert.strictEqual(namesServer, named);
    });
  }
});

describe("proxiedToolNames", () => {
  for (const { title, spelling, names } of [
    { title: "the tool's own name", spelling: "get-it", names: ["get_it"] },
    {
      title: "the name after the server's key",
      spelling: "plugin_my-demo_srv__get-it",
      names: ["get_it", "plugin_my_demo_srv__get_it"],
    },
    {
      title: "the name after mcp__ and the server's key",
      spelling: "mcp__plugin_my-demo_srv__get-it",
      names: ["get_it", "mcp__plugin_my_demo_srv__get_it"],
    },
    {
      title: "the name after the key in the adapter's older encoding",
      spelling: "plugin_5f_my_2d_demo_5f_srv_5f__get-it",
      names: ["get_it", "plugin_5f_my_2d_demo_5f_srv_5f__get_it"],
    },
    {
      title: "the server's prefix with no name after it",
      spelling: "plugin_my-demo_srv__",
      names: ["plugin_my_demo_srv__"],
    },
  ]) {
    test(`gives the folded names that ${title} can mean (D-PO5-04)`, () => {
      // act
      const toolNames = proxiedToolNames({ serverKey: SERVER_KEY, spelling });

      // assert
      assert.deepStrictEqual(toolNames, names);
    });
  }
});

describe("proxiedToolIs", () => {
  for (const { title, spelling, toolName, asked } of [
    { title: "the same name", spelling: "get-it", toolName: "get-it", asked: true },
    { title: "a name with - for _", spelling: "get_it", toolName: "get-it", asked: true },
    {
      title: "the name behind the server's prefix",
      spelling: "mcp__plugin_my-demo_srv__get-it",
      toolName: "get-it",
      asked: true,
    },
    { title: "another name", spelling: "get-it", toolName: "put-it", asked: false },
    {
      title: "the name that a cut spelling with the server's prefix starts",
      spelling: CUT_SPELLING,
      toolName: LONG_TOOL,
      asked: true,
    },
    {
      title: "the name that a cut spelling without a prefix starts",
      spelling: CUT_BARE_SPELLING,
      toolName: LONG_TOOL,
      asked: true,
    },
    {
      title: "another name beside a cut spelling",
      spelling: CUT_SPELLING,
      toolName: `other_${LONG_TOOL}`,
      asked: false,
    },
    {
      title: "a name beside a cut spelling that is too short to be cut",
      spelling: CUT_SPELLING,
      toolName: "long_tool_name_long_tool_name_",
      asked: false,
    },
  ]) {
    test(`says of ${title} whether the call can ask for it: ${asked} (D-PO5-04)`, () => {
      // act
      const matches = proxiedToolIs({ serverKey: SERVER_KEY, spelling }, toolName);

      // assert
      assert.strictEqual(matches, asked);
    });
  }
});

describe("proxiedPatternNames", () => {
  for (const { title, spelling, names } of [
    { title: "a name with no separator", spelling: "echo", names: ["echo"] },
    {
      title: "each spelling of a name with two separators",
      spelling: "get-it_now",
      names: ["get_it_now", "get_it-now", "get-it_now", "get-it-now"],
    },
    {
      title: "three spellings of a name with more separators than the limit",
      spelling: "a-b_c_d_e_f_g_h",
      names: ["a_b_c_d_e_f_g_h", "a-b_c_d_e_f_g_h", "a-b-c-d-e-f-g-h"],
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const patternNames = proxiedPatternNames({ serverKey: SERVER_KEY, spelling });

      // assert
      assert.deepStrictEqual(patternNames, names);
    });
  }
});

describe("nestedToolIsProxied", () => {
  for (const { title, spelling, nestedTool, same } of [
    { title: "the same folded name", spelling: "get-it", nestedTool: "get_it", same: true },
    { title: "another name", spelling: "get-it", nestedTool: "put_it", same: false },
    {
      title: "the name with a hash that Pi added",
      spelling: "get-it",
      nestedTool: "get_it_0a1b2c3d",
      same: true,
    },
    {
      title: "another name with a hash",
      spelling: "get-it",
      nestedTool: "put_it_0a1b2c3d",
      same: false,
    },
    {
      title: "the full name of a cut spelling",
      spelling: CUT_BARE_SPELLING,
      nestedTool: LONG_TOOL,
      same: true,
    },
    {
      title: "another full name beside a cut spelling",
      spelling: CUT_BARE_SPELLING,
      nestedTool: "other_tool",
      same: false,
    },
  ]) {
    test(`says of a nested call of ${title} whether it is of the proxy's tool: ${same} (D-PO5-04)`, () => {
      // act
      const proxied = nestedToolIsProxied({ serverKey: SERVER_KEY, spelling }, nestedTool);

      // assert
      assert.strictEqual(proxied, same);
    });
  }
});
