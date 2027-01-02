import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, parse, resolve, sep } from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  createHookWatcher,
  localFile,
} from "../../extensions/pi-claude-marketplace/platform/hook-watcher.ts";

async function temporaryFolder(t: TestContext): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "hook-watcher-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  return realpath(folder);
}

interface Subscription {
  readonly directory: string;
  readonly notify: (name: string | null) => void;
  readonly fail: () => void;
}

function session(t: TestContext, onSubscribe?: (directory: string) => void) {
  const changes: string[][] = [];
  const subscriptions = new Set<Subscription>();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const watcher = createHookWatcher(
    (file, event) => {
      changes.push([file, event]);
    },
    (directory, notify, fail) => {
      onSubscribe?.(directory);
      const subscription = { directory, notify, fail };
      subscriptions.add(subscription);
      return () => {
        subscriptions.delete(subscription);
      };
    },
  );
  t.after(watcher.close);
  function signal(name: string | null) {
    for (const subscription of subscriptions) {
      subscription.notify(name);
    }

    t.mock.timers.tick(30);
  }

  function folders() {
    return Array.from(subscriptions, (entry) => entry.directory);
  }

  return { changes, watcher, subscriptions, signal, folders };
}

describe("localFile", () => {
  test("accepts an absolute file name without resolving dot segments", () => {
    // arrange
    const path = resolve("notes");
    const indirect = [path, "..", "notes"].join(sep);

    // act
    const accepted = [localFile(path), localFile(indirect)];

    // assert
    assert.deepStrictEqual(accepted, [true, false]);
  });
});

describe("createHookWatcher", () => {
  test("reports one rewrite even when several notifications omit the name", async (t) => {
    // arrange
    const folder = await temporaryFolder(t);
    const path = join(folder, ".env");
    await writeFile(path, "a");
    const { watcher, changes, subscriptions, signal } = session(t);
    await watcher.replace([path]);

    // act
    await writeFile(path, "second");
    signal(".other");
    const unrelated = changes.slice();
    for (const { notify } of subscriptions) {
      notify(null);
      notify(null);
    }

    t.mock.timers.tick(30);
    const unnamed = changes.slice();
    signal(".env");

    // assert
    assert.deepStrictEqual(unrelated, []);
    assert.deepStrictEqual(unnamed, [[path, "change"]]);
    assert.deepStrictEqual(changes, [[path, "change"]]);
  });

  test("reports edits during continuous writes without waiting for the writer to stop", async (t) => {
    // arrange
    const folder = await temporaryFolder(t);
    const path = join(folder, "stream");
    const { watcher, changes, subscriptions } = session(t);
    await watcher.replace([path]);

    // act
    for (let size = 1; size <= 6; size += 1) {
      await writeFile(path, "x".repeat(size));
      for (const { notify } of subscriptions) {
        notify("stream");
      }

      t.mock.timers.tick(10);
    }

    const whileWriting = changes.slice();
    t.mock.timers.tick(1000);

    // assert
    assert.deepStrictEqual(whileWriting, [
      [path, "add"],
      [path, "change"],
    ]);
    assert.deepStrictEqual(changes, whileWriting);
  });

  test("reports only the watched rewrite after startup", { timeout: 5000 }, async (t) => {
    // arrange
    const folder = await temporaryFolder(t);
    const path = join(folder, ".env");
    await writeFile(path, "a");
    const changes: string[][] = [];
    const events = new EventEmitter();
    const ready = once(events, "change");
    const watcher = createHookWatcher((file, event) => {
      changes.push([file, event]);
      events.emit("change");
    });
    t.after(watcher.close);
    await watcher.replace([path]);
    const startup = changes.slice();

    // act
    await writeFile(join(folder, ".other"), "unrelated");
    await writeFile(path, "rewrite");
    await ready;

    // assert
    assert.deepStrictEqual(startup, []);
    assert.deepStrictEqual(changes, [[path, "change"]]);
  });

  test("reports creation, replacement, removal and recreation once each", async (t) => {
    // arrange
    const folder = await temporaryFolder(t);
    const path = join(folder, ".env");
    const replacement = join(folder, "next");
    const { changes, watcher, signal } = session(t);
    await watcher.replace([path, path]);

    // act
    await writeFile(path, "a");
    signal(".env");
    await writeFile(replacement, "b");
    await rename(replacement, path);
    signal(".env");
    await rm(path);
    signal(".env");
    await writeFile(path, "c");
    signal(".env");
    await writeFile(path, "later");
    signal(".env");

    // assert
    assert.deepStrictEqual(changes, [
      [path, "add"],
      [path, "change"],
      [path, "unlink"],
      [path, "add"],
      [path, "change"],
    ]);
  });

  test("moves the watch as missing parents appear and disappear", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const folder = join(root, "first", "second");
    const path = join(folder, "target");
    const { watcher, changes, signal, folders } = session(t);
    await watcher.replace([path]);
    const initial = folders();

    // act
    await mkdir(folder, { recursive: true });
    await writeFile(path, "appears");
    signal("first");
    const attached = folders();
    await rename(folder, join(root, "aside"));
    signal("second");
    const detached = folders();
    await mkdir(folder);
    await writeFile(path, "back");
    signal("second");
    await writeFile(path, "later");
    signal("target");

    // assert
    assert.deepStrictEqual(initial, [root]);
    assert.deepStrictEqual(attached, [folder]);
    assert.deepStrictEqual(detached, [join(root, "first")]);
    assert.deepStrictEqual(folders(), [folder]);
    assert.deepStrictEqual(changes, [
      [path, "add"],
      [path, "unlink"],
      [path, "add"],
      [path, "change"],
    ]);
  });

  test("recovers when an ancestor moves without a notification from the parent", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const folder = join(root, "first", "second");
    const path = join(folder, "target");
    await mkdir(folder, { recursive: true });
    await writeFile(path, "original");
    const { watcher, changes, signal, folders } = session(t);
    await watcher.replace([path]);

    // act
    await rename(join(root, "first"), join(root, "aside"));
    t.mock.timers.tick(1000);
    const detached = folders();
    await mkdir(folder, { recursive: true });
    await writeFile(path, "back");
    signal("first");
    await writeFile(path, "rewrite");
    signal("target");

    // assert
    assert.deepStrictEqual(detached, [root]);
    assert.deepStrictEqual(folders(), [folder]);
    assert.deepStrictEqual(changes, [
      [path, "unlink"],
      [path, "add"],
      [path, "change"],
    ]);
  });

  test("reattaches if the parent appears as observation starts", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const folder = join(root, "new");
    const path = join(folder, "target");
    const { watcher, changes, signal, folders } = session(t, (directory) => {
      if (directory === root) {
        mkdirSync(folder);
        writeFileSync(path, "initial");
      }
    });

    // act
    await watcher.replace([path]);
    const ready = folders();
    const initial = changes.slice();
    await writeFile(path, "rewrite");
    signal("target");

    // assert
    assert.deepStrictEqual(initial, []);
    assert.deepStrictEqual(ready, [folder]);
    assert.deepStrictEqual(folders(), [folder]);
    assert.deepStrictEqual(changes, [[path, "change"]]);
  });

  test("recovers edits after a failed subscription and a later watch error", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const path = join(root, "file");
    let unavailable = true;
    const { watcher, changes, subscriptions, folders } = session(t, () => {
      if (unavailable) {
        throw new Error("cannot watch");
      }
    });

    // act
    await watcher.replace([path]);
    unavailable = false;
    await writeFile(path, "initial");
    t.mock.timers.tick(1000);
    const failed = Array.from(subscriptions);
    for (const subscription of failed) {
      subscription.fail();
    }

    const detached = folders();
    await writeFile(path, "after error");
    t.mock.timers.tick(1000);
    for (const subscription of failed) {
      subscription.fail();
    }

    // assert
    assert.deepStrictEqual(detached, []);
    assert.deepStrictEqual(folders(), [root]);
    assert.deepStrictEqual(changes, [
      [path, "add"],
      [path, "change"],
    ]);
  });

  test("discards callbacks and queued changes after replacement and close", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const retired = join(root, "retired");
    const current = join(root, "current");
    const { watcher, changes, subscriptions, signal, folders } = session(t);
    await watcher.replace([retired]);
    const original = Array.from(subscriptions);

    // act
    await writeFile(retired, "old");
    for (const subscription of original) {
      subscription.notify("retired");
    }

    await watcher.replace([current]);
    for (const subscription of original) {
      subscription.notify(null);
    }

    await writeFile(current, "new");
    signal("current");
    await watcher.replace([current]);
    await rm(current);
    for (const subscription of subscriptions) {
      subscription.notify("current");
    }

    watcher.close();
    watcher.close();
    await watcher.replace([retired]);
    t.mock.timers.tick(1000);

    // assert
    assert.deepStrictEqual(folders(), []);
    assert.deepStrictEqual(changes, [[current, "add"]]);
  });

  test("ignores relative paths, network paths and invalid file names", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const { watcher, changes, folders } = session(t);

    // act
    await watcher.replace([
      "relative",
      "//host/share",
      "\\\\host\\share",
      root + "\0",
      root + sep,
      parse(root).root,
    ]);

    // assert
    assert.deepStrictEqual(folders(), []);
    assert.deepStrictEqual(changes, []);
  });

  test("keeps a pending edit for a file that stays on the list", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const path = join(root, "kept");
    const { watcher, changes, subscriptions } = session(t);
    await watcher.replace([path, join(root, "retired")]);

    // act
    await writeFile(path, "edit");
    for (const { notify } of subscriptions) {
      notify("kept");
    }

    await watcher.replace([path, join(root, "new")]);
    t.mock.timers.tick(30);

    // assert
    assert.deepStrictEqual(changes, [[path, "add"]]);
  });

  test("stops at links and ignores the contents of a directory target", async (t) => {
    // arrange
    const root = await temporaryFolder(t);
    const folder = join(root, "folder");
    const link = join(root, "link");
    const path = join(folder, "file");
    await mkdir(folder);
    await symlink(folder, link, "junction");
    const { watcher, changes, signal, folders } = session(t);
    await watcher.replace([link, join(link, "file"), folder]);

    // act
    await writeFile(path, "nested");
    signal(null);
    await rm(path);
    signal(null);

    // assert
    assert.deepStrictEqual(folders(), [root, root, root]);
    assert.deepStrictEqual(changes, []);
  });
});
