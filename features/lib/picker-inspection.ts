/** @fileoverview Observe terminal inspections without reading their values. */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { constants, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import fs, { open, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { getCallSites, promisify } from "node:util";
import { promiseHooks } from "node:v8";
import { isMainThread } from "node:worker_threads";

import { hasTuiFrame } from "./pi-tui.ts";
import { isWorkRow, type PickerTerminal } from "./plugin-picker.ts";

/** Only the terminal child imports this module with the observer parameter. */
export function inspectionObserver(directory: string): string {
  const url = new URL(import.meta.url);
  url.searchParams.set("observer", path.basename(directory));
  return "--import=" + url.href;
}

function observe(file: string): void {
  const reads = new WeakMap<object, number>();
  const pipe = path.join(path.dirname(file), "pipe");
  const holdCatalog = catalogHold(pipe);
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
        if (count === 3 && existsSync(pipe)) {
          finish = holdRefresh(path.dirname(file), record, holdCatalog);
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
// inspection may wait for the pipe. No list read or write can open it earlier.
function holdRefresh(
  directory: string,
  record: (event: string) => void,
  holdCatalog: () => void,
): (() => void) | undefined {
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
  holdCatalog();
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

// An inspection reads the catalog for the plugin and for each plugin that may
// need it, at the same time. A pipe serves one reader, so all of them wait here
// for one read of it. Every read of a catalog starts with this check of the file.
// Pi's loader copies the module, so the check is in place before Pi loads.
function catalogHold(pipe: string): () => void {
  const file = path.join(homedir(), "marketplaces", "tools", ".claude-plugin", "marketplace.json");
  let isHeld = false;
  let released: Promise<Buffer> | undefined;
  fs.stat = new Proxy(fs.stat, {
    async apply(stat, _this, args: Parameters<typeof fs.stat>) {
      if (isHeld && args[0] === file) {
        released ??= fs.readFile(pipe);
        await released;
      }

      return stat(...args);
    },
  });
  syncBuiltinESMExports();
  return () => {
    isHeld = true;
  };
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
  assert.ok(isWorkRow(tui.screenLines().at(-4) ?? ""), "expected pending inspection");
  if (down) {
    tui.typeText("\x1b[B");
    await expectTrace(read, started + "down 3\n", until);
    assert.ok(isWorkRow(tui.screenLines().at(-4) ?? ""));
  }

  const mark = tui.markOutput();
  await release();
  const settled = started + (down ? "down 3\n" : "") + "release 3\nsettle 3\n";
  await expectTrace(read, settled, until);
  await tui.waitForScreen(
    (lines, output) =>
      hasTuiFrame(output, mark) &&
      lines[1]?.startsWith("  Plugins  ") === true &&
      !isWorkRow(lines.at(-4) ?? ""),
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

/** Holds every read of the catalog of `tools` until a fresh progress frame arrives. */
export async function confirmAndRefresh(
  tui: PickerTerminal,
  directory: string,
  read: () => Promise<string>,
): Promise<() => Promise<void>> {
  const pipe = path.join(directory, "pipe");
  await promisify(execFile)("mkfifo", [pipe]);
  const until = Date.now() + 7000;
  await expectTrace(read, form, until);
  const mark = tui.markOutput();
  tui.typeText("\r");
  await expectTrace(read, started, until);
  const writer = await connectWriter(pipe, until);
  try {
    await tui.waitForScreen(
      (lines, output) =>
        hasTuiFrame(output, mark) &&
        isWorkRow(lines.at(-4) ?? "") &&
        lines.at(-3)?.trim() === "Changes applied. Reload now ^R",
      7000,
      "post-install inspection",
    );
    return async () => {
      try {
        await writeFile(path.join(directory, "released"), "");
      } finally {
        await writer.close();
      }
    };
  } catch (error) {
    await writer.close();
    throw error;
  }
}
