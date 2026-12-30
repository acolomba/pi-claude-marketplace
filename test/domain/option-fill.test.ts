import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { InvocationTooLargeError } from "../../extensions/pi-claude-marketplace/domain/argument-substitution.ts";
import {
  createOptionMarks,
  fillAgentOptions,
  namesOption,
  UNMARKED,
} from "../../extensions/pi-claude-marketplace/domain/option-fill.ts";
import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  OptionInCommandError,
  RefusedPluginOptionError,
  UnreadablePluginOptionsError,
  UnsetPluginOptionError,
} from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";

import type { ContentOptions } from "../../extensions/pi-claude-marketplace/domain/option-fill.ts";
import type { SavedPluginOptions } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type {
  ResolvedOptions,
  UserConfigOption,
  UserConfigSchema,
} from "../../extensions/pi-claude-marketplace/domain/user-config.ts";

const TOKEN = "0f0f";

/** An optional text option with no default. */
const TEXT: UserConfigOption = {
  type: "string",
  title: "Text",
  description: "A text.",
  required: false,
};

/** A text within the length limit of a saved value and past the bytes a variable holds. */
const LONG_TEXT = "\u20AC".repeat(60_000);

function saved(values: Readonly<Record<string, unknown>>): SavedPluginOptions {
  return { kind: "values", values: new Map(Object.entries(values)) };
}

function content(options: ResolvedOptions): ContentOptions {
  return { plugin: "demo@catalog", options };
}

/** The content options of a plugin that declares `schema`, with `values` saved. */
function optionsWith(
  schema: UserConfigSchema,
  values: Readonly<Record<string, unknown>> = {},
): ContentOptions {
  return content(resolveOptions(schema, saved(values)));
}

const SECRET_PLACEHOLDER = "[sensitive option 'note' not available in skill content]";

/** What the user saved for `note` in each of the two files. */
const NOTE_SECRET: SavedPluginOptions = {
  ...saved({ note: "plain-value-3" }),
  secrets: { kind: "values", values: new Map([["note", "dummy-value-7"]]) },
};

for (const { title, schema, text } of [
  { title: "a declared option", schema: { note: TEXT }, text: SECRET_PLACEHOLDER },
  { title: "a key that the plugin does not declare", schema: {}, text: SECRET_PLACEHOLDER },
  { title: "a plugin with no options", schema: undefined, text: "${user_config.note}" },
] satisfies {
  readonly title: string;
  readonly schema: UserConfigSchema | undefined;
  readonly text: string;
}[]) {
  test(`D-PO4-02: shows no text of the secrets file in a skill or an agent, for ${title}`, () => {
    // arrange
    const options = resolveOptions(schema, NOTE_SECRET);
    const marks = createOptionMarks(content(options), TOKEN);

    // act
    const skillText = marks.fill(marks.mark("${user_config.note}"));
    const agentText = fillAgentOptions("${user_config.note}", options);

    // assert
    assert.deepStrictEqual({ skillText, agentText }, { skillText: text, agentText: text });
  });
}

describe("createOptionMarks", () => {
  for (const { title, value } of [
    { title: "a plain text", value: "blue sky" },
    { title: "the text of a replacement pattern", value: "$& $1 $$ $` $'" },
    { title: "the characters U+FFFE and U+FFFF", value: "a\uFFFEb\uFFFFc" },
    { title: "another option reference", value: "${user_config.other}" },
    { title: "an argument and a context command", value: "$ARGUMENTS !`touch x`" },
    { title: "the text of a mark", value: `<${TOKEN}:0> <${TOKEN}:1>` },
    { title: "nothing", value: "" },
  ]) {
    test(`D-PO2-02: fills a saved value that holds ${title} letter for letter`, () => {
      // arrange
      const marks = createOptionMarks(
        optionsWith({ note: TEXT, other: TEXT }, { note: value, other: "second" }),
        TOKEN,
      );

      // act
      const filled = marks.fill(marks.mark("[${user_config.note}] ${user_config.other}."));

      // assert
      assert.strictEqual(filled, `[${value}] second.`);
    });
  }

  test("D-PO2-02: holds one mark for each key in every text of a start", () => {
    // arrange
    const marks = createOptionMarks(
      optionsWith({ note: TEXT, other: TEXT }, { note: "a", other: "b" }),
      TOKEN,
    );

    // act
    const first = marks.mark("${user_config.other}${user_config.note}${user_config.other}");
    const second = marks.mark("${user_config.note}");

    // assert
    assert.deepStrictEqual(
      [first, second, marks.fill(first), marks.fill(second)],
      [`<${TOKEN}:0><${TOKEN}:1><${TOKEN}:0>`, `<${TOKEN}:1>`, "bab", "a"],
    );
  });

  for (const { title, options, text, filled } of [
    {
      title: "keeps a reference whose key differs only in letter case",
      options: optionsWith({ note: TEXT }, { note: "a" }),
      text: "${user_config.Note} ${user_config.note}",
      filled: "${user_config.Note} a",
    },
    {
      title: "fills a saved key that the plugin does not declare",
      options: optionsWith({ note: TEXT }, { extra: "b" }),
      text: "${user_config.extra}",
      filled: "b",
    },
    {
      title: "fills a declared default",
      options: optionsWith({ note: { ...TEXT, default: "fast" } }),
      text: "${user_config.note}",
      filled: "fast",
    },
    {
      title: "fills a saved empty text over a default",
      options: optionsWith({ note: { ...TEXT, default: "fast" } }, { note: "" }),
      text: "[${user_config.note}]",
      filled: "[]",
    },
    {
      title: "keeps a reference to an option that is not required and has no value",
      options: optionsWith({ note: TEXT }),
      text: "${user_config.note}",
      filled: "${user_config.note}",
    },
    {
      title: "keeps every reference of a plugin with no options",
      options: content(resolveOptions(undefined, saved({ note: "a" }))),
      text: "${user_config.note}",
      filled: "${user_config.note}",
    },
    {
      title: "shows the placeholder of a sensitive option with a default",
      options: optionsWith({ token: { ...TEXT, sensitive: true, default: "dummy-secret" } }),
      text: "${user_config.token}",
      filled: "[sensitive option 'token' not available in skill content]",
    },
    {
      title: "shows the placeholder of a sensitive option while the saved values cannot be read",
      options: content(
        resolveOptions(
          { token: { ...TEXT, sensitive: true } },
          { kind: "unreadable", reason: "claude-plugins.json cannot be read" },
        ),
      ),
      text: "${user_config.token}",
      filled: "[sensitive option 'token' not available in skill content]",
    },
  ]) {
    test(`D-PO2-01: ${title}`, () => {
      // arrange
      const marks = createOptionMarks(options, TOKEN);

      // act
      const shown = marks.fill(marks.mark(text));

      // assert
      assert.strictEqual(shown, filled);
    });
  }

  for (const { title, options, message } of [
    {
      title: "a saved value that does not fit",
      options: optionsWith({ note: { ...TEXT, type: "number", min: 1, max: 5 } }, { note: 9 }),
      message:
        'Plugin option "note" has no usable value. note: It takes a number between 1 and 5. ' +
        "Run /claude:plugin configure demo@catalog KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      title: "a default that no environment variable can hold",
      options: optionsWith({ note: { ...TEXT, default: "x".repeat(131_072) } }),
      message:
        'Plugin option "note" has no usable value. note is too long for an environment variable (over 128 KB). ' +
        "Run /claude:plugin configure demo@catalog KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      title: "saved values that cannot be read",
      options: content(
        resolveOptions(
          { note: { ...TEXT, default: "fast" } },
          { kind: "unreadable", reason: "claude-plugins.json cannot be read" },
        ),
      ),
      message:
        'Plugin option "note" has no usable value. claude-plugins.json cannot be read. ' +
        "Correct the user's claude-plugins.json, and then run /reload.",
    },
    {
      title: "a saved value that does not fit while the secrets file cannot be read",
      options: content(
        resolveOptions(
          { note: { ...TEXT, type: "number", min: 1, max: 5 } },
          {
            kind: "values",
            values: new Map([["note", 9]]),
            secrets: { kind: "unreadable", reason: "claude-plugins.secrets.json cannot be read" },
          },
        ),
      ),
      message:
        'Plugin option "note" has no usable value. note: It takes a number between 1 and 5. ' +
        "Correct the user's claude-plugins.secrets.json first, because its values cannot be read. " +
        "Run /claude:plugin configure demo@catalog KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      title: "values of claude-plugins.json while neither file can be read",
      options: content(
        resolveOptions(
          { token: { ...TEXT, sensitive: true }, note: TEXT },
          {
            kind: "unreadable",
            reason: "claude-plugins.json cannot be read",
            secrets: { kind: "unreadable", reason: "claude-plugins.secrets.json cannot be read" },
          },
        ),
      ),
      message:
        'Plugin option "note" has no usable value. claude-plugins.json cannot be read. ' +
        "Correct the user's claude-plugins.json, and then run /reload.",
    },
    {
      title: "an undeclared saved text that no environment variable can hold",
      options: optionsWith({ mode: TEXT }, { note: LONG_TEXT }),
      message:
        'Plugin option "note" has no usable value. note is too long for an environment variable (over 128 KB). ' +
        "/claude:plugin configure cannot save note, because the plugin does not declare it. " +
        'Change or remove the value by hand in the entry of demo@catalog in "pluginConfigs" in ' +
        "the user's claude-plugins.json, and then run /reload.",
    },
  ]) {
    test(`D-PO2-07: refuses a text that names ${title}`, () => {
      // arrange
      const marks = createOptionMarks(options, TOKEN);

      // act & assert
      assert.throws(
        () => marks.mark("Note: ${user_config.note}"),
        (error: unknown) => {
          assert.ok(error instanceof RefusedPluginOptionError);
          assert.deepStrictEqual([error.key, error.message], ["note", message]);
          return true;
        },
      );
    });
  }

  test("D-PO2-07: refuses a text that names an option of a record that does not parse", () => {
    // arrange
    const marks = createOptionMarks(content({ ...resolveOptions({}), unreadable: true }), TOKEN);

    // act & assert
    assert.throws(
      () => marks.mark("Note: ${user_config.note}"),
      (error: unknown) => {
        assert.ok(error instanceof UnreadablePluginOptionsError);
        assert.deepStrictEqual([error.plugin, error.key], ["demo@catalog", "note"]);
        return true;
      },
    );
  });

  test("D-PO3-04: refuses a text that names a required option that is not set, and says how to set it", () => {
    // arrange
    const marks = createOptionMarks(optionsWith({ note: { ...TEXT, required: true } }), TOKEN);

    // act & assert
    assert.throws(
      () => marks.mark("Note: ${user_config.note}"),
      (error: unknown) => {
        assert.ok(error instanceof UnsetPluginOptionError);
        assert.deepStrictEqual(
          [error.key, error.message],
          [
            "note",
            `Plugin option "note" isn't set. Run /claude:plugin configure demo@catalog KEY=VALUE ` +
              "to save a new value, and then run /reload.",
          ],
        );
        return true;
      },
    );
  });

  for (const { title, schema, values, text, filled } of [
    {
      title: "shows the placeholder of a sensitive option that is required and not set",
      schema: { token: { ...TEXT, sensitive: true, required: true } },
      values: {},
      text: "${user_config.token}",
      filled: "[sensitive option 'token' not available in skill content]",
    },
    {
      title: "fills the saved empty text of a required option",
      schema: { note: { ...TEXT, required: true } },
      values: { note: "" },
      text: "[${user_config.note}]",
      filled: "[]",
    },
    {
      title: "refuses nothing for a required option that is not set and that a text does not name",
      schema: { note: { ...TEXT, required: true }, other: TEXT },
      values: { other: "b" },
      text: "${user_config.other} ${user_config.Note}",
      filled: "b ${user_config.Note}",
    },
  ] satisfies readonly {
    title: string;
    schema: UserConfigSchema;
    values: Readonly<Record<string, unknown>>;
    text: string;
    filled: string;
  }[]) {
    test(`D-PO3-04: ${title}`, () => {
      // arrange
      const marks = createOptionMarks(optionsWith(schema, values), TOKEN);

      // act
      const shown = marks.fill(marks.mark(text));

      // assert
      assert.strictEqual(shown, filled);
    });
  }

  test("D-PO2-07: a refused option that a text does not name refuses nothing", () => {
    // arrange
    const marks = createOptionMarks(
      optionsWith(
        { count: { ...TEXT, type: "number", max: 5 }, note: TEXT },
        { count: 9, note: "a", extra: LONG_TEXT },
      ),
      TOKEN,
    );

    // act
    const filled = marks.fill(marks.mark("Note: ${user_config.note}"));

    // assert
    assert.strictEqual(filled, "Note: a");
  });

  test("D-PO2-03: gives a command the value as it is", () => {
    // arrange
    const value = "~ one 'two' \"x\"; echo $HOME & | > *";
    const marks = createOptionMarks(optionsWith({ words: TEXT }, { words: value }), TOKEN);

    // act
    const command = marks.command(marks.mark("run ${user_config.words}"));

    // assert
    assert.strictEqual(command, `run ${value}`);
  });

  test("D-PO2-03: gives a marked text back with the references that its author wrote", () => {
    // arrange
    const marks = createOptionMarks(
      optionsWith({ note: TEXT, other: TEXT }, { note: "a", other: "b" }),
      TOKEN,
    );
    const text = "!`run ${user_config.other} ${user_config.note}` ${user_config.other}";

    // act
    const authored = marks.authored(marks.mark(text));

    // assert
    assert.strictEqual(authored, text);
  });

  for (const { title, value } of [
    { title: "$(", value: "a $(b)" },
    { title: "a backtick", value: "a `b`" },
    { title: "a line feed", value: "a\nb" },
    { title: "a carriage return", value: "a\rb" },
  ]) {
    test(`D-PO2-03: refuses a command whose option value holds ${title}`, () => {
      // arrange
      const marks = createOptionMarks(optionsWith({ words: { ...TEXT, default: value } }), TOKEN);
      const marked = marks.mark("run ${user_config.words}");

      // act & assert
      assert.throws(
        () => marks.command(marked),
        (error: unknown) => {
          assert.ok(error instanceof OptionInCommandError);
          assert.strictEqual(error.key, "words");
          return true;
        },
      );
    });
  }

  test("T-02-07: refuses a text whose filled size passes the limit of an invocation", () => {
    // arrange
    const marks = createOptionMarks(
      optionsWith({ note: TEXT }, { note: "x".repeat(40_000) }),
      TOKEN,
    );
    const fits = marks.mark("${user_config.note}".repeat(100));

    // act & assert
    assert.strictEqual(marks.fill(fits).length, 4_000_000);
    assert.throws(
      () => marks.fill(`${fits}.`),
      (error: unknown) => {
        assert.ok(error instanceof InvocationTooLargeError);
        assert.strictEqual(error.size, 4_000_001);
        return true;
      },
    );
  });
});

describe("fillAgentOptions", () => {
  for (const { title, value } of [
    { title: "a plain text", value: "blue sky" },
    { title: "the text of a replacement pattern", value: "$& $1 $$ $` $'" },
    { title: "another option reference", value: "${user_config.other}" },
    { title: "nothing", value: "" },
  ]) {
    test(`D-PO2-02: writes a saved value that holds ${title} letter for letter`, () => {
      // arrange
      const { options } = optionsWith({ note: TEXT, other: TEXT }, { note: value, other: "last" });

      // act
      const text = fillAgentOptions("[${user_config.note}${user_config.other}]", options);

      // assert
      assert.strictEqual(text, `[${value}last]`);
    });
  }

  for (const { title, options } of [
    { title: "has no value", options: resolveOptions({ note: TEXT }) },
    {
      title: "is required and not set",
      options: resolveOptions({ note: { ...TEXT, required: true } }),
    },
    {
      title: "has a saved value that does not fit",
      options: resolveOptions({ note: { ...TEXT, type: "number" } }, saved({ note: "many" })),
    },
    {
      title: "belongs to a plugin whose saved values cannot be read",
      options: resolveOptions(
        { note: { ...TEXT, default: "fast" } },
        { kind: "unreadable", reason: "not JSON" },
      ),
    },
    {
      title: "belongs to a plugin that declares no options",
      options: resolveOptions(undefined, saved({ note: "a" })),
    },
    {
      title: "belongs to a record that does not parse",
      options: { ...resolveOptions({}), unreadable: true },
    },
  ] satisfies { readonly title: string; readonly options: ResolvedOptions }[]) {
    test(`D-PO2-07: keeps the reference of an option that ${title}`, () => {
      // act
      const text = fillAgentOptions("[${user_config.note}]", options);

      // assert
      assert.strictEqual(text, "[${user_config.note}]");
    });
  }

  test("D-PO2-01: writes the fixed text for a sensitive option, saved or refused", () => {
    // arrange
    const { options } = optionsWith(
      {
        token: { ...TEXT, sensitive: true },
        code: { ...TEXT, type: "number", sensitive: true },
      },
      { token: "abc123", code: "many" },
    );

    // act
    const text = fillAgentOptions("${user_config.token} ${user_config.code}", options);

    // assert
    assert.strictEqual(
      text,
      "[sensitive option 'token' not available in skill content] [sensitive option 'code' not available in skill content]",
    );
  });
});

test("UNMARKED gives each text back", () => {
  // arrange
  const text = "run <0f0f:0>";

  // act
  const texts = [UNMARKED.mark, UNMARKED.command, UNMARKED.authored, UNMARKED.fill].map((step) =>
    step(text),
  );

  // assert
  assert.deepStrictEqual(texts, [text, text, text, text]);
});

describe("namesOption", () => {
  for (const { text, names } of [
    { text: "Note: ${user_config.note}", names: true },
    { text: "Note: ${user_config.}", names: false },
    { text: "Note: $user_config.note", names: false },
    { text: "", names: false },
  ]) {
    test(`tells that ${JSON.stringify(text)} ${names ? "names" : "does not name"} an option`, () => {
      // act
      const found = namesOption(text);

      // assert
      assert.strictEqual(found, names);
    });
  }
});
