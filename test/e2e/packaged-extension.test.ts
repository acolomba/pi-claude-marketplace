import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { encodeSecretField } from "../../extensions/pi-claude-marketplace/domain/secret-field.ts";
import { resolvePiRuntime } from "../../features/lib/pi-runtime.ts";

import { runJsonOutputRuntime } from "./json-output-runtime.ts";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

// The package is built and unpacked in a temporary folder, so `dist/` of the
// checkout stays as it is and the package cannot load anything from the
// checkout's `node_modules`. The test also loads the two entries of a child process,
// which the manifest does not name.
test("the packed npm package loads in real Pi, adds a marketplace, prints a secret, and ships no TypeScript", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "pi-cm-package-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const built = path.join(root, "built");
  execFileSync(process.execPath, ["scripts/build-package.mjs", built], { cwd: REPO_ROOT });
  const tarball = execFileSync("npm", ["pack", built, "--silent", "--pack-destination", root], {
    cwd: root,
    encoding: "utf8",
  }).trim();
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
  const secretsFile = path.join(root, "claude-plugins.secrets.json");
  await writeFile(
    secretsFile,
    JSON.stringify({ pluginSecrets: { "demo@/src": { options: { token: "dummy-value-7" } } } }),
  );
  const printed = (key: string): readonly [string, string, number | null] => {
    const field = encodeSecretField({
      plugin: "demo@/src",
      secretsFile,
      configFile: path.join(root, "claude-plugins.json"),
      fieldClass: "plain",
      parts: [{ kind: "secret", key }],
    });
    const { stdout, stderr, status } = spawnSync(
      process.execPath,
      [path.join(packageRoot, "extensions/pi-claude-marketplace/print-option.cjs"), field],
      { cwd: root, encoding: "utf8" },
    );
    return [stdout, stderr, status];
  };

  // act
  const run = await runJsonOutputRuntime({
    runtime: resolvePiRuntime(REPO_ROOT),
    mode: "json",
    startupProbe: false,
    persist: false,
    extensions: [...entries, ...children],
    command: `/claude:plugin marketplace add ${marketplace}`,
  });
  const saved = printed("token");
  const missing = printed("other");

  // assert
  assert.strictEqual(run.exitCode, 0);
  assert.strictEqual(run.stderr, "");
  const payloads = run.records.flatMap((record) => {
    const entry = record.entry as
      { customType?: string; data: { origin: { invocationId: string } } } | undefined;
    return record.type === "entry_appended" && entry?.customType === "claude-plugin"
      ? [entry.data]
      : [];
  });
  assert.deepStrictEqual(payloads, [
    {
      schemaVersion: 1,
      kind: "cascade",
      origin: {
        kind: "command",
        commandId: "marketplace add",
        invocationId: payloads[0]?.origin.invocationId,
      },
      severity: "info",
      needsReload: false,
      marketplaces: [{ name: "packed", scope: "user", status: "added", plugins: [] }],
    },
  ]);
  // D-PO5-02: the program that gives a server its secret.
  assert.deepStrictEqual(
    { saved, missing },
    { saved: ["dummy-value-7", "", 0], missing: ["", "", 1] },
  );
  const files = await readdir(packageRoot, { recursive: true });
  assert.deepStrictEqual(files.filter((file) => !file.includes(path.sep)).sort(), [
    "CHANGELOG.md",
    "COPYING",
    "LICENSE",
    "README.commands.es.md",
    "README.commands.md",
    "README.es.md",
    "README.md",
    "THIRD-PARTY-LICENSES.txt",
    "extensions",
    "package.json",
    "schema",
  ]);
  assert.deepStrictEqual(
    files.filter((file) => file.endsWith(".ts")),
    [],
  );
});
