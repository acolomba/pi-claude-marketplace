import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { memoryGrantForm } from "../../../extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts";

import type { AgentGrantForm } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";

const STUB = "plugin_demo_stub_";
const STUB_EXCLUDES = "mcp__plugin_demo_stub__echo,mcp__plugin_demo_stub_";

/** A stored adapter form of the agent `demo:runner` with these lines after its aliases. */
function adapterForm(...grantLines: readonly string[]): AgentGrantForm {
  return { frontmatter: block(grantLines), warnings: ["first note"], droppedTools: ["WebFetch"] };
}

function block(grantLines: readonly string[]): string {
  return [
    "---",
    "name: demo:runner",
    "description: Runs the tools",
    "aliases: pi-claude-marketplace-demo-runner",
    ...grantLines,
    "systemPromptMode: replace",
    "async: true",
    "provenance:",
    "  generatedBy: pi-claude-marketplace",
    "  droppedFields: []",
    "  droppedTools:",
    "    - WebFetch",
    "  warnings:",
    "    - first note",
    "---",
    "",
  ].join("\n");
}

describe("memoryGrantForm", () => {
  test("D-PO5-04: gives an agent that grants a whole server the server's own tool at the same place", () => {
    // arrange
    const base = adapterForm(
      `tools: read,mcp:${STUB},bash`,
      "excludeTools: mcp__plugin_other_x__y",
    );

    // act
    const form = memoryGrantForm(base, new Set([STUB]));

    // assert
    assert.deepStrictEqual(form, {
      frontmatter: block([`tools: read,mcp__${STUB},bash`, "excludeTools: mcp__plugin_other_x__y"]),
      warnings: ["first note"],
      droppedTools: ["WebFetch"],
      agent: "demo:runner",
      leftOut: [],
      starts: true,
    });
  });

  test("D-PO5-04: changes only the grant of the server without an entry", () => {
    // arrange
    const base = adapterForm(`tools: mcp:plugin_demo_docs_,mcp:${STUB}`);

    // act
    const form = memoryGrantForm(base, new Set([STUB, "plugin_demo_unused_"]));

    // assert
    assert.deepStrictEqual(form, {
      frontmatter: block([`tools: mcp:plugin_demo_docs_,mcp__${STUB}`]),
      warnings: ["first note"],
      droppedTools: ["WebFetch"],
      agent: "demo:runner",
      leftOut: [],
      starts: true,
    });
  });

  test("D-PO5-04: writes the server's own tool with an underscore for each hyphen of the key", () => {
    // arrange
    const base = adapterForm("tools: mcp:plugin_my-demo_my-stub_");

    // act
    const form = memoryGrantForm(base, new Set(["plugin_my-demo_my-stub_"]));

    // assert
    assert.strictEqual(form?.frontmatter, block(["tools: mcp__plugin_my_demo_my_stub_"]));
  });

  for (const { label, grantLines, servers } of [
    { label: "no tools list", grantLines: [`excludeTools: ${STUB_EXCLUDES}`], servers: [STUB] },
    { label: "no grant of the server", grantLines: ["tools: read"], servers: [STUB] },
    { label: "a server that has its entry", grantLines: [`tools: mcp:${STUB}`], servers: [] },
  ]) {
    test(`D-PO5-04: gives no form to an agent with ${label}`, () => {
      // act
      const form = memoryGrantForm(adapterForm(...grantLines), new Set(servers));

      // assert
      assert.strictEqual(form, undefined);
    });
  }

  for (const { label, grantLines } of [
    { label: "a single tool", grantLines: [`tools: read,mcp:${STUB}/echo`] },
    {
      label: "a whole server with a denied tool",
      grantLines: [`tools: mcp:${STUB}`, `excludeTools: ${STUB_EXCLUDES}`],
    },
  ]) {
    test(`D-PO5-04: leaves the grant of ${label} as it is`, () => {
      // act
      const form = memoryGrantForm(adapterForm(...grantLines), new Set([STUB]));

      // assert
      assert.strictEqual(form, undefined);
    });
  }
});
