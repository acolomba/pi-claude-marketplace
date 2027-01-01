import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  isBarePlugin,
  isInstallAddress,
  selectInstallPlugin,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-catalog.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { marketplaceRecord, seedState, stateFor } from "../scope-state-seeds.ts";

for (const [text, address, bare] of [
  ["demo", false, true],
  ["demo@tools", false, false],
  ["git@github.com:acme/tools.git", true, false],
  ["acme/tools#main", true, false],
  ["https://git.example.org/acme/tools.git", true, false],
  ["https://user@git.example.org/acme/tools.git", false, false],
  ["http://git.example.org/acme/tools.git", false, false],
  ["./local", false, false],
  ["https://example.org/marketplace.json", false, false],
] as const) {
  test(`classifies the install argument ${text}`, () => {
    assert.equal(isInstallAddress(text), address);
    assert.equal(isBarePlugin(text), bare);
  });
}

async function catalog(root: string, name: string, names: string[]): Promise<string> {
  const directory = path.join(root, name);
  await mkdir(path.join(directory, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(directory, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name,
      owner: { name: "owner" },
      plugins: names.map((plugin) => ({ name: plugin, source: "./plugin" })),
    }),
  );
  return directory;
}

test("resolves a bare name from visible catalogs and lists ambiguous choices", async (t) => {
  // arrange
  const { cwd, agentDir } = await createHermeticEnvironment(t, "bare-name-");
  const user = await catalog(cwd, "catalog", ["demo", "other"]);
  const project = await catalog(cwd, "local", ["demo"]);
  await seedState(path.join(agentDir, "pi-claude-marketplace"), stateFor("user", user, {}));
  await seedState(path.join(cwd, ".pi", "pi-claude-marketplace"), {
    ...stateFor("project", project, {}),
    marketplaces: { local: marketplaceRecord("local", "project", project, {}) },
  });

  // act
  const unique = await selectInstallPlugin(cwd, "user", "demo");
  const ambiguous = await selectInstallPlugin(cwd, "project", "demo");
  const fallback = await selectInstallPlugin(cwd, "project", "other");
  const absent = await selectInstallPlugin(cwd, "user", "unknown");

  // assert
  assert.deepEqual(unique, { plugin: "demo", marketplace: "catalog" });
  assert.deepEqual(fallback, { plugin: "other", marketplace: "catalog" });
  assert.deepEqual(ambiguous, { message: "Choose one plugin: demo@catalog, demo@local." });
  assert.deepEqual(absent, { message: "No plugin matches in the added marketplaces." });
});

test("refuses a project catalog that shadows an explicit source", async (t) => {
  // arrange
  const { cwd, agentDir } = await createHermeticEnvironment(t, "shadow-");
  const user = await catalog(cwd, "catalog", ["demo"]);
  const added = { name: "catalog", source: user };
  await seedState(path.join(agentDir, "pi-claude-marketplace"), stateFor("user", user, {}));
  await seedState(path.join(cwd, ".pi", "pi-claude-marketplace"), stateFor("project", cwd, {}));

  // act
  const direct = await selectInstallPlugin(cwd, "user", "acme/tools", added);
  const named = await selectInstallPlugin(cwd, "user", "demo", added);
  const shadow = await selectInstallPlugin(cwd, "project", "demo", added);
  const missing = await selectInstallPlugin(cwd, "user", "demo", { name: "gone", source: user });

  // assert
  assert.deepEqual(direct, { plugin: "demo", marketplace: "catalog", expectedSource: user });
  assert.deepEqual(named, direct);
  assert.deepEqual(shadow, {
    message: 'The marketplace "catalog" in this scope does not match that source.',
  });
  assert.deepEqual(missing, {
    message: 'The marketplace "gone" in this scope does not match that source.',
  });
});

test("an unreadable catalog prevents an unqualified install", async (t) => {
  // arrange
  const { cwd, agentDir } = await createHermeticEnvironment(t, "broken-");
  await seedState(path.join(agentDir, "pi-claude-marketplace"), stateFor("user", cwd, {}));

  // act
  const result = await selectInstallPlugin(cwd, "user", "demo");

  // assert
  assert.deepEqual(result, {
    message: 'Cannot search "catalog". Give the full plugin@marketplace name.',
  });
});
