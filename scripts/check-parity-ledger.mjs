import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  decisionProblem,
  readCodeTable,
  readDecisions,
  readRequirements,
  readScenarios,
  REQUIREMENTS_FILE,
} from "./parity-evidence.mjs";
import { readLedger, rowProblems } from "./parity-ledger.mjs";
import { PAGE_ROOT, renderPages } from "./parity-pages.mjs";

/**
 * The gate of the parity ledger (PLDG-02): each row has a valid state, its evidence exists, the
 * tables of the code agree with it, and the pages are current. It only reads files of the
 * repository and uses no network. `--closed` also refuses each open row and each limit that waits
 * for a requirement, for the audit of a milestone (D-CPL1-04). `npm run check:parity:closed` sets it.
 *
 * What a pass does not prove:
 * - The name check compares the last part of an id with the scenarios (D-CPL1-05). A match does not
 *   prove that a scenario tests the capability. For a short ordinary name, such as `name` or
 *   `install`, the check judges nothing, because nearly every scenario holds the word.
 * - Of the code, the gate reads only the two tables of hook events. It compares no other area with
 *   the code.
 * - The gate reads the status of a decision and the note after its ID, or the title when there is no
 *   note, and not the text of the decision (D-CPL1-03). So it accepts a decision that a later one
 *   replaced when these do not say so.
 * - A gap can name a version that was never released, because the gate uses no network. A version that
 *   is too high also stays above each raised floor.
 *
 * A decision that names nobody who made or confirmed it, with a plain `✓ Good` or `-- Locked`, cannot
 * be cited until the maintainer confirms it. The same holds for a decision with evidence in place of
 * a status, as D-SG-01 to D-SG-40 have (D-CPL1-03).
 */

const DEFAULT_ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

const CODE = "extensions/pi-claude-marketplace";

const EVENT_PREFIX = "hook.event.";
// The row of an event, and the rows of its parts: `hook.event.<Event>.<part>` and the fields of its
// input and output. The fields under `*` and `async` belong to no single event.
const EVENT_ID =
  /^hook\.(?:event|(?:input|output)(?!\.(?:\*|async)\.))\.(?<event>[^.]+)(?<part>\..+)?$/;
const KNOWN_EVENTS = [
  `${CODE}/domain/components/hooks/claude-hook-events.ts`,
  "CLAUDE_HOOK_EVENTS",
];
const ADMITTED_EVENTS = [`${CODE}/domain/components/hook-events.ts`, "ADMITTED_EVENT_NAMES"];

const isShipped = ({ state }) => state === "shipped" || state === "shipped-with-limit";

const rowId = (row) => (typeof row?.id === "string" ? row.id : undefined);

const splitWords = (name) =>
  name
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(/[_-]/g, " ")
    .toLowerCase();

// Whole words only, so that a scenario of `StopFailure` does not count for `Stop`. A name of one word
// has no split form, because its lower case, such as `stop`, is an ordinary word of many scenarios.
function holdsName(text, name) {
  const words = splitWords(name);
  const forms = [name, ...(words.includes(" ") ? [words] : [])].map((form) =>
    form.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`),
  );

  return new RegExp(String.raw`(?<!\w)(?:${forms.join("|")})(?!\w)`).test(text);
}

function citationProblem(citation, found) {
  if (found.length !== 1) {
    return found.length === 0
      ? `cites a scenario that does not exist: ${citation}`
      : `cites a title that ${found.length} scenarios of the file have: ${citation}`;
  }

  return found[0].runs
    ? undefined
    : `cites a scenario that never runs, because it has no steps, no example row, or tags that no profile of cucumber.json takes: ${citation}`;
}

// The last part of the id. A field says nothing without its event, so its scenario names both. The
// words of `<area>.behavior.<words>` are ours, because Claude Code has no name for the behavior. So
// no scenario can be asked for them, and such a row needs only a scenario that exists and runs
// (D-CPL2-02).
function namesToHold(id) {
  if (id.split(".")[1] === "behavior") {
    return [];
  }

  const { event, part } = EVENT_ID.exec(id)?.groups ?? {};
  const name = id.split(".").at(-1);

  return part === undefined ? [name] : [event, name];
}

function scenarioProblems({ id, scenarios = [] }, evidence) {
  const cited = scenarios.map((citation) => [citation, evidence.scenarios.get(citation) ?? []]);
  const problems = cited
    .map(([citation, found]) => citationProblem(citation, found))
    .filter((problem) => problem !== undefined);

  if (problems.length > 0 || cited.length === 0) {
    return problems;
  }

  const names = namesToHold(id);
  const isNamed = cited.some(([, [{ text }]]) => names.every((name) => holdsName(text, name)));

  return isNamed ? [] : [`cites no scenario that names ${names.join(" and ")}`];
}

function decisionProblems(id, evidence) {
  const rows = evidence.decisions.get(id) ?? [];

  if (rows.length === 0) {
    return [`names the decision ${id}, which .planning/PROJECT.md does not hold`];
  }

  if (rows.length > 1) {
    const lines = rows.map(({ line }) => line).join(", ");

    return [
      `names the decision ${id}, which ${rows.length} rows of .planning/PROJECT.md hold (lines ${lines})`,
    ];
  }

  const problem = decisionProblem(rows[0]);

  return problem === undefined
    ? []
    : [`names the decision ${id}, which ${problem} (.planning/PROJECT.md:${rows[0].line})`];
}

function requirementProblems(id, evidence) {
  if (evidence.isClosed) {
    return [`is not closed: it waits for ${id}`];
  }

  const marks = evidence.requirements.get(id) ?? [];

  if (marks.length !== 1) {
    return marks.length === 0
      ? [`names the requirement ${id}, which ${REQUIREMENTS_FILE} does not hold`]
      : [`names the requirement ${id}, which ${marks.length} lines of ${REQUIREMENTS_FILE} hold`];
  }

  return marks[0] ? [`waits for ${id}, which is checked off in ${REQUIREMENTS_FILE}`] : [];
}

function isBelow(version, floor) {
  const [left, right] = [version, floor].map((text) => text.split(".").map(Number));
  const index = left.findIndex((part, place) => part !== right[place]);

  return index !== -1 && left[index] < right[index];
}

function gapProblems({ package: name, version }, evidence) {
  const floor = /^>=(\d+\.\d+\.\d+)$/.exec(evidence.peers[name] ?? "")?.[1];

  if (floor === undefined) {
    return [`names a gap of ${name}, for which package.json has no floor of the form ">=1.2.3"`];
  }

  return isBelow(version, floor)
    ? [`has a gap that was read at ${name} ${version}, below the floor ${floor}. Read it again`]
    : [];
}

function evidenceProblems(row, evidence) {
  const claims = [row, ...(row.limits ?? [])];
  const named = (field) => claims.flatMap((claim) => claim[field] ?? []);

  return [
    ...scenarioProblems(row, evidence),
    ...named("decision").flatMap((id) => decisionProblems(id, evidence)),
    ...named("requirement").flatMap((id) => requirementProblems(id, evidence)),
    ...[...named("gaps"), ...named("gap")].flatMap((gap) => gapProblems(gap, evidence)),
  ];
}

function orderProblems(rows) {
  const ids = rows.map(rowId).filter((id) => id !== undefined);

  return ids
    .slice(1)
    .map((id, index) => [id, ids[index]])
    .filter(([id, previous]) => id < previous)
    .map(([id, previous]) => `${id}: stands after ${previous}. Sort the rows by id`);
}

// An id names one row of the whole ledger, so two files cannot hold it either.
function duplicateProblems(areas) {
  const places = Map.groupBy(
    areas.flatMap(({ file, rows }) => rows.map((row) => ({ id: rowId(row), file }))),
    ({ id }) => id,
  );
  places.delete(undefined);

  return [...places]
    .filter(([, rows]) => rows.length > 1)
    .map(
      ([id, rows]) =>
        `${id}: stands ${rows.length} times (${rows.map(({ file }) => file).join(", ")})`,
    );
}

function areaProblems({ file, rows }, evidence) {
  const findings = rows.flatMap((row, index) => {
    const name = rowId(row) ?? `row ${index + 1}`;
    const shape = rowProblems(row);
    const problems = shape.length > 0 ? shape : evidenceProblems(row, evidence);

    return problems.map((problem) => `${name}: ${problem}`);
  });

  return [...findings, ...orderProblems(rows)].map((finding) => `${file}: ${finding}`);
}

function eventProblems(projectRoot, rows) {
  const known = readCodeTable(projectRoot, ...KNOWN_EVENTS);
  const admitted = readCodeTable(projectRoot, ...ADMITTED_EVENTS);
  const ids = new Set(rows.map(rowId));

  return [
    // The code can admit an event that its list of known events lacks, and that event needs a row too.
    ...[...known.union(admitted)]
      .map((event) => `${EVENT_PREFIX}${event}`)
      .filter((id) => !ids.has(id))
      .map((id) => `${id}: has no row`),
    ...rows.flatMap((row) => {
      const { event, part } = EVENT_ID.exec(rowId(row) ?? "")?.groups ?? {};

      if (event === undefined || rowProblems(row).length > 0) {
        return [];
      }

      if (!known.has(event)) {
        return [`${row.id}: names no event of ${KNOWN_EVENTS[1]} in the code`];
      }

      if (isShipped(row) && !admitted.has(event)) {
        return [
          `${row.id}: is "${row.state}", but ${ADMITTED_EVENTS[1]} in the code does not admit it`,
        ];
      }

      // A part of an admitted event can have another state than the event.
      return !isShipped(row) && admitted.has(event) && part === undefined
        ? [`${row.id}: is "${row.state}", but ${ADMITTED_EVENTS[1]} in the code admits it`]
        : [];
    }),
  ];
}

function pageProblems(projectRoot, areas) {
  const pages = renderPages(areas);
  const folder = path.join(projectRoot, PAGE_ROOT);
  const present = existsSync(folder)
    ? readdirSync(folder).map((name) => `${PAGE_ROOT}/${name}`)
    : [];
  const read = (page) => readFileSync(path.join(projectRoot, page), "utf8");

  return [
    ...[...pages]
      .filter(([page, content]) => !present.includes(page) || read(page) !== content)
      .map(([page]) => `${page}: is not current. Run npm run parity:render`),
    ...present
      .filter((page) => !pages.has(page))
      .map((page) => `${page}: belongs to no ledger file. Delete it`),
  ];
}

function check(projectRoot, isClosed) {
  const areas = readLedger(projectRoot);
  const manifest = JSON.parse(readFileSync(path.join(projectRoot, "package.json"), "utf8"));
  const evidence = {
    isClosed,
    scenarios: readScenarios(projectRoot),
    decisions: readDecisions(projectRoot),
    requirements: readRequirements(projectRoot),
    peers: manifest.peerDependencies ?? {},
  };
  const rows = areas.flatMap((area) => area.rows);
  const findings = [
    ...areas.flatMap((area) => areaProblems(area, evidence)),
    ...duplicateProblems(areas),
    ...eventProblems(projectRoot, rows),
  ];

  // A row with a wrong shape cannot be rendered.
  return findings.length > 0 ? findings : pageProblems(projectRoot, areas);
}

function main() {
  const { values } = parseArgs({
    options: {
      root: { type: "string", default: DEFAULT_ROOT },
      closed: { type: "boolean", default: false },
    },
  });
  const findings = check(path.resolve(values.root), values.closed);

  if (findings.length > 0) {
    process.stderr.write(
      `${findings.join("\n")}\nParity gate failed with ${findings.length} finding(s).\n`,
    );
    process.exitCode = 1;
  } else if (values.closed) {
    process.stdout.write(
      "Parity gate passed in its closed form: no row waits for a requirement.\n",
    );
  } else if (process.env.CI) {
    process.stdout.write("Parity gate passed.\n");
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
