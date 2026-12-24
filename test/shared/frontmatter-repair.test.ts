import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseFrontmatter } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import {
  emitSafeDoubleQuotedScalar,
  extractBodyAfterFrontmatter,
  fillQuotedLine,
  frontmatterBlockEnd,
  keyValueEnd,
  mapBodyAndNodes,
  repairFrontmatter,
  topLevelNodeSpan,
} from "../../extensions/pi-claude-marketplace/shared/frontmatter-repair.ts";

describe("frontmatterBlockEnd", () => {
  for (const { description, lines, expectedBlockEnd } of [
    {
      description: "uses zero when no frontmatter block is present",
      lines: [],
      expectedBlockEnd: 0,
    },
    {
      description: "finds the closing delimiter of an empty block",
      lines: ["---", "---"],
      expectedBlockEnd: 1,
    },
    {
      description: "finds an exact closing delimiter",
      lines: ["---", "name: test-skill", "---"],
      expectedBlockEnd: 2,
    },
    {
      description: "skips blank lines before the closing delimiter",
      lines: ["---", "", "", "---"],
      expectedBlockEnd: 3,
    },
    {
      description: "uses the document end when the closing delimiter is absent",
      lines: ["---", "name: test-skill", "description: Test skill"],
      expectedBlockEnd: 3,
    },
    {
      description: "stops before content after the frontmatter block",
      lines: ["---", "name: test-skill", "---", "# Test skill", "---"],
      expectedBlockEnd: 2,
    },
    {
      description: "passes over an indented rule line inside a block scalar, as Pi does",
      lines: ["---", "description: |", "  Part one.", "  ---", "  Part two.", "name: x", "---"],
      expectedBlockEnd: 6,
    },
    {
      description: "closes at a column-0 line that starts with the fence, as Pi does",
      lines: ["---", "name: test-skill", "---- ", "description: body"],
      expectedBlockEnd: 2,
    },
  ]) {
    test(description, () => {
      // arrange
      const frontmatterLines = lines;
      const expectedFrontmatterBlockEnd = expectedBlockEnd;

      // act
      const blockEnd = frontmatterBlockEnd(frontmatterLines);

      // assert
      assert.strictEqual(blockEnd, expectedFrontmatterBlockEnd);
    });
  }
});

describe("keyValueEnd", () => {
  for (const { description, lines, keyIndex, blockEnd, expectedKeyValueEnd } of [
    {
      description: "keeps an inline scalar on its key line",
      lines: ["---", "name: test-skill", "description: Test skill", "---"],
      keyIndex: 1,
      blockEnd: 3,
      expectedKeyValueEnd: 1,
    },
    {
      description: "includes every indented continuation line",
      lines: [
        "---",
        "description: >",
        "  First line",
        "    Nested line",
        "name: next-skill",
        "---",
      ],
      keyIndex: 1,
      blockEnd: 5,
      expectedKeyValueEnd: 3,
    },
    {
      description: "skips blank lines inside a multiline value",
      lines: ["---", "description: |", "  First line", "", "  Second line", "", "---"],
      keyIndex: 1,
      blockEnd: 6,
      expectedKeyValueEnd: 4,
    },
    {
      description: "stops before the next column-zero key",
      lines: [
        "---",
        "description: >",
        "  First line",
        "when_to_use: During tests",
        "  This line belongs to the next key",
        "---",
      ],
      keyIndex: 1,
      blockEnd: 5,
      expectedKeyValueEnd: 2,
    },
    {
      description: "does not scan beyond the explicit block end",
      lines: ["---", "description: >", "  First line", "---", "  Body indentation"],
      keyIndex: 1,
      blockEnd: 3,
      expectedKeyValueEnd: 2,
    },
    {
      description: "keeps a negative key index before a top-level line",
      lines: ["name: test-skill"],
      keyIndex: -1,
      blockEnd: 1,
      expectedKeyValueEnd: -1,
    },
    {
      description: "keeps a key index beyond the block end",
      lines: ["---", "name: test-skill", "---"],
      keyIndex: 4,
      blockEnd: 2,
      expectedKeyValueEnd: 4,
    },
    {
      description: "IN-01: includes the value line of an explicit key and its continuation",
      lines: ["---", "? name", "  # key comment", ": >", "  long", "description: d", "---"],
      keyIndex: 1,
      blockEnd: 6,
      expectedKeyValueEnd: 4,
    },
    {
      description: "IN-01: includes only the first value line of an explicit key",
      lines: ["---", "? name", ": review", ": other", "---"],
      keyIndex: 1,
      blockEnd: 4,
      expectedKeyValueEnd: 2,
    },
    {
      description: "IN-01: stops at a value line after a key that is not explicit",
      lines: ["---", "name: review", ": other", "---"],
      keyIndex: 1,
      blockEnd: 3,
      expectedKeyValueEnd: 1,
    },
    {
      description: "IN-01: stops at the next key after an explicit key with no value line",
      lines: ["---", "? name", "description: d", "---"],
      keyIndex: 1,
      blockEnd: 3,
      expectedKeyValueEnd: 1,
    },
    {
      description: "reports the last occupied line of a complete multiline span",
      lines: [
        "---",
        "description: >2-",
        "    First line",
        "      Nested line",
        "",
        "name: next-skill",
        "---",
      ],
      keyIndex: 1,
      blockEnd: 6,
      expectedKeyValueEnd: 3,
    },
  ]) {
    test(description, () => {
      // arrange
      const frontmatterLines = lines;
      const expectedFrontmatterKeyValueEnd = expectedKeyValueEnd;

      // act
      const keyEnd = keyValueEnd(frontmatterLines, keyIndex, blockEnd);

      // assert
      assert.strictEqual(keyEnd, expectedFrontmatterKeyValueEnd);
    });
  }
});

describe("topLevelNodeSpan", () => {
  for (const { form, lines, span } of [
    {
      form: "a value on its line",
      lines: ["a: b", "k: x # y", "z: 1"],
      span: { start: 2, end: 2 },
    },
    { form: "a quoted key", lines: ['"k": x'], span: { start: 1, end: 1 } },
    { form: "a blank before its colon", lines: ["k : x"], span: { start: 1, end: 1 } },
    {
      form: "a list with a blank line and a column-0 comment, up to the blank line after it",
      lines: ["k:", "  - x", "", "# note", "- y", "", "z: 1"],
      span: { start: 1, end: 5 },
    },
    {
      form: "a bracketed list over several lines",
      lines: ["k: [", "  x,", "# note", "  y", "]", "z: 1"],
      span: { start: 1, end: 5 },
    },
    {
      form: "a key that a block scalar holds too",
      lines: ["a: |", "  k: x", "k: y"],
      span: { start: 3, end: 3 },
    },
  ]) {
    test(`finds the lines of ${form}`, () => {
      // act
      const nodeSpan = topLevelNodeSpan(["---", ...lines, "---", "k: body"], "k");

      // assert
      assert.deepStrictEqual(nodeSpan, span);
    });
  }

  for (const { form, lines } of [
    { form: "an empty text", lines: [""] },
    { form: "a text with no lines", lines: [] },
    { form: "a block that writes only other keys", lines: ["---", "a: b", "---", "k: x"] },
    { form: "a block with no closing fence", lines: ["---", "k: x"] },
    { form: "a text with no opening fence", lines: ["Intro.", "k: x", "---"] },
  ]) {
    test(`finds no lines in ${form}`, () => {
      // act
      const nodeSpan = topLevelNodeSpan(lines, "k");

      // assert
      assert.strictEqual(nodeSpan, undefined);
    });
  }
});

describe("mapBodyAndNodes", () => {
  for (const { form, content, mapped } of [
    {
      form: "the named node and the body",
      content: "---\nk: x\na: x\n---\nx\n",
      mapped: "---\nk: X\na: x\n---\nX\n",
    },
    {
      form: "each copy of a repeated key",
      content: "---\nk: x\na: x\nk: x\n---\n",
      mapped: "---\nk: X\na: x\nk: X\n---\n",
    },
    {
      form: "every line of a block scalar",
      content: "---\nk: |\n  x\n\n  x\na:\n  - x\n---\n",
      mapped: "---\nk: |\n  X\n\n  X\na:\n  - x\n---\n",
    },
    {
      form: "a list that goes on after a column-0 comment",
      content: "---\nk:\n- x\n# note\n- x\n---\n",
      mapped: "---\nk:\n- X\n# note\n- X\n---\n",
    },
    {
      form: "no explicit key after the named node",
      content: "---\nk: x\n? a\n: x\n---\n",
      mapped: "---\nk: X\n? a\n: x\n---\n",
    },
    {
      form: "no value that another key takes through an alias",
      content: "---\nk: &l x\na: *l\n---\n",
      mapped: "---\nk: &l x\na: *l\n---\n",
    },
    {
      form: "no line of an indented block",
      content: "---\n  k: x\n  a: x\n---\nx\n",
      mapped: "---\n  k: x\n  a: x\n---\nX\n",
    },
    {
      form: "the lines that a CRLF ends",
      content: "---\r\nk: x\r\na: x\r\n---\r\nx\r\n",
      mapped: "---\r\nk: X\r\na: x\r\n---\r\nX\r\n",
    },
    {
      form: "the lines that a lone CR ends",
      content: "---\rk: x\ra: x\r---\rx\r",
      mapped: "---\rk: X\ra: x\r---\rX\r",
    },
    {
      form: "a whole text with no closing fence",
      content: "---\nk: x\na: x\n",
      mapped: "---\nk: X\na: X\n",
    },
    {
      form: "a whole text with no opening fence",
      content: "x\n---\na: x\n---\n",
      mapped: "X\n---\na: X\n---\n",
    },
    { form: "an empty text", content: "", mapped: "" },
  ]) {
    test(`changes ${form}`, () => {
      // act
      const text = mapBodyAndNodes(content, new Set(["k"]), (line) => line.replaceAll("x", "X"));

      // assert
      assert.strictEqual(text, mapped);
    });
  }
});

describe("repairFrontmatter", () => {
  for (const { description, sourceContent } of [
    {
      description: "a document with no opening fence",
      sourceContent: "name: helper\ndescription: Use this: when reviewing\n---\n",
    },
    {
      description: "an opening fence with no closing fence",
      sourceContent: "---\ndescription: Use this: when reviewing\n",
    },
    {
      description: "empty content",
      sourceContent: "",
    },
    {
      description: "an already double-quoted value",
      sourceContent: '---\ndescription: "Use this: when reviewing"\n---\n',
    },
    {
      description: "an already single-quoted value",
      sourceContent: "---\ndescription: 'Use this: when reviewing'\n---\n",
    },
    {
      description: "a flow sequence",
      sourceContent: "---\ntags: [alpha: 1, beta]\n---\n",
    },
    {
      description: "a flow mapping",
      sourceContent: "---\nmeta: {alpha: 1}\n---\n",
    },
    {
      description: "a folded block scalar",
      sourceContent: "---\ndescription: >-\n  Use this: when reviewing\n---\n",
    },
    {
      description: "a literal block scalar",
      sourceContent: "---\ndescription: |\n  Use this: when reviewing\n---\n",
    },
    {
      description: "a multi-line plain scalar",
      sourceContent: "---\ndescription: Use this: when reviewing\n  pull requests\n---\n",
    },
    {
      description: "a multi-line plain scalar with a comment line inside",
      sourceContent: "---\ndescription: Use this: now\n  # note\n  and later\n---\n",
    },
    {
      description: "a multi-line double-quoted scalar whose next line looks like a comment",
      sourceContent: '---\ndescription: "Use [this]\n  # now"\n---\n',
    },
    {
      description: "a flow sequence with a comment line under it",
      sourceContent: "---\ntags: [alpha, beta]\n  # both\n---\n",
    },
    {
      description: "a folded block scalar that holds only a comment-like line",
      sourceContent: "---\ndescription: >\n  # Use this: now\n---\n",
    },
    {
      description: "a quoted value with more text and no character that Claude Code quotes for",
      sourceContent: "---\nname: 'one' two\n---\n",
    },
    {
      description: "a colon-free single-line value",
      sourceContent: "---\nname: helper\ndescription: Reviews pull requests\n---\n",
    },
    {
      description: "a comment line",
      sourceContent: "---\n# note: an author comment\nname: helper\n---\n",
    },
    {
      description: "an indented line under a nested key",
      sourceContent: "---\nmeta:\n  note: Use this: when reviewing\n---\n",
    },
    {
      description: "an empty value",
      sourceContent: "---\ndescription: \nname: helper\n---\n",
    },
  ]) {
    test(`SKFM-01 returns ${description} byte-for-byte`, () => {
      // arrange
      const expectedContent = sourceContent;

      // act
      const skillContent = repairFrontmatter(sourceContent, parseFrontmatter);

      // assert
      assert.strictEqual(skillContent, expectedContent);
    });
  }

  for (const { description, sourceContent, expectedContent } of [
    {
      description: "quotes a single-line value carrying an unquoted colon",
      sourceContent:
        "---\nname: helper\ndescription: Use this: when reviewing\n---\n\nBody prose.\n",
      expectedContent:
        '---\nname: helper\ndescription: "Use this: when reviewing"\n---\n\nBody prose.\n',
    },
    {
      description: "escapes a backslash and a quote inside a repaired value",
      sourceContent: '---\ndescription: at C:\\skills the "main": entry\n---\n',
      expectedContent: '---\ndescription: "at C:\\\\skills the \\"main\\": entry"\n---\n',
    },
    {
      description: "repairs one line and leaves a sibling flow sequence untouched",
      sourceContent: "---\ntags: [alpha: 1, beta]\ndescription: Use this: when reviewing\n---\n",
      expectedContent:
        '---\ntags: [alpha: 1, beta]\ndescription: "Use this: when reviewing"\n---\n',
    },
    {
      description: "repairs a line after a block scalar holding an indented rule line",
      sourceContent:
        "---\ndescription: |\n  Part one.\n  ---\n  Part two.\nargument-hint: Use this: carefully\n---\n",
      expectedContent:
        '---\ndescription: |\n  Part one.\n  ---\n  Part two.\nargument-hint: "Use this: carefully"\n---\n',
    },
    {
      description: "drops the trailing carriage return of a repaired CRLF line",
      sourceContent: "---\r\ndescription: Use this: when reviewing\r\n---\r\n",
      expectedContent: '---\r\ndescription: "Use this: when reviewing"\n---\r\n',
    },
  ]) {
    test(`SKFM-01 ${description}`, () => {
      // arrange
      const expectedSkillContent = expectedContent;

      // act
      const skillContent = repairFrontmatter(sourceContent, parseFrontmatter);

      // assert
      assert.strictEqual(skillContent, expectedSkillContent);
    });
  }

  for (const { value, quoted } of [
    { value: "*", quoted: '"*"' },
    { value: "*, Bash", quoted: '"*, Bash"' },
    { value: "* # every tool", quoted: '"* # every tool"' },
    { value: "&all", quoted: '"&all"' },
    { value: "!all", quoted: '"!all"' },
    { value: "%all", quoted: '"%all"' },
    { value: "@all", quoted: '"@all"' },
    { value: "`all`", quoted: '"`all`"' },
    { value: "[*]", quoted: '"[*]"' },
    { value: "[file] [note]", quoted: '"[file] [note]"' },
    { value: "[Read, Bash", quoted: '"[Read, Bash"' },
    { value: "{file} or all", quoted: '"{file} or all"' },
  ]) {
    test(`D-RG17-09 quotes the value ${value}`, () => {
      // arrange
      const sourceContent = `---\nname: helper\nkey: ${value}\n---\n\nBody prose.\n`;

      // act
      const repairedContent = repairFrontmatter(sourceContent, parseFrontmatter);

      // assert
      assert.strictEqual(
        repairedContent,
        `---\nname: helper\nkey: ${quoted}\n---\n\nBody prose.\n`,
      );
    });
  }

  for (const { description, siblings } of [
    { description: "a list on one line", siblings: "disallowed-tools: [Read, Bash]" },
    {
      description: "a list on one line before a comment",
      siblings: "disallowed-tools: [Read, Bash] # both",
    },
    {
      description: "a mapping on one line",
      siblings: 'hooks: {Stop: [{hooks: [{type: "command", command: "true"}]}]}',
    },
    {
      description: "a nested block that holds refused values",
      siblings: "hooks:\n  Stop:\n    - matcher: *\n      command: [a] [b]",
    },
    { description: "a list item that YAML refuses", siblings: "disallowed-tools:\n  - *" },
    { description: "a quote mark that closes early", siblings: "name: 'one' two" },
  ]) {
    test(`D-RG17-09 leaves ${description} as it is beside a value it quotes`, () => {
      // arrange
      const sourceContent = `---\nargument-hint: [a] [b]\n${siblings}\n---\n`;

      // act
      const repairedContent = repairFrontmatter(sourceContent, parseFrontmatter);

      // assert
      assert.strictEqual(repairedContent, `---\nargument-hint: "[a] [b]"\n${siblings}\n---\n`);
    });
  }

  test("D-RG17-09 keeps the last copy of a repeated key and quotes its value", () => {
    // act
    const repairedContent = repairFrontmatter(
      "---\ndisallowed-tools: Bash\ndisallowed-tools: *\n---\n",
      parseFrontmatter,
    );

    // assert
    assert.strictEqual(repairedContent, '---\n\ndisallowed-tools: "*"\n---\n');
  });

  for (const { description, sourceContent, expectedContent } of [
    {
      description: "blanks the earlier copy of a repeated key",
      sourceContent: "---\nname: a\ntools: Read\ntools: Read, Grep\n---\nBody.\n",
      expectedContent: "---\nname: a\n\ntools: Read, Grep\n---\nBody.\n",
    },
    {
      description: "blanks every line an earlier copy spans and keeps the last copy's lines",
      sourceContent: "---\ntools:\n  - Read\n  - Bash\nname: a\ntools:\n  - Grep\n---\n",
      expectedContent: "---\n\n\n\nname: a\ntools:\n  - Grep\n---\n",
    },
    {
      description: "blanks each earlier copy of a key written three times",
      sourceContent: "---\nmodel: a\nmodel: b\nmodel: c\n---\n",
      expectedContent: "---\n\n\nmodel: c\n---\n",
    },
    {
      description: "leaves a block with no repeated key unchanged",
      sourceContent: "---\nname: a\ntools: Read\n# tools: Bash\n---\n",
      expectedContent: "---\nname: a\ntools: Read\n# tools: Bash\n---\n",
    },
    {
      description: "leaves an indented key inside a value unchanged",
      sourceContent: "---\nhooks:\n  tools: a\ntools: Read\n---\n",
      expectedContent: "---\nhooks:\n  tools: a\ntools: Read\n---\n",
    },
    {
      description: "blanks an earlier copy written as a list in a CRLF block",
      sourceContent: "---\r\ntools:\r\n  - Read\r\n  - Bash\r\ntools: Grep\r\n---\r\n",
      expectedContent: "---\r\n\n\n\ntools: Grep\r\n---\r\n",
    },
    {
      description: "blanks an earlier copy beside a last copy written as a list in a CRLF block",
      sourceContent: "---\r\ntools: Read\r\ntools:\r\n  - Grep\r\n---\r\n",
      expectedContent: "---\r\n\ntools:\r\n  - Grep\r\n---\r\n",
    },
    {
      description: "blanks the column-0 items of an earlier copy written as a list",
      sourceContent: "---\nname: a\ntools:\n- Read\n\n- Bash\ntools: Grep\n---\n",
      expectedContent: "---\nname: a\n\n\n\n\ntools: Grep\n---\n",
    },
    {
      description: "blanks the column-0 items of an earlier copy across a column-0 comment",
      sourceContent: "---\ntools:\n- Read\n# c\n- Bash\ntools: Grep\n---\n",
      expectedContent: "---\n\n\n\n\ntools: Grep\n---\n",
    },
    {
      description: "blanks the indented items of an earlier copy across a column-0 comment",
      sourceContent: "---\ntools:\n  - Read\n# c\n  - Bash\ntools: Grep\n---\n",
      expectedContent: "---\n\n\n\n\ntools: Grep\n---\n",
    },
    {
      description: "keeps a column-0 comment after the last item of an earlier copy",
      sourceContent: "---\ntools:\n- Read\n# c\ntools: Grep\n---\n",
      expectedContent: "---\n\n\n# c\ntools: Grep\n---\n",
    },
    {
      description: "blanks the column-0 items of an earlier copy with a comment on its key line",
      sourceContent: "---\ntools: # read only\n- Read\ntools: Grep\n---\n",
      expectedContent: "---\n\n\ntools: Grep\n---\n",
    },
    {
      description: "keeps the column-0 items of the last copy written as a list",
      sourceContent: "---\ntools: Read\ntools:\n- Grep\n- Bash\n---\n",
      expectedContent: "---\n\ntools:\n- Grep\n- Bash\n---\n",
    },
    {
      description: "takes a double-quoted, a single-quoted, and a plain key as one key",
      sourceContent: "---\n\"tools\": Read\n'tools': Bash\ntools: Grep\n---\n",
      expectedContent: "---\n\n\ntools: Grep\n---\n",
    },
    {
      description: "takes a key with blanks before its colon as the same key",
      sourceContent: "---\ntools : Read\ntools: Grep\n---\n",
      expectedContent: "---\n\ntools: Grep\n---\n",
    },
    {
      description: "leaves an explicit key beside a plain copy unchanged",
      sourceContent: "---\n? tools\n: Read\ntools: Grep\n---\n",
      expectedContent: "---\n? tools\n: Read\ntools: Grep\n---\n",
    },
    {
      description: "leaves a repeated key after the closing fence unchanged",
      sourceContent: "---\ntools: Read\n---\ntools: Bash\ntools: Grep\n",
      expectedContent: "---\ntools: Read\n---\ntools: Bash\ntools: Grep\n",
    },
    {
      description: "leaves content without a closing fence unchanged",
      sourceContent: "---\ntools: Read\ntools: Bash\n",
      expectedContent: "---\ntools: Read\ntools: Bash\n",
    },
    {
      description: "leaves content without an opening fence unchanged",
      sourceContent: "tools: Read\ntools: Bash\n---\n",
      expectedContent: "tools: Read\ntools: Bash\n---\n",
    },
  ]) {
    test(`D-PG7-19 ${description}`, () => {
      // act
      const dedupedContent = repairFrontmatter(sourceContent, parseFrontmatter);

      // assert
      assert.strictEqual(dedupedContent, expectedContent);
    });
  }
});

describe("repairFrontmatter for values that Claude Code quotes", () => {
  for (const { description, sourceLines, expectedLines } of [
    {
      description: "a bare * with a comment line under it",
      sourceLines: "disallowed-tools: *\n  # every tool",
      expectedLines: 'disallowed-tools: "*"\n  # every tool',
    },
    {
      description: "two brackets with a comment line under them",
      sourceLines: "argument-hint: [a] [b]\n  # a hint\ndisallowed-tools: Read",
      expectedLines: 'argument-hint: "[a] [b]"\n  # a hint\ndisallowed-tools: Read',
    },
    {
      description: "a colon with a blank line and two comment lines under it",
      sourceLines: "argument-hint: Use this: x\n\n  # note\n\t# more\ndisallowed-tools: Read",
      expectedLines: 'argument-hint: "Use this: x"\n\n  # note\n\t# more\ndisallowed-tools: Read',
    },
    {
      description: "a double-quoted word before a bracket",
      sourceLines: 'argument-hint: "file" [options]\ndisallowed-tools: Read',
      expectedLines: 'argument-hint: "\\"file\\" [options]"\ndisallowed-tools: Read',
    },
    {
      description: "a single-quoted word before a colon",
      sourceLines: "argument-hint: 'name' <x>: y\ndisallowed-tools: Read",
      expectedLines: "argument-hint: \"'name' <x>: y\"\ndisallowed-tools: Read",
    },
    {
      description: "a double-quoted word before a colon, with a comment line under it",
      sourceLines: 'argument-hint: "file": path\n  # a hint\ndisallowed-tools: Read',
      expectedLines: 'argument-hint: "\\"file\\": path"\n  # a hint\ndisallowed-tools: Read',
    },
  ]) {
    test(`D-RG17-09 quotes ${description}`, () => {
      // act
      const repaired = repairFrontmatter(`---\n${sourceLines}\n---\nBody.\n`, parseFrontmatter);

      // assert
      assert.strictEqual(repaired, `---\n${expectedLines}\n---\nBody.\n`);
    });
  }
});

describe("fillQuotedLine", () => {
  for (const { description, value, expected } of [
    {
      description: "escapes the backslashes and quote marks of a filled value",
      value: 'C:\\new "one"',
      expected: 'argument-hint: "a \\"b\\" c:\\\\d: C:\\\\new \\"one\\""',
    },
    {
      description: "keeps a key that a filled value holds inside the quote marks",
      value: "x\ndisallowed-tools: Foo\r---\r\nend",
      expected: 'argument-hint: "a \\"b\\" c:\\\\d: x disallowed-tools: Foo --- end"',
    },
  ]) {
    test(`D-RG17-09 ${description}`, () => {
      // arrange
      const line = `argument-hint: ${emitSafeDoubleQuotedScalar('a "b" c:\\d: <v>')}`;

      // act
      const filled = fillQuotedLine(line, (text) => text.replaceAll("<v>", () => value));

      // assert
      assert.strictEqual(filled, expected);
    });
  }
});

describe("emitSafeDoubleQuotedScalar", () => {
  for (const { description, value, expected } of [
    {
      description: "escapes a backslash before a double quote",
      value: String.raw`a\"b`,
      expected: String.raw`"a\\\"b"`,
    },
    { description: "turns a line feed into one space", value: "one\ntwo", expected: '"one two"' },
    { description: "turns a lone CR into one space", value: "one\rtwo", expected: '"one two"' },
    { description: "turns a CRLF into one space", value: "one\r\ntwo", expected: '"one two"' },
  ]) {
    test(description, () => {
      // act
      const scalar = emitSafeDoubleQuotedScalar(value);

      // assert
      assert.strictEqual(scalar, expected);
    });
  }
});

describe("extractBodyAfterFrontmatter", () => {
  for (const { description, content, expected } of [
    {
      description: "returns the trimmed body after an LF block",
      content: "---\nname: x\n---\n\nBody.\n",
      expected: "Body.",
    },
    {
      description: "returns the trimmed body after a CRLF block",
      content: "---\r\nname: x\r\n---\r\n\r\nBody.\r\n",
      expected: "Body.",
    },
    {
      description: "returns the trimmed body after a lone-CR block",
      content: "---\rname: x\r---\r\rBody.\r",
      expected: "Body.",
    },
    {
      description: "treats a ---x line as the close, as Pi does",
      content: "---\nname: x\n---x\nBody.\n",
      expected: "x\nBody.",
    },
    {
      description: "does not stop at an indented ---",
      content: "---\ndescription: |\n  ---\n---\nBody.\n",
      expected: "Body.",
    },
  ]) {
    test(description, () => {
      // act
      const body = extractBodyAfterFrontmatter(content);

      // assert
      assert.strictEqual(body, expected);
    });
  }
});
