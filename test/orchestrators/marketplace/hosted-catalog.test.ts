import assert from "node:assert/strict";
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  DEFAULT_HOSTED_MANIFEST_FETCH,
  downloadHostedCatalog,
  recognizeHostedLeftover,
  refreshHostedCatalog,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { writeMarketplaceHeaders } from "../../../extensions/pi-claude-marketplace/persistence/secrets-io.ts";
import { fetchHostedManifest } from "../../../extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts";
import {
  CleanupLeakError,
  InvalidMarketplaceManifestError,
  ReservedMarketplaceNameError,
  StaleSourceCloneError,
  UnreadableSourceCloneError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  createRemovalOps,
  pathExists,
  type RemovalOps,
} from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { HostedManifestSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import type { HostedManifestFetch } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

const CATALOG_URL = "https://catalog.example/acme/marketplace.json";
const HOSTED_SOURCE: HostedManifestSource = { kind: "hosted", raw: CATALOG_URL, url: CATALOG_URL };
const CATALOG = '{"name":"tools","owner":{"name":"acme"},"plugins":[]}';
const MARKER_FILE = ".pi-claude-marketplace-hosted.json";

function markerBytes(url: string): string {
  return `{\n  "generatedBy": "pi-claude-marketplace",\n  "url": "${url}"\n}\n`;
}

async function scratchDir(t: TestContext): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "hosted-catalog-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

/** A leftover tree holding a sentinel file and, when given, a marker file. */
async function leftover(t: TestContext, marker?: string): Promise<string> {
  const finalDir = path.join(await scratchDir(t), "tools");
  await mkdir(finalDir);
  await writeFile(path.join(finalDir, "sentinel"), "x");
  if (marker !== undefined) {
    await writeFile(path.join(finalDir, MARKER_FILE), marker);
  }

  return finalDir;
}

function assertStale(finalDir: string): (error: unknown) => boolean {
  return (error: unknown) => {
    assert.ok(error instanceof StaleSourceCloneError);
    assert.deepStrictEqual(
      { absPath: error.absPath, mpName: error.mpName },
      { absPath: finalDir, mpName: "tools" },
    );
    return true;
  };
}

describe("DEFAULT_HOSTED_MANIFEST_FETCH", () => {
  test("is the platform hosted fetch", () => {
    // assert
    assert.strictEqual(DEFAULT_HOSTED_MANIFEST_FETCH, fetchHostedManifest);
  });
});

describe("downloadHostedCatalog", () => {
  test("an authenticated catalog that echoes a header cannot expose it in a parser error", async (t) => {
    // arrange
    const stagingDir = path.join(await scratchDir(t), "staging");
    const locations = locationsFor("user", stagingDir);
    const source = { ...HOSTED_SOURCE, headersHelper: `echo '{"X-Token":"private"}'` };

    // act & assert
    await assert.rejects(
      downloadHostedCatalog({ source, locations, stagingDir, fetchCatalog: serving("private") }),
      (error: unknown) => {
        assert.ok(error instanceof InvalidMarketplaceManifestError);
        assert.ok(error.cause instanceof SyntaxError);
        assert.deepStrictEqual(
          [error.message, error.cause.message, error.cause.cause],
          ["marketplace.json is not valid JSON.", "Invalid JSON.", undefined],
        );
        return true;
      },
    );
  });

  test("stages an inline catalog and defaults its owner to the marketplace name without a request", async (t) => {
    // arrange
    const stagingDir = path.join(await scratchDir(t), "staging");
    const source = { ...HOSTED_SOURCE, settings: { name: "tools", plugins: [] } };
    const urls: string[] = [];

    // act
    await downloadHostedCatalog({
      source,
      locations: locationsFor("project", stagingDir),
      stagingDir,
      fetchCatalog: serving(CATALOG, urls),
    });

    // assert
    assert.deepStrictEqual(urls, []);
    assert.strictEqual(
      await readFile(path.join(stagingDir, ".claude-plugin", "marketplace.json"), "utf8"),
      '{"name":"tools","owner":{"name":"tools"},"plugins":[]}',
    );
  });

  for (const [reason, url, headersHelper] of [
    ["untrusted project", CATALOG_URL, "echo '{}'"],
    ["unsafe URL", "http://catalog.example", "echo '{}'"],
    ["username", "https://name@example.com", "echo '{}'"],
    ["password", "https://:password@example.com", "echo '{}'"],
    ["long command", CATALOG_URL, "a".repeat(501)],
    ["hidden suffix", CATALOG_URL, "echo    '{}'"],
    ["malformed output", CATALOG_URL, "echo 'private'"],
    ["bad header", CATALOG_URL, `echo '{"bad name":"private"}'`],
  ] as const) {
    test("refuses the helper without an HTTP request for " + reason, async (t) => {
      // arrange
      const stagingDir = path.join(await scratchDir(t), "staging");
      const locations = locationsFor("project", stagingDir);
      const source = { ...HOSTED_SOURCE, url, headersHelper };
      const ctx = {
        mode: "rpc",
        hasUI: false,
        ui: { notify: assert.fail },
        isProjectTrusted: () => reason !== "untrusted project",
      };
      const urls: string[] = [];

      // act
      await assert.rejects(
        downloadHostedCatalog({
          source,
          ctx,
          locations,
          stagingDir,
          fetchCatalog: serving(CATALOG, urls),
        }),
        { message: "Could not prepare the marketplace request headers." },
      );

      // assert
      assert.deepStrictEqual(urls, []);
      assert.strictEqual(await pathExists(stagingDir), false);
    });
  }

  test("reads stored headers for the project and overlays a trusted helper case-insensitively", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "hosted-credentials-");
    const locations = locationsFor("project", cwd);
    await writeMarketplaceHeaders(
      locations,
      new Map([[CATALOG_URL, { Authorization: "old", "X-Registry": "static" }]]),
    );
    const source = { ...HOSTED_SOURCE, useStoredHeaders: true };
    const sent: Record<string, string>[] = [];
    const fetchCatalog: HostedManifestFetch = (_url, headers) => {
      assert.ok(headers);
      sent.push(Object.fromEntries(headers));
      return Promise.resolve(Buffer.from(CATALOG));
    };

    const ctx = {
      mode: "rpc",
      hasUI: false,
      ui: { notify: assert.fail },
      isProjectTrusted: () => true,
    };

    // act
    await downloadHostedCatalog({
      source,
      locations,
      stagingDir: path.join(cwd, "first"),
      fetchCatalog,
    });
    await downloadHostedCatalog({
      source: { ...source, headersHelper: `echo '{"authorization":"fresh"}'` },
      locations,
      ctx,
      stagingDir: path.join(cwd, "second"),
      fetchCatalog,
    });

    // assert
    assert.deepStrictEqual(sent, [
      { authorization: "old", "x-registry": "static" },
      { authorization: "fresh", "x-registry": "static" },
    ]);
  });

  test("reuses a user helper's answer for an immediate refresh of the same URL", async (t) => {
    // arrange
    const root = await scratchDir(t);
    const locations = locationsFor("user", root);
    const source = {
      ...HOSTED_SOURCE,
      headersHelper: `echo run >> "${root}/runs"; echo '{"Authorization":"Bearer test"}'`,
    };
    const sent: Array<string | null | undefined> = [];
    const fetchCatalog: HostedManifestFetch = (_url, headers) => {
      sent.push(headers?.get("authorization"));
      return Promise.resolve(Buffer.from(CATALOG));
    };

    // act
    for (const folder of ["one", "two"]) {
      await downloadHostedCatalog({
        source,
        locations,
        stagingDir: path.join(root, folder),
        fetchCatalog,
      });
    }

    // assert
    assert.deepStrictEqual(sent, ["Bearer test", "Bearer test"]);
    assert.strictEqual(await readFile(path.join(root, "runs"), "utf8"), "run\n");
  });

  test("stores the downloaded bytes as the catalog and marks the tree with its URL", async (t) => {
    // arrange
    const stagingDir = path.join(await scratchDir(t), "staging");
    const urls: string[] = [];
    const fetchCatalog: HostedManifestFetch = (url) => {
      urls.push(url);
      return Promise.resolve(Buffer.from(CATALOG));
    };

    // act
    await downloadHostedCatalog({
      source: HOSTED_SOURCE,
      locations: locationsFor("project", stagingDir),
      stagingDir,
      fetchCatalog,
    });

    // assert
    assert.deepStrictEqual(urls, [CATALOG_URL]);
    assert.deepStrictEqual(
      {
        catalog: await readFile(
          path.join(stagingDir, ".claude-plugin", "marketplace.json"),
          "utf8",
        ),
        marker: await readFile(path.join(stagingDir, MARKER_FILE), "utf8"),
      },
      { catalog: CATALOG, marker: markerBytes(CATALOG_URL) },
    );
  });

  test("writes nothing when the download fails", async (t) => {
    // arrange
    const stagingDir = path.join(await scratchDir(t), "staging");
    const failure = new Error("download failed");
    const fetchCatalog: HostedManifestFetch = () => Promise.reject(failure);

    // act & assert
    await assert.rejects(
      downloadHostedCatalog({
        source: HOSTED_SOURCE,
        locations: locationsFor("project", stagingDir),
        stagingDir,
        fetchCatalog,
      }),
      failure,
    );
    assert.strictEqual(await pathExists(stagingDir), false);
  });
});

describe("recognizeHostedLeftover", () => {
  test("removes a leftover that marks a download of the same URL", async (t) => {
    // arrange
    const finalDir = await leftover(t, markerBytes(CATALOG_URL));

    // act
    const leak = await recognizeHostedLeftover({
      finalDir,
      derivedName: "tools",
      url: CATALOG_URL,
      removalOps: createRemovalOps(),
    });

    // assert
    assert.strictEqual(leak, undefined);
    assert.strictEqual(await pathExists(finalDir), false);
  });

  test("returns the leak of a removal that fails", async (t) => {
    // arrange
    const finalDir = await leftover(t, markerBytes(CATALOG_URL));
    const removalOps: RemovalOps = {
      rm: () => Promise.reject(Object.assign(new Error("denied"), { code: "EACCES" })),
    };

    // act
    const leak = await recognizeHostedLeftover({
      finalDir,
      derivedName: "tools",
      url: CATALOG_URL,
      removalOps,
    });

    // assert
    assert.strictEqual(
      leak,
      `failed to clean up marketplace leftover download at ${finalDir}: denied`,
    );
    assert.strictEqual(await pathExists(path.join(finalDir, "sentinel")), true);
  });

  for (const { title, marker } of [
    { title: "no marker", marker: undefined },
    { title: "a marker for another URL", marker: markerBytes("https://other.example/m.json") },
    {
      title: "a marker another tool wrote",
      marker: JSON.stringify({ generatedBy: "other-tool", url: CATALOG_URL }),
    },
    { title: "a marker that is not an object", marker: "null" },
    { title: "a marker that is not json", marker: "{" },
  ]) {
    test(`refuses a leftover with ${title} as a stale clone and keeps it`, async (t) => {
      // arrange
      const finalDir = await leftover(t, marker);

      // act & assert
      await assert.rejects(
        recognizeHostedLeftover({
          finalDir,
          derivedName: "tools",
          url: CATALOG_URL,
          removalOps: createRemovalOps(),
        }),
        assertStale(finalDir),
      );
      assert.strictEqual(await pathExists(path.join(finalDir, "sentinel")), true);
    });
  }

  test("refuses a git clone that ships a marker for the same URL as a stale clone and keeps it", async (t) => {
    // arrange
    const finalDir = await leftover(t, markerBytes(CATALOG_URL));
    await mkdir(path.join(finalDir, ".git"));

    // act & assert
    await assert.rejects(
      recognizeHostedLeftover({
        finalDir,
        derivedName: "tools",
        url: CATALOG_URL,
        removalOps: createRemovalOps(),
      }),
      assertStale(finalDir),
    );
    assert.strictEqual(await pathExists(path.join(finalDir, "sentinel")), true);
  });

  test("refuses a destination that is a file as a stale clone", async (t) => {
    // arrange
    const finalDir = path.join(await scratchDir(t), "tools");
    await writeFile(finalDir, "x");

    // act & assert
    await assert.rejects(
      recognizeHostedLeftover({
        finalDir,
        derivedName: "tools",
        url: CATALOG_URL,
        removalOps: createRemovalOps(),
      }),
      assertStale(finalDir),
    );
  });

  test("lets the rename proceed when the destination is gone", async (t) => {
    // arrange
    const finalDir = path.join(await scratchDir(t), "tools");

    // act
    const leak = await recognizeHostedLeftover({
      finalDir,
      derivedName: "tools",
      url: CATALOG_URL,
      removalOps: createRemovalOps(),
    });

    // assert
    assert.strictEqual(leak, undefined);
  });

  test("reads a marker nobody may read as permission denied", async (t) => {
    // arrange
    const finalDir = await leftover(t, markerBytes(CATALOG_URL));
    await chmod(path.join(finalDir, MARKER_FILE), 0o000);

    // act & assert
    await assert.rejects(
      recognizeHostedLeftover({
        finalDir,
        derivedName: "tools",
        url: CATALOG_URL,
        removalOps: createRemovalOps(),
      }),
      (error: unknown) => {
        assert.ok(error instanceof UnreadableSourceCloneError);
        assert.deepStrictEqual(
          { absPath: error.absPath, mpName: error.mpName, failure: error.failure },
          { absPath: finalDir, mpName: "tools", failure: "permission-denied" },
        );
        return true;
      },
    );
  });

  test("reads a marker that is a directory as unreadable", async (t) => {
    // arrange
    const finalDir = await leftover(t);
    await mkdir(path.join(finalDir, MARKER_FILE));

    // act & assert
    await assert.rejects(
      recognizeHostedLeftover({
        finalDir,
        derivedName: "tools",
        url: CATALOG_URL,
        removalOps: createRemovalOps(),
      }),
      (error: unknown) => {
        assert.ok(error instanceof UnreadableSourceCloneError);
        assert.deepStrictEqual(
          { absPath: error.absPath, mpName: error.mpName, failure: error.failure },
          { absPath: finalDir, mpName: "tools", failure: "unreadable" },
        );
        assert.strictEqual((error.cause as NodeJS.ErrnoException).code, "EISDIR");
        return true;
      },
    );
  });
});

/** A project scope whose `tools` marketplace stores `CATALOG` like a hosted add. */
async function storedCatalog(
  t: TestContext,
): Promise<{ locations: ScopedLocations; manifestPath: string }> {
  const locations = locationsFor("project", await realpath(await scratchDir(t)));
  const manifestPath = path.join(
    await locations.sourceCloneDir("tools"),
    ".claude-plugin",
    "marketplace.json",
  );
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, CATALOG);
  return { locations, manifestPath };
}

/** The entries left under `sources-staging/`, none when it was never made. */
async function stagingEntries(locations: ScopedLocations): Promise<string[]> {
  const stagingRoot = path.join(locations.extensionRoot, "sources-staging");
  return (await pathExists(stagingRoot)) ? readdir(stagingRoot) : [];
}

function serving(bytes: string, urls: string[] = []): HostedManifestFetch {
  return (url) => {
    urls.push(url);
    return Promise.resolve(Buffer.from(bytes));
  };
}

describe("refreshHostedCatalog", () => {
  test("masks a reflected credential in an invalid catalog and keeps the previous copy", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const source = { ...HOSTED_SOURCE, headersHelper: `echo '{"X-Token":"private"}'` };
    const ctx = {
      mode: "rpc",
      hasUI: false,
      ui: { notify: assert.fail },
      isProjectTrusted: () => true,
    };
    const entry = { name: "private", source: "./tools" };
    const body = JSON.stringify({
      name: "tools",
      owner: { name: "acme" },
      plugins: [entry, entry],
    });

    // act
    await assert.rejects(
      refreshHostedCatalog({
        name: "tools",
        source,
        locations,
        ctx,
        manifestPath,
        fetchCatalog: serving(body),
        removalOps: createRemovalOps(),
      }),
      (error: unknown) => {
        assert.ok(error instanceof InvalidMarketplaceManifestError);
        assert.deepStrictEqual(
          [error.message, error.cause],
          ["marketplace.json schema invalid.", undefined],
        );
        return true;
      },
    );

    // assert
    assert.strictEqual(await readFile(manifestPath, "utf8"), CATALOG);
  });

  test("refreshes an inline marketplace from its declaration without a download", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const settings = {
      name: "tools",
      owner: { name: "new" },
      plugins: [{ name: "demo", source: { source: "github", repo: "acme/demo" } }],
    };
    const urls: string[] = [];

    // act
    await refreshHostedCatalog({
      source: { ...HOSTED_SOURCE, settings },
      locations,
      manifestPath,
      name: "tools",
      removalOps: createRemovalOps(),
      fetchCatalog: serving(CATALOG, urls),
    });

    // assert
    assert.deepStrictEqual(urls, []);
    assert.strictEqual(await readFile(manifestPath, "utf8"), JSON.stringify(settings));
  });

  test("replaces the stored catalog with a changed download and leaves no staging", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const changed =
      '{"name":"tools","owner":{"name":"acme"},"plugins":[{"name":"hello","source":"./hello"}]}';
    const urls: string[] = [];

    // act
    await refreshHostedCatalog({
      name: "tools",
      source: HOSTED_SOURCE,
      manifestPath,
      locations,
      fetchCatalog: serving(changed, urls),
      removalOps: createRemovalOps(),
    });

    // assert
    assert.deepStrictEqual(
      {
        urls,
        catalog: await readFile(manifestPath, "utf8"),
        staging: await stagingEntries(locations),
      },
      { urls: [CATALOG_URL], catalog: changed, staging: [] },
    );
  });

  test("keeps the stored catalog and writes nothing when the download fails", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const failure = new Error("download failed");

    // act & assert
    await assert.rejects(
      refreshHostedCatalog({
        name: "tools",
        source: HOSTED_SOURCE,
        manifestPath,
        locations,
        fetchCatalog: () => Promise.reject(failure),
        removalOps: createRemovalOps(),
      }),
      failure,
    );
    assert.strictEqual(await readFile(manifestPath, "utf8"), CATALOG);
    assert.deepStrictEqual(await stagingEntries(locations), []);
  });

  for (const { title, bytes } of [
    { title: "malformed", bytes: "{" },
    { title: "schema-invalid", bytes: '{"name":"tools","plugins":"none"}' },
  ]) {
    test(`keeps the stored catalog and removes the staging of a ${title} download`, async (t) => {
      // arrange
      const { locations, manifestPath } = await storedCatalog(t);

      // act & assert
      await assert.rejects(
        refreshHostedCatalog({
          name: "tools",
          source: HOSTED_SOURCE,
          manifestPath,
          locations,
          fetchCatalog: serving(bytes),
          removalOps: createRemovalOps(),
        }),
        InvalidMarketplaceManifestError,
      );
      assert.strictEqual(await readFile(manifestPath, "utf8"), CATALOG);
      assert.deepStrictEqual(await stagingEntries(locations), []);
    });
  }

  test("D-PL5-27: refuses a download that declares a reserved name and keeps the stored catalog", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const renamed = '{"name":"claude-plugins-official","owner":{"name":"acme"},"plugins":[]}';

    // act & assert
    await assert.rejects(
      refreshHostedCatalog({
        name: "tools",
        source: HOSTED_SOURCE,
        manifestPath,
        locations,
        fetchCatalog: serving(renamed),
        removalOps: createRemovalOps(),
      }),
      (error: unknown) => {
        assert.ok(error instanceof ReservedMarketplaceNameError);
        assert.strictEqual(
          error.message,
          "The name 'claude-plugins-official' is reserved for official Anthropic marketplaces and can only be used with GitHub sources from the 'anthropics' organization.",
        );
        return true;
      },
    );
    assert.deepStrictEqual(
      { catalog: await readFile(manifestPath, "utf8"), staging: await stagingEntries(locations) },
      { catalog: CATALOG, staging: [] },
    );
  });

  test("D-PL5-28: refuses a download that declares a look-alike name and keeps the stored catalog", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const renamed = '{"name":"claude-plugins-v2","owner":{"name":"acme"},"plugins":[]}';

    // act & assert
    await assert.rejects(
      refreshHostedCatalog({
        name: "tools",
        source: HOSTED_SOURCE,
        manifestPath,
        locations,
        fetchCatalog: serving(renamed),
        removalOps: createRemovalOps(),
      }),
      (error: unknown) => {
        assert.ok(error instanceof ReservedMarketplaceNameError);
        assert.strictEqual(
          error.message,
          "Marketplace name impersonates an official Anthropic/Claude marketplace",
        );
        return true;
      },
    );
    assert.deepStrictEqual(
      { catalog: await readFile(manifestPath, "utf8"), staging: await stagingEntries(locations) },
      { catalog: CATALOG, staging: [] },
    );
  });

  test("appends the leak of a staging cleanup that fails to the refresh error", async (t) => {
    // arrange
    const { locations, manifestPath } = await storedCatalog(t);
    const removalOps: RemovalOps = {
      rm: () => Promise.reject(Object.assign(new Error("denied"), { code: "EACCES" })),
    };

    // act & assert
    await assert.rejects(
      refreshHostedCatalog({
        name: "tools",
        source: HOSTED_SOURCE,
        manifestPath,
        locations,
        fetchCatalog: serving("{"),
        removalOps,
      }),
      (error: unknown) => {
        assert.ok(error instanceof CleanupLeakError);
        assert.ok(error.cause instanceof InvalidMarketplaceManifestError);
        assert.match(error.message, /failed to clean up marketplace catalog staging at .*: denied/);
        return true;
      },
    );
    assert.strictEqual(await readFile(manifestPath, "utf8"), CATALOG);
  });

  test("refuses a stored catalog path outside the scope's sources before any request", async (t) => {
    // arrange
    const { locations } = await storedCatalog(t);
    const outside = path.join(locations.extensionRoot, "elsewhere", "marketplace.json");
    const urls: string[] = [];

    // act & assert
    await assert.rejects(
      refreshHostedCatalog({
        name: "tools",
        source: HOSTED_SOURCE,
        manifestPath: outside,
        locations,
        fetchCatalog: serving(CATALOG, urls),
        removalOps: createRemovalOps(),
      }),
      /hosted marketplace catalog/,
    );
    assert.deepStrictEqual(urls, []);
  });
});
