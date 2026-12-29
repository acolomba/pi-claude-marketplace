import { compareVersions } from "./claude-code-download.mjs";

/**
 * What the release check prints, in the log and in the summary of a workflow run (D-CPL3-01). Each
 * text of a download goes through `forLog` or `forSummary` (D-CPL3-08). The runner reads a line that
 * begins with `::` as a command, and `##[` in any place. It also makes an annotation of a line in the
 * form of ESLint, `file: line 1, col 1, Error - text (rule)`, because `actions/setup-node` asks for
 * that. A summary is Markdown with HTML.
 *
 * The log holds each text whole. A summary has a size limit, so it cuts a long text or list, says so,
 * and names the log.
 */

const MOST_CHARACTERS = 300;
const MOST_LINES = 100;
const AROUND_CHANGE = 60;
const REST = "in the log of this run";

const NAME = /^[A-Za-z][A-Za-z0-9_.*$-]{0,119}$/;

const oneLine = (text) =>
  text
    .normalize("NFC")
    .replaceAll(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
    .replaceAll(/[\p{Cf}\p{Cs}\p{Co}\p{Cn}]/gu, "")
    .replaceAll(/\s+/g, " ")
    .trim();

function cut(line) {
  const characters = [...line];
  const left = characters.length - MOST_CHARACTERS;

  return left > 0
    ? `${characters.slice(0, MOST_CHARACTERS).join("")} (${left} more characters ${REST})`
    : line;
}

const forLog = (text) =>
  oneLine(text)
    .replaceAll("##[", "## [")
    .replaceAll(/( line \d+),/g, "$1;");

const forSummary = (text) =>
  cut(oneLine(text))
    .replaceAll(/[!#$&()*:<>@[\\\]_`{|}~"']/g, (character) => `&#${character.codePointAt(0)};`)
    .replaceAll(/www\./gi, (start) => `${start.slice(0, 3)}&#46;`);

const byText = (left, right) => (left < right ? -1 : Number(left > right));

// The number of characters that two texts have in common, from the start of each.
function sameStart(one, two) {
  let count = 0;

  while (count < Math.min(one.length, two.length) && one[count] === two[count]) {
    count += 1;
  }

  return count;
}

const backwards = (text) => text.split("").reverse();

// Both texts of a change, from a little before the first place where they part to a little after the
// last one. `...` stands for what is the same in both.
function change({ id, before, after }) {
  const same = sameStart(before, after);
  const start = Math.max(0, same - AROUND_CHANGE);
  const sameEnd = sameStart(backwards(before.slice(same)), backwards(after.slice(same)));
  const end = Math.max(0, sameEnd - AROUND_CHANGE);
  const part = (text) =>
    [start > 0 ? "..." : "", text.slice(start, text.length - end), end > 0 ? "..." : ""].join("");

  return { name: id, text: `was: ${part(before)}`, more: `is: ${part(after)}` };
}

/** The part of a report with a title and one line for each item, in the order of the names. */
const section = (title, items) => ({
  title,
  items: items.toSorted((left, right) => byText(left.name ?? "", right.name ?? "")),
});

const names = (ids) => ids.map((name) => ({ name }));

/** The findings of a run, one section for each kind. A kind with no finding gives no section. */
export function findingSections({ unread, noRow, noName, changed, stale }) {
  return [
    section(
      "The check could not read",
      unread.map((text) => ({ text })),
    ),
    section("The ledger lacks a row for", names(noRow)),
    section("The release lacks a name for the row", names(noName)),
    section("The text in the SDK changed for the row", changed.map(change)),
    section(
      "An entry of scripts/claude-code-release.json is not right any more",
      stale.map(({ id, why }) => ({ name: id, text: why })),
    ),
  ].filter(({ items }) => items.length > 0);
}

// The entries of the changelog name a plugin or a part of one, in the singular or the plural. Some
// products of Anthropic and of others have the word "agent" in their names.
const PLUGIN_WORDS =
  /\b(?:plugins?|marketplaces?|hooks?|skills?|(?:sub-?|(?<!user[ -]))agents?(?! (?:Platform|SDK|view))|(?:slash|custom) commands?|MCP|LSP|monitors?|channels?|mods?|themes?|workflows?|output styles?|frontmatter)\b/i;
const REPAIR = /^(?:\[[^\]]+\] |[A-Z][\w ]{0,25}: )?Fixed\b/;

const counted = (count, text) => (count === 0 ? [] : [{ text: `${count} ${text}` }]);

/**
 * The changelog entries after the baseline up to `newest` that name a part of a plugin, for a person
 * to read, and whether the changelog has the section of `newest`. They never fail a run (D-CPL3-03).
 */
export function changelogSection(text, baseline, newest) {
  const releases = text
    .split(/^## /m)
    .slice(1)
    .map((part) => ({
      version: /^\S*/.exec(part)[0],
      entries: part.split(/^- /m).slice(1),
    }))
    .filter(
      ({ version }) =>
        /^\d+\.\d+\.\d+$/.test(version) &&
        compareVersions(version, baseline) > 0 &&
        compareVersions(version, newest) <= 0,
    );
  const named = releases.flatMap(({ version, entries }) =>
    entries.filter((entry) => PLUGIN_WORDS.test(entry)).map((entry) => ({ version, entry })),
  );
  const shown = named.filter(({ entry }) => !REPAIR.test(entry));
  const all = releases.flatMap(({ entries }) => entries).length;
  const hasNewest = releases[0]?.version === newest;

  return {
    title: `For a person to read: the changelog after ${baseline} up to ${newest}`,
    items: [
      ...shown.map(({ version, entry }) => ({ text: `${version}: ${entry}` })),
      ...counted(named.length - shown.length, 'entries that begin with "Fixed" and are not shown'),
      ...counted(
        all - named.length,
        "entries that hold none of the words that the check looks for",
      ),
      ...(hasNewest ? [] : [{ text: `the changelog has no section for ${newest} yet` }]),
    ],
    hasNewest,
  };
}

const lines = ({ items }, show, mark) =>
  items.map(({ name, text, more }) =>
    [name === undefined ? undefined : mark(name), text, more]
      .filter((part) => part !== undefined)
      .map((part, index) => (index === 0 && name !== undefined ? part : show(part)))
      .join(": "),
  );

const summaryLines = ({ items }) => [
  ...lines({ items: items.slice(0, MOST_LINES) }, forSummary, markName),
  ...counted(Math.max(0, items.length - MOST_LINES), `more ${REST}`).map(({ text }) => text),
];

/** The report as lines of the log. No line begins with a text of a download. */
export const logText = (sections) =>
  sections
    .flatMap((part) => [
      `${part.title}:`,
      ...lines(part, forLog, forLog).map((line) => `  - ${line}`),
    ])
    .join("\n");

const markName = (name) => (NAME.test(name) ? `\`${name}\`` : forSummary(name));

/** The report as Markdown for the summary of a workflow run. */
export const summaryText = (sections) =>
  sections
    .map((part) =>
      [`### ${part.title}`, "", ...summaryLines(part).map((line) => `- ${line}`), ""].join("\n"),
    )
    .join("\n");
