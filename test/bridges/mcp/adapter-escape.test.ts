import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";

import {
  ownedOptionVariables,
  serializeLiteral,
  serializeSegments,
  withAdapterOptionValues,
  withCurrentOptionVariables,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { Segment } from "../../../extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts";

interface SerializeRow {
  readonly title: string;
  readonly segments: readonly Segment[];
  readonly secret: boolean;
  /** The environment at the write, empty when absent. */
  readonly env?: Readonly<Record<string, string>>;
  readonly written: string;
}

const SPLIT = "{env:PI_CLAUDE_MARKETPLACE_EMPTY}";

function text(value: string): Segment {
  return { kind: "text", text: value };
}

function ref(name: string): Segment {
  return { kind: "ref", name };
}

function refWithDefault(name: string, fallback: string): Segment {
  return { kind: "ref", name, fallback };
}

/** The process variable of an option, from its joined scope, marketplace, plugin, and key. */
function ownedName(joined: string): string {
  const hex = createHash("sha256").update(joined).digest("hex").slice(0, 16);
  return `PI_CLAUDE_MARKETPLACE_OPTION_${hex}`;
}

const OPTION = ownedName("user\0mp\0plug\0opt");

const ROWS: readonly SerializeRow[] = [
  {
    title: "AVAR-03: splits literal {env:K}",
    segments: [text("{env:K}")],
    secret: false,
    written: `{env:${SPLIT}K}`,
  },
  {
    title: "AVAR-03: splits literal $env:K",
    segments: [text("$env:K")],
    secret: false,
    written: `$env${SPLIT}:K`,
  },
  {
    title: "AVAR-03: splits a literal ${K}",
    segments: [text("${K}")],
    secret: false,
    written: `$${SPLIT}{K}`,
  },
  {
    title: "AVAR-03: splits the adapter-only literal ${1X}",
    segments: [text("${1X}")],
    secret: false,
    written: `$${SPLIT}{1X}`,
  },
  {
    title: "AVAR-03: splits each trigger of a nested {env:{env:K}} once",
    segments: [text("{env:{env:K}}")],
    secret: false,
    written: `{env:${SPLIT}{env:${SPLIT}K}}`,
  },
  {
    title: "AVAR-03: leaves a $ before a non-word brace body unsplit",
    segments: [text("${env:K}")],
    secret: false,
    written: `\${env:${SPLIT}K}`,
  },
  ...["$", "$e", "$en", "$env", "{", "{e", "{en", "{env"].map((tail): SerializeRow => ({
    title: `AVAR-03: guards a reference after the partial trigger ${tail}`,
    segments: [text(tail), ref("PI_CM_R")],
    secret: false,
    written: `${tail}${SPLIT}\${PI_CM_R}`,
  })),
  {
    title: "AVAR-03: does not guard a reference after plain text",
    segments: [text("x"), ref("PI_CM_R")],
    secret: false,
    written: "x${PI_CM_R}",
  },
  {
    title: "AVAR-05: guards each reference after a reference",
    segments: [text("{"), ref("PI_CM_A"), ref("PI_CM_B"), ref("PI_CM_C")],
    secret: false,
    written: `{${SPLIT}\${PI_CM_A}${SPLIT}\${PI_CM_B}${SPLIT}\${PI_CM_C}`,
  },
  ...["env:K", "nv:K", "v:K", ":K", ":0", "K", "_x", "0", "}"].map((completion): SerializeRow => ({
    title: `AVAR-03: guards ${completion} after a reference`,
    segments: [ref("PI_CM_R"), text(completion)],
    secret: false,
    written: `\${PI_CM_R}${SPLIT}${completion}`,
  })),
  ...[":", ":/", "/x", "-x", ".x", "@x", " x", "{x"].map((following): SerializeRow => ({
    title: `AVAR-03: does not guard ${following} after a reference`,
    segments: [ref("PI_CM_R"), text(following)],
    secret: false,
    written: `\${PI_CM_R}${following}`,
  })),
  {
    title: "AVAR-05: guards a : between two references",
    segments: [ref("PI_CM_A"), text(":"), ref("PI_CM_B")],
    secret: false,
    written: `\${PI_CM_A}${SPLIT}:\${PI_CM_B}`,
  },
  {
    title: "AVAR-03: does not guard a longer separator between two references",
    segments: [ref("PI_CM_A"), text("://"), ref("PI_CM_B")],
    secret: false,
    written: "${PI_CM_A}://${PI_CM_B}",
  },
  {
    title: "AVAR-03: guards the start of a merged run after a reference",
    segments: [ref("PI_CM_R"), text("e"), text("nv:K")],
    secret: false,
    written: `\${PI_CM_R}${SPLIT}env:K`,
  },
  {
    title: "AVAR-03: guards both sides of a reference between a partial trigger and its completion",
    segments: [text("$en"), ref("PI_CM_R"), text("v:K")],
    secret: false,
    written: `$en${SPLIT}\${PI_CM_R}${SPLIT}v:K`,
  },
  {
    title: "AVAR-03: does not guard a field that starts with a name character",
    segments: [text("K"), ref("PI_CM_R")],
    secret: false,
    written: "K${PI_CM_R}",
  },
  {
    title: "AVAR-03: escapes adjacent text segments as one merged run",
    segments: [text("{"), text("env:K}")],
    secret: false,
    written: `{env:${SPLIT}K}`,
  },
  {
    title: "AVAR-03: guards a reference after a merged partial trigger",
    segments: [text("{"), text("e"), ref("PI_CM_R")],
    secret: false,
    written: `{e${SPLIT}\${PI_CM_R}`,
  },
  {
    title: "D-CF1-13: writes a reference with a default as ${NAME:-default}",
    segments: [refWithDefault("PI_CM_LEVEL", "info")],
    secret: false,
    written: "${PI_CM_LEVEL:-info}",
  },
  {
    title: "VER-05: writes an empty default as ${NAME:-}",
    segments: [refWithDefault("PI_CM_V", "")],
    secret: false,
    written: "${PI_CM_V:-}",
  },
  {
    title: "VER-05: writes a default of spaces unchanged",
    segments: [refWithDefault("PI_CM_V", "   ")],
    secret: true,
    written: "${PI_CM_V:-   }",
  },
  {
    title: "VER-05: writes a non-ASCII default as the same code units",
    segments: [refWithDefault("PI_CM_V", "café 😀")],
    secret: false,
    written: "${PI_CM_V:-café 😀}",
  },
  {
    title: "D-CF1-13: keeps text beside a reference with a default out of its run",
    segments: [text("a/"), refWithDefault("PI_CM_V", "x"), text("/b")],
    secret: false,
    written: "a/${PI_CM_V:-x}/b",
  },
  ...["$", "$en", "{", "{env"].map((tail): SerializeRow => ({
    title: `D-CF1-13: guards a reference with a default after the partial trigger ${tail}`,
    segments: [text(tail), refWithDefault("PI_CM_V", "x")],
    secret: false,
    written: `${tail}${SPLIT}\${PI_CM_V:-x}`,
  })),
  ...["v:K", "K", "}"].map((completion): SerializeRow => ({
    title: `D-CF1-13: guards ${completion} after a reference with a default`,
    segments: [refWithDefault("PI_CM_V", "$en"), text(completion)],
    secret: false,
    written: `\${PI_CM_V:-$en}${SPLIT}${completion}`,
  })),
  {
    title: "D-CF1-13: guards a reference with a default after a reference",
    segments: [ref("PI_CM_R"), refWithDefault("PI_CM_V", "v:K")],
    secret: false,
    written: `\${PI_CM_R}${SPLIT}\${PI_CM_V:-v:K}`,
  },
  {
    title: "D-CF1-13: guards a reference after a default that ends in a partial trigger",
    segments: [refWithDefault("PI_CM_V", "p{en"), ref("PI_CM_R")],
    secret: false,
    written: `\${PI_CM_V:-p{en}${SPLIT}\${PI_CM_R}`,
  },
  {
    title: "D-08-04: leaves a reference after an option unguarded",
    segments: [ref(OPTION), ref("PI_CM_R")],
    secret: true,
    env: { [OPTION]: "acme" },
    written: `\${${OPTION}}\${PI_CM_R}`,
  },
  {
    title: "D-08-04: leaves a : between an option and a reference unguarded",
    segments: [ref(OPTION), text(":"), ref("PI_CM_R")],
    secret: true,
    env: { [OPTION]: "acme" },
    written: `\${${OPTION}}:\${PI_CM_R}`,
  },
  {
    title: "D-PO1-05: leaves a reference after an option with no value unguarded",
    segments: [ref(OPTION), ref("PI_CM_R")],
    secret: true,
    written: `\${${OPTION}}\${PI_CM_R}`,
  },
  {
    title: "AVAR-05: guards an option after a reference",
    segments: [ref("PI_CM_R"), ref(OPTION)],
    secret: true,
    env: { [OPTION]: "acme" },
    written: `\${PI_CM_R}${SPLIT}\${${OPTION}}`,
  },
  {
    title: "AVAR-05: guards a reference after an option whose value ends in a partial trigger",
    segments: [ref(OPTION), ref("PI_CM_R")],
    secret: true,
    env: { [OPTION]: `x$env${SPLIT}` },
    written: `\${${OPTION}}${SPLIT}\${PI_CM_R}`,
  },
  {
    title: "AVAR-05: guards a : after an option whose value ends in a partial trigger",
    segments: [ref(OPTION), text(":"), ref("PI_CM_R")],
    secret: true,
    env: { [OPTION]: `x$env${SPLIT}` },
    written: `\${${OPTION}}${SPLIT}:\${PI_CM_R}`,
  },
  {
    title: "AVAR-05: guards the start of a name after an option",
    segments: [ref(OPTION), text("K")],
    secret: true,
    env: { [OPTION]: "acme" },
    written: `\${${OPTION}}${SPLIT}K`,
  },
  {
    title: "AVAR-05: guards a reference after a reference with an empty text between them",
    segments: [ref("PI_CM_R"), text(""), ref("PI_CM_S")],
    secret: false,
    written: `\${PI_CM_R}${SPLIT}\${PI_CM_S}`,
  },
  {
    title: "AVAR-05: escapes a trigger that two texts form around an empty text",
    segments: [text("$"), text(""), text("{PI_CM_K}")],
    secret: false,
    written: `$${SPLIT}{PI_CM_K}`,
  },
  {
    title: "AVAR-05: guards a reference after a partial trigger and an empty text",
    segments: [text("$en"), text(""), ref("PI_CM_R")],
    secret: false,
    written: `$en${SPLIT}\${PI_CM_R}`,
  },
  {
    title: "AVAR-03: doubles a leading ! in a secret field",
    segments: [text("!x")],
    secret: true,
    written: "!!x",
  },
  {
    title: "AVAR-03: adds one ! to a leading !! in a secret field",
    segments: [text("!!x")],
    secret: true,
    written: "!!!x",
  },
  {
    title: "AVAR-03: doubles the ! before a reference in a secret field",
    segments: [text("!"), ref("PI_CM_X")],
    secret: true,
    written: "!!${PI_CM_X}",
  },
  {
    title: "AVAR-03: leaves a leading ! in a plain field",
    segments: [text("!x")],
    secret: false,
    written: "!x",
  },
  {
    title: "AVAR-03: writes no segments as the empty string",
    segments: [],
    secret: true,
    written: "",
  },
];

describe("serializeSegments", () => {
  for (const { title, segments, secret, env = {}, written } of ROWS) {
    test(title, () => {
      // arrange
      const expectedWritten = written;

      // act
      const writtenValue = serializeSegments(segments, secret, env);

      // assert
      assert.strictEqual(writtenValue, expectedWritten);
    });
  }
});

describe("serializeLiteral", () => {
  test("AVAR-03: splits a whole literal value", () => {
    // arrange
    const expectedWritten = `https://m/$env${SPLIT}:K`;

    // act
    const writtenValue = serializeLiteral("https://m/$env:K", false);

    // assert
    assert.strictEqual(writtenValue, expectedWritten);
  });

  test("AVAR-03: doubles a leading ! in a secret literal", () => {
    // arrange
    const expectedWritten = `!!$${SPLIT}{K}`;

    // act
    const writtenValue = serializeLiteral("!${K}", true);

    // assert
    assert.strictEqual(writtenValue, expectedWritten);
  });

  for (const { title, literal, written } of [
    {
      title: "VER-04: splits a literal ${A:-x}",
      literal: "${A:-x}",
      written: `$${SPLIT}{A:-x}`,
    },
    {
      title: "VER-04: splits a literal ${A:-} with an empty default",
      literal: "${A:-}",
      written: `$${SPLIT}{A:-}`,
    },
    {
      title: "VER-04: splits the adapter-only literal ${1A:-x}",
      literal: "${1A:-x}",
      written: `$${SPLIT}{1A:-x}`,
    },
    {
      title: "VER-04: still splits a literal ${A}",
      literal: "${A}",
      written: `$${SPLIT}{A}`,
    },
    {
      title: "VER-04: leaves ${É} unchanged, a reference in neither grammar",
      literal: "${É}",
      written: "${É}",
    },
    {
      title: "VER-04: leaves ${A:x} unchanged, a default without its dash",
      literal: "${A:x}",
      written: "${A:x}",
    },
    {
      title: "VER-04: writes an empty literal as the empty string",
      literal: "",
      written: "",
    },
  ]) {
    test(title, () => {
      // arrange
      const expectedWritten = written;

      // act
      const writtenValue = serializeLiteral(literal, false);

      // assert
      assert.strictEqual(writtenValue, expectedWritten);
    });
  }
});

describe("withAdapterOptionValues", () => {
  test("D-PO1-05 / AVAR-05: fills each value once, in map order, and withholds a name that a plain or a remote field withholds", () => {
    // arrange
    const mcpValues = new Map([
      ["url", "https://${HOST}/api"],
      ["remote", "[${AWS_SECRET_ACCESS_KEY}]"],
      ["plain", "[${MCP_CLIENT_SECRET}]"],
      ["note", "as written"],
    ]);
    const env = {
      HOST: "${OTHER}",
      OTHER: "not read",
      AWS_SECRET_ACCESS_KEY: "dummy-remote-credential",
      MCP_CLIENT_SECRET: "dummy-plain-credential",
    };

    // act
    const filled = withAdapterOptionValues({ ...resolveOptions({}), mcpValues }, env);

    // assert
    assert.deepStrictEqual(
      [...filled.mcpValues],
      [
        ["url", "https://${OTHER}/api"],
        ["remote", "[]"],
        ["plain", "[]"],
        ["note", "as written"],
      ],
    );
  });

  test("D-PO1-05: fills the MCP values of the options and keeps the rest", () => {
    // arrange
    const options = resolveOptions({
      tool: { type: "string", title: "Tool", description: "The tool.", default: "${TOOLS}/run" },
      key: { type: "string", title: "Key", description: "The key.", required: true },
    });

    // act
    const filled = withAdapterOptionValues(options, { TOOLS: "/opt" });

    // assert
    assert.deepStrictEqual(filled, { ...options, mcpValues: new Map([["tool", "/opt/run"]]) });
  });

  test("D-PO1-05: refuses an option whose filled and escaped text is too long for its variable", () => {
    // arrange
    const mcpValues = new Map([
      ["grown", "${WORD}".repeat(5000)],
      ["escaped", "$env:".repeat(4000)],
      ["short", "${WORD}"],
    ]);
    const env = { WORD: "a word of thirty characters ok" };

    // act
    const filled = withAdapterOptionValues({ ...resolveOptions({}), mcpValues }, env);

    // assert
    assert.deepStrictEqual(filled, {
      ...resolveOptions({}),
      mcpValues: new Map([["short", "a word of thirty characters ok"]]),
      refused: new Map(
        ["grown", "escaped"].map((key) => [
          key,
          {
            cause: "length",
            reason: `${key} is too long for an environment variable (over 128 KB).`,
          },
        ]),
      ),
    });
  });
});

describe("ownedOptionVariables", () => {
  test("D-PG10-23: names each option of the MCP value map by scope, marketplace, plugin, and key, in map order", () => {
    // arrange
    const mcpValues = new Map([
      ["mode", "fast"],
      ["note", ""],
    ]);

    // act
    const variables = ownedOptionVariables(
      { scope: "project", marketplace: "mp", plugin: "plug" },
      mcpValues,
    );

    // assert
    assert.deepStrictEqual(
      [...variables],
      [
        ["mode", { name: ownedName("project\0mp\0plug\0mode"), value: "fast" }],
        ["note", { name: ownedName("project\0mp\0plug\0note"), value: "" }],
      ],
    );
  });

  test("D-PG10-23 / AVAR-05: exports a marker default as escaped text, not as the raw text", () => {
    // arrange
    const mcpValues = new Map([["home", "{env:HOME}"]]);

    // act
    const variables = ownedOptionVariables(
      { scope: "user", marketplace: "mp", plugin: "plug" },
      mcpValues,
    );

    // assert
    assert.deepStrictEqual(
      [...variables],
      [["home", { name: ownedName("user\0mp\0plug\0home"), value: `{env:${SPLIT}HOME}` }]],
    );
  });

  for (const tail of ["$", "$e", "$en", "$env", "{", "{e", "{en", "{env"]) {
    test(`AVAR-05: ends a value with the split token after ${tail}, which the next text could complete`, () => {
      // arrange
      const mcpValues = new Map([["part", `x${tail}`]]);

      // act
      const variables = ownedOptionVariables(
        { scope: "user", marketplace: "mp", plugin: "plug" },
        mcpValues,
      );

      // assert
      assert.deepStrictEqual(
        [...variables],
        [["part", { name: ownedName("user\0mp\0plug\0part"), value: `x${tail}${SPLIT}` }]],
      );
    });
  }

  test("D-PG10-23: gives nothing for an empty MCP value map", () => {
    // arrange
    const mcpValues = new Map<string, string>();

    // act
    const variables = ownedOptionVariables(
      { scope: "user", marketplace: "mp", plugin: "plug" },
      mcpValues,
    );

    // assert
    assert.deepStrictEqual([...variables], []);
  });
});

describe("withCurrentOptionVariables", () => {
  test("D-PO1-06: gives the variables of the values now, and no other option variable", () => {
    // arrange
    const mode = ownedName("user\0mp\0plug\0mode");
    const env = {
      HOME: "/home/u",
      [mode]: "old",
      [ownedName("user\0mp\0plug\0lost")]: "old",
    };

    // act
    const current = withCurrentOptionVariables(
      env,
      { scope: "user", marketplace: "mp", plugin: "plug" },
      new Map([["mode", "{env:X}"]]),
    );

    // assert
    assert.deepStrictEqual(current, { HOME: "/home/u", [mode]: `{env:${SPLIT}X}` });
  });
});
