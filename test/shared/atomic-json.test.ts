import assert from "node:assert/strict";
import fs from "node:fs";
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import {
  atomicWriteJson,
  atomicWriteSecretJson,
  atomicWriteText,
  writeCacheJson,
} from "../../extensions/pi-claude-marketplace/shared/atomic-json.ts";

test("writes two-space JSON with one trailing newline", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-shape-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "out.json");
  const expectedJsonBytes = '{\n  "ok": true,\n  "count": 7\n}\n';

  // act
  await atomicWriteJson(filePath, { ok: true, count: 7 });
  const jsonBytes = await readFile(filePath, "utf8");

  // assert
  assert.strictEqual(jsonBytes, expectedJsonBytes);
});

test("NFR-3: returns the exact bytes it wrote to the file", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-returned-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "out.json");
  const expectedBytes = Buffer.from('{\n  "name": "café"\n}\n', "utf8");

  // act
  const writtenBytes = await atomicWriteJson(filePath, { name: "café" });

  // assert
  assert.deepStrictEqual(
    { writtenBytes, fileBytes: await readFile(filePath) },
    { writtenBytes: expectedBytes, fileBytes: expectedBytes },
  );
});

test("creates a missing parent tree before writing the document", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-parent-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "new", "nested", "out.json");
  const expectedJsonBytes = '{\n  "message": "written"\n}\n';

  // act
  await atomicWriteJson(filePath, { message: "written" });
  const jsonBytes = await readFile(filePath, "utf8");

  // assert
  assert.strictEqual(jsonBytes, expectedJsonBytes);
});

test("keeps every concurrent same-path observation as one complete document", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-concurrent-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "shared.json");
  const documents = [
    {
      content: { writer: "first", sequence: [1, 2] },
      expectedJsonBytes: '{\n  "writer": "first",\n  "sequence": [\n    1,\n    2\n  ]\n}\n',
    },
    {
      content: { writer: "second", enabled: true },
      expectedJsonBytes: '{\n  "writer": "second",\n  "enabled": true\n}\n',
    },
    {
      content: { writer: "third", nested: { status: "ready" } },
      expectedJsonBytes: '{\n  "writer": "third",\n  "nested": {\n    "status": "ready"\n  }\n}\n',
    },
  ] as const;
  const expectedDocuments = new Set<string>(
    documents.map(({ expectedJsonBytes }) => expectedJsonBytes),
  );

  // act
  const observedDocuments = await Promise.all(
    documents.map(async ({ content }) => {
      await atomicWriteJson(filePath, content);
      return readFile(filePath, "utf8");
    }),
  );

  // assert
  assert.deepStrictEqual(
    observedDocuments.map((jsonBytes) => expectedDocuments.has(jsonBytes)),
    [true, true, true],
  );
  assert.strictEqual(observedDocuments.length, documents.length);
});

test("writes an empty object at a root-level target", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-empty-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "empty.json");
  const expectedJsonBytes = "{}\n";

  // act
  await atomicWriteJson(filePath, {});
  const jsonBytes = await readFile(filePath, "utf8");

  // assert
  assert.strictEqual(jsonBytes, expectedJsonBytes);
});

test("preserves string-key insertion order in the emitted document", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-order-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "ordered.json");
  const expectedJsonBytes = '{\n  "zebra": 3,\n  "alpha": 1,\n  "middle": 2\n}\n';

  // act
  await atomicWriteJson(filePath, { zebra: 3, alpha: 1, middle: 2 });
  const jsonBytes = await readFile(filePath, "utf8");

  // assert
  assert.strictEqual(jsonBytes, expectedJsonBytes);
});

for (const { name, content, expectedJsonBytes } of [
  {
    name: "writes negative zero as JSON zero",
    content: { negativeZero: -0 },
    expectedJsonBytes: '{\n  "negativeZero": 0\n}\n',
  },
  {
    name: "preserves a finite fractional JSON number",
    content: { fraction: 0.125 },
    expectedJsonBytes: '{\n  "fraction": 0.125\n}\n',
  },
  {
    name: "writes non-finite JSON numbers as null",
    content: { notANumber: Number.NaN, positiveInfinity: Infinity, negativeInfinity: -Infinity },
    expectedJsonBytes:
      '{\n  "notANumber": null,\n  "positiveInfinity": null,\n  "negativeInfinity": null\n}\n',
  },
] as const) {
  test(name, async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-json-number-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const filePath = path.join(directory, "number.json");

    // act
    await atomicWriteJson(filePath, content);
    const jsonBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(jsonBytes, expectedJsonBytes);
  });
}

for (const { title, oldMode } of [
  { title: "a new file", oldMode: undefined },
  { title: "a file that everyone could read", oldMode: 0o644 },
  { title: "a file that its owner could not write", oldMode: 0o400 },
]) {
  for (const { mask, umask } of [
    { mask: "a wide umask", umask: 0o000 },
    { mask: "a narrow umask", umask: 0o277 },
  ]) {
    test(`D-PO4-01: a secrets document ends with the mode 0600 for ${title} under ${mask}`, async (t) => {
      // arrange
      const directory = await mkdtemp(path.join(os.tmpdir(), "secret-json-mode-"));
      t.after(() => rm(directory, { recursive: true, force: true }));
      const filePath = path.join(directory, "secrets.json");
      if (oldMode !== undefined) {
        await writeFile(filePath, "old");
        await chmod(filePath, oldMode);
      }

      const previousUmask = process.umask(umask);
      t.after(() => process.umask(previousUmask));

      // act
      await atomicWriteSecretJson(filePath, { count: 7 });

      // assert
      const { mode } = await stat(filePath);
      assert.strictEqual(mode & 0o777, 0o600);
      assert.strictEqual(await readFile(filePath, "utf8"), '{\n  "count": 7\n}\n');
      assert.deepStrictEqual(await readdir(directory), ["secrets.json"]);
    });
  }
}

test("D-PO4-01: opens the temporary file of a secrets document in the same folder with the mode 0600", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "secret-json-temporary-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "secrets.json");
  await writeFile(filePath, "old");
  await chmod(filePath, 0o644);
  const openSpy = t.mock.method(fs, "open");

  // act
  await atomicWriteSecretJson(filePath, {});

  // assert
  const opened = openSpy.mock.calls.map((call) => {
    const [target, , mode]: readonly unknown[] = call.arguments;
    return { folder: path.dirname(String(target)), isTarget: target === filePath, mode };
  });
  assert.deepStrictEqual(opened, [{ folder: directory, isTarget: false, mode: 0o600 }]);
});

test("D-PO4-01: a secrets document creates its missing parent tree", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "secret-json-parent-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "new", "secrets.json");

  // act
  await atomicWriteSecretJson(filePath, {});

  // assert
  assert.strictEqual(await readFile(filePath, "utf8"), "{}\n");
});

test("D-PO4-01: leaves no temporary file of a secrets document when the rename fails", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "secret-json-rename-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "secrets.json");
  await mkdir(filePath);

  // act
  await assert.rejects(() => atomicWriteSecretJson(filePath, {}), { code: "EISDIR" });

  // assert
  assert.deepStrictEqual(await readdir(directory), ["secrets.json"]);
});

test("NFR-1: writes the exact UTF-8 bytes of a text into a missing parent tree", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-text-parent-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "new", "nested", "out.txt");
  const expectedBytes = Buffer.from("café\nline two", "utf8");

  // act
  await atomicWriteText(filePath, "café\nline two");

  // assert
  assert.deepStrictEqual(await readFile(filePath), expectedBytes);
});

test("NFR-1: replaces an existing file whole with the text", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "atomic-text-replace-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "out.txt");
  await writeFile(filePath, "an older and much longer text\n", "utf8");

  // act
  await atomicWriteText(filePath, "new", /* mode= */ 0o600);

  // assert
  assert.strictEqual((await stat(filePath)).mode & 0o777, 0o600);
  assert.strictEqual(await readFile(filePath, "utf8"), "new");
});

test("NFR-1: writes a cache document into a missing parent tree and leaves no other file", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "cache-json-parent-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const cacheFolder = path.join(directory, "new", "nested");
  const filePath = path.join(cacheFolder, "cache.json");

  // act
  await writeCacheJson(filePath, { count: 7 });

  // assert
  assert.strictEqual(await readFile(filePath, "utf8"), '{\n  "count": 7\n}\n');
  assert.deepStrictEqual(await readdir(cacheFolder), ["cache.json"]);
});

test("NFR-10: a cache document replaces a link at its path and leaves the file behind it", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "cache-json-link-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const outsidePath = path.join(directory, "outside.txt");
  const filePath = path.join(directory, "cache.json");
  await writeFile(outsidePath, "outside");
  await symlink(outsidePath, filePath);

  // act
  await writeCacheJson(filePath, {});

  // assert
  assert.strictEqual(await readFile(outsidePath, "utf8"), "outside");
  assert.strictEqual(await readFile(filePath, "utf8"), "{}\n");
});

test("NFR-10: a link at the temporary name of a cache document fails the write and leaves both files", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "cache-json-planted-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const outsidePath = path.join(directory, "outside.txt");
  const filePath = path.join(directory, "cache.json");
  await writeFile(outsidePath, "outside");
  await writeFile(filePath, "old");
  await symlink(outsidePath, `${filePath}.name-1.tmp`);

  // act
  await assert.rejects(() => writeCacheJson(filePath, {}, () => "name-1"), { code: "EEXIST" });

  // assert
  assert.strictEqual(await readFile(outsidePath, "utf8"), "outside");
  assert.strictEqual(await readFile(filePath, "utf8"), "old");
});

test("removes the temporary file of a cache document when the rename fails", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "cache-json-rename-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "cache.json");
  await mkdir(filePath);

  // act
  await assert.rejects(() => writeCacheJson(filePath, {}), { code: "EISDIR" });

  // assert
  assert.deepStrictEqual(await readdir(directory), ["cache.json"]);
});

test("reports the write error of a cache document when the cleanup fails too", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "cache-json-cleanup-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "cache.json");
  await mkdir(`${filePath}.name-1.tmp`);

  // act + assert
  await assert.rejects(() => writeCacheJson(filePath, {}, () => "name-1"), { code: "EEXIST" });
});

test("gives each write of a cache document its own temporary name", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "cache-json-concurrent-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "cache.json");
  const documents = Array.from({ length: 20 }, (_, writer) => ({ writer }));

  // act
  await Promise.all(documents.map((document) => writeCacheJson(filePath, document)));

  // assert
  const kept = JSON.parse(await readFile(filePath, "utf8")) as { writer: number };
  assert.deepStrictEqual(kept, documents[kept.writer]);
  assert.deepStrictEqual(await readdir(directory), ["cache.json"]);
});

test("an approval cache is private from creation", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "private-cache-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "approval.json");

  // act
  await writeCacheJson(filePath, "fingerprint", undefined, 0o600);

  // assert
  assert.strictEqual((await stat(filePath)).mode & 0o777, 0o600);
});
