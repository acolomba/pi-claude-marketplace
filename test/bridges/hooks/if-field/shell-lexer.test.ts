import assert from "node:assert/strict";
import test from "node:test";

import { lexShell } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/shell-lexer.ts";

import type {
  ShellFeature,
  ShellToken,
  SimpleCommand,
  VariableUse,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/shell-lexer.ts";

function variable(name: string): VariableUse {
  return { name, quoted: false };
}

function quoted(name: string): VariableUse {
  return { name, quoted: true };
}

function word(text: string, ...variables: VariableUse[]): ShellToken {
  return { text, redirect: false, variables };
}

function redirect(text: string, ...variables: VariableUse[]): ShellToken {
  return { text, redirect: true, variables };
}

function words(text: string): ShellToken[] {
  return text.split(" ").map((part) => word(part));
}

function command(
  tokens: ShellToken[],
  scoped = false,
  assigns: readonly string[] = [],
): SimpleCommand {
  return { tokens, scoped, assigns };
}

const ROWS: ReadonlyArray<{
  readonly text: string;
  readonly commands: readonly SimpleCommand[];
  readonly features: readonly ShellFeature[];
}> = [
  {
    text: "git status && npm test || pnpm lint |& tee lint.log | cat & wait; echo done\npwd",
    commands: [
      command(words("git status"), true),
      command(words("npm test"), true),
      command(words("pnpm lint"), true),
      command(words("tee lint.log"), true),
      command(words("cat"), true),
      command(words("wait")),
      command(words("echo done")),
      command(words("pwd")),
    ],
    features: [],
  },
  {
    text: "a |\n  b &&\n  c",
    commands: [command(words("a"), true), command(words("b"), true), command(words("c"), true)],
    features: [],
  },
  {
    text: "",
    commands: [],
    features: [],
  },
  {
    text: " ; \n ",
    commands: [],
    features: [],
  },
  {
    text: "printf 'a && b; c' \"d | e\" \\; f\\ g",
    commands: [
      command([word("printf"), word("'a && b; c'"), word('"d | e"'), word("\\;"), word("f\\ g")]),
    ],
    features: [],
  },
  {
    text: 'echo "$(date) `pwd` ${HOME} $\'x\' \\" \\\\"',
    commands: [
      command([word("echo"), word('"$(date) `pwd` ${HOME} $\'x\' \\" \\\\"')]),
      command(words("date"), true),
      command(words("pwd"), true),
    ],
    features: ["command-substitution", "parameter-expansion"],
  },
  {
    text: "echo $'it\\'s' $\"hi\"",
    commands: [command(words("echo $'it\\'s' $\"hi\""))],
    features: ["quoted-dollar"],
  },
  {
    text: "# don't\nrm -rf build",
    commands: [command(words("rm -rf build"))],
    features: [],
  },
  {
    text: "echo a#b # c ; rm d",
    commands: [command(words("echo a#b"))],
    features: [],
  },
  {
    text: "echo ok # comment",
    commands: [command(words("echo ok"))],
    features: [],
  },
  {
    text: "git commit -m \"$(cat <<'EOF'\nfix: `x` and $5\nEOF\n)\"",
    commands: [
      command([
        word("git"),
        word("commit"),
        word("-m"),
        word("\"$(cat <<'EOF'\nfix: `x` and $5\nEOF\n)\""),
      ]),
      command([word("cat"), redirect("<<'EOF'")], true),
    ],
    features: [],
  },
  {
    text: "cat <<'EOF' > notes\ndon't rm\nEOF\nrm -rf build",
    commands: [
      command([word("cat"), redirect("<<'EOF'"), redirect("> notes")]),
      command(words("rm -rf build")),
    ],
    features: [],
  },
  {
    text: "cat <<EOF\nit's $(rm a) `rm b` ${x:-$(rm c)} \\$(no)\nEOF\nls",
    commands: [
      command([word("cat"), redirect("<<EOF")]),
      command(words("rm a"), true),
      command(words("rm c"), true),
      command(words("ls")),
    ],
    features: ["command-substitution", "expanding-heredoc", "parameter-expansion"],
  },
  {
    text: 'cat <<-"EOF"\n\trm a\n\tEOF\nls',
    commands: [command([word("cat"), redirect('<<-"EOF"')]), command(words("ls"))],
    features: [],
  },
  {
    text: "cat <<\\EOF\nrm a\nEOF",
    commands: [command([word("cat"), redirect("<<\\EOF")])],
    features: [],
  },
  {
    text: "cat <<'A' <<'B'\nx\nA\nrm a\nB",
    commands: [
      command([word("cat"), redirect("<<'A'"), redirect("<<'B'")]),
      command(words("rm a"), true),
    ],
    features: ["multiple-heredocs"],
  },
  {
    text: "cat <<EOF",
    commands: [command([word("cat"), redirect("<<EOF")])],
    features: ["expanding-heredoc"],
  },
  {
    text: "echo $(cat <<'EOF'\nhello\nEOF\n)",
    commands: [
      command([word("echo"), word("$(cat <<'EOF'\nhello\nEOF\n)")]),
      command([word("cat"), redirect("<<'EOF'")], true),
    ],
    features: ["command-substitution", "heredoc-in-substitution"],
  },
  {
    text: "git commit -m \"$(cat <<'EOF'\nfix: a\nEOF)\" && echo \"$(cat <<'B'\nb\nB\n) $(date)\" `pwd`",
    commands: [
      command([word("git"), word("commit"), word("-m"), word("\"$(cat <<'EOF'\nfix: a\nEOF)\"")]),
      command([word("cat"), redirect("<<'EOF'")], true),
      command([word("echo"), word("\"$(cat <<'B'\nb\nB\n) $(date)\""), word("`pwd`")], true),
      command([word("cat"), redirect("<<'B'")], true),
      command(words("date"), true),
      command(words("pwd"), true),
    ],
    features: ["command-substitution", "heredoc-in-substitution", "substitution-beside-heredoc"],
  },
  {
    text: "x=$(cat <<'EOF'\nhello\nEOF\n)",
    commands: [
      command([word("x=$(cat <<'EOF'\nhello\nEOF\n)")]),
      command([word("cat"), redirect("<<'EOF'")], true),
    ],
    features: [],
  },
  {
    text: "echo $(rm a) `rm b` <(rm c) >(rm d)",
    commands: [
      command([word("echo"), word("$(rm a)"), word("`rm b`"), word("<(rm c)"), word(">(rm d)")]),
      command(words("rm a"), true),
      command(words("rm b"), true),
      command(words("rm c"), true),
      command(words("rm d"), true),
    ],
    features: ["command-substitution", "process-substitution"],
  },
  {
    text: "echo `echo \\`rm a\\``",
    commands: [
      command([word("echo"), word("`echo \\`rm a\\``")]),
      command([word("echo"), word("`rm a`")], true),
      command(words("rm a"), true),
    ],
    features: ["command-substitution"],
  },
  {
    text: 'echo "`echo \\"a\\"`"',
    commands: [command([word("echo"), word('"`echo \\"a\\"`"')]), command(words('echo "a"'), true)],
    features: ["command-substitution"],
  },
  {
    text: "echo $(( 1 + (2) )) $(( $(rm a) ))",
    commands: [
      command([word("echo"), word("$(( 1 + (2) ))"), word("$(( $(rm a) ))")]),
      command(words("rm a"), true),
    ],
    features: ["arithmetic-name", "command-substitution", "substitution-in-arithmetic"],
  },
  {
    text: "(( i++ )) && rm a",
    commands: [command(words("rm a"), true)],
    features: ["arithmetic-command"],
  },
  {
    text: 'cat <<<hello <<<"$(rm a)"',
    commands: [
      command([word("cat"), redirect("<<<hello"), redirect('<<<"$(rm a)"')]),
      command(words("rm a"), true),
    ],
    features: ["command-substitution", "redirect-substitution"],
  },
  {
    text: 'echo a > "$LOG" 2>$e <<< "a $s" <<EOF\n$x\nEOF',
    commands: [
      command([
        word("echo"),
        word("a"),
        redirect('> "$LOG"', quoted("LOG")),
        redirect("2>$e", variable("e")),
        redirect('<<< "a $s"', quoted("s")),
        redirect("<<EOF"),
      ]),
    ],
    features: ["expanding-heredoc"],
  },
  {
    text: "echo a > $(pwd)/z.log",
    commands: [
      command([word("echo"), word("a"), redirect("> $(pwd)/z.log")]),
      command(words("pwd"), true),
    ],
    features: ["command-substitution", "redirect-substitution"],
  },
  {
    text: "echo ${x:-'}'} \"${y:-'}\"",
    commands: [command(words("echo ${x:-'}'} \"${y:-'}\""))],
    features: ["parameter-expansion"],
  },
  {
    text: "files=($(ls *.txt) 'a b'); echo ${#files[@]}",
    commands: [
      command([word("files=($(ls *.txt) 'a b')")]),
      command(words("ls *.txt"), true),
      command(words("echo ${#files[@]}")),
    ],
    features: ["array-assignment", "command-substitution", "parameter-expansion"],
  },
  {
    text: "a+=(x) b[1]=y",
    commands: [command(words("a+=(x) b[1]=y"))],
    features: ["array-assignment"],
  },
  {
    text: "a[;b[;c[1]=(x);d[",
    commands: [
      command(words("a[")),
      command(words("b[")),
      command(words("c[1]=(x)")),
      command(words("d[")),
    ],
    features: ["array-assignment"],
  },
  {
    text: "rm !(keep) @(a|b) *(c) +(d) ?(e)",
    commands: [command(words("rm !(keep) @(a|b) *(c) +(d) ?(e)"))],
    features: ["extended-glob"],
  },
  {
    text: "echo {a,b} {1..3} {} x{y}",
    commands: [command(words("echo {a,b} {1..3} {} x{y}"))],
    features: ["brace-expansion"],
  },
  {
    text: ">out rm a",
    commands: [command([redirect(">out"), word("rm"), word("a")])],
    features: [],
  },
  {
    text: "2>&1 rm a 2>/dev/null >>log <in <>rw >|clob &>all &>>all2 3<&0",
    commands: [
      command([
        redirect("2>&1"),
        word("rm"),
        word("a"),
        redirect("2>/dev/null"),
        redirect(">>log"),
        redirect("<in"),
        redirect("<>rw"),
        redirect(">|clob"),
        redirect("&>all"),
        redirect("&>>all2"),
        redirect("3<&0"),
      ]),
    ],
    features: [],
  },
  {
    text: "cat < in.txt > out.txt",
    commands: [command([word("cat"), redirect("< in.txt"), redirect("> out.txt")])],
    features: [],
  },
  {
    text: "echo a2>b",
    commands: [command([word("echo"), word("a2"), redirect(">b")])],
    features: [],
  },
  {
    text: "cat &>/dev/null",
    commands: [command([word("cat"), redirect("&>/dev/null")])],
    features: [],
  },
  {
    text: "if true; then R=rm; elif false; then ls; else pwd; fi; $R a",
    commands: [
      command(words("true"), true),
      command(words("R=rm"), true),
      command(words("false"), true),
      command(words("ls"), true),
      command(words("pwd"), true),
      command([word("$R", variable("R")), word("a")]),
    ],
    features: [],
  },
  {
    text: "while read l; do echo; done < f",
    commands: [
      command(words("read l"), true),
      command(words("echo"), true),
      command([redirect("< f")]),
    ],
    features: [],
  },
  {
    text: "until false; do :; done &",
    commands: [command(words("false"), true), command(words(":"), true)],
    features: [],
  },
  {
    text: 'for f in *.log $(rm a); do rm "$f"; done',
    commands: [
      command([], true, ["f"]),
      command(words("rm a"), true),
      command([word("rm"), word('"$f"', quoted("f"))], true),
    ],
    features: ["command-substitution"],
  },
  {
    text: "for x do rm; done",
    commands: [command([], true, ["x"]), command(words("rm"), true)],
    features: [],
  },
  {
    text: "for ((i=0; i<3; i++)); do rm $i; done",
    commands: [command([word("rm"), word("$i", variable("i"))], true)],
    features: [],
  },
  {
    text: "select x in a b\ndo rm; done",
    commands: [command([], true, ["x"]), command(words("rm"), true)],
    features: [],
  },
  {
    text: "case $x in (a|b) rm;; *) ls;& c) pwd;;& esac",
    commands: [command(words("rm"), true), command(words("ls"), true), command(words("pwd"), true)],
    features: ["case-command"],
  },
  {
    text: "case x\nin\n# c\na) rm\n;;\nesac",
    commands: [command(words("rm"), true)],
    features: ["case-command"],
  },
  {
    text: "{ rm a; } | cat",
    commands: [command(words("rm a"), true), command(words("cat"), true)],
    features: ["brace-group"],
  },
  {
    text: "( cd src && rm a ) || true",
    commands: [
      command(words("cd src"), true),
      command(words("rm a"), true),
      command(words("true"), true),
    ],
    features: [],
  },
  {
    text: "f() { rm a; }; f",
    commands: [command(words("rm a"), true), command(words("f"))],
    features: ["brace-group", "function-definition"],
  },
  {
    text: "f ( ) ( rm a )",
    commands: [command(words("rm a"), true)],
    features: ["function-definition"],
  },
  {
    text: "function f { rm a; }",
    commands: [command(words("rm a"), true)],
    features: ["brace-group", "function-definition"],
  },
  {
    text: "function f() { rm a; }",
    commands: [command(words("rm a"), true)],
    features: ["brace-group", "function-definition"],
  },
  {
    text: "! rm a",
    commands: [command(words("rm a"))],
    features: [],
  },
  {
    text: "time -p rm a",
    commands: [command(words("time -p rm a"))],
    features: [],
  },
  {
    text: "time -- rm a",
    commands: [command(words("time -- rm a"))],
    features: [],
  },
  {
    text: "time { rm a; }",
    commands: [command(words("rm a"), true)],
    features: ["brace-group"],
  },
  {
    text: "time ! rm a",
    commands: [command(words("time rm a"))],
    features: [],
  },
  {
    text: '[[ $x =~ ^(a|b)$ && -f "a b" ]] && rm a',
    commands: [
      command([
        word("[["),
        word("$x", variable("x")),
        word("=~"),
        word("^(a|b)$"),
        word("&&"),
        word("-f"),
        word('"a b"'),
        word("]]"),
      ]),
      command(words("rm a"), true),
    ],
    features: [],
  },
  {
    text: "[[ $(rm a) ]]",
    commands: [command([word("[["), word("$(rm a)"), word("]]")]), command(words("rm a"), true)],
    features: ["command-substitution"],
  },
  {
    text: "R=rm; (R=ls); $R a",
    commands: [
      command(words("R=rm")),
      command(words("R=ls"), true),
      command([word("$R", variable("R")), word("a")]),
    ],
    features: [],
  },
  {
    text: "R=rm | true; $R a",
    commands: [
      command(words("R=rm"), true),
      command(words("true"), true),
      command([word("$R", variable("R")), word("a")]),
    ],
    features: [],
  },
  {
    text: "R=rm & $R a",
    commands: [command(words("R=rm"), true), command([word("$R", variable("R")), word("a")])],
    features: [],
  },
  {
    text: "true && R=rm; $R a",
    commands: [
      command(words("true")),
      command(words("R=rm"), true),
      command([word("$R", variable("R")), word("a")]),
    ],
    features: [],
  },
  {
    text: "sudo \\\n  rm -rf build",
    commands: [command(words("sudo rm -rf build"))],
    features: [],
  },
  {
    text: "\\\nrm a",
    commands: [command(words("rm a"))],
    features: ["line-continuation"],
  },
  {
    text: "ls;\\\nls",
    commands: [command(words("ls")), command(words("ls"))],
    features: ["line-continuation"],
  },
  {
    text: "r\\\nm a",
    commands: [command(words("r\\\nm a"))],
    features: ["line-continuation"],
  },
  {
    text: 'echo "a\\\nb"',
    commands: [command(words('echo "a\\\nb"'))],
    features: ["line-continuation"],
  },
  {
    text: 'echo $x "$y" $1 $? $$ \'$z\' $ a$b "a $c"',
    commands: [
      command([
        word("echo"),
        word("$x", variable("x")),
        word('"$y"', quoted("y")),
        word("$1", variable("1")),
        word("$?", variable("?")),
        word("$$", variable("$")),
        word("'$z'"),
        word("$"),
        word("a$b", variable("b")),
        word('"a $c"', quoted("c")),
      ]),
    ],
    features: [],
  },
  {
    text: '[[ $x == a && -f "$y" ]] && rm a',
    commands: [
      command([
        word("[["),
        word("$x", variable("x")),
        word("=="),
        word("a"),
        word("&&"),
        word("-f"),
        word('"$y"', quoted("y")),
        word("]]"),
      ]),
      command(words("rm a"), true),
    ],
    features: [],
  },
  {
    text: "[[ (a) ]]",
    commands: [command(words("[[ (a) ]]"))],
    features: [],
  },
  {
    text: "case $x in a) ls;; esac",
    commands: [command(words("ls"), true)],
    features: ["case-command"],
  },
  {
    text: "{ ls; } > out",
    commands: [command(words("ls"), true), command([redirect("> out")])],
    features: ["brace-group"],
  },
  {
    text: "f() ( ls )",
    commands: [command(words("ls"), true)],
    features: ["function-definition"],
  },
  {
    text: "function f { ls; }",
    commands: [command(words("ls"), true)],
    features: ["brace-group", "function-definition"],
  },
  {
    text: "function f () { ls; }",
    commands: [command(words("ls"), true)],
    features: ["brace-group", "function-definition"],
  },
  {
    text: "echo $(( x + 1 )) $((1+2))",
    commands: [command([word("echo"), word("$(( x + 1 ))"), word("$((1+2))")])],
    features: ["arithmetic-name"],
  },
  {
    text: "echo $(echo $x)",
    commands: [
      command([word("echo"), word("$(echo $x)")]),
      command([word("echo"), word("$x", variable("x"))], true),
    ],
    features: ["command-substitution"],
  },
  {
    text: "cat <<EOF\n$x\nEOF",
    commands: [command([word("cat"), redirect("<<EOF")])],
    features: ["expanding-heredoc"],
  },
  {
    text: "R=$HOME; echo $-",
    commands: [
      command([word("R=$HOME", variable("HOME"))]),
      command([word("echo"), word("$-", variable("-"))]),
    ],
    features: [],
  },
  {
    text: "case x in a) ls; esac",
    commands: [command(words("ls"), true)],
    features: ["case-command"],
  },
  {
    text: "case x in a) ls;; esac;ls",
    commands: [command(words("ls"), true), command(words("ls"))],
    features: ["case-command"],
  },
  {
    text: "cat <<EOF\nabc",
    commands: [command([word("cat"), redirect("<<EOF")])],
    features: ["expanding-heredoc"],
  },
  {
    text: "cat <<-EOF\n\tabc\n\tEOF\nls",
    commands: [command([word("cat"), redirect("<<-EOF")]), command(words("ls"))],
    features: ["expanding-heredoc"],
  },
  {
    text: "cat <<$'EOF'\nx\nEOF\nrm a",
    commands: [command([word("cat"), redirect("<<$'EOF'")]), command(words("rm a"))],
    features: ["quoted-dollar"],
  },
  {
    text: 'cat <<$"EOF"\nx\nEOF\nrm a',
    commands: [command([word("cat"), redirect('<<$"EOF"')]), command(words("rm a"))],
    features: ["quoted-dollar"],
  },
  {
    text: "cat <<'E\\F'\nE\\F\nrm a",
    commands: [command([word("cat"), redirect("<<'E\\F'")]), command(words("rm a"))],
    features: [],
  },
  {
    text: 'cat <<"E\\F\\"\\\n"G\\H\nE\\F"GH\nrm a',
    commands: [command([word("cat"), redirect('<<"E\\F\\"\\\n"G\\H')]), command(words("rm a"))],
    features: ["line-continuation"],
  },
  {
    text: "cat <<E\\\nOF\n$(rm a)\nEOF\nrm b",
    commands: [
      command([word("cat"), redirect("<<E\\\nOF")]),
      command(words("rm a"), true),
      command(words("rm b")),
    ],
    features: ["command-substitution", "expanding-heredoc", "line-continuation"],
  },
  {
    text: "cat <<EOF\nx\\\nEOF\nEO\\\nF\nrm a",
    commands: [command([word("cat"), redirect("<<EOF")]), command(words("rm a"))],
    features: ["expanding-heredoc"],
  },
  {
    text: "cat <<EOF\nx\\\\\nEOF\nrm a",
    commands: [command([word("cat"), redirect("<<EOF")]), command(words("rm a"))],
    features: ["expanding-heredoc"],
  },
  {
    text: "cat <<A $(ls\npwd)\nx\nA\nrm a",
    commands: [
      command([word("cat"), redirect("<<A"), word("$(ls\npwd)")]),
      command(words("ls"), true),
      command(words("pwd"), true),
      command(words("rm a")),
    ],
    features: ["command-substitution", "expanding-heredoc"],
  },
  {
    text: "{ { a; } }; if (b) then { c; } elif [[ d ]] then (e) else (f) fi",
    commands: [
      command(words("a"), true),
      command(words("b"), true),
      command(words("c"), true),
      command(words("[[ d ]]"), true),
      command(words("e"), true),
      command(words("f"), true),
    ],
    features: ["brace-group"],
  },
  {
    text: "while (a) do { b; } done; case x in x) (c) esac",
    commands: [command(words("a"), true), command(words("b"), true), command(words("c"), true)],
    features: ["brace-group", "case-command"],
  },
  {
    text: "{ a | b & c; }; d",
    commands: [
      command(words("a"), true),
      command(words("b"), true),
      command(words("c"), true),
      command(words("d")),
    ],
    features: ["brace-group"],
  },
  {
    text: "x=$(cat <<EOF\nEOFX\nEOF\n); (cat <<EOF\nEOF)\nEOF\n)",
    commands: [
      command([word("x=$(cat <<EOF\nEOFX\nEOF\n)")]),
      command([word("cat"), redirect("<<EOF")], true),
      command([word("cat"), redirect("<<EOF")], true),
    ],
    features: ["expanding-heredoc", "heredoc-in-substitution"],
  },
  {
    text: "echo done fi",
    commands: [command(words("echo done fi"))],
    features: [],
  },
  {
    text: "{fd}>/dev/null rm a; {b[1]}<in rm b; {1c}>out",
    commands: [
      command([redirect("{fd}>/dev/null"), word("rm"), word("a")]),
      command([redirect("{b[1]}<in"), word("rm"), word("b")]),
      command([word("{1c}"), redirect(">out")]),
    ],
    features: [],
  },
  {
    text: "!(rm a)",
    commands: [command(words("rm a"), true)],
    features: ["extended-glob"],
  },
];

for (const { text, commands, features } of ROWS) {
  test(`reads the commands and features of ${JSON.stringify(text)}`, () => {
    // act
    const shellText = lexShell(text);

    // assert
    assert.deepStrictEqual(
      { commands: shellText.commands, features: [...shellText.features].sort() },
      { commands, features },
    );
  });
}

for (const text of [
  "printf 'unterminated && npm test",
  'echo "a',
  "echo $(date",
  "echo `pwd",
  "echo ${x",
  "echo $'x",
  "echo $((1+2)",
  "echo $((echo a); (echo b))",
  "(echo",
  "echo )",
  "echo (a)",
  "f (a)",
  "echo a ()",
  ">x ()",
  "a;;",
  "{ echo;",
  "fi",
  "}",
  "if true; then echo",
  "case x",
  "case ;",
  "case x of",
  "case x in a) ls;;",
  "case x in ;; esac",
  "for ;",
  "for x in a & b; do :; done",
  "function ;",
  "function f ( x )",
  "x=(a",
  "x=(a;b)",
  "rm !(keep",
  "[[ -f a",
  "[[ ; ]]",
  "echo >",
  "cat <(ls",
  "(( 1 + 2",
  "{ (ls) >out }",
  "{ (ls) x }",
]) {
  test(`cannot read ${JSON.stringify(text)}, which the shell cannot run either`, () => {
    // act and assert
    assert.throws(() => lexShell(text), new Error("a command cannot be read"));
  });
}

test("reads seven nested command substitutions and refuses the eighth", () => {
  // arrange
  const seven = `${"$(".repeat(7)}echo${")".repeat(7)}`;
  const eight = `${"$(".repeat(8)}echo${")".repeat(8)}`;

  // act
  const commands = lexShell(seven).commands.length;

  // assert
  assert.strictEqual(commands, 8);
  assert.throws(() => lexShell(eight), new Error("max recursion depth exceeded"));
});

test("reads 63 nested subshells and refuses 64", () => {
  // arrange
  const deepest = `${"( ".repeat(63)}ls${" )".repeat(63)}`;
  const deeper = `${"( ".repeat(64)}ls${" )".repeat(64)}`;

  // act
  const commands = lexShell(deepest).commands;

  // assert
  assert.deepStrictEqual(commands, [command(words("ls"), true)]);
  assert.throws(() => lexShell(deeper), new Error("max nesting depth exceeded"));
});

for (const text of [
  "cat <<'EOF'\nrm a",
  'cat <<"EOF"\nrm a',
  "cat <<E\\OF\nrm a",
  "cat <<$EOF\nrm a",
  "cat <<$'E\\x4fF'\nEOF\nrm a",
  "echo $(cat <<EOF)\nrm a\nEOF",
  "cat <<$$'x'\nq\n$$x\nrm a\n$x",
  "cat <<$\\\n'x'\nq\nx\nrm a\n$x",
  "cat <<`'x'`\nq\n`'x'`\nrm a\n`x`",
  'cat <<$(e "x")\n$(rm a)\n$(e "x")\n$(e x)',
  "cat <<${x:-'y'}\n$(rm a)\n${x:-y}\n",
  "cat <<$['1']\n$(rm a)\n$[1]\n",
  "x=$(cat <<EOF\nhi\nEOF rm a)\nEOF\n)",
  "x=$(cat <<'EOF'\nq\nEOFX)\nrm a\ncat <<'EOF'\nq\nEOF\n)",
  "x=$( (cat <<EOF\nq\nEOF); rm a)\nEOF\n))",
]) {
  test(`refuses ${JSON.stringify(text)}, whose heredoc may end before the commands after it`, () => {
    // act and assert
    assert.throws(() => lexShell(text), new Error("a command cannot be read"));
  });
}

for (const text of ["echo ${ rm a; }", "echo ${\nrm a\n}", 'echo "${| rm a; }"']) {
  test(`refuses ${JSON.stringify(text)}, whose braces hold commands in bash 5.3`, () => {
    // act and assert
    assert.throws(() => lexShell(text), new Error("a command cannot be read"));
  });
}

test("reads 63 nested groups and refuses 64", () => {
  // arrange
  const deepest = `${"{ ".repeat(63)}ls${"; }".repeat(63)}`;
  const deeper = `${"{ ".repeat(64)}ls${"; }".repeat(64)}`;

  // act
  const commands = lexShell(deepest).commands;

  // assert
  assert.deepStrictEqual(commands, [command(words("ls"), true)]);
  assert.throws(() => lexShell(deeper), new Error("max nesting depth exceeded"));
});

test("reads more than 64 groups that follow one another", () => {
  // arrange
  const text = "{ ls; }; ".repeat(65);

  // act
  const commands = lexShell(text).commands;

  // assert
  assert.strictEqual(commands.length, 65);
});
