// Owner for edge/handlers/plugin/browse.ts (MOD-09).
//
// Tests for the /claude:plugin browse shim:
//   - non-TUI refusal before list or marketplace work
//   - TUI mode with no marketplaces (diagnostic notification)
//   - TUI mode custom UI cancel
//   - TUI mode action dispatch for install (with/without --local), uninstall,
//     info, enable, disable

import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import {
  makeBrowseHandler,
  type BrowseActionHandlers,
} from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  createCompletionCache,
  type CompletionCache,
} from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../../shared/notification-run-seeds.ts";
import { createJsonCapture } from "../../json-capture.ts";
import { createMachineNotificationBoundary } from "../../notification-boundary.ts";
import { buildInstalledPluginRecord, mergeMarketplaceIntoState } from "../marketplace-seed.ts";

import type { PickerResult } from "../../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { SubcommandHandler } from "../../../../extensions/pi-claude-marketplace/edge/router.ts";
import type { ExtensionState } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { ExtensionCommandContext } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../../extensions/pi-claude-marketplace/shared/notification-run.ts";

type MarketplaceRecord = ExtensionState["marketplaces"][string];
type PersistMarketplace = typeof mergeMarketplaceIntoState;

interface HermeticScope {
  readonly cwd: string;
}

interface RenderBarrier {
  readonly rendered: Promise<void>;
  readonly requestRender: () => void;
}

function pluginRenderBarrier(): RenderBarrier {
  let resolveRendered = (): void => {};

  const rendered = new Promise<void>((resolve) => {
    resolveRendered = resolve;
  });

  let requests = 0;
  return {
    rendered,
    requestRender: () => {
      requests += 1;
      if (requests === 2) {
        resolveRendered();
      }
    },
  };
}

async function createHermeticScope(t: TestContext, name: string): Promise<HermeticScope> {
  const environment = await createHermeticEnvironment(t, `browse-test-${name}-`);
  return { cwd: environment.cwd };
}

function marketplaceRecordIn(
  root: string,
  marketplaceName: string,
  catalog: string,
  plugins: MarketplaceRecord["plugins"] = {},
): MarketplaceRecord {
  const marketplaceRoot = path.join(root, "marketplaces", marketplaceName);
  return {
    name: marketplaceName,
    scope: "project",
    source: { kind: "path", raw: marketplaceRoot },
    addedFromCwd: root,
    manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    marketplaceRoot,
    lastSuccessfulManifest: catalog,
    plugins,
  };
}

async function seedMarketplace(
  cwd: string,
  marketplaceName: string,
  plugins: MarketplaceRecord["plugins"] = {},
  persistMarketplace: PersistMarketplace = mergeMarketplaceIntoState,
): Promise<void> {
  const locations = locationsFor("project", cwd);
  const manifest = {
    name: marketplaceName,
    owner: { name: "fixtures" },
    plugins: Object.entries(plugins).map(([name, plugin]) => ({
      name,
      source: `./plugins/${name}`,
      version: plugin.version,
    })),
  };
  const catalog = JSON.stringify(manifest);
  const record = marketplaceRecordIn(cwd, marketplaceName, catalog, plugins);
  await mkdir(locations.extensionRoot, { recursive: true });
  await mkdir(path.dirname(record.manifestPath), { recursive: true });
  await writeFile(record.manifestPath, catalog, "utf8");
  await persistMarketplace(locations.extensionRoot, marketplaceName, record);
}

function createMockActionHandlers(): {
  readonly handlers: BrowseActionHandlers;
  readonly installHandler: SubcommandHandler;
  readonly uninstallHandler: SubcommandHandler;
  readonly pluginInfoHandler: SubcommandHandler;
  readonly enableHandler: SubcommandHandler;
  readonly disableHandler: SubcommandHandler;
} {
  const installHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "install handler",
  });
  const uninstallHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "uninstall handler",
  });
  const pluginInfoHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "pluginInfo handler",
  });
  const enableHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "enable handler",
  });
  const disableHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "disable handler",
  });

  return {
    handlers: {
      install: installHandler,
      uninstall: uninstallHandler,
      pluginInfo: pluginInfoHandler,
      enable: enableHandler,
      disable: disableHandler,
      editPluginOptions: mock<BrowseActionHandlers["editPluginOptions"]>({
        exactParams: true,
        name: "option editor",
      }),
    },
    installHandler,
    uninstallHandler,
    pluginInfoHandler,
    enableHandler,
    disableHandler,
  };
}

test("browse rejects non-empty arguments with usage error", async () => {
  // arrange
  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.ui).thenReturn(ui);
  when(() => {
    ui.notify("browse takes no arguments.\n\nUsage: /claude:plugin browse", "error");
  }).thenReturn();

  const browseHandler = makeBrowseHandler(handlers);

  // act
  await browseHandler("foo", ctx, runWithNothingLoaded());

  // assert
  verify(ctx);
  verify(ui);
});

for (const { args, flag } of [
  { args: "--bogus", flag: "--bogus" },
  { args: "foo --scope user", flag: "--scope" },
]) {
  test(`browse rejects the flag in ${args} as an unknown flag`, async () => {
    // arrange
    const { handlers } = createMockActionHandlers();
    const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(1);
    when(() => ctx.ui).thenReturn(ui);
    when(() => {
      ui.notify(`Unknown flag: "${flag}".\n\nUsage: /claude:plugin browse`, "error");
    }).thenReturn();

    const browseHandler = makeBrowseHandler(handlers);

    // act
    await browseHandler(args, ctx, runWithNothingLoaded());

    // assert
    verify(ctx);
    verify(ui);
  });
}

/** Opens the first marketplace in the picker and returns the plugin screen. */
async function renderPluginRows(
  cwd: string,
  run: NotificationRun,
  completionCache?: CompletionCache,
): Promise<readonly string[]> {
  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode).thenReturn("tui");
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .atLeast(2);
  when(() => ctx.ui).thenReturn(ui);

  const customFactory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
  when(() => ui.custom(customFactory)).thenResolve(null);

  const browseHandler = makeBrowseHandler(handlers, completionCache);
  await browseHandler("", ctx, run);

  const factory = customFactory.value;
  assert.ok(factory !== undefined);
  const plugins = pluginRenderBarrier();
  const tui = { requestRender: plugins.requestRender } as unknown as Parameters<typeof factory>[0];
  const theme = {
    fg: (_c: string, s: string) => s,
    bold: (s: string) => s,
  } as unknown as Parameters<typeof factory>[1];
  const keybindings = {} as unknown as Parameters<typeof factory>[2];
  const comp = factory(tui, theme, keybindings, () => {});
  assert.ok(comp !== null && typeof comp === "object" && !(comp instanceof Promise));
  comp.handleInput?.("\r");
  await plugins.rendered;
  verify(ctx);
  verify(ui);
  return comp.render(80);
}

test("TUI mode lists plugin rows as the run's MCP implementation sees them (MREC-03)", async (t) => {
  // arrange
  const run = runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "builtin",
    workflowEngineLoaded: false,
  });
  const scope = await createHermeticScope(t, "loader-implementation");
  await seedMarketplace(scope.cwd, "official");
  const marketplaceRoot = path.join(scope.cwd, "marketplaces", "official");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "events-plugin");
  await mkdir(pluginRoot, { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".mcp.json"),
    JSON.stringify({
      mcpServers: { events: { type: "sse", url: "https://mcp.example.test/sse" } },
    }),
    "utf8",
  );
  await writeFile(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "official",
      owner: { name: "fixtures" },
      plugins: [{ name: "events-plugin", source: "./plugins/events-plugin", version: "1.0.0" }],
    }),
    "utf8",
  );

  // act
  const rows = await renderPluginRows(scope.cwd, run);

  // assert
  assert.deepStrictEqual(rows, [
    "─".repeat(80),
    " Plugins in official [project]".padEnd(80),
    "→ [partial] events-plugin         1.0.0",
    " ↑↓ navigate • enter select • esc back".padEnd(80),
    "─".repeat(80),
  ]);
});

async function renderFirstScreen(cwd: string): Promise<{
  readonly rows: readonly string[];
  readonly ctx: ExtensionCommandContext;
  readonly ui: ExtensionCommandContext["ui"];
}> {
  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode).thenReturn("tui");
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(2);
  when(() => ctx.ui).thenReturn(ui);
  const customFactory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
  when(() => ui.custom(customFactory)).thenResolve(null);

  await makeBrowseHandler(handlers)("", ctx, runWithNothingLoaded());

  const factory = customFactory.value;
  assert.ok(factory !== undefined);
  const tui = { requestRender: () => {} } as unknown as Parameters<typeof factory>[0];
  const theme = {
    fg: (_c: string, s: string) => s,
    bold: (s: string) => s,
  } as unknown as Parameters<typeof factory>[1];
  const keybindings = {} as unknown as Parameters<typeof factory>[2];
  const comp = factory(tui, theme, keybindings, () => {});
  assert.ok(comp !== null && typeof comp === "object" && !(comp instanceof Promise));
  return { rows: comp.render(200), ctx, ui };
}

function firstScreen(description: string): readonly string[] {
  return [
    "─".repeat(200),
    " Browse Claude Plugin Marketplaces".padEnd(200),
    `→ ${"official [project]".padEnd(32)}${description}`,
    " ↑↓ navigate • enter open • esc cancel".padEnd(200),
    "─".repeat(200),
  ];
}

async function writeCatalog(cwd: string, text: string): Promise<void> {
  await writeFile(
    path.join(cwd, "marketplaces", "official", ".claude-plugin", "marketplace.json"),
    text,
    "utf8",
  );
}

function twoEntryCatalog(name: string): string {
  return JSON.stringify({
    name,
    owner: { name: "fixtures" },
    plugins: [
      { name: "alpha", source: "./plugins/alpha", version: "1.0.0" },
      { name: "beta", source: "./plugins/beta", version: "1.0.0" },
    ],
  });
}

function oneInstalledPlugin(): MarketplaceRecord["plugins"] {
  return {
    alpha: buildInstalledPluginRecord(
      { version: "1.0.0" },
      { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    ) as unknown as MarketplaceRecord["plugins"][string],
  };
}

test("the marketplace row counts the plugins its catalog offers and its scope has installed (D-BG-1201)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "offered-count");
  await seedMarketplace(scope.cwd, "official", oneInstalledPlugin());
  await writeCatalog(scope.cwd, twoEntryCatalog("official"));
  const root = path.join(scope.cwd, "marketplaces", "official");

  // act
  const { rows, ctx, ui } = await renderFirstScreen(scope.cwd);

  // assert
  assert.deepStrictEqual(rows, firstScreen(`2 available • 1 installed -- ${root}`));
  verify(ctx);
  verify(ui);
});

test("the marketplace row shows only the installed count when its catalog cannot be read", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "unreadable-catalog");
  await seedMarketplace(scope.cwd, "official", oneInstalledPlugin());
  await writeCatalog(scope.cwd, "not json");
  const root = path.join(scope.cwd, "marketplaces", "official");

  // act
  const { rows, ctx, ui } = await renderFirstScreen(scope.cwd);

  // assert
  assert.deepStrictEqual(rows, firstScreen(`1 installed -- ${root}`));
  verify(ctx);
  verify(ui);
});

test("the marketplace row shows no count for a catalog name Claude Code refuses (D-PL5-28)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "refused-catalog");
  await seedMarketplace(scope.cwd, "official");
  await writeCatalog(scope.cwd, twoEntryCatalog("claude-plugins-v2"));
  const root = path.join(scope.cwd, "marketplaces", "official");

  // act
  const { rows, ctx, ui } = await renderFirstScreen(scope.cwd);

  // assert
  assert.deepStrictEqual(rows, firstScreen(root));
  verify(ctx);
  verify(ui);
});

test("SCACHE-01: a plugin row comes from the cache that another handler left after its folder is gone", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "cached-rows");
  await seedMarketplace(scope.cwd, "official", {}, (extensionRoot, marketplaceName, record) =>
    mergeMarketplaceIntoState(extensionRoot, marketplaceName, {
      ...record,
      source: { kind: "url", raw: "https://example.com/official.git" },
    }),
  );
  await writeCatalog(scope.cwd, twoEntryCatalog("official"));
  const pluginsRoot = path.join(scope.cwd, "marketplaces", "official", "plugins");
  await mkdir(path.join(pluginsRoot, "alpha"), { recursive: true });
  await mkdir(path.join(pluginsRoot, "beta"));
  const run = runWithNothingLoaded();
  const firstRows = await renderPluginRows(scope.cwd, run, createCompletionCache());
  await rm(path.join(pluginsRoot, "alpha"), { recursive: true });
  await rm(path.join(pluginsRoot, "beta"), { recursive: true });

  // act
  const rows = await renderPluginRows(scope.cwd, run, createCompletionCache());

  // assert
  const expectedRows = [
    "─".repeat(80),
    " Plugins in official [project]".padEnd(80),
    "→ [available] alpha               1.0.0",
    "  [available] beta                1.0.0",
    " ↑↓ navigate • enter select • esc back".padEnd(80),
    "─".repeat(80),
  ];
  assert.deepStrictEqual(firstRows, expectedRows);
  assert.deepStrictEqual(rows, expectedRows);
});

for (const mode of ["json", "rpc"] as const) {
  test(`refuses browse in ${mode} before list, state, or picker access`, async () => {
    // arrange
    const capture = createJsonCapture();
    const run = { ...runWithNothingLoaded(), entrySink: capture.entrySink };
    const handlers = mock<BrowseActionHandlers>({ exactParams: true, name: "browse actions" });
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
    when(() => ctx.mode)
      .thenReturn(mode)
      .times(2);
    const browseHandler = makeBrowseHandler(handlers);

    // act
    await browseHandler("", ctx, run);

    // assert
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
          kind: "usage-error",
          severity: "error",
          needsReload: false,
          message: `Browse is unavailable in ${mode} mode. Use /claude:plugin list instead.`,
          usage: "Usage: /claude:plugin browse",
        },
      },
    ]);
    capture.assertValid();
    verify(ctx);
    verify(handlers);
  });
}

test("refuses browse in print with only the error and remedy before state or picker access", async () => {
  // arrange
  const handlers = mock<BrowseActionHandlers>({ exactParams: true, name: "browse actions" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.mode)
    .thenReturn("print")
    .times(2);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.notify("Browse is unavailable in print mode. Use /claude:plugin list instead.", "error");
  })
    .thenReturn()
    .times(1);
  const browseHandler = makeBrowseHandler(handlers);

  // act
  await browseHandler("", ctx, runWithNothingLoaded());

  // assert
  verify(ctx);
  verify(ui);
  verify(handlers);
});

test("TUI mode with no marketplaces emits structured (no marketplaces) notification", async (t) => {
  // arrange
  const run = runWithNothingLoaded();
  const scope = await createHermeticScope(t, "no-marketplaces");
  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(2);
  when(() => ctx.cwd).thenReturn(scope.cwd);
  when(() => ctx.ui).thenReturn(ui);
  when(() => {
    ui.notify("(no marketplaces)");
  })
    .thenReturn()
    .times(1);

  const browseHandler = makeBrowseHandler(handlers);

  // act
  await browseHandler("", ctx, run);

  // assert
  verify(ctx);
  verify(ui);
});

test("browse fixtures write a loadable manifest before their state record", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "manifest-first");
  const pluginRecord = buildInstalledPluginRecord(
    { version: "1.0.0" },
    { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
  ) as unknown as MarketplaceRecord["plugins"][string];
  let manifestAtPersist: unknown;
  const persistMarketplace: PersistMarketplace = async (extensionRoot, marketplaceName, record) => {
    const manifestPath = record.manifestPath;
    assert.ok(typeof manifestPath === "string");
    manifestAtPersist = JSON.parse(await readFile(manifestPath, "utf8")) as unknown;
    await mergeMarketplaceIntoState(extensionRoot, marketplaceName, record);
  };

  // act
  await seedMarketplace(scope.cwd, "official", { "test-plugin": pluginRecord }, persistMarketplace);

  // assert
  assert.deepStrictEqual(manifestAtPersist, {
    name: "official",
    owner: { name: "fixtures" },
    plugins: [{ name: "test-plugin", source: "./plugins/test-plugin", version: "1.0.0" }],
  });
});

test("TUI mode with cancel (null result) invokes no action handler", async (t) => {
  // arrange
  const run = runWithNothingLoaded();
  const scope = await createHermeticScope(t, "tui-cancel");
  await seedMarketplace(scope.cwd, "official");
  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode).thenReturn("tui");
  when(() => ctx.cwd)
    .thenReturn(scope.cwd)
    .times(2);
  when(() => ctx.ui).thenReturn(ui);

  const customFactory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
  when(() => ui.custom(customFactory)).thenResolve(null);

  const browseHandler = makeBrowseHandler(handlers);

  // act
  await browseHandler("", ctx, run);

  // assert
  verify(ctx);
  verify(ui);
});

test("browse opens the option editor for the installation the user chose", async (t) => {
  // arrange
  const run = runWithNothingLoaded();
  const { cwd } = await createHermeticScope(t, "browse-configure");
  await seedMarketplace(cwd, "official");
  const target = { plugin: "demo", marketplace: "official", scope: "project" } as const;
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode).thenReturn("tui");
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(2);
  when(() => ctx.ui).thenReturn(ui);
  const factory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
  when(() => ui.custom(factory)).thenResolve({ ...target, action: "configure" });
  const handlers = mock<BrowseActionHandlers>({ exactParams: true, name: "browse actions" });
  when(() => handlers.editPluginOptions(ctx, run, target, "configure")).thenResolve(undefined);
  const browse = makeBrowseHandler(handlers);

  // act
  await browse("", ctx, run);

  // assert
  verify(handlers);
  verify(ctx);
  verify(ui);
});

for (const { action, local, expectedHandler, expectedArgs } of [
  {
    action: "install" as const,
    local: true,
    expectedHandler: "installHandler" as const,
    expectedArgs: "my-plugin@official --scope project --local",
  },
  {
    action: "install" as const,
    local: false,
    expectedHandler: "installHandler" as const,
    expectedArgs: "my-plugin@official --scope user",
  },
  {
    action: "uninstall" as const,
    local: false,
    expectedHandler: "uninstallHandler" as const,
    expectedArgs: "my-plugin@official --scope project",
  },
  {
    action: "info" as const,
    local: false,
    expectedHandler: "pluginInfoHandler" as const,
    expectedArgs: "my-plugin@official --scope user",
  },
  {
    action: "enable" as const,
    local: false,
    expectedHandler: "enableHandler" as const,
    expectedArgs: "my-plugin@official --scope project",
  },
  {
    action: "disable" as const,
    local: false,
    expectedHandler: "disableHandler" as const,
    expectedArgs: "my-plugin@official --scope project",
  },
]) {
  test(`TUI mode action dispatch: ${action} (local: ${String(local)}) dispatches to ${expectedHandler}`, async (t) => {
    // arrange
    const run = runWithNothingLoaded();
    const scope = await createHermeticScope(t, `dispatch-${action}-${String(local)}`);
    await seedMarketplace(scope.cwd, "official");
    const actionMocks = createMockActionHandlers();
    const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
    when(() => ctx.mode).thenReturn("tui");
    when(() => ctx.cwd)
      .thenReturn(scope.cwd)
      .times(2);
    when(() => ctx.ui).thenReturn(ui);

    const pickerResult: PickerResult = {
      action,
      plugin: "my-plugin",
      marketplace: "official",
      scope: local ? "project" : action === "info" || action === "install" ? "user" : "project",
      ...(local && { local: true }),
    };

    const customFactory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
    when(() => ui.custom(customFactory)).thenResolve(pickerResult);

    when(() => actionMocks[expectedHandler](expectedArgs, ctx, run)).thenResolve(undefined);

    const browseHandler = makeBrowseHandler(actionMocks.handlers);

    // act
    await browseHandler("", ctx, run);

    // assert
    verify(ctx);
    verify(ui);
    verify(actionMocks[expectedHandler]);
  });
}

test("TUI mode when loadMarketplaceEntries throws emits structured failure notification", async (t) => {
  // arrange
  const run = runWithNothingLoaded();
  const scope = await createHermeticScope(t, "load-err");
  const locations = locationsFor("project", scope.cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  await writeFile(path.join(locations.extensionRoot, "state.json"), "invalid json");

  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(2);
  when(() => ctx.cwd).thenReturn(scope.cwd);
  when(() => ctx.ui).thenReturn(ui);
  const capturedNotify = It.willCapture<string>();
  when(() => {
    ui.notify(capturedNotify, "error");
  })
    .thenReturn()
    .times(1);

  const browseHandler = makeBrowseHandler(handlers);

  // act
  await browseHandler("", ctx, run);

  // assert
  assert.ok(capturedNotify.value?.includes("(browse)"));
  assert.ok(capturedNotify.value?.includes("cause:"));
  verify(ctx);
  verify(ui);
});

test("TUI mode exercises custom UI factory, render, invalidate, handleInput, and pluginLoader", async (t) => {
  // arrange
  const run = runWithNothingLoaded();
  const scope = await createHermeticScope(t, "factory-exercise");
  const pluginRecord = buildInstalledPluginRecord(
    { version: "1.0.0" },
    { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
  ) as unknown as MarketplaceRecord["plugins"][string];
  const userConfig = {
    token: { type: "string", title: "Token", description: "Access token.", sensitive: true },
  };
  await seedMarketplace(scope.cwd, "official", { "test-plugin": { ...pluginRecord, userConfig } });
  const folder = path.join(scope.cwd, "marketplaces/official/plugins/test-plugin/.claude-plugin");
  await mkdir(folder, { recursive: true });
  await writeFile(
    path.join(folder, "plugin.json"),
    JSON.stringify({
      name: "test-plugin",
      author: { name: "Ann" },
      homepage: "https://example.org",
      repository: "https://example.org/repo",
    }),
  );

  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode).thenReturn("tui");
  when(() => ctx.cwd)
    .thenReturn(scope.cwd)
    .atLeast(2);
  when(() => ctx.ui).thenReturn(ui);

  const customFactory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
  when(() => ui.custom(customFactory)).thenResolve(null);

  const browseHandler = makeBrowseHandler(handlers);

  // act
  await browseHandler("", ctx, run);

  // assert custom UI factory execution
  const factory = customFactory.value;
  assert.ok(factory !== undefined);
  let capturedResult: unknown;
  const plugins = pluginRenderBarrier();
  const tui = { requestRender: plugins.requestRender } as unknown as Parameters<typeof factory>[0];
  const theme = {
    fg: (_c: string, s: string) => s,
    bold: (s: string) => s,
  } as unknown as Parameters<typeof factory>[1];
  const keybindings = {} as unknown as Parameters<typeof factory>[2];
  const comp = factory(tui, theme, keybindings, (r: unknown) => {
    capturedResult = r;
  });
  assert.ok(comp !== null && typeof comp === "object" && !(comp instanceof Promise));
  assert.ok(Array.isArray(comp.render(80)));
  comp.invalidate();
  // Press Enter to open the marketplace and execute pluginLoader
  comp.handleInput?.("\r");
  await plugins.rendered;
  const details = pluginRenderBarrier();
  tui.requestRender = details.requestRender;
  comp.handleInput?.("\r");
  await details.rendered;
  assert.deepEqual(
    comp.render(120).map((line) => line.trim().replace(/ +/gu, " ")),
    [
      "─".repeat(120),
      "Action: test-plugin @ official",
      "Version: 1.0.0",
      "Author: Ann",
      "Homepage: https://example.org/",
      "Repository: https://example.org/repo",
      "→ Uninstall uninstall test-plugin@official --scope project",
      "Disable disable test-plugin@official --scope project",
      "Configure options configure test-plugin@official",
      "Info info test-plugin@official --scope project",
      "↑↓ navigate • enter select • esc back",
      "─".repeat(120),
    ],
  );
  // Press Enter on first action (Uninstall) to trigger onSelect -> done(r)
  comp.handleInput?.("\r");
  assert.deepEqual(capturedResult, {
    action: "uninstall",
    plugin: "test-plugin",
    marketplace: "official",
    scope: "project",
  });

  // Also exercise onCancel -> done(null) on the marketplaces screen
  let cancelResult: unknown;
  const comp2 = factory(tui, theme, keybindings, (r: unknown) => {
    cancelResult = r;
  });
  assert.ok(comp2 !== null && typeof comp2 === "object" && !(comp2 instanceof Promise));
  comp2.handleInput?.("\x1b");
  assert.equal(cancelResult, null);

  verify(ctx);
  verify(ui);
});

test("TUI mode pluginLoader fallback when marketplace block is missing", async (t) => {
  // arrange
  const run = runWithNothingLoaded();
  const scope = await createHermeticScope(t, "loader-fallback");
  await seedMarketplace(scope.cwd, "ghost");

  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode).thenReturn("tui");
  when(() => ctx.cwd)
    .thenReturn(scope.cwd)
    .atLeast(2);
  when(() => ctx.ui).thenReturn(ui);

  const customFactory = It.willCapture<Parameters<ExtensionCommandContext["ui"]["custom"]>[0]>();
  when(() => ui.custom(customFactory)).thenResolve(null);

  const browseHandler = makeBrowseHandler(handlers);
  await browseHandler("", ctx, run);

  const factory = customFactory.value;
  assert.ok(factory !== undefined);
  const plugins = pluginRenderBarrier();
  const tui = { requestRender: plugins.requestRender } as unknown as Parameters<typeof factory>[0];
  const theme = {
    fg: (_c: string, s: string) => s,
    bold: (s: string) => s,
  } as unknown as Parameters<typeof factory>[1];
  const keybindings = {} as unknown as Parameters<typeof factory>[2];
  const comp = factory(tui, theme, keybindings, () => {});
  assert.ok(comp !== null && typeof comp === "object" && !(comp instanceof Promise));

  // Remove state so loadPluginListPayload returns empty payload []
  const locations = locationsFor("project", scope.cwd);
  await rm(path.join(locations.extensionRoot, "state.json"));

  comp.handleInput?.("\r");
  await plugins.rendered;

  verify(ctx);
  verify(ui);
});

for (const mode of ["json", "rpc"] as const) {
  for (const { args, message } of [
    {
      args: "extra",
      message: "browse takes no arguments.",
    },
  ]) {
    test(`appends plugin/browse rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);
      const deps = mock<Parameters<typeof makeBrowseHandler>[0]>({
        exactParams: true,
        name: "handler dependencies",
      });
      const commandHandler = makeBrowseHandler(deps);

      // act
      await commandHandler(args, ctx, run);

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
            kind: "usage-error",
            severity: "error",
            needsReload: false,
            message,
            usage: "Usage: /claude:plugin browse",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
      verify(deps);
    });
  }
}
