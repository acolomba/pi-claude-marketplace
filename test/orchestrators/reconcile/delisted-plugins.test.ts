import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { inspect } from "node:util";

import { savedOptionsIn } from "../../../extensions/pi-claude-marketplace/domain/option-stores.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  optionFaultReasonsOf,
  refusedOptionSentences,
  reportDeclarerFailure,
  reportDelistedPlugins,
  reportRefusedMarketplaces,
  reportRefusedOptions,
  reportUnreadableDeclarer,
  unreadableOptionsCause,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { optionOwnerOf } from "../../../extensions/pi-claude-marketplace/persistence/option-owner.ts";
import { readSavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { CauseListError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type {
  MarketplaceManifest,
  MarketplaceManifestDocument,
} from "../../../extensions/pi-claude-marketplace/domain/manifest.ts";
import type {
  SavedPluginOptions,
  SavedSecrets,
} from "../../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { UserConfigSchema } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type { ScopeReadResult } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import type { SavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";

type PluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];
type MarketplaceRecord = ExtensionState["marketplaces"][string];

const ROOT = path.join(tmpdir(), "delisted-plugins-scope");

function pluginRecord(enabled: boolean): PluginRecord {
  return {
    version: "1.0.0",
    resolvedSource: path.join(ROOT, "plugins", "x"),
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { workflows: [], skills: [], prompts: [], agents: [], mcpServers: [], hooks: [] },
    enabled,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
}

/** A marketplace record whose plugins are enabled unless named in `disabled`. */
function marketplaceRecord(
  name: string,
  plugins: readonly string[],
  disabled: readonly string[] = [],
): MarketplaceRecord {
  const root = path.join(ROOT, name);
  return {
    name,
    scope: "project",
    source: pathSource(`./${name}`),
    addedFromCwd: ROOT,
    manifestPath: path.join(root, ".claude-plugin", "marketplace.json"),
    marketplaceRoot: root,
    plugins: Object.fromEntries(
      plugins.map((plugin) => [plugin, pluginRecord(!disabled.includes(plugin))]),
    ),
    lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
  };
}

function stateOf(...marketplaces: readonly MarketplaceRecord[]): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: Object.fromEntries(marketplaces.map((mp) => [mp.name, mp])),
  };
}

function manifestListing(name: string, plugins: readonly string[]): MarketplaceManifest {
  return {
    name,
    owner: { name: "fixtures" },
    plugins: plugins.map((plugin) => ({ name: plugin, source: `./${plugin}` })),
  };
}

/** One manifest per recorded `manifestPath`; an unnamed path fails to load. */
function manifestLoader(
  answers: Readonly<Record<string, MarketplaceManifest>>,
  leftOutEntries = 0,
): (manifestPath: string) => Promise<MarketplaceManifestDocument> {
  return (manifestPath) => {
    const answer = answers[manifestPath];
    return answer === undefined
      ? Promise.reject(new Error(`cannot load ${manifestPath}`))
      : Promise.resolve({ manifest: answer, comparisonJson: "", leftOutEntries });
  };
}

function delistedRow(marketplace: string, plugin: string): PerEntryOutcome {
  return {
    kind: "plugin-declarer-unreadable",
    scope: "project",
    marketplace,
    plugin,
    reason: "not in manifest",
    cause: new Error(`Plugin "${plugin}" not found in marketplace "${marketplace}"`),
  };
}

const LOOKALIKE_REFUSAL =
  'Claude Code refuses the marketplace name "tools": it looks like one of Anthropic\'s own';

function refusedRow(marketplace: string, plugin: string, refusal: string): PerEntryOutcome {
  return {
    kind: "plugin-declarer-unreadable",
    scope: "project",
    marketplace,
    plugin,
    reason: "invalid manifest",
    cause: new Error(refusal),
  };
}

describe("reportRefusedMarketplaces", () => {
  test("D-PL5-28: every enabled plugin of a refused marketplace gets an invalid-manifest warning", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app", "lib"]);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportRefusedMarketplaces(
      "project",
      stateOf(tools),
      outcomes,
      manifestLoader({
        [tools.manifestPath]: manifestListing("claude-plugins-v2", ["app", "lib"]),
      }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      refusedRow("tools", "app", LOOKALIKE_REFUSAL),
      refusedRow("tools", "lib", LOOKALIKE_REFUSAL),
    ]);
  });

  test("D-PL5-28: a disabled plugin of a refused marketplace gets no warning", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app", "paused"], ["paused"]);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportRefusedMarketplaces(
      "project",
      stateOf(tools),
      outcomes,
      manifestLoader({ [tools.manifestPath]: manifestListing("claude-plugins-v2", ["app"]) }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [refusedRow("tools", "app", LOOKALIKE_REFUSAL)]);
  });

  test("D-PL5-28: a plugin this pass already reported gets no refused-marketplace row", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app", "lib"]);
    const failed: PerEntryOutcome = {
      kind: "plugin-declarer-unreadable",
      scope: "project",
      marketplace: "tools",
      plugin: "app",
      reason: "unreadable manifest",
      cause: new Error("cannot read the dependencies of app@tools"),
    };
    const outcomes: PerEntryOutcome[] = [failed];

    // act
    await reportRefusedMarketplaces(
      "project",
      stateOf(tools),
      outcomes,
      manifestLoader({
        [tools.manifestPath]: manifestListing("claude-plugins-v2", ["app", "lib"]),
      }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [failed, refusedRow("tools", "lib", LOOKALIKE_REFUSAL)]);
  });

  test("D-PL5-28: a marketplace Claude Code accepts reports nothing", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app"]);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportRefusedMarketplaces(
      "project",
      stateOf(tools),
      outcomes,
      manifestLoader({ [tools.manifestPath]: manifestListing("tools", ["app"]) }),
    );

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("D-PL5-28: a record under a reserved name is refused even when its manifest fails to load", async () => {
    // arrange
    const official = marketplaceRecord("claude-plugins-official", ["app"]);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportRefusedMarketplaces("project", stateOf(official), outcomes, manifestLoader({}));

    // assert
    assert.deepStrictEqual(outcomes, [
      refusedRow(
        "claude-plugins-official",
        "app",
        "Marketplace \"claude-plugins-official\" is registered from an untrusted source: The name 'claude-plugins-official' is reserved for official Anthropic marketplaces and can only be used with GitHub sources from the 'anthropics' organization. To fix it, remove the marketplace and re-add it from the official source.",
      ),
    ]);
  });
});

describe("reportDelistedPlugins", () => {
  for (const [target, note] of [
    ["new", 'Renamed to "new"'],
    [null, "Removed"],
  ] as const) {
    test(`the warning names the holder when the catalog says ${note}`, async () => {
      // arrange
      const tools = marketplaceRecord("tools", ["gone", "lib"]);
      const outcomes: PerEntryOutcome[] = [];
      const change = {
        marketplace: "tools",
        from: "gone",
        installed: true,
        reasons: ["removed from marketplace"],
      } as const;

      // act
      await reportDelistedPlugins(
        "project",
        {
          state: stateOf(tools),
          catalogChanges: [change, { ...change, from: "lib", neededBy: "app@tools" }],
        },
        outcomes,
        manifestLoader({
          [tools.manifestPath]: {
            ...manifestListing("tools", ["new"]),
            renames: { lib: target, gone: null },
          },
        }),
      );

      // assert
      const action = target ? note + " in" : note + " from";
      assert.deepEqual(outcomes, [
        {
          ...delistedRow("tools", "lib"),
          cause: new Error(
            `${action} the "tools" marketplace. "app@tools" still needs "lib", so it stays`,
          ),
        },
      ]);
    });
  }

  for (const [renames, leftOutEntries, expected] of [
    [{ app: "new" }, 0, 'Renamed to "new" in the "tools" marketplace'],
    [{ app: null }, 0, 'Removed from the "tools" marketplace'],
    [{}, 0, 'Removed from the "tools" marketplace'],
    [{}, 1, 'Plugin "app" not found in marketplace "tools"'],
  ] as const) {
    test(`warns for ${JSON.stringify(renames)} with ${leftOutEntries} omissions`, async () => {
      // arrange
      const tools = marketplaceRecord("tools", ["app"]);
      const outcomes: PerEntryOutcome[] = [];
      const load = manifestLoader(
        {
          [tools.manifestPath]: {
            ...manifestListing("tools", ["new"]),
            renames,
            forceRemoveDeletedPlugins: true,
          },
        },
        leftOutEntries,
      );

      // act
      await reportDelistedPlugins("project", { state: stateOf(tools) }, outcomes, load);

      // assert
      assert.deepEqual(outcomes, [{ ...delistedRow("tools", "app"), cause: new Error(expected) }]);
    });
  }

  test("REC-05 / DLS-01: every enabled record its loaded manifest does not list gets a not-in-manifest warning", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app", "lib", "paused"], ["paused"]);
    const kit = marketplaceRecord("kit", ["gone"]);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportDelistedPlugins(
      "project",
      { state: stateOf(tools, kit) },
      outcomes,
      manifestLoader({
        [tools.manifestPath]: manifestListing("tools", ["lib"]),
        [kit.manifestPath]: manifestListing("kit", []),
      }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [delistedRow("tools", "app"), delistedRow("kit", "gone")]);
  });

  test("REC-05: a marketplace whose manifest fails to load reports nothing", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app"]);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportDelistedPlugins("project", { state: stateOf(tools) }, outcomes, manifestLoader({}));

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("RECON-04: a plugin this pass already reported gets no delisted row", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app", "lib"]);
    const unreadable: PerEntryOutcome = {
      kind: "plugin-declarer-unreadable",
      scope: "project",
      marketplace: "tools",
      plugin: "app",
      reason: "not in manifest",
      cause: new Error("cannot read the dependencies of app@tools"),
    };
    const outcomes: PerEntryOutcome[] = [unreadable];

    // act
    await reportDelistedPlugins(
      "project",
      { state: stateOf(tools) },
      outcomes,
      manifestLoader({ [tools.manifestPath]: manifestListing("tools", []) }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [unreadable, delistedRow("tools", "lib")]);
  });

  test("D-08: a delisted plugin this pass disabled gets no delisted row", async () => {
    // arrange
    const tools = marketplaceRecord("tools", ["app", "lib", "kit"]);
    const disabled: PerEntryOutcome = {
      kind: "plugin-disabled",
      scope: "project",
      marketplace: "tools",
      plugin: "app",
    };
    const held: PerEntryOutcome = {
      kind: "plugin-dependency-disabled",
      scope: "project",
      marketplace: "tools",
      plugin: "lib",
      reasons: ["dependency unsatisfied"],
      cause: new Error('Install "base@tools" first, or uninstall "lib@tools"'),
    };
    const outcomes: PerEntryOutcome[] = [disabled, held];

    // act
    await reportDelistedPlugins(
      "project",
      { state: stateOf(tools) },
      outcomes,
      manifestLoader({ [tools.manifestPath]: manifestListing("tools", []) }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [disabled, held, delistedRow("tools", "kit")]);
  });

  test("REC-05: a pristine scope with no state reports nothing", async () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportDelistedPlugins("project", {}, outcomes, manifestLoader({}));

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("REC-05: the production manifest load reads the marketplace manifest off disk", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(tmpdir(), "delisted-plugins-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const tools: MarketplaceRecord = {
      ...marketplaceRecord("tools", ["app"]),
      manifestPath: path.join(root, ".claude-plugin", "marketplace.json"),
      marketplaceRoot: root,
    };
    await mkdir(path.dirname(tools.manifestPath), { recursive: true });
    await writeFile(
      tools.manifestPath,
      JSON.stringify({ name: "tools", owner: { name: "t" }, plugins: [] }),
    );
    const outcomes: PerEntryOutcome[] = [];

    // act
    await reportDelistedPlugins("project", { state: stateOf(tools) }, outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [delistedRow("tools", "app")]);
  });
});

/** A read pass whose LOAD-01 walk could not read `declarer`'s declarations. */
function unreadableDeclarerRead(declarer: string): ScopeReadResult {
  return {
    plan: undefined,
    invalidOutcomes: [],
    verdict: {
      ok: false,
      declarer,
      reason: "unreadable manifest",
      cause: new Error(`cannot read the dependencies of ${declarer}`),
    },
  };
}

describe("reportUnreadableDeclarer", () => {
  test("REC-05: a satisfied verdict reports nothing", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportUnreadableDeclarer(
      "project",
      {
        plan: undefined,
        invalidOutcomes: [],
        verdict: { ok: true, unsatisfied: [] },
      },
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("REC-05: a read pass that walked no record reports nothing", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportUnreadableDeclarer("project", { plan: undefined, invalidOutcomes: [] }, outcomes);

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("D-05-07: names the declarer split on its last @ with the walk's reason and cause", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [
      { kind: "plugin-enabled", scope: "project", marketplace: "tools", plugin: "app@v2" },
    ];

    // act
    reportUnreadableDeclarer("project", unreadableDeclarerRead("app@v2@tools"), outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [
      { kind: "plugin-enabled", scope: "project", marketplace: "tools", plugin: "app@v2" },
      {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "tools",
        plugin: "app@v2",
        reason: "unreadable manifest",
        cause: new Error("cannot read the dependencies of app@v2@tools"),
      },
    ]);
  });

  test("RECON-04: a declarer this pass already reported as failed gets no second row", () => {
    // arrange
    const failed: PerEntryOutcome = {
      kind: "plugin-install-failed",
      scope: "project",
      marketplace: "tools",
      plugin: "app",
      reason: "source missing",
    };
    const outcomes: PerEntryOutcome[] = [failed];

    // act
    reportUnreadableDeclarer("project", unreadableDeclarerRead("app@tools"), outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [failed]);
  });

  for (const { name, other } of [
    {
      name: "another scope",
      other: { kind: "plugin-uninstalled", scope: "user", marketplace: "tools", plugin: "app" },
    },
    {
      name: "another marketplace",
      other: { kind: "plugin-uninstalled", scope: "project", marketplace: "kit", plugin: "app" },
    },
    {
      name: "another plugin",
      other: { kind: "plugin-uninstalled", scope: "project", marketplace: "tools", plugin: "lib" },
    },
    {
      name: "a marketplace row",
      other: { kind: "mp-added", scope: "project", marketplace: "tools" },
    },
  ] as const satisfies readonly { readonly name: string; readonly other: PerEntryOutcome }[]) {
    test(`RECON-04: a suppressing row for ${name} leaves the warning in place`, () => {
      // arrange
      const outcomes: PerEntryOutcome[] = [other];

      // act
      reportUnreadableDeclarer("project", unreadableDeclarerRead("app@tools"), outcomes);

      // assert
      assert.deepStrictEqual(outcomes, [
        other,
        {
          kind: "plugin-declarer-unreadable",
          scope: "project",
          marketplace: "tools",
          plugin: "app",
          reason: "unreadable manifest",
          cause: new Error("cannot read the dependencies of app@tools"),
        },
      ]);
    });
  }
});

/** D-PL2-25: the failure a refused installed copy of `app@tools` ends a walk with. */
function refusedCopy(): {
  readonly declarer: string;
  readonly reason: "unreadable manifest";
  readonly cause: Error;
} {
  return {
    declarer: "app@tools",
    reason: "unreadable manifest",
    cause: new Error(
      "cannot read the dependencies of app@tools: its own manifest is present but cannot be read",
    ),
  };
}

/** The REC-05 row a refused installed copy of `app@tools` reports. */
function refusedCopyRow(): PerEntryOutcome {
  return {
    kind: "plugin-declarer-unreadable",
    scope: "project",
    marketplace: "tools",
    plugin: "app",
    reason: "unreadable manifest",
    cause: new Error(
      "cannot read the dependencies of app@tools: its own manifest is present but cannot be read",
    ),
  };
}

describe("reportDeclarerFailure", () => {
  test("D-PL2-25: reports a failure arm as one plugin-declarer-unreadable row", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportDeclarerFailure("project", refusedCopy(), outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [refusedCopyRow()]);
  });

  test("D-PL2-25: a declarer this pass already reported as unreadable gets no second row", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportDeclarerFailure("project", refusedCopy(), outcomes);
    reportUnreadableDeclarer(
      "project",
      { plan: undefined, invalidOutcomes: [], verdict: { ok: false, ...refusedCopy() } },
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [refusedCopyRow()]);
  });
});

const DECLARED = {
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  count: { type: "number", title: "Count", description: "The count.", default: 2, min: 1, max: 5 },
  loud: { type: "boolean", title: "Loud", description: "The volume.", default: false },
  token: { type: "string", title: "Token", description: "The token.", sensitive: true },
} satisfies UserConfigSchema;

/** The saved values of one plugin, in the order of the file. */
function savedValues(values: Readonly<Record<string, unknown>>): SavedPluginOptions {
  return { kind: "values", values: new Map(Object.entries(values)) };
}

/** A store that holds `entries` and nothing for any other plugin. */
function savedFor(entries: Readonly<Record<string, SavedPluginOptions>>): SavedOptions {
  return { of: ({ id }) => entries[id] ?? { kind: "none" } };
}

const NOTHING_SAVED = savedFor({});

const UNREADABLE_VALUES: SavedPluginOptions = {
  kind: "unreadable",
  reason: '"pluginConfigs" in claude-plugins.json is not an object',
};

const UNREADABLE_STORE: SavedOptions = { of: () => UNREADABLE_VALUES };

/** The marketplace `mp` whose plugins record the options of `declared`. */
function marketplaceDeclaring(
  declared: Readonly<Record<string, PluginRecord["userConfig"]>>,
  disabled: readonly string[] = [],
): MarketplaceRecord {
  const marketplace = marketplaceRecord("mp", Object.keys(declared), disabled);
  for (const [plugin, record] of Object.entries(marketplace.plugins)) {
    record.userConfig = declared[plugin] ?? null;
  }

  return marketplace;
}

function optionRow(
  plugin: string,
  reason: "unreadable" | "invalid options",
  cause: Error,
): PerEntryOutcome {
  return {
    kind: "plugin-declarer-unreadable",
    scope: "project",
    marketplace: "mp",
    plugin,
    reason,
    cause,
  };
}

const UNREADABLE_SECRETS = {
  kind: "unreadable",
  reason: "claude-plugins.secrets.json cannot be read",
} satisfies SavedSecrets;

const CONFIGURE_DEMO =
  "Run /claude:plugin configure demo@mp KEY=VALUE to save a new value, and then run /reload.";
const CORRECT_CONFIG = "Correct the user's claude-plugins.json, and then run /reload.";
const CORRECT_SECRETS = "Correct the user's claude-plugins.secrets.json, and then run /reload.";

/** `DECLARED` with a second sensitive option. The first option is sensitive. */
const WITH_SECRETS = {
  token: DECLARED.token,
  mode: DECLARED.mode,
  key: { type: "string", title: "Key", description: "The key.", sensitive: true },
  count: DECLARED.count,
  loud: DECLARED.loud,
} satisfies UserConfigSchema;

/**
 * What a plugin with `WITH_SECRETS` shows for each way in which the two files
 * can be at fault: the sentences about the faults, and then the ways out.
 */
const FILE_FAULTS = [
  {
    label: "only the secrets file cannot be read",
    saved: { ...savedValues({ mode: "slow" }), secrets: UNREADABLE_SECRETS },
    sentences: [
      "The saved values of token, key cannot be read, because claude-plugins.secrets.json cannot be read.",
    ],
    remedies: [CORRECT_SECRETS],
  },
  {
    label: "only claude-plugins.json cannot be read",
    saved: {
      kind: "unreadable",
      reason: '"pluginConfigs" in claude-plugins.json is not an object',
      secrets: { kind: "values", values: new Map([["key", "dummy-value-7"]]) },
    },
    sentences: [
      "The saved values of token, mode, count, loud cannot be read, because " +
        '"pluginConfigs" in claude-plugins.json is not an object.',
    ],
    remedies: [CORRECT_CONFIG],
  },
  {
    label: "neither file can be read",
    saved: {
      kind: "unreadable",
      reason: "claude-plugins.json cannot be read",
      secrets: UNREADABLE_SECRETS,
    },
    sentences: [
      "The saved values of mode, count, loud cannot be read, because claude-plugins.json cannot be read.",
      "The saved values of token, key cannot be read, because claude-plugins.secrets.json cannot be read.",
    ],
    remedies: [CORRECT_CONFIG, CORRECT_SECRETS],
  },
  {
    label: "the secrets file cannot be read and two values of claude-plugins.json do not fit",
    saved: { ...savedValues({ loud: "maybe", count: 9 }), secrets: UNREADABLE_SECRETS },
    sentences: [
      "The saved values of token, key cannot be read, because claude-plugins.secrets.json cannot be read.",
      "count: It takes a number between 1 and 5.",
      "loud must be true or false (or 1/0, yes/no, on/off).",
    ],
    remedies: [CORRECT_SECRETS, CONFIGURE_DEMO],
  },
] as const satisfies readonly {
  readonly label: string;
  readonly saved: SavedPluginOptions;
  readonly sentences: readonly string[];
  readonly remedies: readonly string[];
}[];

describe("optionFaultReasonsOf", () => {
  test("a required option with a false default needs no configuration", () => {
    // arrange
    const options = resolveOptions({ loud: { ...DECLARED.loud, required: true } });

    // act
    const shownReasons = optionFaultReasonsOf(options);

    // assert
    assert.deepStrictEqual(shownReasons, []);
  });

  test("a refused saved value and a missing required option give both reasons", () => {
    // arrange
    const options = resolveOptions(
      { ...DECLARED, token: { ...DECLARED.token, required: true } },
      savedValues({ count: 9 }),
    );

    // act
    const shownReasons = optionFaultReasonsOf(options);

    // assert
    assert.deepStrictEqual(shownReasons, ["invalid options", "requires config"]);
  });

  test("a required option without a value requires configuration", () => {
    // arrange
    const options = resolveOptions({ token: { ...DECLARED.token, required: true } });

    // act
    const shownReasons = optionFaultReasonsOf(options);

    // assert
    assert.deepStrictEqual(shownReasons, ["requires config"]);
  });

  for (const { label, saved, reason } of [
    { label: "no saved value", saved: { kind: "none" }, reason: undefined },
    { label: "values that fit", saved: savedValues({ count: 3 }), reason: undefined },
    {
      label: "a value that does not fit",
      saved: savedValues({ count: 9 }),
      reason: "invalid options",
    },
    {
      label: "saved values that cannot be read",
      saved: { kind: "unreadable", reason: "claude-plugins.json cannot be read" },
      reason: "unreadable",
    },
  ] as const satisfies readonly {
    readonly label: string;
    readonly saved: SavedPluginOptions;
    readonly reason: string | undefined;
  }[]) {
    test(`D-PO1-08: gives ${reason ?? "no reason"} for ${label}`, () => {
      // arrange
      const options = resolveOptions(DECLARED, saved);

      // act
      const shownReasons = optionFaultReasonsOf(options);

      // assert
      assert.deepStrictEqual(shownReasons, reason === undefined ? [] : [reason]);
    });
  }

  test("D-PG10-25: gives unreadable for a record whose options do not parse", () => {
    // act
    const shownReasons = optionFaultReasonsOf({ ...resolveOptions({}), unreadable: true });

    // assert
    assert.deepStrictEqual(shownReasons, ["unreadable"]);
  });
});

describe("refusedOptionSentences", () => {
  test("D-PO1-08: gives no sentence for a plugin without options", () => {
    // act
    const sentences = refusedOptionSentences({ userConfig: null }, resolveOptions(undefined));

    // assert
    assert.deepStrictEqual(sentences, []);
  });

  test("D-PO1-08: gives one sentence for each refused option in the order of the manifest", () => {
    // arrange
    const options = resolveOptions(
      DECLARED,
      savedValues({ loud: "maybe", mode: "slow", count: 9 }),
    );

    // act
    const sentences = refusedOptionSentences({ userConfig: DECLARED }, options);

    // assert
    assert.deepStrictEqual(sentences, [
      "count: It takes a number between 1 and 5.",
      "loud must be true or false (or 1/0, yes/no, on/off).",
    ]);
  });

  test("D-PO1-08: gives one sentence with every option while the saved values cannot be read", () => {
    // arrange
    const options = resolveOptions(DECLARED, UNREADABLE_VALUES);

    // act
    const sentences = refusedOptionSentences({ userConfig: DECLARED }, options);

    // assert
    assert.deepStrictEqual(sentences, [
      "The saved values of mode, count, loud, token cannot be read, because " +
        '"pluginConfigs" in claude-plugins.json is not an object.',
    ]);
  });

  for (const { label, saved, sentences } of FILE_FAULTS) {
    test(`D-PO4-02: names each fault while ${label}`, () => {
      // arrange
      const options = resolveOptions(WITH_SECRETS, saved);

      // act
      const shown = refusedOptionSentences({ userConfig: WITH_SECRETS }, options);

      // assert
      assert.deepStrictEqual(shown, sentences);
    });
  }
});

describe("reportRefusedOptions", () => {
  test("D-PG10-25: warns once about each enabled record whose stored options do not parse", () => {
    // arrange
    const marketplace = marketplaceDeclaring(
      { bad: "token=secret", off: "token=secret", good: DECLARED },
      ["off"],
    );
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions("project", stateOf(marketplace), NOTHING_SAVED, outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "bad",
        "unreadable",
        new Error(
          "The plugin options in the install record of bad@mp do not parse " +
            "(userConfig is not an object). Run /claude:plugin disable bad@mp --scope project " +
            "and then /claude:plugin enable bad@mp --scope project to restore them.",
        ),
      ),
    ]);
  });

  test("D-PG10-25: a record that does not parse keeps its cause while the saved values cannot be read", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ bad: "token=secret" })),
      UNREADABLE_STORE,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "bad",
        "unreadable",
        unreadableOptionsCause("bad@mp", "project", "userConfig is not an object"),
      ),
    ]);
  });

  test("D-PO1-08: gives one row for the refused values of a plugin, with the way out last", () => {
    // arrange
    const saved = savedFor({ "demo@mp": savedValues({ loud: "maybe", count: "abc" }) });
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED, other: DECLARED })),
      saved,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "invalid options",
        new CauseListError([
          "count: It takes a number between 1 and 5.",
          "loud must be true or false (or 1/0, yes/no, on/off).",
          CONFIGURE_DEMO,
        ]),
      ),
    ]);
  });

  test("D-PO-06: judges the values saved for the source of the marketplace and not those of another source", () => {
    // arrange
    const marketplace = marketplaceDeclaring({ demo: DECLARED });
    const elsewhere = path.join(ROOT, "elsewhere");
    const keyFrom = (folder: string): string =>
      optionOwnerOf("demo", {
        ...marketplace,
        marketplaceRoot: folder,
        manifestPath: path.join(folder, ".claude-plugin", "marketplace.json"),
      }).key;
    const saved = savedOptionsIn({
      pluginConfigs: {
        [keyFrom(elsewhere)]: { options: { loud: "maybe" } },
        [keyFrom(marketplace.marketplaceRoot)]: { options: { count: 9 } },
      },
    });
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions("project", stateOf(marketplace), saved, outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "invalid options",
        new CauseListError(["count: It takes a number between 1 and 5.", CONFIGURE_DEMO]),
      ),
    ]);
  });

  test("D-PO4-02: gives no row for a sensitive option with a saved value that fits", () => {
    // arrange
    const saved = savedFor({ "demo@mp": savedValues({ token: "dummy-secret" }) });
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED })),
      saved,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("D-PO4-03: names the command for a sensitive option whose default is too long", () => {
    // arrange
    const token = { ...DECLARED.token, default: "x".repeat(131_072) };
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: { token } })),
      NOTHING_SAVED,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "invalid options",
        new CauseListError([
          "token is too long for an environment variable (over 128 KB).",
          CONFIGURE_DEMO,
        ]),
      ),
    ]);
  });

  test("D-PO1-08: names the file for a refused value that the plugin does not declare, after the declared options", () => {
    // arrange
    const saved = savedFor({ "demo@mp": savedValues({ extra: "漢".repeat(50_000), count: 9 }) });
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED })),
      saved,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "invalid options",
        new CauseListError([
          "count: It takes a number between 1 and 5.",
          "extra is too long for an environment variable (over 128 KB).",
          CONFIGURE_DEMO,
          '/claude:plugin configure cannot save extra, because the plugin does not declare it. Change or remove the value by hand in the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
        ]),
      ),
    ]);
  });

  test("D-PO4-03: names the command once for a sensitive option and another one", () => {
    // arrange
    const saved = savedFor({ "demo@mp": savedValues({ token: "dummy-secret\n", count: 9 }) });
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED })),
      saved,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "invalid options",
        new CauseListError([
          "count: It takes a number between 1 and 5.",
          "token must be a single line.",
          CONFIGURE_DEMO,
        ]),
      ),
    ]);
  });

  for (const { file, saved, sentence } of [
    {
      file: "claude-plugins.json",
      saved: savedValues({ token: "dummy-secret\n" }),
      sentence: "token must be a single line.",
    },
    {
      file: "claude-plugins.secrets.json",
      saved: { kind: "none", secrets: { kind: "values", values: new Map([["token", 7]]) } },
      sentence: "token must be a text in claude-plugins.secrets.json.",
    },
  ] as const satisfies readonly {
    file: string;
    saved: SavedPluginOptions;
    sentence: string;
  }[]) {
    test(`D-PO4-03: names the command for a secret in ${file} that fails validation`, () => {
      // arrange
      const outcomes: PerEntryOutcome[] = [];

      // act
      reportRefusedOptions(
        "project",
        stateOf(marketplaceDeclaring({ demo: DECLARED })),
        savedFor({ "demo@mp": saved }),
        outcomes,
      );

      // assert
      assert.deepStrictEqual(outcomes, [
        optionRow("demo", "invalid options", new CauseListError([sentence, CONFIGURE_DEMO])),
      ]);
    });
  }

  test("D-PO1-08: warns about each enabled plugin that declares an option while the saved values cannot be read", () => {
    // arrange
    const { count, mode } = DECLARED;
    const marketplace = marketplaceDeclaring(
      { demo: { mode, count }, off: { mode }, plain: null, empty: {}, other: { count } },
      ["off"],
    );
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions("project", stateOf(marketplace), UNREADABLE_STORE, outcomes);

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "unreadable",
        new CauseListError([
          "The saved values of mode, count cannot be read, because " +
            '"pluginConfigs" in claude-plugins.json is not an object.',
          "Correct the user's claude-plugins.json, and then run /reload.",
        ]),
      ),
      optionRow(
        "other",
        "unreadable",
        new CauseListError([
          "The saved values of count cannot be read, because " +
            '"pluginConfigs" in claude-plugins.json is not an object.',
          "Correct the user's claude-plugins.json, and then run /reload.",
        ]),
      ),
    ]);
  });

  for (const { label, saved, sentences, remedies } of FILE_FAULTS) {
    test(`D-PO4-02: warns with each fault and then each way out while ${label}`, () => {
      // arrange
      const outcomes: PerEntryOutcome[] = [];

      // act
      reportRefusedOptions(
        "project",
        stateOf(marketplaceDeclaring({ demo: WITH_SECRETS })),
        { of: () => saved },
        outcomes,
      );

      // assert
      assert.deepStrictEqual(outcomes, [
        optionRow("demo", "unreadable", new CauseListError([...sentences, ...remedies])),
      ]);
    });
  }

  test("D-PO4-02: says to correct the secrets file before configure, also when no option waits for it", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: { count: DECLARED.count } })),
      { of: () => ({ ...savedValues({ count: 9 }), secrets: UNREADABLE_SECRETS }) },
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      optionRow(
        "demo",
        "invalid options",
        new CauseListError([
          "count: It takes a number between 1 and 5.",
          "Correct the user's claude-plugins.secrets.json first, because its values cannot be read.",
          CONFIGURE_DEMO,
        ]),
      ),
    ]);
  });

  test("D-PO4-02: gives no row for a plugin without a sensitive option while the secrets cannot be read", () => {
    // arrange
    const { count, mode } = DECLARED;
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: { mode, count } })),
      { of: () => ({ ...savedValues({ mode: "slow" }), secrets: UNREADABLE_SECRETS }) },
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("OPTST-04: no row and no debug line repeats a piece of a broken secrets file", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "refused-secrets-");
    const user = locationsFor("user", cwd);
    const previousDebugGate = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    t.after(() => {
      if (previousDebugGate === undefined) {
        delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      } else {
        process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebugGate;
      }
    });
    process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
    const debugLines = t.mock.method(console, "error", () => undefined);
    // The message of JSON.parse repeats a piece of this text.
    await writeFile(
      user.secretsJsonPath,
      '{ "pluginSecrets": { "demo@mp": { "token": dummy-value-7 } } }',
    );
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED })),
      await readSavedOptions(user),
      outcomes,
    );

    // assert
    const written = debugLines.mock.calls.map((call) => call.arguments);
    assert.strictEqual(outcomes.length, 1);
    assert.doesNotMatch(inspect([outcomes, written], { depth: null }), /dummy|value-7/);
  });

  test("D-PO1-08: gives no row for a disabled plugin with a refused value", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED }, ["demo"])),
      savedFor({ "demo@mp": savedValues({ count: 9 }) }),
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("D-PO1-08: gives no second row for a plugin this pass already reported", () => {
    // arrange
    const failed: PerEntryOutcome = {
      kind: "plugin-enable-failed",
      scope: "project",
      marketplace: "mp",
      plugin: "demo",
      reason: "unreadable",
    };
    const outcomes: PerEntryOutcome[] = [failed];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED })),
      savedFor({ "demo@mp": savedValues({ count: 9 }) }),
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [failed]);
  });

  test("D-PO1-09: no part of the rows repeats a saved value", () => {
    // arrange
    const marked = "saved-value-marker";
    const saved = savedFor({
      "demo@mp": savedValues({
        mode: { nested: marked },
        count: marked,
        loud: marked,
        token: marked,
        [marked]: [marked],
      }),
    });
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions(
      "project",
      stateOf(marketplaceDeclaring({ demo: DECLARED })),
      saved,
      outcomes,
    );

    // assert
    assert.strictEqual(outcomes.length, 1);
    assert.doesNotMatch(inspect(outcomes, { depth: null }), new RegExp(marked));
  });

  test("D-PG10-25: reports nothing for a pristine scope", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    reportRefusedOptions("user", undefined, UNREADABLE_STORE, outcomes);

    // assert
    assert.deepStrictEqual(outcomes, []);
  });
});

describe("unreadableOptionsCause", () => {
  test("D-PG10-25: names the record, the parse failure, and the two commands that restore it", () => {
    // act
    const cause = unreadableOptionsCause("demo@mp", "user", "userConfig is not an object");

    // assert
    assert.deepStrictEqual(
      cause,
      new Error(
        "The plugin options in the install record of demo@mp do not parse " +
          "(userConfig is not an object). Run /claude:plugin disable demo@mp --scope user " +
          "and then /claude:plugin enable demo@mp --scope user to restore them.",
      ),
    );
  });
});
