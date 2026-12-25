import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { resolvePiRuntime } from "../../features/lib/pi-runtime.ts";

import { runJsonOutputRuntime } from "./json-output-runtime.ts";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

// The package is unpacked outside the checkout, so nothing it needs can come
// from the checkout's `node_modules`.
test("the packed npm package adds a marketplace in real Pi and ships no TypeScript", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "pi-cm-package-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  execFileSync(process.execPath, ["scripts/build-package.mjs"], { cwd: REPO_ROOT });
  execFileSync("npm", ["pack", "./dist/package", "--silent", "--pack-destination", root], {
    cwd: REPO_ROOT,
  });
  const [tarball] = await readdir(root);
  assert.ok(tarball !== undefined);
  execFileSync("tar", ["-xzf", tarball], { cwd: root });
  const packageRoot = path.join(root, "package");
  const manifest = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8")) as {
    readonly pi: { readonly extensions: readonly string[] };
  };
  const entries = manifest.pi.extensions.map((entry) => path.join(packageRoot, entry));
  const children = ["fork-child.js", "child-hooks.js"].map((file) =>
    path.join(packageRoot, "extensions/pi-claude-marketplace", file),
  );
  const marketplace = path.join(root, "marketplace");
  await mkdir(path.join(marketplace, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(marketplace, ".claude-plugin", "marketplace.json"),
    JSON.stringify({ name: "packed", owner: { name: "e2e" }, plugins: [] }),
  );

  // act
  const run = await runJsonOutputRuntime({
    runtime: resolvePiRuntime(REPO_ROOT),
    mode: "json",
    startupProbe: false,
    persist: false,
    extensions: [...entries, ...children],
    command: `/claude:plugin marketplace add ${marketplace}`,
  });

  // assert
  assert.strictEqual(run.exitCode, 0);
  assert.strictEqual(run.stderr, "");
  const outcomes = run.records.flatMap((record) => {
    const entry = record.entry as
      { customType?: string; data?: Record<string, unknown> } | undefined;
    return record.type === "entry_appended" && entry?.customType === "claude-plugin"
      ? [entry.data]
      : [];
  });
  assert.deepStrictEqual(
    outcomes.map((data) => [data?.kind, data?.severity]),
    [["cascade", "info"]],
  );
  const files = await readdir(packageRoot, { recursive: true });
  assert.deepStrictEqual(
    files.filter((file) => file.endsWith(".ts")),
    [],
  );
});
