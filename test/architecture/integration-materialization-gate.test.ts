import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import {
  commitPreparedMcp,
  prepareStageMcpServers,
} from "../../extensions/pi-claude-marketplace/bridges/mcp/stage.ts";
import { resolveStrict } from "../../extensions/pi-claude-marketplace/domain/plugin-resolver.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

test("MCP-only staging materializes no agent, command, or skill target", async (t) => {
  // arrange
  const scopeRoot = await mkdtemp(path.join(tmpdir(), "mcp-materialization-isolation-"));
  t.after(() => rm(scopeRoot, { recursive: true, force: true, maxRetries: 3 }));
  const locations = locationsFor("project", scopeRoot);
  const pluginRoot = path.join(scopeRoot, "plugin-source");
  const pluginData = path.join(scopeRoot, "plugin-data");
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
  await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
  await mkdir(path.join(pluginRoot, "skills", "dormant"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    '{"name":"acme","version":"1.0.0","description":"case-local isolation source"}\n',
  );
  await writeFile(
    path.join(pluginRoot, ".mcp.json"),
    '{"mcpServers":{"local":{"command":"${CLAUDE_PLUGIN_ROOT}/bin/server","args":["--data","${CLAUDE_PLUGIN_DATA}"]}}}\n',
  );
  await writeFile(path.join(pluginRoot, "agents", "dormant.md"), "---\nname: dormant\n---\n");
  await writeFile(path.join(pluginRoot, "commands", "dormant.md"), "Dormant command\n");
  await writeFile(
    path.join(pluginRoot, "skills", "dormant", "SKILL.md"),
    "---\nname: dormant\ndescription: Dormant skill\n---\n",
  );
  const expectedResolution = {
    state: "installable",
    installable: true,
    name: "acme",
    pluginRoot,
    boundary: {
      label: "plugin directory and its marketplace directory",
      pluginRoot,
      roots: [pluginRoot, scopeRoot],
    },
    supported: ["skills", "commands", "agents"],
    unsupported: [],
    notes: [],
    componentPaths: {
      skills: ["skills"],
      commands: ["commands"],
      agents: ["agents"],
      workflows: [],
    },
    defaultEnabled: true,
    manifestDisplay: { description: "case-local isolation source" },
    description: "case-local isolation source",
    mcpServers: {
      local: {
        command: "${CLAUDE_PLUGIN_ROOT}/bin/server",
        args: ["--data", "${CLAUDE_PLUGIN_DATA}"],
      },
    },
    declaredMcpServers: {
      local: {
        command: "${CLAUDE_PLUGIN_ROOT}/bin/server",
        args: ["--data", "${CLAUDE_PLUGIN_DATA}"],
      },
    },
  };
  const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_local_": {
      "command": ${JSON.stringify(path.join(pluginRoot, "bin", "server"))},
      "args": [
        "--data",
        ${JSON.stringify(pluginData)}
      ],
      "env": {
        "CLAUDE_PLUGIN_ROOT": ${JSON.stringify(pluginRoot)},
        "CLAUDE_PLUGIN_DATA": ${JSON.stringify(pluginData)}
      },
      "description": "case-local isolation source",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    }
  }
}
`;

  // act
  const resolution = await resolveStrict(
    { name: "acme", source: "./plugin-source" },
    { marketplaceRoot: scopeRoot, marketplaceName: "third-party", marketplaceSource: undefined },
  );
  assert.ok(resolution.installable);
  const prepared = await prepareStageMcpServers({
    locations,
    cwd: scopeRoot,
    marketplaceName: "catalog",
    pluginName: "acme",
    prefix: "acme",
    pluginRoot,
    pluginData,
    sourcePath: path.join(pluginRoot, ".mcp.json"),
    env: {},
    options: undefined,
    servers: resolution.mcpServers,
    description: resolution.description,
  });
  const commit = await commitPreparedMcp(prepared);
  const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
  const dormantSources = {
    agent: await pathExists(path.join(pluginRoot, "agents", "dormant.md")),
    command: await pathExists(path.join(pluginRoot, "commands", "dormant.md")),
    skill: await pathExists(path.join(pluginRoot, "skills", "dormant", "SKILL.md")),
  };
  const siblingTargets = {
    agentsIndex: await pathExists(locations.agentsIndexPath),
    agents: await pathExists(locations.agentsDir),
    prompts: await pathExists(locations.promptsTargetDir),
    skills: await pathExists(locations.skillsTargetDir),
  };

  // assert
  assert.deepStrictEqual(resolution, expectedResolution);
  assert.strictEqual(prepared.kind, "staged");
  assert.deepStrictEqual(commit, {
    stagedNames: ["local"],
    recorded: [
      {
        generatedName: "local",
        sourcePath: path.join(pluginRoot, ".mcp.json"),
        targetPath: locations.mcpAdapterJsonPath,
      },
    ],
    warnings: [],
    notices: [],
  });
  assert.strictEqual(storedBytes, expectedBytes);
  // D-07-03: the sibling-absence claim below is vacuous unless the source tree
  // really offered an agent, a command, and a skill for staging to skip. A
  // fixture that silently failed to write them would green this gate over
  // nothing.
  assert.deepStrictEqual(
    dormantSources,
    { agent: true, command: true, skill: true },
    "D-07-03: the plugin source is missing a dormant artifact, so the sibling-absence assertion inspects nothing",
  );
  assert.deepStrictEqual(siblingTargets, {
    agentsIndex: false,
    agents: false,
    prompts: false,
    skills: false,
  });
});
