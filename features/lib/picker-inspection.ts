/** @fileoverview Observe terminal inspections without reading their values. */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { constants, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { link, lstat, open, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { getCallSites, promisify } from "node:util";
import { promiseHooks } from "node:v8";
import { isMainThread } from "node:worker_threads";

import { hasTuiFrame } from "./pi-tui.ts";

import type { PickerTerminal } from "./plugin-picker.ts";

/** Only the terminal child imports this module with the observer parameter. */
export function inspectionObserver(directory: string): string {
  const url = new URL(import.meta.url);
  url.searchParams.set("observer", path.basename(directory));
  return "--import=" + url.href;
}

function observe(file: string): void {
  const reads = new WeakMap<object, number>();
  let finish: (() => void) | undefined;
  let count = 0;
  let events = "";

  // A promise hook cannot itself create promises. Publish a whole trace per event.
  function record(event: string): void {
    events += event + "\n";
    writeFileSync(file + ".tmp", events);
    renameSync(file + ".tmp", file);
  }

  promiseHooks.createHook({
    init(promise, parent?: Promise<unknown>) {
      if (parent === undefined) {
        return;
      }

      const caller = getCallSites(2)[1];
      if (
        caller?.functionName !== "inspect" ||
        !caller.scriptName.endsWith("/edge/browser/plugin-browser.ts")
      ) {
        return;
      }

      // finally returns its own promise. Only this one settles after the callback.
      if (new Error().stack?.includes("at Promise.finally (<anonymous>)")) {
        reads.set(promise, ++count);
        if (count === 3 && existsSync(path.join(path.dirname(file), "pipe"))) {
          finish = holdRefresh(path.dirname(file), record);
        }

        record("start " + String(count));
      }
    },
    settled(promise) {
      const ordinal = reads.get(promise);
      if (ordinal !== undefined) {
        if (ordinal === 3) {
          finish?.();
        }

        record("settle " + String(ordinal));
      }
    },
  });
}

const observerDirectory = new URL(import.meta.url).searchParams.get("observer");
if (isMainThread && observerDirectory && /^picker-[A-Za-z0-9]+$/u.test(observerDirectory)) {
  observe(path.join(process.cwd(), observerDirectory, "order"));
}

// The form has already inspected the detail and the offer. Only the third
// inspection may see the pipe. No list read or write can open it earlier.
function holdRefresh(directory: string, record: (event: string) => void): (() => void) | undefined {
  const storage = path.join(process.cwd(), ".pi", "pi-claude-marketplace");
  const state = JSON.parse(readFileSync(path.join(storage, "state.json"), "utf8")) as {
    marketplaces: { tools: { plugins: Record<string, unknown> } };
  };
  if (!state.marketplaces.tools.plugins.app || existsSync(path.join(storage, ".state-lock"))) {
    record("premature 3");
    return undefined;
  }

  record("commit 3");
  record("unlock 3");
  renameSync(path.join(directory, "pipe"), manifest(homedir()));
  // Pi installed its synchronous stdin handler before this inspection.
  function acknowledge(data: string): void {
    if (data === "\x1b[B") {
      record("down 3");
    }
  }

  process.stdin.on("data", acknowledge);
  return () => {
    process.stdin.off("data", acknowledge);
    if (existsSync(path.join(directory, "released"))) {
      record("release 3");
    }
  };
}

function manifest(home: string): string {
  return path.join(home, "marketplaces", "tools", ".claude-plugin", "marketplace.json");
}

const form = "start 1\nsettle 1\nstart 2\nsettle 2\n";
const started = form + "commit 3\nunlock 3\nstart 3\n";

async function expectTrace(
  read: () => Promise<string>,
  expected: string,
  until: number,
): Promise<void> {
  for (;;) {
    const trace = await read();
    if (trace === expected) {
      return;
    }

    assert.ok(
      expected.startsWith(trace) && Date.now() < until,
      "Unexpected inspection trace: " + trace,
    );
    await delay(20);
  }
}

/** Wait for Pi to process optional input before allowing the inspection to finish. */
export async function finishRefresh(
  tui: PickerTerminal,
  read: () => Promise<string>,
  release: () => Promise<void>,
  down: boolean,
  timeout = 7000,
): Promise<string> {
  const until = Date.now() + timeout;
  assert.equal(await read(), started, "expected unlocked inspection");
  assert.equal(tui.screenLines().at(-4)?.trim(), "Working…", "expected pending inspection");
  if (down) {
    tui.typeText("\x1b[B");
    await expectTrace(read, started + "down 3\n", until);
    assert.equal(tui.screenLines().at(-4)?.trim(), "Working…");
  }

  const mark = tui.markOutput();
  await release();
  const settled = started + (down ? "down 3\n" : "") + "release 3\nsettle 3\n";
  await expectTrace(read, settled, until);
  await tui.waitForScreen(
    (lines, output) =>
      hasTuiFrame(output, mark) &&
      lines[1]?.startsWith("  Plugins  ") === true &&
      lines.at(-4)?.trim() !== "Working…",
    timeout,
    "refreshed plugin",
  );
  assert.equal(await read(), settled);
  return settled;
}

async function connectWriter(file: string, until: number) {
  for (;;) {
    try {
      return await open(file, constants.O_WRONLY | constants.O_NONBLOCK);
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "ENXIO" &&
        Date.now() < until
      )) {
        throw error;
      }

      await delay(20);
    }
  }
}

/** Hold the catalog read in a disposable Pi home until a fresh progress frame arrives. */
export async function confirmAndRefresh(
  tui: PickerTerminal,
  directory: string,
  home: string,
  read: () => Promise<string>,
): Promise<() => Promise<void>> {
  const file = manifest(home);
  const backup = path.join(directory, "original");
  const pipe = path.join(directory, "pipe");
  const bytes = await readFile(file);
  await link(file, backup);
  await promisify(execFile)("mkfifo", [pipe]);
  const until = Date.now() + 7000;
  await expectTrace(read, form, until);
  const mark = tui.markOutput();
  tui.typeText("\r");
  try {
    await expectTrace(read, started, until);
    assert.ok((await lstat(file)).isFIFO());
    const writer = await connectWriter(file, until);
    try {
      await rename(backup, file);
      await tui.waitForScreen(
        (lines, output) =>
          hasTuiFrame(output, mark) &&
          lines.at(-4)?.trim() === "Working…" &&
          lines.at(-3)?.trim() === "Changes applied. Reload now ^R",
        7000,
        "post-install inspection",
      );
      return async () => {
        try {
          await writeFile(path.join(directory, "released"), "");
          await writer.writeFile(bytes);
        } finally {
          await writer.close();
        }
      };
    } catch (error) {
      await writer.close();
      throw error;
    }
  } finally {
    if (existsSync(backup) && !existsSync(pipe)) {
      await rename(backup, file);
    }
  }
}
