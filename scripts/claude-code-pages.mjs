import { atLeast, CouldNotRead } from "./claude-code-download.mjs";

/**
 * The tables of a page of the Claude Code documentation (D-CPL3-03). A table is found by the heading
 * above it and by its first column. A table that moved, that shrank, or that has a row of another
 * form throws `CouldNotRead`, so that it does not read as a release with fewer names (D-CPL3-06).
 */

const FENCE = /^\s*(?<mark>`{3,}|~{3,})/;
const HEADING = /^(?<marks>#{1,6}) (?<text>.*)$/;
const TABLE_LINE = /^\s*\|/;
const RULE_LINE = /^\s*\|[\s:|-]+\|\s*$/;

const cellsOf = (line) =>
  line
    .trim()
    .replaceAll(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());

const codeOf = (text) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]);

// The lines of a page outside its code blocks.
function proseOf(text) {
  let fence;
  const lines = text.split(/\r?\n/).filter((line) => {
    const mark = FENCE.exec(line)?.groups.mark;

    if (mark === undefined) {
      return fence === undefined;
    }

    if (fence === undefined) {
      fence = mark;
    } else if (line.trim().startsWith(fence)) {
      fence = undefined;
    }

    return false;
  });

  return { lines, isWhole: fence === undefined };
}

/**
 * The headings, the tables, and the code spans in the text of a documentation page. Each table and each
 * code span knows the heading above it.
 */
export function readPage(name, text) {
  const { lines, isWhole } = proseOf(text);

  if (!isWhole) {
    throw new CouldNotRead(`the page ${name}: ends inside a code block`);
  }

  const headings = [];
  const tables = [];
  const words = [];
  let table;

  lines.forEach((line, index) => {
    const heading = HEADING.exec(line)?.groups.text.trim();

    if (heading !== undefined) {
      headings.push(heading);
    }

    if (!TABLE_LINE.test(line)) {
      table = undefined;
      words.push(...codeOf(line).map((code) => ({ heading: headings.at(-1) ?? "", code })));
    } else if (table !== undefined) {
      table.rows.push(cellsOf(line));
    } else if (RULE_LINE.test(lines[index + 1] ?? "")) {
      table = { heading: headings.at(-1) ?? "", columns: cellsOf(line), rows: [] };
      tables.push(table);
    } else {
      // An empty line in a table leaves the rest of its rows without a head.
      throw new CouldNotRead(`the page ${name}: has a row outside a table: ${line.slice(0, 80)}`);
    }
  });

  return {
    name,
    headings,
    words,
    // The first row of a table is the line that separates its head. A cell that is not there is an
    // empty one, as in a browser.
    tables: tables.map(({ heading, columns, rows }) => ({
      heading,
      columns,
      rows: rows.slice(1).map((cells) => columns.map((_, index) => cells[index] ?? "")),
    })),
  };
}

const takes = (wanted, text) => (typeof wanted === "string" ? wanted === text : wanted.test(text));

// A cell as its text and as the texts of its code spans.
const cellOf = (text) => ({ text, code: codeOf(text) });

/** The headings of a page between two others. */
export function headingsBetween({ name, headings }, first, last) {
  const [start, end] = [first, last].map((heading) => headings.indexOf(heading));

  if (start === -1 || end < start) {
    throw new CouldNotRead(`the page ${name}: holds no "${first}" with "${last}" below it`);
  }

  return headings.slice(start + 1, end);
}

/**
 * What `read` finds in the cells of each row, in every table of a page that stands below `heading`
 * and has the first column `column`, each a text or a pattern. Fewer names than `floor` are an error,
 * and so is a row in which `read` finds nothing, because its name would be lost unseen. `nameless`
 * holds the first cells of the rows that name nothing.
 */
export function namesBelow(
  { name, tables },
  { heading, column, floor, nameless = [] },
  read = ([first]) => first.code,
) {
  const place = `the page ${name}, the column "${column}" below "${heading}"`;
  const names = tables
    .filter((table) => takes(heading, table.heading) && takes(column, table.columns[0]))
    .flatMap(({ rows }) => rows)
    .filter(([first]) => !nameless.includes(first))
    .flatMap((cells) => {
      const found = read(cells.map(cellOf));

      if (found.length === 0) {
        throw new CouldNotRead(`${place}: has a row that the check cannot read: ${cells[0]}`);
      }

      return found;
    });

  return atLeast(floor, names, place);
}
