/** @fileoverview Exercise plugin source consent in a real Pi terminal. */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import { rewritePublishedManifest } from "../../lib/published-marketplace.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const WAIT_MS = 30000;

function marker(world: ScenarioWorld): string {
  return path.join(world.tokens.projectDir, "launches");
}

Given("a local tool produces a plugin with a skill", async function (this: ScenarioWorld) {
  const home = this.tokens.projectDir;
  const root = path.join(home, "produced");
  await mkdir(path.join(root, "skills", "scan"), { recursive: true });
  await mkdir(path.join(root, ".claude-plugin"));
  await writeFile(
    path.join(root, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "demo", version: "1.0.0" }),
  );
  await writeFile(
    path.join(root, "skills", "scan", "SKILL.md"),
    "---\nname: scan\ndescription: Scan files\n---\nScan files.\n",
  );
  const script = path.join(home, "producer.cjs");
  await writeFile(
    script,
    `
    const fs = require("node:fs");
    const path = require("node:path");
    fs.appendFileSync(path.join(__dirname,"launches"),process.argv[2]+"\\n");
    if (process.argv[2]==="slow") setTimeout(()=>{},60000);
    else process.stdout.write(path.join(__dirname,"produced")+"\\n");
  `,
  );
  this.setTuiVariable("PRODUCER", script);
  assert.ok(existsSync(script));
});

async function answer(world: ScenarioWorld, key: string, result: string): Promise<void> {
  const tui = world.requireTuiSession();
  const mark = tui.markOutput();
  tui.typeText(key);
  // Closing the prompt can redraw an earlier failure while the install is still running.
  await tui.waitForTextAfter(result, mark, WAIT_MS);
  await tui.waitForQuiet(250, WAIT_MS);
}

When(
  "the marketplace changes the plugin command to {string}",
  async function (this: ScenarioWorld, command: string) {
    await rewritePublishedManifest(
      this.requirePublished("fixtures"),
      JSON.stringify({
        name: "fixtures",
        owner: { name: "features" },
        plugins: [{ name: "demo", source: { source: "command", command } }],
      }),
    );
  },
);

When("the user accepts the plugin command", async function (this: ScenarioWorld) {
  await answer(this, "\r", "(installed)");
});

When("the user accepts the slow plugin command", async function (this: ScenarioWorld) {
  await answer(this, "\r", "(failed)");
});

When("the user declines the plugin command", async function (this: ScenarioWorld) {
  await answer(this, "\u001b", "(failed)");
});

Then(
  "pi asks to run {string} for {string}",
  async function (this: ScenarioWorld, command: string, id: string) {
    const tui = this.requireTuiSession();
    const title = `Run this command for ${id}?`;
    await tui.waitForScreen((lines) => lines.some((line) => line.trim() === title), WAIT_MS, title);
    const lines = tui.screenLines().map((line) => line.trim());
    const start = lines.indexOf(title);
    assert.deepStrictEqual(lines.slice(start, start + 3), [
      title,
      command,
      "It runs with your permissions and can access files and the network.",
    ]);
  },
);

Then(
  "pi refuses the plugin command because {string}",
  async function (this: ScenarioWorld, reason: string) {
    await this.requireTuiSession().waitForText(reason, WAIT_MS);
  },
);

Then("the plugin producer has not run", function (this: ScenarioWorld) {
  assert.strictEqual(existsSync(marker(this)), false);
});

Then(
  "the plugin producer ran once for {string}",
  async function (this: ScenarioWorld, name: string) {
    assert.strictEqual(await readFile(marker(this), "utf8"), name + "\n");
  },
);

Then(
  "the installed plugin is an independent copy of the producer's files",
  async function (this: ScenarioWorld) {
    const cwd = this.tokens.projectDir;
    const clones = path.join(cwd, ".pi", "pi-claude-marketplace", "plugin-clones");
    const keys = await readdir(clones);
    assert.strictEqual(keys.length, 1);
    const [key] = keys;
    assert.ok(key);
    const file = path.join("skills", "scan", "SKILL.md");
    const root = path.join(cwd, "produced");
    const content = await readFile(path.join(root, file), "utf8");
    await rm(root, { recursive: true });
    assert.strictEqual(await readFile(path.join(clones, key, file), "utf8"), content);
  },
);

Then(
  "the plugin producer runs a second time without a prompt",
  async function (this: ScenarioWorld) {
    const tui = this.requireTuiSession();
    await tui.waitForScreen(
      (lines) => lines.some((line) => /up.to.date|Run this command for demo@fixtures/iu.test(line)),
      WAIT_MS,
      "the result of updating the approved plugin",
    );
    assert.ok(
      !tui.screenLines().some((line) => line.includes("Run this command for demo@fixtures?")),
    );
    assert.strictEqual(await readFile(marker(this), "utf8"), "demo\ndemo\n");
  },
);

When("the user confirms the browser install", function (this: ScenarioWorld) {
  this.requireTuiSession().typeText("\r");
});

When("the user accepts the plugin command in the browser", async function (this: ScenarioWorld) {
  await answer(this, "\r", "Installed demo.");
});

When("the user declines the plugin command in the browser", async function (this: ScenarioWorld) {
  await answer(this, "\u001b", "Install failed for demo");
});
