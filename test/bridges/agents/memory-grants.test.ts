import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  grantNoticesAfterSave,
  leftOutNotices,
  newLeftOutNotices,
  withToldGrants,
  memoryGrantForm,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts";
import { profileFor } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";

import type {
  AgentGrantForm,
  AgentsIndexRow,
} from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import type { McpAgentGrantLeftOutNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

const STUB = "plugin_demo_stub_";
const STUB_EXCLUDES = "mcp__plugin_demo_stub__echo,mcp__plugin_demo_stub_";

const WHY =
  "The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server.";
const WAY_OUT =
  "To give the agent all of them, name mcp__plugin_demo_stub_ in the tools of a pi-subagents agent override.";
const SERVER_LEFT_OUT = `the agent does not get the server "${STUB}", because the agent denies one or more of its tools. ${WHY} ${WAY_OUT}`;

/** The warning on the left-out single tools `tools`. */
function toolsLeftOut(tools: string): string {
  return `the agent does not get these tools of the server "${STUB}": ${tools}. ${WHY} ${WAY_OUT}`;
}

/** The list item of a warning as the file writes it: in quote marks when it holds `: `. */
function warningItem(warning: string): string {
  return warning.includes(": ") ? JSON.stringify(warning) : warning;
}

/** A stored adapter form of the agent `demo:runner` with these lines after its aliases. */
function adapterForm(...grantLines: readonly string[]): AgentGrantForm {
  return { frontmatter: block(grantLines), warnings: ["first note"], droppedTools: ["WebFetch"] };
}

/** The block with these lines after its aliases and these texts at the end of its warnings. */
function block(grantLines: readonly string[], warnings: readonly string[] = []): string {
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
    ...warnings.map((warning) => `    - ${warningItem(warning)}`),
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
    {
      label: "a single tool of a server that has its entry",
      grantLines: [`tools: mcp:${STUB}/echo`],
      servers: [],
    },
  ]) {
    test(`D-PO5-04: gives no form to an agent with ${label}`, () => {
      // act
      const form = memoryGrantForm(adapterForm(...grantLines), new Set(servers));

      // assert
      assert.strictEqual(form, undefined);
    });
  }

  for (const { label, grantLines, expected } of [
    {
      label: "leaves out a single tool of the server",
      grantLines: [`tools: mcp:${STUB}/echo,read`],
      expected: {
        lines: ["tools: read"],
        leftOut: [{ server: STUB, tools: ["echo"] }],
        starts: true,
        warnings: [toolsLeftOut("echo")],
      },
    },
    {
      label: "names two single tools of the server in one report, in their order",
      grantLines: [`tools: mcp:${STUB}/query,read,mcp:${STUB}/echo`],
      expected: {
        lines: ["tools: read"],
        leftOut: [{ server: STUB, tools: ["query", "echo"] }],
        starts: true,
        warnings: [toolsLeftOut("query, echo")],
      },
    },
    {
      label: "leaves out a whole server whose tool the agent denies",
      grantLines: [`tools: read,mcp:${STUB}`, `excludeTools: ${STUB_EXCLUDES}`],
      expected: {
        lines: ["tools: read", `excludeTools: ${STUB_EXCLUDES}`],
        leftOut: [{ server: STUB, tools: [] }],
        starts: true,
        warnings: [SERVER_LEFT_OUT],
      },
    },
    {
      label: "leaves out a whole server when an earlier release stored only the joined name",
      grantLines: [`tools: read,mcp:${STUB}`, "excludeTools: mcp__plugin_demo_stub__echo"],
      expected: {
        lines: ["tools: read", "excludeTools: mcp__plugin_demo_stub__echo"],
        leftOut: [{ server: STUB, tools: [] }],
        starts: true,
        warnings: [SERVER_LEFT_OUT],
      },
    },
    {
      label: "leaves out a whole server whose own tool the agent denies",
      grantLines: [`tools: read,mcp:${STUB}`, "excludeTools: mcp__plugin_demo_stub_"],
      expected: {
        lines: ["tools: read", "excludeTools: mcp__plugin_demo_stub_"],
        leftOut: [{ server: STUB, tools: [] }],
        starts: true,
        warnings: [SERVER_LEFT_OUT],
      },
    },
    {
      label: "gives one report without a tool for a single tool beside a whole grant that goes",
      grantLines: [`tools: mcp:${STUB}/query,read,mcp:${STUB}`, `excludeTools: ${STUB_EXCLUDES}`],
      expected: {
        lines: ["tools: read", `excludeTools: ${STUB_EXCLUDES}`],
        leftOut: [{ server: STUB, tools: [] }],
        starts: true,
        warnings: [SERVER_LEFT_OUT],
      },
    },
    {
      label: "gives no report for a single tool beside a whole grant that stays",
      grantLines: [`tools: mcp:${STUB}/query,mcp:${STUB}`],
      expected: { lines: [`tools: mcp__${STUB}`], leftOut: [], starts: true, warnings: [] },
    },
    {
      label:
        "keeps a whole server when the agent denies a tool of a server whose name starts alike",
      grantLines: [`tools: mcp:${STUB}`, "excludeTools: mcp__plugin_demo_stub-two__echo"],
      expected: {
        lines: [`tools: mcp__${STUB}`, "excludeTools: mcp__plugin_demo_stub-two__echo"],
        leftOut: [],
        starts: true,
        warnings: [],
      },
    },
    {
      label: "keeps the tools line when no tool would be left (AG-11)",
      grantLines: [`tools: mcp:${STUB}/echo`],
      expected: {
        lines: [`tools: mcp:${STUB}/echo`],
        leftOut: [{ server: STUB, tools: ["echo"] }],
        starts: false,
        warnings: [
          `the agent does not get these tools of the server "${STUB}": echo. No tool of the agent's list is left, so pi-subagents does not start the agent. ${WHY} ${WAY_OUT}`,
        ],
      },
    },
  ]) {
    test(`D-PO5-04: ${label}`, () => {
      // arrange
      const base = adapterForm(...grantLines);

      // act
      const form = memoryGrantForm(base, new Set([STUB]));

      // assert
      assert.deepStrictEqual(form, {
        frontmatter: block(expected.lines, expected.warnings),
        warnings: ["first note", ...expected.warnings],
        droppedTools: ["WebFetch"],
        agent: "demo:runner",
        leftOut: expected.leftOut,
        starts: expected.starts,
      });
    });
  }

  test("D-PO5-04: gives one report for each server, in the order of the tools list", () => {
    // arrange
    const base = adapterForm(`tools: mcp:plugin_demo_web_/get,mcp:${STUB}/echo,read`);

    // act
    const form = memoryGrantForm(base, new Set([STUB, "plugin_demo_web_"]));

    // assert
    assert.deepStrictEqual(form?.leftOut, [
      { server: "plugin_demo_web_", tools: ["get"] },
      { server: STUB, tools: ["echo"] },
    ]);
    assert.strictEqual(form.warnings.length, 3);
  });

  test("D-PO5-04: does not take a server for another one whose key has one character more", () => {
    // arrange
    const base = adapterForm(`tools: read,mcp:${STUB}_`);

    // act
    const form = memoryGrantForm(base, new Set([STUB]));

    // assert
    assert.strictEqual(form, undefined);
  });

  test("D-PO5-04: leaves out a whole server when the agent denies a tool whose cut name fits it too", () => {
    // arrange
    const key = "plugin_demo_a-server-whose-name-runs-well-past-the-limit_";
    const denied = profileFor("adapter").toolName(
      "demo",
      "a-server-whose-name-runs-well-past-the-first",
      "echo",
    );
    const base = adapterForm(`tools: read,mcp:${key}`, `excludeTools: ${denied}`);

    // act
    const form = memoryGrantForm(base, new Set([key]));

    // assert
    assert.strictEqual(denied, "mcp__plugin_demo_a-server-whose-name-runs-well-past-the_1edde976");
    assert.deepStrictEqual(form?.leftOut, [{ server: key, tools: [] }]);
  });
});

describe("leftOutNotices", () => {
  for (const starts of [true, false]) {
    test(`D-PO5-04: gives one notice for each server when the agent ${starts ? "starts" : "does not start"}`, () => {
      // act
      const notices = leftOutNotices(
        { scope: "project", plugin: "demo" },
        {
          frontmatter: "",
          warnings: [],
          droppedTools: [],
          agent: "demo:runner",
          leftOut: [
            { server: STUB, tools: ["echo"] },
            { server: "plugin_demo_my-web_", tools: [] },
          ],
          starts,
        },
      );

      // assert
      assert.deepStrictEqual(notices, [
        {
          kind: "agent-grant-left-out",
          scope: "project",
          plugin: "demo",
          agent: "demo:runner",
          server: STUB,
          serverTool: "mcp__plugin_demo_stub_",
          tools: ["echo"],
          starts,
        },
        {
          kind: "agent-grant-left-out",
          scope: "project",
          plugin: "demo",
          agent: "demo:runner",
          server: "plugin_demo_my-web_",
          serverTool: "mcp__plugin_demo_my_web_",
          tools: [],
          starts,
        },
      ]);
    });
  }
});

describe("notices on the agents after a save and a rewrite", () => {
  const OWNER = { scope: "project", plugin: "demo", marketplace: "mp" } as const;
  const SERVERS = new Set([STUB]);

  /** The row of the agent `name`, whose tools list is `tools` and whose file holds the stored form. */
  function rowOf(name: string, tools: string): AgentsIndexRow {
    const stored = adapterForm(`tools: ${tools}`);
    const adapter = {
      ...stored,
      frontmatter: stored.frontmatter.replace("name: demo:runner", `name: demo:${name}`),
    };
    return {
      plugin: "demo",
      marketplace: "mp",
      sourceAgent: name,
      generatedName: `pi-claude-marketplace-demo-${name}`,
      sourcePath: `/plugins/demo/agents/${name}.md`,
      targetPath: `/agents/pi-claude-marketplace-demo-${name}.md`,
      sourceHash: `sha256:${name}`,
      droppedFields: [],
      droppedTools: [...adapter.droppedTools],
      warnings: [...adapter.warnings],
      mcpImplementation: "adapter",
      mcpForms: { adapter, builtin: adapter },
    };
  }

  /** `row` once its file holds the memory form for `servers`. */
  function inMemory(row: AgentsIndexRow, servers = SERVERS): AgentsIndexRow {
    assert.ok(row.mcpImplementation === "adapter");
    const memoryForm = memoryGrantForm(row.mcpForms.adapter, servers);
    assert.ok(memoryForm !== undefined);
    return { ...row, memoryForm };
  }

  /** The notice on an agent that does not get the single tools `tools`. */
  function noticeOf(name: string, tools: readonly string[]): McpAgentGrantLeftOutNotice {
    return {
      kind: "agent-grant-left-out",
      scope: "project",
      plugin: "demo",
      agent: `demo:${name}`,
      server: STUB,
      serverTool: "mcp__plugin_demo_stub_",
      tools,
      starts: true,
    };
  }

  const RUNNER = rowOf("runner", `read,mcp:${STUB}/echo`);

  test("D-PO5-04: names each agent that loses a tool, in the order of the index", () => {
    // arrange
    const rows = [RUNNER, rowOf("tester", `read,mcp:${STUB}/ping,mcp:${STUB}/echo`)];

    // act
    const notices = grantNoticesAfterSave(OWNER, rows, SERVERS);

    // assert
    assert.deepStrictEqual(notices, [
      noticeOf("runner", ["echo"]),
      noticeOf("tester", ["ping", "echo"]),
    ]);
  });

  for (const { label, row } of [
    { label: "an agent whose row records the shorter list already", row: inMemory(RUNNER) },
    {
      label: "an agent that gets the server's own tool for its whole grant",
      row: rowOf("runner", `read,mcp:${STUB}`),
    },
    { label: "an agent that grants no tool of the server", row: rowOf("runner", "read") },
    {
      label: "an agent whose file holds the built-in form",
      row: {
        ...RUNNER,
        mcpImplementation: "builtin",
        mcpForms: {
          ...RUNNER.mcpForms,
          builtin: adapterForm("tools: read,mcp:plugin_demo_stub/echo"),
        },
      },
    },
    { label: "an agent of another plugin", row: { ...RUNNER, plugin: "other" } },
    { label: "an agent of another marketplace", row: { ...RUNNER, marketplace: "second" } },
  ] satisfies readonly { readonly label: string; readonly row: AgentsIndexRow }[]) {
    test(`D-PO5-04: gives nothing for ${label}, and its row stores nothing`, () => {
      // arrange
      const rows = [row];

      // act
      const notices = grantNoticesAfterSave(OWNER, rows, SERVERS);
      const told = withToldGrants(OWNER, rows, SERVERS);

      // assert
      assert.deepStrictEqual(notices, []);
      assert.strictEqual(told, rows);
    });
  }

  const TOLD_ECHO = [{ server: STUB, tools: ["echo"] }];

  test("D-PO5-04: the row of each agent that loses a tool by a save stores the grant, once", () => {
    // arrange
    const plain = rowOf("tester", "read");
    const other = { ...RUNNER, marketplace: "second" };

    // act
    const told = withToldGrants(OWNER, [RUNNER, plain, other], SERVERS);
    const again = withToldGrants(OWNER, told, SERVERS);

    // assert
    assert.deepStrictEqual(told, [{ ...RUNNER, toldLeftOut: TOLD_ECHO }, plain, other]);
    assert.strictEqual(again, told);
  });

  test("D-PO5-04: a later save that gives the agent its tool back takes the stored grant out", () => {
    // act
    const told = withToldGrants(OWNER, [{ ...RUNNER, toldLeftOut: TOLD_ECHO }], new Set());

    // assert
    assert.deepStrictEqual(told, [RUNNER]);
  });

  const WHOLE = rowOf("runner", `read,mcp:${STUB}`);
  const TWO = rowOf("runner", `read,mcp:${STUB}/echo,mcp:plugin_demo_docs_/find`);

  for (const { label, before, after, named } of [
    {
      label: "a grant that the rewrite left out",
      before: RUNNER,
      after: inMemory(RUNNER),
      named: true,
    },
    {
      label: "only the grant that no save named",
      before: { ...TWO, toldLeftOut: [{ server: "plugin_demo_docs_", tools: ["find"] }] },
      after: inMemory(TWO, new Set([STUB, "plugin_demo_docs_"])),
      named: true,
    },
    {
      label: "no grant that the file left out before",
      before: inMemory(RUNNER),
      after: inMemory(RUNNER),
      named: false,
    },
    {
      label: "no grant that a save named",
      before: { ...RUNNER, toldLeftOut: TOLD_ECHO },
      after: inMemory(RUNNER),
      named: false,
    },
    { label: "no grant of a whole server", before: WHOLE, after: inMemory(WHOLE), named: false },
    {
      label: "nothing when each server has an entry",
      before: inMemory(RUNNER),
      after: RUNNER,
      named: false,
    },
  ] satisfies readonly {
    readonly label: string;
    readonly before: AgentsIndexRow;
    readonly after: AgentsIndexRow;
    readonly named: boolean;
  }[]) {
    test(`D-PO5-04: a rewrite names ${label}`, () => {
      // act
      const notices = newLeftOutNotices("project", before, after);

      // assert
      assert.deepStrictEqual(notices, named ? [noticeOf("runner", ["echo"])] : []);
    });
  }
});
