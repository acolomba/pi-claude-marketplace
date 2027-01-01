/** @fileoverview The registry plugin and the marker its lifecycle scripts leave behind. */

import assert from "node:assert/strict";
import { lstat } from "node:fs/promises";
import { join } from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { rewritePublishedManifest } from "../../lib/published-marketplace.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the npm registry serves the plugin package {string} at {string} with failing scripts",
  async function (this: ScenarioWorld, name: string, version: string): Promise<void> {
    const registry = await this.useNpmRegistry();
    registry.servePlugin({ name, version });
  },
);

Given(
  "the marketplace {string} offers {string} from {string} by {string}",
  async function (
    this: ScenarioWorld,
    marketplace: string,
    plugin: string,
    name: string,
    selector: string,
  ): Promise<void> {
    const registry = this.requireNpmRegistry();
    const served = registry.served({ name, version: "1.0.0" });
    let request;
    switch (selector) {
      case "inline version":
        request = { package: name + "@1.0.0" };
        break;
      case "latest tag":
        request = { package: name, version: "latest" };
        break;
      case "explicit registry":
      case "https tarball": {
        const response = await fetch(served.resolved);
        assert.strictEqual(response.status, 200);
        this.gitHost.serveFile("plugins", "demo.tgz", Buffer.from(await response.arrayBuffer()));
        const tarball = this.gitHost.fileUrl("plugins", "demo.tgz");
        const dist = { tarball, integrity: served.integrity };
        const metadata = { name, versions: { "1.0.0": { name, version: "1.0.0", dist } } };
        this.gitHost.serveFile("plugins", name, Buffer.from(JSON.stringify(metadata)));
        registry.arm(name, 404);
        request =
          selector === "https tarball"
            ? { package: tarball }
            : { package: name, version: "1.0.0", registry: this.gitHost.fileUrl("plugins", "") };
        break;
      }

      default:
        assert.fail("Unknown npm selector " + selector);
    }

    const source = { source: "npm", ...request };
    await rewritePublishedManifest(
      this.requirePublished(marketplace),
      JSON.stringify({
        name: marketplace,
        owner: { name: "features" },
        plugins: [{ name: plugin, source }],
      }),
    );
  },
);

Then("no npm lifecycle script ran", async function (this: ScenarioWorld): Promise<void> {
  await assert.rejects(lstat(join(this.tokens.home, "npm-script-ran")), { code: "ENOENT" });
});

Then(
  "the npm registry serves only the plugin package {string} at {string}",
  function (this: ScenarioWorld, name: string, version: string): void {
    const served = this.requireNpmRegistry().served({ name, version });
    const requests = this.npmRequestsOfLastCommand();
    const metadata = requests.filter(({ path }) => path !== served.path);
    assert.ok(metadata.length > 0);
    for (const request of metadata) {
      assert.deepStrictEqual(request, { method: "GET", status: 200, path: "/" + name });
    }

    assert.deepStrictEqual(
      requests.filter(({ path }) => path === served.path),
      [{ method: "GET", status: 200, path: served.path }],
    );
  },
);
