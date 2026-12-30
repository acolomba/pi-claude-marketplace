import assert from "node:assert/strict";
import { mkdir, readFile, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { pluginCloneKey } from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { makePresenceProbe } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts";
import { createLoadPluginDetails } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/plugin-details.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  buildInstalledPluginRecord,
  mergeMarketplaceIntoState,
} from "../../edge/handlers/marketplace-seed.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

const git = { source: "url", url: "https://example.org/alpha", sha: "a".repeat(40) };
const alpha = { name: "alpha", source: "./alpha", description: "Catalog" };
const loadDetails = createLoadPluginDetails({
  isRegularFile: async (file) => (await stat(file)).isFile(),
  readTextFile: (file) => readFile(file, "utf8"),
  makePresenceProbe,
});

async function catalog(
  cwd: string,
  scope: Scope,
  entries: readonly object[],
  options: { readonly name?: string; readonly installed?: Record<string, unknown> } = {},
) {
  const locations = locationsFor(scope, cwd);
  const marketplaceRoot = path.join(cwd, scope);
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const manifest = JSON.stringify({
    name: options.name ?? "acme",
    owner: { name: "Ann" },
    plugins: entries,
  });
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await mkdir(locations.extensionRoot, { recursive: true });
  await writeFile(manifestPath, manifest);
  await mergeMarketplaceIntoState(locations.extensionRoot, "acme", {
    name: "acme",
    scope,
    source: { kind: "path", raw: marketplaceRoot },
    addedFromCwd: cwd,
    marketplaceRoot,
    manifestPath,
    lastSuccessfulManifest: manifest,
    plugins: options.installed === undefined ? {} : { alpha: options.installed },
  });
  return { locations, marketplaceRoot, manifestPath };
}

async function writePlugin(root: string): Promise<void> {
  await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(root, ".claude-plugin/plugin.json"),
    JSON.stringify({ name: "alpha", description: "Disk", author: { name: "Ann" } }),
  );
}

test("a missing marketplace and a missing plugin have no details", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  await catalog(cwd, "project", []);

  // act
  const missing = await loadDetails(cwd, "user", "acme", "alpha");
  const absent = await loadDetails(cwd, "project", "acme", "alpha");

  // assert
  assert.deepEqual(missing, {});
  assert.deepEqual(absent, {});
});

test("uses the selected scope and fills only missing fields from disk", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  const { marketplaceRoot } = await catalog(cwd, "project", [alpha]);
  await catalog(cwd, "user", [{ ...alpha, description: "User" }]);
  await writePlugin(path.join(marketplaceRoot, "alpha"));

  // act
  const project = await loadDetails(cwd, "project", "acme", "alpha");
  const user = await loadDetails(cwd, "user", "acme", "alpha");

  // assert
  assert.deepEqual(project, { description: "Catalog", author: { name: "Ann" } });
  assert.deepEqual(user, { description: "User" });
});

test("ignores a manifest link outside the plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  const { marketplaceRoot } = await catalog(cwd, "project", [alpha]);
  await writePlugin(cwd);
  const folder = path.join(marketplaceRoot, "alpha/.claude-plugin");
  await mkdir(folder, { recursive: true });
  await symlink(path.join(cwd, ".claude-plugin/plugin.json"), path.join(folder, "plugin.json"));

  // act
  const details = await loadDetails(cwd, "project", "acme", "alpha");

  // assert
  assert.deepEqual(details, { description: "Catalog" });
});

test("reads a pinned clone only when present", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  const { locations } = await catalog(cwd, "project", [{ ...alpha, source: git }]);
  const root = await locations.pluginCloneDir(pluginCloneKey(git.url, git.sha));

  // act
  const cold = await loadDetails(cwd, "project", "acme", "alpha");
  await assert.rejects(stat(root), { code: "ENOENT" });
  await writePlugin(root);
  const warm = await loadDetails(cwd, "project", "acme", "alpha");

  // assert
  assert.deepEqual(cold, { description: "Catalog" });
  assert.deepEqual(warm, { description: "Catalog", author: { name: "Ann" } });
});

test("rejects a reserved catalog name", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  await catalog(cwd, "project", [alpha], { name: "builtin" });

  // act & assert
  await assert.rejects(loadDetails(cwd, "project", "acme", "alpha"), /reserved/u);
});

test("reports an unreadable catalog", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  const { manifestPath } = await catalog(cwd, "project", [alpha]);
  await writeFile(manifestPath, "{");

  // act & assert
  await assert.rejects(loadDetails(cwd, "project", "acme", "alpha"), /not valid JSON/u);
});

const refused = { ...alpha, strict: "yes" };

for (const [label, entries, disabled] of [
  ["dropped", [], false],
  ["disabled and dropped", [], true],
  ["refused", [refused], false],
  ["pinned to an uncached commit", [{ name: "alpha", source: git }], false],
] as const) {
  test(`reads the installed copy when the plugin is ${label}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "details-");
    const locations = locationsFor("project", cwd);
    const sha = "b".repeat(40);
    const resolvedSource = await locations.pluginCloneDir(pluginCloneKey(git.url, sha));
    const installed = { ...installedRecord(resolvedSource, disabled), resolvedSha: sha };
    await catalog(cwd, "project", entries, { installed });
    await writePlugin(resolvedSource);

    // act
    const details = await loadDetails(cwd, "project", "acme", "alpha");

    // assert
    assert.deepEqual(details, { description: "Disk", author: { name: "Ann" } });
  });
}

function installedRecord(resolvedSource: string, disabled = false) {
  return buildInstalledPluginRecord(
    { version: "1.0.0", resolvedSource, disabled },
    { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
  );
}

for (const location of ["missing", "outside"]) {
  test(`ignores a dropped plugin whose copy is ${location} its marketplace`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "details-");
    const resolvedSource = path.join(cwd, location === "missing" ? "project/alpha" : "outside");
    await catalog(cwd, "project", [], { installed: installedRecord(resolvedSource) });
    if (location === "outside") {
      await writePlugin(resolvedSource);
    }

    // act
    const details = await loadDetails(cwd, "project", "acme", "alpha");

    // assert
    assert.deepEqual(details, {});
  });
}

test("a refused entry cannot supply details from its source", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "details-");
  const { marketplaceRoot } = await catalog(cwd, "project", [refused]);
  await writePlugin(path.join(marketplaceRoot, "alpha"));

  // act
  const details = await loadDetails(cwd, "project", "acme", "alpha");

  // assert
  assert.deepEqual(details, {});
});
