/** @fileoverview Admission, offline catalogs and scoped dispatch in Pi's live overlay. */
import assert from "node:assert/strict";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";

import { It, mock, verify, when } from "strong-mock";

import { createBrowserSession } from "../../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";
import { makeAddHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts";
import { makeAutoapplyHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts";
import {
  makeBrowseHandler,
  makeBrowseImport,
  type BrowseActionHandlers,
} from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts";
import { makePendingHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts";
import { DEFAULT_GIT_OPS } from "../../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { getPluginInfo } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  createCompletionCache,
  type CompletionCache,
} from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  GitCommandError,
  ManualRecoveryError,
} from "../../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  emitUpdateNoOpCascade,
  notify,
  notifyDiagnostic,
  notifyMcpConfigNotices,
  notifyReloadStarted,
  notifyScopeRootsRefused,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { noStatusReaders } from "../../../platform/mcp-status-seed.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../../shared/notification-run-seeds.ts";
import { createJsonCapture } from "../../json-capture.ts";
import { buildInstalledPluginRecord, mergeMarketplaceIntoState } from "../marketplace-seed.ts";

import type { BulkChange } from "../../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { FetchHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/fetch.ts";
import type { SubcommandHandler } from "../../../../extensions/pi-claude-marketplace/edge/router.ts";
import type {
  FetchedSource,
  FetchProgress,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts";
import type { UpdateTarget } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type { PluginUpdateOutcome } from "../../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ExtensionState } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { ExtensionCommandContext } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type {
  PluginInfoRow,
  MarketplaceNotificationMessage,
  NotificationMessage,
  PluginNotificationMessage,
  Reason,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type MarketplaceRecord = ExtensionState["marketplaces"][string];
type PersistMarketplace = typeof mergeMarketplaceIntoState;

interface HermeticScope {
  readonly cwd: string;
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
  readonly updateHandler: SubcommandHandler;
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
  const updateHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "update handler",
  });
  const reinstallHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "reinstall handler",
  });
  const fetchHandler = mock<FetchHandler>({
    exactParams: true,
    name: "fetch handler",
  });
  const pruneHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "prune handler",
  });
  const reloadHandler = mock<SubcommandHandler>({
    exactParams: true,
    name: "reload handler",
  });
  const unused = mock<SubcommandHandler>({ exactParams: true, name: "marketplace handler" });

  return {
    handlers: {
      install: installHandler,
      uninstall: uninstallHandler,
      pluginInfo: pluginInfoHandler,
      enable: enableHandler,
      disable: disableHandler,
      update: updateHandler,
      reinstall: reinstallHandler,
      fetch: fetchHandler,
      prune: pruneHandler,
      reload: reloadHandler,
      autoapply: unused,
      import: makeBrowseImport(unused),
      pluginReset: unused,
      pending: makePendingHandler(),
      pluginApply: unused,
      bootstrap: unused,
      marketplaceAdd: unused,
      marketplaceRemove: unused,
      marketplaceUpdate: unused,
      marketplaceAutoupdate: unused,
      marketplaceNoautoupdate: unused,
    },
    installHandler,
    uninstallHandler,
    pluginInfoHandler,
    enableHandler,
    disableHandler,
    updateHandler,
  };
}

const scopeChoices = "Scope ^S: (x) All  ( ) Project  ( ) User";
const scopeControl = scopeChoices + "   Add marketplace ^N   Actions ^A   Bootstrap ^B";
const browseControls = scopeChoices + "   Filters ^F   Bootstrap ^B";

function importContext(cwd: string): ExtensionCommandContext {
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "import context" });
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .atLeast(1);
  when(() => ctx.mode)
    .thenReturn("tui")
    .atLeast(1);
  return ctx;
}

for (const [scope, expected] of [
  ["all", ""],
  ["project", "--scope project"],
  ["user", "--scope user"],
] as const) {
  test(`captures Import for ${scope} with the same command snapshot`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "nested-import");
    const ctx = importContext(cwd);
    const run = runWithNothingLoaded();
    const observations: unknown[] = [];
    const calls: unknown[] = [];
    const runImport = makeBrowseImport((args, context, derived, view, onScope) => {
      calls.push([
        args,
        context === ctx,
        derived.softDeps === run.softDeps,
        derived.origin === run.origin,
        view,
      ]);
      assert.ok(onScope);
      onScope({ stage: "planned", scope: "user", entries: [] });
      notifyDiagnostic(context, derived, "Skipped", ["Unknown source"]);
      return Promise.resolve();
    });

    // act
    const items = await runImport(scope, ctx, run, (event) => {
      observations.push(event);
    });

    // assert
    assert.deepStrictEqual(calls, [[expected, true, true, true, undefined]]);
    assert.deepStrictEqual(observations, [{ stage: "planned", scope: "user", entries: [] }]);
    assert.deepStrictEqual(
      items.map(({ presentation, severity, text }) => [presentation.kind, severity, text]),
      [["diagnostic", "warning", "Skipped\n\nUnknown source"]],
    );
    verify(ctx);
  });
}

const right = "\x1b[C";

for (const { title, prepare, expected } of [
  {
    title: "a shared root",
    prepare: (cwd: string, agentDir: string) => symlink(agentDir, path.join(cwd, ".pi")),
    expected: /both scopes share one store, and nothing was changed/u,
  },
  {
    title: "a different generation",
    prepare: async (cwd: string) => {
      const { extensionRoot, stateJsonPath } = locationsFor("project", cwd);
      await mkdir(extensionRoot, { recursive: true });
      await writeFile(stateJsonPath, JSON.stringify({ schemaVersion: 3, marketplaces: {} }));
    },
    expected: /project scope refused: this release does not read its state\.json/u,
  },
]) {
  test("Import hides Retry when a fresh check finds " + title, async (t) => {
    // arrange
    const { cwd, agentDir } = await createHermeticEnvironment(t, "retry-gate-");
    const session = createBrowserSession();
    session.add({
      lines: ["Import failed."],
      commands: ["/claude:plugin import"],
      selection: { action: "import", scope: undefined, remaining: ["project"] },
      scopes: ["project", "user"],
      isError: true,
      mayRetry: true,
      unfinished: undefined,
      from: undefined,
    });
    const browser = await mount(cwd, {}, undefined, undefined, session);
    await prepare(cwd, agentDir);
    const file = locationsFor("project", cwd).stateJsonPath;
    const before = await readFile(file).catch(() => undefined);

    // act
    browser.press(right, right, right, right);
    const details = await browser.choose();
    await browser.close();

    // assert
    assert.ok(details.includes("❯ Dismiss message"), details.join("\n"));
    assert.equal(details.includes("❯ Retry"), false);
    assert.deepEqual(await readFile(file).catch(() => undefined), before);
    assert.equal(session.messages.length, 1);
  });

  test("refuses browser Import before reading settings with " + title, async (t) => {
    // arrange
    const { cwd, agentDir } = await createHermeticEnvironment(t, "gated-import-");
    await prepare(cwd, agentDir);
    const ctx = importContext(cwd);
    const handler = mock<SubcommandHandler>({ exactParams: true, name: "import" });
    const runImport = makeBrowseImport(handler);

    // act
    const items = await runImport("all", ctx, runWithNothingLoaded(), () => {
      assert.fail("a refusal has no scoped facts");
    });

    // assert
    assert.deepStrictEqual(
      items.map(({ severity }) => severity),
      ["error"],
    );
    assert.match(items.map(({ text }) => text).join("\n"), expected);
    verify(handler);
    verify(ctx);
  });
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

  const browseHandler = makeBrowseHandler(handlers, createBrowserSession());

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

    const browseHandler = makeBrowseHandler(handlers, createBrowserSession());

    // act
    await browseHandler(args, ctx, runWithNothingLoaded());

    // assert
    verify(ctx);
    verify(ui);
  });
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
    const browseHandler = makeBrowseHandler(handlers, createBrowserSession());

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
  const browseHandler = makeBrowseHandler(handlers, createBrowserSession());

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
    await makeBrowseHandler(handlers, createBrowserSession())(args, ctx, runWithNothingLoaded());

    // assert
    verify(ctx);
    verify(ui);
  });
}

async function openingError(cwd: string) {
  // arrange
  const run = runWithNothingLoaded();
  const { handlers } = createMockActionHandlers();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(2);
  when(() => ctx.cwd).thenReturn(cwd);
  when(() => ctx.ui).thenReturn(ui);
  const capturedNotify = It.willCapture<string>();
  when(() => {
    ui.notify(capturedNotify, "error");
  })
    .thenReturn()
    .times(1);

  const browseHandler = makeBrowseHandler(handlers, createBrowserSession());

  // act
  await browseHandler("", ctx, run);

  // assert
  verify(ctx);
  verify(ui);
  assert.ok(capturedNotify.value);
  return capturedNotify.value;
}

for (const scope of ["project", "user"] as const) {
  test(`reports corrupt ${scope} JSON without exposing its path or contents`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "load-err");
    const { extensionRoot } = locationsFor(scope, cwd);
    await mkdir(extensionRoot, { recursive: true });
    await writeFile(path.join(extensionRoot, "state.json"), "private content");

    // act
    const message = await openingError(cwd);

    // assert
    assert.ok(message.includes(`(browse) [${scope}]`), message);
    assert.equal(
      message.split("cause: ").at(-1),
      `Invalid JSON in state.json. Move it aside, then run /claude:plugin reset --scope ${scope} --keep-data.`,
    );
  });
}

test("retains the original diagnosis of other state read errors", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "read-err");
  const { extensionRoot } = locationsFor("user", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(path.join(extensionRoot, "state.json"), "[]");

  // act
  const message = await openingError(cwd);

  // assert
  assert.match(message, /cause: .*state\.json.*schema/u);
});

for (const [scope, kind, raw] of [
  ["project", "hosted", "https://example.test/org's/catalog?token=demo"],
  ["user", "url", "ftp://example.test/org's/catalog.git?token=private"],
] as const) {
  test(`reports the ${scope} scope without showing the rejected ${kind} source`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "source");
    const { extensionRoot } = locationsFor(scope, cwd);
    const tools = { ...marketplaceRecordIn(cwd, "tools", "{}"), scope, source: { kind, raw } };
    await mkdir(extensionRoot, { recursive: true });
    await writeFile(
      path.join(extensionRoot, "state.json"),
      JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: { tools } }),
    );

    // act
    const message = await openingError(cwd);

    // assert
    assert.doesNotMatch(message, /example\.test|token=|demo|private/u);
    assert.ok(message.includes(`(browse) [${scope}]`), message);
    assert.ok(message.includes("Invalid marketplace source in state.json."), message);
  });
}

function deferred<T>() {
  let resolve!: (response: T) => void;
  const promise = new Promise<T>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

type Factory = Parameters<ExtensionCommandContext["ui"]["custom"]>[0];

const enter = "\r";
const home = "\x1b[H";
const end = "\x1b[F";
const down = "\x1b[B";
const up = "\x1b[A";
const escape = "\x1b";

async function mount(
  cwd: string,
  actions: Partial<BrowseActionHandlers> = {},
  run: NotificationRun = runWithNothingLoaded(),
  cache?: CompletionCache,
  session = createBrowserSession(),
  given = (ctx: ExtensionCommandContext) => ctx,
  consent?: { readonly states: boolean[]; readonly answer: boolean | Promise<boolean> },
) {
  const opened = deferred<Factory>();
  const closed = deferred<null>();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.ui)
    .thenReturn(ui)
    .atLeast(1);
  if (consent) {
    when(() => ui.confirm("Run?", "A command")).thenReturn(Promise.resolve(consent.answer));
  }

  when(() => ctx.cwd)
    .thenReturn(cwd)
    .atLeast(1);
  when(() => ctx.mode)
    .thenReturn("tui")
    .atLeast(1);
  when(() =>
    ui.custom(
      It.matches<Factory>((factory) => {
        opened.resolve(factory);
        return true;
      }),
      {
        overlay: true,
        overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
        onHandle: It.matches((register: (handle: { setHidden(hidden: boolean): void }) => void) => {
          if (consent) {
            register({ setHidden: (hidden) => consent.states.push(hidden) });
          }

          return true;
        }),
      },
    ),
  ).thenReturn(closed.promise);
  const handlers = { ...createMockActionHandlers().handlers, ...actions };
  const command = makeBrowseHandler(handlers, session, cache)("", given(ctx), run);
  const factory = await opened.promise;
  const theme = {
    fg: (_color: string, s: string) => s,
    bold: (s: string) => s,
    inverse: (s: string) => s,
  };
  let frame = deferred<undefined>();
  const tui = {
    terminal: { columns: 240, rows: 40 },
    requestRender() {
      frame.resolve(undefined);
    },
  };
  const view = await factory(
    tui as Parameters<Factory>[0],
    theme as unknown as Parameters<Factory>[1],
    mock<Parameters<Factory>[2]>(),
    () => {
      closed.resolve(null);
    },
  );
  view.invalidate();
  function screen() {
    return view
      .render(240)
      .slice(3, -2)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function press(...keys: string[]) {
    for (const key of keys) {
      screen();
      view.handleInput?.(key);
    }

    return screen();
  }

  /** Waits until neither an operation nor a read is left. */
  async function settle() {
    let rows = screen();
    // An action draws a frame before the read that follows it.
    while (
      rows.some((row) =>
        /^(?:Working…|Canceling…|\w+ing .+(?:…|: \d+ of \d+ done)(?: {3}Cancel \^X)?)$/u.test(row),
      )
    ) {
      frame = deferred<undefined>();
      await frame.promise;
      rows = screen();
    }

    return rows;
  }

  function choose() {
    press(enter);
    return settle();
  }

  async function close() {
    press("\x03");
    view.dispose?.();
    await command;
    verify(ctx);
    verify(ui);
  }

  /** Lets Pi take the view away, as it does for another view. */
  async function dismiss() {
    view.dispose?.();
    closed.resolve(null);
    await command;
  }

  return { screen, view, press, choose, settle, close, dismiss, command };
}

async function renderPluginRows(cwd: string, run: NotificationRun, cache?: CompletionCache) {
  const browser = await mount(cwd, {}, run, cache);
  const rows = browser.screen();
  await browser.close();
  return rows;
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
    browseControls,
    "⌕ Search plugins…",
    "❯ [ ] ⊖ events-plugin (partially-available)  @official  [project]",
    "1\u20131 of 1",
  ]);
});

test("D-PS-11: finds a plugin by its display name and tells like names apart by marketplace", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "display-names");
  for (const [marketplace, displayName] of [
    ["official", "Code Review"],
    ["extras", undefined],
  ] as const) {
    await seedMarketplace(scope.cwd, marketplace);
    const root = path.join(scope.cwd, "marketplaces", marketplace);
    await mkdir(path.join(root, "plugins", "alpha"), { recursive: true });
    await writeFile(
      path.join(root, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: marketplace,
        owner: { name: "fixtures" },
        plugins: [{ name: "alpha", displayName, source: "./plugins/alpha", version: "1.0.0" }],
      }),
      "utf8",
    );
  }

  const browser = await mount(scope.cwd);

  // act
  const all = browser.screen();
  const found = browser.press(...Array.from("review"));

  // assert
  assert.deepStrictEqual(all, [
    browseControls,
    "⌕ Search plugins…",
    "❯ [ ] ○ alpha (available)  @extras  [project]",
    "[ ] ○ Code Review (available)  @official  [project]",
    "1\u20132 of 2",
  ]);
  assert.deepStrictEqual(found, [
    browseControls,
    "❯ ⌕ review",
    "[ ] ○ Code Review (available)  @official  [project]",
    "1\u20131 of 1",
  ]);
  await browser.close();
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
    browseControls,
    "⌕ Search plugins…",
    "❯ [ ] ○ alpha (available)  @official  [project]",
    "[ ] ○ beta (available)  @official  [project]",
    "1\u20132 of 2",
  ];
  assert.deepStrictEqual(firstRows, expectedRows);
  assert.deepStrictEqual(rows, expectedRows);
});

test("PBO-06: Ctrl+R reloads once with the browser's own command, after the view is gone", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reload");
  const session = createBrowserSession();
  session.changed();
  const run = runWithNothingLoaded();
  const requests: { args: string; run: NotificationRun; view: readonly string[] }[] = [];
  let shown: () => readonly string[] = () => ["not mounted"];
  const reload: SubcommandHandler = (args, _ctx, received) => {
    requests.push({ args, run: received, view: shown() });
    return Promise.resolve();
  };

  const browser = await mount(cwd, { reload }, run, undefined, session);
  shown = () => browser.view.render(240);

  // act
  browser.press("\x12");
  const early = requests.length;
  await browser.command;

  // assert
  assert.equal(early, 0);
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.args, "");
  assert.equal(requests[0].run, run);
  assert.deepStrictEqual(requests[0].view, []);
});

test("PBO-06: a reload that fails reaches the command that opened the browser", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reload-failure");
  const session = createBrowserSession();
  session.changed();
  const reload = () => Promise.reject(new Error("no reload"));
  const browser = await mount(cwd, { reload }, undefined, undefined, session);
  const failure = assert.rejects(browser.command, /no reload/u);

  // act
  browser.press("\x12");
  await failure;

  // assert
  assert.equal(session.reloadDue, true);
});

for (const [name, input] of [
  ["Escape", "\x1b"],
  ["Ctrl+C", "\x03"],
  ["Pi", undefined],
] as const) {
  test("PBO-06: no reload runs when " + name + " closes the browser", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "no-reload");
    const session = createBrowserSession();
    session.changed();
    let reloads = 0;
    const reload = () => {
      reloads++;
      return Promise.resolve();
    };

    const browser = await mount(cwd, { reload }, undefined, undefined, session);

    // act
    if (input) {
      browser.press(input);
      await browser.command;
    } else {
      await browser.dismiss();
    }

    // assert
    assert.equal(reloads, 0);
    assert.equal(session.reloadDue, true);
  });
}

test("passes Pi's mouse events to the browser", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "pointer");
  const browser = await mount(cwd);
  const lines = browser.view.render(240);
  const y = lines.findIndex((line) => line.includes("Installed"));
  const x = String(lines[y]).indexOf("Installed");

  // act
  for (const type of ["press", "release"] as const) {
    browser.view.handleMouse?.({
      type,
      button: "left",
      x,
      y,
      screenX: x,
      screenY: y,
      width: 240,
      height: 40,
      shift: false,
      alt: false,
      ctrl: false,
    });
  }

  // assert
  assert.match(browser.screen().join("\n"), /No plugins installed/u);
  await browser.close();
});

test("manage opens the installed tab", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "manage");
  const run: NotificationRun = {
    ...runWithNothingLoaded(),
    origin: { kind: "command", commandId: "plugin manage", invocationId: "manage" },
  };

  // act
  const browser = await mount(cwd, {}, run);

  // assert
  assert.match(browser.screen().join("\n"), /No plugins installed/u);
  await browser.close();
});

test("opens an empty browser without calling any action", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "empty");
  const browser = await mount(cwd);

  // act
  const rows = browser.screen();
  const page = browser.press(enter);

  // assert
  assert.deepStrictEqual(rows, [
    "\u276f Bootstrap ^B",
    "No marketplaces. Run Bootstrap, or add one in Marketplaces.",
  ]);
  assert.deepStrictEqual(page, [
    "\u2039 Bootstrap",
    "Add the official marketplace in User scope",
    "Download the official catalog.",
    "\u276f Bootstrap",
  ]);
  await browser.close();
});

const official = { name: "claude-plugins-official", scope: "user", plugins: [] } as const;
for (const { title, block, error, leave, line, menu } of [
  {
    title: "that added the marketplace",
    block: { ...official, status: "added", severity: "info" },
    leave: [],
    line: "\u2713 Added marketplace claude-plugins-official.",
    menu: ["\u276f Dismiss message"],
  },
  {
    title: "that failed",
    block: { ...official, status: "failed", severity: "error" },
    leave: [escape],
    line: "\u2298 Bootstrap failed.",
    menu: ["\u276f Retry", "Dismiss message"],
  },
  {
    title: "that failed after it added the marketplace",
    block: { ...official, status: "added", severity: "info" },
    leave: [],
    error: new Error("broken"),
    line: "\u2298 Added marketplace claude-plugins-official. Command failed unexpectedly.",
    menu: ["\u276f Dismiss message"],
  },
] as const) {
  test("PBM-03: the message of a Bootstrap " + title, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "bootstrap");
    const calls: string[] = [];
    const browser = await mount(cwd, {
      async bootstrap(args, ctx, run) {
        await Promise.resolve();
        calls.push(args);
        notify(ctx, run, { marketplaces: [block] });
        if (error) {
          throw error;
        }
      },
    });
    browser.press(enter);

    // act
    await browser.choose();
    browser.press(...leave, right, right, right, right);
    const list = browser.screen();
    const page = await browser.choose();

    // assert
    assert.deepStrictEqual(calls, [""]);
    assert.ok(
      list.some((row) => row.replace(/^\u276f /u, "").startsWith(line)),
      list.join("\n"),
    );
    assert.deepStrictEqual(page.slice(-menu.length), menu);
    await browser.close();
  });
}

test("a failed refresh after Bootstrap keeps the outcome and warns the user", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "bootstrap-refresh");
  const config = locationsFor("project", cwd).localConfigJsonPath;
  const browser = await mount(cwd, {
    async bootstrap(_args, ctx, run) {
      await mkdir(path.dirname(config), { recursive: true });
      await writeFile(config, "{");
      notify(ctx, run, { marketplaces: [{ ...official, status: "added", severity: "info" }] });
    },
  });
  browser.press(enter);

  // act
  const result = await browser.choose();

  // assert
  assert.match(
    result.join(" "),
    /Added marketplace claude-plugins-official\. Could not refresh the browser/u,
  );
  await browser.close();
});

test("PBM-01: a second Add names its scope, and each message has its own command", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "add");
  const catalog = path.join(cwd, "marketplaces", "official", ".claude-plugin");
  await mkdir(catalog, { recursive: true });
  await writeCatalog(cwd, twoEntryCatalog("official"));
  const browser = await mount(cwd, {
    marketplaceAdd: makeAddHandler({
      completionCache: createCompletionCache(),
      gitOps: DEFAULT_GIT_OPS,
      installMissingDependencies: () => Promise.resolve({ rows: [], mcpConfigNotices: [] }),
    }),
  });
  const source = Array.from("./marketplaces/official");
  browser.press(right, right, "\x0e", ...source);

  // act
  const first = await browser.choose();
  browser.press("\x0e", ...source, down, "\x1b[D", down, down);
  const second = await browser.choose();
  const messages = browser.press(right, right);

  // assert
  const command = "/claude:plugin marketplace add ./marketplaces/official --scope ";
  assert.ok(first.includes("\u2713 Added marketplace official."), first.join("\n"));
  assert.ok(
    second.includes("\u2713 Added marketplace official in Project scope."),
    second.join("\n"),
  );
  assert.ok(second.includes("\u276f official [project]"), second.join("\n"));
  assert.deepStrictEqual(messages.slice(1, 5), [
    "\u276f \u2713 Added marketplace official in Project scope.  [project]",
    command + "project",
    "\u2713 Added marketplace official.  [user]",
    command + "user",
  ]);
  await browser.close();
});

for (const [catalog, description] of [
  [twoEntryCatalog("official"), "2 available • 1 installed -- "],
  ["{", "1 installed -- "],
  [twoEntryCatalog("claude-plugins-v2"), "1 installed -- "],
] as const) {
  test("counts the installed record independently of catalog " + catalog, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "counts");
    await seedMarketplace(cwd, "official", oneInstalledPlugin());
    await writeCatalog(cwd, catalog);
    const browser = await mount(cwd);

    // act
    const rows = browser.press(right, right);

    // assert
    assert.deepStrictEqual(rows, [
      scopeControl,
      "⌕ Search marketplaces…",
      "❯ official [project]",
      description + path.join(cwd, "marketplaces", "official"),
      "1\u20131 of 1",
    ]);
    await browser.close();
  });
}

test("A disabled plugin still keeps an undeclared marketplace in its own scope", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "retained");
  const { alpha } = oneInstalledPlugin();
  assert.ok(alpha);
  await seedMarketplace(cwd, "official", { alpha: { ...alpha, provenance: "dependency" } });
  await seedMarketplace(cwd, "spare", { top: { ...alpha, enabled: false } });
  const manifest = path.join(cwd, "marketplaces", "spare", ".claude-plugin", "marketplace.json");
  await writeFile(
    manifest,
    JSON.stringify({
      name: "spare",
      owner: { name: "fixtures" },
      plugins: [{ name: "top", source: "./plugins/top", dependencies: ["alpha@official"] }],
    }),
  );
  const browser = await mount(cwd);

  // act
  browser.press(right, right);
  const page = await browser.choose();

  // assert
  assert.ok(page.includes("‹ official [project]"), page.join("\n"));
  assert.ok(page.includes("Kept because top@spare needs alpha@official."), page.join("\n"));
  await browser.close();
});

test("PBM-01: a torn catalog leaves installed names on the marketplace page", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "broken");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  await writeCatalog(cwd, "{");
  const browser = await mount(cwd);

  // act
  const page = browser.press(right, right, enter);

  // assert
  assert.ok(page.includes("Installed:   alpha"));
  assert.ok(page.includes("⊘ Catalog cannot be read: unparseable."));
  assert.ok(page.includes("Update plugins"));
  assert.ok(page.includes("Reinstall plugins"));
  await browser.close();
});

async function seedOffer(t: TestContext, name = "alpha") {
  const { cwd } = await createHermeticScope(t, "offer");
  await seedMarketplace(cwd, "official");
  await mkdir(path.join(cwd, "marketplaces", "official", "plugins", name), { recursive: true });
  await writeCatalog(
    cwd,
    JSON.stringify({
      name: "official",
      owner: { name: "fixtures" },
      plugins: [{ name, source: "./plugins/" + name, version: "1.0.0" }],
    }),
  );
  return cwd;
}

function inspectOffer(status: "available" | "partially-available"): SubcommandHandler {
  return (args, ctx, run) => {
    assert.equal(args, "alpha@official --scope project");
    notify(ctx, run, {
      kind: "plugin-info",
      marketplaceName: "official",
      marketplaceScope: "project",
      marketplaceDetails: { autoupdate: false },
      plugin: { name: "alpha", status, componentsResolved: true, components: {} },
    });
    return Promise.resolve(undefined);
  };
}

const inspect = inspectOffer("available");

/** Answers Info of each plugin of the marketplace, and notes the plugin in `events`. */
function inspectAny(events: string[] = []): SubcommandHandler {
  return (args, ctx, run) => {
    const name = args.slice(0, args.indexOf("@"));
    events.push("read " + name);
    notify(ctx, run, {
      kind: "plugin-info",
      marketplaceName: "official",
      marketplaceScope: args.endsWith("user") ? "user" : "project",
      marketplaceDetails: { autoupdate: false },
      plugin: { name, status: "available", componentsResolved: true, components: {} },
    });
    return Promise.resolve();
  };
}

for (const remaining of [["project"], ["project", "user"]] as const) {
  test(
    "Import rechecks settings when opening a failure for " + remaining.join(" and "),
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "review-import");
      const session = createBrowserSession();
      session.add({
        lines: ["Import failed."],
        commands: ["/claude:plugin import"],
        selection: { action: "import", scope: undefined, remaining },
        scopes: ["project", "user"],
        isError: true,
        mayRetry: true,
        unfinished: undefined,
        from: undefined,
      });
      const browser = await mount(cwd, {}, undefined, undefined, session);
      await mkdir(path.join(cwd, ".claude"));
      await writeFile(
        path.join(cwd, ".claude", "settings.json"),
        JSON.stringify({
          extraKnownMarketplaces: { tools: { directory: "./tools" } },
        }),
      );

      // act
      browser.press(right, right, right, right);
      const details = await browser.choose();
      await browser.close();

      // assert
      assert.ok(details.includes("❯ Retry"), details.join("\n"));
      assert.ok(
        details.includes("Retry checks all current Claude Code settings in Project scope."),
      );
      await assert.rejects(readFile(locationsFor("project", cwd).stateJsonPath), {
        code: "ENOENT",
      });
    },
  );
}

test("Import keeps both scopes, dependencies and notices without copying private diagnostics", async (t) => {
  // arrange
  const session = createBrowserSession();
  const calls: string[] = [];
  const browser = await mount(
    await seedOffer(t),
    {
      autoapply: () => Promise.resolve(),
      import: makeBrowseImport((args, ctx, run, _view, observe) => {
        calls.push(args);
        assert.ok(observe);
        observe({
          stage: "planned",
          scope: "project",
          entries: [
            { kind: "marketplace", name: "tools" },
            { kind: "plugin", name: "app@tools" },
          ],
        });
        observe({
          stage: "planned",
          scope: "user",
          entries: [
            { kind: "marketplace", name: "tools" },
            { kind: "plugin", name: "app@tools" },
          ],
        });
        observe({
          stage: "finished",
          scope: "project",
          outcomes: [
            { kind: "marketplace", name: "tools", status: "added" },
            { kind: "plugin", name: "app@tools", status: "installed" },
          ],
          dependencies: [{ marketplace: "tools", name: "lib@tools", status: "installed" }],
          needsReload: true,
          notices: ["comments-dropped"],
        });
        observe({
          stage: "finished",
          scope: "user",
          outcomes: [
            { kind: "marketplace", name: "tools", status: "failed", reason: "add-failed" },
            { kind: "plugin", name: "app@tools", status: "skipped", reason: "marketplace-failed" },
          ],
          needsReload: false,
          diagnostics: ["malformed-plugin-ref"],
        });
        notify(ctx, run, {
          marketplaces: [
            { name: "tools", scope: "project", plugins: [], status: "added", severity: "info" },
          ],
        });
        notifyDiagnostic(ctx, run, "Details", ["https://token:secret@example.test"]);
        return Promise.resolve();
      }),
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press("\x1b[D", down, enter);
  await browser.choose();
  await browser.close();

  // assert
  assert.deepEqual(calls, [""]);
  assert.deepEqual(session.messages[0]?.lines, [
    "Import partially completed. See Messages. Reload to activate.",
    "Project: 2 discovered, 2 added, 0 skipped, 0 failed.",
    "Added marketplace tools [project]",
    "Installed plugin app@tools [project]",
    "Installed dependency lib@tools [project]",
    "User: 2 discovered, 0 added, 1 skipped, 1 failed.",
    "Failed marketplace tools [user] (add failed)",
    "Skipped plugin app@tools [user] (marketplace failed)",
    "Diagnostic [user]: malformed plugin ref",
    "MCP [project]: comments dropped",
  ]);
  assert.deepEqual(session.messages[0]?.selection, {
    action: "import",
    scope: undefined,
    remaining: ["user"],
  });
  assert.equal(session.reloadDue, true);
});

test("Import identifies the winning layer for unsaved enable declarations", async (t) => {
  // arrange
  const session = createBrowserSession();
  const browser = await mount(
    await seedOffer(t),
    {
      autoapply: () => Promise.resolve(),
      import: makeBrowseImport((_args, _ctx, _run, _view, observe) => {
        assert.ok(observe?.enableRepairs);
        const retry = observe.enableRepairs.has("project");
        observe.enableRepairs.set("project", [
          {
            plugin: "app",
            declared: "tools",
            marketplace: "tools",
            layer: "base",
            expected: "original",
          },
        ]);
        observe({ stage: "planned", scope: "project", entries: [] });
        observe({
          stage: "finished",
          scope: "project",
          outcomes: [],
          declarations: retry ? "repaired" : "failed",
          needsReload: false,
          ...(retry
            ? { repairedLayers: ["base", "local"] as const }
            : {
                enableCorrections: [
                  { name: "app@tools", layer: "base" },
                  { name: "fmt@tools", layer: "local" },
                ] as const,
              }),
        });
        return Promise.resolve();
      }),
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press("\x1b[D", down, enter, down);
  await browser.choose();
  browser.press("\x1b[D");
  await browser.choose();
  await browser.choose();
  await browser.close();

  // assert
  assert.deepStrictEqual(session.messages[0]?.lines.slice(-2), [
    "Repaired declarations in claude-plugins.json [project].",
    "Repaired declarations in claude-plugins.local.json [project].",
  ]);
  assert.deepStrictEqual(session.messages[1]?.lines.slice(-2), [
    "Check claude-plugins.json [project]. Review enabled: true for app@tools before retrying.",
    "Check claude-plugins.local.json [project]. Review enabled: true for fmt@tools before retrying.",
  ]);
});

for (const declarations of ["failed", "repaired"] as const) {
  test(
    "Import reports " + declarations + " declarations separately from skipped entries",
    async (t) => {
      // arrange
      const session = createBrowserSession();
      const browser = await mount(
        await seedOffer(t),
        {
          autoapply: () => Promise.resolve(),
          import: makeBrowseImport((_args, _ctx, _run, _view, observe) => {
            assert.ok(observe);
            const entry = { kind: "marketplace", name: "tools" } as const;
            observe({ stage: "planned", scope: "user", entries: [entry] });
            observe({
              stage: "finished",
              scope: "user",
              outcomes: [{ ...entry, status: "skipped", reason: "already-present" }],
              declarations,
              needsReload: false,
            });
            return Promise.resolve();
          }),
        },
        undefined,
        undefined,
        session,
      );

      // act
      browser.press("\x1b[D", down, enter, end);
      await browser.choose();
      await browser.close();

      // assert
      const failed = declarations === "failed";
      assert.deepStrictEqual(session.messages[0]?.lines, [
        failed ? "Import failed. See Messages." : "Imported from Claude Code into User scope.",
        "User: 1 discovered, 0 added, 1 skipped, 0 failed.",
        "Skipped marketplace tools [user] (already present)",
        failed
          ? "Failed to save declarations in claude-plugins.json [user]."
          : "Repaired declarations in claude-plugins.json [user].",
      ]);
      assert.deepStrictEqual(session.messages[0]?.selection, {
        action: "import",
        scope: "user",
        remaining: failed ? ["user"] : [],
      });
      assert.equal(session.reloadDue, false);
    },
  );
}

test("Import distinguishes replacements and enables from additions before interruption", async (t) => {
  // arrange
  const session = createBrowserSession();
  const browser = await mount(
    await seedOffer(t),
    {
      autoapply: () => Promise.resolve(),
      import: makeBrowseImport((_args, _ctx, _run, _view, observe) => {
        assert.ok(observe);
        const entries = [
          { kind: "marketplace", name: "tools" },
          { kind: "plugin", name: "app@tools" },
        ] as const;
        observe({ stage: "planned", scope: "project", entries });
        observe({ stage: "planned", scope: "user", entries });
        observe({
          stage: "interrupted",
          scope: "project",
          outcomes: [
            { ...entries[0], status: "updated" },
            { ...entries[1], status: "enabled" },
          ],
          needsReload: true,
          dependencies: [{ marketplace: "tools", name: "lib", status: "installed" }],
          diagnostics: ["post-install-warning"],
        });
        throw new Error("private option");
      }),
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press("\x1b[D", down, enter);
  await browser.choose();
  await browser.close();

  // assert
  assert.deepEqual(session.messages[0]?.lines, [
    "Import partially completed. See Messages. Reload to activate.",
    "Project: 2 discovered, 0 added, 1 updated, 1 enabled, 0 skipped, 0 failed.",
    "Updated marketplace tools [project]",
    "Enabled plugin app@tools [project]",
    "Installed dependency lib@tools [project]",
    "User: 2 discovered, not attempted.",
    "Diagnostic [project]: post install warning",
    "Import stopped unexpectedly.",
  ]);
  assert.deepEqual(session.messages[0]?.selection, {
    action: "import",
    scope: undefined,
    remaining: ["project", "user"],
  });
  assert.equal(session.reloadDue, true);
});

for (const status of ["installed", "failed"] as const) {
  test("Import reports a failed plugin with a dependency that " + status, async (t) => {
    // arrange
    const session = createBrowserSession();
    const browser = await mount(
      await seedOffer(t),
      {
        autoapply: () => Promise.resolve(),
        import: makeBrowseImport((_args, _ctx, _run, _view, observe) => {
          assert.ok(observe);
          const entry = { kind: "plugin", name: "app@tools" } as const;
          observe({ stage: "planned", scope: "user", entries: [entry] });
          observe({
            stage: "finished",
            scope: "user",
            outcomes: [{ ...entry, status: "failed" }],
            dependencies: [{ marketplace: "tools", name: "lib", status }],
            needsReload: false,
          });
          return Promise.resolve();
        }),
      },
      undefined,
      undefined,
      session,
    );

    // act
    browser.press("\x1b[D", down, enter, end);
    await browser.choose();
    await browser.close();

    // assert
    assert.equal(
      session.messages[0]?.lines[0],
      status === "installed"
        ? "Import partially completed. See Messages."
        : "Import failed. See Messages.",
    );
  });
}

test("Import reports an interruption without replaying the completed scope", async (t) => {
  // arrange
  const session = createBrowserSession();
  const browser = await mount(
    await seedOffer(t),
    {
      autoapply: () => Promise.resolve(),
      import: makeBrowseImport((_args, _ctx, _run, _view, observe) => {
        assert.ok(observe);
        observe({ stage: "planned", scope: "project", entries: [] });
        observe({ stage: "planned", scope: "user", entries: [] });
        observe({ stage: "finished", scope: "project", outcomes: [], needsReload: false });
        observe({ stage: "interrupted", scope: "user", outcomes: [], needsReload: false });
        throw new Error("private configuration");
      }),
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press("\x1b[D", down, enter);
  await browser.choose();
  await browser.close();

  // assert
  assert.deepEqual(session.messages[0]?.lines, [
    "Import failed. See Messages.",
    "Project: 0 discovered, 0 added, 0 skipped, 0 failed.",
    "User: 0 discovered, 0 added, 0 skipped, 0 failed.",
    "Import stopped unexpectedly.",
  ]);
  assert.deepEqual(session.messages[0]?.selection, {
    action: "import",
    scope: undefined,
    remaining: ["user"],
  });
  assert.equal(session.reloadDue, false);
});

test("Import reports a gate refusal without claiming a changed or retryable scope", async (t) => {
  // arrange
  const session = createBrowserSession();
  const browser = await mount(
    await seedOffer(t),
    {
      autoapply: () => Promise.resolve(),
      import: makeBrowseImport((_args, ctx, run) => {
        notifyScopeRootsRefused(ctx, run, "shared");
        return Promise.resolve();
      }),
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press("\x1b[D", down, enter, down);
  await browser.choose();
  await browser.close();

  // assert
  assert.match(
    session.messages[0]?.lines.join(" ") ?? "",
    /both scopes share one store, and nothing was changed/u,
  );
  assert.deepEqual(session.messages[0]?.selection, {
    action: "import",
    scope: "project",
    remaining: [],
  });
  assert.equal(session.reloadDue, false);
});

test("Import distinguishes a warning from a failure in the selected scope", async (t) => {
  // arrange
  const session = createBrowserSession();
  const browser = await mount(
    await seedOffer(t),
    {
      autoapply: () => Promise.resolve(),
      import: makeBrowseImport((_args, ctx, run, _view, observe) => {
        assert.ok(observe);
        observe({
          stage: "planned",
          scope: "user",
          entries: [{ kind: "plugin", name: "app@tools" }],
        });
        observe({
          stage: "finished",
          scope: "user",
          outcomes: [
            {
              kind: "plugin",
              name: "app@tools",
              status: "unavailable",
              reason: "unavailable",
              reasons: ["not in manifest"],
            },
          ],
          needsReload: false,
          diagnostics: ["post-install-warning"],
        });
        notifyDiagnostic(ctx, run, "Details", ["private option"]);
        return Promise.resolve();
      }),
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press("\x1b[D", down, enter, end);
  await browser.choose();
  await browser.close();

  // assert
  assert.deepEqual(session.messages[0]?.lines, [
    "Import finished with warnings. See Messages.",
    "User: 1 discovered, 0 added, 1 skipped, 0 failed.",
    "Unavailable plugin app@tools [user] (not in manifest)",
    "Diagnostic [user]: post install warning",
  ]);
  assert.equal(session.messages[0]?.isError, false);
  assert.equal(session.reloadDue, false);
});

test("Autoapply uses the typed command and reads all files after a write", async (t) => {
  // arrange
  const args: string[] = [];
  const handler = makeAutoapplyHandler();
  const autoapply: SubcommandHandler = (input, ...rest) => {
    args.push(input);
    return handler(input, ...rest);
  };

  const browser = await mount(
    await seedOffer(t),
    { autoapply },
    undefined,
    undefined,
    undefined,
    (ctx) => {
      when(() => ctx.isProjectTrusted())
        .thenReturn(true)
        .times(7);
      return ctx;
    },
  );

  // act
  browser.press("\x1b[D");
  const settings = await browser.settle();
  await browser.choose();
  browser.press(down, right);
  const matrix = await browser.choose();
  await browser.close();

  // assert
  assert.deepEqual(args, ["", "", "on --scope project --local", ""]);
  assert.equal(settings[1], "Effective: Off · default");
  assert.ok(matrix.includes("Project     Inherit    ❯ On"), matrix.join("\n"));
  assert.ok(matrix.includes("Effective: On · [project] Local"));
});

test("Autoapply keeps option values out of a failed read and its message", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const browser = await mount(
    cwd,
    { autoapply: makeAutoapplyHandler() },
    undefined,
    undefined,
    undefined,
    (ctx) => {
      when(() => ctx.isProjectTrusted())
        .thenReturn(true)
        .times(7);
      return ctx;
    },
  );
  browser.press("\x1b[D");
  await browser.settle();
  await browser.choose();
  await writeFile(
    locationsFor("project", cwd).localConfigJsonPath,
    JSON.stringify({ autoapply: "private-option-value" }),
  );

  // act
  const matrix = await browser.choose();
  browser.press("\x1b", "\x1b[D");
  const message = await browser.choose();
  await browser.close();

  // assert
  const diagnostic = "Autoapply failed for claude-plugins.local.json [project]: invalid manifest.";
  assert.equal(matrix.filter((line) => line.includes(diagnostic)).length, 1);
  assert.ok(message.includes(diagnostic), message.join("\n"));
  assert.doesNotMatch([...matrix, ...message].join("\n"), /private-option-value/u);
});

test("Autoapply refuses a partial read and rechecks the state before a save", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const handler = makeAutoapplyHandler();
  const args: string[] = [];
  const autoapply: SubcommandHandler = (input, ...rest) => {
    args.push(input);
    return handler(args.length === 1 ? "--scope user" : input, ...rest);
  };

  const browser = await mount(cwd, { autoapply }, undefined, undefined, undefined, (ctx) => {
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(3);
    return ctx;
  });
  browser.press("\x1b[D");
  const settings = await browser.settle();
  await browser.choose();
  await writeFile(
    path.join(locationsFor("project", cwd).extensionRoot, "state.json"),
    JSON.stringify({ schemaVersion: 3, marketplaces: {} }),
  );

  // act
  browser.press(down);
  const refused = await browser.choose();
  await browser.close();

  // assert
  assert.equal(settings[1], "Cannot read all four Autoapply settings.");
  assert.deepEqual(args, ["", ""]);
  assert.match(
    refused.join(" "),
    /project scope refused: this release does not read its state.json/u,
  );
  assert.doesNotMatch(refused.join(" "), /Inherit|Effective:/u);
});

for (const action of ["Info", "Install"]) {
  test("rechecks state generation before invoking the " + action + " handler", async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const browser = await mount(cwd, { pluginInfo: inspect });
    if (action === "Install") {
      await browser.choose();
      await browser.choose();
    }

    await writeFile(
      path.join(locationsFor("project", cwd).extensionRoot, "state.json"),
      JSON.stringify({ schemaVersion: 3, marketplaces: {} }),
    );

    // act
    const screen = await browser.choose();

    // assert
    assert.match(
      screen.join(" "),
      /project scope refused: this release does not read its state.json/u,
    );
    await browser.close();
  });
}

test("PBL-01: dispatches the options of the form in the order of the typed command", async (t) => {
  // arrange
  const calls: string[] = [];
  const install: SubcommandHandler = (args) => {
    calls.push(args);
    return Promise.resolve();
  };

  const browser = await mount(await seedOffer(t), {
    pluginInfo: inspectOffer("partially-available"),
    install,
  });
  await browser.choose();
  await browser.choose();
  browser.press(home, right, end);

  // act
  await browser.choose();

  // assert
  assert.deepStrictEqual(calls, ["alpha@official --scope project --local --partial"]);
  await browser.close();
});

test("a plugin name with a space never reaches the command picker", async (t) => {
  // arrange
  const browser = await mount(await seedOffer(t, "alpha --local"));

  // act
  const rows = browser.screen();

  // assert
  assert.deepStrictEqual(rows, [
    "Bootstrap ^B",
    "No plugins in your marketplaces. Add a marketplace, or update the ones you have.",
  ]);
  await browser.close();
});

for (const name of ["alpha@beta", "-alpha", "alpha'quoted"]) {
  test("rejects an ambiguous plugin reference " + name, async (t) => {
    // arrange
    const browser = await mount(await seedOffer(t, name));

    // act
    const screen = await browser.choose();

    // assert
    assert.match(screen.join(" "), /Invalid plugin reference/u);
    await browser.close();
  });
}

for (const local of [true, false]) {
  test(
    "dispatches one " + (local ? "local" : "base") + " install and focuses Info after refreshing",
    async (t) => {
      // arrange
      const cwd = await seedOffer(t);
      const calls: string[] = [];
      const browser = await mount(cwd, {
        pluginInfo: inspect,
        async install(args, ctx, run) {
          calls.push(args);
          await seedMarketplace(cwd, "official", oneInstalledPlugin());
          notify(ctx, run, {
            marketplaces: [
              {
                name: "official",
                scope: "project",
                plugins: [
                  {
                    name: "alpha",
                    status: "installed",
                    dependencies: [],
                    severity: "info",
                    needsReload: true,
                  },
                ],
              },
            ],
          });
        },
      });
      await browser.choose();
      const form = await browser.choose();
      assert.ok(form.includes("❯ Install"));
      if (local) {
        browser.press(home, right, end);
      }

      // act
      const screen = await browser.choose();

      // assert
      assert.deepStrictEqual(calls, ["alpha@official --scope project" + (local ? " --local" : "")]);
      assert.deepStrictEqual(screen.slice(-3), [
        "❯ Info",
        "✓ Installed alpha.",
        "Changes applied. Reload now ^R",
      ]);
      assert.ok(
        browser.press(escape, right).includes("❯ ● alpha (installed)  @official  [project]"),
      );
      await browser.close();
    },
  );
}

test("PBM-05: a named flip shows the value from the new configuration", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "flip-market");
  await seedMarketplace(cwd, "official");
  const { baseConfigJsonPath } = locationsFor("project", cwd);
  const source = path.join(cwd, "marketplaces", "official");
  const set = (autoupdate: boolean) =>
    writeFile(
      baseConfigJsonPath,
      JSON.stringify({ marketplaces: { official: { source, autoupdate } } }),
    );
  await set(false);
  const browser = await mount(cwd, {
    async marketplaceAutoupdate(args, ctx, run) {
      assert.equal(args, "official --scope project");
      await set(true);
      notify(ctx, run, {
        marketplaces: [
          { name: "official", scope: "project", status: "autoupdate enabled", plugins: [] },
        ],
      });
    },
  });
  browser.press(right, right, enter, down, down);

  // act
  const page = await browser.choose();

  // assert
  assert.deepStrictEqual(page.slice(-3), [
    "❯ Disable autoupdate",
    "Remove marketplace",
    "✓ Enabled autoupdate for official.",
  ]);
  await browser.close();
});

test("a failed refresh after enabling Base leaves the Local setting unknown", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "flip-refresh");
  await seedMarketplace(cwd, "official");
  const { baseConfigJsonPath, localConfigJsonPath } = locationsFor("project", cwd);
  const source = path.join(cwd, "marketplaces", "official");
  const base = (autoupdate: boolean) =>
    writeFile(
      baseConfigJsonPath,
      JSON.stringify({ marketplaces: { official: { source, autoupdate } } }),
    );
  await base(false);
  await writeFile(localConfigJsonPath, JSON.stringify({ marketplaces: { official: { source } } }));
  const browser = await mount(cwd, {
    async marketplaceAutoupdate(args, ctx, run) {
      assert.equal(args, "official --scope project");
      await base(true);
      await writeFile(localConfigJsonPath, "{");
      notify(ctx, run, {
        marketplaces: [
          { name: "official", scope: "project", status: "autoupdate enabled", plugins: [] },
        ],
      });
    },
  });
  browser.press(right, right, enter, down, down, enter, enter, down);

  // act
  const page = await browser.choose();

  // assert
  assert.match(
    page.join(" "),
    /Enabled autoupdate for official in Base\. Could not refresh the browser/u,
  );
  assert.doesNotMatch(page.join(" "), /Local keeps/u);
  await browser.close();
});

test("PBM-04: the page reads its new offers and the result of the same update", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "update-market");
  await seedMarketplace(cwd, "official");
  const calls: string[] = [];
  const browser = await mount(cwd, {
    async marketplaceUpdate(args, ctx, run) {
      calls.push(args);
      await writeCatalog(cwd, twoEntryCatalog("official"));
      notify(ctx, run, {
        marketplaces: [{ name: "official", scope: "project", status: "updated", plugins: [] }],
      });
    },
  });
  browser.press(right, right, enter, down);

  // act
  const page = await browser.choose();

  // assert
  assert.deepStrictEqual(calls, ["official --scope project"]);
  assert.deepStrictEqual(page.slice(-4), [
    "Browse plugins (2)",
    "❯ Update marketplace",
    "Remove marketplace",
    "✓ Updated marketplace official.",
  ]);
  await browser.close();
});

test("shows a silent inspection as a missing outcome", async (t) => {
  // arrange
  const browser = await mount(await seedOffer(t), { pluginInfo: () => Promise.resolve() });

  // act
  const rows = await browser.choose();

  // assert
  assert.deepStrictEqual(rows, ["‹ Info", "The command reported no outcome."]);
  await browser.close();
});

test("keeps diagnostics when the configuration cannot be read after an install", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const browser = await mount(cwd, {
    pluginInfo: inspect,
    async install(_args, ctx, run) {
      await writeFile(locationsFor("project", cwd).localConfigJsonPath, "{");
      notifyDiagnostic(ctx, run, "Skipped", ["hook"]);
      throw new Error("secret");
    },
  });
  await browser.choose();
  await browser.choose();

  // act
  const rows = await browser.choose();

  // assert
  assert.match(rows.join(" "), /Skipped.*Could not refresh/u);
  assert.doesNotMatch(rows.join(" "), /secret/u);
  await browser.close();
});

for (const both of [false, true]) {
  test(
    "identifies the Local declaration " + (both ? "alongside Base" : "on its own"),
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "layers");
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      const paths = locationsFor("project", cwd);
      const config = JSON.stringify({ plugins: { "alpha@official": {} } });
      await writeFile(paths.localConfigJsonPath, config);
      if (both) {
        await writeFile(paths.baseConfigJsonPath, config);
      }

      const browser = await mount(cwd, { pluginInfo: inspect });
      browser.press(right);

      // act
      const rows = await browser.choose();

      // assert
      assert.ok(
        rows.includes("Scope:        project " + (both ? "(Base, Local)" : "(Local)")),
        rows.join("\n"),
      );
      await browser.close();
    },
  );
}

for (const { base, local, shown } of [
  { base: { enabled: true }, local: { enabled: false }, shown: "Local overrides Base" },
  { base: { enabled: false }, local: { enabled: true }, shown: "Local overrides Base" },
  { base: {}, local: { enabled: false }, shown: "Local overrides Base" },
  { base: {}, local: { enabled: true }, shown: "Base, Local" },
  { base: { enabled: false }, local: { enabled: false }, shown: "Base, Local" },
  { base: { enabled: false }, local: {}, shown: "Base, Local" },
]) {
  const title = JSON.stringify(base) + " and Local " + JSON.stringify(local);
  test("TUI-S68: the Scope row says " + shown + " for Base " + title, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "override");
    await seedMarketplace(cwd, "official", oneInstalledPlugin());
    const paths = locationsFor("project", cwd);
    const config = (entry: object) => JSON.stringify({ plugins: { "alpha@official": entry } });
    await writeFile(paths.baseConfigJsonPath, config(base));
    await writeFile(paths.localConfigJsonPath, config(local));
    const browser = await mount(cwd, { pluginInfo: inspect });
    browser.press(right);

    // act
    const rows = await browser.choose();

    // assert
    assert.ok(rows.includes("Scope:        project (" + shown + ")"), rows.join("\n"));
    await browser.close();
  });
}

for (const [local, choice] of [
  [{ enabled: true }, "( ) Base  (x) Local"],
  [{ enabled: false }, "( ) Base  (x) Local"],
  [{}, "(x) Base  ( ) Local"],
] as const) {
  test(
    "selects the controlling project declaration for Local " + JSON.stringify(local),
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "toggle");
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      const project = locationsFor("project", cwd);
      const user = locationsFor("user", cwd);
      const config = (entry: object) => JSON.stringify({ plugins: { "alpha@official": entry } });
      await mkdir(user.extensionRoot, { recursive: true });
      await writeFile(user.localConfigJsonPath, config({ enabled: true }));
      await writeFile(project.baseConfigJsonPath, config({ enabled: true }));
      await writeFile(project.localConfigJsonPath, config(local));
      const browser = await mount(cwd, { pluginInfo: inspect });
      browser.press(right);
      await browser.choose();

      // act
      const rows = await browser.choose();

      // assert
      assert.deepStrictEqual(rows, [
        "‹ Disable · alpha",
        "Scope: Project (this repository)",
        "❯ Configuration: " + choice,
        "Disable",
      ]);
      await browser.close();
    },
  );
}

test("identifies a marketplace declared in both layers independently of its plugins", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "market-layers");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const paths = locationsFor("project", cwd);
  const config = JSON.stringify({ marketplaces: { official: { source: cwd } } });
  await writeFile(paths.baseConfigJsonPath, config);
  await writeFile(paths.localConfigJsonPath, config);
  const browser = await mount(cwd);

  // act
  browser.press(right, right, enter);
  const detail = browser.view.render(240).join("\n");

  // assert
  assert.ok(detail.includes("official [project] (Base, Local)"), detail);
  await browser.close();
});

for (const layer of ["neither", "base", "local", "both"] as const) {
  test("passes the confirmed removal when declarations are in " + layer, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "removal");
    await seedMarketplace(cwd, "official", oneInstalledPlugin());
    const paths = locationsFor("project", cwd);
    const config = JSON.stringify({ plugins: { "alpha@official": {} } });
    if (layer === "base" || layer === "both") {
      await writeFile(paths.baseConfigJsonPath, config);
    }

    if (layer === "local" || layer === "both") {
      await writeFile(paths.localConfigJsonPath, config);
    }

    const removals: unknown[] = [];
    const browser = await mount(cwd, {
      pluginInfo: inspect,
      uninstall: (args, _ctx, _run, _view, expectedRemoval) => {
        removals.push({ args, expectedRemoval });
        return Promise.resolve();
      },
    });
    browser.press(right);
    await browser.choose();
    browser.press(down, down, down, enter, end);
    const question = await browser.choose();

    // act
    await writeFile(paths.localConfigJsonPath, layer === "both" ? "{}" : config);
    browser.press(right);
    await browser.choose();

    // assert
    assert.ok(question.includes(layer === "both" ? "Will retain:" : "Will uninstall:"));
    assert.deepStrictEqual(removals, [
      {
        args:
          "alpha@official --scope project" +
          (layer === "local" ? " --local" : "") +
          (layer === "both" ? "" : " --prune"),
        expectedRemoval: {
          marketplace: "official",
          plugin: "alpha",
          scope: "project",
          local: layer === "local",
          declared: layer !== "neither",
          retainedBy: layer === "both" ? "local" : null,
          keepData: layer === "both",
          prune: layer !== "both",
          pruned: [],
        },
      },
    ]);
    await browser.close();
  });
}

for (const [keys, reason, notice] of [
  [[], "still installed in local layer", "⊘ alpha stays installed: uninstall it from Local too."],
  [
    [right],
    "still installed in base layer",
    "⊘ alpha stays installed: uninstall it from Base too.",
  ],
  [[], "still installed in base layer", "⊘ No change."],
  [[], "already installed in base layer", "⊘ No change."],
] as const) {
  test(
    "checks the confirmed removal against " + reason + (keys.length ? " from Local" : " from Base"),
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "retain");
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      const paths = locationsFor("project", cwd);
      const config = JSON.stringify({ plugins: { "alpha@official": {} } });
      await writeFile(paths.baseConfigJsonPath, config);
      await writeFile(paths.localConfigJsonPath, config);
      const browser = await mount(cwd, {
        pluginInfo: inspect,
        uninstall: (_args, ctx, run) => {
          notify(ctx, run, {
            marketplaces: [
              {
                name: "official",
                scope: "project",
                plugins: [
                  {
                    name: "alpha",
                    status: "skipped",
                    reasons: [reason],
                    severity: "warning",
                    needsReload: false,
                  },
                ],
              },
            ],
          });
          return Promise.resolve();
        },
      });
      browser.press(right);
      await browser.choose();
      browser.press(down, down, down, enter, ...keys, down);
      await browser.choose();
      browser.press(right);

      // act
      const rows = await browser.choose();

      // assert
      assert.ok(rows.join(" ").includes(notice), rows.join("\n"));
      assert.doesNotMatch(rows.join(" "), /Reload now|✓/u);
      await browser.close();
    },
  );
}

test("a skipped disable cannot claim a declaration was added", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "skip-disable");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const browser = await mount(cwd, {
    pluginInfo: inspect,
    disable: (_args, ctx, run) => {
      notify(ctx, run, {
        marketplaces: [
          {
            name: "official",
            scope: "project",
            plugins: [
              { name: "alpha", status: "skipped", reasons: ["already installed in base layer"] },
            ],
          },
        ],
      });
      return Promise.resolve();
    },
  });
  browser.press(right);
  await browser.choose();

  // act
  const rows = await browser.choose();

  // assert
  assert.match(rows.join(" "), /⊘ No change\./u);
  assert.doesNotMatch(rows.join(" "), /Added|Reload now/u);
  await browser.close();
});

test("a disable that fails without a reason keeps the text of its command", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "fail-disable");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const browser = await mount(cwd, {
    pluginInfo: inspect,
    disable: (_args, ctx, run) => {
      const row = {
        name: "alpha",
        status: "failed",
        reasons: [],
        cause: new Error("broken"),
        severity: "error",
        needsReload: false,
      } as const;
      notify(ctx, run, {
        marketplaces: [{ name: "official", scope: "project", plugins: [row] }],
      });
      return Promise.resolve();
    },
  });
  browser.press(right);
  await browser.choose();

  // act
  const rows = await browser.choose();

  // assert
  assert.match(rows.join(" "), /⊘ A plugin operation has failed\..*alpha \(failed\)/u);
  assert.doesNotMatch(rows.join(" "), /Disabled|Reload now/u);
  await browser.close();
});

test("PBL-06: a disable that Local overrides says so in place of the reason", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "overridden-disable");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const browser = await mount(cwd, {
    pluginInfo: inspect,
    disable: (_args, ctx, run) => {
      const row = {
        name: "alpha",
        status: "failed",
        reasons: ["enabled in local layer"],
        cause: new Error("Run the command again with --local to disable it."),
        severity: "error",
        needsReload: false,
      } as const;
      notify(ctx, run, {
        marketplaces: [{ name: "official", scope: "project", plugins: [row] }],
      });
      return Promise.resolve();
    },
  });
  browser.press(right);
  await browser.choose();

  // act
  const rows = await browser.choose();

  // assert
  assert.match(
    rows.join(" "),
    /⊘ alpha stays enabled: Local enables it\. Choose Local to disable it\.$/u,
  );
  await browser.close();
});

/** Runs the action of the page of alpha and returns the rows of the result. */
async function changeOfAlpha(
  t: TestContext,
  action: "enable" | "disable",
  rows: PluginNotificationMessage[],
) {
  const { cwd } = await createHermeticScope(t, "change");
  const { alpha } = oneInstalledPlugin();
  assert.ok(alpha);
  const plugins = { alpha: { ...alpha, enabled: action === "disable" } };
  await seedMarketplace(cwd, "official", plugins);
  const run: SubcommandHandler = (_args, ctx, notices) => {
    notify(ctx, notices, {
      marketplaces: [{ name: "official", scope: "project", plugins: rows }],
    });
    return Promise.resolve();
  };

  const browser = await mount(cwd, { pluginInfo: inspect, [action]: run });
  browser.press(right);
  await browser.choose();
  const shown = await browser.choose();
  await browser.close();
  return shown.join(" ");
}

for (const [action, reasons, expected] of [
  ["enable", ["not installed"], "⊘ Enable failed for alpha: not installed."],
  [
    "disable",
    ["not installed", "marketplace in user scope"],
    "⊘ Disable failed for alpha: not installed, marketplace in user scope.",
  ],
  ["enable", ["already enabled"], "⊘ No change."],
  ["disable", ["already disabled"], "⊘ No change."],
] as const) {
  test(
    "PBL-06: the result of a skipped " + action + " with " + reasons.join(" and "),
    async (t) => {
      // act
      const shown = await changeOfAlpha(t, action, [{ name: "alpha", status: "skipped", reasons }]);

      // assert
      assert.ok(shown.includes(expected), shown);
    },
  );
}

test("PBL-06: an enable that fails without a reason gives its first cause", async (t) => {
  // act
  const shown = await changeOfAlpha(t, "enable", [
    {
      name: "alpha",
      status: "failed",
      reasons: [],
      cause: new Error('Plugin "alpha" not found in marketplace "official".', {
        cause: new Error("More"),
      }),
      severity: "error",
      needsReload: false,
    },
  ]);

  // assert
  assert.match(
    shown,
    /⊘ Enable failed for alpha: Plugin "alpha" not found in marketplace "official"\.$/u,
  );
});

test("PBL-06: an enable that fails without a reason or a cause keeps the text of its command", async (t) => {
  // act
  const shown = await changeOfAlpha(t, "enable", [
    { name: "alpha", status: "failed", reasons: [], severity: "error", needsReload: false },
  ]);

  // assert
  assert.match(shown, /⊘ A plugin operation has failed\./u);
});

test("PBL-06: a disable that another plugin blocks names it once and offers Retry", async (t) => {
  // act
  const shown = await changeOfAlpha(t, "disable", [
    {
      name: "alpha",
      status: "failed",
      reasons: ["dependents remain"],
      cause: new Error("Disable top@official first, then alpha@official."),
      severity: "error",
      needsReload: false,
    },
  ]);

  // assert
  assert.match(
    shown,
    /⊘ alpha stays enabled\. Disable top@official first, then alpha@official\. See Messages\.$/u,
  );
});

const cameBack = (name: string) =>
  ({
    name: name + "@official",
    status: "installed",
    reasons: ["dependency enabled"],
    dependencies: [],
    severity: "info",
    needsReload: true,
  }) as const;
const enabledAlpha = { ...cameBack("alpha"), name: "alpha", reasons: [] } as const;
for (const { title, rows, text } of [
  { title: "nobody else", rows: [], text: "✓ Enabled alpha." },
  {
    title: "three dependencies",
    rows: ["a", "b", "c"].map(cameBack),
    text: "✓ Enabled alpha. Also enabled: a@official, b@official, c@official.",
  },
  {
    title: "three of five dependencies, and counts the rest",
    rows: ["a", "b", "c", "d", "e"].map(cameBack),
    text: "✓ Enabled alpha. Also enabled: a@official, b@official, c@official and 2 more.",
  },
  {
    title: "a dependency without some of its parts once, by its own note",
    rows: [
      cameBack("a"),
      {
        ...cameBack("b"),
        status: "partially-installed",
        reasons: ["dependency enabled", "lsp"],
        severity: "warning",
      } as const,
    ],
    text: "✓ Enabled alpha. Also enabled: a@official. b@official: Omitted: lsp. dependency enabled",
  },
]) {
  test("PBL-06: the result of an enable names " + title, async (t) => {
    // act
    const shown = await changeOfAlpha(t, "enable", [enabledAlpha, ...rows]);

    // assert
    assert.ok(shown.endsWith(text + " Changes applied. Reload now ^R"), shown);
  });
}

for (const { title, reasons, notes } of [
  {
    title: "names what stays out of a plugin without all its parts",
    reasons: ["unsupported hooks", "lsp"],
    notes: "Omitted: lsp, unsupported hooks. Also enabled: a@official.",
  },
] as const) {
  test("PBL-06: the result of an enable " + title, async (t) => {
    // act
    const row = { ...enabledAlpha, status: "partially-installed", reasons } as const;
    const shown = await changeOfAlpha(t, "enable", [row, cameBack("a")]);

    // assert
    assert.ok(
      shown.endsWith("✓ Enabled alpha. " + notes + " Changes applied. Reload now ^R"),
      shown,
    );
  });
}

/** Updates alpha from its page with `keys` in the form. Returns the arguments and the result. */
async function updateOfAlpha(
  t: TestContext,
  rows: PluginNotificationMessage[] | Record<string, PluginNotificationMessage[]>,
  keys: readonly string[] = [],
  pluginInfo: BrowseActionHandlers["pluginInfo"] = inspect,
) {
  const { cwd } = await createHermeticScope(t, "update");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const calls: unknown[] = [];
  const browser = await mount(cwd, {
    pluginInfo,
    update: (args, ctx, run, _view, given) => {
      calls.push([args, given]);
      const blocks = Object.entries(Array.isArray(rows) ? { official: rows } : rows);
      notify(ctx, run, {
        marketplaces: blocks.map(([name, plugins]) => ({ name, scope: "project", plugins })),
      });
      return Promise.resolve();
    },
  });
  browser.press(right);
  await browser.choose();
  browser.press(down);
  await browser.choose();
  browser.press(...keys);
  const shown = await browser.choose();
  await browser.close();
  return { calls, shown };
}

const updatedRow = {
  name: "alpha",
  status: "updated",
  from: "1.0.0",
  to: "2.0.0",
  dependencies: [],
  severity: "info",
  needsReload: true,
} as const satisfies PluginNotificationMessage;

test("PBL-07: an update runs with the options of its form, in the order of the typed command", async (t) => {
  // arrange
  const offer = { status: "partially-available", reasons: ["lsp"] } as const;
  const keys = [home, " ", end];

  // act
  const { calls } = await updateOfAlpha(t, [updatedRow], keys, infoOf({ offer }));

  // assert
  const row = { name: "alpha", componentsResolved: true, components: {}, ...offer };
  assert.deepStrictEqual(calls, [
    ["alpha@official --scope project --partial", { shownOffer: { row } }],
  ]);
});

for (const { title, message, expected } of [
  {
    title: "a marketplace that another Pi removed",
    message: { kind: "marketplace-not-added", name: "official", scope: "project" },
    expected: /⊘ Update failed for alpha: marketplace not added\./u,
  },
  {
    title: "a marketplace whose catalog nobody can read",
    message: {
      marketplaces: [
        {
          name: "official",
          scope: "project",
          status: "failed",
          reasons: ["unreadable"],
          severity: "error",
          plugins: [],
        },
      ],
    },
    expected: /⊘ Update failed for alpha: unreadable\./u,
  },
  {
    title: "another marketplace only in the words of the command",
    message: { kind: "marketplace-not-added", name: "other", scope: "project" },
    expected: /⊘ .*other \[project\] \(failed\) \{marketplace not added\}/u,
  },
] satisfies { title: string; message: NotificationMessage; expected: RegExp }[]) {
  test("PBL-07: the result of an update names the failure of " + title, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "lost marketplace");
    await seedMarketplace(cwd, "official", oneInstalledPlugin());
    const update: SubcommandHandler = (_args, ctx, notices) => {
      notify(ctx, notices, message);
      return Promise.resolve();
    };

    const browser = await mount(cwd, { pluginInfo: inspect, update });
    browser.press(right);
    await browser.choose();
    browser.press(down);
    await browser.choose();

    // act
    const shown = await browser.choose();

    // assert
    await browser.close();
    assert.match(shown.join(" ").replaceAll(/\s+/gu, " "), expected);
  });
}

/** Runs an update of several plugins, from the actions or from the page of the marketplace. */
async function updateOfSeveral(
  t: TestContext,
  update: BrowseActionHandlers["update"],
  keys: readonly string[],
) {
  const { cwd } = await createHermeticScope(t, "update several");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const calls: unknown[] = [];
  const session = createBrowserSession();
  const handlers = {
    update: (...given: Parameters<typeof update>) => {
      calls.push([given[0], Object.keys(given[4] ?? {})]);
      return update(...given);
    },
  };
  const browser = await mount(cwd, handlers, undefined, undefined, session);
  browser.press(...keys);
  await browser.choose();
  await browser.close();
  const [message] = session.messages;
  return { calls, lines: message?.lines, isError: message?.isError, reload: session.reloadDue };
}

const toEverything = [right, "\x01", enter];
const toOfficial = [right, right, enter, down, down, enter];
const sayNothing: BrowseActionHandlers["update"] = () => Promise.resolve();

for (const { title, keys, args } of [
  { title: "everything", keys: toEverything, args: "" },
  { title: "Project", keys: [...toEverything, home, right, end, up], args: "--scope project" },
  {
    title: "Local alone",
    keys: [...toEverything, up, " ", down],
    args: "--local",
  },
  {
    title: "User with every option",
    keys: [...toEverything, home, right, right, down, " ", end],
    args: "--scope user --local --partial",
  },
  {
    title: "a marketplace",
    keys: [...toOfficial, down],
    args: "@official --scope project",
  },
  {
    title: "a marketplace with every option",
    keys: [...toOfficial, " ", end],
    args: "@official --scope project --local --partial",
  },
]) {
  test("PBL-07: an update of " + title + " limits omissions to the Force action", async (t) => {
    // act
    const { calls } = await updateOfSeveral(t, sayNothing, keys);

    // assert
    assert.deepStrictEqual(calls, [
      [args, args.includes("--partial") ? ["onProgress"] : ["onProgress", "shownOffer"]],
    ]);
  });
}

const alphaTarget: UpdateTarget = { scope: "project", marketplace: "official", plugin: "alpha" };

/** A command on alpha that ends as `outcome` says and prints what `print` does. */
const updateThat =
  (
    outcome: PluginUpdateOutcome["partition"],
    print: (...given: Parameters<BrowseActionHandlers["update"]>) => void,
  ): BrowseActionHandlers["update"] =>
  (...given) => {
    const follow = given[4]?.onProgress;
    follow?.({ kind: "started", targets: [alphaTarget] });
    follow?.({ kind: "begun", target: alphaTarget });
    follow?.({ kind: "settled", target: alphaTarget, outcome });
    print(...given);
    return Promise.resolve();
  };

const movedAlpha = " Already updated: alpha@official. Reload Pi to use what changed.";
const ofAlpha = (plugins: PluginNotificationMessage[]) => ({
  marketplaces: [{ name: "official", scope: "project" as const, plugins }],
});

for (const { title, update, expected } of [
  {
    title: "comes from its rows",
    update: updateThat("updated", (_args, ctx, run) => {
      notify(ctx, run, ofAlpha([updatedRow]));
    }),
    expected: {
      lines: ["Updated 1 plugin.", "alpha@official [project]: 1.0.0 \u2192 2.0.0."],
      isError: false,
      reload: true,
    },
  },
  {
    title: "says that everything is up to date",
    update: updateThat("unchanged", (_args, ctx, run) => {
      emitUpdateNoOpCascade(ctx, run, { marketplaces: [] }, {});
    }),
    expected: { lines: ["Already up to date."], isError: false, reload: false },
  },
  {
    title: "reads the rows of a command that updated nothing",
    update: updateThat("skipped", (_args, ctx, run) => {
      const row = { name: "alpha", status: "partially-upgradable", reasons: ["lsp"] } as const;
      emitUpdateNoOpCascade(
        ctx,
        run,
        ofAlpha([{ ...row, severity: "info", needsReload: false }]),
        {},
      );
    }),
    expected: {
      lines: [
        "Nothing updated. Needs Force: alpha.",
        "alpha@official [project]: needs Force (lsp).",
      ],
      isError: false,
      reload: false,
    },
  },
  {
    title: "keeps what else the command said",
    update: updateThat("unchanged", (_args, ctx, run) => {
      emitUpdateNoOpCascade(ctx, run, { marketplaces: [] }, {});
      notifyDiagnostic(ctx, run, "Said beside it.", ["hook"]);
    }),
    expected: {
      lines: ["Already up to date.", "\u26a0 Said beside it.  hook"],
      isError: false,
      reload: false,
    },
  },
  {
    title: "names a plugin that moved when the rows leave it out",
    update: updateThat("updated", (_args, ctx, run) => {
      notify(ctx, run, { marketplaces: [] });
    }),
    expected: { lines: ["(no marketplaces)" + movedAlpha], isError: true, reload: true },
  },
  {
    title: "names the plugins that moved before an error ended the command",
    update: updateThat("updated", () => {
      throw new Error("broken");
    }),
    expected: {
      lines: ["Command failed unexpectedly." + movedAlpha],
      isError: true,
      reload: true,
    },
  },
  {
    title: "asks for no reload when an error ended the command before a plugin moved",
    update: updateThat("unchanged", () => {
      throw new Error("broken");
    }),
    expected: { lines: ["Command failed unexpectedly."], isError: true, reload: false },
  },
  {
    title: "is the text of the command and an error when nothing else can be read",
    update: sayNothing,
    expected: { lines: ["The command reported no outcome."], isError: true, reload: false },
  },
] satisfies { title: string; update: BrowseActionHandlers["update"]; expected: object }[]) {
  test("PBL-07: the result of an update of several " + title, async (t) => {
    // act
    const { calls: _calls, ...ended } = await updateOfSeveral(t, update, toEverything);

    // assert
    assert.deepStrictEqual(ended, expected);
  });
}

const ofOne = (marketplace: string, plugin: string): UpdateTarget => ({
  scope: "project",
  marketplace,
  plugin,
});

/**
 * Tries a failed command on alpha of two marketplaces and beta of the first again. `meanwhile`
 * gets the browser during the first command.
 */
async function retryRest(
  t: TestContext,
  selection: BulkChange & { readonly action: "update" | "reinstall" },
  run: BrowseActionHandlers["update"],
  meanwhile?: (
    browser: Awaited<ReturnType<typeof mount>>,
    cwd: string,
    endSession: () => void,
  ) => Promise<void> | void,
) {
  const { cwd } = await createHermeticScope(t, "retry several");
  const { alpha: record } = oneInstalledPlugin();
  assert.ok(record);
  await seedMarketplace(cwd, "official", { alpha: record, beta: record });
  await seedMarketplace(cwd, "tools", { alpha: record });
  for (const [file, ...plugins] of [
    ["claude-plugins.json", "alpha@official", "alpha@tools"],
    ["claude-plugins.local.json", "beta@official"],
  ] as const) {
    await writeFile(
      path.join(cwd, ".pi", file),
      JSON.stringify({
        schemaVersion: 1,
        plugins: Object.fromEntries(plugins.map((name) => [name, {}])),
      }),
    );
  }

  const session = createBrowserSession();
  session.add({
    lines: ["Failed."],
    isError: true,
    scopes: ["project"],
    commands: ["/claude:plugin " + selection.action],
    selection,
    from: undefined,
    mayRetry: true,
    unfinished: [ofOne("official", "alpha"), ofOne("official", "beta"), ofOne("tools", "alpha")],
  });
  const calls: unknown[] = [];
  const started = deferred<undefined>();
  const go = deferred<undefined>();
  const command: BrowseActionHandlers["update"] = async (...given) => {
    calls.push([given[0], Object.keys(given[4] ?? {})]);
    if (calls.length === 1) {
      started.resolve(undefined);
      await go.promise;
    }

    await run(...given);
  };

  let isOver = false;
  const browser = await mount(
    cwd,
    { [selection.action]: command },
    undefined,
    undefined,
    session,
    (ctx) =>
      new Proxy(ctx, {
        get(target, key) {
          assert.ok(!isOver, "Pi ended the session of this context");
          return Reflect.get(target, key) as unknown;
        },
      }),
  );
  browser.press(right, right, right, right);
  await browser.choose();
  browser.press(enter);
  if (selection.action === "reinstall" && !selection.keepData) {
    const rows = await browser.settle();
    assert.ok(rows.includes("❯ [ ] Keep data"));
    assert.deepStrictEqual(calls, []);
    browser.press(end, enter);
  }

  await started.promise;
  await meanwhile?.(browser, cwd, () => {
    isOver = true;
  });
  go.resolve(undefined);
  await (meanwhile ? browser.command : browser.settle());
  while (session.work) {
    await setImmediate();
  }

  const [message] = session.messages;
  return { browser, calls, message, reload: session.reloadDue };
}

/** One command on the plugin of its words, which prints `row`. */
const printing =
  (
    row: (plugin: string, marketplace: string) => PluginNotificationMessage | undefined,
  ): BrowseActionHandlers["update"] =>
  (args, ctx, run, _view, options) => {
    const [plugin = "", marketplace = ""] = args.split(" ", 1).join("").split("@");
    const target = ofOne(marketplace, plugin);
    options?.onProgress?.({ kind: "started", targets: [target] });
    options?.onProgress?.({ kind: "begun", target });
    const printed = row(plugin, marketplace);
    if (printed) {
      options?.onProgress?.({ kind: "settled", target, outcome: "updated" });
      const plugins = [printed];
      notify(ctx, run, { marketplaces: [{ name: marketplace, scope: "project", plugins }] });
      return Promise.resolve();
    }

    const failed = {
      name: marketplace,
      status: "failed",
      reasons: ["network error"],
      severity: "error",
      cause: new Error("No answer."),
    } satisfies PluginNotificationMessage;
    notify(ctx, run, {
      marketplaces: [{ name: marketplace, scope: "project", plugins: [failed] }],
    });
    return Promise.resolve();
  };

const updatedTo2 = (name: string) => ({ ...updatedRow, name });

const projectReset = {
  scope: "project",
  keepData: false,
  targets: [
    {
      scope: "project",
      summary: {
        writesBase: false,
        installed: [],
        plugins: [],
        marketplaces: [],
        generated: 0,
        data: 1,
        agents: 0,
        servers: 0,
        workflows: 0,
        keptWorkflows: [],
      },
    },
  ],
} as const;

async function openReset(browser: Awaited<ReturnType<typeof mount>>) {
  browser.press("\x1b[D");
  await browser.settle();
  browser.press(down, down);
  return browser.choose();
}

for (const mode of [
  "empty",
  "data",
  "kept",
  "notice",
  "drift",
  "partial",
  "rebuilt",
  "failed",
  "stale",
  "throw",
  "refused",
] as const) {
  test("Reset reports the reviewed effects of a " + mode + " run", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "reset-run");
    const session = createBrowserSession();
    const calls: string[] = [];
    const keepData = mode === "kept";
    const review = { ...projectReset, keepData };
    const pluginReset: BrowseActionHandlers["pluginReset"] = (args, ctx, run, _view, request) => {
      calls.push(args);
      assert.ok(request);
      if (request.kind === "review") {
        request.onReview(review);
        return Promise.resolve();
      }

      assert.equal(request.review, review);
      if (mode === "throw") {
        throw new Error("PRIVATE8");
      }

      if (mode === "refused") {
        notifyScopeRootsRefused(ctx, run, "shared");
        return Promise.resolve();
      }

      const partial = mode === "partial";
      const effects = new Set<"base" | "data" | "generated" | "workflow" | "agent" | "server">();
      if (partial || mode === "data") {
        effects.add("data");
      }

      if (partial) {
        effects.add("base");
        effects.add("workflow");
        effects.add("agent");
      }

      if (mode === "notice") {
        effects.add("server");
      }

      if (keepData) {
        effects.add("generated");
        notifyMcpConfigNotices(ctx, run, [
          { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
        ]);
      }

      request.onOutcome({
        stale: mode === "stale",
        scopes: [
          {
            scope: "project",
            swept: !partial,
            rebuildFinished: !partial && mode !== "drift",
            reviewNeeded: mode === "drift",
            effects,
          },
        ],
        outcomes:
          mode === "rebuilt" ? [{ kind: "mp-added", scope: "project", marketplace: "tools" }] : [],
        notices:
          keepData || mode === "notice"
            ? [{ kind: "comments-dropped", scope: "project", file: "mcp.json" }]
            : [],
      });
      if (mode === "failed" || mode === "rebuilt") {
        notify(ctx, run, {
          kind: "reconcile-applied-cascade",
          marketplaces: [
            {
              name: "tools",
              scope: "project",
              plugins: [
                {
                  name: "lint",
                  status: "failed",
                  reasons: [],
                  severity: "error",
                  needsReload: false,
                },
              ],
            },
          ],
        });
        return Promise.resolve();
      }

      if (partial) {
        notify(ctx, run, {
          kind: "reconcile-applied-cascade",
          marketplaces: [{ name: "tools", scope: "project", plugins: [updatedTo2("lint")] }],
        });
        throw new Error("PRIVATE8");
      }

      notify(ctx, run, { kind: "reconcile-pending-empty", command: "reset" });
      return Promise.resolve();
    };

    const browser = await mount(
      cwd,
      { pluginReset, autoapply: () => Promise.resolve() },
      undefined,
      undefined,
      session,
    );

    // act
    await openReset(browser);
    browser.press(...(keepData ? [end, " ", home] : []), down);
    const question = await browser.choose();
    browser.press(right);
    await browser.choose();
    await browser.close();

    // assert
    const args = "--scope project" + (keepData ? " --keep-data" : "");
    assert.deepEqual(calls, [args, args]);
    assert.ok(question.includes("‹ Reset Project?"), question.join("\n"));
    assert.equal(session.messages.length, 1);
    const message = session.messages[0];
    assert.ok(message);
    assert.doesNotMatch(JSON.stringify(message), /PRIVATE8|targets":|summary":/u);
    assert.deepEqual(message.commands, ["/claude:plugin reset " + args]);
    const lines = message.lines.join("\n");
    const expected = {
      empty: /Reset: nothing to change\./u,
      data: /Reset Project scope\. Data removed\./u,
      kept: /sweep complete\. Data kept\.\nRemoved generated files \[project\]\.\nMCP \[project\]: comments dropped/u,
      notice:
        /Reset finished with warnings\. See Messages\.[\s\S]*Removed MCP servers \[project\]\.\nMCP \[project\]: comments dropped/u,
      partial:
        /sweep incomplete\. Some data removed\. Restored claude-plugins\.json\. Rebuild incomplete\.\nRemoved workflows, agents \[project\]\.\nUpdated lint@tools/u,
      rebuilt: /^Reset partially completed\.[\s\S]*Failed lint@tools/u,
      failed: /^Reset failed\.[\s\S]*sweep complete\. Rebuild incomplete\.\n.*\nFailed lint@tools/u,
      drift:
        /sweep complete\. Rebuild incomplete\.\nReset targets changed\. Review pending changes/u,
      stale: /Reset targets changed/u,
      throw: /Reset could not start/u,
      refused: /PI_CODING_AGENT_DIR/u,
    };
    assert.match(lines, expected[mode]);
    if (keepData) {
      assert.equal(lines.split("comments dropped").length, 2);
    }

    assert.equal(message.mayRetry, mode === "partial");
    if (mode === "failed") {
      assert.match(lines, /\/claude:plugin apply --scope project/u);
    }

    assert.equal(session.reloadDue, mode === "partial");
    assert.equal(
      message.isError,
      ["partial", "rebuilt", "failed", "stale", "drift", "throw", "refused"].includes(mode),
    );
  });
}

test("a late failure leaves one finished Reset and one incomplete rebuild", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reset-interrupted");
  const session = createBrowserSession();
  const browser = await mount(
    cwd,
    {
      autoapply: () => Promise.resolve(),
      pluginReset(_args, ctx, run, _view, request) {
        assert.ok(request);
        if (request.kind === "review") {
          request.onReview({
            keepData: false,
            targets: [...projectReset.targets, { ...projectReset.targets[0], scope: "user" }],
          });
          return Promise.resolve();
        }

        notify(ctx, run, {
          kind: "reconcile-applied-cascade",
          marketplaces: [{ name: "tools", scope: "user", plugins: [updatedTo2("lint")] }],
        });
        request.onOutcome({
          stale: false,
          outcomes: [],
          notices: [],
          scopes: [
            {
              scope: "project",
              swept: true,
              effects: new Set(["generated"]),
              rebuildFinished: false,
            },
            { scope: "user", swept: true, effects: new Set(["generated"]), rebuildFinished: true },
          ],
        });
        throw new Error("PRIVATE8");
      },
    },
    undefined,
    undefined,
    session,
  );

  // act
  await openReset(browser);
  await browser.choose();
  browser.press(right);
  await browser.choose();
  await browser.close();

  // assert
  assert.equal(session.messages.length, 1);
  const [message] = session.messages;
  assert.ok(message);
  assert.equal(message.mayRetry, false);
  assert.equal(session.reloadDue, true);
  assert.match(
    message.lines.join("\n"),
    /Project: sweep complete\. Rebuild incomplete\.\nRemoved generated files \[project\]\.\n.*apply --scope project.*\nUser: sweep complete\.\nRemoved generated files \[user\]\.\nUpdated lint@tools/u,
  );
  assert.doesNotMatch(JSON.stringify(message), /PRIVATE8/u);
});

test("Reset identifies a new generation after Browse opens and rejects a shared scope before review", async (t) => {
  // arrange
  const { cwd, agentDir } = await createHermeticEnvironment(t, "reset-gate-");
  const browser = await mount(cwd, { autoapply: () => Promise.resolve() });
  const { extensionRoot, stateJsonPath } = locationsFor("user", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(stateJsonPath, JSON.stringify({ schemaVersion: 1 }));

  // act
  const menu = await openReset(browser);
  await symlink(agentDir, path.join(cwd, ".pi"));
  const refused = await browser.choose();
  await browser.close();

  // assert
  assert.ok(menu.includes("Only User needs recovery"), menu.join("\n"));
  assert.match(refused.join("\n"), /PI_CODING_AGENT_DIR/u);
});

test("a Reset preview that cannot read its target discloses no error details", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reset-review");
  const browser = await mount(cwd, {
    autoapply: () => Promise.resolve(),
    pluginReset: () => Promise.reject(new Error("PRIVATE8")),
  });

  // act
  await openReset(browser);
  const refused = await browser.choose();
  await browser.close();

  // assert
  assert.match(refused.join("\n"), /Cannot preview Reset/u);
  assert.doesNotMatch(refused.join("\n"), /PRIVATE8/u);
});

test("Reset of All omits the scope flag and reports both data sweeps", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reset-all");
  const session = createBrowserSession();
  const calls: string[] = [];
  const targets = [...projectReset.targets, { ...projectReset.targets[0], scope: "user" as const }];
  const browser = await mount(
    cwd,
    {
      autoapply: () => Promise.resolve(),
      pluginReset: (args, ctx, run, _view, request) => {
        calls.push(args);
        assert.ok(request);
        if (request.kind === "review") {
          request.onReview({ keepData: false, targets });
        } else {
          request.onOutcome({
            stale: false,
            scopes: targets.map(({ scope }) => ({
              scope,
              swept: true,
              rebuildFinished: true,
              effects: new Set(["data"]),
            })),
            outcomes: [],
            notices: [],
          });
          notify(ctx, run, { kind: "reconcile-pending-empty", command: "reset" });
        }

        return Promise.resolve();
      },
    },
    undefined,
    undefined,
    session,
  );

  // act
  await openReset(browser);
  await browser.choose();
  browser.press(right);
  await browser.choose();
  await browser.close();

  // assert
  assert.deepEqual(calls, ["", ""]);
  assert.deepEqual(session.messages[0]?.commands, ["/claude:plugin reset"]);
  assert.equal(session.messages[0]?.lines[0], "Reset Project and User scopes. Data removed.");
});

function pendingReport(reads: string[], targets: string[] = []): BrowseActionHandlers["pending"] {
  return (args, ctx, run, view, onReview) => {
    const scope = view?.scope ?? (args.endsWith("project") ? "project" : "user");
    reads.push(scope);
    onReview?.(scope, {
      targets: new Set(targets),
      affected: [
        { holder: "one@spare", dependency: "lib@tools", enabled: false },
        { holder: "two@spare", dependency: "lib@tools", enabled: true },
      ],
      layers: new Map([["app@tools", "local"]]),
      removals: new Map(),
    });
    notify(ctx, run, {
      needsApply: true,
      marketplaces: [
        { name: "new", scope, status: "will add", plugins: [] },
        {
          name: "tools",
          scope,
          plugins: [
            { name: "app", status: "will disable" },
            { name: "fmt", status: "will install", partial: true },
            { name: "lint", status: "will update", from: "1", to: "2" },
            { name: "lib", status: "skipped", reasons: ["already installed in base layer"] },
          ],
        },
      ],
      advisories: ["Check the tools marketplace."],
    });
    return Promise.resolve();
  };
}

test("Pending keeps marketplace work and passes both reviews to one Apply, even when it fails after a change", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "apply-committed");
  const reads: string[] = [];
  const calls: string[] = [];
  const session = createBrowserSession();
  const pluginApply: BrowseActionHandlers["pluginApply"] = (args, ctx, run, _view, review) => {
    calls.push(args);
    assert.deepEqual([...review!.scopes.keys()], ["project", "user"]);
    notify(ctx, run, {
      kind: "reconcile-applied-cascade",
      marketplaces: [{ name: "tools", scope: "project", plugins: [updatedTo2("lint")] }],
    });
    notifyDiagnostic(ctx, run, "Warnings", ["Skipped a hook."]);
    throw new Error("private option");
  };

  const browser = await mount(
    cwd,
    { pending: pendingReport(reads, ["private identity"]), pluginApply },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press(right, right, right);
  const plan = (await browser.settle()).join("\n");
  await browser.choose();
  await browser.close();

  // assert
  assert.match(
    plan,
    /❯ Apply all pending changes\nAdd marketplace new \[project\]\nDisable app@tools \(Local\) \[project\]/u,
  );
  assert.match(plan, /Install fmt@tools \(Partial\) \[user\]\nUpdate lint@tools 1 → 2 \[user\]/u);
  assert.match(
    plan,
    /one@spare \(disabled\) needs lib@tools \[project\]\ntwo@spare needs lib@tools \[project\]/u,
  );
  assert.match(
    plan,
    /Skipped lib@tools \(already installed in base layer\) \[user\]\nCheck the tools marketplace\./u,
  );
  assert.deepEqual(calls, [""]);
  assert.deepEqual(reads, ["project", "user", "project", "user", "project", "user"]);
  const message = session.messages[0];
  assert.equal(message?.isError, true);
  assert.deepEqual(message.selection, { action: "apply", scope: undefined, remaining: ["user"] });
  assert.equal(session.reloadDue, true);
  assert.match(
    message.lines.join(" "),
    /Updated lint@tools.*Skipped a hook\..*Command failed unexpectedly\./su,
  );
  assert.doesNotMatch(plan + JSON.stringify(message), /private/u);
});

test("A successful Apply leaves no Retry in history", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "apply-done");
  const session = createBrowserSession();
  const pluginApply: BrowseActionHandlers["pluginApply"] = (_args, ctx, run) => {
    notify(ctx, run, {
      kind: "reconcile-applied-cascade",
      marketplaces: [{ name: "tools", scope: "user", plugins: [updatedTo2("lint")] }],
    });
    return Promise.resolve();
  };

  const browser = await mount(
    cwd,
    { pending: pendingReport([]), pluginApply },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press(right, right, right);
  await browser.settle();
  await browser.choose();
  await browser.close();

  // assert
  assert.equal(session.messages[0]?.mayRetry, false);
  assert.ok(session.reloadDue);
});

test("Apply identifies the failed scope and the rollback phase without exposing the cause", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "apply-rollback");
  const session = createBrowserSession();
  const pluginApply: BrowseActionHandlers["pluginApply"] = (_args, ctx, run) => {
    notify(ctx, run, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        { name: "tools", scope: "project", plugins: [updatedTo2("lint")] },
        {
          name: "tools",
          scope: "user",
          plugins: [
            {
              name: "lint",
              status: "failed",
              severity: "error",
              needsReload: false,
              reasons: ["rollback partial"],
              cause: new Error("private-option"),
              rollbackPartial: [{ phase: "skills", cause: new Error("secret-token") }],
            },
          ],
        },
      ],
    });
    return Promise.resolve();
  };

  const browser = await mount(
    cwd,
    { pending: pendingReport([]), pluginApply },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press(right, right, right);
  await browser.settle();
  await browser.choose();
  await browser.close();

  // assert
  const [message] = session.messages;
  assert.ok(message?.isError);
  assert.deepEqual(message.selection, { action: "apply", scope: undefined, remaining: ["user"] });
  assert.match(message.lines.join("\n"), /Failed lint@tools \(rollback partial\) \[user\]/u);
  assert.match(message.lines.join("\n"), /Rollback failed for skills/u);
  assert.match(message.lines.join("\n"), /Updated lint@tools \[project\]/u);
  assert.doesNotMatch(JSON.stringify(message), /private-option|secret-token/u);
  assert.ok(session.reloadDue);
});

test("Apply names a marketplace failure even without a plugin row", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "apply-market");
  const session = createBrowserSession();
  const pluginApply: BrowseActionHandlers["pluginApply"] = (_args, ctx, run) => {
    notify(ctx, run, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        { name: "tools", scope: "project", plugins: [updatedTo2("lint")] },
        {
          name: "locked",
          scope: "user",
          plugins: [],
          status: "failed",
          severity: "error",
          reasons: ["lock held"],
        },
      ],
    });
    return Promise.resolve();
  };

  const browser = await mount(
    cwd,
    { pending: pendingReport([]), pluginApply },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press(right, right, right);
  await browser.settle();
  await browser.choose();
  await browser.close();

  // assert
  const [message] = session.messages;
  assert.ok(message?.isError);
  assert.match(message.lines[0] ?? "", /^Failed marketplace locked \[user\]/u);
  assert.ok(message.lines.includes("Failed marketplace locked (lock held) [user]"));
  assert.ok(session.reloadDue);
});

test("Pending keeps advisories without giving held or unreadable work an Apply action", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "pending-held");
  const pending: BrowseActionHandlers["pending"] = (args, ctx, run) => {
    if (args.endsWith("project")) {
      notify(ctx, run, {
        kind: "reconcile-pending-empty",
        command: "pending",
        retainedWorkflows: [{ name: "retained-item" }],
      });
    } else {
      notify(ctx, run, {
        marketplaces: [
          {
            name: "other",
            scope: "user",
            status: "failed",
            reasons: ["not found"],
            severity: "error",
            plugins: [],
          },
        ],
      });
    }

    return Promise.resolve();
  };

  const browser = await mount(cwd, { pending });

  // act
  browser.press(right, right, right);
  await browser.settle();
  const result = (await browser.choose()).join("\n");
  await browser.close();

  // assert
  assert.match(result, /retained-item/u);
  assert.match(result, /Failed marketplace other \(not found\) \[user\]/u);
  assert.doesNotMatch(result, /Apply|No pending changes/u);
});

test("Pending reads a shared folder only once and treats it as User", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "pending-shared");
  await seedMarketplace(cwd, "tools");
  const reads: string[] = [];
  const browser = await mount(cwd, { pending: pendingReport(reads) });
  const user = locationsFor("user", cwd).scopeRoot;
  await rm(user, { recursive: true, force: true });
  await mkdir(path.dirname(user), { recursive: true });
  await symlink(locationsFor("project", cwd).scopeRoot, user);

  // act
  browser.press(right, right, right);
  const result = (await browser.settle()).join("\n");
  await browser.close();

  // assert
  assert.deepEqual(reads, ["user"]);
  assert.match(result, /Add marketplace new \[user\]/u);
  assert.doesNotMatch(result, /Add marketplace new \[project\]/u);
});

test("Pending reads a corrupt layer after mounting without showing its values", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "pending-corrupt");
  await seedMarketplace(cwd, "tools");
  const browser = await mount(cwd);
  await writeFile(locationsFor("project", cwd).localConfigJsonPath, '{"private-option": ');

  // act
  browser.press(right, right, right);
  const result = (await browser.settle()).join("\n");
  await browser.close();

  // assert
  assert.match(result, /claude-plugins.local.json.*invalid manifest.*\[project\]/u);
  assert.doesNotMatch(result, /Apply|No pending changes|private-option/u);
});

for (const change of ["expanded", "unreadable", "locked"] as const) {
  test("Pending stops Apply when the plan changes at review: " + change, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "pending-review");
    const targets = ["private-current"];
    const reads: string[] = [];
    const report = pendingReport(reads, targets);
    const pending: BrowseActionHandlers["pending"] = (...given) => {
      if (change === "unreadable" && reads.length === 2) {
        reads.push("failure");
        throw new Error("private failure");
      }

      return report(...given);
    };

    const calls: string[] = [];
    const pluginApply: BrowseActionHandlers["pluginApply"] = (args, _ctx, _run, _view, review) => {
      calls.push(args);
      review?.onReviewNeeded("project");
      return Promise.resolve();
    };

    const browser = await mount(cwd, { pending, pluginApply });

    // act
    browser.press(right, right, right);
    await browser.settle();
    browser.press("\x13");
    if (change === "expanded") {
      targets.push("private-new");
    }

    const result = (await browser.choose()).join("\n");
    await browser.close();

    // assert
    assert.deepEqual(calls, change === "locked" ? ["--scope project"] : []);
    assert.match(result, /The plan changed\./u);
    assert.doesNotMatch(result, /private/u);
    assert.deepEqual(reads.slice(3), ["project", "user"]);
  });
}

const reinstalledRow = {
  name: "alpha",
  status: "reinstalled",
  from: "1.0.0",
  version: "1.0.0",
  dependencies: [],
  severity: "info",
  needsReload: true,
} as const satisfies PluginNotificationMessage;
const reinstalledAt1 = (name: string) => ({ ...reinstalledRow, name });

for (const { title, selection, row, words, given } of [
  {
    title: "an update without an option",
    selection: { action: "update" },
    row: updatedTo2,
    words: "",
    given: ["onProgress", "shownOffer"],
  },
  {
    title: "an update with Partial",
    selection: { action: "update", partial: true },
    row: updatedTo2,
    words: " --partial",
    given: ["onProgress"],
  },
  {
    title: "a reinstall that keeps the data",
    selection: { action: "reinstall", keepData: true },
    row: reinstalledAt1,
    words: " --keep-data",
    given: ["shownOffer"],
  },
] as const) {
  test("PBO-05: Retry of " + title + " gives each plugin its exact words", async (t) => {
    // act
    const { browser, calls, message, reload } = await retryRest(t, selection, printing(row));

    // assert
    await browser.close();
    assert.deepStrictEqual(calls, [
      ["alpha@official --scope project" + words, given],
      ["beta@official --scope project --local" + words, given],
      ["alpha@tools --scope project" + words, given],
    ]);
    const word = selection.action === "update" ? "Updated" : "Reinstalled";
    assert.equal(message?.lines[0], word + " 3 plugins.");
    assert.deepStrictEqual(
      message.commands,
      calls.map((call) => "/claude:plugin " + selection.action + " " + String([call].flat(2)[0])),
    );
    assert.equal(reload, true);
  });

  for (const [way, leave] of [
    ["closes its browser", "\x03"],
    ["loses its browser to Pi", undefined],
  ] as const) {
    test("PBO-02: Retry of " + title + " runs to its end when the user " + way, async (t) => {
      // act
      const { calls, message } = await retryRest(t, selection, printing(row), (browser) => {
        if (leave === undefined) {
          void browser.dismiss();
        } else {
          browser.press(leave);
        }
      });

      // assert
      assert.equal(calls.length, 3);
      assert.equal(message?.isError, false);
    });
  }
}

test("PBO-05: a marketplace that cannot be synced stops only its own plugins", async (t) => {
  // arrange
  const update = printing((name, marketplace) =>
    marketplace === "tools" ? updatedTo2(name) : undefined,
  );

  // act
  const { browser, calls, message } = await retryRest(t, { action: "update" }, update);

  // assert
  await browser.close();
  assert.deepStrictEqual(calls, [
    ["alpha@official --scope project", ["onProgress", "shownOffer"]],
    ["alpha@tools --scope project", ["onProgress", "shownOffer"]],
  ]);
  assert.deepStrictEqual(message?.lines, [
    "Updated 1 plugin. Failed: alpha. Not started: beta.",
    "alpha@official [project]: network error.",
    "No answer.",
    "beta@official [project]: not started.",
    "alpha@tools [project]: 1.0.0 \u2192 2.0.0.",
  ]);
  assert.deepStrictEqual(message.unfinished, [
    ofOne("official", "alpha"),
    ofOne("official", "beta"),
  ]);
});

test("PBO-05: a plugin that fails, and one whose command throws, stop no other one", async (t) => {
  // arrange
  const done = printing((name, marketplace) =>
    marketplace === "tools"
      ? updatedTo2(name)
      : { name, status: "failed", reasons: ["lock held"], severity: "error" },
  );
  const update: BrowseActionHandlers["update"] = (...given) =>
    given[0].startsWith("beta") ? Promise.reject(new Error("private")) : done(...given);

  // act
  const { browser, calls, message } = await retryRest(t, { action: "update" }, update);

  // assert
  await browser.close();
  assert.equal(calls.length, 3);
  assert.deepStrictEqual(message?.lines, [
    "Updated 1 plugin. Failed: alpha, beta.",
    "alpha@official [project]: lock held.",
    "beta@official [project]: Command failed unexpectedly.",
    "alpha@tools [project]: 1.0.0 \u2192 2.0.0.",
  ]);
  assert.deepStrictEqual(message.unfinished, [
    ofOne("official", "alpha"),
    ofOne("official", "beta"),
  ]);
});

for (const [action, moved] of [
  ["update", movedAlpha],
  ["reinstall", " Some plugins may be reinstalled already. Reload Pi to use them."],
] as const) {
  test(
    "PBO-06: Retry of an " + action + " asks for a reload after an error that hid a change",
    async (t) => {
      // arrange
      const broken: BrowseActionHandlers["update"] = async (...given) => {
        if (action === "update" && given[0].startsWith("alpha@official")) {
          await updateThat("updated", () => undefined)(...given);
        }

        throw new Error("broken");
      };

      // act
      const { browser, message, reload } = await retryRest(t, { action }, broken);

      // assert
      await browser.close();
      const failed = "Command failed unexpectedly.";
      assert.equal(message?.lines[1], "alpha@official [project]: " + failed + moved);
      assert.equal(
        message.lines[2],
        "beta@official [project]: " + failed + (action === "update" ? "" : moved),
      );
      assert.equal(reload, true);
    },
  );
}

for (const [title, change] of [
  [
    "both scopes share one folder",
    async (cwd: string) => {
      const user = locationsFor("user", cwd).scopeRoot;
      await rm(user, { recursive: true, force: true });
      await mkdir(path.dirname(user), { recursive: true });
      await symlink(locationsFor("project", cwd).scopeRoot, user);
    },
  ],
  [
    "Pi reloaded or began another session",
    (_cwd: string, endSession: () => void) => {
      endSession();
    },
  ],
] as const) {
  test("PBO-05: a new attempt starts no other command once " + title, async (t) => {
    // act
    const { calls, message } = await retryRest(
      t,
      { action: "update" },
      printing(updatedTo2),
      async (browser, cwd, endSession) => {
        void browser.dismiss();
        await change(cwd, endSession);
      },
    );

    // assert
    assert.equal(calls.length, 1);
    assert.equal(message?.isError, true);
    assert.deepStrictEqual(message.unfinished?.slice(-2), [
      ofOne("official", "beta"),
      ofOne("tools", "alpha"),
    ]);
  });
}

test("PBL-07: an update of a marketplace that no command can name runs nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "unnamed marketplace");
  await seedMarketplace(cwd, "two words", oneInstalledPlugin());
  const browser = await mount(cwd);

  // act
  browser.press(...toOfficial, end);
  const shown = await browser.choose();

  // assert
  await browser.close();
  assert.ok(
    shown.some((row) => row.includes("Invalid plugin reference.")),
    shown.join("\n"),
  );
});

/** Runs a reinstall of several plugins, from the actions or from the page of the marketplace. */
async function reinstallOfSeveral(
  t: TestContext,
  reinstall: BrowseActionHandlers["reinstall"],
  keys: readonly string[],
) {
  const { cwd } = await createHermeticScope(t, "reinstall several");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const calls: string[] = [];
  const session = createBrowserSession();
  const handlers = {
    reinstall: (...given: Parameters<typeof reinstall>) => {
      calls.push(given[0]);
      assert.deepStrictEqual(given[4], keys.at(-1) === end ? undefined : { shownOffer: {} });
      return reinstall(...given);
    },
  };
  const browser = await mount(cwd, handlers, undefined, undefined, session);
  browser.press(...keys);
  await browser.choose();
  await browser.close();
  const [message] = session.messages;
  return { calls, lines: message?.lines, isError: message?.isError, reload: session.reloadDue };
}

const toReinstallAll = [right, "\x01", down, enter];
const toReinstallOfficial = [right, right, enter, end, up, enter];

for (const { title, keys, args } of [
  { title: "everything", keys: [...toReinstallAll, down], args: "" },
  { title: "everything and its data", keys: [...toReinstallAll, " ", down], args: "--keep-data" },
  {
    title: "Project",
    keys: [...toReinstallAll, home, right, end, up],
    args: "--scope project",
  },
  {
    title: "Local alone",
    keys: [...toReinstallAll, up, " ", end, up],
    args: "--local",
  },
  {
    title: "User with every choice",
    keys: [...toReinstallAll, " ", up, " ", home, right, right, end, up],
    args: "--scope user --local --keep-data",
  },
  {
    title: "a marketplace",
    keys: [...toReinstallOfficial, end],
    args: "@official --scope project",
  },
  {
    title: "a marketplace with every choice",
    keys: [...toReinstallOfficial, " ", up, " ", end],
    args: "@official --scope project --local --keep-data",
  },
]) {
  test("D-RG17-17: a reinstall of " + title + " gets its exact words", async (t) => {
    // act
    const { calls } = await reinstallOfSeveral(t, () => Promise.resolve(), keys);

    // assert
    assert.deepStrictEqual(calls, [args]);
  });
}

const againRow = {
  name: "alpha",
  status: "reinstalled",
  version: "1.0.0",
  dependencies: [],
  severity: "info",
  needsReload: true,
} as const satisfies PluginNotificationMessage;

for (const { title, reinstall, expected } of [
  {
    title: "comes from its rows",
    reinstall: (_args, ctx, run) => {
      notify(ctx, run, ofAlpha([againRow]));
      notifyDiagnostic(ctx, run, "Said beside it.", ["hook"]);
      return Promise.resolve();
    },
    expected: {
      lines: [
        "Reinstalled 1 plugin.",
        "alpha@official [project]: reinstalled.",
        "\u26a0 Said beside it.  hook",
      ],
      isError: false,
      reload: true,
    },
  },
  {
    title: "says that no plugin was there, because the command had none",
    reinstall: (_args, ctx, run) => {
      notify(ctx, run, { marketplaces: [] });
      return Promise.resolve();
    },
    expected: {
      lines: ["Nothing to reinstall: no plugins are installed in either scope."],
      isError: false,
      reload: false,
    },
  },
  {
    title: "is the text of the command and an error when nothing can be read",
    reinstall: () => Promise.resolve(),
    expected: { lines: ["The command reported no outcome."], isError: true, reload: false },
  },
  {
    title: "says that plugins can be missing from an error that ended the command",
    reinstall: () => Promise.reject(new Error("broken")),
    expected: {
      lines: [
        "Command failed unexpectedly. Some plugins may be reinstalled already. " +
          "Reload Pi to use them.",
      ],
      isError: true,
      reload: true,
    },
  },
] satisfies {
  title: string;
  reinstall: BrowseActionHandlers["reinstall"];
  expected: object;
}[]) {
  test("PBL-07: the result of a reinstall of several " + title, async (t) => {
    // act
    const ended = await reinstallOfSeveral(t, reinstall, [...toReinstallAll, down]);

    // assert
    assert.partialDeepStrictEqual(ended, expected);
  });
}

test("PBL-09: Retry passes the reviewed orphan keys separately from the typed command", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "prune-retry");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const session = createBrowserSession();
  const expectedOrphans = new Set(["lib@official"]);
  session.add({
    lines: ["Prune failed."],
    isError: true,
    scopes: ["project"],
    commands: ["/claude:plugin prune --scope project"],
    selection: { action: "prune", scope: "project", expectedOrphans },
    from: undefined,
    mayRetry: true,
    unfinished: undefined,
  });
  const calls: unknown[] = [];
  const browser = await mount(
    cwd,
    {
      prune: (args, _ctx, _run, _view, keys) => {
        calls.push([args, keys]);
        return Promise.resolve();
      },
    },
    undefined,
    undefined,
    session,
  );

  // act
  browser.press(right, right, right, right);
  await browser.choose();
  await browser.choose();
  await browser.close();

  // assert
  assert.deepStrictEqual(calls, [["--scope project", expectedOrphans]]);
});

/** Runs a prune with `keys` in its form. */
async function pruneWith(
  t: TestContext,
  prune: BrowseActionHandlers["prune"],
  keys: readonly string[] = [],
) {
  const { cwd } = await createHermeticScope(t, "prune");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const calls: string[] = [];
  const session = createBrowserSession();
  const handlers = {
    prune: (...given: Parameters<typeof prune>) => {
      calls.push(given[0]);
      return prune(...given);
    },
  };
  const browser = await mount(cwd, handlers, undefined, undefined, session);
  browser.press(right, "\x01", end, enter, ...keys, end);
  await browser.choose();
  await browser.close();
  const [message] = session.messages;
  return { calls, lines: message?.lines, isError: message?.isError, reload: session.reloadDue };
}

for (const { title, keys, args } of [
  { title: "Project", keys: [], args: "--scope project" },
  { title: "User", keys: [" "], args: "--scope user" },
  { title: "Project without a change", keys: [down, " "], args: "--scope project --dry-run" },
  { title: "User without a change", keys: [" ", down, " "], args: "--scope user --dry-run" },
]) {
  test("PBL-09: a prune of " + title + " gets its exact words", async (t) => {
    // act
    const { calls } = await pruneWith(t, () => Promise.resolve(), keys);

    // assert
    assert.deepStrictEqual(calls, [args]);
  });
}

const goneRow = {
  name: "lib",
  status: "uninstalled",
  version: "1.0.0",
  reasons: ["dependency pruned"],
  severity: "info",
  needsReload: true,
} as const satisfies PluginNotificationMessage;

/** A prune that says what `print` does. */
const pruneThat =
  (
    print: (...given: Parameters<BrowseActionHandlers["prune"]>) => void,
  ): BrowseActionHandlers["prune"] =>
  (...given) => {
    print(...given);
    return Promise.resolve();
  };

for (const { title, prune, keys = [], expected } of [
  {
    title: "comes from its rows",
    prune: pruneThat((_args, ctx, run) => {
      notify(ctx, run, ofAlpha([goneRow]));
    }),
    expected: {
      lines: ["Pruned 1 unused dependency: lib@official", "lib@official [project]: removed."],
      isError: false,
      reload: true,
    },
  },
  {
    title: "keeps what the command said after its rows",
    prune: pruneThat((_args, ctx, run) => {
      notify(ctx, run, ofAlpha([goneRow]));
      notifyDiagnostic(ctx, run, "Said beside it.", ["hook"]);
    }),
    expected: {
      lines: [
        "Pruned 1 unused dependency: lib@official",
        "lib@official [project]: removed.",
        "\u26a0 Said beside it.  hook",
      ],
      isError: false,
      reload: true,
    },
  },
  {
    title: "says that nothing was unused, because the command says so",
    prune: pruneThat((_args, ctx, run) => {
      notify(ctx, run, { kind: "prune-empty", scope: "project" });
    }),
    expected: { lines: ["No unused dependencies to prune."], isError: false, reload: false },
  },
  {
    title: "is an error when a dry run removed something",
    prune: pruneThat((_args, ctx, run) => {
      notify(ctx, run, ofAlpha([goneRow]));
    }),
    keys: [down, " "],
    expected: { isError: true, reload: true },
  },
  {
    title: "is an error when the command ended with one after its rows",
    prune: pruneThat((_args, ctx, run) => {
      notify(ctx, run, ofAlpha([goneRow]));
      throw new Error("broken");
    }),
    expected: { isError: true, reload: true },
  },
  {
    title: "is the text of the command and an error when nothing can be read",
    prune: pruneThat(() => undefined),
    expected: { lines: ["The command reported no outcome."], isError: true, reload: false },
  },
] satisfies {
  title: string;
  prune: BrowseActionHandlers["prune"];
  keys?: string[];
  expected: object;
}[]) {
  test("PBL-09: the result of a prune " + title, async (t) => {
    // act
    const ended = await pruneWith(t, prune, keys);

    // assert
    assert.partialDeepStrictEqual(ended, expected);
  });
}

/** Info of alpha, whose offer read and whose read after the update end as `answers` says. */
function infoOf(answers: {
  readonly offer: Partial<PluginInfoRow> | "nothing";
  readonly record?: () => Partial<PluginInfoRow>;
}): BrowseActionHandlers["pluginInfo"] {
  return (_args, ctx, run, _view, offerOnly) => {
    const answer = offerOnly ? answers.offer : answers.record?.();
    if (answer !== "nothing") {
      const row = { name: "alpha", status: "installed", componentsResolved: true, components: {} };
      notify(ctx, run, {
        kind: "plugin-info",
        marketplaceName: "official",
        marketplaceScope: "project",
        marketplaceDetails: { autoupdate: false },
        plugin: { ...row, ...answer } as PluginInfoRow,
      });
    }

    return Promise.resolve();
  };
}

for (const [title, offer] of [
  ["whose offer reads as failed", { status: "failed", componentsResolved: false }],
  ["whose offer nobody reported", "nothing"],
] as const) {
  test("PBL-07: an update " + title + " says that its form showed nothing", async (t) => {
    // act
    const { calls } = await updateOfAlpha(t, [updatedRow], [], infoOf({ offer }));

    // assert
    assert.deepStrictEqual(calls, [["alpha@official --scope project", { shownOffer: {} }]]);
  });
}

test("PBL-07: an update that would leave out more keeps its form and asks again", async (t) => {
  // act
  const { shown } = await updateOfAlpha(t, [
    {
      name: "alpha",
      status: "skipped",
      reasons: ["unsupported hooks"],
      severity: "warning",
      needsReload: false,
    },
  ]);

  // assert
  assert.equal(shown[0], "‹ Update · alpha");
  assert.equal(shown.at(-1), "⊘ The offer changed. Check it again.");
});

for (const [title, record, version] of [
  ["the version of its record", () => ({ version: "2.0.0" }), "version 2.0.0"],
  [
    "that it is recorded when nobody can read the record",
    () => {
      throw new Error("broken");
    },
    "the offered version is",
  ],
] as const) {
  test("PBL-07: an update of a disabled plugin says " + title, async (t) => {
    // arrange
    let isUpdated = false;
    const infos = infoOf({ offer: {}, record: () => (isUpdated ? record() : {}) });
    const row = {
      name: "alpha",
      status: "skipped",
      reasons: ["already disabled"],
      severity: "info",
      get needsReload() {
        isUpdated = true;
        return false;
      },
    } as const;

    // act
    const { shown } = await updateOfAlpha(t, [row], [], infos);

    // assert
    const text = `✓ alpha is disabled: ${version} recorded, nothing installed.`;
    assert.ok(shown.join(" ").includes(text), shown.join("\n"));
    assert.doesNotMatch(shown.join(" "), /Reload now/u);
  });
}

for (const { title, rows, expected } of [
  {
    title: "the versions of its own row, and names a dependency that moved",
    rows: [{ ...updatedRow, name: "beta@official", to: "3.0.0" }, updatedRow],
    expected: [
      "✓ Updated alpha: 1.0.0 → 2.0.0. beta@official updated",
      "Changes applied. Reload now ^R",
    ],
  },
  {
    title: "what it left out, before the other reasons of its row",
    rows: [
      {
        name: "alpha",
        status: "partially-installed",
        from: "1.0.0",
        version: "2.0.0",
        reasons: ["dependency enabled", "lsp"],
        dependencies: [],
        severity: "warning",
        needsReload: true,
      },
    ],
    expected: [
      "✓ Updated alpha: 1.0.0 → 2.0.0. Omitted: lsp. dependency enabled",
      "Changes applied. Reload now ^R",
    ],
  },
  {
    title: "whose range chose an older version than the newest",
    rows: [{ ...updatedRow, cause: new Error('constrained to ^2.0.0 -- required by "a@b"') }],
    expected: [
      '✓ Updated alpha: 1.0.0 → 2.0.0. constrained to ^2.0.0 -- required by "a@b".',
      "Changes applied. Reload now ^R",
    ],
  },
  {
    title: "who holds the plugin back, by the first cause",
    rows: [
      {
        name: "alpha",
        status: "skipped",
        version: "1.0.0",
        reasons: ["dependents constrain"],
        cause: new Error('required by "a@b"', { cause: new Error("More") }),
        severity: "warning",
        needsReload: false,
      },
    ],
    expected: ['⊘ alpha stays at 1.0.0: required by "a@b".'],
  },
  {
    title: "that the marketplace offers the plugin no more",
    rows: [
      {
        name: "alpha",
        status: "skipped",
        version: "1.0.0",
        reasons: ["not in manifest"],
        severity: "warning",
        needsReload: false,
      },
    ],
    expected: ["⊘ alpha stays at 1.0.0. official does not offer it any more."],
  },
  {
    title: "that the plugin is up to date, without a reload",
    rows: [
      {
        name: "alpha",
        status: "skipped",
        reasons: ["up-to-date"],
        severity: "info",
        needsReload: false,
      },
    ],
    expected: ["✓ alpha is already up to date."],
  },
  {
    title: "why it failed, and offers no Retry",
    rows: [
      {
        name: "alpha",
        status: "failed",
        reasons: ["lock held"],
        severity: "error",
        needsReload: false,
      },
    ],
    expected: ["⊘ Update failed for alpha: lock held."],
  },
] satisfies { title: string; rows: PluginNotificationMessage[]; expected: string[] }[]) {
  test("PBL-07: an update says " + title, async (t) => {
    // act
    const { shown } = await updateOfAlpha(t, rows);

    // assert
    assert.deepStrictEqual(shown.slice(-1 - expected.length), ["Info", ...expected]);
    assert.ok(shown.includes("❯ Update now"), shown.join("\n"));
  });
}

const failedRow = {
  status: "failed",
  reasons: ["network error"],
  severity: "error",
  needsReload: false,
} as const;

for (const { title, rows, expected } of [
  {
    title: "a failed row of its marketplace",
    rows: { official: [{ ...failedRow, name: "official" }] },
    expected: "⊘ Update failed for alpha: network error.",
  },
  {
    title: "a failed row of the command, beside the success of another plugin",
    rows: {
      official: [{ ...updatedRow, name: "beta" }],
      "(update)": [{ ...failedRow, name: "(update)" }],
    },
    expected: "⊘ Update failed for alpha: network error. beta@official updated",
  },
  {
    title: "no failed row of another plugin",
    rows: { official: [{ ...failedRow, name: "beta" }] },
    expected: "⊘ A plugin operation has failed.",
  },
] satisfies {
  title: string;
  rows: Record<string, PluginNotificationMessage[]>;
  expected: string;
}[]) {
  test("PBL-07: the failure of an update comes from " + title, async (t) => {
    // act
    const { shown } = await updateOfAlpha(t, rows);

    // assert
    const line = shown.findIndex((row) => row.startsWith("⊘"));
    assert.ok(shown.slice(line).join(" ").startsWith(expected), shown.join("\n"));
  });
}

test("PBL-07: an update that lacks consent keeps its form", async (t) => {
  // act
  const { shown } = await updateOfAlpha(t, [
    {
      name: "alpha",
      status: "partially-upgradable",
      reasons: ["lsp"],
      partialHint: true,
      severity: "warning",
      needsReload: false,
    },
  ]);

  // assert
  assert.equal(shown[0], "‹ Update · alpha");
  assert.ok(shown.includes("❯ Update"), shown.join("\n"));
  assert.equal(shown.at(-1), "⊘ alpha needs Force update. Info lists what it omits.");
});

/** Reinstalls alpha from its page with `keys` in the form. Returns the arguments and the result. */
async function reinstallOfAlpha(
  t: TestContext,
  rows: PluginNotificationMessage[],
  keys: readonly string[] = [],
  pluginInfo: BrowseActionHandlers["pluginInfo"] = inspect,
) {
  const { cwd } = await createHermeticScope(t, "reinstall");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const calls: string[] = [];
  const browser = await mount(cwd, {
    pluginInfo,
    reinstall: (args, ctx, run, _view, browserOffer) => {
      assert.deepEqual(browserOffer, { shownOffer: {} });
      calls.push(args);
      notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: rows }] });
      return Promise.resolve();
    },
  });
  browser.press(right);
  await browser.choose();
  browser.press(down, down);
  await browser.choose();
  browser.press(...keys, end);
  const shown = await browser.choose();
  await browser.close();
  return { calls, shown };
}

for (const [title, keys, args] of [
  ["without Keep data", [], "alpha@official --scope project"],
  ["with Keep data", [" "], "alpha@official --scope project --keep-data"],
] as const) {
  test("D-RG17-17: a reinstall runs " + title, async (t) => {
    // act
    const { calls } = await reinstallOfAlpha(t, [reinstalledRow], keys);

    // assert
    assert.deepStrictEqual(calls, [args]);
  });
}

const stayedRow = {
  name: "alpha",
  status: "skipped",
  severity: "warning",
  needsReload: false,
} as const;
const brokenRow = {
  name: "alpha",
  status: "failed",
  severity: "error",
  needsReload: false,
} as const;
for (const { title, row, expected } of [
  {
    title: "nothing about an equal version",
    row: reinstalledRow,
    expected: "✓ Reinstalled alpha.",
  },
  {
    title: "that the data is still there",
    row: { ...reinstalledRow, reasons: ["data kept"] },
    expected: "✓ Reinstalled alpha. Data kept.",
  },
  {
    title: "both versions and what it left out, before the data",
    row: {
      ...reinstalledRow,
      version: "2.0.0",
      reasons: ["data kept", "unsupported hooks", "lsp"],
    },
    expected: "✓ Reinstalled alpha: 1.0.0 → 2.0.0. Omitted: lsp, unsupported hooks. Data kept.",
  },
  {
    title: "the other reasons of its row after the data",
    row: { ...reinstalledRow, reasons: ["dependency enabled", "data kept"] },
    expected: "✓ Reinstalled alpha. Data kept. dependency enabled",
  },
  {
    title: "that the new version is installed and its saved data may remain",
    row: {
      ...reinstalledRow,
      version: "2.0.0",
      severity: "warning",
      cause: new Error("Saved data may remain"),
    },
    expected: "✓ Reinstalled alpha: 1.0.0 → 2.0.0. Saved data may remain.",
  },
  {
    title: "whose range chose an older version than the newest",
    row: { ...reinstalledRow, cause: new Error('constrained to ^1.0.0 -- required by "a@b"') },
    expected: '✓ Reinstalled alpha. constrained to ^1.0.0 -- required by "a@b".',
  },
  {
    title: "that a disabled plugin stays as it is",
    row: { ...stayedRow, severity: "info", reasons: ["already disabled"] },
    expected: "✓ alpha is disabled: nothing reinstalled.",
  },
  {
    title: "why it failed",
    row: { ...brokenRow, reasons: ["lock held"] },
    expected: "⊘ Reinstall failed for alpha: lock held.",
  },
  {
    title: "why it failed before it came to the plugin",
    row: { ...brokenRow, name: "(reinstall)", reasons: ["unreadable"] },
    expected: "⊘ Reinstall failed for alpha: unreadable.",
  },
  {
    title: "that a person must repair what it left",
    row: { ...brokenRow, status: "manual recovery", reasons: ["rollback partial"] },
    expected: "⊘ Reinstall failed for alpha: rollback partial.",
  },
] satisfies { title: string; row: PluginNotificationMessage; expected: string }[]) {
  test("D-RG17-17: a reinstall says " + title, async (t) => {
    // act
    const { shown } = await reinstallOfAlpha(t, [row]);

    // assert
    const isDone = expected.startsWith("✓ Reinstalled");
    const rows = [expected, ...(isDone ? ["Changes applied. Reload now ^R"] : [])];
    assert.deepStrictEqual(shown.slice(-1 - rows.length), ["Info", ...rows]);
    assert.ok(shown.includes("❯ Reinstall"), shown.join("\n"));
  });
}

for (const [title, reasons, expected] of [
  [
    "another plugin holds it back",
    ["dependents constrain"],
    '⊘ alpha stays at 1.5.0: required by "a@b".',
  ],
  [
    "the marketplace offers it no more",
    ["not in manifest"],
    "⊘ alpha stays at 1.5.0. official does not offer it any more.",
  ],
] as const) {
  test("D-RG17-17: a reinstall reads the installed version when " + title, async (t) => {
    // arrange
    const infos = infoOf({ offer: {}, record: () => ({ version: "1.5.0" }) });
    const row = { ...stayedRow, reasons, cause: new Error('required by "a@b"') };

    // act
    const { shown } = await reinstallOfAlpha(t, [row], [], infos);

    // assert
    assert.equal(shown.at(-1), expected);
  });
}

test("D-RG17-17: a failed row of another command says nothing of a reinstall", async (t) => {
  // act
  const { shown } = await reinstallOfAlpha(t, [
    { ...brokenRow, name: "official", reasons: ["unreadable"] },
  ]);

  // assert
  assert.match(String(shown.at(-1)), /^⊘ A plugin operation has failed\./u);
});

for (const { title, offer, expected } of [
  {
    title: "names the version of an offer that the machine has",
    offer: { status: "available", version: "2.0.0", componentsResolved: true, components: {} },
    expected: "Update available: 1.0.0 → 2.0.0",
  },
  {
    title: "says that nobody could read the offer",
    offer: { status: "failed", version: "2.0.0", componentsResolved: false },
    expected: "Installed: 1.0.0. The offered version is not known here.",
  },
] as const) {
  test(
    "PBL-07, NFR-5: the form of an update asks only for the offer that is here and " + title,
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "offer");
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      const reads: (boolean | undefined)[] = [];
      const facts = { status: "installed", version: "1.0.0", componentsResolved: true } as const;
      const browser = await mount(cwd, {
        pluginInfo(_args, ctx, run, _view, offerOnly) {
          reads.push(offerOnly);
          notify(ctx, run, {
            kind: "plugin-info",
            marketplaceName: "official",
            marketplaceScope: "project",
            marketplaceDetails: { autoupdate: false },
            plugin: { name: "alpha", ...(offerOnly ? offer : { ...facts, components: {} }) },
          });
          return Promise.resolve();
        },
      });
      browser.press(right);
      await browser.choose();
      assert.deepStrictEqual(reads.splice(0), [undefined]);
      browser.press(down);

      // act
      const form = await browser.choose();

      // assert
      assert.deepStrictEqual(form.slice(0, 2), ["‹ Update · alpha", expected]);
      // The form reads the installed record and the local offer concurrently.
      assert.equal(reads.length, 2);
      assert.ok(reads.includes(true));
      assert.ok(reads.includes(undefined));
      await browser.close();
    },
  );
}

for (const [title, row, text] of [
  [
    "a plugin that was left out for another reason",
    { status: "skipped", reasons: ["not installed"], severity: "warning" },
    /⊘ No change\. .*alpha.*not installed/u,
  ],
  [
    "a failure without a reason",
    { status: "failed", reasons: [], cause: new Error("broken"), severity: "error" },
    /⊘ A plugin operation has failed\..*alpha \(failed\)/u,
  ],
] as const) {
  test("PBL-07: the result of an update keeps the text of the command for " + title, async (t) => {
    // act
    const { shown } = await updateOfAlpha(t, [{ name: "alpha", needsReload: false, ...row }]);

    // assert
    assert.match(shown.join(" "), text);
    assert.doesNotMatch(shown.join(" "), /Updated|Reload now/u);
  });
}

test("PBL-06: Info names the plugins of the scope that need the plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "dependents");
  const { alpha } = oneInstalledPlugin();
  assert.ok(alpha);
  await seedMarketplace(cwd, "official", { alpha, beta: alpha });
  const entry = (name: string) => ({ name, source: `./plugins/${name}`, version: "1.0.0" });
  const plugins = [entry("alpha"), { ...entry("beta"), dependencies: ["alpha"] }];
  await writeCatalog(
    cwd,
    JSON.stringify({ name: "official", owner: { name: "fixtures" }, plugins }),
  );
  const browser = await mount(cwd, { pluginInfo: inspect });
  browser.press(right);
  await browser.choose();
  browser.press(end);

  // act
  const rows = await browser.choose();

  // assert
  assert.equal(rows.at(-1), "Required by: beta@official");
  await browser.close();
});

test("keeps command ownership of a failed install after dismissal", async (t) => {
  // arrange
  const started = deferred<undefined>();
  const finish = deferred<undefined>();
  const browser = await mount(await seedOffer(t), {
    pluginInfo: inspect,
    async install() {
      started.resolve(undefined);
      await finish.promise;
      throw new Error("private detail");
    },
  });
  await browser.choose();
  await browser.choose();

  // act
  browser.press(enter);
  await started.promise;
  browser.press("\x03");
  finish.resolve(undefined);

  // assert
  await assert.doesNotReject(browser.command);
  assert.deepStrictEqual(browser.screen(), []);
});

for (const [fault, message] of [
  ["layers", "Cannot read project configuration."],
  ["declaration", "The marketplace changed. Check the offer again."],
  ["installed", "Already installed in project scope: alpha."],
  ["version", "The offer changed. Check it again."],
  ["silent", "The command reported no outcome."],
] as const) {
  test("refuses the old confirmation after a change to " + fault, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    let changed = false;
    const browser = await mount(cwd, {
      async pluginInfo(args, ctx, run) {
        if (changed && fault === "version") {
          notify(ctx, run, {
            kind: "plugin-info",
            marketplaceName: "official",
            marketplaceScope: "project",
            marketplaceDetails: { autoupdate: false },
            plugin: {
              name: "alpha",
              status: "available",
              version: "2",
              componentsResolved: true,
              components: {},
            },
          });
        } else if (!changed || fault !== "silent") {
          await inspect(args, ctx, run);
        }
      },
    });
    await browser.choose();
    await browser.choose();
    changed = true;
    if (fault === "layers" || fault === "declaration") {
      await writeFile(
        locationsFor("project", cwd).localConfigJsonPath,
        fault === "layers" ? "{" : JSON.stringify({ marketplaces: { official: { source: cwd } } }),
      );
    } else if (fault === "installed") {
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
    }

    // act
    const screen = await browser.choose();
    // assert
    assert.ok(screen.join(" ").includes(message), screen.join("\n"));
    await browser.close();
  });
}

for (const [change, message] of [
  ["the installation", "Already installed in project scope: alpha."],
  ["another source", "The marketplace changed. Check the offer again."],
] as const) {
  test("refuses an old offer after a refresh that failed and " + change, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const config = locationsFor("project", cwd).localConfigJsonPath;
    let installs = 0;
    const browser = await mount(cwd, {
      pluginInfo: inspect,
      async install(_args, ctx, run) {
        installs++;
        await writeFile(config, "{");
        notifyDiagnostic(ctx, run, "Skipped", ["hook"]);
      },
    });
    await browser.choose();
    await browser.choose();
    const kept = await browser.choose();
    if (change === "the installation") {
      await rm(config);
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
    } else {
      await writeFile(config, JSON.stringify({ marketplaces: { official: { source: cwd } } }));
    }

    // act
    const refusal = await browser.choose();

    // assert
    assert.ok(kept.includes("❯ Install"), kept.join("\n"));
    assert.match(kept.join(" "), /Could not refresh the browser/u);
    assert.ok(refusal.join(" ").includes(message), refusal.join("\n"));
    assert.equal(installs, 1);
    await browser.close();
  });
}

test("checks the User catalog again for a Project installation without a Project marketplace", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  const record = marketplaceRecordIn(cwd, "official", twoEntryCatalog("official"));
  await mkdir(user.extensionRoot, { recursive: true });
  await mergeMarketplaceIntoState(user.extensionRoot, "official", { ...record, scope: "user" });
  await rm(path.join(project.extensionRoot, "state.json"));
  const reads: string[] = [];
  const browser = await mount(cwd, {
    pluginInfo(args, ctx, run) {
      reads.push(args);
      notify(ctx, run, {
        kind: "plugin-info",
        marketplaceName: "official",
        marketplaceScope: "user",
        marketplaceDetails: { autoupdate: false },
        plugin: { name: "alpha", status: "available", componentsResolved: true, components: {} },
      });
      return Promise.resolve();
    },
  });
  await browser.choose();
  await browser.choose();
  // act
  browser.press(home);
  const screen = await browser.choose();
  // assert
  assert.ok(
    screen.some((row) => row.startsWith("❯ Scope: (x) Project")),
    screen.join("\n"),
  );
  assert.deepStrictEqual(reads, Array<string>(3).fill("alpha@official --scope user"));
  await browser.close();
});

async function confirmWith(t: TestContext, install: SubcommandHandler) {
  const browser = await mount(await seedOffer(t), { pluginInfo: inspect, install });
  await browser.choose();
  await browser.choose();
  const rows = await browser.choose();
  await browser.close();
  return rows.join(" ");
}

test("PBL-03: an install after its marketplace is gone names the plugin and the reason", async (t) => {
  // arrange
  let isGone = false;
  const pluginInfo: SubcommandHandler = async (args, ctx, run) => {
    if (isGone) {
      notify(ctx, run, { kind: "marketplace-not-added", name: "official", scope: "project" });
    } else {
      await inspect(args, ctx, run);
    }
  };

  const browser = await mount(await seedOffer(t), { pluginInfo });
  await browser.choose();
  await browser.choose();
  isGone = true;

  // act
  const rows = await browser.choose();

  // assert
  await browser.close();
  assert.equal(rows.at(-1), "⊘ Install failed for alpha: marketplace not added. See Messages.");
});

for (const { title, reasons, expected } of [
  {
    title: "whose catalog lost the plugin gives the reason",
    reasons: ["not in manifest"],
    expected: "⊘ Install failed for alpha: not in manifest. See Messages.",
  },
  {
    title: "that cannot read its offer gives each reason",
    reasons: ["unparseable", "source missing"],
    expected: "⊘ Install failed for alpha: unparseable, source missing. See Messages.",
  },
  {
    title: "that cannot read its offer, without a reason, keeps the text of the read",
    reasons: [],
    expected:
      "⊘ A plugin operation has failed.  ● official [project] <no autoupdate>   ⊘ alpha (failed)     components: not resolved See Messages.",
  },
] as const) {
  test("PBL-03: an install " + title, async (t) => {
    // arrange
    let isLost = false;
    const pluginInfo: SubcommandHandler = async (args, ctx, run) => {
      const lost = infoOf({ offer: { status: "failed", componentsResolved: false, reasons } });
      await (isLost ? lost : inspect)(args, ctx, run, undefined, true);
    };

    const browser = await mount(await seedOffer(t), { pluginInfo });
    await browser.choose();
    await browser.choose();
    isLost = true;

    // act
    const rows = await browser.choose();

    // assert
    await browser.close();
    assert.equal(rows.at(-1), expected);
  });
}

for (const [reason, message] of [
  ["already installed in base layer", "Added the Local declaration"],
  ["already installed in local layer", "Added the Base declaration"],
  ["already installed", "No change."],
] as const) {
  test("identifies a skipped install when " + reason, async (t) => {
    // arrange
    const install: SubcommandHandler = (_args, ctx, run) => {
      notify(ctx, run, {
        marketplaces: [
          {
            name: "official",
            scope: "project",
            plugins: [{ name: "alpha", status: "skipped", reasons: [reason] }],
          },
        ],
      });
      return Promise.resolve();
    };

    // act
    const lines = await confirmWith(t, install);
    // assert
    assert.ok(lines.includes(message), lines);
    assert.doesNotMatch(lines, /Installed alpha|Reload now/u);
  });
}

for (const [row, message] of [
  [
    {
      name: "alpha",
      status: "failed",
      severity: "error",
      needsReload: false,
      reasons: ["invalid manifest"],
      cause: new Error("invalid manifest"),
    },
    "Install failed for alpha",
  ],
  [
    {
      name: "alpha",
      status: "failed",
      severity: "error",
      needsReload: false,
      reasons: [],
      cause: new Error("EISDIR"),
    },
    "Install failed for alpha [project]. ",
  ],
  [
    {
      name: "alpha",
      status: "failed",
      severity: "error",
      needsReload: false,
      reasons: ["already installed"],
    },
    "Install failed for alpha: already installed.",
  ],
  [{ name: "alpha", status: "available" }, "available"],
] satisfies [PluginNotificationMessage, string][]) {
  test("never claims an install for a " + row.status + " row", async (t) => {
    // arrange
    const install: SubcommandHandler = (_args, ctx, run) => {
      notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
      return Promise.resolve();
    };

    // act
    const lines = await confirmWith(t, install);
    // assert
    assert.ok(lines.includes(message), lines);
    assert.doesNotMatch(lines, /✓ Installed|Reload now/u);
  });
}

for (const { row, others, lines, isError, reload, mayRetry = false, warns = false } of [
  {
    row: {
      name: "alpha",
      status: "partially-installed",
      reasons: ["lsp"],
      severity: "warning",
      needsReload: true,
      dependencies: [],
    },
    others: [],
    lines: ["Installed alpha. Omitted: lsp. ⚠ Warning hook"],
    isError: false,
    reload: true,
  },
  {
    row: {
      name: "alpha",
      status: "partially-installed",
      reasons: ["requires pi-subagents", "unsupported mcp", "unsupported hooks"],
      severity: "warning",
      needsReload: true,
      dependencies: [],
    },
    others: [],
    lines: [
      "Installed alpha. Omitted: unsupported hooks, unsupported mcp. Running agents requires pi-subagents. Install pi-subagents to use them. ⚠ Warning hook",
    ],
    warns: true,
    isError: false,
    reload: true,
  },
  {
    row: {
      name: "alpha",
      status: "installed",
      severity: "info",
      needsReload: true,
      dependencies: [],
    },
    others: [
      {
        name: "beta",
        status: "partially-installed",
        reasons: ["unsupported hooks", "lsp", "requires pi-subagents"],
        severity: "warning",
        needsReload: true,
        dependencies: [],
      },
    ],
    lines: [
      "Installed alpha. beta@official: Omitted: lsp, unsupported hooks. Running agents requires pi-subagents. Install pi-subagents to use them. ⚠ Warning hook",
    ],
    warns: true,
    isError: false,
    reload: true,
  },
  {
    row: {
      name: "alpha",
      status: "failed",
      reasons: ["dependency failed"],
      severity: "error",
      needsReload: false,
    },
    others: [
      {
        name: "beta",
        status: "failed",
        reasons: [],
        cause: new Error("beta lacks a part", { cause: new Error("lsp") }),
        severity: "error",
        needsReload: false,
      },
      {
        name: "gamma",
        status: "failed",
        reasons: [],
        severity: "error",
        needsReload: false,
      },
    ],
    lines: [
      "Install failed for alpha: dependency failed. ⚠ Warning hook",
      "beta@official: beta lacks a part",
      "lsp",
      "gamma@official: failed.",
    ],
    isError: true,
    mayRetry: true,
    reload: false,
  },
  {
    row: {
      name: "alpha",
      status: "unavailable",
      reasons: ["malformed mcp", "lsp"],
      severity: "error",
    },
    others: [
      {
        name: "beta",
        status: "failed",
        reasons: [],
        cause: new Error("broken"),
        severity: "error",
        needsReload: false,
      },
    ],
    lines: [
      "This plugin is unavailable and cannot be installed. beta@official failed ⚠ Warning hook",
      "malformed mcp",
      "lsp",
    ],
    isError: true,
    reload: false,
  },
] as const) {
  test("PBL-01: an install that ends as " + row.status + " says " + lines[0], async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const session = createBrowserSession();
    const install: SubcommandHandler = (_args, ctx, run) => {
      notify(ctx, run, {
        marketplaces: [{ name: "official", scope: "project", plugins: [row, ...others] }],
      });
      notifyDiagnostic(ctx, run, "Warning", ["hook"]);
      return Promise.resolve();
    };

    const browser = await mount(
      cwd,
      { pluginInfo: inspect, install },
      undefined,
      undefined,
      session,
    );
    await browser.choose();
    await browser.choose();

    // act
    await browser.choose();

    // assert
    assert.deepStrictEqual(
      session.messages.map((message) => ({
        lines: message.lines,
        isError: message.isError,
        mayRetry: message.mayRetry,
      })),
      [{ lines, isError, mayRetry }],
    );
    assert.equal(session.reloadDue, reload);
    assert.equal(
      browser.view.render(60).join("\n").includes("✓ ⚠ Content left out. See Messages."),
      warns,
    );
    await browser.close();
  });
}

test("PBL-03: an install that needs Partial says so and claims no install", async (t) => {
  // arrange
  const install: SubcommandHandler = (_args, ctx, run) => {
    const row = {
      name: "alpha",
      status: "partially-available",
      reasons: ["lsp"],
      severity: "error",
      partialHint: true,
    } as const;
    notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
    return Promise.resolve();
  };

  // act
  const lines = await confirmWith(t, install);

  // assert
  assert.match(lines, /⊘ alpha needs Force install\./u);
  assert.doesNotMatch(lines, /✓ Installed|Reload now/u);
});

for (const [name, scope, reason, committed] of [
  ["alpha", "project", "installs disabled", true],
  ["other", "project", "installs disabled", false],
  ["alpha", "user", "installs disabled", false],
  ["alpha", "project", "not in manifest", false],
] as const) {
  test(`checks a disabled install of ${name} in ${scope} with reason ${reason}`, async (t) => {
    // arrange
    const install: SubcommandHandler = (_args, ctx, run) => {
      notify(ctx, run, {
        marketplaces: [
          {
            name: "official",
            scope,
            plugins: [
              {
                name,
                status: "disabled",
                reasons: [reason],
                enableHint: true,
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
      });
      return Promise.resolve();
    };

    // act
    const lines = await confirmWith(t, install);

    // assert
    if (committed) {
      assert.match(
        lines,
        /✓ Installed alpha\. This plugin installs disabled\. Choose Enable plugin to use its components\./u,
      );
    } else {
      assert.doesNotMatch(lines, /✓ Installed/u);
    }

    assert.doesNotMatch(lines, /Changes applied\. Reload now \^R/u);
  });
}

test("keeps the reload request and member order when the target installs disabled", async (t) => {
  // arrange
  const install: SubcommandHandler = (_args, ctx, run) => {
    notify(ctx, run, {
      marketplaces: [
        {
          name: "official",
          scope: "project",
          plugins: [
            {
              name: "lib",
              status: "installed",
              severity: "info",
              needsReload: true,
              dependencies: [],
            },
            {
              name: "alpha",
              status: "disabled",
              reasons: ["installs disabled"],
              severity: "info",
              needsReload: false,
            },
          ],
        },
      ],
      advisories: ["Check the catalog."],
    });
    notifyDiagnostic(ctx, run, "Warning", ["Skipped packages"]);
    return Promise.resolve();
  };

  // act
  const lines = await confirmWith(t, install);

  // assert
  assert.match(
    lines,
    /✓ Installed alpha\. lib@official installed This plugin installs disabled\. Check the catalog\. ⚠ Warning.*Skipped packages.*Changes applied\. Reload now \^R/u,
  );
});

test("keeps companion requirements and diagnostics in capture order", async (t) => {
  // arrange
  const install: SubcommandHandler = (_args, ctx, run) => {
    notifyDiagnostic(ctx, run, "Before", ["Inspect the offer"]);
    notify(ctx, run, {
      marketplaces: [
        {
          name: "official",
          scope: "project",
          plugins: [
            {
              name: "alpha",
              status: "installed",
              severity: "warning",
              needsReload: true,
              dependencies: ["agents"],
            },
            { name: "lib", status: "skipped", reasons: ["already installed"] },
          ],
        },
      ],
      advisories: ["First advisory", "Second advisory"],
    });
    notifyDiagnostic(ctx, run, "After", ["Inspect the files"]);
    return Promise.resolve();
  };

  // act
  const lines = await confirmWith(t, install);

  // assert
  assert.match(
    lines,
    /✓ Installed alpha\. ⚠ Before.*Inspect the offer.*requires pi-subagents.*Install pi-subagents.*Skipped lib@official.*First advisory Second advisory ⚠ After.*Inspect the files/u,
  );
  assert.equal(lines.split("✓ Installed").length, 2);
});

const uninstalled = { status: "uninstalled", severity: "info", needsReload: true } as const;

for (const { title, reasons, holders, others = [], notes } of [
  {
    title: "names nobody when it was alone",
    reasons: [],
    notes: "",
  },
  {
    title: "that kept the data says so",
    reasons: ["data kept"],
    notes: " Data kept.",
  },
  {
    title: "names who still needs the plugin, and no nested error",
    reasons: ["dependents unsatisfied"],
    holders: "required by lib@official, top@official",
    notes: " Still needed by lib@official, top@official.",
  },
  {
    title: "counts the dependents that it cannot name",
    reasons: ["dependents unsatisfied"],
    holders: "2 dependents",
    notes: " 2 dependents.",
  },
  {
    title: "names what Prune took, in the order of the names",
    reasons: ["dependents unsatisfied", "data kept"],
    holders: "required by top@official",
    others: [
      { name: "old", reasons: ["dependency pruned", "data kept"] },
      { name: "core", reasons: ["dependency pruned"] },
    ],
    notes: " Pruned: core@official, old@official. Still needed by top@official. Data kept.",
  },
  {
    title: "counts what Prune took after three names",
    reasons: [],
    others: ["a", "b", "c", "d", "e"].map((name) => ({
      name,
      reasons: ["dependency pruned"] as const,
    })),
    notes: " Pruned: a@official, b@official, c@official and 2 more.",
  },
  {
    title: "keeps the note of a dependency that ended in another way",
    reasons: [],
    others: [{ name: "lib", reasons: ["dependency pruned", "workflow kept"] }],
    notes: " lib@official uninstalled (dependency pruned, workflow kept)",
  },
] as const satisfies readonly {
  title: string;
  reasons: readonly Reason[];
  holders?: string;
  others?: readonly { name: string; reasons: readonly Reason[] }[];
  notes: string;
}[]) {
  test("PBL-08: a removal " + title, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "removed");
    await seedMarketplace(cwd, "official", oneInstalledPlugin());
    const cause = holders && new Error(holders, { cause: new Error("/private/token") });
    const uninstall: SubcommandHandler = (_args, ctx, run) => {
      const plugins = [
        { ...uninstalled, name: "alpha", reasons, ...(cause && { cause }) },
        ...others.map((other) => ({ ...uninstalled, ...other })),
      ];
      notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins }] });
      return Promise.resolve();
    };

    const browser = await mount(cwd, { pluginInfo: inspect, uninstall });
    browser.press(right);
    await browser.choose();
    browser.press(down, down, down, enter, end);
    await browser.choose();
    browser.press(right);

    // act
    const rows = await browser.choose();

    // assert
    const [notice = ""] = rows.filter((row) => row.startsWith("✓"));
    assert.ok(notice.startsWith("✓ Uninstalled alpha." + notes), notice);
    assert.doesNotMatch(rows.join(" "), /private|token|causeChain|Error:/u);
    await browser.close();
  });
}

test("keeps skipped dependencies, changed dependencies and diagnostics beside one success", async (t) => {
  // arrange
  const install: SubcommandHandler = (_args, ctx, run) => {
    notify(ctx, run, {
      marketplaces: [
        {
          name: "official",
          scope: "project",
          plugins: [
            {
              name: "alpha",
              status: "installed",
              severity: "info",
              needsReload: true,
              dependencies: [],
            },
            { name: "lib@official", status: "skipped", reasons: ["already installed"] },
            {
              name: "other",
              status: "installed",
              severity: "info",
              needsReload: true,
              dependencies: [],
            },
          ],
        },
      ],
    });
    notifyDiagnostic(ctx, run, "Warning", ["Skipped packages"]);
    return Promise.resolve();
  };

  // act
  const lines = await confirmWith(t, install);
  // assert
  assert.match(
    lines,
    /✓ Installed alpha\. Skipped lib@official \(already installed\) other@official installed ⚠ Warning.*Skipped packages/u,
  );
  assert.equal(lines.split("Changes applied. Reload now").length, 2);
});

test("does not treat an empty no-op as a new installation", async (t) => {
  // arrange
  const install: SubcommandHandler = (_args, ctx, run) => {
    emitUpdateNoOpCascade(ctx, run, { marketplaces: [] }, {});
    return Promise.resolve();
  };

  // act
  const lines = await confirmWith(t, install);
  // assert
  assert.doesNotMatch(lines, /✓ Installed|Reload now/u);
  assert.match(lines, /⊘/u);
});

test("keeps a committed result when the handler throws after announcing a reload", async (t) => {
  // arrange
  const install: SubcommandHandler = (_args, ctx, run) => {
    notify(ctx, run, {
      marketplaces: [
        {
          name: "official",
          scope: "project",
          plugins: [
            {
              name: "alpha",
              status: "installed",
              severity: "info",
              needsReload: true,
              dependencies: [],
            },
          ],
        },
      ],
    });
    notifyReloadStarted(ctx, run);
    throw new Error("private");
  };

  // act
  const lines = await confirmWith(t, install);
  // assert
  assert.match(
    lines,
    /✓ Installed alpha\. Command failed unexpectedly\. Changes applied\. Reload now \^R/u,
  );
  assert.doesNotMatch(lines, /private|undefined/u);
});

test("keeps a silent handler from claiming activation", async (t) => {
  // arrange
  const silent: SubcommandHandler = () => Promise.resolve();
  // act
  const lines = await confirmWith(t, silent);
  // assert
  assert.match(lines, /The command reported no outcome/u);
  assert.doesNotMatch(lines, /✓ Installed|Reload now/u);
});

for (const [kind, raw, label] of [
  [
    "hosted",
    "https://example.test/org's/catalog.json?token=demo",
    "https://example.test/org's/catalog.json?token=***",
  ],
  ["url", "https://example.test/m?token=demo?private", "https://example.test/m?token=***"],
  [
    "url",
    "https://a%40b:p%3Ass@example.test:8443/m?a=x=y&b=&a=z?private#ref=secret",
    "https://***@example.test:8443/m?a=***&b=***&a=***#ref=***",
  ],
  ["unknown", "https://alice:secret@example.test/path", "[redacted source]"],
] as const) {
  test("shows only public marketplace fields for " + label, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    await mergeMarketplaceIntoState(locationsFor("project", cwd).extensionRoot, "official", {
      ...marketplaceRecordIn(cwd, "official", twoEntryCatalog("official")),
      source: { kind, raw },
    });
    const browser = await mount(cwd);

    // act
    const list = browser.press(right, right);

    // assert
    assert.deepStrictEqual(list, [
      scopeControl,
      "⌕ Search marketplaces…",
      "❯ official [project]",
      "1 available -- " + label,
      "1\u20131 of 1",
    ]);
    await browser.close();
  });
}

for (const prefix of ["", "same?"]) {
  test(
    "refuses an install when only the private source token changes after " + (prefix || "="),
    async (t) => {
      // arrange
      const cwd = await seedOffer(t);
      const root = locationsFor("project", cwd).extensionRoot;
      const record = marketplaceRecordIn(cwd, "official", twoEntryCatalog("official"));
      const storeSource = (token: string) =>
        mergeMarketplaceIntoState(root, "official", {
          ...record,
          source: { kind: "url", raw: "https://alice:demo@example.test/m?token=" + prefix + token },
        });
      await storeSource("first");
      const installs: string[] = [];
      const browser = await mount(cwd, {
        pluginInfo: inspect,
        install(args) {
          installs.push(args);
          return Promise.resolve();
        },
      });

      // act
      const list = browser.press(right, right);
      browser.press("\x1b[D", "\x1b[D");
      await browser.choose();
      const form = await browser.choose();
      await storeSource("second");
      const refusal = await browser.choose();

      // assert
      assert.deepStrictEqual(list, [
        scopeControl,
        "⌕ Search marketplaces…",
        "❯ official [project]",
        "1 available -- https://***@example.test/m?token=***",
        "1\u20131 of 1",
      ]);
      assert.match(form.join("\n"), /❯ Install/u);
      assert.match(refusal.join("\n"), /The marketplace changed\. Check the offer again\./u);
      assert.deepStrictEqual(installs, []);
      await browser.close();
    },
  );
}

test("shows the active autoupdate setting on the marketplace page", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "autoupdate");
  await seedMarketplace(cwd, "official");
  await writeCatalog(cwd, twoEntryCatalog("official"));
  const source = path.join(cwd, "marketplaces", "official");
  await writeFile(
    locationsFor("project", cwd).baseConfigJsonPath,
    JSON.stringify({ marketplaces: { official: { source, autoupdate: true } } }),
  );
  const browser = await mount(cwd);

  // act
  const rows = browser.press(right, right, enter);

  // assert
  assert.deepStrictEqual(rows, [
    "‹ official [project]",
    "Source:      " + source,
    "Available:   2 plugins",
    "Installed:   none",
    "Autoupdate:  on",
    "❯ Browse plugins (2)",
    "Update marketplace",
    "Disable autoupdate",
    "Remove marketplace",
  ]);
  await browser.close();
});

const autoupdateEntries = {
  absent: undefined,
  unset: {},
  on: { autoupdate: true },
  off: { autoupdate: false },
};

// A Local marketplace replaces Base, including an omitted autoupdate setting (D-CPL18-05).
for (const { base, local, value } of [
  { base: "absent", local: "absent", value: "default" },
  { base: "absent", local: "unset", value: "default" },
  { base: "absent", local: "on", value: "on" },
  { base: "absent", local: "off", value: "off" },
  { base: "unset", local: "absent", value: "default" },
  { base: "unset", local: "unset", value: "default" },
  { base: "unset", local: "on", value: "on" },
  { base: "unset", local: "off", value: "off" },
  { base: "on", local: "absent", value: "on" },
  { base: "on", local: "unset", value: "default" },
  { base: "on", local: "on", value: "on" },
  { base: "on", local: "off", value: "off" },
  { base: "off", local: "absent", value: "off" },
  { base: "off", local: "unset", value: "default" },
  { base: "off", local: "on", value: "on" },
  { base: "off", local: "off", value: "off" },
] as const) {
  for (const { name, byDefault } of [
    { name: "tools", byDefault: "off" },
    { name: "claude-plugins-official", byDefault: "on" },
  ]) {
    const given = `with Base ${base} and Local ${local}`;
    test(`the page of ${name} shows the autoupdate value that applies ${given}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "autoupdate");
      await seedMarketplace(cwd, name);
      const source = path.join(cwd, "marketplaces", name);
      const { baseConfigJsonPath, localConfigJsonPath } = locationsFor("project", cwd);
      const files = [
        { file: baseConfigJsonPath, entry: autoupdateEntries[base] },
        { file: localConfigJsonPath, entry: autoupdateEntries[local] },
      ];
      for (const { file, entry } of files.filter(({ entry }) => entry)) {
        await writeFile(file, JSON.stringify({ marketplaces: { [name]: { source, ...entry } } }));
      }

      const declared = { base: base !== "absent", local: local !== "absent" };
      const both = declared.base ? " (Base, Local)" : " (Local)";
      const suffix = local === "unset" ? " (default)" : " (set in Local)";
      const browser = await mount(cwd);

      // act
      const rows = browser.press(right, right, enter);

      // assert
      assert.deepStrictEqual(
        [rows[0], rows[4]],
        [
          "\u2039 " + name + " [project]" + (declared.local ? both : ""),
          "Autoupdate:  " +
            (value === "default" ? byDefault : value) +
            (declared.local && declared.base ? suffix : ""),
        ],
      );
      await browser.close();
    });
  }
}

const gitSource = { source: "url", url: "https://alice:demo@example.test/alpha.git" };

/** An offer from a git repository that no clone holds yet. */
async function seedGitOffer(t: TestContext, source: object = gitSource) {
  const cwd = await seedOffer(t);
  const plugins = [{ name: "alpha", source }];
  await writeCatalog(
    cwd,
    JSON.stringify({ name: "official", owner: { name: "fixtures" }, plugins }),
  );
  return cwd;
}

/** Opens the page of alpha, runs its Fetch and gives what the page shows then. */
async function fetchWith(cwd: string, fetch: SubcommandHandler) {
  const browser = await mount(cwd, { pluginInfo: inspect, fetch });
  await browser.choose();
  const page = browser.press(down);
  const rows = await browser.choose();
  return { browser, page, rows };
}

const fetchRow =
  (row: PluginNotificationMessage): SubcommandHandler =>
  (args, ctx, run) => {
    assert.equal(args, "alpha@official --scope project");
    notify(ctx, run, {
      marketplaces: [{ name: "official", scope: "project", plugins: [row] }],
    });
    return Promise.resolve();
  };

for (const row of [
  { status: "available", name: "alpha", version: "2.0.0" },
  { status: "partially-available", name: "alpha", reasons: ["lsp"] },
  { status: "unavailable", name: "alpha", reasons: ["unsupported source"] },
] satisfies PluginNotificationMessage[]) {
  test("PBC-05: a fetch that finds an " + row.status + " plugin is a success", async (t) => {
    // arrange
    const cwd = await seedGitOffer(t);

    // act
    const { browser, page, rows } = await fetchWith(cwd, fetchRow(row));

    // assert
    assert.ok(page.includes("❯ Fetch"), page.join("\n"));
    assert.equal(rows.at(-1), "✓ Fetched alpha.");
    await browser.close();
  });
}

test("PBC-05: a fetch that finds nothing new says so and keeps the page", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const fetch = fetchRow({ status: "skipped", name: "alpha", reasons: ["up-to-date"] });

  // act
  const { browser, page, rows } = await fetchWith(cwd, fetch);

  // assert
  assert.deepStrictEqual(rows, [...page, "✓ Nothing to fetch: alpha is up to date."]);
  await browser.close();
});

test("PBC-05: a fetch of a plugin that its marketplace lost names the plugin", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const fetch: SubcommandHandler = (_args, ctx, run) => {
    notify(ctx, run, { marketplaces: [] });
    return Promise.resolve();
  };

  // act
  const { browser, rows } = await fetchWith(cwd, fetch);

  // assert
  await browser.close();
  assert.equal(
    rows.at(-1),
    "⊘ Fetch failed for alpha: its marketplace does not offer it now. See Messages.",
  );
});

test("PBC-05: a fetch with a row that it never prints shows the text of the command", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);

  // act
  const { browser, rows } = await fetchWith(cwd, fetchRow({ status: "remote", name: "alpha" }));

  // assert
  assert.match(String(rows.at(-1)), /^⊘ .*alpha.*remote/u);
  await browser.close();
});

test("PBO-04: a failed fetch gives its reason and its causes without the password of the source", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const cause = new Error("cannot clone " + gitSource.url, {
    cause: new Error("fatal: no repository in " + path.join(cwd, "clones", "alpha")),
  });
  const fetch: SubcommandHandler = async (args, ctx, run) => {
    notifyDiagnostic(ctx, run, "Skipped", ["hook"]);
    await fetchRow({
      status: "failed",
      name: "alpha",
      reasons: ["source missing"],
      cause,
      severity: "error",
    })(args, ctx, run);
  };

  // act
  const { browser, page, rows } = await fetchWith(cwd, fetch);
  const message = browser.press(escape, right, right, right, right, enter);

  // assert
  assert.deepStrictEqual(rows.slice(0, page.length), page);
  assert.match(String(rows.at(-1)), /^⊘ Fetch failed for alpha: source missing\. .*Skipped/u);
  assert.ok(
    message.includes("cannot clone https://***@example.test/alpha.git"),
    message.join("\n"),
  );
  assert.ok(message.includes("fatal: no repository in alpha"), message.join("\n"));
  assert.doesNotMatch([...rows, ...message].join("\n"), /demo|alice/u);
  assert.ok(![...rows, ...message].join("\n").includes(cwd));
  await browser.close();
});

test("PBC-05: a failed fetch without a cause still gives its reason", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const fetch = fetchRow({
    status: "failed",
    name: "alpha",
    reasons: ["network unreachable"],
    severity: "error",
  });

  // act
  const { browser, rows } = await fetchWith(cwd, fetch);

  // assert
  assert.equal(rows.at(-1), "⊘ Fetch failed for alpha: network unreachable. See Messages.");
  await browser.close();
});

test("NFR-5: opening the browser, a page and Info calls no fetch", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const browser = await mount(cwd, { pluginInfo: inspect });

  // act
  await browser.choose();
  const info = browser.press("\x1b[F", enter);

  // assert
  assert.equal(info[0], "‹ Info");
  await browser.close();
});

test("ISO-01: an action behind the browser is refused when both scopes come to share one folder", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const browser = await mount(cwd, { pluginInfo: inspect });
  await browser.choose();
  browser.press(down);
  const user = locationsFor("user", cwd).scopeRoot;
  await rm(user, { recursive: true, force: true });
  await mkdir(path.dirname(user), { recursive: true });
  await symlink(locationsFor("project", cwd).scopeRoot, user);

  // act
  const rows = await browser.choose();

  // assert
  assert.match(rows.join(" "), /⊘ project and user scopes refused: /u);
  await browser.close();
});

for (const { title, source, offered } of [
  { title: "a GitHub repository", source: { source: "github", repo: "acme/alpha" }, offered: true },
  { title: "a git address", source: gitSource, offered: true },
  {
    title: "a folder of a repository",
    source: { source: "git-subdir", url: gitSource.url, path: "plugins/alpha" },
    offered: true,
  },
  {
    title: "a pinned commit that is not here",
    source: { ...gitSource, sha: "a".repeat(40) },
    offered: true,
  },
  { title: "a folder of the marketplace", source: "./plugins/alpha", offered: false },
  {
    title: "an npm package",
    source: { source: "npm", package: "a" },
    offered: false,
  },
]) {
  test("PBC-05: " + (offered ? "offers Fetch" : "offers no Fetch") + " for " + title, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const plugins = [{ name: "alpha", source, version: "1.0.0" }];
    await writeCatalog(
      cwd,
      JSON.stringify({ name: "official", owner: { name: "fixtures" }, plugins }),
    );
    const browser = await mount(cwd, { pluginInfo: inspect });

    // act
    const rows = await browser.choose();

    // assert
    assert.equal(
      rows.some((row) => /^(?:❯ )?Fetch$/u.test(row)),
      offered,
      rows.join("\n"),
    );
    await browser.close();
  });
}

test("PBC-05: an installed plugin whose commit is pinned offers no Fetch", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "pinned");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const plugins = [{ name: "alpha", source: { ...gitSource, sha: "a".repeat(40) } }];
  await writeCatalog(
    cwd,
    JSON.stringify({ name: "official", owner: { name: "fixtures" }, plugins }),
  );
  const browser = await mount(cwd, { pluginInfo: inspect });
  browser.press(right);

  // act
  const rows = await browser.choose();

  // assert
  assert.ok(rows.includes("Uninstall"), rows.join("\n"));
  assert.ok(!rows.includes("Fetch"), rows.join("\n"));
  await browser.close();
});

const alpha: FetchedSource = { scope: "project", marketplace: "official", plugin: "alpha" };
const beta: FetchedSource = { ...alpha, plugin: "beta" };

/** The events of a fetch that ended each source as given. */
const eventsOf = (
  ...ends: readonly [FetchedSource, "fetched" | "failed" | "canceled"][]
): FetchProgress[] => [
  { kind: "started", sources: ends.map(([source]) => source) },
  ...ends.flatMap(([source, outcome]): FetchProgress[] => [
    { kind: "begun", source },
    { kind: "settled", source, outcome },
  ]),
];

/** A fetch that prints and reports what it is given. */
const fetchThat =
  (
    marketplaces: readonly MarketplaceNotificationMessage[],
    events: readonly FetchProgress[],
    expected = "@official --scope project",
  ): FetchHandler =>
  (args, ctx, run, _view, control) => {
    assert.equal(args, expected);
    for (const event of events) {
      control?.onProgress(event);
    }

    notify(ctx, run, { marketplaces });
    return Promise.resolve();
  };

const officialRows = (
  ...plugins: PluginNotificationMessage[]
): MarketplaceNotificationMessage[] => [{ name: "official", scope: "project", plugins }];
const lockedRow = {
  status: "failed",
  name: "beta",
  reasons: ["lock held"],
  severity: "error",
} satisfies PluginNotificationMessage;

/** Fetches the plugins of the one marketplace. Gives the last row and the lines of its message. */
async function fetchMarket(cwd: string, fetch: FetchHandler) {
  const browser = await mount(cwd, { pluginInfo: inspect, fetch });
  browser.press(right, right, enter, "\x1b[F", up);
  const rows = await browser.choose();
  const message = browser.press(escape, right, right, enter);
  const end = message.findIndex((row) => row.includes("Scope:"));
  await browser.close();
  return { result: rows.at(-1), lines: message.slice(1, end) };
}

for (const { title, fetch, result, lines } of [
  {
    title: "counts the plugins that a fetch of a marketplace read",
    fetch: fetchThat(
      officialRows(
        { status: "available", name: "alpha" },
        { status: "skipped", name: "gamma", reasons: ["up-to-date"] },
      ),
      eventsOf([alpha, "fetched"]),
    ),
    result: "✓ Fetched 1 plugin of official.",
    lines: ["Fetched 1 plugin of official."],
  },
  {
    title: "takes the reason of a failure from its row",
    fetch: fetchThat(
      officialRows({ status: "available", name: "alpha" }, lockedRow),
      eventsOf([alpha, "fetched"], [beta, "failed"]),
    ),
    result: "⊘ Fetched 1 of 2 plugins of official.",
    lines: ["Fetched 1 of 2 plugins of official.", "beta@official: lock held."],
  },
  {
    title: "does not take a reason from a like-named row of another place",
    fetch: fetchThat(
      [
        { name: "other", scope: "project", plugins: [lockedRow] },
        { name: "official", scope: "user", plugins: [lockedRow] },
        { name: "official", scope: "project", plugins: [{ status: "remote", name: "beta" }] },
      ],
      eventsOf([beta, "failed"]),
    ),
    result: "⊘ Fetch failed for official: no outcome.",
    lines: ["Fetch failed for official: no outcome.", "beta@official: no outcome."],
  },
  {
    title: "names a source that has no row",
    fetch: fetchThat(officialRows(), eventsOf([beta, "failed"])),
    result: "⊘ Fetch failed for official: no outcome.",
    lines: ["Fetch failed for official: no outcome.", "beta@official: no outcome."],
  },
  {
    title: "names a catalog that cannot be read",
    fetch: fetchThat(
      [
        {
          name: "official",
          scope: "project",
          status: "failed",
          severity: "error",
          reasons: ["unparseable"],
          plugins: [],
        },
      ],
      eventsOf(),
    ),
    result: "⊘ Fetch failed for official: unparseable.",
    lines: ["Fetch failed for official: unparseable."],
  },
  {
    title: "names a catalog that cannot be read and gives no reason",
    fetch: fetchThat(
      [
        {
          name: "official",
          scope: "project",
          status: "failed",
          severity: "error",
          plugins: [],
        },
      ],
      eventsOf(),
    ),
    result: "⊘ Fetch failed for official: unreadable.",
    lines: ["Fetch failed for official: unreadable."],
  },
] satisfies { title: string; fetch: FetchHandler; result: string; lines: string[] }[]) {
  test("PBC-05: " + title, async (t) => {
    // arrange
    const cwd = await seedGitOffer(t);

    // act
    const shown = await fetchMarket(cwd, fetch);

    // assert
    assert.deepStrictEqual(shown, { result, lines });
  });
}

test("PBC-05: a fetch that an error ends says once what the command printed, and names no plugin", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const fetch: FetchHandler = (_args, ctx, run, _view, control) => {
    control?.onProgress({ kind: "started", sources: [alpha] });
    control?.onProgress({ kind: "begun", source: alpha });
    notifyDiagnostic(ctx, run, "Skipped", ["hook"]);
    return Promise.reject(new Error("private"));
  };

  // act
  const { result } = await fetchMarket(cwd, fetch);

  // assert
  assert.match(String(result), /^⊘ Skipped.*hook.* Command failed unexpectedly\. See Messages\.$/u);
});

test("PBO-05: a new attempt gives the command the sources that are left", async (t) => {
  // arrange
  const cwd = await seedGitOffer(t);
  const fails = fetchThat(
    officialRows({
      status: "failed",
      name: "alpha",
      reasons: ["source missing"],
      severity: "error",
    }),
    eventsOf([beta, "fetched"], [alpha, "failed"]),
  );
  const only: (readonly FetchedSource[] | undefined)[] = [];
  const fetch: FetchHandler = (args, ctx, run, view, control) => {
    only.push(control?.only);
    return fails(args, ctx, run, view, control);
  };

  const browser = await mount(cwd, { pluginInfo: inspect, fetch });
  browser.press(right, right, enter, "\x1b[F", up);
  await browser.choose();
  browser.press(escape, right, right);
  const message = await browser.choose();
  browser.press("\x1b[B");

  // act
  await browser.choose();

  // assert
  assert.ok(message.includes("Retry"), message.join("\n"));
  assert.deepStrictEqual(only, [undefined, [alpha]]);
  await browser.close();
});

test("PBO-05: Retry asks again when only a hidden part of the source changed", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const { extensionRoot } = locationsFor("project", cwd);
  const record = marketplaceRecordIn(cwd, "official", twoEntryCatalog("official"));
  const setToken = async (token: string) => {
    const source = { kind: "url", raw: "https://example.test/m?token=" + token };
    await mergeMarketplaceIntoState(extensionRoot, "official", { ...record, source });
  };

  await setToken("first");
  let installs = 0;
  const install: SubcommandHandler = (_args, ctx, run) => {
    installs++;
    const row = {
      name: "alpha",
      status: "failed",
      reasons: ["lock held"],
      severity: "error",
      needsReload: false,
    } as const;
    notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
    return Promise.resolve();
  };

  const session = createBrowserSession();
  const actions = { pluginInfo: inspect, install };
  const browser = await mount(cwd, actions, undefined, undefined, session);
  await browser.choose();
  await browser.choose();
  await browser.choose();
  await setToken("second");
  browser.press(escape, right, right, right, right);
  await browser.choose();
  browser.press(down);

  // act
  const form = await browser.choose();

  // assert
  assert.equal(form.at(-1), "⊘ The offer changed. Check it again.");
  assert.equal(installs, 1);
  assert.doesNotMatch(JSON.stringify(session.messages), /first|second/u);
  await browser.close();
});

test("PBL-08: a removal whose preview is out of date asks again and says why", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const sentence = "Uninstall preview changed. Review it again.";
  const uninstall: SubcommandHandler = (_args, ctx, run) => {
    const row = {
      name: "alpha",
      status: "failed",
      severity: "error",
      needsReload: false,
      reasons: ["concurrently updated"],
      cause: new Error(sentence),
    } as const;
    notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
    return Promise.resolve();
  };

  const browser = await mount(cwd, { pluginInfo: inspect, uninstall });
  browser.press(right);
  await browser.choose();
  browser.press(down, down, down, enter, end);
  await browser.choose();
  browser.press(right);

  // act
  const rows = await browser.choose();
  browser.press(escape, escape, escape, right, right, right);
  const message = await browser.choose();

  // assert
  assert.equal(rows.at(-1), "⊘ " + sentence + " See Messages.");
  assert.ok(rows.includes("‹ Uninstall alpha?"), rows.join("\n"));
  assert.ok(message.includes("Retry"), message.join("\n"));
  await browser.close();
});

for (const { action, args, first, open, again, isInstalled } of [
  {
    action: "install",
    args: "alpha@official --scope project --local",
    first: [enter, enter, home, right, end],
    open: [escape, right, right, right, right],
    again: [],
    isInstalled: false,
  },
  {
    action: "disable",
    args: "alpha@official --scope project",
    first: [right, enter],
    open: [escape, right, right, right],
    again: [],
    isInstalled: true,
  },
  {
    action: "uninstall",
    args: "alpha@official --scope project --keep-data --prune",
    first: [right, enter, down, down, down, enter, " ", end, enter, right],
    open: [escape, right, right, right],
    again: [right],
    isInstalled: true,
  },
] as const) {
  test("PBO-05: a failed " + action + " keeps its causes and runs again as before", async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    if (isInstalled) {
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      const config = JSON.stringify({ plugins: { "alpha@official": {} } });
      await writeFile(locationsFor("project", cwd).baseConfigJsonPath, config);
    }

    const ran: string[] = [];
    const session = createBrowserSession();
    const fails: SubcommandHandler = (typed, ctx, run) => {
      ran.push(typed);
      notifyDiagnostic(ctx, run, "Skipped", ["hook"]);
      const cause = new ManualRecoveryError("the lock is held", [path.join(cwd, "leak")]);
      const row = {
        name: "alpha",
        status: "failed",
        severity: "error",
        needsReload: false,
        reasons: ["lock held", "rollback partial"],
        cause,
        rollbackPartial: [{ phase: "skills", cause: new Error("no undo") }, { phase: "mcp" }],
      } as const;
      const other = { ...row, name: "beta", cause: new Error("other") };
      notify(ctx, run, {
        marketplaces: [{ name: "official", scope: "project", plugins: [row, other] }],
      });
      return Promise.resolve();
    };

    const actions = { pluginInfo: inspect, [action]: fails };
    const browser = await mount(cwd, actions, undefined, undefined, session);
    for (const key of first) {
      browser.press(key);
      await browser.settle();
    }

    const page = await browser.choose();
    browser.press(...open);
    await browser.choose();
    browser.press(down);

    // act
    await browser.choose();
    browser.press(...again);
    await (again.length > 0 ? browser.choose() : browser.settle());

    // assert
    assert.match(
      String(page.at(-1)),
      / failed for alpha: lock held, rollback partial\. .*hook.* beta@official failed .*See Messages\.$/u,
    );
    assert.deepStrictEqual(session.messages[0]?.lines.slice(1), [
      "the lock is held",
      "leaked: leak",
      "[skills] (rollback failed)",
      "no undo",
      "[mcp] (rollback failed)",
    ]);
    assert.deepStrictEqual(ran, [args, args]);
    assert.equal(session.messages.length, 2);
    await browser.close();
  });
}

test("PBO-05: a read of the lists that ends late leaves the offers of a newer read as they are", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "overlap");
  await seedMarketplace(cwd, "official", {}, (extensionRoot, marketplaceName, record) =>
    mergeMarketplaceIntoState(extensionRoot, marketplaceName, {
      ...record,
      source: { kind: "url", raw: "https://example.com/official.git" },
    }),
  );
  await mkdir(path.join(cwd, "marketplaces", "official", "plugins", "alpha"), { recursive: true });
  await writeCatalog(cwd, twoEntryCatalog("official"));
  const cache = createCompletionCache();
  const release = deferred<undefined>();
  let held = 0;
  let isHeld = false;
  const heldCache: CompletionCache = {
    ...cache,
    async openPluginFacts(request) {
      if (isHeld) {
        isHeld = false;
        held++;
        await release.promise;
      }

      return cache.openPluginFacts(request);
    },
  };
  let installs = 0;
  const install: SubcommandHandler = (_args, ctx, run) => {
    installs++;
    const row = {
      name: "alpha",
      status: "failed",
      severity: "error",
      needsReload: false,
      reasons: ["lock held"],
    } as const;
    notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
    return Promise.resolve();
  };

  const actions = { pluginInfo: inspect, install, autoapply: () => Promise.resolve() };
  const browser = await mount(cwd, actions, undefined, heldCache);
  await browser.choose();
  await browser.choose();
  await browser.choose();
  browser.press(escape, right, right, right, right);
  isHeld = true;
  // The message offers Retry, so opening it reads the lists. Leaving it drops that read.
  browser.press(enter, escape, right, right);
  await browser.settle();
  await browser.choose();
  await browser.choose();
  release.resolve(undefined);
  // A whole read of its own starts after the held one continues, and ends after it.
  await renderPluginRows(cwd, runWithNothingLoaded(), cache);

  // act
  const rows = await browser.choose();

  // assert
  assert.equal(held, 1);
  assert.equal(installs, 2, rows.join("\n"));
  await browser.close();
});

/** Two marketplaces of the project offer a git plugin each, and `official` has one installed. */
async function seedInstalledAndGit(t: TestContext) {
  const { cwd } = await createHermeticScope(t, "actions");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  await seedMarketplace(cwd, "extras");
  const catalog = path.join(cwd, "marketplaces", "extras", ".claude-plugin", "marketplace.json");
  const plugins = [{ name: "alpha", source: gitSource }];
  await writeFile(
    catalog,
    JSON.stringify({ name: "extras", owner: { name: "fixtures" }, plugins }),
  );
  return cwd;
}

const extra: FetchedSource = { ...alpha, marketplace: "extras" };
const extraRows: MarketplaceNotificationMessage[] = [
  { name: "extras", scope: "project", plugins: [{ status: "available", name: "alpha" }] },
];
const unreadRow = (name: string, reason: "unparseable" | "unreadable") =>
  ({
    name,
    scope: "project",
    status: "failed",
    severity: "error",
    reasons: [reason],
    plugins: [],
  }) satisfies MarketplaceNotificationMessage;

for (const { title, keys = [], expected = "", rows, events, result, causes = [] } of [
  {
    title: "of both scopes runs the command without arguments",
    rows: extraRows,
    events: eventsOf([extra, "fetched"]),
    result: "✓ Fetched 1 plugin.",
  },
  {
    title: "of a scope names it",
    keys: ["\x1b[B"],
    expected: "--scope project",
    rows: extraRows,
    events: eventsOf([extra, "fetched"]),
    result: "✓ Fetched 1 plugin.",
  },
  {
    title: "does not count a catalog that cannot be read",
    rows: [...extraRows, unreadRow("official", "unparseable")],
    events: eventsOf([extra, "fetched"]),
    result: "⊘ Fetched 1 plugin. Cannot read official [project].",
    causes: ["official [project]: unparseable."],
  },
  {
    title: "names the one catalog that kept it from a source",
    rows: [unreadRow("official", "unparseable")],
    events: eventsOf(),
    result: "⊘ Fetch failed for official: unparseable.",
  },
  {
    title: "names each catalog that kept it from a source",
    rows: [unreadRow("official", "unparseable"), unreadRow("extras", "unreadable")],
    events: eventsOf(),
    result: "⊘ Fetch failed. Cannot read official [project]. Cannot read extras [project].",
    causes: ["official [project]: unparseable.", "extras [project]: unreadable."],
  },
] satisfies {
  title: string;
  keys?: string[];
  expected?: string;
  rows: MarketplaceNotificationMessage[];
  events: FetchProgress[];
  result: string;
  causes?: string[];
}[]) {
  test("PBC-05: a fetch of every plugin " + title, async (t) => {
    // arrange
    const cwd = await seedInstalledAndGit(t);
    const fetch = fetchThat(rows, events, expected);
    const browser = await mount(cwd, { pluginInfo: inspect, fetch });
    browser.press(right, "\x01", down, enter, ...keys);

    // act
    const shown = await browser.choose();
    const message = browser.press(escape, right, right, right, enter);

    // assert
    const end = message.findIndex((row) => row.includes("Scope:"));
    assert.equal(shown.at(-1), result);
    assert.deepStrictEqual(message.slice(1, end), [result.slice(2), ...causes]);
    await browser.close();
  });
}

for (const name of ["two words", "at@sign", "o'quote"]) {
  test("refuses to fetch a marketplace whose name no command can hold: " + name, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "unsafe");
    await seedMarketplace(cwd, name);
    const catalog = path.join(cwd, "marketplaces", name, ".claude-plugin", "marketplace.json");
    const plugins = [{ name: "alpha", source: gitSource }];
    await writeFile(catalog, JSON.stringify({ name, owner: { name: "fixtures" }, plugins }));

    // act
    const { result } = await fetchMarket(cwd, () => assert.fail("no command runs"));

    // assert
    assert.match(String(result), /^⊘ .*Invalid plugin reference/u);
  });
}

/** Asks a port of this machine that nothing listens on. Gives how git fails. */
async function askGit() {
  const url = "https://127.0.0.1:1/acme/alpha.git";
  const error: unknown = await DEFAULT_GIT_OPS.resolveRemoteRef({ url }).catch((e: unknown) => e);
  assert.ok(error instanceof GitCommandError, String(error));
  return error.kind;
}

for (const { title, isReached } of [
  { title: "while the plugin is fetched", isReached: true },
  { title: "before the plugin is reached", isReached: false },
]) {
  test("PBO-03: Cancel stops the git commands of the fetch alone, " + title, async (t) => {
    // arrange
    const cwd = await seedGitOffer(t);
    const kinds: string[] = [];
    const began = deferred<undefined>();
    const stopped = deferred<undefined>();
    const fetch: FetchHandler = async (_args, ctx, run, _view, control) => {
      control?.onProgress({ kind: "started", sources: [alpha] });
      control?.signal.addEventListener("abort", () => {
        stopped.resolve(undefined);
      });
      began.resolve(undefined);
      await stopped.promise;
      if (isReached) {
        control?.onProgress({ kind: "begun", source: alpha });
        kinds.push(await askGit());
        control?.onProgress({ kind: "settled", source: alpha, outcome: "canceled" });
      }

      notify(ctx, run, { marketplaces: [] });
    };

    const pluginInfo: SubcommandHandler = async (args, ctx, run) => {
      kinds.push(await askGit());
      return inspect(args, ctx, run);
    };

    const browser = await mount(cwd, { pluginInfo, fetch });
    await browser.choose();

    // act
    const running = browser.press(down, enter);
    await began.promise;
    const canceling = browser.press("\x18");
    const ended = await browser.settle();

    // assert
    assert.equal(running.at(-1), "Fetching alpha…   Cancel ^X");
    assert.equal(canceling.at(-1), "Canceling…");
    assert.equal(ended.at(-1), "⊘ Fetch canceled for alpha. See Messages.");
    assert.deepStrictEqual(kinds, ["network", ...(isReached ? ["aborted"] : []), "network"]);
    await browser.close();
  });
}

/** A record of a plugin that another one brought along. */
function dependencyPlugin(): MarketplaceRecord["plugins"] {
  const { alpha } = oneInstalledPlugin();
  assert.ok(alpha);
  return { alpha: { ...alpha, provenance: "dependency" } };
}

const refusedRow = {
  name: "alpha",
  status: "failed",
  reasons: ["already installed"],
  severity: "error",
  needsReload: false,
} as const;

for (const { title, row, partial = [], isChanged = false, message, lines } of [
  {
    title: "becomes explicit without a reload",
    row: {
      name: "alpha",
      status: "installed",
      reasons: ["already installed", "dependency promoted"],
      dependencies: [],
      severity: "info",
      needsReload: false,
    },
    message: "✓ Installed alpha.",
    lines: ["Installed alpha."],
  },
  {
    title: "needs Partial when it lacks some parts",
    row: refusedRow,
    message: "⊘ alpha needs Force install.",
    lines: ["alpha needs Force install."],
  },
  {
    title: "is already installed when Partial could not help",
    row: refusedRow,
    partial: [end],
    message: "⊘ Install failed for alpha: already installed. See Messages.",
    lines: ["Install failed for alpha: already installed."],
  },
  {
    title: "stays as it is when its marketplace changed",
    row: undefined,
    isChanged: true,
    message: "⊘ The marketplace changed. Check the offer again.",
    lines: ["The marketplace changed. Check the offer again."],
  },
] as const) {
  test("PBL-05: a dependency that the user installs " + title, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const session = createBrowserSession();
    const install: SubcommandHandler = (_args, ctx, run) => {
      assert.ok(row);
      notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
      return Promise.resolve();
    };

    const actions = {
      pluginInfo: partial.length ? inspectOffer("partially-available") : inspect,
      install,
    };
    const browser = await mount(cwd, actions, undefined, undefined, session);
    await browser.choose();
    await browser.choose();
    browser.press(...partial);
    await seedMarketplace(cwd, "official", dependencyPlugin());
    const config = locationsFor("project", cwd).localConfigJsonPath;
    if (isChanged) {
      await writeFile(config, JSON.stringify({ marketplaces: { official: { source: cwd } } }));
    }

    // act
    const screen = await browser.choose();

    // assert
    assert.ok(screen.includes(message), screen.join("\n"));
    assert.deepStrictEqual(session.messages[0]?.lines, lines);
    assert.equal(session.reloadDue, false);
    await browser.close();
  });
}

/** Fails to install both plugins, brings both in as dependencies, and retries. */
async function retryDependencies(
  t: TestContext,
  offered: string,
  settle: (name: string, plugins: MarketplaceRecord["plugins"]) => MarketplaceRecord["plugins"],
  copy: Partial<MarketplaceRecord["plugins"][string]> = {},
) {
  const cwd = await seedOffer(t);
  await mkdir(path.join(cwd, "marketplaces", "official", "plugins", "beta"));
  await writeCatalog(cwd, twoEntryCatalog("official"));
  const { alpha } = dependencyPlugin();
  assert.ok(alpha);
  const held = { ...alpha, ...copy };
  let plugins: MarketplaceRecord["plugins"] = { alpha: held, beta: held };
  const commands: string[] = [];
  const install: SubcommandHandler = async (args, ctx, run) => {
    const name = args.slice(0, args.indexOf("@"));
    const isFirst = commands.push(args) <= 2;
    const row = isFirst
      ? ({ ...refusedRow, name, reasons: ["lock held"] } as const)
      : ({
          name,
          status: "installed",
          reasons: ["already installed", "dependency promoted"],
          dependencies: [],
          severity: "info",
          needsReload: false,
        } as const);
    if (!isFirst) {
      plugins = settle(name, plugins);
    }

    if (commands.length >= 2) {
      await seedMarketplace(cwd, "official", plugins);
      await writeCatalog(cwd, twoEntryCatalog("official").replaceAll("1.0.0", offered));
    }

    notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
  };

  const reads: string[] = [];
  const session = createBrowserSession();
  const actions = { pluginInfo: inspectAny(reads), install };
  const browser = await mount(cwd, actions, undefined, undefined, session);
  browser.press(" ", down, " ", "i", end);
  await browser.choose();
  browser.press(right, right, right, right);
  const message = await browser.choose();
  assert.ok(message.includes("❯ Retry"), message.join("\n"));
  const before = reads.length;
  await browser.choose();
  await browser.close();
  return {
    lines: session.messages[0]?.lines,
    commands: commands.slice(2),
    // The reads run side by side, so they have no order.
    reads: reads.slice(before).sort((a, b) => a.localeCompare(b)),
  };
}

for (const [offered, lines] of [
  ["1.0.0", ["Installed 2 plugins."]],
  [
    "2.0.0",
    [
      "Installed 2 plugins.",
      "alpha@official: It stays at version 1.0.0.",
      "beta@official: It stays at version 1.0.0.",
    ],
  ],
] as const) {
  test(`PBO-05: Retry makes dependencies explicit while their source has ${offered}`, async (t) => {
    // act
    const shown = await retryDependencies(t, offered, (_name, plugins) => plugins);

    // assert
    const commands = ["alpha@official --scope project", "beta@official --scope project"];
    const reads = ["read alpha", "read beta"];
    assert.deepStrictEqual(shown, { lines, commands, reads });
  });
}

for (const [version, own] of [
  ["1.0.0", "It stays partially installed at version 1.0.0."],
  ["hash-0123456789ab", "It stays partially installed."],
] as const) {
  test(`PBO-05: Retry says that a dependency at ${version} still lacks parts`, async (t) => {
    // arrange
    const compatibility = { installable: false, notes: [], supported: [], unsupported: ["lsp"] };

    // act
    const shown = await retryDependencies(t, "2.0.0", (_name, plugins) => plugins, {
      version,
      compatibility,
    });

    // assert
    assert.deepStrictEqual(shown, {
      lines: ["Installed 2 plugins.", "alpha@official: " + own, "beta@official: " + own],
      commands: ["alpha", "beta"].map((name) => name + "@official --scope project --partial"),
      reads: ["read alpha", "read beta"],
    });
  });
}

for (const scope of ["project", "user"] as const) {
  for (const { title, dependencies, own } of [
    { title: "brings nothing in keeps", dependencies: [], own: [" --partial"] },
    { title: "needs another plugin loses", dependencies: ["alpha@official"], own: [] },
  ]) {
    test(`PBL-03: after a plugin that turned out to need Partial, one that ${title} its consent, ${scope}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "offer");
      const root = path.join(cwd, "marketplaces", "official");
      const record = marketplaceRecordIn(cwd, "official", "{}");
      await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
      await mergeMarketplaceIntoState(locationsFor(scope, cwd).extensionRoot, "official", {
        ...record,
        scope,
      });
      await writeCatalog(cwd, twoEntryCatalog("official"));
      for (const [name, manifest] of [
        ["alpha", {}],
        ["beta", { outputStyles: "./styles", dependencies }],
      ] as const) {
        const plugin = path.join(root, "plugins", name);
        await mkdir(path.join(plugin, "skills", "only"), { recursive: true });
        await writeFile(path.join(plugin, "skills", "only", "SKILL.md"), "Text");
        await mkdir(path.join(plugin, ".claude-plugin"));
        await writeFile(
          path.join(plugin, ".claude-plugin", "plugin.json"),
          JSON.stringify({ name, version: "1.0.0", ...manifest }),
        );
      }

      const pluginInfo: BrowseActionHandlers["pluginInfo"] = (args, ctx, run, _view, offerOnly) =>
        getPluginInfo({
          ctx,
          run,
          mcpStatus: noStatusReaders(),
          projectTrusted: true,
          offerOnly,
          marketplace: "official",
          plugin: args.slice(0, args.indexOf("@")),
          cwd,
          scope,
        });
      const commands: string[] = [];
      const install: SubcommandHandler = (args, ctx, run) => {
        commands.push(args);
        const row = args.startsWith("alpha")
          ? ({
              name: "alpha",
              status: "partially-available",
              reasons: ["unsupported component"],
              severity: "error",
              needsReload: false,
            } as const)
          : ({
              name: "beta",
              status: "partially-installed",
              reasons: ["unsupported component"],
              dependencies: [],
              severity: "warning",
              needsReload: true,
            } as const);
        notify(ctx, run, { marketplaces: [{ name: "official", scope, plugins: [row] }] });
        return Promise.resolve();
      };

      const session = createBrowserSession();
      const browser = await mount(cwd, { pluginInfo, install }, undefined, undefined, session);
      browser.press(" ", down, " ", "i", end, up, up, " ", end);

      // act
      await browser.choose();

      // assert
      await browser.close();
      assert.deepStrictEqual(commands, [
        `alpha@official --scope ${scope} --partial`,
        ...own.map((flag) => `beta@official --scope ${scope}${flag}`),
      ]);
      assert.equal(
        session.messages[0]?.lines[0],
        own.length > 0
          ? "⚠ Content left out. Installed beta. Needs Force: alpha."
          : "Needs Force: alpha, beta. See Selected plugins.",
      );
    });
  }
}

for (const [title, beta, lines] of [
  [
    "gone",
    undefined,
    ["Installed alpha. Failed: beta.", "beta@official: The installation changed. Check it again."],
  ],
  [
    "disabled",
    { ...dependencyPlugin()["alpha"], enabled: false },
    [
      "Installed alpha. Installed as a dependency: beta.",
      "beta@official: installed as a dependency of another plugin.",
      "beta@official: The installation changed. Check it again.",
    ],
  ],
  [
    "explicit",
    oneInstalledPlugin()["alpha"],
    ["Installed alpha. Already installed: beta.", "beta@official: already installed."],
  ],
] as const) {
  test(`PBO-05: Retry runs no command for a dependency that is ${title} when its turn comes`, async (t) => {
    // act
    const shown = await retryDependencies(
      t,
      "1.0.0",
      (_name, { alpha }) => ({ alpha, ...(beta && { beta }) }) as MarketplaceRecord["plugins"],
    );

    // assert
    assert.deepStrictEqual(shown, {
      lines,
      commands: ["alpha@official --scope project"],
      reads: ["read alpha", "read beta"],
    });
  });
}

for (const { title, row, isUnreadable = false, message } of [
  {
    title: "in the same configuration",
    row: refusedRow,
    message: "⊘ Install failed for alpha: already installed.",
  },
  {
    title: "in the other configuration",
    row: {
      ...refusedRow,
      status: "skipped",
      reasons: ["already installed in local layer"],
      severity: "info",
    },
    message: "Added the Base declaration for alpha [project], already installed in Local.",
  },
  {
    title: "and left records that cannot be read",
    row: refusedRow,
    isUnreadable: true,
    message: "⊘ Install failed for alpha: already installed. Could not refresh the browser.",
  },
] as const) {
  test("PBL-05: a dependency needs no Partial when another Pi installed it " + title, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const install: SubcommandHandler = async (_args, ctx, run) => {
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      if (isUnreadable) {
        await writeFile(locationsFor("project", cwd).stateJsonPath, "{");
      }

      notify(ctx, run, { marketplaces: [{ name: "official", scope: "project", plugins: [row] }] });
    };

    const browser = await mount(cwd, { pluginInfo: inspect, install });
    await browser.choose();
    await browser.choose();
    await seedMarketplace(cwd, "official", dependencyPlugin());

    // act
    const screen = await browser.choose();

    // assert
    assert.ok(screen.join("\n").includes(message), screen.join("\n"));
    await browser.close();
  });
}

for (const { title, keys = [], source, layer = {}, message } of [
  { title: "the source of User", message: "✓ Installed 2 plugins in Project scope." },
  {
    title: "another source",
    source: "/elsewhere",
    message: "⊘ Installed alpha in Project scope. Failed: beta. See Messages.",
  },
  {
    title: "a declaration in Local alone",
    layer: { marketplaces: { official: { source: "/tools" } } },
    message: "⊘ Installed alpha in Project scope. Failed: beta.",
  },
  {
    title: "the declaration in Local that the user chose",
    keys: [down, right],
    layer: { marketplaces: { official: { source: "/tools" } } },
    message: "✓ Installed 2 plugins in Project scope.",
  },
]) {
  test("PBL-05: the first install brings the marketplace to Project with " + title, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    await mkdir(path.join(cwd, "marketplaces", "official", "plugins", "beta"));
    await writeCatalog(cwd, twoEntryCatalog("official"));
    const user = locationsFor("user", cwd);
    const project = locationsFor("project", cwd);
    const record = marketplaceRecordIn(cwd, "official", twoEntryCatalog("official"));
    await mkdir(user.extensionRoot, { recursive: true });
    await mergeMarketplaceIntoState(user.extensionRoot, "official", { ...record, scope: "user" });
    await rm(path.join(project.extensionRoot, "state.json"));
    const browser = await mount(cwd, {
      pluginInfo: inspectAny(),
      async install(args, ctx, run) {
        await mergeMarketplaceIntoState(project.extensionRoot, "official", {
          ...record,
          source: { kind: "path", raw: source ?? record.marketplaceRoot },
        });
        await writeFile(project.localConfigJsonPath, JSON.stringify(layer));
        const name = args.slice(0, args.indexOf("@"));
        const row = { name, status: "installed", version: "1.0.0", dependencies: [] } as const;
        notify(ctx, run, {
          marketplaces: [
            {
              name: "official",
              scope: "project",
              plugins: [{ ...row, severity: "info", needsReload: true }],
            },
          ],
        });
      },
    });
    browser.press(" ", down, " ", "i", "\x1b[H", "\x1b[D", ...keys, "\x1b[F");

    // act
    const screen = await browser.choose();

    // assert
    assert.ok(screen.includes(message), screen.join("\n"));
    await browser.close();
  });
}

for (const [fault, commands, message] of [
  [undefined, 2, "✓ Installed 2 plugins."],
  ["installed", 1, "✓ Installed beta. Already installed: alpha."],
  ["unreadable", 0, "⊘ Cannot read project configuration."],
  ["changed", 0, "⊘ Nothing installed. Failed: alpha, beta."],
] as const) {
  const title = fault ?? "readable";
  test("PBL-05: checks a batch before install when the target scope is " + title, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    await mkdir(path.join(cwd, "marketplaces", "official", "plugins", "beta"));
    await writeCatalog(cwd, twoEntryCatalog("official"));
    const events: string[] = [];
    const browser = await mount(cwd, {
      pluginInfo: inspectAny(events),
      install(args, ctx, run) {
        events.push(args);
        const name = args.slice(0, args.indexOf("@"));
        notify(ctx, run, {
          marketplaces: [
            {
              name: "official",
              scope: "project",
              plugins: [
                {
                  name,
                  status: "installed",
                  version: "1.0.0",
                  dependencies: [],
                  severity: "info",
                  needsReload: true,
                },
              ],
            },
          ],
        });
        return Promise.resolve();
      },
    });
    browser.press(" ", down, " ", "i");
    const config = locationsFor("project", cwd).localConfigJsonPath;
    if (fault === "unreadable") {
      await writeFile(config, "{");
    } else if (fault === "changed") {
      await writeFile(config, JSON.stringify({ marketplaces: { official: { source: cwd } } }));
    } else if (fault === "installed") {
      await seedMarketplace(cwd, "official", oneInstalledPlugin());
      await writeCatalog(cwd, twoEntryCatalog("official"));
    }

    // act
    const screen = await browser.choose();

    // assert
    assert.ok(screen.includes(message), screen.join("\n"));
    const installs = ["alpha@official --scope project", "beta@official --scope project"];
    // The reads run side by side, so either one can come first.
    const reads = fault === "unreadable" ? [] : ["read alpha", "read beta"];
    assert.deepStrictEqual(new Set(events.slice(0, 2)), new Set(reads));
    assert.deepStrictEqual(events.slice(2), installs.slice(2 - commands));
    await browser.close();
  });
}

test("PBM-06: confirmation forwards the read record to the removal handler", async (t) => {
  const { cwd } = await createHermeticScope(t, "remove-market");
  await seedMarketplace(cwd, "official");
  const browser = await mount(cwd, {
    async marketplaceRemove(args, ctx, run, _view, request) {
      assert.equal(args, "official --scope project");
      request?.onOutcome?.({ layerOnly: false, removed: [], kept: [] });
      notify(ctx, run, {
        marketplaces: [{ name: "official", scope: "project", status: "removed", plugins: [] }],
      });
      await Promise.resolve();
    },
  });
  browser.press(right, right, enter, end);
  const question = await browser.choose();
  assert.ok(question.includes("‹ Remove marketplace official?"));
  browser.press(right);
  const result = await browser.choose();
  assert.ok(result.includes("✓ Removed marketplace official."), result.join("\n"));
  assert.equal(result.at(-1), "1\u20131 of 1");
  await browser.close();
});

for (const { enabled, local, layer, warning } of [
  { enabled: true, local: false, layer: "Base", warning: true },
  { enabled: false, local: false, layer: "Local", warning: true },
  { enabled: false, local: false, layer: "Base", warning: false },
  { enabled: false, local: true, layer: "Local", warning: false },
]) {
  const target = local ? "Local" : "Base";
  const state = enabled ? "an enabled" : "a disabled";
  const outcome = warning ? "warns about" : "overrides";
  test(`Promoting ${state} dependency in ${target} ${outcome} a disable in ${layer}`, async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const paths = locationsFor("project", cwd);
    const calls: string[] = [];
    const browser = await mount(cwd, {
      pluginInfo: inspect,
      install: (args) => {
        calls.push(args);
        return Promise.resolve();
      },
    });
    await browser.choose();
    await browser.choose();
    if (local) {
      browser.press(home, right, end);
    }

    const { alpha } = dependencyPlugin();
    assert.ok(alpha);
    await seedMarketplace(cwd, "official", { alpha: { ...alpha, enabled } });
    await writeFile(
      layer === "Local" ? paths.localConfigJsonPath : paths.baseConfigJsonPath,
      JSON.stringify({ plugins: { "alpha@official": { enabled: false } } }),
    );

    // act
    const screen = await browser.choose();

    // assert
    assert.equal(screen.includes("alpha@official (" + layer + ")"), warning, screen.join("\n"));
    assert.deepStrictEqual(
      calls,
      warning ? [] : ["alpha@official --scope project" + (local ? " --local" : "")],
    );
    await browser.close();
  });
}

test("A source prompt hides the browser overlay until the user answers", async (t) => {
  const states: boolean[] = [];
  const answers: boolean[] = [];
  const answered = deferred<undefined>();
  const browser = await mount(
    await seedOffer(t),
    {
      pluginInfo: inspect,
      install: async (_args, _ctx, _run, _view, source) => {
        assert.ok(source);
        answers.push(await source.confirm("Run?", "A command"));
        answered.resolve(undefined);
      },
    },
    undefined,
    undefined,
    undefined,
    undefined,
    { states, answer: false },
  );

  await browser.choose();
  await browser.choose();
  browser.press(enter);
  await answered.promise;
  assert.deepStrictEqual(states, [true, false]);
  assert.deepStrictEqual(answers, [false]);
  await browser.close();
});

test("A source prompt does not restore an overlay that closed while it was open", async (t) => {
  const states: boolean[] = [];
  const requested = deferred<undefined>();
  const answer = deferred<boolean>();
  const browser = await mount(
    await seedOffer(t),
    {
      pluginInfo: inspect,
      install: async (_args, _ctx, _run, _view, source) => {
        assert.ok(source);
        const pending = source.confirm("Run?", "A command");
        requested.resolve(undefined);
        await pending;
      },
    },
    undefined,
    undefined,
    undefined,
    undefined,
    { states, answer: answer.promise },
  );

  await browser.choose();
  await browser.choose();
  browser.press(enter);
  await requested.promise;
  const closing = browser.dismiss();
  await Promise.resolve();
  answer.resolve(false);
  await closing;
  assert.deepStrictEqual(states, [true]);
});

test("An update prompts while the browser overlay is hidden", async (t) => {
  const { cwd } = await createHermeticScope(t, "update-source-prompt");
  await seedMarketplace(cwd, "official", oneInstalledPlugin());
  const states: boolean[] = [];
  const answered = deferred<undefined>();
  const browser = await mount(
    cwd,
    {
      pluginInfo: inspect,
      update: async (_args, _ctx, _run, _view, source) => {
        assert.ok(source?.confirm);
        assert.equal(await source.confirm("Run?", "A command"), true);
        answered.resolve(undefined);
      },
    },
    undefined,
    undefined,
    undefined,
    undefined,
    { states, answer: true },
  );
  browser.press(right);
  await browser.choose();
  browser.press(down);
  await browser.choose();
  browser.press(enter);
  await answered.promise;
  assert.deepStrictEqual(states, [true, false]);
  await browser.close();
});

test("Install asks before it enables a plugin in the selected scope", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const paths = locationsFor("project", cwd);
  const config = JSON.stringify({ plugins: { "alpha@official": { enabled: false } } });
  await writeFile(paths.localConfigJsonPath, config);
  const calls: string[] = [];
  const browser = await mount(cwd, {
    pluginInfo: inspect,
    install: (args) => {
      calls.push(args);
      return Promise.resolve();
    },
  });
  await browser.choose();
  await browser.choose();

  // act
  const warning = await browser.choose();
  browser.press(right);
  await browser.choose();

  // assert
  assert.ok(
    warning.includes("Install will enable these plugins in Project scope."),
    warning.join("\n"),
  );
  assert.ok(warning.includes("alpha@official (Local)"));
  assert.deepStrictEqual(calls, ["alpha@official --scope project"]);
  await browser.close();
});

for (const [title, payload, refusal] of [
  [
    "Local turns the plugin off",
    JSON.stringify({ plugins: { "alpha@official": { enabled: false } } }),
    "The configuration changed. Check it again.",
  ],
  ["Local becomes unreadable", "{", "Cannot read project configuration."],
] as const) {
  test("Install stops when " + title + " during the final offer read", async (t) => {
    // arrange
    const cwd = await seedOffer(t);
    const paths = locationsFor("project", cwd);
    let changed = false;
    const browser = await mount(cwd, {
      async pluginInfo(args, ctx, run) {
        if (changed) {
          await writeFile(paths.localConfigJsonPath, payload);
        }

        await inspect(args, ctx, run);
      },
    });
    await browser.choose();
    await browser.choose();
    changed = true;

    // act
    const screen = await browser.choose();

    // assert
    assert.ok(screen.join("\n").includes(refusal), screen.join("\n"));
    await browser.close();
  });
}

test("Install warns about Base when Local leaves enabled unset", async (t) => {
  // arrange
  const cwd = await seedOffer(t);
  const paths = locationsFor("project", cwd);
  await writeFile(
    paths.baseConfigJsonPath,
    JSON.stringify({ plugins: { "alpha@official": { enabled: false } } }),
  );
  await writeFile(paths.localConfigJsonPath, JSON.stringify({ plugins: { "alpha@official": {} } }));
  const browser = await mount(cwd, { pluginInfo: inspect });
  await browser.choose();
  await browser.choose();

  // act
  const warning = await browser.choose();

  // assert
  assert.ok(warning.includes("alpha@official (Base)"), warning.join("\n"));
  await browser.close();
});

test("the browser carries an unreadable option record into the installed list", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "unreadable-options");
  const { alpha } = oneInstalledPlugin();
  assert.ok(alpha);
  await seedMarketplace(cwd, "official", { alpha: { ...alpha, userConfig: false } });
  const browser = await mount(cwd);

  // act
  const rows = browser.press(right);

  // assert
  assert.match(
    rows.join("\n"),
    /● alpha \(installed\) {2}@official {2}\[project\]\n\{unreadable\}/u,
  );
  await browser.close();
});

for (const persist of [true, false]) {
  test(
    persist
      ? "Configure saves a scoped edit and refreshes Info"
      : "Configure reports a stale installation without opening a second overlay",
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "configure");
      const { alpha } = oneInstalledPlugin();
      assert.ok(alpha);
      const userConfig = { mode: { type: "string", title: "Mode", description: "The mode." } };
      await seedMarketplace(cwd, "official", { alpha: { ...alpha, userConfig } });
      const session = createBrowserSession();
      const pluginInfo: SubcommandHandler = (_args, ctx, run) =>
        getPluginInfo({
          ctx,
          run,
          mcpStatus: noStatusReaders(),
          projectTrusted: true,
          marketplace: "official",
          plugin: "alpha",
          cwd,
          scope: "project",
        });
      const browser = await mount(
        cwd,
        { pluginInfo },
        runWithNothingLoaded(),
        undefined,
        session,
        (ctx) => {
          if (persist) {
            when(() => ctx.isProjectTrusted()).thenReturn(true);
          }

          return ctx;
        },
      );
      browser.press(right);
      const details = await browser.choose();
      assert.ok(details.includes("Configure options"), details.join("\n"));
      browser.press(end, up);
      const form = await browser.choose();
      assert.ok(form.includes("❯ Mode (mode) · optional, unset"), form.join("\n"));
      browser.press(escape);
      await browser.settle();
      if (!persist) {
        await seedMarketplace(cwd, "official");
      }

      // act
      let rows = await browser.choose();
      if (persist) {
        browser.press("slow");
        rows = await browser.choose();
      }

      // assert
      assert.equal(session.messages.length, 1);
      assert.equal(session.messages[0]?.isError, !persist);
      if (persist) {
        assert.ok(rows.includes("✓ Configured alpha."), rows.join("\n"));
        browser.press(down);
        const info = await browser.choose();
        assert.ok(info.includes("Option: mode (optional, set)"), info.join("\n"));
      } else {
        assert.match(rows.join(" "), /not installed/u);
      }

      await browser.close();
    },
  );
}
