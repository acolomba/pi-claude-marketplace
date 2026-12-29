/** @fileoverview The controls and pages of the marketplaces in the plugin browser. */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chmod, readFile, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import { callStub, checkNoServers } from "../../lib/browser-install.ts";
import {
  currentPickerScreen,
  holdPickerRead,
  checkSourceSecret,
  pickerControls,
  pickerText,
  pressFieldKey,
  sourceField,
} from "../../lib/plugin-picker.ts";
import { expandTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// Git appends /info/refs after a query. Map the whole address to the repository
// so both attempts reach the same loopback server.
Given(
  "git maps the address {string} to the marketplace {string}",
  async function (this: ScenarioWorld, address: string, name: string) {
    const target = this.requirePublished(name);
    assert.equal(target.kind, "url");
    const config = path.join(this.tokens.home, ".gitconfig");
    const alias = expandTokens(address, this.tokens);
    await writeFile(config, '[url "' + target.source + '"]\n\tinsteadOf = ' + alias + "\n", {
      flag: "wx",
    });
    this.onRelease(() => rm(config, { force: true }));
  },
);

interface CopyWorld extends ScenarioWorld {
  copiedCommand?: string;
}

When("the user copies the marketplace command from the message", function (this: CopyWorld) {
  const rows = currentPickerScreen(this.requireTuiSession());
  const command = rows.find((line) => line.startsWith("/claude:plugin marketplace add "));
  assert.ok(command);
  this.copiedCommand = command;
});

When(
  "the user runs the copied marketplace command in the same terminal",
  function (this: CopyWorld) {
    assert.ok(this.copiedCommand);
    this.requireTuiSession().sendLine(this.copiedCommand);
  },
);

When(
  "the user presses {string} in the source field",
  async function (this: ScenarioWorld, key: string) {
    await pressFieldKey(this.requireTuiSession(), key);
  },
);

Then("the plugin browser shows no control", function (this: ScenarioWorld) {
  assert.deepStrictEqual(pickerControls(this.requireTuiSession().screenLines()), []);
});

Then(
  "only the source field has shown {string}",
  async function (this: ScenarioWorld, secret: string) {
    const { events } = await this.requireTuiSession().snapshot();
    const output = events
      .flatMap((event) => (event.kind === "output" ? [event.text] : []))
      .join("");
    checkSourceSecret(output, secret);
  },
);

Then("the source field shows {string}", async function (this: ScenarioWorld, text: string) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.deepStrictEqual(await sourceField(events), { focused: true, text: pickerText(text) });
});

// A link still reads normally, but the config writer refuses to replace it.
Given(
  "the project local configuration is a link to the same contents",
  async function (this: ScenarioWorld) {
    const file = path.join(this.scopeRoot("project"), "claude-plugins.local.json");
    const copy = file + ".target";
    await rename(file, copy);
    await symlink(copy, file);
  },
);

Then("the base config bytes of the user scope are unchanged", async function (this: ScenarioWorld) {
  const file = "claude-plugins.json";
  const before = this.rememberedConfigBytes.get("user")?.find(([name]) => name === file);
  assert.ok(before);
  assert.deepStrictEqual(await readFile(path.join(this.scopeRoot("user"), file)), before[1]);
});

/** The first configuration read of the command is under its scope lock. */
When(
  "the user starts the marketplace command while its first read is pending",
  async function (this: ScenarioWorld & { releaseRead?: () => Promise<void> }) {
    const root = this.scopeRoot("project");
    this.releaseRead = await holdPickerRead(
      this.requireTuiSession(),
      path.join(root, "claude-plugins.json"),
      "\r",
    );
    this.onRelease(async () => this.releaseRead?.());
    assert.ok(
      existsSync(path.join(root, "pi-claude-marketplace", ".state-lock")),
      "the marketplace command owns the project lock",
    );
  },
);

Then(
  "the {word} scope holds no data directory for the marketplace {string}",
  function (this: ScenarioWorld, scope: string, name: string) {
    const root = path.join(this.scopeRoot(scope), "pi-claude-marketplace", "data");
    assert.equal(existsSync(path.join(root, name)), false);
  },
);

Then(
  "the running pi can call the stub mcp server of app",
  { timeout: 60000 },
  async function (this: ScenarioWorld) {
    await callStub(this.requireTuiSession(), this.mcpProfile, this.tokens.home);
  },
);

Then(
  "the running pi offers no mcp servers",
  { timeout: 30000 },
  async function (this: ScenarioWorld) {
    await checkNoServers(this);
  },
);

Then(
  "the {word} scope has no browser installation record",
  function (this: ScenarioWorld, scope: string) {
    const file = path.join(this.scopeRoot(scope), "pi-claude-marketplace", "state.json");
    assert.equal(existsSync(file), false);
  },
);

Given(
  "the saved data of {string} in the {word} scope is read-only",
  async function (this: ScenarioWorld, id: string, scope: string) {
    assert.match(id, /^[a-z0-9-]+@[a-z0-9-]+$/u);
    const [plugin, marketplace] = id.split("@");
    assert.ok(plugin && marketplace);
    const directory = path.join(
      this.scopeRoot(scope),
      "pi-claude-marketplace",
      "data",
      marketplace,
      plugin,
    );
    const { mode } = await stat(directory);
    await chmod(directory, 0o555);
    this.onRelease(() => chmod(directory, mode));
    await assert.rejects(writeFile(path.join(directory, "probe"), "", { flag: "wx" }), {
      code: "EACCES",
    });
  },
);
