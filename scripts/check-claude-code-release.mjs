import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { compareVersions, CouldNotRead, createReader } from "./claude-code-download.mjs";
import { attempt, changedTexts, compareFamilies, PAGES } from "./claude-code-families.mjs";
import { readPage } from "./claude-code-pages.mjs";
import { changelogSection, findingSections, logText, summaryText } from "./claude-code-report.mjs";
import { readTypes } from "./claude-code-types.mjs";
import { readLedger, rowProblems } from "./parity-ledger.mjs";

/**
 * The release check (PLDG-04): the newest release of Claude Code and the parity ledger hold the same
 * capabilities. A red run is the whole signal (D-CPL3-01). A person then reads the summary, adds or
 * corrects the rows, and raises the baseline in `scripts/claude-code-release.json`. The skill
 * `claude-code-compat-research` holds the steps (D-CPL3-02).
 * Set CLAUDE_CODE_VERSION in extensions/pi-claude-marketplace/domain/claude-code-version.ts
 * to the same release. npm run check:parity fails until both agree. Record the raise in the changelog.
 *
 * It uses the network, so it is no part of `npm run check` (D-CPL3-07). `--root` names another folder
 * with `parity/` and the baseline. `--save` keeps the sources of a run in a folder, and `--sources`
 * reads them from there in place of the network.
 *
 * What a pass does not prove:
 * - The check reads names and types, and no behavior. No source lists the behaviors, the fields of an
 *   MCP server, or the functions of a workflow completely, so nothing compares such rows. The report
 *   counts them.
 * - It does not compare `AgentDefinition` of the SDK, which is the API of the SDK. The frontmatter of
 *   an agent has its own table in the documentation (D-CPL3-04).
 * - A row whose id continues a known name is a part of that name, so an invented part passes. The
 *   report counts such rows.
 * - The fields of a tool's input and of its response come from the tables and the text of the hooks
 *   page, which leave out many tools. The check does not read the types in `sdk-tools.d.ts`. So a
 *   change of another tool, or of the meaning of a field, is not seen.
 * - A name under `namesWithNoRow` of the baseline has no row on purpose. A changed text of it shows
 *   only when another row stands in for it. The report counts such names.
 * - A new part of a setting, such as `worktree.baseRef`, asks for no row of its own. It shows only in
 *   the text of its key, when that text is compared.
 * - The page of the tools leaves out old and limited ones. So a tool that Claude Code removed is not
 *   seen. The report counts the row of such a tool with the rows that nothing compares.
 * - A row under `rowsWithNoName` of the baseline has no name in a source either, so its end is not
 *   seen. The report counts it in the same list.
 * - A new variable on a page is not named, because most variables mean nothing to a plugin.
 * - A page has no version. A changed sentence in it shows in the changelog at most, and a name that
 *   one table loses while another source holds it shows only below the floor of the table.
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

// Reads each source at once. It needs the types of the baseline only when a newer release is out.
async function readSources(reader, baseline) {
  const newest = reader.newestSdk();
  const sdk = newest.then(reader.sdk).then(withNames);
  const [claudeCode, now, before, changelog, ...pages] = await Promise.all(
    [
      reader.newestClaudeCode(),
      sdk,
      newest.then((found) =>
        found === baseline.sdk ? sdk : reader.sdk(baseline.sdk).then(withNames),
      ),
      reader.changelog(),
      ...PAGES.map((name) => reader.page(name).then((text) => readPage(name, text))),
    ].map(outcome),
  );

  return { claudeCode, now, before, changelog, page: (name) => pages[PAGES.indexOf(name)]() };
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

// A release that somebody withdrew, or a wrong baseline. The ledger describes a newer release, so
// nothing else is judged.
const olderSection = (newest, { claudeCode }) => ({
  title: "The newest release is older than the baseline",
  items: [{ text: `The newest one is Claude Code ${newest}, and the baseline is ${claudeCode}` }],
});

// Each error once, with the families that it leaves uncompared.
const unreadTexts = (unread, lost) =>
  [...new Set([...unread.keys(), ...lost])].map((message) =>
    unread.has(message) ? `${message}. Not compared: ${unread.get(message).join(", ")}` : message,
  );

const wrongBaseline = ({ claudeCode, sdk }, before) =>
  before === undefined || before.claudeCode === claudeCode
    ? []
    : [
        {
          id: "claudeCode",
          why: `is ${claudeCode}, and the Agent SDK ${sdk} describes ${before.claudeCode}`,
        },
      ];

function compareWithLedger(baseline, states, sources, { now, before, lost }) {
  const ids = new Set(states.keys());
  const release = {
    namesOf: (family) => sources.now().namesOf(family),
    page: sources.page,
    isShipped: (id) => states.get(id)?.startsWith("shipped") ?? false,
  };
  const { compared, uncompared, unread, stale, ...found } = compareFamilies(release, ids, baseline);
  const changed =
    now === undefined || before === undefined
      ? []
      : changedTexts(before, now, ids, baseline, lost).filter(
          ({ id }) => !found.noName.includes(id),
        );

  return {
    counts: [comparedSection(compared), uncomparedSection(uncompared, ids.size)],
    findings: findingSections({
      ...found,
      changed,
      unread: unreadTexts(unread, lost),
      stale: [...stale, ...wrongBaseline(baseline, before)],
    }),
  };
}

// The changelog informs a person only, so a lost one is no finding (D-CPL3-03). The baseline is not
// raised without its last section, because the next run begins after the new baseline.
function readChangelog(sources, baseline, now) {
  const lost = new Set();

  return (
    attempt(lost, () =>
      changelogSection(sources.changelog(), baseline.claudeCode, now.claudeCode),
    ) ?? { title: "The changelog", items: [...lost].map((text) => ({ text })) }
  );
}

// What a person can do or read when no finding asks for anything.
function noteSections(sources, baseline, now, count) {
  const isNewer = now !== undefined && compareVersions(now.claudeCode, baseline.claudeCode) > 0;
  const changelog = isNewer ? [readChangelog(sources, baseline, now)] : [];
  const raise = changelog.some(({ hasNewest }) => hasNewest)
    ? `The baseline can be raised to Claude Code ${now?.claudeCode} and the Agent SDK ${now?.version}`
    : `Do not raise the baseline yet, because the check found no changelog of Claude Code ${now?.claudeCode}`;

  return [
    {
      title: "Notes",
      items: [
        ...[...sources.moved].map(([address, target]) => ({
          text: `${address} moved to ${target}`,
        })),
        ...(isNewer && count === 0 ? [{ text: raise }] : []),
      ],
    },
    ...changelog,
  ];
}

const partsText = (parts) => (parts > 0 ? `, ${parts} of them only as a part of a name` : "");
const acceptedText = (count) =>
  count > 0 ? ` (${count} of them with a reason to have no row)` : "";

const comparedSection = (compared) => ({
  title: "Names that need a row, and rows, by family",
  items: compared.map(({ family, names, accepted, rows, parts }) => ({
    name: family,
    text: `${names}${acceptedText(accepted)} and ${rows}${partsText(parts)}`,
  })),
});

function uncomparedSection(uncompared, all) {
  const count = [...uncompared.values()].flat().length;

  return {
    title: `Rows that nothing compares, because no source lists their names (${count} of ${all})`,
    items: [...uncompared].map(([family, ids]) => ({ name: family, text: `${ids.length}` })),
  };
}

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
  const sources = { ...(await readSources(reader, baseline)), moved: reader.moved };
  const lost = new Set();
  const now = attempt(lost, sources.now);
  const before = attempt(lost, sources.before);
  const claudeCode = attempt(lost, sources.claudeCode);
  const isLate =
    now !== undefined &&
    claudeCode !== undefined &&
    compareVersions(now.claudeCode, claudeCode) < 0;
  const newest = claudeCode ?? now?.claudeCode;
  const isOlder = newest !== undefined && compareVersions(newest, baseline.claudeCode) < 0;
  const alone = [
    ...(isOlder ? [olderSection(newest, baseline)] : []),
    ...(isLate ? [lateSection(now, claudeCode)] : []),
  ];
  const { counts, findings } =
    alone.length > 0
      ? { counts: [], findings: alone }
      : compareWithLedger(baseline, states, sources, { now, before, lost });
  const count = findings.reduce((sum, { items }) => sum + items.length, 0);
  const release =
    now === undefined
      ? "No release could be read"
      : `Claude Code ${now.claudeCode} with the Agent SDK ${now.version}`;

  print(
    `${release}: ${count} finding(s). The baseline is Claude Code ${baseline.claudeCode}, read on ${baseline.read}.`,
    [...findings, ...noteSections(sources, baseline, now, count), ...counts],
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
