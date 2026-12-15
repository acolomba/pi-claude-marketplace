/** @fileoverview JSON-lines controls for a disposable real-Pi terminal. */

import assert from "node:assert/strict";
import path from "node:path";
import { createInterface } from "node:readline";

import { captureTui } from "../features/lib/tui-capture.ts";
import { startTuiFixture } from "../features/lib/tui-fixture.ts";

const keys = new Map([
  ["up", "\u001b[A"],
  ["down", "\u001b[B"],
  ["left", "\u001b[D"],
  ["right", "\u001b[C"],
  ["enter", "\r"],
  ["escape", "\u001b"],
  ["tab", "\t"],
  ["backspace", "\u007f"],
  ["ctrl-c", "\u0003"],
]);
const artifacts = path.resolve(process.argv[2] ?? "tmp/tui-harness");
const input = createInterface({ input: process.stdin, terminal: false });
let fixture;
let theme = "dark";

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => input.close());
}

async function request(command) {
  if (command.op === "start") {
    assert.equal(fixture, undefined, "A fixture is already running.");
    theme = command.theme ?? "dark";
    assert.ok(theme === "light" || theme === "dark", "Theme must be light or dark.");
    fixture = await startTuiFixture(theme);
    return { marketplace: fixture.marketplace, sandbox: fixture.sandbox, artifacts };
  }

  assert.ok(fixture, "Send start first.");
  const { tui } = fixture;
  switch (command.op) {
    case "type":
      assert.equal(typeof command.text, "string");
      tui.typeText(command.text.replaceAll("{marketplace}", fixture.marketplace));
      break;
    case "key": {
      const key = keys.get(command.key);
      assert.ok(key, "Unknown key.");
      tui.typeText(key);
      break;
    }

    case "resize":
      await tui.resize(command.columns, command.rows);
      break;
    case "wait":
      assert.equal(typeof command.text, "string");
      await tui.waitForScreen(
        (lines) => lines.some((line) => line.includes(command.text)),
        20_000,
        command.text,
      );
      break;
    case "screen":
      break;
    case "capture":
      assert.match(command.name, /^[a-z0-9][a-z0-9-]*$/u);
      return {
        png: await captureTui(await tui.snapshot(), path.join(artifacts, command.name), theme),
      };
    case "stop":
      await fixture.close();
      fixture = undefined;
      return { stopped: true };
    default:
      throw new Error(`Unknown operation: ${command.op}`);
  }

  const { events: _events, ...screen } = await tui.snapshot();
  return screen;
}

try {
  for await (const line of input) {
    try {
      process.stdout.write(
        `${JSON.stringify({ ok: true, result: await request(JSON.parse(line)) })}\n`,
      );
    } catch (error) {
      process.stdout.write(`${JSON.stringify({ ok: false, error: error.message })}\n`);
    }
  }
} finally {
  await fixture?.close();
}
