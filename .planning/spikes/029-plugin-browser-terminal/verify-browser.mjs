import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { chromium } from "playwright";
const browser = await chromium.launch({
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1250, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = process.argv[2] || "http://127.0.0.1:51913";
const lines = () =>
  page.evaluate(() =>
    Array.from(
      { length: terminal.rows },
      (_, i) =>
        terminal.buffer.active.getLine(terminal.buffer.active.baseY + i)?.translateToString(true) ||
        "",
    ).join("\n"),
  );
async function wait(text) {
  await page.waitForFunction(
    (text) =>
      Array.from(
        { length: terminal.rows },
        (_, i) =>
          terminal.buffer.active
            .getLine(terminal.buffer.active.baseY + i)
            ?.translateToString(true) || "",
      )
        .join("\n")
        .includes(text),
    text,
  );
}
async function press(key) {
  await page.keyboard.press(key);
  await page.waitForTimeout(80);
}
try {
  await page.goto(base);
  await wait("review-kit");
  await press("/");
  await page.keyboard.type("review-kit");
  await press("Enter");
  await press("Enter");
  await wait("Plugin details");
  await press("Enter");
  await wait("Scope:");
  await press("ArrowDown");
  await press("ArrowDown");
  await press("Space");
  await press("ArrowDown");
  await press("ArrowDown");
  await press("ArrowDown");
  await press("Enter");
  await wait("Install completed.");
  assert.match(await lines(), /partially installed/);
  await press("Escape");
  assert.doesNotMatch(await lines(), /Install completed/);
  await press("ArrowRight");
  await wait("Installed");
  assert.match(await lines(), /formatter/);
  await press("/");
  await page.keyboard.type("review-kit");
  await press("Enter");
  await press("Space");
  await wait("Disable completed.");
  assert.match(await lines(), /◍ review-kit/);
  await page.click('[data-start="messages"]');
  await wait("Messages (100+)");
  const first = await lines();
  await press("PageDown");
  assert.notEqual(await lines(), first);
  const geometry = await page.locator(".xterm-screen").boundingBox();
  const cellWidth = geometry.width / 100,
    cellHeight = geometry.height / 32;
  const before = await lines();
  const beforeRange = before.match(/(\d+)–(\d+) of 105/);
  assert.ok(beforeRange);
  // Scrollbar down arrow is at the last list row, immediately above range.
  const screenLines = before.split("\n");
  const arrowRow = screenLines.findIndex((l) => l.trimEnd().endsWith("↓"));
  assert.ok(arrowRow > 0);
  await page.mouse.click(geometry.x + 96.5 * cellWidth, geometry.y + (arrowRow + 0.5) * cellHeight);
  await page.waitForTimeout(160);
  const afterRange = (await lines()).match(/(\d+)–(\d+) of 105/);
  assert.equal(Number(afterRange[1]), Number(beforeRange[1]) + 1);
  // Drag the actual terminal scrollbar thumb to the bottom.
  const current = (await lines()).split("\n");
  const thumbRow = current.findIndex((l) => l.trimEnd().endsWith("┃"));
  await page.mouse.move(geometry.x + 96.5 * cellWidth, geometry.y + (thumbRow + 0.5) * cellHeight);
  await page.mouse.down();
  await page.mouse.move(geometry.x + 96.5 * cellWidth, geometry.y + (arrowRow - 0.5) * cellHeight, {
    steps: 8,
  });
  await page.mouse.up();
  await page.waitForTimeout(160);
  assert.match(await lines(), /–105 of 105/);
  for (const rows of [24, 40, 32]) {
    await page.fill("#rows", String(rows));
    await page.click("#resize");
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => terminal.rows), rows);
    assert.match(await lines(), /of 105/);
  }
  await page
    .locator(".xterm-screen")
    .screenshot({ path: "/private/tmp/prototype-terminal-verified.png" });
  assert.deepEqual(errors, []);
  process.stdout.write(
    "PASS actual xterm keyboard, install, disable, feedback, paging, one-row mouse arrow, thumb drag, resizing; no browser errors\n",
  );
} finally {
  const id = await page.evaluate(() => window.sessionId);
  if (id) await fetch(base + "/stop?id=" + id, { method: "POST" });
  await browser.close();
}
