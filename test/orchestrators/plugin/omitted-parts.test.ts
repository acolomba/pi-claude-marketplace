import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  resolutionFor,
  resolveStrict,
} from "../../../extensions/pi-claude-marketplace/domain/plugin-resolver.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  lenientHookEntries,
  omitsMore,
  omittedHookEntries,
  shownHookEntries,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/omitted-parts.ts";
import { getPluginInfo } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { captureTuiPresentations } from "../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { mergeMarketplaceIntoState } from "../../edge/handlers/marketplace-seed.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { noStatusReaders } from "../../platform/mcp-status-seed.ts";
import { runWithSoftDeps } from "../../shared/notification-run-seeds.ts";

import type { ActiveMcpImplementation } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { MaterializablePlugin } from "../../../extensions/pi-claude-marketplace/domain/resolver-types.ts";
import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { PluginInfoRow } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type Candidate = Parameters<typeof omitsMore>[0];
type DroppedHook = NonNullable<MaterializablePlugin["droppedHooks"]>[number];

const event = (name: string): DroppedHook => ({ kind: "event", event: name });
const group = (matcher: string): DroppedHook => ({
  kind: "group",
  event: "PreToolUse",
  matcher,
  cond: "unmapped-tool",
});

const whole: Candidate = { name: "app", unsupported: [] };
const oneHook: Candidate = {
  name: "app",
  unsupported: ["hooks"],
  hooksValue: {},
  droppedHooks: [event("ConfigChange")],
};
const oneServer: Candidate = {
  name: "app",
  unsupported: ["mcpServers"],
  droppedMcpServers: [{ server: "live", feature: "ws" }],
};

function row(
  reasons: PluginInfoRow["reasons"] = [],
  components: Extract<PluginInfoRow, { componentsResolved: true }>["components"] = {},
): PluginInfoRow {
  return {
    status: "partially-available",
    name: "app",
    reasons,
    componentsResolved: true,
    components,
  };
}

const hookRow = row(["unsupported hooks"], {
  hooks: [
    { event: "Stop" },
    { kind: "lenient", event: "ConfigChange", supported: false },
    { kind: "lenient", event: "PreToolUse", supported: false, matcher: "Foo" },
  ],
});
const serverRow = row(["unsupported mcp"], {
  mcp: [
    { name: "plugin:app:files" },
    { name: "plugin:app:live", registeredName: "plugin_app_live_", unsupportedFeature: "ws" },
  ],
});

describe("omitsMore", () => {
  for (const [title, candidate, shown, expected] of [
    ["nothing left out, and no row", whole, undefined, false],
    ["a hook left out, and no row", oneHook, undefined, true],
    ["a hook left out, and a row without parts", oneHook, row(), true],
    [
      "a hook left out, and a row whose parts nobody read",
      oneHook,
      { status: "remote", name: "app", reasons: ["unsupported hooks"], componentsResolved: false },
      true,
    ],
    ["the hook that the row names", oneHook, hookRow, false],
    ["nothing left out, and a row that names a hook", whole, hookRow, false],
    [
      "one more event",
      { ...oneHook, droppedHooks: [event("ConfigChange"), event("CwdChanged")] },
      hookRow,
      true,
    ],
    [
      "an event that the row names as a hook that runs",
      { ...oneHook, droppedHooks: [event("Stop")] },
      hookRow,
      true,
    ],
    [
      "the matcher that the row names",
      { ...oneHook, droppedHooks: [group("Foo")] },
      hookRow,
      false,
    ],
    [
      "another matcher of an event that the row names",
      { ...oneHook, droppedHooks: [group("Bar")] },
      hookRow,
      true,
    ],
    ["the server that the row names", oneServer, serverRow, false],
    [
      "another server",
      { ...oneServer, droppedMcpServers: [{ server: "files", feature: "ws" }] },
      serverRow,
      true,
    ],
    [
      "the same server for another feature",
      { ...oneServer, droppedMcpServers: [{ server: "live", feature: "sse" }] },
      serverRow,
      true,
    ],
    ["another reason", { name: "app", unsupported: ["lspServers"] }, hookRow, true],
    ["the reason of the row", { name: "app", unsupported: ["lspServers"] }, row(["lsp"]), false],
    [
      "a row with no reasons at all",
      { name: "app", unsupported: ["lspServers"] },
      { status: "available", name: "app", componentsResolved: true, components: {} },
      true,
    ],
  ] satisfies readonly (readonly [string, Candidate, PluginInfoRow | undefined, boolean])[]) {
    test(`PBL-07: answers ${String(expected)} for ${title}`, () => {
      // act
      const answer = omitsMore(candidate, shown);

      // assert
      assert.strictEqual(answer, expected);
    });
  }
});

/** Writes `files` as the plugin `app` of the marketplace `mp` and returns the root of both. */
async function seedPlugin(cwd: string, files: Readonly<Record<string, string>>): Promise<string> {
  const { extensionRoot } = locationsFor("user", cwd);
  const marketplaceRoot = path.join(extensionRoot, "marketplaces", "mp");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const manifest = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: [{ name: "app", source: "./app" }],
  });
  const written = Object.entries(files).map(([name, text]) => [
    path.join(marketplaceRoot, "app", name),
    text,
  ]);
  for (const [file = "", text = ""] of [[manifestPath, manifest], ...written]) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  }

  await mergeMarketplaceIntoState(extensionRoot, "mp", {
    name: "mp",
    scope: "user",
    source: pathSource("./mp-src"),
    addedFromCwd: cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: manifest,
    plugins: {},
  });
  return marketplaceRoot;
}

/** The row of the offer as the browser gets it. */
async function offerRow(
  cwd: string,
  mcpImplementation: ActiveMcpImplementation,
): Promise<PluginInfoRow> {
  const run = runWithSoftDeps({
    piSubagentsLoaded: true,
    mcpImplementation,
    workflowEngineLoaded: true,
  });
  const ctx: NotificationContext = {
    mode: "tui",
    hasUI: true,
    ui: {
      notify() {
        assert.fail("a captured row reaches no notice");
      },
    },
  };
  const [item] = await captureTuiPresentations(ctx, run, (captured) =>
    getPluginInfo({
      ctx,
      run: captured,
      marketplace: "mp",
      plugin: "app",
      scope: "user",
      cwd,
      offerOnly: true,
      mcpStatus: noStatusReaders(),
      projectTrusted: true,
    }),
  );
  assert.ok(item?.presentation.kind === "plugin-info");
  return item.presentation.message.plugin;
}

const hooksJson = (hooks: unknown): string => JSON.stringify({ hooks });
const handler = { type: "command", command: "true" };
const skill = "---\nname: hello\ndescription: Says hello.\n---\nHello.\n";

describe("the row of info and the candidate of one plugin", () => {
  for (const [title, files, implementation, more] of [
    [
      "an event",
      {
        "hooks/hooks.json": hooksJson({
          Stop: [{ hooks: [handler] }],
          ConfigChange: [{ hooks: [handler] }],
        }),
      },
      "adapter",
      {},
    ],
    [
      "every event of the plugin",
      { "hooks/hooks.json": hooksJson({ ConfigChange: [{ hooks: [handler] }] }) },
      "adapter",
      {},
    ],
    [
      "a matcher group",
      {
        "hooks/hooks.json": hooksJson({
          PreToolUse: [
            { matcher: "Bash", hooks: [handler] },
            { matcher: "(", hooks: [handler] },
          ],
        }),
      },
      "adapter",
      {},
    ],
    [
      "a matcher with a control character",
      {
        "hooks/hooks.json": hooksJson({
          PreToolUse: [
            { matcher: "Bash", hooks: [handler] },
            { matcher: "(\n", hooks: [handler] },
          ],
        }),
      },
      "adapter",
      {},
    ],
    [
      "a single handler",
      {
        "hooks/hooks.json": hooksJson({
          PreToolUse: [{ matcher: "Bash", hooks: [handler, { type: "unheard-of" }] }],
        }),
      },
      "adapter",
      {},
    ],
    [
      "a hook of a skill",
      {
        "skills/hello/SKILL.md": skill.replace(
          "---\nHello.",
          "hooks:\n  ConfigChange:\n    - hooks:\n        - type: command\n          command: 'true'\n---\nHello.",
        ),
      },
      "adapter",
      {},
    ],
    ...(["adapter", "builtin", "none"] as const).map(
      (implementation) =>
        [
          `a server with ${implementation}`,
          { ".mcp.json": JSON.stringify({ mcpServers: { live: { type: "ws", url: "ws://x/" } } }) },
          implementation,
          {},
        ] as const,
    ),
    [
      "an MCP tool hook that only the built-in MCP leaves out",
      {
        "hooks/hooks.json": hooksJson({
          PreToolUse: [
            { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
          ],
        }),
      },
      "builtin",
      {},
    ],
    [
      "a server that only the built-in MCP leaves out",
      { ".mcp.json": JSON.stringify({ mcpServers: { live: { type: "sse", url: "http://x/" } } }) },
      "builtin",
      {},
    ],
    ["an LSP server", { ".lsp.json": JSON.stringify({ go: { command: "gopls" } }) }, "adapter", {}],
    ["an output style", { "output-styles/loud.md": "Loud.\n" }, "adapter", {}],
    [
      "an option without a value",
      {},
      "adapter",
      {
        userConfig: {
          token: { type: "string", title: "Token", description: "It.", required: true },
        },
      },
    ],
  ] satisfies readonly (readonly [
    string,
    Readonly<Record<string, string>>,
    ActiveMcpImplementation,
    object,
  ])[]) {
    test(`PBL-07: name the same parts for ${title}`, async () => {
      await withHermeticEnvironment("omitted-parts-", async ({ cwd }) => {
        // arrange
        const marketplaceRoot = await seedPlugin(cwd, {
          "skills/hello/SKILL.md": skill,
          ".claude-plugin/plugin.json": JSON.stringify({ name: "app", version: "2.0.0", ...more }),
          ...files,
        });
        const resolved = await resolveStrict(
          { name: "app", source: "./app" },
          { marketplaceRoot, marketplaceName: "mp", marketplaceSource: pathSource("./mp-src") },
        );
        assert.ok(resolved.state !== "unavailable");
        const candidate = resolutionFor(resolved, implementation);

        // act
        const shown = await offerRow(cwd, implementation);

        // assert
        assert.deepStrictEqual(
          { nobodyRead: omitsMore(candidate, undefined), shown: omitsMore(candidate, shown) },
          { nobodyRead: !("userConfig" in more), shown: false },
        );
      });
    });
  }
});

test("INFO-05: flags each declared event by whether Pi runs it", () => {
  // act
  const entries = lenientHookEntries(["Stop", "ConfigChange"]);

  // assert
  assert.deepStrictEqual(entries, [
    { kind: "lenient", event: "Stop", supported: true },
    { kind: "lenient", event: "ConfigChange", supported: false },
  ]);
});

describe("omittedHookEntries", () => {
  test("PHOOK-05: gives one entry for the dropped handlers of one matcher group", () => {
    // act
    const entries = omittedHookEntries({
      hooksValue: {},
      droppedHooks: [event("ConfigChange"), group("Foo"), group("Foo")],
    });

    // assert
    assert.deepStrictEqual(entries, [
      { kind: "lenient", event: "ConfigChange", supported: false },
      { kind: "lenient", event: "PreToolUse", supported: false, matcher: "Foo" },
    ]);
  });

  test("HSRC-05: gives the declared events of a plugin that stages no hook, then those of its skills", () => {
    // act
    const entries = omittedHookEntries({
      hooksDeclaredEvents: ["ConfigChange"],
      droppedHooks: [event("ConfigChange"), event("CwdChanged"), event("Invented")],
    });

    // assert
    assert.deepStrictEqual(entries, [
      { kind: "lenient", event: "ConfigChange", supported: false },
      { kind: "lenient", event: "CwdChanged", supported: false },
    ]);
  });

  test("HSRC-05: gives nothing for a plugin without hooks", () => {
    // act
    const entries = omittedHookEntries({});

    // assert
    assert.deepStrictEqual(entries, []);
  });
});

test("D-RG2-02: escapes what the plugin wrote into its hooks", () => {
  // act
  const entries = shownHookEntries([
    { kind: "lenient", event: "a\nb", supported: false },
    { kind: "lenient", event: "PreToolUse", supported: false, matcher: "a\nb" },
    { event: "PreToolUse", matcher: "a\nb" },
    { event: "Stop" },
  ]);

  // assert
  assert.deepStrictEqual(entries, [
    { kind: "lenient", event: String.raw`a\u{a}b`, supported: false },
    { kind: "lenient", event: "PreToolUse", supported: false, matcher: String.raw`a\u{a}b` },
    { event: "PreToolUse", matcher: String.raw`a\u{a}b` },
    { event: "Stop" },
  ]);
});
