import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  resolveSkillReference,
  rewriteMarkdownReferences,
  rewriteSourceReferences,
} from "../../extensions/pi-claude-marketplace/domain/skill-tokens.ts";
import { setCasePlatform } from "../platform/case-platform.ts";

describe("rewriteMarkdownReferences", () => {
  test("rewrites references under the full manifest prefix", () => {
    // arrange
    const text = "Run team:demo:deploy with team:demo:review or /demo:deploy.";

    // act
    const rewritten = rewriteMarkdownReferences(text, "team:demo", {
      skills: ["team-demo-review"],
      skillsByFolderName: new Map(),
      commands: ["team:demo:deploy"],
      workflows: [],
    });

    // assert
    assert.strictEqual(
      rewritten,
      "Run /team:demo:deploy with /skill:team-demo-review or /demo:deploy.",
    );
  });

  test("leaves an already-native reference byte-identical", () => {
    // arrange
    const content = "Use acme-foo when linting.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("converges an elidable reference onto the generated name", () => {
    // arrange
    const content = "Run acme:acme-foo first.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "Run /skill:acme-foo first.\n");
  });

  test("rewrites the colon reference to the same Pi name on win32", (t) => {
    // arrange
    setCasePlatform(t, "win32");
    const content = "Use acme:foo daily.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "Use /skill:acme-foo daily.\n");
  });

  test("leaves an unknown reference verbatim", () => {
    // arrange
    const content = "See acme:ghost for details.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("leaves an explicit reference to an unknown skill verbatim", () => {
    // arrange
    const content = "Use /skill:ghost.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("leaves a cross-plugin reference verbatim", () => {
    // arrange
    const content = "See other:acme-foo for details.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("leaves a token embedded in a longer word verbatim", () => {
    // arrange
    const content = "See xacme:acme-foo for details.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("skips a candidate the name generator rejects", () => {
    // arrange
    const content = "See acme:acme- for details.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("rewrites fenced examples", () => {
    // arrange
    const content =
      "Run acme:acme-foo first.\n\n```text\nacme:acme-foo stays\n```\n\nThen acme:acme-foo again.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(
      rewritten,
      "Run /skill:acme-foo first.\n\n```text\n/skill:acme-foo stays\n```\n\nThen /skill:acme-foo again.\n",
    );
  });

  test("rewrites tilde-fenced examples", () => {
    // arrange
    const content = "~~~\nacme:acme-foo\n~~~\nacme:acme-foo\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "~~~\n/skill:acme-foo\n~~~\n/skill:acme-foo\n");
  });

  test("rewrites every reference on a line, including inline code", () => {
    // arrange
    const content = "Chain `acme:acme-foo` and then acme:acme-foo.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "Chain `/skill:acme-foo` and then /skill:acme-foo.\n");
  });

  test("preserves CRLF line endings", () => {
    // arrange
    const content = "First line.\r\nacme:acme-foo\r\nLast line.\r\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "First line.\r\n/skill:acme-foo\r\nLast line.\r\n");
  });

  test("escapes regex metacharacters in the plugin name", () => {
    // arrange
    const content = "AcxMe:foo stays put.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "Ac.Me", {
      skills: ["ac-me-foo"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("rewrites a dotted skill source without swallowing sentence punctuation", () => {
    // arrange
    const content = "Use acme:review.changes.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-review-changes"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "Use /skill:acme-review-changes.\n");
  });

  test("rewrites cross-kind references and gives ambiguous names to commands", () => {
    // arrange
    const content = "Run acme:review, then /acme:build:web and /skill:review.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-review"],
      skillsByFolderName: new Map(),
      commands: ["acme:review", "acme:build:web"],
      workflows: [],
    });

    // assert
    assert.strictEqual(
      rewritten,
      "Run /acme:review, then /acme:build:web and /skill:acme-review.\n",
    );
  });

  test("uses the installed dot command name on Windows", (t) => {
    // arrange
    setCasePlatform(t, "win32");
    const content = "Run /acme:build:web and acme:review.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-review"],
      skillsByFolderName: new Map(),
      commands: ["acme.build.web", "acme.review"],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "Run /acme.build.web and /acme.review.\n");
  });

  test("is stable when applied to already converted references", () => {
    // arrange
    const content = "Use /skill:acme-review and /acme:build:web.\n";
    const names = {
      skills: ["acme-review"],
      skillsByFolderName: new Map(),
      commands: ["acme:build:web"],
      workflows: [],
    };

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", names);

    // assert
    assert.strictEqual(rewritten, content);
  });
  test("converges an elidable reference onto a generated workflow name", () => {
    // arrange -- the plugin ships no skill or command by that name, so only
    // the workflow resolver can claim the token.
    const content = "Run acme:acme-audit on every branch.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, "Run acme:audit on every branch.\n");
  });

  test("keeps the full workflow name a clashing script installs under (D-PG8-18)", () => {
    // arrange
    const content = "Run acme:acme-audit, then /acme:audit.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:acme-audit", "acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, "Run acme:acme-audit, then /acme:audit.\n");
  });

  test("keeps the slash of a workflow reference its source wrote with one", () => {
    // arrange
    const content = "Type /acme:acme-audit on every branch.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, "Type /acme:audit on every branch.\n");
  });

  test("keeps the installed workflow name without a slash inside a tool call", () => {
    // arrange
    const content = 'Call Workflow({ name: "acme:acme-audit" }) or Workflow(acme:audit).\n';

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(
      rewritten,
      'Call Workflow({ name: "acme:audit" }) or Workflow(acme:audit).\n',
    );
  });

  test("leaves a workflow reference already in the installed spelling byte-identical", () => {
    // arrange
    const content = "Run acme:audit, or type /acme:audit.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("reads only an ASCII slash before a workflow reference as its slash", () => {
    // arrange -- U+FF0F FULLWIDTH SOLIDUS is prose, not the command prefix.
    const content = "Run \uFF0Facme:acme-audit now.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, "Run \uFF0Facme:audit now.\n");
  });

  test("keeps the colon workflow name on win32, where command names use dots", (t) => {
    // arrange
    setCasePlatform(t, "win32");
    const content = "Run acme:acme-audit daily.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, "Run acme:audit daily.\n");
  });

  test("prefers the skill a token resolves to over a workflow of the same source name", () => {
    // arrange
    const content = "Run acme:audit now.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-audit"],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, "Run /skill:acme-audit now.\n");
  });

  test("leaves a workflow reference verbatim when the plugin stages no such workflow", () => {
    // arrange
    const content = "Run acme:acme-audit on every branch.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:review"],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("leaves a workflow reference verbatim when the plugin stages no workflow", () => {
    // arrange
    const content = "Run acme:acme-audit, or type /acme:acme-audit.\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("D-RG5-04: keeps the Claude Code names of a frontmatter disallowed-tools value and rewrites the rest", () => {
    // arrange
    const content = [
      "---",
      "description: Runs before acme:acme-lint.",
      "disallowed-tools: Skill(acme:acme-lint), Skill(acme:acme-foo)",
      "---",
      "",
      "disallowed-tools: acme:acme-lint",
      "",
    ].join("\n");

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: ["acme:lint"],
      workflows: [],
    });

    // assert
    assert.strictEqual(
      rewritten,
      [
        "---",
        "description: Runs before /acme:lint.",
        "disallowed-tools: Skill(acme:acme-lint), Skill(acme:acme-foo)",
        "---",
        "",
        "disallowed-tools: /acme:lint",
        "",
      ].join("\n"),
    );
  });

  test("D-RG5-04: keeps each item of a frontmatter disallowed-tools list, up to the next key", () => {
    // arrange
    const content = [
      "---",
      "disallowed-tools:",
      "  - Skill(acme:acme-lint)",
      "- Skill(acme:acme-foo)",
      "description: Runs before acme:acme-lint.",
      "---",
      "",
    ].join("\r\n");

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: ["acme-foo"],
      skillsByFolderName: new Map(),
      commands: ["acme:lint"],
      workflows: [],
    });

    // assert
    assert.strictEqual(
      rewritten,
      [
        "---",
        "disallowed-tools:",
        "  - Skill(acme:acme-lint)",
        "- Skill(acme:acme-foo)",
        "description: Runs before /acme:lint.",
        "---",
        "",
      ].join("\r\n"),
    );
  });

  for (const { form, limitLines } of [
    { form: "a quoted key", limitLines: '"disallowed-tools": Skill(acme:acme-foo)' },
    { form: "a blank before its colon", limitLines: "disallowed-tools : Skill(acme:acme-foo)" },
    {
      form: "a blank line in its list",
      limitLines: "disallowed-tools:\n  - Read\n\n  - Skill(acme:acme-foo)",
    },
    {
      form: "a comment at the start of a line in its list",
      limitLines: "disallowed-tools:\n  - Read\n# note\n  - Agent(acme:acme-foo)",
    },
    {
      form: "a bracketed list over several lines",
      limitLines: "disallowed-tools: [\n  Read,\n# note\n  Skill(acme:acme-lint)\n]",
    },
  ]) {
    test(`D-RG5-04: keeps the names of a disallowed-tools value with ${form}`, () => {
      // act
      const rewritten = rewriteMarkdownReferences(
        `---\n${limitLines}\nargument-hint: acme:acme-lint\n---\n`,
        "acme",
        {
          skills: ["acme-foo"],
          skillsByFolderName: new Map(),
          commands: ["acme:lint"],
          workflows: [],
        },
      );

      // assert
      assert.strictEqual(rewritten, `---\n${limitLines}\nargument-hint: /acme:lint\n---\n`);
    });
  }

  test("D-RG5-04: rewrites a disallowed-tools line outside a leading frontmatter", () => {
    // arrange
    const content = "Intro.\n---\ndisallowed-tools: acme:acme-lint\n---\n";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: ["acme:lint"],
      workflows: [],
    });

    // assert
    assert.strictEqual(rewritten, "Intro.\n---\ndisallowed-tools: /acme:lint\n---\n");
  });

  test("returns empty content unchanged", () => {
    // arrange
    const content = "";

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  test("skips a workflow candidate the workflow name generator rejects", () => {
    // arrange -- a 200-character name exceeds the engine's 128-character cap.
    const source = "a".repeat(200);
    const content = `Run acme:${source}.\n`;

    // act
    const rewritten = rewriteMarkdownReferences(content, "acme", {
      skills: [],
      skillsByFolderName: new Map(),
      commands: [],
      workflows: ["acme:audit"],
    });

    // assert
    assert.strictEqual(rewritten, content);
  });

  for (const { reference, content } of [
    { reference: "a qualified folder reference", content: "Use acme:bar when linting.\n" },
    { reference: "a bare skill: folder reference", content: "Use skill:bar when linting.\n" },
  ]) {
    test(`D-SKN-01 retargets ${reference} onto the skill its frontmatter names`, () => {
      // act
      const rewritten = rewriteMarkdownReferences(content, "acme", {
        skills: ["acme-baz"],
        skillsByFolderName: new Map([["acme-bar", "acme-baz"]]),
        commands: [],
        workflows: [],
      });

      // assert
      assert.strictEqual(rewritten, "Use /skill:acme-baz when linting.\n");
    });
  }
});

describe("rewriteSourceReferences", () => {
  const names = {
    skills: ["acme-foo"],
    skillsByFolderName: new Map(),
    commands: ["acme:lint"],
    workflows: [],
  };

  test("SKTK-01: rewrites the body and the fields that a model or a user reads as text", () => {
    // arrange
    const content = [
      "---",
      "description: |",
      "  Runs before acme:lint.",
      "",
      "  Then acme:foo.",
      'when_to_use: "Before acme:lint"',
      "argument-hint: acme:foo",
      "---",
      "agent: acme:lint",
      "",
    ].join("\n");

    // act
    const rewritten = rewriteSourceReferences(content, "acme", names);

    // assert
    assert.strictEqual(
      rewritten,
      [
        "---",
        "description: |",
        "  Runs before /acme:lint.",
        "",
        "  Then /skill:acme-foo.",
        'when_to_use: "Before /acme:lint"',
        "argument-hint: /skill:acme-foo",
        "---",
        "agent: /acme:lint",
        "",
      ].join("\n"),
    );
  });

  for (const line of [
    "agent: acme:lint",
    "agent: acme:foo",
    "allowed-tools: Skill(acme:lint)",
    "arguments: [acme:lint]",
    "disallowed-tools: Skill(acme:foo)",
    "hooks: { PreToolUse: [{ matcher: Skill, hooks: [{ if: Skill(acme:foo) }] }] }",
    "metadata: acme:lint",
    "model: acme:lint",
    "name: acme:foo",
    "paths: acme:lint",
  ]) {
    test(`D-RG6-03: keeps the field ${JSON.stringify(line)} after a rewritten description`, () => {
      // act
      const rewritten = rewriteSourceReferences(
        `---\ndescription: Runs acme:lint.\n${line}\n---\n`,
        "acme",
        names,
      );

      // assert
      assert.strictEqual(rewritten, `---\ndescription: Runs /acme:lint.\n${line}\n---\n`);
    });
  }
});

describe("rewriteSourceReferences with an alias", () => {
  for (const { title, fields, rewritten } of [
    {
      title: "keeps a text whose anchor another field uses, and rewrites the text beside it",
      fields: "description: Runs acme:lint.\nargument-hint: &x acme:lint\nagent: *x\n",
      rewritten: "description: Runs /acme:lint.\nargument-hint: &x acme:lint\nagent: *x\n",
    },
    {
      title: "keeps a text whose tagged anchor a tool limit uses",
      fields: "argument-hint: !!str &x Skill(acme:lint)\ndisallowed-tools: *x\n",
      rewritten: "argument-hint: !!str &x Skill(acme:lint)\ndisallowed-tools: *x\n",
    },
    {
      title: "keeps a text whose anchor on a later line another field uses",
      fields: "description:\n  &x acme:lint\nmodel: *x\n",
      rewritten: "description:\n  &x acme:lint\nmodel: *x\n",
    },
    {
      title: "keeps an anchor that a reference names",
      fields: "description: &acme:lint x\nlicense: *acme:lint\n",
      rewritten: "description: &acme:lint x\nlicense: *acme:lint\n",
    },
    {
      title: "keeps an anchor that a reference names when a list uses it",
      fields: "description: &acme:lint x\nlicense:\n  - *acme:lint\n",
      rewritten: "description: &acme:lint x\nlicense:\n  - *acme:lint\n",
    },
    {
      title: "rewrites a text whose anchor only another text uses",
      fields: "description: &x Runs acme:lint.\nwhen_to_use: *x\n",
      rewritten: "description: &x Runs /acme:lint.\nwhen_to_use: *x\n",
    },
    {
      title: "rewrites a text beside hooks that hold themselves",
      fields: "description: Runs acme:lint.\nhooks: &h\n  self: *h\n",
      rewritten: "description: Runs /acme:lint.\nhooks: &h\n  self: *h\n",
    },
  ]) {
    test(`D-RG6-03 ${title}`, () => {
      // act
      const result = rewriteSourceReferences(`---\n${fields}---\nRun acme:lint.\n`, "acme", {
        skills: [],
        skillsByFolderName: new Map(),
        commands: ["acme:lint"],
        workflows: [],
      });

      // assert
      assert.strictEqual(result, `---\n${rewritten}---\nRun /acme:lint.\n`);
    });
  }
});

describe("resolveSkillReference", () => {
  for (const reference of ["team:demo:review", "team:review", "demo:review"]) {
    test("checks the full plugin prefix of " + reference, () => {
      // arrange
      const known = new Set(["team-demo-review"]);

      // act
      const resolution = resolveSkillReference("team:demo", reference, known, new Map());

      // assert
      assert.deepStrictEqual(
        resolution,
        reference === "team:demo:review"
          ? { kind: "known", generatedName: "team-demo-review" }
          : { kind: "foreign" },
      );
    });
  }

  for (const reference of ["bar", "acme:bar", "baz", "acme:baz"]) {
    test(`D-SKN-01 maps ${JSON.stringify(reference)} to the skill that folder bar holds and its frontmatter names baz`, () => {
      // arrange
      const known = new Set(["acme-baz"]);
      const skillsByFolderName = new Map([["acme-bar", "acme-baz"]]);

      // act
      const resolution = resolveSkillReference("acme", reference, known, skillsByFolderName);

      // assert
      assert.deepStrictEqual(resolution, { kind: "known", generatedName: "acme-baz" });
    });
  }

  test("D-SKN-01 classifies a folder reference as unknown when its skill is not installed", () => {
    // arrange
    const known = new Set(["acme-foo"]);
    const skillsByFolderName = new Map([["acme-bar", "acme-baz"]]);

    // act
    const resolution = resolveSkillReference("acme", "bar", known, skillsByFolderName);

    // assert
    assert.deepStrictEqual(resolution, { kind: "unknown" });
  });

  for (const reference of ["foo", "acme:foo", "acme: foo", "acme :foo", "acme-foo"]) {
    test(`maps ${JSON.stringify(reference)} through the installed skill name`, () => {
      // arrange
      const known = new Set(["acme-foo"]);

      // act
      const resolution = resolveSkillReference("acme", reference, known, new Map());

      // assert
      assert.deepStrictEqual(resolution, { kind: "known", generatedName: "acme-foo" });
    });
  }

  for (const { reference, expected } of [
    { reference: "other:foo", expected: { kind: "foreign" } },
    { reference: "acme:ghost", expected: { kind: "unknown" } },
    {
      reference: "acme:acme-",
      expected: { kind: "malformed", reason: "Name must be a non-empty string." },
    },
  ]) {
    test(`classifies ${JSON.stringify(reference)} without inventing a skill`, () => {
      // arrange
      const known = new Set(["acme-foo"]);

      // act
      const resolution = resolveSkillReference("acme", reference, known, new Map());

      // assert
      assert.deepStrictEqual(resolution, expected);
    });
  }
});
