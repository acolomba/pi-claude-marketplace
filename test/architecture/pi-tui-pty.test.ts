/** @fileoverview Checks real PTY input, dimensions, resize signals, and EOF cleanup. */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { killProcessGroup } from "../../features/lib/pi-rpc.ts";

test("relays large input while the PTY child echoes it", { timeout: 15_000 }, async (t) => {
  // arrange
  const text = "abcd界".repeat(40_000);
  const expected = Buffer.from(text);
  const program = `
import os, tty
tty.setraw(0)
os.write(1, b"READY\\n")
remaining = ${expected.length}
while remaining:
    data = os.read(0, min(4096, remaining))
    remaining -= len(data)
    view = memoryview(data)
    while view:
        view = view[os.write(1, view):]
`;
  const child = spawn(
    "python3",
    [
      fileURLToPath(new URL("../../features/lib/pi-tui-pty.py", import.meta.url)),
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
  const timeout = new Promise<never>((_, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("large input relay timed out"));
    }, 5_000);
    t.after(() => {
      clearTimeout(timer);
    });
  });
  const output: Buffer[] = [];
  const marker = Buffer.from("READY\n");
  let received = Buffer.alloc(0);
  const ready = new Promise<void>((resolve, reject) => {
    child.stdout.on("data", (chunk: Buffer) => {
      if (received.length < marker.length) {
        received = Buffer.concat([received, chunk]);
        if (received.length >= marker.length) {
          if (!received.subarray(0, marker.length).equals(marker)) {
            reject(new Error("missing readiness marker"));
            return;
          }

          output.push(received.subarray(marker.length));
          resolve();
        }
      } else {
        output.push(chunk);
      }
    });
  });
  await Promise.race([ready, timeout]);
  child.stderr.resume();
  const closed = once(child, "close");

  // act
  child.stdin.write(`${JSON.stringify({ type: "input", text })}\n`);
  await Promise.race([closed, timeout]);

  // assert
  assert.deepStrictEqual(Buffer.concat(output), expected);
});

test(
  "terminates a non-reading PTY child on EOF with queued input",
  { timeout: 15_000 },
  async (t) => {
    // arrange
    const program = "import os, time, tty; tty.setraw(0); os.write(1, b'READY\\n'); time.sleep(60)";
    const child = spawn(
      "python3",
      [
        fileURLToPath(new URL("../../features/lib/pi-tui-pty.py", import.meta.url)),
        "--",
        "python3",
        "-u",
        "-c",
        program,
      ],
      { detached: true, stdio: ["pipe", "pipe", "pipe"] },
    );
    const output = createInterface({ input: child.stdout });
    const errors = createInterface({ input: child.stderr });
    t.after(() => {
      killProcessGroup(child);
      output.close();
      errors.close();
    });
    const timeout = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("EOF shutdown timed out"));
      }, 5_000);
      t.after(() => {
        clearTimeout(timer);
      });
    });
    const readiness = await Promise.race([errors[Symbol.asyncIterator]().next(), timeout]);
    const match = /^PI_TUI_PTY_READY child=(\d+) isatty=true$/u.exec(readiness.value ?? "");
    assert.ok(match, `missing child PID: ${String(readiness.value)}`);
    const pid = Number(match[1]);
    assert.strictEqual(
      (await Promise.race([output[Symbol.asyncIterator]().next(), timeout])).value,
      "READY",
    );
    assert.doesNotThrow(() => process.kill(pid, 0));
    const closed = once(child, "close");

    // act
    child.stdin.end(`${JSON.stringify({ type: "input", text: "x".repeat(280_000) })}\n`);
    await Promise.race([closed, timeout]);

    // assert
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
  },
);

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
    const errors = createInterface({ input: child.stderr });
    t.after(() => {
      reader.close();
      errors.close();
    });
    const lines = reader[Symbol.asyncIterator]();
    const readiness = await errors[Symbol.asyncIterator]().next();
    const match = /^PI_TUI_PTY_READY child=(\d+) isatty=true$/u.exec(readiness.value ?? "");
    assert.ok(match, `missing child PID: ${String(readiness.value)}`);
    const pid = Number(match[1]);
    const initial = await lines.next();
    assert.doesNotThrow(() => process.kill(pid, 0));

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
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
  },
);
