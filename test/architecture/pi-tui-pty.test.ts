/** @fileoverview Checks real PTY input, dimensions, resize signals, and EOF cleanup. */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { killProcessGroup } from "../../features/lib/pi-rpc.ts";

test(
  "relays Unicode input, changes the real PTY size, and exits on stdin EOF",
  { timeout: 10_000 },
  async (t) => {
    // arrange
    const program = `
import os, signal, tty
tty.setraw(0)
def size(*args):
    columns, rows = os.get_terminal_size(0)
    print(f"{columns}x{rows}", flush=True)
signal.signal(signal.SIGWINCH, size)
size()
while True:
    print(os.read(0, 1024).hex(), flush=True)
`;
    const child = spawn(
      "python3",
      [
        fileURLToPath(new URL("../../features/lib/pi-tui-pty.py", import.meta.url)),
        "--columns",
        "120",
        "--rows",
        "40",
        "--",
        "python3",
        "-u",
        "-c",
        program,
      ],
      { detached: true, stdio: ["pipe", "pipe", "pipe"] },
    );
    t.after(() => {
      killProcessGroup(child);
    });
    const closed = once(child, "close");
    const reader = createInterface({ input: child.stdout });
    t.after(() => {
      reader.close();
    });
    const lines = reader[Symbol.asyncIterator]();
    const initial = await lines.next();

    // act
    child.stdin.write('{"type":"input","text":"pi');
    child.stdin.write('界"}\n');
    const echoed = await lines.next();
    child.stdin.write('{"type":"resize","columns":80,"rows":24}\n');
    const resized = await lines.next();
    child.stdin.end();
    await closed;

    // assert
    assert.strictEqual(initial.value, "120x40");
    assert.strictEqual(echoed.value, "7069e7958c");
    assert.strictEqual(resized.value, "80x24");
    assert.strictEqual((await lines.next()).done, true);
  },
);
