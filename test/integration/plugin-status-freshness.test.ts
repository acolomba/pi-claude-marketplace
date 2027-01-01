// test/integration/plugin-status-freshness.test.ts
//
// Multi-process cases (ITSCOPE-01), one for each command that can change a
// plugin's row (SCACHE-03), and two for a change that no command makes: a hand
// edit of a catalog (SCACHE-04) and a change of a plugin in a local folder
// (D-PS-15). Each case loads the extension twice, and each load has its own
// status cache in memory, as two Pi processes have. Unlike two processes, the
// loads share one catalog memory (`domain/manifest.ts`), so no case here sees
// what that memory alone gets wrong in another process;
// `test/domain/manifest-cache.test.ts` covers it. Both loads list the plugins,
// the change happens, and then both list them again. A command runs in the
// first one. A scenario runs its commands in one Pi, so it cannot see what
// another Pi that listed the plugins before shows.
// `features/plugin/status-freshness.feature` covers the one Pi.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import claudeMarketplaceExtension from "../../extensions/pi-claude-marketplace/index.ts";
import { gitTestCheckout, initGitTestCheckout } from "../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../platform/mock-pi.ts";
import { useAllowlistedProcessEnvironment } from "../platform/process-environment.ts";

import type { NotifyRecord } from "../platform/mock-pi.ts";
import type { TestContext } from "node:test";

/** One loaded extension, which stands for one Pi process. */
interface PiProcess {
  /** Runs `/claude:plugin <args>` and returns what it printed. */
  readonly run: (args: string) => Promise<string>;
  /** Raises a Pi event; the list keeps what the extension prints later. */
  readonly raise: (
    event: "input" | "resources_discover",
    payload: object,
  ) => Promise<readonly NotifyRecord[]>;
}

interface World {
  readonly agentDir: string;
  readonly cwd: string;
  readonly home: string;
  readonly pi: PiProcess;
  /** Commits `files` to the GitHub repository `acme/<repository>`. */
  readonly publish: (repository: string, files: Readonly<Record<string, object>>) => Promise<void>;
}

interface FreshnessCase {
  readonly title: string;
  /** The commands that run before both processes list the plugins. */
  readonly given: readonly string[];
  /** What changes after that, before the command, and what no row shows yet. */
  readonly prepare?: (world: World) => Promise<unknown>;
  readonly act: (world: World) => Promise<unknown>;
  /** The rows of both processes, by marketplace header and plugin. */
  readonly before: Readonly<Record<string, string>>;
  readonly after: Readonly<Record<string, string>>;
}

const PLAIN = "plugins/plain/.claude-plugin/plugin.json";
const APP = "plugins/app/.claude-plugin/plugin.json";
const HELPER = "plugins/helper/.claude-plugin/plugin.json";
const TOOL = ".claude-plugin/plugin.json";

const MARKET_PLUGINS = [
  { name: "tool", source: { source: "github", repo: "acme/tool" } },
  { name: "extra", source: { source: "github", repo: "acme/extra" } },
  { name: "app", source: "./plugins/app" },
  { name: "plain", source: "./plugins/plain" },
];

const BOTH = ["marketplace add acme/market", "marketplace add acme/depot"];

function catalog(plugins: readonly object[]): Readonly<Record<string, object>> {
  return {
    ".claude-plugin/marketplace.json": {
      name: "market",
      owner: { name: "fixtures" },
      allowCrossMarketplaceDependenciesOn: ["depot"],
      plugins,
    },
  };
}

async function loadPi(cwd: string): Promise<PiProcess> {
  const { pi, commands, events } = makeMockPi([]);
  await claudeMarketplaceExtension(pi);
  const command = commands.get("claude:plugin");
  assert.ok(command !== undefined);
  return {
    async run(args) {
      const { ctx, notifications } = makeCtx(cwd);
      await command.handler(args, ctx);
      return notifications.map((notification) => notification.message).join("\n");
    },
    async raise(event, payload) {
      const { ctx, notifications } = makeCtx(cwd);
      for (const handler of events.get(event) ?? []) {
        await handler(payload, { ...ctx, isIdle: () => true });
      }

      return notifications;
    },
  };
}

async function createWorld(t: TestContext): Promise<World> {
  const { agentDir, cwd, home, root } = await createHermeticEnvironment(t, "status-freshness-");
  const host = path.join(root, "github");
  useAllowlistedProcessEnvironment(t, ["PATH", "HOME", "PI_CODING_AGENT_DIR", "TMPDIR"], {
    CLAUDE_CODE_PLUGIN_PREFER_HTTPS: "1",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.file://${host}/.insteadOf`,
    GIT_CONFIG_VALUE_0: "https://github.com/",
    PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS: "0",
  });
  const started = new Set<string>();
  const publish: World["publish"] = async (repository, files) => {
    const checkout = path.join(host, "acme", `${repository}.git`);
    if (!started.has(repository)) {
      await mkdir(checkout, { recursive: true });
      await initGitTestCheckout(checkout);
      started.add(repository);
    }

    for (const [file, contents] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(checkout, file)), { recursive: true });
      await writeFile(path.join(checkout, file), JSON.stringify(contents));
    }

    await gitTestCheckout(checkout).commitAll("change");
  };

  await publish("tool", { [TOOL]: { name: "tool", version: "1.0.0" } });
  await publish("extra", { [TOOL]: { name: "extra", version: "1.0.0" } });
  await publish("depot", {
    ".claude-plugin/marketplace.json": {
      name: "depot",
      owner: { name: "fixtures" },
      plugins: [{ name: "helper", source: "./plugins/helper" }],
    },
    [HELPER]: { name: "helper", version: "1.0.0" },
  });
  await publish("market", {
    ...catalog(MARKET_PLUGINS),
    [APP]: { name: "app", version: "1.0.0", dependencies: ["helper@depot"] },
    [PLAIN]: { name: "plain", version: "1.0.0" },
  });
  return { agentDir, cwd, home, pi: await loadPi(cwd), publish };
}

/** The row of each key `<plugin>@<marketplace>` in the printed list. */
function rowsOf(printed: string, keys: readonly string[]): Record<string, string> {
  const rows = new Map<string, string>();
  let marketplace = "";
  for (const line of printed.split("\n")) {
    const header = /^\S (?<name>\S+) \[/u.exec(line)?.groups?.name;
    const plugin = /^ {2}\S (?<name>\S+) /u.exec(line)?.groups?.name;
    if (header !== undefined) {
      marketplace = header;
    } else if (plugin !== undefined) {
      rows.set(`${plugin}@${marketplace}`, line.trim());
    }
  }

  return Object.fromEntries(keys.map((key) => [key, rows.get(key) ?? "no row"]));
}

async function declarePlain({ agentDir }: World): Promise<void> {
  const file = path.join(agentDir, "claude-plugins.json");
  const config = JSON.parse(await readFile(file, "utf8")) as { readonly plugins?: object };
  await writeFile(
    file,
    JSON.stringify({ ...config, plugins: { ...config.plugins, "plain@market": {} } }),
  );
}

/** Publishes `plain` 2.0.0 and refreshes the marketplace, so the installed 1.0.0 is old. */
async function moveCatalogPastPlain({ pi, publish }: World): Promise<void> {
  await publish("market", { [PLAIN]: { name: "plain", version: "2.0.0" } });
  await pi.run("marketplace update market");
}

async function runBackgroundUpdate({ pi }: World): Promise<void> {
  const printed = await pi.raise("input", { type: "input", text: "hi", source: "interactive" });
  const deadline = Date.now() + 10_000;
  while (printed.length === 0 && Date.now() < deadline) {
    await delay(25);
  }

  // AUP-03: the pass prints its one notice when it ends.
  assert.strictEqual(printed.length, 1);
}

const CASES: readonly FreshnessCase[] = [
  {
    title: "install",
    given: BOTH,
    act: ({ pi }) => pi.run("install tool@market"),
    before: { "tool@market": "◌ tool (remote)" },
    after: { "tool@market": "● tool v1.0.0 (installed)" },
  },
  {
    title: "install, which also installs a dependency from another marketplace",
    given: BOTH,
    act: ({ pi }) => pi.run("install app@market"),
    before: {
      "app@market": "○ app v1.0.0 (available)",
      "helper@depot": "○ helper v1.0.0 (available)",
    },
    after: {
      "app@market": "● app v1.0.0 (installed)",
      "helper@depot": "● helper v1.0.0 (installed)",
    },
  },
  {
    title: "uninstall, which removes the plugin's clone",
    given: [...BOTH, "install tool@market"],
    act: ({ pi }) => pi.run("uninstall tool@market"),
    before: { "tool@market": "● tool v1.0.0 (installed)" },
    after: { "tool@market": "◌ tool (remote)" },
  },
  {
    title: "uninstall, which also removes the fetched clone of another plugin",
    given: [...BOTH, "install plain@market", "fetch extra@market"],
    act: ({ pi }) => pi.run("uninstall plain@market"),
    before: {
      "plain@market": "● plain v1.0.0 (installed)",
      "extra@market": "○ extra v1.0.0 (available)",
    },
    after: {
      "plain@market": "○ plain v1.0.0 (available)",
      "extra@market": "◌ extra (remote)",
    },
  },
  {
    title: "prune, which removes an unused dependency",
    given: [...BOTH, "install app@market", "uninstall app@market"],
    act: ({ pi }) => pi.run("prune"),
    before: { "helper@depot": "● helper v1.0.0 (installed)" },
    after: { "helper@depot": "○ helper v1.0.0 (available)" },
  },
  {
    title: "update",
    given: [...BOTH, "install tool@market"],
    prepare: ({ publish }) => publish("tool", { [TOOL]: { name: "tool", version: "1.1.0" } }),
    act: ({ pi }) => pi.run("update tool@market"),
    before: { "tool@market": "● tool v1.0.0 (installed)" },
    after: { "tool@market": "● tool v1.1.0 (installed)" },
  },
  {
    title: "update, which refreshes the catalog of the plugin's marketplace",
    given: [...BOTH, "install tool@market"],
    prepare: ({ publish }) =>
      publish("market", {
        ...catalog([...MARKET_PLUGINS, { name: "added", source: "./plugins/added" }]),
        "plugins/added/.claude-plugin/plugin.json": { name: "added", version: "1.0.0" },
        [PLAIN]: { name: "plain", version: "2.0.0" },
      }),
    act: ({ pi }) => pi.run("update tool@market"),
    before: { "added@market": "no row", "plain@market": "○ plain v1.0.0 (available)" },
    after: {
      "added@market": "○ added v1.0.0 (available)",
      "plain@market": "○ plain v2.0.0 (available)",
    },
  },
  {
    title: "update, which installs a dependency from another marketplace",
    given: [...BOTH, "install plain@market"],
    prepare: ({ publish }) =>
      publish("market", {
        [PLAIN]: { name: "plain", version: "1.1.0", dependencies: ["helper@depot"] },
      }),
    act: ({ pi }) => pi.run("update plain@market"),
    before: {
      "plain@market": "● plain v1.0.0 (installed)",
      "helper@depot": "○ helper v1.0.0 (available)",
    },
    after: {
      "plain@market": "● plain v1.1.0 (installed)",
      "helper@depot": "● helper v1.0.0 (installed)",
    },
  },
  {
    title: "update, which moves a dependency of another marketplace",
    given: [...BOTH, "install app@market"],
    prepare: async ({ pi, publish }) => {
      await publish("depot", { [HELPER]: { name: "helper", version: "2.0.0" } });
      await publish("market", {
        [APP]: { name: "app", version: "1.1.0", dependencies: ["helper@depot@^2.0.0"] },
      });
      await pi.run("marketplace update depot");
    },
    act: ({ pi }) => pi.run("update app@market"),
    before: {
      "app@market": "● app v1.0.0 (installed)",
      "helper@depot": "● helper v1.0.0 (installed)",
    },
    after: {
      "app@market": "● app v1.1.0 (installed)",
      "helper@depot": "● helper v2.0.0 (installed)",
    },
  },
  {
    title: "reinstall",
    given: [...BOTH, "install plain@market"],
    prepare: moveCatalogPastPlain,
    act: ({ pi }) => pi.run("reinstall plain@market"),
    before: { "plain@market": "● plain v1.0.0 (installed)" },
    after: { "plain@market": "● plain v2.0.0 (installed)" },
  },
  {
    title: "disable",
    given: [...BOTH, "install tool@market"],
    act: ({ pi }) => pi.run("disable tool@market"),
    before: { "tool@market": "● tool v1.0.0 (installed)" },
    after: { "tool@market": "◍ tool v1.0.0 (disabled)" },
  },
  {
    title: "enable",
    given: [...BOTH, "install tool@market", "disable tool@market"],
    act: ({ pi }) => pi.run("enable tool@market"),
    before: { "tool@market": "◍ tool v1.0.0 (disabled)" },
    after: { "tool@market": "● tool v1.0.0 (installed)" },
  },
  {
    title: "fetch",
    given: BOTH,
    act: ({ pi }) => pi.run("fetch extra@market"),
    before: { "extra@market": "◌ extra (remote)" },
    after: { "extra@market": "○ extra v1.0.0 (available)" },
  },
  {
    title: "import",
    given: BOTH,
    prepare: async ({ home }) => {
      await mkdir(path.join(home, ".claude"), { recursive: true });
      await writeFile(
        path.join(home, ".claude", "settings.json"),
        JSON.stringify({
          extraKnownMarketplaces: { market: { source: { source: "github", repo: "acme/market" } } },
          enabledPlugins: { "tool@market": true },
        }),
      );
    },
    act: ({ pi }) => pi.run("import --scope user"),
    before: { "tool@market": "◌ tool (remote)" },
    after: { "tool@market": "● tool v1.0.0 (installed)" },
  },
  {
    title: "apply, which installs a declared plugin",
    given: BOTH,
    prepare: declarePlain,
    act: ({ pi }) => pi.run("apply"),
    before: { "plain@market": "○ plain v1.0.0 (available)" },
    after: { "plain@market": "● plain v1.0.0 (installed)" },
  },
  {
    title: "apply, which moves an installed plugin to its catalog",
    given: [...BOTH, "install plain@market"],
    prepare: moveCatalogPastPlain,
    act: ({ pi }) => pi.run("apply"),
    before: { "plain@market": "● plain v1.0.0 (installed)" },
    after: { "plain@market": "● plain v2.0.0 (installed)" },
  },
  {
    title: "a load with autoapply",
    given: [...BOTH, "install plain@market", "autoapply on --scope user"],
    prepare: moveCatalogPastPlain,
    act: ({ cwd, pi }) =>
      pi.raise("resources_discover", { type: "resources_discover", cwd, reason: "reload" }),
    before: { "plain@market": "● plain v1.0.0 (installed)" },
    after: { "plain@market": "● plain v2.0.0 (installed)" },
  },
  {
    title: "reset",
    given: [...BOTH, "install tool@market", "fetch extra@market"],
    prepare: ({ publish }) => publish("market", { [PLAIN]: { name: "plain", version: "2.0.0" } }),
    act: ({ pi }) => pi.run("reset"),
    before: {
      "plain@market": "○ plain v1.0.0 (available)",
      "extra@market": "○ extra v1.0.0 (available)",
    },
    after: {
      "plain@market": "○ plain v2.0.0 (available)",
      "extra@market": "◌ extra (remote)",
    },
  },
  {
    title: "the background autoupdate",
    given: [...BOTH, "install tool@market", "marketplace autoupdate market"],
    prepare: async ({ publish }) => {
      await publish("tool", { [TOOL]: { name: "tool", version: "1.1.0" } });
      await publish("market", { [PLAIN]: { name: "plain", version: "2.0.0" } });
    },
    act: runBackgroundUpdate,
    before: {
      "tool@market": "● tool v1.0.0 (installed)",
      "plain@market": "○ plain v1.0.0 (available)",
    },
    after: {
      "tool@market": "● tool v1.1.0 (installed)",
      "plain@market": "○ plain v2.0.0 (available)",
    },
  },
  {
    title: "marketplace add, which installs a missing dependency",
    given: ["marketplace add acme/market", "install plain@market"],
    prepare: async ({ pi, publish }) => {
      await publish("market", {
        [PLAIN]: { name: "plain", version: "1.0.0", dependencies: ["helper@depot"] },
      });
      await pi.run("marketplace update market");
    },
    act: ({ pi }) => pi.run("marketplace add acme/depot"),
    before: { "helper@depot": "no row" },
    after: { "helper@depot": "● helper v1.0.0 (installed)" },
  },
  {
    title: "marketplace add, of a marketplace that was removed",
    given: BOTH,
    prepare: async ({ pi, publish }) => {
      await pi.run("marketplace remove market");
      await publish("market", { [PLAIN]: { name: "plain", version: "2.0.0" } });
    },
    act: ({ pi }) => pi.run("marketplace add acme/market"),
    before: { "plain@market": "○ plain v1.0.0 (available)" },
    after: { "plain@market": "○ plain v2.0.0 (available)" },
  },
  {
    title: "marketplace remove",
    given: BOTH,
    act: ({ pi }) => pi.run("marketplace remove market"),
    before: { "plain@market": "○ plain v1.0.0 (available)" },
    after: { "plain@market": "no row" },
  },
  {
    title: "marketplace update, when only a plugin's own files changed",
    given: BOTH,
    prepare: ({ publish }) => publish("market", { [PLAIN]: { name: "plain", version: "2.0.0" } }),
    act: ({ pi }) => pi.run("marketplace update market"),
    before: { "plain@market": "○ plain v1.0.0 (available)" },
    after: { "plain@market": "○ plain v2.0.0 (available)" },
  },
  {
    title: "marketplace autoupdate, which changes no row",
    given: BOTH,
    act: ({ pi }) => pi.run("marketplace autoupdate market"),
    before: { "plain@market": "○ plain v1.0.0 (available)" },
    after: { "plain@market": "○ plain v1.0.0 (available)" },
  },
];

for (const { title, given, prepare, act, before, after } of CASES) {
  test(`both Pi processes list the new rows after ${title} (SCACHE-03)`, async (t) => {
    // arrange
    const world = await createWorld(t);
    for (const command of given) {
      await world.pi.run(command);
    }

    const other = await loadPi(world.cwd);
    const keys = Object.keys(before);
    assert.deepStrictEqual(rowsOf(await other.run("list"), keys), before);
    assert.deepStrictEqual(rowsOf(await world.pi.run("list"), keys), before);
    await prepare?.(world);

    // act
    await act(world);

    // assert
    assert.deepStrictEqual(rowsOf(await other.run("list"), keys), after);
    assert.deepStrictEqual(rowsOf(await world.pi.run("list"), keys), after);
  });
}

test("both Pi processes list a hand edit of a catalog at once (SCACHE-04)", async (t) => {
  // arrange
  const world = await createWorld(t);
  for (const command of BOTH) {
    await world.pi.run(command);
  }

  const other = await loadPi(world.cwd);
  const keys = ["plain@market"];
  const before = { "plain@market": "○ plain v1.0.0 (available)" };
  assert.deepStrictEqual(rowsOf(await other.run("list"), keys), before);
  assert.deepStrictEqual(rowsOf(await world.pi.run("list"), keys), before);

  // act
  await writeFile(
    path.join(
      world.agentDir,
      "pi-claude-marketplace/sources/market/.claude-plugin/marketplace.json",
    ),
    JSON.stringify({
      name: "market",
      owner: { name: "fixtures" },
      plugins: [{ name: "plain", source: "./plugins/gone" }],
    }),
  );

  // assert
  const after = { "plain@market": "⊘ plain (unavailable) {source missing}" };
  assert.deepStrictEqual(rowsOf(await other.run("list"), keys), after);
  assert.deepStrictEqual(rowsOf(await world.pi.run("list"), keys), after);
});

test("both Pi processes list a change of a plugin in a local folder at once (D-PS-15)", async (t) => {
  // arrange
  const world = await createWorld(t);
  const folder = path.join(world.cwd, "near");
  const manifest = path.join(folder, "plugins/close/.claude-plugin/plugin.json");
  await mkdir(path.join(folder, ".claude-plugin"), { recursive: true });
  await mkdir(path.dirname(manifest), { recursive: true });
  await writeFile(
    path.join(folder, ".claude-plugin/marketplace.json"),
    JSON.stringify({
      name: "near",
      owner: { name: "fixtures" },
      plugins: [{ name: "close", source: "./plugins/close" }],
    }),
  );
  await writeFile(manifest, JSON.stringify({ name: "close", version: "1.0.0" }));
  await world.pi.run(`marketplace add ${folder}`);
  const other = await loadPi(world.cwd);
  const keys = ["close@near"];
  const before = { "close@near": "○ close v1.0.0 (available)" };
  assert.deepStrictEqual(rowsOf(await other.run("list"), keys), before);
  assert.deepStrictEqual(rowsOf(await world.pi.run("list"), keys), before);

  // act
  await writeFile(manifest, JSON.stringify({ name: "close", version: "2.0.0" }));

  // assert
  const after = { "close@near": "○ close v2.0.0 (available)" };
  assert.deepStrictEqual(rowsOf(await other.run("list"), keys), after);
  assert.deepStrictEqual(rowsOf(await world.pi.run("list"), keys), after);
});
