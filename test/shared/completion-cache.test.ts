import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  symlink,
  unlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { createCompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type {
  CompletionCache,
  PluginFact,
  PluginFacts,
  PluginFactsRequest,
} from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

const COLD: PluginFact = { kind: "cold" };
const FAILED: PluginFact = { kind: "failed", reason: "permission denied" };
const RESOLVED: PluginFact = {
  kind: "resolved",
  state: "partially-available",
  unsupported: ["lspServers"],
  reasons: [],
  version: "1.0.0",
};
const UNAVAILABLE: PluginFact = {
  kind: "resolved",
  state: "unavailable",
  unsupported: [],
  reasons: ["invalid manifest", "source missing", "unparseable"],
};
const CHECKED_AT = Date.parse("2026-08-29T12:00:00.000Z");
const TEN_MINUTES_MS = 600_000;

/** The request for a marketplace with a catalog file, a root folder, and an empty clones folder. */
async function seedFactsRequest(t: TestContext): Promise<PluginFactsRequest> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-facts-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const catalogPath = path.join(directory, "marketplace.json");
  const clonesDirectory = path.join(directory, "plugin-clones");
  const marketplaceRoot = path.join(directory, "sources", "tools");
  await mkdir(marketplaceRoot, { recursive: true });
  await writeFile(catalogPath, '{"name":"tools"}');
  await mkdir(clonesDirectory);
  // An old time, so a change in the same clock tick still shows.
  await utimes(clonesDirectory, 1, 1);
  return {
    cachePath: path.join(directory, "cache", "plugins", "tools.json"),
    catalogPath,
    clonesDirectory,
    marketplaceRoot,
    source: { kind: "url", url: "https://example.test/tools.git" },
    mcpImplementation: "adapter",
  };
}

async function saveFact(
  cache: CompletionCache,
  request: PluginFactsRequest,
  position: number,
  fact: PluginFact,
): Promise<void> {
  const facts = await cache.openPluginFacts(request);
  facts.add(position, fact);
  await facts.save();
}

async function readFact(
  cache: CompletionCache,
  request: PluginFactsRequest,
  position: number,
): Promise<PluginFact | undefined> {
  const facts = await cache.openPluginFacts(request);
  return facts.get(position);
}

/** Replaces the catalog as the commands do: a new file renamed over the old one. */
async function replaceCatalog(request: PluginFactsRequest): Promise<void> {
  const stagedPath = `${request.catalogPath}.staged`;
  await writeFile(stagedPath, await readFile(request.catalogPath));
  await rename(stagedPath, request.catalogPath);
}

/** A swap of the marketplace root that fails and puts the old root back. */
interface FailedSwap {
  readonly moveAside: () => Promise<void>;
  readonly putBack: () => Promise<void>;
}

async function failedSwapOf({ marketplaceRoot }: PluginFactsRequest): Promise<FailedSwap> {
  const aside = `${marketplaceRoot}.aside`;
  const changeTime = async (): Promise<bigint> =>
    (await stat(marketplaceRoot, { bigint: true })).ctimeNs;
  const moveAside = (): Promise<void> => rename(marketplaceRoot, aside);
  const changedAt = await changeTime();
  return {
    moveAside,
    async putBack() {
      await rename(aside, marketplaceRoot);
      // The clock of a file system can move in steps. A real swap takes longer.
      while ((await changeTime()) === changedAt) {
        await moveAside();
        await rename(aside, marketplaceRoot);
      }
    },
  };
}

/**
 * Gives the file or folder a modification time that is a whole second, as a file
 * system with coarse times stores it. The time is later than the change time,
 * which no call can set. Returns it in milliseconds.
 */
async function setLaterWholeSecond(target: string): Promise<number> {
  const seconds = Math.ceil(Date.now() / 1000) + 60;
  await utimes(target, seconds, seconds);
  return seconds * 1000;
}

async function identityOf(target: string): Promise<string> {
  const { ino, size, mtimeNs, ctimeNs } = await stat(target, { bigint: true });
  return [ino, size, mtimeNs, ctimeNs].join(":");
}

for (const [field, limit] of [
  ["version", 256],
  ["displayName", 256],
  ["description", 1024],
] as const) {
  test(`D-PS-14: keeps ${field} of ${limit} characters and no longer one in memory and in the file`, async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    const longestKept: PluginFact = { ...RESOLVED, [field]: "1".repeat(limit) };
    const writer = await cache.openPluginFacts(request);
    writer.add(0, longestKept);
    writer.add(1, { ...RESOLVED, [field]: "1".repeat(limit + 1) });

    // act
    await writer.save();

    // assert
    const { facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(facts, { 0: longestKept });
    await rm(request.cachePath);
    const reader = await cache.openPluginFacts(request);
    assert.deepStrictEqual([await reader.get(0), await reader.get(1)], [longestKept, undefined]);
  });
}

describe("openPluginFacts", () => {
  test("writes one file of format 11 that holds the time, a hash of the check values, and the facts", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    const checkValues = JSON.stringify([
      await identityOf(request.catalogPath),
      await identityOf(request.marketplaceRoot),
      await identityOf(request.clonesDirectory),
      request.catalogPath,
      request.marketplaceRoot,
      { kind: "url", url: "https://example.test/tools.git" },
      "adapter",
    ]);
    const facts = await cache.openPluginFacts(request);
    facts.add(0, COLD);
    facts.add(1, FAILED);
    facts.add(12, RESOLVED);

    // act
    await facts.save();

    // assert
    const expected = {
      schemaVersion: 11,
      checkedAt: 1_788_004_800_000,
      stamp: createHash("sha256").update(checkValues).digest("hex"),
      facts: {
        0: { kind: "cold" },
        1: { kind: "failed", reason: "permission denied" },
        12: {
          kind: "resolved",
          state: "partially-available",
          unsupported: ["lspServers"],
          reasons: [],
          version: "1.0.0",
        },
      },
    };
    assert.strictEqual(
      await readFile(request.cachePath, "utf8"),
      `${JSON.stringify(expected, null, 2)}\n`,
    );
  });

  test("D-PS-14: the file holds no part of the source address and no path", async (t) => {
    // arrange
    const request = {
      ...(await seedFactsRequest(t)),
      source: { kind: "url", url: "https://reader:secret-token@git.example.test/team/tools.git" },
    };

    // act
    await saveFact(createCompletionCache(), request, 0, RESOLVED);

    // assert
    const savedText = await readFile(request.cachePath, "utf8");
    const leaked = [
      "reader",
      "secret-token",
      "git.example.test",
      "team/tools",
      request.catalogPath,
      request.marketplaceRoot,
      path.dirname(request.catalogPath),
    ].filter((part) => savedText.includes(part));
    assert.deepStrictEqual(leaked, []);
    assert.deepStrictEqual(await readFact(createCompletionCache(), request, 0), RESOLVED);
  });

  test("serves a saved fact from memory when the file is gone", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, RESOLVED);
    await rm(request.cachePath);

    // act
    const fact = await readFact(cache, request, 0);

    // assert
    assert.deepStrictEqual(fact, RESOLVED);
  });

  test("serves every kind of fact to another cache from the file", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const writer = await createCompletionCache().openPluginFacts(request);
    writer.add(0, COLD);
    writer.add(1, FAILED);
    writer.add(12, RESOLVED);
    writer.add(13, UNAVAILABLE);
    await writer.save();
    const reader = await createCompletionCache().openPluginFacts(request);

    // act
    const served = [
      await reader.get(0),
      await reader.get(1),
      await reader.get(2),
      await reader.get(12),
      await reader.get(13),
    ];

    // assert
    assert.deepStrictEqual(served, [COLD, FAILED, undefined, RESOLVED, UNAVAILABLE]);
  });

  test("keeps the facts it read from the file in memory", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    await saveFact(createCompletionCache(), request, 0, RESOLVED);
    const cache = createCompletionCache();
    await readFact(cache, request, 0);
    await rm(request.cachePath);

    // act
    const fact = await readFact(cache, request, 0);

    // assert
    assert.deepStrictEqual(fact, RESOLVED);
  });

  test("reads the file once for each open", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const facts = await createCompletionCache().openPluginFacts(request);
    await facts.get(0);
    await saveFact(createCompletionCache(), request, 0, RESOLVED);

    // act
    const fact = await facts.get(0);

    // assert
    assert.strictEqual(fact, undefined);
  });

  test("writes no file when nothing was added", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const facts = await createCompletionCache().openPluginFacts(request);
    await facts.get(0);

    // act
    await facts.save();

    // assert
    await assert.rejects(() => readFile(request.cachePath), { code: "ENOENT" });
  });

  test("a later save keeps the facts that two caches saved before it, and the oldest time", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, COLD);
    t.mock.timers.setTime(CHECKED_AT + 60_000);
    await saveFact(createCompletionCache(), request, 1, FAILED);
    t.mock.timers.setTime(CHECKED_AT + 120_000);

    // act
    await saveFact(cache, request, 2, RESOLVED);

    // assert
    const { checkedAt, facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(
      { checkedAt, facts },
      { checkedAt: CHECKED_AT, facts: { 0: COLD, 1: FAILED, 2: RESOLVED } },
    );
  });

  test("a later save keeps the facts in memory when the file is gone", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, COLD);
    await rm(request.cachePath);

    // act
    await saveFact(cache, request, 1, RESOLVED);

    // assert
    const { facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(facts, { 0: COLD, 1: RESOLVED });
  });

  test("a save replaces the facts that were saved for another catalog", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, COLD);
    await replaceCatalog(request);
    t.mock.timers.setTime(CHECKED_AT + 60_000);

    // act
    await saveFact(cache, request, 1, RESOLVED);

    // assert
    const { checkedAt, facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(
      { checkedAt, facts },
      { checkedAt: CHECKED_AT + 60_000, facts: { 1: RESOLVED } },
    );
  });

  for (const { tier, readerOf } of [
    {
      tier: "memory",
      readerOf: async (writer: CompletionCache, request: PluginFactsRequest) => {
        await rm(request.cachePath);
        return writer;
      },
    },
    { tier: "file", readerOf: () => Promise.resolve(createCompletionCache()) },
  ]) {
    for (const { change, apply } of [
      {
        change: "the catalog was replaced by a file of the same size",
        apply: async (request: PluginFactsRequest) => {
          await replaceCatalog(request);
          return request;
        },
      },
      {
        change: "the catalog grew in place",
        apply: async (request: PluginFactsRequest) => {
          await writeFile(
            request.catalogPath,
            '{"owner":{"name":"fixtures"},"name":"tools","plugins":[]}',
          );
          return request;
        },
      },
      {
        change: "the catalog got another modification time",
        apply: async (request: PluginFactsRequest) => {
          await utimes(request.catalogPath, 1, 1);
          return request;
        },
      },
      {
        change: "a clone was added",
        apply: async (request: PluginFactsRequest) => {
          await mkdir(path.join(request.clonesDirectory, "added"));
          return request;
        },
      },
      {
        change: "the clones folder was removed",
        apply: async (request: PluginFactsRequest) => {
          await rm(request.clonesDirectory, { recursive: true });
          return request;
        },
      },
      {
        change: "the record names another path to the catalog",
        apply: async (request: PluginFactsRequest) => {
          const catalogPath = `${request.catalogPath}.link`;
          await symlink(request.catalogPath, catalogPath);
          return { ...request, catalogPath };
        },
      },
      {
        change: "the record names another root",
        apply: async (request: PluginFactsRequest) => {
          const marketplaceRoot = `${request.marketplaceRoot}.link`;
          await symlink(request.marketplaceRoot, marketplaceRoot);
          return { ...request, marketplaceRoot };
        },
      },
      {
        change: "the marketplace root was replaced",
        apply: async (request: PluginFactsRequest) => {
          await rename(request.marketplaceRoot, `${request.marketplaceRoot}.old`);
          await mkdir(request.marketplaceRoot);
          return request;
        },
      },
      {
        change: "the marketplace root was removed",
        apply: async (request: PluginFactsRequest) => {
          await rm(request.marketplaceRoot, { recursive: true });
          return request;
        },
      },
      {
        change: "the record names another source",
        apply: (request: PluginFactsRequest) =>
          Promise.resolve({
            ...request,
            source: { kind: "url", url: "https://example.test/other.git" },
          }),
      },
      {
        change: "another MCP implementation is active",
        apply: (request: PluginFactsRequest) =>
          Promise.resolve({ ...request, mcpImplementation: "builtin" as const }),
      },
    ]) {
      test(`D-PS-14: serves no fact from ${tier} after ${change}`, async (t) => {
        // arrange
        const request = await seedFactsRequest(t);
        const writer = createCompletionCache();
        await saveFact(writer, request, 0, RESOLVED);
        const reader = await readerOf(writer, request);
        const servedBefore = await readFact(reader, request, 0);

        // act
        const fact = await readFact(reader, await apply(request), 0);

        // assert
        assert.deepStrictEqual(servedBefore, RESOLVED);
        assert.strictEqual(fact, undefined);
      });
    }

    test(`D-PS-14: serves no fact from ${tier} after a clone was removed`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const cloneDirectory = path.join(request.clonesDirectory, "clone");
      await mkdir(cloneDirectory);
      await utimes(request.clonesDirectory, 1, 1);
      const writer = createCompletionCache();
      await saveFact(writer, request, 0, RESOLVED);
      const reader = await readerOf(writer, request);
      const servedBefore = await readFact(reader, request, 0);
      await rm(cloneDirectory, { recursive: true });

      // act
      const fact = await readFact(reader, request, 0);

      // assert
      assert.deepStrictEqual(servedBefore, RESOLVED);
      assert.strictEqual(fact, undefined);
    });

    for (const { folder, field } of [
      { folder: "clones folder", field: "clonesDirectory" },
      { folder: "marketplace root", field: "marketplaceRoot" },
    ] as const) {
      test(`D-PS-14: serves a fact from ${tier} only until the ${folder} appears`, async (t) => {
        // arrange
        const request = await seedFactsRequest(t);
        await rm(request[field], { recursive: true });
        const writer = createCompletionCache();
        await saveFact(writer, request, 0, RESOLVED);
        const reader = await readerOf(writer, request);
        const servedBefore = await readFact(reader, request, 0);
        await mkdir(request[field]);

        // act
        const fact = await readFact(reader, request, 0);

        // assert
        assert.deepStrictEqual(servedBefore, RESOLVED);
        assert.strictEqual(fact, undefined);
      });
    }

    for (const { age, ageMs, expectedFact } of [
      { age: "ten minutes old", ageMs: TEN_MINUTES_MS, expectedFact: RESOLVED },
      {
        age: "one millisecond over ten minutes old",
        ageMs: TEN_MINUTES_MS + 1,
        expectedFact: undefined,
      },
      { age: "from a later time", ageMs: -1, expectedFact: undefined },
    ]) {
      const verb = expectedFact === undefined ? "refuses" : "serves";
      test(`SCACHE-04: ${verb} an entry from ${tier} that is ${age}`, async (t) => {
        // arrange
        t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
        const request = await seedFactsRequest(t);
        const writer = createCompletionCache();
        await saveFact(writer, request, 0, RESOLVED);
        const reader = await readerOf(writer, request);
        t.mock.timers.setTime(CHECKED_AT + ageMs);

        // act
        const fact = await readFact(reader, request, 0);

        // assert
        assert.deepStrictEqual(fact, expectedFact);
      });
    }
  }

  test("facts that are saved after the catalog changed do not serve the new catalog", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    const facts = await cache.openPluginFacts(request);
    await replaceCatalog(request);
    facts.add(0, RESOLVED);
    await facts.save();

    // act
    const served = [
      await readFact(cache, request, 0),
      await readFact(createCompletionCache(), request, 0),
    ];

    // assert
    assert.deepStrictEqual(served, [undefined, undefined]);
  });

  for (const { moment, finish } of [
    {
      moment: "before they are saved",
      finish: async (facts: PluginFacts, swap: FailedSwap) => {
        await swap.putBack();
        await facts.save();
      },
    },
    {
      moment: "after they are saved",
      finish: async (facts: PluginFacts, swap: FailedSwap) => {
        await facts.save();
        await swap.putBack();
      },
    },
  ]) {
    test(`D-PS-14: facts that are read during a swap do not serve when the old root is put back ${moment}`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const cache = createCompletionCache();
      const facts = await cache.openPluginFacts(request);
      const swap = await failedSwapOf(request);
      await swap.moveAside();
      facts.add(0, FAILED);
      await finish(facts, swap);

      // act
      const served = [
        await readFact(cache, request, 0),
        await readFact(createCompletionCache(), request, 0),
      ];

      // assert
      assert.deepStrictEqual(served, [undefined, undefined]);
    });
  }

  for (const { target, field } of [
    { target: "catalog", field: "catalogPath" },
    { target: "marketplace root", field: "marketplaceRoot" },
    { target: "clones folder", field: "clonesDirectory" },
  ] as const) {
    test(`D-PS-14: keeps no fact when the ${target} has a whole second as its time, less than two seconds before the check`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const changedAt = await setLaterWholeSecond(request[field]);
      t.mock.timers.enable({ apis: ["Date"], now: changedAt + 1_999 });
      const cache = createCompletionCache();

      // act
      await saveFact(cache, request, 0, RESOLVED);

      // assert
      assert.strictEqual(await readFact(cache, request, 0), undefined);
      await assert.rejects(() => readFile(request.cachePath), { code: "ENOENT" });
    });

    test(`D-PS-14: keeps a fact when the ${target} has a whole second as its time, two seconds before the check`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const changedAt = await setLaterWholeSecond(request[field]);
      t.mock.timers.enable({ apis: ["Date"], now: changedAt + 2_000 });

      // act
      await saveFact(createCompletionCache(), request, 0, RESOLVED);

      // assert
      assert.deepStrictEqual(await readFact(createCompletionCache(), request, 0), RESOLVED);
    });

    test(`D-PS-14: keeps a fact when only the modification time of the ${target} is a whole second and its change time is newer`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      await utimes(request[field], 1, 1);
      t.mock.timers.enable({ apis: ["Date"], now: 1_001 });

      // act
      await saveFact(createCompletionCache(), request, 0, RESOLVED);

      // assert
      assert.deepStrictEqual(await readFact(createCompletionCache(), request, 0), RESOLVED);
    });
  }

  for (const { change, apply, expectedCurrent } of [
    { change: "nothing changed", apply: () => Promise.resolve(), expectedCurrent: true },
    { change: "the catalog was replaced", apply: replaceCatalog, expectedCurrent: false },
    {
      change: "a clone was added",
      apply: async (request: PluginFactsRequest) => {
        await mkdir(path.join(request.clonesDirectory, "added"));
      },
      expectedCurrent: false,
    },
    {
      change: "the catalog was removed",
      apply: (request: PluginFactsRequest) => rm(request.catalogPath),
      expectedCurrent: false,
    },
  ]) {
    test(`answers ${String(expectedCurrent)} for its check values after ${change}`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const facts = await createCompletionCache().openPluginFacts(request);
      await apply(request);

      // act
      const current = await facts.isCurrent();

      // assert
      assert.strictEqual(current, expectedCurrent);
    });
  }

  test("rejects when the catalog does not exist", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    await rm(request.catalogPath);
    const cache = createCompletionCache();

    // act & assert
    await assert.rejects(() => cache.openPluginFacts(request), { code: "ENOENT" });
  });

  for (const { folder, field } of [
    { folder: "clones folder", field: "clonesDirectory" },
    { folder: "marketplace root", field: "marketplaceRoot" },
  ] as const) {
    test(`rejects when the ${folder} cannot be looked at`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const cache = createCompletionCache();

      // act & assert
      await assert.rejects(
        () =>
          cache.openPluginFacts({ ...request, [field]: path.join(request.catalogPath, "folder") }),
        { code: "ENOTDIR" },
      );
    });
  }

  for (const { name, edit } of [
    { name: "of format 9", edit: { schemaVersion: 9 } },
    { name: "of format 10", edit: { schemaVersion: 10 } },
    { name: "with a position that has a leading zero", edit: { facts: { "00": RESOLVED } } },
    {
      name: "with a reason that no read gives",
      edit: { facts: { 0: { kind: "failed", reason: "up to date" } } },
    },
    {
      name: "with a state that no read gives",
      edit: { facts: { 0: { ...RESOLVED, state: "installed" } } },
    },
    {
      name: "with a reason of an unavailable plugin that no read gives",
      edit: { facts: { 0: { ...UNAVAILABLE, reasons: ["up to date"] } } },
    },
    {
      name: "with the notes of the resolver",
      edit: {
        facts: {
          0: {
            kind: "resolved",
            state: "unavailable",
            unsupported: [],
            notes: ["source dir does not exist: /marketplace/alpha"],
          },
        },
      },
    },
    {
      name: "with a fact that holds another field",
      edit: { facts: { 0: { ...RESOLVED, enabled: true } } },
    },
  ]) {
    test(`SCACHE-05: ignores a file ${name} and the next save replaces it`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const request = await seedFactsRequest(t);
      await saveFact(createCompletionCache(), request, 0, RESOLVED);
      const savedText = await readFile(request.cachePath, "utf8");
      await writeFile(request.cachePath, JSON.stringify({ ...JSON.parse(savedText), ...edit }));
      const cache = createCompletionCache();

      // act
      const fact = await readFact(cache, request, 0);
      await saveFact(cache, request, 1, COLD);

      // assert
      assert.strictEqual(fact, undefined);
      assert.deepStrictEqual(await readFact(createCompletionCache(), request, 1), COLD);
      assert.deepStrictEqual(logged, []);
    });
  }

  test("SCACHE-05: a file that is not JSON is one log line, and the next save replaces it", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const request = await seedFactsRequest(t);
    await mkdir(path.dirname(request.cachePath), { recursive: true });
    await writeFile(request.cachePath, "{");
    const cache = createCompletionCache();

    // act
    const fact = await readFact(cache, request, 0);

    // assert
    assert.strictEqual(fact, undefined);
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /^\[cache\] plugin cache read failed for tools\.json: /);
    await saveFact(cache, request, 0, RESOLVED);
    assert.deepStrictEqual(await readFact(createCompletionCache(), request, 0), RESOLVED);
  });

  test("NFR-10: a save replaces a link at the path of the file and leaves the file behind it", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const outsidePath = `${request.catalogPath}.outside`;
    await writeFile(outsidePath, "{}");
    await mkdir(path.dirname(request.cachePath), { recursive: true });
    await symlink(outsidePath, request.cachePath);

    // act
    await saveFact(createCompletionCache(), request, 0, RESOLVED);

    // assert
    assert.strictEqual(await readFile(outsidePath, "utf8"), "{}");
    assert.deepStrictEqual(await readFact(createCompletionCache(), request, 0), RESOLVED);
  });

  test("SCACHE-05: a folder at the path of the file fails no read and no save", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const request = await seedFactsRequest(t);
    await mkdir(request.cachePath, { recursive: true });
    const cache = createCompletionCache();

    // act
    const fact = await readFact(cache, request, 0);
    await saveFact(cache, request, 0, RESOLVED);

    // assert
    assert.strictEqual(fact, undefined);
    assert.deepStrictEqual(await readFact(cache, request, 0), RESOLVED);
    assert.deepStrictEqual(
      logged.map((line) => line.split(": ")[0]),
      [
        "[cache] plugin cache read failed for tools.json",
        "[cache] plugin cache read failed for tools.json",
        "[cache] plugin cache write failed for tools.json",
      ],
    );
  });

  test("SCACHE-05: a file where the folder of the caches belongs fails no save", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const request = await seedFactsRequest(t);
    const cachesPath = path.dirname(request.cachePath);
    await mkdir(path.dirname(cachesPath));
    await writeFile(cachesPath, "not a folder");
    const cache = createCompletionCache();

    // act
    await saveFact(cache, request, 0, RESOLVED);

    // assert
    assert.deepStrictEqual(await readFact(cache, request, 0), RESOLVED);
    assert.strictEqual(await readFile(cachesPath, "utf8"), "not a folder");
    assert.deepStrictEqual(
      logged.map((line) => line.split(": ")[0]),
      [
        "[cache] plugin cache read failed for tools.json",
        "[cache] plugin cache write failed for tools.json",
      ],
    );
  });
});

describe("dropMarketplaceCache", () => {
  test("ignores a missing plugin cache during destructive invalidation", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-drop-plugin-missing-"));
    const cachePath = path.join(directory, "missing.json");
    const cache = createCompletionCache();
    t.after(() => rm(directory, { recursive: true, force: true }));

    // act
    await cache.dropMarketplaceCache(cachePath);

    // assert
    await assert.rejects(() => readFile(cachePath, "utf8"), { code: "ENOENT" });
  });

  test("propagates a non-ENOENT plugin cache unlink error", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-drop-plugin-error-"));
    const cache = createCompletionCache();
    t.after(() => rm(directory, { recursive: true, force: true }));
    // A directory cannot be unlinked; the platform-specific errno this raises
    // (independent of the module under test) is the exact code expected to propagate.
    const expectedCode = await unlink(directory).then(
      () => undefined,
      (error: unknown) => (error as NodeJS.ErrnoException).code,
    );

    // act & assert
    await assert.rejects(
      () => cache.dropMarketplaceCache(directory),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.strictEqual((error as NodeJS.ErrnoException).code, expectedCode);
        return true;
      },
    );
  });

  test("a drop removes the facts of one marketplace from memory and disk", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const otherRequest = {
      ...request,
      cachePath: path.join(path.dirname(request.cachePath), "other.json"),
    };
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, RESOLVED);
    await saveFact(cache, otherRequest, 0, COLD);

    // act
    await cache.dropMarketplaceCache(request.cachePath);

    // assert
    assert.strictEqual(await readFact(cache, request, 0), undefined);
    assert.deepStrictEqual(await readFact(cache, otherRequest, 0), COLD);
    assert.deepStrictEqual(await readdir(path.dirname(request.cachePath)), ["other.json"]);
  });
});
