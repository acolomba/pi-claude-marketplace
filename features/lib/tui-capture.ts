/** @fileoverview Renders a PTY recording in Chromium and saves its diagnostic artifacts. */

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

import type { TuiSnapshot } from "./tui-screen.ts";
import type { Terminal } from "@xterm/xterm";

/** Saves a styled PNG, current screen, raw output, and ordered replay events at `prefix`. */
export async function captureTui(
  snapshot: TuiSnapshot,
  prefix: string,
  theme: "dark" | "light" = "dark",
): Promise<string> {
  await mkdir(path.dirname(prefix), { recursive: true });
  const { events, ...screen } = snapshot;
  await Promise.all([
    writeFile(`${prefix}.screen.json`, `${JSON.stringify(screen, null, 2)}\n`),
    writeFile(
      `${prefix}.events.jsonl`,
      events.map((event) => JSON.stringify(event)).join("\n") + "\n",
    ),
    writeFile(
      `${prefix}.ansi`,
      events.flatMap((event) => (event.kind === "output" ? [event.text] : [])).join(""),
    ),
  ]);
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1600, height: 1000 },
      deviceScaleFactor: 1,
    });
    await page.route("**/*", (route) => route.abort());
    await page.setContent('<html><body style="margin:0"><div id="terminal"></div></body></html>');
    await page.addStyleTag({
      path: fileURLToPath(import.meta.resolve("@xterm/xterm/css/xterm.css")),
    });
    await page.addScriptTag({ path: fileURLToPath(import.meta.resolve("@xterm/xterm")) });
    const rendered = await page.evaluate(
      async ({ events, theme }) => {
        // The installed UMD bundle exposes Terminal on the browser global.
        const api = globalThis as unknown as { Terminal: typeof Terminal };
        const terminal = new api.Terminal({
          allowProposedApi: true,
          cursorBlink: false,
          fontFamily: "monospace",
          fontSize: 14,
          theme:
            theme === "dark"
              ? { background: "#1e1e1e", foreground: "#d4d4d4" }
              : { background: "#ffffff", foreground: "#222222" },
        });
        const container = document.getElementById("terminal");
        if (container === null) {
          throw new Error("Terminal container is missing.");
        }

        terminal.open(container);
        terminal.focus();
        for (const event of events) {
          if (event.kind === "resize") {
            terminal.resize(event.columns, event.rows);
          } else if (event.kind === "output") {
            await new Promise<void>((resolve) => {
              terminal.write(event.text, resolve);
            });
          }
        }

        await document.fonts.ready;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              resolve();
            }),
          ),
        );
        const buffer = terminal.buffer.active;
        return {
          columns: terminal.cols,
          rows: terminal.rows,
          lines: Array.from({ length: terminal.rows }, (_, row) =>
            (
              buffer.getLine(buffer.baseY + row)?.translateToString(true, 0, terminal.cols) ?? ""
            ).replace(/ +$/u, ""),
          ),
          cursor: { column: buffer.cursorX, row: buffer.cursorY },
        };
      },
      { events, theme },
    );
    assert.deepStrictEqual(
      rendered,
      screen,
      "Browser replay differs from the asserted terminal screen",
    );
    const png = `${prefix}.png`;
    await page.locator(".xterm-screen").screenshot({ path: png });
    return png;
  } finally {
    await browser.close();
  }
}
