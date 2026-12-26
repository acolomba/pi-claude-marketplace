import { CouldNotRead } from "./claude-code-download.mjs";
import { namesBelow } from "./claude-code-pages.mjs";

/**
 * The families of ledger ids that a source lists completely, and their comparison with the ledger
 * (D-CPL3-04, D-CPL3-09).
 *
 * A family has `asks`, the sources whose names each need a row, and `knows`, further sources whose
 * names a row may have. A row that continues a known name, such as
 * `hook.input.PostToolUse.tool_response.Agent`, is a part of that name. Each table has a floor of its
 * own, a little below the number of names that it holds today, so that a source that lost its place
 * does not hide behind another one of the same family (D-CPL3-06). The types have theirs in
 * `claude-code-types.mjs`.
 */

/** The pages of the documentation that the families read. */
export const PAGES = ["hooks"];

// The names of one family that the types of the SDK hold.
const types = (family) => (release) =>
  [...release.namesOf(family).keys()].map((id) => id.slice(family.length + 1));

// The names in the first column of a table, of which there are `floor` at least.
const cells = (page, heading, column, floor) => (release) =>
  namesBelow(release.page(page), { heading, column, floor });

const FAMILIES = [
  { id: "hook.event", asks: [types("hook.event"), cells("hooks", "Hook lifecycle", "Event", 32)] },
];

/** The value of `read`, or nothing and its `CouldNotRead` error as a text in `lost`. */
export function attempt(lost, read) {
  try {
    return read();
  } catch (error) {
    if (!(error instanceof CouldNotRead)) {
      throw error;
    }

    lost.add(error.message);

    return undefined;
  }
}

// A field of every event stands under `*`, so `PostToolUse.continue` has the name `*.continue`.
const isNamed = (name, known) =>
  known.has(name) || known.has(["*", ...name.split(".").slice(1)].join("."));

// A part continues a name whose parts no source lists.
function isPart(name, known) {
  const words = name.split(".");
  const starts = words.slice(1).map((_, index) => words.slice(0, index + 1).join("."));
  const isWhole = (start) => ![...known].some((other) => other.startsWith(`${start}.`));

  return starts.some((start) => known.has(start) && isWhole(start));
}

// `lost` holds an error for each source of the family that could not be read.
function compareFamily(release, ids, family) {
  const { id: prefix, asks = [], knows = [], rowsNeedName = true, hasParts = true } = family;
  const lost = new Set();
  const namesOf = (sources) => sources.flatMap((read) => attempt(lost, () => read(release)) ?? []);
  const asked = new Set(namesOf(asks));
  const known = new Set([...asked, ...namesOf(knows)]);
  const shortId = (id) => id.slice(prefix.length + 1);
  const rows = [...ids].filter((id) => id.startsWith(`${prefix}.`));
  const unnamed = rows.filter((id) => !isNamed(shortId(id), known));
  const noName = unnamed.filter((id) => !hasParts || !isPart(shortId(id), known));

  return {
    family: prefix,
    lost,
    names: asked.size,
    rows: rows.length,
    parts: unnamed.length - noName.length,
    noRow: [...asked].map((name) => `${prefix}.${name}`).filter((id) => !ids.has(id)),
    noName: rowsNeedName ? noName : [],
  };
}

// What is left of `found` without the exceptions, and the exceptions that `found` does not need.
function withoutExceptions(found, exceptions, isUnread) {
  const listed = new Set(exceptions.flatMap(({ ids }) => ids));

  return {
    left: found.filter((id) => !listed.has(id)),
    unused: [...listed].filter((id) => !found.includes(id) && !isUnread(id)),
  };
}

/**
 * Compares the ledger with a release in both directions. `ids` holds the id of each row, and the
 * exceptions are the names and the rows that differ for a known reason. A family with a source that
 * could not be read is not compared (D-CPL3-09). `unread` gives the families of each such error.
 */
export function compareFamilies(release, ids, { namesWithNoRow, rowsWithNoName }) {
  const results = FAMILIES.map((family) => compareFamily(release, ids, family));
  const compared = results.filter(({ lost }) => lost.size === 0);
  const unread = new Map();

  for (const { family, lost } of results) {
    lost.forEach((message) => unread.set(message, [...(unread.get(message) ?? []), family]));
  }

  const isUnread = (id) =>
    results.some(({ family, lost }) => lost.size > 0 && id.startsWith(`${family}.`));
  const names = withoutExceptions(
    compared.flatMap(({ noRow }) => noRow),
    namesWithNoRow,
    isUnread,
  );
  const rows = withoutExceptions(
    compared.flatMap(({ noName }) => noName),
    rowsWithNoName,
    isUnread,
  );

  return {
    compared,
    unread,
    noRow: names.left,
    noName: rows.left,
    stale: [
      ...names.unused.map((id) => ({
        id,
        why: ids.has(id) ? "has a row now" : "is a name that no source asks for any more",
      })),
      ...rows.unused.map((id) => ({
        id,
        why: ids.has(id) ? "is a name that a source has now" : "has no row any more",
      })),
      ...namesWithNoRow
        .flatMap(({ standsIn = [] }) => standsIn)
        .filter((id) => !ids.has(id))
        .map((id) => ({ id, why: "stands in for another name, and has no row any more" })),
    ],
  };
}
