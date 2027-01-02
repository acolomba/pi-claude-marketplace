import assert from "node:assert/strict";
import test from "node:test";

import {
  ContextInjectionError,
  expandContextInjections,
  withoutContextInjections,
} from "../../extensions/pi-claude-marketplace/domain/context-injection.ts";

import type {
  CommandMarks,
  ShellRun,
  ShellRunResult,
} from "../../extensions/pi-claude-marketplace/domain/context-injection.ts";

/** The marks of a text that holds no option value. */
const NO_MARKS: CommandMarks = { command: (text) => text, authored: (text) => text };

/** Marks of a text in which `<m>` stands for the value `value` of the option `word`. */
const ONE_MARK: CommandMarks = {
  command: (text) => text.replace("<m>", "value"),
  authored: (text) => text.replace("<m>", "${user_config.word}"),
};

function bashExit(stdout: string, stderr = "", code: number | null = 0): ShellRunResult {
  return { kind: "exited", code, stdout, stderr, shell: "bash" };
}

// A runner that answers each command from a table and records the commands it ran.
function tableRun(outputs: Readonly<Record<string, string>>, commands: string[]): ShellRun {
  return (command) => {
    commands.push(command);
    return Promise.resolve(bashExit(outputs[command] ?? assert.fail(`unexpected ${command}`)));
  };
}

test("D-CF1-02: replaces an inline command with its output", async () => {
  // arrange
  const commands: string[] = [];
  const run = tableRun({ "git status": "clean\n" }, commands);

  // act
  const expanded = await expandContextInjections("Status: !`git status`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "Status: clean");
  assert.deepStrictEqual(commands, ["git status"]);
});

test("D-CF1-02: returns a text with no command unchanged and runs nothing", async () => {
  // arrange
  const run: ShellRun = () => assert.fail("a text with no command ran one");

  // act
  const expanded = await expandContextInjections("Plain `code` and text", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "Plain `code` and text");
});

test("D-CF1-02: replaces a fenced block and an inline command, starting both runs before either ends", async () => {
  // arrange
  const commands: string[] = [];
  const pending: Array<(result: ShellRunResult) => void> = [];
  const run: ShellRun = (command) => {
    commands.push(command);
    return new Promise((resolve) => {
      pending.push(resolve);
    });
  };

  // act
  const expanding = expandContextInjections("Dir: !`pwd`\n```!\nls\n```\nend", run, NO_MARKS);
  await Promise.resolve();
  const startedBeforeAnyEnded = [...commands];
  pending[1]?.(bashExit("/work\n"));
  pending[0]?.(bashExit("a.txt\n"));
  const expanded = await expanding;

  // assert
  assert.deepStrictEqual(startedBeforeAnyEnded, ["ls", "pwd"]);
  assert.strictEqual(expanded, "Dir: /work\na.txt\nend");
});

for (const { text, why } of [
  { text: "Code `!`not a pattern`", why: "inside an ordinary code span" },
  { text: "Type `git !`log` to see", why: "after whitespace inside an ordinary code span" },
  { text: "x!`cmd`", why: "with no whitespace before the !" },
  { text: "Empty !` ` here", why: "with an empty command" },
  { text: "```!\n\n```", why: "in an empty fenced block" },
  { text: "```!\nls\n", why: "in a fenced block with no closing marker" },
]) {
  test(`D-CF1-02: leaves a pattern ${why} alone`, async () => {
    // arrange
    const run: ShellRun = () => assert.fail(`ran a pattern ${why}`);

    // act
    const expanded = await expandContextInjections(text, run, NO_MARKS);

    // assert
    assert.strictEqual(expanded, text);
  });
}

test("D-CF1-02: runs a pattern after an ordinary code span on the same line", async () => {
  // arrange
  const commands: string[] = [];
  const run = tableRun({ date: "today" }, commands);

  // act
  const expanded = await expandContextInjections("Use `make` on !`date`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "Use `make` on today");
  assert.deepStrictEqual(commands, ["date"]);
});

test("D-CF1-02: replaces two identical patterns one occurrence at a time, in order", async () => {
  // arrange
  const outputs = ["first", "second"];
  const run: ShellRun = () => Promise.resolve(bashExit(outputs.shift() ?? ""));

  // act
  const expanded = await expandContextInjections("!`date` and !`date`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "first and second");
});

test("D-CF1-02: keeps a $& sequence in the output literal", async () => {
  // arrange
  const run = tableRun({ price: "$& and $1" }, []);

  // act
  const expanded = await expandContextInjections("Cost: !`price`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "Cost: $& and $1");
});

test("replaces only the matched command when a literal example comes first", async () => {
  // arrange
  const run = tableRun({ pwd: "/work" }, []);

  // act
  const expanded = await expandContextInjections("literal!`pwd` and !`pwd`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "literal!`pwd` and /work");
});

test("keeps a later command literal in the output of an earlier command", async () => {
  // arrange
  const run = tableRun({ example: "!`pwd`", pwd: "/work" }, []);

  // act
  const expanded = await expandContextInjections("!`example` then !`pwd`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "!`pwd` then /work");
});

test("D-CF1-02: runs a fenced command with LF line ends and no surrounding space", async () => {
  // arrange
  const commands: string[] = [];
  const run = tableRun({ "echo a\necho b": "a\nb\n" }, commands);

  // act
  const expanded = await expandContextInjections(
    "```!\r\n  echo a\r\necho b  \r\n```",
    run,
    NO_MARKS,
  );

  // assert
  assert.strictEqual(expanded, "a\nb");
  assert.deepStrictEqual(commands, ["echo a\necho b"]);
});

test("D-CF1-02: gives stdout without leading blank lines or trailing space, then the trimmed stderr", async () => {
  // arrange
  const run: ShellRun = () => Promise.resolve(bashExit("\n\n  out  \n", " warn "));

  // act
  const expanded = await expandContextInjections("!`cmd`", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "  out\nwarn");
});

for (const { shell, note } of [
  { shell: "bash", note: "(Bash completed with no output)" },
  { shell: "powershell", note: "(PowerShell completed with no output)" },
] as const) {
  test(`D-CF1-02: replaces a ${shell} command with no output by ${note}`, async () => {
    // arrange
    const run: ShellRun = () =>
      Promise.resolve({ kind: "exited", code: 0, stdout: " \n", stderr: "  ", shell });

    // act
    const expanded = await expandContextInjections("Result: !`true`.", run, NO_MARKS);

    // assert
    assert.strictEqual(expanded, `Result: ${note}.`);
  });
}

for (const { ending, result, reason, message } of [
  {
    ending: "exits 1 with stdout and stderr",
    result: bashExit("o", "e", 1),
    reason: "failed",
    message: 'Shell command failed for pattern "!`cmd`": o\n[stderr]\ne',
  },
  {
    ending: "ends with no exit code",
    result: bashExit(" o \n", "", null),
    reason: "failed",
    message: 'Shell command failed for pattern "!`cmd`": o',
  },
  {
    ending: "exits 2 with no output",
    result: bashExit("", "", 2),
    reason: "failed",
    message: 'Shell command failed for pattern "!`cmd`": ',
  },
  {
    ending: "is interrupted",
    result: { kind: "interrupted" },
    reason: "interrupted",
    message: 'Shell command interrupted for pattern "!`cmd`": [Command interrupted]',
  },
  {
    ending: "cannot start",
    result: { kind: "not-started", message: "spawn bash ENOENT" },
    reason: "not-started",
    message: "[Error]\nspawn bash ENOENT",
  },
] satisfies ReadonlyArray<{
  ending: string;
  result: ShellRunResult;
  reason: ContextInjectionError["reason"];
  message: string;
}>) {
  test(`D-CF1-02: aborts with a ${reason} error when a command ${ending}`, async () => {
    // arrange
    const run: ShellRun = () => Promise.resolve(result);

    // act & assert
    await assert.rejects(
      expandContextInjections("Run !`cmd` now", run, NO_MARKS),
      (error: unknown) => {
        assert.ok(error instanceof ContextInjectionError);
        assert.strictEqual(error.name, "ContextInjectionError");
        assert.strictEqual(error.pattern, "!`cmd`");
        assert.strictEqual(error.reason, reason);
        assert.strictEqual(error.message, message);
        return true;
      },
    );
  });
}

test("D-PO2-03: runs the command that the marks give, and replaces the marked pattern", async () => {
  // arrange
  const commands: string[] = [];
  const run = tableRun({ "cat value": "output" }, commands);

  // act
  const expanded = await expandContextInjections("Run !`cat <m>` <m>", run, ONE_MARK);

  // assert
  assert.strictEqual(expanded, "Run output <m>");
  assert.deepStrictEqual(commands, ["cat value"]);
});

for (const { ending, result, reason, message } of [
  {
    ending: "exits 3",
    result: bashExit("the value", "value: not found", 3),
    reason: "failed",
    message:
      'Shell command failed for pattern "!`cat ${user_config.word}`": its output is not shown, ' +
      "because the command holds the value of a plugin option",
  },
  {
    ending: "is interrupted",
    result: { kind: "interrupted" },
    reason: "interrupted",
    message:
      'Shell command interrupted for pattern "!`cat ${user_config.word}`": [Command interrupted]',
  },
  {
    ending: "cannot start",
    result: { kind: "not-started", message: "spawn bash -c 'cat value' E2BIG" },
    reason: "not-started",
    message:
      'Shell command could not start for pattern "!`cat ${user_config.word}`": the reason is not ' +
      "shown, because the command holds the value of a plugin option",
  },
] satisfies ReadonlyArray<{
  ending: string;
  result: ShellRunResult;
  reason: ContextInjectionError["reason"];
  message: string;
}>) {
  test(`D-PO2-03: shows the reference and neither the value nor the output when a command with a value ${ending}`, async () => {
    // arrange
    const run: ShellRun = () => Promise.resolve(result);

    // act & assert
    await assert.rejects(
      expandContextInjections("Run !`cat <m>` now", run, ONE_MARK),
      (error: unknown) => {
        assert.ok(error instanceof ContextInjectionError);
        assert.deepStrictEqual(
          { pattern: error.pattern, reason: error.reason, message: error.message },
          { pattern: "!`cat ${user_config.word}`", reason, message },
        );
        return true;
      },
    );
  });
}

test("D-PO2-03: runs no command of a text when one of them cannot be built", async () => {
  // arrange
  const commands: string[] = [];
  const run = tableRun({ first: "", second: "" }, commands);
  const refusal = new Error("this command cannot be built");

  // act & assert
  await assert.rejects(
    expandContextInjections("!`first` !`second`", run, {
      ...NO_MARKS,
      command: (text) => {
        if (text === "second") {
          throw refusal;
        }

        return text;
      },
    }),
    refusal,
  );
  assert.deepStrictEqual(commands, []);
});

for (const { title, text, expected } of [
  {
    title: "D-PG11-02: puts one ! in place of an inline command",
    text: "Files: !`cat @a.md` and @b.md",
    expected: "Files: ! and @b.md",
  },
  {
    title: "D-PG11-02: puts one ! in place of a fenced block",
    text: "```!\ncat @a.md\n```\n@b.md",
    expected: "!\n@b.md",
  },
  {
    title: "D-PG11-02: keeps a code span that is not a command",
    text: "Use `@a.md` here",
    expected: "Use `@a.md` here",
  },
  {
    title: "keeps a literal example when it masks file mentions in a command",
    text: "literal!`cat @a.md` and !`cat @a.md`",
    expected: "literal!`cat @a.md` and !",
  },
  {
    title: "uses one placeholder for a fence that contains an inline pattern",
    text: "```!\necho ' !`pwd`'\n``` and @b.md",
    expected: "! and @b.md",
  },
]) {
  test(title, () => {
    // arrange
    const expectedText = expected;

    // act
    const stripped = withoutContextInjections(text);

    // assert
    assert.strictEqual(stripped, expectedText);
  });
}

for (const shell of ["bash", "powershell"] as const) {
  const common = [
    "grep x",
    "rg x",
    "egrep x",
    "fgrep x",
    "git grep x",
    "git diff",
    "grep missing /dev/null 2>&1",
    "grep 'a&b' \"c;d|e\"",
  ];
  const bash = ["find .", "diff a b", "test -e x", "[ -e x ]"];
  const bashArguments = [
    "rg a\\|b",
    "grep missing &>/dev/null",
    "grep missing <&0",
    "grep missing >|out",
    'grep "a\\";b"',
  ];
  const powershell = ["findstr x"];
  const specific = shell === "bash" ? [...bash, ...bashArguments] : powershell;
  for (const command of [...common, ...specific]) {
    test(`keeps output when ${command} exits 1 in ${shell}`, async () => {
      // arrange
      const run: ShellRun = () =>
        Promise.resolve({ kind: "exited", code: 1, stdout: "difference\n", stderr: "", shell });

      // act
      const expanded = await expandContextInjections("!`" + command + "`", run, NO_MARKS);

      // assert
      assert.strictEqual(expanded, "difference");
    });
  }

  for (const command of [
    "grepper x",
    "git status",
    "grep x; false",
    "rg x | other",
    "grep x && false",
    "grep x\nfalse",
    "grep x 2>&1; false",
    "grep x 2>&1 && false",
    ...(shell === "bash"
      ? ['grep \\"; false # "', "grep a\\\\; false", "grep a\\>& false", "grep 'a\\'; false"]
      : ["rg a\\|b"]),
    ...(shell === "bash" ? powershell : bash),
  ]) {
    test(`rejects exit 1 from ${JSON.stringify(command)} in ${shell}`, async () => {
      // arrange
      const run: ShellRun = () =>
        Promise.resolve({ kind: "exited", code: 1, stdout: "", stderr: "failed", shell });

      // act & assert
      await assert.rejects(
        expandContextInjections("!`" + command + "`", run, NO_MARKS),
        ContextInjectionError,
      );
    });
  }
}

test("keeps output when a PowerShell backtick escapes a pipe in a search", async () => {
  // arrange
  const run: ShellRun = () =>
    Promise.resolve({ kind: "exited", code: 1, stdout: "miss", stderr: "", shell: "powershell" });

  // act
  const expanded = await expandContextInjections("```!\nrg a`|b\n```", run, NO_MARKS);

  // assert
  assert.strictEqual(expanded, "miss");
});

test("rejects a grep error even when a miss would be valid", async () => {
  // arrange
  const run: ShellRun = () => Promise.resolve(bashExit("", "unreadable", 2));

  // act & assert
  await assert.rejects(
    expandContextInjections("!`grep x file`", run, NO_MARKS),
    ContextInjectionError,
  );
});

test("disabled patterns bypass option expansion and execution", async () => {
  // arrange
  const deny = () => assert.fail("disabled pattern evaluated");
  const replacement = "[shell command execution disabled by policy]";

  // act
  const text = await expandContextInjections(
    "literal!`echo x` a !`echo x` b ```!\necho y\n```",
    deny,
    {
      command: deny,
      authored: deny,
    },
    { disabled: () => Promise.resolve(true), format: deny, preflight: deny },
  );

  // assert
  assert.strictEqual(text, `literal!\`echo x\` a ${replacement} b ${replacement}`);
});

test("formats each successful shell result separately", async () => {
  // arrange
  const calls: string[] = [];
  const run = tableRun({ one: "1", two: "2" }, calls);

  // act
  const text = await expandContextInjections("!`one` !`two`", run, NO_MARKS, {
    disabled: () => Promise.resolve(false),
    format: (output) => Promise.resolve("[" + output + "]"),
  });

  // assert
  assert.strictEqual(text, "[1] [2]");
  assert.deepStrictEqual(calls, ["one", "two"]);
});

test("checks every command before launch and replaces only the blocked command", async () => {
  // arrange
  const events: string[] = [];
  const run = tableRun({ first: "one", last: "three" }, events);

  // act
  const text = await expandContextInjections(
    "!`print <m>` !`last`\n```!\nfirst\n```",
    run,
    ONE_MARK,
    {
      disabled: () => Promise.resolve(false),
      format: (output) => Promise.resolve("[" + output + "]"),
      preflight: async ({ command, displayCommand, index }) => {
        if (index === 2) {
          await Promise.resolve();
        }

        events.push(`check ${index} ${command} (${displayCommand})`);
        return index === 2 ? { kind: "block", reason: "no printing" } : { kind: "allow" };
      },
    },
  );

  // assert
  assert.strictEqual(text, "[not run: blocked by hook: no printing] [three]\n[one]");
  assert.deepStrictEqual(events, [
    "check 1 first (first)",
    "check 2 print value (print ${user_config.word})",
    "check 3 last (last)",
    "first",
    "last",
  ]);
});

test("a late hook stop prevents all commands from launching", async () => {
  // arrange
  const commands: string[] = [];
  const run = tableRun({ one: "one", two: "two" }, commands);

  // act
  const expanding = expandContextInjections("!`one` !`two`", run, NO_MARKS, {
    disabled: () => Promise.resolve(false),
    format: (output) => Promise.resolve(output),
    preflight: async ({ index }) => {
      if (index === 2) {
        await Promise.resolve();
        return { kind: "stop", reason: "maintenance" };
      }

      return { kind: "allow" };
    },
  });

  // assert
  await assert.rejects(expanding, {
    name: "ContextInjectionError",
    pattern: "!`two`",
    reason: "not-started",
    message: "Operation stopped by hook: maintenance",
  });
  assert.deepStrictEqual(commands, []);
});

test("a stop without a reason ends the checks and gives the plain stop message", async () => {
  // arrange
  const events: string[] = [];
  const run = tableRun({}, events);

  // act
  const expanding = expandContextInjections("!`one` !`two`", run, NO_MARKS, {
    disabled: () => Promise.resolve(false),
    format: (output) => Promise.resolve(output),
    preflight: ({ command }) => {
      events.push(`check ${command}`);
      return Promise.resolve({ kind: "stop", reason: "" });
    },
  });

  // assert
  await assert.rejects(expanding, {
    name: "ContextInjectionError",
    pattern: "!`one`",
    reason: "not-started",
    message: "Operation stopped by hook",
  });
  assert.deepStrictEqual(events, ["check one"]);
});

test("D-CPL12-06: checks the whole script once and runs only the allowed outside command", async () => {
  // arrange
  const events: string[] = [];
  const run = tableRun({ outside: "ok" }, events);
  const script = "echo ' !`nested`'";
  const body = ["```!", script, "```", "!`outside`"].join("\n");

  // act
  const result = await expandContextInjections(body, run, NO_MARKS, {
    disabled: () => Promise.resolve(false),
    format: (output) => Promise.resolve(output),
    preflight: ({ command }) => {
      events.push("check " + command);
      return Promise.resolve(
        command === script ? { kind: "block", reason: "blocked" } : { kind: "allow" },
      );
    },
  });

  // assert
  assert.deepStrictEqual(events, ["check " + script, "check outside", "outside"]);
  assert.strictEqual(result, "[not run: blocked by hook: blocked]\nok");
});
