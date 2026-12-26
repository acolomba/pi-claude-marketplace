import { compareVersions } from "./claude-code-download.mjs";

/**
 * What the release check prints, in the log and in the summary of a workflow run (D-CPL3-01). Each
 * text of a download goes through `forLog` or `forSummary` (D-CPL3-08). The runner reads a line that
 * begins with `::` as a command, and `##[` in any place, and a summary is Markdown with HTML.
 */

const MOST_CHARACTERS = 300;
const MOST_LINES = 100;
const BEFORE_CHANGE = 60;

const NAME = /^[A-Za-z][A-Za-z0-9_.*$-]{0,119}$/;

function oneLine(text) {
  const line = text
    .normalize("NFC")
    .replaceAll(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
    .replaceAll(/[\p{Cf}\p{Cs}\p{Co}\p{Cn}]/gu, "")
    .replaceAll(/\s+/g, " ")
    .trim();
  const characters = [...line];

  return characters.length > MOST_CHARACTERS
    ? `${characters.slice(0, MOST_CHARACTERS).join("")} (cut)`
    : line;
}

const forLog = (text) => oneLine(text).replaceAll("##[", "## [");

const forSummary = (text) =>
  oneLine(text)
    .replaceAll(/[!#$&()*:<>@[\\\]_`{|}~"']/g, (character) => `&#${character.codePointAt(0)};`)
    .replaceAll(/www\./gi, (start) => `${start.slice(0, 3)}&#46;`);

const byText = (left, right) => (left < right ? -1 : Number(left > right));

// Both texts of a change, from a little before the place where they part.
function change({ id, before, after }) {
  let place = 0;

  while (place < after.length && after[place] === before[place]) {
    place += 1;
  }

  const start = Math.max(0, place - BEFORE_CHANGE);

  return { name: id, text: `was: ${before.slice(start)}`, more: `is: ${after.slice(start)}` };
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

// The entries of the changelog name a plugin or a part of one, in the singular or the plural.
const PLUGIN_WORDS =
  /\b(?:plugins?|marketplaces?|hooks?|skills?|sub-?agents?|MCP|workflows?|output styles?|frontmatter)\b/i;
const REPAIR = /^(?:\[[^\]]+\] |[A-Z][\w ]{0,25}: )?(?:Fixed|Improved)\b/;

/**
 * The changelog entries after the baseline up to `newest` that name a part of a plugin, for a person
 * to read. They never fail a run (D-CPL3-03).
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
  const repairs = named.length - shown.length;

  return {
    title: `For a person to read: the changelog after ${baseline} up to ${newest}`,
    items: [
      ...shown.map(({ version, entry }) => ({ text: `${version}: ${entry}` })),
      ...(repairs === 0 ? [] : [{ text: `${repairs} entries about repairs` }]),
      ...(named.length === 0 ? [{ text: "no entry names a part of a plugin" }] : []),
      ...(releases[0]?.version === newest
        ? []
        : [{ text: `the changelog has no section for ${newest} yet` }]),
    ],
  };
}

function lines({ items }, show, mark) {
  const shown = items.slice(0, MOST_LINES).map(({ name, text, more }) =>
    [name === undefined ? undefined : mark(name), text, more]
      .filter((part) => part !== undefined)
      .map((part, index) => (index === 0 && name !== undefined ? part : show(part)))
      .join(": "),
  );

  return items.length > MOST_LINES ? [...shown, `and ${items.length - MOST_LINES} more`] : shown;
}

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
      [
        `### ${part.title}`,
        "",
        ...lines(part, forSummary, markName).map((line) => `- ${line}`),
        "",
      ].join("\n"),
    )
    .join("\n");
