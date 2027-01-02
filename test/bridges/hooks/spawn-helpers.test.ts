import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import {
  planSpawn,
  serializeWithTruncation,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { NODE_PROMPT_SHELL_HOST } from "../../../extensions/pi-claude-marketplace/platform/prompt-shell.ts";
import {
  RefusedPluginOptionError,
  ShellFormOptionReferenceError,
  SkillHookDataReferenceError,
  UnreadablePluginOptionsError,
  UnsetPluginOptionError,
} from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";

import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { SavedPluginOptions } from "../../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { UserConfigSchema } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { ClaudePluginVars } from "../../../extensions/pi-claude-marketplace/shared/vars.ts";

const PATH_VARS = {
  pluginRoot: "/p",
  pluginData: "/d",
  projectDir: "/w",
} satisfies ClaudePluginVars;

const SKILL_ORIGIN = {
  kind: "skill",
  skill: "demo-guard",
  start: 1,
  group: 0,
  handler: 0,
} as const;

function execEntry(command: string, args: readonly unknown[]): RoutingEntry {
  return {
    scope: "project",
    marketplace: "catalog",
    pluginId: "exec-substitution",
    resolvedSource: asAbsolutePluginRoot("/p"),
    claudeEvent: "UserPromptSubmit",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command, args: [...args] },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  };
}

const OPTION_SCHEMA = {
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  level: { type: "number", title: "Level", description: "The level.", default: 3 },
  echo: {
    type: "string",
    title: "Echo",
    description: "A value that names another option.",
    default: "${user_config.mode}",
  },
} satisfies UserConfigSchema;

function optionEntry(command: string, args: readonly unknown[]): RoutingEntry {
  return { ...execEntry(command, args), options: resolveOptions(OPTION_SCHEMA) };
}

const REFUSED_VALUE = "marked-saved-value";

const REFUSAL_SCHEMA = {
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  count: { type: "number", title: "Count", description: "The count.", min: 1, max: 5, default: 2 },
  level: { type: "number", title: "Level", description: "The level.", min: 1, max: 5, default: 3 },
} satisfies UserConfigSchema;

const COUNT_REASON = "count: It takes a number between 1 and 5.";

function savedValues(values: Readonly<Record<string, unknown>>): SavedPluginOptions {
  return { kind: "values", values: new Map(Object.entries(values)) };
}

/** An exec-form hook of a plugin whose saved `count` and `level` do not fit. */
function refusedExecEntry(command: string, args: readonly unknown[]): RoutingEntry {
  return {
    ...execEntry(command, args),
    options: resolveOptions(
      REFUSAL_SCHEMA,
      savedValues({ level: REFUSED_VALUE, count: REFUSED_VALUE }),
    ),
  };
}

/** `ab` has a usable value and `AB` has none, and both give one variable name. */
function sharedVariable(): RoutingEntry["options"] {
  return resolveOptions(
    {
      ab: { type: "string", title: "Lower", description: "The lower.", default: "low" },
      AB: { type: "number", title: "Upper", description: "The upper.", default: 1 },
    },
    savedValues({ AB: REFUSED_VALUE }),
  );
}

/** `MODE` is declared and good, and the undeclared `mode` and `extra` are too long. */
function longUndeclaredMode(): RoutingEntry["options"] {
  const long = "漢".repeat(50_000);
  return resolveOptions(
    { MODE: { type: "string", title: "Mode", description: "The mode." } },
    savedValues({ MODE: "good", mode: long, extra: long }),
  );
}

const UNSET_SCHEMA = {
  token: { type: "string", title: "Token", description: "The token.", required: true },
  note: { type: "string", title: "Note", description: "The note." },
  count: { type: "number", title: "Count", description: "The count.", min: 1, max: 5 },
} satisfies UserConfigSchema;

/** The options of `UNSET_SCHEMA` with `saved`, where `token` and `note` have no other value. */
function unsetToken(saved: Readonly<Record<string, unknown>> = {}): RoutingEntry["options"] {
  return resolveOptions(UNSET_SCHEMA, savedValues(saved));
}

const UNSET_TOKEN_MESSAGE =
  `Plugin option "token" isn't set. Run /claude:plugin configure exec-substitution@catalog ` +
  "KEY=VALUE to save a new value, and then run /reload.";

function shellForm(entry: RoutingEntry, command: string): RoutingEntry {
  return { ...entry, handlerDecl: { type: "command", command } };
}

function isCountRefusal(error: unknown): boolean {
  assert.ok(error instanceof RefusedPluginOptionError);
  assert.deepStrictEqual(
    { key: error.key, reason: error.reason, message: error.message },
    {
      key: "count",
      reason: COUNT_REASON,
      message: `Plugin option "count" has no usable value. ${COUNT_REASON}`,
    },
  );
  return true;
}

function isUnreadable(key: string): (error: unknown) => boolean {
  return (error) => {
    assert.ok(error instanceof UnreadablePluginOptionsError);
    assert.deepStrictEqual(
      { plugin: error.plugin, key: error.key },
      { plugin: "exec-substitution@catalog", key },
    );
    return true;
  };
}

/** Texts that name the option `count` by its variable. */
const COUNT_VARIABLE_TEXTS = [
  { name: "the variable name alone", text: "CLAUDE_PLUGIN_OPTION_COUNT" },
  { name: "the variable after a dollar sign", text: "run $CLAUDE_PLUGIN_OPTION_COUNT" },
  { name: "the variable inside braces", text: "run ${CLAUDE_PLUGIN_OPTION_COUNT:-1}" },
  { name: "the variable between percent signs", text: "run %CLAUDE_PLUGIN_OPTION_COUNT%" },
] as const;

/** Texts that hold the variable of `count` only as a part of another name. */
const OTHER_VARIABLE_TEXTS = [
  { name: "a longer name with a digit", text: "run $CLAUDE_PLUGIN_OPTION_COUNT_2" },
  { name: "a longer name with a letter", text: "run $CLAUDE_PLUGIN_OPTION_COUNTER" },
  { name: "a name that starts earlier", text: "run $MY_CLAUDE_PLUGIN_OPTION_COUNT" },
  { name: "the prefix alone", text: "env | grep CLAUDE_PLUGIN_OPTION_" },
] as const;

describe("planSpawn", () => {
  test("selects Windows PowerShell when a file hook omits the shell and Git Bash is absent", () => {
    // arrange
    const entry = {
      ...execEntry("check", []),
      claudeEvent: "FileChanged",
      handlerDecl: { type: "command", command: "check" },
    } satisfies RoutingEntry;

    // act
    const plan = planSpawn(entry, PATH_VARS, {
      ...NODE_PROMPT_SHELL_HOST,
      platform: "win32",
      env: {},
      isFile: () => false,
    });

    // assert
    assert.deepStrictEqual(plan, {
      command: String.raw`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`,
      args: [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        "check\n; if (-not $?) { if ($LASTEXITCODE -eq 2) { exit 2 } }",
      ],
      shell: false,
      powerShell: true,
      blockWithoutBash: false,
    });
  });

  test("fills Claude's three path variables into exec-form arguments and leaves other placeholders literal", () => {
    // arrange
    const entry = execEntry("/usr/bin/hook", [
      "${CLAUDE_PLUGIN_ROOT}/bin",
      "--data=${CLAUDE_PLUGIN_DATA}",
      "${CLAUDE_PROJECT_DIR}",
      "${HOME}",
      "${CLAUDE_SKILL_DIR}",
      7,
    ]);

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook",
      args: ["/p/bin", "--data=/d", "/w", "${HOME}", "${CLAUDE_SKILL_DIR}", "7"],
      shell: false,
    });
  });

  test("D-PG10-10: fills plugin options into an exec-form command and its string arguments after the path variables", () => {
    // arrange
    const entry = optionEntry("${CLAUDE_PLUGIN_ROOT}/bin/${user_config.mode}", [
      "${user_config.mode}",
      "--level=${user_config.level}",
      "${CLAUDE_PLUGIN_DATA}/${user_config.mode}",
      7,
    ]);

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/p/bin/fast",
      args: ["fast", "--level=3", "/d/fast", "7"],
      shell: false,
    });
  });

  test("D-PG10-10: fills two option references side by side and never rescans a spliced value", () => {
    // arrange
    const entry = optionEntry("/usr/bin/hook", [
      "${user_config.mode}${user_config.level}",
      "${user_config.echo}",
    ]);

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook",
      args: ["fast3", "${user_config.mode}"],
      shell: false,
    });
  });

  test("D-PG10-10: fills an option reference that a path value holds, as the option pass runs after the path variables", () => {
    // arrange
    const entry = optionEntry("/usr/bin/hook", ["${CLAUDE_PROJECT_DIR}"]);

    // act
    const spawnPlan = planSpawn(entry, { ...PATH_VARS, projectDir: "/w/${user_config.mode}" });

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook",
      args: ["/w/fast"],
      shell: false,
    });
  });

  const unsetCases: readonly {
    readonly name: string;
    readonly entry: RoutingEntry;
    readonly key: string;
  }[] = [
    {
      name: "D-PG10-21: an argument of a plugin that declares no options",
      entry: execEntry("/usr/bin/hook", ["${user_config.token}"]),
      key: "token",
    },
    {
      name: "D-PO3-04: the command, for a key the plugin does not declare",
      entry: optionEntry("/usr/bin/${user_config.missing}", []),
      key: "missing",
    },
    {
      name: "D-PO3-04: a key that is not an identifier",
      entry: optionEntry("/usr/bin/hook", ["${user_config.a-b}"]),
      key: "a-b",
    },
  ];
  for (const { name, entry, key } of unsetCases) {
    test(`${name} fails the run with the unset-option error`, () => {
      // act & assert
      assert.throws(
        () => planSpawn(entry, PATH_VARS),
        (error: unknown) => {
          assert.ok(error instanceof UnsetPluginOptionError);
          assert.strictEqual(error.key, key);
          return true;
        },
      );
    });
  }

  const tokenVariable = "run $CLAUDE_PLUGIN_OPTION_TOKEN";
  for (const { name, entry } of [
    {
      name: "an exec-form argument that references it",
      entry: execEntry("/usr/bin/hook", ["${user_config.token}"]),
    },
    {
      name: "an exec-form command that references it",
      entry: execEntry("/usr/bin/${user_config.token}", []),
    },
    {
      name: "an exec-form argument that names its variable",
      entry: execEntry("/bin/sh", ["-c", tokenVariable]),
    },
    {
      name: "a shell-form command that names its variable",
      entry: shellForm(execEntry("", []), tokenVariable),
    },
  ]) {
    test(`D-PO3-04: refuses ${name} for a required option with no value, and says how to set it`, () => {
      // arrange
      const unsetEntry = { ...entry, options: unsetToken() };

      // act & assert
      assert.throws(() => planSpawn(unsetEntry, PATH_VARS), {
        name: "UnsetPluginOptionError",
        key: "token",
        message: UNSET_TOKEN_MESSAGE,
      });
    });
  }

  for (const { name, options, text } of [
    {
      name: "the variable of an optional option with no value",
      options: unsetToken(),
      text: "run $CLAUDE_PLUGIN_OPTION_NOTE",
    },
    {
      name: "the variable of a required option with a saved empty text",
      options: unsetToken({ token: "" }),
      text: tokenVariable,
    },
    {
      name: "the variable of an unset option that another key gives a value",
      options: unsetToken({ Token: "other" }),
      text: tokenVariable,
    },
    {
      name: "a longer name than the variable of an unset option",
      options: unsetToken(),
      text: "run $CLAUDE_PLUGIN_OPTION_TOKENS",
    },
  ]) {
    test(`D-PO3-04: runs an exec-form hook that names ${name}`, () => {
      // arrange
      const entry = { ...execEntry("/bin/sh", ["-c", text]), options };

      // act
      const spawnPlan = planSpawn(entry, PATH_VARS);

      // assert
      assert.deepStrictEqual(spawnPlan, { command: "/bin/sh", args: ["-c", text], shell: false });
    });

    test(`D-PO3-04: runs a shell-form hook that names ${name}`, () => {
      // arrange
      const entry = { ...shellForm(execEntry("", []), text), options };

      // act
      const spawnPlan = planSpawn(entry, PATH_VARS);

      // assert
      assert.deepStrictEqual(spawnPlan, { command: text, args: [], shell: true });
    });
  }

  test("D-PO3-04: gives a hook the empty text that the user saved for a required option", () => {
    // arrange
    const entry = {
      ...execEntry("/usr/bin/hook", ["--token=${user_config.token}"]),
      options: unsetToken({ token: "" }),
    };

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook",
      args: ["--token="],
      shell: false,
    });
  });

  test("D-PO3-04: refuses a hook by the exact key, also when a key in other letters gives the variable a value", () => {
    // arrange
    const entry = {
      ...execEntry("/usr/bin/hook", ["${user_config.token}"]),
      options: unsetToken({ Token: "other" }),
    };

    // act & assert
    assert.throws(() => planSpawn(entry, PATH_VARS), {
      name: "UnsetPluginOptionError",
      key: "token",
      message: UNSET_TOKEN_MESSAGE,
    });
  });

  test("D-PO3-04: names a refused option before one that is not set", () => {
    // arrange
    const entry = {
      ...execEntry("/usr/bin/hook", ["${user_config.token}", "${user_config.count}"]),
      options: unsetToken({ count: REFUSED_VALUE }),
    };

    // act & assert
    assert.throws(() => planSpawn(entry, PATH_VARS), isCountRefusal);
  });

  test("D-PG10-25: an option argument of a record whose options do not parse fails the run as unreadable", () => {
    // arrange
    const entry: RoutingEntry = {
      ...execEntry("/usr/bin/hook", ["${user_config.token}"]),
      options: { ...resolveOptions({}), unreadable: true },
    };

    // act & assert
    assert.throws(
      () => planSpawn(entry, PATH_VARS),
      (error: unknown) => {
        assert.ok(error instanceof UnreadablePluginOptionsError);
        assert.deepStrictEqual(
          { plugin: error.plugin, key: error.key },
          { plugin: "exec-substitution@catalog", key: "token" },
        );
        return true;
      },
    );
  });

  test("D-PG10-25: an exec-form hook of a record whose options do not parse runs when it names no option", () => {
    // arrange
    const entry: RoutingEntry = {
      ...execEntry("/usr/bin/hook", ["${CLAUDE_PLUGIN_ROOT}/x"]),
      options: { ...resolveOptions({}), unreadable: true },
    };

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, { command: "/usr/bin/hook", args: ["/p/x"], shell: false });
  });

  for (const { name, command, args } of [
    { name: "an argument", command: "/usr/bin/hook", args: ["--count=${user_config.count}"] },
    { name: "the command", command: "/usr/bin/${user_config.count}", args: [] },
  ]) {
    test(`D-PO1-04: refuses an exec-form hook that references a refused option in ${name}, without the saved value`, () => {
      // arrange
      const entry = refusedExecEntry(command, args);

      // act & assert
      assert.throws(() => planSpawn(entry, PATH_VARS), isCountRefusal);
    });
  }

  for (const { name, text } of COUNT_VARIABLE_TEXTS) {
    test(`D-PO1-04: refuses an exec-form argument with ${name} of a refused option`, () => {
      // arrange
      const entry = refusedExecEntry("/bin/sh", ["-c", text]);

      // act & assert
      assert.throws(() => planSpawn(entry, PATH_VARS), isCountRefusal);
    });

    test(`D-PO1-04: refuses a shell-form command with ${name} of a refused option`, () => {
      // arrange
      const entry = shellForm(refusedExecEntry("", []), text);

      // act & assert
      assert.throws(() => planSpawn(entry, PATH_VARS), isCountRefusal);
    });
  }

  for (const { name, text } of OTHER_VARIABLE_TEXTS) {
    test(`D-PO1-04: runs an exec-form argument with ${name}`, () => {
      // arrange
      const entry = refusedExecEntry("/bin/sh", ["-c", text]);

      // act
      const spawnPlan = planSpawn(entry, PATH_VARS);

      // assert
      assert.deepStrictEqual(spawnPlan, { command: "/bin/sh", args: ["-c", text], shell: false });
    });

    test(`D-PO1-04: runs a shell-form command with ${name}`, () => {
      // arrange
      const entry = shellForm(refusedExecEntry("", []), text);

      // act
      const spawnPlan = planSpawn(entry, PATH_VARS);

      // assert
      assert.deepStrictEqual(spawnPlan, { command: text, args: [], shell: true });
    });
  }

  test("D-PO1-04: runs a hook that names a declared option while an undeclared key with the same variable is refused", () => {
    // arrange
    const entry = {
      ...execEntry("/bin/sh", ["${user_config.MODE}", "$CLAUDE_PLUGIN_OPTION_MODE"]),
      options: longUndeclaredMode(),
    };

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/bin/sh",
      args: ["good", "$CLAUDE_PLUGIN_OPTION_MODE"],
      shell: false,
    });
  });

  for (const { name, text, key } of [
    {
      name: "the exact key of a refused undeclared option",
      text: "${user_config.mode}",
      key: "mode",
    },
    {
      name: "the variable of a refused undeclared option",
      text: "$CLAUDE_PLUGIN_OPTION_EXTRA",
      key: "extra",
    },
  ]) {
    test(`D-PO1-04: refuses a hook that names ${name}`, () => {
      // arrange
      const entry = { ...execEntry("/bin/sh", [text]), options: longUndeclaredMode() };

      // act & assert
      assert.throws(() => planSpawn(entry, PATH_VARS), {
        name: "RefusedPluginOptionError",
        message:
          `Plugin option "${key}" has no usable value. ` +
          `${key} is too long for an environment variable (over 128 KB).`,
      });
    });
  }

  test("D-PO1-04: names the first refused option in the order of the saved keys", () => {
    // arrange
    const entry = refusedExecEntry("/usr/bin/hook", [
      "${user_config.count}",
      "${user_config.level}",
    ]);

    // act & assert
    assert.throws(
      () => planSpawn(entry, PATH_VARS),
      (error: unknown) => {
        assert.ok(error instanceof RefusedPluginOptionError);
        assert.strictEqual(error.key, "level");
        return true;
      },
    );
  });

  test("D-PO1-04: refuses an exec-form hook whose path value holds a reference to a refused option", () => {
    // arrange
    const entry = refusedExecEntry("/usr/bin/hook", ["${CLAUDE_PROJECT_DIR}"]);

    // act & assert
    assert.throws(
      () => planSpawn(entry, { ...PATH_VARS, projectDir: "/w/${user_config.count}" }),
      isCountRefusal,
    );
  });

  test("D-PO1-04: fills the usable options of a plugin that has a refused one", () => {
    // arrange
    const entry = refusedExecEntry("/usr/bin/hook", ["${user_config.mode}", 7]);

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook",
      args: ["fast", "7"],
      shell: false,
    });
  });

  test("D-PG10-10: a shell-form reference to a refused option keeps the shell-form refusal", () => {
    // arrange
    const command = "run ${user_config.count} $CLAUDE_PLUGIN_OPTION_COUNT";
    const entry = shellForm(refusedExecEntry("", []), command);

    // act & assert
    assert.throws(
      () => planSpawn(entry, PATH_VARS),
      (error: unknown) => {
        assert.ok(error instanceof ShellFormOptionReferenceError);
        assert.strictEqual(error.command, command);
        return true;
      },
    );
  });

  test("D-PO1-04: with one refused key of two that share a variable, a hook runs by the other key's reference", () => {
    // arrange
    const entry = {
      ...execEntry("/usr/bin/hook", ["${user_config.ab}"]),
      options: sharedVariable(),
    };

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, { command: "/usr/bin/hook", args: ["low"], shell: false });
  });

  test("D-PO1-04: with one refused key of two that share a variable, a hook that names the variable is refused", () => {
    // arrange
    const entry = {
      ...execEntry("/usr/bin/hook", ["$CLAUDE_PLUGIN_OPTION_AB"]),
      options: sharedVariable(),
    };

    // act & assert
    assert.throws(
      () => planSpawn(entry, PATH_VARS),
      (error: unknown) => {
        assert.ok(error instanceof RefusedPluginOptionError);
        assert.strictEqual(error.key, "AB");
        return true;
      },
    );
  });

  for (const { name, text } of COUNT_VARIABLE_TEXTS) {
    test(`D-PO1-04: refuses an exec-form argument with ${name} when the record's options do not parse`, () => {
      // arrange
      const entry: RoutingEntry = {
        ...execEntry("/bin/sh", ["-c", text]),
        options: { ...resolveOptions({}), unreadable: true },
      };

      // act & assert
      assert.throws(() => planSpawn(entry, PATH_VARS), isUnreadable("COUNT"));
    });

    test(`D-PO1-04: refuses a shell-form command with ${name} when the record's options do not parse`, () => {
      // arrange
      const entry: RoutingEntry = {
        ...shellForm(execEntry("", []), text),
        options: { ...resolveOptions({}), unreadable: true },
      };

      // act & assert
      assert.throws(() => planSpawn(entry, PATH_VARS), isUnreadable("COUNT"));
    });
  }

  for (const { name, entry } of [
    { name: "a plugin that declares no options", entry: execEntry("", []) },
    { name: "a plugin with a refused option", entry: refusedExecEntry("", []) },
    {
      name: "a record whose options do not parse",
      entry: {
        ...execEntry("", []),
        options: { ...resolveOptions({}), unreadable: true },
      } satisfies RoutingEntry,
    },
  ]) {
    test(`D-PO1-04: leaves option names as written in a skill's exec-form hook of ${name}`, () => {
      // arrange
      const skillEntry: RoutingEntry = {
        ...entry,
        origin: SKILL_ORIGIN,
        handlerDecl: {
          type: "command",
          command: "${CLAUDE_PLUGIN_ROOT}/${user_config.count}",
          args: ["${user_config.count}", "$CLAUDE_PLUGIN_OPTION_COUNT", 7],
        },
      };

      // act
      const spawnPlan = planSpawn(skillEntry, PATH_VARS);

      // assert
      assert.deepStrictEqual(spawnPlan, {
        command: "/p/${user_config.count}",
        args: ["${user_config.count}", "$CLAUDE_PLUGIN_OPTION_COUNT", "7"],
        shell: false,
      });
    });

    test(`D-PO1-04: leaves option names as written in a skill's shell-form hook of ${name}`, () => {
      // arrange
      const command = "run ${user_config.count} $CLAUDE_PLUGIN_OPTION_COUNT";
      const skillEntry: RoutingEntry = { ...shellForm(entry, command), origin: SKILL_ORIGIN };

      // act
      const spawnPlan = planSpawn(skillEntry, PATH_VARS);

      // assert
      assert.deepStrictEqual(spawnPlan, { command, args: [], shell: true });
    });
  }

  test("fills the path variables into an exec-form command with no arguments", () => {
    // arrange
    const entry = execEntry("${CLAUDE_PLUGIN_ROOT}/hooks/a.sh", []);

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, { command: "/p/hooks/a.sh", args: [], shell: false });
  });

  test("replaces each placeholder of one argument once and never rescans a spliced value", () => {
    // arrange
    const entry = execEntry("/usr/bin/hook", [
      "${CLAUDE_PLUGIN_ROOT}:${CLAUDE_PLUGIN_DATA}",
      "${CLAUDE_PLUGIN_ROOT}",
      "two words",
    ]);
    const vars = { pluginRoot: "/root/${CLAUDE_PLUGIN_DATA}", pluginData: "/d" };

    // act
    const spawnPlan = planSpawn(entry, vars);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook",
      args: ["/root/${CLAUDE_PLUGIN_DATA}:/d", "/root/${CLAUDE_PLUGIN_DATA}", "two words"],
      shell: false,
    });
  });

  test("leaves a shell-form command's placeholder text to the shell", () => {
    // arrange
    const entry = {
      ...execEntry("echo ${CLAUDE_PLUGIN_ROOT} '${CLAUDE_PLUGIN_DATA}'", []),
      handlerDecl: {
        type: "command",
        command: "echo ${CLAUDE_PLUGIN_ROOT} '${CLAUDE_PLUGIN_DATA}'",
      },
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "echo ${CLAUDE_PLUGIN_ROOT} '${CLAUDE_PLUGIN_DATA}'",
      args: [],
      shell: true,
    });
  });

  for (const { name, options, command } of [
    { name: "an option with a value", options: OPTION_SCHEMA, command: "run ${user_config.mode}" },
    { name: "an undeclared key", options: OPTION_SCHEMA, command: "run '${user_config.nope}'" },
    { name: "a plugin with no options", options: undefined, command: "run ${user_config.mode}" },
  ]) {
    test(`D-PG10-10: refuses a shell-form command that names ${name}`, () => {
      // arrange
      const entry = {
        ...execEntry(command, []),
        handlerDecl: { type: "command", command },
        options: resolveOptions(options),
      } satisfies RoutingEntry;

      // act & assert
      assert.throws(
        () => planSpawn(entry, PATH_VARS),
        (error: unknown) => {
          assert.ok(error instanceof ShellFormOptionReferenceError);
          assert.deepStrictEqual(
            { plugin: error.plugin, command: error.command },
            { plugin: "exec-substitution@catalog", command },
          );
          return true;
        },
      );
    });
  }

  test("D-PG10-10: runs a shell-form command that reads the option variable from its environment", () => {
    // arrange
    const entry = {
      ...optionEntry("echo $CLAUDE_PLUGIN_OPTION_MODE", []),
      handlerDecl: { type: "command", command: "echo $CLAUDE_PLUGIN_OPTION_MODE" },
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "echo $CLAUDE_PLUGIN_OPTION_MODE",
      args: [],
      shell: true,
    });
  });

  test("uses exec form and stringifies mixed primitive arguments when args are present", () => {
    // arrange
    const entry = {
      scope: "user",
      marketplace: "catalog",
      pluginId: "mixed-arguments",
      resolvedSource: asAbsolutePluginRoot("/plugins/mixed-arguments"),
      claudeEvent: "PreToolUse",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: {
        type: "command",
        command: "/usr/bin/hook-runner",
        args: ["literal", 17, true, null],
        shell: "/bin/zsh",
      },
      declarationIndex: 4,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/usr/bin/hook-runner",
      args: ["literal", "17", "true", "null"],
      shell: false,
    });
  });

  test("uses exec form when args are an empty array", () => {
    // arrange
    const entry = {
      scope: "project",
      marketplace: "catalog",
      pluginId: "empty-arguments",
      resolvedSource: asAbsolutePluginRoot("/plugins/empty-arguments"),
      claudeEvent: "SessionStart",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: {
        type: "command",
        command: "hook-without-arguments",
        args: [],
      },
      declarationIndex: 0,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "hook-without-arguments",
      args: [],
      shell: false,
    });
  });

  test("uses the default shell form when args are absent", () => {
    // arrange
    const entry = {
      scope: "user",
      marketplace: "catalog",
      pluginId: "default-shell",
      resolvedSource: asAbsolutePluginRoot("/plugins/default-shell"),
      claudeEvent: "UserPromptSubmit",
      matcher: { kind: "match-all" },
      rawMatcher: "prompt",
      handlerDecl: {
        type: "command",
        command: "printf '%s' \"$PROMPT\"",
      },
      declarationIndex: 2,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "printf '%s' \"$PROMPT\"",
      args: [],
      shell: true,
    });
  });

  test("preserves an explicit shell when args are absent", () => {
    // arrange
    const entry = {
      scope: "project",
      marketplace: "catalog",
      pluginId: "explicit-shell",
      resolvedSource: asAbsolutePluginRoot("/plugins/explicit-shell"),
      claudeEvent: "PostCompact",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: {
        type: "command",
        command: "source hook-profile && run-hook",
        shell: "/bin/bash",
      },
      declarationIndex: 7,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "source hook-profile && run-hook",
      args: [],
      shell: "/bin/bash",
    });
  });

  test("uses an empty shell-form command when the command is absent", () => {
    // arrange
    const entry = {
      scope: "user",
      marketplace: "catalog",
      pluginId: "missing-command",
      resolvedSource: asAbsolutePluginRoot("/plugins/missing-command"),
      claudeEvent: "SessionEnd",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: {
        type: "prompt",
      },
      declarationIndex: 1,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "",
      args: [],
      shell: true,
    });
  });

  test("preserves an explicitly empty command in exec form", () => {
    // arrange
    const entry = {
      scope: "project",
      marketplace: "catalog",
      pluginId: "empty-command",
      resolvedSource: asAbsolutePluginRoot("/plugins/empty-command"),
      claudeEvent: "PreCompact",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: {
        type: "command",
        command: "",
        args: ["--probe"],
      },
      declarationIndex: 9,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "",
      args: ["--probe"],
      shell: false,
    });
  });

  for (const { name, handlerDecl } of [
    {
      name: "shell-form command",
      handlerDecl: { type: "command", command: "echo '${CLAUDE_PLUGIN_DATA}'" },
    },
    {
      name: "exec-form command",
      handlerDecl: { type: "command", command: "${CLAUDE_PLUGIN_DATA}/bin/hook", args: [] },
    },
    {
      name: "exec-form argument",
      handlerDecl: {
        type: "command",
        command: "${CLAUDE_PLUGIN_ROOT}/bin/hook",
        args: [3, "--data=${CLAUDE_PLUGIN_DATA}"],
      },
    },
  ] satisfies readonly { name: string; handlerDecl: RoutingEntry["handlerDecl"] }[]) {
    test(`D-RG10-03: refuses a skill hook whose ${name} names the plugin data directory`, () => {
      // arrange
      const entry = {
        ...execEntry("", []),
        handlerDecl,
        origin: SKILL_ORIGIN,
      } satisfies RoutingEntry;

      // act & assert
      assert.throws(
        () => planSpawn(entry, PATH_VARS),
        (error: unknown) => {
          assert.ok(error instanceof SkillHookDataReferenceError);
          assert.strictEqual(error.plugin, "exec-substitution@catalog");
          return true;
        },
      );
    });
  }

  test("D-RG10-03: fills the plugin root and the project directory into a skill hook's exec form", () => {
    // arrange
    const entry = {
      ...execEntry("${CLAUDE_PLUGIN_ROOT}/bin/hook", [
        "${CLAUDE_PROJECT_DIR}",
        "$CLAUDE_PLUGIN_DATA",
      ]),
      origin: SKILL_ORIGIN,
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, {
      command: "/p/bin/hook",
      args: ["/w", "$CLAUDE_PLUGIN_DATA"],
      shell: false,
    });
  });

  test("D-RG10-03: runs a skill hook's shell-form command that names no plugin data directory as written", () => {
    // arrange
    const command = 'echo "${CLAUDE_PLUGIN_ROOT}" $CLAUDE_PROJECT_DIR';
    const entry = {
      ...execEntry(command, []),
      handlerDecl: { type: "command", command },
      origin: SKILL_ORIGIN,
    } satisfies RoutingEntry;

    // act
    const spawnPlan = planSpawn(entry, PATH_VARS);

    // assert
    assert.deepStrictEqual(spawnPlan, { command, args: [], shell: true });
  });
});

describe("serializeWithTruncation", () => {
  test("preserves an object serialized one byte below the stdin cap", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = { text: "b".repeat(stdinCapBytes - 12) };
    const inputJson = JSON.stringify(payload);
    const expectedSerialized = `{"text":"${"b".repeat(stdinCapBytes - 12)}"}`;

    // act
    const serialized = serializeWithTruncation(payload);

    // assert
    assert.strictEqual(Buffer.byteLength(inputJson, "utf8"), stdinCapBytes - 1);
    assert.strictEqual(serialized, expectedSerialized);
    assert.strictEqual(Buffer.byteLength(serialized, "utf8"), stdinCapBytes - 1);
    assert.deepStrictEqual(JSON.parse(serialized), {
      text: "b".repeat(stdinCapBytes - 12),
    });
  });

  test("preserves an object serialized at the exact stdin cap", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = { text: "e".repeat(stdinCapBytes - 11) };
    const inputJson = JSON.stringify(payload);
    const expectedSerialized = `{"text":"${"e".repeat(stdinCapBytes - 11)}"}`;

    // act
    const serialized = serializeWithTruncation(payload);

    // assert
    assert.strictEqual(Buffer.byteLength(inputJson, "utf8"), stdinCapBytes);
    assert.strictEqual(serialized, expectedSerialized);
    assert.strictEqual(Buffer.byteLength(serialized, "utf8"), stdinCapBytes);
    assert.deepStrictEqual(JSON.parse(serialized), {
      text: "e".repeat(stdinCapBytes - 11),
    });
  });

  test("bounds and marks an object serialized one byte over the stdin cap", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = { text: "o".repeat(stdinCapBytes - 10) };
    const inputJson = JSON.stringify(payload);

    // act
    const serialized = serializeWithTruncation(payload);
    const decoded = JSON.parse(serialized) as { text: string; _truncated: boolean };

    // assert
    assert.strictEqual(Buffer.byteLength(inputJson, "utf8"), stdinCapBytes + 1);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.strictEqual(decoded._truncated, true);
    assert.ok(decoded.text.length < payload.text.length);
    assert.ok(payload.text.startsWith(decoded.text));
  });

  test("bounds substantially oversized multibyte text by UTF-8 bytes", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = { text: "漢".repeat(stdinCapBytes) };
    const inputJson = JSON.stringify(payload);

    // act
    const serialized = serializeWithTruncation(payload);
    const decoded = JSON.parse(serialized) as { text: string; _truncated: boolean };

    // assert
    assert.ok(Buffer.byteLength(inputJson, "utf8") > stdinCapBytes * 3);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.strictEqual(decoded._truncated, true);
    assert.ok(decoded.text.length < payload.text.length);
    assert.ok(payload.text.startsWith(decoded.text));
  });

  test("overwrites a conflicting truncation marker without mutating the source", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = {
      text: "m".repeat(stdinCapBytes * 4),
      _truncated: false,
    };
    const inputJson = JSON.stringify(payload);

    // act
    const serialized = serializeWithTruncation(payload);
    const decoded = JSON.parse(serialized) as { text: string; _truncated: boolean };

    // assert
    assert.ok(Buffer.byteLength(inputJson, "utf8") > stdinCapBytes * 4);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.strictEqual(decoded._truncated, true);
    assert.ok(decoded.text.length < payload.text.length);
    assert.ok(payload.text.startsWith(decoded.text));
    assert.deepStrictEqual(payload, {
      text: "m".repeat(stdinCapBytes * 4),
      _truncated: false,
    });
  });

  test("retains complete object fields before filling the remaining bounded space", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = {
      nested: { status: "kept" },
      message: "n".repeat(stdinCapBytes * 4),
    };
    const inputJson = JSON.stringify(payload);

    // act
    const serialized = serializeWithTruncation(payload);
    const decoded = JSON.parse(serialized) as {
      message: string;
      nested: { status: string };
      _truncated: boolean;
    };

    // assert
    assert.ok(Buffer.byteLength(inputJson, "utf8") > stdinCapBytes * 4);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.strictEqual(decoded._truncated, true);
    assert.ok(decoded.message.length < payload.message.length);
    assert.ok(payload.message.startsWith(decoded.message));
    assert.deepStrictEqual(decoded.nested, { status: "kept" });
    assert.deepStrictEqual(payload, {
      nested: { status: "kept" },
      message: "n".repeat(stdinCapBytes * 4),
    });
  });

  test("omits an oversized non-string object field while retaining the marker", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = { nested: { text: "n".repeat(stdinCapBytes * 4) } };

    // act
    const serialized = serializeWithTruncation(payload);

    // assert
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.deepStrictEqual(JSON.parse(serialized), { _truncated: true });
    assert.deepStrictEqual(payload, { nested: { text: "n".repeat(stdinCapBytes * 4) } });
  });

  test("emits only the marker when an oversized object field cannot fit", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const oversizedKey = "k".repeat(stdinCapBytes);
    const payload = { [oversizedKey]: "v" };

    // act
    const serialized = serializeWithTruncation(payload);

    // assert
    assert.ok(Buffer.byteLength(JSON.stringify(payload), "utf8") > stdinCapBytes);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.deepStrictEqual(JSON.parse(serialized), { _truncated: true });
  });

  test("bounds an oversized primitive under a marked payload envelope", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = "p".repeat(stdinCapBytes * 4);
    const inputJson = JSON.stringify(payload);

    // act
    const serialized = serializeWithTruncation(payload);
    const decoded = JSON.parse(serialized) as { payload: string; _truncated: boolean };

    // assert
    assert.ok(Buffer.byteLength(inputJson, "utf8") > stdinCapBytes * 4);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.strictEqual(decoded._truncated, true);
    assert.ok(decoded.payload.length < payload.length);
    assert.ok(payload.startsWith(decoded.payload));
  });

  test("bounds an oversized array prefix under a marked payload envelope", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = ["kept", "a".repeat(stdinCapBytes * 4)];
    const inputJson = JSON.stringify(payload);

    // act
    const serialized = serializeWithTruncation(payload);
    const decoded = JSON.parse(serialized) as { payload: string[]; _truncated: boolean };
    const boundedValue = decoded.payload.at(1);

    // assert
    assert.ok(Buffer.byteLength(inputJson, "utf8") > stdinCapBytes * 4);
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.strictEqual(decoded._truncated, true);
    assert.strictEqual(decoded.payload[0], "kept");
    assert.ok(boundedValue !== undefined);
    assert.ok(boundedValue.length < payload[1]!.length);
    assert.ok(payload[1]!.startsWith(boundedValue));
    assert.deepStrictEqual(payload, ["kept", "a".repeat(stdinCapBytes * 4)]);
  });

  test("stops an oversized array before a non-string item that cannot fit", () => {
    // arrange
    const stdinCapBytes = 256 * 1024;
    const payload = [{ text: "a".repeat(stdinCapBytes * 4) }, "not-reached"];

    // act
    const serialized = serializeWithTruncation(payload);

    // assert
    assert.ok(Buffer.byteLength(serialized, "utf8") <= stdinCapBytes);
    assert.deepStrictEqual(JSON.parse(serialized), {
      payload: [],
      _truncated: true,
    });
    assert.deepStrictEqual(payload, [{ text: "a".repeat(stdinCapBytes * 4) }, "not-reached"]);
  });
});
