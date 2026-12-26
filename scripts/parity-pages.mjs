/** The generated pages of the parity ledger: one for each area, and an index (D-CPL1-06). */

export const PAGE_ROOT = "docs/parity";

// The order of the sections: what a reader looks for first is what does not work. An open row can also
// work with no scenario that proves it, so its words do not say that nothing works (D-CPL2-03).
const STATE_WORDS = {
  open: [
    "Open",
    "This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it.",
  ],
  "shipped-with-limit": [
    "Works, with a limit",
    "It works, but not in every case. Each limit has a reason: a gap, a decision, or a requirement that will close it.",
  ],
  gap: [
    "Not possible today",
    "No public API of Pi or of a companion extension lets the extension carry this or build it.",
  ],
  deferred: ["Deferred", "The maintainer put this off. It does not count as closed."],
  declined: ["Declined", "The maintainer decided against this."],
  "not-applicable": [
    "Not applicable",
    "This has no meaning for a plugin on Pi, and the maintainer approved that answer.",
  ],
  shipped: ["Works", "It works, and the behavioral scenarios of the row run it."],
};

const GENERATED =
  "<!-- Generated from the ledger files under parity/ by `npm run parity:render`. Do not edit. -->";

const HOW_TO_CHANGE =
  "This page is generated from the ledger files under `parity/`. To change it, edit the ledger and run `npm run parity:render`.";

// Texts hold placeholders such as `<event>`, which a page must not read as HTML.
const literal = (value) => value.replaceAll(/[\\`*_[\]<~]|&(?=#?\w+;)/g, String.raw`\$&`);

// A code span of one backtick, or a URL. Everything else of a text is no Markdown, so a page shows it
// as it stands in the row.
const MARKED = /((?<!`)`[^`]+`(?!`)|https?:\/\/[^\s<>`]*[\w/])/;

const prose = (value) =>
  value
    .split(MARKED)
    .map((part, index) => {
      if (index % 2 === 0) {
        return literal(part);
      }

      return part.startsWith("`") ? part : `<${part}>`;
    })
    .join("");

// A pipe ends a cell, in a code span too.
const table = (head, rows) =>
  [head, head.map(() => "---"), ...rows]
    .map((cells) => cells.map((cell) => cell.replaceAll("|", String.raw`\|`)))
    .map((cells) => `| ${cells.join(" | ")} |`)
    .join("\n");

function scenarioLink(citation) {
  const [file, title] = citation.split(/ :: (.*)/s);

  return `[${literal(title)}](../../${file})`;
}

const gapText = ({ package: name, version, missing, read }) =>
  `${name} ${version} lacks this: ${prose(missing)} (read: ${prose(read)})`;

function limitText({ text, gap, decision, requirement }) {
  const reason = gap === undefined ? (decision ?? requirement) : gapText(gap);

  return `${prose(text)} Reason: ${reason}`;
}

function evidence(row) {
  const parts = [
    ...(row.limits ?? []).map(limitText),
    row.why === undefined ? undefined : prose(row.why),
    ...(row.gaps ?? []).map(gapText),
    row.requirement,
    row.decision,
  ].filter((part) => part !== undefined);

  return [...parts, ...(row.scenarios ?? []).map(scenarioLink)].join("<br>");
}

// The version at which the behavior was read, and where.
const versionText = ({ claudeCode, source }) =>
  source.startsWith("https://") ? `[${claudeCode}](${source})` : `${claudeCode} (\`${source}\`)`;

const ledgerRow = (row) => [
  `\`${row.id}\``,
  [row.capability, row.note]
    .filter((part) => part !== undefined)
    .map(prose)
    .join(" "),
  evidence(row),
  versionText(row),
];

function areaPage({ title, about, rows }) {
  const sections = Object.entries(STATE_WORDS).flatMap(([state, [words, meaning]]) => {
    const own = rows.filter((row) => row.state === state);

    return own.length === 0
      ? []
      : [
          `## ${words} (${own.length})`,
          meaning,
          table(["Id", "Capability", "Evidence", "Claude Code"], own.map(ledgerRow)),
        ];
  });

  return (
    [GENERATED, `# ${prose(title)}`, prose(about), HOW_TO_CHANGE, ...sections].join("\n\n") + "\n"
  );
}

function indexPage(areas) {
  const states = Object.keys(STATE_WORDS);
  const counts = areas.map(({ name, title, rows }) => [
    `[${prose(title)}](${name}.md)`,
    ...states.map((state) => String(rows.filter((row) => row.state === state).length)),
  ]);

  return (
    [
      GENERATED,
      "# Parity with Claude Code",
      HOW_TO_CHANGE,
      "## States",
      table(["State", "Meaning"], Object.values(STATE_WORDS)),
      "## Rows in each state",
      table(["Area", ...Object.values(STATE_WORDS).map(([words]) => words)], counts),
    ].join("\n\n") + "\n"
  );
}

/** The content of every page by its path in the repository. */
export function renderPages(areas) {
  return new Map([
    [`${PAGE_ROOT}/README.md`, indexPage(areas)],
    ...areas.map((area) => [`${PAGE_ROOT}/${area.name}.md`, areaPage(area)]),
  ]);
}
