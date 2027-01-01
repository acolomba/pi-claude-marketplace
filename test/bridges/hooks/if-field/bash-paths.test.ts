import assert from "node:assert/strict";
import { test } from "node:test";

import { literalBashPaths } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts";

for (const { command, reads, writes } of [
  {
    command: 'cat -n - safe "private file" -- -name',
    reads: ["safe", "private file", "-name"],
    writes: [],
  },
  {
    command: "head -q -n 3 'one file' two; tail -c+8 end",
    reads: ["one file", "two", "end"],
    writes: [],
  },
  { command: "head --bytes=2 short; tail --lines +4 long", reads: ["short", "long"], writes: [] },
  { command: "cat -- -n -; head -10 notes", reads: ["-n", "notes"], writes: [] },
  {
    command: "X=y ca't' a\\ b 'c\\d' \"e\\f\" g\\\\h",
    reads: ["a b", "c\\d", "e\\f", "g\\h"],
    writes: [],
  },
  {
    command: 'cat "*.log" \\? \'$file\' "a\\$b"',
    reads: ["*.log", "?", "$file", "a$b"],
    writes: [],
  },
  { command: "cat '' $file *.log a? [ab] {a,b} ~/x $(date) known", reads: ["known"], writes: [] },
  { command: 'head -n "$count" -- report', reads: ["report"], writes: [] },
  { command: "cat split\\\nfile", reads: ["splitfile"], writes: [] },
  { command: "cat \"a'b\" 'a\"b'", reads: ["a'b", 'a"b'], writes: [] },
  { command: "$program secret 2>err", reads: [], writes: ["err"] },
  {
    command: "cat before; cd sub && cat after /fixed >out",
    reads: ["before", "/fixed"],
    writes: [],
  },
  { command: "cat --unknown arg >out; head safe -X value", reads: ["safe"], writes: ["out"] },
  {
    command: 'head -n 2 2>errors input | tee -a first "last copy"',
    reads: ["input"],
    writes: ["errors", "first", "last copy"],
  },
  { command: "tee -; tee -- -", reads: [], writes: ["-", "-"] },
  { command: "tee --append -- -log other", reads: [], writes: ["-log", "other"] },
  {
    command: "sort <in > out 2>>'error log'; < more >>log",
    reads: ["in", "more"],
    writes: ["out", "error log", "log"],
  },
  { command: "printf ok >$output 2>trace; cat < *.txt fixed", reads: ["fixed"], writes: ["trace"] },
  { command: "cat <<EOF >out\ncat secret\nEOF\n", reads: [], writes: ["out"] },
]) {
  test("finds the literal files in " + JSON.stringify(command), () => {
    // arrange
    const expectedPaths = { Read: reads, Edit: writes };

    // act
    const paths = literalBashPaths(command);

    // assert
    assert.deepStrictEqual(paths, expectedPaths);
  });
}

for (const command of [
  "cat < /dev/null 2>/dev/null >>'/dev/null'",
  "cat 2>&1 <&3 <<<file",
  "cat <<A <<B\nfirst\nA\ncat secret >out\nB\n",
  "echo 'cat secret >out' \"<input\"",
  "sh -c 'cat secret >out'",
  "head --unrecognized path; tee -x value",
  "cat <(printf data) `date`",
  "cat file 'unclosed",
  'tee >"unclosed',
  "head file >",
  "hide() { cat file; }",
  "pushd sub; cat input; popd; tee out",
  "cat -; tail --bytes 8",
]) {
  test("finds no literal file in " + JSON.stringify(command), () => {
    // arrange
    const expectedPaths = { Read: [], Edit: [] };

    // act
    const paths = literalBashPaths(command);

    // assert
    assert.deepStrictEqual(paths, expectedPaths);
  });
}
