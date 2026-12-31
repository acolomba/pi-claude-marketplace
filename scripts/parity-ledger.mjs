import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import Type from "typebox";
import { Compile } from "typebox/compile";

/**
 * The shape of the parity ledger and its loader (PLDG-01, D-CPL1-01, D-CPL1-06). Each file under
 * `parity/` holds the rows of one area. Each state has one closed shape, so a row with a field that
 * its state does not have is refused.
 */

const LEDGER_ROOT = "parity";

// The file gives its page the name. The name readme is the page of the index on a disk that ignores
// case.
const AREA_NAME = /^(?!readme\.)[a-z0-9-]+\.json$/;

// One line. A carriage return ends a line of Markdown too, so it would break a table row.
const LINE = String.raw`\S(?:[^\r\n]*\S)?`;

// A table takes a backslash before a pipe as the mark of the pipe, so a code span cannot show the two.
const NO_MARKED_PIPE = String.raw`(?!.*\\\|)`;

// The ledger is public. A home folder names a person, and an address can hold a password.
const NOTHING_PRIVATE = String.raw`(?!.*(?:/home/|/Users/|://[^/\s]*@))`;

const text = Type.String({ pattern: `^${NO_MARKED_PIPE}${NOTHING_PRIVATE}${LINE}$` });
const version = Type.String({ pattern: String.raw`^\d+\.\d+\.\d+$` });
const decision = Type.String({ pattern: String.raw`^[A-Z][A-Za-z0-9.]*(?:-[A-Za-z0-9.]+)+$` });
const requirement = Type.String({ pattern: String.raw`^[A-Z][A-Z0-9]*-\d+$` });
const scenario = Type.String({
  pattern: String.raw`^features/(?:[a-z-]+/)+[a-z0-9-]+\.feature :: ` + `${LINE}$`,
});

// A page shows the target of a link, or a text in a code span. \x60 is the backtick.
const SOURCE = String.raw`(?:https://[^\s()]+|sdk\.d\.ts#[^\s\x60]+|binary:[^\r\n\x60]+)`;
const source = Type.String({ pattern: `^${NO_MARKED_PIPE}${NOTHING_PRIVATE}${SOURCE}$` });

const closed = { additionalProperties: false };

const gap = Type.Object(
  {
    package: Type.Enum([
      "@earendil-works/pi-coding-agent",
      "pi-subagents",
      "pi-mcp-adapter",
      "@quintinshaw/pi-dynamic-workflows",
    ]),
    version,
    missing: text,
    read: text,
  },
  closed,
);

// `text` and exactly one reason, so two properties.
const limit = Type.Object(
  {
    text,
    gap: Type.Optional(gap),
    decision: Type.Optional(decision),
    requirement: Type.Optional(requirement),
  },
  { ...closed, minProperties: 2, maxProperties: 2 },
);

const list = (item) => Type.Array(item, { minItems: 1, uniqueItems: true });

function rowShape(state, evidence) {
  return Compile(
    Type.Object(
      {
        id: Type.String({
          pattern: String.raw`^[a-z]+\.[a-z][A-Za-z0-9-]*(?:\.[A-Za-z0-9_*$-]+)*$`,
        }),
        capability: text,
        state: Type.Literal(state),
        ...evidence,
        note: Type.Optional(text),
        claudeCode: version,
        source,
      },
      closed,
    ),
  );
}

const STATES = {
  open: rowShape("open", { requirement }),
  "shipped-with-limit": rowShape("shipped-with-limit", {
    scenarios: list(scenario),
    limits: list(limit),
  }),
  gap: rowShape("gap", { gaps: list(gap) }),
  deferred: rowShape("deferred", { decision }),
  declined: rowShape("declined", { decision }),
  "not-applicable": rowShape("not-applicable", { decision, why: text }),
  shipped: rowShape("shipped", { scenarios: list(scenario) }),
};

// `about` says in one line what a row of the area covers.
const AREA_FILE = Compile(
  Type.Object(
    { title: text, about: text, rows: Type.Array(Type.Unknown(), { minItems: 1 }) },
    closed,
  ),
);

const quoted = (names) => names.map((name) => `"${name}"`).join(", ");

const PATTERN_WORDS = {
  version: "is not a version of three numbers, such as 2.1.358",
  claudeCode: "is not a version of three numbers, such as 2.1.358",
  decision: "is not a decision ID, such as D-CPL-01",
  requirement: "is not a requirement ID, such as PLDG-01",
  scenarios: 'does not have the form "features/<path>/<capability>.feature :: <title>"',
  id: "is not an id, such as hook.event.PreToolUse",
  source:
    'is not a docs URL, "sdk.d.ts#<type>", or "binary:<text>", or holds a character that a page cannot show there',
};

const reasonNeeded = () => "needs its text and one reason: a gap, a decision, or a requirement";

const WORDS = {
  required: ({ params }) => `lacks ${quoted(params.requiredProperties)}`,
  additionalProperties: ({ params }) =>
    `has ${quoted(params.additionalProperties)}, which does not belong there`,
  enum: ({ params }) => `is not one of ${quoted(params.allowedValues)}`,
  minItems: () => "is empty",
  uniqueItems: () => "names one thing twice",
  type: ({ params }) => `is not of the type ${params.type}`,
  minProperties: reasonNeeded,
  maxProperties: reasonNeeded,
  pattern: ({ instancePath }) => {
    const field = instancePath
      .split("/")
      .filter((part) => part !== "" && !/^\d+$/.test(part))
      .at(-1);

    return (
      PATTERN_WORDS[field] ??
      String.raw`is not one line of text, or holds "\|", which a table cannot show, a home folder, or an address with a user name`
    );
  },
};

function shapeProblem(error) {
  const place = error.instancePath.slice(1).replaceAll("/", ".");
  const words = WORDS[error.keyword]?.(error) ?? error.message;

  return place === "" ? words : `${place} ${words}`;
}

/** Why `value` does not have the shape, in the words of a maintainer. */
function shapeProblems(shape, value) {
  // typebox reports a refused property a second time, under the keyword "boolean".
  return shape
    .Errors(value)
    .filter((error) => error.keyword !== "boolean")
    .map(shapeProblem);
}

/** Why `row` is no valid row, or an empty list. */
export function rowProblems(row) {
  if (typeof row !== "object" || row === null) {
    return ["is not an object"];
  }

  const { state } = row;

  if (state === undefined) {
    return [`has no state. The states are ${quoted(Object.keys(STATES))}`];
  }

  if (typeof state !== "string" || !Object.hasOwn(STATES, state)) {
    return [
      `has the state ${JSON.stringify(state)}, which does not exist. The states are ${quoted(Object.keys(STATES))}`,
    ];
  }

  return shapeProblems(STATES[state], row);
}

function parseJson(file, content) {
  try {
    return JSON.parse(content);
  } catch (cause) {
    throw new Error(`${file}: is not JSON (${cause.message})`, { cause });
  }
}

// JSON.parse keeps the last of two equal keys, so a file that holds more than its data has lost some.
function parseWhole(file, content) {
  const data = parseJson(file, content);
  const written = content.replaceAll(/("(?:[^"\\]|\\.)*")|\s+/g, "$1");

  if (written !== JSON.stringify(data)) {
    throw new Error(
      `${file}: holds a key twice in one object, or a text with an escape that JSON does not need`,
    );
  }

  return data;
}

/** The areas of the ledger, one for each file, with the rows as they stand in the file. */
export function readLedger(projectRoot) {
  const files = readdirSync(path.join(projectRoot, LEDGER_ROOT));
  const misplaced = files.find((name) => !AREA_NAME.test(name));

  if (files.length === 0) {
    throw new Error(`${LEDGER_ROOT}/ holds no ledger file`);
  }

  if (misplaced !== undefined) {
    throw new Error(
      `${LEDGER_ROOT}/${misplaced}: is no file of an area, such as ${LEDGER_ROOT}/hook-events.json`,
    );
  }

  return files.sort().map((name) => {
    const file = `${LEDGER_ROOT}/${name}`;
    const area = parseWhole(file, readFileSync(path.join(projectRoot, file), "utf8"));
    const problems = shapeProblems(AREA_FILE, area);

    if (problems.length > 0) {
      throw new Error(`${file}: ${problems.join("; ")}`);
    }

    return { name: name.slice(0, -".json".length), file, ...area };
  });
}
