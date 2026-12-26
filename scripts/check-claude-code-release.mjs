import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { compareVersions, createReader } from "./claude-code-download.mjs";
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
 * - A row whose id continues a known name is a part of that name, so an invented part passes.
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

function readBaseline(root) {
  const baseline = JSON.parse(readFileSync(path.join(root, BASELINE_FILE), "utf8"));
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

const FAMILY = "hook.event";

// `hook.event.<event>.<part>` is a part of its event.
const eventOf = (id) => id.split(".").slice(0, 3).join(".");

function compare(names, ids) {
  const rows = [...ids].filter((id) => id.startsWith(`${FAMILY}.`));

  return [
    { title: "The ledger lacks a row for", items: [...names].filter((id) => !ids.has(id)) },
    {
      title: "The release lacks a name for the row",
      items: rows.filter((id) => !names.has(eventOf(id))),
    },
  ].filter(({ items }) => items.length > 0);
}

// The Agent SDK follows a release of Claude Code within hours, so nothing else is judged.
const lateSection = (now, claudeCode) => ({
  title: "Run the check again later",
  items: [
    `The Agent SDK for Claude Code ${claudeCode} is not published yet. The newest one, ${now.version}, describes ${now.claudeCode}`,
  ],
});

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
  const [claudeCode, now] = await Promise.all([
    reader.newestClaudeCode(),
    reader.newestSdk().then(reader.sdk),
  ]);
  const sections =
    compareVersions(now.claudeCode, claudeCode) < 0
      ? [lateSection(now, claudeCode)]
      : compare(readTypes(now)[FAMILY](), new Set(states.keys()));
  const count = sections.reduce((sum, { items }) => sum + items.length, 0);

  process.stdout.write(
    `${[
      `Claude Code ${now.claudeCode} with the Agent SDK ${now.version}: ${count} finding(s). The baseline is Claude Code ${baseline.claudeCode}, read on ${baseline.read}.`,
      ...sections.flatMap(({ title, items }) => [
        `${title}:`,
        ...items.map((item) => `  - ${item}`),
      ]),
    ].join("\n")}\n`,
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
