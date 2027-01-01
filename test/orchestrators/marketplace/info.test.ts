import assert from "node:assert/strict";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  githubSource,
  parsePluginSource,
  pathSource,
} from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { getMarketplaceInfo } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/info.ts";
import { saveConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { openNotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

interface NotificationExpectation {
  readonly message: string;
  readonly severity?: "error" | "info" | "warning";
}

type MarketplaceRecord = ExtensionState["marketplaces"][string];

interface TreeEntry {
  readonly contents?: string;
  readonly kind: "directory" | "file";
  readonly relativePath: string;
}

function marketplaceRecord(
  values: Pick<
    MarketplaceRecord,
    "addedFromCwd" | "manifestPath" | "marketplaceRoot" | "name" | "scope" | "source"
  > &
    Partial<Pick<MarketplaceRecord, "lastSuccessfulManifest" | "lastUpdatedAt">>,
): MarketplaceRecord {
  return {
    lastSuccessfulManifest: JSON.stringify({
      name: values.name,
      owner: { name: "fixtures" },
      plugins: [],
    }),
    ...values,
    plugins: {},
  };
}

function notificationBoundary(expectation?: NotificationExpectation): {
  readonly ctx: ExtensionContext;
  readonly run: NotificationRun;
  verifyAll(): void;
} {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "extension UI" });
  if (expectation !== undefined) {
    when(() => ctx.mode)
      .thenReturn("tui")
      .once();
    when(() => ctx.ui)
      .thenReturn(ui)
      .once();
    if (expectation.severity === undefined) {
      when(() => {
        ui.notify(expectation.message);
      }).thenReturn(undefined);
    } else {
      when(() => {
        ui.notify(expectation.message, expectation.severity);
      }).thenReturn(undefined);
    }
  }

  return {
    ctx,
    run: runWithNothingLoaded(),
    verifyAll(): void {
      verify(ctx);
      verify(ui);
    },
  };
}

function multiNotificationBoundary(expectations: readonly NotificationExpectation[]): {
  readonly ctx: ExtensionContext;
  readonly notifications: readonly NotificationExpectation[];
  readonly run: NotificationRun;
  verifyAll(): void;
} {
  const notifications: NotificationExpectation[] = [];
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "extension UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(expectations.length);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(expectations.length);
  // eslint-disable-next-line @typescript-eslint/unbound-method -- strong-mock records method arguments through the method reference
  when(() => ui.notify)
    .thenReturn((message: string, severity?: "error" | "info" | "warning") => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(expectations.length);

  return {
    ctx,
    notifications,
    run: runWithNothingLoaded(),
    verifyAll(): void {
      verify(ctx);
      verify(ui);
    },
  };
}

async function saveMarketplace(
  locations: ScopedLocations,
  record: MarketplaceRecord,
): Promise<void> {
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: { [record.name]: record },
  });
}

async function seedConfigAutoupdate(
  locations: ScopedLocations,
  name: string,
  source: string,
  autoupdate: boolean,
): Promise<void> {
  await saveConfig(
    locations.baseConfigJsonPath,
    { schemaVersion: 1, marketplaces: { [name]: { source, autoupdate } } },
    locations.scopeRoot,
  );
}

async function snapshotTree(root: string): Promise<readonly TreeEntry[]> {
  const entries: TreeEntry[] = [];
  async function visit(directory: string): Promise<void> {
    const children = await readdir(directory, { withFileTypes: true });
    children.sort((left, right) => left.name.localeCompare(right.name));
    for (const child of children) {
      const absolutePath = path.join(directory, child.name);
      const relativePath = path.relative(root, absolutePath);
      if (child.isDirectory()) {
        entries.push({ kind: "directory", relativePath });
        await visit(absolutePath);
      } else {
        entries.push({
          contents: await readFile(absolutePath, "utf8"),
          kind: "file",
          relativePath,
        });
      }
    }
  }

  await visit(root);
  return entries;
}

async function snapshotEnvironment(
  home: string,
  cwd: string,
): Promise<{
  readonly cwd: readonly TreeEntry[];
  readonly home: readonly TreeEntry[];
}> {
  return { cwd: await snapshotTree(cwd), home: await snapshotTree(home) };
}

async function withHermeticHome<T>(
  fn: (environment: { readonly cwd: string; readonly home: string }) => Promise<T>,
): Promise<T> {
  return withHermeticEnvironment("mp-info-", fn);
}

async function writeMarketplaceJson(
  manifestPath: string,
  name: string,
  description?: string,
  allowedMarketplaces?: readonly string[],
): Promise<void> {
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const manifest: Record<string, unknown> = { name, owner: { name: "fixtures" }, plugins: [] };
  if (description !== undefined) {
    manifest.description = description;
  }

  if (allowedMarketplaces !== undefined) {
    manifest.allowCrossMarketplaceDependenciesOn = allowedMarketplaces;
  }

  await writeFile(manifestPath, JSON.stringify(manifest), "utf8");
}

test("marketplace info displays a nonempty allowlist after the description", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "policy.json");
    await writeMarketplaceJson(manifestPath, "policy", "Policy marketplace.", [
      "tools",
      "team",
      "tools",
      "",
    ]);
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/marketplaces/policy",
        name: "policy",
        scope: "user",
        source: pathSource("/marketplaces/policy"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        '● policy [user] <no autoupdate>\npath: /marketplaces/policy\ndescription: Policy marketplace.\nowner: fixtures\nallowed_marketplaces: ["tools","team","tools",""]',
    });

    // act
    await getMarketplaceInfo({ ctx: boundary.ctx, run: boundary.run, name: "policy", cwd });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

for (const [description, version, expectedDescription, expectedVersion] of [
  ["Tools", "\x1b[31m", "Tools", "0.9"],
  ["  ", "1.2", "Fallback", "1.2"],
] as const) {
  test(
    "marketplace info selects " +
      expectedDescription +
      " and " +
      expectedVersion +
      " independently and reports omitted entries",
    async () => {
      await withHermeticHome(async ({ cwd }) => {
        // arrange
        const locations = locationsFor("user", cwd);
        const manifestPath = path.join(locations.extensionRoot, "tools.json");
        await mkdir(locations.extensionRoot, { recursive: true });
        const catalog = {
          name: "tools",
          description,
          version,
          metadata: { description: "Fallback", version: "0.9" },
          owner: { name: "Team" },
          plugins: [{ name: "two words" }, {}],
        };
        await writeFile(manifestPath, JSON.stringify(catalog), "utf8");
        await saveMarketplace(
          locations,
          marketplaceRecord({
            addedFromCwd: cwd,
            manifestPath,
            marketplaceRoot: "/tools",
            name: "tools",
            scope: "user",
            source: pathSource("/tools"),
          }),
        );
        const boundary = notificationBoundary({
          message: [
            "● tools [user] <no autoupdate>",
            "path: /tools",
            "description: " + expectedDescription,
            "version: " + expectedVersion,
            "owner: Team",
            "left_out_entries: 2 (an entry needs a name with no spaces or control characters)",
          ].join("\n"),
        });

        // act
        await getMarketplaceInfo({ ctx: boundary.ctx, run: boundary.run, name: "tools", cwd });

        // assert
        boundary.verifyAll();
      });
    },
  );
}

test("marketplace info omits an empty allowlist", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "empty.json");
    await writeMarketplaceJson(manifestPath, "empty", undefined, []);
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/marketplaces/empty",
        name: "empty",
        scope: "user",
        source: pathSource("/marketplaces/empty"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: "● empty [user] <no autoupdate>\npath: /marketplaces/empty\nowner: fixtures",
    });

    // act
    await getMarketplaceInfo({ ctx: boundary.ctx, run: boundary.run, name: "empty", cwd });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("marketplace info shows each scope's own allowlist", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const projectLocations = locationsFor("project", cwd);
    const userLocations = locationsFor("user", cwd);
    const projectPath = path.join(projectLocations.extensionRoot, "same.json");
    const userPath = path.join(userLocations.extensionRoot, "same.json");
    await writeMarketplaceJson(projectPath, "same", undefined, ["tools"]);
    await writeMarketplaceJson(userPath, "same", undefined, ["team"]);
    await saveMarketplace(
      projectLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: projectPath,
        marketplaceRoot: "/project/same",
        name: "same",
        scope: "project",
        source: pathSource("/project/same"),
      }),
    );
    await saveMarketplace(
      userLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: userPath,
        marketplaceRoot: "/user/same",
        name: "same",
        scope: "user",
        source: pathSource("/user/same"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        '● same [project] <no autoupdate>\npath: /project/same\nowner: fixtures\nallowed_marketplaces: ["tools"]\n\n● same [user] <no autoupdate>\npath: /user/same\nowner: fixtures\nallowed_marketplaces: ["team"]',
    });

    // act
    await getMarketplaceInfo({ ctx: boundary.ctx, run: boundary.run, name: "same", cwd });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("malformed present allowlist follows the invalid manifest info failure", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "bad-policy.json");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(
      manifestPath,
      JSON.stringify({
        name: "bad-policy",
        owner: { name: "fixtures" },
        plugins: [],
        allowCrossMarketplaceDependenciesOn: "tools",
      }),
      "utf8",
    );
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/marketplaces/bad-policy",
        name: "bad-policy",
        scope: "user",
        source: pathSource("/marketplaces/bad-policy"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        "A plugin operation has failed.\n\n● bad-policy [user] <no autoupdate>\n  ⊘ bad-policy (failed) {invalid manifest}\n    components: not resolved",
      severity: "error",
    });

    // act
    await getMarketplaceInfo({ ctx: boundary.ctx, run: boundary.run, name: "bad-policy", cwd });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("INFO-01: an explicit user github source renders all optional fields", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "official.json");
    await writeMarketplaceJson(
      manifestPath,
      "claude-plugins-official",
      "Official Claude plugin marketplace.",
    );
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        lastUpdatedAt: "2026-06-03T00:00:00Z",
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/claude-plugins-official",
        name: "claude-plugins-official",
        scope: "user",
        source: githubSource("https://github.com/anthropics/claude-plugins-official#main"),
      }),
    );
    await seedConfigAutoupdate(
      locations,
      "claude-plugins-official",
      "anthropics/claude-plugins-official",
      true,
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "● claude-plugins-official [user] <autoupdate>",
        "github: anthropics/claude-plugins-official#main",
        "last_updated: 2026-06-03T00:00:00Z",
        "description: Official Claude plugin marketplace.",
        "owner: fixtures",
      ].join("\n"),
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "claude-plugins-official",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("INFO-01: an explicit user github source omits absent optional fields", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "community.json");
    await writeMarketplaceJson(manifestPath, "community-mp");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/community-mp",
        name: "community-mp",
        scope: "user",
        source: githubSource("https://github.com/someuser/community-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        "● community-mp [user] <no autoupdate>\ngithub: someuser/community-mp\nowner: fixtures",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "community-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("MURL-05: an explicit user URL source renders all optional fields", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "acme.json");
    await writeMarketplaceJson(manifestPath, "acme-mp", "An ACME marketplace hosted on GitLab.");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        lastUpdatedAt: "2026-06-03T00:00:00Z",
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/acme-mp",
        name: "acme-mp",
        scope: "user",
        source: parsePluginSource("https://gitlab.com/acme/mp#main"),
      }),
    );
    await seedConfigAutoupdate(locations, "acme-mp", "https://gitlab.com/acme/mp#main", true);
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "● acme-mp [user] <autoupdate>",
        "url: https://gitlab.com/acme/mp#main",
        "last_updated: 2026-06-03T00:00:00Z",
        "description: An ACME marketplace hosted on GitLab.",
        "owner: fixtures",
      ].join("\n"),
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "acme-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("MURL-05: an explicit user URL source omits absent optional fields", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "acme.json");
    await writeMarketplaceJson(manifestPath, "acme-mp");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/acme-mp",
        name: "acme-mp",
        scope: "user",
        source: parsePluginSource("https://gitlab.com/acme/mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: "● acme-mp [user] <no autoupdate>\nurl: https://gitlab.com/acme/mp\nowner: fixtures",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "acme-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("D-PL5-05: a hosted source renders as a url source with its catalog URL", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "tools.json");
    await writeMarketplaceJson(manifestPath, "tools", "A hosted catalog.");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        lastUpdatedAt: "2026-10-27T00:00:00Z",
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/tools",
        name: "tools",
        scope: "user",
        source: parsePluginSource("https://catalog.example/acme/tools/marketplace.json"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "● tools [user] <no autoupdate>",
        "url: https://catalog.example/acme/tools/marketplace.json",
        "last_updated: 2026-10-27T00:00:00Z",
        "description: A hosted catalog.",
        "owner: fixtures",
      ].join("\n"),
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "tools",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("INFO-01: an explicit project path source renders its minimal block", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const manifestPath = path.join(locations.extensionRoot, "local.json");
    await writeMarketplaceJson(manifestPath, "local-mp");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/local-mp",
        name: "local-mp",
        scope: "project",
        source: pathSource("/home/user/marketplaces/local-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        "● local-mp [project] <no autoupdate>\npath: /home/user/marketplaces/local-mp\nowner: fixtures",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "local-mp",
      scope: "project",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("ISO-01: a record shows the scope it was read from, not the scope it stores", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "shared.json");
    await writeMarketplaceJson(manifestPath, "shared");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/shared",
        name: "shared",
        scope: "project",
        source: pathSource("/home/user/marketplaces/shared"),
      }),
    );
    const boundary = notificationBoundary({
      message:
        "● shared [user] <no autoupdate>\npath: /home/user/marketplaces/shared\nowner: fixtures",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "shared",
      scope: "user",
      cwd,
    });

    // assert
    boundary.verifyAll();
  });
});

test("ISO-01: a failed record shows the scope it was read from, not the scope it stores", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: path.join(locations.extensionRoot, "missing-mp.json"),
        marketplaceRoot: "/home/user/marketplaces/missing-mp",
        name: "missing-mp",
        scope: "project",
        source: pathSource("/home/user/marketplaces/missing-mp"),
      }),
    );
    const boundary = notificationBoundary({
      message: [
        "A plugin operation has failed.",
        "",
        "● missing-mp [user] <no autoupdate>",
        "  ⊘ missing-mp (failed) {source missing}",
        "    components: not resolved",
      ].join("\n"),
      severity: "error",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "missing-mp",
      scope: "user",
      cwd,
    });

    // assert
    boundary.verifyAll();
  });
});

for (const { title, source, marketplaceRoot, manifestPath, expectedPath } of [
  {
    title: "directory source",
    source: (cwd: string): string => path.join(cwd, "sources", "directory"),
    marketplaceRoot: (cwd: string): string => path.join(cwd, "recorded", "directory"),
    manifestPath: (cwd: string): string =>
      path.join(cwd, "recorded", "directory", ".claude-plugin", "marketplace.json"),
    expectedPath: (cwd: string): string => path.join(cwd, "recorded", "directory"),
  },
  {
    title: "conventional manifest file",
    source: (cwd: string): string =>
      path.join(cwd, "sources", "conventional", ".claude-plugin", "marketplace.json"),
    marketplaceRoot: (cwd: string): string => path.join(cwd, "recorded", "conventional"),
    manifestPath: (cwd: string): string =>
      path.join(cwd, "recorded", "conventional", ".claude-plugin", "marketplace.json"),
    expectedPath: (cwd: string): string =>
      path.join(cwd, "recorded", "conventional", ".claude-plugin", "marketplace.json"),
  },
  {
    title: "external manifest file",
    source: (cwd: string): string =>
      path.join(cwd, "sources", "external", "catalog", "marketplace.json"),
    marketplaceRoot: (cwd: string): string => path.join(cwd, "recorded", "external"),
    manifestPath: (cwd: string): string =>
      path.join(cwd, "recorded", "external", "catalog", "marketplace.json"),
    expectedPath: (cwd: string): string =>
      path.join(cwd, "recorded", "external", "catalog", "marketplace.json"),
  },
  {
    title: "relative manifest file",
    source: (): string => "./sources/relative/catalog/marketplace.json",
    marketplaceRoot: (cwd: string): string => path.join(cwd, "recorded", "relative"),
    manifestPath: (cwd: string): string =>
      path.join(cwd, "recorded", "relative", "catalog", "marketplace.json"),
    expectedPath: (cwd: string): string =>
      path.join(cwd, "recorded", "relative", "catalog", "marketplace.json"),
  },
  {
    title: "tilde manifest file",
    source: (): string => "~/sources/tilde/catalog/marketplace.json",
    marketplaceRoot: (cwd: string): string => path.join(cwd, "recorded", "tilde"),
    manifestPath: (cwd: string): string =>
      path.join(cwd, "recorded", "tilde", "catalog", "marketplace.json"),
    expectedPath: (cwd: string): string =>
      path.join(cwd, "recorded", "tilde", "catalog", "marketplace.json"),
  },
  {
    title: "home directory source",
    source: (): string => "~",
    marketplaceRoot: (cwd: string): string => path.join(cwd, "recorded", "home"),
    manifestPath: (cwd: string): string =>
      path.join(cwd, "recorded", "home", ".claude-plugin", "marketplace.json"),
    expectedPath: (cwd: string): string => path.join(cwd, "recorded", "home"),
  },
] as const) {
  test(`D-01: marketplace info shows the recorded path for the ${title}`, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const locations = locationsFor("project", cwd);
      await writeMarketplaceJson(manifestPath(cwd), "source-identity");
      await saveMarketplace(
        locations,
        marketplaceRecord({
          addedFromCwd: cwd,
          lastSuccessfulManifest:
            '{"owner":{"name":"fixtures"},"name":"source-identity","plugins":[]}',
          manifestPath: manifestPath(cwd),
          marketplaceRoot: marketplaceRoot(cwd),
          name: "source-identity",
          scope: "project",
          source: pathSource(source(cwd)),
        }),
      );
      const before = await snapshotEnvironment(home, cwd);
      const boundary = notificationBoundary({
        message: `● source-identity [project] <no autoupdate>\npath: ${expectedPath(cwd)}\nowner: fixtures`,
      });

      // act
      await getMarketplaceInfo({
        ctx: boundary.ctx,
        run: boundary.run,
        name: "source-identity",
        scope: "project",
        cwd,
      });

      // assert
      assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
      boundary.verifyAll();
    });
  });
}

test("INFO-01: a user path source renders description independently of source kind", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "dev.json");
    await writeMarketplaceJson(
      manifestPath,
      "dev-mp",
      "Local development marketplace; experimental plugins.",
    );
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        lastUpdatedAt: "2026-06-03T00:00:00Z",
        manifestPath,
        marketplaceRoot: "/home/user/src/dev-mp",
        name: "dev-mp",
        scope: "user",
        source: pathSource("/home/user/src/dev-mp"),
      }),
    );
    await seedConfigAutoupdate(locations, "dev-mp", "/home/user/src/dev-mp", true);
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "● dev-mp [user] <autoupdate>",
        "path: /home/user/src/dev-mp",
        "description: Local development marketplace; experimental plugins.",
        "owner: fixtures",
      ].join("\n"),
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "dev-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("NFR-12: an unknown stored source falls back to the recorded marketplace root", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "future.json");
    await writeMarketplaceJson(manifestPath, "future-mp");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/future-mp",
        name: "future-mp",
        scope: "user",
        source: { kind: "unknown", raw: "npm:future-mp@1", reason: "future source" },
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        "● future-mp [user] <no autoupdate>\npath: /home/user/marketplaces/future-mp\nowner: fixtures",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "future-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("INFO-03: implicit scope renders project then user in one notification", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const projectLocations = locationsFor("project", cwd);
    const userLocations = locationsFor("user", cwd);
    const projectManifestPath = path.join(projectLocations.extensionRoot, "my-mp.json");
    const userManifestPath = path.join(userLocations.extensionRoot, "my-mp.json");
    await writeMarketplaceJson(projectManifestPath, "my-mp");
    await writeMarketplaceJson(userManifestPath, "my-mp");
    await saveMarketplace(
      projectLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: projectManifestPath,
        marketplaceRoot: "/repo/path/my-mp",
        name: "my-mp",
        scope: "project",
        source: pathSource("/repo/path/my-mp"),
      }),
    );
    await seedConfigAutoupdate(projectLocations, "my-mp", "/repo/path/my-mp", true);
    await saveMarketplace(
      userLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: userManifestPath,
        marketplaceRoot: "/home/user/marketplaces/my-mp",
        name: "my-mp",
        scope: "user",
        source: githubSource("https://github.com/someuser/my-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "● my-mp [project] <autoupdate>",
        "path: /repo/path/my-mp",
        "owner: fixtures",
        "",
        "● my-mp [user] <no autoupdate>",
        "github: someuser/my-mp",
        "owner: fixtures",
      ].join("\n"),
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "my-mp",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("INFO-04: explicit user scope ignores a project-only marketplace", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    const manifestPath = path.join(locations.extensionRoot, "my-mp.json");
    await writeMarketplaceJson(manifestPath, "my-mp");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/repo/path/my-mp",
        name: "my-mp",
        scope: "project",
        source: pathSource("/repo/path/my-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        "A marketplace operation has failed.\n\n⊘ my-mp [user] (failed) {marketplace not added to user scope}",
      severity: "error",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "my-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("INFO-04: explicit project scope ignores a user-only marketplace", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "my-mp.json");
    await writeMarketplaceJson(manifestPath, "my-mp");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/my-mp",
        name: "my-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/my-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message:
        "A marketplace operation has failed.\n\n⊘ my-mp [project] (failed) {marketplace not added to project scope}",
      severity: "error",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "my-mp",
      scope: "project",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("D-03: implicit scope renders an absent marketplace without a scope bracket", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: "A marketplace operation has failed.\n\n⊘ ghost-mp (failed) {marketplace not added}",
      severity: "error",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "ghost-mp",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("manifest absence renders the complete source-missing failure envelope", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "missing-mp.json");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/missing-mp",
        name: "missing-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/missing-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "A plugin operation has failed.",
        "",
        "● missing-mp [user] <no autoupdate>",
        "  ⊘ missing-mp (failed) {source missing}",
        "    components: not resolved",
      ].join("\n"),
      severity: "error",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "missing-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("malformed manifest JSON renders the complete unparseable failure envelope", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "bad-mp.json");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, "{ not valid json", "utf8");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/bad-mp",
        name: "bad-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/bad-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary({
      message: [
        "A plugin operation has failed.",
        "",
        "● bad-mp [user] <no autoupdate>",
        "  ⊘ bad-mp (failed) {unparseable}",
        "    components: not resolved",
      ].join("\n"),
      severity: "error",
    });

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "bad-mp",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("a manifest failure names the marketplace alone as its JSON row id", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const locations = locationsFor("user", cwd);
    const manifestPath = path.join(locations.extensionRoot, "bad-mp.json");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, "{ not valid json", "utf8");
    await saveMarketplace(
      locations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot: "/home/user/marketplaces/bad-mp",
        name: "bad-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/bad-mp"),
      }),
    );
    const origin = { kind: "command", commandId: "marketplace info", invocationId: "run" } as const;
    const capture = createJsonCapture();
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
    when(() => ctx.mode)
      .thenReturn("json")
      .once();
    const run = openNotificationRun(
      { getAllTools: () => [], getCommands: () => [], appendEntry: capture.entrySink.appendEntry },
      origin,
    );

    // act
    await getMarketplaceInfo({ ctx, run, name: "bad-mp", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin,
          kind: "plugin-info",
          severity: "error",
          needsReload: false,
          summary: "A plugin operation has failed.",
          marketplaceName: "bad-mp",
          marketplaceScope: "user",
          marketplaceDetails: { autoupdate: false },
          plugin: {
            status: "failed",
            name: "bad-mp",
            id: "bad-mp",
            scope: "user",
            reasons: ["unparseable"],
            componentsResolved: false,
          },
        },
      },
    ]);
    capture.assertValid();
    verify(ctx);
  });
});

for (const { title, name, manifest, autoupdate } of [
  {
    title: "schema-invalid manifest JSON renders the catalog invalid-manifest envelope",
    name: "bad-mp",
    manifest: { name: "bad-mp", owner: { name: "fixtures" }, plugins: "not-an-array" },
    autoupdate: "no autoupdate",
  },
  {
    title:
      "D-PL5-28: a marketplace recorded under a reserved name from a path source renders the invalid-manifest envelope",
    name: "claude-plugins-official",
    manifest: { name: "claude-plugins-official", owner: { name: "fixtures" }, plugins: [] },
    // D-PL8-07: an official name autoupdates unless a config file says otherwise.
    autoupdate: "autoupdate",
  },
]) {
  test(title, async () => {
    await withHermeticHome(async ({ cwd, home }) => {
      // arrange
      const locations = locationsFor("user", cwd);
      const manifestPath = path.join(locations.extensionRoot, `${name}.json`);
      await mkdir(path.dirname(manifestPath), { recursive: true });
      await writeFile(manifestPath, JSON.stringify(manifest), "utf8");
      await saveMarketplace(
        locations,
        marketplaceRecord({
          addedFromCwd: cwd,
          manifestPath,
          marketplaceRoot: `/home/user/marketplaces/${name}`,
          name,
          scope: "user",
          source: pathSource(`/home/user/marketplaces/${name}`),
        }),
      );
      const before = await snapshotEnvironment(home, cwd);
      const boundary = notificationBoundary({
        message: [
          "A plugin operation has failed.",
          "",
          `● ${name} [user] <${autoupdate}>`,
          `  ⊘ ${name} (failed) {invalid manifest}`,
          "    components: not resolved",
        ].join("\n"),
        severity: "error",
      });

      // act
      await getMarketplaceInfo({
        ctx: boundary.ctx,
        run: boundary.run,
        name,
        scope: "user",
        cwd,
      });

      // assert
      assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
      boundary.verifyAll();
    });
  });
}

test("implicit scope emits a healthy project block before a failed user block", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const projectLocations = locationsFor("project", cwd);
    const userLocations = locationsFor("user", cwd);
    const projectManifestPath = path.join(projectLocations.extensionRoot, "mixed.json");
    const userManifestPath = path.join(userLocations.extensionRoot, "mixed.json");
    await writeMarketplaceJson(projectManifestPath, "mixed-mp");
    await saveMarketplace(
      projectLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: projectManifestPath,
        marketplaceRoot: "/repo/path/mixed-mp",
        name: "mixed-mp",
        scope: "project",
        source: pathSource("/repo/path/mixed-mp"),
      }),
    );
    await saveMarketplace(
      userLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: userManifestPath,
        marketplaceRoot: "/home/user/marketplaces/mixed-mp",
        name: "mixed-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/mixed-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    // D-05: one run serves both emissions, so neither probes the tool inventory;
    // the boundary states the bytes of each block.
    const boundary = multiNotificationBoundary([
      {
        message: "● mixed-mp [project] <no autoupdate>\npath: /repo/path/mixed-mp\nowner: fixtures",
      },
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mixed-mp [user] <no autoupdate>",
          "  ⊘ mixed-mp (failed) {source missing}",
          "    components: not resolved",
        ].join("\n"),
        severity: "error",
      },
    ]);

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "mixed-mp",
      cwd,
    });

    // assert
    assert.deepStrictEqual(boundary.notifications, [
      {
        message: "● mixed-mp [project] <no autoupdate>\npath: /repo/path/mixed-mp\nowner: fixtures",
      },
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mixed-mp [user] <no autoupdate>",
          "  ⊘ mixed-mp (failed) {source missing}",
          "    components: not resolved",
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("implicit scope emits a failed project block before a healthy user block", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const projectLocations = locationsFor("project", cwd);
    const userLocations = locationsFor("user", cwd);
    const projectManifestPath = path.join(projectLocations.extensionRoot, "mixed.json");
    const userManifestPath = path.join(userLocations.extensionRoot, "mixed.json");
    await saveMarketplace(
      projectLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: projectManifestPath,
        marketplaceRoot: "/repo/path/mixed-mp",
        name: "mixed-mp",
        scope: "project",
        source: pathSource("/repo/path/mixed-mp"),
      }),
    );
    await writeMarketplaceJson(userManifestPath, "mixed-mp");
    await saveMarketplace(
      userLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: userManifestPath,
        marketplaceRoot: "/home/user/marketplaces/mixed-mp",
        name: "mixed-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/mixed-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const expectedNotifications: readonly NotificationExpectation[] = [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mixed-mp [project] <no autoupdate>",
          "  ⊘ mixed-mp (failed) {source missing}",
          "    components: not resolved",
        ].join("\n"),
        severity: "error",
      },
      {
        message:
          "● mixed-mp [user] <no autoupdate>\npath: /home/user/marketplaces/mixed-mp\nowner: fixtures",
      },
    ];
    const boundary = multiNotificationBoundary(expectedNotifications);

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "mixed-mp",
      cwd,
    });

    // assert
    assert.deepStrictEqual(boundary.notifications, expectedNotifications);
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("implicit scope emits failed project and user blocks in scope order", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const projectLocations = locationsFor("project", cwd);
    const userLocations = locationsFor("user", cwd);
    await saveMarketplace(
      projectLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: path.join(projectLocations.extensionRoot, "mixed.json"),
        marketplaceRoot: "/repo/path/mixed-mp",
        name: "mixed-mp",
        scope: "project",
        source: pathSource("/repo/path/mixed-mp"),
      }),
    );
    await saveMarketplace(
      userLocations,
      marketplaceRecord({
        addedFromCwd: cwd,
        manifestPath: path.join(userLocations.extensionRoot, "mixed.json"),
        marketplaceRoot: "/home/user/marketplaces/mixed-mp",
        name: "mixed-mp",
        scope: "user",
        source: pathSource("/home/user/marketplaces/mixed-mp"),
      }),
    );
    const before = await snapshotEnvironment(home, cwd);
    const expectedNotifications: readonly NotificationExpectation[] = [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mixed-mp [project] <no autoupdate>",
          "  ⊘ mixed-mp (failed) {source missing}",
          "    components: not resolved",
        ].join("\n"),
        severity: "error",
      },
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mixed-mp [user] <no autoupdate>",
          "  ⊘ mixed-mp (failed) {source missing}",
          "    components: not resolved",
        ].join("\n"),
        severity: "error",
      },
    ];
    const boundary = multiNotificationBoundary(expectedNotifications);

    // act
    await getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "mixed-mp",
      cwd,
    });

    // assert
    assert.deepStrictEqual(boundary.notifications, expectedNotifications);
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});

test("a malformed stored marketplace record rejects without notifying or mutating files", async () => {
  await withHermeticHome(async ({ cwd, home }) => {
    // arrange
    const locations = locationsFor("project", cwd);
    await mkdir(locations.extensionRoot, { recursive: true });
    await writeFile(
      path.join(locations.extensionRoot, "state.json"),
      JSON.stringify({
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: {
          "broken-mp": {
            addedFromCwd: cwd,
            manifestPath: path.join(locations.extensionRoot, "broken-mp.json"),
            marketplaceRoot: "/repo/path/broken-mp",
            name: "broken-mp",
            plugins: {},
            scope: "project",
            source: {},
          },
        },
      }),
      "utf8",
    );
    const before = await snapshotEnvironment(home, cwd);
    const boundary = notificationBoundary();

    // act
    const infoPromise = getMarketplaceInfo({
      ctx: boundary.ctx,
      run: boundary.run,
      name: "broken-mp",
      scope: "project",
      cwd,
    });

    // assert
    await assert.rejects(
      infoPromise,
      new Error(
        'state.json marketplace "broken-mp" has malformed source object (missing kind/raw)',
      ),
    );
    assert.deepStrictEqual(await snapshotEnvironment(home, cwd), before);
    boundary.verifyAll();
  });
});
