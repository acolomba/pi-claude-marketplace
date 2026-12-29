// test/integration/agent-file-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents' own discovery of agents.
// D-CPL-09: `runsAgentFile` says whether a start of an agent runs the file that
// a plugin installed. For each layout, this test asks pi-subagents'
// `discoverAgents` and `resolveAgentName` which file it runs, and compares both
// answers. The unit test states the answer of each rule, and
// `features/agent/invocation.feature` runs a user's own agent.
//
// pi-subagents is an optional peer. The test imports its compiled
// `src/agents/agents.js` in place from the optional peer cache. A missing or
// wrong-version package fails the test.

import assert from "node:assert/strict";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  runsAgentFile,
  runsOutsidePi,
} from "../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-file.ts";
import {
  projectRootOf,
  readScopeSettings,
} from "../../extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { findCachedPeer, importPeerModule } from "./optional-peer.ts";

interface PeerAgent {
  readonly filePath: string;
  readonly name: string;
  readonly runner?: { readonly type: string };
}

interface AgentsModule {
  readonly discoverAgents: (cwd: string, scope: "both") => { readonly agents: PeerAgent[] };
  readonly resolveAgentName: (name: string, agents: PeerAgent[]) => { readonly agent?: PeerAgent };
}

const NAME = "demo:reviewer";
const OTHER_NAME = "pi-claude-marketplace-demo-reviewer";
const MINE = [`name: ${NAME}`, "description: Mine"];
const PROJECT_FILE = "project/.pi/agents/mine.md";

/** One file of the user beside the one of the plugin, with the settings of the project. */
interface Layout {
  readonly file: string;
  readonly lines: readonly string[];
  readonly project?: object;
}

const PLACES = [
  PROJECT_FILE,
  "project/.agents/mine.md",
  "home/.agents/mine.md",
  "home/.pi/agent/agents/zz.md",
  "home/.pi/agent/agents/mine.md",
  "project/.pi/agents/team/mine.md",
  "project/.pi/agents/mine.chain.md",
  "project/.pi/agents/node_modules/mine.md",
  "project/.pi/agents/sync-backups/mine.md",
  "project/.pi/agents/.agents/skills/mine.md",
  "project/.pi/agents/nested/.pi/mine.md",
  "elsewhere/one/mine.md",
];

const TEXTS = [
  [`name: ${NAME}`],
  ["description: Mine"],
  [`name: ${OTHER_NAME}`, "description: Mine"],
  [`name: ${NAME}`, "description:"],
  [`name: ${NAME}`, "description: >-", "", "  Mine"],
  [`name: ${NAME}`, "description: >-", "# A remark", "  Mine"],
  [`name: ${NAME}`, "description:", "# A remark", "  Mine"],
  ["name: other", `name: '${NAME}'`, 'description: "Mine"'],
  [`name: ${NAME}`, "package: team", "description: Mine"],
  [`name: ${OTHER_NAME}`, "package: Team A.", "description: Mine"],
  [`name: ${NAME}`, "package: '-'", "description: Mine"],
];

const FOLDERS = [
  { agentScanDirs: ["<root>/elsewhere/one"] },
  { agentScanDirs: ["~/../elsewhere/*"] },
  { agentScanDirs: ["<root>/else*/one"] },
  { agentScanDirs: ["<root>/elsewhere/one"], agentExcludeDirs: ["../../elsewhere"] },
];

const LAYOUTS: readonly Layout[] = [
  ...PLACES.map((file) => ({ file, lines: MINE })),
  ...TEXTS.map((lines) => ({ file: PROJECT_FILE, lines })),
  ...FOLDERS.map((project) => ({ file: "elsewhere/one/mine.md", lines: MINE, project })),
  { file: PROJECT_FILE, lines: MINE, project: { agentExcludeDirs: ["agents"] } },
];

function agentText(lines: readonly string[]): string {
  return ["---", ...lines, "---", "", "Review the change.", ""].join("\n");
}

async function writeUnder(root: string, file: string, text: string): Promise<string> {
  const target = path.join(root, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
  return target;
}

for (const requested of [NAME, OTHER_NAME]) {
  for (const { file, lines, project = {} } of LAYOUTS) {
    const layout = [file, ...lines, JSON.stringify(project)].join(" | ");
    test(`D-CPL-09: pi-subagents agrees which file ${requested} runs beside ${layout}`, async (t) => {
      // arrange
      const { root, cwd } = await createHermeticEnvironment(t, "agent-file-");
      const settings = JSON.stringify({ subagents: project }).replaceAll("<root>", root);
      await writeUnder(root, "project/.pi/settings.json", settings);
      await writeUnder(root, file, agentText(lines));
      const pluginFile = await writeUnder(
        root,
        `home/.pi/agent/agents/${OTHER_NAME}.md`,
        agentText([`name: ${NAME}`, `aliases: ${OTHER_NAME}`, "description: Theirs"]),
      );
      const { discoverAgents, resolveAgentName } = await importPeerModule<AgentsModule>(
        await findCachedPeer("pi-subagents"),
        "src",
        "agents",
        "agents.js",
      );

      // act
      const runs = runsAgentFile(pluginFile, requested, NAME, {
        projectRoot: projectRootOf(cwd),
        settings: readScopeSettings(cwd, true),
      });

      // assert
      const { agent } = resolveAgentName(requested, discoverAgents(cwd, "both").agents);
      const running = agent && (await realpath(agent.filePath));
      assert.strictEqual(runs, running === pluginFile);
    });
  }
}

test("D-CPL-08: pi-subagents agrees which of its own agents run in another program", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-file-");
  const { discoverAgents } = await importPeerModule<AgentsModule>(
    await findCachedPeer("pi-subagents"),
    "src",
    "agents",
    "agents.js",
  );
  const { agents } = discoverAgents(cwd, "both");

  // act
  const outside = agents
    .map(({ name }) => name)
    .filter((name) =>
      runsOutsidePi(name, { projectRoot: projectRootOf(cwd), settings: { user: undefined } }, {}),
    );

  // assert
  const external = agents.filter(({ runner }) => runner?.type.startsWith("external-"));
  assert.strictEqual(external.length, 6);
  assert.deepStrictEqual(
    outside,
    external.map(({ name }) => name),
  );
});
