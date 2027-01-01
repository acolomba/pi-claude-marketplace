import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";

import {
  compileBashGlob,
  compilePathGlob,
  compilePowerShellGlob,
  compileSearchGlob,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts";

describe("compileSearchGlob", () => {
  test("keeps the colon and space literal and lets the wildcard span slashes", () => {
    // arrange
    const patterns = ["a", "a b", "a:b/c", "A:b/c"];

    // act
    const colon = patterns.map(compileSearchGlob("a:*"));
    const space = patterns.map(compileSearchGlob("a *"));

    // assert
    assert.deepStrictEqual(colon, [false, false, true, false]);
    assert.deepStrictEqual(space, [false, true, false, false]);
  });
});

describe("compileBashGlob", () => {
  test("preserves literal, slash, globstar, and star tokens in source order", () => {
    // arrange
    const expectedMetadata = {
      raw: "git/**/re*port",
      tokens: [
        { kind: "literal", text: "git" },
        { kind: "slash" },
        { kind: "globstar" },
        { kind: "slash" },
        { kind: "literal", text: "re" },
        { kind: "star" },
        { kind: "literal", text: "port" },
      ],
      trailingWordBoundary: false,
      isCommandNameOnly: false,
    };
    const expectedMatches = {
      nested: true,
      missingSegment: false,
      wrongTail: false,
    };

    // act
    const bashGlob = compileBashGlob("git/**/re*port");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      nested: bashGlob.test("git/a/b/report"),
      missingSegment: bashGlob.test("git/report"),
      wrongTail: bashGlob.test("git/a/b/review"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("normalizes trailing colon sugar to a command word boundary", () => {
    // arrange
    const expectedMetadata = {
      raw: "ls:*",
      tokens: [{ kind: "literal", text: "ls " }, { kind: "star" }],
      trailingWordBoundary: true,
      isCommandNameOnly: true,
    };
    const expectedMatches = {
      commandOnly: true,
      arguments: true,
      pathArgument: true,
      longerCommand: false,
    };

    // act
    const bashGlob = compileBashGlob("ls:*");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      commandOnly: bashGlob.test("ls"),
      arguments: bashGlob.test("ls -la"),
      pathArgument: bashGlob.test("ls /var/log"),
      longerCommand: bashGlob.test("lsof"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("keeps a non-trailing colon literal", () => {
    // arrange
    const expectedMetadata = {
      raw: "git:* push",
      tokens: [
        { kind: "literal", text: "git:" },
        { kind: "star" },
        { kind: "literal", text: " push" },
      ],
      trailingWordBoundary: false,
      isCommandNameOnly: false,
    };
    const expectedMatches = {
      literalColon: true,
      missingColon: false,
    };

    // act
    const bashGlob = compileBashGlob("git:* push");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      literalColon: bashGlob.test("git:any push"),
      missingColon: bashGlob.test("git push"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("allows an unbounded command-name star to consume command suffixes", () => {
    // arrange
    const expectedMetadata = {
      raw: "ls*",
      tokens: [{ kind: "literal", text: "ls" }, { kind: "star" }],
      trailingWordBoundary: false,
      isCommandNameOnly: false,
    };
    const expectedMatches = {
      zeroCharacters: true,
      commandSuffix: true,
    };

    // act
    const bashGlob = compileBashGlob("ls*");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      zeroCharacters: bashGlob.test("ls"),
      commandSuffix: bashGlob.test("lsof"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("matches an exact slash-bearing command name only", () => {
    // arrange
    const expectedMetadata = {
      raw: "bin/status",
      tokens: [
        { kind: "literal", text: "bin" },
        { kind: "slash" },
        { kind: "literal", text: "status" },
      ],
      trailingWordBoundary: false,
      isCommandNameOnly: true,
    };
    const expectedMatches = {
      exact: true,
      differentSeparator: false,
      trailingArgument: false,
    };

    // act
    const bashGlob = compileBashGlob("bin/status");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      exact: bashGlob.test("bin/status"),
      differentSeparator: bashGlob.test("bin status"),
      trailingArgument: bashGlob.test("bin/status now"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("returns a finite empty matcher for an empty pattern", () => {
    // arrange
    const expectedMetadata = {
      raw: "",
      tokens: [],
      trailingWordBoundary: false,
      isCommandNameOnly: false,
    };
    const expectedMatches = {
      empty: true,
      nonempty: false,
    };

    // act
    const bashGlob = compileBashGlob("");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      empty: bashGlob.test(""),
      nonempty: bashGlob.test("git"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("returns false when a star cannot satisfy its trailing literal", () => {
    // arrange
    const expectedMetadata = {
      raw: "a*b",
      tokens: [{ kind: "literal", text: "a" }, { kind: "star" }, { kind: "literal", text: "b" }],
      trailingWordBoundary: false,
      isCommandNameOnly: false,
    };
    const expectedMatches = {
      matchingTail: true,
      missingTail: false,
    };

    // act
    const bashGlob = compileBashGlob("a*b");
    const metadata = {
      raw: bashGlob.raw,
      tokens: bashGlob.tokens,
      trailingWordBoundary: bashGlob.trailingWordBoundary,
      isCommandNameOnly: bashGlob.isCommandNameOnly,
    };
    const matches = {
      matchingTail: bashGlob.test("acb"),
      missingTail: bashGlob.test("ac"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("judges a rule of many spaced stars against a long command in one pass", () => {
    // arrange
    const bashGlob = compileBashGlob(`x${" *".repeat(24)} end`);
    const words = "a ".repeat(400);
    const expectedMatches = { withoutEnd: false, withEnd: true };

    // act
    const matches = {
      withoutEnd: bashGlob.test(`x ${words}`),
      withEnd: bashGlob.test(`x ${words}end`),
    };

    // assert
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("returns false when exported token metadata becomes sparse at runtime", () => {
    // arrange
    const bashGlob = compileBashGlob("git");
    Reflect.deleteProperty(bashGlob.tokens, "0");
    const expectedMatch = false;

    // act
    const matches = bashGlob.test("git");

    // assert
    assert.strictEqual(matches, expectedMatch);
  });
});

describe("compilePowerShellGlob", () => {
  test("folds pattern and command case while keeping the raw pattern unfolded", () => {
    // arrange
    const expectedMetadata = {
      raw: "Get-ChildItem *",
      tokens: [{ kind: "literal", text: "get-childitem " }, { kind: "star" }],
      trailingWordBoundary: true,
      isCommandNameOnly: true,
    };
    const expectedMatches = {
      sameCase: true,
      lowerCase: true,
      upperCase: true,
      differentCommand: false,
    };

    // act
    const psGlob = compilePowerShellGlob("Get-ChildItem *");
    const metadata = {
      raw: psGlob.raw,
      tokens: psGlob.tokens,
      trailingWordBoundary: psGlob.trailingWordBoundary,
      isCommandNameOnly: psGlob.isCommandNameOnly,
    };
    const matches = {
      sameCase: psGlob.test("Get-ChildItem foo"),
      lowerCase: psGlob.test("get-childitem foo"),
      upperCase: psGlob.test("GET-CHILDITEM FOO"),
      differentCommand: psGlob.test("Remove-Item foo"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("normalizes trailing colon sugar to a command word boundary", () => {
    // arrange
    const expectedMetadata = {
      raw: "Get-ChildItem:*",
      tokens: [{ kind: "literal", text: "get-childitem " }, { kind: "star" }],
      trailingWordBoundary: true,
      isCommandNameOnly: true,
    };
    const expectedMatches = {
      commandOnly: true,
      arguments: true,
      pathArgument: true,
      longerCommand: false,
    };

    // act
    const psGlob = compilePowerShellGlob("Get-ChildItem:*");
    const metadata = {
      raw: psGlob.raw,
      tokens: psGlob.tokens,
      trailingWordBoundary: psGlob.trailingWordBoundary,
      isCommandNameOnly: psGlob.isCommandNameOnly,
    };
    const matches = {
      commandOnly: psGlob.test("Get-ChildItem"),
      arguments: psGlob.test("Get-ChildItem -Path ."),
      pathArgument: psGlob.test("Get-ChildItem C:/var/log"),
      longerCommand: psGlob.test("Get-ChildItemX"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  test("keeps a non-trailing colon literal", () => {
    // arrange
    const expectedMetadata = {
      raw: "Get-Item:* -Path",
      tokens: [
        { kind: "literal", text: "get-item:" },
        { kind: "star" },
        { kind: "literal", text: " -path" },
      ],
      trailingWordBoundary: false,
      isCommandNameOnly: false,
    };
    const expectedMatches = {
      literalColon: true,
      missingColon: false,
    };

    // act
    const psGlob = compilePowerShellGlob("Get-Item:* -Path");
    const metadata = {
      raw: psGlob.raw,
      tokens: psGlob.tokens,
      trailingWordBoundary: psGlob.trailingWordBoundary,
      isCommandNameOnly: psGlob.isCommandNameOnly,
    };
    const matches = {
      literalColon: psGlob.test("Get-Item:any -Path"),
      missingColon: psGlob.test("Get-Item -Path"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  for (const { pattern, isCommandNameOnly } of [
    { pattern: "%", isCommandNameOnly: true },
    { pattern: "? *", isCommandNameOnly: true },
    { pattern: "Get-ChildItem *", isCommandNameOnly: true },
    { pattern: "Get-ChildItem -Path *", isCommandNameOnly: false },
  ]) {
    test(`classifies "${pattern}" as command-name-only ${isCommandNameOnly}`, () => {
      // arrange
      const expectedFlag = isCommandNameOnly;

      // act
      const psGlob = compilePowerShellGlob(pattern);

      // assert
      assert.strictEqual(psGlob.isCommandNameOnly, expectedFlag);
    });
  }
});

const WORK = { homedir: "/home/reader", cwd: "/work", projectRoot: "/work" };
const SRC_HERE = ["src/a.ts", "src/app.ts", "src/deep/a.ts", "src/deep/app.ts"];
const SRC_ANYWHERE = ["a/src/a.ts", "lib/src/a.ts", ...SRC_HERE];
const FILES = [
  "x.ts",
  "x.js",
  "a.txt",
  "[a].txt",
  "!x.ts",
  "#x.ts",
  "a/x.ts",
  ...SRC_ANYWHERE,
  "srcs/a.ts",
];

// The files that a pattern selects in a hook's `if`, and in `disallowed-tools`
// where that differs.
interface PatternRow {
  readonly raw: string;
  readonly selects: readonly string[];
  readonly limits?: readonly string[];
}

// Each row is about `FILES`.
const PATTERNS: readonly PatternRow[] = [
  { raw: "**/x.ts", selects: ["x.ts", "a/x.ts"] },
  { raw: "a/**/x.ts", selects: ["a/x.ts"] },
  { raw: "src/**/app.ts", selects: ["src/app.ts", "src/deep/app.ts"] },
  { raw: "**/src/**", selects: SRC_ANYWHERE },
  { raw: "**/src", selects: SRC_ANYWHERE },
  { raw: "src", selects: SRC_ANYWHERE },
  { raw: "src/", selects: SRC_ANYWHERE },
  { raw: "./src", selects: SRC_ANYWHERE },
  { raw: "/src", selects: SRC_HERE },
  { raw: "src/*", selects: SRC_HERE },
  { raw: "/src/*", selects: SRC_HERE },
  { raw: "src/**", selects: SRC_HERE, limits: SRC_ANYWHERE },
  { raw: "./src/**", selects: SRC_HERE, limits: SRC_ANYWHERE },
  { raw: "SRC/**", selects: SRC_HERE, limits: SRC_ANYWHERE },
  { raw: "src/**/", selects: SRC_HERE, limits: SRC_ANYWHERE },
  { raw: "/src/**", selects: SRC_HERE },
  { raw: "a/src/**", selects: ["a/src/a.ts"] },
  { raw: "x.ts", selects: ["x.ts", "a/x.ts"] },
  { raw: "./x.ts", selects: ["x.ts", "a/x.ts"] },
  { raw: "/x.ts", selects: ["x.ts"] },
  { raw: "X.TS", selects: ["x.ts", "a/x.ts"] },
  { raw: "Src/App.ts", selects: ["src/app.ts"] },
  { raw: "src/**.ts", selects: ["src/a.ts", "src/app.ts"] },
  { raw: "x.?s", selects: ["x.ts", "x.js", "a/x.ts"] },
  { raw: "x.[jt]s", selects: ["x.ts", "x.js", "a/x.ts"] },
  {
    raw: "[a-c]*",
    selects: [
      "a.txt",
      "a/x.ts",
      "a/src/a.ts",
      "lib/src/a.ts",
      "src/a.ts",
      "src/app.ts",
      "src/deep/a.ts",
      "src/deep/app.ts",
      "srcs/a.ts",
    ],
  },
  { raw: "[!a-w].ts", selects: ["x.ts", "a/x.ts"] },
  { raw: "[a].txt", selects: ["a.txt"] },
  { raw: "\\[a\\].txt", selects: ["[a].txt"] },
  { raw: "src?a.ts", selects: [] },
  { raw: "src[/]a.ts", selects: [] },
  { raw: "src//a.ts", selects: ["src/a.ts"] },
  { raw: "src/a.ts ", selects: ["src/a.ts"] },
  { raw: "!x.ts", selects: [] },
  { raw: "./!x.ts", selects: [] },
  { raw: "\\!x.ts", selects: ["!x.ts"] },
  { raw: "#x.ts", selects: [] },
  { raw: "\\#x.ts", selects: ["#x.ts"] },
  { raw: "src/{app,x}.ts", selects: [] },
  { raw: "src/***/app.ts", selects: [] },
  { raw: "***", selects: [] },
  { raw: "src/../x.ts", selects: [] },
  { raw: "../x.ts", selects: [] },
  { raw: "**", selects: FILES },
  { raw: "*", selects: FILES },
  { raw: "**/**", selects: FILES },
];

const TS_FILES = ["src/app.ts", "src/deep/a.ts", "src/a/b/c.ts", "x.ts", "sub/x.ts", "Foo.ts"];
const TRIED_FILES = [
  "src/app.ts",
  "src/deep/a.ts",
  "src/a/b/c.ts",
  "vendor/src/lib.js",
  "secrets/b",
  "a/secrets/b",
  "x.ts",
  "sub/x.ts",
  "ab.txt",
  "a?.txt",
  "[a].txt",
  "a.txt",
  ".env",
  "sub/.env",
  "docs/readme.md",
  "deep/docs/readme.md",
  "Foo.ts",
  "build/out/x.js",
  "foo bar.txt",
  "!neg.txt",
  "#h.txt",
];

// Each row is about `TRIED_FILES`. A row selects the files that Claude Code
// selects with the `if` of a hook, unless a comment on the row says otherwise
// (D-CPL4-09).
const TRIED: readonly PatternRow[] = [
  { raw: "src/**/a.ts", selects: ["src/deep/a.ts"] },
  { raw: "src/**/*.ts", selects: ["src/app.ts", "src/deep/a.ts", "src/a/b/c.ts"] },
  { raw: "**/app.ts", selects: ["src/app.ts"] },
  { raw: "**/*.ts", selects: TS_FILES },
  { raw: "*.ts", selects: TS_FILES },
  { raw: "secrets/**", selects: ["secrets/b"], limits: ["secrets/b", "a/secrets/b"] },
  { raw: "secrets/*", selects: ["secrets/b"] },
  { raw: "/secrets/**", selects: ["secrets/b"] },
  { raw: "a/secrets/**", selects: ["a/secrets/b"] },
  { raw: "**/secrets/**", selects: ["secrets/b", "a/secrets/b"] },
  { raw: "?.ts", selects: ["src/deep/a.ts", "src/a/b/c.ts", "x.ts", "sub/x.ts"] },
  { raw: "a?.txt", selects: ["ab.txt", "a?.txt"] },
  { raw: "[ab].txt", selects: ["a.txt"] },
  { raw: "[a-c]*.txt", selects: ["ab.txt", "a?.txt", "a.txt"] },
  // Claude Code selects no file here. Ours selects the file that the rule names.
  { raw: "a\\?.txt", selects: ["a?.txt"] },
  { raw: ".env", selects: [".env", "sub/.env"] },
  { raw: "**/.env", selects: [".env", "sub/.env"] },
  { raw: "docs/readme.md", selects: ["docs/readme.md"] },
  { raw: "docs", selects: ["docs/readme.md", "deep/docs/readme.md"] },
  { raw: "build", selects: ["build/out/x.js"] },
  { raw: "build/**", selects: ["build/out/x.js"] },
  { raw: "deep/**/readme.md", selects: ["deep/docs/readme.md"] },
  { raw: "foo.ts", selects: ["Foo.ts"] },
  { raw: "*.TS", selects: TS_FILES },
  { raw: "foo bar.txt", selects: ["foo bar.txt"] },
  { raw: "!neg.txt", selects: [] },
  { raw: "\\!neg.txt", selects: ["!neg.txt"] },
  { raw: "#h.txt", selects: [] },
  { raw: "a.txt ", selects: ["a.txt"] },
  { raw: "", selects: TRIED_FILES },
  { raw: "/**", selects: TRIED_FILES },
  { raw: "//**/x.ts", selects: ["x.ts", "sub/x.ts"] },
  { raw: "~/**", selects: [] },
  { raw: "src/deep/../app.ts", selects: [] },
  { raw: "src//app.ts", selects: ["src/app.ts"] },
  { raw: "src/a/**/c.ts", selects: ["src/a/b/c.ts"] },
  {
    raw: "**src/**",
    selects: ["src/app.ts", "src/deep/a.ts", "src/a/b/c.ts", "vendor/src/lib.js"],
  },
  { raw: "./*.ts", selects: TS_FILES },
];

const FILE_ROWS = [
  ...PATTERNS.map((row) => ({ ...row, all: FILES })),
  ...TRIED.map((row) => ({ ...row, all: TRIED_FILES })),
];

// Each row says whether a pattern selects the path `folder` itself.
const FOLDERS: readonly {
  readonly raw: string;
  readonly folder: string;
  readonly selects: boolean;
}[] = [
  { raw: "src/**", folder: "/work/src", selects: true },
  { raw: "./src/**", folder: "/work/src", selects: true },
  { raw: "/src/**", folder: "/work/src", selects: true },
  { raw: "a/src/**", folder: "/work/a/src", selects: true },
  { raw: "**/src/**", folder: "/work/a/src", selects: true },
  { raw: "~/.ssh/**", folder: "/home/reader/.ssh", selects: true },
  { raw: "//etc/**", folder: "/etc", selects: true },
  { raw: "*/**", folder: "/work/.env", selects: true },
  { raw: "src/*", folder: "/work/src", selects: false },
  { raw: "src/**/**", folder: "/work/src", selects: false },
  { raw: "src/**", folder: "/work/srcs", selects: false },
  { raw: "/src/**", folder: "/work/a/src", selects: false },
];

const FOLDER_ROWS = (["if", "deny"] as const).flatMap((mode) => {
  return FOLDERS.map((row) => ({ ...row, mode }));
});

describe("compilePathGlob", () => {
  test("compiles a normalized contained path glob into complete metadata", () => {
    // arrange
    const expectedMetadata = {
      raw: "./src/**/report-*.[JT]?",
      anchor: { kind: "cwd" },
      absoluteBase: "/workspace/project",
      tokens: [
        { kind: "literal", text: "src" },
        { kind: "slash" },
        { kind: "folders" },
        { kind: "literal", text: "report-" },
        { kind: "star" },
        { kind: "literal", text: "." },
        {
          kind: "one",
          negated: false,
          ranges: [
            { from: "j", to: "j" },
            { from: "t", to: "t" },
          ],
        },
        { kind: "one", negated: true, ranges: [] },
      ],
    };
    const expectedMatches = {
      contained: true,
      outsideBase: false,
    };

    // act
    const pathGlob = compilePathGlob(
      "./src/**/report-*.[JT]?",
      {
        homedir: "/home/reader",
        cwd: "/workspace/./project",
        projectRoot: "/workspace/root",
      },
      "if",
    );
    const metadata = {
      raw: pathGlob.raw,
      anchor: pathGlob.anchor,
      absoluteBase: pathGlob.absoluteBase,
      tokens: pathGlob.tokens,
    };
    const matches = {
      contained: pathGlob.testAbsolute("/workspace/project/src/deep/report-one.ts"),
      outsideBase: pathGlob.testAbsolute("/workspace/other/src/deep/report-one.ts"),
    };

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
    assert.deepStrictEqual(matches, expectedMatches);
  });

  for (const { title, raw, expectedMetadata, paths, expectedMatches } of [
    {
      title: "resolves a double slash before the project-root arm",
      raw: "//var/**",
      expectedMetadata: {
        raw: "//var/**",
        anchor: { kind: "filesystem-root" },
        absoluteBase: "",
        tokens: [{ kind: "literal", text: "var" }],
      },
      paths: {
        zeroSegments: "/var/",
        multipleSegments: "/var/log/app.log",
        wrongRoot: "/tmp/var/log/app.log",
      },
      expectedMatches: {
        zeroSegments: true,
        multipleSegments: true,
        wrongRoot: false,
      },
    },
    {
      title: "resolves a tilde slash to the normalized home base",
      raw: "~/notes/*.md",
      expectedMetadata: {
        raw: "~/notes/*.md",
        anchor: { kind: "home" },
        absoluteBase: "/home/reader",
        tokens: [
          { kind: "literal", text: "notes" },
          { kind: "slash" },
          { kind: "star" },
          { kind: "literal", text: ".md" },
        ],
      },
      paths: {
        directChild: "/home/reader/notes/readme.md",
        nestedChild: "/home/reader/notes/deep/readme.md",
        outsideBase: "/home/other/notes/readme.md",
      },
      expectedMatches: {
        directChild: true,
        nestedChild: false,
        outsideBase: false,
      },
    },
    {
      title: "resolves a dot slash before several names to the normalized cwd base",
      raw: "./src/*.ts",
      expectedMetadata: {
        raw: "./src/*.ts",
        anchor: { kind: "cwd" },
        absoluteBase: "/workspace/project",
        tokens: [
          { kind: "literal", text: "src" },
          { kind: "slash" },
          { kind: "star" },
          { kind: "literal", text: ".ts" },
        ],
      },
      paths: {
        directChild: "/workspace/project/src/main.ts",
        nestedChild: "/workspace/project/src/deep/main.ts",
        siblingPrefix: "/workspace/project-copy/src/main.ts",
      },
      expectedMatches: {
        directChild: true,
        nestedChild: false,
        siblingPrefix: false,
      },
    },
    {
      title: "resolves a single leading slash to the normalized project base",
      raw: "/docs/**",
      expectedMetadata: {
        raw: "/docs/**",
        anchor: { kind: "project-root" },
        absoluteBase: "/workspace/root",
        tokens: [{ kind: "literal", text: "docs" }],
      },
      paths: {
        zeroSegments: "/workspace/root/docs/",
        multipleSegments: "/workspace/root/docs/api/reference.md",
        filesystemRoot: "/docs/api/reference.md",
      },
      expectedMatches: {
        zeroSegments: true,
        multipleSegments: true,
        filesystemRoot: false,
      },
    },
    {
      title: "resolves a slash-bearing bare pattern to cwd",
      raw: "src/**",
      expectedMetadata: {
        raw: "src/**",
        anchor: { kind: "cwd" },
        absoluteBase: "/workspace/project",
        tokens: [{ kind: "literal", text: "src" }],
      },
      paths: {
        zeroSegments: "/workspace/project/src/",
        multipleSegments: "/workspace/project/src/a/b.ts",
        outsideBase: "/workspace/other/src/a/b.ts",
      },
      expectedMatches: {
        zeroSegments: true,
        multipleSegments: true,
        outsideBase: false,
      },
    },
    {
      title: "resolves one name to an any-depth cwd scan",
      raw: ".env",
      expectedMetadata: {
        raw: ".env",
        anchor: { kind: "gitignore-bare" },
        absoluteBase: "/workspace/project",
        tokens: [{ kind: "folders" }, { kind: "literal", text: ".env" }],
      },
      paths: {
        root: "/workspace/project/.env",
        nested: "/workspace/project/deep/nested/.env",
        differentName: "/workspace/project/deep/.env.local",
        siblingPrefix: "/workspace/project-copy/.env",
      },
      expectedMatches: {
        root: true,
        nested: true,
        differentName: false,
        siblingPrefix: false,
      },
    },
  ]) {
    test(title, () => {
      // arrange
      const expectedCompiledMetadata = expectedMetadata;
      const expectedPathMatches = expectedMatches;

      // act
      const pathGlob = compilePathGlob(
        raw,
        {
          homedir: "/home/reader/../reader",
          cwd: "/workspace/project/../project",
          projectRoot: "/workspace/root/../root",
        },
        "if",
      );
      const compiledMetadata = {
        raw: pathGlob.raw,
        anchor: pathGlob.anchor,
        absoluteBase: pathGlob.absoluteBase,
        tokens: pathGlob.tokens,
      };
      const pathMatches = Object.fromEntries(
        Object.entries(paths).map(([name, absolutePath]) => [
          name,
          pathGlob.testAbsolute(absolutePath),
        ]),
      );

      // assert
      assert.deepStrictEqual(compiledMetadata, expectedCompiledMetadata);
      assert.deepStrictEqual(pathMatches, expectedPathMatches);
    });
  }

  test("keeps anchor precedence stable when normalized bases are equal", () => {
    // arrange
    const expectedMetadata = [
      {
        raw: "~/home.txt",
        anchor: { kind: "home" },
        absoluteBase: "/same/base",
        tokens: [{ kind: "literal", text: "home.txt" }],
      },
      {
        raw: "./dot.txt",
        anchor: { kind: "gitignore-bare" },
        absoluteBase: "/same/base",
        tokens: [{ kind: "folders" }, { kind: "literal", text: "dot.txt" }],
      },
      {
        raw: "/project.txt",
        anchor: { kind: "project-root" },
        absoluteBase: "/same/base",
        tokens: [{ kind: "literal", text: "project.txt" }],
      },
      {
        raw: "dir/file.txt",
        anchor: { kind: "cwd" },
        absoluteBase: "/same/base",
        tokens: [
          { kind: "literal", text: "dir" },
          { kind: "slash" },
          { kind: "literal", text: "file.txt" },
        ],
      },
      {
        raw: "bare.txt",
        anchor: { kind: "gitignore-bare" },
        absoluteBase: "/same/base",
        tokens: [{ kind: "folders" }, { kind: "literal", text: "bare.txt" }],
      },
    ];

    // act
    const metadata = ["~/home.txt", "./dot.txt", "/project.txt", "dir/file.txt", "bare.txt"].map(
      (raw) => {
        const pathGlob = compilePathGlob(
          raw,
          { homedir: "/same/./base", cwd: "/same/./base", projectRoot: "/same/./base" },
          "if",
        );
        return {
          raw: pathGlob.raw,
          anchor: pathGlob.anchor,
          absoluteBase: pathGlob.absoluteBase,
          tokens: pathGlob.tokens,
        };
      },
    );

    // assert
    assert.deepStrictEqual(metadata, expectedMetadata);
  });

  for (const raw of ["", " "]) {
    test(`matches every path with the empty pattern ${JSON.stringify(raw)}`, () => {
      // arrange
      const pathGlob = compilePathGlob(raw, WORK, "if");

      // act
      const matches = ["/work", "/work/a.txt", "/other/a.txt"].map((file) =>
        pathGlob.testAbsolute(file),
      );

      // assert
      assert.deepStrictEqual(matches, [true, true, true]);
    });
  }

  for (const { raw, folder, below } of [
    { raw: "./", folder: true, below: false },
    { raw: "**", folder: true, below: true },
    { raw: "*", folder: true, below: true },
    { raw: "?", folder: false, below: true },
    { raw: "a", folder: false, below: true },
  ]) {
    test(`matches ${raw} against the working directory (${folder}) and a file in it (${below})`, () => {
      // arrange
      const pathGlob = compilePathGlob(raw, WORK, "if");

      // act
      const matches = {
        folder: pathGlob.testAbsolute("/work"),
        below: pathGlob.testAbsolute("/work/a"),
      };

      // assert
      assert.deepStrictEqual(matches, { folder, below });
    });
  }

  for (const { raw, file } of [
    { raw: "src/*.ts", file: "/src/a.ts" },
    { raw: "/src/*.ts", file: "/src/a.ts" },
    { raw: "~/src/*.ts", file: "/src/a.ts" },
    { raw: "//src/*.ts", file: "/src/a.ts" },
  ]) {
    test(`matches ${raw} below an anchor that is the root of the filesystem`, () => {
      // arrange
      const pathGlob = compilePathGlob(raw, { homedir: "/", cwd: "/", projectRoot: "/" }, "if");

      // act
      const matched = pathGlob.testAbsolute(file);

      // assert
      assert.strictEqual(matched, true);
    });
  }

  for (const { raw, selects, limits, all } of FILE_ROWS) {
    for (const { mode, expectedFiles } of [
      { mode: "if", expectedFiles: selects },
      { mode: "deny", expectedFiles: limits ?? selects },
    ] as const) {
      test(`D-CPL4-09: ${JSON.stringify(raw)} selects its files in the mode ${mode}`, () => {
        // arrange
        const pathGlob = compilePathGlob(raw, WORK, mode);

        // act
        const files = all.filter((file) => pathGlob.testAbsolute(`/work/${file}`));

        // assert
        assert.deepStrictEqual(files, expectedFiles);
      });

      test(`D-CPL4-09: ${JSON.stringify(raw)} selects the same Windows files in the mode ${mode}`, () => {
        // arrange
        const pathGlob = compilePathGlob(
          raw,
          { homedir: "C:\\Users\\me", cwd: "C:\\work", projectRoot: "C:\\work" },
          mode,
          path.win32,
        );

        // act
        const files = all.filter((file) =>
          pathGlob.testAbsolute(`c:\\Work\\${file.replaceAll("/", "\\")}`),
        );

        // assert
        assert.deepStrictEqual(files, expectedFiles);
      });
    }
  }

  for (const { raw, folder, selects, mode } of FOLDER_ROWS) {
    test(`D-CPL4-09: ${raw} selects the folder ${folder} itself (${selects}) in the mode ${mode}`, () => {
      // arrange
      const pathGlob = compilePathGlob(raw, WORK, mode);

      // act
      const selected = pathGlob.testAbsolute(folder);

      // assert
      assert.strictEqual(selected, selects);
    });
  }

  for (const { mode, selects } of [
    { mode: "if", selects: false },
    { mode: "deny", selects: true },
  ] as const) {
    test(`D-CPL4-09: src/** selects a folder src below another one (${selects}) in the mode ${mode}`, () => {
      // arrange
      const pathGlob = compilePathGlob("src/**", WORK, mode);

      // act
      const selected = pathGlob.testAbsolute("/work/a/src");

      // assert
      assert.strictEqual(selected, selects);
    });
  }

  for (const raw of ["/**", "~/**", "//**"]) {
    test(`matches ${raw} against every path below its anchor`, () => {
      // arrange
      const pathGlob = compilePathGlob(
        raw,
        { homedir: "/work", cwd: "/work", projectRoot: "/work" },
        "deny",
      );

      // act
      const selected = pathGlob.testAbsolute("/work/a/b.txt");

      // assert
      assert.strictEqual(selected, true);
    });
  }

  for (const { raw, selects } of [
    { raw: "[a-c]", selects: ["a", "b", "c"] },
    { raw: "[c-a]", selects: [] },
    { raw: "[!a-c]", selects: ["d", "-", "]", "[", "!", "?"] },
    { raw: "[^a-c]", selects: ["d", "-", "]", "[", "!", "?"] },
    { raw: "[a-]", selects: ["a", "-"] },
    { raw: "[]a]", selects: ["a", "]"] },
    { raw: "[!]a]", selects: ["b", "c", "d", "-", "[", "!", "?"] },
    { raw: "[a\\]b]", selects: ["a", "b", "]"] },
    { raw: "[\\!a]", selects: ["a", "!"] },
    { raw: "\\[", selects: ["["] },
    { raw: "\\?", selects: ["?"] },
    { raw: "[", selects: ["["] },
    { raw: "[]", selects: ["[]"] },
    { raw: "[a", selects: ["[a"] },
    { raw: "[[a?", selects: ["[[ab"] },
    { raw: "[a-", selects: ["[a-"] },
    { raw: "b\\", selects: ["b\\"] },
    { raw: "c\\ ", selects: ["c "] },
  ]) {
    test(`reads the signs of ${JSON.stringify(raw)} and leaves the plain letters`, () => {
      // arrange
      const names = [
        ...["a", "b", "c", "d", "-", "]", "[", "!", "?"],
        ...["[]", "[a", "[[ab", "[a-", "b\\", "c "],
      ];
      const pathGlob = compilePathGlob(raw, WORK, "if");

      // act
      const selected = names.filter((name) => pathGlob.testAbsolute(`/work/${name}`));

      // assert
      assert.deepStrictEqual(selected, selects);
    });
  }

  for (const { raw, folder, last } of [
    { raw: `./${"**/".repeat(12)}z`, folder: "d/", last: "z" },
    { raw: `${"**/a/".repeat(400)}z`, folder: "a/", last: "z" },
    { raw: `${"*a".repeat(400)}z`, folder: "aa", last: "z" },
  ]) {
    test(`judges the ${raw.length} characters of ${raw.slice(0, 12)}... against a long path in one pass`, () => {
      // arrange
      const pathGlob = compilePathGlob(raw, WORK, "if");
      const long = `/work/${folder.repeat(500)}`;

      // act
      const matches = {
        withoutEnd: pathGlob.testAbsolute(`${long}y`),
        withEnd: pathGlob.testAbsolute(`${long}${last}`),
      };

      // assert
      assert.deepStrictEqual(matches, { withoutEnd: false, withEnd: true });
    });
  }

  test("reads a pattern of many unclosed sets as plain letters in one pass", () => {
    // arrange
    const raw = "[".repeat(100_000);

    // act
    const pathGlob = compilePathGlob(raw, WORK, "deny");

    // assert
    assert.deepStrictEqual(pathGlob.tokens, [{ kind: "folders" }, { kind: "literal", text: raw }]);
  });

  for (const { raw, file, fires } of [
    { raw: "~/secret/**", file: "C:\\Users\\me\\secret\\a.txt", fires: true },
    { raw: "./src/*.ts", file: "C:\\work\\src\\a.ts", fires: true },
    { raw: "/docs/**", file: "C:\\work\\docs\\a\\b.md", fires: true },
    { raw: "a.txt", file: "C:\\work\\deep\\a.txt", fires: true },
    { raw: "~/secret/**", file: "C:\\Users\\me\\open\\a.txt", fires: false },
    { raw: "./src/*.ts", file: "C:\\work\\src\\deep\\a.ts", fires: false },
    { raw: "//c/**/.env", file: "C:\\x\\deep\\.env", fires: true },
    { raw: "//c/x/**", file: "C:\\x", fires: true },
    { raw: "//c/**", file: "C:\\", fires: true },
    { raw: "//**/.env", file: "D:\\.env", fires: true },
    { raw: "//server/share/**", file: "\\\\server\\share\\a.txt", fires: true },
    { raw: "//c/**/.env", file: "D:\\x\\.env", fires: false },
    { raw: "//C:/x/.env", file: "C:\\x\\.env", fires: false },
  ]) {
    test(`matches ${raw} against the Windows path ${file} (${fires}) by its segments`, () => {
      // arrange
      const pathGlob = compilePathGlob(
        raw,
        { homedir: "C:\\Users\\me", cwd: "C:\\work", projectRoot: "C:\\work" },
        "if",
        path.win32,
      );

      // act
      const matched = pathGlob.testAbsolute(file);

      // assert
      assert.strictEqual(matched, fires);
    });
  }
});
