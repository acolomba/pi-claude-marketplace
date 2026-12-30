import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  decodeSecretField,
  encodeSecretField,
  secretFieldText,
  type SecretField,
  type SecretFieldPart,
} from "../../extensions/pi-claude-marketplace/domain/secret-field.ts";
import { ADAPTER_SPLIT_TOKEN } from "../../extensions/pi-claude-marketplace/shared/session-env.ts";

const PLUGIN = "demo@/marketplaces/fixtures";

const OPTION_VARIABLE = "PI_CLAUDE_MARKETPLACE_OPTION_0123456789abcdef";

function fieldWith(...parts: readonly SecretFieldPart[]): SecretField {
  return {
    plugin: PLUGIN,
    secretsFile: "/home/user/claude-plugins.secrets.json",
    configFile: "/home/user/claude-plugins.json",
    fieldClass: "plain",
    parts,
  };
}

const TOKEN: SecretFieldPart = { kind: "secret", key: "token" };

/** The text of a secrets file with these secrets of the plugin. */
function secretsText(options: Readonly<Record<string, unknown>>): string {
  return JSON.stringify({ pluginSecrets: { [PLUGIN]: { options } } });
}

function argumentOf(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

describe("encodeSecretField and decodeSecretField", () => {
  test("D-PO5-02: every text comes back equal, and the argument holds no character that a shell reads", () => {
    // arrange
    const field: SecretField = {
      ...fieldWith(
        { kind: "text", text: 'it\'s "x" $(id) `id` %PATH%\r\n漢é' },
        { kind: "variable", name: "HOST" },
        { kind: "variable", name: "HOST", fallback: "; rm -rf ." },
        { kind: "option", name: OPTION_VARIABLE },
        { kind: "secret", key: "tökén' $(id)" },
      ),
      plugin: "demo@/it's/$(id)",
      fieldClass: "remote",
    };

    // act
    const argument = encodeSecretField(field);

    // assert
    assert.match(argument, /^[A-Za-z0-9_-]+$/);
    assert.deepStrictEqual(decodeSecretField(argument), field);
  });

  const { fieldClass, ...withoutClass } = fieldWith(TOKEN);
  for (const { label, argument } of [
    { label: "an empty text", argument: "" },
    { label: "a text that is no base64url", argument: `${encodeSecretField(fieldWith(TOKEN))}=` },
    { label: "a text that holds no JSON", argument: Buffer.from("{").toString("base64url") },
    { label: "a list", argument: argumentOf([fieldWith(TOKEN)]) },
    { label: "an object without a member", argument: argumentOf(withoutClass) },
    {
      label: "an object with a member too many",
      argument: argumentOf({ ...fieldWith(TOKEN), more: "x" }),
    },
    {
      label: "a member that every object inherits in place of its own",
      argument: argumentOf({ ...withoutClass, constructor: fieldClass }),
    },
    { label: "a plugin that is no text", argument: argumentOf({ ...fieldWith(TOKEN), plugin: 1 }) },
    {
      label: "a secrets file that is no text",
      argument: argumentOf({ ...fieldWith(TOKEN), secretsFile: null }),
    },
    {
      label: "a config file that is no text",
      argument: argumentOf({ ...fieldWith(TOKEN), configFile: [] }),
    },
    {
      label: "an unknown class of field",
      argument: argumentOf({ ...fieldWith(TOKEN), fieldClass: "other" }),
    },
    {
      label: "parts that are no list",
      argument: argumentOf({ ...fieldWith(TOKEN), parts: TOKEN }),
    },
    ...[
      { label: "a part that is no object", part: "token" },
      { label: "a part with no kind", part: { key: "token" } },
      { label: "a part of an unknown kind", part: { kind: "file", key: "token" } },
      {
        label: "a part whose kind every object inherits",
        part: { kind: "constructor", key: "token" },
      },
      { label: "a part without its member", part: { kind: "secret" } },
      { label: "a part with the member of another kind", part: { kind: "secret", name: "token" } },
      { label: "a part with a member that is no text", part: { kind: "text", text: 1 } },
      {
        label: "a default beside a part that is no variable",
        part: { kind: "option", name: "A", fallback: "b" },
      },
      { label: "a variable with only a default", part: { kind: "variable", fallback: "b" } },
    ].map(({ label, part }) => ({
      label,
      argument: argumentOf({ ...fieldWith(), parts: [part] }),
    })),
  ]) {
    test(`D-PO5-02: gives nothing for ${label}`, () => {
      // act
      const field = decodeSecretField(argument);

      // assert
      assert.strictEqual(field, undefined);
    });
  }
});

describe("secretFieldText", () => {
  for (const { label, parts, env = {}, options = { token: "core-7" }, text } of [
    { label: "a secret alone", parts: [TOKEN], text: "core-7" },
    {
      label: "a text before and behind a secret",
      parts: [{ kind: "text", text: "Bearer !" }, TOKEN, { kind: "text", text: " x" }],
      text: "Bearer !core-7 x",
    },
    {
      label: "a set variable",
      parts: [{ kind: "variable", name: "HOST", fallback: "none" }, TOKEN],
      env: { HOST: "north-" },
      text: "north-core-7",
    },
    {
      label: "nothing for an unset variable",
      parts: [{ kind: "variable", name: "HOST" }, TOKEN],
      text: "core-7",
    },
    {
      label: "the default of an unset variable",
      parts: [{ kind: "variable", name: "HOST", fallback: "none-" }, TOKEN],
      text: "none-core-7",
    },
    {
      label: "nothing for an empty variable that has a default",
      parts: [{ kind: "variable", name: "HOST", fallback: "none-" }, TOKEN],
      env: { HOST: "" },
      text: "core-7",
    },
    {
      label: "the value of an option without its split tokens, read once",
      parts: [{ kind: "option", name: OPTION_VARIABLE }, TOKEN],
      env: {
        [OPTION_VARIABLE]: `$${ADAPTER_SPLIT_TOKEN}{HOST}{env:${ADAPTER_SPLIT_TOKEN}HOST}${ADAPTER_SPLIT_TOKEN}`,
        HOST: "north",
      },
      text: "${HOST}{env:HOST}core-7",
    },
    {
      label: "nothing for an option with no variable",
      parts: [{ kind: "option", name: OPTION_VARIABLE }, TOKEN],
      text: "core-7",
    },
    {
      label: "a variable inside the secret, and no variable inside that one",
      parts: [TOKEN],
      env: { HOST: "${OTHER}", OTHER: "x" },
      options: { token: "${HOST}-7" },
      text: "${OTHER}-7",
    },
    {
      label: "an unset variable inside the secret as written",
      parts: [TOKEN],
      options: { token: "${HOST}-7" },
      text: "${HOST}-7",
    },
    {
      label: "two secrets",
      parts: [TOKEN, { kind: "secret", key: "pin" }],
      options: { token: "core-7", pin: "1234" },
      text: "core-71234",
    },
  ] satisfies readonly {
    readonly label: string;
    readonly parts: readonly SecretFieldPart[];
    readonly env?: Readonly<Record<string, string>>;
    readonly options?: Readonly<Record<string, string>>;
    readonly text: string;
  }[]) {
    test(`D-PO5-02: gives ${label}`, () => {
      // arrange
      const stores = { secrets: secretsText(options), config: undefined };

      // act
      const found = secretFieldText(fieldWith(...parts), stores, env);

      // assert
      assert.strictEqual(found, text);
    });
  }

  for (const { fieldClass, text } of [
    { fieldClass: "plain", text: "of-the-machine" },
    { fieldClass: "remote", text: undefined },
  ] as const) {
    test(`D-PO1-05 / AVAR-05: fills a variable inside the secret by the rule of a ${fieldClass} field`, () => {
      // arrange
      const stores = {
        secrets: secretsText({ token: "${AWS_SECRET_ACCESS_KEY}" }),
        config: undefined,
      };
      const env = { AWS_SECRET_ACCESS_KEY: "of-the-machine" };

      // act
      const found = secretFieldText({ ...fieldWith(TOKEN), fieldClass }, stores, env);

      // assert
      assert.strictEqual(found, text);
    });
  }

  for (const { label, parts, options } of [
    {
      label: "a secret that is not saved",
      parts: [{ kind: "text", text: "x" }, TOKEN],
      options: {},
    },
    {
      label: "a blank secret",
      parts: [{ kind: "text", text: "x" }, TOKEN],
      options: { token: " " },
    },
    { label: "a text that is blank as a whole", parts: [{ kind: "text", text: " " }], options: {} },
  ] satisfies readonly {
    readonly label: string;
    readonly parts: readonly SecretFieldPart[];
    readonly options: Readonly<Record<string, string>>;
  }[]) {
    test(`D-PO5-02: gives nothing for ${label}`, () => {
      // arrange
      const stores = { secrets: secretsText(options), config: undefined };

      // act
      const found = secretFieldText(fieldWith(...parts), stores, {});

      // assert
      assert.strictEqual(found, undefined);
    });
  }
});
