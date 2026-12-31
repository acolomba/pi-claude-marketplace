import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import lockfile from "proper-lockfile";
import { It, mock, verify, when } from "strong-mock";

import { parsePluginSource } from "../../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  bootstrap,
  declarationKey,
  sourceKey,
} from "../../../../extensions/pi-claude-marketplace/edge/browser/market-command.ts";
import { retrySelection } from "../../../../extensions/pi-claude-marketplace/edge/browser/retry.ts";
import { makeBootstrapHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/bootstrap.ts";
import {
  type MarketActionHandlers,
  runMarketCommand,
  runThroughGates,
} from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts";
import {
  loadVisibleMarketplaces,
  type GitOps,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { pathExists } from "../../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import {
  captureTuiPresentations,
  notify,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { marketplaceRecord, pluginRecord } from "../../../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";

import type { AddHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts";
import type { SubcommandHandler } from "../../../../extensions/pi-claude-marketplace/edge/router.ts";
import type { ScopeDependencyInstallFn } from "../../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ExtensionCommandContext } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

async function arrange(t: TestContext) {
  const environment = await createHermeticEnvironment(t, "browse-market-");
  const { cwd } = environment;
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .anyTimes();
  when(() => ctx.mode)
    .thenReturn("tui")
    .anyTimes();
  return { ...environment, ctx };
}

function marketHandlers(changes: Partial<MarketActionHandlers> = {}): MarketActionHandlers {
  const unused = mock<SubcommandHandler>({ exactParams: true, name: "marketplace handler" });
  return {
    bootstrap: unused,
    marketplaceAdd: unused,
    marketplaceRemove: unused,
    marketplaceUpdate: unused,
    marketplaceAutoupdate: unused,
    marketplaceNoautoupdate: unused,
    ...changes,
  };
}

test("PBM-03: Bootstrap runs its typed handler without arguments and gives its rows", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const calls: Parameters<MarketActionHandlers["bootstrap"]>[] = [];
  const handlers = marketHandlers({
    bootstrap: async (...call) => {
      await Promise.resolve();
      calls.push(call);
      const [, context, run, , request] = call;
      request?.onOutcome?.({ name: "claude-plugins-official", kind: "unchanged" });
      notify(context, run, {
        marketplaces: [
          {
            name: "claude-plugins-official",
            scope: "user",
            status: "skipped",
            reasons: ["already added"],
            severity: "info",
            plugins: [],
          },
        ],
      });
    },
  });

  // act
  const { items, fact } = await runMarketCommand(handlers, bootstrap, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(
    calls.map(([args, context, , view, request]) => [
      args,
      context === ctx,
      view,
      request?.onlyIfAbsent,
    ]),
    [["", true, undefined, true]],
  );
  assert.deepStrictEqual(fact, { name: "claude-plugins-official", kind: "unchanged" });
  assert.deepStrictEqual(
    items.map(({ presentation }) => presentation.kind),
    ["cascade"],
  );
});

test("PBM-03: Retry skips Bootstrap when Project arrives under the User lock", async (t) => {
  // arrange
  const { ctx, cwd } = await arrange(t);
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  const name = bootstrap.marketplace;
  const gitOps = mock<GitOps>({ exactParams: true, name: "Git" });
  const installMissingDependencies = mock<ScopeDependencyInstallFn>({
    exactParams: true,
    name: "dependency install",
  });
  const handlers = marketHandlers({
    bootstrap: makeBootstrapHandler({
      completionCache: createCompletionCache(),
      gitOps,
      installMissingDependencies,
    }),
  });
  const markets = await loadVisibleMarketplaces({ cwd });
  assert.deepStrictEqual(markets, []);
  const selection = retrySelection(
    {
      id: 1,
      lines: ["Bootstrap failed: lock held."],
      isError: true,
      scopes: ["user"],
      commands: ["/claude:plugin bootstrap"],
      selection: bootstrap,
      from: undefined,
      mayRetry: true,
      unfinished: undefined,
    },
    markets,
  );
  assert.ok(selection?.action === "bootstrap");
  const events = ["eligible"];
  const originalLock = lockfile.lock;
  t.mock.method(lockfile, "lock", async (...args: Parameters<typeof lockfile.lock>) => {
    const release = await originalLock(...args);
    if (args[0] !== user.extensionRoot) {
      events.push("another lock");
      return release;
    }

    try {
      assert.equal(await pathExists(user.stateLockFile), true);
      const state = await loadState(project.extensionRoot);
      assert.equal(state.marketplaces[name], undefined);
      events.push("user locked");
      await saveState(project.extensionRoot, {
        ...state,
        marketplaces: { [name]: marketplaceRecord(name, "project", cwd, {}) },
      });
      events.push("project saved");
      return release;
    } catch (error: unknown) {
      await release();
      throw error;
    }
  });

  // act
  const { items, fact } = await runMarketCommand(handlers, selection, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(events, ["eligible", "user locked", "project saved"]);
  assert.equal(await pathExists(user.stateLockFile), false);
  assert.deepStrictEqual(fact, { name, kind: "unchanged" });
  assert.equal(items.length, 1);
  const reply = items[0]?.presentation;
  assert.ok(reply?.kind === "cascade");
  assert.deepStrictEqual(reply.marketplaces, [
    { name, scope: "user", status: "skipped", reasons: ["already added"], plugins: [] },
  ]);
  assert.equal(await pathExists(user.stateJsonPath), false);
  assert.equal(await pathExists(user.baseConfigJsonPath), false);
  assert.equal(await pathExists(user.localConfigJsonPath), false);
  verify(gitOps);
  verify(installMissingDependencies);
});

test("PBM-01: an Add gives its handler the options as text and the source as a value", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const calls: Parameters<AddHandler>[] = [];
  const handlers = marketHandlers({
    marketplaceAdd: async (...call) => {
      await Promise.resolve();
      calls.push(call);
      call[5]?.({ name: "tools", kind: "added" });
    },
  });
  const source = '--local "it\'s"';
  const command = { action: "marketplace add", source, scope: "project", local: true } as const;

  // act
  const items = await runMarketCommand(handlers, command, ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(
    calls.map(([args, context, , view, value]) => [args, context === ctx, view, value]),
    [["--scope project --local", true, undefined, source]],
  );
  assert.deepStrictEqual(items, { items: [], fact: { name: "tools", kind: "added" } });
});

for (const { title, prepare, expected } of [
  {
    title: "one scope is of another generation",
    prepare: async (cwd: string) => {
      const { extensionRoot } = locationsFor("project", cwd);
      await mkdir(extensionRoot, { recursive: true });
      const state = JSON.stringify({ schemaVersion: 3, marketplaces: {} });
      await writeFile(path.join(extensionRoot, "state.json"), state);
    },
    expected: /project scope refused: this release does not read its state\.json/u,
  },
  {
    title: "both scopes are one folder",
    prepare: (cwd: string, agentDir: string) => symlink(agentDir, path.join(cwd, ".pi")),
    expected: /both scopes share one store, and nothing was changed/u,
  },
]) {
  test("ISO-01, GEN-03: the gates refuse a marketplace command while " + title, async (t) => {
    // arrange
    const { ctx, cwd, agentDir } = await arrange(t);
    await prepare(cwd, agentDir);

    // act
    const { items } = await runMarketCommand(
      marketHandlers(),
      bootstrap,
      ctx,
      runWithNothingLoaded(),
    );

    // assert
    assert.ok(items.length);
    assert.match(items.map(({ text }) => text).join("\n"), expected);
  });
}

// eslint-disable-next-line sonarjs/assertions-in-tests -- strong-mock verify is the assertion Sonar cannot follow here
test("a read behind the gates gets the view of the only store", async (t) => {
  // arrange
  const { ctx, cwd, agentDir } = await arrange(t);
  await symlink(agentDir, path.join(cwd, ".pi"));
  const run = runWithNothingLoaded();
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.ui)
    .thenReturn(ui)
    .anyTimes();
  when(() => {
    ui.notify(It.isString(), "warning");
  }).thenReturn();
  const handler = mock<SubcommandHandler>({ exactParams: true, name: "info handler" });
  when(() => handler("app@tools", ctx, run, { scope: "user" })).thenResolve();

  // act
  await runThroughGates({ commandId: "plugin info", handler, args: "app@tools" }, ctx, run);

  // assert
  verify(handler);
  verify(ui);
});

test("refuses an empty Configure save after the roots join", async (t) => {
  // arrange
  const { cwd, ctx, agentDir } = await arrange(t);
  const calls: string[] = [];
  const handler: SubcommandHandler = (args) => {
    calls.push(args);
    return Promise.resolve();
  };

  const route = { commandId: "plugin configure", args: "", handler } as const;
  await runThroughGates(route, ctx, runWithNothingLoaded());
  await symlink(agentDir, path.join(cwd, ".pi"));

  // act
  const notifications = await captureTuiPresentations(ctx, runWithNothingLoaded(), (run) =>
    runThroughGates({ ...route, writeIntent: true }, ctx, run),
  );

  // assert
  assert.deepStrictEqual(calls, [""]);
  assert.deepStrictEqual(
    notifications.map(({ severity }) => severity),
    ["error"],
  );
});

test("checks both generations before an empty Configure save", async (t) => {
  // arrange
  const { cwd, ctx } = await arrange(t);
  const calls: string[] = [];
  const handler: SubcommandHandler = (args) => {
    calls.push(args);
    return Promise.resolve();
  };

  const route = { commandId: "plugin configure", args: "", handler, writeIntent: true } as const;
  await runThroughGates(route, ctx, runWithNothingLoaded());
  const project = locationsFor("project", cwd);
  await mkdir(project.extensionRoot, { recursive: true });
  await writeFile(
    project.stateJsonPath,
    JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION + 1 }),
  );

  // act
  const notifications = await captureTuiPresentations(ctx, runWithNothingLoaded(), (run) =>
    runThroughGates(route, ctx, run),
  );

  // assert
  assert.deepStrictEqual(calls, [""]);
  assert.deepStrictEqual(
    notifications.map(({ severity }) => severity),
    ["error"],
  );
});

test("PBM-04: Update sends its name and scope to the typed handler", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const calls: string[] = [];
  const handlers = marketHandlers({
    marketplaceUpdate: async (args) => {
      await Promise.resolve();
      calls.push(args);
    },
  });

  // act
  const result = await runMarketCommand(
    handlers,
    { action: "marketplace update", marketplace: "two words", scope: "user" },
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(calls, ['"two words" --scope user']);
  assert.deepStrictEqual(result, { items: [], fact: undefined });
});

for (const marketplace of ["", "two\nwords", "--scope", "--scope user", "tools\u202e"]) {
  test("PBM-04: a name cannot turn into command arguments: " + marketplace, async (t) => {
    // arrange
    const { ctx } = await arrange(t);
    const command = { action: "marketplace update", marketplace, scope: "project" } as const;

    // act
    const { items } = await runMarketCommand(
      marketHandlers(),
      command,
      ctx,
      runWithNothingLoaded(),
    );

    // assert
    assert.match(items[0]?.text ?? "", /Invalid marketplace name/u);
  });
}

test("an initial bulk update tags an interrupted dependency step with its active record", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const handlers = marketHandlers({
    marketplaceUpdate: async (_args, context, run, _view, request) => {
      await Promise.resolve();
      request?.onStart?.("tools", "project");
      request?.onStart?.("tools", "user");
      notify(context, run, {
        marketplaces: [{ name: "tools", scope: "user", status: "updated", plugins: [] }],
      });
      throw new Error("Dependency failed.");
    },
  });

  // act
  const { items } = await runMarketCommand(
    handlers,
    { action: "marketplace update" },
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(
    items.map((item) => item.target),
    [undefined, { marketplace: "tools", scope: "user" }],
  );
});

test("each queued dispatch checks its own source after the previous update", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const first = parsePluginSource("../first");
  const second = parsePluginSource("../second");
  const only = [
    { marketplace: "tools", scope: "user", sourceKey: sourceKey(first, "/a") },
    { marketplace: "tools", scope: "project", sourceKey: sourceKey(second, "/b") },
  ] as const;
  let entered!: () => void;
  let resume!: () => void;
  const paused = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const resumed = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let current = second;
  const updated: string[] = [];
  const handlers = marketHandlers({
    marketplaceUpdate: async (args, _ctx, _run, _view, request) => {
      const user = args.endsWith("user");
      if (user) {
        entered();
        await resumed;
      }

      if (request?.accepts?.(user ? first : current, user ? "/a" : "/b")) {
        updated.push(args);
      }
    },
  });

  // act
  const pending = runMarketCommand(
    handlers,
    { action: "marketplace update", only },
    ctx,
    runWithNothingLoaded(),
  );
  await paused;
  current = parsePluginSource("../replacement");
  resume();
  await pending;

  // assert
  assert.deepStrictEqual(updated, ["tools --scope user"]);
});

for (const [source, equivalent, different] of [
  ["../old", "../old", "../other"],
  ["git@github.com:acme/tools.git", "acme/tools", "acme/tools#next"],
  [
    "https://example.test/catalog.json.git",
    "https://example.test/catalog.json.git",
    "https://example.test/catalog.json",
  ],
] as const) {
  test("the named switch checks " + source + " in the write transaction", async (t) => {
    // arrange
    const { ctx } = await arrange(t);
    const selected = parsePluginSource(source);
    const replacement = parsePluginSource(different);
    const accepted: boolean[] = [];
    const handlers = marketHandlers({
      marketplaceAutoupdate: async (_args, _context, _run, _view, request) => {
        await Promise.resolve();
        accepted.push(
          request?.accepts?.(parsePluginSource(equivalent), "/a", source) === true,
          request?.accepts?.(replacement, "/b", source) === true,
          request?.accepts?.(selected, "/a", different) === true,
        );
      },
    });

    // act
    await runMarketCommand(
      handlers,
      {
        action: "marketplace autoupdate",
        marketplace: "tools",
        scope: "user",
        sourceKey: sourceKey(selected, "/a"),
        declarationKey: declarationKey(source),
      },
      ctx,
      runWithNothingLoaded(),
    );

    // assert
    assert.deepStrictEqual(accepted, [true, false, false]);
  });
}

test("a failed marketplace handler does not stop the next retry", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const calls: string[] = [];
  const handlers = marketHandlers({
    marketplaceUpdate: async (args) => {
      calls.push(args);
      await Promise.resolve();
      if (calls.length === 1) {
        throw new Error("Unavailable.");
      }
    },
  });
  const only = [
    { marketplace: "tools", scope: "user", sourceKey: "first" },
    { marketplace: "dev", scope: "project", sourceKey: "second" },
  ] as const;

  // act
  const { items } = await runMarketCommand(
    handlers,
    { action: "marketplace update", only },
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(calls, ["tools --scope user", "dev --scope project"]);
  assert.equal(items[0]?.presentation.kind, "internal-error");
  assert.equal(items[0]?.target, only[0]);
});

test("a failed switch retains each partial write", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const handlers = marketHandlers({
    marketplaceAutoupdate: async (_args, _ctx, _run, _view, requested) => {
      await Promise.resolve();
      requested?.onPartial?.({ name: "tools", local: false });
    },
  });

  // act
  const { partial } = await runMarketCommand(
    handlers,
    { action: "marketplace autoupdate" },
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(partial, [{ name: "tools", local: false }]);
});

test("PBM-05: both switches call their typed handlers behind the gates", async (t) => {
  // arrange
  const { ctx } = await arrange(t);
  const calls: string[] = [];
  const handlers = marketHandlers({
    marketplaceAutoupdate: async (args) => {
      await Promise.resolve();
      calls.push("enable " + args);
    },
    marketplaceNoautoupdate: async (args) => {
      await Promise.resolve();
      calls.push("disable " + args);
    },
  });
  const target = { marketplace: "tools", scope: "user" } as const;

  // act
  await runMarketCommand(
    handlers,
    { action: "marketplace autoupdate", ...target },
    ctx,
    runWithNothingLoaded(),
  );
  await runMarketCommand(
    handlers,
    { action: "marketplace noautoupdate", ...target, local: true },
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(calls, [
    "enable tools --scope user",
    "disable tools --scope user --local",
  ]);
});

test("PBM-06: Remove passes the named configuration and captures its saved result", async (t) => {
  const { ctx } = await arrange(t);
  const fact = { layerOnly: false, removed: ["app@tools"], kept: [] };
  const handlers = marketHandlers({
    marketplaceRemove: async (args, _ctx, _run, _view, request) => {
      assert.equal(args, "tools --scope user --local");
      request?.onOutcome?.(fact);
      await Promise.resolve();
    },
  });
  const command = {
    action: "marketplace remove",
    marketplace: "tools",
    scope: "user",
    local: true,
  } as const;
  const result = await runMarketCommand(handlers, command, ctx, runWithNothingLoaded());
  assert.deepEqual(result.removed, fact);
  assert.deepStrictEqual(result.needers, { kind: "known", needers: [] });
});

for (const broken of [false, true]) {
  test(
    "reads the dependents that remain after saving, with broken catalog = " + String(broken),
    async (t) => {
      // arrange
      const { ctx, cwd } = await arrange(t);
      const locations = locationsFor("project", cwd);
      const spare = marketplaceRecord("spare", "project", cwd, {
        one: pluginRecord(path.join(cwd, "one"), true),
        off: pluginRecord(path.join(cwd, "off"), false),
      });
      const expected = {
        sourceKey: "tools",
        declarations: [],
        kept: [],
        layerOnly: false,
        removed: ["lib@tools"],
      };
      const command = {
        action: "marketplace remove",
        marketplace: "tools",
        scope: "project",
        local: false,
        expected,
      } as const;
      const handlers = marketHandlers({
        marketplaceRemove: async (_args, _ctx, _run, _view, request) => {
          assert.deepStrictEqual(request?.expected, expected);
          await mkdir(path.dirname(spare.manifestPath), { recursive: true });
          const plugins = ["one", "off"].map((name) => ({
            name,
            source: "./" + name,
            dependencies: ["lib@tools"],
          }));
          await writeFile(
            spare.manifestPath,
            broken ? "{" : JSON.stringify({ name: "spare", owner: { name: "fixtures" }, plugins }),
          );
          await saveState(locations.extensionRoot, {
            schemaVersion: STATE_SCHEMA_VERSION,
            marketplaces: { spare },
          });
          request?.onOutcome?.({ ...expected, kept: [] });
        },
      });

      // act
      const result = await runMarketCommand(handlers, command, ctx, runWithNothingLoaded());

      // assert
      assert.deepStrictEqual(
        result.needers,
        broken
          ? { kind: "unknown", declarer: "one@spare" }
          : {
              kind: "known",
              needers: [
                { key: "off@spare", enabled: false },
                { key: "one@spare", enabled: true },
              ],
            },
      );
    },
  );
}
