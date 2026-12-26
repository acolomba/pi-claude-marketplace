import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { compareVersions, CouldNotRead, createReader } from "./claude-code-download.mjs";
import { attempt, compareFamilies, PAGES } from "./claude-code-families.mjs";
import { readPage } from "./claude-code-pages.mjs";
import { changelogSection, findingSections, logText, summaryText } from "./claude-code-report.mjs";
import { readTypes } from "./claude-code-types.mjs";
import { readLedger, rowProblems } from "./parity-ledger.mjs";

/**
 * The release check (PLDG-04): the newest release of Claude Code and the parity ledger hold the same
 * capabilities. A red run is the whole signal (D-CPL3-01). A person then reads the summary, adds or
 * corrects the rows, and raises the baseline in `scripts/claude-code-release.json`. The skill
 * `claude-code-compat-research` holds the steps (D-CPL3-02).
 *
 * It uses the network, so it is no part of `npm run check` (D-CPL3-07). `--root` names another folder
 * with `parity/` and the baseline. `--save` keeps the sources of a run in a folder, and `--sources`
 * reads them from there in place of the network.
 *
 * What a pass does not prove:
 * - The check compares the hook events only, `hook.event.*`. It judges no other row.
 * - It reads names, and no behavior.
 * - A row whose id continues a known name is a part of that name, so an invented part passes. The
 *   report counts such rows.
 */

const DEFAULT_ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const BASELINE_FILE = "scripts/claude-code-release.json";

const closed = { additionalProperties: false };
const line = Type.String({ minLength: 1 });
const idList = Type.Array(line, { minItems: 1, uniqueItems: true });
const version = Type.String({ pattern: String.raw`^\d+\.\d+\.\d+$` });

const BASELINE = Compile(
  Type.Object(
    {
      claudeCode: version,
      sdk: version,
      read: Type.String({ pattern: String.raw`^\d{4}-\d{2}-\d{2}$` }),
      namesWithNoRow: Type.Array(
        Type.Object({ why: line, ids: idList, standsIn: Type.Optional(idList) }, closed),
      ),
      rowsWithNoName: Type.Array(Type.Object({ why: line, ids: idList }, closed)),
    },
    closed,
  ),
);

function parseBaseline(content) {
  try {
    return JSON.parse(content);
  } catch (cause) {
    throw new Error(`${BASELINE_FILE}: is not JSON`, { cause });
  }
}

function readBaseline(root) {
  const baseline = parseBaseline(readFileSync(path.join(root, BASELINE_FILE), "utf8"));
  const [problem] = BASELINE.Errors(baseline);

  if (problem !== undefined) {
    throw new Error(`${BASELINE_FILE}: ${problem.instancePath} ${problem.message}`);
  }

  return baseline;
}

// The state of each row by its id.
function readStates(root) {
  const rows = readLedger(root).flatMap((area) => area.rows);

  if (rows.some((row) => rowProblems(row).length > 0)) {
    throw new Error("The ledger holds a row that is not valid. Run npm run check:parity.");
  }

  return new Map(rows.map(({ id, state }) => [id, state]));
}

// The outcome of a promise as a function that gives the value or throws the error, so that one lost
// source does not hide the others.
async function outcome(promise) {
  try {
    const value = await promise;

    return () => value;
  } catch (error) {
    if (!(error instanceof CouldNotRead)) {
      throw error;
    }

    return () => {
      throw error;
    };
  }
}

function withNames(sdk) {
  const names = readTypes(sdk);

  return { ...sdk, namesOf: (family) => names[family]() };
}

// Reads each source at once.
async function readSources(reader) {
  const [claudeCode, now, changelog, ...pages] = await Promise.all(
    [
      reader.newestClaudeCode(),
      reader.newestSdk().then(reader.sdk).then(withNames),
      reader.changelog(),
      ...PAGES.map((name) => reader.page(name).then((text) => readPage(name, text))),
    ].map(outcome),
  );

  return { claudeCode, now, changelog, page: (name) => pages[PAGES.indexOf(name)]() };
}

// The Agent SDK follows a release of Claude Code within hours, so nothing else is judged.
const lateSection = (now, claudeCode) => ({
  title: "Run the check again later",
  items: [
    {
      text: `The Agent SDK for Claude Code ${claudeCode} is not published yet. The newest one, ${now.version}, describes ${now.claudeCode}`,
    },
  ],
});

// Each error once, with the families that it leaves uncompared.
const unreadTexts = (unread, lost) =>
  [...new Set([...unread.keys(), ...lost])].map((message) =>
    unread.has(message) ? `${message}. Not compared: ${unread.get(message).join(", ")}` : message,
  );

function compareWithLedger(baseline, states, sources, lost) {
  const release = { namesOf: (family) => sources.now().namesOf(family), page: sources.page };
  const { compared, unread, ...found } = compareFamilies(release, new Set(states.keys()), baseline);

  return { compared, findings: findingSections({ ...found, unread: unreadTexts(unread, lost) }) };
}

// The changelog informs a person only, so a lost one is no finding (D-CPL3-03).
function readChangelog(sources, baseline, now) {
  const lost = new Set();

  return (
    attempt(lost, () =>
      changelogSection(sources.changelog(), baseline.claudeCode, now.claudeCode),
    ) ?? { title: "The changelog", items: [...lost].map((text) => ({ text })) }
  );
}

function noteSections(sources, baseline, now) {
  const isNewer = now !== undefined && compareVersions(now.claudeCode, baseline.claudeCode) > 0;

  return [
    {
      title: "Notes",
      items: [...sources.moved].map(([address, target]) => ({
        text: `${address} moved to ${target}`,
      })),
    },
    ...(isNewer ? [readChangelog(sources, baseline, now)] : []),
  ];
}

const partsText = (parts) => (parts > 0 ? `, ${parts} of them only as a part of a name` : "");

const comparedSection = (compared) => ({
  title: "Names that need a row, and rows, by family",
  items: compared.map(({ family, names, rows, parts }) => ({
    name: family,
    text: `${names} and ${rows}${partsText(parts)}`,
  })),
});

function print(heading, sections) {
  const filled = sections.filter(({ items }) => items.length > 0);

  process.stdout.write(`${heading}\n${logText(filled)}\n`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Claude Code release check\n\n${heading}\n\n${summaryText(filled)}\n`,
    );
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      root: { type: "string", default: DEFAULT_ROOT },
      sources: { type: "string" },
      save: { type: "string" },
    },
  });
  const root = path.resolve(values.root);
  const baseline = readBaseline(root);
  const states = readStates(root);
  const reader = createReader({ sources: values.sources, saveTo: values.save });
  const sources = { ...(await readSources(reader)), moved: reader.moved };
  const lost = new Set();
  const now = attempt(lost, sources.now);
  const claudeCode = attempt(lost, sources.claudeCode);
  const isLate =
    now !== undefined &&
    claudeCode !== undefined &&
    compareVersions(now.claudeCode, claudeCode) < 0;
  const { compared, findings } = isLate
    ? { compared: [], findings: [lateSection(now, claudeCode)] }
    : compareWithLedger(baseline, states, sources, lost);
  const count = findings.reduce((sum, { items }) => sum + items.length, 0);
  const release =
    now === undefined
      ? "No release could be read"
      : `Claude Code ${now.claudeCode} with the Agent SDK ${now.version}`;

  print(
    `${release}: ${count} finding(s). The baseline is Claude Code ${baseline.claudeCode}, read on ${baseline.read}.`,
    [...findings, ...noteSections(sources, baseline, now), comparedSection(compared)],
  );

  if (count > 0) {
    process.stderr.write(`Claude Code release check failed with ${count} finding(s).\n`);
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
