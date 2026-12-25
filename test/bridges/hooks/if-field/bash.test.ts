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

  for (const { command, hasInterpolation } of [
    { command: "echo $(date)", hasInterpolation: true },
    { command: "echo `date`", hasInterpolation: true },
    { command: "echo $x", hasInterpolation: true },
    { command: "echo $1", hasInterpolation: true },
    { command: "echo $?", hasInterpolation: true },
    { command: "echo $HOME", hasInterpolation: false },
    { command: "x=1; echo $x", hasInterpolation: false },
    { command: "printf '$LITERAL'", hasInterpolation: false },
    { command: "echo $", hasInterpolation: false },
    { command: "echo $((1+2))", hasInterpolation: false },
    { command: "OUT=$(pwd); ls", hasInterpolation: false },
    { command: 'OUT="$(pwd)/a" ls', hasInterpolation: false },
    { command: "echo a > $HOME/x.log; L=/tmp/l; echo b >> $L", hasInterpolation: false },
  ]) {
    test(`reads ${JSON.stringify(command)} for a hook as ${hasInterpolation ? "an" : "no"} expansion that makes a specific rule run`, () => {
      // act
      const parsedCommand = parseBashSubcommands(command);

      // assert
      assert.deepStrictEqual(
        parsedCommand.ok ? parsedCommand.hasInterpolation : parsedCommand,
        hasInterpolation,
      );
    });
  }

  for (const command of [
    'echo "$x"',
    'echo "a $x b"',
    "echo $x/y",
    'echo "$PWD"',
    "for x in a b; do echo $x; done",
    "[[ $x == a ]]",
    "R=$(date); echo $R",
    "R=a | true; echo $R",
    "case a in a) ls;; esac",
    "{ ls; }",
    "f() ( ls )",
    "function f { ls; }",
    "echo $(( x + 1 ))",
    'npm test > "$LOG" 2>&1',
    "echo a >> $LOG",
    'cat < "$f"',
    'grep -q x <<< "$out"',
    'echo a > "$(pwd)/z.log"',
    "NODE_ENV=$ENV npm test",
    'OUT="$x"; ls',
    "OUT=$x/a; ls",
    "export OUT=$x; ls",
    "R=$(date); echo a > $R",
  ]) {
    test(`runs a hook whatever its if condition on ${JSON.stringify(command)}, which hides a value or a command`, () => {
      // arrange
      const expectedParse = { ok: false, reason: "a command cannot be read" };

      // act
      const parsedCommand = parseBashSubcommands(command);

      // assert
      assert.deepStrictEqual(parsedCommand, expectedParse);
    });
  }

  for (const command of [
    "git commit -m \"$(cat <<'EOF'\nfix: a\n\nbody $HOME\nEOF\n)\"",
    'echo "$(cat <<"EOF"\nx\nEOF\n)$(cat<<\\EOF\ny\nEOF\n) $(date)"',
    "x=$(cat <<'EOF'\nx\nEOF\n); echo ok",
  ]) {
    test(`reads ${JSON.stringify(command)}, whose substitution only prints a quoted heredoc, as text for a hook`, () => {
      // act
      const parsedCommand = parseBashSubcommands(command);

      // assert
      assert.deepStrictEqual(
        parsedCommand.ok ? parsedCommand.hasInterpolation : parsedCommand,
        false,
      );
    });
  }

  for (const command of [
    "echo $(cat <<'EOF'\nx\nEOF\n)",
    "echo \"$(cat <<-'EOF'\n\tx\n\tEOF\n)\"",
    "echo \"$(cat <<'EOF' | tr a b\nx\nEOF\n)\"",
    "echo \"$(cat <<'EOF'\nx\nEOF\necho y\n)\"",
    "echo \"$(cat <<'EOF'\nx\nEOF\n)\" && echo `date`",
    "git commit -m \"$(cat <<'EOF'\nfix: a\nEOF)\"",
  ]) {
    test(`runs a hook whatever its if condition on ${JSON.stringify(command)}, whose heredoc a substitution holds`, () => {
      // arrange
      const expectedParse = { ok: false, reason: "a command cannot be read" };

      // act
      const parsedCommand = parseBashSubcommands(command);

      // assert
      assert.deepStrictEqual(parsedCommand, expectedParse);
    });
  }

  test("reads a heredoc whose delimiter a substitution's ) follows on one line, as bash does, for a limit", () => {
    // arrange
    const command =
      "git commit -m \"$(cat <<'EOF'\nfix: a\nEOF)\" && x=$(cat <<EOF\nrm a\nEOF ) && rm b";
    const expectedParse = {
      ok: true,
      subcommands: [
        "git commit -m \"$(cat <<'EOF'\nfix: a\nEOF)\"",
        "cat <<'EOF'",
        "x=$(cat <<EOF\nrm a\nEOF )",
        "cat <<EOF",
        "rm b",
      ],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads $HOME, a variable that the call sets, and a test of them for a hook", () => {
    // arrange
    const command = '[[ $HOME == a ]] && echo "$HOME/x"; x=1; echo "$x"';
    const expectedParse = {
      ok: true,
      subcommands: ["[[ $HOME == a ]]", 'echo "$HOME/x"', "x=1", 'echo "$x"'],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  for (const command of ["printf 'unterminated && npm test", "echo $(date `pwd", 'echo "a']) {
    test(`cannot read ${JSON.stringify(command)}, whose quote or substitution does not close`, () => {
      // arrange
      const expectedParse = { ok: false, reason: "a command cannot be read" };

      // act
      const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

      // assert
      assert.deepStrictEqual(parsed, [expectedParse, expectedParse]);
    });
  }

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
      "env -i -u HOME -C /tmp -a x --argv0 y FOO=1 npm test && sudo -u root -n npm test && command -p npm test && exec -a x npm test && /usr/bin/env npm test && env - npm a && sudo -iu root npm b";
    const expectedParse = {
      ok: true,
      subcommands: [
        "env -i -u HOME -C /tmp -a x --argv0 y FOO=1 npm test",
        "npm test",
        "sudo -u root -n npm test",
        "command -p npm test",
        "exec -a x npm test",
        "/usr/bin/env npm test",
        "env - npm a",
        "npm a",
        "sudo -iu root npm b",
        "npm b",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads the quoted options and assignments of a wrapper before its command", () => {
    // arrange
    const command =
      "sudo \"-E\" '-u' root rm a && env \"A=1\" \"B=$x\" 'C D'=1 rm b && nohup '--' rm c && command '-v' rm";
    const expectedParse = {
      ok: true,
      subcommands: [
        "sudo \"-E\" '-u' root rm a",
        "rm a",
        'env "A=1" "B=$x" \'C D\'=1 rm b',
        "rm b",
        "nohup '--' rm c",
        "rm c",
        "command '-v' rm",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads the words of a wrapper around the redirections between them", () => {
    // arrange
    const command =
      "timeout -k >f 1 5 rm a && nice -n >f 5 rm b && timeout -- >f 5 rm c && timeout 5 >f rm d && env -- >f";
    const expectedParse = {
      ok: true,
      subcommands: [
        "timeout -k >f 1 5 rm a",
        "rm a",
        "nice -n >f 5 rm b",
        "rm b",
        "timeout -- >f 5 rm c",
        "rm c",
        "timeout 5 >f rm d",
        "rm d",
        "env -- >f",
      ],
      hasInterpolation: false,
    };

    // act
    const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

    // assert
    assert.deepStrictEqual(parsed, [expectedParse, expectedParse]);
  });

  test("keeps a wrapper as written when it runs no command of its words", () => {
    // arrange
    const command =
      "command -v npm && command -pv npm && sudo -l npm && env -S 'npm test' && xargs -0 npm test";
    const expectedParse = {
      ok: true,
      subcommands: [
        "command -v npm",
        "command -pv npm",
        "sudo -l npm",
        "env -S 'npm test'",
        "xargs -0 npm test",
      ],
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

  test("judges the commands of an if, a negation, and a loop, without their reserved words", () => {
    // arrange
    const command =
      "if true; then FOO=1 npm test; fi && ! npm test && while false; do npm test; done";
    const expectedParse = {
      ok: true,
      subcommands: ["true", "FOO=1 npm test", "npm test", "false"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads the commands of a subshell, a case arm, a function body, and each substitution for a limit", () => {
    // arrange
    const command =
      "(npm test) && case x in x) git status;; esac && f() { pwd; } && cat < in.txt && echo $(date) <(ls) >(cat)";
    const expectedParse = {
      ok: true,
      subcommands: [
        "npm test",
        "git status",
        "pwd",
        "cat < in.txt",
        "echo $(date) <(ls) >(cat)",
        "date",
        "ls",
        "cat",
      ],
      hasInterpolation: true,
    };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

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

  test("reads the commands of a process substitution for a limit, which a hook cannot read", () => {
    // arrange
    const command = "cat <(git status) >(npm test)";
    const expectedParse = [
      { ok: false, reason: "a command cannot be read" },
      {
        ok: true,
        subcommands: ["cat <(git status) >(npm test)", "git status", "npm test"],
        hasInterpolation: true,
      },
    ];

    // act
    const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

    // assert
    assert.deepStrictEqual(parsed, expectedParse);
  });
  test("reads a command name without its quotes and backslashes, as written too", () => {
    // arrange
    const command =
      "r''m a && \"rm\" b && \\rm c && \\\\rm d && r\\m e && 'r'm f && \"r'm\" g && rm$ h";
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
      subcommands: ["R=rm", "$R a", "rm a", "${R} b", '"$R" c', "rm c", "R=$(x)", "x", "$R d"],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  for (const command of [
    "R=rm; (R=ls); $R a",
    "R=rm | true; $R a",
    "true && R=rm; $R a",
    "R=rm & $R a",
    "R=ls; R=rm; $R a",
    "R=rm; read R; $R a",
    "R=rm; unset R; $R a",
    "R=rm; R+=x; $R a",
    "for R in rm; do :; done; $R a",
  ]) {
    test(`forgets a variable that ${JSON.stringify(command)} may leave unset or set to another value`, () => {
      // arrange
      const expectedParse = { ok: false, reason: "a command cannot be read" };

      // act
      const parsedCommand = parseBashSubcommands(command);

      // assert
      assert.deepStrictEqual(parsedCommand, expectedParse);
    });
  }

  test("reads a variable that a declaration sets, and one that local sets only for a limit", () => {
    // arrange
    const command = "export A=1 R=rm; $R a; local L=rm; $L b";
    const expectedParse = [
      { ok: false, reason: "a command cannot be read" },
      {
        ok: true,
        subcommands: ["export A=1 R=rm", "$R a", "rm a", "local L=rm", "$L b", "rm b"],
        hasInterpolation: false,
      },
    ];

    // act
    const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

    // assert
    assert.deepStrictEqual(parsed, expectedParse);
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
    const expectedParse = { ok: true, subcommands: ["$R a", "$'rm' b"], hasInterpolation: false };

    // act
    const parsedCommand = parseBashSubcommands(command, true);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("reads a wrapper's option cluster with its value and a redirection before its command", () => {
    // arrange
    const command = "sudo -uroot npm a && sudo >out npm b && sudo -nE npm c";
    const expectedParse = {
      ok: true,
      subcommands: [
        "sudo -uroot npm a",
        "npm a",
        "sudo >out npm b",
        "npm b",
        "sudo -nE npm c",
        "npm c",
      ],
      hasInterpolation: false,
    };

    // act
    const parsedCommand = parseBashSubcommands(command);

    // assert
    assert.deepStrictEqual(parsedCommand, expectedParse);
  });

  test("keeps a command name that a line continuation splits as written for a limit", () => {
    // arrange
    const command = "r\\\nm a";
    const expectedParse = [
      { ok: false, reason: "a command cannot be read" },
      { ok: true, subcommands: ["r\\\nm a"], hasInterpolation: false },
    ];

    // act
    const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

    // assert
    assert.deepStrictEqual(parsed, expectedParse);
  });

  test("cannot read a command with more than 64 heads", () => {
    // arrange
    const command = `${"! ".repeat(10)}${"env ".repeat(65)}rm a`;
    const expectedParse = { ok: false, reason: "too many heads in one command" };

    // act
    const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

    // assert
    assert.deepStrictEqual(parsed, [expectedParse, expectedParse]);
  });

  test("reads a command after a redirection, a line continuation, or a comment", () => {
    // arrange
    const command = ">out rm a; 2>&1 rm b; sudo \\\n  rm c # don't\nrm d";
    const expectedParse = {
      ok: true,
      subcommands: [">out rm a", "rm a", "2>&1 rm b", "rm b", "sudo rm c", "rm c", "rm d"],
      hasInterpolation: false,
    };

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

  for (const { command, text } of [
    { command: "a name", text: "$v a" },
    { command: "an eval word", text: "eval $v" },
    { command: "an assignment", text: "w=$v" },
  ]) {
    test(`refuses a call that fills more than a million characters into ${command}`, () => {
      // arrange
      const value = `v=${"x".repeat(1000)}; `;
      const expectedParse = [
        { ok: true, reason: undefined },
        { ok: false, reason: "variable values too long" },
      ];

      // act
      const parsed = [1000, 1001].map((uses) =>
        parseBashSubcommands(`${value}${`${text}; `.repeat(uses)}`),
      );

      // assert
      assert.deepStrictEqual(
        parsed.map((parse) => ({ ok: parse.ok, reason: parse.ok ? undefined : parse.reason })),
        expectedParse,
      );
    });
  }

  test("refuses a few short assignments that multiply a value for a hook and a limit", () => {
    // arrange
    const steps = [1, 2, 3, 4, 5, 6, 7].map((step) => `v${step}=${`$v${step - 1}`.repeat(10)}`);
    const command = ["v0=xxxxxxxxxxxxxxxxxxxx", ...steps, "$v7 a"].join("; ");
    const expectedParse = { ok: false, reason: "variable values too long" };

    // act
    const parsed = [parseBashSubcommands(command), parseBashSubcommands(command, true)];

    // assert
    assert.deepStrictEqual(parsed, [expectedParse, expectedParse]);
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

  for (const { command, script } of [
    { command: "bash -eo pipefail -c 'rm a'", script: "rm a" },
    { command: "bash -euo pipefail -c 'rm b'", script: "rm b" },
    { command: "bash --noprofile --norc -eo pipefail -c 'rm c'", script: "rm c" },
    { command: "bash -O extglob -c 'rm d'", script: "rm d" },
    { command: "bash +O extglob -co pipefail 'rm e'", script: "rm e" },
    { command: "bash -c -- 'rm f'", script: "rm f" },
    { command: "bash -c -x 'rm g'", script: "rm g" },
    { command: "bash --rcfile x.rc -c 'rm h'", script: "rm h" },
    { command: "bash \"-c\" 'rm i'", script: "rm i" },
  ]) {
    test(`reads the script of ${command} after the values of its options`, () => {
      // arrange
      const expectedParse = { ok: true, subcommands: [script], hasInterpolation: false };

      // act
      const parsedScripts = parseShellScripts(command);

      // assert
      assert.deepStrictEqual(parsedScripts, expectedParse);
    });
  }

  test("reads a nested script, and a script with a variable as written", () => {
    // arrange
    const command = "sh -c \"bash -c 'rm a'\" && sh -c 'rm $F'";
    const expectedParse = {
      ok: true,
      subcommands: ["bash -c 'rm a'", "rm a", "rm $F"],
      hasInterpolation: false,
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

  test("counts the characters that the scripts of one call fill in together", () => {
    // arrange
    const script = `v=${"x".repeat(1000)}; ${"$v a; ".repeat(600)}`;
    const expectedParse = [
      { ok: true, subcommands: [], hasInterpolation: false },
      { ok: false, reason: "variable values too long" },
    ];

    // act
    const parsedScripts = [
      parseShellScripts(`sh -c '${script}'`),
      parseShellScripts(`sh -c '${script}'; sh -c '${script}b'`),
    ];

    // assert
    assert.deepStrictEqual(parsedScripts, expectedParse);
  });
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
