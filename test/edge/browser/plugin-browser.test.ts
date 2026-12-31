// Unit tests for the PluginBrowser SelectList picker.
//
// Drives the browser with raw terminal bytes ("\r" = enter, "\x1b" = esc,
// "\x1b[A"/"\x1b[B" = up/down -- the same sequences matchesKey recognizes)
// and asserts render output + onSelect/onCancel transitions. A mock
// pluginLoader injects canned PluginNotificationMessage rows so no
// orchestrator/disk/network surface is exercised.

import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import {
  PluginBrowser,
  type MarketplaceEntry,
  type PickerResult,
  type PluginBrowserOptions,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { Theme } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { PluginNotificationMessage } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

// ─── fixtures ──────────────────────────────────────────────────────────────

const ENTER = "\r";
const ESC = "\x1b";
const DOWN = "\x1b[B";

/**
 * Identity theme: every fg/bg/bold call returns its text unchanged so render
 * output is plain ASCII and substring assertions are trivial. Cast through
 * `unknown` because the real `Theme` interface has many more members the
 * browser never touches.
 */
function identityTheme(): Theme {
  return {
    fg: (_color: string, text: string) => text,
    bg: (_color: string, text: string) => text,
    bold: (text: string) => text,
  } as unknown as Theme;
}

function noopTui(): { requestRender(): void } {
  return {
    requestRender(): void {
      // No case in this suite asserts a render-request count.
    },
  };
}

const marketplaces: readonly MarketplaceEntry[] = [
  {
    name: "official",
    scope: "user",
    pluginCount: 5,
    installedCount: 0,
    configurablePlugins: new Set<string>(),
    source: "github:anthropics/claude-plugins-official",
  },
  {
    name: "team-plugins",
    scope: "project",
    pluginCount: 0,
    installedCount: 0,
    configurablePlugins: new Set<string>(),
    source: "github:your-org/team-plugins",
  },
];

const officialPlugins: readonly PluginNotificationMessage[] = [
  {
    status: "installed",
    name: "installed-plug",
    dependencies: [],
    severity: "info",
    needsReload: false,
    version: "1.2.0",
  },
  { status: "available", name: "avail-plug" },
  { status: "unavailable", name: "unavail-plug", reasons: [] },
  { status: "disabled", name: "disabled-plug", severity: "info", needsReload: false },
  { status: "upgradable", name: "upgradable-plug", reasons: [], version: "2.0.0" },
];

/** Flush pending microtasks so the browser's async pluginLoader resolves. */
function flush(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function makeBrowser(
  onSelect: (result: PickerResult) => void,
  onCancel: () => void,
): PluginBrowser {
  return new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: (mp): Promise<readonly PluginNotificationMessage[]> => {
      if (mp.name === "official") {
        return Promise.resolve(officialPlugins);
      }

      return Promise.resolve([]);
    },
    onSelect,
    onCancel,
  });
}

function rendered(browser: PluginBrowser, width = 80): string {
  return browser.render(width).join("\n");
}

// ─── marketplace row (D-BG-1201) ───────────────────────────────────────────

const MARKETPLACE_ROW_CASES: readonly {
  readonly counts: Pick<MarketplaceEntry, "pluginCount" | "installedCount">;
  readonly description: string;
}[] = [
  { counts: { pluginCount: 2, installedCount: 0 }, description: "2 available -- github:a/b" },
  { counts: { pluginCount: 0, installedCount: 0 }, description: "0 available -- github:a/b" },
  { counts: { pluginCount: undefined, installedCount: 0 }, description: "github:a/b" },
  {
    counts: { pluginCount: 3, installedCount: 1 },
    description: "3 available • 1 installed -- github:a/b",
  },
  {
    counts: { pluginCount: undefined, installedCount: 1 },
    description: "1 installed -- github:a/b",
  },
];

for (const { counts, description } of MARKETPLACE_ROW_CASES) {
  test(`PluginBrowser :: describes the marketplace row as "${description}" (D-BG-1201)`, () => {
    // arrange
    const browser = new PluginBrowser({
      tui: noopTui(),
      theme: identityTheme(),
      marketplaces: [
        {
          name: "mp",
          scope: "user",
          source: "github:a/b",
          configurablePlugins: new Set<string>(),
          ...counts,
        },
      ],
      detailsLoader: () => Promise.resolve({}),
      pluginLoader: () => Promise.resolve([]),
      onSelect: () => undefined,
      onCancel: () => undefined,
    });

    // act
    const rows = browser.render(80);

    // assert
    assert.deepStrictEqual(rows, [
      "─".repeat(80),
      " Browse Claude Plugin Marketplaces".padEnd(80),
      `→ ${"mp [user]".padEnd(32)}${description}`,
      " ↑↓ navigate • enter open • esc cancel".padEnd(80),
      "─".repeat(80),
    ]);
  });
}

// ─── status projection, through the browser's own screens ──────────────────

const official: MarketplaceEntry = {
  name: "official",
  scope: "user",
  pluginCount: 1,
  installedCount: 0,
  configurablePlugins: new Set<string>(),
  source: "github:anthropics/claude-plugins-official",
};

/** A browser over one marketplace whose loader hands back exactly `rows`. */
function browserOverRows(
  rows: readonly PluginNotificationMessage[],
  options: Partial<PluginBrowserOptions> = {},
): PluginBrowser {
  return new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces: [official],
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: () => Promise.resolve(rows),
    onSelect: () => undefined,
    onCancel: () => undefined,
    ...options,
  });
}

/** One plugin row with its selection marker and column padding collapsed away. */
function pluginLine(browser: PluginBrowser, name: string): string {
  const line = rendered(browser)
    .split("\n")
    .find((candidate) => candidate.includes(name));
  assert.ok(line !== undefined, `no rendered row for ${name}`);
  return line.replace("→", "").replace(/\s+/g, " ").trim();
}

/** The action labels the actions screen offers, in order. */
function actionLabels(browser: PluginBrowser, name: string): string[] {
  return rendered(browser)
    .split("\n")
    .filter((line) => line.includes(`${name}@${official.name}`))
    .map(
      (line) =>
        line
          .replace("→", "")
          .trim()
          .split(/\s{2,}/)[0] ?? "",
    );
}

/**
 * Every status the injected loader may hand the browser, with the row its
 * plugins screen renders and the actions its action screen offers. The
 * transition statuses the list surface never produces are here because the
 * loader returns whatever `loadPluginListPayload` produced: they carry no tag
 * and no description, and offer `Info` alone.
 */
const STATUS_CASES = [
  {
    row: {
      status: "installed",
      name: "installed-row",
      dependencies: [],
      severity: "info",
      needsReload: false,
    },
    line: "[installed] installed-row installed",
    actions: ["Uninstall", "Disable", "Info"],
  },
  {
    row: {
      status: "updated",
      name: "updated-row",
      from: "1.0.0",
      to: "\x1b[31m2.0.0\n",
      dependencies: [],
      severity: "info",
      needsReload: false,
    },
    // `pluginVersion` reads the target version off an updated row, so the
    // description column carries it instead of a status phrase.
    line: "updated-row 2.0.0",
    actions: ["Info"],
  },
  {
    row: {
      status: "reinstalled",
      name: "reinstalled-row",
      dependencies: [],
      severity: "info",
      needsReload: false,
    },
    line: "reinstalled-row",
    actions: ["Info"],
  },
  {
    row: { status: "uninstalled", name: "uninstalled-row", severity: "info", needsReload: false },
    line: "uninstalled-row",
    actions: ["Info"],
  },
  {
    row: { status: "disabled", name: "disabled-row", severity: "info", needsReload: false },
    line: "[disabled] disabled-row disabled",
    actions: ["Enable", "Info"],
  },
  {
    row: { status: "configured", name: "configured-row", severity: "info", needsReload: true },
    line: "configured-row",
    actions: ["Info"],
  },
  {
    row: { status: "available", name: "available-row" },
    line: "[available] available-row not installed",
    actions: ["Install", "Info"],
  },
  {
    row: { status: "remote", name: "remote-row" },
    line: "[remote] remote-row not fetched",
    actions: ["Install", "Info"],
  },
  {
    row: { status: "unavailable", name: "unavailable-row", reasons: [] },
    line: "[unavailable] unavailable-row not installable",
    actions: ["Info"],
  },
  {
    row: { status: "partially-available", name: "partial-avail-row", reasons: [] },
    line: "[partial] partial-avail-row partially installable",
    actions: ["Install", "Info"],
  },
  {
    row: { status: "upgradable", name: "upgradable-row", reasons: [] },
    line: "[upgradable] upgradable-row update available",
    actions: ["Uninstall", "Disable", "Info"],
  },
  {
    row: { status: "partially-installed", name: "partial-inst-row", reasons: [] },
    line: "[partial] partial-inst-row partially installed",
    actions: ["Uninstall", "Disable", "Info"],
  },
  {
    row: { status: "partially-upgradable", name: "partial-upgr-row", reasons: [] },
    line: "[partial] partial-upgr-row partial update available",
    actions: ["Uninstall", "Disable", "Info"],
  },
  {
    row: { status: "failed", name: "failed-row", severity: "error", reasons: [] },
    line: "failed-row",
    actions: ["Info"],
  },
  {
    row: { status: "skipped", name: "skipped-row", reasons: [] },
    line: "skipped-row",
    actions: ["Info"],
  },
  {
    row: { status: "manual recovery", name: "manual-recovery-row", reasons: [] },
    line: "manual-recovery-row",
    actions: ["Info"],
  },
  {
    row: { status: "will install", name: "will-install-row" },
    line: "will-install-row",
    actions: ["Info"],
  },
  {
    row: { status: "will uninstall", name: "will-uninstall-row" },
    line: "will-uninstall-row",
    actions: ["Info"],
  },
  {
    row: { status: "will enable", name: "will-enable-row" },
    line: "will-enable-row",
    actions: ["Info"],
  },
  {
    row: { status: "will disable", name: "will-disable-row" },
    line: "will-disable-row",
    actions: ["Info"],
  },
  {
    row: { status: "will update", name: "will-update-row", from: "1.0.0", to: "1.1.0" },
    line: "will-update-row 1.1.0",
    actions: ["Info"],
  },
] as const satisfies readonly {
  row: PluginNotificationMessage;
  line: string;
  actions: readonly string[];
}[];

// A status the table does not drive leaves `UndrivenStatus` inhabited and makes
// this a compile error, so the table stays total over the plugin status union.
// The tuple wrappers stop the naked-`never` conditional from distributing.
type UndrivenStatus = Exclude<
  PluginNotificationMessage["status"],
  (typeof STATUS_CASES)[number]["row"]["status"]
>;
type StatusCasesAreTotal = [UndrivenStatus] extends [never] ? true : false;
void (true satisfies StatusCasesAreTotal);

for (const { row, line, actions } of STATUS_CASES) {
  test(`PluginBrowser :: renders the ${row.status} row as "${line}"`, async () => {
    // arrange
    const browser = browserOverRows([row]);
    const expectedLine = line;

    // act
    browser.handleInput(ENTER);
    await flush();

    // assert
    assert.strictEqual(pluginLine(browser, row.name), expectedLine);
  });

  test(`PluginBrowser :: offers ${actions.join(" / ")} for the ${row.status} row`, async () => {
    // arrange
    const browser = browserOverRows([row]);
    const expectedActions = [...actions];

    // act
    browser.handleInput(ENTER);
    await flush();
    browser.handleInput(ENTER);

    // assert
    assert.deepStrictEqual(actionLabels(browser, row.name), expectedActions);
  });
}

test("PluginBrowser :: reports an empty marketplace list rather than an empty frame", () => {
  // arrange
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces: [],
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: () => Promise.resolve([]),
    onSelect: () => undefined,
    onCancel: () => undefined,
  });
  const expectedNotice = "No matching commands";

  // act
  const out = rendered(browser);

  // assert
  assert.ok(out.includes(expectedNotice), out);
});

test("PluginBrowser :: shows a scroll position once the marketplaces outrun one screen", () => {
  // arrange
  const crowd: readonly MarketplaceEntry[] = Array.from({ length: 13 }, (_, index) => ({
    name: `mp-${index.toString()}`,
    scope: "user",
    pluginCount: 0,
    installedCount: 0,
    configurablePlugins: new Set<string>(),
    source: "github:acme/plugins",
  }));
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces: crowd,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: () => Promise.resolve([]),
    onSelect: () => undefined,
    onCancel: () => undefined,
  });
  const expectedPosition = "(1/13)";

  // act
  const out = rendered(browser);

  // assert
  assert.ok(out.includes(expectedPosition), out);
});

test("PluginBrowser :: invalidate delegates to the underlying container without throwing", () => {
  // arrange
  const browser = makeBrowser(
    () => undefined,
    () => undefined,
  );

  // act & assert
  assert.doesNotThrow(() => {
    browser.invalidate();
  });
});

// ─── screen-transition tests ───────────────────────────────────────────────

test("PluginBrowser :: opens on the marketplaces screen with title + entries", () => {
  // arrange
  const browser = makeBrowser(
    () => undefined,
    () => undefined,
  );

  // act
  const screen = rendered(browser);

  // assert
  assert.ok(screen.includes("Browse Claude Plugin Marketplaces"), screen);
  assert.ok(screen.includes("official"), screen);
  assert.ok(screen.includes("team-plugins"), screen);
});

test("PluginBrowser :: marketplaces -> plugins -> actions -> esc back to plugins -> esc back to marketplaces -> esc cancel", async () => {
  // arrange
  let cancelled = false;
  const browser = makeBrowser(
    () => undefined,
    () => {
      cancelled = true;
    },
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  const pluginsScreen = rendered(browser);
  browser.handleInput(ENTER);
  const actionsScreen = rendered(browser);
  browser.handleInput(ESC);
  const backToPluginsScreen = rendered(browser);
  browser.handleInput(ESC);
  const backToMarketplacesScreen = rendered(browser);
  browser.handleInput(ESC);

  // assert
  assert.ok(pluginsScreen.includes("Plugins in official"), pluginsScreen);
  assert.ok(pluginsScreen.includes("installed-plug"), pluginsScreen);
  assert.ok(actionsScreen.includes("Action: installed-plug @ official"), actionsScreen);
  assert.ok(actionsScreen.includes("Uninstall"), actionsScreen);
  assert.ok(actionsScreen.includes("Disable"), actionsScreen);
  assert.ok(actionsScreen.includes("Info"), actionsScreen);
  assert.ok(backToPluginsScreen.includes("Plugins in official"), backToPluginsScreen);
  assert.ok(
    backToMarketplacesScreen.includes("Browse Claude Plugin Marketplaces"),
    backToMarketplacesScreen,
  );
  assert.strictEqual(cancelled, true);
});

test("PluginBrowser :: available plugin offers Install -> Scope screen -> Project local commits project scope with local:true", async () => {
  // arrange
  let picked: PickerResult | null = null;
  const browser = makeBrowser(
    (selection) => {
      picked = selection;
    },
    () => undefined,
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  const actionsScreen = rendered(browser);
  browser.handleInput(ENTER);
  const scopeScreen = rendered(browser);
  browser.handleInput(ENTER);

  // assert
  assert.ok(actionsScreen.includes("Action: avail-plug @ official"), actionsScreen);
  assert.ok(actionsScreen.includes("Install"), actionsScreen);
  assert.ok(!actionsScreen.includes("Uninstall"), actionsScreen);
  assert.ok(scopeScreen.includes("Install avail-plug @ official: Select Scope"), scopeScreen);
  assert.ok(scopeScreen.includes("Project local"), scopeScreen);
  assert.ok(scopeScreen.includes("Project"), scopeScreen);
  assert.ok(scopeScreen.includes("User (global)"), scopeScreen);
  assert.deepStrictEqual(picked, {
    action: "install",
    plugin: "avail-plug",
    marketplace: "official",
    scope: "project",
    local: true,
  });
});

test("PluginBrowser :: available plugin offers Install -> Scope screen -> Project commits project scope without local", async () => {
  // arrange
  let picked: PickerResult | null = null;
  const browser = makeBrowser(
    (selection) => {
      picked = selection;
    },
    () => undefined,
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  browser.handleInput(ENTER);
  const scopeScreen = rendered(browser);
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);

  // assert
  assert.ok(scopeScreen.includes("Install avail-plug @ official: Select Scope"), scopeScreen);
  assert.deepStrictEqual(picked, {
    action: "install",
    plugin: "avail-plug",
    marketplace: "official",
    scope: "project",
  });
});

test("PluginBrowser :: available plugin offers Install -> Scope screen -> User (global) commits user scope", async () => {
  // arrange
  let picked: PickerResult | null = null;
  const browser = makeBrowser(
    (selection) => {
      picked = selection;
    },
    () => undefined,
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  browser.handleInput(ENTER);
  browser.handleInput(DOWN);
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(picked, {
    action: "install",
    plugin: "avail-plug",
    marketplace: "official",
    scope: "user",
  });
});

test("PluginBrowser :: scope screen names the config each choice installs into", async () => {
  // arrange
  const browser = makeBrowser(
    () => undefined,
    () => undefined,
  );
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);

  // act
  browser.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(
    rendered(browser, 200)
      .split("\n")
      .slice(2, 5)
      .map((line) =>
        line
          .replace("→", "")
          .trim()
          .split(/\s{2,}/),
      ),
    [
      [
        "Project local",
        "Install in the local config (.pi/claude-plugins.local.json, gitignored, this repo only)",
      ],
      [
        "Project",
        "Install in the base config (.pi/claude-plugins.json, for all collaborators on this repo)",
      ],
      [
        "User (global)",
        "Install in the user scope's base config (~/.pi/agent/claude-plugins.json, all projects)",
      ],
    ],
  );
});

test("PluginBrowser :: scope screen esc returns to actions screen", async () => {
  // arrange
  const browser = makeBrowser(
    () => undefined,
    () => undefined,
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  browser.handleInput(ENTER);
  const scopeScreen = rendered(browser);
  browser.handleInput(ESC);
  const actionsScreen = rendered(browser);

  // assert
  assert.ok(scopeScreen.includes("Select Scope"), scopeScreen);
  assert.ok(actionsScreen.includes("Action: avail-plug @ official"), actionsScreen);
});

test("PluginBrowser :: disabled plugin offers Enable; committing fires onSelect with action enable", async () => {
  // arrange
  let picked: PickerResult | null = null;
  const browser = makeBrowser(
    (selection) => {
      picked = selection;
    },
    () => undefined,
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(DOWN);
  browser.handleInput(DOWN);
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  const actionsScreen = rendered(browser);
  browser.handleInput(ENTER);

  // assert
  assert.ok(actionsScreen.includes("Action: disabled-plug @ official"), actionsScreen);
  assert.ok(actionsScreen.includes("Enable"), actionsScreen);
  assert.ok(!actionsScreen.includes("Install"), actionsScreen);
  assert.ok(!actionsScreen.includes("Uninstall"), actionsScreen);
  assert.deepStrictEqual(picked, {
    action: "enable",
    plugin: "disabled-plug",
    marketplace: "official",
    scope: "user",
  });
});

test("Configure options opens the disabled plugin in its marketplace scope", async () => {
  // arrange
  const selections: PickerResult[] = [];
  const browser = browserOverRows(
    [{ status: "disabled", name: "demo", severity: "info", needsReload: false }],
    {
      marketplaces: [
        {
          ...official,
          scope: "project",
          installedCount: 1,
          configurablePlugins: new Set(["demo"]),
        },
      ],
      onSelect: (selection) => {
        selections.push(selection);
      },
    },
  );

  // act
  await openActions(browser);
  browser.handleInput(DOWN);
  const screen = actionFrame(browser);
  browser.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(screen, [
    "Action: demo @ official",
    "Enable enable demo@official --scope project",
    "→ Configure options configure demo@official",
    "Info info demo@official --scope project",
  ]);
  assert.deepStrictEqual(selections, [
    { action: "configure", plugin: "demo", marketplace: "official", scope: "project" },
  ]);
});

test("PluginBrowser :: empty marketplace renders the (no plugins) placeholder", async () => {
  // arrange
  const browser = makeBrowser(
    () => undefined,
    () => undefined,
  );

  // act
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  await flush();
  const emptyScreen = rendered(browser);
  browser.handleInput(DOWN);
  browser.handleInput(ESC);
  const backScreen = rendered(browser);

  // assert
  assert.ok(emptyScreen.includes("Plugins in team-plugins"), emptyScreen);
  assert.ok(emptyScreen.includes("(no plugins)"), emptyScreen);
  assert.ok(backScreen.includes("Browse Claude Plugin Marketplaces"), backScreen);
});

test("PluginBrowser :: pluginLoader rejection renders the failure hint", async () => {
  // arrange
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: (): Promise<readonly PluginNotificationMessage[]> =>
      Promise.reject(new Error("boom")),
    onSelect: () => undefined,
    onCancel: () => undefined,
  });

  // act
  browser.handleInput(ENTER);
  await flush();
  const screen = rendered(browser);

  // assert
  assert.ok(screen.includes("Failed to load plugins"), screen);
  assert.ok(screen.includes("esc to go back"), screen);
});

test("PluginBrowser :: same-name marketplaces across scopes open their respective scope", async () => {
  // arrange
  const sameNameMarketplaces: readonly MarketplaceEntry[] = [
    {
      name: "community",
      scope: "user",
      pluginCount: 1,
      installedCount: 0,
      configurablePlugins: new Set<string>(),
      source: "github:user/community",
    },
    {
      name: "community",
      scope: "project",
      pluginCount: 2,
      installedCount: 0,
      configurablePlugins: new Set<string>(),
      source: "github:project/community",
    },
  ];
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces: sameNameMarketplaces,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: (mp): Promise<readonly PluginNotificationMessage[]> => {
      return Promise.resolve([
        {
          status: "available",
          name: `${mp.scope}-plug`,
        },
      ]);
    },
    onSelect: () => undefined,
    onCancel: () => undefined,
  });

  // act
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  await flush();
  const screen = rendered(browser);

  // assert
  assert.ok(screen.includes("Plugins in community [project]"), screen);
  assert.ok(screen.includes("project-plug"), screen);
});

test("PluginBrowser :: stale load race is cancelled when user navigates back to marketplaces", async () => {
  // arrange
  let resolveSlowLoad!: (rows: readonly PluginNotificationMessage[]) => void;
  const slowLoadPromise = new Promise<readonly PluginNotificationMessage[]>((resolve) => {
    resolveSlowLoad = resolve;
  });
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: () => slowLoadPromise,
    onSelect: () => undefined,
    onCancel: () => undefined,
  });

  // act
  browser.handleInput(ENTER);
  const loadingScreen = rendered(browser);
  browser.handleInput(ESC);
  const backScreen = rendered(browser);
  resolveSlowLoad([
    {
      status: "available",
      name: "late-plug",
    },
  ]);
  await flush();
  const settledScreen = rendered(browser);

  // assert
  assert.ok(loadingScreen.includes("loading…"), loadingScreen);
  assert.ok(backScreen.includes("Browse Claude Plugin Marketplaces"), backScreen);
  assert.ok(settledScreen.includes("Browse Claude Plugin Marketplaces"), settledScreen);
  assert.ok(!settledScreen.includes("late-plug"), settledScreen);
});

test("PluginBrowser :: stale load failure is cancelled when user navigates back to marketplaces", async () => {
  // arrange
  let rejectSlowLoad!: (err: Error) => void;
  const slowLoadPromise = new Promise<readonly PluginNotificationMessage[]>((_resolve, reject) => {
    rejectSlowLoad = reject;
  });
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: () => slowLoadPromise,
    onSelect: () => undefined,
    onCancel: () => undefined,
  });

  // act
  browser.handleInput(ENTER);
  const loadingScreen = rendered(browser);
  browser.handleInput(ESC);
  const backScreen = rendered(browser);
  rejectSlowLoad(new Error("late failure"));
  await flush();
  const settledScreen = rendered(browser);

  // assert
  assert.ok(loadingScreen.includes("loading…"), loadingScreen);
  assert.ok(backScreen.includes("Browse Claude Plugin Marketplaces"), backScreen);
  assert.ok(settledScreen.includes("Browse Claude Plugin Marketplaces"), settledScreen);
  assert.ok(!settledScreen.includes("Failed to load plugins"), settledScreen);
});

test("PluginBrowser :: non-install action preserves row-level scope on cross-scope installed row", async () => {
  // arrange
  let picked: PickerResult | null = null;
  const browser = new PluginBrowser({
    tui: noopTui(),
    theme: identityTheme(),
    marketplaces,
    detailsLoader: () => Promise.resolve({}),
    pluginLoader: (): Promise<readonly PluginNotificationMessage[]> => {
      return Promise.resolve([
        {
          status: "installed",
          name: "cross-scope-plug",
          scope: "project",
          version: "1.0.0",
          dependencies: [],
          severity: "info",
          needsReload: false,
        },
      ]);
    },
    onSelect: (selection) => {
      picked = selection;
    },
    onCancel: () => undefined,
  });

  // act
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(ENTER);
  browser.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(picked, {
    action: "uninstall",
    plugin: "cross-scope-plug",
    marketplace: "official",
    scope: "project",
  });
});

const alpha = { name: "alpha", status: "available" } as const;

async function openActions(browser: PluginBrowser): Promise<void> {
  browser.handleInput(ENTER);
  await flush();
  browser.handleInput(ENTER);
}

function actionFrame(browser: PluginBrowser, width = 80): string[] {
  return browser
    .render(width)
    .slice(1, -2)
    .map((line) => line.trim().replace(/ +/gu, " "));
}

for (const displayName of [undefined, "alpha", "\n\x1b[0m"]) {
  test(`shows the plugin name alone for display name ${JSON.stringify(displayName)}`, async () => {
    // arrange
    const browser = browserOverRows([
      { ...alpha, ...(displayName !== undefined && { displayName }) },
    ]);

    // act
    browser.handleInput(ENTER);
    await flush();
    const row = pluginLine(browser, "alpha");
    browser.handleInput(ENTER);
    await flush();

    // assert
    assert.equal(row, "[available] alpha not installed");
    assert.deepEqual(actionFrame(browser), [
      "Action: alpha @ official",
      "→ Install install alpha@official (choose scope next)",
      "Info info alpha@official --scope user",
    ]);
  });
}

test("shows clean row text immediately and keeps the selection when details arrive", async () => {
  // arrange
  const browser = browserOverRows(
    [
      {
        ...alpha,
        displayName: "Alpha\n\x1b[31mTools",
        version: "1\n\x1b[0m2",
        description: "From\n\x1b[0mrow",
      },
    ],
    {
      detailsLoader: () =>
        Promise.resolve({
          author: { name: "Ann\n\x1b[0mAuthor" },
          description: "From\n\x1b[0mdisk",
          homepage: "https://example.org",
          repository: "http://example.org/repo",
        }),
    },
  );

  // act
  browser.handleInput(ENTER);
  await flush();
  const row = pluginLine(browser, "Alpha Tools");
  browser.handleInput(ENTER);
  browser.handleInput(DOWN);
  const first = actionFrame(browser);
  await flush();

  // assert
  const heading = ["Action: Alpha Tools", "alpha@official", "Version: 1 2"];
  const actions = [
    "Install install alpha@official (choose scope next)",
    "→ Info info alpha@official --scope user",
  ];
  assert.equal(row, "[available] Alpha Tools 1 2");
  assert.deepEqual(first, [...heading, "From row", ...actions]);
  assert.deepEqual(actionFrame(browser), [
    ...heading,
    "Author: Ann Author",
    "From disk",
    "Homepage: https://example.org/",
    "Repository: http://example.org/repo",
    ...actions,
  ]);
});

for (const [details, lines] of [
  [{ author: { name: "Ann" } }, ["Author: Ann"]],
  [{ description: "Format." }, ["Format."]],
  [{ homepage: "https://example.org" }, ["Homepage: https://example.org/"]],
  [{ repository: "https://example.org/repo" }, ["Repository: https://example.org/repo"]],
  [{ homepage: "javascript:alert(1)", repository: "http://user@example.org" }, []],
  [{ homepage: "https://:password@example.org", repository: "bad\n\x1b[0mlink" }, []],
] as const) {
  test(`shows only safe details for ${JSON.stringify(details)}`, async () => {
    // arrange
    const browser = browserOverRows([alpha], { detailsLoader: () => Promise.resolve(details) });

    // act
    await openActions(browser);
    await flush();

    // assert
    assert.deepEqual(actionFrame(browser).slice(1, -2), lines);
  });
}

test("a failed details read leaves the actions and logs once", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const browser = browserOverRows([alpha], {
    detailsLoader: () => Promise.reject(new Error("offline")),
  });

  // act
  await openActions(browser);
  await flush();

  // assert
  assert.deepEqual(logged, ["[browser] details load failed for alpha@official: offline"]);
  assert.deepEqual(actionFrame(browser), [
    "Action: alpha @ official",
    "→ Install install alpha@official (choose scope next)",
    "Info info alpha@official --scope user",
  ]);
});

for (const [destination, keys] of [
  ["plugins", [ESC]],
  ["install scope", [ENTER]],
  ["another plugin", [ESC, DOWN, ENTER]],
  ["info", [DOWN, ENTER]],
] as const) {
  test(`drops late details after choosing ${destination}`, async (t) => {
    // arrange
    let finish!: (details: { description: string }) => void;
    const pending = new Promise<{ description: string }>((resolve) => {
      finish = resolve;
    });
    const requestRender = t.mock.fn();
    const browser = browserOverRows([alpha, { ...alpha, name: "beta" }], {
      tui: { requestRender },
      detailsLoader: (_mp, plugin) =>
        plugin === "alpha" ? pending : Promise.resolve({ description: "Beta" }),
    });
    await openActions(browser);
    for (const key of keys) {
      browser.handleInput(key);
    }

    await flush();
    const screen = rendered(browser);
    const requests = requestRender.mock.callCount();

    // act
    finish({ description: "Alpha" });
    await flush();

    // assert
    assert.equal(rendered(browser), screen);
    assert.equal(requestRender.mock.callCount(), requests);
  });
}

test("the second identical label selects the second plugin", async (t) => {
  // arrange
  const onSelect = t.mock.fn((selection: PickerResult) => selection);
  const browser = browserOverRows(
    ["alpha", "beta"].map((name) => ({ ...alpha, name, displayName: "Tools" })),
    { onSelect },
  );
  browser.handleInput(ENTER);
  await flush();

  // act
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);
  await flush();
  const frame = actionFrame(browser);
  browser.handleInput(DOWN);
  browser.handleInput(ENTER);

  // assert
  assert.deepEqual(frame, [
    "Action: Tools",
    "beta@official",
    "→ Install install beta@official (choose scope next)",
    "Info info beta@official --scope user",
  ]);
  assert.deepEqual(
    onSelect.mock.calls.map((call) => call.arguments),
    [[{ plugin: "beta", marketplace: "official", scope: "user", action: "info" }]],
  );
});

for (const length of [100, 101]) {
  test(`limits short fields of ${length} characters and omits overlong links`, async () => {
    // arrange
    const text = "A".repeat(length);
    const link = "https://example.org/".padEnd(length + 50, "a");
    const browser = browserOverRows([{ ...alpha, displayName: text, version: text }], {
      detailsLoader: () =>
        Promise.resolve({ author: { name: text }, homepage: link, repository: link }),
    });

    // act
    await openActions(browser);
    await flush();

    // assert
    const shown = "A".repeat(100);
    assert.deepEqual(actionFrame(browser, 200).slice(0, -2), [
      `Action: ${shown}`,
      "alpha@official",
      `Version: ${shown}`,
      `Author: ${shown}`,
      ...(length === 100 ? [`Homepage: ${link}`, `Repository: ${link}`] : []),
    ]);
  });
}

for (const count of [6, 7]) {
  test(`wraps a single word of ${count} lines again after a resize`, async () => {
    // arrange
    const description = "x".repeat(78 * count);
    const browser = browserOverRows([{ ...alpha, description }]);

    // act
    await openActions(browser);
    await flush();
    const frames = [80, 40, 200].map((width) =>
      actionFrame(browser, width)
        .slice(1, -2)
        .map((line) => stripVTControlCharacters(line)),
    );

    // assert
    const full = "x".repeat(78);
    assert.deepEqual(frames[0], [
      full,
      full,
      full,
      full,
      full,
      count === 6 ? full : "x".repeat(75) + "...",
    ]);
    assert.deepEqual(frames[1], [...Array<string>(5).fill("x".repeat(38)), "x".repeat(35) + "..."]);
    assert.deepEqual(frames[2], ["x".repeat(198), "x".repeat(198), description.slice(396)]);
  });
}

test("the title and both actions fit in an 80 by 24 terminal with long details", async () => {
  // arrange
  const browser = browserOverRows(
    [
      {
        ...alpha,
        displayName: "Alpha Tools",
        version: "1.0.0",
        description: "Formats code on every save. ".repeat(30),
      },
    ],
    {
      detailsLoader: () =>
        Promise.resolve({
          author: { name: "Ann Author" },
          homepage: "https://example.com/alpha",
          repository: "https://github.com/acme/alpha",
        }),
    },
  );

  // act
  await openActions(browser);
  await flush();
  const lines = actionFrame(browser);

  // assert
  assert.ok(browser.render(80).length <= 24);
  assert.equal(lines[0], "Action: Alpha Tools");
  assert.match(stripVTControlCharacters(lines[9] ?? ""), /\.\.\.$/u);
  assert.deepEqual(lines.slice(-4), [
    "Homepage: https://example.com/alpha",
    "Repository: https://github.com/acme/alpha",
    "→ Install install alpha@official (choose scope next)",
    "Info info alpha@official --scope user",
  ]);
});
