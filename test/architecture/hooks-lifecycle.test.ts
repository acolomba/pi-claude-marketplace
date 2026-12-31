// Architecture-level invariant pins for the hooks-bridge lifecycle
// hardening contract (WR-01 / WR-03 / D-60-05).
//
// Each block pins one load-bearing decision that is a single textual diff
// away from regression. If any block red-fails CI, a future contributor
// inadvertently reverted a locked invariant.
//
// Technique:
//   - Blocks A, B, D: read each orchestrator's source on disk, strip comment
//     lines, then assert that the cache-mutation call (`addPluginConfigToCache`
//     / `removePluginConfigFromCache`) is followed within a bounded window
//     by `rebuildRoutingTables` on a non-comment line. The bounded window
//     forces the call-site to live INSIDE the same per-plugin lock body
//     rather than in an entirely different code path. Reinstall has no
//     block of its own: it runs update-swap's wiring (Block D, D-18-02).
//   - Block E: WR-01 clear-cache prefix on `hydrateProjectScopeForCwd` --
//     a `deleteParsedConfig` call must appear
//     INSIDE the function body BEFORE any other significant statement, so
//     phantom project-arm entries cannot leak past the re-hydrate path.
//   - Block F: negative pin. Iterate every `orchestrators/plugin/*.ts`
//     and assert that any file mutating the parsed-config cache also calls
//     `rebuildRoutingTables` in the same file (catches a future orchestrator
//     that adds a cache mutation without the rebuild). `apply.ts` is not
//     under `orchestrators/plugin/` so it is not relevant to this scan.

import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { createHooksHydration } from "../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import { readHooksJson } from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { createHooksRuntime } from "../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { HOOKS_LIFECYCLE_TARGETS, PLUGIN_ORCHESTRATORS_REL } from "./gate-targets.ts";
import { REPO_ROOT } from "./source-scan.ts";

import type { HooksHydrationDeps } from "../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import type { SavedOptions } from "../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import type { ExtensionState } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

// D-07-05: the three orchestrators this gate pins and the event-router where the
// WR-01 prefix lives come from `HOOKS_LIFECYCLE_TARGETS`, so the registry
// names every one of them. The group is a tuple,
// so destructuring binds by POSITION -- which is why every read below states the
// basename it expects and `readTargetSource` proves it.
const [INSTALL_REL, UNINSTALL_REL, UPDATE_REL, EVENT_ROUTER_REL] = HOOKS_LIFECYCLE_TARGETS;

/**
 * Read one registry target, proving first that the constant bound here really
 * addresses the module the caller names and second that the read produced text.
 *
 * D-07-05: the basename check is the positive control for a positionally-bound
 * name. Reordering the registry group rebinds all four local names at once, and
 * every block below would go on passing over the wrong file with no signal.
 *
 * D-07-03: an empty read means the block matched its patterns against nothing,
 * which is a gate reporting success over a target it never really inspected.
 */
async function readTargetSource(rel: string, expectedBasename: string): Promise<string> {
  assert.strictEqual(
    path.posix.basename(rel),
    expectedBasename,
    `D-07-05: this block pins ${expectedBasename}, but the registry target bound to it is ${rel}`,
  );
  const raw = await readFile(path.join(REPO_ROOT, rel), "utf8");
  assert.ok(
    raw.length > 0,
    `D-07-03: ${rel} read as empty, so this block scanned nothing and would report success over an uninspected target`,
  );
  return raw;
}

/**
 * Read a TypeScript source file from disk and return its lines after
 * stripping (a) full-line `//` comments and (b) blank lines. Inline `//`
 * tail-comments are left intact -- the call-site greps run against
 * substrings that survive trailing comments. The strip is intentionally
 * coarse (no block-comment / template-literal handling) because the
 * orchestrator source convention places significant code lines outside
 * `/* ... *\/` blocks; if a future regression hides a regression-inducing
 * statement inside a block comment, that diff will surface in the
 * accompanying behavioral test rather than this static pin.
 */
async function readNonCommentLines(rel: string, expectedBasename: string): Promise<string[]> {
  const raw = await readTargetSource(rel, expectedBasename);
  return raw.split("\n").filter((line) => {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      return false;
    }

    if (trimmed.startsWith("//")) {
      return false;
    }

    return true;
  });
}

/**
 * Assert that within `nonCommentLines`, the first non-comment line that
 * contains `mutator` is followed within `window` subsequent non-comment
 * lines by a line that contains `rebuilder`. Used by Blocks A, B, and D to pin
 * the cache-mutation -> rebuild call-site adjacency.
 */
function assertMutatorFollowedByRebuilder(
  nonCommentLines: readonly string[],
  mutator: string,
  rebuilder: string,
  window: number,
  context: string,
): void {
  for (let i = 0; i < nonCommentLines.length; i += 1) {
    const line = nonCommentLines[i];
    if (!line?.includes(mutator)) {
      continue;
    }

    // Skip import statements (they reference the symbol but are not the
    // call site we want to pin).
    if (/\bimport\b/.test(line)) {
      continue;
    }

    // Skip function declarations / signatures (the helper's own def line
    // includes its name but is not the call site). Recognize the two
    // canonical TS shapes: `function name(` and `async function name(`.
    if (/\b(?:async\s+)?function\s+\w+\s*\(/.test(line)) {
      continue;
    }

    const slice = nonCommentLines.slice(i + 1, i + 1 + window);
    const hit = slice.some((l) => l.includes(rebuilder));
    assert.ok(
      hit,
      `${context}: expected '${rebuilder}' within ${String(window)} non-comment lines after '${mutator}' (line index ${String(i)})`,
    );
    return;
  }

  assert.fail(`${context}: no non-import call site for '${mutator}' found in source`);
}

// ──────────────────────────────────────────────────────────────────────────
// Block A: WR-03 -- install-flow-ledger.ts cache mutation -> rebuildRoutingTables
// ──────────────────────────────────────────────────────────────────────────

test("WR-03 Block A: install flow pairs the cache-mutation site with rebuildRoutingTables in lockstep", async () => {
  // arrange
  const lines = await readNonCommentLines(INSTALL_REL, "install-flow-ledger.ts");

  // install-flow-ledger.ts wraps the cache-add in the bridge helper
  // `readAndCachePluginHooks` because the call ALSO performs the disk read
  // + parse of the just-installed `<pluginRoot>/hooks/hooks.json`. The
  // orchestrator invocation site is the helper call
  // (`await readAndCachePluginHooks({...})`), and the rebuild must follow
  // IT -- not the inner `addPluginConfigToCache(...)` line buried in the
  // helper body. Pin whichever form the source uses (the helper or the bare
  // cache mutator) so a future refactor that inlines it stays gated.
  const HELPER_FORMS = ["readAndCachePluginHooks(", "addPluginConfigToCache("];

  // act
  const mutator = HELPER_FORMS.find((form) =>
    lines.some((l) => l.includes(form) && !/\bimport\b/.test(l)),
  );

  // assert
  assert.ok(
    mutator,
    `install-flow-ledger.ts: no cache-mutation call site found (tried ${HELPER_FORMS.join(", ")})`,
  );
  assertMutatorFollowedByRebuilder(
    lines,
    mutator,
    "rebuildRoutingTables(",
    20,
    "install-flow-ledger.ts",
  );
});

// ──────────────────────────────────────────────────────────────────────────
// Block B: WR-03 -- uninstall.ts removePluginConfigFromCache -> rebuild
// ──────────────────────────────────────────────────────────────────────────

test("WR-03 Block B: uninstall.ts pairs removePluginConfigFromCache with rebuildRoutingTables in lockstep", async () => {
  // arrange
  const lines = await readNonCommentLines(UNINSTALL_REL, "uninstall.ts");

  // act & assert
  assertMutatorFollowedByRebuilder(
    lines,
    "removePluginConfigFromCache(",
    "rebuildRoutingTables(",
    20,
    "uninstall.ts",
  );
});

// ──────────────────────────────────────────────────────────────────────────
// Block D: WR-03 / D-60-05 -- update-swap.ts explicit remove + add + rebuild
// inside the per-plugin lock. The swap does not delegate to install or
// uninstall, so the wiring must be present in THIS file. Reinstall runs the
// same swap (D-18-02), so this block pins its wiring too.
// ──────────────────────────────────────────────────────────────────────────

test("WR-03 Block D: update-swap.ts wires remove + add + rebuildRoutingTables in its per-plugin lock", async () => {
  // arrange
  const lines = await readNonCommentLines(UPDATE_REL, "update-swap.ts");

  // act
  const hasRemove = lines.some(
    (l) => l.includes("removePluginConfigFromCache(") && !/\bimport\b/.test(l),
  );
  const hasAdd = lines.some(
    (l) =>
      (l.includes("addPluginConfigToCache(") || l.includes("readAndCachePluginHooks(")) &&
      !/\bimport\b/.test(l),
  );
  const hasRebuild = lines.some(
    (l) => l.includes("rebuildRoutingTables(") && !/\bimport\b/.test(l),
  );

  // assert
  assert.ok(hasRemove, "update-swap.ts: missing removePluginConfigFromCache call site");
  assert.ok(
    hasAdd,
    "update-swap.ts: missing addPluginConfigToCache / readAndCachePluginHooks call site",
  );
  assert.ok(hasRebuild, "update-swap.ts: missing rebuildRoutingTables call site");

  assertMutatorFollowedByRebuilder(
    lines,
    "removePluginConfigFromCache(",
    "rebuildRoutingTables(",
    30,
    "update-swap.ts",
  );
});

// ──────────────────────────────────────────────────────────────────────────
// Block E: WR-01 -- hydrateProjectScopeForCwdWith opens with a clear-cache
// prefix that drops phantom project-arm entries BEFORE the re-hydrate
// loop. The prefix must precede the existing `loadState` / `hydrateScopeFromState`
// calls so the rebuild never observes stale entries.
// ──────────────────────────────────────────────────────────────────────────

test("WR-01 Block E: event-router.ts::hydrateProjectScopeForCwdWith opens with a deleteParsedConfig prefix", async () => {
  // arrange
  const raw = await readTargetSource(EVENT_ROUTER_REL, "event-router.ts");

  // act
  // Locate the function body. The function is declared as
  // `async function hydrateProjectScopeForCwdWith(...) { ... }`.
  // Grab everything between the opening brace and the matching closing
  // brace via a forgiving regex (the function body has no nested braces
  // at depth > 1 in current source; if a future contributor adds a
  // block-statement inside, the regex still matches the first balanced
  // pair via the lazy `[\s\S]*?` and a tail anchor of `\n}`).
  const match = /async function hydrateProjectScopeForCwdWith[^{]*\{([\s\S]*?)\n\}/.exec(raw);
  assert.ok(
    match !== null,
    "event-router.ts: could not locate hydrateProjectScopeForCwdWith function body",
  );
  const body = match[1] ?? "";

  // assert
  // The WR-01 prefix must contain a delete-from-the-cache call.
  assert.match(
    body,
    /deleteParsedConfig\b/,
    "WR-01: hydrateProjectScopeForCwdWith must call deleteParsedConfig to drop phantom entries",
  );

  // The delete call must precede the load-state-then-rehydrate calls so
  // the phantom entries cannot leak past the re-hydrate path. Find the
  // first occurrence of each token and assert the delete comes first.
  const deleteIdx = body.search(/deleteParsedConfig\b/);
  const loadIdx = body.search(/loadState\(/);
  const hydrateIdx = body.search(/hydrateScopeFromState\(/);
  assert.ok(deleteIdx >= 0, "WR-01: delete call missing from function body");
  assert.ok(loadIdx < 0 || deleteIdx < loadIdx, "WR-01: deleteParsedConfig must precede loadState");
  assert.ok(
    hydrateIdx < 0 || deleteIdx < hydrateIdx,
    "WR-01: deleteParsedConfig must precede hydrateScopeFromState",
  );
});

// ──────────────────────────────────────────────────────────────────────────
// Block F: negative pin -- any orchestrators/plugin/*.ts that mutates the
// hooks-bridge parsed-config cache MUST also call rebuildRoutingTables in
// the same file. Defends against a future orchestrator silently widening
// the cache-mutation-without-rebuild surface.
// ──────────────────────────────────────────────────────────────────────────

test("WR-03 Block F: every orchestrators/plugin/*.ts that mutates the cache also calls rebuildRoutingTables", async () => {
  // arrange
  const orchestratorDir = path.join(REPO_ROOT, PLUGIN_ORCHESTRATORS_REL);
  const entries = await readdir(orchestratorDir);
  const tsFiles = entries.filter((e) => e.endsWith(".ts") && !e.endsWith(".test.ts"));

  // D-07-03: a walk is a legitimate way to reach a set with no fixed
  // membership, but a walk over zero files is a gate reporting success over
  // nothing. Prove the directory really yielded modules before concluding that
  // none of them broke the invariant.
  assert.ok(
    tsFiles.length > 0,
    `D-07-03: walked ${PLUGIN_ORCHESTRATORS_REL} and found no .ts files, so this block inspected nothing`,
  );

  // act
  const scanned: string[] = [];
  const missingRebuild: string[] = [];
  for (const file of tsFiles) {
    const filePath = path.join(orchestratorDir, file);
    const raw = await readFile(filePath, "utf8");

    // Identify cache-mutator call sites that are NOT inside import
    // statements. The regex matches a call expression `<symbol>(` that is
    // not preceded by `import ... ` on the same source line. We strip
    // import-statement lines first so the per-line check below stays
    // simple.
    const nonImportLines = raw.split("\n").filter((line) => !/^\s*import\b/.test(line));
    const nonImportText = nonImportLines.join("\n");

    const mutates =
      /\baddPluginConfigToCache\(/.test(nonImportText) ||
      /\bremovePluginConfigFromCache\(/.test(nonImportText);
    if (!mutates) {
      continue;
    }

    scanned.push(file);
    if (!/\brebuildRoutingTables\(/.test(nonImportText)) {
      missingRebuild.push(file);
    }
  }

  // assert
  assert.deepStrictEqual(
    missingRebuild,
    [],
    "WR-03 Block F: these orchestrators mutate the hooks-bridge parsed-config cache but do NOT call rebuildRoutingTables in the same file -- silent NFR-2 regression",
  );

  // Guard against a future refactor that moves the call sites elsewhere: the
  // scan MUST find at least the four files that wire the cache today
  // (uninstall, update-swap, which reinstall shares, enable-disable, and
  // install-disable-cascade).
  assert.ok(
    scanned.length >= 4,
    `WR-03 Block F: expected at least 4 orchestrators with cache mutations + rebuild; found ${String(scanned.length)}`,
  );
});

test("same-runtime reload makes every retained registration inert before argument access", async (t) => {
  // arrange
  const { root } = await createHermeticEnvironment(t, "hooks-lifecycle-generation-");
  const readRoots: string[] = [];
  const reader: HooksHydrationDeps = {
    loadState(extensionRoot: string): Promise<ExtensionState> {
      readRoots.push(extensionRoot);
      return Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
    },
    readHooksJson,
    readMcpServerNames: () => Promise.resolve([]),
    readSavedOptions: readNoSavedOptions,
  };
  const registrations: Array<{ readonly event: string; readonly handler: unknown }> = [];
  const messages: unknown[] = [];
  const pi = {
    on(event: string, handler: unknown): void {
      registrations.push({ event, handler });
    },
    sendMessage(message: unknown): void {
      messages.push(message);
    },
  } as ExtensionAPI;
  const runtime = createHooksRuntime();
  const hydration = createHooksHydration(runtime, reader);
  const factoryRoot = path.join(root, "factory");
  const projectRoot = path.join(root, "project");
  await hydration.registerHooksBridge(pi, { cwd: factoryRoot });
  await hydration.registerHooksBridge(pi, { cwd: factoryRoot });
  const staleRegistrations = registrations.slice(0, 20);
  const liveRegistrations = registrations.slice(20);
  const registrationOrder = [
    "session_start",
    "session_shutdown",
    "session_before_compact",
    "session_compact",
    "input",
    "input",
    "ui_prompt_start",
    "ui_prompt_end",
    "tool_call",
    "tool_execution_update",
    "tool_result",
    "before_agent_start",
    "message_start",
    "turn_start",
    "turn_end",
    "agent_end",
    "agent_before_settle",
    "agent_settled",
    "model_select",
    "input",
  ];
  const runtimeBefore = JSON.stringify({
    generation: runtime.currentGeneration(),
    cache: Array.from(runtime.parsedConfigEntries()),
    routes: Array.from(runtime.routingTableEntries()),
    promptPending: runtime.pendingPromptContextEntries(),
  });
  const readsBefore = [...readRoots];
  const forbiddenArgument = new Proxy(
    {},
    {
      get(target, property): never {
        void target;
        throw new Error(`stale callback read argument property ${String(property)}`);
      },
    },
  );

  // act
  for (const registration of staleRegistrations) {
    assert.strictEqual(typeof registration.handler, "function");
    const staleReturn = (registration.handler as (...args: unknown[]) => unknown)(
      forbiddenArgument,
      forbiddenArgument,
    );
    assert.strictEqual(await Promise.resolve(staleReturn), undefined);
  }

  const runtimeAfterStale = JSON.stringify({
    generation: runtime.currentGeneration(),
    cache: Array.from(runtime.parsedConfigEntries()),
    routes: Array.from(runtime.routingTableEntries()),
    promptPending: runtime.pendingPromptContextEntries(),
  });
  const liveSessionStart = liveRegistrations[0]?.handler;
  assert.strictEqual(typeof liveSessionStart, "function");
  const liveResult = await Promise.resolve(
    (liveSessionStart as (...args: unknown[]) => unknown)(
      { type: "session_start", reason: "startup" },
      {
        cwd: projectRoot,
        mode: "print",
        isProjectTrusted: () => true,
        sessionManager: { getSessionId: () => "lifecycle-session" },
      },
    ),
  );

  // assert
  assert.deepStrictEqual(
    registrations.map(({ event }) => event),
    [...registrationOrder, ...registrationOrder],
  );
  assert.deepStrictEqual(readRoots, [
    ...readsBefore,
    locationsFor("project", projectRoot).extensionRoot,
  ]);
  assert.strictEqual(runtimeAfterStale, runtimeBefore);
  assert.strictEqual(liveResult, undefined);
  assert.deepStrictEqual(messages, []);
});

test("D-RG9-01: same-runtime reload makes every retained idle clock site inert before argument access", async (t) => {
  // arrange
  const { root } = await createHermeticEnvironment(t, "hooks-lifecycle-idle-generation-");
  const events: string[] = [];
  const handlers: unknown[] = [];
  const pi = {
    on(event: string, handler: unknown): void {
      events.push(event);
      handlers.push(handler);
    },
  } as ExtensionAPI;
  const timerDelays: number[] = [];
  const idleNotification = {
    delayMs: 60_000,
    timer: (_fire: () => void, delayMs: number) => {
      timerDelays.push(delayMs);
      return () => undefined;
    },
    backgroundRuns: { backgroundRunning: () => false, onBackgroundIdle: () => () => undefined },
  };
  const hydration = createHooksHydration(createHooksRuntime(), {
    loadState: () => Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    readHooksJson,
    readMcpServerNames: () => Promise.resolve([]),
    readSavedOptions: readNoSavedOptions,
  });
  await hydration.registerHooksBridge(pi, { cwd: root, idleNotification });
  const firstCount = events.length;
  await hydration.registerHooksBridge(pi, { cwd: root, idleNotification });
  const refusesEveryRead = new Proxy({}, { get: (_target, key) => fail(key) });

  // act
  const staleReturns = await Promise.all(
    handlers
      .slice(0, firstCount)
      .map((handler) =>
        Promise.resolve(
          (handler as (...args: unknown[]) => unknown)(refusesEveryRead, refusesEveryRead),
        ),
      ),
  );

  // assert
  assert.deepStrictEqual(
    staleReturns,
    Array.from({ length: firstCount }, () => undefined),
  );
  assert.deepStrictEqual(events.slice(0, firstCount), events.slice(firstCount));
  assert.deepStrictEqual(events.slice(1, 5), [
    "agent_settled",
    "agent_start",
    "input",
    "session_shutdown",
  ]);
  assert.deepStrictEqual(timerDelays, []);
});

/** D-PO1-03: a reader of a store in which the user saved no option value. */
function readNoSavedOptions(): Promise<SavedOptions> {
  return Promise.resolve({ of: () => ({ kind: "none" }) });
}

function fail(key: string | symbol): never {
  throw new Error(`stale callback read argument property ${String(key)}`);
}
