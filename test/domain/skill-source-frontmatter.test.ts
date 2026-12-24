import assert from "node:assert/strict";
import test from "node:test";

import { parseSkillSourceFrontmatter } from "../../extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts";

test("parses a well-formed source without changing its bytes", () => {
  // arrange
  const content = "---\nname: helper\ndescription: Run the helper.\n---\n\nBody prose.\n";

  // act
  const source = parseSkillSourceFrontmatter(content);

  // assert
  assert.deepStrictEqual(source, {
    content,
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
  assert.deepStrictEqual(source, { content, parsed: { frontmatter: {}, body: "Body prose.\n" } });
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
    parsed: {
      frontmatter: { name: "helper", description: "Use this: when reviewing pull requests" },
      body: "Body prose.",
    },
  });
});

for (const { defectCase, defect, repaired, frontmatter } of [
  {
    defectCase: "a bare * in a tool list",
    defect: "disallowed-tools: *",
    repaired: 'disallowed-tools: "*"',
    frontmatter: { "disallowed-tools": "*" },
  },
  {
    defectCase: "an argument hint of two brackets beside a tool list",
    defect: "argument-hint: [a] [b]\ndisallowed-tools: [Read, Bash]",
    repaired: 'argument-hint: "[a] [b]"\ndisallowed-tools: [Read, Bash]',
    frontmatter: { "argument-hint": "[a] [b]", "disallowed-tools": ["Read", "Bash"] },
  },
  {
    defectCase: "a repeated key",
    defect: "disallowed-tools: Read\ndisallowed-tools: Bash",
    repaired: "\ndisallowed-tools: Bash",
    frontmatter: { "disallowed-tools": "Bash" },
  },
]) {
  test(`D-RG17-09 returns the repaired bytes of a source with ${defectCase}`, () => {
    // act
    const source = parseSkillSourceFrontmatter(`---\n${defect}\n---\n\nBody prose.\n`);

    // assert
    assert.deepStrictEqual(source, {
      content: `---\n${repaired}\n---\n\nBody prose.\n`,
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
