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
  // Let startup timers expire before checking job control on an idle terminal.
  await delay(500);
  const pid = Number(browser.info("#{pane_pid}"));
  assert.ok(Number.isInteger(pid) && pid > 1);
  await browser.press("C-z");
  await delay(250);
  if (browser.info("#{alternate_on}") === "0") process.kill(pid, "SIGCONT");
  await browser.wait("review-kit");
  assert.equal(browser.info("#{mouse_any_flag}"), "1");
  await browser.type("/");
  await browser.type("eview-ki");
  await browser.press("Home", "r", "End", "t");
  await browser.wait("⌕ review-kit");
  await browser.press("Enter", "Enter");
  await browser.wait("Marketplace: ");
  // A terminal can report both the key press and the key release.
  await browser.type("\x1b[13;1:3u");
  assert.match(browser.screen(), /Marketplace: /);
  await browser.press("Enter");
  await browser.wait("Scope:");
  await browser.wait("lspServers · unsupported");
  assert.doesNotMatch(browser.screen(), /^\s*Info\s*$/m);
  // Only Project scope has this marketplace, so the form opens on Configuration.
  await browser.press("Down", "Space", "Down", "Down", "Enter");
  await browser.wait("Installed review-kit.");
  assert.match(browser.screen(), /partially installed/);
  await browser.press("Escape");
  assert.doesNotMatch(browser.screen(), /Installed review-kit/);
  await browser.press("Right");
  await browser.wait("formatter");
  await browser.type("/");
  await browser.type("review-kit");
  await browser.press("Enter", "Space");
  await browser.wait("Disabled review-kit.");
  assert.match(browser.screen(), /◍ review-kit/);
  await browser.resize(19);
  await browser.wait("Resize to at least");
  await browser.press("Space");
  await browser.resize(32);
  await browser.wait("◍ review-kit");

  const pending = start("pending", "pending");
  await pending.wait("❯ Apply all pending changes");
  assert.match(pending.screen(), /Apply all pending changes\s*\n\s*Disable tool-10/);
  await pending.press("C-s");
  await pending.wait("❯ Apply Project changes");
  assert.doesNotMatch(pending.screen(), /Disable formatter/);
  await pending.press("Enter");
  await pending.wait("No pending changes in Project scope.");
  assert.doesNotMatch(pending.screen(), /Apply /);
  await pending.press("C-s");
  await pending.wait("Apply User changes");
  assert.match(pending.screen(), /Disable formatter/);

  await pending.press("Right", "Right", "Enter");
  await pending.wait("Effective: Off · default");
  await pending.press("Space", "Down", "Right", "Enter", "Space");
  await pending.wait("Effective: Off · [project] Local");
  assert.match(pending.screen(), /Project +Inherit +❯ Off/);
  await pending.press("Space");
  await pending.wait("Effective: On · [user] Base");
  assert.match(pending.screen(), /Project +Inherit +❯ Inherit/);

  await pending.press("Escape", "Down", "Enter");
  await pending.wait("❯ All");
  await pending.press("Down", "Enter");
  await pending.wait("Imported from Claude Code into Project scope.");
  assert.match(pending.screen(), /❯ Import\s*\n/);

  await pending.press("Down", "Enter");
  await pending.wait("❯ All");
  await pending.press("Enter");
  await pending.wait("Reset Project and User?");
  assert.match(pending.screen(), /Delete saved plugin data before rebuilding/);
  await pending.press("Enter");
  await pending.wait("❯ All");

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
    "PASS suspend/resume, keyboard, key release, install, disable, scoped Apply, Autoapply inheritance, Import, Reset, feedback, paging, one-row mouse arrow, thumb drag, resize guard in a real terminal\n",
  );
} finally {
  run("stop");
}
