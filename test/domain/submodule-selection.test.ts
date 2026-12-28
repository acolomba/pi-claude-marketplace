import assert from "node:assert/strict";
import { test } from "node:test";

import { selectMarketplaceSubmodules } from "../../extensions/pi-claude-marketplace/domain/submodule-selection.ts";

import type {
  RootPluginFileRead,
  RootPluginReads,
  SubmoduleIndexSearch,
  SubmoduleSelection,
  SubmoduleSelectionInput,
  TrackedLink,
} from "../../extensions/pi-claude-marketplace/domain/submodule-selection.ts";

/** A manifest whose plugin entries have these sources. */
function manifestOf(...sources: readonly unknown[]): string {
  return JSON.stringify({
    name: "tools",
    owner: { name: "fixtures" },
    plugins: sources.map((source, index) => ({ name: `p${index}`, source })),
  });
}

/** A manifest whose one plugin is the root, with these other fields. */
function rootManifestOf(fields: Readonly<Record<string, unknown>> = {}): string {
  return JSON.stringify({
    name: "tools",
    owner: { name: "fixtures" },
    plugins: [{ name: "root", source: ".", ...fields }],
  });
}

/** Reads of a root plugin that a case expects the rule never to make. */
const unusedRootPlugin = {
  holdsSkill: () => Promise.reject(new Error("the rule read SKILL.md")),
  readFile: (file: string) => Promise.reject(new Error(`the rule read ${file}`)),
} satisfies RootPluginReads;

/** An index search that a case expects the rule never to run. */
const unusedSearchIndex: SubmoduleIndexSearch = () =>
  Promise.reject(new Error("the rule searched the index"));

/** Tracked links that a case expects the rule never to read. */
const unusedTrackedLinks = (): Promise<readonly TrackedLink[] | undefined> =>
  Promise.reject(new Error("the rule read the tracked links"));

/** The selection of `submodules` for a manifest with no root plugin, with these tracked links. */
function selectWithoutRoot(
  submodules: readonly string[],
  manifest: string | undefined,
  links: readonly TrackedLink[] = [],
): Promise<SubmoduleSelection> {
  return selectMarketplaceSubmodules({
    submodules,
    manifest,
    trackedLinks: () => Promise.resolve(links),
    rootPlugin: unusedRootPlugin,
    searchIndex: unusedSearchIndex,
  });
}

/** Root plugin reads over a clone holding `files`, and the files the rule read. */
function rootPluginOver(
  options: {
    readonly skill?: boolean;
    readonly files?: Readonly<Record<string, RootPluginFileRead>>;
  } = {},
): { readonly rootPlugin: RootPluginReads; readonly readFiles: string[] } {
  const readFiles: string[] = [];
  const rootPlugin = {
    holdsSkill: () => Promise.resolve(options.skill ?? false),
    readFile: (file: string) => {
      readFiles.push(file);
      return Promise.resolve(options.files?.[file] ?? "absent");
    },
  } satisfies RootPluginReads;
  return { rootPlugin, readFiles };
}

/** An index search answering `answer`, and the searches it saw. */
function searchIndexAnswering(answer: boolean | undefined): {
  readonly searchIndex: SubmoduleIndexSearch;
  readonly searches: { patterns: readonly string[]; files: readonly string[] }[];
} {
  const searches: { patterns: readonly string[]; files: readonly string[] }[] = [];
  const searchIndex: SubmoduleIndexSearch = (patterns, files) => {
    searches.push({ patterns, files });
    return Promise.resolve(answer);
  };

  return { searchIndex, searches };
}

const CANDIDATES = ["plugins/a", "vendor/big"] as const;

/** The submodules of a root plugin marketplace. */
const ROOT_SUBMODULES = ["vendor/lib", "docs"] as const;

/** The top-level names a root plugin's index search reads, before the plugin paths it adds. */
const ROOT_SEARCH_FILES = [
  ".claude-plugin",
  "plugin.json",
  ".mcp.json",
  ".lsp.json",
  "hooks",
  "monitors",
  "commands",
  "skills",
  "agents",
  "themes",
  "output-styles",
  "workflows",
  "bin",
  "hljs",
] as const;

/** The files a root plugin's reads cover, in the order the rule reads them. */
const ROOT_READ_FILES = [
  ".claude-plugin/plugin.json",
  "plugin.json",
  ".mcp.json",
  ".lsp.json",
  "hooks/hooks.json",
  "monitors/monitors.json",
] as const;

/** The selection of the root plugin submodules with these reads and index answer. */
async function selectForRoot(
  input: Partial<Pick<SubmoduleSelectionInput, "manifest" | "submodules">> & {
    readonly files?: Readonly<Record<string, RootPluginFileRead>>;
    readonly skill?: boolean;
    readonly answer?: boolean | undefined;
    readonly links?: readonly TrackedLink[];
  },
): Promise<{
  readonly selected: SubmoduleSelection;
  readonly readFiles: readonly string[];
  readonly searches: readonly { patterns: readonly string[]; files: readonly string[] }[];
}> {
  const { rootPlugin, readFiles } = rootPluginOver({
    ...(input.skill !== undefined && { skill: input.skill }),
    ...(input.files !== undefined && { files: input.files }),
  });
  const { searchIndex, searches } = searchIndexAnswering(
    Object.hasOwn(input, "answer") ? input.answer : false,
  );
  const selected = await selectMarketplaceSubmodules({
    submodules: input.submodules ?? ROOT_SUBMODULES,
    manifest: input.manifest ?? rootManifestOf(),
    trackedLinks: () => Promise.resolve(input.links ?? []),
    rootPlugin,
    searchIndex,
  });
  return { selected, readFiles, searches };
}

for (const { metadata, source, selection } of [
  { metadata: { pluginRoot: "./plugins/" }, source: "a", selection: ["plugins/a"] },
  { metadata: undefined, source: "a", selection: [] },
  { metadata: { pluginRoot: "../plugins" }, source: "a", selection: [] },
  { metadata: { pluginRoot: "." }, source: "plugins", selection: ["plugins/a"] },
  { metadata: { pluginRoot: "plugins" }, source: "./vendor/big", selection: ["vendor/big"] },
  { metadata: [], source: "a", selection: [] },
  { metadata: { pluginRoot: 42 }, source: "a", selection: [] },
]) {
  test(`selects submodules for ${source} with metadata ${JSON.stringify(metadata)}`, async () => {
    // arrange
    const manifest = JSON.stringify({ metadata, plugins: [{ source }] });

    // act
    const selected = await selectWithoutRoot(CANDIDATES, manifest);

    // assert
    assert.deepStrictEqual(selected, selection);
  });
}

test("a dot source still selects every submodule for a root skill under metadata.pluginRoot", async () => {
  // arrange
  const manifest = JSON.stringify({
    metadata: { pluginRoot: "plugins" },
    plugins: [{ source: "." }],
  });

  // act
  const { selected } = await selectForRoot({ manifest, skill: true });

  // assert
  assert.strictEqual(selected, "all");
});

for (const { label, source, selection } of [
  {
    label: "a source normalized from backslashes, case, and outer slashes",
    source: "./Plugins\\A/",
    selection: ["plugins/a"],
  },
  { label: "a source inside the submodule", source: "./plugins/a/sub", selection: ["plugins/a"] },
  { label: "a source that contains the submodule", source: "./plugins", selection: ["plugins/a"] },
  { label: "a source with a dot segment", source: "./plugins/./a", selection: ["plugins/a"] },
  { label: "a source that climbs back in", source: "./x/../vendor/big", selection: ["vendor/big"] },
  { label: "a source beside every submodule", source: "./other", selection: [] },
  { label: "a source that only shares a prefix", source: "./plugins/ab", selection: [] },
  { label: "a source that climbs out", source: "../plugins/a", selection: [] },
  { label: "a ./ source that climbs out", source: "./../plugins/a", selection: [] },
  { label: "a source with no leading ./", source: "plugins/a", selection: [] },
  { label: "an empty source", source: "", selection: [] },
  { label: "an object source", source: { source: "github", repo: "acme/a" }, selection: [] },
  { label: "a number source", source: 7, selection: [] },
] satisfies readonly {
  label: string;
  source: unknown;
  selection: SubmoduleSelection;
}[]) {
  test(`D-SG-39: selects ${JSON.stringify(selection)} for ${label}`, async () => {
    // arrange
    const manifest = manifestOf(source);

    // act
    const selected = await selectWithoutRoot(CANDIDATES, manifest);

    // assert
    assert.deepStrictEqual(selected, selection);
  });
}

test("D-SG-39: selects the submodules every plugin path touches, in their recorded order", async () => {
  // arrange
  const manifest = manifestOf("./vendor/big/tools", "./plugins/a/sub", "./other");

  // act
  const selected = await selectWithoutRoot(CANDIDATES, manifest);

  // assert
  assert.deepStrictEqual(selected, ["plugins/a", "vendor/big"]);
});

test("D-SG-39: compares a submodule path without case and answers it as recorded", async () => {
  // arrange
  const manifest = manifestOf("./plugins/a");

  // act
  const selected = await selectWithoutRoot(["Plugins/A", "vendor/big"], manifest);

  // assert
  assert.deepStrictEqual(selected, ["Plugins/A"]);
});

test("D-SG-39: no candidate submodule selects none, even with an unreadable manifest", async () => {
  // arrange
  const submodules: readonly string[] = [];

  // act
  const selected = await selectWithoutRoot(submodules, undefined);

  // assert
  assert.deepStrictEqual(selected, []);
});

for (const { label, manifest } of [
  { label: "a manifest that could not be read", manifest: undefined },
  { label: "a manifest that does not parse", manifest: '{"plugins": [' },
  { label: "an empty manifest", manifest: "" },
  { label: "a manifest that is an array", manifest: "[]" },
  { label: "a manifest that is null", manifest: "null" },
  { label: "a manifest with no plugins", manifest: '{"name": "tools"}' },
  { label: "a manifest whose plugins is an object", manifest: '{"plugins": {"a": "./plugins/a"}}' },
]) {
  test(`D-SG-39: selects every submodule for ${label}, without reading the tracked links`, async () => {
    // arrange
    const submodules = CANDIDATES;

    // act
    const selected = await selectMarketplaceSubmodules({
      submodules,
      manifest,
      trackedLinks: unusedTrackedLinks,
      rootPlugin: unusedRootPlugin,
      searchIndex: unusedSearchIndex,
    });

    // assert
    assert.strictEqual(selected, "all");
  });
}

for (const { label, link, selection } of [
  {
    label: "a relative target, joined to the link's folder",
    link: { path: "plugins/x/skills/s", target: "../../../vendor/big/s" },
    selection: ["vendor/big"],
  },
  {
    label: "a link at the clone root",
    link: { path: "s", target: "vendor/big" },
    selection: ["vendor/big"],
  },
  {
    label: "a target with backslashes and another case",
    link: { path: "x/s", target: "..\\Vendor\\Big" },
    selection: ["vendor/big"],
  },
  {
    label: "a target that contains a submodule",
    link: { path: "x/s", target: "../vendor" },
    selection: ["vendor/big"],
  },
  {
    label: "a target to the clone root",
    link: { path: "x/s", target: ".." },
    selection: ["plugins/a", "vendor/big"],
  },
  { label: "a POSIX absolute target", link: { path: "s", target: "/vendor/big" }, selection: [] },
  {
    label: "a Windows drive target",
    link: { path: "s", target: "C:\\vendor\\big" },
    selection: [],
  },
  {
    label: "a Windows rooted target",
    link: { path: "s", target: "\\vendor\\big" },
    selection: [],
  },
  {
    label: "a target that climbs out",
    link: { path: "s", target: "../vendor/big" },
    selection: [],
  },
  { label: "a target beside every submodule", link: { path: "s", target: "docs" }, selection: [] },
] satisfies readonly { label: string; link: TrackedLink; selection: SubmoduleSelection }[]) {
  test(`D-SG-39: a tracked link with ${label} selects ${JSON.stringify(selection)}`, async () => {
    // arrange
    const manifest = manifestOf("./other");

    // act
    const selected = await selectWithoutRoot(CANDIDATES, manifest, [link]);

    // assert
    assert.deepStrictEqual(selected, selection);
  });
}

test("D-SG-39: the tracked links join the plugin paths of the manifest", async () => {
  // arrange
  const links = [{ path: "plugins/x/lib", target: "../../vendor/big" }];

  // act
  const selected = await selectWithoutRoot(CANDIDATES, manifestOf("./plugins/a"), links);

  // assert
  assert.deepStrictEqual(selected, ["plugins/a", "vendor/big"]);
});

test("D-SG-39: tracked links that cannot be read safely select every submodule", async () => {
  // arrange
  const trackedLinks = (): Promise<undefined> => Promise.resolve(undefined);

  // act
  const selected = await selectMarketplaceSubmodules({
    submodules: CANDIDATES,
    manifest: manifestOf("./plugins/a"),
    trackedLinks,
    rootPlugin: unusedRootPlugin,
    searchIndex: unusedSearchIndex,
  });

  // assert
  assert.strictEqual(selected, "all");
});

test("D-SG-39: a root plugin with a tracked link into a submodule fetches every submodule without searching the index", async () => {
  // arrange
  const links = [{ path: "bin/lib", target: "../vendor/lib" }];

  // act
  const root = await selectForRoot({ links });

  // assert
  assert.deepStrictEqual(
    { selected: root.selected, searches: root.searches },
    { selected: "all", searches: [] },
  );
});

test("D-SG-39: reads a manifest that starts with a byte order mark", async () => {
  // arrange
  const manifest = `\uFEFF${manifestOf("./plugins/a")}`;

  // act
  const selected = await selectWithoutRoot(CANDIDATES, manifest);

  // assert
  assert.deepStrictEqual(selected, ["plugins/a"]);
});

test("D-SG-39: skips a plugin entry that is not an object and reads the others", async () => {
  // arrange
  const manifest = JSON.stringify({ plugins: ["./vendor/big", null, { source: "./plugins/a" }] });

  // act
  const selected = await selectWithoutRoot(CANDIDATES, manifest);

  // assert
  assert.deepStrictEqual(selected, ["plugins/a"]);
});

for (const { count, selection } of [
  { count: 10_000, selection: ["plugins/a"] },
  { count: 10_001, selection: "all" },
] satisfies readonly { count: number; selection: SubmoduleSelection }[]) {
  test(`D-SG-39: a manifest naming ${count} distinct plugin paths selects ${JSON.stringify(selection)}`, async () => {
    // arrange
    const sources = Array.from({ length: count }, (_unused, index) =>
      index === 0 ? "./plugins/a" : `./other/p${index}`,
    );
    const manifest = manifestOf(...sources, "./plugins/a");

    // act
    const selected = await selectWithoutRoot(CANDIDATES, manifest);

    // assert
    assert.deepStrictEqual(selected, selection);
  });
}

/** Two submodules that `./plugins` holds, whose paths join to `length` characters. */
function submodulesJoiningTo(length: number): readonly string[] {
  const second = "plugins/b";
  const first = `plugins/${"a".repeat(length - "plugins/".length - " ".length - second.length)}`;
  return [first, second];
}

test("D-SG-39: keeps a selection whose paths join to 24,000 characters", async () => {
  // arrange
  const submodules = submodulesJoiningTo(24_000);

  // act
  const selected = await selectWithoutRoot(submodules, manifestOf("./plugins"));

  // assert
  assert.deepStrictEqual(selected, submodules);
});

test("D-SG-39: selects every submodule when the selected paths join to 24,001 characters", async () => {
  // arrange
  const submodules = submodulesJoiningTo(24_001);

  // act
  const selected = await selectWithoutRoot(submodules, manifestOf("./plugins"));

  // assert
  assert.strictEqual(selected, "all");
});

for (const source of [".", "./", "./a/.."]) {
  test(`D-SG-39: the root source ${JSON.stringify(source)} reads the root plugin's files and fetches none when the index names no submodule`, async () => {
    // arrange
    const manifest = manifestOf(source);

    // act
    const root = await selectForRoot({ manifest, answer: false });

    // assert
    assert.deepStrictEqual(root, {
      selected: [],
      readFiles: ROOT_READ_FILES,
      searches: [
        {
          patterns: ["vendor/lib", "vendor\\lib", "vendor\\\\lib", "docs"],
          files: ROOT_SEARCH_FILES,
        },
      ],
    });
  });
}

test("D-SG-39: a root SKILL.md fetches every submodule before any other read", async () => {
  // arrange
  const skill = true;

  // act
  const root = await selectForRoot({ skill });

  // assert
  assert.deepStrictEqual(root, { selected: "all", readFiles: [], searches: [] });
});

for (const { answer, selection } of [
  { answer: true, selection: "all" },
  { answer: false, selection: [] },
  { answer: undefined, selection: "all" },
] satisfies readonly { answer: boolean | undefined; selection: SubmoduleSelection }[]) {
  test(`D-SG-39: a root plugin with no path in a submodule selects ${JSON.stringify(selection)} when the index search answers ${String(answer)}`, async () => {
    // arrange
    const manifest = rootManifestOf();

    // act
    const root = await selectForRoot({ manifest, answer });

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searched: root.searches.length },
      { selected: selection, searched: 1 },
    );
  });
}

for (const { label, text } of [
  { label: "a ./ path at the start", text: "./vendor/lib/run.sh" },
  { label: "a ./ path after a space", text: "bash ./vendor/lib/run.sh" },
  { label: "a ./ path in single quotes", text: "sh './vendor/lib/run.sh'" },
  { label: "a .\\ path", text: "cmd .\\vendor\\lib\\run.cmd" },
  { label: "a string that is a .\\ path", text: ".\\vendor\\lib" },
  { label: "$CLAUDE_PLUGIN_ROOT/", text: "$CLAUDE_PLUGIN_ROOT/vendor/lib/run.sh" },
  { label: "${CLAUDE_PLUGIN_ROOT}/", text: "${CLAUDE_PLUGIN_ROOT}/vendor/lib/run.sh" },
  { label: '"${CLAUDE_PLUGIN_ROOT}"/', text: '"${CLAUDE_PLUGIN_ROOT}"/vendor/lib/run.sh' },
  { label: "$env:CLAUDE_PLUGIN_ROOT\\", text: "& $env:CLAUDE_PLUGIN_ROOT\\vendor\\lib\\run.ps1" },
  { label: "$env:{CLAUDE_PLUGIN_ROOT}/", text: "$env:{CLAUDE_PLUGIN_ROOT}/vendor/lib" },
  { label: "%CLAUDE_PLUGIN_ROOT%\\", text: "%CLAUDE_PLUGIN_ROOT%\\vendor\\lib\\run.bat" },
  { label: "'$CLAUDE_PLUGIN_ROOT'/", text: "'$CLAUDE_PLUGIN_ROOT'/vendor/lib" },
  { label: "a path in another case", text: "./Vendor/LIB/run.sh" },
  { label: "the submodule's parent folder", text: "./vendor" },
]) {
  test(`D-SG-39: a root plugin whose plugin.json names the submodule with ${label} fetches every submodule without searching the index`, async () => {
    // arrange
    const files = { ".claude-plugin/plugin.json": { text: JSON.stringify({ run: text }) } };

    // act
    const root = await selectForRoot({ files });

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searches: root.searches },
      { selected: "all", searches: [] },
    );
  });
}

for (const { label, text } of [
  { label: "a path with no leading ./", text: "vendor/lib/run.sh" },
  { label: "a ./ after a word character", text: "x./vendor/lib/run.sh" },
  { label: "a ../ path", text: "../vendor/lib/run.sh" },
  { label: "another variable", text: "${PLUGIN_ROOT}/vendor/lib/run.sh" },
  { label: "a ./ path that climbs out", text: "./../vendor/lib" },
]) {
  test(`D-SG-39: a root plugin whose plugin.json names ${label} names no path and asks the index`, async () => {
    // arrange
    const files = { "plugin.json": { text: JSON.stringify({ run: text }) } };

    // act
    const root = await selectForRoot({ files, answer: false });

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searched: root.searches.length },
      { selected: [], searched: 1 },
    );
  });
}

for (const file of ROOT_READ_FILES) {
  test(`D-SG-39: a path into a submodule deep inside ${file} fetches every submodule`, async () => {
    // arrange
    const text = JSON.stringify({ a: [1, { b: ["x", "${CLAUDE_PLUGIN_ROOT}/vendor/lib/x"] }] });

    // act
    const root = await selectForRoot({ files: { [file]: { text } } });

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searches: root.searches },
      { selected: "all", searches: [] },
    );
  });
}

test("D-SG-39: a path into a submodule in a field of the root entry fetches every submodule", async () => {
  // arrange
  const manifest = rootManifestOf({ commands: ["./vendor/lib/commands"] });

  // act
  const root = await selectForRoot({ manifest });

  // assert
  assert.deepStrictEqual(
    { selected: root.selected, searches: root.searches },
    { selected: "all", searches: [] },
  );
});

test("D-SG-39: a submodule inside a component directory fetches every submodule", async () => {
  // arrange
  const submodules = ["skills/vendored", "docs"];

  // act
  const root = await selectForRoot({ submodules });

  // assert
  assert.deepStrictEqual(
    { selected: root.selected, searches: root.searches },
    { selected: "all", searches: [] },
  );
});

test("D-SG-39: a root plugin whose paths touch every submodule selects them all by path", async () => {
  // arrange
  const files = { "plugin.json": { text: JSON.stringify({ lib: "./vendor/lib" }) } };

  // act
  const root = await selectForRoot({ submodules: ["vendor/lib"], files });

  // assert
  assert.deepStrictEqual(
    { selected: root.selected, searches: root.searches },
    { selected: ["vendor/lib"], searches: [] },
  );
});

for (const { label, manifest, files } of [
  { label: "a root entry field that is .", manifest: rootManifestOf({ skills: "." }), files: {} },
  {
    label: "a root entry field that is ./",
    manifest: rootManifestOf({ skills: ["./"] }),
    files: {},
  },
  {
    label: "a .claude-plugin/plugin.json string that is .",
    manifest: rootManifestOf(),
    files: { ".claude-plugin/plugin.json": { text: '{"skills": "."}' } },
  },
  {
    label: "a plugin.json string that is ./",
    manifest: rootManifestOf(),
    files: { "plugin.json": { text: '{"skills": "./"}' } },
  },
  {
    label: "a plugin.json string that is .\\",
    manifest: rootManifestOf(),
    files: { "plugin.json": { text: '{"skills": ".\\\\"}' } },
  },
]) {
  test(`D-SG-39: ${label} fetches every submodule`, async () => {
    // arrange
    const reads = { manifest, files };

    // act
    const root = await selectForRoot(reads);

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searches: root.searches },
      { selected: "all", searches: [] },
    );
  });
}

for (const file of [".mcp.json", ".lsp.json", "hooks/hooks.json", "monitors/monitors.json"]) {
  test(`D-SG-39: a ${file} string that is ./ names no path and asks the index`, async () => {
    // arrange
    const files = { [file]: { text: '{"cwd": "./"}' } };

    // act
    const root = await selectForRoot({ files, answer: false });

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searched: root.searches.length },
      { selected: [], searched: 1 },
    );
  });
}

for (const file of ROOT_READ_FILES) {
  for (const { label, read } of [
    { label: "does not parse", read: { text: "{" } },
    { label: "is empty", read: { text: "" } },
    { label: "is null", read: { text: "null" } },
    { label: "could not be read", read: "unreadable" },
  ] satisfies readonly { label: string; read: RootPluginFileRead }[]) {
    test(`D-SG-39: a root plugin whose ${file} ${label} fetches every submodule`, async () => {
      // arrange
      const files = { [file]: read };

      // act
      const root = await selectForRoot({ files });

      // assert
      assert.deepStrictEqual(
        { selected: root.selected, searches: root.searches },
        { selected: "all", searches: [] },
      );
    });
  }
}

test("D-SG-39: reads a root plugin file that starts with a byte order mark", async () => {
  // arrange
  const files = { "plugin.json": { text: `\uFEFF${JSON.stringify({ name: "root" })}` } };

  // act
  const root = await selectForRoot({ files, answer: false });

  // assert
  assert.deepStrictEqual(root.selected, []);
});

test("D-SG-39: searches the index for every submodule path in three spellings, in the top-level names of the manifest, the read files, and every plugin path", async () => {
  // arrange
  const manifest = JSON.stringify({
    plugins: [
      { source: "./plugins/a" },
      { source: "./", hooks: "${CLAUDE_PLUGIN_ROOT}/scripts/run.sh" },
    ],
  });

  // act
  const root = await selectForRoot({ manifest, submodules: ["vendor/lib", "docs"] });

  // assert
  assert.deepStrictEqual(root.searches, [
    {
      patterns: ["vendor/lib", "vendor\\lib", "vendor\\\\lib", "docs"],
      files: [
        ...ROOT_SEARCH_FILES.slice(0, 6),
        "plugins",
        ...ROOT_SEARCH_FILES.slice(6),
        "scripts",
      ],
    },
  ]);
});

/**
 * `count` distinct plugin paths that touch no submodule, as `./` strings
 * under one top-level name, so the index search stays short.
 */
function distinctPaths(count: number): readonly string[] {
  return Array.from({ length: count }, (_unused, index) => `./p/${index}`);
}

for (const { count, selection } of [
  { count: 9_990, selection: [] },
  { count: 9_991, selection: "all" },
  { count: 10_001, selection: "all" },
] satisfies readonly { count: number; selection: SubmoduleSelection }[]) {
  test(`D-SG-39: a root plugin naming ${count} paths beside its component directories selects ${JSON.stringify(selection)}`, async () => {
    // arrange
    const files = { "plugin.json": { text: JSON.stringify({ paths: distinctPaths(count) }) } };

    // act
    const root = await selectForRoot({ files, answer: false });

    // assert
    assert.deepStrictEqual(root.selected, selection);
  });
}

/** A submodule with no slash whose search patterns and files join to `length` characters. */
function submoduleSearchingTo(length: number): string {
  return "x".repeat(length - " ".length - ROOT_SEARCH_FILES.join(" ").length);
}

for (const { length, outcome, searched, selection } of [
  { length: 24_000, outcome: "runs", searched: 1, selection: [] },
  {
    length: 24_001,
    outcome: "is skipped and fetches every submodule",
    searched: 0,
    selection: "all",
  },
] satisfies readonly {
  length: number;
  outcome: string;
  searched: number;
  selection: SubmoduleSelection;
}[]) {
  test(`D-SG-39: a root plugin index search of ${length} characters ${outcome}`, async () => {
    // arrange
    const submodules = [submoduleSearchingTo(length)];

    // act
    const root = await selectForRoot({ submodules, answer: false });

    // assert
    assert.deepStrictEqual(
      { selected: root.selected, searched: root.searches.length },
      { selected: selection, searched },
    );
  });
}
