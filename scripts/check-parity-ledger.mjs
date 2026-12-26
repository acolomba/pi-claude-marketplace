import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { readCodeTable } from "./parity-evidence.mjs";
import { readLedger, rowProblems } from "./parity-ledger.mjs";
import { PAGE_ROOT, renderPages } from "./parity-pages.mjs";

/**
 * The gate of the parity ledger (PLDG-02): each row has a valid state, the tables of the code agree
 * with it, and the pages are current. It only reads files of the repository and uses no network.
 */

const DEFAULT_ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

const CODE = "extensions/pi-claude-marketplace";

const EVENT_PREFIX = "hook.event.";
const KNOWN_EVENTS = [
  `${CODE}/domain/components/hooks/claude-hook-events.ts`,
  "CLAUDE_HOOK_EVENTS",
];
const ADMITTED_EVENTS = [`${CODE}/domain/components/hook-events.ts`, "ADMITTED_EVENT_NAMES"];

const isShipped = ({ state }) => state === "shipped" || state === "shipped-with-limit";

const rowId = (row) => (typeof row?.id === "string" ? row.id : undefined);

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

function areaProblems({ file, rows }) {
  const findings = rows.flatMap((row, index) => {
    const name = rowId(row) ?? `row ${index + 1}`;

    return rowProblems(row).map((problem) => `${name}: ${problem}`);
  });

  return [...findings, ...orderProblems(rows)].map((finding) => `${file}: ${finding}`);
}

function eventProblems(projectRoot, rows) {
  const known = readCodeTable(projectRoot, ...KNOWN_EVENTS);
  const admitted = readCodeTable(projectRoot, ...ADMITTED_EVENTS);
  const states = new Map(
    rows
      .filter((row) => rowId(row)?.startsWith(EVENT_PREFIX))
      .map((row) => [row.id.slice(EVENT_PREFIX.length), row]),
  );

  return [
    // The code can admit an event that its list of known events lacks, and that event needs a row too.
    ...[...known.union(admitted)]
      .filter((name) => !states.has(name))
      .map((name) => `${EVENT_PREFIX}${name}: has no row`),
    ...[...states].flatMap(([name, row]) => {
      if (rowProblems(row).length > 0) {
        return [];
      }

      if (!known.has(name)) {
        return [`${row.id}: is no event of ${KNOWN_EVENTS[1]} in the code`];
      }

      if (isShipped(row) === admitted.has(name)) {
        return [];
      }

      return [
        admitted.has(name)
          ? `${row.id}: is "${row.state}", but ${ADMITTED_EVENTS[1]} in the code admits it`
          : `${row.id}: is "${row.state}", but ${ADMITTED_EVENTS[1]} in the code does not admit it`,
      ];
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

function check(projectRoot) {
  const areas = readLedger(projectRoot);
  const rows = areas.flatMap((area) => area.rows);
  const findings = [
    ...areas.flatMap(areaProblems),
    ...duplicateProblems(areas),
    ...eventProblems(projectRoot, rows),
  ];

  // A row with a wrong shape cannot be rendered.
  return findings.length > 0 ? findings : pageProblems(projectRoot, areas);
}

function main() {
  const { values } = parseArgs({ options: { root: { type: "string", default: DEFAULT_ROOT } } });
  const findings = check(path.resolve(values.root));

  if (findings.length > 0) {
    process.stderr.write(
      `${findings.join("\n")}\nParity gate failed with ${findings.length} finding(s).\n`,
    );
    process.exitCode = 1;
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
