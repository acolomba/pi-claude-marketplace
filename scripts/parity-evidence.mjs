import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import ts from "typescript";

/**
 * The readers of what the parity gate compares a ledger row with: scenarios, decisions,
 * requirements, and the tables of the code (PLDG-02). A reader throws when it finds less than a
 * working reader must find, because an empty result would let the gate judge nothing (D-CPL1-07).
 */

const FEATURE_ROOT = "features";
const PROFILES_FILE = "cucumber.json";
const DECISIONS_FILE = ".planning/PROJECT.md";
export const REQUIREMENTS_FILE = ".planning/REQUIREMENTS.md";

const FLOORS = { scenarios: 1000, decisions: 100 };

function atLeast(floor, entries, what) {
  if (entries.size < floor) {
    throw new Error(`the reader found ${entries.size} ${what}, fewer than ${floor}`);
  }

  return entries;
}

// The parser belongs to cucumber, so it is loaded through cucumber and not named as a dependency.
const cucumberRequire = createRequire(import.meta.resolve("@cucumber/cucumber"));
const { AstBuilder, compile, GherkinClassicTokenMatcher, Parser } =
  cucumberRequire("@cucumber/gherkin");
const { IdGenerator } = cucumberRequire("@cucumber/messages");
const { parse: parseTags } = cucumberRequire("@cucumber/tag-expressions");

const cellTexts = (rows) => rows.flatMap((row) => row.cells.map((cell) => cell.value));

function stepTexts(step) {
  return [step.text, step.docString?.content ?? "", ...cellTexts(step.dataTable?.rows ?? [])];
}

function scenarioTexts(scenario) {
  const examples = scenario.examples.flatMap(({ tableHeader, tableBody }) =>
    cellTexts(tableHeader === undefined ? [] : [tableHeader, ...tableBody]),
  );

  return [scenario.name, ...scenario.steps.flatMap(stepTexts), ...examples];
}

// The scenarios of a feature or a rule, each with the steps of every Background that it runs.
function collectScenarios(children, inherited) {
  const background = [
    ...inherited,
    ...children.flatMap((child) => child.background?.steps ?? []).flatMap(stepTexts),
  ];

  return children.flatMap(({ rule, scenario }) => {
    if (rule !== undefined) {
      return collectScenarios(rule.children, background);
    }

    return scenario === undefined
      ? []
      : [
          {
            id: scenario.id,
            title: scenario.name,
            text: [...background, ...scenarioTexts(scenario)].join("\n"),
          },
        ];
  });
}

function parseFeature(file, content) {
  const parser = new Parser(
    new AstBuilder(IdGenerator.incrementing()),
    new GherkinClassicTokenMatcher(),
  );

  try {
    return parser.parse(content);
  } catch (cause) {
    throw new Error(`${file}: is not Gherkin (${cause.message})`, { cause });
  }
}

// The ids of the scenarios with at least one case that a profile runs. A scenario with no steps, and
// an outline with no example row, has none.
function runningIds(file, document, profiles) {
  const cases = compile(document, file, IdGenerator.incrementing()).filter(
    ({ steps, tags }) =>
      steps.length > 0 &&
      profiles.some((profile) => profile.evaluate(tags.map(({ name }) => name))),
  );

  return new Set(cases.map(({ astNodeIds }) => astNodeIds[0]));
}

/**
 * The scenarios by citation, `<feature file> :: <title>`, each with its text and whether it ever
 * runs. Two scenarios of a file can have one title, so each citation has a list.
 */
export function readScenarios(projectRoot) {
  const configuration = JSON.parse(readFileSync(path.join(projectRoot, PROFILES_FILE), "utf8"));
  const profiles = Object.values(configuration).map(({ tags = "" }) => parseTags(tags));
  const scenarios = new Map();

  for (const name of readdirSync(path.join(projectRoot, FEATURE_ROOT), { recursive: true })) {
    if (!name.endsWith(".feature")) {
      continue;
    }

    const file = `${FEATURE_ROOT}/${name.split(path.sep).join("/")}`;
    const document = parseFeature(file, readFileSync(path.join(projectRoot, file), "utf8"));
    const running = runningIds(file, document, profiles);

    for (const { id, title, text } of collectScenarios(document.feature?.children ?? [], [])) {
      const key = `${file} :: ${title}`;
      const scenario = { text, runs: running.has(id) };
      scenarios.set(key, [...(scenarios.get(key) ?? []), scenario]);
    }
  }

  return atLeast(FLOORS.scenarios, scenarios, `scenarios under ${FEATURE_ROOT}/`);
}

// The IDs at the start of the first cell: `D-PG7-01/02/03`, `D-12-01..03`, `D-PG6-13 to D-PG6-17`,
// `D-PL3-04 / D-PL3-05`, and `D-P3-01, D-P3-02`.
const ONE_ID = String.raw`[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9.]+?)*-(?:[A-Z]?\d+[a-z]?|[A-Z])`;
const ID_SEPARATOR = String.raw`(?:\.\.|/| / |, | to )`;
const LEADING_IDS = new RegExp(
  String.raw`^${ONE_ID}(?:${ID_SEPARATOR}(?:${ONE_ID}|\d+[a-z]?))*(?![A-Za-z0-9./-])`,
);
const ANY_ID = new RegExp(String.raw`(?<![A-Za-z0-9-])${ONE_ID}(?![A-Za-z0-9-])`, "g");

// The IDs of a range after its first one. Of a range that does not count up in one family, only the
// last ID is known, so a row that cites an ID between the two is refused.
function numberedIds(first, last) {
  const [from, to] = [first, last].map((id) => /^(?<stem>.*?)(?<digits>\d+)$/.exec(id)?.groups);

  if (from === undefined || from.stem !== to?.stem || Number(from.digits) > Number(to.digits)) {
    return [last];
  }

  return Array.from(
    { length: Number(to.digits) - Number(from.digits) },
    (_, index) =>
      `${from.stem}${String(Number(from.digits) + index + 1).padStart(from.digits.length, "0")}`,
  );
}

function decisionIds(cell) {
  const lead = LEADING_IDS.exec(cell)?.[0] ?? "";
  const ids = [];

  // The capture group keeps the separators, at the odd places.
  const parts = lead.split(/(\.\.|\/| \/ |, | to )/).map((part) => part.trim());

  for (let index = 0; index < parts.length && lead !== ""; index += 2) {
    const previous = ids.at(-1);
    const id = /^\d/.test(parts[index])
      ? previous.replace(/\d+[a-z]?$/, parts[index])
      : parts[index];
    const isRange = parts[index - 1] === ".." || parts[index - 1] === "to";
    ids.push(...(isRange ? numberedIds(previous, id) : [id]));
  }

  return { ids, rest: cell.slice(lead.length) };
}

// What stands before the first colon or parenthesis: the IDs, and words such as `amended`.
const leadOf = (cell) => /^[^:(]*/.exec(cell)[0];

// Where a decision comes from, in the words after its IDs: the lead, and the parenthesis right after
// it or after a title in bold, as in `**D-90-05: a title** (...)`. With no such parenthesis, the title
// can say it.
function originNote(rest) {
  const lead = leadOf(rest);
  const start = /^[^:(]*(?::(?:(?!\*\*).)*\*\* ?)?\(/.exec(rest)?.[0].length;

  if (start === undefined) {
    return rest.slice(0, Math.max(rest.lastIndexOf("**"), lead.length));
  }

  let depth = 1;
  let end = start;

  while (end < rest.length && depth > 0) {
    depth += { "(": 1, ")": -1 }[rest[end]] ?? 0;
    end += 1;
  }

  return `${lead}; ${rest.slice(start, end - 1)}`;
}

const STATUS =
  /^(?<mark>✓ Good|✓ User (?:decided|accepted)|-- Locked)(?: \((?<detail>(?:[^()]|\([^()]*\))*)\))?(?<tail>[.;].*)?$/;
const APPROVAL =
  /^(?:(?:maintainer|user) (?:decisions?(?: \d+ to \d+ of)?|review)(?: on)?|(?:confirmed|accepted|decided|approved) by the (?:maintainer|user)(?: review)?(?: on)?) \d{4}-\d{2}-\d{2}\b/;
// An amendment has a decision row of its own. Any other text after the status is unknown.
const KNOWN_TAIL = /^(?:\.(?: Amended .*)?)?$/;
const ENDED =
  /\b(?:superseded|reversed|deferred|rejected|revoked|replaced by|no longer (?:applies|holds|stands)|not any ?more)\b|(?:^\W*|[,;] )withdrawn\b/i;
const WAITS =
  /\bpending\b|\bawait(?:s|ing)\b|\bun(?:confirmed|reviewed|approved)\b|\bnot (?:yet )?(?:been )?(?:confirmed|reviewed|approved)\b|\bdid not (?:confirm|approve)\b|\bto be (?:confirmed|reviewed|approved)\b|\bwithout (?:the )?(?:maintainer|user)\b/i;
// Agents are also a subject of the decisions, so the bare word names no author.
const AGENT =
  /\bautonomous(?:ly)?\b|\borchestrator\b|\bdiscuss decision\b|\bproposed\b|\brecommended answer\b|\bby (?:an? |the )?(?:(?:sub)?agent|planner|executor|parent|Claude(?! Code))\b|\bagent(?:'s)? (?:decision|choice)\b/i;

const isApproved = (note) => note.split(/[,;] /).some((clause) => APPROVAL.test(clause.trim()));

const ENDED_WHOLE = "was superseded, reversed, rejected, or deferred";
const ENDED_PART = "was superseded, reversed, rejected, or deferred in part";
const WAITING = "waits for the maintainer's review";
const UNCONFIRMED = "was made by an agent, and nobody confirmed it";
const NO_AUTHOR = "does not say that the maintainer made or confirmed it";
const unknownStatus = (status) =>
  `has a status that the gate does not know: "${status.slice(0, 60)}"`;

// The status names no author, so the words of the first cell decide.
function originProblem(origin) {
  if (ENDED.test(origin)) {
    return ENDED_WHOLE;
  }

  if (WAITS.test(origin)) {
    return WAITING;
  }

  if (isApproved(origin)) {
    return undefined;
  }

  return AGENT.test(origin) ? UNCONFIRMED : NO_AUTHOR;
}

/** Why a decision is no evidence, or undefined when the maintainer or the user stands behind it. */
export function decisionProblem({ lead, origin, status }) {
  if (status === "") {
    return "has no status";
  }

  if (ENDED.test(lead) || /^\W*(?:superseded|reversed|deferred)\b/i.test(status)) {
    return ENDED_WHOLE;
  }

  const parts = STATUS.exec(status)?.groups;

  if (parts === undefined) {
    return unknownStatus(status);
  }

  const { mark, detail = "", tail = "" } = parts;
  const words = `${detail} ${tail}`;

  // A detail can say that a request to another project was withdrawn, and the decision still stands.
  if (ENDED.test(words) || /\bwithdrawn\b/i.test(tail)) {
    return ENDED_PART;
  }

  if (WAITS.test(words)) {
    return WAITING;
  }

  if (!KNOWN_TAIL.test(tail)) {
    return unknownStatus(status);
  }

  if (mark.startsWith("✓ User") || isApproved(detail)) {
    return undefined;
  }

  if (AGENT.test(words)) {
    return UNCONFIRMED;
  }

  return detail === "" ? originProblem(origin) : unknownStatus(status);
}

// A row that names a known decision in a form that the reader does not take can be the one that ends
// it, so the reader fails on it.
function assertEachRead(decisions, leads) {
  for (const { line, ids, lead } of leads) {
    const missed = lead.match(ANY_ID)?.find((id) => decisions.has(id) && !ids.includes(id));

    if (missed !== undefined) {
      throw new Error(
        `${DECISIONS_FILE}:${line}: names ${missed} before its first colon or parenthesis, in a form that the gate cannot read`,
      );
    }
  }
}

/** The rows of the Key Decisions table by ID. Two rows can hold one ID, so each ID has a list. */
export function readDecisions(projectRoot) {
  const lines = readFileSync(path.join(projectRoot, DECISIONS_FILE), "utf8").split("\n");
  const start = lines.indexOf("## Key Decisions");
  const decisions = new Map();
  const leads = [];

  for (let index = start + 1; start !== -1 && index < lines.length; index += 1) {
    if (lines[index].startsWith("## ")) {
      break;
    }

    // A pipe in a code span also splits a cell, as on GitHub. Only the first and last cell count.
    const cells = lines[index].split(/(?<!\\)\|/).slice(1, -1);
    const first = (cells[0] ?? "").trim().replace(/^[*_`]+/, "");
    const { ids, rest } = decisionIds(first);
    leads.push({ line: index + 1, ids, lead: leadOf(first) });
    const row = {
      line: index + 1,
      lead: leadOf(rest),
      origin: originNote(rest),
      status: cells.length < 3 ? "" : cells.at(-1).trim(),
    };

    for (const id of ids) {
      decisions.set(id, [...(decisions.get(id) ?? []), row]);
    }
  }

  assertEachRead(decisions, leads);

  return atLeast(FLOORS.decisions, decisions, `decisions in ${DECISIONS_FILE}`);
}

/**
 * Whether each requirement is checked off, as a list with one entry for each line that holds the ID.
 * With no active milestone, there is no file and no entry.
 */
export function readRequirements(projectRoot) {
  const absolutePath = path.join(projectRoot, REQUIREMENTS_FILE);

  if (!existsSync(absolutePath)) {
    return new Map();
  }

  const content = readFileSync(absolutePath, "utf8").replaceAll(/<!--[\s\S]*?(?:-->|$)/g, "");
  const requirements = new Map();

  for (const [, mark, id] of content.matchAll(
    /^ *[-*+] \[([ xX])\] \*\*([A-Z][A-Z0-9]*-\d+)\*\*: /gm,
  )) {
    requirements.set(id, [...(requirements.get(id) ?? []), mark !== " "]);
  }

  return atLeast(1, requirements, `requirements in ${REQUIREMENTS_FILE}`);
}

// What a constant holds under `as const`, `satisfies`, `new Set(...)`, and `Object.freeze(...)`.
function bareValue(node) {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return bareValue(node.expression);
  }

  const isWrapper =
    (ts.isNewExpression(node) && node.expression.getText() === "Set") ||
    (ts.isCallExpression(node) && node.expression.getText() === "Object.freeze");

  return isWrapper && node.arguments?.length === 1 ? bareValue(node.arguments[0]) : node;
}

function readConstant(projectRoot, file, name) {
  const source = readFileSync(path.join(projectRoot, file), "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.ESNext, true);
  const constant = tree.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .find((declaration) => declaration.name.getText() === name);

  if (constant?.initializer === undefined) {
    throw new Error(`${file} has no constant ${name}, which the gate compares with the ledger`);
  }

  return bareValue(constant.initializer);
}

/** Reads a text constant without running the extension. */
export function readCodeText(projectRoot, file, name) {
  const value = readConstant(projectRoot, file, name);
  if (!ts.isStringLiteralLike(value)) {
    throw new Error(`${file}: ${name} is not a text constant`);
  }

  return value.text;
}

/** The texts of the list constant `name` in `file`, read from the syntax tree. */
export function readCodeTable(projectRoot, file, name) {
  const value = readConstant(projectRoot, file, name);

  if (!ts.isArrayLiteralExpression(value) || !value.elements.every(ts.isStringLiteralLike)) {
    throw new Error(`${file}: ${name} is not a plain list of texts, so the gate cannot read it`);
  }

  return atLeast(1, new Set(value.elements.map((element) => element.text)), `names in ${name}`);
}
