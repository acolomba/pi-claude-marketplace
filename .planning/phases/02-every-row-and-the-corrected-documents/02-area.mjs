// The helper of phase 2 for the seed, the areas of the parity ledger, and the map (D-CPL2-09).
// It is no gate: npm run check does not run it, and it leaves the project with this folder.
// 02-METHOD.md says when to use each command.
//
//   node <this file> list <area> [<id prefix>...] [--only works|waits] [--after <id>]
//   node <this file> row <research id> ...
//   node <this file> scenario '<feature file> :: <title>' ...
//   node <this file> find [--in <part of a path>] <word> ...
//   node <this file> pages <word> ...
//   node <this file> tidy <area>
//   node <this file> check <area> [<id prefix>...] [--only works|waits]
//   node <this file> run <area>
//   node <this file> join
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const phase = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(phase, "../../..");

const RELEASE = "2.1.358";
// The last commit before the plans of the phase.
const BASE = "7b721d2";
const DOCS = "https://code.claude.com/docs/en/";
// The commit hook refuses a new file above 64 KB. A split takes work, so it starts earlier.
const MAX_BYTES = 58 * 1024;
// A longer output does not reach the reader whole.
const MAX_OUTPUT = 24_000;

const RESEARCH_FILES = [
  "FEATURES-HOOKS.md",
  "FEATURES-SKILLS-AGENTS.md",
  "FEATURES-CONTAINER.md",
  "STACK.md",
];

const ROW_FIELDS = [
  "id",
  "capability",
  "state",
  "requirement",
  "decision",
  "scenarios",
  "limits",
  "gaps",
  "why",
  "note",
  "claudeCode",
  "source",
];

const readJson = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const readPhase = (name) => JSON.parse(readFileSync(path.join(phase, name), "utf8"));
const seed = readPhase("02-ROWS.json");
const { pages } = readPhase("02-SOURCES.json");
const research = new Map(seed.rows.map((row) => [row.id, row]));

// `only` takes the rows that the seed calls shipped, or the other ones.
function seedIds(area, prefixes = [], only = undefined) {
  return Object.keys(seed.ledger)
    .filter((id) => seed.ledger[id].area === area)
    .filter((id) => prefixes.length === 0 || prefixes.some((prefix) => id.startsWith(prefix)))
    .filter(
      (id) =>
        only === undefined || seed.ledger[id].state.startsWith("shipped") === (only === "works"),
    );
}

const seedAreas = [...new Set(Object.values(seed.ledger).map(({ area }) => area))].sort();

const byId = (left, right) => (left < right ? -1 : Number(left > right));
const unique = (values) => [...new Set(values)].sort(byId);
const escaped = (text) => text.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`);
const print = (text) => process.stdout.write(`${text}\n`);

// A reader such as `head` can close the pipe early.
process.stdout.on("error", () => process.exit());

// Says whether there is nothing to report.
function report(findings) {
  if (findings.length > 0) {
    process.stderr.write(`${findings.join("\n")}\n${findings.length} finding(s)\n`);
    process.exitCode = 1;
  }

  return findings.length === 0;
}

function printParts(parts, hint) {
  let size = 0;

  for (const [index, part] of parts.entries()) {
    size += part.length;

    if (size > MAX_OUTPUT && index > 0) {
      print(`-- ${parts.length - index} of ${parts.length} are left. ${hint(index)}`);

      return;
    }

    print(`${part}\n`);
  }

  print(`-- the end: ${parts.length}`);
}

const reasonOf = ({ requirement, decision, gap }) =>
  requirement ?? decision ?? `gap ${gap.package}`;

// The state and every ID that stands behind it, as one text that two rows can be compared by.
function verdict({ state, requirement, decision, limits = [], gaps = [] }) {
  const reasons = [
    requirement,
    decision,
    ...limits.map(reasonOf),
    ...gaps.map((gap) => `gap ${gap.package}`),
  ];

  return [state, ...unique(reasons.filter((reason) => reason !== undefined))].join(" ");
}

// The research rows that give a ledger row its state, without the ones that only follow another.
const holders = (id) =>
  seed.ledger[id].from
    .map((name) => research.get(name))
    .filter((row) => (row.heldBy?.[id] ?? row.id) === row.id);

function seedVerdict(id) {
  const entry = seed.ledger[id];
  const limits =
    entry.state === "shipped-with-limit" ? holders(id).flatMap((row) => row.limits ?? []) : [];

  return verdict({ ...entry, limits });
}

// The seed guessed the reason of a limit, or it left the state open.
const isUnsettled = (id) =>
  holders(id).some(
    ({ guessed = [], needs = [] }) =>
      needs.includes("state") ||
      (guessed.includes("limits") && seed.ledger[id].state === "shipped-with-limit"),
  );

const mapFile = (area) => path.join(phase, "02-map", `${area}.json`);

function readMap(area) {
  return existsSync(mapFile(area))
    ? JSON.parse(readFileSync(mapFile(area), "utf8"))
    : { area, files: [`parity/${area}.json`], rows: {}, noRow: {} };
}

const lostProblems = (map) =>
  map.files
    .filter((file) => !existsSync(path.join(root, file)))
    .map((file) => `${file}: does not exist`);

function readRows(map) {
  return map.files.flatMap((file) =>
    existsSync(path.join(root, file)) ? readJson(file).rows.map((row) => ({ file, row })) : [],
  );
}

// ---- The scenarios -------------------------------------------------------------------------------

const HEADING =
  /^\s*(?<kind>Feature|Rule|Background|Scenario Outline|Scenario):\s*(?<title>.*?)\s*$/;

const isScenario = ({ kind }) => kind.startsWith("Scenario");

// The blocks of a feature file, each with the lines that stand before the next heading. The tags of a
// scenario stand above it, so they move to the block that they belong to.
function featureBlocks(content) {
  const lines = content.split("\n");
  const blocks = [];
  let isText = false;

  for (const [index, line] of lines.entries()) {
    isText = /^\s*("""|```)/.test(line) ? !isText : isText;
    const heading = isText ? undefined : HEADING.exec(line)?.groups;

    if (heading !== undefined) {
      const above = blocks.at(-1)?.lines ?? [];
      const start = above.findLastIndex((text) => !/^\s*(@|#|$)/.test(text)) + 1;
      blocks.push({ ...heading, start: index + 1, tags: above.splice(start), lines: [] });
    }

    blocks.at(-1)?.lines.push(line);
  }

  return blocks.map((block) => ({
    ...block,
    tags: block.tags.flatMap((line) => (/^\s*@/.test(line) ? line.trim().split(/\s+/) : [])),
  }));
}

function findScenario(citation) {
  const [file, title] = citation.split(/ :: (.*)/s);

  if (title === undefined || !existsSync(path.join(root, file))) {
    return undefined;
  }

  const blocks = featureBlocks(readFileSync(path.join(root, file), "utf8"));
  const index = blocks.findIndex((block) => isScenario(block) && block.title === title);

  if (index === -1) {
    return undefined;
  }

  const before = blocks.slice(0, index);
  const rule = before.findLast(({ kind }) => kind === "Rule");
  const around = before.filter((block) => {
    const owner = before
      .slice(0, before.indexOf(block) + 1)
      .findLast(({ kind }) => kind === "Rule");

    return !isScenario(block) && (owner === undefined || owner === rule);
  });

  return { file, block: blocks[index], around };
}

const tagsOf = (citation) => {
  const found = findScenario(citation);
  const examples = found?.block.lines.filter((line) => /^\s*@/.test(line)).join(" ") ?? "";

  return found === undefined
    ? []
    : [...found.around.flatMap(({ tags }) => tags), ...found.block.tags, ...examples.split(/\s+/)];
};

// The scenario as it stands in its file, after the head and the backgrounds of a file that is new.
function scenarioText(citation, last) {
  const found = findScenario(citation);

  if (found === undefined) {
    process.exitCode = 1;

    return `!! No scenario: ${citation}`;
  }

  const { file, block, around } = found;
  const head = around.map(({ tags, lines }) => [...tags, ...lines].join("\n").trimEnd());

  return [
    ...(file === last ? [] : [`=== ${file}`, ...head]),
    `--- line ${block.start} ${block.tags.join(" ")}`,
    block.lines.join("\n").trimEnd(),
  ].join("\n");
}

function scenario(citations) {
  const files = citations.map((citation) => citation.split(" :: ")[0]);

  printParts(
    citations.map((citation, index) => scenarioText(citation, files[index - 1])),
    (index) => `Go on with '${citations[index]}'`,
  );
}

async function find(words, part) {
  const { readScenarios } = await import(path.join(root, "scripts/parity-evidence.mjs"));
  // The name check of the gate reads a name in the same two forms.
  const forms = words.map((word) => {
    const split = word
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replaceAll(/[_-]/g, " ")
      .toLowerCase();
    const texts = split.includes(" ") ? [word, split] : [word];

    return new RegExp(String.raw`(?<!\w)(?:${texts.map(escaped).join("|")})(?!\w)`);
  });
  const hits = [...readScenarios(root)]
    .filter(([citation]) => citation.includes(part))
    .filter(([, found]) => found.some(({ text }) => forms.every((form) => form.test(text))));

  hits
    .slice(0, 60)
    .forEach(([citation, [{ runs }]]) => print(`${runs ? "" : "[never runs] "}${citation}`));
  print(`${hits.length} scenarios hold ${words.join(" and ")}`);
}

// ---- The research --------------------------------------------------------------------------------

function row(names) {
  const lines = RESEARCH_FILES.flatMap((file) =>
    readFileSync(path.join(root, ".planning/research", file), "utf8").split("\n"),
  );

  names.forEach((name) =>
    print(lines.find((line) => line.startsWith(`| ${name} |`)) ?? `!! No row: ${name}`),
  );
}

function findPages(words) {
  const places = Object.entries(pages).flatMap(([page, sections]) => [
    page,
    ...sections.map((section) => `${page}#${section}`),
  ]);

  print(
    places.filter((place) => words.every((word) => place.includes(word.toLowerCase()))).join("\n"),
  );
}

// ---- The seed ------------------------------------------------------------------------------------

function researchText(row, ids) {
  const lines = [`  ${row.id} (${row.was}): ${row.capability}`];
  const heldBy = Object.entries(row.heldBy ?? {}).filter(
    ([id, name]) => ids.includes(id) && name !== row.id,
  );

  lines.push(...heldBy.map(([id, name]) => `    ${id} takes its state from ${name}`));
  lines.push(...(row.limits ?? []).map((limit) => `    limit, ${reasonOf(limit)}: ${limit.text}`));
  lines.push(
    ...["note", "advice", "disagreement", "limitWhenBuilt"]
      .filter((field) => row[field] !== undefined)
      .map((field) => `    ${field}: ${row[field]}`),
  );

  if ((row.guessed ?? []).includes("limits")) {
    lines.push("    LOOK: the script guessed the reason of this limit");
  }

  if ((row.needs ?? []).includes("state")) {
    lines.push("    LOOK: the state is not settled");
  }

  lines.push(...(row.scenarios ?? []).map((citation) => `    cited by the research: ${citation}`));

  return lines;
}

function seedBlock(ids) {
  const [first] = ids;
  const names = seed.names.filter(({ ledger }) => ids.includes(ledger));
  const heads = ids.map((id) => {
    const { scenario: found, done } = seed.ledger[id];
    const evidence = found === undefined || found === "cited" ? "" : ` [scenario: ${found}]`;

    return `${id} | ${seedVerdict(id)}${done === undefined ? evidence : " [stands]"}`;
  });
  const candidates = ids
    .filter((id) => seed.ledger[id].scenario !== "cited")
    .flatMap((id) => [
      ...holders(id).flatMap((row) => row.candidates?.[id] ?? []),
      ...names.filter(({ ledger }) => ledger === id).flatMap((name) => name.candidates ?? []),
    ]);

  return [
    ...heads,
    ...seed.ledger[first].from.flatMap((name) => researchText(research.get(name), ids)),
    ...names.map(
      (name) => `  no research row; like ${name.like}${name.note ? `. ${name.note}` : ""}`,
    ),
    ...unique(candidates).map((citation) => `    only words match: ${citation}`),
  ].join("\n");
}

function list(area, prefixes, { only, after = "" }) {
  const ids = seedIds(area, prefixes, only).sort(byId);
  // Rows with one origin stand together, at the place of their first id.
  const groups = [
    ...Map.groupBy(ids, (id) => seed.ledger[id].from.join("+") || id).values(),
  ].filter(([first]) => first > after);

  printParts(groups.map(seedBlock), (index) => `Go on with --after '${groups[index - 1][0]}'`);
  print(`-- ${ids.length} rows in ${groups.length} groups`);
}

// ---- The files of an area --------------------------------------------------------------------------

function ordered(content) {
  const row = { ...content, claudeCode: content.claudeCode ?? RELEASE };
  const known = ROW_FIELDS.filter((field) => Object.hasOwn(row, field));
  const others = Object.keys(row).filter((field) => !ROW_FIELDS.includes(field));

  return Object.fromEntries([...known, ...others].map((field) => [field, row[field]]));
}

function mapEntry(id, row, old = {}) {
  const isSeeded = Object.hasOwn(seed.ledger, id);
  const before = isSeeded ? seedVerdict(id) : "no row";
  const now = verdict(row);
  const entry = { research: isSeeded ? [...seed.ledger[id].from] : (old.research ?? []) };

  if (before !== now) {
    Object.assign(entry, { seed: before, now, reason: old.reason ?? "" });
  }

  // A text that somebody wrote stays, also where the seed did not guess.
  if ((isSeeded && isUnsettled(id)) || old.settled?.trim()) {
    entry.settled = old.settled ?? "";
  }

  return old.thin === undefined ? entry : { ...entry, thin: old.thin };
}

function tidy(area) {
  const map = readMap(area);

  if (!report(lostProblems(map))) {
    return;
  }

  for (const file of map.files) {
    const { title, about, rows } = readJson(file);
    const sorted = rows.map(ordered).sort((left, right) => byId(left.id, right.id));
    writeFileSync(
      path.join(root, file),
      `${JSON.stringify({ title, about, rows: sorted }, null, 2)}\n`,
    );
  }

  execFileSync(path.join(root, "node_modules/.bin/prettier"), ["--write", ...map.files], {
    cwd: root,
  });
  const rows = readRows(map).sort((left, right) => byId(left.row.id, right.row.id));
  const entries = rows.map(({ row }) => [row.id, mapEntry(row.id, row, map.rows[row.id])]);
  const moved = entries.filter(
    ([id, { now }]) => map.rows[id] !== undefined && map.rows[id].now !== now,
  );

  mkdirSync(path.join(phase, "02-map"), { recursive: true });
  writeFileSync(
    mapFile(area),
    `${JSON.stringify({ area, files: map.files, rows: Object.fromEntries(entries), noRow: map.noRow }, null, 2)}\n`,
  );
  moved.forEach(([id]) => print(`${id}: the state changed. Read its reason in the map again`));
  print(`${area}: ${rows.length} rows. The map is ${path.relative(root, mapFile(area))}`);
}

// ---- The check of an area --------------------------------------------------------------------------

const IMPLEMENTATIONS = [
  { tag: "@adapter-only", words: /pi-mcp-adapter/, name: "pi-mcp-adapter" },
  { tag: "@builtin-only", words: /built-in MCP/, name: "Pi's built-in MCP" },
];

function sourceProblems({ source = "" }) {
  if (!source.startsWith(DOCS)) {
    return source.startsWith("https://code.claude.com/")
      ? [`its source does not start with ${DOCS}`]
      : [];
  }

  const [page, section] = source.slice(DOCS.length).split("#");
  const sections = pages[page];

  if (sections === undefined) {
    return [`its source names the page ${page}, which the documentation does not have`];
  }

  return section === undefined || sections.length === 0 || sections.includes(section)
    ? []
    : [`its source names the section ${section}, which the page ${page} does not have`];
}

function textProblems(id, row) {
  const { capability = "", note = "", limits = [], scenarios = [] } = row;
  const texts = [capability, note, row.why ?? "", ...limits.map(({ text }) => text)];
  const own = Object.hasOwn(seed.ledger, id) ? holders(id) : [];
  const names = texts.flatMap((text) => text.match(/\b[A-Z]{1,4}-\d{2}\b/g) ?? []);
  const single = IMPLEMENTATIONS.find(
    ({ tag }) =>
      scenarios.length > 0 && scenarios.every((citation) => tagsOf(citation).includes(tag)),
  );

  return [
    ...(/^\S+( \S+){3,}.*\.$/.test(capability) ? [] : ["its capability is no full sentence"]),
    ...(own.some((origin) => origin.capability === capability)
      ? ["its capability is still the text of the research"]
      : []),
    ...(own.some((origin) => (origin.limits ?? []).some(({ text }) => texts.includes(text)))
      ? ["a limit is still the text of the research"]
      : []),
    ...(texts.some((text) => /[^ -~]/.test(text))
      ? ["a text holds a character that is not ASCII"]
      : []),
    ...unique(names.filter((name) => research.has(name))).map(
      (name) => `a text names the research id ${name}, which no reader of the page knows`,
    ),
    ...(row.requirement === "PLDG-09" && note === ""
      ? ["waits for PLDG-09 and has no note (D-CPL2-05)"]
      : []),
    ...(row.requirement === "PLDG-10" && !/no scenario/i.test(note)
      ? ["waits for PLDG-10, and its note does not say that no scenario proves it (D-CPL2-03)"]
      : []),
    ...(single !== undefined && !texts.some((text) => single.words.test(text))
      ? [`its scenarios run only with ${single.name}, and its note does not say so (D-CPL2-14)`]
      : []),
  ];
}

function entryProblems(id, row, entry) {
  if (entry === undefined) {
    return ["has no entry in the map. Run tidy"];
  }

  const fresh = mapEntry(id, row, entry);

  return [
    ...(JSON.stringify(fresh) === JSON.stringify(entry)
      ? []
      : ["its entry in the map is old. Run tidy"]),
    ...(fresh.reason?.trim() === ""
      ? [`departs from the seed (${fresh.seed} -> ${fresh.now}) with no reason`]
      : []),
    ...(fresh.settled?.trim() === ""
      ? ["the seed guessed here. Its entry needs `settled`: what you read"]
      : []),
    ...(fresh.thin?.trim() === "" ? ["`thin` is empty"] : []),
  ];
}

function areaFindings(area, everyRow, wanted = seedIds(area)) {
  const map = readMap(area);
  const lost = lostProblems(map);

  if (lost.length > 0) {
    return lost;
  }

  const large = map.files
    .map((file) => [file, readFileSync(path.join(root, file)).length])
    .filter(([, bytes]) => bytes > MAX_BYTES)
    .map(([file, bytes]) => `${file}: has ${Math.ceil(bytes / 1024)} KB. Split the area`);
  const rows = readRows(map);
  const present = new Set(rows.map(({ row }) => row.id));
  const missing = wanted
    .filter(
      (id) =>
        !present.has(id) && !(map.noRow[id]?.reason?.trim() && map.noRow[id].standsIn?.length > 0),
    )
    .map((id) => `${id}: stands in no file of the area, and the map has no reason under noRow`);
  const wrong = Object.entries(map.noRow).flatMap(([id, { standsIn = [] }]) => [
    ...(present.has(id) ? [`${id}: has a row and an entry under noRow`] : []),
    ...standsIn
      .filter((other) => !everyRow.has(other))
      .map((other) => `${id}: stands in ${other}, which has no row`),
  ]);
  const old = Object.keys(map.rows)
    .filter((id) => !present.has(id))
    .map((id) => `${id}: has an entry in the map and no row. Run tidy`);
  const own = rows.flatMap(({ row }) =>
    [
      ...sourceProblems(row),
      ...textProblems(row.id, row),
      ...entryProblems(row.id, row, map.rows[row.id]),
    ].map((problem) => `${row.id}: ${problem}`),
  );

  return [...large, ...missing, ...wrong, ...old, ...own];
}

function ledgerRows() {
  return new Map(
    readdirSync(path.join(root, "parity")).flatMap((name) =>
      readJson(`parity/${name}`).rows.map((row) => [row.id, { file: `parity/${name}`, row }]),
    ),
  );
}

const stateCounts = (states) =>
  Object.entries(Object.groupBy(states, (state) => state))
    .map(([state, all]) => `${state} ${all.length}`)
    .sort(byId)
    .join(", ");

function check(area, prefixes, only) {
  if (!report(areaFindings(area, ledgerRows(), seedIds(area, prefixes, only)))) {
    return;
  }

  const map = readMap(area);
  const rows = readRows(map).map(({ row }) => row);
  const entries = Object.entries(map.rows);
  const printList = (words, lines) =>
    print([`${words}: ${lines.length}`, ...lines.map((line) => `- ${line}`)].join("\n"));

  print(`${area}: ${rows.length} rows: ${stateCounts(rows.map(({ state }) => state))}`);
  print(
    `the seed: ${seedIds(area).length} rows: ${stateCounts(seedIds(area).map((id) => seed.ledger[id].state))}`,
  );
  printList(
    "Departures from the seed",
    entries
      .filter(([, { reason }]) => reason !== undefined)
      .map(([id, entry]) => `${id}: ${entry.seed} -> ${entry.now}. ${entry.reason}`),
  );
  printList(
    "Ids of the seed with no row of their own",
    Object.entries(map.noRow).map(
      ([id, { standsIn, reason }]) => `${id}: stands in ${standsIn.join(", ")}. ${reason}`,
    ),
  );
  printList(
    "Rows that work and that no scenario proves",
    rows.filter(({ requirement }) => requirement === "PLDG-10").map(({ id }) => id),
  );
  printList(
    "Thin evidence",
    entries.filter(([, { thin }]) => thin !== undefined).map(([id, { thin }]) => `${id}: ${thin}`),
  );
}

// ---- The new scenarios of an area ------------------------------------------------------------------

function isNew(citation) {
  const [file, title] = citation.split(/ :: (.*)/s);
  const old = spawnSync("git", ["show", `${BASE}:${file}`], { cwd: root, encoding: "utf8" });
  const blocks = old.status === 0 ? featureBlocks(old.stdout) : [];

  return !blocks.some((block) => isScenario(block) && block.title === title);
}

// Runs the scenarios that rows of the area cite and that the phase added, under both profiles. The
// tags of a scenario say which of the two takes it.
function run(area) {
  if (!report(lostProblems(readMap(area)))) {
    return;
  }

  const added = unique(readRows(readMap(area)).flatMap(({ row }) => row.scenarios ?? [])).filter(
    isNew,
  );

  if (added.length === 0) {
    print(`${area}: its rows cite no new scenario`);

    return;
  }

  // Cucumber fills a placeholder of a title before it compares the name.
  const names = added.flatMap((citation) => [
    "--name",
    `^${escaped(citation.split(/ :: (.*)/s)[1]).replaceAll(/<[^>]*>/g, ".*")}$`,
  ]);
  const files = unique(added.map((citation) => citation.split(" :: ")[0]));
  const env = { ...process.env, PATH: `${root}/node_modules/.bin:${process.env.PATH}` };
  const start = (script, ...options) =>
    spawnSync("node", [`scripts/${script}`, ...options], { cwd: root, encoding: "utf8", env });
  const results = [
    start("install-test-peers.mjs"),
    ...["adapter", "builtin"].map((profile) =>
      start("cucumber.mjs", "--profile", profile, ...names, ...files),
    ),
  ];
  const passed = results
    .map(({ stdout }) => Number(/^\d+ scenarios? \((\d+) passed\)$/m.exec(stdout)?.[1] ?? 0))
    .reduce((sum, count) => sum + count, 0);

  results
    .filter(({ status }) => status !== 0)
    .forEach(({ stdout, stderr }) => print(stdout + stderr));
  print(`${area}: ${added.length} new scenarios, ${passed} runs passed\n- ${added.join("\n- ")}`);
  process.exitCode = results.every(({ status }) => status === 0) && passed >= added.length ? 0 : 1;
}

// ---- The join of the last plan ---------------------------------------------------------------------

function join() {
  const ledger = ledgerRows();
  const maps = seedAreas.map(readMap);
  const mapped = new Map(maps.flatMap(({ rows }) => Object.entries(rows)));
  const noRow = new Map(maps.flatMap((map) => Object.entries(map.noRow)));
  const places = (id) => (ledger.has(id) ? [id] : (noRow.get(id)?.standsIn ?? []));
  const answers = seed.rows.map(({ id, ledger: ids }) => [id, unique(ids.flatMap(places))]);
  const findings = [
    ...seedAreas.flatMap((area) => areaFindings(area, ledger)),
    ...[...ledger.keys()].filter((id) => !mapped.has(id)).map((id) => `${id}: stands in no map`),
    ...answers
      .filter(([, ids]) => ids.length === 0)
      .map(([id]) => `${id}: no row of the ledger holds it`),
  ];

  if (!report(findings)) {
    return;
  }

  const departures = [...mapped].filter(([, { reason }]) => reason !== undefined);
  const thin = [...mapped].filter(([, entry]) => entry.thin !== undefined);
  const states = [...ledger.values()].map(({ row }) => row);
  // What `npm run check:parity:closed` refuses: one finding for each of these rows and limits.
  const waiting = states.flatMap((row) => [
    ...(row.requirement === undefined ? [] : [[row.requirement, "rows"]]),
    ...(row.limits ?? [])
      .filter(({ requirement }) => requirement !== undefined)
      .map(({ requirement }) => [requirement, "limits"]),
  ]);
  const waits = unique(waiting.map(([requirement]) => requirement)).map((requirement) => [
    requirement,
    {
      rows: waiting.filter(([name, kind]) => name === requirement && kind === "rows").length,
      limits: waiting.filter(([name, kind]) => name === requirement && kind === "limits").length,
    },
  ]);
  const settled = seed.rows
    .filter(({ disagreement }) => disagreement !== undefined)
    .map(({ id, disagreement }) => [
      id,
      {
        reading: disagreement,
        now: Object.fromEntries(
          unique(answers.find(([name]) => name === id)[1]).map((name) => [
            name,
            verdict(ledger.get(name).row),
          ]),
        ),
      },
    ]);
  const content = {
    about:
      "Which rows of the parity ledger hold each id of the research (D-CPL2-09). `disagreements` puts each reading of 02-DISAGREEMENTS.md beside the state that the ledger gives now (D-CPL2-08). `departures` and `noRow` say where the ledger differs from 02-ROWS.json, `thin` names the rows whose scenarios prove a part only, and `waits` counts what waits for each requirement.",
    research: Object.fromEntries(answers),
    disagreements: Object.fromEntries(settled),
    departures: Object.fromEntries(
      departures.map(([id, { seed: before, now, reason }]) => [id, { seed: before, now, reason }]),
    ),
    noRow: Object.fromEntries(noRow),
    thin: Object.fromEntries(thin.map(([id, entry]) => [id, entry.thin])),
    waits: Object.fromEntries(waits),
  };

  writeFileSync(path.join(phase, "02-MAP.json"), `${JSON.stringify(content, null, 2)}\n`);
  print(`${answers.length} research ids stand in ${ledger.size} rows of ${seedAreas.length} areas`);
  print(stateCounts(states.map(({ state }) => state)));
  print(
    `${departures.length} departures, ${noRow.size} ids with no row of their own, ${thin.length} thin`,
  );
  print(
    `${waiting.length} rows and limits wait: ${waits.map(([name, { rows, limits }]) => `${name} ${rows}+${limits}`).join(", ")}`,
  );
}

// ---- The command line ------------------------------------------------------------------------------

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    after: { type: "string" },
    in: { type: "string", default: "" },
    only: { type: "string" },
  },
});
const [command, ...rest] = positionals;
const commands = {
  list: () => list(rest[0], rest.slice(1), values),
  row: () => row(rest),
  scenario: () => scenario(rest),
  find: () => find(rest, values.in),
  pages: () => findPages(rest),
  tidy: () => tidy(rest[0]),
  check: () => check(rest[0], rest.slice(1), values.only),
  run: () => run(rest[0]),
  join,
};

const isUsed =
  Object.hasOwn(commands, command ?? "") &&
  (command === "join" || rest.length > 0) &&
  [undefined, "works", "waits"].includes(values.only);
const takesArea = ["list", "tidy", "check", "run"].includes(command);

if (!isUsed) {
  report(["The header of this file says which commands it has"]);
} else if (takesArea && !seedAreas.includes(rest[0])) {
  report([`${rest[0]}: is no area of the seed. The areas are ${seedAreas.join(", ")}`]);
} else {
  await commands[command]();
}
