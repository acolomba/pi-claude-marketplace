/** @fileoverview The local plugin sources and the traffic after a user installs one. */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { runCommand } from "../../lib/pi-commands.ts";
import { pluginArchive } from "../../lib/plugin-archive.ts";
import {
  rewritePublishedManifest,
  writePublishedMarketplaceFiles,
} from "../../lib/published-marketplace.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

interface MetadataWorld extends ScenarioWorld {
  registryMark?: number;
  archiveMark?: ReturnType<ScenarioWorld["gitHost"]["mark"]>;
  launches?: string;
  helpers?: string;
}

async function log(world: ScenarioWorld, name: string) {
  const file = join(world.tokens.projectDir, name);
  return existsSync(file) ? readFile(file, "utf8") : "";
}

async function sourceEntry(world: ScenarioWorld, name: string, provider: string) {
  if (provider === "npm") {
    return { source: { source: "npm", package: "scan-plugin", version: "1.0.0" } };
  }

  if (provider === "command") {
    return { source: { source: "command", command: "node $PRODUCER demo" } };
  }

  assert.strictEqual(provider, "archive");
  world.gitHost.serveFile(
    "plugins",
    "demo.zip",
    pluginArchive([
      {
        name: "skills/scan/SKILL.md",
        text: "---\nname: scan\ndescription: Scan files\n---\nScan.\n",
      },
      { name: "plugin.json", text: JSON.stringify({ name, version: "1.0.0" }) },
    ]),
  );
  const script = join(world.tokens.projectDir, "headers.cjs");
  await writeFile(
    script,
    `require("node:fs").appendFileSync(require("node:path").join(__dirname,"helper-runs"), "run");process.stdout.write("{}");`,
  );
  world.setTuiVariable("MINT", script);
  return {
    source: { source: "archive", url: "https://github.com/acme/plugins/demo.zip" },
    strict: false,
    headersHelper: "node $MINT",
  };
}

Given(
  "the marketplace offers {string} from a {word} source",
  async function (this: ScenarioWorld, name: string, provider: string) {
    const entry = await sourceEntry(this, name, provider);
    await rewritePublishedManifest(
      this.requirePublished("fixtures"),
      JSON.stringify({
        name: "fixtures",
        owner: { name: "features" },
        plugins: [{ name, version: "1.0.0", ...entry }],
      }),
    );
  },
);

Given(
  "the user installed {string} from the {word} source and accepted any source command",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: MetadataWorld, id: string, provider: string) {
    const command = "/claude:plugin install " + id + " --scope project";
    if (provider === "npm") {
      const result = await runCommand(this.pi, command);
      assert.strictEqual(result.severity, "info");
    } else {
      const tui = await this.startTuiSession();
      tui.sendLine(command);
      await tui.waitForText("Run this command for " + id + "?", 30000);
      const mark = tui.markOutput();
      tui.typeText("\r");
      await tui.waitForTextAfter("installed", mark, 30000);
      await tui.waitForQuiet(250, 30000);
    }

    this.registryMark = this.requireNpmRegistry().mark();
    this.archiveMark = this.gitHost.mark();
    this.launches = await log(this, "launches");
    this.helpers = await log(this, "helper-runs");
    assert.strictEqual(this.launches, provider === "command" ? "demo\n" : "");
    assert.strictEqual(this.helpers, provider === "archive" ? "run" : "");
  },
);

Then(
  "no plugin source ran or received a request after the install",
  async function (this: MetadataWorld) {
    assert.ok(this.registryMark !== undefined && this.archiveMark !== undefined);
    assert.deepStrictEqual(this.requireNpmRegistry().requestsSince(this.registryMark), []);
    assert.deepStrictEqual(this.gitHost.requestHeadersSince(this.archiveMark), []);
    assert.strictEqual(await log(this, "launches"), this.launches);
    assert.strictEqual(await log(this, "helper-runs"), this.helpers);
  },
);

async function addApp(world: ScenarioWorld, dependency: string, archive: boolean) {
  const published = world.requirePublished("fixtures");
  const catalog = JSON.parse(await readFile(published.manifestPath, "utf8")) as {
    plugins: unknown[];
  };
  const app = { name: "app", version: "1.0.0" };
  const manifest = JSON.stringify({ ...app, dependencies: [dependency] });
  const skill = "---\nname: app\ndescription: Use the dependency\n---\nRead the files.\n";
  if (archive) {
    world.gitHost.serveFile(
      "plugins",
      "app.zip",
      pluginArchive([
        { name: ".claude-plugin/plugin.json", text: manifest },
        { name: "skills/app/SKILL.md", text: skill },
      ]),
    );
    catalog.plugins.push({
      ...app,
      source: { source: "archive", url: "https://github.com/acme/plugins/app.zip" },
    });
  } else {
    await writePublishedMarketplaceFiles(published, {
      "plugins/app/.claude-plugin/plugin.json": manifest,
      "plugins/app/skills/app/SKILL.md": skill,
    });
    catalog.plugins.push({ ...app, source: "./plugins/app", dependencies: [dependency] });
  }

  await rewritePublishedManifest(published, JSON.stringify(catalog));
}

Given(
  "the marketplace offers a zip whose plugin alone declares a dependency on {string}",
  async function (this: ScenarioWorld, dependency: string) {
    await addApp(this, dependency, true);
  },
);

Given(
  "the marketplace adds a local plugin that depends on {string}",
  async function (this: ScenarioWorld, dependency: string) {
    await addApp(this, dependency, false);
  },
);
