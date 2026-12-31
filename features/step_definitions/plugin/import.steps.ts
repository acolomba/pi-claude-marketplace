/**
 * @fileoverview Steps about `import`: its state-file inputs and what it leaves
 * in a scope that it did not select.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the import state of the {word} scope has an unsupported schema version",
  async function (this: ScenarioWorld, scope: string): Promise<void> {
    const file = path.join(this.scopeRoot(scope), "pi-claude-marketplace", "state.json");
    const bytes = '{"schemaVersion":999,"marketplaces":{}}';
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes, { flag: "wx" });
    this.onRelease(() => rm(file, { force: true }));
    assert.strictEqual(await readFile(file, "utf8"), bytes);
  },
);

Given(
  "the browser uses the project claude folder for user settings",
  function (this: ScenarioWorld) {
    this.setTuiVariable("CLAUDE_CONFIG_DIR", path.join(this.tokens.projectDir, ".claude"));
  },
);

Given(
  "the local claude code settings of the project enable {string}",
  async function (this: ScenarioWorld, plugin: string) {
    const file = path.join(this.tokens.projectDir, ".claude", "settings.local.json");
    const bytes = JSON.stringify({ enabledPlugins: { [plugin]: true } });
    await writeFile(file, bytes, { flag: "wx" });
    this.onRelease(() => rm(file, { force: true }));
    assert.equal(await readFile(file, "utf8"), bytes);
  },
);

When("the project scope folder becomes read-only for import", async function (this: ScenarioWorld) {
  const root = this.scopeRoot("project");
  const original = (await stat(root)).mode;
  this.onRelease(() => chmod(root, original));
  await chmod(root, 0o555);
  assert.strictEqual((await stat(root)).mode & 0o777, 0o555);
});

When(
  "the project scope folder becomes writable again for import",
  async function (this: ScenarioWorld) {
    const root = this.scopeRoot("project");
    await chmod(root, 0o755);
    assert.strictEqual((await stat(root)).mode & 0o777, 0o755);
  },
);

// A scope that no command has touched has no state file at all, so the shared
// record steps, which read an existing record, cannot state it.
Then(
  "the import leaves no installation record in the {word} scope",
  function (this: ScenarioWorld, scope: string) {
    const file = path.join(this.scopeRoot(scope), "pi-claude-marketplace", "state.json");
    assert.strictEqual(existsSync(file), false, `${file} exists`);
  },
);
