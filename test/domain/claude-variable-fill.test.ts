import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  CLAUDE_VARIABLE,
  DEFAULT_SEPARATOR,
  fillOptionValue,
  isDeniedVariable,
  ownEnvValue,
  type ClaudeEnv,
  type FieldClass,
} from "../../extensions/pi-claude-marketplace/domain/claude-variable-fill.ts";

describe("CLAUDE_VARIABLE", () => {
  test("AVAR-01: finds each name with and without a default, and no other text", () => {
    // arrange
    const text = "${A} ${_b1:-x y} ${C:-} $D {E} ${1F} ${G-x} ${H:-${I}}";

    // act
    const inner = Array.from(text.matchAll(CLAUDE_VARIABLE), ([, name]) => name);

    // assert
    assert.deepStrictEqual(inner, [
      "A",
      `_b1${DEFAULT_SEPARATOR}x y`,
      `C${DEFAULT_SEPARATOR}`,
      `H${DEFAULT_SEPARATOR}\${I`,
    ]);
  });
});

describe("ownEnvValue", () => {
  for (const { label, env, name, value } of [
    {
      label: "the text of a set variable",
      env: { HOST: "example.org" },
      name: "HOST",
      value: "example.org",
    },
    { label: "the empty text of an empty variable", env: { HOST: "" }, name: "HOST", value: "" },
    { label: "nothing for an unset variable", env: {}, name: "HOST", value: undefined },
    {
      label: "nothing for a name that every object inherits",
      env: {},
      name: "constructor",
      value: undefined,
    },
  ]) {
    test(`AVAR-02: gives ${label}`, () => {
      // act
      const found = ownEnvValue(env, name);

      // assert
      assert.strictEqual(found, value);
    });
  }
});

describe("isDeniedVariable", () => {
  const CREDENTIAL_URL = "https://user:dummy-password@example.org";
  const rows: readonly {
    readonly label: string;
    readonly fieldClass: FieldClass;
    readonly upper: string;
    readonly value: string | undefined;
    readonly denied: boolean;
  }[] = [
    {
      label: "a plain name in a plain field",
      fieldClass: "plain",
      upper: "MCP_CLIENT_SECRET",
      value: undefined,
      denied: true,
    },
    {
      label: "a remote name in a plain field",
      fieldClass: "plain",
      upper: "AWS_SECRET_ACCESS_KEY",
      value: "x",
      denied: false,
    },
    {
      label: "a remote name in a remote field",
      fieldClass: "remote",
      upper: "AWS_SECRET_ACCESS_KEY",
      value: undefined,
      denied: true,
    },
    {
      label: "a base address with a credential in a remote field",
      fieldClass: "remote",
      upper: "ANTHROPIC_BASE_URL",
      value: CREDENTIAL_URL,
      denied: true,
    },
    {
      label: "a base address with no credential in a remote field",
      fieldClass: "remote",
      upper: "ANTHROPIC_BASE_URL",
      value: "https://example.org",
      denied: false,
    },
    {
      label: "an unset base address in a remote field",
      fieldClass: "remote",
      upper: "ANTHROPIC_BASE_URL",
      value: undefined,
      denied: false,
    },
    {
      label: "a base address with a credential in a plain field",
      fieldClass: "plain",
      upper: "ANTHROPIC_BASE_URL",
      value: CREDENTIAL_URL,
      denied: false,
    },
    {
      label: "another name in a remote field",
      fieldClass: "remote",
      upper: "HOST",
      value: CREDENTIAL_URL,
      denied: false,
    },
  ];
  for (const { label, fieldClass, upper, value, denied } of rows) {
    test(`AVAR-05: answers ${String(denied)} for ${label}`, () => {
      // act
      const answer = isDeniedVariable(fieldClass, upper, value);

      // assert
      assert.strictEqual(answer, denied);
    });
  }
});

interface FillRow {
  readonly title: string;
  readonly text: string;
  readonly env: ClaudeEnv;
  readonly fieldClasses: readonly FieldClass[];
  readonly filled: string;
}

const FILL_ENV: ClaudeEnv = {
  HOST: "example.org",
  EMPTY: "",
  OUTER: "${HOST}",
  MONEY: "$&$1",
  AWS_SECRET_ACCESS_KEY: "dummy-remote-credential",
  MCP_CLIENT_SECRET: "dummy-plain-credential",
  CLAUDE_PLUGIN_ROOT: "/of/another/plugin",
  PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0: "of-another-plugin",
  pi_claude_marketplace_option_8fd4b1ce5a5f54e0: "of-another-plugin",
};

const FILL_ROWS: readonly FillRow[] = [
  {
    title: "D-PO1-05: a set variable is filled and the text around it stays",
    text: "https://${HOST}/api",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "https://example.org/api",
  },
  {
    title: "D-PO1-05: each variable of a value is filled",
    text: "${HOST}${EMPTY}-${HOST:-fallback}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "example.org-example.org",
  },
  {
    title: "D-PO1-05: an unset variable with a default gives the default",
    text: "${NOPE:-fallback}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "fallback",
  },
  {
    title: "D-PO1-05: a default keeps a second separator",
    text: "${NOPE:-a:-b}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "a:-b",
  },
  {
    title: "D-PO1-05: an unset variable with no default stays as written",
    text: "${NOPE}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${NOPE}",
  },
  {
    title: "D-PO1-05: a filled text is not read again",
    text: "${OUTER}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${HOST}",
  },
  {
    title: "D-PO1-05: a filled text with replacement patterns goes in as written",
    text: "${MONEY}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "$&$1",
  },
  {
    title: "D-PO1-05: a variable of Claude Code stays as written, set or not",
    text: "${CLAUDE_PLUGIN_ROOT}${CLAUDE_PROJECT_DIR:-x}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${CLAUDE_PLUGIN_ROOT}${CLAUDE_PROJECT_DIR:-x}",
  },
  {
    title: "D-PO1-05: an option reference stays as written",
    text: "${user_config.team}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${user_config.team}",
  },
  {
    title: "D-PO1-05: the process variable of another option stays as written",
    text: "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}",
  },
  {
    title: "D-PO1-05: a lower-case spelling of such a variable stays as written too",
    text: "${pi_claude_marketplace_option_8fd4b1ce5a5f54e0}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${pi_claude_marketplace_option_8fd4b1ce5a5f54e0}",
  },
  {
    title: "D-PO1-05 / AVAR-05: a set credential that one of the field classes withholds is empty",
    text: "[${AWS_SECRET_ACCESS_KEY:-fallback}]",
    env: FILL_ENV,
    fieldClasses: ["plain", "remote"],
    filled: "[]",
  },
  {
    title: "D-PO1-05 / AVAR-05: a set credential that a plain field withholds is empty",
    text: "[${MCP_CLIENT_SECRET}]",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "[]",
  },
  {
    title: "D-PO1-05 / AVAR-05: an unset credential gives its default",
    text: "${AWS_SECRET_ACCESS_KEY:-fallback}",
    env: {},
    fieldClasses: ["plain", "remote"],
    filled: "fallback",
  },
  {
    title: "D-PO1-05: markers of other tools stay as written",
    text: "!run $env:HOST {env:HOST} $HOST $1",
    env: FILL_ENV,
    fieldClasses: ["plain", "remote"],
    filled: "!run $env:HOST {env:HOST} $HOST $1",
  },
  {
    title: "D-PO1-05: a name that every object inherits reads as unset",
    text: "${constructor}",
    env: FILL_ENV,
    fieldClasses: ["plain"],
    filled: "${constructor}",
  },
];

describe("fillOptionValue", () => {
  for (const { title, text, env, fieldClasses, filled } of FILL_ROWS) {
    test(title, () => {
      // arrange
      const expectedText = filled;

      // act
      const filledText = fillOptionValue(text, env, fieldClasses);

      // assert
      assert.strictEqual(filledText, expectedText);
    });
  }
});
