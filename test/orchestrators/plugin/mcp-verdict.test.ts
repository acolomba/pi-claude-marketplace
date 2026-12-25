import assert from "node:assert/strict";
import test from "node:test";

import {
  degradeBaselineOf,
  mcpDependencyOf,
  newlyDroppedKinds,
  recordMcpDependency,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts";

import type {
  McpToolHookFlags,
  RecordedMcpServers,
} from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { McpDependency } from "../../../extensions/pi-claude-marketplace/shared/concerns/soft-dep.ts";

const STDIO = { command: "node" };
const EVENTS = { type: "sse", url: "https://mcp.example.com/sse" };
const ASKER = { command: "node", bareElicitationCapability: true };
const LIVE = { type: "ws", url: "wss://mcp.example.com/ws" };

interface DependencyRow {
  readonly title: string;
  readonly configs: readonly unknown[];
  readonly facts?: McpToolHookFlags;
  readonly expectedDependency: McpDependency | false;
}

const DEPENDENCY_ROWS: readonly DependencyRow[] = [
  {
    title: "D-P3-06: both implementations run a stdio server",
    configs: [STDIO],
    expectedDependency: { kind: "mcp", runEvery: "both" },
  },
  {
    title: "D-P3-06: only the adapter runs an sse server",
    configs: [EVENTS],
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-P3-06: only Pi's built-in MCP runs a bare-elicitation server",
    configs: [ASKER],
    expectedDependency: { kind: "mcp", runEvery: "builtin" },
  },
  {
    title: "D-P3-06: a ws server that both implementations block gives no dependency",
    configs: [LIVE],
    expectedDependency: false,
  },
  {
    title: "D-P3-06: no server gives no dependency",
    configs: [],
    expectedDependency: false,
  },
  {
    title: "D-P3-06: servers split between the implementations give the split state",
    configs: [EVENTS, ASKER],
    expectedDependency: { kind: "mcp", runEvery: "split" },
  },
  {
    title: "D-P3-06: a server both implementations block is left out of R",
    configs: [STDIO, LIVE],
    expectedDependency: { kind: "mcp", runEvery: "both" },
  },
  {
    title: "D-P3-06: runEvery names the one implementation that runs every server",
    configs: [EVENTS, STDIO],
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-RG14-04: only the adapter runs a plugin's own MCP tool hook",
    configs: [],
    facts: { mcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-RG14-04: only the adapter runs an MCP tool hook of a skill",
    configs: [],
    facts: { skillMcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-RG14-04: only the adapter runs MCP tool hooks of a plugin and of its skills",
    configs: [],
    facts: { mcpToolHook: true, skillMcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-RG14-04: only the adapter runs both an MCP tool hook and a stdio server",
    configs: [STDIO],
    facts: { mcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-RG14-04: only the adapter runs both an MCP tool hook and an sse server",
    configs: [EVENTS],
    facts: { skillMcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title:
      "D-RG14-04: an MCP tool hook beside a server both implementations block needs the adapter",
    configs: [LIVE],
    facts: { mcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title:
      "D-RG14-04: an MCP tool hook beside a server only Pi's built-in MCP runs gives the split state",
    configs: [ASKER],
    facts: { mcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "split" },
  },
];

for (const { title, configs, facts = {}, expectedDependency } of DEPENDENCY_ROWS) {
  test(title, () => {
    // act
    const dependency = mcpDependencyOf(configs, facts);

    // assert
    assert.deepStrictEqual(dependency, expectedDependency);
  });
}

function recordStaging(mcpServers: readonly string[]): Pick<PluginInstallRecord, "resources"> {
  return {
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: [...mcpServers],
      hooks: [],
      workflows: [],
    },
  };
}

interface RecordRow {
  readonly title: string;
  readonly recorded: RecordedMcpServers;
  readonly staged: readonly string[];
  readonly facts?: McpToolHookFlags;
  readonly expectedDependency: McpDependency | false;
}

const RECORD_ROWS: readonly RecordRow[] = [
  {
    title: "D-P3-10: a recorded read gives the dependency of its configs",
    recorded: { kind: "recorded", servers: [{ name: "asker", config: ASKER }], bundle: false },
    staged: [],
    expectedDependency: { kind: "mcp", runEvery: "builtin" },
  },
  {
    title: "D-P3-10: a recorded read of a staged stdio server gives a dependency either runs",
    recorded: { kind: "recorded", servers: [{ name: "tool", config: STDIO }], bundle: false },
    staged: ["tool"],
    expectedDependency: { kind: "mcp", runEvery: "both" },
  },
  {
    title: "P3-DC-24: an unreadable read of a record that staged a server keeps the adapter",
    recorded: { kind: "unreadable" },
    staged: ["events"],
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "P3-DC-24: an unreadable read of a record that staged no server gives no dependency",
    recorded: { kind: "unreadable" },
    staged: [],
    expectedDependency: false,
  },
  {
    title: "D-RG14-04: a recorded read counts the record's own MCP tool hook",
    recorded: { kind: "recorded", servers: [{ name: "asker", config: ASKER }], bundle: false },
    staged: [],
    facts: { mcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "split" },
  },
  {
    title: "D-RG14-04: a recorded read without a server counts an MCP tool hook of a skill",
    recorded: { kind: "recorded", servers: [], bundle: false },
    staged: [],
    facts: { skillMcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title: "D-RG14-04: an unreadable read of a record with an MCP tool hook needs the adapter",
    recorded: { kind: "unreadable" },
    staged: [],
    facts: { mcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title:
      "D-RG14-04: an unreadable read of a record with an MCP tool hook of a skill needs the adapter",
    recorded: { kind: "unreadable" },
    staged: [],
    facts: { skillMcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
  {
    title:
      "D-RG14-04: an unreadable read of a record with a staged server and MCP tool hooks needs the adapter",
    recorded: { kind: "unreadable" },
    staged: ["events"],
    facts: { mcpToolHook: true, skillMcpToolHook: true },
    expectedDependency: { kind: "mcp", runEvery: "adapter" },
  },
];

for (const { title, recorded, staged, facts, expectedDependency } of RECORD_ROWS) {
  test(title, () => {
    // act
    const dependency = recordMcpDependency(recorded, { ...recordStaging(staged), ...facts });

    // assert
    assert.deepStrictEqual(dependency, expectedDependency);
  });
}

interface BaselineRow {
  readonly kind: RecordedMcpServers["kind"];
  readonly readable: boolean;
}

const BASELINE_ROWS: readonly BaselineRow[] = [
  { kind: "recorded", readable: true },
  { kind: "unreadable", readable: false },
];

for (const { kind, readable } of BASELINE_ROWS) {
  test(`D-P3-13: a ${kind} read gives a ${readable ? "readable" : "unreadable"} baseline`, () => {
    // act
    const baseline = degradeBaselineOf(
      {
        compatibility: {
          installable: false,
          notes: [],
          supported: [],
          unsupported: ["lspServers"],
        },
      },
      { unsupported: ["lspServers", "hooks"] },
      { kind },
    );

    // assert
    assert.deepStrictEqual(baseline, {
      unsupported: ["lspServers", "hooks"],
      stored: ["lspServers"],
      readable,
    });
  });
}

interface DropRow {
  readonly title: string;
  readonly view: readonly string[];
  readonly neutral: readonly string[];
  readonly recordDrops: readonly string[];
  /** The kinds the record itself holds; none unless given. */
  readonly stored?: readonly string[];
  readonly readable: boolean;
  readonly dropped: readonly string[];
}

const DROP_ROWS: readonly DropRow[] = [
  {
    title: "D-P3-12: a kind the record already drops is not new",
    view: ["mcpServers", "lspServers"],
    neutral: ["lspServers"],
    recordDrops: ["mcpServers", "lspServers"],
    readable: true,
    dropped: [],
  },
  {
    title:
      "D-P3-13: an mcpServers drop only the active implementation makes is new for a readable record",
    view: ["mcpServers"],
    neutral: [],
    recordDrops: [],
    readable: true,
    dropped: ["mcpServers"],
  },
  {
    title:
      "D-MB-06: an mcpServers drop only the active implementation makes is not new for an unreadable record",
    view: ["mcpServers", "lspServers"],
    neutral: ["lspServers"],
    recordDrops: [],
    readable: false,
    dropped: ["lspServers"],
  },
  {
    title: "D-MB-06: an mcpServers drop every implementation makes is new for an unreadable record",
    view: ["mcpServers"],
    neutral: ["mcpServers"],
    recordDrops: [],
    readable: false,
    dropped: ["mcpServers"],
  },
  {
    title:
      "D-RG14-04: a hooks drop only the active implementation makes is not new for a record that drops hooks",
    view: ["hooks"],
    neutral: [],
    recordDrops: ["hooks"],
    readable: true,
    dropped: [],
  },
  {
    title:
      "D-RG14-04: a hooks drop only the active implementation makes is new for a readable record without one",
    view: ["hooks"],
    neutral: [],
    recordDrops: [],
    readable: true,
    dropped: ["hooks"],
  },
  {
    title:
      "D-RG14-04: a hooks drop only the active implementation makes is not new for an unreadable record",
    view: ["hooks"],
    neutral: [],
    recordDrops: [],
    readable: false,
    dropped: [],
  },
  {
    title: "D-RG14-04: a hooks drop every implementation makes is new for an unreadable record",
    view: ["hooks"],
    neutral: ["hooks"],
    recordDrops: [],
    readable: false,
    dropped: ["hooks"],
  },
  {
    title:
      "D-RG14-04: a hooks drop every implementation makes is new for a record that only the active implementation makes drop hooks",
    view: ["hooks"],
    neutral: ["hooks"],
    recordDrops: ["hooks"],
    readable: true,
    dropped: ["hooks"],
  },
  {
    title:
      "D-RG14-04: a hooks drop every implementation makes is not new for a record that stores it",
    view: ["hooks"],
    neutral: ["hooks"],
    recordDrops: ["hooks"],
    stored: ["hooks"],
    readable: true,
    dropped: [],
  },
];

for (const { title, view, neutral, recordDrops, stored = [], readable, dropped } of DROP_ROWS) {
  test(title, () => {
    // act
    const newlyDropped = newlyDroppedKinds(
      { unsupported: view },
      { unsupported: neutral },
      { unsupported: recordDrops, stored, readable },
    );

    // assert
    assert.deepStrictEqual(newlyDropped, dropped);
  });
}
