import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";

import {
  convertAgent,
  convertAgentForm,
  GUIDED_DROPPED_FIELDS,
  listedToolNames,
  preloadedSkillNames,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/convert.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { parseFrontmatter } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

import type { ConvertAgentInput } from "../../../extensions/pi-claude-marketplace/bridges/agents/convert.ts";
import type {
  ConvertedAgent,
  RawAgentFrontmatter,
  SkillPreload,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/types.ts";
import type { McpImplementationId } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";

const MCP_ASYNC_WARNING =
  "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before pi-mcp-adapter has cached the server's tools still fails";

const BUILTIN_MCP_ASYNC_WARNING =
  "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before Pi's built-in MCP has listed the server's tools still fails";

/** The warning items as the generated file writes them: double-quoted, because each holds `: `. */
const MCP_ASYNC_WARNING_ITEM = `"${MCP_ASYNC_WARNING}"`;
const BUILTIN_MCP_ASYNC_WARNING_ITEM = `"${BUILTIN_MCP_ASYNC_WARNING}"`;

function mcpAgentInput(
  raw: RawAgentFrontmatter,
  mcpServerNames: readonly string[] | undefined,
  mcpImplementation?: McpImplementationId,
  body = "Body content.\n",
): ConvertAgentInput {
  return {
    pluginName: "acme",
    pluginRoot: "/root",
    pluginDataDir: "/data",
    knownSkills: [],
    discovered: {
      sourceName: "bot",
      generatedName: "pi-claude-marketplace-acme-bot",
      sourcePath: "/abs/path/source.md",
      sourceHash: "abc123",
      raw,
      body,
    },
    sourceHash: "abc",
    mapModel: false,
    options: undefined,
    mcpServerNames,
    mcpImplementation,
  };
}

function convertMcpAgent(
  raw: RawAgentFrontmatter,
  mcpServerNames: readonly string[] | undefined,
  mcpImplementation?: McpImplementationId,
): ConvertedAgent {
  return convertAgent(mcpAgentInput(raw, mcpServerNames, mcpImplementation));
}

function yamlList(items: readonly string[]): string {
  return items.length === 0 ? " []" : items.map((item) => `\n    - ${item}`).join("");
}

function asyncLine(launchAsync: true | undefined): string {
  return launchAsync === undefined ? "" : "async: true\n";
}

function memoryLines(
  memory: { readonly scope: string; readonly path: string } | undefined,
): string {
  return memory === undefined ? "" : `memory:\n  scope: ${memory.scope}\n  path: ${memory.path}\n`;
}

/** The generated file, with each provenance list item given as the file writes it. */
function expectedMcpAgentFile(expected: {
  readonly toolsField: string;
  readonly inheritSkills: boolean;
  readonly async?: true | undefined;
  readonly memory?: { readonly scope: string; readonly path: string };
  readonly droppedFields?: readonly string[];
  readonly droppedTools: readonly string[];
  readonly warnings: readonly string[];
}): string {
  return `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
${expected.toolsField}
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: ${expected.inheritSkills}
advertise: true
${asyncLine(expected.async)}${memoryLines(expected.memory)}provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields:${yamlList(expected.droppedFields ?? [])}
  droppedTools:${yamlList(expected.droppedTools)}
  warnings:${yamlList(expected.warnings)}
---

Body content.
`;
}

describe("GUIDED_DROPPED_FIELDS", () => {
  const expectedGuidedFields = [
    "allowed-tools",
    "mcpServers",
    "permissionMode",
    "hooks",
    "initialPrompt",
    "observer",
    "observerMessage",
    "observeSubagents",
  ];

  test("exposes the complete guided set", () => {
    // act
    const guidedFields = [...GUIDED_DROPPED_FIELDS];

    // assert
    assert.deepStrictEqual(guidedFields, expectedGuidedFields);
  });

  for (const field of expectedGuidedFields) {
    test(`warns with a targeted message when ${field} is dropped`, () => {
      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/root",
        pluginDataDir: "/data",
        knownSkills: [],
        discovered: {
          sourceName: "bot",
          generatedName: "pi-claude-marketplace-acme-bot",
          sourcePath: "/abs/path/source.md",
          sourceHash: "abc123",
          raw: { description: "d", tools: "Read", [field]: "x" },
          body: "Body content.\n",
        },
        sourceHash: "abc",
        mapModel: false,
        options: undefined,
      });

      // assert
      assert.deepStrictEqual(agent.droppedFields, [field]);
      assert.strictEqual(
        agent.warnings.some((warning) => warning.includes(`\`${field}\``)),
        true,
        `expected a targeted warning naming ${field}`,
      );
    });
  }
});

describe("convertAgent", () => {
  for (const {
    label,
    sourceFields,
    expectedMapping,
    expectedModelProvenance,
    expectedOriginalModel,
  } of [
    {
      label: "model sonnet",
      sourceFields: {
        model: "sonnet",
      },
      expectedMapping: "model: claude-sonnet-5-5\ntools: read\n",
      expectedModelProvenance: "  originalModel: sonnet\n",
      expectedOriginalModel: {
        originalModel: "sonnet",
      },
    },
    {
      label: "model opus",
      sourceFields: {
        model: "opus",
      },
      expectedMapping: "model: claude-opus-5-5\ntools: read\n",
      expectedModelProvenance: "  originalModel: opus\n",
      expectedOriginalModel: {
        originalModel: "opus",
      },
    },
    {
      label: "model haiku",
      sourceFields: {
        model: "haiku",
      },
      expectedMapping: "model: claude-haiku-5-5\ntools: read\n",
      expectedModelProvenance: "  originalModel: haiku\n",
      expectedOriginalModel: {
        originalModel: "haiku",
      },
    },
    {
      label: "tool Read",
      sourceFields: {
        tools: "Read",
      },
      expectedMapping: "tools: read\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "tool Bash",
      sourceFields: {
        tools: "Bash",
      },
      expectedMapping: "tools: bash\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "tool Edit",
      sourceFields: {
        tools: "Edit",
      },
      expectedMapping: "tools: edit\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "tool Write",
      sourceFields: {
        tools: "Write",
      },
      expectedMapping: "tools: write\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "tool Grep",
      sourceFields: {
        tools: "Grep",
      },
      expectedMapping: "tools: grep\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "tool Glob",
      sourceFields: {
        tools: "Glob",
      },
      expectedMapping: "tools: find\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "tool LS",
      sourceFields: {
        tools: "LS",
      },
      expectedMapping: "tools: ls\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "thinking off",
      sourceFields: {
        thinking: "off",
      },
      expectedMapping: "tools: read\nthinking: off\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "thinking minimal",
      sourceFields: {
        thinking: "minimal",
      },
      expectedMapping: "tools: read\nthinking: minimal\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "thinking low",
      sourceFields: {
        thinking: "low",
      },
      expectedMapping: "tools: read\nthinking: low\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "thinking medium",
      sourceFields: {
        thinking: "medium",
      },
      expectedMapping: "tools: read\nthinking: medium\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "thinking high",
      sourceFields: {
        thinking: "high",
      },
      expectedMapping: "tools: read\nthinking: high\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
    {
      label: "thinking xhigh",
      sourceFields: {
        thinking: "xhigh",
      },
      expectedMapping: "tools: read\nthinking: xhigh\n",
      expectedModelProvenance: "",
      expectedOriginalModel: {},
    },
  ]) {
    test(`converts supported ${label} into the complete agent contract`, () => {
      // arrange
      const expectedFrontmatter = `---
name: acme:reviewer
description: Reviews files
aliases: pi-claude-marketplace-acme-reviewer
${expectedMapping}systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: /plugins/acme/agents/reviewer.md
${expectedModelProvenance}  droppedFields: []
  droppedTools: []
  warnings: []
---
`;
      const expectedAgent = {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        fileContent: `${expectedFrontmatter}
Review files.
`,
        frontmatter: expectedFrontmatter,
        sourceHash: "converted-hash",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
        ...expectedOriginalModel,
      };

      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: { description: "Reviews files", tools: "Read", ...sourceFields },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: true,
        options: undefined,
      });

      // assert
      assert.deepStrictEqual(agent, expectedAgent);
    });
  }

  test("converts the complete mapped agent contract into independently pinned bytes", () => {
    // arrange
    const expectedFrontmatter = `---
name: spec-tree:changes-reviewer
description: Reviews changes
aliases: pi-claude-marketplace-spec-tree-changes-reviewer
model: claude-sonnet-5-5
tools: bash,read
thinking: high
skills: spec-tree-review-changes
skillPath: ../pi-claude-marketplace/resources/skills
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: spec-tree
  sourceAgent: changes-reviewer
  sourcePath: /plugins/spec-tree/agents/changes-reviewer.md
  originalModel: sonnet
  droppedFields:
    - color
    - hooks
  droppedTools: []
  warnings:
    - skill reference "other-plugin:foreign" is qualified with a different plugin -- dropped (only this plugin's skills can be preloaded)
    - unknown skill reference "phantom" -- dropped
    - agent-level \`hooks\` is not converted -- dropped (Claude Code ignores it for plugin agents too; plugin-level hooks/hooks.json still installs).
---
`;
    const expectedAgent = {
      sourceName: "changes-reviewer",
      generatedName: "pi-claude-marketplace-spec-tree-changes-reviewer",
      sourcePath: "/plugins/spec-tree/agents/changes-reviewer.md",
      fileContent: `${expectedFrontmatter}
Review /plugins/spec-tree and /data/spec-tree for /workspace.
Use /skill:spec-tree-review-changes.
Keep \${CLAUDE_SKILL_DIR} literal.
`,
      frontmatter: expectedFrontmatter,
      sourceHash: "converted-hash",
      droppedFields: ["color", "hooks"],
      droppedTools: [],
      warnings: [
        'skill reference "other-plugin:foreign" is qualified with a different plugin -- dropped (only this plugin\'s skills can be preloaded)',
        'unknown skill reference "phantom" -- dropped',
        "agent-level `hooks` is not converted -- dropped (Claude Code ignores it for plugin agents too; plugin-level hooks/hooks.json still installs).",
      ],
      originalModel: "sonnet",
    };

    // act
    const agent = convertAgent({
      pluginName: "spec-tree",
      pluginRoot: "/plugins/spec-tree",
      pluginDataDir: "/data/spec-tree",
      knownSkills: ["spec-tree-review-changes"],
      discovered: {
        sourceName: "changes-reviewer",
        generatedName: "pi-claude-marketplace-spec-tree-changes-reviewer",
        sourcePath: "/plugins/spec-tree/agents/changes-reviewer.md",
        sourceHash: "discovery-hash",
        raw: {
          name: "changes-reviewer",
          description: "Reviews changes",
          model: "sonnet",
          tools: `["Bash", 'Read', "Skill", "Bash"]`,
          disallowedTools: "LS",
          thinking: "high",
          effort: "low",
          skills: "spec-tree:review-changes,review-changes,other-plugin:foreign,phantom",
          color: "blue",
          hooks: "ignored",
        },
        body:
          "Review ${CLAUDE_PLUGIN_ROOT} and ${CLAUDE_PLUGIN_DATA} for ${CLAUDE_PROJECT_DIR}.\n" +
          "Use spec-tree:review-changes.\n" +
          "Keep ${CLAUDE_SKILL_DIR} literal.\n",
      },
      sourceHash: "converted-hash",
      mapModel: true,
      options: undefined,
      projectDir: "/workspace",
    });

    // assert
    assert.deepStrictEqual(agent, expectedAgent);
  });

  test("omits model provenance when model mapping is disabled", () => {
    // arrange
    const expectedFrontmatter = `---
name: acme:reviewer
description: Reviews files
aliases: pi-claude-marketplace-acme-reviewer
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: /plugins/acme/agents/reviewer.md
  droppedFields: []
  droppedTools: []
  warnings: []
---
`;
    const expectedAgent = {
      sourceName: "reviewer",
      generatedName: "pi-claude-marketplace-acme-reviewer",
      sourcePath: "/plugins/acme/agents/reviewer.md",
      fileContent: `${expectedFrontmatter}
Review files.
`,
      frontmatter: expectedFrontmatter,
      sourceHash: "converted-hash",
      droppedFields: [],
      droppedTools: [],
      warnings: [],
    };

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: { description: "Reviews files", model: "sonnet", tools: "Read" },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.deepStrictEqual(agent, expectedAgent);
  });

  for (const { sourceModel, expectedModelLine, expectedOriginalModel, expectedWarnings } of [
    {
      sourceModel: undefined,
      expectedModelLine: undefined,
      expectedOriginalModel: undefined,
      expectedWarnings: [],
    },
    {
      sourceModel: "",
      expectedModelLine: undefined,
      expectedOriginalModel: undefined,
      expectedWarnings: [],
    },
    {
      sourceModel: "   ",
      expectedModelLine: undefined,
      expectedOriginalModel: undefined,
      expectedWarnings: [],
    },
    {
      sourceModel: "inherit",
      expectedModelLine: 'model: ""',
      expectedOriginalModel: "inherit",
      expectedWarnings: [],
    },
    {
      sourceModel: "Inherit",
      expectedModelLine: 'model: ""',
      expectedOriginalModel: "Inherit",
      expectedWarnings: [],
    },
    {
      sourceModel: " INHERIT ",
      expectedModelLine: 'model: ""',
      expectedOriginalModel: " INHERIT ",
      expectedWarnings: [],
    },
    {
      sourceModel: "sonnet",
      expectedModelLine: "model: claude-sonnet-5-5",
      expectedOriginalModel: "sonnet",
      expectedWarnings: [],
    },
    {
      sourceModel: "SONNET",
      expectedModelLine: "model: claude-sonnet-5-5",
      expectedOriginalModel: "SONNET",
      expectedWarnings: [],
    },
    {
      sourceModel: "opusplan",
      expectedModelLine: "model: claude-sonnet-5-5",
      expectedOriginalModel: "opusplan",
      expectedWarnings: [],
    },
    {
      sourceModel: "sonnet[1m]",
      expectedModelLine: "model: claude-sonnet-5-5",
      expectedOriginalModel: "sonnet[1m]",
      expectedWarnings: [],
    },
    {
      sourceModel: "Sonnet[1M]",
      expectedModelLine: "model: claude-sonnet-5-5",
      expectedOriginalModel: "Sonnet[1M]",
      expectedWarnings: [],
    },
    {
      sourceModel: "opus",
      expectedModelLine: "model: claude-opus-5-5",
      expectedOriginalModel: "opus",
      expectedWarnings: [],
    },
    {
      sourceModel: "opus[1m]",
      expectedModelLine: "model: claude-opus-5-5",
      expectedOriginalModel: "opus[1m]",
      expectedWarnings: [],
    },
    {
      sourceModel: "haiku",
      expectedModelLine: "model: claude-haiku-5-5",
      expectedOriginalModel: "haiku",
      expectedWarnings: [],
    },
    {
      sourceModel: "fable",
      expectedModelLine: "model: claude-fable-5-2",
      expectedOriginalModel: "fable",
      expectedWarnings: [],
    },
    {
      sourceModel: "fable[1m]",
      expectedModelLine: "model: claude-fable-5-2",
      expectedOriginalModel: "fable[1m]",
      expectedWarnings: [],
    },
    {
      sourceModel: "best",
      expectedModelLine: "model: claude-opus-5-5",
      expectedOriginalModel: "best",
      expectedWarnings: [],
    },
    {
      sourceModel: "claude-opus-4-7",
      expectedModelLine: "model: claude-opus-4-7",
      expectedOriginalModel: "claude-opus-4-7",
      expectedWarnings: [],
    },
    {
      sourceModel: " claude-haiku-5-5 ",
      expectedModelLine: "model: claude-haiku-5-5",
      expectedOriginalModel: " claude-haiku-5-5 ",
      expectedWarnings: [],
    },
    {
      sourceModel: "gpt-5",
      expectedModelLine: undefined,
      expectedOriginalModel: "gpt-5",
      expectedWarnings: ['unknown model "gpt-5" -- omitted from generated frontmatter'],
    },
    {
      sourceModel: "claude-x:high",
      expectedModelLine: undefined,
      expectedOriginalModel: "claude-x:high",
      expectedWarnings: ['unknown model "claude-x:high" -- omitted from generated frontmatter'],
    },
    {
      sourceModel: "Claude-Opus-4-7",
      expectedModelLine: undefined,
      expectedOriginalModel: "Claude-Opus-4-7",
      expectedWarnings: ['unknown model "Claude-Opus-4-7" -- omitted from generated frontmatter'],
    },
    {
      sourceModel: "claude opus",
      expectedModelLine: undefined,
      expectedOriginalModel: "claude opus",
      expectedWarnings: ['unknown model "claude opus" -- omitted from generated frontmatter'],
    },
    {
      sourceModel: "future-model",
      expectedModelLine: undefined,
      expectedOriginalModel: "future-model",
      expectedWarnings: ['unknown model "future-model" -- omitted from generated frontmatter'],
    },
  ]) {
    test(`maps source model ${JSON.stringify(sourceModel)} without changing other fields`, () => {
      // arrange
      const expectedFrontmatterLine = expectedModelLine;
      const expectedOriginal = expectedOriginalModel;
      const expectedWarningOrder = expectedWarnings;

      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: {
            description: "Reviews files",
            ...(sourceModel !== undefined && { model: sourceModel }),
            tools: "Read",
          },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: true,
        options: undefined,
      });

      // assert
      const generatedFrontmatter = agent.fileContent.slice(
        0,
        agent.fileContent.indexOf("\n---\n", 4),
      );
      assert.strictEqual(
        generatedFrontmatter.split("\n").find((line) => line.startsWith("model:")),
        expectedFrontmatterLine,
      );
      assert.strictEqual(agent.originalModel, expectedOriginal);
      assert.deepStrictEqual(agent.warnings, expectedWarningOrder);
      assert.deepStrictEqual(agent.droppedFields, []);
      assert.deepStrictEqual(agent.droppedTools, []);
    });
  }

  for (const { sourceModel, expectedModelLine, expectedOriginalModel } of [
    { sourceModel: undefined, expectedModelLine: undefined, expectedOriginalModel: undefined },
    { sourceModel: "", expectedModelLine: undefined, expectedOriginalModel: undefined },
    { sourceModel: "   ", expectedModelLine: undefined, expectedOriginalModel: undefined },
    {
      sourceModel: "inherit",
      expectedModelLine: 'model: ""',
      expectedOriginalModel: "inherit",
    },
    {
      sourceModel: "Inherit",
      expectedModelLine: 'model: ""',
      expectedOriginalModel: "Inherit",
    },
    {
      sourceModel: " INHERIT ",
      expectedModelLine: 'model: ""',
      expectedOriginalModel: " INHERIT ",
    },
    { sourceModel: "sonnet", expectedModelLine: undefined, expectedOriginalModel: undefined },
    {
      sourceModel: "claude-opus-4-7",
      expectedModelLine: undefined,
      expectedOriginalModel: undefined,
    },
    { sourceModel: "gpt-5", expectedModelLine: undefined, expectedOriginalModel: undefined },
  ]) {
    test(`D-PG7-11: without --map-model source model ${JSON.stringify(sourceModel)} writes only a kept inherit`, () => {
      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        options: undefined,
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: {
            description: "Reviews files",
            ...(sourceModel !== undefined && { model: sourceModel }),
            tools: "Read",
          },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
      });

      // assert
      assert.strictEqual(
        agent.frontmatter.split("\n").find((line) => line.startsWith("model:")),
        expectedModelLine,
      );
      assert.strictEqual(agent.originalModel, expectedOriginalModel);
      assert.deepStrictEqual(agent.warnings, []);
    });
  }

  test("D-PG7-11: a source model of inherit gives the same file with and without --map-model", () => {
    // arrange
    const input = (mapModel: boolean): ConvertAgentInput => ({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      options: undefined,
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: { description: "Reviews files", model: "inherit", tools: "Read" },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel,
    });
    const expected = convertAgent(input(false)).fileContent;

    // act
    const mapped = convertAgent(input(true)).fileContent;

    // assert
    assert.strictEqual(mapped, expected);
  });

  for (const { sourceModel, expectedFileModel } of [
    { sourceModel: " - x", expectedFileModel: " - x" },
    { sourceModel: " ? x", expectedFileModel: " ? x" },
    { sourceModel: "\t,x", expectedFileModel: " ,x" },
  ]) {
    test(`T-07-05: --map-model records the unknown source model ${JSON.stringify(sourceModel)} as an originalModel YAML reads back`, () => {
      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        options: undefined,
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: { description: "Reviews files", model: sourceModel, tools: "Read" },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: true,
      });

      // assert
      const { provenance } = parseFrontmatter<{ provenance: { originalModel: string } }>(
        agent.fileContent,
      ).frontmatter;
      assert.deepStrictEqual(
        { originalModel: agent.originalModel, fileModel: provenance.originalModel },
        { originalModel: sourceModel, fileModel: expectedFileModel },
      );
    });
  }

  for (const { sourceThinking, sourceEffort, expectedThinkingLine, expectedWarnings } of [
    {
      sourceThinking: "turbo",
      sourceEffort: "xhigh",
      expectedThinkingLine: "thinking: xhigh",
      expectedWarnings: ['unknown thinking value "turbo" -- using effort "xhigh" as fallback'],
    },
    {
      sourceThinking: "turbo",
      sourceEffort: "",
      expectedThinkingLine: undefined,
      expectedWarnings: ['unknown thinking value "turbo" -- omitted from generated frontmatter'],
    },
    {
      sourceThinking: undefined,
      sourceEffort: "minimal",
      expectedThinkingLine: "thinking: minimal",
      expectedWarnings: [],
    },
    {
      sourceThinking: "",
      sourceEffort: "turbo",
      expectedThinkingLine: undefined,
      expectedWarnings: ['unknown effort value "turbo" -- omitted from generated frontmatter'],
    },
    {
      sourceThinking: undefined,
      sourceEffort: "max",
      expectedThinkingLine: "thinking: max",
      expectedWarnings: [],
    },
    {
      sourceThinking: undefined,
      sourceEffort: "med",
      expectedThinkingLine: "thinking: medium",
      expectedWarnings: [],
    },
    {
      sourceThinking: undefined,
      sourceEffort: "MED",
      expectedThinkingLine: "thinking: medium",
      expectedWarnings: [],
    },
    {
      sourceThinking: undefined,
      sourceEffort: "HIGH",
      expectedThinkingLine: "thinking: high",
      expectedWarnings: [],
    },
    {
      sourceThinking: undefined,
      sourceEffort: " low ",
      expectedThinkingLine: "thinking: low",
      expectedWarnings: [],
    },
    {
      sourceThinking: undefined,
      sourceEffort: "32000",
      expectedThinkingLine: undefined,
      expectedWarnings: ['unknown effort value "32000" -- omitted from generated frontmatter'],
    },
    {
      sourceThinking: "max",
      sourceEffort: "",
      expectedThinkingLine: "thinking: max",
      expectedWarnings: [],
    },
    {
      sourceThinking: "HIGH",
      sourceEffort: "",
      expectedThinkingLine: undefined,
      expectedWarnings: ['unknown thinking value "HIGH" -- omitted from generated frontmatter'],
    },
    {
      sourceThinking: "turbo",
      sourceEffort: "MED",
      expectedThinkingLine: "thinking: medium",
      expectedWarnings: ['unknown thinking value "turbo" -- using effort "MED" as fallback'],
    },
  ]) {
    test(`maps thinking ${JSON.stringify(sourceThinking)} and effort ${JSON.stringify(sourceEffort)}`, () => {
      // arrange
      const expectedFrontmatterLine = expectedThinkingLine;
      const expectedWarningOrder = expectedWarnings;

      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: {
            description: "Reviews files",
            tools: "Read",
            ...(sourceThinking !== undefined && { thinking: sourceThinking }),
            effort: sourceEffort,
          },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
        options: undefined,
      });

      // assert
      const generatedFrontmatter = agent.fileContent.slice(
        0,
        agent.fileContent.indexOf("\n---\n", 4),
      );
      assert.strictEqual(
        generatedFrontmatter.split("\n").find((line) => line.startsWith("thinking:")),
        expectedFrontmatterLine,
      );
      assert.deepStrictEqual(agent.warnings, expectedWarningOrder);
      assert.deepStrictEqual(agent.droppedFields, []);
      assert.deepStrictEqual(agent.droppedTools, []);
    });
  }

  test("keeps warning order across fallback, model, thinking, skill, and dropped-field degradation", () => {
    // arrange
    const expectedWarnings = [
      "source description was missing or empty -- using fallback",
      'unknown model "future-model" -- omitted from generated frontmatter',
      'unknown effort value "turbo" -- omitted from generated frontmatter',
      'skill reference "other-plugin:foreign" is qualified with a different plugin -- dropped (only this plugin\'s skills can be preloaded)',
      'unknown skill reference "phantom" -- dropped',
      "`allowed-tools` is a slash-command field, not an agent frontmatter field -- dropped (Claude Code ignores it on agents too). Declare `tools:` in the source agent instead.",
      "agent-level `mcpServers` is not converted -- dropped (Claude Code ignores it for plugin agents too). " +
        'To grant this agent MCP tools, set subagents.agentOverrides["acme:reviewer"].tools ' +
        "(e.g. read,bash,mcp:<server>) in Pi settings.",
    ];

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: {
          model: "future-model",
          effort: "turbo",
          skills: "other-plugin:foreign,phantom",
          "allowed-tools": "Read, Bash",
          mcpServers: "echo",
        },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel: true,
      options: undefined,
    });

    // assert
    assert.deepStrictEqual(agent.warnings, expectedWarnings);
    assert.deepStrictEqual(agent.droppedFields, ["allowed-tools", "mcpServers"]);
    assert.deepStrictEqual(agent.droppedTools, []);
  });

  test("ignores unmapped disallowed tools while retaining mapped and dropped source tools", () => {
    // arrange
    const expectedAgentFields = {
      droppedFields: [],
      droppedTools: ["WebFetch"],
      warnings: [],
    };

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: {
          description: "Reviews files",
          tools: "Read,Read,WebFetch",
          disallowedTools: "Skill,Unknown",
        },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.match(agent.fileContent, /^tools: read$/m);
    assert.deepStrictEqual(
      {
        droppedFields: agent.droppedFields,
        droppedTools: agent.droppedTools,
        warnings: agent.warnings,
      },
      expectedAgentFields,
    );
  });

  test("rejects a source whose unknown tools leave no safe Pi tool", () => {
    // arrange
    const convertUnknownTools = () =>
      convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: { description: "Reviews files", tools: "WebFetch" },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
        options: undefined,
      });

    // act & assert
    assert.throws(
      convertUnknownTools,
      new Error(
        'Cannot convert agent "reviewer" in plugin "acme": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: WebFetch; disallowedTools: (none).',
      ),
    );
  });

  test("rejects an explicit tools list fully removed by disallowedTools", () => {
    // arrange
    const convertDisallowEmptiedTools = () =>
      convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: { description: "Reviews files", tools: "Edit", disallowedTools: "Edit" },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
        options: undefined,
      });

    // act & assert
    assert.throws(
      convertDisallowEmptiedTools,
      new Error(
        'Cannot convert agent "reviewer" in plugin "acme": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: Edit; disallowedTools: Edit.',
      ),
    );
  });

  test("drops inheritSkills when a declared Skill is also disallowed", () => {
    // arrange & act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: { description: "Reviews files", tools: "Read,Skill", disallowedTools: "Skill" },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.match(agent.fileContent, /^tools: read$/m);
    assert.match(agent.fileContent, /^inheritSkills: false$/m);
    assert.deepStrictEqual(agent.warnings, []);
  });

  test("rejects a Skill-only source with the inheritSkills explanation", () => {
    // arrange
    const convertSkillOnlyAgent = () =>
      convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: { description: "Reviews files", tools: "Skill" },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
        options: undefined,
      });

    // act & assert
    assert.throws(
      convertSkillOnlyAgent,
      new Error(
        'Cannot convert agent "reviewer" in plugin "acme": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: Skill; disallowedTools: (none). Note: the Skill tool maps to inheritSkills, not to a Pi tool, so it does not count toward the tool list.',
      ),
    );
  });

  test("grants inheritSkills for a Skill entry with a pattern, as for a bare Skill", () => {
    // arrange & act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: { description: "Reviews files", tools: "Read, Skill(helper)" },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.match(agent.fileContent, /^tools: read$/m);
    assert.match(agent.fileContent, /^inheritSkills: true$/m);
    assert.match(agent.fileContent, /^ {2}droppedTools: \[\]$/m);
    assert.deepStrictEqual(agent.warnings, []);
  });

  test("drops inheritSkills for a disallowed Skill entry with a pattern beside an omitted tools list", () => {
    // arrange & act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data/acme",
      knownSkills: [],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-acme-reviewer",
        sourcePath: "/plugins/acme/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: { description: "Reviews files", disallowedTools: "Skill(helper)" },
        body: "Review files.\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.match(agent.fileContent, /^inheritSkills: false$/m);
    assert.deepStrictEqual(agent.warnings, []);
  });

  test("rejects a source whose only tool is a Skill entry with a pattern with the inheritSkills explanation", () => {
    // arrange
    const convertSkillPatternOnlyAgent = () =>
      convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw: { description: "Reviews files", tools: "Skill(helper)" },
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
        options: undefined,
      });

    // act & assert
    assert.throws(
      convertSkillPatternOnlyAgent,
      new Error(
        'Cannot convert agent "reviewer" in plugin "acme": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: Skill(helper); disallowedTools: (none). Note: the Skill tool maps to inheritSkills, not to a Pi tool, so it does not count toward the tool list.',
      ),
    );
  });

  test("labels a malformed changing tools accessor as omitted when the value disappears", () => {
    // arrange
    let toolsReadCount = 0;
    const raw = {
      description: "Reviews files",
      get tools(): string {
        toolsReadCount += 1;
        if (toolsReadCount === 1) {
          return "WebFetch";
        }

        // @ts-expect-error Intentionally exercise an invalid runtime getter result.
        return undefined;
      },
    };
    const convertMalformedAgent = () =>
      convertAgent({
        pluginName: "acme",
        pluginRoot: "/plugins/acme",
        pluginDataDir: "/data/acme",
        knownSkills: [],
        discovered: {
          sourceName: "reviewer",
          generatedName: "pi-claude-marketplace-acme-reviewer",
          sourcePath: "/plugins/acme/agents/reviewer.md",
          sourceHash: "discovery-hash",
          raw,
          body: "Review files.\n",
        },
        sourceHash: "converted-hash",
        mapModel: false,
        options: undefined,
      });

    // act & assert
    assert.throws(
      convertMalformedAgent,
      new Error(
        'Cannot convert agent "reviewer" in plugin "acme": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: (omitted); disallowedTools: (none).',
      ),
    );
  });

  test("warn-drops malformed skill metadata and ignores malformed body tokens", () => {
    // arrange
    const expectedWarnings = [
      'malformed skill reference "spec-tree:" -- dropped',
      'malformed skill reference "spec-tree:sub/skill" -- dropped',
      // D-CF4-08: whitespace separates two references, as in Claude Code.
      'unknown skill reference "spec-tree:a" -- dropped',
      'unknown skill reference "b" -- dropped',
    ];

    // act
    const agent = convertAgent({
      pluginName: "spec-tree",
      pluginRoot: "/plugins/spec-tree",
      pluginDataDir: "/data/spec-tree",
      knownSkills: ["spec-tree-review-changes"],
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-spec-tree-reviewer",
        sourcePath: "/plugins/spec-tree/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: {
          description: "Reviews files",
          tools: "Read",
          skills: "spec-tree:,spec-tree:sub/skill,spec-tree:a\tb",
        },
        body:
          "Ignore spec-tree:spec-tree-, spec-tree:phantom, other-spec-tree:review-changes, " +
          "and other.spec-tree:review-changes.\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.deepStrictEqual(agent.warnings, expectedWarnings);
    assert.doesNotMatch(agent.fileContent, /## Pi coding agent skill legend/);
    assert.deepStrictEqual(agent.droppedFields, []);
    assert.deepStrictEqual(agent.droppedTools, []);
  });

  test("rewrites repeated references and fenced examples without a legend", () => {
    // arrange
    const expectedBody =
      "Use /skill:spec-tree-review-changes twice: /skill:spec-tree-review-changes.\n" +
      "Run /spec-tree:review.\n" +
      "```\npi skill /skill:spec-tree-other\n```\n";

    // act
    const agent = convertAgent({
      pluginName: "spec-tree",
      pluginRoot: "/plugins/spec-tree",
      pluginDataDir: "/data/spec-tree",
      knownSkills: ["spec-tree-review-changes", "spec-tree-other"],
      referenceNames: {
        skills: ["spec-tree-review-changes", "spec-tree-other"],
        skillsByFolderName: new Map(),
        commands: ["spec-tree:review"],
        workflows: [],
      },
      discovered: {
        sourceName: "reviewer",
        generatedName: "pi-claude-marketplace-spec-tree-reviewer",
        sourcePath: "/plugins/spec-tree/agents/reviewer.md",
        sourceHash: "discovery-hash",
        raw: { description: "Reviews files", tools: "Read" },
        body:
          "Use spec-tree:review-changes twice: spec-tree:review-changes.\n" +
          "Run /spec-tree:review.\n" +
          "```\npi skill spec-tree:other\n```\n",
      },
      sourceHash: "converted-hash",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent.endsWith(expectedBody), true);
    assert.strictEqual(agent.fileContent.includes("Pi coding agent skill legend"), false);
    assert.deepStrictEqual(agent.warnings, []);
  });

  test("preserves the CSV tools and bare skills byte contract", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read,bash
skills: acme-knowledge
skillPath: ../pi-claude-marketplace/resources/skills
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:
    - unknown skill reference "phantom" -- dropped
---

Body.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: ["acme-knowledge"],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: {
          name: "bot",
          description: "d",
          tools: "Read,Bash",
          skills: "knowledge,phantom",
        },
        body: "Body.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves the inline-array tools byte contract", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read,bash
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { name: "bot", description: "d", tools: '["Read", "Bash"]' },
        body: "Body.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves dropped frontmatter fields in generated bytes", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields:
    - color
    - hooks
  droppedTools: []
  warnings:
    - agent-level \`hooks\` is not converted -- dropped (Claude Code ignores it for plugin agents too; plugin-level hooks/hooks.json still installs).
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", tools: "Read", color: "blue", hooks: "x" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves omitted-tools bytes: no allowlist and inherited skills", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves omitted-tools disallow bytes: excludeTools narrows the default set", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
excludeTools: edit
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:
    - disallowedTools entries with no Pi tool mapping (Unknown) cannot narrow the default tool set -- ignored
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", disallowedTools: "Edit,Skill,Unknown" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves omitted-tools disallowed-Skill bytes: no excludeTools and no warnings", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", disallowedTools: "Skill" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves omitted-tools unmapped-disallow bytes: warns and keeps the default set", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:
    - disallowedTools entries with no Pi tool mapping (WebFetch) cannot narrow the default tool set -- ignored
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", disallowedTools: "WebFetch" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves omitted-tools dedupe bytes: repeated disallow names collapse in excludeTools", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
excludeTools: edit,write
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", disallowedTools: "Edit,Edit,Write" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves dropped allowed-tools and mcpServers guidance bytes", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields:
    - allowed-tools
    - mcpServers
  droppedTools: []
  warnings:
    - "\`allowed-tools\` is a slash-command field, not an agent frontmatter field -- dropped (Claude Code ignores it on agents too). Declare \`tools:\` in the source agent instead."
    - agent-level \`mcpServers\` is not converted -- dropped (Claude Code ignores it for plugin agents too). To grant this agent MCP tools, set subagents.agentOverrides["acme:bot"].tools (e.g. read,bash,mcp:<server>) in Pi settings.
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", "allowed-tools": "Read, Bash", mcpServers: "echo" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves disallowed-tool filtering bytes", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read,bash
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", tools: "Read,Bash,Edit", disallowedTools: "Edit" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves description-fallback bytes", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: Agent from acme plugin
aliases: pi-claude-marketplace-acme-bot
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:
    - source description was missing or empty -- using fallback
---

Body content.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { tools: "Read" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const { label, raw, description, warnings } of [
    {
      label: "takes when_to_use when the description is missing",
      raw: { when_to_use: "Use it to review code." },
      description: "Use it to review code.",
      warnings: ["source description was missing or empty -- using fallback"],
    },
    {
      label: "takes when-to-use when description and when_to_use are missing",
      raw: { "when-to-use": "Use it for audits." },
      description: "Use it for audits.",
      warnings: ["source description was missing or empty -- using fallback"],
    },
    {
      label: "prefers when_to_use over when-to-use",
      raw: { when_to_use: "Use it first.", "when-to-use": "Use it second." },
      description: "Use it first.",
      warnings: ["source description was missing or empty -- using fallback"],
    },
    {
      label: "prefers the description over when_to_use",
      raw: { description: "Reviews code.", when_to_use: "Use it to review code." },
      description: "Reviews code.",
      warnings: [],
    },
    {
      label: "treats a description of only spaces as missing",
      raw: { description: "   " },
      description: "Agent from acme plugin",
      warnings: ["source description was missing or empty -- using fallback"],
    },
    {
      label: "skips a blank when_to_use for when-to-use",
      raw: { when_to_use: "  ", "when-to-use": "Use it for audits." },
      description: "Use it for audits.",
      warnings: ["source description was missing or empty -- using fallback"],
    },
    {
      label: "trims a present description",
      raw: { description: "  Reviews code.  " },
      description: "Reviews code.",
      warnings: [],
    },
  ] satisfies readonly {
    label: string;
    raw: RawAgentFrontmatter;
    description: string;
    warnings: readonly string[];
  }[]) {
    test(`D-CF4-03 ${label}`, () => {
      // arrange
      const expectedFileContent = `---
name: acme:bot
description: ${description}
aliases: pi-claude-marketplace-acme-bot
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:${yamlList(warnings)}
---

Body content.
`;

      // act
      const agent = convertAgent({
        pluginName: "acme",
        pluginRoot: "/root",
        pluginDataDir: "/data",
        knownSkills: [],
        discovered: {
          sourceName: "bot",
          generatedName: "pi-claude-marketplace-acme-bot",
          sourcePath: "/abs/path/source.md",
          sourceHash: "abc123",
          raw: { tools: "Read", ...raw },
          body: "Body content.\n",
        },
        sourceHash: "abc",
        mapModel: false,
        options: undefined,
      });

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
      assert.deepStrictEqual(agent.warnings, warnings);
      assert.deepStrictEqual(agent.droppedFields, []);
    });
  }

  test("D-CF4-01 names a nested agent after its folders and keeps its generated alias", () => {
    // arrange
    const expectedFileContent = `---
name: acme:review:security
description: Checks security.
aliases: pi-claude-marketplace-acme-review-security
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: security
  sourcePath: /plugins/acme/agents/review/security.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Check security.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/plugins/acme",
      pluginDataDir: "/data",
      knownSkills: [],
      discovered: {
        sourceName: "security",
        generatedName: "pi-claude-marketplace-acme-review-security",
        sourcePath: "/plugins/acme/agents/review/security.md",
        namespace: ["review"],
        sourceHash: "abc123",
        raw: { description: "Checks security.", tools: "Read" },
        body: "Check security.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("preserves a token-free CRLF body's final carriage return", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read,bash
skills: acme-knowledge
skillPath: ../pi-claude-marketplace/resources/skills
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body.\r
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: ["acme-knowledge"],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { name: "bot", description: "d", tools: "Read,Bash", skills: "knowledge" },
        body: "Body.\r\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: maps a written server's whole-server names to one mcp: entry and drops an empty tool part", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_db_",
      inheritSkills: false,
      async: true,
      droppedTools: ["mcp__plugin_acme_db__"],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "Read, mcp__plugin_acme_db, mcp__plugin_acme_db__*, mcp__plugin_acme_db__",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: the longest written server prefix wins a token that two prefixes match", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: mcp:plugin_acme_db__x_/run,mcp:plugin_acme_db__x_",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "mcp__plugin_acme_db__x__run, mcp__plugin_acme_db__x" },
      ["db", "db__x"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: drops MCP names of another plugin, a user server, an unwritten server, and another case", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: [
        "mcp__plugin_other_db__q",
        "mcp__github__search",
        "mcp__plugin_acme_cache__get",
        "mcp__plugin_acme_DB__q",
      ],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools:
          "Read, mcp__plugin_other_db__q, mcp__github__search, mcp__plugin_acme_cache__get, mcp__plugin_acme_DB__q",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: drops a written server's MCP name whose tool part holds a slash", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: ["mcp__plugin_acme_db__a/b"],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent({ description: "d", tools: "Read, mcp__plugin_acme_db__a/b" }, [
      "db",
    ]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("T-04-01: drops a written server's MCP name whose tool part holds a line break or a comma", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: ['"mcp__plugin_acme_db__q(a, b excludeTools: Bash)"'],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, mcp__plugin_acme_db__q(a, b\nexcludeTools: Bash)" },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: a per-tool disallow removes the same mcp: entry from an explicit list", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: mcp:plugin_acme_db_/b",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "mcp__plugin_acme_db__a, mcp__plugin_acme_db__b",
        disallowedTools: "mcp__plugin_acme_db__a",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: a whole-server disallow removes every entry of that server from an explicit list", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "Read, mcp__plugin_acme_db, mcp__plugin_acme_db__a, mcp__plugin_acme_db__b",
        disallowedTools: "mcp__plugin_acme_db",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG7-12: a per-tool disallow under a whole-server grant writes the adapter's tool name to excludeTools beside tools", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_db_\nexcludeTools: mcp__plugin_acme_db__a",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "Read, mcp__plugin_acme_db",
        disallowedTools: "mcp__plugin_acme_db__a",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG7-12: two per-tool disallows of one granted server are each excluded once, in deny order", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField:
        "tools: mcp:plugin_acme_db_\nexcludeTools: mcp__plugin_acme_db__b,mcp__plugin_acme_db__a",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "mcp__plugin_acme_db",
        disallowedTools: "mcp__plugin_acme_db__b, mcp__plugin_acme_db__a, mcp__plugin_acme_db__b",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG7-12: a per-tool disallow of a per-tool grant removes the grant and excludes nothing", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "Read, mcp__plugin_acme_db__a",
        disallowedTools: "mcp__plugin_acme_db__a",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const disallowedTools of ["Bash", "Bash(rm:*)"]) {
    test(`D-PG7-12 / D-PG7-14: disallowedTools ${disallowedTools} leaves bash out of tools and excludes nothing`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "tools: read",
        inheritSkills: false,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", tools: "Read, Bash", disallowedTools }, [
        "db",
      ]);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }

  test("D-PG7-12: a per-tool disallow of a server whose whole-server grant a whole-server disallow removed excludes nothing", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "Read, mcp__plugin_acme_db",
        disallowedTools: "mcp__plugin_acme_db__a, mcp__plugin_acme_db",
      },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: with no tools: list a per-tool disallow becomes excludeTools and a whole-server disallow warns", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: mcp__plugin_acme_db__a\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [
        "disallowedTools entries with no Pi tool mapping (mcp__plugin_acme_db) cannot narrow the default tool set -- ignored",
        MCP_ASYNC_WARNING_ITEM,
      ],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "mcp__plugin_acme_db__a, mcp__plugin_acme_db" },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-CF6-10: an explicit list of only mcp: entries converts with async: true and the background warning", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: mcp:plugin_acme_db_/query",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent({ description: "d", tools: "mcp__plugin_acme_db__query" }, [
      "db",
    ]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("ANAME-02: an agent with no mcp__ token and an explicit tools: list converts identically with and without written servers", () => {
    // arrange
    const raw = { description: "d", tools: "Read, WebFetch", disallowedTools: "Edit, Unknown" };
    const expectedAgent = convertMcpAgent(raw, undefined);

    // act
    const agent = convertMcpAgent(raw, ["db"]);

    // assert
    assert.deepStrictEqual(agent, expectedAgent);
  });

  test("D-CF6-10: an agent with an omitted tools: list runs in the background with the warning when the plugin writes MCP servers", () => {
    // arrange
    const expectedWarnings = [
      "disallowedTools entries with no Pi tool mapping (Unknown) cannot narrow the default tool set -- ignored",
      MCP_ASYNC_WARNING,
    ];
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: edit\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [
        "disallowedTools entries with no Pi tool mapping (Unknown) cannot narrow the default tool set -- ignored",
        MCP_ASYNC_WARNING_ITEM,
      ],
    });

    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "Edit, Unknown" }, ["db"]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
    assert.deepStrictEqual(agent.warnings, expectedWarnings);
  });

  for (const { label, background, expectedAsync } of [
    { label: "true", background: "true", expectedAsync: true },
    { label: "a true inside double quote marks", background: '"true"', expectedAsync: undefined },
    { label: "a true inside single quote marks", background: "'true'", expectedAsync: undefined },
    { label: "false", background: "false", expectedAsync: undefined },
    { label: "yes", background: "yes", expectedAsync: undefined },
    { label: "an upper-case TRUE", background: "TRUE", expectedAsync: undefined },
    { label: "a true in mismatched quotes", background: "\"true'", expectedAsync: undefined },
    { label: "an empty value", background: "", expectedAsync: undefined },
    { label: "an absent field", background: undefined, expectedAsync: undefined },
  ] as const) {
    test(`D-PG3-01: a background of ${label} converts with async: ${String(expectedAsync ?? "absent")} and no warning`, () => {
      // arrange
      const raw = {
        description: "d",
        tools: "Read",
        ...(background === undefined ? {} : { background }),
      };
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "tools: read",
        inheritSkills: false,
        async: expectedAsync,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent(raw, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
      assert.deepStrictEqual(agent.droppedFields, []);
      assert.deepStrictEqual(agent.warnings, []);
    });
  }

  test("D-CF6-10: an explicit list with an mcp: entry converts with async: true even for background: false", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_db_",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, mcp__plugin_acme_db", background: "false" },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-CF6-10: an omitted list in a plugin that writes MCP servers converts with async: true even for background: false", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
async: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:
    - ${MCP_ASYNC_WARNING_ITEM}
---

Body content.
`;

    // act
    const agent = convertMcpAgent({ description: "d", background: "false" }, ["db"]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG3-01: an ordinary agent with an empty body leaves its launch mode to pi-subagents", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

`;

    // act
    const agent = convertAgent(mcpAgentInput({ description: "d" }, undefined, undefined, ""));

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const { mcpImplementation, warning } of [
    { mcpImplementation: "adapter", warning: MCP_ASYNC_WARNING },
    { mcpImplementation: "builtin", warning: BUILTIN_MCP_ASYNC_WARNING },
  ] as const) {
    test(`D-PG3-02: either order of equivalent ${mcpImplementation} MCP grants runs in the background with one warning`, () => {
      // arrange
      const launch = ({ fileContent, warnings }: ConvertedAgent) => ({
        launch: fileContent.split("\n").filter((line) => line.startsWith("async:")),
        warnings,
      });
      const expected = { launch: ["async: true"], warnings: [warning] };

      // act
      const agents = [
        "mcp__plugin_acme_db__query, mcp__plugin_acme_cache",
        "mcp__plugin_acme_cache, mcp__plugin_acme_db__query",
      ].map((tools) =>
        convertMcpAgent({ description: "d", tools }, ["db", "cache"], mcpImplementation),
      );

      // assert
      assert.deepStrictEqual(agents.map(launch), [expected, expected]);
    });
  }
});

describe("D-CF4-08 tool lists", () => {
  for (const { label, tools, expectedTools } of [
    { label: "spaces", tools: "Read Grep", expectedTools: "read,grep" },
    { label: "commas", tools: "Read, Grep", expectedTools: "read,grep" },
    { label: "an inline array", tools: '["Read", "Bash"]', expectedTools: "read,bash" },
    { label: "a patterned entry", tools: "Bash(git log *), Read", expectedTools: "bash,read" },
    {
      label: "a comma inside parentheses",
      tools: "Bash(a, b) Read",
      expectedTools: "bash,read",
    },
    { label: "empty parts", tools: "Read  ,  Grep", expectedTools: "read,grep" },
  ]) {
    test(`splits a tools list with ${label} into its entries`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: `tools: ${expectedTools}`,
        inheritSkills: false,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", tools }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }

  test("a patterned disallowedTools entry removes the whole tool", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, Bash", disallowedTools: "Bash(rm *)" },
      undefined,
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("drops a tool named after an inherited object key", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: ["constructor", "toString", "hasOwnProperty"],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read constructor toString hasOwnProperty" },
      undefined,
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("does not exclude a disallowed tool named after an inherited object key", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings:
    - disallowedTools entries with no Pi tool mapping (constructor, toString) cannot narrow the default tool set -- ignored
---

Body content.
`;

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "constructor toString" },
      undefined,
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("a space-separated MCP name of a written server maps to its mcp: entry", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_db_",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent({ description: "d", tools: "Read mcp__plugin_acme_db" }, ["db"]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const tools of ["*", "Read, *"]) {
    test(`a tools list of ${JSON.stringify(tools)} converts as an omitted list`, () => {
      // arrange
      const expectedAgent = convertMcpAgent({ description: "d" }, undefined);

      // act
      const agent = convertMcpAgent({ description: "d", tools }, undefined);

      // assert
      assert.deepStrictEqual(agent, expectedAgent);
      assert.doesNotMatch(agent.fileContent, /^tools:/m);
      assert.match(agent.fileContent, /^inheritSkills: true$/m);
    });
  }

  test("disallowedTools narrows a wildcard tools list through excludeTools", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
excludeTools: bash,edit
allowNestedSubagents: true
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.
`;

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "*", disallowedTools: "Bash(rm *) Edit" },
      undefined,
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("an explicit space-separated list that maps to nothing still refuses the conversion", () => {
    // act
    const convert = (): ConvertedAgent =>
      convertMcpAgent({ description: "d", tools: "WebFetch NotebookEdit" }, undefined);

    // assert
    assert.throws(convert, {
      message:
        'Cannot convert agent "bot" in plugin "acme": the mapped tool list is empty ' +
        '(pi-subagents has no safe representation of "no tools"). ' +
        "Source tools: WebFetch NotebookEdit; disallowedTools: (none).",
    });
  });

  test("a skills list splits on spaces into its references", () => {
    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: ["acme-one", "acme-two"],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", tools: "Read", skills: "one two" },
        body: "Body content.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.match(agent.fileContent, /^skills: acme-one,acme-two$/m);
    assert.deepStrictEqual(agent.warnings, []);
  });
});

describe("D-PG7-08 Agent and Task grants", () => {
  for (const grant of ["Agent", "Agent(demo:helper)", "Task", "Task(a, b)"]) {
    test(`a ${grant} grant maps to subagent and writes no type list`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "tools: read,subagent",
        inheritSkills: false,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", tools: `Read, ${grant}` }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
      assert.deepStrictEqual(agent.droppedTools, []);
      assert.deepStrictEqual(agent.warnings, []);
    });
  }

  test("an Agent grant with a type list writes neither an allowedAgents key nor the list", () => {
    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, Agent(demo:helper)" },
      undefined,
    );

    // assert
    assert.doesNotMatch(agent.fileContent, /allowedAgents|demo:helper/);
  });

  test("a type list with a comma, a space, and a line break maps to the one token subagent", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,subagent",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, Agent(first, second\nthird)" },
      undefined,
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("an Agent grant alone writes the tools line subagent", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: subagent",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent({ description: "d", tools: "Agent" }, undefined);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("Agent and Task together write one subagent", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: subagent",
      inheritSkills: false,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent({ description: "d", tools: "Agent, Task" }, undefined);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const { tools, disallowedTools } of [
    { tools: "Read, Agent", disallowedTools: "Task" },
    { tools: "Read, Task", disallowedTools: "Agent(x)" },
  ]) {
    test(`D-PG7-14: disallowedTools ${disallowedTools} removes the subagent that ${tools} grants`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "tools: read",
        inheritSkills: false,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", tools, disallowedTools }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }

  test("AG-11: an Agent grant that disallowedTools Task removes refuses the conversion", () => {
    // act
    const convert = (): ConvertedAgent =>
      convertMcpAgent({ description: "d", tools: "Agent", disallowedTools: "Task" }, undefined);

    // assert
    assert.throws(convert, {
      message:
        'Cannot convert agent "bot" in plugin "acme": the mapped tool list is empty ' +
        '(pi-subagents has no safe representation of "no tools"). ' +
        "Source tools: Agent; disallowedTools: Task.",
    });
  });

  test("with no tools list a disallowed Agent becomes excludeTools: subagent with no unmapped warning", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
excludeTools: subagent
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: true
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.
`;

    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "Agent" }, undefined);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
    assert.deepStrictEqual(agent.warnings, []);
  });
});

describe("D-PG7-09 nested delegation of an agent with no tools list", () => {
  for (const { label, raw } of [
    { label: "no tools field", raw: { description: "d" } },
    { label: "tools: *", raw: { description: "d", tools: "*" } },
  ]) {
    test(`${label} writes allowNestedSubagents and no tools line`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "allowNestedSubagents: true",
        inheritSkills: true,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent(raw, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }

  test("a disallowed Bash writes excludeTools, then allowNestedSubagents", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: bash\nallowNestedSubagents: true",
      inheritSkills: true,
      droppedTools: [],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "Bash" }, undefined);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const deny of ["Agent", "Task", "Agent(x)", "Task(a, b)"]) {
    test(`a disallowed ${deny} writes excludeTools: subagent and no allowNestedSubagents`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "excludeTools: subagent",
        inheritSkills: true,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", disallowedTools: deny }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }

  for (const tools of ["Read", "Read, Agent"]) {
    test(`the explicit list ${tools} writes no allowNestedSubagents`, () => {
      // act
      const agent = convertMcpAgent({ description: "d", tools }, undefined);

      // assert
      assert.doesNotMatch(agent.fileContent, /allowNestedSubagents/);
    });
  }

  test("no tools field in a plugin that writes an MCP server writes allowNestedSubagents and async: true", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent({ description: "d" }, ["db"]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });
});

describe("D-PG7-13 disallowedTools without a tools list", () => {
  test("a disallowed Bash returns no warning", () => {
    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "Bash" }, undefined);

    // assert
    assert.deepStrictEqual(agent.warnings, []);
  });

  test("a per-tool MCP deny returns only the MCP background warning", () => {
    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "mcp__plugin_acme_db__a" }, [
      "db",
    ]);

    // assert
    assert.deepStrictEqual(agent.warnings, [MCP_ASYNC_WARNING]);
  });

  test("D-PG7-14: denies with no exact Pi name keep the cannot-narrow warning", () => {
    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "WebFetch, mcp__plugin_acme_db" },
      ["db"],
    );

    // assert
    assert.deepStrictEqual(agent.warnings, [
      "disallowedTools entries with no Pi tool mapping (WebFetch, mcp__plugin_acme_db) cannot narrow the default tool set -- ignored",
      MCP_ASYNC_WARNING,
    ]);
  });
});

describe("D-RG17-08 a deny list that holds *", () => {
  const cancelledWarning =
    "disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed";

  for (const { toolsField, inheritSkills, ...raw } of [
    {
      tools: "Grep, Read",
      disallowedTools: "*",
      toolsField: "tools: grep,read",
      inheritSkills: false,
    },
    {
      tools: "Grep, Read",
      disallowedTools: "*, Read",
      toolsField: "tools: grep,read",
      inheritSkills: false,
    },
    {
      tools: "Read, Skill",
      disallowedTools: "*, Skill",
      toolsField: "tools: read",
      inheritSkills: true,
    },
    {
      disallowedTools: "*",
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
    },
    {
      disallowedTools: "*, Read",
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
    },
    {
      disallowedTools: "*, Skill",
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
    },
  ]) {
    test(`${JSON.stringify(raw)} removes nothing and warns`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField,
        inheritSkills,
        droppedTools: [],
        warnings: [cancelledWarning],
      });

      // act
      const agent = convertMcpAgent({ description: "d", ...raw }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
      assert.deepStrictEqual(agent.warnings, [cancelledWarning]);
    });
  }

  for (const name of ["*(*)", "G*"]) {
    test(`${name} is another name, so the names beside it stay denied`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "excludeTools: read\nallowNestedSubagents: true",
        inheritSkills: true,
        droppedTools: [],
        warnings: [
          `disallowedTools entries with no Pi tool mapping (${name}) cannot narrow the default tool set -- ignored`,
        ],
      });

      // act
      const agent = convertMcpAgent(
        { description: "d", disallowedTools: `${name}, Read` },
        undefined,
      );

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }
});

describe("D-RG17-08 a deny list that holds mcp__*", () => {
  for (const mcpImplementation of ["adapter", "builtin"] as const) {
    for (const { grant, disallowedTools } of [
      { grant: "mcp__plugin_acme_db__query", disallowedTools: "mcp__*" },
      { grant: "mcp__plugin_acme_db", disallowedTools: "mcp__plugin_acme_db__query, mcp__*" },
    ]) {
      test(`${disallowedTools} takes the ${mcpImplementation} grant ${grant} from a tools list`, () => {
        // arrange
        const expectedFileContent = expectedMcpAgentFile({
          toolsField: "tools: read",
          inheritSkills: false,
          droppedTools: [],
          warnings: [],
        });

        // act
        const agent = convertMcpAgent(
          { description: "d", tools: `Read, ${grant}`, disallowedTools },
          ["db"],
          mcpImplementation,
        );

        // assert
        assert.strictEqual(agent.fileContent, expectedFileContent);
      });
    }

    test(`with no tools list it excludes the gateway and every mcp__ tool under ${mcpImplementation}, with no forced background`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: "excludeTools: mcp,mcp__*\nallowNestedSubagents: true",
        inheritSkills: true,
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent(
        { description: "d", disallowedTools: "mcp__*" },
        ["db"],
        mcpImplementation,
      );

      // assert
      assert.strictEqual(agent.fileContent, expectedFileContent);
    });
  }

  test("the names beside it that Pi cannot exclude still warn", () => {
    // arrange
    const unmappedWarning =
      "disallowedTools entries with no Pi tool mapping (WebFetch, mcp__plugin_acme_db) cannot narrow the default tool set -- ignored";
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: mcp,mcp__*\nallowNestedSubagents: true",
      inheritSkills: true,
      droppedTools: [],
      warnings: [unmappedWarning],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "WebFetch, mcp__*, mcp__plugin_acme_db" },
      ["db"],
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("another pattern over MCP names excludes nothing and warns", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [
        "disallowedTools entries with no Pi tool mapping (mcp__*__query) cannot narrow the default tool set -- ignored",
        MCP_ASYNC_WARNING_ITEM,
      ],
    });

    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "mcp__*__query" }, ["db"]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("a * beside it cancels it", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [
        "disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed",
        MCP_ASYNC_WARNING_ITEM,
      ],
    });

    // act
    const agent = convertMcpAgent({ description: "d", disallowedTools: "mcp__*, *" }, ["db"]);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("a tools list that it leaves empty refuses the conversion", () => {
    // act
    const convert = (): ConvertedAgent =>
      convertMcpAgent(
        { description: "d", tools: "mcp__plugin_acme_db", disallowedTools: "mcp__*" },
        ["db"],
      );

    // assert
    assert.throws(convert, {
      message:
        'Cannot convert agent "bot" in plugin "acme": the mapped tool list is empty ' +
        '(pi-subagents has no safe representation of "no tools"). ' +
        "Source tools: mcp__plugin_acme_db; disallowedTools: mcp__*.",
    });
  });
});

describe("listedToolNames", () => {
  for (const { label, value, expected } of [
    { label: "an absent value", value: undefined, expected: [] },
    { label: "a blank value", value: "  ", expected: [] },
    {
      label: "spaces, commas, and an inline array",
      value: '["Read", "Grep"] ',
      expected: ["Read", "Grep"],
    },
    {
      label: "a patterned entry with a comma inside parentheses",
      value: "Bash(a, b) Write",
      expected: ["Bash", "Write"],
    },
    { label: "a wildcard", value: "*", expected: ["*"] },
  ] satisfies readonly {
    label: string;
    value: string | undefined;
    expected: readonly string[];
  }[]) {
    test(`D-CF4-08 lists the tool names of ${label}`, () => {
      // act
      const names = listedToolNames(value);

      // assert
      assert.deepStrictEqual(names, expected);
    });
  }
});

describe("preloadedSkillNames", () => {
  test("lists the known references of the plugin once each in skills order", () => {
    // act
    const names = preloadedSkillNames(
      "two, acme:one two other:x bad:",
      "acme",
      ["acme-one", "acme-two"],
      new Map(),
    );

    // assert
    assert.deepStrictEqual(names, ["acme-two", "acme-one"]);
  });

  test("lists nothing for an agent without skills", () => {
    // act
    const names = preloadedSkillNames(undefined, "acme", ["acme-one"], new Map());

    // assert
    assert.deepStrictEqual(names, []);
  });

  test("D-SKN-01 lists the installed name of a skill that a folder reference names", () => {
    // act
    const names = preloadedSkillNames(
      "bar acme:bar baz",
      "acme",
      ["acme-baz"],
      new Map([["acme-bar", "acme-baz"]]),
    );

    // assert
    assert.deepStrictEqual(names, ["acme-baz"]);
  });
});

describe("D-SKN-01 skill references", () => {
  test("lists and links a skill that the agent names by its folder under its installed name", () => {
    // arrange
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read
skills: acme-baz
skillPath: ../pi-claude-marketplace/resources/skills
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Use /skill:acme-baz first.
`;

    // act
    const agent = convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: ["acme-baz"],
      referenceNames: {
        skills: ["acme-baz"],
        skillsByFolderName: new Map([["acme-bar", "acme-baz"]]),
        commands: [],
        workflows: [],
      },
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", tools: "Read", skills: "bar" },
        body: "Use acme:bar first.\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
    });

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
    assert.deepStrictEqual(agent.warnings, []);
  });
});

describe("D-CF4-04 skill preloads", () => {
  function convertPreloadingAgent(
    skills: string,
    skillPreloads: ReadonlyMap<string, SkillPreload> | undefined,
  ): ConvertedAgent {
    return convertAgent({
      pluginName: "acme",
      pluginRoot: "/root",
      pluginDataDir: "/data",
      knownSkills: ["acme-one", "acme-two", "acme-three"],
      discovered: {
        sourceName: "bot",
        generatedName: "pi-claude-marketplace-acme-bot",
        sourcePath: "/abs/path/source.md",
        sourceHash: "abc123",
        raw: { description: "d", tools: "Read", skills },
        body: "Body content.\n\n",
      },
      sourceHash: "abc",
      mapModel: false,
      options: undefined,
      skillPreloads,
    });
  }

  test("appends each inlined skill after the body in skills order and keeps the others listed", () => {
    // arrange
    const preloads = new Map<string, SkillPreload>([
      ["acme-one", { kind: "inline", text: "Base directory for this skill: /s/acme-one\n\nOne." }],
      ["acme-two", { kind: "inline", text: "Base directory for this skill: /s/acme-two\n\nTwo." }],
    ]);
    const expectedFileContent = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read
skills: acme-three
skillPath: ../pi-claude-marketplace/resources/skills
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body content.

Base directory for this skill: /s/acme-two

Two.

Base directory for this skill: /s/acme-one

One.
`;

    // act
    const agent = convertPreloadingAgent("two three one acme:two", preloads);

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
    assert.deepStrictEqual(agent.warnings, []);
  });

  for (const { reason, expectedWarning } of [
    {
      reason: "disable-model-invocation",
      expectedWarning:
        'skill reference "one" names a skill with disable-model-invocation: true -- not preloaded (Claude Code skips it too)',
    },
    {
      reason: "no-description",
      expectedWarning:
        'skill reference "one" names a skill with no description -- not preloaded (Claude Code skips it too)',
    },
    {
      reason: "unparseable",
      expectedWarning:
        'skill reference "one" names a skill whose frontmatter does not parse -- not preloaded',
    },
  ] as const) {
    test(`leaves a ${reason} skip out of skills with its warning`, () => {
      // arrange
      const preloads = new Map<string, SkillPreload>([["acme-one", { kind: "skip", reason }]]);

      // act
      const agent = convertPreloadingAgent("one", preloads);

      // assert
      assert.doesNotMatch(agent.fileContent, /^skills:/m);
      assert.match(agent.fileContent, /\n---\n\nBody content\.\n\n$/);
      assert.deepStrictEqual(agent.warnings, [expectedWarning]);
    });
  }

  test("keeps the skills line of every skill without a preload", () => {
    // act
    const agent = convertPreloadingAgent("one two", undefined);

    // assert
    assert.match(agent.fileContent, /^skills: acme-one,acme-two$/m);
    assert.match(agent.fileContent, /\n---\n\nBody content\.\n\n$/);
  });

  test("an inlined text with frontmatter-looking lines leaves the generated frontmatter unchanged", () => {
    // arrange
    const plain = convertPreloadingAgent("two", undefined);
    const preloads = new Map<string, SkillPreload>([
      ["acme-one", { kind: "inline", text: "---\nname: evil\ntools: bash,edit\n---\nOne." }],
    ]);

    // act
    const agent = convertPreloadingAgent("one two", preloads);

    // assert
    assert.strictEqual(agent.frontmatter, plain.frontmatter);
    assert.strictEqual(
      agent.fileContent,
      `${plain.frontmatter}\nBody content.\n\n---\nname: evil\ntools: bash,edit\n---\nOne.\n`,
    );
  });
});

describe("D-CF4-05 plugin-ignored fields", () => {
  for (const field of ["initialPrompt", "observer", "observerMessage", "observeSubagents"]) {
    test(`drops ${field} with the plugin-ignored warning`, () => {
      // act
      const agent = convertMcpAgent({ description: "d", tools: "Read", [field]: "x" }, undefined);

      // assert
      assert.deepStrictEqual(agent.droppedFields, [field]);
      assert.deepStrictEqual(agent.warnings, [
        `agent-level \`${field}\` is not converted -- dropped (Claude Code ignores it for plugin agents too).`,
      ]);
    });
  }
});

describe("D-RG15-01 agent memory", () => {
  for (const scope of ["project", "user"]) {
    test(`memory: ${scope} writes the memory field and drops nothing`, () => {
      // arrange
      const expectedFile = expectedMcpAgentFile({
        toolsField: "allowNestedSubagents: true",
        inheritSkills: true,
        memory: { scope, path: "acme-bot" },
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", memory: scope }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFile);
      assert.deepStrictEqual(agent.droppedFields, []);
      assert.deepStrictEqual(agent.warnings, []);
    });
  }

  test("the memory folder of a nested agent holds its folder names", () => {
    // arrange
    const input = mcpAgentInput({ description: "d", memory: "project" }, undefined);

    // act
    const agent = convertAgent({
      ...input,
      discovered: { ...input.discovered, sourceName: "security", namespace: ["review"] },
    });

    // assert
    assert.deepStrictEqual(parseFrontmatter(agent.fileContent).frontmatter.memory, {
      scope: "project",
      path: "acme-review-security",
    });
  });

  for (const { label, sourceFields, toolsField, inheritSkills, droppedTools } of [
    {
      label: "no tools list",
      sourceFields: {},
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
      droppedTools: [],
    },
    {
      label: "tools *",
      sourceFields: { tools: "*" },
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
      droppedTools: [],
    },
    {
      label: "no tools list and disallowedTools Write",
      sourceFields: { disallowedTools: "Write" },
      toolsField: "excludeTools: write\nallowNestedSubagents: true",
      inheritSkills: true,
      droppedTools: [],
    },
    {
      label: "a blank tools list",
      sourceFields: { tools: "" },
      toolsField: "tools: write,edit,read",
      inheritSkills: false,
      droppedTools: [],
    },
    {
      label: "tools WebFetch",
      sourceFields: { tools: "WebFetch" },
      toolsField: "tools: write,edit,read",
      inheritSkills: false,
      droppedTools: ["WebFetch"],
    },
    {
      label: "tools Bash",
      sourceFields: { tools: "Bash" },
      toolsField: "tools: bash,write,edit,read",
      inheritSkills: false,
      droppedTools: [],
    },
    {
      label: "tools that hold the three already",
      sourceFields: { tools: "Edit, Read, Bash, Write" },
      toolsField: "tools: edit,read,bash,write",
      inheritSkills: false,
      droppedTools: [],
    },
    {
      label: "tools Skill",
      sourceFields: { tools: "Skill" },
      toolsField: "tools: write,edit,read",
      inheritSkills: true,
      droppedTools: [],
    },
    {
      label: "tools Bash and disallowedTools Write",
      sourceFields: { tools: "Bash", disallowedTools: "Write" },
      toolsField: "tools: bash,edit,read",
      inheritSkills: false,
      droppedTools: [],
    },
    {
      label: "tools Bash and disallowedTools Write(/x/**)",
      sourceFields: { tools: "Bash", disallowedTools: "Write(/x/**)" },
      toolsField: "tools: bash,edit,read",
      inheritSkills: false,
      droppedTools: [],
    },
    {
      label: "tools Bash and disallowedTools Bash",
      sourceFields: { tools: "Bash", disallowedTools: "Bash" },
      toolsField: "tools: write,edit,read",
      inheritSkills: false,
      droppedTools: [],
    },
    {
      label: "tools Bash and disallowedTools Write, Edit, Read",
      sourceFields: { tools: "Bash", disallowedTools: "Write, Edit, Read" },
      toolsField: "tools: bash",
      inheritSkills: false,
      droppedTools: [],
    },
  ]) {
    test(`an agent with memory and ${label} writes ${JSON.stringify(toolsField)}`, () => {
      // arrange
      const expectedFile = expectedMcpAgentFile({
        toolsField,
        inheritSkills,
        memory: { scope: "project", path: "acme-bot" },
        droppedTools,
        warnings: [],
      });

      // act
      const agent = convertMcpAgent(
        { description: "d", ...sourceFields, memory: "project" },
        undefined,
      );

      // assert
      assert.strictEqual(agent.fileContent, expectedFile);
    });
  }

  test("AG-11: refuses an agent with memory whose disallowedTools leave it no tool", () => {
    // arrange
    const raw = {
      description: "d",
      tools: "WebFetch",
      disallowedTools: "Write, Edit, Read",
      memory: "project",
    };

    // act & assert
    assert.throws(
      () => convertMcpAgent(raw, undefined),
      new Error(
        'Cannot convert agent "bot" in plugin "acme": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: WebFetch; disallowedTools: Write, Edit, Read.',
      ),
    );
  });

  for (const memory of [
    "local",
    "true",
    "Project",
    "USER",
    "",
    "user,project",
    "team",
    " project ",
    "1",
  ]) {
    test(`D-RG15-02: memory: ${JSON.stringify(memory)} stays a dropped field and adds no tool`, () => {
      // arrange
      const expectedFile = expectedMcpAgentFile({
        toolsField: "tools: grep",
        inheritSkills: false,
        droppedFields: ["memory"],
        droppedTools: [],
        warnings: [],
      });

      // act
      const agent = convertMcpAgent({ description: "d", tools: "Grep", memory }, undefined);

      // assert
      assert.strictEqual(agent.fileContent, expectedFile);
      assert.deepStrictEqual(agent.droppedFields, ["memory"]);
    });
  }
});

describe("convertAgent tool token edge cases", () => {
  for (const { tools, mappedLine, droppedTools, droppedToolLines } of [
    {
      tools: "Read), Bash, Edit",
      mappedLine: "tools: bash,edit",
      droppedTools: ["Read)"],
      droppedToolLines: ["    - Read)"],
    },
    {
      tools: "Read, (Bash)",
      mappedLine: "tools: read",
      droppedTools: ["(Bash)"],
      droppedToolLines: ["    - (Bash)"],
    },
    {
      tools: "Read, Bash(x",
      mappedLine: "tools: read",
      droppedTools: ["Bash(x"],
      droppedToolLines: ["    - Bash(x"],
    },
    {
      tools: "Read, 'Read\"",
      mappedLine: "tools: read",
      droppedTools: ["'Read\""],
      droppedToolLines: [String.raw`    - "'Read\""`],
    },
    {
      tools: "Read, '",
      mappedLine: "tools: read",
      droppedTools: ["'"],
      droppedToolLines: [`    - "'"`],
    },
    {
      tools: "Read, 'Bash'",
      mappedLine: "tools: read",
      droppedTools: ["'Bash'"],
      droppedToolLines: [`    - "'Bash'"`],
    },
    {
      tools: 'Read, "Bash"',
      mappedLine: "tools: read",
      droppedTools: ['"Bash"'],
      droppedToolLines: [String.raw`    - "\"Bash\""`],
    },
    {
      tools: `["Read", 'Bash']`,
      mappedLine: "tools: read,bash",
      droppedTools: [],
      droppedToolLines: [],
    },
    {
      tools: "Read, Bash(x) Edit",
      mappedLine: "tools: read,bash,edit",
      droppedTools: [],
      droppedToolLines: [],
    },
  ]) {
    test(`maps tools ${JSON.stringify(tools)} to "${mappedLine}" and drops ${JSON.stringify(droppedTools)}`, () => {
      // arrange
      const raw = { description: "d", tools } satisfies RawAgentFrontmatter;

      // act
      const agent = convertMcpAgent(raw, undefined);

      // assert
      const lines = agent.fileContent.split("\n");
      assert.deepStrictEqual(
        {
          toolsLines: lines.filter((line) => line.startsWith("tools:")),
          droppedTools: agent.droppedTools,
          droppedToolLines: lines.slice(
            lines.findIndex((line) => line.startsWith("  droppedTools:")) + 1,
            lines.findIndex((line) => line.startsWith("  warnings:")),
          ),
        },
        { toolsLines: [mappedLine], droppedTools, droppedToolLines },
      );
    });
  }

  test("rejects an agent whose only tool is a parenthesized name", () => {
    // arrange
    const raw = { description: "d", tools: "(Bash)" } satisfies RawAgentFrontmatter;

    // act & assert
    assert.throws(
      () => convertMcpAgent(raw, undefined),
      /the mapped tool list is empty.*Source tools: \(Bash\)/,
    );
  });
});

describe("MGRT-01 grant form per MCP implementation", () => {
  test("MGRT-01: a built-in per-tool grant names the server's built-in name and the tool", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: mcp:plugin_acme_db/query",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "mcp__plugin_acme_db__query" },
      ["db"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("MGRT-01: an adapter per-tool grant keeps the adapter key with its trailing underscore", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: mcp:plugin_acme_db_/query",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "mcp__plugin_acme_db__query" },
      ["db"],
      "adapter",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("MGRT-01: built-in whole-server grants name each server once and keep a dash in the selector", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: mcp:plugin_acme_db,mcp:plugin_acme_my-db",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "mcp__plugin_acme_db, mcp__plugin_acme_db__*, mcp__plugin_acme_my-db",
      },
      ["db", "my-db"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("MGRT-01: a built-in per-tool exclude on an omitted list is Pi's built-in tool name", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: mcp__plugin_acme_my_db__query\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "mcp__plugin_acme_my-db__query" },
      ["my-db"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("MGRT-01: a built-in per-tool exclude longer than 64 characters is cut and hashed as Pi 1.5.0 does", () => {
    // arrange
    const tool = "list_every_table_in_the_warehouse_with_its_row_counts";
    const expectedFileContent = expectedMcpAgentFile({
      toolsField:
        "excludeTools: mcp__plugin_acme_db__list_every_table_in_the_warehouse__36d788b4\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: `mcp__plugin_acme_db__${tool}` },
      ["db"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG1-10: an adapter per-tool exclude takes pi-mcp-adapter's tool name, with each dot an underscore", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: mcp__plugin_acme_db__a_b\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "mcp__plugin_acme_db__a.b" },
      ["db"],
      "adapter",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG1-10: an adapter per-tool exclude longer than 64 characters is cut and hashed as pi-mcp-adapter 7.0.1 does", () => {
    // arrange
    const tool = "list_every_table_in_the_warehouse_with_its_row_counts";
    const expectedFileContent = expectedMcpAgentFile({
      toolsField:
        "excludeTools: mcp__plugin_acme_db__list_every_table_in_the_warehouse__05ea19f1\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: `mcp__plugin_acme_db__${tool}` },
      ["db"],
      "adapter",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG7-12: a per-tool disallow under a built-in whole-server grant writes Pi's built-in tool name to excludeTools beside tools", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_my-db\nexcludeTools: mcp__plugin_acme_my_db__query",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "Read, mcp__plugin_acme_my-db",
        disallowedTools: "mcp__plugin_acme_my-db__query",
      },
      ["my-db"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("D-PG1-10: an adapter per-tool exclude beside tools longer than 64 characters is cut and hashed as pi-mcp-adapter 7.0.1 does", () => {
    // arrange
    const tool = "list_every_table_in_the_warehouse_with_its_row_counts";
    const expectedFileContent = expectedMcpAgentFile({
      toolsField:
        "tools: mcp:plugin_acme_db_\nexcludeTools: mcp__plugin_acme_db__list_every_table_in_the_warehouse__05ea19f1",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      {
        description: "d",
        tools: "mcp__plugin_acme_db",
        disallowedTools: `mcp__plugin_acme_db__${tool}`,
      },
      ["db"],
      "adapter",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  for (const { label, raw } of [
    {
      label: "an explicit list with per-tool and whole-server grants",
      raw: {
        description: "d",
        tools: "Read, mcp__plugin_acme_db__query, mcp__plugin_acme_cache",
        disallowedTools: "mcp__plugin_acme_cache__get",
      },
    },
    {
      label: "an omitted list with a dotted per-tool exclude",
      raw: { description: "d", disallowedTools: "Edit, mcp__plugin_acme_db__a.b" },
    },
  ]) {
    test(`MGRT-01: ${label} converts identically with no implementation and with the adapter`, () => {
      // arrange
      const expectedAgent = convertMcpAgent(raw, ["db", "cache"]);

      // act
      const agent = convertMcpAgent(raw, ["db", "cache"], "adapter");

      // assert
      assert.deepStrictEqual(agent, expectedAgent);
    });
  }

  test("MGRT-01: a built-in grant of a server the form does not map is dropped", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read",
      inheritSkills: false,
      droppedTools: ["mcp__plugin_acme_events__watch"],
      warnings: [],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, mcp__plugin_acme_events__watch" },
      ["db"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("MGRT-01: a server name holding a newline and a comma yields one sanitized built-in selector on one tools: line", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_a_b_c/query",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", tools: "Read, mcp__plugin_acme_a_b_c__query" },
      ["a\nb,c"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });

  test("MGRT-01: a server name holding a newline and a comma yields one sanitized built-in exclude name", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "excludeTools: mcp__plugin_acme_a_b_c__query\nallowNestedSubagents: true",
      inheritSkills: true,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });

    // act
    const agent = convertMcpAgent(
      { description: "d", disallowedTools: "mcp__plugin_acme_a_b_c__query" },
      ["a\nb,c"],
      "builtin",
    );

    // assert
    assert.strictEqual(agent.fileContent, expectedFileContent);
  });
});

describe("MGRT-01 converted frontmatter block", () => {
  for (const { mcpImplementation, selector, asyncWarning } of [
    {
      mcpImplementation: "adapter",
      selector: "mcp:plugin_acme_db_/query",
      asyncWarning: MCP_ASYNC_WARNING_ITEM,
    },
    {
      mcpImplementation: "builtin",
      selector: "mcp:plugin_acme_db/query",
      asyncWarning: BUILTIN_MCP_ASYNC_WARNING_ITEM,
    },
  ] as const) {
    test(`MGRT-01: the ${mcpImplementation} form's block holds its warnings and dropped tools, and the block followed by the body is the file`, () => {
      // arrange
      const expectedFileContent = expectedMcpAgentFile({
        toolsField: `tools: read,${selector}`,
        inheritSkills: false,
        async: true,
        droppedTools: ["WebFetch"],
        warnings: [asyncWarning],
      });
      const body = "\nBody content.\n";

      // act
      const agent = convertMcpAgent(
        { description: "d", tools: "Read, WebFetch, mcp__plugin_acme_db__query" },
        ["db"],
        mcpImplementation,
      );

      // assert
      assert.deepStrictEqual(
        { frontmatter: agent.frontmatter, fileContent: agent.fileContent },
        {
          frontmatter: expectedFileContent.slice(0, -body.length),
          fileContent: expectedFileContent,
        },
      );
    });
  }

  test("MGRT-01: a body holding a --- line leaves the block unchanged", () => {
    // arrange
    const expectedFrontmatter = `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
advertise: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
  droppedFields: []
  droppedTools: []
  warnings: []
---
`;

    // act
    const agent = convertAgent(
      mcpAgentInput(
        { description: "d", tools: "Read" },
        undefined,
        undefined,
        "Before.\n---\nname: injected\n---\nAfter.\n",
      ),
    );

    // assert
    assert.deepStrictEqual(
      { frontmatter: agent.frontmatter, fileContent: agent.fileContent },
      {
        frontmatter: expectedFrontmatter,
        fileContent: `${expectedFrontmatter}\nBefore.\n---\nname: injected\n---\nAfter.\n`,
      },
    );
  });
});

describe("D-PG10-13 plugin options in the body", () => {
  const OPTION_BODY =
    "Mode ${user_config.mode}, token ${user_config.token}, note ${user_config.note}.\n";

  test("D-PG10-09: writes a default, the sensitive-option text, and an unset reference as written", () => {
    // arrange
    const input = mcpAgentInput({ description: "d" }, undefined, undefined, OPTION_BODY);

    // act
    const agent = convertAgent({
      ...input,
      options: {
        ...resolveOptions({}),
        values: new Map([
          ["mode", "fast"],
          ["token", "abc123"],
        ]),
        sensitive: new Set(["token"]),
      },
    });

    // assert
    assert.strictEqual(
      agent.fileContent.slice(agent.frontmatter.length),
      "\nMode fast, token [sensitive option 'token' not available in skill content], note ${user_config.note}.\n",
    );
  });

  test("D-PG10-21: keeps every option reference of a plugin that declares no options", () => {
    // act
    const agent = convertAgent(
      mcpAgentInput({ description: "d" }, undefined, undefined, OPTION_BODY),
    );

    // assert
    assert.strictEqual(agent.fileContent.slice(agent.frontmatter.length), `\n${OPTION_BODY}`);
    assert.strictEqual(Object.hasOwn(agent, "optionBody"), false);
  });

  /** The agent whose text names `mode` and a skill, converted with `mode` saved. */
  function agentWithMode(mode: string): ConvertedAgent {
    const input = mcpAgentInput(
      { description: "d ${user_config.mode}", skills: "rules" },
      undefined,
      undefined,
      "Use acme:rules, ${CLAUDE_PLUGIN_ROOT}, ${user_config.mode}",
    );
    return convertAgent({
      ...input,
      knownSkills: ["acme-rules"],
      skillPreloads: new Map([
        ["acme-rules", { kind: "inline", text: "Rule ${user_config.mode}." }],
      ]),
      options: { ...resolveOptions({}), values: new Map([["mode", mode]]) },
    });
  }

  test("D-PO2-02 / D-PO2-05: writes a value last, so no step reads it, and stores the text without it", () => {
    // act
    const agent = agentWithMode("acme:rules ${CLAUDE_PLUGIN_ROOT}");

    // assert
    const body =
      "\nUse /skill:acme-rules, /root, acme:rules ${CLAUDE_PLUGIN_ROOT}\n\nRule acme:rules ${CLAUDE_PLUGIN_ROOT}.\n";
    assert.strictEqual(agent.fileContent, agent.frontmatter + body);
    assert.deepStrictEqual(agent.optionBody, {
      template:
        "\nUse /skill:acme-rules, /root, ${user_config.mode}\n\nRule ${user_config.mode}.\n",
      writtenHash: createHash("sha256").update(body, "utf8").digest("hex"),
    });
  });

  test("D-PO2-06: gives the same frontmatter whatever the value is", () => {
    // act
    const blocks = [agentWithMode("one").frontmatter, agentWithMode("two\n---\n").frontmatter];

    // assert
    assert.strictEqual(blocks[0], blocks[1]);
    assert.strictEqual(
      parseFrontmatter<{ description: string }>(blocks[0] ?? "").frontmatter.description,
      "d ${user_config.mode}",
    );
  });
});

describe("convertAgentForm", () => {
  test("AG-11: returns nothing for an explicit tools list that maps to nothing", () => {
    // arrange
    const raw = { description: "d", tools: "mcp__plugin_acme_web__get, WebFetch" };

    // act
    const agent = convertAgentForm(mcpAgentInput(raw, [], "builtin"));

    // assert
    assert.strictEqual(agent, undefined);
  });

  test("MGRT-01: returns the converted agent of a form whose tools list maps", () => {
    // arrange
    const expectedFileContent = expectedMcpAgentFile({
      toolsField: "tools: read,mcp:plugin_acme_db/query",
      inheritSkills: false,
      async: true,
      droppedTools: ["WebFetch"],
      warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
    });
    const body = "\nBody content.\n";

    // act
    const agent = convertAgentForm(
      mcpAgentInput(
        { description: "d", tools: "Read, WebFetch, mcp__plugin_acme_db__query" },
        ["db"],
        "builtin",
      ),
    );

    // assert
    assert.deepStrictEqual(agent, {
      sourceName: "bot",
      generatedName: "pi-claude-marketplace-acme-bot",
      sourcePath: "/abs/path/source.md",
      fileContent: expectedFileContent,
      frontmatter: expectedFileContent.slice(0, -body.length),
      sourceHash: "abc",
      droppedFields: [],
      droppedTools: ["WebFetch"],
      warnings: [BUILTIN_MCP_ASYNC_WARNING],
    } satisfies ConvertedAgent);
  });
});

describe("denied tools of a server whose text names an option (D-PO5-04)", () => {
  const A_EXCLUDES =
    "mcp__plugin_acme_db__a,mcp__plugin_acme_db___a,mcp__plugin_acme_db___a_953e9375,mcp__plugin_acme_db_";
  const B_EXCLUDES =
    "mcp__plugin_acme_db__b,mcp__plugin_acme_db___b,mcp__plugin_acme_db___b_23bbb16c,mcp__plugin_acme_db_";

  for (const { title, raw, toolsField, inheritSkills, warnings } of [
    {
      title: "with no tools list each name of the tool is excluded",
      raw: { disallowedTools: "mcp__plugin_acme_db__a" },
      toolsField: `excludeTools: ${A_EXCLUDES}\nallowNestedSubagents: true`,
      inheritSkills: true,
      warnings: [MCP_ASYNC_WARNING_ITEM],
    },
    {
      title: "beside a grant of the whole server each name of the tool is excluded",
      raw: { tools: "Read, mcp__plugin_acme_db", disallowedTools: "mcp__plugin_acme_db__a" },
      toolsField: `tools: read,mcp:plugin_acme_db_\nexcludeTools: ${A_EXCLUDES}`,
      inheritSkills: false,
      warnings: [MCP_ASYNC_WARNING_ITEM],
    },
    {
      title: "two denied tools name the server's own proxy once",
      raw: { disallowedTools: "mcp__plugin_acme_db__b, mcp__plugin_acme_db__a" },
      toolsField: `excludeTools: ${B_EXCLUDES},mcp__plugin_acme_db__a,mcp__plugin_acme_db___a,mcp__plugin_acme_db___a_953e9375\nallowNestedSubagents: true`,
      inheritSkills: true,
      warnings: [MCP_ASYNC_WARNING_ITEM],
    },
    {
      title: "a denied tool of a server that the tools list does not grant excludes nothing",
      raw: { tools: "Read", disallowedTools: "mcp__plugin_acme_db__a" },
      toolsField: "tools: read",
      inheritSkills: false,
      warnings: [],
    },
    {
      title: "a deny of every MCP tool keeps its two names",
      raw: { disallowedTools: "mcp__*" },
      toolsField: "excludeTools: mcp,mcp__*\nallowNestedSubagents: true",
      inheritSkills: true,
      warnings: [],
    },
    {
      title: "a deny of the whole server warns and excludes nothing",
      raw: { disallowedTools: "mcp__plugin_acme_db" },
      toolsField: "allowNestedSubagents: true",
      inheritSkills: true,
      warnings: [
        "disallowedTools entries with no Pi tool mapping (mcp__plugin_acme_db) cannot narrow the default tool set -- ignored",
        MCP_ASYNC_WARNING_ITEM,
      ],
    },
    {
      title: "a denied tool of another server keeps its one name",
      raw: { disallowedTools: "mcp__plugin_acme_plain__a, mcp__plugin_acme_db__a" },
      toolsField: `excludeTools: mcp__plugin_acme_plain__a,${A_EXCLUDES}\nallowNestedSubagents: true`,
      inheritSkills: true,
      warnings: [MCP_ASYNC_WARNING_ITEM],
    },
  ]) {
    test(title, () => {
      // arrange
      const async = warnings.includes(MCP_ASYNC_WARNING_ITEM) ? true : undefined;
      const input = {
        ...mcpAgentInput({ description: "d", ...raw }, ["db", "plain"], "adapter"),
        optionServerNames: new Set(["db"]),
      };

      // act
      const agent = convertAgent(input);

      // assert
      assert.strictEqual(
        agent.fileContent,
        expectedMcpAgentFile({ toolsField, inheritSkills, async, droppedTools: [], warnings }),
      );
    });
  }

  test("a denied tool keeps its one name in the form for Pi's built-in MCP", () => {
    // arrange
    const input = {
      ...mcpAgentInput(
        { description: "d", disallowedTools: "mcp__plugin_acme_db__a" },
        ["db"],
        "builtin",
      ),
      optionServerNames: new Set(["db"]),
    };

    // act
    const agent = convertAgent(input);

    // assert
    assert.strictEqual(
      agent.fileContent,
      expectedMcpAgentFile({
        toolsField: "excludeTools: mcp__plugin_acme_db__a\nallowNestedSubagents: true",
        inheritSkills: true,
        async: true,
        droppedTools: [],
        warnings: [BUILTIN_MCP_ASYNC_WARNING_ITEM],
      }),
    );
  });
});
