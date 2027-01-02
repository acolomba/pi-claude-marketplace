import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  agentToolRefusal,
  emitGeneratedAgentFile,
  emitGeneratedAgentFrontmatter,
  readAgentFrontmatter,
  readGeneratedAgentGrants,
  withGeneratedAgentGrants,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts";
import { parseFrontmatter } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

import type { GeneratedToolsFields } from "../../../extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts";

describe("readAgentFrontmatter", () => {
  for (const [setting, expected] of [
    ["{cacheTtl: 1h}", "1h"],
    ["1h", ""],
    ["{cacheTtl: [5m]}", ""],
  ] as const) {
    test(`reads only a scalar cache lifetime inside experimental: ${setting}`, () => {
      const file = readAgentFrontmatter(`---\nexperimental: ${setting}\n---\nBody.`);
      assert.strictEqual(file.raw.experimental, expected);
    });
  }

  for (const { description, agentFile, expectedAgentFile } of [
    {
      description: "a quoted worktree isolation mode",
      agentFile: '---\nisolation: "worktree"\n---\nBody.\n',
      expectedAgentFile: { raw: { isolation: "worktree" }, body: "Body." },
    },
    {
      description: "a list of isolation modes as an invalid request",
      agentFile: "---\nisolation: [worktree]\n---\nBody.\n",
      expectedAgentFile: { raw: { isolation: "" }, body: "Body." },
    },
    {
      description:
        "a repaired description and the tool list on lines that end with a lone carriage return",
      agentFile: "---\rdescription: Reviews: code.\rtools: Read\r---\rReview.",
      expectedAgentFile: { raw: { description: "Reviews: code.", tools: "Read" }, body: "Review." },
    },
    {
      description: "a plain body without frontmatter",
      agentFile: "Plain body.\n",
      expectedAgentFile: { raw: {}, body: "Plain body.\n" },
    },
    {
      description: "a bare opening delimiter as body text",
      agentFile: "---",
      expectedAgentFile: { raw: {}, body: "---" },
    },
    {
      description: "an unclosed frontmatter block as body text",
      agentFile: "---\nname: reviewer\nno closing delimiter\n",
      expectedAgentFile: {
        raw: {},
        body: "---\nname: reviewer\nno closing delimiter\n",
      },
    },
    {
      description: "leading body blank lines as one newline",
      agentFile: "\n\n\nBody.\n",
      expectedAgentFile: { raw: {}, body: "\nBody.\n" },
    },
    {
      description: "D-PG7-01: a double-quoted description and name without their quote marks",
      agentFile: '---\nname: "x"\ndescription: "Reviews: code."\n---\nBody.\n',
      expectedAgentFile: { raw: { name: "x", description: "Reviews: code." }, body: "Body." },
    },
    {
      description: "D-PG7-01: a single-quoted name without its quote marks",
      agentFile: "---\nname: 'x'\n---\nBody.\n",
      expectedAgentFile: { raw: { name: "x" }, body: "Body." },
    },
    {
      description: "D-PG7-01: a value without the comment after it",
      agentFile: "---\ntools: Read # note\n---\nBody.\n",
      expectedAgentFile: { raw: { tools: "Read" }, body: "Body." },
    },
    {
      description: "a literal block with its lines and YAML's final line feed",
      agentFile: "---\ndescription: |\n  First line.\n  Second line.\ntools: Read\n---\nBody.\n",
      expectedAgentFile: {
        raw: { description: "First line.\nSecond line.\n", tools: "Read" },
        body: "Body.",
      },
    },
    {
      description: "a folded block on one line",
      agentFile: "---\ndescription: >\n  First line.\n  Second line.\n---\nBody.\n",
      expectedAgentFile: { raw: { description: "First line. Second line.\n" }, body: "Body." },
    },
    {
      description: "D-PG7-05: sequences as their items joined with a comma",
      agentFile:
        "---\ntools: [Read, Agent(a, b)]\ndisallowedTools:\n  - Bash\n  - Edit\nskills:\n- alpha\n- beta\n---\nBody.\n",
      expectedAgentFile: {
        raw: { tools: "Read,Agent(a,b)", disallowedTools: "Bash,Edit", skills: "alpha,beta" },
        body: "Body.",
      },
    },
    {
      description: "D-RG15-01: a memory list of one scope as that scope",
      agentFile: "---\nmemory: [project]\n---\nBody.\n",
      expectedAgentFile: { raw: { memory: "project" }, body: "Body." },
    },
    {
      description: "D-PG7-05: booleans and numbers as their text, and yes as a string",
      agentFile:
        "---\nbackground: true\nasync: True\nname: 123\neffort: 32000\nmemory: yes\n---\nBody.\n",
      expectedAgentFile: {
        raw: { background: "true", async: "true", name: "123", effort: "32000", memory: "yes" },
        body: "Body.",
      },
    },
    {
      description: "D-PG7-05: an empty value and a YAML null as the empty string",
      agentFile: "---\ntools:\ndisallowedTools: ~\n---\nBody.\n",
      expectedAgentFile: { raw: { tools: "", disallowedTools: "" }, body: "Body." },
    },
    {
      description: "D-PG7-05: a mapping value as the empty string under its own key",
      agentFile: "---\nhooks:\n  before: read\ndescription:\n  nested: key\n---\nBody.\n",
      expectedAgentFile: { raw: { hooks: "", description: "" }, body: "Body." },
    },
    {
      description: "T-07-05: a key with a line break, stored with a space in its place",
      agentFile: '---\n"first\\nsecond": value\n---\nBody.\n',
      expectedAgentFile: { raw: { "first second": "value" }, body: "Body." },
    },
    {
      description: "D-PG7-04: no fields and a reason for a block that is plain text",
      agentFile: "---\njust text\n---\nBody.\n",
      expectedAgentFile: {
        raw: {},
        body: "Body.",
        parseError: "the frontmatter is not a mapping of keys",
      },
    },
    {
      description: "D-PG7-04: no fields and a reason for a block that is a sequence",
      agentFile: "---\n- Read\n- Bash\n---\nBody.\n",
      expectedAgentFile: {
        raw: {},
        body: "Body.",
        parseError: "the frontmatter is not a mapping of keys",
      },
    },
    {
      description:
        "D-PG7-02: an unquoted colon description beside a quoted model, through the repair",
      agentFile: '---\ndescription: Reviews: code and tests\nmodel: "sonnet"\n---\nBody.\n',
      expectedAgentFile: {
        raw: { description: "Reviews: code and tests", model: "sonnet" },
        body: "Body.",
      },
    },
    {
      description: "D-PG7-02 / D-CF4-08: values that open with a star, an at sign, or a backtick",
      agentFile: "---\ntools: *\nname: @reviewer\ndescription: `review` the change\n---\nBody.\n",
      expectedAgentFile: {
        raw: { tools: "*", name: "@reviewer", description: "`review` the change" },
        body: "Body.",
      },
    },
    {
      description: "D-RG17-09: a tool list beside a hint whose brackets YAML refuses",
      agentFile: "---\nargument-hint: [a] [b]\ntools: [Read, Grep]\n---\nBody.\n",
      expectedAgentFile: {
        raw: { "argument-hint": "[a] [b]", tools: "Read,Grep" },
        body: "Body.",
      },
    },
    {
      description: "D-PG7-19: the last value of a key written twice, as Claude Code keeps it",
      agentFile: "---\nname: a\ntools: Read\ntools: Read, Grep\n---\nBody.\n",
      expectedAgentFile: { raw: { name: "a", tools: "Read, Grep" }, body: "Body." },
    },
    {
      description: "D-PG7-19: the last value of a repeated key beside a repaired colon value",
      agentFile: "---\ndescription: Use: x\ntools: Bash\ntools: Read\n---\nBody.\n",
      expectedAgentFile: { raw: { description: "Use: x", tools: "Read" }, body: "Body." },
    },
    {
      description:
        "D-PG7-19: the last value of a key whose earlier copy is a list in a CRLF source",
      agentFile:
        "---\r\nname: a\r\ntools:\r\n  - Read\r\n  - Bash\r\ntools: Grep\r\n---\r\nBody.\r\n",
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description: "D-PG7-19: the last value of a key whose last copy is a list in a CRLF source",
      agentFile: "---\r\nname: a\r\ntools: Read\r\ntools:\r\n  - Grep\r\n---\r\nBody.\r\n",
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description:
        "D-PG7-19: the last value of a key whose earlier copy lists its items at column 0",
      agentFile: "---\nname: a\ntools:\n- Read\n- Bash\ntools: Grep\n---\nBody.\n",
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description:
        "D-PG7-19: the last value of a key whose earlier column-0 list holds a comment line",
      agentFile: "---\nname: a\ntools:\n- Read\n# c\n- Bash\ntools: Grep\n---\nBody.\n",
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description:
        "D-PG7-19: the last value of a key whose earlier indented list holds a comment line",
      agentFile: "---\nname: a\ntools:\n  - Read\n# c\n  - Bash\ntools: Grep\n---\nBody.\n",
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description: "D-PG7-19: the last value of a key written once quoted and once plain",
      agentFile: '---\nname: a\ntools: Read\n"tools": Grep\n---\nBody.\n',
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description: "D-PG7-19: the last value of a key written once with a blank before its colon",
      agentFile: "---\nname: a\ntools : Read\ntools: Grep\n---\nBody.\n",
      expectedAgentFile: { raw: { name: "a", tools: "Grep" }, body: "Body." },
    },
    {
      description: "the same fields for a CRLF source as for its LF form",
      agentFile: "---\r\nname: reviewer\r\ntools:\r\n  - Read\r\n  - Bash\r\n---\r\nBody.\r\n",
      expectedAgentFile: { raw: { name: "reviewer", tools: "Read,Bash" }, body: "Body." },
    },
  ]) {
    test(`returns ${description}`, () => {
      // arrange
      const sourceAgentFile = agentFile;
      const expectedParsedAgentFile = expectedAgentFile;

      // act
      const parsedAgentFile = readAgentFrontmatter(sourceAgentFile);

      // assert
      assert.deepStrictEqual(parsedAgentFile, expectedParsedAgentFile);
    });
  }

  test("T-07-03: keeps a __proto__ key as data that sets no other field", () => {
    // arrange
    const sourceAgentFile = "---\n__proto__:\n  tools: Bash\nname: reviewer\n---\nBody.\n";

    // act
    const parsedAgentFile = readAgentFrontmatter(sourceAgentFile);

    // assert
    assert.strictEqual(Object.getPrototypeOf(parsedAgentFile.raw), Object.prototype);
    assert.deepStrictEqual(Object.keys(parsedAgentFile.raw), ["__proto__", "name"]);
    assert.strictEqual(parsedAgentFile.raw.tools, undefined);
    assert.strictEqual(parsedAgentFile.body, "Body.");
  });

  test("D-PG7-04: gives no fields and the first parse's message for an unterminated quote", () => {
    // arrange
    const sourceAgentFile = '---\ndescription: "open\ntools: Read\n---\nBody after.\n';
    const expectedParsedAgentFile = {
      raw: {},
      body: "Body after.",
      parseError: 'Missing closing "quote at line 2, column 12:\n\ntools: Read\n           ^\n',
    };

    // act
    const parsedAgentFile = readAgentFrontmatter(sourceAgentFile);

    // assert
    assert.deepStrictEqual(parsedAgentFile, expectedParsedAgentFile);
  });

  test("D-PG7-04: reports the defect the repair left when the repaired block fails too", () => {
    // arrange
    const sourceAgentFile =
      "---\ndescription: Reviews: code\ntools: 'Read' Grep\n---\nBody after.\n";
    const expectedParsedAgentFile = {
      raw: {},
      body: "Body after.",
      parseError:
        "Unexpected scalar at node end at line 2, column 15:\n\ntools: 'Read' Grep\n              ^^^^\n",
    };

    // act
    const parsedAgentFile = readAgentFrontmatter(sourceAgentFile);

    // assert
    assert.deepStrictEqual(parsedAgentFile, expectedParsedAgentFile);
  });

  test("D-PG7-04: names the source's line of a defect after a blanked repeated key", () => {
    // arrange
    const sourceAgentFile = '---\ntools: Read\ntools: Bash\ndescription: "open\n---\nBody.\n';

    // act
    const parsedAgentFile = readAgentFrontmatter(sourceAgentFile);

    // assert
    assert.match(parsedAgentFile.parseError ?? "", /^Missing closing "quote at line 3, /u);
  });

  test("parses a source led by a byte-order mark identically to the unmarked source", () => {
    // arrange
    const sourceAgentFile = `---
name: reviewer
description: Reviews changes
model: sonnet
tools: Read,Bash
---
Review the change.
`;
    const markedSourceAgentFile = `\uFEFF${sourceAgentFile}`;
    const expectedParsedAgentFile = {
      raw: {
        name: "reviewer",
        description: "Reviews changes",
        model: "sonnet",
        tools: "Read,Bash",
      },
      body: "Review the change.",
    };

    // act
    const parsedMarkedAgentFile = readAgentFrontmatter(markedSourceAgentFile);
    const parsedAgentFile = readAgentFrontmatter(sourceAgentFile);

    // assert
    assert.deepStrictEqual(parsedMarkedAgentFile, expectedParsedAgentFile);
    assert.deepStrictEqual(parsedAgentFile, expectedParsedAgentFile);
  });

  test("repairs a source led by a byte-order mark as the unmarked source", () => {
    // arrange
    const sourceAgentFile = "---\ntools: *\n---\nBody.\n";
    const markedSourceAgentFile = `\uFEFF${sourceAgentFile}`;

    // act
    const parsedMarkedAgentFile = readAgentFrontmatter(markedSourceAgentFile);

    // assert
    assert.deepStrictEqual(parsedMarkedAgentFile, { raw: { tools: "*" }, body: "Body." });
  });

  test("keeps a doubled byte-order mark on the no-frontmatter path", () => {
    // arrange
    // T-FMBOM-02: Pi strips only one marker, so a doubled marker still fails
    // closed rather than being cleaned into a parseable fence.
    const doublyMarkedSourceAgentFile = `\uFEFF\uFEFF---
name: reviewer
---
Review the change.
`;

    // act
    const parsedAgentFile = readAgentFrontmatter(doublyMarkedSourceAgentFile);

    // assert
    assert.deepStrictEqual(parsedAgentFile, {
      raw: {},
      body: "\uFEFF---\nname: reviewer\n---\nReview the change.\n",
    });
  });
});

describe("emitGeneratedAgentFile", () => {
  for (const { description, scalar, expectedScalar } of [
    {
      description: "plain text unchanged",
      scalar: "plain description",
      expectedScalar: "plain description",
    },
    {
      description: "D-PG7-18: matching double quotes as a literal block",
      scalar: '"quoted description"',
      expectedScalar: '|-\n  "quoted description"',
    },
    {
      description: "D-PG7-18: matching single quotes as a literal block",
      scalar: "'quoted description'",
      expectedScalar: "|-\n  'quoted description'",
    },
    {
      description: "D-PG7-18: an unmatched opening double quote as a literal block",
      scalar: '"quoted description',
      expectedScalar: '|-\n  "quoted description',
    },
    {
      description: "D-PG7-18: an unmatched opening single quote as a literal block",
      scalar: "'quoted description",
      expectedScalar: "|-\n  'quoted description",
    },
    ...[
      { scalar: "Reviews: code.", label: "a colon before a space" },
      { scalar: "Reviews the code:", label: "a colon at its end" },
      { scalar: "Reviews #1 and #2", label: "a comment after a space" },
      { scalar: "@reviewer checks it", label: "a leading at sign" },
      { scalar: "- checks it", label: "a leading dash" },
      { scalar: "[draft] checks it", label: "a leading bracket" },
      { scalar: "123", label: "a number" },
      { scalar: "true", label: "a boolean" },
      { scalar: "null", label: "a null" },
    ].map(({ scalar, label }) => ({
      description: `D-PG7-18: ${label} as a literal block`,
      scalar,
      expectedScalar: `|-\n  ${scalar}`,
    })),
    {
      description: "D-PG7-18: a colon and a hash that YAML reads as text unchanged",
      scalar: "Runs at 10:30 on issue#5",
      expectedScalar: "Runs at 10:30 on issue#5",
    },
    {
      description: "two lines as a literal block with a two-space indent",
      scalar: "first line\nsecond line",
      expectedScalar: "|-\n  first line\n  second line",
    },
    {
      description: "a blank line as an empty line and leading spaces kept after the indent",
      scalar: "first line\n\n   indented line",
      expectedScalar: "|-\n  first line\n\n     indented line",
    },
    {
      description: "key, comment, and fence lines indented inside the block (AG-8)",
      scalar: "Intro.\nname: injected\ntools: bash\n# not a comment\n---\nEnd.",
      expectedScalar:
        "|-\n  Intro.\n  name: injected\n  tools: bash\n  # not a comment\n  ---\n  End.",
    },
    ...[
      { separator: "\r\n", label: "CRLF" },
      { separator: "\r", label: "a lone carriage return" },
      { separator: "\u2028", label: "U+2028" },
      { separator: "\u2029", label: "U+2029" },
    ].map(({ separator, label }) => ({
      description: `lines separated by ${label} as a literal block`,
      scalar: `first line${separator}second line`,
      expectedScalar: "|-\n  first line\n  second line",
    })),
    ...["|", "|-", ">", ">-"].map((header) => ({
      description: `the block header ${header} alone as a literal block`,
      scalar: header,
      expectedScalar: `|-\n  ${header}`,
    })),
    {
      description: "the empty scalar as an empty literal block",
      scalar: "",
      expectedScalar: "|-\n",
    },
  ]) {
    test(`emits a description with ${description}`, () => {
      // arrange
      const expectedAgentFile = `---
name: reviewer
description: ${expectedScalar}
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: agents/reviewer.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Review files.
`;

      // act
      const agentFile = emitGeneratedAgentFile({
        frontmatter: { name: "reviewer", description: scalar, skills: [], inheritSkills: false },
        provenance: {
          pluginName: "acme",
          sourceName: "reviewer",
          sourcePath: "agents/reviewer.md",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
        },
        body: "Review files.",
      });

      // assert
      assert.strictEqual(agentFile, expectedAgentFile);
    });
  }

  for (const { description, provenanceValue, expectedProvenanceValue } of [
    {
      description: "plain provenance unchanged",
      provenanceValue: "agents/reviewer.md",
      expectedProvenanceValue: "agents/reviewer.md",
    },
    {
      description: "LF and CRLF sequences as spaces",
      provenanceValue: "agents/reviewer.md\ninjected: field\r\nwarning",
      expectedProvenanceValue: '"agents/reviewer.md injected: field warning"',
    },
    {
      description: "a lone CR, U+2028, U+2029, and other control characters as spaces",
      provenanceValue: "agents/reviewer.md\rinjected: field\u2028a\u2029b\tc\u0000d",
      expectedProvenanceValue: '"agents/reviewer.md injected: field a b c d"',
    },
    {
      description: "the empty provenance as an empty quoted string",
      provenanceValue: "",
      expectedProvenanceValue: '""',
    },
    {
      description: "a value with a colon and a space double-quoted",
      provenanceValue: 'unknown thinking value "a: b: c" -- omitted',
      expectedProvenanceValue: String.raw`"unknown thinking value \"a: b: c\" -- omitted"`,
    },
    {
      description: "a value with a backslash and a quote mark escaped",
      provenanceValue: String.raw`'C:\x"`,
      expectedProvenanceValue: String.raw`"'C:\\x\""`,
    },
    {
      description: "a value YAML reads as a number double-quoted",
      provenanceValue: "123",
      expectedProvenanceValue: '"123"',
    },
  ]) {
    test(`emits source provenance with ${description}`, () => {
      // arrange
      const expectedAgentFile = `---
name: reviewer
description: Reviews files
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: ${expectedProvenanceValue}
  originalModel: ${expectedProvenanceValue}
  droppedFields:
    - ${expectedProvenanceValue}
  droppedTools:
    - ${expectedProvenanceValue}
  warnings:
    - ${expectedProvenanceValue}
---

Review files.
`;

      // act
      const agentFile = emitGeneratedAgentFile({
        frontmatter: {
          name: "reviewer",
          description: "Reviews files",
          skills: [],
          inheritSkills: false,
        },
        provenance: {
          pluginName: "acme",
          sourceName: "reviewer",
          sourcePath: provenanceValue,
          originalModel: provenanceValue,
          droppedFields: [provenanceValue],
          droppedTools: [provenanceValue],
          warnings: [provenanceValue],
        },
        body: "Review files.",
      });

      // assert
      assert.strictEqual(agentFile, expectedAgentFile);
    });
  }

  test("T-07-05: writes provenance values that Pi's YAML reader reads back as written", () => {
    // arrange
    const values = [
      "'Bash",
      "*",
      "@x",
      "`x",
      "%x",
      "[x",
      "x: y: z",
      '"Bash"',
      String.raw`a\b`,
      "",
      "true",
      " - x",
      " ? x",
      " ,x",
    ];
    const frontmatter = emitGeneratedAgentFrontmatter({
      frontmatter: {
        name: "reviewer",
        description: "Reviews files",
        skills: [],
        inheritSkills: false,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "reviewer",
        sourcePath: "@agents/reviewer.md",
        originalModel: "[sonnet",
        droppedFields: values,
        droppedTools: values,
        warnings: values,
      },
    });

    // act
    const parsed = parseFrontmatter(`${frontmatter}\nReview files.\n`).frontmatter;

    // assert
    assert.deepStrictEqual(parsed.provenance, {
      generatedBy: "pi-claude-marketplace",
      sourcePlugin: "acme",
      sourceAgent: "reviewer",
      sourcePath: "@agents/reviewer.md",
      originalModel: "[sonnet",
      droppedFields: values,
      droppedTools: values,
      warnings: values,
    });
  });

  for (const { pluginName, sourceName } of [
    { pluginName: "acme", sourceName: "Reviewer: code" },
    { pluginName: "@acme", sourceName: "'reviewer" },
    { pluginName: "acme", sourceName: "reviewer #2" },
  ]) {
    test(`T-07-05: writes the names of plugin ${JSON.stringify(pluginName)} agent ${JSON.stringify(sourceName)} so Pi's YAML reader reads them back`, () => {
      // arrange
      const name = `${pluginName}:${sourceName}`;
      const alias = `pi-claude-marketplace-${pluginName}-${sourceName}`;
      const frontmatter = emitGeneratedAgentFrontmatter({
        frontmatter: {
          name,
          description: "Reviews files",
          aliases: [alias],
          skills: [],
          inheritSkills: false,
        },
        provenance: {
          pluginName,
          sourceName,
          sourcePath: "agents/reviewer.md",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
        },
      });

      // act
      const parsed = parseFrontmatter<{
        name: string;
        aliases: string;
        provenance: { sourcePlugin: string; sourceAgent: string };
      }>(`${frontmatter}\nReview files.\n`).frontmatter;

      // assert
      assert.deepStrictEqual(
        {
          name: parsed.name,
          aliases: parsed.aliases,
          sourcePlugin: parsed.provenance.sourcePlugin,
          sourceAgent: parsed.provenance.sourceAgent,
        },
        { name, aliases: alias, sourcePlugin: pluginName, sourceAgent: sourceName },
      );
    });
  }

  test("T-07-05: leaves bare a name that YAML misreads but that holds a double quote", () => {
    // arrange
    const name = 'acme:say "hi": now';

    // act
    const frontmatter = emitGeneratedAgentFrontmatter({
      frontmatter: { name, description: "Reviews files", skills: [], inheritSkills: false },
      provenance: {
        pluginName: "acme",
        sourceName: 'say "hi": now',
        sourcePath: "agents/reviewer.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
    });

    // assert
    assert.strictEqual(frontmatter.split("\n")[1], `name: ${name}`);
  });

  test("renders nonempty aliases before optional metadata and preserves body bytes", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "pi-claude-marketplace-acme-reviewer",
        description: "Review source changes",
        aliases: ["review", "audit"],
        model: "anthropic/claude-sonnet-4-6",
        skills: [],
        inheritSkills: false,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "reviewer",
        sourcePath: "agents/reviewer.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "Review the source.\nKeep the final newline.\n",
    };
    const expectedGeneratedAgentFile = `---
name: pi-claude-marketplace-acme-reviewer
description: Review source changes
aliases: review,audit
model: anthropic/claude-sonnet-4-6
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: agents/reviewer.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Review the source.
Keep the final newline.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("emits complete metadata, sanitized provenance, and exact body bytes", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "pi-claude-marketplace-acme-reviewer",
        description: '"Review\nsource changes"',
        model: "anthropic/claude-sonnet-4-6",
        tools: ["read", "bash"] as const,
        thinking: "high",
        skills: ["acme-review", "acme-check"],
        inheritSkills: true,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "reviewer",
        sourcePath: "agents/reviewer.md\ninjectedKey: blocked",
        originalModel: "sonnet\r\noriginalModelInjection: blocked",
        droppedFields: ["color\nfieldInjection: blocked", "permissionMode"],
        droppedTools: ["WebFetch\r\ntoolInjection: blocked"],
        warnings: ["first warning\nwarningInjection: blocked", "second warning"],
      },
      body: "Review the source.",
    };
    const expectedGeneratedAgentFile = `---
name: pi-claude-marketplace-acme-reviewer
description: |-
  "Review
  source changes"
model: anthropic/claude-sonnet-4-6
tools: read,bash
thinking: high
skills: acme-review,acme-check
skillPath: ../pi-claude-marketplace/resources/skills
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: "agents/reviewer.md injectedKey: blocked"
  originalModel: "sonnet originalModelInjection: blocked"
  droppedFields:
    - "color fieldInjection: blocked"
    - permissionMode
  droppedTools:
    - "WebFetch toolInjection: blocked"
  warnings:
    - "first warning warningInjection: blocked"
    - second warning
---

Review the source.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("omits optional metadata and renders empty provenance lists inline", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "pi-claude-marketplace-acme-reader",
        description: "Read source changes",
        tools: ["read"] as const,
        skills: [],
        inheritSkills: false,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "reader",
        sourcePath: "agents/reader.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "\nBody already has framing.\n",
    };
    const expectedGeneratedAgentFile = `---
name: pi-claude-marketplace-acme-reader
description: Read source changes
tools: read
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reader
  sourcePath: agents/reader.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body already has framing.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("omits the tool allowlist and renders excludeTools when the agent inherits Pi defaults", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "pi-claude-marketplace-acme-scout",
        description: "Scout source changes",
        excludeTools: ["edit", "write"] as const,
        thinking: "high",
        skills: [],
        inheritSkills: true,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "scout",
        sourcePath: "agents/scout.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "\nScout body.\n",
    };
    const expectedGeneratedAgentFile = `---
name: pi-claude-marketplace-acme-scout
description: Scout source changes
excludeTools: edit,write
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: scout
  sourcePath: agents/scout.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Scout body.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("D-PG7-09: writes allowNestedSubagents after excludeTools and before thinking", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "pi-claude-marketplace-acme-scout",
        description: "Scout source changes",
        excludeTools: ["bash"] as const,
        allowNestedSubagents: true as const,
        thinking: "high",
        skills: [],
        inheritSkills: true,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "scout",
        sourcePath: "agents/scout.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "\nScout body.\n",
    };
    const expectedGeneratedAgentFile = `---
name: pi-claude-marketplace-acme-scout
description: Scout source changes
excludeTools: bash
allowNestedSubagents: true
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: scout
  sourcePath: agents/scout.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Scout body.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("D-PG7-09: writes allowNestedSubagents after aliases and model when nothing is excluded", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "acme:scout",
        description: "Scout source changes",
        aliases: ["pi-claude-marketplace-acme-scout"],
        model: "inherit",
        allowNestedSubagents: true as const,
        thinking: "high",
        skills: [],
        inheritSkills: true,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "scout",
        sourcePath: "agents/scout.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "\nScout body.\n",
    };
    const expectedGeneratedAgentFile = `---
name: acme:scout
description: Scout source changes
aliases: pi-claude-marketplace-acme-scout
model: inherit
allowNestedSubagents: true
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: scout
  sourcePath: agents/scout.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Scout body.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("D-PG7-12: writes the tools line, then the excludeTools line", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "acme:scout",
        description: "Scout source changes",
        tools: ["read", "mcp:plugin_acme_db_"] as const,
        excludeTools: ["mcp__plugin_acme_db__drop"] as const,
        skills: [],
        inheritSkills: false,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "scout",
        sourcePath: "agents/scout.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "\nScout body.\n",
    };
    const expectedGeneratedAgentFile = `---
name: acme:scout
description: Scout source changes
tools: read,mcp:plugin_acme_db_
excludeTools: mcp__plugin_acme_db__drop
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: scout
  sourcePath: agents/scout.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Scout body.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  test("D-PG7-09: refuses allowNestedSubagents beside an explicit tools list", () => {
    // arrange
    const fields = {
      tools: ["read"],
      allowNestedSubagents: true,
    } as const;

    // act
    // @ts-expect-error -- D-PG7-09: the key would grant nesting to a list that has no Agent.
    const refused: GeneratedToolsFields = fields;

    // assert
    assert.deepStrictEqual(refused, { tools: ["read"], allowNestedSubagents: true });
  });

  test("adds the missing trailing newline", () => {
    // arrange
    const generatedAgent = {
      frontmatter: {
        name: "pi-claude-marketplace-acme-writer",
        description: "Write source changes",
        tools: ["write"] as const,
        skills: [],
        inheritSkills: false,
      },
      provenance: {
        pluginName: "acme",
        sourceName: "writer",
        sourcePath: "agents/writer.md",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
      },
      body: "\nBody lacks its final newline.",
    };
    const expectedGeneratedAgentFile = `---
name: pi-claude-marketplace-acme-writer
description: Write source changes
tools: write
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: writer
  sourcePath: agents/writer.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body lacks its final newline.
`;

    // act
    const generatedAgentFile = emitGeneratedAgentFile(generatedAgent);

    // assert
    assert.strictEqual(generatedAgentFile, expectedGeneratedAgentFile);
  });

  for (const inheritSkills of [true, false]) {
    test(`writes inheritSkills: ${inheritSkills} for the agent`, () => {
      // arrange
      const expectedAgentFile = `---
name: acme:bot
description: d
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: ${inheritSkills}
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: agents/bot.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body.
`;

      // act
      const agentFile = emitGeneratedAgentFile({
        frontmatter: { name: "acme:bot", description: "d", skills: [], inheritSkills },
        provenance: {
          pluginName: "acme",
          sourceName: "bot",
          sourcePath: "agents/bot.md",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
        },
        body: "Body.",
      });

      // assert
      assert.strictEqual(agentFile, expectedAgentFile);
    });
  }

  for (const launchAsync of [true, false]) {
    test(`D-CF4-05 writes async: ${launchAsync} right after the inheritSkills line`, () => {
      // arrange
      const expectedAgentFile = `---
name: acme:bot
description: d
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
async: ${launchAsync}
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: agents/bot.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body.
`;

      // act
      const agentFile = emitGeneratedAgentFile({
        frontmatter: {
          name: "acme:bot",
          description: "d",
          skills: [],
          inheritSkills: false,
          async: launchAsync,
        },
        provenance: {
          pluginName: "acme",
          sourceName: "bot",
          sourcePath: "agents/bot.md",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
        },
        body: "Body.",
      });

      // assert
      assert.strictEqual(agentFile, expectedAgentFile);
    });
  }

  for (const scope of ["project", "user"] as const) {
    test(`D-RG15-01: writes the memory field of the scope ${scope} right after the async line`, () => {
      // arrange
      const memory = { scope, path: "acme-bot" };
      const expectedAgentFile = `---
name: acme:bot
description: d
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
async: true
memory:
  scope: ${scope}
  path: acme-bot
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: agents/bot.md
  droppedFields: []
  droppedTools: []
  warnings: []
---

Body.
`;

      // act
      const agentFile = emitGeneratedAgentFile({
        frontmatter: {
          name: "acme:bot",
          description: "d",
          skills: [],
          inheritSkills: false,
          async: true,
          memory,
        },
        provenance: {
          pluginName: "acme",
          sourceName: "bot",
          sourcePath: "agents/bot.md",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
        },
        body: "Body.",
      });

      // assert
      assert.strictEqual(agentFile, expectedAgentFile);
      assert.deepStrictEqual(parseFrontmatter(agentFile).frontmatter.memory, memory);
    });
  }
});

describe("emitGeneratedAgentFrontmatter", () => {
  const agentFields = {
    frontmatter: {
      name: "acme:reviewer",
      description: "Reviews files",
      tools: ["read", "mcp:plugin_acme_db/query"],
      skills: [],
      inheritSkills: false,
      async: true,
    },
    provenance: {
      pluginName: "acme",
      sourceName: "reviewer",
      sourcePath: "agents/reviewer.md",
      droppedFields: [],
      droppedTools: ["WebFetch"],
      warnings: ["first warning"],
    },
  } as const;

  test("keeps numeric effort and qualified skills in the block without creating extra keys", () => {
    // arrange
    const qualifiedSkills = ["book:guide", "bad:line\ntools: bash"];
    const frontmatter = {
      ...agentFields.frontmatter,
      qualifiedSkills,
      numericEffort: true,
    } as const;

    // act
    const block = emitGeneratedAgentFrontmatter({ ...agentFields, frontmatter });

    // assert
    const fields = parseFrontmatter(block).frontmatter;
    assert.strictEqual(fields.numericEffort, true);
    assert.deepStrictEqual(fields.qualifiedSkills, qualifiedSkills);
    assert.doesNotMatch(block, /^tools: bash/m);
  });

  test("writes an explicit empty grant and a single safe line for the unknown tools", () => {
    // arrange
    const frontmatter = { ...agentFields.frontmatter, tools: [], unknownTools: "Bad\ntools: bash" };

    // act
    const block = emitGeneratedAgentFrontmatter({ ...agentFields, frontmatter });

    // assert
    assert.match(block, /^tools: ""\nunknownTools: "Bad tools: bash"$/m);
    assert.doesNotMatch(block, /^tools: bash$/m);
  });

  test("records each server the adapter gateway must refuse", () => {
    // arrange
    const frontmatter = {
      name: "acme:reviewer",
      description: "d",
      skills: [],
      inheritSkills: true,
      deniedMcpServers: ["plugin_acme_db_", "plugin_acme_web_"],
    };

    // act
    const block = emitGeneratedAgentFrontmatter({ ...agentFields, frontmatter });

    // assert
    assert.match(block, /^deniedMcpServers: plugin_acme_db_,plugin_acme_web_$/m);
  });

  const expectedFrontmatter = `---
name: acme:reviewer
description: Reviews files
tools: read,mcp:plugin_acme_db/query
systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: false
async: true
provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: reviewer
  sourcePath: agents/reviewer.md
  droppedFields: []
  droppedTools:
    - WebFetch
  warnings:
    - first warning
---
`;

  test("writes the worktree default as a top-level boolean", () => {
    // arrange
    const fields = { ...agentFields.frontmatter, claudeWorktree: true } as const;

    // act
    const block = emitGeneratedAgentFrontmatter({ ...agentFields, frontmatter: fields });

    // assert
    assert.strictEqual(
      block,
      expectedFrontmatter.replace("provenance:", "claudeWorktree: true\nprovenance:"),
    );
  });

  test("An agent can omit both the user and project instructions", () => {
    // arrange
    const fields = { ...agentFields.frontmatter, omitClaudeMd: true };

    // act
    const frontmatter = emitGeneratedAgentFrontmatter({ ...agentFields, frontmatter: fields });

    // assert
    assert.strictEqual(
      frontmatter,
      expectedFrontmatter.replaceAll("Context: true", "Context: false"),
    );
  });

  test("MGRT-01: returns the frontmatter block from the opening through the closing --- line", () => {
    // act
    const frontmatter = emitGeneratedAgentFrontmatter(agentFields);

    // assert
    assert.strictEqual(frontmatter, expectedFrontmatter);
  });

  for (const { label, body, expectedBody } of [
    {
      label: "a body with no separators",
      body: "Review files.",
      expectedBody: "\nReview files.\n",
    },
    {
      label: "a body that already has its separators",
      body: "\nReview files.\n",
      expectedBody: "\nReview files.\n",
    },
    {
      label: "a body holding a --- line",
      body: "Before.\n---\nAfter.\n",
      expectedBody: "\nBefore.\n---\nAfter.\n",
    },
  ]) {
    test(`MGRT-01: the file is the frontmatter block followed by ${label}`, () => {
      // act
      const agentFile = emitGeneratedAgentFile({ ...agentFields, body });

      // assert
      assert.strictEqual(agentFile, expectedFrontmatter + expectedBody);
    });
  }
});

/** The fields of a generated agent whose grants the readers and writers below take. */
function grantedAgent(
  name: string,
  tools: readonly [string, ...string[]],
  warnings: readonly string[],
): Parameters<typeof emitGeneratedAgentFrontmatter>[0] {
  return {
    frontmatter: {
      name,
      description: "Runs tools.\ntools: every one\nprovenance:",
      tools,
      excludeTools: ["mcp__plugin_acme_db__drop", "mcp__plugin_acme_db_"],
      skills: [],
      inheritSkills: false,
      async: true,
    },
    provenance: {
      pluginName: "acme",
      sourceName: "reviewer",
      sourcePath: "agents/reviewer.md",
      droppedFields: [],
      droppedTools: ["WebFetch"],
      warnings: [...warnings],
    },
  };
}

describe("readGeneratedAgentGrants", () => {
  test("reads an empty grant as an empty array", () => {
    // arrange
    const block = '---\nname: acme:bot\ntools: ""\nprovenance:\n---\n';

    // act
    const grants = readGeneratedAgentGrants(block);

    // assert
    assert.deepStrictEqual(grants, { name: "acme:bot", tools: [], excludeTools: [] });
  });

  for (const { label, name } of [
    { label: "a plain name", name: "acme:reviewer" },
    { label: "a name in quote marks", name: "acme:Reviewer: code" },
    { label: "a name that holds a quote mark", name: 'acme:the "best" one' },
  ]) {
    test(`D-PO5-04: gives the name, the tools, and the excluded tools of a block with ${label}`, () => {
      // arrange
      const block = emitGeneratedAgentFrontmatter(
        grantedAgent(name, ["read", "mcp:plugin_acme_db_"], []),
      );

      // act
      const grants = readGeneratedAgentGrants(block);

      // assert
      assert.deepStrictEqual(grants, {
        name,
        tools: ["read", "mcp:plugin_acme_db_"],
        excludeTools: ["mcp__plugin_acme_db__drop", "mcp__plugin_acme_db_"],
      });
    });
  }

  test("D-PO5-04: gives no tools list for an agent without one", () => {
    // act
    const grants = readGeneratedAgentGrants("---\nname: acme:reviewer\nprovenance:\n---\n");

    // assert
    assert.deepStrictEqual(grants, { name: "acme:reviewer", tools: undefined, excludeTools: [] });
  });

  test("AG-4: gives nothing for a text that is no generated block", () => {
    // act
    const grants = readGeneratedAgentGrants("name: acme:reviewer\ntools: read\n");

    // assert
    assert.deepStrictEqual(grants, { name: "", tools: undefined, excludeTools: [] });
  });
});

describe("withGeneratedAgentGrants", () => {
  for (const { label, warnings } of [
    { label: "no warning", warnings: [] },
    { label: "two warnings", warnings: ["first warning", "second: warning"] },
  ]) {
    test(`D-PO5-04: writes the bytes of the emitter for other tools and more warnings, from a block with ${label}`, () => {
      // arrange
      const block = emitGeneratedAgentFrontmatter(
        grantedAgent("acme:reviewer", ["read", "mcp:plugin_acme_db_/query"], warnings),
      );

      // act
      const changed = withGeneratedAgentGrants(
        block,
        ["read"],
        ["a line\nbreak: and a colon", "last warning"],
      );

      // assert
      assert.strictEqual(
        changed,
        emitGeneratedAgentFrontmatter(
          grantedAgent(
            "acme:reviewer",
            ["read"],
            [...warnings, "a line\nbreak: and a colon", "last warning"],
          ),
        ),
      );
    });

    test(`D-PO5-04: gives back a block with ${label} when neither its tools nor its warnings change`, () => {
      // arrange
      const block = emitGeneratedAgentFrontmatter(
        grantedAgent("acme:reviewer", ["read", "mcp:plugin_acme_db_"], warnings),
      );

      // act
      const unchanged = withGeneratedAgentGrants(block, ["read", "mcp:plugin_acme_db_"], []);

      // assert
      assert.strictEqual(unchanged, block);
    });
  }

  test("T-07-05: keeps a warning with a line break and a colon as one item of the list", () => {
    // arrange
    const block = emitGeneratedAgentFrontmatter(grantedAgent("acme:reviewer", ["read"], []));

    // act
    const changed = withGeneratedAgentGrants(block, ["read"], ["a line\nbreak: and a colon"]);

    // assert
    assert.deepStrictEqual(parseFrontmatter(changed).frontmatter.provenance, {
      generatedBy: "pi-claude-marketplace",
      sourcePlugin: "acme",
      sourceAgent: "reviewer",
      sourcePath: "agents/reviewer.md",
      droppedFields: [],
      droppedTools: ["WebFetch"],
      warnings: ["a line break: and a colon"],
    });
  });
});

describe("agentToolRefusal", () => {
  test("names every unknown tool in the refusal", () => {
    // arrange
    const frontmatter = { tools: "", unknownTools: "Bad, Worse" };

    // act
    const reason = agentToolRefusal("demo:bot", frontmatter);

    // assert
    assert.strictEqual(reason, 'Agent "demo:bot" cannot start. Unknown tools: Bad, Worse.');
  });

  test("lets an agent start without tools", () => {
    // arrange
    const frontmatter = { tools: "" };

    // act
    const reason = agentToolRefusal("demo:bot", frontmatter);

    // assert
    assert.strictEqual(reason, undefined);
  });
});
