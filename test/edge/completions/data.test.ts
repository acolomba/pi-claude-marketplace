// Owner suite for `edge/completions/data.ts`, the completion data layer: five
// pure token helpers plus four accessors that reach scoped state, the plugin
// rows and the options of `configure` through the injected `LocationsResolver` seam.
//
// The resolver is a declared parameter, so every case builds a typed fake and
// seeds it per case. This module touches no disk: it hands the completion cache
// on to the resolver and never uses it itself.
//
// This surface is read-only and must never reach the network (NFR-5), and the
// cases that reach a collaborator -- the four accessors -- own a
// context-installed fail-fast replacement of `https.request`, Node's in-process
// HTTPS client. NO CASE ASSERTS A CALL COUNT AGAINST IT, and the replacement
// is NOT presented as an offline proof: `data.ts`'s import closure holds no HTTP
// client at all, so a zero here could not rise whatever this module did. git
// runs as a child process that `platform/git-process.ts` starts (D-SG-01),
// which the replacement does not see. What the replacement is, is a
// hermeticity device -- an in-process dial-out this surface acquires later fails
// the case where it happens. See `installNetworkTrap`.
//
// The five pure token helpers carry no such device. Each is synchronous, takes
// no resolver and touches nothing outside its arguments.
//
// The status vocabulary seeded below is owned by
// `test/orchestrators/edge-deps.test.ts` and by
// `test/orchestrators/plugin/plugin-state-classifier.test.ts`; every status
// here is a written-out literal, never a value this suite derives by re-running
// the classification it is checking. Likewise every expected candidate list is
// hand-authored, compared unsorted, and compared whole.
//
// No exhaustiveness claim rides on this pair: `edge/completions/data.ts`
// contains no `switch` and no closed-union dispatch, so a deleted-arm plant has
// no target here.

import assert from "node:assert/strict";
import https from "node:https";
import { describe, test, type TestContext } from "node:test";

import {
  extractPositionals,
  extractScope,
  getMarketplaceCompletions,
  getMarketplaceNamesAcrossScopes,
  getOptionKeyCompletions,
  getPluginRefCompletions,
  splitCompletionInput,
} from "../../../extensions/pi-claude-marketplace/edge/completions/data.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { StateGenerationError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type {
  LocationsResolver,
  PluginRefCompletionMode,
} from "../../../extensions/pi-claude-marketplace/edge/completions/data.ts";
import type {
  ConfigurableKeys,
  MarketplaceStateRecordLike,
  PluginIndexRow,
} from "../../../extensions/pi-claude-marketplace/orchestrators/edge-deps.ts";
import type { CompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type PluginMapOptions = Omit<Parameters<typeof getPluginRefCompletions>[5], "allowMarketplaceOnly">;

/** Marketplace records and manifest rows a single case makes visible per scope. */
interface ResolverSeed {
  readonly marketplaces?: Partial<Record<Scope, Record<string, MarketplaceStateRecordLike>>>;
  readonly manifests?: Partial<Record<Scope, Record<string, readonly PluginIndexRow[]>>>;
  /** Per `<plugin>@<marketplace>`, each option key with whether `configure` can save it. */
  readonly configurable?: Partial<Record<Scope, Record<string, Record<string, boolean>>>>;
  /** Scopes whose state read rejects, so a propagation case can seed one side. */
  readonly stateFailures?: Partial<Record<Scope, Error>>;
}

interface SeededResolver {
  readonly completionCache: CompletionCache;
  readonly resolver: LocationsResolver;
}

/**
 * Replace `https.request`, Node's in-process HTTPS client, with a fail-fast
 * throw owned by the test context, which restores it after the case.
 *
 * This is a HERMETICITY DEVICE, not an offline proof, and no case asserts a
 * call count against it. `data.ts`'s repository-local import closure
 * contains no HTTP client of any kind, so a count
 * asserted here could not rise whatever this module did. What the replacement
 * does buy is that a dial-out this surface
 * acquires LATER fails the case where it happens instead of passing silently:
 * a live `https.request` call planted in
 * `getMarketplaceNamesAcrossScopes` leaves the whole suite green while the door
 * is `globalThis.fetch` and turns it red once the door is this one.
 *
 * The door is `https.request`, Node's in-process HTTPS client. git runs as a
 * child process that `platform/git-process.ts` starts (D-SG-01), which the
 * trap does not see, so the trap guards in-process HTTP only.
 * `globalThis.fetch` is NOT watched -- its only production caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`,
 * which no completion lookup calls.
 */
function installNetworkTrap(t: TestContext): void {
  t.mock.method(https, "request", (): never => {
    throw new Error("the completion data layer must not open a network connection");
  });
}

/**
 * One resolver over the seed and one completion-cache owner per case. A
 * marketplace without seeded rows has none, as one that cannot be read (TC-8).
 *
 * No environment is substituted here. Nothing in the import closure of
 * `data.ts` reads `process.env`, `homedir()` or `getAgentDir()` on these paths:
 * the injected resolver answers every read.
 */
function seedResolver(t: TestContext, seed: ResolverSeed): SeededResolver {
  installNetworkTrap(t);

  const resolver = {
    loadStateForScope: (
      scope: Scope,
    ): Promise<{ marketplaces: Record<string, MarketplaceStateRecordLike> }> => {
      const failure = seed.stateFailures?.[scope];
      if (failure !== undefined) {
        return Promise.reject(failure);
      }

      return Promise.resolve({ marketplaces: seed.marketplaces?.[scope] ?? {} });
    },

    pluginRows: (scope: Scope, marketplace: string): Promise<readonly PluginIndexRow[]> =>
      Promise.resolve(seed.manifests?.[scope]?.[marketplace] ?? []),

    configurableOptions: (scope: Scope): Promise<ReadonlyMap<string, ConfigurableKeys>> => {
      const failure = seed.stateFailures?.[scope];
      return failure === undefined
        ? Promise.resolve(
            new Map(
              Object.entries(seed.configurable?.[scope] ?? {}).map(([ref, keys]) => [
                ref,
                new Map(Object.entries(keys)),
              ]),
            ),
          )
        : Promise.reject(failure);
    },
  } satisfies LocationsResolver;

  return { completionCache: createCompletionCache(), resolver };
}

/** Every status a plugin row can carry, in one marketplace. */
function everyStatusManifest(): readonly PluginIndexRow[] {
  return [
    { name: "held", status: "installed" },
    { name: "outdated", status: "upgradable" },
    { name: "held-partly", status: "partially-installed" },
    { name: "held-partly-outdated", status: "partially-installed-upgradable" },
    { name: "outdated-partly", status: "partially-upgradable" },
    { name: "fresh", status: "available" },
    { name: "not-fetched", status: "remote" },
    { name: "broken", status: "unavailable" },
    { name: "degraded", status: "partially-available" },
  ];
}

/** The modes `getPluginToMarketplacesMap` routes to the installed inventory. */
const INSTALLED_INVENTORY_MODES: readonly PluginRefCompletionMode[] = [
  "uninstall",
  "update",
  "reinstall",
  "enable",
  "disable",
];

for (const { argumentTextPrefix, currentPrefix, expectedItem } of [
  {
    argumentTextPrefix: "",
    currentPrefix: "solo",
    expectedItem: { label: "solo@official", value: "solo@official " },
  },
  {
    argumentTextPrefix: "",
    currentPrefix: "shared",
    expectedItem: { label: "shared@", value: "shared@" },
  },
  {
    argumentTextPrefix: "install",
    currentPrefix: "solo",
    expectedItem: { label: "solo@official", value: "install solo@official " },
  },
  {
    argumentTextPrefix: "install",
    currentPrefix: "shared",
    expectedItem: { label: "shared@", value: "install shared@" },
  },
]) {
  test(`completion replaces the whole argument text with ${JSON.stringify(expectedItem.value)}`, async (t) => {
    // arrange
    const { resolver, completionCache } = seedResolver(t, {
      marketplaces: { user: { official: {}, secondary: {} } },
      manifests: {
        user: {
          official: [
            { name: "solo", status: "available" },
            { name: "shared", status: "available" },
          ],
          secondary: [{ name: "shared", status: "available" }],
        },
      },
    });

    // act
    const items = await getPluginRefCompletions(
      "install",
      currentPrefix,
      argumentTextPrefix,
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(items, [expectedItem]);
  });
}

describe("splitCompletionInput", () => {
  for (const { input, tokens, current } of [
    { input: "", tokens: [], current: "" },
    { input: "inst", tokens: [], current: "inst" },
    { input: "install alph", tokens: ["install"], current: "alph" },
    { input: "install alpha@official ", tokens: ["install", "alpha@official"], current: "" },
    { input: "install   alpha@official", tokens: ["install"], current: "alpha@official" },
    { input: "   ", tokens: [], current: "" },
  ] satisfies readonly { input: string; tokens: string[]; current: string }[]) {
    test(`splits ${JSON.stringify(input)} into ${String(tokens.length)} finished token(s) and ${JSON.stringify(current)}`, () => {
      // act
      const split = splitCompletionInput(input);

      // assert
      assert.deepStrictEqual(split, { tokens, current });
    });
  }
});

describe("extractPositionals", () => {
  test("returns every token when no flag vocabulary is present", () => {
    // arrange
    const tokens = ["install", "alpha@official"];

    // act
    const positionals = extractPositionals(tokens);

    // assert
    assert.deepStrictEqual(positionals, ["install", "alpha@official"]);
  });

  for (const { position, tokens } of [
    { position: "leading", tokens: ["--scope", "project", "install", "alpha@official"] },
    { position: "interior", tokens: ["install", "--scope", "project", "alpha@official"] },
    { position: "trailing", tokens: ["install", "alpha@official", "--scope", "project"] },
  ] satisfies readonly { position: string; tokens: string[] }[]) {
    test(`recovers the same positionals with a ${position} scope flag pair`, () => {
      // act
      const positionals = extractPositionals(tokens);

      // assert
      assert.deepStrictEqual(positionals, ["install", "alpha@official"]);
    });
  }

  test("consumes the scope flag pair even when its value is missing", () => {
    // arrange
    const tokens = ["install", "--scope"];

    // act
    const positionals = extractPositionals(tokens);

    // assert
    assert.deepStrictEqual(positionals, ["install"]);
  });

  test("drops a declared boolean flag without consuming the token after it", () => {
    // arrange
    const tokens = ["install", "--partial", "alpha@official"];

    // act
    const positionals = extractPositionals(tokens, ["--partial"]);

    // assert
    assert.deepStrictEqual(positionals, ["install", "alpha@official"]);
  });

  test("keeps an undeclared flag-shaped token as a positional", () => {
    // arrange
    const tokens = ["install", "--undeclared"];

    // act
    const positionals = extractPositionals(tokens, ["--partial"]);

    // assert
    assert.deepStrictEqual(positionals, ["install", "--undeclared"]);
  });

  test("skips a hole left by a sparse token list", () => {
    // arrange
    const tokens: string[] = ["install"];
    tokens[2] = "alpha@official";

    // act
    const positionals = extractPositionals(tokens, ["--partial"]);

    // assert
    assert.deepStrictEqual(positionals, ["install", "alpha@official"]);
  });
});

describe("extractScope", () => {
  for (const { tokens, expectedScope } of [
    { tokens: ["--scope", "user"], expectedScope: "user" },
    { tokens: ["--scope", "project"], expectedScope: "project" },
  ] satisfies readonly { tokens: string[]; expectedScope: Scope }[]) {
    test(`reads the ${expectedScope} scope out of the token list`, () => {
      // act
      const scope = extractScope(tokens);

      // assert
      assert.strictEqual(scope, expectedScope);
    });
  }

  for (const { situation, tokens } of [
    { situation: "the flag is absent", tokens: ["install", "alpha@official"] },
    { situation: "the flag carries an unrecognised value", tokens: ["--scope", "local"] },
    { situation: "the flag has no value after it", tokens: ["install", "--scope"] },
  ] satisfies readonly { situation: string; tokens: string[] }[]) {
    test(`returns no scope when ${situation}`, () => {
      // act
      const scope = extractScope(tokens);

      // assert
      assert.strictEqual(scope, undefined);
    });
  }

  test("keeps scanning past an unrecognised value and reads a later valid one", () => {
    // arrange
    const tokens = ["--scope", "local", "--scope", "project"];

    // act
    const scope = extractScope(tokens);

    // assert
    assert.strictEqual(scope, "project");
  });
});

describe("getMarketplaceCompletions", () => {
  test("keeps only the prefix matches and terminates each with a space", () => {
    // arrange
    const names = ["official", "other", "internal"];

    // act
    const items = getMarketplaceCompletions(names, "o", "marketplace info");

    // assert
    assert.deepStrictEqual(items, [
      { label: "official", value: "marketplace info official " },
      { label: "other", value: "marketplace info other " },
    ]);
  });

  test("preserves the caller's order and repeats an equal name in place", () => {
    // arrange
    const names = ["zeta", "alpha", "zeta"];

    // act
    const items = getMarketplaceCompletions(names, "", "");

    // assert
    assert.deepStrictEqual(items, [
      { label: "zeta", value: "zeta " },
      { label: "alpha", value: "alpha " },
      { label: "zeta", value: "zeta " },
    ]);
  });

  test("matches the partial token case-sensitively, with no case folding", () => {
    // arrange
    const names = ["Official"];

    // act
    const lowerCaseMatches = getMarketplaceCompletions(names, "o", "");
    const exactCaseMatches = getMarketplaceCompletions(names, "O", "");

    // assert
    assert.deepStrictEqual(lowerCaseMatches, []);
    assert.deepStrictEqual(exactCaseMatches, [{ label: "Official", value: "Official " }]);
  });
});

describe("getMarketplaceNamesAcrossScopes", () => {
  test("unions both scopes in first-seen order and records a shared name once", async (t) => {
    // arrange
    const { resolver } = seedResolver(t, {
      marketplaces: {
        user: { zeta: {}, shared: {} },
        project: { shared: {}, beta: {} },
      },
    });

    // act
    const names = await getMarketplaceNamesAcrossScopes(resolver);

    // assert
    assert.deepStrictEqual([...names], ["zeta", "shared", "beta"]);
  });

  test("returns the names when only one scope holds a marketplace", async (t) => {
    // arrange
    const { resolver } = seedResolver(t, {
      marketplaces: { project: { internal: {} } },
    });

    // act
    const names = await getMarketplaceNamesAcrossScopes(resolver);

    // assert
    assert.deepStrictEqual([...names], ["internal"]);
  });

  test("returns an empty union when neither scope has a marketplace", async (t) => {
    // arrange
    const { resolver } = seedResolver(t, {});

    // act
    const names = await getMarketplaceNamesAcrossScopes(resolver);

    // assert
    assert.deepStrictEqual([...names], []);
  });

  for (const { failingScope, expected } of [
    { failingScope: "user", expected: ["beta"] },
    { failingScope: "project", expected: ["zeta"] },
  ] satisfies readonly { failingScope: Scope; expected: readonly string[] }[]) {
    test(`leaves out the ${failingScope} scope whose state read fails and keeps the other scope's names (NFR-2)`, async (t) => {
      // arrange
      const { resolver } = seedResolver(t, {
        marketplaces: { user: { zeta: {} }, project: { beta: {} } },
        stateFailures: {
          [failingScope]: new StateGenerationError(`/${failingScope}/state.json`, "3"),
        },
      });

      // act
      const names = await getMarketplaceNamesAcrossScopes(resolver);

      // assert
      assert.deepStrictEqual([...names], expected);
    });
  }
});

describe("getPluginRefCompletions candidate policy", () => {
  for (const { mode, expected } of [
    { mode: "install", expected: [{ label: "fresh@official", value: "fresh@official " }] },
    { mode: "uninstall", expected: [{ label: "held@official", value: "held@official " }] },
    {
      mode: "info",
      expected: [
        { label: "held@official", value: "held@official " },
        { label: "fresh@official", value: "fresh@official " },
      ],
    },
  ] satisfies readonly {
    readonly mode: PluginRefCompletionMode;
    readonly expected: readonly { readonly label: string; readonly value: string }[];
  }[]) {
    test(`SCACHE-01: ${mode} gives the resolver the cache of the lookup`, async (t) => {
      // arrange
      const { completionCache, resolver: seededResolver } = seedResolver(t, {
        marketplaces: { user: { official: {} } },
      });
      const receivedCaches: CompletionCache[] = [];
      const resolver: LocationsResolver = {
        ...seededResolver,
        pluginRows: (_scope, _marketplace, receivedCache) => {
          receivedCaches.push(receivedCache);
          return Promise.resolve([
            { name: "held", status: "installed" },
            { name: "fresh", status: "available" },
          ]);
        },
      };

      // act
      const candidates = await getPluginRefCompletions(mode, "", "", resolver, completionCache, {
        allowMarketplaceOnly: true,
        targetScope: "user",
      });

      // assert
      assert.deepStrictEqual(candidates, expected);
      assert.strictEqual(receivedCaches.length, 1);
      assert.strictEqual(receivedCaches[0], completionCache);
    });
  }

  test("install offers the not-yet-installed and not-yet-fetched rows of the default user scope", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} } },
      manifests: { user: { official: everyStatusManifest() } },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "install",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "fresh@official", value: "fresh@official " },
      { label: "not-fetched@official", value: "not-fetched@official " },
    ]);
  });

  test("install with the partial option trades the not-fetched row for the degraded one", async (t) => {
    // arrange
    const options = { partial: true } satisfies PluginMapOptions;
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} } },
      manifests: { user: { official: everyStatusManifest() } },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "install",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true, ...options },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "fresh@official", value: "fresh@official " },
      { label: "degraded@official", value: "degraded@official " },
    ]);
  });

  test("install excludes a plugin already recorded in the target scope (CMP-7)", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: { plugins: { held: {} } } } },
      manifests: {
        user: {
          official: [
            { name: "held", status: "available" },
            { name: "fresh", status: "available" },
          ],
        },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "install",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "fresh@official", value: "fresh@official " },
    ]);
  });

  test("a project install reads project marketplaces first and falls back to unshadowed user ones (CMP-8)", async (t) => {
    // arrange
    const options = { targetScope: "project" } satisfies PluginMapOptions;
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: {
        user: { official: {}, "user-only-mp": {} },
        project: { official: {} },
      },
      manifests: {
        user: {
          official: [{ name: "user-side", status: "available" }],
          "user-only-mp": [{ name: "extra", status: "available" }],
        },
        project: { official: [{ name: "project-side", status: "available" }] },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "install",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true, ...options },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "project-side@official", value: "project-side@official " },
      { label: "extra@user-only-mp", value: "extra@user-only-mp " },
    ]);
  });

  for (const mode of INSTALLED_INVENTORY_MODES) {
    test(`${mode} offers the whole installed inventory and nothing outside it`, async (t) => {
      // arrange
      const { completionCache, resolver } = seedResolver(t, {
        marketplaces: { user: { official: {} } },
        manifests: { user: { official: everyStatusManifest() } },
      });

      // act
      const candidatesByPlugin = await getPluginRefCompletions(
        mode,
        "",
        "",
        resolver,
        completionCache,
        { allowMarketplaceOnly: true },
      );

      // assert
      assert.deepStrictEqual(candidatesByPlugin, [
        { label: "held@official", value: "held@official " },
        { label: "outdated@official", value: "outdated@official " },
        { label: "held-partly@official", value: "held-partly@official " },
        { label: "held-partly-outdated@official", value: "held-partly-outdated@official " },
        { label: "outdated-partly@official", value: "outdated-partly@official " },
      ]);
    });
  }

  for (const mode of INSTALLED_INVENTORY_MODES) {
    test(`the partial option narrows ${mode} to the rows with a newer candidate`, async (t) => {
      // arrange
      const { completionCache, resolver } = seedResolver(t, {
        marketplaces: { user: { official: {} } },
        manifests: { user: { official: everyStatusManifest() } },
      });

      // act
      const candidatesByPlugin = await getPluginRefCompletions(
        mode,
        "",
        "",
        resolver,
        completionCache,
        {
          allowMarketplaceOnly: true,
          partial: true,
        },
      );

      // assert
      assert.deepStrictEqual(candidatesByPlugin, [
        { label: "outdated@official", value: "outdated@official " },
        { label: "held-partly-outdated@official", value: "held-partly-outdated@official " },
        { label: "outdated-partly@official", value: "outdated-partly@official " },
      ]);
    });
  }

  test("an installed-inventory mode without an explicit scope reads project before user", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} }, project: { internal: {} } },
      manifests: {
        user: { official: [{ name: "user-side", status: "installed" }] },
        project: { internal: [{ name: "project-side", status: "installed" }] },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "uninstall",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "project-side@internal", value: "project-side@internal " },
      { label: "user-side@official", value: "user-side@official " },
    ]);
  });

  test("an explicit target scope narrows an installed-inventory mode to that scope alone", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} }, project: { internal: {} } },
      manifests: {
        user: { official: [{ name: "user-side", status: "installed" }] },
        project: { internal: [{ name: "project-side", status: "installed" }] },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "uninstall",
      "",
      "",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
        targetScope: "user",
      },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "user-side@official", value: "user-side@official " },
    ]);
  });

  test("fetch offers the warm and warmable rows and ignores the partial option", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} } },
      manifests: { user: { official: everyStatusManifest() } },
    });

    // act
    const withoutPartial = await getPluginRefCompletions(
      "fetch",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );
    const withPartial = await getPluginRefCompletions("fetch", "", "", resolver, completionCache, {
      allowMarketplaceOnly: true,
      partial: true,
    });

    // assert
    assert.deepStrictEqual(withoutPartial, [
      { label: "fresh@official", value: "fresh@official " },
      { label: "not-fetched@official", value: "not-fetched@official " },
      { label: "broken@official", value: "broken@official " },
      { label: "degraded@official", value: "degraded@official " },
    ]);
    assert.deepStrictEqual(withPartial, withoutPartial);
  });

  test("an explicit target scope narrows fetch to that scope alone", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} }, project: { internal: {} } },
      manifests: {
        user: { official: [{ name: "user-side", status: "remote" }] },
        project: { internal: [{ name: "project-side", status: "remote" }] },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "fetch",
      "",
      "",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
        targetScope: "project",
      },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "project-side@internal", value: "project-side@internal " },
    ]);
  });

  test("info spans both scopes with no status filter and ignores the target scope", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} }, project: { internal: {} } },
      manifests: {
        user: {
          official: [
            { name: "held", status: "installed" },
            { name: "broken", status: "unavailable" },
          ],
        },
        project: { internal: [{ name: "fresh", status: "available" }] },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "info",
      "",
      "",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
        targetScope: "project",
        partial: true,
      },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "held@official", value: "held@official " },
      { label: "broken@official", value: "broken@official " },
      { label: "fresh@internal", value: "fresh@internal " },
    ]);
  });

  test("a plugin carried by two marketplaces records both in visit order", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { "mp-a": {}, "mp-b": {} } },
      manifests: {
        user: {
          "mp-a": [{ name: "shared", status: "installed" }],
          "mp-b": [{ name: "shared", status: "installed" }],
        },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "uninstall",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [{ label: "shared@", value: "shared@" }]);
    assert.deepStrictEqual(
      await getPluginRefCompletions(
        "uninstall",
        "shared@",
        "uninstall",
        resolver,
        completionCache,
        { allowMarketplaceOnly: true },
      ),
      [
        { label: "shared@mp-a", value: "uninstall shared@mp-a " },
        { label: "shared@mp-b", value: "uninstall shared@mp-b " },
      ],
    );
  });

  test("a marketplace named in both scopes is recorded once for the same plugin", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} }, project: { official: {} } },
      manifests: {
        user: { official: [{ name: "held", status: "installed" }] },
        project: { official: [{ name: "held", status: "installed" }] },
      },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "uninstall",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "held@official", value: "held@official " },
    ]);
  });

  test("a marketplace whose manifest cannot be loaded contributes no candidates (TC-8)", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {}, "unreadable-mp": {} } },
      manifests: { user: { official: [{ name: "held", status: "installed" }] } },
    });

    // act
    const candidatesByPlugin = await getPluginRefCompletions(
      "uninstall",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidatesByPlugin, [
      { label: "held@official", value: "held@official " },
    ]);
  });

  test("a scope whose state read fails offers no candidate, and the other scope still does (NFR-2)", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} } },
      manifests: { user: { official: [{ name: "held", status: "installed" }] } },
      stateFailures: { project: new Error("state is unreadable for project") },
    });

    // act
    const candidates = await getPluginRefCompletions(
      "uninstall",
      "",
      "",
      resolver,
      completionCache,
      { allowMarketplaceOnly: true },
    );

    // assert
    assert.deepStrictEqual(candidates, [{ label: "held@official", value: "held@official " }]);
  });

  test("configure offers the plugins with options of both scopes and reads no plugin row (D-PO3-07)", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} } },
      manifests: { user: { official: everyStatusManifest() } },
      configurable: {
        project: { "shared@internal": { mode: true }, "both@official": { mode: true } },
        user: {
          "both@official": { depth: true },
          "shared@official": { url: true },
          "sealed@official": { token: false },
        },
      },
    });

    // act
    const items = await getPluginRefCompletions("configure", "", "", resolver, completionCache, {
      allowMarketplaceOnly: false,
    });

    // assert
    assert.deepStrictEqual(items, [
      { label: "shared@", value: "shared@" },
      { label: "both@official", value: "both@official " },
      { label: "sealed@official", value: "sealed@official " },
    ]);
  });

  test("a project install whose target state read fails offers the user marketplaces' installable rows (NFR-2)", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} } },
      manifests: { user: { official: [{ name: "fresh", status: "available" }] } },
      stateFailures: { project: new StateGenerationError("/project/state.json", "3") },
    });

    // act
    const candidates = await getPluginRefCompletions("install", "", "", resolver, completionCache, {
      allowMarketplaceOnly: false,
      targetScope: "project",
    });

    // assert
    assert.deepStrictEqual(candidates, [{ label: "fresh@official", value: "fresh@official " }]);
  });
});

describe("getPluginRefCompletions", () => {
  const twoMarketplaceSeed = (): ResolverSeed => ({
    marketplaces: { user: { "mp-a": {}, "mp-b": {} } },
    manifests: {
      user: {
        "mp-a": [
          { name: "solo", status: "installed" },
          { name: "shared", status: "installed" },
        ],
        "mp-b": [{ name: "shared", status: "installed" }],
      },
    },
  });

  test("the plugin half offers a fully qualified value for a plugin unique to one marketplace", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "so",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, [{ label: "solo@mp-a", value: "update solo@mp-a " }]);
  });

  test("the plugin half stops at the separator for a plugin carried by two marketplaces", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "sh",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, [{ label: "shared@", value: "update shared@" }]);
  });

  test("the plugin half keeps every candidate in map order when the partial token is empty", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions("update", "", "", resolver, completionCache, {
      allowMarketplaceOnly: true,
    });

    // assert
    assert.deepStrictEqual(items, [
      { label: "solo@mp-a", value: "solo@mp-a " },
      { label: "shared@", value: "shared@" },
    ]);
  });

  test("the plugin half matches the partial token case-sensitively, with no case folding", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const upperCaseMatches = await getPluginRefCompletions(
      "update",
      "SO",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );
    const exactCaseMatches = await getPluginRefCompletions(
      "update",
      "so",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(upperCaseMatches, []);
    assert.deepStrictEqual(exactCaseMatches, [{ label: "solo@mp-a", value: "update solo@mp-a " }]);
  });

  test("the marketplace half offers only the marketplaces that carry the named plugin", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "shared@mp-",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, [
      { label: "shared@mp-a", value: "update shared@mp-a " },
      { label: "shared@mp-b", value: "update shared@mp-b " },
    ]);
  });

  test("the marketplace half narrows to the typed marketplace prefix", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "shared@mp-b",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, [{ label: "shared@mp-b", value: "update shared@mp-b " }]);
  });

  test("the marketplace half offers nothing for a plugin no marketplace carries", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "ghost@",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, []);
  });

  test("the bare marketplace form lists each marketplace once when the mode allows it", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "@",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, [
      { label: "@mp-a", value: "update @mp-a " },
      { label: "@mp-b", value: "update @mp-b " },
    ]);
  });

  test("the bare marketplace form narrows to the typed marketplace prefix", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "@mp-b",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: true,
      },
    );

    // assert
    assert.deepStrictEqual(items, [{ label: "@mp-b", value: "update @mp-b " }]);
  });

  // The mode is held at `update`, so this differs from the accepting case two
  // above it in the flag alone. Under `install` the seed's three installed rows
  // match no install-candidate status, the candidate map is empty, and the
  // result would be `[]` with the flag either way -- nothing would be measured.
  test("the bare marketplace form offers nothing when the mode does not allow it", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, twoMarketplaceSeed());

    // act
    const items = await getPluginRefCompletions(
      "update",
      "@",
      "update",
      resolver,
      completionCache,
      {
        allowMarketplaceOnly: false,
      },
    );

    // assert
    assert.deepStrictEqual(items, []);
  });

  test("the plugin half honours the target scope and the partial option it is given", async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t, {
      marketplaces: { user: { official: {} }, project: { internal: {} } },
      manifests: {
        user: { official: everyStatusManifest() },
        project: { internal: [{ name: "project-side", status: "upgradable" }] },
      },
    });

    // act
    const items = await getPluginRefCompletions("update", "", "update", resolver, completionCache, {
      allowMarketplaceOnly: false,
      targetScope: "user",
      partial: true,
    });

    // assert
    assert.deepStrictEqual(items, [
      { label: "outdated@official", value: "update outdated@official " },
      { label: "held-partly-outdated@official", value: "update held-partly-outdated@official " },
      { label: "outdated-partly@official", value: "update outdated-partly@official " },
    ]);
  });
});

describe("getOptionKeyCompletions", () => {
  for (const { situation, ref, currentPrefix, typedKeys, expected } of [
    {
      situation: "the keys of both scopes, the project's first and each key once",
      ref: "both@official",
      currentPrefix: "",
      typedKeys: [],
      expected: [
        { label: "url=", value: "url=" },
        { label: "mode=", value: "mode=" },
        { label: "depth=", value: "depth=" },
      ],
    },
    {
      situation: "the keys that start with the typed word",
      ref: "both@official",
      currentPrefix: "mo",
      typedKeys: [],
      expected: [{ label: "mode=", value: "mode=" }],
    },
    {
      situation: "no key in another letter case",
      ref: "both@official",
      currentPrefix: "MO",
      typedKeys: [],
      expected: [],
    },
    {
      situation: "no key that stands on the line, compared letter for letter",
      ref: "both@official",
      currentPrefix: "",
      typedKeys: ["mode", "URL"],
      expected: [
        { label: "url=", value: "url=" },
        { label: "depth=", value: "depth=" },
      ],
    },
    {
      situation: "no key for a plugin whose options are all sensitive",
      ref: "sealed@official",
      currentPrefix: "",
      typedKeys: [],
      expected: [],
    },
    {
      situation: "no key that is sensitive in the record of one of the two scopes",
      ref: "mixed@official",
      currentPrefix: "",
      typedKeys: [],
      expected: [{ label: "area=", value: "area=" }],
    },
    {
      situation: "no key for a plugin without options, or that is not installed",
      ref: "plain@official",
      currentPrefix: "",
      typedKeys: [],
      expected: [],
    },
  ]) {
    test(`D-PO3-07 offers ${situation}`, async (t) => {
      // arrange
      const { resolver } = seedResolver(t, {
        configurable: {
          project: {
            "both@official": { url: true, mode: true },
            "mixed@official": { code: false, key: true },
          },
          user: {
            "both@official": { mode: true, depth: true },
            "mixed@official": { code: true, key: false, area: true },
            "sealed@official": { token: false },
          },
        },
      });

      // act
      const items = await getOptionKeyCompletions(ref, currentPrefix, new Set(typedKeys), resolver);

      // assert
      assert.deepStrictEqual(items, expected);
    });
  }

  for (const { failingScope, expected } of [
    { failingScope: "project", expected: [{ label: "depth=", value: "depth=" }] },
    { failingScope: "user", expected: [{ label: "url=", value: "url=" }] },
  ] satisfies readonly { failingScope: Scope; expected: readonly unknown[] }[]) {
    test(`leaves out the ${failingScope} scope when its state does not load, and logs it once (NFR-2)`, async (t) => {
      // arrange
      const debugLines = captureDebugLog(t);
      const { resolver } = seedResolver(t, {
        configurable: {
          project: { "both@official": { url: true } },
          user: { "both@official": { depth: true } },
        },
        stateFailures: { [failingScope]: new Error("state is unreadable") },
      });

      // act
      const items = await getOptionKeyCompletions("both@official", "", new Set(), resolver);

      // assert
      assert.deepStrictEqual(items, expected);
      assert.deepStrictEqual(debugLines, [
        `[completions] ${failingScope} scope offers no completion: state is unreadable`,
      ]);
    });
  }
});
