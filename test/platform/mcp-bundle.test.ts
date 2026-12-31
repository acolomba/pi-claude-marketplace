import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import { mcpBundleReader } from "../../extensions/pi-claude-marketplace/platform/mcp-bundle.ts";
import { pluginArchive } from "../../features/lib/plugin-archive.ts";

const SERVER = { mcp_config: { command: "node" } };

async function fixture(t: TestContext, manifest: unknown) {
  const scopeRoot = await mkdtemp(join(tmpdir(), "bundle-"));
  t.after(() => rm(scopeRoot, { recursive: true, force: true }));
  const extensionRoot = join(scopeRoot, "pi-claude-marketplace");
  const source = join(scopeRoot, "server.mcpb");
  const zip = pluginArchive([{ name: "manifest.json", text: JSON.stringify(manifest) }]);
  await writeFile(source, zip);
  const cache = join(extensionRoot, "mcpb");
  const root = join(cache, createHash("sha256").update(zip).digest("hex"));
  return { cache, root, zip, source, read: mcpBundleReader({ scopeRoot, extensionRoot }) };
}

test("a local bundle resolves its directory and qualifies references on repeated installs", async (t) => {
  // arrange
  const { read, root, source } = await fixture(t, {
    name: "db",
    server: {
      mcp_config: {
        command: "node",
        args: ["${__dirname}/db.js", "${user_config.empty}"],
        env: { COLOR: "${user_config.color}" },
      },
    },
    user_config: { color: { default: "green" } },
  });

  // act
  const first = await read(source);
  const second = await read(source);

  // assert
  assert.deepStrictEqual(first, {
    options: { "db.color": { default: "green" } },
    servers: {
      db: {
        command: "node",
        args: [root + "/db.js", "${user_config.db.empty}"],
        env: { COLOR: "${user_config.db.color}" },
      },
    },
  });
  assert.deepStrictEqual(second, first);
});

test("an HTTPS bundle uses the checked archive download", async (t) => {
  // arrange
  const { read, zip } = await fixture(t, { name: "db", server: SERVER });
  t.mock.method(globalThis, "fetch", () => Promise.resolve(new Response(zip)));

  // act
  const result = await read("https://plugins.example/db.dxt");

  // assert
  assert.deepStrictEqual(result, { options: {}, servers: { db: { command: "node" } } });
});

test("an invalid manifest leaves no staged files", async (t) => {
  // arrange
  const { read, source, cache } = await fixture(t, { name: "db" });

  // act
  const result = await read(source);

  // assert
  assert.strictEqual(result, undefined);
  assert.deepStrictEqual(await readdir(cache), []);
});

test("a required or sensitive setting cannot fall back to the author's default", async (t) => {
  // arrange
  const { read, source } = await fixture(t, {
    name: "db",
    server: SERVER,
    user_config: {
      color: { required: true, default: "red" },
      key: { sensitive: true, default: "secret" },
    },
  });

  // act
  const result = await read(source);

  // assert
  assert.deepStrictEqual(result?.servers, {
    db: { command: "node", _bundleRequired: ["${user_config.db.color}"] },
  });
  assert.deepStrictEqual(result?.options, {
    "db.color": { required: true },
    "db.key": { sensitive: true },
  });
});

test("a directory cannot serve as a bundle", async (t) => {
  // arrange
  const { read, cache } = await fixture(t, {});

  // act
  const result = await read(cache);

  // assert
  assert.strictEqual(result, undefined);
});

test("a file in place of the cache directory prevents promotion", async (t) => {
  // arrange
  const { read, cache, root, source } = await fixture(t, { name: "db", server: SERVER });
  await mkdir(cache, { recursive: true });
  await writeFile(root, "occupied");

  // act
  const result = await read(source);

  // assert
  assert.strictEqual(result, undefined);
});
