import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  cutPatternMayName,
  isCutSpelling,
  nestedToolIsProxied,
  proxiedPatternNames,
  proxiedToolIs,
  proxiedToolName,
  separatorSpellings,
  spellingNamesServer,
  spellsPiName,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/proxied-tool-names.ts";

const SERVER_KEY = "plugin_my-demo_srv_";
const LONG_TOOL = "long_tool_name_".repeat(5);
// The names that pi-mcp-adapter cuts `LONG_TOOL` to, with the server's prefix and
// without one.
const CUT_SPELLING = "mcp__plugin_my_demo_srv__long_tool_name_long_tool_name__477cddb8";
const CUT_BARE_SPELLING = "long_tool_name_long_tool_name_long_tool_name_long_tool__0a650751";
// A server whose key leaves no room for a tool, and the name that pi-mcp-adapter
// gives its tool `delete_namespace`.
const LONG_KEY = "plugin_kubernetes-operations_kubernetes-cluster-admin_";
const KEYLESS_SPELLING = "mcp__plugin_kubernetes-operations_kubernetes-cluster-ad_b5359fe7";

describe("spellingNamesServer", () => {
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
      serverKey: LONG_KEY,
      spelling: KEYLESS_SPELLING,
      named: true,
    },
    {
      title: "a cut name of another server",
      serverKey: LONG_KEY,
      spelling: CUT_BARE_SPELLING,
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

describe("proxiedToolName", () => {
  for (const { title, serverKey = SERVER_KEY, spelling, name } of [
    { title: "a - of the tool", spelling: "get-it", name: "get-it" },
    {
      title: "a - behind a prefix that spells the server with _",
      spelling: "mcp__plugin_my_demo_srv__get-it",
      name: "get-it",
    },
    {
      title: "a - behind the server's key",
      spelling: "plugin_my-demo_srv__get-it",
      name: "get-it",
    },
    {
      title: "a - behind the server's key in the adapter's older encoding",
      spelling: "plugin_5f_my_2d_demo_5f_srv_5f__get-it",
      name: "get-it",
    },
    {
      title: "the whole spelling of a prefix with no tool after it",
      spelling: "plugin_my-demo_srv__",
      name: "plugin_my-demo_srv__",
    },
    { title: "a _ that the call spells", spelling: "get_it", name: "get_it" },
    { title: "a _ for another character", spelling: "get.it-now", name: "get_it-now" },
    {
      title: "the kept part and the hash of a cut name",
      spelling: CUT_SPELLING,
      name: "long_tool_name_long_tool_name__477cddb8",
    },
    {
      title: "only the hash of a name that is cut inside the server's part",
      serverKey: LONG_KEY,
      spelling: KEYLESS_SPELLING,
      name: "b5359fe7",
    },
    {
      title: "only the hash of a name that is cut before its first letter",
      serverKey: LONG_KEY,
      spelling: "plugin_kubernetes-operations_kubernetes-cluster-admin___ddb51686",
      name: "ddb51686",
    },
  ]) {
    test(`gives ${title} to the hooks (D-PO5-04)`, () => {
      // act
      const toolName = proxiedToolName({ serverKey, spelling });

      // assert
      assert.strictEqual(toolName, name);
    });
  }
});

describe("proxiedToolIs", () => {
  for (const { title, serverKey = SERVER_KEY, spelling, toolName, asked } of [
    { title: "the same name", spelling: "get-it", toolName: "get-it", asked: true },
    { title: "a name with - for _", spelling: "get_it", toolName: "get-it", asked: true },
    {
      title: "the name behind the server's prefix",
      spelling: "mcp__plugin_my-demo_srv__get-it",
      toolName: "get-it",
      asked: true,
    },
    {
      title: "the whole spelling, which can be the tool's own name",
      spelling: "plugin_my-demo_srv__get-it",
      toolName: "plugin_my-demo_srv__get-it",
      asked: true,
    },
    { title: "another name", spelling: "get-it", toolName: "put-it", asked: false },
    {
      title: "the name that a cut spelling with the server's prefix is made of",
      spelling: CUT_SPELLING,
      toolName: LONG_TOOL,
      asked: true,
    },
    {
      title: "the name that a cut spelling with the server's key is made of",
      spelling: "plugin_my-demo_srv__long_tool_name_long_tool_name_long__3c72f2bd",
      toolName: LONG_TOOL,
      asked: true,
    },
    {
      title: "the name that a cut spelling without a prefix is made of",
      spelling: CUT_BARE_SPELLING,
      toolName: LONG_TOOL,
      asked: true,
    },
    {
      title: "a name with - whose cut spelling has the hash of the name with _",
      spelling: "mcp__plugin_my-demo_srv__delete_all_the_things_of_a_ver_e0a7135a",
      toolName: "delete-all-the-things-of-a-very-long-name",
      asked: true,
    },
    {
      title: "the name behind a cut spelling that shows only the server",
      serverKey: LONG_KEY,
      spelling: KEYLESS_SPELLING,
      toolName: "delete_namespace",
      asked: true,
    },
    {
      title: "another name beside a cut spelling that shows only the server",
      serverKey: LONG_KEY,
      spelling: KEYLESS_SPELLING,
      toolName: "list_pods",
      asked: false,
    },
    {
      title: "another name with the kept part of a cut spelling",
      spelling: CUT_SPELLING,
      toolName: `${LONG_TOOL}other`,
      asked: false,
    },
  ]) {
    test(`says of ${title} whether the call can ask for it: ${asked} (D-PO5-04)`, () => {
      // act
      const matches = proxiedToolIs({ serverKey, spelling }, toolName);

      // assert
      assert.strictEqual(matches, asked);
    });
  }
});

describe("isCutSpelling", () => {
  for (const { title, spelling, cut } of [
    { title: "a cut name", spelling: KEYLESS_SPELLING, cut: true },
    { title: "a whole name", spelling: "get-it", cut: false },
    { title: "a longer name that ends like a cut one", spelling: `x${CUT_SPELLING}`, cut: false },
  ]) {
    test(`says whether ${title} is cut: ${cut} (D-PO5-04)`, () => {
      // act
      const isCut = isCutSpelling({ serverKey: SERVER_KEY, spelling });

      // assert
      assert.strictEqual(isCut, cut);
    });
  }
});

describe("cutPatternMayName", () => {
  for (const { title, source, may } of [
    { title: "the tool's own name", source: "delete_namespace", may: true },
    { title: "a text for the tools of every server", source: "mcp__.*__delete_.*", may: true },
    {
      title: "the tool's whole name",
      source: "^mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace$",
      may: true,
    },
    { title: "a start of the server's name", source: "^mcp__plugin_kube.*_namespace", may: true },
    {
      title: "a character that a ? makes optional",
      source: "mcp__plugin_kubernetesx?-operations.*",
      may: true,
    },
    { title: "another server beside the tool", source: "mcp__github__.*|namespace$", may: true },
    { title: "another server", source: "mcp__github__.*", may: false },
    { title: "other tools at the start of the name", source: "^Edit|^mcp__github__.*", may: false },
    { title: "a list of built-in tools", source: "^(Bash|Write)$", may: false },
    { title: "a list of built-in tools without an end", source: "^(Bash|Write)", may: false },
    { title: "a list with a start of an MCP name", source: "^(Bash|mcp)", may: true },
    { title: "a list with every MCP tool", source: "^(Bash|mcp__)", may: true },
    { title: "a list with a tool of another server", source: "^(Bash|mcp__a__b)$", may: false },
    { title: "a list beside another alternative", source: "^(Bash|Write)$|namespace", may: true },
    { title: "a built-in tool that can stand in the name", source: "Bash.*", may: true },
  ]) {
    test(`says of ${title} whether it can name a tool that a cut spelling hides: ${may} (D-PO5-04)`, () => {
      // act
      const canName = cutPatternMayName(
        { serverKey: LONG_KEY, spelling: KEYLESS_SPELLING },
        source,
      );

      // assert
      assert.strictEqual(canName, may);
    });
  }

  for (const { title, source, may } of [
    { title: "the kept part", source: "mcp__plugin_my-demo_srv__long_tool.*end$", may: true },
    { title: "another tool", source: "mcp__plugin_my-demo_srv__list_.*", may: false },
  ]) {
    test(`compares ${title} with the part of the tool that a cut spelling shows: ${may} (D-PO5-04)`, () => {
      // act
      const canName = cutPatternMayName({ serverKey: SERVER_KEY, spelling: CUT_SPELLING }, source);

      // assert
      assert.strictEqual(canName, may);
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
      names: ["a_b_c_d_e_f_g_h", "a-b-c-d-e-f-g-h", "a-b_c_d_e_f_g_h"],
    },
    {
      title: "the one name that the hooks see of a cut name",
      spelling: CUT_SPELLING,
      names: ["long_tool_name_long_tool_name__477cddb8"],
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

describe("separatorSpellings", () => {
  for (const { title, name, spellings } of [
    { title: "a name with no separator", name: "echo", spellings: ["echo"] },
    {
      title: "each - that a _ can stand for",
      name: "get_it_now",
      spellings: ["get_it_now", "get_it-now", "get-it_now", "get-it-now"],
    },
    {
      title: "only the name and every _ as - over the limit",
      name: "a_b_c_d_e_f_g_h",
      spellings: ["a_b_c_d_e_f_g_h", "a-b-c-d-e-f-g-h"],
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const names = separatorSpellings(name);

      // assert
      assert.deepStrictEqual(names, spellings);
    });
  }
});

describe("spellsPiName", () => {
  for (const { spelling, piName, spelled } of [
    { spelling: "get-it", piName: "mcp__github__get_it", spelled: true },
    { spelling: "mcp__github__get-it", piName: "mcp__github__get_it", spelled: true },
    { spelling: "echo", piName: "echo", spelled: true },
    { spelling: "get-it", piName: "mcp__github__drop_it", spelled: false },
    { spelling: "e", piName: "codemode", spelled: false },
  ]) {
    test(`reads ${spelling} ${spelled ? "as" : "not as"} the tool ${piName} (D-PO5-04)`, () => {
      // act
      const matches = spellsPiName(spelling, piName);

      // assert
      assert.strictEqual(matches, spelled);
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
