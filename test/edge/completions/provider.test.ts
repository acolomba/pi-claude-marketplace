// Owner suite for `edge/completions/provider.ts`: `getArgumentCompletions`, the
// single entry point Pi calls for every keystroke of `/claude:plugin`, and
// `runsAsTyped`, which reads its suggestions.
//
// The provider composes three settled surfaces: the subcommand vocabularies
// exported by `edge/router.ts`, the per-verb flag entries exported by
// `edge/flag-catalog.ts`, and the candidate maps built by
// `edge/completions/data.ts`. What this suite owns is the COMPOSITION -- which
// vocabulary appears at which cursor position, which head maps to which
// completion mode, and how each emitted item rebuilds the whole argument text.
// The contents of each source stay with that source's own owner:
//
//   - the tokenizer, the status filtering behind every candidate map, and the
//     `<plugin>@<marketplace>` split belong to
//     `test/edge/completions/data.test.ts`;
//   - the per-verb completable flag SET is pinned exactly, per verb and for the
//     `ls` alias, by `test/architecture/flag-catalog-drift.test.ts`, which
//     excludes the global scope flag. What stays here is that the provider
//     PREPENDS that global entry, where it lands, and what each item's value
//     and description are;
//   - the retired partial vocabulary is forbidden by
//     `test/architecture/partial-vocabulary-guard.test.ts`.
//
// Every expected candidate list below is hand-authored, compared unsorted and
// whole, and never derived from the module under test or from a constant the
// module itself reads. That includes the scope value pair: the drift guard in
// `test/architecture/scope-order-drift.test.ts` walks `extensions/` only, so
// it never reaches a test file, and re-reading `SCOPES` here would make the
// order claim circular.
//
// This surface is read-only and must never reach the network (NFR-5). Every
// case installs a context-owned fail-fast replacement of `https.request`,
// Node's in-process HTTPS client. NO CASE ASSERTS A CALL COUNT AGAINST IT, and
// the replacement is NOT presented as an offline proof: the import closure of
// `provider.ts` and `data.ts` holds no HTTP client, so a zero here could not
// rise whatever these modules did. git runs as a child process that
// `platform/git-process.ts` starts (D-SG-01), which the replacement does not
// see. What it is, is a hermeticity device -- an in-process dial-out this
// surface acquires later fails the case where it happens. See
// `installNetworkTrap`.
//
// Five heads -- uninstall, update, reinstall, enable and disable -- map to
// modes that share ONE candidate map in the data layer, so their lists are
// identical by construction. Each row's claim is the head-to-mode mapping, and
// it discriminates because install, fetch and info reach different maps: a head
// rerouted to any of those three changes its list. Each head is driven twice
// more, at an `@` cursor and with an explicit scope, because the rest of its
// branch configuration -- whether the bare `@<marketplace>` form is accepted,
// and whether an explicit scope reaches the candidate map -- is invisible at a
// plain plugin cursor. `configure` takes no scope and has a branch and a
// candidate map of its own (D-PO3-07).
//
// `pluginRefBranchConfig` switches on an open `string` peeled from raw user
// input and ends with a `default` arm, so this pair carries NO exhaustiveness
// claim. A deleted arm is a behavior change, not a compiler diagnostic, and a
// missing-arm plant has no target here.
//
// `flagCompletions` builds its entry list as `{ name: string; description: string }[]`
// with `description` required, so no conditional arm handles a missing description.

import assert from "node:assert/strict";
import https from "node:https";
import test, { type TestContext } from "node:test";

import {
  getArgumentCompletions,
  runsAsTyped,
} from "../../../extensions/pi-claude-marketplace/edge/completions/provider.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

import type { LocationsResolver } from "../../../extensions/pi-claude-marketplace/edge/completions/data.ts";
import type {
  MarketplaceStateRecordLike,
  PluginIndexRow,
} from "../../../extensions/pi-claude-marketplace/orchestrators/edge-deps.ts";
import type { CompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

/** The shape of one emitted suggestion, written out rather than imported. */
interface Suggestion {
  readonly label: string;
  readonly value: string;
  readonly description?: string;
}

interface SeededResolver {
  readonly completionCache: CompletionCache;
  readonly resolver: LocationsResolver;
}

/**
 * The user-scope marketplace. Its rows span the installed inventory, the two
 * not-yet-installed buckets install accepts, the degraded bucket only the
 * partial install accepts, and the broken bucket only fetch accepts.
 */
function hubManifest(): readonly PluginIndexRow[] {
  return [
    { name: "held", status: "installed" },
    { name: "outdated", status: "upgradable" },
    { name: "fresh", status: "available" },
    { name: "not-fetched", status: "remote" },
    { name: "degraded", status: "partially-available" },
    { name: "broken", status: "unavailable" },
  ];
}

/** The five status filters that `list` and `search` share, completed after `head`. */
function statusFilterSuggestions(
  head: string,
): { label: string; value: string; description: string }[] {
  const filters: readonly (readonly [string, string])[] = [
    ["--installed", "Show installed plugins"],
    ["--available", "Show available plugins"],
    ["--unavailable", "Show unavailable plugins"],
    ["--partial", "Show partially available plugins"],
    ["--remote", "Show remote plugins"],
  ];
  return filters.map(([label, description]) => ({
    label,
    value: `${head} ${label} `,
    description,
  }));
}

/** The project-scope marketplace, so an explicit scope flag changes the list. */
function labManifest(): readonly PluginIndexRow[] {
  return [
    { name: "lab-held", status: "installed" },
    { name: "lab-fresh", status: "available" },
  ];
}

function marketplacesForScope(scope: Scope): Record<string, MarketplaceStateRecordLike> {
  return scope === "user" ? { hub: { plugins: {} } } : { lab: { plugins: {} } };
}

function manifestFor(scope: Scope, marketplace: string): readonly PluginIndexRow[] {
  if (scope === "user" && marketplace === "hub") {
    return hubManifest();
  }

  if (scope === "project" && marketplace === "lab") {
    return labManifest();
  }

  return [];
}

/** The option keys per scope. `held@hub` is in both scopes with other options. */
function configurableOptionsFor(scope: Scope): ReadonlyMap<string, readonly string[]> {
  return scope === "user"
    ? new Map([
        ["held@hub", ["mode", "model", "depth"]],
        ["sealed@hub", ["token"]],
      ])
    : new Map([["held@hub", ["url", "mode"]]]);
}

/**
 * Replace `https.request`, Node's in-process HTTPS client, with a fail-fast
 * throw owned by the test context, which restores it after the case.
 *
 * This is a HERMETICITY DEVICE, not an offline proof, and no case asserts a
 * call count against it. The import closure of `provider.ts` and `data.ts`
 * holds no HTTP client of any kind, so a zero asserted here could not rise
 * whatever these modules did. What the replacement buys is that a dial-out this
 * surface acquires LATER fails the case where it happens instead of passing
 * silently -- on the sibling pair, a live `https.request` call
 * planted in `getMarketplaceNamesAcrossScopes` left the whole suite green while
 * the watched door was `globalThis.fetch` and turned five cases red once the
 * door was this one.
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
    throw new Error("the completion provider must not open a network connection");
  });
}

/**
 * One resolver over the two seeded marketplaces and one completion-cache owner
 * per case.
 *
 * No environment is substituted here. Nothing in the import closure of
 * `provider.ts` and `data.ts` reads `process.env`, `homedir()` or
 * `getAgentDir()` on these paths: the injected resolver answers every read.
 */
function seedResolver(t: TestContext): SeededResolver {
  installNetworkTrap(t);

  const resolver = {
    loadStateForScope: (
      scope: Scope,
    ): Promise<{ marketplaces: Record<string, MarketplaceStateRecordLike> }> =>
      Promise.resolve({ marketplaces: marketplacesForScope(scope) }),

    pluginRows: (scope: Scope, marketplace: string): Promise<readonly PluginIndexRow[]> =>
      Promise.resolve(manifestFor(scope, marketplace)),

    configurableOptions: (scope: Scope): Promise<ReadonlyMap<string, readonly string[]>> =>
      Promise.resolve(configurableOptionsFor(scope)),
  } satisfies LocationsResolver;

  return { completionCache: createCompletionCache(), resolver };
}

// ---------------------------------------------------------------------------
// AAP-04: the value `autoapply` sets.
// ---------------------------------------------------------------------------

for (const { prefix, expected } of [
  {
    prefix: "autoapply ",
    expected: [
      { label: "on", value: "autoapply on " },
      { label: "off", value: "autoapply off " },
      { label: "inherit", value: "autoapply inherit " },
    ],
  },
  { prefix: "autoapply of", expected: [{ label: "off", value: "autoapply off " }] },
  {
    prefix: "autoapply i",
    expected: [{ label: "inherit", value: "autoapply inherit " }],
  },
  {
    prefix: "autoapply --scope project --local inh",
    expected: [{ label: "inherit", value: "autoapply --scope project --local inherit " }],
  },
  {
    prefix: "autoapply --local o",
    expected: [
      { label: "on", value: "autoapply --local on " },
      { label: "off", value: "autoapply --local off " },
    ],
  },
]) {
  test(`AAP-04 offers matching values after "${prefix}"`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

for (const prefix of ["autoapply on ", "autoapply inherit "]) {
  test(`AAP-04 offers no second value after "${prefix}"`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.strictEqual(suggestions, null);
  });
}

// ---------------------------------------------------------------------------
// TC-1: the top-level subcommand vocabulary.
// ---------------------------------------------------------------------------

test("TC-1 offers the whole top-level vocabulary at an empty prefix, in declaration order", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "bootstrap", value: "bootstrap " },
    { label: "install", value: "install " },
    { label: "uninstall", value: "uninstall " },
    { label: "prune", value: "prune " },
    { label: "update", value: "update " },
    { label: "fetch", value: "fetch " },
    { label: "reinstall", value: "reinstall " },
    { label: "list", value: "list " },
    { label: "ls", value: "ls " },
    { label: "info", value: "info " },
    { label: "search", value: "search " },
    { label: "pending", value: "pending " },
    { label: "apply", value: "apply " },
    { label: "reset", value: "reset " },
    { label: "autoapply", value: "autoapply " },
    { label: "enable", value: "enable " },
    { label: "disable", value: "disable " },
    { label: "configure", value: "configure " },
    { label: "config", value: "config " },
    { label: "import", value: "import " },
    { label: "browse", value: "browse " },
    { label: "manage", value: "manage " },
    { label: "errors", value: "errors " },
    { label: "reload", value: "reload " },
    { label: "marketplace", value: "marketplace " },
    { label: "market", value: "market " },
    { label: "help", value: "help " },
  ]);
});

test("TC-1 offers reload beside reinstall (RELOADCMD-D1)", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("re", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "reinstall", value: "reinstall " },
    { label: "reset", value: "reset " },
    { label: "reload", value: "reload " },
  ]);
});

for (const prefix of [
  "reload -",
  "browse --scope ",
  "reload --scope p",
  "help --scope ",
  "marketplace help --scope ",
  "market help --scope u",
  "configure -",
  "configure held@hub -",
  "configure held@hub mode=slow --sc",
]) {
  test(`offers no flag for ${JSON.stringify(prefix)} (RELOADCMD-D1, D-PO1-07)`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

for (const { prefix, expected } of [
  { prefix: "ins", expected: [{ label: "install", value: "install " }] },
  {
    prefix: "l",
    expected: [
      { label: "list", value: "list " },
      { label: "ls", value: "ls " },
    ],
  },
  {
    prefix: "m",
    expected: [
      { label: "manage", value: "manage " },
      { label: "marketplace", value: "marketplace " },
      { label: "market", value: "market " },
    ],
  },
  { prefix: "INS", expected: [] },
  { prefix: "frob", expected: [] },
] satisfies readonly { prefix: string; expected: readonly Suggestion[] }[]) {
  test(`TC-1 narrows the top-level vocabulary to ${String(expected.length)} entr(ies) for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

// ---------------------------------------------------------------------------
// Exact-token promotion: an exact subcommand token advances the cursor to the
// next argument instead of re-offering the subcommand. The one-character-short
// partner is what makes the promotion observable.
// ---------------------------------------------------------------------------

test("a top-level token one character short still offers the subcommand vocabulary", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("marketplac", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [{ label: "marketplace", value: "marketplace " }]);
});

test("TC-2 promotes an exact top-level token with no trailing space to the next argument", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("marketplace", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "add", value: "marketplace add " },
    { label: "remove", value: "marketplace remove " },
    { label: "rm", value: "marketplace rm " },
    { label: "list", value: "marketplace list " },
    { label: "ls", value: "marketplace ls " },
    { label: "info", value: "marketplace info " },
    { label: "update", value: "marketplace update " },
    { label: "autoupdate", value: "marketplace autoupdate " },
    { label: "noautoupdate", value: "marketplace noautoupdate " },
    { label: "help", value: "marketplace help " },
  ]);
});

test("TC-2 offers the marketplace vocabulary after the marketplace token and a space", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("marketplace ", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "add", value: "marketplace add " },
    { label: "remove", value: "marketplace remove " },
    { label: "rm", value: "marketplace rm " },
    { label: "list", value: "marketplace list " },
    { label: "ls", value: "marketplace ls " },
    { label: "info", value: "marketplace info " },
    { label: "update", value: "marketplace update " },
    { label: "autoupdate", value: "marketplace autoupdate " },
    { label: "noautoupdate", value: "marketplace noautoupdate " },
    { label: "help", value: "marketplace help " },
  ]);
});

for (const { prefix, expected } of [
  {
    prefix: "marketplace r",
    expected: [
      { label: "remove", value: "marketplace remove " },
      { label: "rm", value: "marketplace rm " },
    ],
  },
  { prefix: "marketplace remov", expected: [{ label: "remove", value: "marketplace remove " }] },
  { prefix: "marketplace h", expected: [{ label: "help", value: "marketplace help " }] },
  { prefix: "marketplace zz", expected: [] },
] satisfies readonly { prefix: string; expected: readonly Suggestion[] }[]) {
  test(`TC-2 narrows the marketplace vocabulary to ${String(expected.length)} entr(ies) for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

test("TC-2 promotes an exact marketplace subcommand token to the name argument", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("marketplace remove", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "hub", value: "marketplace remove hub " },
    { label: "lab", value: "marketplace remove lab " },
  ]);
});

// ---------------------------------------------------------------------------
// TC-5: the marketplace-name argument.
// ---------------------------------------------------------------------------

for (const { prefix, expected } of [
  {
    prefix: "list ",
    expected: [
      { label: "hub", value: "list hub " },
      { label: "lab", value: "list lab " },
    ],
  },
  {
    prefix: "ls ",
    expected: [
      { label: "hub", value: "ls hub " },
      { label: "lab", value: "ls lab " },
    ],
  },
  {
    prefix: "marketplace remove ",
    expected: [
      { label: "hub", value: "marketplace remove hub " },
      { label: "lab", value: "marketplace remove lab " },
    ],
  },
  {
    prefix: "marketplace remove h",
    expected: [{ label: "hub", value: "marketplace remove hub " }],
  },
] satisfies readonly { prefix: string; expected: readonly Suggestion[] }[]) {
  test(`TC-5 offers marketplace names from both scopes for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

test("TC-5 offers no name argument for a marketplace verb that takes none", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("marketplace add ", resolver, completionCache);

  // assert
  assert.strictEqual(suggestions, null);
});

test("TC-5 offers nothing past the single marketplace name a list head accepts", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("list hub ", resolver, completionCache);

  // assert
  assert.strictEqual(suggestions, null);
});

// ---------------------------------------------------------------------------
// TC-4: the scope flag value list, offered after the scope flag and nowhere
// else. Every other position above and below compares its whole list, so the
// two scope values are asserted absent there by that comparison.
// ---------------------------------------------------------------------------

for (const { prefix, expected } of [
  {
    prefix: "install --scope ",
    expected: [
      { label: "user", value: "install --scope user " },
      { label: "project", value: "install --scope project " },
    ],
  },
  {
    prefix: "autoapply inherit --scope ",
    expected: [
      { label: "user", value: "autoapply inherit --scope user " },
      { label: "project", value: "autoapply inherit --scope project " },
    ],
  },
  { prefix: "install --scope u", expected: [{ label: "user", value: "install --scope user " }] },
  {
    prefix: "--scope ",
    expected: [
      { label: "user", value: "--scope user " },
      { label: "project", value: "--scope project " },
    ],
  },
] satisfies readonly { prefix: string; expected: readonly Suggestion[] }[]) {
  test(`TC-4 offers the scope values after the scope flag for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

test("TC-4 offers nothing for a scope flag pair that carries no subcommand", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("--scope user ", resolver, completionCache);

  // assert
  assert.strictEqual(suggestions, null);
});

// ---------------------------------------------------------------------------
// TC-3: long-flag names. The per-verb SET is pinned by the flag-catalog drift
// guard; what these cases carry is the prepended global scope entry, its
// position, each item's rebuilt value, and the `ls` alias resolving to `list`.
// ---------------------------------------------------------------------------

test("TC-3 prepends the global scope flag before a verb's own completable flags", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("install -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "install --scope ", description: "Scope: user or project" },
    {
      label: "--map-model",
      value: "install --map-model ",
      description: "Accepted, but has no effect: an agent runs on the model of its file",
    },
    {
      label: "--partial",
      value: "install --partial ",
      description: "Install over collisions and unsupported components (not unavailable)",
    },
    {
      label: "--local",
      value: "install --local ",
      description:
        "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)",
    },
    {
      label: "--marketplace",
      value: "install --marketplace ",
      description: "Add a marketplace source and install from it",
    },
    {
      label: "--config",
      value: "install --config ",
      description: "Set an option of the plugin, KEY=VALUE",
    },
  ]);
});

for (const prefix of [
  "install fresh@hub --market",
  "install owner/repo --market",
  "disable held@hub --all",
]) {
  test(`omits a flag that cannot follow the target in ${prefix}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

for (const prefix of [
  "install --config ",
  "install --config -",
  "install fresh@hub --config ",
  "install fresh@hub --config mode=",
]) {
  test(`D-PO3-07: offers an empty list after the option flag for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

for (const { situation, prefix } of [
  { situation: "a pair that ends in an open quote", prefix: 'install fresh@hub --config url="a -' },
  {
    situation: "an open quote that holds the text of a flag",
    prefix: 'install fresh@hub --config url="a --scope ',
  },
  { situation: "an open quote after a pair", prefix: "install --config mode=slow 'fr" },
  {
    situation: "an open quote before the option flag",
    prefix: "install 'fresh@hub --config mode=slow --",
  },
  { situation: "a pair joined to its flag", prefix: "install --config=mode=slow fr" },
  { situation: "a pair in one pair of quotes with its flag", prefix: "install '--config a=b' --" },
  { situation: "a quoted part of a value", prefix: 'install --config mode=a"b c" fr' },
  { situation: "a flag in the place of a pair", prefix: "install --config --partial fr" },
]) {
  test(`D-PO3-03: offers an empty list on an install line with ${situation}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

for (const { situation, prefix, expected } of [
  {
    situation: "a flag and keeps two spaces and a tab in a value",
    prefix: 'install fresh@hub  --config url="a  b\tc" --pa',
    expected: [
      {
        label: "--partial",
        value: 'install fresh@hub  --config url="a  b\tc" --partial ',
        description: "Install over collisions and unsupported components (not unavailable)",
      },
    ],
  },
  {
    situation: "a scope and keeps a line end in a value",
    prefix: 'install fresh@hub --config "url=a\nb" --scope p',
    expected: [
      { label: "project", value: 'install fresh@hub --config "url=a\nb" --scope project ' },
    ],
  },
  {
    situation: "the plugins after a pair",
    prefix: "install --config url=1 ",
    expected: [
      { label: "fresh@hub", value: "install --config url=1 fresh@hub " },
      { label: "not-fetched@hub", value: "install --config url=1 not-fetched@hub " },
    ],
  },
  {
    situation: "a plugin after two pairs and keeps two spaces in a value",
    prefix: `install --config url='a  b' --config "mode=x" fr`,
    expected: [
      { label: "fresh@hub", value: `install --config url='a  b' --config "mode=x" fresh@hub ` },
    ],
  },
  {
    situation: "the marketplace of a plugin after a pair",
    prefix: "install --config url=1 fresh@",
    expected: [{ label: "fresh@hub", value: "install --config url=1 fresh@hub " }],
  },
  {
    situation: "a plugin of the typed scope and reads no flag from a value",
    prefix: 'install --config url="--partial --scope user" --scope project lab-',
    expected: [
      {
        label: "lab-fresh@lab",
        value: 'install --config url="--partial --scope user" --scope project lab-fresh@lab ',
      },
    ],
  },
] satisfies readonly { situation: string; prefix: string; expected: readonly Suggestion[] }[]) {
  test(`D-PO3-03: offers ${situation} on an install line`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

test("D-PO3-03: offers nothing after the plugin of an install line with a pair", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions(
    "install --config url=1 fresh@hub not",
    resolver,
    completionCache,
  );

  // assert
  assert.strictEqual(suggestions, null);
});

test("D-PO3-07: still offers the flags of a verb that does not take the option flag after it", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("enable --config -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(
    suggestions?.map(({ label }) => label),
    ["--scope", "--local"],
  );
});

test("TC-3 offers only scope and preview flags for standalone prune", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("prune -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "prune --scope ", description: "Scope: user or project" },
    {
      label: "--dry-run",
      value: "prune --dry-run ",
      description: "Preview dependency plugins that prune would remove",
    },
  ]);
});

test("TC-3 offers the scope and keep-data flags for reset (RST-01)", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("reset -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "reset --scope ", description: "Scope: user or project" },
    {
      label: "--keep-data",
      value: "reset --keep-data ",
      description: "Keep the scope's plugin data; data/_shared is always kept",
    },
  ]);
});

test("TC-3 offers the scope, keep-data and local flags for reinstall (D-RG17-17)", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("reinstall -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "reinstall --scope ", description: "Scope: user or project" },
    {
      label: "--keep-data",
      value: "reinstall --keep-data ",
      description: "Preserve the plugin's persistent data directory",
    },
    {
      label: "--local",
      value: "reinstall --local ",
      description:
        "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)",
    },
  ]);
});

test("TC-3 offers only the scope flag for apply (APL-04)", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("apply --", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "apply --scope ", description: "Scope: user or project" },
  ]);
});

test("TC-3 offers the scope flag, list's status filters, and the limit flag for search (SCMD-02)", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("search -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "search --scope ", description: "Scope: user or project" },
    ...statusFilterSuggestions("search"),
    {
      label: "--limit",
      value: "search --limit ",
      description: "Show at most <n> matches (default: 20)",
    },
  ]);
});

// SCMD-02, ER-F05: the token after the limit flag is its value, so a flag
// offered there would be read as the value. The empty list, not null, keeps
// Pi from offering anything there.
for (const prefix of ["search review --limit ", "search review --limit -"]) {
  test(`SCMD-02 offers an empty list after the limit flag for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

for (const { prefix, labels } of [
  {
    prefix: "search review --limit 5 -",
    labels: [
      "--scope",
      "--installed",
      "--available",
      "--unavailable",
      "--partial",
      "--remote",
      "--limit",
    ],
  },
  {
    prefix: "list --limit -",
    labels: [
      "--scope",
      "--installed",
      "--available",
      "--unavailable",
      "--partial",
      "--remote",
      "--enabled",
      "--disabled",
      "--json",
      "--data-size",
    ],
  },
]) {
  test(`SCMD-02 still offers the verb's flags for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(
      suggestions?.map(({ label }) => label),
      labels,
    );
  });
}

test("TC-3 resolves the ls alias to the list flag entries", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("ls -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "ls --scope ", description: "Scope: user or project" },
    ...statusFilterSuggestions("ls"),
    { label: "--enabled", description: "Show enabled plugins", value: "ls --enabled " },
    { label: "--disabled", description: "Show disabled plugins", value: "ls --disabled " },
    { label: "--json", description: "Return one JSON result", value: "ls --json " },
    {
      label: "--data-size",
      description: "Measure saved data with --json",
      value: "ls --data-size ",
    },
  ]);
});

test("TC-3 offers the global scope flag alone for a head the catalog does not carry", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("marketplace -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "marketplace --scope ", description: "Scope: user or project" },
  ]);
});

test("TC-3 narrows the flag entries by the typed long-flag prefix", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("install --m", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    {
      label: "--map-model",
      value: "install --map-model ",
      description: "Accepted, but has no effect: an agent runs on the model of its file",
    },
    {
      label: "--marketplace",
      value: "install --marketplace ",
      description: "Add a marketplace source and install from it",
    },
  ]);
});

// ---------------------------------------------------------------------------
// TC-6: the plugin-reference argument. Each row names the completion mode its
// head maps to by hand. The seeded manifests carry rows eligible for one mode
// and not another, so a head rerouted to a different mode changes its list.
// ---------------------------------------------------------------------------

for (const { prefix, mode, expected } of [
  {
    prefix: "install ",
    mode: "install",
    expected: [
      { label: "fresh@hub", value: "install fresh@hub " },
      { label: "not-fetched@hub", value: "install not-fetched@hub " },
    ],
  },
  {
    prefix: "uninstall ",
    mode: "uninstall",
    expected: [
      { label: "lab-held@lab", value: "uninstall lab-held@lab " },
      { label: "held@hub", value: "uninstall held@hub " },
      { label: "outdated@hub", value: "uninstall outdated@hub " },
    ],
  },
  {
    prefix: "update ",
    mode: "update",
    expected: [
      { label: "lab-held@lab", value: "update lab-held@lab " },
      { label: "held@hub", value: "update held@hub " },
      { label: "outdated@hub", value: "update outdated@hub " },
    ],
  },
  {
    prefix: "fetch ",
    mode: "fetch",
    expected: [
      { label: "lab-fresh@lab", value: "fetch lab-fresh@lab " },
      { label: "fresh@hub", value: "fetch fresh@hub " },
      { label: "not-fetched@hub", value: "fetch not-fetched@hub " },
      { label: "degraded@hub", value: "fetch degraded@hub " },
      { label: "broken@hub", value: "fetch broken@hub " },
    ],
  },
  {
    prefix: "reinstall ",
    mode: "reinstall",
    expected: [
      { label: "lab-held@lab", value: "reinstall lab-held@lab " },
      { label: "held@hub", value: "reinstall held@hub " },
      { label: "outdated@hub", value: "reinstall outdated@hub " },
    ],
  },
  {
    prefix: "info ",
    mode: "info",
    expected: [
      { label: "held@hub", value: "info held@hub " },
      { label: "outdated@hub", value: "info outdated@hub " },
      { label: "fresh@hub", value: "info fresh@hub " },
      { label: "not-fetched@hub", value: "info not-fetched@hub " },
      { label: "degraded@hub", value: "info degraded@hub " },
      { label: "broken@hub", value: "info broken@hub " },
      { label: "lab-held@lab", value: "info lab-held@lab " },
      { label: "lab-fresh@lab", value: "info lab-fresh@lab " },
    ],
  },
  {
    prefix: "enable ",
    mode: "enable",
    expected: [
      { label: "lab-held@lab", value: "enable lab-held@lab " },
      { label: "held@hub", value: "enable held@hub " },
      { label: "outdated@hub", value: "enable outdated@hub " },
    ],
  },
  {
    prefix: "disable ",
    mode: "disable",
    expected: [
      { label: "lab-held@lab", value: "disable lab-held@lab " },
      { label: "held@hub", value: "disable held@hub " },
      { label: "outdated@hub", value: "disable outdated@hub " },
    ],
  },
  {
    prefix: "configure ",
    mode: "configure",
    expected: [
      { label: "held@hub", value: "configure held@hub " },
      { label: "sealed@hub", value: "configure sealed@hub " },
    ],
  },
] satisfies readonly { prefix: string; mode: string; expected: readonly Suggestion[] }[]) {
  test(`TC-6 completes plugin references for ${JSON.stringify(prefix)} through the ${mode} mode`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

// The other half of each head's branch configuration: whether the bare
// `@<marketplace>` form is accepted. It is invisible at a plain plugin cursor
// and is observable only at an `@` cursor, so each head is driven there too.
for (const { prefix, expected } of [
  { prefix: "install @", expected: [] },
  { prefix: "uninstall @", expected: [] },
  {
    prefix: "update @",
    expected: [
      { label: "@lab", value: "update @lab " },
      { label: "@hub", value: "update @hub " },
    ],
  },
  {
    prefix: "fetch @",
    expected: [
      { label: "@lab", value: "fetch @lab " },
      { label: "@hub", value: "fetch @hub " },
    ],
  },
  {
    prefix: "reinstall @",
    expected: [
      { label: "@lab", value: "reinstall @lab " },
      { label: "@hub", value: "reinstall @hub " },
    ],
  },
  { prefix: "info @", expected: [] },
  { prefix: "enable @", expected: [] },
  { prefix: "disable @", expected: [] },
  { prefix: "configure @", expected: [] },
] satisfies readonly { prefix: string; expected: readonly Suggestion[] }[]) {
  test(`TC-6 offers ${String(expected.length)} bare marketplace target(s) for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

// D-54-01 / ENBL-01 / ENBL-02: enable and disable carry an explicit scope into
// the same installed-inventory candidate map their siblings use. The info head
// is the one exception -- it forwards the scope and the data layer ignores it,
// which is the promise the info row below states.
for (const { prefix, mode, expected } of [
  {
    prefix: "install --scope project ",
    mode: "install",
    expected: [
      { label: "lab-fresh@lab", value: "install --scope project lab-fresh@lab " },
      { label: "fresh@hub", value: "install --scope project fresh@hub " },
      { label: "not-fetched@hub", value: "install --scope project not-fetched@hub " },
    ],
  },
  {
    prefix: "uninstall --scope user ",
    mode: "uninstall",
    expected: [
      { label: "held@hub", value: "uninstall --scope user held@hub " },
      { label: "outdated@hub", value: "uninstall --scope user outdated@hub " },
    ],
  },
  {
    prefix: "update --scope user ",
    mode: "update",
    expected: [
      { label: "held@hub", value: "update --scope user held@hub " },
      { label: "outdated@hub", value: "update --scope user outdated@hub " },
    ],
  },
  {
    prefix: "fetch --scope user ",
    mode: "fetch",
    expected: [
      { label: "fresh@hub", value: "fetch --scope user fresh@hub " },
      { label: "not-fetched@hub", value: "fetch --scope user not-fetched@hub " },
      { label: "degraded@hub", value: "fetch --scope user degraded@hub " },
      { label: "broken@hub", value: "fetch --scope user broken@hub " },
    ],
  },
  {
    prefix: "reinstall --scope user ",
    mode: "reinstall",
    expected: [
      { label: "held@hub", value: "reinstall --scope user held@hub " },
      { label: "outdated@hub", value: "reinstall --scope user outdated@hub " },
    ],
  },
  {
    prefix: "info --scope project ",
    mode: "info",
    expected: [
      { label: "held@hub", value: "info --scope project held@hub " },
      { label: "outdated@hub", value: "info --scope project outdated@hub " },
      { label: "fresh@hub", value: "info --scope project fresh@hub " },
      { label: "not-fetched@hub", value: "info --scope project not-fetched@hub " },
      { label: "degraded@hub", value: "info --scope project degraded@hub " },
      { label: "broken@hub", value: "info --scope project broken@hub " },
      { label: "lab-held@lab", value: "info --scope project lab-held@lab " },
      { label: "lab-fresh@lab", value: "info --scope project lab-fresh@lab " },
    ],
  },
  {
    prefix: "enable --scope user ",
    mode: "enable",
    expected: [
      { label: "held@hub", value: "enable --scope user held@hub " },
      { label: "outdated@hub", value: "enable --scope user outdated@hub " },
    ],
  },
  {
    prefix: "disable --scope user ",
    mode: "disable",
    expected: [
      { label: "held@hub", value: "disable --scope user held@hub " },
      { label: "outdated@hub", value: "disable --scope user outdated@hub " },
    ],
  },
] satisfies readonly { prefix: string; mode: string; expected: readonly Suggestion[] }[]) {
  test(`TC-6 carries an explicit scope into the ${mode} mode for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

for (const { prefix, mode, expected } of [
  {
    prefix: "install --partial ",
    mode: "install",
    expected: [
      { label: "fresh@hub", value: "install --partial fresh@hub " },
      { label: "degraded@hub", value: "install --partial degraded@hub " },
    ],
  },
  {
    prefix: "update --partial ",
    mode: "update",
    expected: [{ label: "outdated@hub", value: "update --partial outdated@hub " }],
  },
] satisfies readonly { prefix: string; mode: string; expected: readonly Suggestion[] }[]) {
  test(`TC-6 shifts the ${mode} candidate set when the partial flag precedes the reference`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

test("TC-6 treats the partial flag as a positional for a head that does not accept it", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions(
    "reinstall --partial ",
    resolver,
    completionCache,
  );

  // assert
  assert.strictEqual(suggestions, null);
});

// ---------------------------------------------------------------------------
// The null sentinel: the Pi-tui contract requires null, not an empty list, so
// other providers still get a turn.
// ---------------------------------------------------------------------------

for (const prefix of [
  "pending ",
  "apply ",
  "import ",
  "bootstrap ",
  "frobnicate ",
  "install alpha extra ",
]) {
  test(`offers nothing at the argument after ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.strictEqual(suggestions, null);
  });
}

test("TC-6 / SCACHE-01: plugin references reach the resolver with the cache of the lookup", async (t) => {
  // arrange
  const { completionCache, resolver: seededResolver } = seedResolver(t);
  const receivedCaches: CompletionCache[] = [];
  const resolver: LocationsResolver = {
    ...seededResolver,
    pluginRows: (_scope, _marketplace, receivedCache) => {
      receivedCaches.push(receivedCache);
      return Promise.resolve([{ name: "held", status: "installed" }]);
    },
  };

  // act
  const suggestions = await getArgumentCompletions(
    "uninstall --scope user ",
    resolver,
    completionCache,
  );

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "held@hub", value: "uninstall --scope user held@hub " },
  ]);
  assert.strictEqual(receivedCaches.length, 1);
  assert.strictEqual(receivedCaches[0], completionCache);
});

// ---------------------------------------------------------------------------
// D-PO3-07: `configure` completes a plugin with options, then its option keys.
// ---------------------------------------------------------------------------

for (const { situation, prefix, expected } of [
  {
    situation: "the plugins with options after the config alias",
    prefix: "config",
    expected: [
      { label: "held@hub", value: "config held@hub " },
      { label: "sealed@hub", value: "config sealed@hub " },
    ],
  },
  {
    situation: "the remaining keys after a quoted value under the config alias",
    prefix: 'config held@hub mode="two words" mo',
    expected: [{ label: "model=", value: 'config held@hub mode="two words" model=' }],
  },
  {
    situation: "no values for a sensitive key under the config alias",
    prefix: "config sealed@hub token=",
    expected: [],
  },
  {
    situation: "the plugins with options right after the command name",
    prefix: "configure",
    expected: [
      { label: "held@hub", value: "configure held@hub " },
      { label: "sealed@hub", value: "configure sealed@hub " },
    ],
  },
  {
    situation: "the plugin that starts with the typed word",
    prefix: "configure he",
    expected: [{ label: "held@hub", value: "configure held@hub " }],
  },
  {
    situation: "nothing for an installed plugin without options",
    prefix: "configure outdated",
    expected: [],
  },
  {
    situation: "the option keys of both scopes after the plugin",
    prefix: "configure held@hub ",
    expected: [
      { label: "url=", value: "configure held@hub url=" },
      { label: "mode=", value: "configure held@hub mode=" },
      { label: "model=", value: "configure held@hub model=" },
      { label: "depth=", value: "configure held@hub depth=" },
    ],
  },
  {
    situation: "the option key that starts with the typed word",
    prefix: "configure held@hub d",
    expected: [{ label: "depth=", value: "configure held@hub depth=" }],
  },
  {
    situation: "nothing for a key in another letter case",
    prefix: "configure held@hub D",
    expected: [],
  },
  {
    situation: "nothing for a word that holds an equals sign",
    prefix: "configure held@hub mode=dummy-value-7",
    expected: [],
  },
  {
    situation: "a key behind a quoted value whose two spaces stay",
    prefix: 'configure held@hub mode="a  b" mo',
    expected: [{ label: "model=", value: 'configure held@hub mode="a  b" model=' }],
  },
  {
    situation: "the one key that no pair on the line sets, a quoted pair and empty values included",
    prefix: 'configure  held@hub  "url=a  b"  mode= depth= ',
    expected: [{ label: "model=", value: 'configure  held@hub  "url=a  b"  mode= depth= model=' }],
  },
  {
    situation: "a key that stands on the line in another letter case",
    prefix: "configure held@hub MODE=dummy-value-7 mod",
    expected: [
      { label: "mode=", value: "configure held@hub MODE=dummy-value-7 mode=" },
      { label: "model=", value: "configure held@hub MODE=dummy-value-7 model=" },
    ],
  },
  {
    situation: "a key that stands on the line only inside a value",
    prefix: "configure held@hub url=a=mode mode",
    expected: [
      { label: "mode=", value: "configure held@hub url=a=mode mode=" },
      { label: "model=", value: "configure held@hub url=a=mode model=" },
    ],
  },
  {
    situation: "nothing inside an open quote of a pair",
    prefix: 'configure held@hub mode="a  mo',
    expected: [],
  },
  {
    situation: "nothing after the text of a flag inside an open quote",
    prefix: 'configure held@hub url="a --scope ',
    expected: [],
  },
  {
    situation: "nothing for a word that starts with an open quote",
    prefix: "configure held@hub 'mo",
    expected: [],
  },
  {
    situation: "the plugins behind leading spaces that stay",
    prefix: "  configure",
    expected: [
      { label: "held@hub", value: "  configure held@hub " },
      { label: "sealed@hub", value: "  configure sealed@hub " },
    ],
  },
  {
    situation: "a plugin behind two spaces that stay",
    prefix: "configure  se",
    expected: [{ label: "sealed@hub", value: "configure  sealed@hub " }],
  },
  {
    situation: "the one option key of a plugin",
    prefix: "configure sealed@hub ",
    expected: [{ label: "token=", value: "configure sealed@hub token=" }],
  },
  {
    situation: "nothing after the equals sign of a key",
    prefix: "configure sealed@hub token=",
    expected: [],
  },
  {
    situation: "nothing for a pair with the value of a secret",
    prefix: "configure sealed@hub token=dummy-value-7",
    expected: [],
  },
  {
    situation: "nothing after a plugin without options",
    prefix: "configure outdated@hub ",
    expected: [],
  },
  {
    situation: "nothing after a reference without a marketplace",
    prefix: "configure held ",
    expected: [],
  },
  { situation: "nothing after a flag", prefix: "configure --scope ", expected: [] },
] satisfies readonly { situation: string; prefix: string; expected: readonly Suggestion[] }[]) {
  test(`D-PO3-07 offers ${situation}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, expected);
  });
}

// ---------------------------------------------------------------------------
// D-PL5-11: a leading `market` completes as `marketplace`, and every value
// keeps the `market` the user typed.
// ---------------------------------------------------------------------------

for (const prefix of ["market", "market "]) {
  test(`offers the marketplace vocabulary under the market alias for ${JSON.stringify(prefix)}`, async (t) => {
    // arrange
    const { completionCache, resolver } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, [
      { label: "add", value: "market add " },
      { label: "remove", value: "market remove " },
      { label: "rm", value: "market rm " },
      { label: "list", value: "market list " },
      { label: "ls", value: "market ls " },
      { label: "info", value: "market info " },
      { label: "update", value: "market update " },
      { label: "autoupdate", value: "market autoupdate " },
      { label: "noautoupdate", value: "market noautoupdate " },
      { label: "help", value: "market help " },
    ]);
  });
}

test("narrows the marketplace vocabulary under the market alias", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("market ad", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [{ label: "add", value: "market add " }]);
});

test("offers the marketplace add flags under the market alias", async (t) => {
  // arrange
  const { completionCache, resolver } = seedResolver(t);

  // act
  const suggestions = await getArgumentCompletions("market add -", resolver, completionCache);

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "--scope", value: "market add --scope ", description: "Scope: user or project" },
    {
      label: "--local",
      value: "market add --local ",
      description:
        "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)",
    },
    {
      label: "--sparse",
      value: "market add --sparse ",
      description: "Check out only the named git directories",
    },
  ]);
});

for (const verb of ["remove", "rm", "info", "update"]) {
  for (const prefix of [`market ${verb} `, `market ${verb}`]) {
    test(`offers marketplace names under the market alias for ${JSON.stringify(prefix)}`, async (t) => {
      // arrange
      const { completionCache, resolver } = seedResolver(t);

      // act
      const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

      // assert
      assert.deepStrictEqual(suggestions, [
        { label: "hub", value: `market ${verb} hub ` },
        { label: "lab", value: `market ${verb} lab ` },
      ]);
    });
  }
}

for (const verb of ["add", "remove", "rm", "autoupdate", "noautoupdate"]) {
  test(`offers local for marketplace ${verb} with its command-specific description`, async (t) => {
    // arrange
    const { resolver, completionCache } = seedResolver(t);
    const description =
      "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)";

    // act
    const suggestions = await getArgumentCompletions(
      `marketplace ${verb} --l`,
      resolver,
      completionCache,
    );

    // assert
    assert.deepStrictEqual(suggestions, [
      { label: "--local", value: `marketplace ${verb} --local `, description },
    ]);
  });
}

for (const verb of ["remove", "rm", "autoupdate", "noautoupdate"]) {
  test(`marketplace ${verb} still completes names after local`, async (t) => {
    // arrange
    const { resolver, completionCache } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(
      `marketplace ${verb} --local `,
      resolver,
      completionCache,
    );

    // assert
    assert.deepStrictEqual(suggestions, [
      { label: "hub", value: `marketplace ${verb} --local hub ` },
      { label: "lab", value: `marketplace ${verb} --local lab ` },
    ]);
  });
}

for (const prefix of ["bootstrap -", "bootstrap --scope "]) {
  test(`does not offer unsupported scope completions for ${prefix}`, async (t) => {
    // arrange
    const { resolver, completionCache } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(prefix, resolver, completionCache);

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

for (const verb of ["info", "list", "update"]) {
  test(`does not offer local for marketplace ${verb}`, async (t) => {
    // arrange
    const { resolver, completionCache } = seedResolver(t);

    // act
    const suggestions = await getArgumentCompletions(
      `marketplace ${verb} --l`,
      resolver,
      completionCache,
    );

    // assert
    assert.deepStrictEqual(suggestions, []);
  });
}

// ---------------------------------------------------------------------------
// TC-10: the commands that can run as typed.
// ---------------------------------------------------------------------------

for (const { typed, labels, runs } of [
  { typed: "autoapply", labels: ["on", "off", "inherit"], runs: true },
  { typed: "autoapply inherit", labels: ["inherit"], runs: true },
  { typed: "autoapply inh", labels: ["inherit"], runs: false },
  { typed: "autoapply on", labels: ["on"], runs: true },
  { typed: "autoapply o", labels: ["on", "off"], runs: false },
  { typed: "update", labels: ["held@hub"], runs: true },
  { typed: "update --partial", labels: ["--partial"], runs: true },
  { typed: "update --part", labels: ["--partial"], runs: false },
  { typed: "update --scope", labels: ["--scope"], runs: false },
  { typed: "update --scope user", labels: ["user"], runs: true },
  { typed: "update held@hub", labels: ["held@hub"], runs: true },
  { typed: "update held", labels: ["held@hub"], runs: false },
  { typed: "update @hub", labels: ["@hub"], runs: true },
  { typed: "update ", labels: ["held@hub"], runs: false },
  { typed: "upd", labels: ["update"], runs: false },
  { typed: "", labels: ["install"], runs: false },
  { typed: "fetch", labels: ["fresh@hub"], runs: true },
  { typed: "reinstall", labels: ["held@hub"], runs: true },
  { typed: "list", labels: ["hub", "lab"], runs: true },
  { typed: "ls", labels: ["hub", "lab"], runs: true },
  { typed: "list hub", labels: ["hub"], runs: true },
  { typed: "list hu", labels: ["hub"], runs: false },
  { typed: "install", labels: ["fresh@hub"], runs: false },
  { typed: "install --partial", labels: ["--partial"], runs: false },
  { typed: "install fresh@hub", labels: ["fresh@hub"], runs: true },
  { typed: "install @hub", labels: [], runs: false },
  { typed: "install fresh@hub --config", labels: ["--config"], runs: false },
  { typed: "install --config mode=slow --partial", labels: ["--partial"], runs: false },
  { typed: "install --config mode=slow fresh@hub", labels: ["fresh@hub"], runs: true },
  { typed: "install fresh@hub --config mode=slow --partial", labels: ["--partial"], runs: true },
  { typed: `install --config url="a b" --partial`, labels: ["--partial"], runs: false },
  { typed: `install --config url="a b" fresh@hub`, labels: ["fresh@hub"], runs: true },
  { typed: "uninstall", labels: ["held@hub"], runs: false },
  { typed: "info", labels: ["held@hub"], runs: false },
  { typed: "enable", labels: ["held@hub"], runs: false },
  { typed: "disable", labels: ["held@hub"], runs: false },
  { typed: "config", labels: ["held@hub"], runs: false },
  { typed: "config demo@fixtures", labels: ["demo@fixtures"], runs: true },
  { typed: "configure", labels: ["held@hub"], runs: false },
  { typed: "configure demo@fixtures", labels: ["demo@fixtures"], runs: true },
  { typed: "configure demo@fixtures ", labels: ["mode="], runs: false },
  { typed: "configure demo@fixtures mode", labels: ["mode=", "model="], runs: false },
  { typed: "configure demo@fixtures mode=slow", labels: ["mode=slow"], runs: true },
  { typed: "search --installed", labels: ["--installed"], runs: false },
  { typed: "search review --installed", labels: ["--installed"], runs: true },
  { typed: "search review --limit", labels: ["--limit"], runs: false },
  { typed: "search --limit 5 --installed", labels: ["--installed"], runs: false },
  { typed: "marketplace", labels: ["add"], runs: false },
  { typed: "marketplace add", labels: [], runs: false },
  { typed: "marketplace update", labels: ["hub", "lab"], runs: true },
  { typed: "marketplace autoupdate", labels: ["hub", "lab"], runs: true },
  { typed: "marketplace noautoupdate", labels: ["hub", "lab"], runs: true },
  { typed: "market update", labels: ["hub", "lab"], runs: true },
  { typed: "marketplace info", labels: ["hub", "lab"], runs: false },
  { typed: "marketplace rm", labels: ["hub", "lab"], runs: false },
  { typed: "marketplace rm hub", labels: ["hub"], runs: true },
] satisfies readonly { typed: string; labels: string[]; runs: boolean }[]) {
  test(`TC-10 ${JSON.stringify(typed)} ${runs ? "can" : "cannot"} run as typed`, () => {
    // arrange
    const suggestions = labels.map((label) => ({ label, value: label }));

    // act
    const runsUnchanged = runsAsTyped(typed, suggestions);

    // assert
    assert.strictEqual(runsUnchanged, runs);
  });
}
