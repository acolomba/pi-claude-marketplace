/** @fileoverview Observe the two terminal inspections without reading their values. */
import { renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getCallSites } from "node:util";
import { promiseHooks } from "node:v8";
import { isMainThread } from "node:worker_threads";

/** Only the terminal child imports this module with the observer parameter. */
export function inspectionObserver(directory: string): string {
  const url = new URL(import.meta.url);
  url.searchParams.set("observer", path.basename(directory));
  return "--import=" + url.href;
}

function observe(file: string): void {
  const reads = new WeakMap<object, number>();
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
        record("start " + String(count));
      }
    },
    settled(promise) {
      const ordinal = reads.get(promise);
      if (ordinal !== undefined) {
        record("settle " + String(ordinal));
      }
    },
  });
}

const directory = new URL(import.meta.url).searchParams.get("observer");
if (isMainThread && directory && /^picker-[A-Za-z0-9]+$/u.test(directory)) {
  observe(path.join(process.cwd(), directory, "order"));
}
