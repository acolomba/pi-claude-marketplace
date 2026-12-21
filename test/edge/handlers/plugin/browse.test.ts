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
import {
  notify,
  notifyDiagnostic,
  notifyReloadStarted,
  notifyUsageInfo,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../../shared/notification-run-seeds.ts";
import { createJsonCapture } from "../../json-capture.ts";
import { createMachineNotificationBoundary } from "../../notification-boundary.ts";
import { buildInstalledPluginRecord, mergeMarketplaceIntoState } from "../marketplace-seed.ts";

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

for (const { args, message } of [
  { args: "extra", message: "browse takes no arguments." },
  { args: "--bogus", message: 'Unknown flag: "--bogus".' },
]) {
  test("print rejects " + args + " before the terminal check", async () => {
    // arrange
    const { handlers } = createMockActionHandlers();
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
    const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
    when(() => ctx.mode).thenReturn("print");
    when(() => ctx.ui).thenReturn(ui);
    when(() => {
      ui.notify(message + "\n\nUsage: /claude:plugin browse", "error");
    }).thenReturn();

    // act
    await makeBrowseHandler(handlers)(args, ctx, runWithNothingLoaded());

    // assert
    verify(ctx);
    verify(ui);
  });
}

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

function deferred<T>() {
  let resolve!: (response: T) => void;
  const promise = new Promise<T>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

type Factory = Parameters<ExtensionCommandContext["ui"]["custom"]>[0];

async function openActions(
  t: TestContext,
  status: "available" | "installed" | "disabled",
  actions: Partial<BrowseActionHandlers>,
  name = "alpha",
) {
  const { cwd } = await createHermeticScope(t, "mounted");
  const plugins = oneInstalledPlugin();
  if (status === "disabled") {
    const alpha = plugins.alpha;
    assert.ok(alpha);
    await seedMarketplace(cwd, "official", { alpha: { ...alpha, enabled: false } });
  } else if (status === "installed") {
    await seedMarketplace(cwd, "official", plugins);
  } else {
    await seedMarketplace(cwd, "official");
    await mkdir(path.join(cwd, "marketplaces", "official", "plugins", name), { recursive: true });
    await writeCatalog(
      cwd,
      JSON.stringify({
        name: "official",
        plugins: [{ name, source: "./plugins/" + name, version: "1.0.0" }],
      }),
    );
  }

  const opened = deferred<Factory>();
  const dismissed = deferred<undefined>();
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.ui).thenReturn(ui);
  when(() => ctx.mode)
    .thenReturn("tui")
    .atLeast(1);
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .atLeast(2);
  when(() =>
    ui.custom(
      It.matches<Factory>((factory) => {
        opened.resolve(factory);
        return true;
      }),
    ),
  ).thenReturn(dismissed.promise);

  const run = runWithNothingLoaded();
  const log: string[] = [];
  const handlers = { ...createMockActionHandlers().handlers, ...actions };
  const command = makeBrowseHandler(handlers)("", ctx, run).then(() => {
    log.push("settled");
  });
  const factory = await opened.promise;
  let render = deferred<undefined>();
  const tui = {
    requestRender() {
      log.push("render");
      render.resolve(undefined);
    },
  };
  const theme = mock<Parameters<Factory>[1]>({ exactParams: true, name: "theme" });
  const keybindings = mock<Parameters<Factory>[2]>({ exactParams: true, name: "keybindings" });
  const styles: { readonly fg: typeof theme.fg; readonly bold: typeof theme.bold } = theme;
  when(() => styles.fg)
    .thenReturn((_color, text) => text)
    .atLeast(1);
  when(() => styles.bold)
    .thenReturn((text) => text)
    .atLeast(1);
  // Only the render port and text styles participate in the picker.
  const view = await factory(tui as Parameters<Factory>[0], theme, keybindings, () => {
    log.push("done");
    dismissed.resolve(undefined);
  });
  function press(...keys: string[]): void {
    for (const key of keys) {
      view.handleInput?.(key);
    }
  }

  function nextFrame(): Promise<void> {
    render = deferred<undefined>();
    return render.promise;
  }

  view.invalidate();
  press("\r");
  await nextFrame();
  press("\r");
  log.length = 0;
  return { ctx, ui, theme, keybindings, cwd, command, view, press, nextFrame, run, log, dismissed };
}

const DOWN = "\u001b[B";
const ESCAPE = "\u001b";

for (const { action, status, keys, args, title } of [
  {
    action: "install",
    status: "available",
    keys: ["\r", "\r"],
    args: "project --local",
    title: "Install alpha@official [project/local]",
  },
  {
    action: "install",
    status: "available",
    keys: ["\r", DOWN, DOWN, "\r"],
    args: "user",
    title: "Install alpha@official [user/base]",
  },
  {
    action: "uninstall",
    status: "installed",
    keys: ["\r"],
    args: "project",
    title: "Uninstall alpha@official [project]",
  },
  {
    action: "disable",
    status: "installed",
    keys: [DOWN, "\r"],
    args: "project",
    title: "Disable alpha@official [project]",
  },
  {
    action: "enable",
    status: "disabled",
    keys: ["\r"],
    args: "project",
    title: "Enable alpha@official [project]",
  },
] as const) {
  test(
    "dispatches " + action + " once with --scope " + args + " and reports a silent handler",
    async (t) => {
      // arrange
      const calls: unknown[] = [];
      const handler: SubcommandHandler = (commandArgs, context, derived) => {
        calls.push([
          commandArgs,
          context,
          derived.origin,
          derived.softDeps,
          derived.commandState,
          derived.entrySink,
        ]);
        return Promise.resolve();
      };

      const { press, ctx, ui, theme, keybindings, run, command, nextFrame, view } =
        await openActions(t, status, {
          [action]: handler,
        });

      // act
      press(...keys);
      await nextFrame();
      const screen = view.render(80);
      press(ESCAPE, ESCAPE);
      await command;

      // assert
      assert.deepStrictEqual(screen, [
        "─".repeat(80),
        title,
        "The command reported no outcome.",
        "→ Info",
        "enter info • esc back",
        "─".repeat(80),
      ]);
      assert.deepStrictEqual(calls, [
        [
          "alpha@official --scope " + args,
          ctx,
          run.origin,
          run.softDeps,
          run.commandState,
          run.entrySink,
        ],
      ]);
      verify(ctx);
      verify(ui);
      verify(theme);
      verify(keybindings);
    },
  );
}

test("ignores repeated confirmation, refreshes the counts and opens Info in the same view", async (t) => {
  // arrange
  const started = deferred<undefined>();
  const release = deferred<undefined>();
  const calls: string[] = [];
  const { ctx, ui, theme, keybindings, press, command, view, nextFrame, log } = await openActions(
    t,
    "available",
    {
      async install(args, context, derived) {
        calls.push(args);
        started.resolve(undefined);
        await release.promise;
        await seedMarketplace(context.cwd, "official", oneInstalledPlugin());
        notify(context, derived, {
          marketplaces: [
            {
              name: "official",
              scope: "project",
              plugins: [
                {
                  name: "alpha",
                  version: "1.0.0",
                  status: "installed",
                  dependencies: [],
                  severity: "info",
                  needsReload: true,
                },
              ],
            },
          ],
        });
        notifyDiagnostic(context, derived, "Skipped", ["hook"]);
      },
      pluginInfo(args, context, derived) {
        calls.push("info " + args);
        notifyReloadStarted(context, derived);
        notifyUsageInfo(context, derived, "Details");
        return Promise.resolve();
      },
    },
  );

  // act
  press("\r", DOWN);
  const before = view.render(80);
  press("\r", "\r");
  await started.promise;
  press("\r");
  const busy = view.render(80);
  release.resolve(undefined);
  await nextFrame();
  const installed = view.render(80);
  press("\r");
  await nextFrame();
  const info = view.render(80);
  press(ESCAPE);
  const root = view.render(200);
  press(ESCAPE);
  await command;

  // assert
  assert.deepStrictEqual(busy, before);
  assert.deepStrictEqual(installed, [
    "─".repeat(80),
    "Install alpha@official [project/base]",
    "● official [project]",
    "  ● alpha v1.0.0 (installed)",
    "",
    "/reload to pick up changes",
    "Skipped",
    "",
    "hook",
    "→ Info",
    "enter info • esc back",
    "─".repeat(80),
  ]);
  assert.deepStrictEqual(info, [
    "─".repeat(80),
    "Info alpha@official [project]",
    "Details",
    "esc back",
    "─".repeat(80),
  ]);
  assert.match(root[2] ?? "", /1 available • 1 installed/u);
  assert.deepStrictEqual(calls, [
    "alpha@official --scope project",
    "info alpha@official --scope project",
  ]);
  assert.deepStrictEqual(log.slice(-2), ["done", "settled"]);
  verify(ctx);
  verify(ui);
  verify(theme);
  verify(keybindings);
});

for (const close of ["interrupt", "dispose"]) {
  test("waits for the action without a late render after " + close, async (t) => {
    // arrange
    const started = deferred<undefined>();
    const release = deferred<undefined>();
    const { ctx, ui, theme, keybindings, press, command, view, log, dismissed } = await openActions(
      t,
      "installed",
      {
        async uninstall() {
          started.resolve(undefined);
          await release.promise;
          log.push("finished");
        },
      },
    );

    // act
    press("\r");
    await started.promise;
    if (close === "interrupt") {
      press("\u0003");
    } else {
      view.dispose?.();
      dismissed.resolve(undefined);
    }

    press("\r", ESCAPE);
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
    release.resolve(undefined);
    await command;

    // assert
    assert.deepStrictEqual(view.render(80), []);
    assert.deepStrictEqual(
      log,
      close === "interrupt" ? ["done", "finished", "settled"] : ["finished", "settled"],
    );
    verify(ctx);
    verify(ui);
    verify(theme);
    verify(keybindings);
  });
}

test("propagates a late failure once without exposing its cause or calling done twice", async (t) => {
  // arrange
  const release = deferred<undefined>();
  const { ctx, ui, theme, keybindings, press, command, log } = await openActions(t, "installed", {
    async uninstall() {
      await release.promise;
      throw new Error("private");
    },
  });

  // act
  press("\r", "\u0003");
  release.resolve(undefined);

  // assert
  await assert.rejects(command, { name: "Error", message: "Command failed unexpectedly." });
  assert.deepStrictEqual(log, ["done"]);
  verify(ctx);
  verify(ui);
  verify(theme);
  verify(keybindings);
});

test("checks the generation again after the picker opens", async (t) => {
  // arrange
  const { ctx, ui, theme, keybindings, cwd, press, nextFrame, view, command } = await openActions(
    t,
    "installed",
    {},
  );
  const state = path.join(locationsFor("project", cwd).extensionRoot, "state.json");
  const other = JSON.stringify({ schemaVersion: 3, marketplaces: {} });
  await writeFile(state, other);

  // act
  press("\r");
  await nextFrame();
  const screen = view.render(300);
  press(ESCAPE, ESCAPE);
  await command;

  // assert
  assert.strictEqual(
    screen[2],
    "project scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --scope project --keep-data to rebuild it.",
  );
  assert.strictEqual(await readFile(state, "utf8"), other);
  verify(ctx);
  verify(ui);
  verify(theme);
  verify(keybindings);
});

test("preserves a diagnostic and hides a thrown cause if refresh fails", async (t) => {
  // arrange
  const { ctx, ui, theme, keybindings, press, command, view, nextFrame } = await openActions(
    t,
    "installed",
    {
      async uninstall(_args, context, derived) {
        notifyDiagnostic(context, derived, "Skipped", ["bad\u001b[31m"]);
        await writeFile(
          path.join(locationsFor("project", context.cwd).extensionRoot, "state.json"),
          "invalid",
        );
        throw new Error("private");
      },
    },
  );

  // act
  press("\r");
  await nextFrame();
  press("\r");
  const screen = view.render(80);
  press(ESCAPE);
  await command;

  // assert
  assert.deepStrictEqual(screen, [
    "─".repeat(80),
    "Uninstall alpha@official [project]",
    "Skipped",
    "",
    "bad [31m",
    "Command failed unexpectedly.",
    "Could not refresh the browser. Close it and try again.",
    "esc close",
    "─".repeat(80),
  ]);
  verify(ctx);
  verify(ui);
  verify(theme);
  verify(keybindings);
});

test("refuses a catalog name that can supply additional flags", async (t) => {
  // arrange
  const { ctx, ui, theme, keybindings, press, command, view, nextFrame } = await openActions(
    t,
    "available",
    {},
    "alpha --local",
  );

  // act
  press("\r", DOWN, "\r");
  await nextFrame();
  const screen = view.render(80);
  press(ESCAPE, ESCAPE);
  await command;

  // assert
  assert.deepStrictEqual(screen.slice(2, 5), [
    "Invalid plugin reference.",
    "",
    "Usage: /claude:plugin browse",
  ]);
  verify(ctx);
  verify(ui);
  verify(theme);
  verify(keybindings);
});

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
