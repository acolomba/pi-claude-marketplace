/** Drives the prototype in a real terminal, on a tmux server of study.sh. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const study = fileURLToPath(
  new URL("../../../.agents/skills/claude-tui-alignment/scripts/study.sh", import.meta.url),
);
const prototype = fileURLToPath(new URL("./terminal.mjs", import.meta.url));
// A server of its own, so a study that is already running stays untouched.
const env = { ...process.env, TUI_STUDY_NAME: `tui-prototype-${process.pid}` };
const run = (...args) => execFileSync(study, args, { env, encoding: "utf8" });
const tmux = (...args) => run("tmux", ...args);

function start(session, scenario) {
  tmux(
    "new-session",
    "-d",
    "-s",
    session,
    "-x",
    "100",
    "-y",
    "32",
    process.execPath,
    prototype,
    scenario,
  );
  const target = ["-t", session];
  const screen = () => tmux("capture-pane", "-p", ...target);
  return {
    screen,
    async wait(expected) {
      const deadline = Date.now() + 10_000;
      while (!screen().includes(expected)) {
        assert.ok(Date.now() < deadline, `No "${expected}" on this screen:\n${screen()}`);
        await delay(50);
      }
    },
    async press(...keys) {
      for (const key of keys) {
        tmux("send-keys", ...target, key);
        await delay(80);
      }
    },
    async type(text) {
      tmux("send-keys", ...target, "-l", text);
      await delay(80);
    },
    async resize(rows) {
      tmux("resize-window", ...target, "-x", "100", "-y", String(rows));
      await delay(200);
    },
    info: (format) => tmux("display-message", "-p", ...target, format).trim(),
  };
}

const range = (screen) => {
  const match = /(\d+)–(\d+) of 105/.exec(screen);
  assert.ok(match, `No message range on this screen:\n${screen}`);
  return { first: Number(match[1]), last: Number(match[2]) };
};
/** The 1-based terminal row whose last character is the glyph. */
const rowEndingWith = (screen, glyph) => {
  const row = screen.split("\n").findIndex((line) => line.trimEnd().endsWith(glyph)) + 1;
  assert.ok(row > 0, `No row ends with ${glyph} on this screen:\n${screen}`);
  return row;
};
const SCROLLBAR_COLUMN = 97;
const mouse = (button, row, end = "M") => `\x1b[<${button};${SCROLLBAR_COLUMN};${row}${end}`;

try {
  const browser = start("browser", "mixed");
  await browser.wait("review-kit");
  await browser.type("/");
  await browser.type("review-kit");
  await browser.press("Enter", "Enter");
  await browser.wait("Plugin details");
  await browser.press("Enter");
  await browser.wait("Scope:");
  await browser.press("Down", "Down", "Space", "Down", "Down", "Down", "Enter");
  await browser.wait("Install completed.");
  assert.match(browser.screen(), /partially installed/);
  await browser.press("Escape");
  assert.doesNotMatch(browser.screen(), /Install completed/);
  await browser.press("Right");
  await browser.wait("formatter");
  await browser.type("/");
  await browser.type("review-kit");
  await browser.press("Enter", "Space");
  await browser.wait("Disable completed.");
  assert.match(browser.screen(), /◍ review-kit/);

  const messages = start("messages", "messages");
  await messages.wait("Messages (100+)");
  assert.equal(messages.info("#{mouse_any_flag}"), "1");
  const firstPage = range(messages.screen());
  await messages.press("NPage");
  const secondPage = range(messages.screen());
  assert.ok(secondPage.first > firstPage.first);

  // The down arrow is the last row of the scrollbar.
  const arrowRow = rowEndingWith(messages.screen(), "↓");
  await messages.type(mouse(0, arrowRow) + mouse(0, arrowRow, "m"));
  assert.equal(range(messages.screen()).first, secondPage.first + 1);

  const thumbRow = rowEndingWith(messages.screen(), "┃");
  await messages.type(mouse(0, thumbRow));
  for (let row = thumbRow + 1; row < arrowRow; row++) {
    await messages.type(mouse(32, row));
  }
  await messages.type(mouse(0, arrowRow - 1, "m"));
  assert.equal(range(messages.screen()).last, 105);

  for (const rows of [24, 40, 32]) {
    await messages.resize(rows);
    assert.equal(messages.info("#{window_height}"), String(rows));
    range(messages.screen());
  }

  process.stdout.write(
    "PASS keyboard, install, disable, feedback, paging, one-row mouse arrow, thumb drag, resizing in a real terminal\n",
  );
} finally {
  run("stop");
}
