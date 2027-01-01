import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { collectPluginClonesLocked } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts";
import {
  prepareSnapshot,
  withSourceSnapshots,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

async function fixture(t: TestContext) {
  const cwd = await mkdtemp(path.join(tmpdir(), "source-snapshot-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const locations = locationsFor("project", cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  const marketplace = {
    name: "tools",
    source: "./",
    marketplaceRoot: cwd,
    manifestPath: path.join(cwd, "marketplace.json"),
  };
  const source = { kind: "npm", raw: "demo", package: "demo" } as const;
  const entry = { name: "demo", source };
  const request = { locations, marketplace, source, entry };
  return { locations, request, cwd };
}

describe("prepareSnapshot", () => {
  test("a matching installed source is reused offline and a forged root is refused", async (t) => {
    // arrange
    const { locations, request } = await fixture(t);

    // act
    await withSourceSnapshots(
      locations,
      undefined,
      async () => {
        const copy = await prepareSnapshot(request);
        const installed = { resolvedSource: copy.pluginRoot, snapshot: copy.snapshot };
        const reused = await prepareSnapshot({ ...request, installed });

        // assert
        assert.deepStrictEqual(reused, copy);
        await assert.rejects(
          prepareSnapshot({ ...request, installed: { ...installed, resolvedSha: "a".repeat(40) } }),
          /source has changed/u,
        );
        await assert.rejects(
          prepareSnapshot({
            ...request,
            installed: { ...installed, resolvedSource: locations.extensionRoot },
          }),
          /source has changed/u,
        );
        await assert.rejects(
          prepareSnapshot({ ...request, installed, source: { ...request.source, version: "2" } }),
          /source has changed/u,
        );
      },
      { npm: (_source, _work, tree) => Promise.resolve(tree) },
    );
  });

  test("a sweep outside the operation leaves a pending copy alone", async (t) => {
    // arrange
    const { locations, request } = await fixture(t);
    const outside = AsyncLocalStorage.snapshot();

    // act
    await withSourceSnapshots(
      locations,
      undefined,
      async () => {
        const copy = await prepareSnapshot(request);
        await outside(() => collectPluginClonesLocked(locations));

        // assert
        assert.deepStrictEqual(await readdir(copy.pluginRoot), []);
      },
      { npm: (_source, _work, tree) => Promise.resolve(tree) },
    );
    assert.deepStrictEqual(await readdir(locations.pluginClonesDir), []);
  });

  test("a missing installed copy requires an update", async (t) => {
    // arrange
    const { locations, request } = await fixture(t);
    const copy = await withSourceSnapshots(locations, undefined, () => prepareSnapshot(request), {
      npm: (_source, _work, tree) => Promise.resolve(tree),
    });

    // act & assert
    await assert.rejects(
      prepareSnapshot({
        ...request,
        installed: { resolvedSource: copy.pluginRoot, snapshot: copy.snapshot },
      }),
      /Update the plugin first/u,
    );
  });

  test("the revision includes executable bits, link targets and exact bytes", async (t) => {
    // arrange
    const { locations, request } = await fixture(t);
    async function revision(mode: number, target: string, body: string) {
      const copy = await withSourceSnapshots(locations, undefined, () => prepareSnapshot(request), {
        npm: async (_source, _work, tree) => {
          await mkdir(path.join(tree, "bin"));
          await writeFile(path.join(tree, "bin", "script"), body, { mode });
          await symlink(target, path.join(tree, "link"));
          return tree;
        },
      });
      return copy.snapshot.revision;
    }

    // act
    const revisions = [
      await revision(0o600, "bin", "run\n"),
      await revision(0o700, "bin", "run\n"),
      await revision(0o600, "bin/script", "run\n"),
      await revision(0o600, "bin", "run\r\n"),
    ];

    // assert
    assert.strictEqual(new Set(revisions).size, 4);
  });

  test("refuses an acquisition outside a materializing operation", async (t) => {
    // arrange
    const { request } = await fixture(t);

    // act & assert
    await assert.rejects(prepareSnapshot(request), /individual install or update/);
  });

  test("promotes one copy for preview and install and removes private staging", async (t) => {
    // arrange
    const { locations, request } = await fixture(t);
    const npm = t.mock.fn(async (_source: unknown, _work: string, tree: string) => {
      await writeFile(path.join(tree, "example"), "ok");
      return tree;
    });

    // act
    await withSourceSnapshots(
      locations,
      undefined,
      async () => {
        const first = await prepareSnapshot(request);
        const second = await prepareSnapshot(request);

        // assert
        assert.strictEqual(first, second);
        assert.strictEqual(npm.mock.callCount(), 1);
        assert.deepStrictEqual(await readdir(first.pluginRoot), ["example"]);
        assert.match(first.snapshot.key, /^snapshot-[a-f0-9]{32}$/u);
      },
      { npm },
    );
  });
});

describe("withSourceSnapshots", () => {
  test("refuses a linked staging base before the adapter writes", async (t) => {
    // arrange
    const { locations, request, cwd } = await fixture(t);
    await symlink(cwd, path.dirname(await locations.sourcesStagingDir("test")), "junction");

    // act & assert
    await assert.rejects(
      withSourceSnapshots(locations, undefined, () => prepareSnapshot(request)),
      /symlink/i,
    );
  });

  test("only the catalog origin can use a trusted project helper, even after caching", async (t) => {
    // arrange
    await createHermeticEnvironment(t, "archive-headers-");
    const { locations, request } = await fixture(t);
    const raw = "https://registry.example/catalog.json";
    const marketplace = {
      ...request.marketplace,
      source: {
        kind: "hosted",
        raw,
        url: raw,
        headersHelper: 'echo \'{"Authorization":"private"}\'',
      },
    };
    const ctx = {
      mode: "rpc",
      hasUI: false,
      ui: { notify: assert.fail },
      isProjectTrusted: () => true,
    };
    const archive = t.mock.fn((_source: unknown, _work: string, tree: string) =>
      Promise.resolve(tree),
    );
    const install = (url: string, trusted: boolean) => {
      const source = { kind: "archive", url } as const;
      return withSourceSnapshots(
        locations,
        undefined,
        () =>
          prepareSnapshot({
            ...request,
            marketplace,
            source,
            entry: { name: "demo", source },
          }),
        { archive, ...(trusted && { ctx }) },
      );
    };

    // act
    const same = "https://registry.example:443/demo.zip";
    await install(same, true);
    await assert.rejects(install(same, false), /prepare the marketplace request headers/u);
    await install("https://registry.example:8443/demo.zip", false);
    await install("https://other.example/demo.zip", false);

    // assert
    assert.deepStrictEqual(
      archive.mock.calls.map((call) => call.arguments[0]),
      [
        { kind: "archive", url: same, marketplaceHeaders: { authorization: "private" } },
        { kind: "archive", url: "https://registry.example:8443/demo.zip" },
        { kind: "archive", url: "https://other.example/demo.zip" },
      ],
    );
  });

  for (const helper of [false, true]) {
    test(`prepares an archive with helper ${String(helper)}`, async (t) => {
      // arrange
      const { locations, request } = await fixture(t);
      const source = { kind: "archive", url: "https://example.org/tool.zip" } as const;
      const entry = {
        name: "demo",
        source,
        ...(helper && {
          strict: false,
          headersHelper: "token",
          headers: { Accept: "application/zip" },
        }),
      };
      const archive = t.mock.fn((_source: unknown, _work: string, tree: string) =>
        Promise.resolve(tree),
      );
      const headers = t.mock.fn(() => Promise.resolve({ Authorization: "temporary" }));

      // act
      await withSourceSnapshots(
        locations,
        undefined,
        () => prepareSnapshot({ ...request, source, entry }),
        { archive, helper: headers },
      );

      // assert
      assert.strictEqual(headers.mock.callCount(), helper ? 1 : 0);
      assert.deepStrictEqual(archive.mock.calls[0]?.arguments[0], {
        ...source,
        ...(helper && { headers: entry.headers, helperHeaders: { Authorization: "temporary" } }),
      });
    });
  }

  for (const answer of ["accept", "changed"]) {
    test(`checks the current catalog entry for ${answer}`, async (t) => {
      // arrange
      const { locations, request } = await fixture(t);
      const source = { kind: "command", command: "render", timeout: 60 } as const;
      const entry = { name: "demo", source };
      const confirm = {
        plugin: "demo",
        scope: "project" as const,
        marketplace: "tools",
        confirm: () => Promise.resolve(true),
      };
      await writeFile(
        request.marketplace.manifestPath,
        JSON.stringify({
          name: "tools",
          owner: { name: "Team" },
          plugins: answer === "changed" ? [] : [entry],
        }),
      );

      // act
      const result = await withSourceSnapshots(
        locations,
        confirm,
        () => prepareSnapshot({ ...request, entry, source }),
        {
          command: async (options, tree) => {
            assert.strictEqual(options.confirmSource, confirm);
            assert.strictEqual(await options.isCurrent(), answer === "accept");
            return tree;
          },
        },
      );

      // assert
      assert.strictEqual(path.dirname(result.pluginRoot), locations.pluginClonesDir);
    });
  }
});
