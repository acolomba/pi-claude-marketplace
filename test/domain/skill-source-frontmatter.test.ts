import assert from "node:assert/strict";
import test from "node:test";

import {
  fillSkillSource,
  parseSkillSourceFrontmatter,
} from "../../extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts";

test("parses a well-formed source without changing its bytes", () => {
  // arrange
  const content = "---\nname: helper\ndescription: Run the helper.\n---\n\nBody prose.\n";

  // act
  const source = parseSkillSourceFrontmatter(content);

  // assert
  assert.deepStrictEqual(source, {
    content,
    quotedLines: [],
    parsed: {
      frontmatter: { name: "helper", description: "Run the helper." },
      body: "Body prose.",
    },
  });
});

test("parses a source with no frontmatter to an empty frontmatter", () => {
  // arrange
  const content = "Body prose.\n";

  // act
  const source = parseSkillSourceFrontmatter(content);

  // assert
  assert.deepStrictEqual(source, {
    content,
    quotedLines: [],
    parsed: { frontmatter: {}, body: "Body prose.\n" },
  });
});

test("SKFM-01 returns the repaired bytes when only an unquoted colon broke the parse", () => {
  // arrange
  const content =
    "---\nname: helper\ndescription: Use this: when reviewing pull requests\n---\n\nBody prose.\n";

  // act
  const source = parseSkillSourceFrontmatter(content);

  // assert
  assert.deepStrictEqual(source, {
    content:
      '---\nname: helper\ndescription: "Use this: when reviewing pull requests"\n---\n\nBody prose.\n',
    quotedLines: ['description: "Use this: when reviewing pull requests"'],
    parsed: {
      frontmatter: { name: "helper", description: "Use this: when reviewing pull requests" },
      body: "Body prose.",
    },
  });
});

for (const { defectCase, defect, repaired, quotedLines, frontmatter } of [
  {
    defectCase: "a bare * in a tool list",
    defect: "disallowed-tools: *",
    repaired: 'disallowed-tools: "*"',
    quotedLines: ['disallowed-tools: "*"'],
    frontmatter: { "disallowed-tools": "*" },
  },
  {
    defectCase: "an argument hint of two brackets beside a tool list",
    defect: "argument-hint: [a] [b]\ndisallowed-tools: [Read, Bash]",
    repaired: 'argument-hint: "[a] [b]"\ndisallowed-tools: [Read, Bash]',
    quotedLines: ['argument-hint: "[a] [b]"'],
    frontmatter: { "argument-hint": "[a] [b]", "disallowed-tools": ["Read", "Bash"] },
  },
  {
    defectCase: "a repeated key",
    defect: "disallowed-tools: Read\ndisallowed-tools: Bash",
    repaired: "\ndisallowed-tools: Bash",
    quotedLines: [],
    frontmatter: { "disallowed-tools": "Bash" },
  },
]) {
  test(`D-RG17-09 returns the repaired bytes of a source with ${defectCase}`, () => {
    // act
    const source = parseSkillSourceFrontmatter(`---\n${defect}\n---\n\nBody prose.\n`);

    // assert
    assert.deepStrictEqual(source, {
      content: `---\n${repaired}\n---\n\nBody prose.\n`,
      quotedLines,
      parsed: { frontmatter, body: "Body prose." },
    });
  });
}

test("D-RG17-09 keeps the bytes of a source that parses, whatever its values hold", () => {
  // arrange
  const content =
    "---\nallowed-tools: Bash(git log:*)\ndisallowed-tools: [Read, Bash] # both\n---\nBody.\n";

  // act
  const source = parseSkillSourceFrontmatter(content);

  // assert
  assert.deepStrictEqual(source, {
    content,
    quotedLines: [],
    parsed: {
      frontmatter: { "allowed-tools": "Bash(git log:*)", "disallowed-tools": ["Read", "Bash"] },
      body: "Body.",
    },
  });
});

for (const { defectCase, content, message } of [
  {
    defectCase: "the repair changes nothing",
    content: "---\nname: 'one' two\n---\n\nBody prose.\n",
    message:
      "Unexpected scalar at node end" +
      " at line 1, column 13:\n\nname: 'one' two\n            ^^^\n",
  },
  {
    defectCase: "the repaired source still fails",
    content: "---\nname: 'one' two\ndescription: Use this: when reviewing\n---\n\nBody prose.\n",
    message:
      "Unexpected scalar at node end" +
      " at line 1, column 13:\n\nname: 'one' two\n            ^^^\n",
  },
]) {
  test(`SKFM-01 throws the parse error of the source when ${defectCase}`, () => {
    // act & assert
    assert.throws(
      () => parseSkillSourceFrontmatter(content),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.strictEqual(error.name, "YAMLParseError");
        assert.strictEqual(error.message, message);
        return true;
      },
    );
  });
}

/** Fills each `<v>` of a text with `value`. */
function fillWith(value: string): (text: string) => string {
  return (text) => text.replaceAll("<v>", () => value);
}

for (const { title, content, value, filled } of [
  {
    title: "fills the frontmatter and the body of a source that parses as text",
    content: "---\nargument-hint: in <v>\n---\nAt <v>.\n",
    value: "C:\\new",
    filled: "---\nargument-hint: in C:\\new\n---\nAt C:\\new.\n",
  },
  {
    title: "escapes a value that fills a line the repair quoted, and not in the body",
    content: "---\nargument-hint: Use: <v>\ndisallowed-tools: Read\n---\nUse: <v>\n",
    value: 'a "b"\ndisallowed-tools: Foo',
    filled:
      '---\nargument-hint: "Use: a \\"b\\" disallowed-tools: Foo"\ndisallowed-tools: Read\n---\n' +
      'Use: a "b"\ndisallowed-tools: Foo\n',
  },
  {
    title: "keeps a tool limit above a quoted line whose value repeats its key",
    content: "---\ndisallowed-tools: Read\nargument-hint: Use: <v>\n---\nBody.\n",
    value: "a\ndisallowed-tools: Foo",
    filled:
      '---\ndisallowed-tools: Read\nargument-hint: "Use: a disallowed-tools: Foo"\n---\nBody.\n',
  },
  {
    title: "fills a body line as text that equals a line the repair quoted",
    content: '---\nargument-hint: Use: <v>\n---\nargument-hint: "Use: <v>"\n',
    value: 'q"q',
    filled: '---\nargument-hint: "Use: q\\"q"\n---\nargument-hint: "Use: q"q"\n',
  },
  {
    title: "keeps a filled value that holds a variable as it is",
    content: "---\nargument-hint: Use: <v>\n---\nAt <v>.\n",
    value: "<v><v>",
    filled: '---\nargument-hint: "Use: <v><v>"\n---\nAt <v><v>.\n',
  },
  {
    title: "fills a hook event that the author wrote with a variable",
    content: "---\nhooks:\n  <v>: [x, {y: z}]\n---\n",
    value: "Stop",
    filled: "---\nhooks:\n  Stop: [x, {y: z}]\n---\n",
  },
  {
    title: "fills a frontmatter with a hooks mapping that holds itself",
    content: "---\nhooks: &a\n  self: *a\nargument-hint: <v>\n---\n",
    value: "[file]",
    filled: "---\nhooks: &a\n  self: *a\nargument-hint: [file]\n---\n",
  },
  {
    title: "fills a one-line field with a value that YAML reads as a mapping",
    content: "---\nargument-hint: <v>\n---\nBody.\n",
    value: '{"level": 2}',
    filled: '---\nargument-hint: {"level": 2}\n---\nBody.\n',
  },
  {
    title: "fills an allowed-tools item with a value that turns it into a mapping",
    content: "---\nallowed-tools:\n  - Bash(echo <v>)\ndisallowed-tools: Read\n---\nBody.\n",
    value: "Note: hi",
    filled: "---\nallowed-tools:\n  - Bash(echo Note: hi)\ndisallowed-tools: Read\n---\nBody.\n",
  },
  {
    title: "fills a field that wants true or false as text",
    content: "---\nuser-invocable: <v>\n---\nBody.\n",
    value: "false",
    filled: "---\nuser-invocable: false\n---\nBody.\n",
  },
  {
    title: "quotes tool limits whose value holds a comment mark",
    content: "---\ndisallowed-tools: Edit(<v>/**), Write(<v>/**)\n---\nAt <v>.\n",
    value: "docs #1",
    filled: '---\ndisallowed-tools: "Edit(docs #1/**), Write(docs #1/**)"\n---\nAt docs #1.\n',
  },
  {
    title: "escapes a backslash in a tool limit that the author quoted",
    content: '---\ndisallowed-tools: "Edit(<v>/**), Write"\n---\n',
    value: "a\\b",
    filled: '---\ndisallowed-tools: "Edit(a\\\\b/**), Write"\n---\n',
  },
  {
    title: "keeps a line break of a value inside its tool limit",
    content: "---\ndisallowed-tools: Edit(<v>/**)\n---\n",
    value: "a\ndisallowed-tools: Foo",
    filled: '---\ndisallowed-tools: "Edit(a\\ndisallowed-tools: Foo/**)"\n---\n',
  },
  {
    title: "limits every tool when the value of the limit is *",
    content: "---\ndisallowed-tools: <v>\n---\n",
    value: "*",
    filled: '---\ndisallowed-tools: "*"\n---\n',
  },
  {
    title: "fills a tool limit with an empty value, which names no tool",
    content: "---\ndisallowed-tools: <v>, Read\n---\n",
    value: "",
    filled: '---\ndisallowed-tools: ", Read"\n---\n',
  },
  {
    title: "writes a list of tool limits on one line, and blanks its other lines",
    content:
      '---\n"disallowed-tools" : # both\n- Edit(<v>/**)\n\n# more\n  # than one\n- 7\n- Read\nargument-hint: x\n---\n',
    value: "Note: hi",
    filled:
      '---\ndisallowed-tools: ["Edit(Note: hi/**)","Read"]\n\n\n\n\n\n\nargument-hint: x\n---\n',
  },
  {
    title: "writes a bracketed list of tool limits that closes at the start of a line",
    content: '---\ndisallowed-tools: [Read,\n# folder\n  "Edit(<v>/**)"\n]\nname: x\n---\n',
    value: 'a"b',
    filled: '---\ndisallowed-tools: ["Read","Edit(a\\"b/**)"]\n\n\n\nname: x\n---\n',
  },
  {
    title: "keeps the lines of a tool limit with a variable in its comment alone",
    content: "---\ndisallowed-tools: [Read, Bash] # <v>\nargument-hint: <v>\n---\n",
    value: "file",
    filled: "---\ndisallowed-tools: [Read, Bash] # file\nargument-hint: file\n---\n",
  },
  {
    title: "fills a frontmatter that is only a text",
    content: "---\nIn <v>.\n---\nBody.\n",
    value: "docs",
    filled: "---\nIn docs.\n---\nBody.\n",
  },
  {
    title: "fills a source without a frontmatter with a value that holds a fence",
    content: "At <v>.\n---\n",
    value: "a\n---\nb: c",
    filled: "At a\n---\nb: c.\n---\n",
  },
]) {
  test(`D-RG17-09 ${title}`, () => {
    // arrange
    const source = parseSkillSourceFrontmatter(content);

    // act
    const text = fillSkillSource('skill "acme-x"', source, fillWith(value));

    // assert
    assert.strictEqual(text, filled);
  });
}

for (const { title, content, value } of [
  {
    title: "adds a key",
    content: "---\nargument-hint: <v>\n---\nBody.\n",
    value: "a\ncontext: fork",
  },
  {
    title: "adds a key inside the hooks",
    content: "---\nhooks:\n  Stop: <v>\n---\nBody.\n",
    value: "a\n  SessionEnd: b",
  },
  {
    title: "adds a key in a comment line of a repaired source",
    content: "---\nargument-hint: [a] [b]\n# <v>\n---\nBody.\n",
    value: "a\ndisallowed-tools: Foo",
  },
  {
    title: "makes a comment of the hooks after it",
    content: "---\nhooks: {a: <v>, b: c\n  }\n---\nBody.\n",
    value: "x #",
  },
  {
    title: "closes the block before a key",
    content: "---\nargument-hint: <v>\ndisallowed-tools: Read\n---\nBody.\n",
    value: "a\n---\nb",
  },
  {
    title: "closes the block after its last key",
    content: "---\nargument-hint: <v>\n---\nBody.\n",
    value: "a\r---\rb",
  },
  {
    title: "changes a key",
    content: "---\n<v>: x\n---\nBody.\n",
    value: "a: b #",
  },
  {
    title: "adds a name to the tool limits",
    content: "---\ndisallowed-tools: <v>, Read\n---\nBody.\n",
    value: "Bash #",
  },
  {
    title: "splits a tool limit in two",
    content: "---\ndisallowed-tools: Edit(<v>/**)\n---\nBody.\n",
    value: "a), Read",
  },
  {
    title: "ends the parentheses of a tool limit",
    content: "---\ndisallowed-tools: Read(<v>/s/**)\n---\nBody.\n",
    value: "/a) b",
  },
  {
    title: "takes the next tool limit into its own",
    content: "---\ndisallowed-tools: Edit(<v>/**), Read\n---\nBody.\n",
    value: "a(b",
  },
  {
    title: "adds a tool limit through a key that the author wrote with a variable",
    content: "---\n<v>: Read\n---\nBody.\n",
    value: "disallowed-tools",
  },
  {
    title: "cuts a tool limit whose key has a form that no line can replace",
    content: "---\n? disallowed-tools\n: Edit(<v>/**), Write\n---\nBody.\n",
    value: "docs #1",
  },
  {
    title: "adds a frontmatter to a body",
    content: "<v>\nBody.\n",
    value: "---\ncontext: fork\n---",
  },
]) {
  test(`D-RG17-09 refuses a filled value that ${title}`, () => {
    // arrange
    const source = parseSkillSourceFrontmatter(content);

    // act & assert
    assert.throws(() => fillSkillSource('skill "acme-x"', source, fillWith(value)), {
      name: "BridgeStagingError",
      message:
        'skill "acme-x" cannot be staged, because writing plugin options, paths and names into its frontmatter would change its keys or its tool limits',
    });
  });
}

for (const { title, content, value, message } of [
  {
    title: "repeats a key",
    content: '---\ndisallowed-tools: "*"\nargument-hint: <v>\n---\nBody.\n',
    value: "a\ndisallowed-tools: Foo",
    message: /^Map keys must be unique at line 3, column 1:/,
  },
  {
    title: "ends the quote marks that the author wrote in a repaired source",
    content: "---\nargument-hint: [a] [b]\nwhen_to_use: 'in <v>'\n---\nBody.\n",
    value: "/o'b",
    message: /^Unexpected scalar at node end at line 2, column 21:/,
  },
]) {
  test(`D-RG17-09 throws the parse error of a filled value that ${title}`, () => {
    // arrange
    const source = parseSkillSourceFrontmatter(content);

    // act & assert
    assert.throws(() => fillSkillSource('skill "acme-x"', source, fillWith(value)), {
      name: "YAMLParseError",
      message,
    });
  });
}

for (const { form, content, filled } of [
  {
    form: "on one line",
    content: "---\ndisallowed-tools: Skill(/skill:acme-ask) # ask\n---\nBody.\n",
    filled: '---\ndisallowed-tools: "Skill(acme:ask)"\n---\nBody.\n',
  },
  {
    form: "as the alias of another field",
    content: "---\nmetadata: &l Skill(/skill:acme-ask)\ndisallowed-tools: *l\n---\nBody.\n",
    filled:
      '---\nmetadata: &l Skill(/skill:acme-ask)\ndisallowed-tools: "Skill(acme:ask)"\n---\nBody.\n',
  },
]) {
  test(`D-RG17-09 gives a renamed tool limit ${form} the name that the author wrote`, () => {
    // arrange
    const source = parseSkillSourceFrontmatter(content);

    // act
    const text = fillSkillSource('skill "acme-x"', source, fillWith(""), "Skill(acme:ask)");

    // assert
    assert.strictEqual(text, filled);
  });
}
