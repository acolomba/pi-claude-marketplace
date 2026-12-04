import assert from "node:assert/strict";
import test from "node:test";

import { parseSkillSourceFrontmatter } from "../../../extensions/pi-claude-marketplace/bridges/skills/source-frontmatter.ts";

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

for (const { defectCase, content, message } of [
  {
    defectCase: "the repair changes nothing",
    content: "---\nname: [helper\n---\n\nBody prose.\n",
    message:
      "Flow sequence in block collection must be sufficiently indented and end with a ]" +
      " at line 1, column 14:\n\nname: [helper\n             ^\n",
  },
  {
    defectCase: "the repaired source still fails",
    content: "---\nname: [helper\ndescription: Use this: when reviewing\n---\n\nBody prose.\n",
    message:
      "Flow sequence in block collection must be sufficiently indented and end with a ]" +
      " at line 2, column 1:\n\nname: [helper\ndescription: Use this: when reviewing\n^\n",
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
