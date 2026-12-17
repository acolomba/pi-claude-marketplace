import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  bashSubcommandFires,
  parseBashSubcommands,
  parseShellScripts,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts";
import { compileBashGlob } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts";

describe("parseBashSubcommands", () => {
  test("splits every unquoted compound separator in source order", () => {
    // arrange
    const command =
      "git status && npm test || pnpm lint |& tee lint.log | cat & wait; echo done\npwd";
    const expectedParse = {
      ok: true,
      subcommands: [
        "git status",
        "npm test",
        "pnpm lint",
        "tee lint.log",
        "cat",
        "wait",
        "echo done",
        "pwd",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps separators inside single and double quote boundaries", () => {
    // arrange
    const command =
      'printf \'left && right; still\' && printf "up | down & still" || echo "end\nstill"';
    const expectedParse = {
      ok: true,
      subcommands: [
        "printf 'left && right; still'",
        'printf "up | down & still"',
        'echo "end\nstill"',
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps escaped separators inside their surrounding commands", () => {
    // arrange
    const command =
      "find . -exec rm {} \\; && printf left \\| right && echo one \\& two && echo three \\&\\& four";
    const expectedParse = {
      ok: true,
      subcommands: [
        "find . -exec rm {} \\;",
        "printf left \\| right",
        "echo one \\& two",
        "echo three \\&\\& four",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("deduplicates repeated candidates without changing first-seen order", () => {
    // arrange
    const command = "git status && npm test && git status || npm test; git push";
    const expectedParse = {
      ok: true,
      subcommands: ["git status", "npm test", "git push"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("extracts nested dollar and backtick substitutions in discovery order", () => {
    // arrange
    const command = "echo $(printf `date`) && echo `git status`";
    const expectedParse = {
      ok: true,
      subcommands: [
        "echo $(printf `date`)",
        "printf `date`",
        "date",
        "echo `git status`",
        "git status",
      ],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps quoted closing parentheses inside a dollar substitution body", () => {
    // arrange
    const command = "echo $(printf ')') && echo $(printf \"(\")";
    const expectedParse = {
      ok: true,
      subcommands: ["echo $(printf ')')", "printf ')'", 'echo $(printf "(")', 'printf "("'],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("detects supported interpolation forms while preserving the complete command", () => {
    // arrange
    const command = "printf '$LITERAL' \"$DOUBLE\" ${BRACED} $1";
    const expectedParse = {
      ok: true,
      subcommands: ["printf '$LITERAL' \"$DOUBLE\" ${BRACED} $1"],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("does not classify positional parameters or a lone dollar as interpolation", () => {
    // arrange
    const command = "printf $1 $9 $";
    const expectedParse = {
      ok: true,
      subcommands: ["printf $1 $9 $"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("preserves an unmatched quote without splitting its literal separators", () => {
    // arrange
    const command = "printf 'unterminated && npm test";
    const expectedParse = {
      ok: true,
      subcommands: ["printf 'unterminated && npm test"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("preserves unmatched dollar and backtick substitutions as literal text", () => {
    // arrange
    const command = "echo $(date `pwd";
    const expectedParse = {
      ok: true,
      subcommands: ["echo $(date `pwd"],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("preserves a terminal backslash as part of the command", () => {
    // arrange
    const command = "printf tail \\";
    const expectedParse = {
      ok: true,
      subcommands: ["printf tail \\"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("returns no candidates for empty input", () => {
    // arrange
    const command = "";
    const expectedParse = { ok: true, subcommands: [], hasInterpolation: false };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("discards empty partitions between compound separators", () => {
    // arrange
    const command = " && ; || |& | & \n ";
    const expectedParse = { ok: true, subcommands: [], hasInterpolation: false };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps empty substitutions on the surrounding command only", () => {
    // arrange
    const command = "echo $() && echo ``";
    const expectedParse = {
      ok: true,
      subcommands: ["echo $()", "echo ``"],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("extracts seven nested substitution levels without failing open", () => {
    // arrange
    const command = "echo $(echo $(echo $(echo $(echo $(echo $(echo $(echo)))))))";
    const expectedParse = {
      ok: true,
      subcommands: [
        "echo $(echo $(echo $(echo $(echo $(echo $(echo $(echo)))))))",
        "echo $(echo $(echo $(echo $(echo $(echo $(echo))))))",
        "echo $(echo $(echo $(echo $(echo $(echo)))))",
        "echo $(echo $(echo $(echo $(echo))))",
        "echo $(echo $(echo $(echo)))",
        "echo $(echo $(echo))",
        "echo $(echo)",
        "echo",
      ],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("fails open at the exact eight-level recursion cap", () => {
    // arrange
    const command = "$($($($($($($($(echo))))))))";
    const expectedParse = { ok: false, reason: "max recursion depth exceeded" };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("judges the command behind each wrapper of a nested chain, and each step as written", () => {
    // arrange
    const command = "timeout 30 time nice -n 5 nohup stdbuf -oL xargs npm test";
    const expectedParse = {
      ok: true,
      subcommands: [
        "timeout 30 time nice -n 5 nohup stdbuf -oL xargs npm test",
        "time nice -n 5 nohup stdbuf -oL xargs npm test",
        "nice -n 5 nohup stdbuf -oL xargs npm test",
        "nohup stdbuf -oL xargs npm test",
        "stdbuf -oL xargs npm test",
        "xargs npm test",
        "npm test",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads the options of each wrapper and the duration of timeout before its command", () => {
    // arrange
    const command =
      "timeout --signal=TERM 30 npm test && timeout -s KILL 5 npm test && time -p npm test && nice -n 5 npm test && nohup -- npm test && stdbuf -o L npm test";
    const expectedParse = {
      ok: true,
      subcommands: [
        "timeout --signal=TERM 30 npm test",
        "npm test",
        "timeout -s KILL 5 npm test",
        "time -p npm test",
        "nice -n 5 npm test",
        "nohup -- npm test",
        "stdbuf -o L npm test",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps a wrapper with no command as written", () => {
    // arrange
    const command = "timeout && time && nice && nohup && stdbuf && xargs";
    const expectedParse = {
      ok: true,
      subcommands: ["timeout", "time", "nice", "nohup", "stdbuf", "xargs"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("judges bare xargs by its command too, and flagged xargs only as written", () => {
    // arrange
    const command =
      "xargs grep pattern && xargs -n1 grep pattern && xargs --max-args=1 grep pattern";
    const expectedParse = {
      ok: true,
      subcommands: [
        "xargs grep pattern",
        "grep pattern",
        "xargs -n1 grep pattern",
        "xargs --max-args=1 grep pattern",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("judges the command behind env, sudo, command, and exec, with their options and assignments", () => {
    // arrange
    const command =
      "env -i -u HOME -C /tmp FOO=1 npm test && sudo -u root -n npm test && command -p npm test && exec -a x npm test && /usr/bin/env npm test && env - npm test";
    const expectedParse = {
      ok: true,
      subcommands: [
        "env -i -u HOME -C /tmp FOO=1 npm test",
        "npm test",
        "sudo -u root -n npm test",
        "command -p npm test",
        "exec -a x npm test",
        "/usr/bin/env npm test",
        "env - npm test",
        "- npm test",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps a wrapper as written when it runs no command of its words", () => {
    // arrange
    const command = "command -v npm && sudo -l npm && env -S 'npm test' && xargs -0 npm test";
    const expectedParse = {
      ok: true,
      subcommands: ["command -v npm", "sudo -l npm", "env -S 'npm test'", "xargs -0 npm test"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps other environment runners and find execution arguments opaque", () => {
    // arrange
    const command =
      "chronic npm test && watch npm test && setsid npm test && ionice npm test && flock lock npm test && devbox run npm test && mise exec npm test && npx npm test && docker exec box npm test && find . -exec rm {} \\;";
    const expectedParse = {
      ok: true,
      subcommands: [
        "chronic npm test",
        "watch npm test",
        "setsid npm test",
        "ionice npm test",
        "flock lock npm test",
        "devbox run npm test",
        "mise exec npm test",
        "npx npm test",
        "docker exec box npm test",
        "find . -exec rm {} \\;",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("judges the command after reserved words, assignments, and group openers", () => {
    // arrange
    const command =
      "if true; then FOO=1 npm test; fi && ! npm test && { npm test; } && while false; do npm test; done";
    const expectedParse = {
      ok: true,
      subcommands: [
        "if true",
        "true",
        "then FOO=1 npm test",
        "FOO=1 npm test",
        "npm test",
        "fi",
        "! npm test",
        "{ npm test",
        "}",
        "while false",
        "false",
        "do npm test",
        "done",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("splits a subshell, a case arm, and a function body, and keeps substitutions and redirections whole", () => {
    // arrange
    const command =
      "(npm test) && case x in x) git status;; esac && f() { pwd; } && cat < in.txt && echo $(date) <(ls) >(cat)";
    const expectedParse = {
      ok: true,
      subcommands: [
        "npm test",
        "case x in x",
        "git status",
        "esac",
        "f",
        "{ pwd",
        "pwd",
        "}",
        "cat < in.txt",
        "echo $(date) <(ls) >(cat)",
        "date",
      ],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads unquoted blanks as one space and keeps quoted and escaped blanks", () => {
    // arrange
    const command = "rm\t a  'b  c'\\ d \"e  f\"";
    const expectedParse = {
      ok: true,
      subcommands: ["rm a 'b  c'\\ d \"e  f\""],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("judges a command by its name without its path when asked", () => {
    // arrange
    const command = "/bin/rm a && ./tools/ x && /usr/bin/env FOO=1 rm b";
    const expectedParse = {
      ok: true,
      subcommands: [
        "/bin/rm a",
        "rm a",
        "./tools/ x",
        "/usr/bin/env FOO=1 rm b",
        "env FOO=1 rm b",
        "rm b",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps the path of a command unless asked", () => {
    // arrange
    const command = "/bin/rm a";
    const expectedParse = {
      ok: true,
      subcommands: ["/bin/rm a"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("does not recurse into process substitution arguments", () => {
    // arrange
    const command = "cat <(git status) >(npm test)";
    const expectedParse = {
      ok: true,
      subcommands: ["cat <(git status) >(npm test)"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });
  test("reads a command name without its quotes and backslashes, as written too", () => {
    // arrange
    const command =
      "r''m a && \"rm\" b && \\rm c && \\\\rm d && r\\m e && 'r'm f && \"r'm\" g && rm$ h && 'rm i";
    const expectedParse = {
      ok: true,
      subcommands: [
        "r''m a",
        "rm a",
        '"rm" b',
        "rm b",
        "\\rm c",
        "rm c",
        "\\\\rm d",
        "rm d",
        "r\\m e",
        "rm e",
        "'r'm f",
        "rm f",
        '"r\'m" g',
        "r'm g",
        "rm$ h",
        "'rm i",
        "rm i",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("fills a command name from the variable that an earlier assignment command sets", () => {
    // arrange
    const command = 'R=rm; $R a; ${R} b; "$R" c; R=$(x); $R d';
    const expectedParse = {
      ok: true,
      subcommands: [
        "R=rm",
        "$R a",
        "rm a",
        "${R} b",
        "rm b",
        '"$R" c',
        "rm c",
        "R=$(x)",
        "x",
        "$R d",
      ],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  for (const command of [
    "$R a",
    "$(echo rm) a",
    "`x` a",
    "$'rm' a",
    "$1 a",
    "eval $X",
    'bash -c "$X"',
  ]) {
    test(`fails open for an if condition on ${JSON.stringify(command)}, whose command or code cannot be read`, () => {
      // arrange
      const expectedParse = { ok: false, reason: "a command cannot be read" };

      // act
      const parsedCommand = parseBashSubcommands(command);

      // assert
      assert.deepStrictEqual(parsedCommand, expectedParse);
    });
  }

  test("keeps a command whose name cannot be read as written for a limit", () => {
    // arrange
    const command = "$R a && $'rm' b";
    const expectedParse = { ok: true, subcommands: ["$R a", "$'rm' b"], hasInterpolation: true };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps eval and shell code that can be read, and a shell -c with no script, as written", () => {
    // arrange
    const command = "eval rm a && sh -c 'rm a' && bash -c";
    const expectedParse = {
      ok: true,
      subcommands: ["eval rm a", "sh -c 'rm a'", "bash -c"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });
});

describe("parseShellScripts", () => {
  test("reads the commands of each shell -c script that removes a file", () => {
    // arrange
    const command =
      "sh -c 'rm a; ls b' && bash -lc \"rmdir c\" && zsh -xc 'rm d' x && /bin/dash -c 'rm e' && env ksh -c 'rm f'";
    const expectedParse = {
      ok: true,
      subcommands: ["rm a", "ls b", "rmdir c", "rm d", "rm e", "rm f"],
      hasInterpolation: false,
    };

    // act
    const parsedScripts = parseShellScripts(command);

    // assert
    assert.deepStrictEqual(parsedScripts, expectedParse);
  });

  test("leaves a script that removes nothing, a fish script, and a shell that runs no -c script", () => {
    // arrange
    const command =
      "sh -c 'ls a' && fish -c 'rm a' && sh script.sh && sh -- -c 'rm a' && bash -o pipefail -c 'ls' && sh -c \"$X\" && sh -c";
    const expectedParse = { ok: true, subcommands: [], hasInterpolation: false };

    // act
    const parsedScripts = parseShellScripts(command);

    // assert
    assert.deepStrictEqual(parsedScripts, expectedParse);
  });

  test("reads the options of a shell before its -c option", () => {
    // arrange
    const command = "bash -o errexit +o nounset -e -c 'rm a'";
    const expectedParse = { ok: true, subcommands: ["rm a"], hasInterpolation: false };

    // act
    const parsedScripts = parseShellScripts(command);

    // assert
    assert.deepStrictEqual(parsedScripts, expectedParse);
  });

  test("reads a nested script and the interpolation of a script", () => {
    // arrange
    const command = "sh -c \"bash -c 'rm a'\" && sh -c 'rm $F'";
    const expectedParse = {
      ok: true,
      subcommands: ["bash -c 'rm a'", "rm a", "rm $F"],
      hasInterpolation: true,
    };

    // act
    const parsedScripts = parseShellScripts(command);

    // assert
    assert.deepStrictEqual(parsedScripts, expectedParse);
  });

  for (const { levels, expectedParse } of [
    { levels: 8, expectedParse: { ok: true, subcommands: ["rm a"], hasInterpolation: false } },
    { levels: 9, expectedParse: { ok: false, reason: "max recursion depth exceeded" } },
  ]) {
    test(`reads scripts nested ${levels} levels deep up to the eight-level cap`, () => {
      // arrange
      let command = "rm a";
      for (let level = 0; level < levels; level++) {
        command = `sh -c '${command.replaceAll("'", "'\\''")}'`;
      }

      // act
      const parsedScripts = parseShellScripts(command);

      // assert
      assert.deepStrictEqual(
        parsedScripts.ok
          ? { ...parsedScripts, subcommands: parsedScripts.subcommands.slice(-1) }
          : parsedScripts,
        expectedParse,
      );
    });
  }
});

describe("bashSubcommandFires", () => {
  test("fires when the compiled glob directly matches the complete subcommand", () => {
    // arrange
    const compiledGlob = compileBashGlob("git push *");
    const subcommand = "git push origin/main";

    // act
    const fires = bashSubcommandFires(compiledGlob, subcommand, false);

    // assert
    assert.strictEqual(fires, true);
  });

  test("applies interpolation fallback only to the promised specific glob", () => {
    // arrange
    const specificGlob = compileBashGlob("git push *");
    const commandNameGlob = compileBashGlob("git *");
    const subcommand = "echo $BRANCH";

    // act
    const specificity = {
      specific: bashSubcommandFires(specificGlob, subcommand, true),
      commandName: bashSubcommandFires(commandNameGlob, subcommand, true),
    };

    // assert
    assert.deepStrictEqual(specificity, { specific: true, commandName: false });
  });

  test("returns the direct glob decision when interpolation fallback is unavailable", () => {
    // arrange
    const compiledGlob = compileBashGlob("npm test *");
    const matchingSubcommand = "npm test unit";
    const differentSubcommand = "npm run lint";

    // act
    const decisions = {
      matching: bashSubcommandFires(compiledGlob, matchingSubcommand, false),
      different: bashSubcommandFires(compiledGlob, differentSubcommand, false),
    };

    // assert
    assert.deepStrictEqual(decisions, { matching: true, different: false });
  });
});
