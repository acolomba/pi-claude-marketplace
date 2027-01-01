import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { gzipSync } from "node:zlib";

import { pack, type Header } from "tar-stream";

import { extractPackage } from "../../extensions/pi-claude-marketplace/platform/package-tar.ts";

async function archive(
  t: TestContext,
  ...entries: Array<Partial<Header> & { name: string; body?: string }>
) {
  const tree = await mkdtemp(join(tmpdir(), "package-tree-"));
  t.after(() => rm(tree, { recursive: true, force: true }));
  const file = join(tree, "plugin.tgz");
  const tar = pack();
  for (const { body, ...header } of entries) {
    tar.entry(header, body ?? "");
  }

  tar.finalize();
  const chunks: Buffer[] = [];
  for await (const chunk of tar) {
    assert.ok(Buffer.isBuffer(chunk));
    chunks.push(chunk);
  }

  const bytes = Buffer.concat(chunks);
  await writeFile(file, gzipSync(bytes));
  return { file, tree, bytes };
}

test("rejects entries outside the package wrapper", async (t) => {
  // arrange
  const { file, tree } = await archive(t, { name: "wrong/manifest", body: "bad" });

  // act & assert
  await assert.rejects(extractPackage(file, tree), Error);
});

test("extracts the package wrapper and resolves a forward symlink at the exact inflated limit", async (t) => {
  // arrange
  const { file, tree, bytes } = await archive(
    t,
    { name: "package/", type: "directory" },
    { name: "package/tools/", type: "directory" },
    { name: "package/tools/app", type: "symlink", linkname: "../app" },
    { name: "package/app", body: "run", mode: 0o755 },
  );

  // act
  await extractPackage(file, tree, undefined, bytes.length);

  // assert
  assert.deepStrictEqual(await readFile(join(tree, "tools/app")), Buffer.from("run"));
});

test("rejects one byte over the inflated input budget including padding", async (t) => {
  // arrange
  const { file, tree, bytes } = await archive(t, { name: "package/app", body: "a" });

  // act & assert
  await assert.rejects(extractPackage(file, tree, undefined, bytes.length - 1), {
    message: "Inflated npm package exceeds its limit.",
  });
});

for (const type of ["fifo", "link", "block-device"] as const) {
  test(`rejects a ${type} member`, async (t) => {
    // arrange
    const { file, tree } = await archive(t, {
      name: "package/unsafe",
      type,
      linkname: "package/app",
    });

    // act & assert
    await assert.rejects(extractPackage(file, tree), { message: "Unsupported npm package entry." });
  });
}

test("rejects a truncated tar member", async (t) => {
  // arrange
  const { file, tree, bytes } = await archive(t, { name: "package/app", body: "run" });
  await writeFile(file, gzipSync(bytes.subarray(0, 513)));

  // act & assert
  await assert.rejects(extractPackage(file, tree), Error);
});

test("rejects a cancelled extraction", async (t) => {
  // arrange
  const { file, tree } = await archive(t, { name: "package/app", body: "run" });

  // act & assert
  await assert.rejects(extractPackage(file, tree, AbortSignal.abort()), { name: "AbortError" });
});
