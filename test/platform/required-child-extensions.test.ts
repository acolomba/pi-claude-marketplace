import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { createRequiredChildExtension } from "../../extensions/pi-claude-marketplace/platform/required-child-extensions.ts";

import type { TestContext } from "node:test";

// The names are pi-subagents' own.
const REGISTRY = Symbol.for("pi-subagents.required-child-extensions.v1");

const CEILINGS = Symbol.for("pi-subagents.capability-ceiling.v1");

const DEBUG_VARIABLE = "PI_CLAUDE_MARKETPLACE_DEBUG";

const ID = "demo-host";

const SESSION = "session-1";

interface Entry {
  readonly id: string;
  readonly path: string;
}

/** A host whose registry holds `entries` for the session. */
function hostWith(entries: unknown): object {
  return { [REGISTRY]: { version: 1, bySession: new Map([[SESSION, entries]]) } };
}

/** What `host` holds for `session`. */
function entriesOf(host: object, session = SESSION): unknown {
  const registry = Reflect.get(host, REGISTRY) as { bySession: Map<string, unknown> } | undefined;
  return registry?.bySession.get(session);
}

/** Replaces what `host` holds for the session, as another extension does. */
function setEntries(host: object, entries: unknown): void {
  const { bySession } = Reflect.get(host, REGISTRY) as { bySession: Map<string, unknown> };
  bySession.set(SESSION, entries);
}

/** A folder of the case, by its real path, with the entry's file in it. */
async function entryFile(t: TestContext): Promise<{ folder: string; file: string }> {
  const folder = await realpath(await mkdtemp(path.join(tmpdir(), "required-entry-")));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = path.join(folder, "entry.ts");
  await writeFile(file, "export default () => undefined;\n");
  return { folder, file };
}

/** Turns the debug log on for a case and counts its lines. */
function debugLineCount(t: TestContext): () => number {
  const previous = process.env[DEBUG_VARIABLE];
  process.env[DEBUG_VARIABLE] = "1";
  t.after(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(process.env, DEBUG_VARIABLE);
    } else {
      process.env[DEBUG_VARIABLE] = previous;
    }
  });
  const errorSpy = t.mock.method(console, "error", () => undefined);
  return () => errorSpy.mock.callCount();
}

test("D-FCH-01: a refresh creates the registry with the entry's id and real path", async (t) => {
  // arrange
  const { folder, file } = await entryFile(t);
  const link = path.join(folder, "link.ts");
  await symlink(file, link);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: link }, host);
  const lines = debugLineCount(t);

  // act
  extension.refresh(SESSION);

  // assert
  assert.deepStrictEqual(host, hostWith([{ id: ID, path: file }]));
  assert.strictEqual(Object.isFrozen(entriesOf(host)), true);
  assert.strictEqual(extension.registered(), true);
  assert.strictEqual(lines(), 0);
});

test("D-FCH-01: the entries of another host come first and stay the same objects", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const other = Object.freeze({ id: "other", path: "/other.ts", requireForAllRunners: true });
  const host = hostWith(Object.freeze([other]));
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);

  // act
  extension.refresh(SESSION);

  // assert
  const entries = entriesOf(host) as readonly Entry[];
  assert.deepStrictEqual(entries, [other, { id: ID, path: file }]);
  assert.strictEqual(entries[0], other);
});

test("D-FCH-01: a second refresh with nothing changed stores nothing new", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);
  const entries = entriesOf(host);

  // act
  extension.refresh(SESSION);

  // assert
  assert.strictEqual(entriesOf(host), entries);
});

test("D-FCH-01: an equal entry that an earlier load left behind counts as this one", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const left = Object.freeze([Object.freeze({ id: ID, path: file })]);
  const host = hostWith(left);
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);

  // act
  extension.refresh(SESSION);

  // assert
  assert.strictEqual(entriesOf(host), left);
  assert.strictEqual(extension.registered(), true);
});

for (const { label, registry } of [
  { label: "null", registry: () => null },
  { label: "another version", registry: () => ({ version: 2, bySession: new Map() }) },
  { label: "sessions that are no map", registry: () => ({ version: 1, bySession: {} }) },
  {
    label: "a member that it does not know",
    registry: () => ({ version: 1, bySession: new Map(), sealed: true }),
  },
  {
    label: "a session with no list",
    registry: () => ({ version: 1, bySession: new Map([[SESSION, "entries"]]) }),
  },
  {
    label: "a session with null for its list",
    registry: () => ({ version: 1, bySession: new Map([[SESSION, null]]) }),
  },
  {
    label: "a session with a full list",
    registry: () => ({
      version: 1,
      bySession: new Map([
        [
          SESSION,
          Array.from({ length: 32 }, (_, index) => ({ id: `id-${index}`, path: `/${index}.ts` })),
        ],
      ]),
    }),
  },
  {
    label: "the entry's id with another path",
    registry: () => ({
      version: 1,
      bySession: new Map([[SESSION, [{ id: ID, path: "/other.ts" }]]]),
    }),
  },
  {
    label: "the entry's path with another id",
    registry: (file: string) => ({
      version: 1,
      bySession: new Map([[SESSION, [{ id: "other", path: file }]]]),
    }),
  },
]) {
  test(`D-FCH-01: a registry with ${label} stays untouched and leaves one debug line`, async (t) => {
    // arrange
    const { file } = await entryFile(t);
    const held = registry(file);
    const host = { [REGISTRY]: held };
    const extension = createRequiredChildExtension({ id: ID, path: file }, host);
    const lines = debugLineCount(t);

    // act
    extension.refresh(SESSION);

    // assert
    assert.strictEqual(host[REGISTRY], held);
    assert.deepStrictEqual(held, registry(file));
    assert.strictEqual(extension.registered(), false);
    assert.strictEqual(lines(), 1);
  });
}

test("D-FCH-01: a list of 31 entries still takes the entry", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const others = Array.from({ length: 31 }, (_, index) => ({
    id: `id-${index}`,
    path: `/${index}.ts`,
  }));
  const host = hostWith(others);
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);

  // act
  extension.refresh(SESSION);

  // assert
  assert.deepStrictEqual(entriesOf(host), [...others, { id: ID, path: file }]);
});

for (const { label, sessionId } of [
  { label: "is empty", sessionId: "" },
  { label: "has a space at its end", sessionId: "session-1 " },
  { label: "has 257 characters", sessionId: "s".repeat(257) },
  { label: "holds a NUL", sessionId: "session\0" },
]) {
  test(`D-FCH-01: a session id that ${label} registers nothing`, async (t) => {
    // arrange
    const { file } = await entryFile(t);
    const host = {};
    const extension = createRequiredChildExtension({ id: ID, path: file }, host);
    const lines = debugLineCount(t);

    // act
    extension.refresh(sessionId);

    // assert
    assert.deepStrictEqual(host, {});
    assert.strictEqual(extension.registered(), false);
    assert.strictEqual(lines(), 1);
  });
}

test("D-FCH-01: a session id of 256 characters registers the entry", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const extension = createRequiredChildExtension({ id: ID, path: file }, {});

  // act
  extension.refresh("s".repeat(256));

  // assert
  assert.strictEqual(extension.registered(), true);
});

for (const { label, make } of [
  { label: "no file", make: () => Promise.resolve() },
  { label: "a folder", make: (target: string) => mkdir(target) },
]) {
  test(`D-FCH-01: ${label} at the entry's path registers nothing`, async (t) => {
    // arrange
    const { folder } = await entryFile(t);
    const target = path.join(folder, "target.ts");
    await make(target);
    const host = {};
    const extension = createRequiredChildExtension({ id: ID, path: target }, host);
    const lines = debugLineCount(t);

    // act
    extension.refresh(SESSION);

    // assert
    assert.deepStrictEqual(host, {});
    assert.strictEqual(extension.registered(), false);
    assert.strictEqual(lines(), 1);
  });
}

test("D-FCH-01: the entry counts as registered as long as the session's list holds it", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = hostWith([]);
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  const before = extension.registered();
  extension.refresh(SESSION);
  setEntries(host, [...(entriesOf(host) as readonly Entry[]), { id: "late", path: "/l.ts" }]);
  const withLater = extension.registered();
  setEntries(host, [{ id: "late", path: "/l.ts" }]);

  // act
  const withoutEntry = extension.registered();

  // assert
  assert.deepStrictEqual([before, withLater, withoutEntry], [false, true, false]);
});

test("D-FCH-01: a host whose registry cannot be read registers nothing and causes no failure", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = Object.defineProperty({}, REGISTRY, {
    get: () => {
      throw new Error("no read");
    },
  });
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);

  // act
  extension.refresh(SESSION);

  // assert
  assert.strictEqual(extension.registered(), false);
});

for (const { label, replace } of [
  { label: "is gone", replace: () => Promise.resolve() },
  { label: "is a folder now", replace: (file: string) => mkdir(file) },
]) {
  test(`FCH-07: a refresh takes the entry back when its file ${label}`, async (t) => {
    // arrange
    const { file } = await entryFile(t);
    const host = {};
    const extension = createRequiredChildExtension({ id: ID, path: file }, host);
    extension.refresh(SESSION);
    await rename(file, `${file}.old`);
    await replace(file);
    const lines = debugLineCount(t);

    // act
    extension.refresh(SESSION);

    // assert
    assert.deepStrictEqual(host, { [REGISTRY]: { version: 1, bySession: new Map() } });
    assert.strictEqual(extension.registered(), false);
    assert.strictEqual(lines(), 1);
  });
}

test("FCH-07: a refresh registers the entry again once its file is back", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);
  await rename(file, `${file}.old`);
  extension.refresh(SESSION);
  await rename(`${file}.old`, file);

  // act
  extension.refresh(SESSION);

  // assert
  assert.deepStrictEqual(host, hostWith([{ id: ID, path: file }]));
});

test("FCH-07: a refresh replaces the entry when its link leads to another file", async (t) => {
  // arrange
  const { folder, file } = await entryFile(t);
  const link = path.join(folder, "link.ts");
  const next = path.join(folder, "next.ts");
  await writeFile(next, "export default () => undefined;\n");
  await symlink(file, link);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: link }, host);
  extension.refresh(SESSION);
  await rm(link);
  await symlink(next, link);

  // act
  extension.refresh(SESSION);

  // assert
  assert.deepStrictEqual(host, hostWith([{ id: ID, path: next }]));
});

test("D-FCH-01: a refresh for another session takes the entry out of the first one", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh("session-0");

  // act
  extension.refresh(SESSION);

  // assert
  assert.deepStrictEqual(host, hostWith([{ id: ID, path: file }]));
});

const ALLOWING = { source: "one", ceiling: { version: 1, denyExtensions: false } };

const DENYING = { source: "two", ceiling: { version: 1, denyExtensions: true } };

for (const { label, ceilings } of [
  {
    label: "a ceiling that denies extensions",
    ceilings: new Map([[SESSION, new Map([[1, DENYING]])]]),
  },
  {
    label: "one denying ceiling beside another",
    ceilings: new Map([
      [
        SESSION,
        new Map([
          [1, ALLOWING],
          [2, DENYING],
        ]),
      ],
    ]),
  },
  { label: "a ceiling registry of another shape", ceilings: {} },
  { label: "a null ceiling registry", ceilings: null },
  { label: "a session whose ceilings are no map", ceilings: new Map([[SESSION, [ALLOWING]]]) },
  {
    label: "a registration that is no object",
    ceilings: new Map([[SESSION, new Map([[1, null]])]]),
  },
  {
    label: "a registration without a ceiling",
    ceilings: new Map([[SESSION, new Map([[1, { source: "one" }]])]]),
  },
  {
    label: "a ceiling that does not say whether it denies extensions",
    ceilings: new Map([[SESSION, new Map([[1, { source: "one", ceiling: { version: 1 } }]])]]),
  },
]) {
  test(`FCH-07: a refresh takes the entry back under ${label}`, async (t) => {
    // arrange
    const { file } = await entryFile(t);
    const host = {};
    const extension = createRequiredChildExtension({ id: ID, path: file }, host);
    extension.refresh(SESSION);
    Reflect.set(host, CEILINGS, ceilings);
    const lines = debugLineCount(t);

    // act
    extension.refresh(SESSION);

    // assert
    assert.strictEqual(entriesOf(host), undefined);
    assert.strictEqual(extension.registered(), false);
    assert.strictEqual(lines(), 1);
  });
}

for (const { label, ceilings } of [
  {
    label: "ceilings that all allow extensions",
    ceilings: new Map([
      [
        SESSION,
        new Map([
          [1, ALLOWING],
          [2, ALLOWING],
        ]),
      ],
    ]),
  },
  {
    label: "a ceiling of another session",
    ceilings: new Map([["session-2", new Map([[1, DENYING]])]]),
  },
]) {
  test(`FCH-07: the entry stays registered under ${label}`, async (t) => {
    // arrange
    const { file } = await entryFile(t);
    const host = { [CEILINGS]: ceilings };
    const extension = createRequiredChildExtension({ id: ID, path: file }, host);
    extension.refresh(SESSION);
    const entries = entriesOf(host);

    // act
    extension.refresh(SESSION);

    // assert
    assert.deepStrictEqual(entries, [{ id: ID, path: file }]);
    assert.strictEqual(entriesOf(host), entries);
  });
}

test("D-FCH-01: a withdrawal puts back the other host's own list", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const others = Object.freeze([Object.freeze({ id: "other", path: "/other.ts" })]);
  const host = hostWith(others);
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);

  // act
  extension.withdraw();

  // assert
  assert.strictEqual(entriesOf(host), others);
  assert.strictEqual(extension.registered(), false);
});

test("D-FCH-01: a withdrawal keeps an entry that another extension added later", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const other = Object.freeze({ id: "other", path: "/other.ts" });
  const late = Object.freeze({ id: "late", path: "/late.ts" });
  const host = hostWith(Object.freeze([other]));
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);
  setEntries(host, [...(entriesOf(host) as readonly Entry[]), late]);

  // act
  extension.withdraw();

  // assert
  const entries = entriesOf(host) as readonly Entry[];
  assert.deepStrictEqual(entries, [other, late]);
  assert.strictEqual(entries[0], other);
  assert.strictEqual(Object.isFrozen(entries), true);
});

test("D-FCH-01: a withdrawal removes the session when no entry is left", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = hostWith(Object.freeze([Object.freeze({ id: ID, path: file })]));
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);

  // act
  extension.withdraw();

  // assert
  assert.deepStrictEqual(host, { [REGISTRY]: { version: 1, bySession: new Map() } });
});

test("D-FCH-01: a withdrawal leaves a list without the entry as it is", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);
  const replaced = [{ id: "other", path: "/other.ts" }];
  setEntries(host, replaced);

  // act
  extension.withdraw();

  // assert
  assert.strictEqual(entriesOf(host), replaced);
});

test("D-FCH-01: a withdrawal before any refresh creates nothing", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  const host = {};
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);

  // act
  extension.withdraw();

  // assert
  assert.deepStrictEqual(host, {});
});

test("FCH-07: a withdrawal that the registry refuses leaves one debug line and no failure", async (t) => {
  // arrange
  const { file } = await entryFile(t);
  class Sealed extends Map<string, unknown> {
    override delete(): boolean {
      throw new Error("no write");
    }
  }

  const host = { [REGISTRY]: { version: 1, bySession: new Sealed() } };
  const extension = createRequiredChildExtension({ id: ID, path: file }, host);
  extension.refresh(SESSION);
  const lines = debugLineCount(t);

  // act
  extension.withdraw();

  // assert
  assert.strictEqual(extension.registered(), true);
  assert.strictEqual(lines(), 1);
});
