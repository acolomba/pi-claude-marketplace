import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { probeDependencyTags } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-tag-probe.ts";
import { probeMarketplaceTags } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/marketplace-tag-probe.ts";
import { evaluateUpdateConstraint } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-constraint-gate.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  DependencyDeclarationsUnreadableError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { whileStateLockHeld } from "../state-lock.ts";

import type { GitBackedSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import type { ConstraintHolder } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/constraint-fold.ts";
import type { AddressedDependency } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts";
import type {
  DependencyTagListingSeam,
  DependencyTagProbeOptions,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-tag-probe.ts";
import type { MarketplaceTagListingSeam } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/marketplace-tag-probe.ts";
import type {
  UpdateConstraintOptions,
  UpdateConstraintSeam,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-constraint-gate.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { RemoteTag } from "../../../extensions/pi-claude-marketplace/platform/git.ts";

type PluginStateRecord = ExtensionState["marketplaces"][string]["plugins"][string];

function pluginRecord(overrides: Partial<PluginStateRecord> = {}): PluginStateRecord {
  return {
    version: "1.0.0",
    resolvedSource: "/plugins/x",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { workflows: [], skills: [], prompts: [], agents: [], mcpServers: [], hooks: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    ...overrides,
  };
}

/** One marketplace's `plugins` map, keyed by name, with its own `plugins` order. */
function stateOf(marketplaces: Record<string, Record<string, PluginStateRecord>>): ExtensionState {
  const built: ExtensionState["marketplaces"] = {};
  for (const [name, plugins] of Object.entries(marketplaces)) {
    built[name] = {
      name,
      scope: "project",
      source: pathSource("./mp"),
      addedFromCwd: "/cwd",
      manifestPath: "/cwd/mp/.claude-plugin/marketplace.json",
      marketplaceRoot: "/cwd/mp",
      lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
      plugins,
    };
  }

  return { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: built };
}

function dependency(
  overrides: Partial<AddressedDependency> & { readonly name: string },
): AddressedDependency {
  return { marketplace: "mp", ...overrides };
}

/** The target's own git source repository, for the git-arm cases below. */
function gitSource(): GitBackedSource {
  return { kind: "url", raw: "https://example.com/target", url: "https://example.com/target" };
}

/**
 * Probe doubles that answer `no-matching-tag` for whatever range they were
 * asked about -- the default `seamReturning` / `seamFailingWith` probe
 * members, so every pre-existing case's "admits, no pin" expectation holds
 * unchanged once stage one's probe call sits on that path.
 */
function noMatchingGitTag(
  probeOptions: DependencyTagProbeOptions,
): ReturnType<UpdateConstraintSeam["probeDependencyTags"]> {
  return Promise.resolve({ kind: "no-matching-tag", range: probeOptions.range });
}

function noMatchingMarketplaceTag(
  probeOptions: Parameters<UpdateConstraintSeam["probeMarketplaceTags"]>[0],
): ReturnType<UpdateConstraintSeam["probeMarketplaceTags"]> {
  return Promise.resolve({ kind: "no-matching-tag", range: probeOptions.range });
}

/** A seam whose `buildScopeDeclarationDetail` returns a canned result. */
function seamReturning(
  declarations: ReadonlyMap<string, readonly AddressedDependency[]>,
): UpdateConstraintSeam {
  return {
    buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
    probeDependencyTags: noMatchingGitTag,
    probeMarketplaceTags: noMatchingMarketplaceTag,
  };
}

function seamFailingWith(declarer: string, cause: Error): UpdateConstraintSeam {
  return {
    buildScopeDeclarationDetail: () =>
      Promise.resolve({ ok: false, declarer, reason: "unreadable manifest", cause }),
    probeDependencyTags: noMatchingGitTag,
    probeMarketplaceTags: noMatchingMarketplaceTag,
  };
}

function options(overrides: Partial<UpdateConstraintOptions> = {}): UpdateConstraintOptions {
  return {
    plugin: "target",
    marketplace: "mp",
    entry: { name: "target", source: pathSource("./plugins/target") },
    marketplaceRoot: "/cwd/mp",
    marketplaceSource: pathSource("/cwd/mp"),
    state: stateOf({ mp: { target: pluginRecord() } }),
    locations: locationsFor("project", "/cwd"),
    ...overrides,
  };
}

describe("evaluateUpdateConstraint", () => {
  test("UPDT-01: a target no installed record declares queries no tag listing", async () => {
    // arrange
    let calls = 0;
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => {
        calls += 1;
        return Promise.resolve({ ok: true, declarations: new Map() });
      },
      probeDependencyTags: () => {
        throw new Error("not expected: no holder means no constrained range to probe");
      },
      probeMarketplaceTags: () => {
        throw new Error("not expected: no holder means no constrained range to probe");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(options({ seam }));

    // assert -- an unconstrained fold returns before either probe is ever
    // reached; only the declaration walk itself is called, exactly once.
    assert.deepStrictEqual(verdict, { kind: "unconstrained" });
    assert.strictEqual(calls, 1);
  });

  test("UPDT-02 / D-18-17: an unreadable declarer fails the update closed and names itself", async () => {
    // arrange
    const cause = new Error(
      "cannot read the dependencies of alpha@mp: not declared by its marketplace, and its installed copy cannot be read",
    );
    const seam = seamFailingWith("alpha@mp", cause);

    // act & assert
    await assert.rejects(
      () => evaluateUpdateConstraint(options({ seam })),
      (error: unknown) => {
        assert.ok(error instanceof DependencyDeclarationsUnreadableError);
        assert.strictEqual(error.declarer, "alpha@mp");
        assert.strictEqual(
          error.message,
          "cannot read the dependencies of alpha@mp: not declared by its marketplace, and its installed copy cannot be read",
        );
        return true;
      },
    );
  });

  test("UPDT-01: two overlapping declared ranges admit their intersection", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
      ["beta@mp", [dependency({ name: "target", version: ">=1.2.0" })]],
    ]);
    const state = stateOf({
      mp: { target: pluginRecord(), alpha: pluginRecord(), beta: pluginRecord() },
    });

    // act
    const verdict = await evaluateUpdateConstraint(
      options({ state, seam: seamReturning(declarations) }),
    );

    // assert
    const expectedHolders: readonly ConstraintHolder[] = [
      { key: "alpha@mp", range: "^1.0.0", disabled: false },
      { key: "beta@mp", range: ">=1.2.0", disabled: false },
    ];
    assert.deepStrictEqual(verdict, {
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0 >=1.2.0",
      holders: expectedHolders,
      // D-10-14: `options()` defaults to a `path` entry source and the
      // default seam's `probeMarketplaceTags` answers `no-matching-tag`, so
      // this falls back to the marketplace's current copy.
      fellBackToCurrentCopy: true,
      // D-10-13: no tag matched, so nothing established a ceiling and the
      // disclosure names the range alone.
      disclosure:
        'constrained to the combined range (^1.0.0, >=1.2.0) -- required by "alpha@mp", "beta@mp"',
    });
  });

  test("an empty scope needs no declaration walk", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(tmpdir(), "update-constraint-empty-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const locations = locationsFor("project", root);
    const state: ExtensionState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };

    // act
    const verdict = await evaluateUpdateConstraint(options({ state, locations }));

    // assert
    assert.deepStrictEqual(verdict, { kind: "unconstrained" });
  });

  test("a sole installed target needs no declaration lock", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(tmpdir(), "update-constraint-target-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const locations = locationsFor("project", root);
    await mkdir(locations.extensionRoot, { recursive: true });

    // act
    const verdict = await whileStateLockHeld(locations, () =>
      evaluateUpdateConstraint(options({ locations })),
    );

    // assert
    assert.deepStrictEqual(verdict, { kind: "unconstrained" });
  });

  for (const { title, excludedVersions, expectedVerdict } of [
    {
      title: "requesters replace their installed declarations and still probe path tags",
      excludedVersions: [],
      expectedVerdict: {
        kind: "admits",
        range: "1.0.0",
        holders: [{ key: "app@other", range: "1.0.0", disabled: false }],
        fellBackToCurrentCopy: true,
        disclosure: 'constrained to the combined range (1.0.0) -- required by "app@other"',
      },
    },
    {
      title: "requesters still respect excluded versions without a declaration lock",
      excludedVersions: ["1.0.0"],
      expectedVerdict: {
        kind: "held",
        cause: 'the declared ranges admit no version in common (1.0.0) -- required by "app@other"',
      },
    },
  ]) {
    test(title, async (t) => {
      // arrange
      const root = await mkdtemp(path.join(tmpdir(), "update-constraint-requester-"));
      t.after(() => rm(root, { recursive: true, force: true }));
      const locations = locationsFor("project", root);
      await mkdir(locations.extensionRoot, { recursive: true });
      const state = stateOf({ mp: { target: pluginRecord() }, other: { app: pluginRecord() } });

      // act
      const verdict = await whileStateLockHeld(locations, () =>
        evaluateUpdateConstraint(
          options({
            locations,
            state,
            marketplaceRoot: root,
            requesters: [{ key: "app@other", ranges: ["1.0.0"] }],
            excludedVersions,
          }),
        ),
      );

      // assert
      assert.deepStrictEqual(verdict, expectedVerdict);
    });
  }

  for (const { title, cause } of [
    {
      title: "D-05-07 / D-18-17: a marketplace manifest load failure",
      cause: new Error("cannot read the dependencies of app@mp"),
    },
    {
      title: "D-05-07 / D-18-17: a declarer its marketplace does not list",
      cause: new Error(
        "cannot read the dependencies of helper@mp: not declared by its marketplace, and its installed copy cannot be read",
      ),
    },
    {
      title: "D-05-07 / D-18-17: a declarer's own manifest present but unusable",
      cause: new Error(
        "cannot read the dependencies of helper@mp: its own manifest is present but cannot be read",
      ),
    },
    {
      title: "D-05-07 / D-18-17: a declaration that parses as unusable",
      cause: new Error("cannot read the dependencies of helper@mp: dependencies.0: Invalid input"),
    },
  ] as const) {
    test(`UPDT-02: ${title} fails the update closed and names itself, verbatim`, async () => {
      // arrange
      const seam = seamFailingWith("helper@mp", cause);

      // act & assert -- the error's message is the walk's own message string,
      // passed through unchanged.
      await assert.rejects(
        () => evaluateUpdateConstraint(options({ seam })),
        (error: unknown) => {
          assert.ok(error instanceof DependencyDeclarationsUnreadableError);
          assert.strictEqual(error.declarer, "helper@mp");
          assert.strictEqual(error.message, cause.message);
          assert.doesNotMatch(error.message, /(^|\s)\//u);
          return true;
        },
      );
    });
  }

  test("UPDT-01: the highest git tag satisfying the intersection is pinned", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const source = gitSource();
    const calls: DependencyTagProbeOptions[] = [];
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: (probeOptions) => {
        calls.push(probeOptions);
        return Promise.resolve({
          kind: "pinned",
          tag: "target--v1.4.0",
          oid: "oid-git",
          version: "1.4.0",
        });
      },
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({
        state,
        entry: { name: "target", source },
        seam,
      }),
    );

    // assert -- the pin is the probe double's own oid/version, sorted,
    // filtered or re-derived nothing.
    assert.deepStrictEqual(verdict, {
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0",
      holders: [{ key: "alpha@mp", range: "^1.0.0", disabled: false }],
      pin: { oid: "oid-git", version: "1.4.0" },
      fellBackToCurrentCopy: false,
      disclosure:
        'already the highest version the combined range admits (^1.0.0) -- required by "alpha@mp"',
    });
    // The probe gets no auth context: it binds the bundle of the source's
    // address itself (AUTH-09).
    assert.deepStrictEqual(calls, [{ pluginName: "target", source, range: ">=1.0.0 <2.0.0-0" }]);
  });

  test("GV-01: a plugin directory entry queries no tag listing and admits its range unpinned", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      [
        "alpha@anthropic-plugin-directory",
        [
          dependency({
            name: "target",
            marketplace: "anthropic-plugin-directory",
            version: "^1.0.0",
          }),
        ],
      ],
    ]);
    const state = stateOf({
      "anthropic-plugin-directory": { target: pluginRecord(), alpha: pluginRecord() },
    });
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("a plugin directory entry lists no git tags");
      },
      probeMarketplaceTags: () => {
        throw new Error("a plugin directory entry lists no marketplace tags");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({
        marketplace: "anthropic-plugin-directory",
        state,
        entry: { name: "target", source: gitSource() },
        seam,
      }),
    );

    // assert
    assert.deepStrictEqual(verdict, {
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0",
      holders: [{ key: "alpha@anthropic-plugin-directory", range: "^1.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure:
        'constrained to the combined range (^1.0.0) -- required by "alpha@anthropic-plugin-directory"',
    });
  });

  test("D-10-20: a commit-pinned git entry still probes tags for its constraint", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const entrySha = "7777777777777777777777777777777777777777";
    const tagOid = "8888888888888888888888888888888888888888";
    const source: GitBackedSource = {
      kind: "url",
      raw: "https://example.com/target",
      url: "https://example.com/target",
      sha: entrySha,
    };
    const calls: DependencyTagProbeOptions[] = [];
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: (probeOptions) => {
        calls.push(probeOptions);
        return Promise.resolve({
          kind: "pinned",
          tag: "target--v1.4.0",
          oid: tagOid,
          version: "1.4.0",
        });
      },
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({
        state,
        entry: { name: "target", source },
        seam,
      }),
    );

    // assert
    assert.deepStrictEqual(verdict, {
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0",
      holders: [{ key: "alpha@mp", range: "^1.0.0", disabled: false }],
      pin: { oid: tagOid, version: "1.4.0" },
      fellBackToCurrentCopy: false,
      disclosure:
        'already the highest version the combined range admits (^1.0.0) -- required by "alpha@mp"',
    });
    assert.strictEqual(calls.length, 1);
    assert.deepStrictEqual(calls[0]?.source, source);
  });

  test("D-SG-30: a run with no notification context lists the git source's tags", async () => {
    // arrange -- `options()` carries no notification context, as the
    // background autoupdate cascade's run does not.
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const source = gitSource();
    const ranges: string[] = [];
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: (probeOptions) => {
        ranges.push(probeOptions.range);
        return Promise.resolve({ kind: "no-matching-tag" });
      },
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({ state, entry: { name: "target", source }, seam }),
    );

    // assert -- no satisfying tag leaves the outcome to a later stage, and a
    // git source claims no fallback to the marketplace's current copy.
    assert.deepStrictEqual(ranges, [">=1.0.0 <2.0.0-0"]);
    assert.deepStrictEqual(verdict, {
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0",
      holders: [{ key: "alpha@mp", range: "^1.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure: 'constrained to the combined range (^1.0.0) -- required by "alpha@mp"',
    });
  });

  test("UPDT-01: the highest marketplace tag satisfying the intersection is pinned", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const calls: Parameters<UpdateConstraintSeam["probeMarketplaceTags"]>[0][] = [];
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("not expected on a path entry source");
      },
      probeMarketplaceTags: (probeOptions) => {
        calls.push(probeOptions);
        return Promise.resolve({
          kind: "pinned",
          tag: "target--v1.4.0",
          oid: "oid-path",
          version: "1.4.0",
        });
      },
    };

    // act -- `options()` defaults `entry.source` to a `path` source.
    const verdict = await evaluateUpdateConstraint(options({ state, seam }));

    // assert
    assert.deepStrictEqual(verdict, {
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0",
      holders: [{ key: "alpha@mp", range: "^1.0.0", disabled: false }],
      pin: { oid: "oid-path", version: "1.4.0" },
      fellBackToCurrentCopy: false,
      disclosure:
        'already the highest version the combined range admits (^1.0.0) -- required by "alpha@mp"',
    });
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0]?.pluginName, "target");
    assert.strictEqual(calls[0]?.marketplaceRoot, "/cwd/mp");
    assert.strictEqual(calls[0]?.range, ">=1.0.0 <2.0.0-0");
    assert.deepStrictEqual(calls[0]?.marketplaceSource, pathSource("/cwd/mp"));
  });

  test("D-SG-09: a path entry source hands the probe a git marketplace's source", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const calls: Parameters<UpdateConstraintSeam["probeMarketplaceTags"]>[0][] = [];
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("not expected on a path entry source");
      },
      probeMarketplaceTags: (probeOptions) => {
        calls.push(probeOptions);
        return Promise.resolve({ kind: "no-matching-tag" });
      },
    };
    const marketplaceSource = "https://example.com/acme/marketplace.git";

    // act
    await evaluateUpdateConstraint(options({ state, seam, marketplaceSource }));

    // assert
    assert.deepStrictEqual(
      calls.map((call) => call.marketplaceSource),
      [marketplaceSource],
    );
  });

  test("D-10-14: a path source with no satisfying tag falls back and is re-checked", async () => {
    // arrange -- the path arm's no-satisfying-tag result falls back to the
    // marketplace's current copy; the git arm's equivalent does not, because
    // a git source with no satisfying tag refreshes its own branch head.
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const pathVerdict = await evaluateUpdateConstraint(
      options({ state, seam: seamReturning(declarations) }),
    );
    const gitVerdict = await evaluateUpdateConstraint(
      options({
        state,
        entry: { name: "target", source: gitSource() },
        seam: seamReturning(declarations),
      }),
    );

    // assert
    assert.ok(pathVerdict.kind === "admits");
    assert.strictEqual(pathVerdict.fellBackToCurrentCopy, true);
    assert.strictEqual(pathVerdict.pin, undefined);
    assert.ok(gitVerdict.kind === "admits");
    assert.strictEqual(gitVerdict.fellBackToCurrentCopy, false);
    assert.strictEqual(gitVerdict.pin, undefined);
  });

  test("UPDT-01: a caret range whose boundary equals an available tag pins that tag", async () => {
    // arrange -- drives the REAL `selectHighestSatisfyingTag` through an
    // injected local listing seam, one level below the gate's own seam.
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.2.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const listingSeam: MarketplaceTagListingSeam = {
      listRemoteTags: () => {
        throw new Error("not expected on a directory marketplace");
      },
      listLocalTags: () =>
        Promise.resolve([
          { name: "target--v1.2.0", oid: "oid-1.2.0" },
          { name: "target--v0.9.0", oid: "oid-0.9.0" },
        ]),
    };
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("not expected on a path entry source");
      },
      probeMarketplaceTags: (probeOptions) =>
        probeMarketplaceTags({ ...probeOptions, seam: listingSeam }),
    };

    // act
    const verdict = await evaluateUpdateConstraint(options({ state, seam }));

    // assert
    assert.ok(verdict.kind === "admits");
    assert.deepStrictEqual(verdict.pin, { oid: "oid-1.2.0", version: "1.2.0" });
  });

  test("UPDT-01: an exclusive upper bound does not admit the boundary tag", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "<2.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const source = gitSource();
    const listingSeam: DependencyTagListingSeam = {
      listRemoteTags: () => Promise.resolve([{ name: "target--v2.0.0", oid: "oid-2.0.0" }]),
    };
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: (probeOptions) =>
        probeDependencyTags({ ...probeOptions, seam: listingSeam }),
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({
        state,
        entry: { name: "target", source },
        seam,
      }),
    );

    // assert -- the no-satisfying-tag arm leaves the outcome open (no pin,
    // still `admits`), rather than holding the update outright.
    assert.ok(verdict.kind === "admits");
    assert.strictEqual(verdict.pin, undefined);
    assert.strictEqual(verdict.fellBackToCurrentCopy, false);
  });

  test("D-10-16: an unreadable local tag listing reads as no satisfying tag", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const unreadable: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("not expected on a path entry source");
      },
      probeMarketplaceTags: () =>
        Promise.resolve({ kind: "tag-listing-failed", cause: new Error("cannot read tags") }),
    };
    const empty: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("not expected on a path entry source");
      },
      probeMarketplaceTags: noMatchingMarketplaceTag,
    };

    // act
    const unreadableVerdict = await evaluateUpdateConstraint(options({ state, seam: unreadable }));
    const emptyVerdict = await evaluateUpdateConstraint(options({ state, seam: empty }));

    // assert -- the two are one user-visible fact.
    assert.deepStrictEqual(unreadableVerdict, emptyVerdict);
  });

  test("UPDT-01: an unreachable git tag listing holds the update, naming the transport classification", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const source = gitSource();
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () =>
        Promise.resolve({
          kind: "tag-listing-failed",
          cause: new Error("boom"),
          classification: "network unreachable",
        }),
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({
        state,
        entry: { name: "target", source },
        seam,
      }),
    );

    // assert -- a repository that could not be reached has not told us
    // anything, unlike the path arm's fallback above; the line names the
    // classification, not a range.
    assert.deepStrictEqual(verdict, {
      kind: "held",
      cause: 'the release tags could not be listed (network unreachable) -- required by "alpha@mp"',
    });
  });

  for (const { label, source } of [
    { label: "an npm source", source: { source: "npm", package: "target" } },
    { label: "a text source with no leading ./", source: "acme/target" },
  ]) {
    test(`UPDT-01: ${label}, which has no tag listing, queries no probe`, async () => {
      // arrange
      const declarations = new Map<string, readonly AddressedDependency[]>([
        ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
      ]);
      const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
      const seam: UpdateConstraintSeam = {
        buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
        probeDependencyTags: () => {
          throw new Error("not expected: the entry source has no tag listing either probe reads");
        },
        probeMarketplaceTags: () => {
          throw new Error("not expected: the entry source has no tag listing either probe reads");
        },
      };

      // act
      const verdict = await evaluateUpdateConstraint(
        options({ state, entry: { name: "target", source }, seam }),
      );

      // assert
      assert.deepStrictEqual(verdict, {
        kind: "admits",
        range: ">=1.0.0 <2.0.0-0",
        holders: [{ key: "alpha@mp", range: "^1.0.0", disabled: false }],
        fellBackToCurrentCopy: false,
        disclosure: 'constrained to the combined range (^1.0.0) -- required by "alpha@mp"',
      });
    });
  }

  test("D-10-18: one bulk run lists each repository's tags once", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const source = gitSource();
    const queried: string[] = [];
    const listingSeam: DependencyTagListingSeam = {
      listRemoteTags: (opts) => {
        queried.push(opts.url);
        return Promise.resolve([{ name: "target--v1.0.0", oid: "oid-1.0.0" }]);
      },
    };
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: (probeOptions) =>
        probeDependencyTags({ ...probeOptions, seam: listingSeam }),
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };
    const tagMemo = new Map<string, readonly RemoteTag[]>();

    // act
    await evaluateUpdateConstraint(
      options({ state, entry: { name: "target", source }, seam, tagMemo }),
    );
    await evaluateUpdateConstraint(
      options({ state, entry: { name: "target", source }, seam, tagMemo }),
    );

    // assert
    assert.strictEqual(queried.length, 1);
  });

  test("D-10-18: one bulk run lists the same marketplace clone's tags once", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const listLocalTagsCalls: { dir: string }[] = [];
    const listingSeam: MarketplaceTagListingSeam = {
      listRemoteTags: () => {
        throw new Error("not expected on a directory marketplace");
      },
      listLocalTags: (opts) => {
        listLocalTagsCalls.push(opts);
        return Promise.resolve([{ name: "target--v1.0.0", oid: "oid-1.0.0" }]);
      },
    };
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: () => {
        throw new Error("not expected on a path entry source");
      },
      probeMarketplaceTags: (probeOptions) =>
        probeMarketplaceTags({ ...probeOptions, seam: listingSeam }),
    };
    const marketplaceTagMemo: Required<UpdateConstraintOptions>["marketplaceTagMemo"] = new Map();

    // act
    await evaluateUpdateConstraint(options({ state, seam, marketplaceTagMemo }));
    await evaluateUpdateConstraint(options({ state, seam, marketplaceTagMemo }));

    // assert
    assert.strictEqual(listLocalTagsCalls.length, 1);
  });

  test("D-10-18: a failed listing is re-queried on the next evaluation in the same run", async () => {
    // arrange
    const declarations = new Map<string, readonly AddressedDependency[]>([
      ["alpha@mp", [dependency({ name: "target", version: "^1.0.0" })]],
    ]);
    const state = stateOf({ mp: { target: pluginRecord(), alpha: pluginRecord() } });
    const source = gitSource();
    let calls = 0;
    const listingSeam: DependencyTagListingSeam = {
      listRemoteTags: () => {
        calls += 1;
        if (calls === 1) {
          return Promise.reject(new Error("transient"));
        }

        return Promise.resolve([{ name: "target--v1.0.0", oid: "oid-1.0.0" }]);
      },
    };
    const seam: UpdateConstraintSeam = {
      buildScopeDeclarationDetail: () => Promise.resolve({ ok: true, declarations }),
      probeDependencyTags: (probeOptions) =>
        probeDependencyTags({ ...probeOptions, seam: listingSeam }),
      probeMarketplaceTags: () => {
        throw new Error("not expected on a git-backed entry source");
      },
    };
    const tagMemo = new Map<string, readonly RemoteTag[]>();

    // act
    const first = await evaluateUpdateConstraint(
      options({ state, entry: { name: "target", source }, seam, tagMemo }),
    );
    const second = await evaluateUpdateConstraint(
      options({ state, entry: { name: "target", source }, seam, tagMemo }),
    );

    // assert -- the failed attempt wrote no memo entry, so the second
    // evaluation re-queries and succeeds.
    assert.strictEqual(calls, 2);
    assert.ok(first.kind === "held");
    assert.ok(second.kind === "admits");
    assert.deepStrictEqual(second.pin, { oid: "oid-1.0.0", version: "1.0.0" });
  });

  test("refuses a held scope lock, then retries using the installed copy's constraint", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(tmpdir(), "update-constraint-gate-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const locations = locationsFor("project", root);
    const marketplaceRoot = path.join(root, "mp");
    const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    const catalog = JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [
        { name: "app", source: "./plugins/app" },
        { name: "kit", source: "./plugins/kit", dependencies: ["target@^2.0.0"] },
        { name: "target", source: "./plugins/target", version: "2.0.0" },
      ],
    });
    await writeFile(manifestPath, catalog);
    const appClone = path.join(locations.pluginClonesDir, "acme-app", "0123456");
    await mkdir(path.join(appClone, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(appClone, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "app", dependencies: ["target@^1.0.0"] }),
    );
    const state: ExtensionState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          ...stateOf({ mp: {} }).marketplaces.mp!,
          manifestPath,
          marketplaceRoot,
          lastSuccessfulManifest: catalog,
          plugins: {
            app: pluginRecord({
              resolvedSource: appClone,
              resolvedSha: "0123456789abcdef0123456789abcdef01234567",
            }),
            kit: pluginRecord(),
            target: pluginRecord(),
          },
        },
      },
    };

    const constraintOptions = options({
      state,
      locations,
      marketplaceRoot,
      entry: { name: "target", source: pathSource("./plugins/target") },
    });

    // act
    await whileStateLockHeld(locations, () =>
      assert.rejects(
        () => evaluateUpdateConstraint(constraintOptions),
        (error: unknown) => {
          assert.ok(error instanceof StateLockHeldError);
          assert.strictEqual(error.scope, "project");
          assert.strictEqual(error.lockPath, locations.stateLockFile);
          return true;
        },
      ),
    );
    const verdict = await evaluateUpdateConstraint(constraintOptions);

    // assert
    assert.deepStrictEqual(verdict, {
      kind: "held",
      cause:
        'the declared ranges admit no version in common (^1.0.0, ^2.0.0) -- required by "app@mp", "kit@mp"',
    });
  });
});

for (const result of ["pinned", "no-matching-tag", "tag-listing-failed"] as const) {
  test(`a standalone release search probes only its bounds (${result})`, async () => {
    // arrange
    const ranges: string[] = [];
    const seam: UpdateConstraintSeam = {
      ...seamReturning(new Map()),
      probeMarketplaceTags: ({ range }) => {
        ranges.push(range);
        if (result === "pinned") {
          return Promise.resolve({
            kind: result,
            tag: "target--v1.1.0",
            version: "1.1.0",
            oid: "commit",
          });
        }

        return Promise.resolve(
          result === "no-matching-tag"
            ? { kind: result, range }
            : { kind: result, cause: new Error("offline") },
        );
      },
    };

    // act
    const verdict = await evaluateUpdateConstraint(
      options({ seam, releaseBounds: [">1.0.0", "<2.0.0-0"] }),
    );

    // assert
    assert.deepStrictEqual(ranges, [">1.0.0 <2.0.0-0"]);
    assert.strictEqual(verdict.kind, "admits");
    assert.deepStrictEqual(verdict.holders, []);
    assert.deepStrictEqual(
      verdict.pin,
      result === "pinned" ? { version: "1.1.0", oid: "commit" } : undefined,
    );
    assert.equal(verdict.fellBackToCurrentCopy, result !== "pinned");
  });
}
