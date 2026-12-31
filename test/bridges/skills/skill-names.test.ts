import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createSkillNameClaims,
  declaresFrontmatterName,
  frontmatterNameAliases,
  readSkillRecord,
  withoutSkillRecord,
  writeSkillRecord,
} from "../../../extensions/pi-claude-marketplace/bridges/skills/skill-names.ts";
import { parseFrontmatter } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

describe("frontmatterNameAliases", () => {
  for (const { label, frontmatterName, expectedAliases } of [
    { label: "a plain name", frontmatterName: "fancy", expectedAliases: ["demo:fancy", "fancy"] },
    {
      label: "a name with the plugin prefix",
      frontmatterName: "demo:x",
      expectedAliases: ["demo:x"],
    },
    {
      label: "a name with another prefix",
      frontmatterName: "other:thing",
      expectedAliases: ["demo:other:thing"],
    },
    { label: "a number", frontmatterName: 123, expectedAliases: ["demo:123", "123"] },
    { label: "a boolean", frontmatterName: true, expectedAliases: ["demo:true", "true"] },
    { label: "a list", frontmatterName: ["a", "b"], expectedAliases: [] },
    {
      label: "a 256-character name",
      frontmatterName: "n".repeat(256),
      expectedAliases: [`demo:${"n".repeat(256)}`, "n".repeat(256)],
    },
    { label: "a 257-character name", frontmatterName: "n".repeat(257), expectedAliases: [] },
    { label: "an empty name", frontmatterName: "", expectedAliases: [] },
    { label: "null", frontmatterName: null, expectedAliases: [] },
    { label: "an absent name", frontmatterName: undefined, expectedAliases: [] },
    { label: "a name with whitespace", frontmatterName: "my skill", expectedAliases: [] },
  ]) {
    test(`gives ${label} the aliases Claude Code gives it`, () => {
      // act
      const aliases = frontmatterNameAliases("demo", frontmatterName);

      // assert
      assert.deepStrictEqual(aliases, expectedAliases);
    });
  }
});

describe("declaresFrontmatterName", () => {
  for (const { label, frontmatterName, expected } of [
    { label: "a plain name", frontmatterName: "fancy", expected: true },
    { label: "a name with whitespace", frontmatterName: "my skill", expected: true },
    { label: "a number", frontmatterName: 0, expected: true },
    { label: "a list", frontmatterName: ["a", "b"], expected: true },
    { label: "a mapping", frontmatterName: { a: 1 }, expected: true },
    { label: "a 256-character name", frontmatterName: "n".repeat(256), expected: true },
    { label: "a 257-character name", frontmatterName: "n".repeat(257), expected: false },
    { label: "an empty name", frontmatterName: "", expected: false },
    { label: "null", frontmatterName: null, expected: false },
    { label: "an absent name", frontmatterName: undefined, expected: false },
  ]) {
    test(`D-PG11-01: reads ${label} as ${expected ? "a set" : "no"} name, as Claude Code does`, () => {
      // act
      const declared = declaresFrontmatterName(frontmatterName);

      // assert
      assert.strictEqual(declared, expected);
    });
  }
});

describe("createSkillNameClaims", () => {
  test("gives a shared frontmatter alias to the first skill that claims it", () => {
    // arrange
    const claims = createSkillNameClaims(["demo:dupe-a", "demo:dupe-b"], new Set());

    // act
    const firstNames = claims.claim("demo:dupe-a", ["demo:same", "same"]);
    const secondNames = claims.claim("demo:dupe-b", ["demo:same", "same"]);

    // assert
    assert.deepStrictEqual(firstNames, ["demo:dupe-a", "demo:same", "same"]);
    assert.deepStrictEqual(secondNames, ["demo:dupe-b"]);
  });

  test("DC-25: never gives a frontmatter alias another skill's identity", () => {
    // arrange
    const claims = createSkillNameClaims(["demo:dupe-a", "demo:dupe-b"], new Set());

    // act
    const names = claims.claim("demo:dupe-a", ["demo:dupe-b"]);

    // assert
    assert.deepStrictEqual(names, ["demo:dupe-a"]);
  });

  test("D-CF2-03: never gives a frontmatter alias a command's name", () => {
    // arrange
    const claims = createSkillNameClaims(["demo:review"], new Set(["demo:clash"]));

    // act
    const names = claims.claim("demo:review", ["demo:clash", "clash"]);

    // assert
    assert.deepStrictEqual(names, ["demo:review", "clash"]);
  });

  test("keeps the bare alias of a name equal to the skill's own directory", () => {
    // arrange
    const claims = createSkillNameClaims(["demo:review"], new Set());

    // act
    const names = claims.claim("demo:review", ["demo:review", "review"]);

    // assert
    assert.deepStrictEqual(names, ["demo:review", "review"]);
  });
});

const record = {
  names: ["demo:review", "demo:fancy", "fancy"],
  pluginRoot: "/plugins/demo",
  pluginData: "/data/demo",
};
const recordText =
  'pi-claude-marketplace: {"names":["demo:review","demo:fancy","fancy"],' +
  '"pluginRoot":"/plugins/demo","pluginData":"/data/demo"}';

describe("withoutSkillRecord", () => {
  for (const { label, content, expectedContent } of [
    {
      label: "removes the node of the record key and keeps the body",
      content:
        "---\nname: demo-review\npi-claude-marketplace:\n  names: [x]\nlicense: MIT\n---\npi-claude-marketplace: body\n",
      expectedContent: "---\nname: demo-review\nlicense: MIT\n---\npi-claude-marketplace: body\n",
    },
    {
      label: "keeps a frontmatter that has no record",
      content: "---\nname: demo-review\n---\nBody.\n",
      expectedContent: "---\nname: demo-review\n---\nBody.\n",
    },
  ]) {
    test(label, () => {
      // act
      const remaining = withoutSkillRecord(content);

      // assert
      assert.strictEqual(remaining, expectedContent);
    });
  }
});

describe("writeSkillRecord", () => {
  for (const { label, content, expectedContent } of [
    {
      label: "inserts the record as the last frontmatter line",
      content: "---\nname: demo-review\ndescription: Review\n---\n\nBody.\n",
      expectedContent: `---\nname: demo-review\ndescription: Review\n${recordText}\n---\n\nBody.\n`,
    },
    {
      label: "replaces a single-line node of the record key",
      content: "---\npi-claude-marketplace: old\nname: demo-review\n---\n",
      expectedContent: `---\nname: demo-review\n${recordText}\n---\n`,
    },
    {
      label: "replaces a multi-line node of the record key",
      content:
        "---\nname: demo-review\npi-claude-marketplace:\n  names: [x]\n  y: z\nlicense: MIT\n---\n",
      expectedContent: `---\nname: demo-review\nlicense: MIT\n${recordText}\n---\n`,
    },
    ...[
      '"pi-claude-marketplace": old',
      "'pi-claude-marketplace': old",
      "pi-claude-marketplace : old",
      '"pi-claude-\\x6darketplace": old',
    ].map((keyLine) => ({
      label: `replaces the record key spelled as ${keyLine}`,
      content: `---\n${keyLine}\nname: demo-review\n---\n`,
      expectedContent: `---\nname: demo-review\n${recordText}\n---\n`,
    })),
    {
      label: "keeps a key that only starts with the record key",
      content: "---\npi-claude-marketplace-note: kept\nname: demo-review\n---\n",
      expectedContent: `---\npi-claude-marketplace-note: kept\nname: demo-review\n${recordText}\n---\n`,
    },
    {
      label: "keeps a node that does not parse alone, such as an alias of another node's anchor",
      content: "---\nname: &n demo-review\nlabel: *n\n---\n",
      expectedContent: `---\nname: &n demo-review\nlabel: *n\n${recordText}\n---\n`,
    },
    {
      label: "keeps an indented --- inside a block scalar out of the fence search",
      content: "---\nname: demo-review\ndescription: |\n  One.\n  ---\n  Two.\n---\n\nBody.\n",
      expectedContent:
        "---\nname: demo-review\ndescription: |\n  One.\n  ---\n  Two.\n" +
        `${recordText}\n---\n\nBody.\n`,
    },
  ]) {
    test(label, () => {
      // act
      const written = writeSkillRecord(content, record);

      // assert
      assert.strictEqual(written, expectedContent);
    });
  }

  test("preserves the instruction to skip a skill with a fallback description", () => {
    // arrange
    const stored = { ...record, preload: false } as const;

    // act
    const { readBack } = writtenRecord(stored);

    // assert
    assert.deepStrictEqual(readBack, stored);
  });

  test("T-02-01: keeps quotes, colons, and newlines of a name inside the record", () => {
    // arrange
    const forged = { names: ['a"b: c\nd: e'], pluginRoot: "C:\\plugins", pluginData: "/data" };

    // act
    const written = writeSkillRecord("---\nname: x\n---\n", forged);

    // assert
    assert.strictEqual(
      written,
      '---\nname: x\npi-claude-marketplace: {"names":["a\\"b: c\\nd: e"],' +
        '"pluginRoot":"C:\\\\plugins","pluginData":"/data"}\n---\n',
    );
  });

  test("T-02-01: throws when the written record does not read back", () => {
    // act & assert
    assert.throws(
      () => writeSkillRecord("no frontmatter\n", record),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.strictEqual(
          error.message,
          `the skill record ${recordText.slice("pi-claude-marketplace: ".length)} reads back as no record`,
        );
        return true;
      },
    );
  });
});

/** The record that `writeSkillRecord` writes into a bare frontmatter, read back by Pi's parser. */
function writtenRecord(stored: Parameters<typeof writeSkillRecord>[1]): {
  readonly line: string | undefined;
  readonly readBack: ReturnType<typeof readSkillRecord>;
} {
  const written = writeSkillRecord("---\nname: x\n---\n", stored);
  return {
    line: written.split("\n").find((line) => line.startsWith("pi-claude-marketplace: ")),
    readBack: readSkillRecord(parseFrontmatter(written).frontmatter),
  };
}

describe("the hooks member of the skill record (D-RG10-02)", () => {
  for (const { label, hooks } of [
    {
      label: "a mapping with nested arrays",
      hooks: {
        PreToolUse: [
          { matcher: "Bash", hooks: [{ type: "command", command: "check", timeout: 5 }] },
        ],
        Stop: [{ hooks: [[["deep"]], []] }],
      },
    },
    { label: "a command with single and double quotes", hooks: { Stop: [`echo 'a' "b" \\"c\\"`] } },
    { label: "non-ASCII text", hooks: { Stop: ["échec - 失敗 😀"] } },
    { label: "unexpanded plugin data text", hooks: { Stop: ["${CLAUDE_PLUGIN_DATA}/log"] } },
    { label: "an empty mapping", hooks: {} },
    { label: "null", hooks: null },
    { label: "a string", hooks: "not a mapping" },
    {
      label: "line breaks and separators inside a string",
      hooks: { Stop: ["a\nb\r\nc d\u0085e\u007ff"] },
    },
  ]) {
    test(`D-RG10-02: reads back ${label} as written`, () => {
      // act
      const { line, readBack } = writtenRecord({ ...record, hooks });

      // assert
      assert.strictEqual(line, `pi-claude-marketplace: ${JSON.stringify({ ...record, hooks })}`);
      assert.deepStrictEqual(readBack, { ...record, hooks });
    });
  }

  test("D-RG10-02: reads back a __proto__ key the way the first parse read it", () => {
    // arrange
    const { hooks } = parseFrontmatter(
      '---\nhooks: {"__proto__": {"Stop": [1]}}\n---\n',
    ).frontmatter;

    // act
    const { line, readBack } = writtenRecord({ ...record, hooks });

    // assert
    assert.strictEqual(line, `${recordText.slice(0, -1)},"hooks":{"__proto__":{"Stop":[1]}}}`);
    assert.deepStrictEqual(readBack, { ...record, hooks });
    assert.ok(readBack?.hooks !== null && typeof readBack?.hooks === "object");
    assert.strictEqual(Object.getPrototypeOf(readBack.hooks), Object.prototype);
    assert.deepStrictEqual(Object.getOwnPropertyDescriptor(readBack.hooks, "__proto__")?.value, {
      Stop: [1],
    });
  });

  test("D-RG10-02: keeps the record line of a record without hooks, and reads it back without the member", () => {
    // act
    const { line, readBack } = writtenRecord(record);

    // assert
    assert.strictEqual(line, recordText);
    assert.ok(readBack !== undefined);
    assert.strictEqual(Object.hasOwn(readBack, "hooks"), false);
  });

  for (const { label, hooks } of [
    {
      label: "refers to itself",
      hooks: parseFrontmatter("---\nhooks: &loop {Stop: *loop}\n---\n").frontmatter.hooks,
    },
    { label: "holds a BigInt", hooks: { Stop: [1n] } },
  ]) {
    test(`D-RG10-02: writes the record without hooks when the hooks value ${label}`, () => {
      // act
      const { line, readBack } = writtenRecord({ ...record, hooks });

      // assert
      assert.strictEqual(line, recordText);
      assert.ok(readBack !== undefined);
      assert.strictEqual(Object.hasOwn(readBack, "hooks"), false);
    });
  }
});
