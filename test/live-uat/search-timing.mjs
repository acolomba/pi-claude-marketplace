// test/live-uat/search-timing.mjs
//
// Standalone operator-run timing driver: an engineer invokes it from the
// command line and no module ever imports it.
// fallow-ignore-file unused-file -- standalone operator-run UAT driver: an engineer invokes it from the command line and no module ever imports it, so being unreachable from the import graph is its intended shape, not a defect.
//
// SPD-02: times `/claude:plugin search` on a catalog of 5,000 plugins and
// prints the median, the fastest, and the slowest of 20 runs of each query,
// with the budget each one must meet. Times depend on the machine, so no
// check of `npm run check` runs this script; its printed table, recorded with
// the machine and the Node version, is the proof.
//
// The catalog: one path-source marketplace in the user scope, built under the
// sandbox from an embedded word list with a fixed seed, so every run builds
// the same catalog. Each plugin is a real directory with a `plugin.json` and
// one skill. The words `quartz relay` sit in the descriptions of exactly 5
// plugins, and ten plugins are installed, one of them a `quartz relay` one.
//
// One timed run starts just before the call of the registered `/claude:plugin`
// handler and ends when the search's notification arrives, in this one Node
// process. The states:
//   later    -- the index is in memory: after one warm-up search, 20 runs of
//               each query in turn.
//   first    -- the first search in a session: 20 child processes, each of
//               which loads the extension (not timed) and times one search
//               with the index file that the parent's searches left on disk.
//   changed  -- the first search after the catalog changes: before each of 20
//               runs, the catalog's `marketplace.json` switches to the other
//               of two variants of different sizes.
//
// Honesty contract: a refused precondition or a failed command exits non-zero
// with its reason, and a number is printed only when it was measured. The exit
// code is 1 when any budgeted row is missed.
//
// Containment: the script writes only under `<repo>/tmp/pi-uat/search-timing/`.
// Before it creates a file or loads the extension, it refuses to run unless
// PI_CODING_AGENT_DIR is an absolute path that resolves to
// `<repo>/tmp/pi-uat/search-timing/agent`, an existing empty directory, and
// `<repo>/tmp/pi-uat/search-timing/work` does not exist. A first-search child
// refuses unless the parent's work directory exists. Each process then sets
// PI_CODING_AGENT_DIR to that resolved path, points HOME into the work
// directory, and moves into the project directory.
//
// Run from the repository root:
//   rm -rf tmp/pi-uat/search-timing && mkdir -p tmp/pi-uat/search-timing/agent && PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent node test/live-uat/search-timing.mjs

import { execFileSync, spawn } from "node:child_process";
import { existsSync, lstatSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCRIPT = fileURLToPath(import.meta.url);
const REPO = path.resolve(path.dirname(SCRIPT), "../..");
const SANDBOX = path.join(REPO, "tmp", "pi-uat", "search-timing");
const AGENT = path.join(SANDBOX, "agent");
const WORK = path.join(SANDBOX, "work");
const HOME_DIR = path.join(WORK, "home");
const CATALOG = path.join(WORK, "catalog");
const PROJECT = path.join(WORK, "project");
const ENTRY = path.join(REPO, "extensions", "pi-claude-marketplace", "index.ts");

const RUN_LINE =
  "rm -rf tmp/pi-uat/search-timing && mkdir -p tmp/pi-uat/search-timing/agent && " +
  "PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent node test/live-uat/search-timing.mjs";
const CHILD_FLAG = "--first-search-child";

const MARKETPLACE = "timing-catalog";
const PLUGIN_COUNT = 5000;
const RUNS = 20;
const SEED = 0x5eed2026;
const MARKED_AT = [17, 1033, 2049, 3071, 4093];
const INSTALLED_AT = [17, 5, 404, 777, 1500, 2222, 2900, 3333, 4000, 4999];
const VARIANT_AT = 2500;

const NARROW = "quartz relay";
const NO_MATCH = "zzqxj";
const BROAD = "e";

// None of these words holds `quartz`, `relay`, or `zzqxj`.
const WORDS = `
  amber anchor arch atlas audit badge banner beacon binder bloom border bridge
  buffer bundle cabin canvas carbon cargo cedar chart cipher circuit clamp
  cobalt comet compass copper cradle crest crown cursor dagger delta depot
  docket domain draft drift echo ember engine ensign falcon fathom fennel
  ferry fiber filter flint forge fossil frame galley garnet gauge glacier
  glyph granite graph gravel harbor harvest helix heron hinge horizon index
  indigo ingot island ivory jacket jasper journal juniper kernel kettle
  ladder lagoon lantern ledger lemon lever linen locket lumen magnet mantle
  maple marble meadow mentor meteor mirror mosaic nectar needle nickel nimbus
  notch oasis ocean olive onyx orbit orchid packet paddle pebble pepper
  pilot pixel planet plinth pocket portal prism pulse quill quiver radar
  raven reef ribbon ridge rocket rudder saddle saffron sapphire scroll sector
  sentry shadow signal silver socket spark spindle spiral summit tablet
  talon tandem temple thicket thimble timber token tracer trellis tundra
  turbine umber vector velvet vertex violet vista walnut willow window yarrow
  zenith zephyr
`
  .trim()
  .split(/\s+/u);

// Later and changed searches: 150 ms narrow and no match, 300 ms broad and
// narrow with --available, 500 ms the first search in a session, 1,500 ms the
// first after a catalog change. Broad with --available has no budget.
const LATER_QUERIES = [
  { query: NARROW, budget: 150, matched: 5 },
  { query: NO_MATCH, budget: 150, matched: 0 },
  { query: BROAD, budget: 300 },
  { query: `${NARROW} --available`, budget: 300, matched: 4 },
  { query: `${BROAD} --available` },
];

function refuse(reason) {
  process.stderr.write(`[search-timing] REFUSED: ${reason}\n`);
  process.stderr.write(`[search-timing] Run from the repository root: ${RUN_LINE}\n`);
  process.exit(1);
}

function fail(reason) {
  process.stderr.write(`[search-timing] FAILED: ${reason}\n`);
  process.exit(1);
}

function isDirectory(target) {
  return existsSync(target) && lstatSync(target).isDirectory();
}

/** SPD-02 containment: runs before any file is created or the extension is loaded. */
function checkSandbox(child) {
  const raw = process.env.PI_CODING_AGENT_DIR;
  if (raw === undefined || raw.trim() === "") {
    refuse("PI_CODING_AGENT_DIR is unset.");
  }

  if (!path.isAbsolute(raw)) {
    refuse(`PI_CODING_AGENT_DIR (${raw}) is not an absolute path.`);
  }

  const resolved = path.resolve(raw);
  if (resolved !== AGENT) {
    refuse(`PI_CODING_AGENT_DIR (${raw} -> ${resolved}) is not ${AGENT}.`);
  }

  if (!isDirectory(AGENT)) {
    refuse(`PI_CODING_AGENT_DIR (${AGENT}) is not an existing directory.`);
  }

  if (child) {
    if (!isDirectory(WORK) || !isDirectory(HOME_DIR) || !isDirectory(PROJECT)) {
      refuse(`the first-search child needs the parent's work directory ${WORK}.`);
    }

    return;
  }

  if (readdirSync(AGENT).length > 0) {
    refuse(`PI_CODING_AGENT_DIR (${AGENT}) is not empty.`);
  }

  if (existsSync(WORK)) {
    refuse(`the work directory ${WORK} exists; remove the sandbox first.`);
  }
}

/** A small deterministic generator (mulberry32), so every run builds one catalog. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catalogPlugins() {
  const random = seededRandom(SEED);
  const word = () => WORDS[Math.floor(random() * WORDS.length)];
  const taken = new Set();
  const plugins = [];
  for (let i = 0; i < PLUGIN_COUNT; i += 1) {
    let name = `${word()}-${word()}`;
    while (taken.has(name)) {
      name = `${name}-${word()}`;
    }

    taken.add(name);
    const length = 6 + Math.floor(random() * 7);
    const words = Array.from({ length }, word);
    if (MARKED_AT.includes(i)) {
      words.splice(2, 0, "quartz", "relay");
    }

    const description = `${words.join(" ")}.`;
    plugins.push({ name, description: description[0].toUpperCase() + description.slice(1) });
  }

  return plugins;
}

function manifestText(plugins, variant) {
  const entries = plugins.map((plugin, i) => ({
    name: plugin.name,
    description:
      variant && i === VARIANT_AT ? `${plugin.description} Revised.` : plugin.description,
    source: `./plugins/${plugin.name}`,
  }));
  return `${JSON.stringify(
    {
      name: MARKETPLACE,
      owner: { name: "search-timing" },
      description: "Generated catalog for the search timing run.",
      plugins: entries,
    },
    null,
    2,
  )}\n`;
}

async function writeCatalog(plugins) {
  await mkdir(path.join(CATALOG, ".claude-plugin"), { recursive: true });
  for (const plugin of plugins) {
    const root = path.join(CATALOG, "plugins", plugin.name);
    const skill = path.join(root, "skills", `${plugin.name}-skill`);
    await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
    await mkdir(skill, { recursive: true });
    await writeFile(
      path.join(root, ".claude-plugin", "plugin.json"),
      `${JSON.stringify({ name: plugin.name, version: "1.0.0", description: plugin.description })}\n`,
    );
    await writeFile(
      path.join(skill, "SKILL.md"),
      `---\nname: ${plugin.name}-skill\ndescription: Skill of ${plugin.name}.\n---\n\nBody.\n`,
    );
  }

  await writeManifestVariant(plugins, false);
}

async function writeManifestVariant(plugins, variant) {
  await writeFile(
    path.join(CATALOG, ".claude-plugin", "marketplace.json"),
    manifestText(plugins, variant),
  );
}

/** A minimal Pi host: the members the factory reads, and a `ctx` that records each notification. */
async function startHost() {
  const { default: extension } = await import(pathToFileURL(ENTRY).href);
  const commands = new Map();
  await extension({
    registerCommand: (name, spec) => commands.set(name, spec),
    registerTool: () => {},
    on: () => {},
    events: { on: () => () => {} },
    getAllTools: () => [],
    getCommands: () => [],
  });
  const plugin = commands.get("claude:plugin");
  if (plugin === undefined) {
    fail("the extension registered no claude:plugin command.");
  }

  let received = [];
  const ctx = {
    cwd: PROJECT,
    mode: "tui",
    hasUI: true,
    isProjectTrusted: () => true,
    sessionManager: { getSessionId: () => "search-timing" },
    ui: {
      notify: (message, severity) =>
        received.push({ text: String(message), severity, at: performance.now() }),
      addAutocompleteProvider: () => {},
    },
  };

  return async (argline) => {
    received = [];
    const started = performance.now();
    await plugin.handler(argline, ctx);
    return { started, notes: received };
  };
}

async function runSetup(command, argline) {
  const { notes } = await command(argline);
  const text = notes.map((note) => note.text).join("\n");
  if (notes.length === 0 || notes.some((note) => note.severity === "error")) {
    fail(`setup command \`${argline}\` reported an error:\n${text}`);
  }
}

/** One timed search: the milliseconds from the handler's call to the search's notification. */
async function timedSearch(command, query, expectedMatches) {
  const { started, notes } = await command(`search ${query}`);
  const note = notes.find((candidate) => candidate.text.includes("Plugin search"));
  if (note === undefined || note.severity === "error") {
    fail(
      `\`search ${query}\` gave no search notification:\n${notes.map((n) => n.text).join("\n")}`,
    );
  }

  if (expectedMatches !== undefined) {
    const matched = /(\d+) matched/u.exec(note.text)?.[1] ?? "0";
    if (Number(matched) !== expectedMatches) {
      fail(`\`search ${query}\` matched ${matched}, not ${expectedMatches}:\n${note.text}`);
    }
  }

  return note.at - started;
}

function firstSearchChild() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SCRIPT, CHILD_FLAG], {
      cwd: PROJECT,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      const ms = Number(JSON.parse(out.trim().split("\n").at(-1) ?? "null")?.ms);
      if (code !== 0 || !Number.isFinite(ms)) {
        reject(new Error(`first-search child exited ${code}:\n${err}${out}`));
        return;
      }

      resolve(ms);
    });
  });
}

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[Math.floor(mid)];
  return { median, min: sorted[0], max: sorted.at(-1) };
}

function machineLines() {
  const cpus = os.cpus();
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO, encoding: "utf8" }).trim();
  return [
    `commit: ${commit}`,
    `cpu: ${cpus[0]?.model ?? "unknown"} x ${cpus.length}`,
    `memory: ${(os.totalmem() / 1024 ** 3).toFixed(1)} GiB`,
    `os: ${os.platform()} ${os.release()}`,
    `node: ${process.version}`,
  ];
}

function printTable(rows) {
  const ms = (value) => value.toFixed(1);
  const lines = [
    "| State | Query | Runs | Median ms | Min ms | Max ms | Budget ms | Result |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const row of rows) {
    const { median, min, max } = stats(row.samples);
    let result = "no budget";
    if (row.budget !== undefined) {
      result = median <= row.budget ? "met" : "missed";
    }

    row.result = result;
    lines.push(
      `| ${row.state} | \`search ${row.query}\` | ${row.samples.length} | ${ms(median)} | ` +
        `${ms(min)} | ${ms(max)} | ${row.budget ?? "-"} | ${result} |`,
    );
  }

  process.stdout.write(`${lines.join("\n")}\n`);
}

/** Runs after `checkSandbox`, before the extension loads, in the parent and in each child. */
function enterSandbox() {
  process.env.PI_CODING_AGENT_DIR = AGENT;
  process.env.HOME = HOME_DIR;
  process.chdir(PROJECT);
}

async function childMain() {
  checkSandbox(true);
  enterSandbox();
  const command = await startHost();
  const ms = await timedSearch(command, NARROW, 5);
  process.stdout.write(`${JSON.stringify({ ms })}\n`);
}

async function parentMain() {
  checkSandbox(false);
  const machine = machineLines();
  await mkdir(HOME_DIR, { recursive: true });
  await mkdir(PROJECT, { recursive: true });
  enterSandbox();

  const plugins = catalogPlugins();
  process.stdout.write(`[search-timing] writing ${PLUGIN_COUNT} plugins under ${CATALOG}\n`);
  await writeCatalog(plugins);

  const command = await startHost();
  await runSetup(command, `marketplace add ${CATALOG} --scope user`);
  for (const i of INSTALLED_AT) {
    await runSetup(command, `install ${plugins[i].name}@${MARKETPLACE} --scope user`);
  }

  process.stdout.write("[search-timing] setup done; timing later searches\n");
  await timedSearch(command, NARROW, 5);
  const later = LATER_QUERIES.map((entry) => ({ state: "later", ...entry, samples: [] }));
  for (let run = 0; run < RUNS; run += 1) {
    for (const row of later) {
      row.samples.push(await timedSearch(command, row.query, row.matched));
    }
  }

  process.stdout.write("[search-timing] timing the first search in 20 new processes\n");
  const first = { state: "first", query: NARROW, budget: 500, samples: [] };
  for (let run = 0; run < RUNS; run += 1) {
    first.samples.push(await firstSearchChild());
  }

  process.stdout.write("[search-timing] timing the first search after a catalog change\n");
  const changed = { state: "changed", query: NARROW, budget: 1500, samples: [] };
  for (let run = 0; run < RUNS; run += 1) {
    await writeManifestVariant(plugins, run % 2 === 0);
    changed.samples.push(await timedSearch(command, NARROW, 5));
  }

  process.stdout.write(`\n${machine.join("\n")}\n\n`);
  const rows = [...later, first, changed];
  printTable(rows);
  if (rows.some((row) => row.result === "missed")) {
    fail("a budgeted row was missed.");
  }
}

await (process.argv.includes(CHILD_FLAG) ? childMain() : parentMain()).catch((err) =>
  fail(err instanceof Error ? (err.stack ?? err.message) : String(err)),
);
