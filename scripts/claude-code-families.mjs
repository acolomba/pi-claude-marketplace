import { atLeast, CouldNotRead } from "./claude-code-download.mjs";
import { headingsBetween, namesBelow } from "./claude-code-pages.mjs";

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
export const PAGES = [
  "env-vars",
  "hooks",
  "output-styles",
  "plugins/cli-reference",
  "plugins/dependencies",
  "plugins/manifest-reference",
  "plugins/marketplace-reference",
  "settings-reference",
  "skills",
  "sub-agents",
  "tools-reference",
];

// The names of one family that the types of the SDK hold.
const types = (family) => (release) =>
  [...release.namesOf(family).keys()].map((id) => id.slice(family.length + 1));

// The names in the first column of a table, of which there are `floor` at least.
const cells = (page, heading, column, floor) => (release) =>
  namesBelow(release.page(page), { heading, column, floor });

const each = (source, change) => (release) => source(release).flatMap(change);
const below = (name, source) => each(source, (part) => [`${name}.${part}`]);
const everyEvent = (source) => below("*", source);

const MANIFEST = "plugins/manifest-reference";
const MARKETPLACE = "plugins/marketplace-reference";
const CLI = "plugins/cli-reference";

const skillFields = cells("skills", "Frontmatter reference", "Field", 18);
const manifestFields = cells(MANIFEST, "Fields", "Field", 31);
const pluginVariables = each(cells(MANIFEST, "Environment variables", "Variable", 2), (text) => [
  text.replace(/^\$\{(.*)\}$/, "$1"),
]);
const everyVariable = cells("env-vars", "Variables", "Variable", 410);

// `${CLAUDE_SKILL_DIR}` and `$ARGUMENTS`. The other three are forms of one argument.
const skillVariable = (text) =>
  /^\$(?:N|name|ARGUMENTS\[N\])$/.test(text) ? [] : [text.replace(/^\$\{?(\w+)\}?$/, "$1")];

// The second column says how an event reads its matcher, or that it takes none.
const matchers = (release) =>
  namesBelow(
    release.page("hooks"),
    { heading: "Matcher patterns", column: "Event", floor: 32 },
    ([events, how]) =>
      events.code.map((event) => ({
        event,
        isOwn: !/^(?:tool name|no matcher support)/.test(how.text),
      })),
  );

const sourceFields = (release) =>
  namesBelow(
    release.page(MARKETPLACE),
    { heading: "Plugin sources", column: "Type", floor: 17, nameless: ["Relative path"] },
    ([type, fields]) => type.code.flatMap((name) => fields.code.map((field) => `${name}.${field}`)),
  );

// The tables of the hooks page that hold the fields of a tool, one section for each tool. The first
// table of a section is about the input of the tool, and the next one is about its response.
const toolTables = (page) =>
  headingsBetween(page, "PreToolUse input", "PreToolUse decision control").flatMap((tool) =>
    page.tables
      .filter(({ heading }) => heading === tool)
      .map((table, index) => ({ tool, table, isInput: index === 0 })),
  );

const toolFields = (isInput, floor) => (release) => {
  const page = release.page("hooks");
  const fields = toolTables(page)
    .filter((found) => found.isInput === isInput)
    .flatMap(({ tool, table }) =>
      namesBelow({ ...page, tables: [table] }, { heading: tool, column: "Field", floor: 1 }).map(
        (field) => `${tool}.${field}`,
      ),
    );

  return atLeast(
    floor,
    fields,
    `the page hooks, the ${isInput ? "input" : "response"} of the tools`,
  );
};

// The second table of Bash holds the fields of `bashEditDiff`, which is one field of its response.
const responseFields = each(toolFields(false, 15), (field) => [
  field.replace(/^Bash\./, "bashEditDiff."),
]);

// The text of the page also names fields that stand in no table, such as `tool_response.plan`.
const namedResponseFields = (release) => {
  const fields = release
    .page("hooks")
    .words.flatMap(({ code }) => /^tool_response\.(\w+)$/.exec(code)?.[1] ?? []);

  return atLeast(2, fields, "the page hooks, the fields of `tool_response` in its text");
};

// A tool whose response has a table, and each word in the text of its section.
const wordsOfTools = (release) => {
  const page = release.page("hooks");

  return toolTables(page)
    .filter(({ isInput }) => !isInput)
    .flatMap(({ tool }) => [
      tool,
      ...page.words
        .filter(({ heading, code }) => heading === tool && /^\w+$/.test(code))
        .map(({ code }) => `${tool}.${code}`),
    ]);
};

const inResponse = (source) => below("PostToolUse.tool_response", source);

// The topics of the settings index that mean something to a plugin, each with its own floor. The names
// of the other topics need a row too, or an entry in the baseline that says why they have none.
const PLUGIN_TOPICS = { "Hooks and automation": 8, MCP: 10, "Plugins and skills": 19 };
const OTHER_TOPICS = [
  "Agents, sessions, and worktrees",
  "Authentication and providers",
  "Enterprise and managed settings",
  "Git and attribution",
  "Global config settings",
  "Interface and terminal",
  "Memory and context",
  "Model and responses",
  "Permission settings",
  "Privacy and telemetry",
  "Remote, desktop, and notifications",
  "Sandbox settings",
  "Tools",
  "Updates and versioning",
];
const TOPICS = new Set([...Object.keys(PLUGIN_TOPICS), ...OTHER_TOPICS]);

const settings = (release) =>
  namesBelow(
    release.page("settings-reference"),
    { heading: "Settings index", column: "Key", floor: 240 },
    ([key, , { text: topic }]) => {
      if (!TOPICS.has(topic)) {
        throw new CouldNotRead(`the settings index: has an unknown topic: ${topic}`);
      }

      return key.code.map((name) => ({ name, topic }));
    },
  );

// A name with a dot is a part of a key.
const keyOf = ({ name }) => name.split(".", 1)[0];

const settingsOf =
  ([topic, floor]) =>
  (release) =>
    atLeast(
      floor,
      settings(release).filter((setting) => setting.topic === topic),
      `the topic "${topic}" of the settings index`,
    ).map(keyOf);

// The least number of options that a working reader finds for a command. `plugin details` and
// `plugin test` have none, and a new command has no number yet.
const LEAST_OPTIONS = {
  configure: 1,
  disable: 2,
  enable: 1,
  eval: 12,
  "eval init": 2,
  init: 4,
  install: 5,
  list: 2,
  "marketplace add": 3,
  "marketplace list": 1,
  "marketplace remove": 1,
  "marketplace update": 1,
  prune: 2,
  "restore-set-aside": 1,
  tag: 4,
  uninstall: 4,
  update: 3,
  validate: 2,
};

// The heading `plugin marketplace add` stands above the command `cli.plugin.marketplace.add`.
const HEAD = "plugin ";
const withoutMarks = (heading) => heading.replaceAll("`", "");

// The page of the commands. A heading there can have code marks.
function cliPage(release) {
  const page = release.page(CLI);

  return {
    ...page,
    headings: page.headings.map(withoutMarks),
    tables: page.tables.map((table) => ({ ...table, heading: withoutMarks(table.heading) })),
  };
}

const nameOf = (...words) => words.join(" ").replaceAll(" ", ".");

const cliCommands = (release) =>
  atLeast(
    18,
    cliPage(release)
      .headings.filter((heading) => heading.startsWith(HEAD))
      .map((heading) => heading.slice(HEAD.length)),
    `the page ${CLI}, the headings that begin with "${HEAD}"`,
  );

const flagsIn = (text) =>
  [...text.matchAll(/--(?<flag>[a-z][a-z-]*)/g)].map(({ groups }) => groups.flag);

// `/plugin tag [path] [--push]` names a command and its options, and `/plugin` alone names none.
const sessionCommands = (release) =>
  namesBelow(
    cliPage(release),
    { heading: "/plugin in a session", column: "Command", floor: 19 },
    ([cell]) => {
      const [text = ""] = cell.code;
      const command = /^\/plugin(?<words>(?: [a-z-]+)*)/.exec(text)?.groups.words.trim();

      return command === undefined ? [] : [{ command, flags: flagsIn(text) }];
    },
  ).filter(({ command }) => command !== "");

const cliOptions = (release) => [
  ...cliCommands(release).flatMap((command) =>
    namesBelow(
      cliPage(release),
      {
        heading: `${HEAD}${command}`,
        column: /^(?:Flag|Option)$/,
        floor: LEAST_OPTIONS[command] ?? 0,
      },
      ([cell]) => flagsIn(cell.text).map((flag) => ({ command, flag })),
    ),
  ),
  ...sessionCommands(release).flatMap(({ command, flags }) =>
    flags.map((flag) => ({ command, flag })),
  ),
];

const optionNames = (options) => options.map(({ command, flag }) => nameOf(command, flag));

// An option of a command that is not built needs no row, because the row of the command says it.
const builtOptions = (release) =>
  optionNames(
    cliOptions(release).filter(({ command }) => release.isShipped(`cli.plugin.${nameOf(command)}`)),
  );

const FAMILIES = [
  { id: "hook.event", asks: [types("hook.event"), cells("hooks", "Hook lifecycle", "Event", 32)] },
  {
    id: "hook.input",
    asks: [
      types("hook.input"),
      everyEvent(cells("hooks", "Common input fields", "Field", 11)),
      below("PreToolUse.tool_input", toolFields(true, 38)),
      inResponse(responseFields),
      inResponse(namedResponseFields),
    ],
    knows: [inResponse(wordsOfTools)],
    ofEvents: true,
  },
  {
    id: "hook.output",
    asks: [types("hook.output"), everyEvent(cells("hooks", "JSON output", "Field", 4))],
    ofEvents: true,
  },
  { id: "hook.type", asks: [types("hook.type")] },
  { id: "hook.handler", asks: [types("hook.handler")] },
  { id: "hook.group", asks: [types("hook.group")] },
  { id: "hook.exit", asks: [cells("hooks", "Exit code 2 behavior per event", "Hook event", 32)] },
  { id: "hook.notification", asks: [cells("hooks", "Notification", "Matcher", 12)] },
  {
    id: "hook.matcher",
    asks: [each(matchers, ({ event, isOwn }) => (isOwn ? [event] : []))],
    knows: [each(matchers, ({ event }) => [event])],
  },
  // The page leaves out tools that are old or limited, so a row may have no name there.
  { id: "hook.tool", asks: [cells("tools-reference", /^/, "Tool", 54)], rowsNeedName: false },
  { id: "hook.variable", asks: [pluginVariables] },
  { id: "manifest.variable", asks: [pluginVariables] },
  { id: "frontmatter.skill", asks: [skillFields] },
  { id: "frontmatter.command", asks: [skillFields] },
  { id: "frontmatter.agent", asks: [cells("sub-agents", "Frontmatter reference", "Field", 17)] },
  { id: "frontmatter.style", asks: [cells("output-styles", "Frontmatter reference", "Field", 3)] },
  {
    id: "skill.variable",
    asks: [each(cells("skills", "Available string substitutions", "Variable", 9), skillVariable)],
  },
  {
    id: "manifest.plugin",
    asks: [
      manifestFields,
      below(
        "dependencies",
        cells("plugins/dependencies", "Declare a dependency with a version constraint", "Field", 2),
      ),
    ],
  },
  { id: "manifest.command", asks: [cells(MANIFEST, "`commands`", "Field", 5)] },
  { id: "manifest.userConfig", asks: [cells(MANIFEST, "User configuration", "Field", 9)] },
  { id: "manifest.channels", asks: [cells(MANIFEST, "Channels", "Field", 2)] },
  { id: "marketplace.field", asks: [cells(MARKETPLACE, "Top-level fields", "Field", 10)] },
  {
    id: "marketplace.entry",
    asks: [cells(MARKETPLACE, "Plugin entries", "Field", 13)],
    knows: [manifestFields],
  },
  { id: "marketplace.source", asks: [types("marketplace.source"), sourceFields] },
  {
    id: "cli.plugin",
    asks: [
      each(cliCommands, (command) => [nameOf(command)]),
      each(sessionCommands, ({ command }) => [nameOf(command)]),
      builtOptions,
    ],
    knows: [(release) => optionNames(cliOptions(release))],
    hasParts: false,
  },
  {
    id: "setting.key",
    asks: [
      ...Object.entries(PLUGIN_TOPICS).map(settingsOf),
      each(settings, (setting) => [keyOf(setting)]),
      types("setting.key"),
    ],
    knows: [each(settings, ({ name }) => [name])],
  },
  // The page lists each variable of Claude Code. Most of them mean nothing to a plugin, so only the
  // rows are judged.
  { id: "env.var", knows: [everyVariable] },
  { id: "hook.env", knows: [everyVariable, pluginVariables] },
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
function isNamed(name, known, events) {
  const [first, ...rest] = name.split(".");

  return known.has(name) || (events.has(first) && known.has(["*", ...rest].join(".")));
}

// A part continues a name whose parts no source lists.
function isPart(name, known) {
  const words = name.split(".");
  const starts = words.slice(1).map((_, index) => words.slice(0, index + 1).join("."));
  const isWhole = (start) => ![...known].some((other) => other.startsWith(`${start}.`));

  return starts.some((start) => known.has(start) && isWhole(start));
}

// `lost` holds an error for each source of the family that could not be read.
function compareFamily(release, ids, family) {
  const { id: prefix, asks = [], knows = [], ofEvents = false } = family;
  const { rowsNeedName = true, hasParts = true } = family;
  const lost = new Set();
  const namesOf = (sources) => sources.flatMap((read) => attempt(lost, () => read(release)) ?? []);
  const asked = new Set(namesOf(asks));
  const known = new Set([...asked, ...namesOf(knows)]);
  const events = new Set(ofEvents ? namesOf([types("hook.event")]) : []);
  const shortId = (id) => id.slice(prefix.length + 1);
  const rows = [...ids].filter((id) => id.startsWith(`${prefix}.`));
  const unnamed = rows.filter((id) => !isNamed(shortId(id), known, events));
  const noName = unnamed.filter((id) => !hasParts || !isPart(shortId(id), known));

  return {
    family: prefix,
    lost,
    names: asked.size,
    rows: rows.length,
    parts: unnamed.length - noName.length,
    noRow: [...asked].map((name) => `${prefix}.${name}`).filter((id) => !ids.has(id)),
    noName: rowsNeedName ? noName : [],
    uncompared: rowsNeedName ? [] : noName,
  };
}

// What is left of `found` without the exceptions, the part of it that they explain, and the exceptions
// that `found` does not need.
function withoutExceptions(found, exceptions, isUnread) {
  const listed = new Set(exceptions.flatMap(({ ids }) => ids));

  return {
    left: found.filter((id) => !listed.has(id)),
    explained: found.filter((id) => listed.has(id)),
    unused: [...listed].filter((id) => !found.includes(id) && !isUnread(id)),
  };
}

const byText = (left, right) => (left < right ? -1 : Number(left > right));

const isInFamily = (id) => FAMILIES.some((family) => id.startsWith(`${family.id}.`));

const byFamily = (ids) => Map.groupBy(ids.toSorted(byText), (id) => id.split(".", 2).join("."));

/**
 * Compares the ledger with a release in both directions. `ids` holds the id of each row, and the
 * exceptions are the names and the rows that differ for a known reason. A family with a source that
 * could not be read is not compared (D-CPL3-09). `unread` gives the families of each such error, and
 * `uncompared` gives the rows that nothing compares, because they stand in no family, or because no
 * source has their name and the check accepts that.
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
    compared: compared.map((result) => ({
      ...result,
      accepted: names.explained.filter((id) => result.noRow.includes(id)).length,
    })),
    uncompared: byFamily([
      ...[...ids].filter((id) => !isInFamily(id)),
      ...compared.flatMap(({ uncompared }) => uncompared),
      ...rows.explained,
    ]),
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

const TYPE_FAMILIES = [
  "hook.event",
  "hook.group",
  "hook.handler",
  "hook.input",
  "hook.output",
  "hook.type",
  "marketplace.source",
  "setting.key",
];

const oneText = (texts) => texts?.toSorted(byText).join(" | ") ?? "not in the types any more";

/**
 * The names that a row covers and whose type or comment in the SDK changed between two releases, with
 * both texts (D-CPL3-05). A row covers its own name, and it can stand in for another one. A field of
 * several objects has several texts, in no order. A name that is gone from the types is a change too,
 * because a page can still hold it. A family that one release does not give goes into `lost`.
 */
export function changedTexts(before, after, ids, { namesWithNoRow }, lost) {
  const replaced = namesWithNoRow.filter(({ standsIn }) => standsIn !== undefined);
  const covered = new Set([...ids, ...replaced.flatMap((entry) => entry.ids)]);

  return TYPE_FAMILIES.flatMap((family) => {
    const old = attempt(lost, () => before.namesOf(family));
    const names = attempt(lost, () => after.namesOf(family));

    return old === undefined || names === undefined
      ? []
      : [...old]
          .filter(([id]) => covered.has(id))
          .map(([id, texts]) => ({ id, before: oneText(texts), after: oneText(names.get(id)) }));
  }).filter((change) => change.before !== change.after);
}
