// The helper of phase 2 for the wrong claims in the documents (PLDG-06, D-CPL2-18).
// It is no gate: npm run check does not run it, and it leaves the project with this folder.
// 02-DOC-METHOD.md says when to use each command.
//
//   node <this file> list <file or folder> ... [--after <heading>] [--from <n>]
//   node <this file> check <file or folder> ... [--after <heading>]
//   node <this file> rows <word> ...
//   node <this file> decisions
//
// 02-DOC-CLAIMS.md and 02-DOC-CLAIMS-MORE.md hold the claims, with line numbers of the commit BASE.
// A place counts as corrected when its old words are gone. That says that somebody changed it, not
// that it is right.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const phase = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(phase, "../../..");

const CLAIM_LISTS = ["02-DOC-CLAIMS.md", "02-DOC-CLAIMS-MORE.md"];
// The commit whose line numbers the lists give.
const BASE = "7b93ee6";
// A longer output does not reach the reader whole.
const MAX_OUTPUT = 24_000;
const MAX_LINE = 900;

// Two claims are faults of the code. Their words go when a requirement corrects the code (D-CPL2-18).
const FAULTS_OF_THE_CODE = [26, 48];
const DECISIONS = ".planning/PROJECT.md";
const BACKLOG = ".planning/BACKLOG.md";

// The compatibility pages use the word for nothing else, so no line of them keeps it. Elsewhere a
// gap can be a space in a text or a hole in a list, so there only the words that blame Pi or a
// companion count. "The Pi gap report" is the name of a draft.
const ANY_GAP = /\bgaps?\b/gi;
const BLAMING_GAP =
  /\b(?:Pi|Pi-side|capability|companion|recorded|adapter|engine|pi-[a-z]+(?:-[a-z]+)*)(?:'s)?(?: capability)? gaps?\b(?! report)/gi;
const COMPATIBILITY_PAGE = /^docs\/[a-z-]+-compatibility\.md$/;
const LIVING =
  /^(?:docs|extensions|features|test|\.planning\/codebase)\/|^\.planning\/BACKLOG\.md$/;

// The sign at the start of a cell that states whether something works.
const STATE_SIGN = /^`?(\u2713|\u2717|\u26a0|--)/;
const HAS_STATES = /^docs\/(?:[a-z-]+-compatibility|env-vars)\.md$/;

// The requirements document under docs/prd/ still changes, so it is no dated report.
const REPORT = /^docs\/(?:research|competitive-analysis)\/|^docs\/prd\/parity-gaps-prd\.md$/;
const LEDGER_LINE = "The parity ledger under `docs/parity/` holds the current state.";

const print = (text) => process.stdout.write(`${text}\n`);
const squeezed = (text) => text.trim().replaceAll(/\s+/g, " ");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

// A reader such as `head` can close the pipe early.
process.stdout.on("error", () => process.exit());

const claimsOf = (name) =>
  readFileSync(path.join(phase, name), "utf8")
    .split("\n")
    .map((line) => line.replace(/^\| /, "").replace(/ \|$/, "").split(" | "))
    .filter((cells) => cells.length === 5 && /^\d+$/.test(cells[0]))
    .map(([number, says, finding, rows, places]) => ({
      number: Number(number),
      says,
      finding,
      rows,
      places: [...places.matchAll(/([a-z ]+): `([^`]+):([\d,]+)`/g)].flatMap(
        ([, kind, file, lines]) =>
          lines.split(",").map((line) => ({
            kind: kind.trim(),
            file: file.replace("EXT/", "extensions/pi-claude-marketplace/"),
            line: Number(line),
          })),
      ),
    }));

// A second entry with the same number adds places to the first one.
const claims = [...Map.groupBy(CLAIM_LISTS.flatMap(claimsOf), ({ number }) => number).values()].map(
  (entries) => ({ ...entries[0], places: entries.flatMap(({ places }) => places) }),
);

// The places that a reader found right: 02-kept/<plan>.json holds [{ claim, file, reason }].
const keptFolder = path.join(phase, "02-kept");
const kept = existsSync(keptFolder)
  ? readdirSync(keptFolder).flatMap((name) =>
      JSON.parse(readFileSync(path.join(keptFolder, name), "utf8")),
    )
  : [];

const ledger = readdirSync(path.join(root, "parity")).flatMap(
  (name) => JSON.parse(read(`parity/${name}`)).rows,
);
const ledgerIds = ledger.map(({ id }) => id);
const familyOf = (id) => id.split(".").slice(0, 2).join(".");
const families = new Set(ledgerIds.map(familyOf));

const isKnownId = (id) =>
  id.endsWith(".*")
    ? ledgerIds.some((known) => known.startsWith(id.slice(0, -1)))
    : ledgerIds.includes(id);

const unknownIds = (line) =>
  [...line.matchAll(/`([a-zA-Z]+\.[\w.*-]+)`/g)]
    .map(([, id]) => id)
    .filter((id) => families.has(familyOf(id)) && !isKnownId(id));

const isComment = (line) => /^(?:\/\/|\/?\*)/.test(line);

// The lines that hold the old words of a place, as [first, last]. A document has a paragraph on one
// line. An item of the backlog is corrected anywhere in the item, a comment anywhere in it, and
// other code from the comment close above it to a few lines below it.
function blockOf(file, lines, index) {
  let first = index;
  let last = index;

  if (file === BACKLOG) {
    while (first > 0 && !lines[first].startsWith("## ")) {
      first -= 1;
    }

    while (last + 1 < lines.length && !lines[last + 1].startsWith("## ")) {
      last += 1;
    }
  } else if (file.endsWith(".ts")) {
    const comment = isComment(lines[index])
      ? index
      : lines.findLastIndex((line, at) => at < index && at >= index - 6 && isComment(line));

    if (comment !== -1) {
      first = comment;
    }

    while (first > 0 && isComment(lines[first - 1])) {
      first -= 1;
    }

    if (comment === index) {
      while (last + 1 < lines.length && isComment(lines[last + 1])) {
        last += 1;
      }
    } else {
      last = Math.min(index + 12, lines.length - 1);
    }
  }

  return [first, last];
}

const oldFiles = new Map();

function oldLinesOf(file) {
  if (!oldFiles.has(file)) {
    oldFiles.set(file, git("show", `${BASE}:${file}`).split("\n").map(squeezed));
  }

  return oldFiles.get(file);
}

// The present line of the old words, or undefined when they are gone.
function presentLine(file, lines, line) {
  const old = oldLinesOf(file);
  const [first, last] = blockOf(file, old, line - 1);
  const block = old.slice(first, last + 1);
  const starts = lines.flatMap((_, index) =>
    block.every((text, offset) => lines[index + offset] === text) ? [index] : [],
  );
  const [nearest] = starts.sort((a, b) => Math.abs(a - first) - Math.abs(b - first));

  return nearest === undefined ? undefined : nearest + (line - 1 - first) + 1;
}

function reportPlaces(text) {
  const head = text.split("\n").slice(0, 12).join("\n");
  const date = /20\d\d-\d\d-\d\d/.exec(head)?.[0] ?? "none";

  return head.includes(LEDGER_LINE)
    ? []
    : [{ line: 1, why: [`no line about the ledger. Date at its top: ${date}`], text: "" }];
}

// The states of a table row, such as "\u2713 \u2717", or an empty text.
const statesOf = (line) =>
  line
    .split("|")
    .slice(2)
    .map((cell) => STATE_SIGN.exec(cell.trim())?.[1] ?? "")
    .join(" ")
    .trim();

// The rows whose state changed. The states stay until the pages take them from the ledger
// (D-CPL2-10). A row is the same row while its first cell keeps its text.
function changedStates(file, lines) {
  const keyOf = (line) => line.split("|")[1].trim();
  const isRow = (line) => line.startsWith("|") && statesOf(line) !== "";
  const old = Map.groupBy(oldLinesOf(file).filter(isRow), keyOf);

  return lines.flatMap((line, index) => {
    const before = isRow(line) ? old.get(keyOf(line)) : undefined;

    return before === undefined || before.some((row) => statesOf(row) === statesOf(line))
      ? []
      : [{ line: index + 1, why: `its state was "${statesOf(before[0])}", and it stays` }];
  });
}

// The names that a link uses for the headings of a page.
const anchorsOf = (text) =>
  text
    .split("\n")
    .filter((line) => /^#{1,6} /.test(line))
    .map((line) =>
      line
        .replace(/^#+ /, "")
        .toLowerCase()
        .replaceAll(/[^\p{L}\p{N} _-]/gu, "")
        .replaceAll(" ", "-"),
    );

// A second heading with the same text has a number at the end of its name.
function brokenLinks(file, line) {
  return [...line.matchAll(/\]\(([\w./-]*)#([^)\s]+)\)/g)]
    .filter(([, page, anchor]) => {
      const target = page === "" ? file : path.join(path.dirname(file), page);

      return (
        existsSync(path.join(root, target)) &&
        !anchorsOf(read(target)).includes(anchor.replace(/-\d$/, "")) &&
        !anchorsOf(read(target)).includes(anchor)
      );
    })
    .map(([, page, anchor]) => `${page}#${anchor}`);
}

function gapWords(file, line) {
  const words = line.replaceAll(/parity-gaps[\w./#-]*/g, "");

  if (file === BACKLOG && line.startsWith("Closed ")) {
    return [];
  }

  return [...words.matchAll(COMPATIBILITY_PAGE.test(file) ? ANY_GAP : BLAMING_GAP)];
}

// What is left to correct in one file, or below one of its headings, from its end to its start, so
// that an edit moves no line that is still to come.
function leftIn(file, heading) {
  const start = heading === undefined ? 0 : read(file).split("\n").indexOf(heading) + 1;

  if (heading !== undefined && start === 0) {
    throw new Error(`${file} has no line "${heading}"`);
  }

  return placesOf(file).filter(({ line }) => line > start);
}

function placesOf(file) {
  const text = read(file);

  if (REPORT.test(file)) {
    return file.startsWith("docs/competitive-analysis/") && text.search(BLAMING_GAP) === -1
      ? []
      : reportPlaces(text);
  }

  const lines = text.split("\n").map(squeezed);
  const left = new Map();
  const add = (line, why, claim) => {
    const entry = left.get(line) ?? { line, why: [], claims: [], text: lines[line - 1] };
    entry.why.push(why);
    entry.claims.push(...(claim === undefined ? [] : [claim]));
    left.set(line, entry);
  };

  for (const claim of claims) {
    const { number } = claim;

    if (
      FAULTS_OF_THE_CODE.includes(number) ||
      kept.some((entry) => entry.claim === number && entry.file === file)
    ) {
      continue;
    }

    for (const { kind, line } of claim.places.filter((place) => place.file === file)) {
      // A heading of a page stands for its section. The place below it is in the lists too.
      const isHeading = file.startsWith("docs/") && oldLinesOf(file)[line - 1].startsWith("#");
      const now =
        isHeading || ["decision", "archive"].includes(kind)
          ? undefined
          : presentLine(file, lines, line);

      if (now !== undefined) {
        add(now, `claim ${number} has its old words`, claim);
      }
    }
  }

  lines.forEach((line, index) => {
    if (LIVING.test(file) && gapWords(file, line).length > 0) {
      add(index + 1, "names a gap");
    }

    for (const id of COMPATIBILITY_PAGE.test(file) ? unknownIds(line) : []) {
      add(index + 1, `names ${id}, which the ledger does not hold`);
    }

    for (const link of HAS_STATES.test(file) ? brokenLinks(file, line) : []) {
      add(index + 1, `links to ${link}, and no heading has that name`);
    }
  });

  for (const { line, why } of HAS_STATES.test(file) ? changedStates(file, lines) : []) {
    add(line, why);
  }

  return [...left.values()].sort((a, b) => b.line - a.line);
}

function filesOf(names) {
  return names.flatMap((name) => {
    const files = git("ls-files", "--", name).split("\n").filter(Boolean);

    if (files.length === 0) {
      throw new Error(`git knows no file ${name}`);
    }

    return files.filter(
      (file) => /\.(?:md|ts|feature)$/.test(file) && !file.startsWith("docs/parity/"),
    );
  });
}

// A long line as its start and the words around each gap that it names.
function shortened(file, text) {
  if (text.length <= MAX_LINE) {
    return text;
  }

  const windows = gapWords(file, text)
    .filter(({ index }) => index > 400)
    .map(({ index }) => `... ${text.slice(index - 200, index + 160)}`);

  return `${text.slice(0, windows.length === 0 ? MAX_LINE : 400)} ${windows.join(" ")} ...`;
}

function printParts(parts, from) {
  let size = 0;

  for (const [index, part] of parts.entries()) {
    if (index < from) {
      continue;
    }

    size += part.length;

    if (size > MAX_OUTPUT && index > from) {
      print(`-- ${parts.length - index} of ${parts.length} are left. Go on with --from ${index}`);

      return;
    }

    print(`${part}\n`);
  }

  print(`-- the end: ${parts.length}`);
}

function list(names, heading, from) {
  const parts = filesOf(names).flatMap((file) =>
    leftIn(file, heading).map(({ line, why, claims: found = [], text }) =>
      [
        `${file}:${line}: ${why.join(", ")}`,
        ...found.map(
          ({ says, finding, rows }) => `  says: ${says}\n  finding: ${finding}\n  rows: ${rows}`,
        ),
        ...(text === "" ? [] : [`  line: ${shortened(file, text)}`]),
      ].join("\n"),
    ),
  );

  printParts(parts, from);
}

function changedDecisions() {
  const now = new Set(read(DECISIONS).split("\n").map(squeezed));

  return claims.flatMap(({ number, places }) =>
    places
      .filter(({ kind, line }) => kind === "decision" && !now.has(oldLinesOf(DECISIONS)[line - 1]))
      .map(
        ({ line }) =>
          `${DECISIONS}: the text of a decision changed (claim ${number}, once line ${line})`,
      ),
  );
}

function check(names, heading) {
  const files = filesOf(names);
  const findings = [
    ...files.flatMap((file) =>
      leftIn(file, heading).map(({ line, why }) => `${file}:${line}: ${why.join(", ")}`),
    ),
    ...(files.includes(DECISIONS) ? changedDecisions() : []),
  ];

  for (const { claim, file, reason } of kept.filter((entry) => files.includes(entry.file))) {
    print(`kept: claim ${claim} in ${file}: ${reason}`);
  }

  if (findings.length > 0) {
    process.stderr.write(`${findings.join("\n")}\n${findings.length} place(s) left\n`);
    process.exitCode = 1;

    return;
  }

  print(`${files.length} file(s): nothing is left`);
}

// The rows of the ledger that hold every word.
function rows(words) {
  const wanted = words.map((word) => word.toLowerCase().replace(/\.\*$/, "."));
  const reasonOf = ({ requirement, decision, gap }) => requirement ?? decision ?? gap.package;

  printParts(
    ledger
      .filter((row) => {
        const text = JSON.stringify(row).toLowerCase();

        return wanted.every((word) => text.includes(word));
      })
      .map((row) =>
        [
          `${row.id}: ${row.state}${row.requirement || row.decision ? `, ${reasonOf(row)}` : ""}`,
          `  ${row.capability}`,
          ...(row.limits ?? []).map((limit) => `  limit (${reasonOf(limit)}): ${limit.text}`),
          ...(row.note === undefined ? [] : [`  note: ${row.note}`]),
        ].join("\n"),
      ),
    0,
  );
}

// The maintainer's list: the decision rows that rest on a claim that the research found wrong.
function decisions() {
  for (const { number, says, finding, places } of claims) {
    const found = places
      .filter(({ kind }) => kind === "decision")
      .map(({ line }) => {
        const text = oldLinesOf(DECISIONS)[line - 1];

        return /\bD-[\dA-Z][\w.-]*\d/.exec(text.slice(0, 160))?.[0] ?? `"${text.slice(0, 90)} ..."`;
      });

    if (found.length > 0) {
      print(`claim ${number}: ${found.join(", ")}\n  says: ${says}\n  finding: ${finding}\n`);
    }
  }
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { after: { type: "string" }, from: { type: "string", default: "0" } },
});
const [command, ...names] = positionals;

if (command === "list" && names.length > 0) {
  list(names, values.after, Number(values.from));
} else if (command === "check" && names.length > 0) {
  check(names, values.after);
} else if (command === "rows" && names.length > 0) {
  rows(names);
} else if (command === "decisions" && names.length === 0) {
  decisions();
} else {
  process.stderr.write(
    "commands: list <file or folder> ..., check <file or folder> ..., rows <word> ..., decisions\n",
  );
  process.exitCode = 1;
}
