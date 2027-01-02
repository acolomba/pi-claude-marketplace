import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  runsAgentFile,
  runsOutsidePi,
  usesPiRunner,
  winningAgentDescriptions,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-file.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

/** The name of the agent that its plugin declares. */
const AGENT = "demo:reviewer";
const OTHER_NAME = "pi-claude-marketplace-demo-reviewer";
const PLUGIN_FILE = "home/.pi/agent/agents/pi-claude-marketplace-demo-reviewer.md";
const PROJECT_AGENTS = "project/.pi/agents";

/** The text of an agent file with the frontmatter `lines`. */
function agentText(...lines: readonly string[]): string {
  return ["---", ...lines, "---", "", "Review the change.", ""].join("\n");
}

const NAMED = agentText(`name: ${AGENT}`, "description: Mine");

describe("winningAgentDescriptions", () => {
  test("shows the winning plugin file and omits foreign files and external runners", async (t) => {
    // arrange
    const { root, cwd } = await createHermeticEnvironment(t, "agent-list-");
    const marker = "provenance:\n  generatedBy: pi-claude-marketplace";
    await writeAgentFiles(root, {
      files: {
        [PLUGIN_FILE]: agentText(`name: ${AGENT}`, "description: User", marker),
        [`${PROJECT_AGENTS}/review.md`]: agentText(
          `name: ${AGENT}`,
          "description: |-\n  Local",
          marker,
        ),
        [`${PROJECT_AGENTS}/mine.md`]: agentText("name: mine", "description: Mine"),
        [`${PROJECT_AGENTS}/other.md`]: agentText(
          "name: other",
          "description: Other",
          "runner: {type: external-cli}",
          marker,
        ),
      },
    });

    // act
    const descriptions = winningAgentDescriptions({
      projectRoot: cwd,
      settings: { user: undefined },
    });

    // assert
    assert.deepStrictEqual(
      descriptions,
      new Map([
        [path.join(root, PROJECT_AGENTS, "review.md"), { name: AGENT, description: "Local" }],
      ]),
    );
  });
});

/** One layout of agent files, and whether the file of the plugin's agent runs in it. */
interface AgentFileCase {
  readonly words: string;
  /** Files beside the one of the plugin, by their path below the root of the case. */
  readonly files?: Readonly<Record<string, string>>;
  /** Links by their path, each with the path that it names. */
  readonly links?: Readonly<Record<string, string>>;
  readonly requested?: string;
  /** The `subagents` member of the settings of the user and of the project. */
  readonly user?: object;
  readonly project?: object;
  readonly projectLoads?: boolean;
  readonly userScope?: false;
  readonly expected: boolean;
}

/** Writes the files and links of `seed` below `root`. */
async function writeAgentFiles(
  root: string,
  seed: Pick<AgentFileCase, "files" | "links">,
): Promise<void> {
  const files = {
    [PLUGIN_FILE]: agentText(`name: ${AGENT}`, `aliases: ${OTHER_NAME}`, "description: Theirs"),
    ...seed.files,
  };
  for (const [name, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), text);
  }

  for (const [name, target] of Object.entries(seed.links ?? {})) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await symlink(path.join(root, target), path.join(root, name));
  }
}

const CASES: readonly AgentFileCase[] = [
  { words: "no other file has its name", expected: true },
  {
    words: "a file of the project has its name",
    files: { [`${PROJECT_AGENTS}/mine.md`]: NAMED },
    expected: false,
  },
  {
    words: "the project of that file does not load",
    files: { [`${PROJECT_AGENTS}/mine.md`]: NAMED },
    projectLoads: false,
    expected: true,
  },
  {
    words: "a file in the .agents folder of the project has its name",
    files: { "project/.agents/mine.md": NAMED },
    expected: false,
  },
  {
    words: "a file in the .agents folder of the user has its name",
    files: { "home/.agents/mine.md": NAMED },
    expected: false,
  },
  {
    words: "a later file in its own folder has its name",
    files: { "home/.pi/agent/agents/zz.md": NAMED },
    expected: false,
  },
  {
    words: "an earlier file in its own folder has its name",
    files: { "home/.pi/agent/agents/mine.md": NAMED },
    expected: true,
  },
  {
    words: "a file in a folder below the agents folder has its name",
    files: { [`${PROJECT_AGENTS}/team/mine.md`]: NAMED },
    expected: false,
  },
  {
    words: "the start asks for the agents of the project only",
    userScope: false,
    expected: false,
  },
  {
    words: "a link in the project names it",
    links: { [`${PROJECT_AGENTS}/mine.md`]: PLUGIN_FILE },
    expected: true,
  },
  {
    words: "a linked folder in the project holds a file with its name",
    files: { "elsewhere/mine.md": NAMED },
    links: { [`${PROJECT_AGENTS}/linked`]: "elsewhere" },
    expected: false,
  },
  {
    words: "a folder of the project links to itself",
    links: { [`${PROJECT_AGENTS}/again`]: PROJECT_AGENTS },
    expected: true,
  },
  {
    words: "a link in the project names no file",
    links: { [`${PROJECT_AGENTS}/mine.md`]: "nowhere.md" },
    expected: true,
  },
  {
    words: "the start names it by its other name",
    requested: OTHER_NAME,
    expected: true,
  },
  {
    words: "a file of the project has its name and the start names it by its other name",
    files: { [`${PROJECT_AGENTS}/mine.md`]: NAMED },
    requested: OTHER_NAME,
    expected: false,
  },
  {
    words: "a file of the project has its other name, by which the start names it",
    files: { [`${PROJECT_AGENTS}/mine.md`]: agentText(`name: ${OTHER_NAME}`, "description: Mine") },
    requested: OTHER_NAME,
    expected: false,
  },
  {
    words: "a file with a package has its other name, by which the start names it",
    files: {
      [`${PROJECT_AGENTS}/mine.md`]: agentText(
        `name: ${OTHER_NAME}`,
        "package: team",
        "description: Mine",
      ),
    },
    requested: OTHER_NAME,
    expected: false,
  },
];

const IGNORED_FILES = [
  "mine.txt",
  "mine.chain.md",
  ".git/mine.md",
  "node_modules/mine.md",
  "sync-backups/mine.md",
  ".pi/mine.md",
  ".agents/skills/mine.md",
  "checkout/mine.md",
  "nested/mine.md",
];

const TEXTS: readonly { readonly words: string; readonly text: string; readonly wins: boolean }[] =
  [
    { words: "no frontmatter", text: `name: ${AGENT}\ndescription: Mine\n`, wins: false },
    { words: "an open frontmatter", text: `---\nname: ${AGENT}\n`, wins: false },
    { words: "no description", text: agentText(`name: ${AGENT}`), wins: false },
    { words: "no name", text: agentText("description: Mine"), wins: false },
    {
      words: "an empty description",
      text: agentText(`name: ${AGENT}`, "description:"),
      wins: false,
    },
    {
      words: "a description in a block below",
      text: agentText(`name: ${AGENT}`, "description: >-", "", "  Mine", "model: x"),
      wins: true,
    },
    {
      words: "a description in a block that a remark ends",
      text: agentText(`name: ${AGENT}`, "description: >-", "# A remark", "  Mine"),
      wins: false,
    },
    {
      words: "a description below a remark",
      text: agentText(`name: ${AGENT}`, "description:", "# A remark", "  Mine"),
      wins: true,
    },
    {
      words: "only a remark as its description",
      text: agentText(`name: ${AGENT}`, "description:", "  # A remark"),
      wins: false,
    },
    {
      words: "a quoted name and Windows line ends",
      text: agentText(`name: "${AGENT}"`, "description: Mine").replaceAll("\n", "\r\n"),
      wins: true,
    },
    {
      words: "a second name that wins",
      text: agentText("name: other", `name: '${AGENT}'`, "description: Mine"),
      wins: true,
    },
    {
      words: "a package",
      text: agentText(`name: ${AGENT}`, "package: team", "description: Mine"),
      wins: false,
    },
    {
      words: "a package without a usable character, which pi-subagents refuses",
      text: agentText(`name: ${AGENT}`, "package: '-'", "description: Mine"),
      wins: false,
    },
  ];

const SCANNED = "elsewhere/one/agents/mine.md";
const FOLDER_SETTINGS: readonly AgentFileCase[] = [
  ...[
    { entry: "<root>/elsewhere/one/agents", expected: false },
    { entry: "~/../elsewhere/one/agents", expected: false },
    { entry: "<root>/elsewhere/*/agents", expected: false },
    { entry: "<root>/elsewhere/o*/agents", expected: true },
    { entry: "<root>/*/*/agents", expected: true },
    { entry: "<root>/nowhere/*", expected: true },
    { entry: "/*/no-agents-stand-here", expected: true },
  ].map(({ entry, expected }) => ({
    words: `agentScanDirs of the project names ${entry}`,
    files: { [SCANNED]: NAMED },
    project: { agentScanDirs: [entry] },
    expected,
  })),
  {
    words: "agentScanDirs of the user names a folder with its name",
    files: { [SCANNED]: NAMED },
    user: { agentScanDirs: ["<root>/elsewhere/one/agents"] },
    expected: true,
  },
  ...[
    {
      words: "the file of the project",
      user: { agentExcludeDirs: [`<root>/${PROJECT_AGENTS}/mine.md`] },
    },
    { words: "the agents of the project", project: { agentExcludeDirs: ["agents"] } },
  ].map(({ words, ...settings }) => ({
    words: `agentExcludeDirs names ${words}`,
    files: { [`${PROJECT_AGENTS}/mine.md`]: NAMED },
    ...settings,
    expected: true,
  })),
  {
    words: "agentExcludeDirs names the folder behind a link",
    files: { "elsewhere/mine.md": NAMED },
    links: { [`${PROJECT_AGENTS}/linked`]: "elsewhere" },
    user: { agentExcludeDirs: ["<root>/elsewhere"] },
    expected: true,
  },
  {
    words: "agentExcludeDirs names its own folder",
    user: { agentExcludeDirs: ["agents"] },
    expected: false,
  },
];

const AGENT_FILE_CASES: readonly AgentFileCase[] = [
  ...CASES,
  ...IGNORED_FILES.map((name) => ({
    words: `a file with its name stands in the project's agents folder at ${name}`,
    files: {
      [`${PROJECT_AGENTS}/checkout/.git/HEAD`]: "",
      [`${PROJECT_AGENTS}/nested/.pi/settings.json`]: "{}",
      [`${PROJECT_AGENTS}/${name}`]: NAMED,
    },
    expected: true,
  })),
  ...TEXTS.map(({ words, text, wins }) => ({
    words: `a file of the project with its name has ${words}`,
    files: { [`${PROJECT_AGENTS}/mine.md`]: text },
    expected: !wins,
  })),
  ...FOLDER_SETTINGS,
];

for (const seed of AGENT_FILE_CASES) {
  const { words, expected, requested = AGENT, projectLoads, userScope } = seed;
  test(`D-CPL-09: the plugin's file ${expected ? "runs" : "does not run"} when ${words}`, async (t) => {
    // arrange
    const { root, cwd } = await createHermeticEnvironment(t, "agent-file-");
    await writeAgentFiles(root, seed);
    const settingsOf = (subagents: object | undefined): unknown =>
      JSON.parse(JSON.stringify({ subagents }).replaceAll("<root>", root));

    // act
    const runs = runsAgentFile(path.join(root, PLUGIN_FILE), requested, AGENT, {
      projectRoot: projectLoads === false ? undefined : cwd,
      userScope,
      settings: { user: settingsOf(seed.user), project: settingsOf(seed.project) },
    });

    // assert
    assert.strictEqual(runs, expected);
  });
}

/** One agent, and whether it runs in another program. */
interface OutsideCase {
  readonly words: string;
  readonly requested: string;
  /** Lines of the frontmatter behind the name and the description. */
  readonly runner?: readonly string[];
  /** The path of the file below the root of the case, by default in the project. */
  readonly place?: string;
  readonly user?: object;
  readonly env?: object;
  readonly userScope?: false;
  readonly expected: boolean;
}

/** The frontmatter lines of an agent that runs in another program. */
const OUTSIDE = ["runner:", "  type: external-cli", "  command: helper"];

for (const { words, requested, runner, place, user, env, userScope, expected } of [
  { words: "claude-code of pi-subagents", requested: "claude-code", expected: true },
  { words: "codex-exec-writer of pi-subagents", requested: "codex-exec-writer", expected: true },
  { words: "scout of pi-subagents", requested: "scout", expected: false },
  { words: "a file without a runner", requested: AGENT, expected: false },
  {
    words: "a file with an external-cli runner",
    requested: AGENT,
    runner: OUTSIDE,
    expected: true,
  },
  {
    words: "a file with an external-job runner on one line",
    requested: AGENT,
    runner: ['runner: {"type": "external-job", "provider": "ci"}'],
    expected: true,
  },
  {
    words: "a file with the runner of pi",
    requested: AGENT,
    runner: ["runner:", "  type: pi"],
    expected: false,
  },
  {
    words: "a file in the user's agentScanDirs",
    requested: "own",
    runner: ["name: own", ...OUTSIDE],
    place: "elsewhere/mine.md",
    user: { agentScanDirs: ["<root>/elsewhere"] },
    expected: true,
  },
  {
    words: "a file in PI_SUBAGENT_EXTRA_AGENT_DIRS",
    requested: "own",
    runner: ["name: own", ...OUTSIDE],
    place: "elsewhere/mine.md",
    env: { PI_SUBAGENT_EXTRA_AGENT_DIRS: ` <root>/elsewhere ${path.delimiter}` },
    expected: true,
  },
  {
    words: "a file of the user in a start for the project only",
    requested: "own",
    runner: ["name: own", ...OUTSIDE],
    place: "elsewhere/mine.md",
    user: { agentScanDirs: ["<root>/elsewhere"] },
    userScope: false,
    expected: false,
  },
  {
    words: "an alias of a file with an external-cli runner",
    requested: "asker",
    runner: [...OUTSIDE, "aliases:", "  - helper", "  - asker"],
    expected: true,
  },
  {
    words: "the only alias of a file with an external-cli runner",
    requested: "asker",
    runner: [...OUTSIDE, "alias: asker"],
    expected: true,
  },
  {
    words: "an alias of a file without a runner",
    requested: "asker",
    runner: ["aliases: helper, asker"],
    expected: false,
  },
  {
    words: "the user's own file with the name of an agent of pi-subagents",
    requested: "claude-code",
    runner: ["name: claude-code"],
    expected: false,
  },
] as readonly OutsideCase[]) {
  test(`D-CPL-08: ${words} ${expected ? "runs" : "does not run"} in another program`, async (t) => {
    // arrange
    const { root, cwd } = await createHermeticEnvironment(t, "agent-file-");
    const text = agentText(`name: ${AGENT}`, "description: Mine", ...(runner ?? []));
    await writeAgentFiles(root, { files: { [place ?? `${PROJECT_AGENTS}/mine.md`]: text } });
    const inRoot = (value: object = {}): unknown =>
      JSON.parse(JSON.stringify(value).replaceAll("<root>", root));

    // act
    const runsOutside = runsOutsidePi(
      requested,
      { projectRoot: cwd, userScope, settings: { user: { subagents: inRoot(user) } } },
      inRoot(env) as NodeJS.ProcessEnv,
    );

    // assert
    assert.strictEqual(runsOutside, expected);
  });
}

for (const [runner, expected] of [
  ["", true],
  ['runner: {"type":"pi"}', true],
  ['runner: {"type":"external-cli","command":"run"}', false],
  ["runner:\n  type: external-job\n  provider: jobs", false],
  ["runner: unknown", false],
] as const) {
  test(`checks the resolved agent file for binding support with ${runner || "the default runner"}`, async (t) => {
    // arrange
    const { cwd, root } = await createHermeticEnvironment(t, "agent-runner-");
    await writeAgentFiles(root, {
      files: {
        [`${PROJECT_AGENTS}/mine.md`]: agentText(`name: ${AGENT}`, "description: Selected", runner),
      },
    });
    const sources = { projectRoot: cwd, settings: { user: undefined } };

    // act
    const results = [AGENT, "unknown"].map((name) => usesPiRunner(name, sources));

    // assert
    assert.deepStrictEqual(results, [expected, false]);
  });
}
