/** @fileoverview ZIP sources, their request headers and the files left by a failed install. */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, readlink, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import { pluginArchive } from "../../lib/plugin-archive.ts";
import { rewritePublishedManifest } from "../../lib/published-marketplace.ts";

import type { ScenarioWorld } from "../../support/world.ts";

interface ArchiveWorld extends ScenarioWorld {
  savedArchiveFiles?: Map<string, Buffer | string>;
}

async function projectFiles(world: ScenarioWorld) {
  const root = world.scopeRoot("project");
  const files = new Map<string, Buffer | string>();
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  await Promise.all(
    entries.map(async (entry) => {
      const path = join(entry.parentPath, entry.name);
      if (entry.isSymbolicLink()) {
        files.set(relative(root, path), await readlink(path));
      } else if (entry.isFile()) {
        files.set(relative(root, path), await readFile(path));
      }
    }),
  );
  return files;
}

async function publishArchive(
  world: ScenarioWorld,
  kind: "checked" | "checksum" | "path" | "helper",
) {
  const zip = pluginArchive([
    {
      name: ".claude-plugin/plugin.json",
      text: JSON.stringify({ name: "demo", version: "1.0.0" }),
    },
    {
      name: "skills/scan/SKILL.md",
      text: "---\nname: scan\ndescription: Scan a project\n---\nScan this project.\n",
    },
    ...(kind === "path" ? [{ name: "../outside", text: "unsafe" }] : []),
  ]);
  world.gitHost.serveFile("plugins", "demo.zip", zip);
  const sha256 =
    kind === "checksum" ? "0".repeat(64) : createHash("sha256").update(zip).digest("hex");
  const source = { source: "archive", url: "https://github.com/acme/plugins/demo.zip", sha256 };
  const headers = {
    Authorization: "Bearer archive",
    "X-Plugin": "demo",
    Cookie: "blocked",
    "X-Forwarded-For": "blocked",
  };
  await rewritePublishedManifest(
    world.requirePublished("fixtures"),
    JSON.stringify({
      name: "fixtures",
      owner: { name: "features" },
      plugins: [
        {
          name: "demo",
          source,
          headers,
          version: "1.0.0",
          ...(kind === "helper" && { strict: false, headersHelper: "node $MINT" }),
        },
      ],
    }),
  );
}

Given(
  "the registry hosts a catalog and a plugin zip on the same origin",
  async function (this: ScenarioWorld) {
    await publishArchive(this, "checked");
    const catalog = {
      name: "tools",
      owner: { name: "features" },
      plugins: [
        {
          name: "demo",
          version: "1.0.0",
          source: { source: "archive", url: "https://registry.example/acme/plugins/demo.zip" },
        },
      ],
    };
    this.gitHost.serveFile("tools", "marketplace.json", Buffer.from(JSON.stringify(catalog)));
  },
);

Given("the marketplace offers a zip with a header helper", async function (this: ScenarioWorld) {
  await publishArchive(this, "helper");
  const script = join(this.tokens.projectDir, "mint.cjs");
  await writeFile(
    script,
    `
    require("node:fs").appendFileSync(require("node:path").join(__dirname,"helper-runs"),process.env.CLAUDE_CODE_PLUGIN_NAME+"\\n");
    process.stdout.write(JSON.stringify({Authorization:"Bearer private-marker"}));
  `,
  );
  this.setTuiVariable("MINT", script);
  assert.ok((await readFile(script, "utf8")).includes("private-marker"));
});

Given(
  "the marketplace offers a checked zip with entry headers for authorization, the plugin name, cookies and forwarding",
  async function (this: ScenarioWorld) {
    await publishArchive(this, "checked");
  },
);

Given("the marketplace offers a zip with a wrong checksum", async function (this: ScenarioWorld) {
  await publishArchive(this, "checksum");
});

Given(
  "the marketplace offers a zip with a path outside the plugin",
  async function (this: ScenarioWorld) {
    await publishArchive(this, "path");
  },
);

Given("the user saves the project plugin records and files", async function (this: ArchiveWorld) {
  this.savedArchiveFiles = await projectFiles(this);
  assert.ok(this.savedArchiveFiles.has(join("pi-claude-marketplace", "state.json")));
});

Then(
  "the archive host receives the authorization and plugin name without cookies or forwarding headers",
  function (this: ScenarioWorld) {
    const requests = this.requestHeadersOfLastCommand().map(({ path, headers }) => ({
      path,
      authorization: headers.authorization,
      plugin: headers["x-plugin"],
      cookie: headers.cookie,
      forwarded: headers["x-forwarded-for"],
    }));
    assert.deepStrictEqual(requests, [
      {
        path: "/acme/plugins/demo.zip",
        authorization: "Bearer archive",
        plugin: "demo",
        cookie: undefined,
        forwarded: undefined,
      },
    ]);
  },
);

Then(
  "the project plugin records and files match the saved copies",
  async function (this: ArchiveWorld) {
    assert.deepStrictEqual(await projectFiles(this), this.savedArchiveFiles);
  },
);

Then("pi asks to run the helper for the archive", async function (this: ScenarioWorld) {
  const tui = this.requireTuiSession();
  const title = "Run this command for demo@fixtures?";
  await tui.waitForScreen(
    (lines) => lines.some((line) => line.trim() === title),
    30000,
    "the archive confirmation",
  );
  assert.deepStrictEqual(
    tui
      .screenLines()
      .map((line) => line.trim())
      .filter(Boolean)
      .filter(
        (line) =>
          line === title ||
          line.startsWith("node ") ||
          line.startsWith("https://") ||
          line.startsWith("It runs "),
      ),
    [
      title,
      "node $MINT",
      "https://github.com/acme/plugins/demo.zip",
      "It runs with your permissions and can access files and the network.",
    ],
  );
});

Then(
  "neither the helper nor the archive host receives a request",
  async function (this: ScenarioWorld) {
    await assert.rejects(readFile(join(this.tokens.projectDir, "helper-runs")), { code: "ENOENT" });
    assert.deepStrictEqual(this.requestHeadersOfLastCommand(), []);
  },
);

Then(
  "the archive host receives the helper's credential once",
  async function (this: ScenarioWorld) {
    const rows = this.requestHeadersOfLastCommand().map(({ path, headers }) => [
      path,
      headers.authorization,
    ]);
    assert.deepStrictEqual(rows, [["/acme/plugins/demo.zip", "Bearer private-marker"]]);
    assert.strictEqual(
      await readFile(join(this.tokens.projectDir, "helper-runs"), "utf8"),
      "demo\n",
    );
    assert.ok(!this.requireTuiSession().text.includes("private-marker"));
    for (const content of (await projectFiles(this)).values()) {
      assert.ok(!content.includes("private-marker"));
    }
  },
);

Then("the archive host receives no second credential", async function (this: ScenarioWorld) {
  assert.deepStrictEqual(this.requestHeadersOfLastCommand(), []);
  assert.strictEqual(await readFile(join(this.tokens.projectDir, "helper-runs"), "utf8"), "demo\n");
});

When("the host replaces the archive with damaged bytes", function (this: ScenarioWorld) {
  this.gitHost.serveFile("plugins", "demo.zip", Buffer.from("broken"));
});
