// Strict-mode resolver coverage: the PR-2 non-installable cases, PR-3 multiple
// unsupported kinds, PR-4 implicit-by-convention discovery, RESV-01
// dependencies, DFEN defaultEnabled precedence, manifest location, hosted
// catalogs, and the PR-6 requireInstallable / requirePartialInstallable gates.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

import { ENTRY_FAULT } from "../../extensions/pi-claude-marketplace/domain/manifest.ts";
import {
  requirePartialInstallable,
  requireInstallable,
  resolutionFor,
  resolveStrict,
} from "../../extensions/pi-claude-marketplace/domain/plugin-resolver.ts";
import { PluginShapeError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { resolveGitSubdirRoot } from "../../extensions/pi-claude-marketplace/shared/fs-utils.ts";

import type { PluginEntry } from "../../extensions/pi-claude-marketplace/domain/components/plugin.ts";
import type {
  GitPluginRootResult,
  MaterializablePlugin,
  ResolveContext,
  ResolvedPlugin,
  ResolvedPluginUnavailable,
} from "../../extensions/pi-claude-marketplace/domain/resolver-types.ts";

const marketplaceRoot = "/abs/marketplace";
function pathUnderMarketplace(relativePath: string): string {
  return path.resolve(marketplaceRoot, relativePath);
}

/**
 * Build an in-memory ResolveContext. `files` maps absolute paths to either:
 *   - "dir"           -> directory exists
 *   - "file"          -> file exists, but readFileText is not stubbed (will throw)
 *   - { contents: s } -> file exists with given contents
 * Anything not in the map -> null (does not exist).
 */
function resolveContext(
  marketplaceRoot: string,
  files: Record<string, "dir" | "file" | { contents: string }>,
  marketplaceName = "third-party",
): ResolveContext {
  return {
    marketplaceRoot,
    marketplaceName,
    marketplaceSource: undefined,
    statKind(p: string): Promise<"file" | "dir" | null> {
      const v = files[p];

      if (v === undefined) {
        return Promise.resolve(null);
      }

      if (v === "dir") {
        return Promise.resolve("dir");
      }

      return Promise.resolve("file");
    },
    readFileText(p: string): Promise<string> {
      const v = files[p];

      if (v && typeof v === "object" && "contents" in v) {
        return Promise.resolve(v.contents);
      }

      return Promise.reject(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
    },
  };
}

const FIXTURE_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Load a `test/fixtures/<name>.json` payload as a raw string. */
function fixture(name: string): Promise<string> {
  return readFile(path.resolve(FIXTURE_DIR, "../fixtures", `${name}.json`), "utf8");
}

/**
 * Test entries are intentionally typed as `Record<string, unknown>` (the third-party
 * boundary -- a marketplace.json author can put any garbage here). The resolver's
 * job is to classify it; tests must therefore be free to construct shapes that
 * violate PluginEntry's type. We assert-cast at the resolver boundary.
 */
type LooseEntry = Record<string, unknown>;

function pluginEntry(over: LooseEntry = {}): PluginEntry {
  return { name: "p1", source: "./local", ...over };
}

const STRICT_CONFLICT_NOTE =
  "Plugin p1 has conflicting manifests: both plugin.json and marketplace entry specify " +
  "components. Set strict: true in marketplace entry or remove component specs from one location.";

/** A plugin `./local` with a skills directory, and a plugin.json when asked. */
function strictConflictContext(hasManifest: boolean): ResolveContext {
  const localRoot = pathUnderMarketplace("./local");
  return resolveContext(marketplaceRoot, {
    [localRoot]: "dir",
    [path.join(localRoot, "skills")]: "dir",
    ...(hasManifest && {
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1" }),
      },
    }),
  });
}

const unsupportedConventionScenarios = [
  { kind: "lspServers", relativePath: ".lsp.json", stat: { contents: "{}" } },
  { kind: "themes", relativePath: "themes", stat: "dir" },
  { kind: "outputStyles", relativePath: "output-styles", stat: "dir" },
  {
    kind: "settings",
    relativePath: "settings.json",
    stat: { contents: '{"subagentStatusLine":{"type":"command","command":"show"}}' },
  },
] as const;

function expectedBoundary(pluginRoot: string, root = marketplaceRoot) {
  return {
    pluginRoot,
    roots: [pluginRoot, root],
    label: "plugin directory and its marketplace directory",
  };
}

function installableLocal(localRoot: string, description?: string): ResolvedPlugin {
  return {
    state: "installable",
    installable: true,
    name: "p1",
    pluginRoot: localRoot,
    boundary: expectedBoundary(localRoot),
    supported: [],
    unsupported: [],
    notes: [],
    componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
    mcpServers: {},
    declaredMcpServers: {},
    defaultEnabled: true,
    ...(description !== undefined && { description }),
  };
}

// D-101-13 / D-09 -- that adding a named optional property did not narrow the
// lenient unknown-key posture is pinned in `test/domain/components/plugin.test.ts`,
// which runs PLUGIN_ENTRY_VALIDATOR and `entryFault` directly. The
// resolver never calls either on the entry (it reads named fields and
// casts the rest to `Record<string, unknown>`), so a resolver-level test cannot
// observe schema leniency and would pass even under `additionalProperties: false`.

// MCPR-01..04: string mcpServers references (a wrapped or bare MCP file, D-CF6-01)

const WRAPPED_MCP = JSON.stringify({ mcpServers: { srv: { command: "node" } } });

// PURL-01 / PURL-03: git plugin sources (url / git-subdir / github-object) are
// installable when a `resolveGitPluginRoot` callback materializes their clone
// root. The resolver stays network-free: the clone-vs-probe policy is injected.

// A materialized clone root that `resolveContext`'s file map treats as an existing
// directory. Its `.claude-plugin/plugin.json` is deliberately absent (best-effort
// per PR-2 case 4) so the plugin resolves installable with an empty component set.
const CLONE_ROOT = "/abs/plugin-clones/deadbeef00-cafef00dba/";

/**
 * Build a ResolveContext whose `resolveGitPluginRoot` returns a fixed result and
 * whose file map treats `CLONE_ROOT` (and any component dirs) as present. The
 * marketplaceRoot is still `marketplaceRoot`, but git sources never touch it -- their
 * pluginRoot comes from the injected callback.
 */
function gitCtx(
  result: GitPluginRootResult,
  files: Record<string, "dir" | "file" | { contents: string }> = { [CLONE_ROOT]: "dir" },
): ResolveContext {
  return {
    ...resolveContext(marketplaceRoot, files),
    resolveGitPluginRoot(): Promise<GitPluginRootResult> {
      return Promise.resolve(result);
    },
  };
}

/**
 * Build a ResolveContext whose `resolvePathPluginRoot` returns a fixed result
 * for a pinned path source. Mirrors `gitCtx` above, for the path branch.
 */
function pathPinCtx(
  result: GitPluginRootResult,
  files: Record<string, "dir" | "file" | { contents: string }> = { [CLONE_ROOT]: "dir" },
  pin = "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
): ResolveContext {
  return {
    ...resolveContext(marketplaceRoot, files),
    resolvePathPluginRoot(): Promise<GitPluginRootResult> {
      return Promise.resolve(result);
    },
    pathPluginPin: pin,
  };
}

// The em dash stays escaped as `\u2014` because the fix-unicode-dashes hook
// rewrites a literal one.
const HOSTED_ENTRY_REFUSED_NOTE =
  "its marketplace entry path does not stay inside the marketplace directory (an absolute, climbing, network-shaped, backslash-containing or link-traversing entry, an entry of a fetched marketplace that resolves or opens outside its tree \u2014 or a relative entry in a url-catalog marketplace, which has no local directory)";
const HOSTED_CATALOG_URL = "https://h.example/acme/tools/marketplace.json";
const hostedRecordSource = { kind: "hosted", raw: HOSTED_CATALOG_URL, url: HOSTED_CATALOG_URL };
const demoRoot = pathUnderMarketplace("./plugins/demo");

declare const resolvedPluginContract: ResolvedPlugin;

function gateNarrowsForce(): string {
  requirePartialInstallable(resolvedPluginContract);
  return resolvedPluginContract.pluginRoot;
}

function gateExcludesUnavailable(): void {
  requirePartialInstallable(resolvedPluginContract);
  // @ts-expect-error -- the gate cannot leave the unavailable arm.
  const bad: ResolvedPluginUnavailable = resolvedPluginContract;
  void bad;
}

void gateNarrowsForce;
void gateExcludesUnavailable;

/** A marketplace holding the plugin `host`, and a root outside it. */
async function plantLinkedHost(
  t: TestContext,
): Promise<{ marketplaceRoot: string; pluginRoot: string; wrapped: string; outside: string }> {
  const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "linked-manifest-mp-"));
  const outside = await mkdtemp(path.join(os.tmpdir(), "linked-manifest-outside-"));
  t.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));
  t.after(() => rm(outside, { recursive: true, force: true }));
  const pluginRoot = path.join(temporaryMarketplace, "host");
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  return {
    marketplaceRoot: temporaryMarketplace,
    pluginRoot,
    wrapped: path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    outside,
  };
}

const LINKED_HOST_MANIFEST = '{"name":"host","defaultEnabled":false}';

/** The materializable verdict's `defaultEnabled`, or the verdict itself when it is not one. */
function defaultEnabledOf(resolved: ResolvedPlugin): boolean | ResolvedPlugin {
  return resolved.state === "unavailable" ? resolved : resolved.defaultEnabled;
}

function settingsCases(): void {
  test("the deprecated agent setting has no effect and needs no partial install", async () => {
    // arrange
    const root = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [root]: "dir",
      [path.join(root, "settings.json")]: { contents: '{"agent":"reviewer"}' },
    });

    // act
    const plugin = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(plugin.state, "installable");
    assert.strictEqual(Object.hasOwn(plugin, "mainAgent"), false);
    assert.deepStrictEqual(plugin.unsupported, []);
  });

  for (const { withSkills, expectedState } of [
    { withSkills: true, expectedState: "partially-available" },
    { withSkills: false, expectedState: "unavailable" },
  ]) {
    test(`a manifest subagent status line makes the plugin ${expectedState}`, async () => {
      // arrange
      const root = pathUnderMarketplace("./local");
      const context = resolveContext(marketplaceRoot, {
        [root]: "dir",
        ...(withSkills && { [path.join(root, "skills")]: "dir" }),
        [path.join(root, ".claude-plugin", "plugin.json")]: {
          contents:
            '{"name":"p1","settings":{"subagentStatusLine":{"type":"command","command":"show"}}}',
        },
      });

      // act
      const plugin = await resolveStrict(pluginEntry(), context);

      // assert
      assert.strictEqual(plugin.state, expectedState);
      assert.deepStrictEqual(plugin.notes, ["contains settings"]);
    });

    test(`an empty settings file and an entry agent leave a plugin with skills=${withSkills} unchanged`, async () => {
      // arrange
      const root = pathUnderMarketplace("./local");
      const context = resolveContext(marketplaceRoot, {
        [root]: "dir",
        ...(withSkills && { [path.join(root, "skills")]: "dir" }),
        [path.join(root, "settings.json")]: { contents: "{}" },
      });

      // act
      const plugin = await resolveStrict(pluginEntry({ settings: { agent: "reviewer" } }), context);

      // assert
      assert.strictEqual(plugin.state, "installable");
      assert.ok(!plugin.notes.includes("contains settings"));
    });
  }

  for (const kind of ["dir", null, "error"] as const) {
    test(`does not open settings.json when its stat gives ${kind}`, async (t) => {
      // arrange
      const root = pathUnderMarketplace("./local");
      const context = strictConflictContext(false);
      const readFileText = t.mock.fn(() => Promise.resolve('{"agent":"reviewer"}'));

      // act
      const plugin = await resolveStrict(pluginEntry(), {
        ...context,
        readFileText,
        statKind: async (candidate) => {
          if (candidate !== path.join(root, "settings.json")) {
            return context.statKind?.(candidate) ?? null;
          }

          if (kind === "error") {
            throw new Error("stat failed");
          }

          return kind;
        },
      });

      // assert
      assert.strictEqual(plugin.state, "installable");
      assert.strictEqual(readFileText.mock.callCount(), 0);
    });
  }
}

describe("resolveStrict", () => {
  test("records both agent origins without requiring partial installation", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(os.tmpdir(), "agent-hook-marketplace-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const local = path.join(root, "local");
    const guard = path.join(local, "skills", "guard");
    const hooks = {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "agent", prompt: "Check the call." }] }],
    };
    await mkdir(guard, { recursive: true });
    await writeFile(path.join(guard, "SKILL.md"), `---\n${JSON.stringify({ hooks })}\n---\n`);
    await mkdir(path.join(local, "hooks"));
    await writeFile(path.join(local, "hooks", "hooks.json"), JSON.stringify({ hooks }));

    // act
    const plugin = await resolveStrict(pluginEntry(), {
      marketplaceRoot: root,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
    });

    // assert
    assert.strictEqual(plugin.state, "installable");
    assert.deepStrictEqual(plugin.supported, ["skills", "hooks"]);
    assert.deepStrictEqual(plugin.unsupported, []);
    assert.deepStrictEqual(plugin.hooksValue, hooks);
    assert.strictEqual(plugin.agentHook, true);
    assert.strictEqual(plugin.skillAgentHook, true);
    assert.strictEqual(Object.hasOwn(plugin, "agentHookFlags"), false);
  });

  const mcpToolHooks = JSON.stringify({
    hooks: {
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "echo" }] },
      ],
    },
  });
  for (const { owner, file, text, supported, fact, otherFact } of [
    {
      owner: "the plugin",
      file: "hooks/hooks.json",
      text: mcpToolHooks,
      supported: ["hooks"],
      fact: "mcpToolHook",
      otherFact: "skillMcpToolHook",
    },
    {
      owner: "a skill",
      file: "skills/guard/SKILL.md",
      text: `---\n${mcpToolHooks}\n---\n`,
      supported: ["skills"],
      fact: "skillMcpToolHook",
      otherFact: "mcpToolHook",
    },
  ] as const) {
    test(`D-RG14-04: an MCP tool hook of ${owner} alone makes the plugin partial only under the built-in MCP`, async (t) => {
      // arrange
      const root = await mkdtemp(path.join(os.tmpdir(), "mcp-tool-hook-marketplace-"));
      t.after(() => rm(root, { recursive: true, force: true }));
      const hookFile = path.join(root, "local", file);
      await mkdir(path.dirname(hookFile), { recursive: true });
      await writeFile(hookFile, text);

      // act
      const plugin = await resolveStrict(pluginEntry(), {
        marketplaceRoot: root,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      });
      const views = (["adapter", "builtin", "none"] as const).map((active) =>
        resolutionFor(plugin, active),
      );

      // assert
      assert.strictEqual(plugin.state, "installable");
      assert.deepStrictEqual(plugin.supported, supported);
      assert.strictEqual(plugin[fact], true);
      assert.strictEqual(Object.hasOwn(plugin, otherFact), false);
      assert.strictEqual(Object.hasOwn(plugin, "mcpToolHookFlags"), false);
      assert.deepStrictEqual(views, [
        plugin,
        { ...plugin, state: "partially-available", unsupported: ["hooks"] },
        plugin,
      ]);
    });
  }

  test("requires partial installation for a skill hook pi cannot run", async (t) => {
    // arrange
    const root = await mkdtemp(path.join(os.tmpdir(), "skill-hook-marketplace-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const guard = path.join(root, "local", "skills", "guard");
    await mkdir(guard, { recursive: true });
    await writeFile(
      path.join(guard, "SKILL.md"),
      [
        "---",
        "hooks:",
        "  PreSkillShellCommand:",
        "    - hooks: [{type: command, command: check}]",
        "  PreToolUse:",
        "    - hooks: [{type: http, url: 'http://LOCALHOST:8080/check'}]",
        "---",
      ].join("\n"),
    );

    // act
    const plugin = await resolveStrict(pluginEntry(), {
      marketplaceRoot: root,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
    });

    // assert
    assert.strictEqual(plugin.state, "partially-available");
    assert.deepStrictEqual(plugin.supported, ["skills"]);
    assert.deepStrictEqual(plugin.unsupported, ["hooks"]);
    assert.deepStrictEqual(plugin.droppedHooks, [{ kind: "event", event: "PreSkillShellCommand" }]);
    assert.deepStrictEqual(plugin.skillHttpHookHosts, ["localhost:8080"]);
    assert.strictEqual(plugin.hooksValue, undefined);
  });

  test("strict resolution rejects invalid dependencies in the selected manifest", async (t) => {
    // arrange
    const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "invalid-dependencies-"));
    t.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));
    const pluginRoot = path.join(temporaryMarketplace, "host");
    await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      '{"name":"host","dependencies":["keeper","foo@~1.0.0"]}',
    );
    await writeFile(
      path.join(pluginRoot, "plugin.json"),
      '{"name":"host","dependencies":["fallback"]}',
    );

    // act
    const resolved = await resolveStrict(
      { name: "host", source: "./host", dependencies: ["entry"] },
      {
        marketplaceRoot: temporaryMarketplace,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      },
    );

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "host",
      notes: ["malformed plugin.json: dependencies.1: Invalid input"],
      refusal: "malformed plugin.json: dependencies.1: Invalid input",
    });
  });

  test("D-CPL5-08: strict resolution reports the fault of a refused entry ahead of its unknown source", async () => {
    // arrange -- the stub of a refused entry has an unknown source. The
    // resolver must report the fault that `domain/manifest.ts` found, and not
    // that source.
    const context = resolveContext(marketplaceRoot, {});
    const entry = { ...pluginEntry({ source: 42 }), [ENTRY_FAULT]: "strict: must be boolean" };

    // act
    const resolved = await resolveStrict(entry, context);

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["malformed marketplace entry: strict: must be boolean"],
      refusal: "malformed marketplace entry: strict: must be boolean",
    });
  });

  test("resolveStrict lets a valid dependencies declaration fall through to ordinary preflight", async () => {
    // arrange -- the malformed-dependencies check fires only on a declaration
    // that fails to parse; a valid one changes nothing about the entry's
    // ordinary source/dir resolution.
    const context = resolveContext(marketplaceRoot, {});
    const entry = pluginEntry({ dependencies: ["foo@^1.0.0"] });

    // act
    const resolvedPlugin = await resolveStrict(entry, context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      `source dir does not exist: ${pathUnderMarketplace("./local")}`,
    ]);
  });

  test("D-08-07: an entry named __proto__ resolves unavailable as a malformed entry", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolved = await resolveStrict(pluginEntry({ name: "__proto__" }), context);

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "__proto__",
      notes: ['malformed marketplace entry: plugin name "__proto__" is reserved'],
      refusal: 'malformed marketplace entry: plugin name "__proto__" is reserved',
    });
  });

  test("D-08-07: an entry named constructor resolves installable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolved = await resolveStrict(pluginEntry({ name: "constructor" }), context);

    // assert
    assert.deepStrictEqual(
      { state: resolved.state, name: resolved.name, notes: resolved.notes },
      { state: "installable", name: "constructor", notes: [] },
    );
  });

  // PR-2: nine non-installable cases (1 test per case)

  // PURL-01: a github source is a supported kind. With NO resolveGitPluginRoot
  // injected (the pure path-only caller), it resolves `unavailable` because git
  // sources require a clone-cache resolver -- the path-only back-compat arm.
  test("PR-2(1) github source with no clone resolver -> unavailable (requires clone resolver)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "github", repo: "owner/repo" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["git source requires a clone-cache resolver"]);
  });

  // PURL-01: same for an object-form url source -- without an injected
  // callback it needs a clone resolver.
  test("PR-2(1) url source with no clone resolver -> unavailable (requires clone resolver)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/obra/superpowers.git" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["git source requires a clone-cache resolver"]);
  });

  test("PR-2(2) source path escape -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./../escape" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "source path escapes marketplace root: ./../escape",
    ]);
  });

  for (const source of ["plugins/formatter", "https://github.com/acme/widgets", "../escape"]) {
    test(`BAREPLUGINSRC-01: refuses the text source ${source}, which lacks its leading ./`, async () => {
      // arrange
      const context = gitCtx({
        kind: "materialized",
        pluginRoot: CLONE_ROOT,
        resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
      });

      // act
      const resolvedPlugin = await resolveStrict(pluginEntry({ source }), context);

      // assert
      assert.strictEqual(resolvedPlugin.state, "unavailable");
      assert.deepStrictEqual(resolvedPlugin.notes, [
        'unsupported source kind: unknown (Invalid string: must start with "./")',
      ]);
    });
  }

  test("D-CPL4-08: reads a single dot as the marketplace root", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [marketplaceRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "." }), context);

    // assert
    assert.ok(resolvedPlugin.state === "installable", resolvedPlugin.notes.join(" / "));
    assert.strictEqual(resolvedPlugin.pluginRoot, marketplaceRoot);
  });

  test("PR-2(3) source dir does not exist -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {}); // no entries -> statKind returns null

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./missing" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      `source dir does not exist: ${pathUnderMarketplace("./missing")}`,
    ]);
  });

  for (const [name, manifestName] of [
    ["tools", "Tools"],
    ["é", "e\u0301"],
    ["tools", "tools"],
    ["tools", undefined],
  ] as const) {
    test(
      "keeps only a distinct manifest name for " + name + " and " + JSON.stringify(manifestName),
      async () => {
        // arrange
        const root = pathUnderMarketplace("./local");
        const context = resolveContext(marketplaceRoot, {
          [root]: "dir",
          ...(manifestName !== undefined && {
            [path.join(root, ".claude-plugin", "plugin.json")]: {
              contents: JSON.stringify({ name: manifestName }),
            },
          }),
        });

        // act
        const plugin = await resolveStrict(pluginEntry({ name, source: "./local" }), context);

        // assert
        assert.strictEqual(plugin.state, "installable");
        assert.strictEqual(plugin.name, name);
        assert.strictEqual(
          Object.hasOwn(plugin, "manifestName"),
          manifestName !== undefined && manifestName !== name,
        );
        assert.strictEqual(plugin.manifestName, manifestName === name ? undefined : manifestName);
      },
    );
  }

  test("D-CPL5-02: a refused plugin.json name makes the plugin unavailable, and the note names the rule", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "my plugin" }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    const note =
      "refused plugin.json name: must not contain a space, a control character, or a direction character (U+0020)";
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: [note],
      refusal: note,
    });
  });

  test("PR-2(4) malformed plugin.json -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: "{ not json",
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["plugin.json is not valid JSON"]);
  });

  // HSRC-04 / D-RG2-01: with no plugin.json, the entry is the manifest, so its
  // inline hooks are the plugin's hooks even with no hooks/hooks.json.
  test("D-RG2-01: an inline entry hooks object with no plugin.json and no hooks/hooks.json resolves installable with its hooks", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });
    const hooks = {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
    };

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local", hooks }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["hooks"],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      hooksValue: hooks,
      defaultEnabled: true,
    });
  });

  // HOOK-01 / D-57-04: a parseable hooks/hooks.json on disk admits the plugin
  // with hooks added to the supported set (mirrors the supported-side
  // implicit-by-convention pattern used for skills/commands/agents).
  test("HOOK-01: hooks/hooks.json present + parseable -> installable WITH hooks in supported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.ok(resolvedPlugin.supported.includes("hooks"));
      assert.deepStrictEqual(resolvedPlugin.notes, []);
    }
  });

  test("D-NSC-01: a modules-only hooks/hooks.json resolves unavailable with contains mod", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({ modules: ["./register.ts"] }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains mod"],
    });
  });

  test("command hooks beside a hooks module stay supported on the partially available arm", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "tools" }),
      },
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          hooks: {
            PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
          },
          modules: ["./register.ts"],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      manifestName: "tools",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["hooks"],
      unsupported: ["mod"],
      notes: ["contains mod"],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      hooksValue: {
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
      },
      defaultEnabled: true,
    });
  });

  test("HSRC-01: a plugin.json that declares hooks inline resolves installable with the composed hooks value", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const inlineGroup = { hooks: [{ type: "command", command: "echo inline" }] };
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", hooks: { UserPromptSubmit: [inlineGroup] } }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["hooks"],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      hooksValue: { UserPromptSubmit: [inlineGroup] },
      defaultEnabled: true,
    });
  });

  test("HSRC-02: a plugin.json that names a hooks file resolves installable with its hooks and the file it named", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const fileGroup = { hooks: [{ type: "command", command: "echo file" }] };
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", hooks: "./extra/hooks.json" }),
      },
      [path.join(localRoot, "extra", "hooks.json")]: {
        contents: JSON.stringify({ hooks: { UserPromptSubmit: [fileGroup] } }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["hooks"],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      hooksValue: { UserPromptSubmit: [fileGroup] },
      hooksNamedFiles: [path.join("extra", "hooks.json")],
      defaultEnabled: true,
    });
  });

  test("HSRC-02 / D-RG2-02: a plugin.json that names a missing hooks file resolves unavailable with the path note and Claude Code's reason", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", hooks: "./extra/hooks.json" }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["malformed hooks.json: Path not found: ./extra/hooks.json (hooks)"],
      refusal: "Path not found: ./extra/hooks.json (hooks)",
    });
  });

  test("HSRC-05 / D-NSC-01: a plugin whose only hooks all drop resolves unavailable with its declared events", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo n" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains hooks"],
      hooksDeclaredEvents: ["PermissionRequest"],
    });
  });

  test("HSRC-05: a plugin.json whose only hook is a prompt hook on SessionStart resolves installable with its declared events", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({
          name: "p1",
          hooks: { SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check." }] }] },
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      hooksDeclaredEvents: ["SessionStart"],
      hookTypeMismatches: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
      defaultEnabled: true,
    });
  });

  test("D-NSC-01: a hooks module in a hooks file plugin.json names resolves unavailable with contains mod", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", hooks: "./hooks/extra.json" }),
      },
      [path.join(localRoot, "hooks", "extra.json")]: {
        contents: JSON.stringify({ modules: ["./register.ts"] }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains mod"],
    });
  });

  test("D-CF5-20: an entry hooks path beside a skill resolves partially available and marks the refused entry form", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", hooks: "./hooks/extra.json" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["skills"],
      unsupported: ["hooks"],
      notes: [],
      componentPaths: {
        skills: ["skills"],
        commands: [],
        agents: [],
        workflows: [],
      },
      mcpServers: {},
      declaredMcpServers: {},
      hooksEntryFormRefused: true,
      defaultEnabled: true,
    });
  });

  test("D-NSC-01 / D-CF5-20: an entry hooks path is never read, so a plugin with no other component resolves unavailable with contains hooks and the refused entry form", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1" }),
      },
      [path.join(localRoot, "hooks", "extra.json")]: {
        contents: JSON.stringify({ modules: ["./register.ts"] }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", hooks: "./hooks/extra.json" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains hooks"],
      hooksEntryFormRefused: true,
    });
  });

  test("HSRC-04 / D-RG2-03: an entry with strict false that declares hooks beside a plugin.json resolves unavailable with Claude Code's conflict sentence", async () => {
    // arrange
    const context = strictConflictContext(true);

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", strict: false, hooks: {} }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: [STRICT_CONFLICT_NOTE],
      refusal: STRICT_CONFLICT_NOTE,
    });
  });

  for (const key of ["commands", "agents", "skills", "outputStyles", "themes"]) {
    test(`D-RG2-03: an entry with strict false that holds ${key} as null beside a plugin.json resolves unavailable with the conflict sentence`, async () => {
      // arrange
      const context = strictConflictContext(true);

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", strict: false, [key]: null }),
        context,
      );

      // assert
      assert.deepStrictEqual(resolvedPlugin, {
        state: "unavailable",
        installable: false,
        name: "p1",
        notes: [STRICT_CONFLICT_NOTE],
        refusal: STRICT_CONFLICT_NOTE,
      });
    });
  }

  for (const [key, value, state, notes] of [
    ["mcpServers", {}, "installable", []],
    ["lspServers", {}, "partially-available", ["contains lspServers"]],
    ["userConfig", {}, "installable", []],
    ["workflows", [], "installable", []],
    ["syntaxHighlighting", "./syn", "partially-available", ["contains syntaxHighlighting"]],
  ] as const) {
    test(`D-RG2-03: an entry with strict false that declares ${key} beside a plugin.json starts no conflict`, async () => {
      // arrange
      const context = strictConflictContext(true);

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", strict: false, [key]: value }),
        context,
      );

      // assert
      assert.strictEqual(resolvedPlugin.state, state);
      assert.deepStrictEqual(resolvedPlugin.notes, notes);
    });
  }

  for (const { label, strict, hasManifest } of [
    { label: "with no plugin.json", strict: false, hasManifest: false },
    { label: "with strict absent", strict: undefined, hasManifest: true },
    { label: "with strict true", strict: true, hasManifest: true },
    { label: 'with strict the string "false"', strict: "false", hasManifest: true },
  ]) {
    test(`D-RG2-03: an entry that declares hooks ${label} resolves installable`, async () => {
      // arrange
      const context = strictConflictContext(hasManifest);
      const strictField = strict === undefined ? {} : { strict };

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", ...strictField, hooks: {} }),
        context,
      );

      // assert
      assert.strictEqual(resolvedPlugin.state, "installable");
      assert.deepStrictEqual(resolvedPlugin.notes, []);
    });
  }

  test("D-NSC-01: a binaries map in an official marketplace resolves unavailable with contains binaries", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(
      marketplaceRoot,
      {
        [localRoot]: "dir",
        [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
          contents: JSON.stringify({ name: "p1", binaries: { tool: { sha256: "ab" } } }),
        },
      },
      "claude-plugins-official",
    );

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains binaries"],
    });
  });

  test("a binaries map in a third-party marketplace resolves installable", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(
      marketplaceRoot,
      {
        [localRoot]: "dir",
        [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
          contents: JSON.stringify({ name: "p1", binaries: { tool: { sha256: "ab" } } }),
        },
      },
      "third-party",
    );

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  // D-90-06: bin moved out of UNSUPPORTED_COMPONENT_KINDS. A plugin whose only
  // on-disk payload is a `bin/` directory resolves installable (its bin/ is
  // honored at runtime by the PENV-01 PATH ledger, not staged as a component),
  // with no `contains bin` note and bin absent from unsupported.
  test("D-90-06: bin/ dir on disk -> installable, no bin contains-note, bin not in unsupported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "bin")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );

    assert.deepStrictEqual(resolvedPlugin.notes, []);
  });

  // D-90-06: a `bin` field declared in the entry likewise resolves installable
  // with no `contains bin` note.
  test("D-90-06: entry declares a bin field -> installable, no bin contains-note", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", bin: "bin" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    assert.deepStrictEqual(resolvedPlugin.notes, []);
  });

  // ADMIT-01: a plugin declaring a `Stop` group (match-all matcher) alongside
  // a supported bucket-A event resolves fully `installable` -- Stop is admitted
  // (match-all is always supportable, and Stop carries the null no-matcher
  // sentinel), so there is no `{unsupported hooks}` partition drop. This is the
  // end-to-end admission proof: config -> partitionHooks -> resolver verdict.
  test("ADMIT-01: hooks.json with a match-all Stop group + a supported event -> installable, no Stop drop", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
          Stop: [{ matcher: "", hooks: [{ type: "command", command: "echo stop" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.ok(resolvedPlugin.supported.includes("hooks"));
      assert.deepStrictEqual(resolvedPlugin.notes, []);
    }
  });

  // ADMIT-02 (edge: adjacency): the real hookify wire bytes declare `Stop`
  // ALONGSIDE already-supported bucket-A events (PreToolUse, PostToolUse,
  // UserPromptSubmit). Every arm sits in the SAME supported partition -- Stop is
  // not carved into an `{unsupported hooks}` drop -- so the plugin resolves fully
  // `installable` with `hooks` supported and no droppedHooks. Fixture-backed proof
  // (real claude-plugins-official bytes) that growing BUCKET_A_MEMBERS admits Stop
  // with zero new admission code.
  test("ADMIT-02: hookify fixture (Stop + bucket-A events) -> installable, no Stop/StopFailure drop", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: await fixture("hookify-hooks"),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.ok(
        resolvedPlugin.supported.includes("hooks"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(Object.keys(resolvedPlugin.hooksValue ?? {}), [
        "PreToolUse",
        "PostToolUse",
        "Stop",
        "UserPromptSubmit",
      ]);
      // No partition drop for Stop (or any arm): the supported subset retained
      // everything, so the installable variant carries no droppedHooks.
      assert.strictEqual(resolvedPlugin.droppedHooks, undefined);
      assert.deepStrictEqual(resolvedPlugin.notes, []);
    }
  });

  // ADMIT-02 (edge: empty): a Stop-only plugin (ralph-wiggum fixture, no other
  // bucket-A event) resolves fully `installable` with a NON-empty supported
  // subset -- `hooks` in supported, hooksValue recorded. This is the
  // counterpoint to the PermissionRequest-only empty-subset case below (which drops to
  // `partially-available` with no hooksValue): a Stop-only config is admitted
  // because Stop IS bucket-A, so its subset is non-empty.
  test("ADMIT-02: ralph-wiggum fixture (Stop-only) -> installable with a non-empty supported subset", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: await fixture("ralph-wiggum-hooks"),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.ok(
        resolvedPlugin.supported.includes("hooks"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(Object.keys(resolvedPlugin.hooksValue ?? {}), ["Stop"]);
      assert.strictEqual(resolvedPlugin.droppedHooks, undefined);
      assert.deepStrictEqual(resolvedPlugin.notes, []);
    }
  });

  // D-57-04: structurally-malformed hooks/hooks.json flips installable: false
  // with the parse-failure detail surfaced in notes.
  test("D-57-04: hooks/hooks.json present + parse-fails -> notInstallable + parse-detail note", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: { contents: "not-valid-json" },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.strictEqual(resolvedPlugin.notes.length, 1);
    assert.ok(
      resolvedPlugin.notes[0]?.startsWith("malformed hooks.json: hooks.json is not valid JSON"),
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
  });

  // D-57-04 parse-fail second arm: structurally-malformed JSON (valid syntax,
  // wrong shape per HOOKS_VALIDATOR) also flips installable: false.
  test("D-57-04 / D-RG2-02: hooks/hooks.json with structural-shape mismatch -> notInstallable with its refusal", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      // Top-level value not an array -> HOOKS_VALIDATOR rejects.
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({ PreToolUse: "not-an-array" }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: [
        "malformed hooks.json: hooks.json failed schema validation: PreToolUse: must be array",
      ],
      refusal: "hooks.json failed schema validation: PreToolUse: must be array",
    });
  });

  // PHOOK-02 / D-71-03: a hooks.json that PARSES but drops a non-bucket-A
  // event (here `PermissionRequest`) while keeping a supported group resolves the
  // `partially-available` arm, NOT `unavailable`. The kept group still
  // materializes (hooksValue recorded, `"hooks"` in supported) and the
  // dropped `PermissionRequest` is enumerated in droppedHooks. `"hooks"` is
  // intentionally a member of BOTH supported and unsupported (dual membership).
  test("PHOOK-02 / D-71-03: hooks.json with a kept group + dropped PermissionRequest event -> unsupported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: await fixture("hooks-posttooluse-and-permission-request"),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "partially-available") {
      assert.ok(
        resolvedPlugin.unsupported.includes("hooks"),
        `unsupported: ${resolvedPlugin.unsupported.join(" / ")}`,
      );
      assert.ok(
        resolvedPlugin.supported.includes("hooks"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(Object.keys(resolvedPlugin.hooksValue ?? {}), ["PostToolUse"]);
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "event", event: "PermissionRequest" },
      ]);
    }
  });

  // D-71-02 / PHOOK-02: an intra-event matcher mix keeps the clean group and
  // drops only the unsupportable (invalid regex) group. The event survives partially:
  // `partially-available` with hooksValue recorded and the invalid group
  // enumerated.
  test("D-71-02: intra-event matcher mix keeps the clean group, drops the invalid group -> unsupported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: await fixture("hooks-pretooluse-matcher-mix"),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "partially-available") {
      assert.ok(
        resolvedPlugin.unsupported.includes("hooks"),
        `unsupported: ${resolvedPlugin.unsupported.join(" / ")}`,
      );
      assert.ok(
        resolvedPlugin.supported.includes("hooks"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(
        resolvedPlugin.hooksValue?.PreToolUse?.map((group) => group.matcher),
        ["Edit"],
      );
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" },
      ]);
    }
  });

  // D-71-03: a PermissionRequest-only config filters to the EMPTY subset. It
  // still resolves `partially-available` (droppedHooks recorded) but stages
  // nothing: no hooksValue and `"hooks"` is absent from supported (mirrors
  // the LSP-only precedent where a partial install stages nothing).
  test("D-71-03: PermissionRequest-only config (empty subset) -> unsupported, no hooksValue, hooks absent from supported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: await fixture("hooks-permission-request-only"),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "partially-available") {
      assert.ok(
        resolvedPlugin.unsupported.includes("hooks"),
        `unsupported: ${resolvedPlugin.unsupported.join(" / ")}`,
      );
      assert.ok(
        !resolvedPlugin.supported.includes("hooks"),
        `supported must omit hooks: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.strictEqual(resolvedPlugin.hooksValue, undefined);
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "event", event: "PermissionRequest" },
      ]);
    }
  });

  // WR-02 (D-58 review): an I/O failure reading hooks/hooks.json
  // PROPAGATES out of resolveStrict instead of being wrapped with the
  // `malformed hooks.json:` prefix and lumped into the `{unsupported hooks}`
  // bucket. The outer `narrowProbeError` ladder (used by list / info)
  // classifies the thrown error by `.code` so the row reports the truthful
  // failure class (e.g. `{permission denied}` for EACCES).
  test("WR-02: hooks/hooks.json EACCES propagates out of resolveStrict (not wrapped as malformed)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const hooksPath = path.join(localRoot, "hooks", "hooks.json");
    // Custom context: statKind reports the file exists, readFileText
    // throws EACCES (the file is readable to stat but not to read).
    const context: ResolveContext = {
      marketplaceRoot: marketplaceRoot,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
      statKind(p: string): Promise<"file" | "dir" | null> {
        if (p === localRoot) {
          return Promise.resolve("dir");
        }

        if (p === hooksPath) {
          return Promise.resolve("file");
        }

        return Promise.resolve(null);
      },
      readFileText(p: string): Promise<string> {
        if (p === hooksPath) {
          return Promise.reject(Object.assign(new Error("EACCES"), { code: "EACCES" }));
        }

        return Promise.reject(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
      },
    };

    // act & assert
    await assert.rejects(
      () => resolveStrict(pluginEntry({ source: "./local" }), context),
      (error: unknown) => {
        assert.ok(error instanceof Error, "rejection must be an Error");
        assert.strictEqual(
          (error as NodeJS.ErrnoException).code,
          "EACCES",
          "EACCES must propagate unchanged for narrowProbeError to classify",
        );
        return true;
      },
    );
  });

  // SURF-05 / D-63-08: a handler with `rewakeMessage` and NO `asyncRewake: true`
  // flips `partial.orphanRewake = true`. One-per-plugin invariant -- a single
  // orphan handler is enough.
  test("SURF-05 / D-63-08: rewakeMessage without asyncRewake -> orphanRewake === true", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [
            {
              matcher: "Bash",
              hooks: [
                { type: "command", command: "echo orphan", rewakeMessage: "follow up please" },
              ],
            },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.orphanRewake, true);
    }
  });

  // SURF-05 / D-63-08: the SAME handler with `asyncRewake: true` is no longer
  // orphan -- the companion field has its required parent. Resolver leaves
  // `orphanRewake` absent (absence-or-false invariant).
  test("SURF-05 / D-63-08: rewakeMessage WITH asyncRewake: true -> orphanRewake absent (no warning)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [
            {
              matcher: "Bash",
              hooks: [
                {
                  type: "command",
                  command: "echo paired",
                  asyncRewake: true,
                  rewakeMessage: "follow up please",
                },
              ],
            },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.orphanRewake, undefined);
    }
  });

  // SURF-05 / D-63-08: `rewakeSummary` is the second orphan-bearing companion
  // field; absence of `asyncRewake: true` ALSO flips the flag (covers both
  // fields in the family).
  test("SURF-05 / D-63-08: rewakeSummary without asyncRewake -> orphanRewake === true", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PostToolUse: [
            {
              matcher: "Edit",
              hooks: [{ type: "command", command: "echo summary", rewakeSummary: "what happened" }],
            },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.orphanRewake, true);
    }
  });

  // SURF-05 / D-63-08: one-per-plugin invariant -- multiple groups across
  // multiple events with ONLY ONE orphan handler still emit a single
  // plugin-level flag (no per-handler aggregation).
  test("SURF-05 / D-63-08: multi-event / multi-group config with ONE orphan -> orphanRewake === true (one-per-plugin)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [
            {
              matcher: "Bash",
              hooks: [{ type: "command", command: "echo ok" }],
            },
          ],
          PostToolUse: [
            {
              matcher: "Edit",
              hooks: [
                { type: "command", command: "echo first" },
                {
                  type: "command",
                  command: "echo second",
                  rewakeMessage: "orphan #1",
                },
              ],
            },
            {
              matcher: "Write",
              hooks: [{ type: "command", command: "echo write" }],
            },
          ],
          SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      // boolean flag -- no count of N orphan handlers, just the single bit.
      assert.strictEqual(resolvedPlugin.orphanRewake, true);
    }
  });

  // SURF-05 / D-63-08: a hooks.json that exists and parses but contains NO
  // rewake companion fields at all leaves `orphanRewake` absent. Regression
  // guard for the no-op happy path.
  test("SURF-05 / D-63-08: hooks.json without any rewake fields -> orphanRewake absent", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo ok" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.orphanRewake, undefined);
    }
  });

  test("HTYP-01 / D-RG1-02: a plugin whose only hook is a type mismatch resolves installable with its mismatches", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          SessionStart: [
            { matcher: "startup", hooks: [{ type: "prompt", prompt: "Check the session." }] },
            { hooks: [{ type: "http", url: "http://127.0.0.1:9/hook" }] },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.unsupported, []);
      assert.deepStrictEqual(resolvedPlugin.hookTypeMismatches, [
        { event: "SessionStart", matcher: "startup", handlerType: "prompt" },
        { event: "SessionStart", matcher: "", handlerType: "http" },
      ]);
    }
  });

  test("a partially available plugin reports an agent mismatch without a companion flag", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          SessionStart: [{ hooks: [{ type: "agent", prompt: "Check the session." }] }],
          PreToolUse: [
            { matcher: "Bash", hooks: [{ type: "command", command: "echo kept" }] },
            { matcher: "[", hooks: [{ type: "command", command: "echo drop" }] },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "partially-available");
    assert.deepStrictEqual(resolvedPlugin.hookTypeMismatches, [
      { event: "SessionStart", matcher: "", handlerType: "agent" },
    ]);
    assert.strictEqual(Object.hasOwn(resolvedPlugin, "agentHook"), false);
    assert.strictEqual(Object.hasOwn(resolvedPlugin, "skillAgentHook"), false);
    assert.strictEqual(Object.hasOwn(resolvedPlugin, "agentHookFlags"), false);
  });

  test("HEVT-02 / D-RG3-02: a plugin whose PostModelSwitch matcher names no model resolves installable with its matcher mismatches", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PostModelSwitch: [
            { matcher: "claude-(opus", hooks: [{ type: "command", command: "echo switch" }] },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.unsupported, []);
      assert.deepStrictEqual(resolvedPlugin.hookMatcherMismatches, [
        { event: "PostModelSwitch", matcher: "claude-(opus" },
      ]);
    }
  });

  test("HEVT-02: a partially-available plugin carries its matcher mismatches", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PostModelSwitch: [{ matcher: "opus", hooks: [{ type: "command", command: "echo m" }] }],
          PreToolUse: [{ matcher: "[", hooks: [{ type: "command", command: "echo drop" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "partially-available");
    if (resolvedPlugin.state === "partially-available") {
      assert.deepStrictEqual(resolvedPlugin.hookMatcherMismatches, [
        { event: "PostModelSwitch", matcher: "opus" },
      ]);
    }
  });

  test("HEVT-02: a plugin with no matcher mismatch resolves without the matcher mismatch key", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PostModelSwitch: [{ hooks: [{ type: "command", command: "echo all" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    assert.strictEqual(Object.hasOwn(resolvedPlugin, "hookMatcherMismatches"), false);
  });

  test("HTYP-01: a plugin with no type mismatch resolves without the mismatch key", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          SessionStart: [{ hooks: [{ type: "command", command: "echo ok" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    assert.strictEqual(Object.hasOwn(resolvedPlugin, "hookTypeMismatches"), false);
  });

  // HOOK-01 regression guard: absent hooks/hooks.json + no entry/manifest
  // declaration -> installable: true and hooks NOT in supported. This is the
  // no-hooks happy path; the supported-side convention probe must not invent
  // a hooks entry where none exists on disk.
  test("HOOK-01: no hooks declared and no hooks/hooks.json -> installable WITHOUT hooks in supported", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");

    if (resolvedPlugin.state === "installable") {
      assert.ok(!resolvedPlugin.supported.includes("hooks"));
    }
  });

  settingsCases();

  for (const scenario of unsupportedConventionScenarios) {
    test(`PR-4 discovers the unsupported ${scenario.kind} default location`, async () => {
      // arrange
      const localRoot = pathUnderMarketplace(`./local-${scenario.kind}`);
      const context = resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, "skills")]: "dir",
        [path.join(localRoot, scenario.relativePath)]: scenario.stat,
      });

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: `./local-${scenario.kind}` }),
        context,
      );

      // assert
      assert.strictEqual(
        resolvedPlugin.state,
        "partially-available",
        `${scenario.kind} should be unsupported`,
      );
      assert.deepStrictEqual(resolvedPlugin.notes, [`contains ${scenario.kind}`]);
      if (resolvedPlugin.state === "partially-available") {
        assert.ok(
          resolvedPlugin.unsupported.includes(scenario.kind),
          `unsupported: ${resolvedPlugin.unsupported.join(" / ")}`,
        );
      }
    });
  }

  test("a plugin with only a conventional monitor installs without partial consent", async () => {
    // arrange
    const root = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [root]: "dir",
      [path.join(root, "monitors", "monitors.json")]: {
        contents: JSON.stringify([{ name: "status", command: "status", description: "Status" }]),
      },
    });

    // act
    const plugin = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(plugin.state, "installable");
    assert.deepStrictEqual(plugin.supported, ["monitors"]);
    assert.deepStrictEqual(plugin.unsupported, []);
  });

  test("only themes count as unsupported beside a missing monitor file", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: {
        contents: JSON.stringify({
          name: "p1",
          experimental: { themes: "./themes", monitors: "./monitors.json" },
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains themes"],
    });
  });

  test("PR-2(6) malformed mcpServers (array form) -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: [1, 2, 3] }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["malformed mcpServers: must be object"]);
  });

  for (const { title, manifestJson, entryFields, description } of [
    {
      title: "ANAME-06: the plugin.json description wins over the entry's",
      manifestJson: { name: "p1", description: "From manifest" },
      entryFields: { description: "From entry" },
      description: "From manifest",
    },
    {
      title: "ANAME-06: the entry's description is the fallback when plugin.json has none",
      manifestJson: { name: "p1" },
      entryFields: { description: "From entry" },
      description: "From entry",
    },
    {
      title: "ANAME-06: an empty plugin.json description falls back to the entry's",
      manifestJson: { name: "p1", description: "" },
      entryFields: { description: "From entry" },
      description: "From entry",
    },
    {
      title: "ANAME-06: no description at either site leaves the member out",
      manifestJson: { name: "p1" },
      entryFields: {},
      description: undefined,
    },
    {
      title: "ANAME-06: empty descriptions at both sites leave the member out",
      manifestJson: { name: "p1", description: "" },
      entryFields: { description: "" },
      description: undefined,
    },
  ]) {
    test(title, async () => {
      // arrange
      const localRoot = pathUnderMarketplace("./local");
      const context = resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
          contents: JSON.stringify(manifestJson),
        },
      });

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", ...entryFields }),
        context,
      );

      // assert
      assert.deepStrictEqual(resolvedPlugin, {
        ...installableLocal(localRoot, description),
        ...(manifestJson.description && { manifestDisplay: { description: "From manifest" } }),
      });
    });
  }

  for (const [title, fields, entry, state] of [
    ["bad name", { name: 7 }, {}, "unavailable"],
    ["bad field", { defaultEnabled: 7 }, {}, "unavailable"],
    ["strict conflict", {}, { strict: false, skills: "./skills" }, "unavailable"],
    ["unsupported alone", { lspServers: { alpha: {} } }, {}, "unavailable"],
    ["partial", { lspServers: { alpha: {} }, skills: "./skills" }, {}, "partially-available"],
    ["malformed MCP", { mcpServers: [1] }, {}, "unavailable"],
    ["missing hooks file", { hooks: "./missing.json" }, {}, "unavailable"],
    [
      "bad option key",
      { userConfig: { "bad key": { type: "string", title: "Key", description: "Key" } } },
      {},
      "unavailable",
    ],
  ] as const) {
    test(`D-CPL5-05: the resolver retains author text for ${title}`, async () => {
      // arrange
      const localRoot = pathUnderMarketplace("./local");
      const context = resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
          contents: JSON.stringify({ name: "p1", displayName: "Label", ...fields }),
        },
      });

      // act
      const result = await resolveStrict(pluginEntry({ source: "./local", ...entry }), context);

      // assert
      assert.strictEqual(result.state, state);
      assert.deepStrictEqual(result.manifestDisplay, { displayName: "Label" });
    });
  }

  test("ANAME-06: the unavailable arm never carries the description", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", description: "From entry", mcpServers: [1, 2, 3] }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["malformed mcpServers: must be object"],
    });
  });

  test("ANAME-07: a ws server makes the plugin partially available with the server left out", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: "./local",
        mcpServers: {
          live: { type: "ws", url: "wss://mcp.example.com/ws" },
          local: { command: "node" },
        },
      }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: ["mcpServers"],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: { local: { command: "node" } },
      declaredMcpServers: {
        live: { type: "ws", url: "wss://mcp.example.com/ws" },
        local: { command: "node" },
      },
      droppedMcpServers: [{ server: "live", feature: "ws" }],
      defaultEnabled: true,
    });
  });

  test("AVAR-03: a stdio server whose args start with ~/ makes the plugin partially available with the server left out", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: "./local",
        mcpServers: {
          home: { command: "node", args: ["~/bin/server.js"] },
          local: { command: "node", args: ["server.js"] },
        },
      }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: ["mcpServers"],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: { local: { command: "node", args: ["server.js"] } },
      declaredMcpServers: {
        home: { command: "node", args: ["~/bin/server.js"] },
        local: { command: "node", args: ["server.js"] },
      },
      droppedMcpServers: [{ server: "home", feature: "args ~" }],
      defaultEnabled: true,
    });
  });

  test("MREC-01: a bundle reference makes the plugin partially available and flags the bundle", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "server.mcpb" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["skills"],
      unsupported: ["mcpServers"],
      notes: [],
      componentPaths: { skills: ["skills"], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      mcpBundle: true,
      defaultEnabled: true,
    });
  });

  test("ANAME-07: a malformed server wins over a blocked one and makes the plugin unavailable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: "./local",
        mcpServers: {
          live: { type: "ws", url: "wss://mcp.example.com/ws" },
          local: { command: "node" },
          db: { type: "http", url: "https://mcp.example.com", oauth: { callbackPort: 70_000 } },
        },
      }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ['malformed mcp server "db": /oauth/callbackPort: must be <= 65535'],
    });
  });

  // DFEN-01 / DFEN-02: install-time enablement -- the precedence truth table
  //
  // The marketplace entry wins over `plugin.json` in BOTH directions; absent at
  // both declaration sites is `true`. The whole table lives here so a reader
  // meets every cell at once rather than inferring the unstated ones.

  test("DFEN-02 entry false + manifest true -> installable carrying false (entry wins)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", defaultEnabled: true }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: false }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  // D-101-07: the direction a reader is most likely to guess wrong. Nothing about
  // the false-wins case implies this one, so it is pinned separately.
  test("DFEN-02 entry true + manifest false -> installable carrying true (entry wins both ways)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", defaultEnabled: false }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: true }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, true);
  });

  // Agreement between the two declaration sites is not a conflict and not a
  // redundancy worth reporting: the resolved value carries, and nothing about the
  // field reaches `notes`. Asserting the value alone would not catch a diagnostic.
  test("DFEN-02 entry false + manifest false -> installable carrying false, no diagnostic", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", defaultEnabled: false }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: false }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    assert.deepStrictEqual(resolvedPlugin.notes, []);
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  test("DFEN-02 entry true + manifest true -> installable carrying true, no diagnostic", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", defaultEnabled: true }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: true }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    assert.deepStrictEqual(resolvedPlugin.notes, []);
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, true);
  });

  test("DFEN-02 entry silent + manifest false -> installable carrying false", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", defaultEnabled: false }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  // A `plugin.json` that exists but declares nothing is a DIFFERENT code path from
  // no `plugin.json` at all (the next test): this one reaches the precedence rule
  // with a parsed manifest object, that one with `manifest: null`. Both must
  // answer `true`, so both are pinned.
  test("DFEN-02 entry silent + manifest present but silent -> installable carrying true", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1" }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, true);
  });

  // D-101-09: no `plugin.json` on disk -- `readManifest` reports `manifest: null`
  // as a normal non-failing outcome, and the fallback chain runs to its end.
  test("DFEN-02 entry silent + no plugin.json on disk -> installable carrying true", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, true);
  });

  // DFEN-02 / DFEN-03: the entry-declared value survives the whole resolution
  // path -- schema acceptance, the precedence helper, and the materializable arm
  // -- and declaring it false does NOT make the plugin non-installable.
  test("DFEN-02 entry declares defaultEnabled false with no plugin.json -> installable carrying false", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: false }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  // D-101-01: the resolved value lives in `MATERIALIZABLE_FIELDS`, so it has to
  // carry on the `partially-available` arm exactly as it does on `installable`.
  // Declaring an unsupported component kind reaches that arm with NO structural
  // defect, which is the shape a `--partial` consumer narrows to -- and it is the
  // only arm whose carried value nothing else asserts, so hardcoding the argument
  // at the `partiallyAvailable()` call site would otherwise go unnoticed.
  test("DFEN-02 partially-available arm carries the entry-resolved defaultEnabled", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: false, themes: "./themes" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requirePartialInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  // D-101-10: `manifestFault` refuses a value that is no boolean -- no bespoke
  // error class, no coercion, and precedence is never consulted.
  test("DFEN-01 non-boolean defaultEnabled in plugin.json -> unavailable + malformed plugin.json", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", defaultEnabled: "yes" }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "malformed plugin.json: defaultEnabled: must be boolean",
    ]);
  });

  test("MCPR-01 marketplace-entry string mcpServers reference resolves at inline parity", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const refCtx = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "x.mcp.json")]: { contents: WRAPPED_MCP },
    });

    // act
    const referenced = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      refCtx,
    );

    const inlineCtx = resolveContext(marketplaceRoot, { [localRoot]: "dir" });
    const inline = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: { srv: { command: "node" } } }),
      inlineCtx,
    );

    // assert
    assert.strictEqual(referenced.state, "installable", `notes: ${referenced.notes.join(" / ")}`);
    assert.strictEqual(inline.state, "installable", `notes: ${inline.notes.join(" / ")}`);
    if (referenced.state === "installable" && inline.state === "installable") {
      // Byte-for-byte parity with the inline-object form.
      assert.deepStrictEqual(referenced.mcpServers, inline.mcpServers);
      assert.deepStrictEqual(referenced.mcpServers, { srv: { command: "node" } });
    }
  });

  test("MCPR-02 plugin.json string mcpServers reference resolves at parity (via readManifest)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", mcpServers: "./x.mcp.json" }),
      },
      [path.join(localRoot, "x.mcp.json")]: { contents: WRAPPED_MCP },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.mcpServers, { srv: { command: "node" } });
    }
  });

  test("MCPR-03 missing reference file is skipped silently -> installable with no servers (D-CF6-02)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: pathUnderMarketplace("./local"),
      boundary: expectedBoundary(pathUnderMarketplace("./local")),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("MCPR-03 malformed-JSON reference file is skipped silently -> installable with no servers (D-CF6-02)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "x.mcp.json")]: { contents: "{ not json" },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("MCPR-03 wrapper-less reference file (bare map) resolves installable with its server (D-CF6-01)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      // D-CF6-01: a referenced file may hold a bare server map, as Claude Code reads it.
      [path.join(localRoot, "x.mcp.json")]: {
        contents: JSON.stringify({ srv: { command: "node" } }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.mcpServers, { srv: { command: "node" } });
    }
  });

  test("WR-03: unreadable reference file (EACCES) is skipped silently -> installable with no servers (D-CF6-02)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const refPath = path.join(localRoot, "x.mcp.json");
    // statKind reports the reference file exists, but readFileText throws EACCES
    // (readable to stat, not to read). Claude Code's loader loads no servers
    // from a file it cannot read, so the plugin installs without them.
    const context: ResolveContext = {
      marketplaceRoot: marketplaceRoot,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
      statKind(p: string): Promise<"file" | "dir" | null> {
        if (p === localRoot) {
          return Promise.resolve("dir");
        }

        if (p === refPath) {
          return Promise.resolve("file");
        }

        return Promise.resolve(null);
      },
      readFileText(p: string): Promise<string> {
        if (p === refPath) {
          return Promise.reject(Object.assign(new Error("EACCES"), { code: "EACCES" }));
        }

        return Promise.reject(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
      },
    };

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("MCPR-04 ../ traversal reference -> unavailable + escape note (no read outside pluginRoot)", async () => {
    // arrange
    // The string-level containment check fires BEFORE any read: the escape
    // target is never registered in the mock, proving no out-of-root read.
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "../escape.mcp.json" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'malformed mcp reference: escapes plugin root: "../escape.mcp.json"',
    ]);
  });

  // MCPR-04 / D-14: assertPathInside does a real per-segment lstat, so the
  // symlink case needs a real filesystem fixture (resolveContext cannot fake a link).
  // A real-fs ResolveContext (no injected readers) uses the default fs helpers.
  test("MCPR-04 symlink reference (D-14) -> unavailable + note; never reads outside pluginRoot", async () => {
    // arrange
    const mpRoot = await mkdtemp(path.join(os.tmpdir(), "pi-cm-mcpref-"));
    const externalDir = await mkdtemp(path.join(os.tmpdir(), "pi-cm-external-"));
    try {
      const pluginRoot = path.join(mpRoot, "local");
      await mkdir(pluginRoot, { recursive: true });
      // A wrapped file lives OUTSIDE the plugin root; the in-root reference is
      // a symlink pointing at it. D-14 refuses the link before any read.
      await writeFile(path.join(externalDir, "secret.mcp.json"), WRAPPED_MCP, "utf8");
      await symlink(path.join(externalDir, "secret.mcp.json"), path.join(pluginRoot, "x.mcp.json"));

      const context: ResolveContext = {
        marketplaceRoot: mpRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      };

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
        context,
      );

      // assert
      assert.strictEqual(resolvedPlugin.state, "unavailable");
      assert.deepStrictEqual(resolvedPlugin.notes, [
        'malformed mcp reference: symbolic link resolves outside plugin root: "x.mcp.json"',
      ]);
    } finally {
      await rm(mpRoot, { recursive: true, force: true });
      await rm(externalDir, { recursive: true, force: true });
    }
  });

  test("MCPR-04 reference path traversing a non-directory (ENOTDIR) is skipped silently -> installable with no servers (D-CF6-02)", async () => {
    // arrange
    const mpRoot = await mkdtemp(path.join(os.tmpdir(), "pi-cm-mcpref-notdir-"));
    try {
      const pluginRoot = path.join(mpRoot, "local");
      await mkdir(pluginRoot, { recursive: true });
      // A regular file sits where the reference path expects a directory, so the
      // per-segment lstat in assertPathInside throws ENOTDIR (not a
      // PathContainmentError). The reference names a file the loader cannot
      // read, so it contributes no servers.
      await writeFile(path.join(pluginRoot, "afile"), "x", "utf8");
      const context: ResolveContext = {
        marketplaceRoot: mpRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      };

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", mcpServers: "afile/x.mcp.json" }),
        context,
      );

      // assert
      assert.deepStrictEqual(resolvedPlugin, {
        state: "installable",
        installable: true,
        name: "p1",
        pluginRoot,
        boundary: expectedBoundary(pluginRoot, mpRoot),
        supported: [],
        unsupported: [],
        notes: [],
        componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
        mcpServers: {},
        declaredMcpServers: {},
        defaultEnabled: true,
      });
    } finally {
      await rm(mpRoot, { recursive: true, force: true });
    }
  });

  test("MCPR malformed standalone .mcp.json (no entry mcpServers) is skipped silently -> installable with no servers (D-CF6-02)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".mcp.json")]: { contents: "{ not json" },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("MCPR-04 absolute-path reference -> unavailable + malformed mcp reference note (no read)", async () => {
    // arrange
    // `validateReferencePath` rejects an absolute path BEFORE any read: the
    // absolute target is never registered in the mock, proving no read occurs.
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "/etc/x.mcp.json" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'malformed mcp reference: must be relative (got absolute "/etc/x.mcp.json")',
    ]);
  });

  test("MCPR-03 wrapped reference with malformed INNER map is skipped silently -> installable with no servers (D-CF6-02)", async () => {
    // arrange
    // Valid JSON with a present `mcpServers` wrapper but an inner map that fails
    // the server-map schema. Claude Code's loader loads no servers from such a
    // file, unlike the same value written inline, which refuses the plugin.
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "x.mcp.json")]: {
        contents: JSON.stringify({ mcpServers: [1, 2, 3] }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  // Criterion 5 regression: an UNDECLARED conventional <pluginRoot>/.mcp.json in
  // the UNWRAPPED bare-server-map form still resolves installable. Every file
  // source may hold its map with or without the `mcpServers` wrapper
  // (D-CF6-01).
  test("criterion 5: undeclared unwrapped standalone .mcp.json still resolves installable", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".mcp.json")]: {
        contents: JSON.stringify({ srv: { command: "node" } }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.mcpServers, { srv: { command: "node" } });
      assert.deepStrictEqual(resolvedPlugin.notes, []);
    }
  });

  // Backstop (D-CF6-01): with a plugin.json, Claude Code ignores the entry's
  // mcpServers, so a string entry never shadows an object manifest declaration.
  test("MCPR-01 backstop: with a plugin.json, the manifest object resolves and the entry string is ignored (D-CF6-01)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: JSON.stringify({ name: "p1", mcpServers: { other: { command: "python" } } }),
      },
      [path.join(localRoot, "x.mcp.json")]: { contents: WRAPPED_MCP },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: "x.mcp.json" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      // The manifest object wins; the entry string is never read.
      assert.deepStrictEqual(resolvedPlugin.mcpServers, { other: { command: "python" } });
    }
  });

  test("PR-2(7) non-string component path (skills: 42) -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: 42 }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'component path for "skills" is not a string (got number)',
    ]);
  });

  test("PR-2(8) escaping component path (skills: '../outside') -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: "../outside" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'component path for "skills" escapes plugin root: "../outside"',
    ]);
  });

  // D-07 (COMP-01) narrows PR-2(9): top-level arrays of strings are LEGAL.
  // Only non-string elements (or nested arrays) inside the array are rejected
  // at the element level. The error note reads "is not a string" (from
  // PR-2 case 7) or "contains nested array element".
  test("PR-2(9) [D-07 narrowed] array containing non-string element -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: [42] }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'component path for "skills" is not a string (got number)',
    ]);
  });

  test("PR-2(9) [D-07 narrowed] nested array element -> notInstallable with descriptive note", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: [["skills"]] }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'component path for "skills" contains nested array element; must be a string',
    ]);
  });

  // PR-3 multi: two unsupported components both surface

  test("PR-3 multiple unsupported components both surface as notes", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: { dark: {} }, outputStyles: "./styles" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains themes", "contains outputStyles"],
    });
  });

  // PR-4 [D-07/COMP-01]: for `skills` only, implicit-by-convention SUPPLEMENTS
  // declared paths: the strict resolver computes the UNION of declared +
  // implicit, and first-wins dedup preserves declared-first ordering. A
  // declared `commands`, `agents`, or `workflows` path REPLACES its
  // conventional folder instead, as Claude Code does (D-CF1-06).

  test("PR-4 implicit-by-convention populates componentPaths.skills when neither entry nor manifest declares it", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
      assert.ok(resolvedPlugin.supported.includes("skills"));
    }
  });

  // WINV-01 / D-109-07: `workflows` is a supported path-bearing kind, so a
  // `workflows/` directory under the plugin root is discovered by the same
  // implicit-by-convention probe every other supported kind uses -- the kind
  // string IS the convention directory name, byte for byte.
  test("WINV-01 strict: implicit-by-convention workflows/ dir -> installable with componentPaths.workflows populated", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "workflows")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(
        resolvedPlugin.componentPaths.workflows,
        ["workflows"],
        `componentPaths.workflows: ${JSON.stringify(resolvedPlugin.componentPaths.workflows)}`,
      );
      assert.ok(
        resolvedPlugin.supported.includes("workflows"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
    }
  });

  // WINV-01: a plugin carrying BOTH a `workflows/` directory and a
  // still-unsupported kind resolves `partially-available` on that other kind
  // ALONE. This is the proof behind the `workflow-plus-unsupported-rejection`
  // catalog state, whose brace names one token: `catalog-uat` pairs annotation
  // prose to rendered bytes only, so its renderer-level fixture carries no
  // plugin and cannot establish which kind drove the rejection.
  test("WINV-01 strict: workflows/ plus themes -> partially-available, unsupported names themes alone", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "workflows")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: { dark: {} } }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes if not: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "partially-available") {
      assert.deepStrictEqual(resolvedPlugin.unsupported, ["themes"]);
      assert.ok(
        resolvedPlugin.supported.includes("workflows"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(resolvedPlugin.notes, ["contains themes"]);
    }
  });

  // WINV-01: admitting `workflows` to SUPPORTED_COMPONENT_PATH_KINDS routes a
  // declared `workflows` field through `validateComponentPath`, so a declaration
  // that is neither a string nor an array of strings -- an inline map in the
  // shape `mcpServers` accepts, say -- is a STRUCTURAL defect that resolves
  // `unavailable`, NOT an unsupported-kind degrade a user could `--partial`
  // past. Pinned because the harsher verdict rests entirely on the premise that
  // upstream's `workflows` field is path-bearing; if that premise is ever
  // falsified this test is the first thing that has to move.
  //
  // The premise carries an upstream citation. Claude Code's own plugin
  // manifest schema declares `workflows` as a union of a path string and an
  // array of path strings, describing both arms as "Path to a workflows
  // directory or .js file, relative to the plugin root", in a body written
  // identically to the `themes` and `outputStyles` definitions; the published
  // plugins reference at code.claude.com/docs/en/plugins/manifest-reference agrees.
  // `docs/workflows-compatibility.md` carries the same citation and the two
  // upstream divergences it exposes.
  test("WINV-01 strict: a non-string workflows declaration resolves unavailable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", workflows: { greet: { run: "greet.js" } } }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "unavailable",
      `notes if not: ${resolvedPlugin.notes.join(" / ")}`,
    );
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'component path for "workflows" is not a string (got object)',
    ]);
  });

  // D-07 corollary: entry declares "custom" AND implicit "skills/" exists ->
  // UNION (declared-first ordering), NOT a short-circuit on the declared path.
  test("D-07 entry-declared path UNIONs with implicit-by-convention", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "custom")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: "custom" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");

    if (resolvedPlugin.state === "installable") {
      // Declared first, implicit-by-convention appended after.
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["custom", "skills"]);
    }
  });

  // D-CF1-06: a manifest that declares a replace kind beside its existing
  // conventional folder resolves to the declared path alone.
  for (const [kind, declared] of [
    ["commands", "custom"],
    ["agents", "custom/new.md"],
    ["workflows", "custom"],
  ] as const) {
    test(`D-CF1-06 a manifest-declared ${kind} path replaces the existing ${kind}/ folder`, async () => {
      // arrange
      const localRoot = pathUnderMarketplace("./local");
      const context = resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
          contents: JSON.stringify({ name: "p1", [kind]: `./${declared}` }),
        },
        [path.join(localRoot, declared)]: kind === "agents" ? { contents: "" } : "dir",
        [path.join(localRoot, kind)]: "dir",
      });

      // act
      const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

      // assert
      assert.deepStrictEqual(
        {
          state: resolvedPlugin.state,
          componentPaths:
            resolvedPlugin.state === "installable" ? resolvedPlugin.componentPaths : undefined,
          shadowedFolders:
            resolvedPlugin.state === "installable" ? resolvedPlugin.shadowedFolders : undefined,
        },
        {
          state: "installable",
          componentPaths: {
            skills: [],
            commands: [],
            agents: [],
            workflows: [],
            [kind]: [declared],
          },
          shadowedFolders: [kind],
        },
      );
    });
  }

  test("D-CF1-06 a plugin whose declarations leave no folder unread carries no shadowed folders", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "commands")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(
      {
        state: resolvedPlugin.state,
        hasShadowedFolders: "shadowedFolders" in resolvedPlugin,
      },
      { state: "installable", hasShadowedFolders: false },
    );
  });

  test("D-PG4-01 a root-source entry carries its refused listed skills paths and stays installable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [marketplaceRoot]: "dir",
      [path.join(marketplaceRoot, "skills", "a")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./", skills: ["./skills/a", "../outside"] }),
      context,
    );

    // assert
    assert.deepStrictEqual(
      {
        state: resolvedPlugin.state,
        refusedListedSkillPaths:
          resolvedPlugin.state === "installable"
            ? resolvedPlugin.refusedListedSkillPaths
            : undefined,
      },
      {
        state: "installable",
        refusedListedSkillPaths: [{ path: "../outside", cause: "traversal" }],
      },
    );
  });

  // RESV-01: a dependencies declaration is resolved, never noted

  test("RESV-01 strict: a valid dependencies declaration leaves the entry installable with no note", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", dependencies: ["other@^1.0.0"] }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    assert.deepStrictEqual(resolvedPlugin.notes, []);
  });

  // MM-5 happy path

  test("MM-5 happy path: valid entry + manifest with skills -> installable with skills supported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", skills: "./skills" }) },
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.pluginRoot, localRoot);
      assert.ok(resolvedPlugin.supported.includes("skills"));
      // D-07: manifest declares "skills" AND implicit "skills/" exists; UNION
      // applies first-wins dedup so the result is a single-element ["skills"].
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
    }
  });

  // RSTATE-02 / D-64-07: structural precedence

  // A plugin that is BOTH structurally broken (malformed mcpServers) AND
  // declares an unsupported component kind (themes) resolves `unavailable` --
  // the structural defect wins, so `pluginRoot` never leaks through the
  // `partially-available` arm. Both reasons are still present in `notes`.
  test("RSTATE-02: structural defect + unsupported kind -> unavailable (structural precedence)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: [1, 2, 3], themes: { dark: {} } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "malformed mcpServers: must be object",
      "contains themes",
    ]);
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "malformed mcpServers: must be object",
      "contains themes",
    ]);
  });

  // SURF-05 / D-63-08 / D-71-03: detectOrphanRewake runs over the FILTERED kept
  // subset, so a DROPPED group's orphan-rewake field cannot raise a false marker

  // A hooks config with one KEPT supported group (matcher "Bash") and one DROPPED
  // unsupportable group (invalid matcher "[") whose only handler declares
  // `rewakeMessage` WITHOUT `asyncRewake:true`. The orphan lives in the dropped
  // group, so it never enters the filtered subset `detectOrphanRewake` scans ->
  // `orphanRewake` stays absent even though the plugin resolves
  // `partially-available`.
  test("SURF-05 / D-71-03: orphan in a DROPPED group does not flag orphanRewake -> unsupported, orphanRewake absent", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [
            { matcher: "Bash", hooks: [{ type: "command", command: "echo ok" }] },
            {
              matcher: "[",
              hooks: [{ type: "command", command: "echo orphan", rewakeMessage: "later" }],
            },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "partially-available") {
      assert.strictEqual(resolvedPlugin.orphanRewake, undefined);
      assert.ok(
        resolvedPlugin.supported.includes("hooks"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" },
      ]);
    }
  });

  // Converse: the orphan lives in the KEPT group (matcher "Bash") while the regex
  // group drops. The kept group IS in the filtered subset, so `orphanRewake`
  // still flags true even though the plugin resolves `partially-available`.
  test("SURF-05 / D-71-03: orphan in the KEPT group still flags orphanRewake -> unsupported, orphanRewake true", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [
            {
              matcher: "Bash",
              hooks: [{ type: "command", command: "echo orphan", rewakeMessage: "later" }],
            },
            { matcher: "[", hooks: [{ type: "command", command: "echo drop" }] },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "partially-available") {
      assert.strictEqual(resolvedPlugin.orphanRewake, true);
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" },
      ]);
    }
  });

  // PHOOK-01 / D-71-01: droppedHooks carries the `kind:"handler"` and non-regex
  // `cond` group shapes

  // A `kind:"handler"` drop: a non-`command` handler in an otherwise-supportable
  // group. The `command` handler survives (group + event kept, "hooks" supported),
  // and the dropped handler is enumerated at HANDLER granularity.
  test("PHOOK-01: a non-command handler in a kept group drops at handler granularity -> unsupported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [
            {
              matcher: "Bash",
              hooks: [{ type: "command", command: "echo ok" }, { type: "notification" }],
            },
          ],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "partially-available") {
      assert.ok(
        resolvedPlugin.supported.includes("hooks"),
        `supported: ${resolvedPlugin.supported.join(" / ")}`,
      );
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "notification" },
      ]);
    }
  });

  // A non-regex `cond`: an unmapped Claude tool (`ListAgents`) has no Pi TOOL-01
  // reverse-map entry, so its matcher group drops with `cond:"unmapped-tool"`.
  test("PHOOK-01: an unmapped-tool matcher drops the group with cond unmapped-tool -> unsupported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
      [path.join(localRoot, "hooks", "hooks.json")]: {
        contents: JSON.stringify({
          PreToolUse: [{ matcher: "ListAgents", hooks: [{ type: "command", command: "echo x" }] }],
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "partially-available") {
      assert.deepStrictEqual(resolvedPlugin.droppedHooks, [
        { kind: "group", event: "PreToolUse", matcher: "ListAgents", cond: "unmapped-tool" },
      ]);
    }
  });

  test("PURL-01: url source + materialized callback -> installable carrying the clone pluginRoot", async () => {
    // arrange
    const context = gitCtx({
      kind: "materialized",
      pluginRoot: CLONE_ROOT,
      resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/o/p.git" } }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.pluginRoot, CLONE_ROOT);
    }
  });

  test("PURL-01: git-subdir source + materialized callback -> installable carrying the clone pluginRoot", async () => {
    // arrange
    const subRoot = path.join(CLONE_ROOT, "packages", "plug");
    const context = gitCtx(
      {
        kind: "materialized",
        pluginRoot: subRoot,
        resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
      },
      { [subRoot]: "dir" },
    );

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: { source: "git-subdir", url: "https://gitlab.com/o/p", path: "packages/plug" },
      }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.pluginRoot, subRoot);
    }
  });

  test("PURL-01: github-object source + materialized callback -> installable carrying the clone pluginRoot", async () => {
    // arrange
    const context = gitCtx({
      kind: "materialized",
      pluginRoot: CLONE_ROOT,
      resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "github", repo: "owner/repo" } }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.pluginRoot, CLONE_ROOT);
    }
  });

  test("resolves a verified snapshot without a Git clone", async () => {
    // arrange
    const entry = pluginEntry({ source: { source: "command", command: "render" } });
    const context = resolveContext(marketplaceRoot, {
      [CLONE_ROOT]: "dir",
      [path.join(CLONE_ROOT, "skills")]: "dir",
    });

    // act
    const resolved = await resolveStrict(entry, {
      ...context,
      resolveSnapshotPluginRoot: () => Promise.resolve(CLONE_ROOT),
    });

    // assert
    assert.strictEqual(resolved.installable, true);
    assert.strictEqual(resolved.pluginRoot, CLONE_ROOT);
  });

  test("refuses an invalid snapshot before acquisition", async () => {
    // arrange
    const entry = pluginEntry({ source: { source: "command", command: "tool", mode: "link" } });

    // act
    const resolved = await resolveStrict(entry, resolveContext(marketplaceRoot, {}));

    // assert
    assert.deepStrictEqual(resolved.notes, [
      "source.mode: only copy is supported because links can leave the plugin cache",
    ]);
  });

  test("keeps an unfetched npm source offline", async () => {
    // arrange
    const context = gitCtx({
      kind: "materialized",
      pluginRoot: CLONE_ROOT,
      resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "npm", package: "some-plugin" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["plugin source has not been fetched"]);
  });

  test("D-PL5-05: hosted source stays unavailable with unsupported-source note", async () => {
    // arrange
    const context = gitCtx({
      kind: "materialized",
      pluginRoot: CLONE_ROOT,
      resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { kind: "hosted", raw: "https://h.example/m.json" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["unsupported source kind: hosted"]);
  });

  test("PURL-01: url source with NO resolveGitPluginRoot injected -> unavailable (path-only back-compat)", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/o/p.git" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    // No pluginRoot leaks (NFR-7); a note explains the missing clone resolver.
    assert.deepStrictEqual(resolvedPlugin.notes, ["git source requires a clone-cache resolver"]);
  });

  test("PURL-01: path source is unchanged -- marketplaceRoot escape check still fires (regression)", async () => {
    // arrange
    // Even with a git callback present, a path source uses the marketplaceRoot
    // derivation + escape check, never the callback.
    const context = gitCtx({
      kind: "materialized",
      pluginRoot: CLONE_ROOT,
      resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./../escape" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "source path escapes marketplace root: ./../escape",
    ]);
  });

  test("D-07-06: a pinned path source + materialized callback -> installable carrying the callback's pluginRoot", async () => {
    // arrange
    const context = pathPinCtx({
      kind: "materialized",
      pluginRoot: CLONE_ROOT,
      resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./plugins/formatter" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.strictEqual(resolvedPlugin.pluginRoot, CLONE_ROOT);
    }
  });

  test("D-07-07: a pinned path source whose raw walks out of the materialized clone root resolves unavailable with the escape note, even though the same raw would have been contained under the live marketplace root", async () => {
    // arrange: `deepMarketplaceRoot` is nested deep enough that "./../nested/sibling"
    // resolves back INSIDE it (an unpinned resolution would succeed); the
    // materialized clone root is shallower, so the identical raw walks outside
    // it. Containment is a property of the (root, relative-path) pair, and the
    // root changes for a pinned install -- the callback runs its OWN
    // clone-root-anchored check here, not a marketplaceRoot-based one.
    const deepMarketplaceRoot = "/abs/marketplace/nested";
    const cloneRoot = "/abs/plugin-clones/deadbeef00-cafef00dba";
    const pin = "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef";
    const rawWithinDeepRoot = "./../nested/sibling";
    // Sanity check on the claim above: resolved against the DEEP marketplace
    // root the raw stays contained (this is what an unpinned resolution would
    // use), while resolved against the shallower clone root it does not.
    assert.strictEqual(
      path.resolve(deepMarketplaceRoot, rawWithinDeepRoot),
      path.join(deepMarketplaceRoot, "sibling"),
    );
    assert.ok(!path.resolve(cloneRoot, rawWithinDeepRoot).startsWith(`${cloneRoot}${path.sep}`));

    const context: ResolveContext = {
      ...resolveContext(deepMarketplaceRoot, {
        [path.resolve(deepMarketplaceRoot, rawWithinDeepRoot)]: "dir",
      }),
      resolvePathPluginRoot: async (source): Promise<GitPluginRootResult> => {
        const r = await resolveGitSubdirRoot(cloneRoot, source.raw);
        return r.kind === "materialized" ? { ...r, resolvedSha: pin } : r;
      },
      pathPluginPin: pin,
    };

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: rawWithinDeepRoot }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      `git-subdir path "${rawWithinDeepRoot}" escapes ${cloneRoot} (resolved: /abs/plugin-clones/nested/sibling).`,
    ]);
  });

  test("D-07-06: a pinned path source + not-cached callback -> unavailable (never carries pluginRoot)", async () => {
    // arrange
    const context = pathPinCtx({ kind: "not-cached" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./plugins/formatter" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["not installed"]);
  });

  test("PURL-03: escapes result -> unavailable carrying the escape detail", async () => {
    // arrange
    const detail = "source path escapes clone root: ../../etc";
    const context = gitCtx({ kind: "escapes", detail });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: { source: "git-subdir", url: "https://gitlab.com/o/p", path: "../../etc" },
      }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["source path escapes clone root: ../../etc"]);
  });

  test("PURL-03: missing-subdir result -> unavailable carrying the missing detail", async () => {
    // arrange
    const detail = "source missing: packages/absent";
    const context = gitCtx({ kind: "missing-subdir", detail });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: { source: "git-subdir", url: "https://gitlab.com/o/p", path: "packages/absent" },
      }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["source missing: packages/absent"]);
  });

  test("PURL-01: not-cached result -> unavailable (never carries pluginRoot)", async () => {
    // arrange
    const context = gitCtx({ kind: "not-cached" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/o/p.git" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    // NFR-7: the unavailable arm structurally omits pluginRoot.
    assert.ok(!("pluginRoot" in resolvedPlugin), "unavailable arm must not carry pluginRoot");
  });

  // PURL-01: a materialized git clone feeds the SAME downstream stages as a path
  // source. A malformed plugin.json at the returned clone root still trips the
  // existing structural note (the git branch does not bypass manifest reading).
  test("PURL-01: materialized clone with malformed plugin.json -> unavailable with the manifest note", async () => {
    // arrange
    const manifestPath = path.join(CLONE_ROOT, ".claude-plugin", "plugin.json");
    const context = gitCtx(
      {
        kind: "materialized",
        pluginRoot: CLONE_ROOT,
        resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
      },
      { [CLONE_ROOT]: "dir", [manifestPath]: { contents: "{ not json" } },
    );

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/o/p.git" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["plugin.json is not valid JSON"]);
  });

  // PURL-01: a materialized clone whose directory does not exist on disk still
  // trips PR-2 case 3 (source dir does not exist) -- the git branch does not skip
  // the dir-existence check.
  test("PURL-01: materialized clone whose dir is absent -> unavailable (source dir does not exist)", async () => {
    // arrange
    // The callback claims materialized, but the file map has no CLONE_ROOT dir.
    const context = gitCtx(
      {
        kind: "materialized",
        pluginRoot: CLONE_ROOT,
        resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
      },
      {},
    );

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/o/p.git" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [`source dir does not exist: ${CLONE_ROOT}`]);
  });

  test("PR-2(1) unclassifiable source (non-string/non-object) -> unavailable with the unknown-kind reason", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: 42 }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "unsupported source kind: unknown (source must be a string or object)",
    ]);
  });

  test("PR-2(1) object source with an unrecognized discriminator -> unavailable, reason carries the parser detail", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "weird" } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      "unsupported source kind: unknown (unrecognized source kind: weird)",
    ]);
  });

  // Component-path union, default-enabled, and type-boundary contracts.

  test("COMP-01 (a) default skills/ only, no manifest field -> ['skills']", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
      assert.ok(resolvedPlugin.supported.includes("skills"));
    }
  });

  // Fixture (b): custom-only -- manifest declares custom path, default absent.

  test("COMP-01 (b) manifest declares ['custom/skills']; default skills/ absent -> ['custom/skills']", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", skills: ["./custom/skills"] }) },
      [path.join(localRoot, "custom", "skills")]: "dir",
      // NOTE: /local/skills is intentionally absent.
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["custom/skills"]);
      assert.ok(resolvedPlugin.supported.includes("skills"));
    }
  });

  // Fixture (c): BOTH manifest ['custom/skills'] AND default skills/ exist ->
  // UNION (declared-first ordering, implicit appended; first-wins dedup).

  test("COMP-01 (c) BOTH manifest ['custom/skills'] AND default skills/ -> UNION ['custom/skills', 'skills']", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", skills: ["./custom/skills"] }) },
      [path.join(localRoot, "custom", "skills")]: "dir",
      [path.join(localRoot, "skills")]: "dir", // default ALSO exists
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      // Declared first, implicit appended after, deduplicated.
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["custom/skills", "skills"]);
    }
  });

  // Bonus: entry overrides manifest order; declared-first wins; dedup applies.

  test("COMP-01 entry > manifest declared order; first-wins dedup across both", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: {
        // manifest declares "shared" AND "manifest-only"
        contents: JSON.stringify({ name: "p1", skills: ["./shared", "./manifest-only"] }),
      },
      [path.join(localRoot, "entry-only")]: "dir",
      [path.join(localRoot, "shared")]: "dir",
      [path.join(localRoot, "manifest-only")]: "dir",
    });
    // entry declares "entry-only" AND "shared"

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: ["entry-only", "shared"] }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    if (resolvedPlugin.state === "installable") {
      // Order: entry first ("entry-only", "shared"), then manifest's unique
      // contribution ("manifest-only"); "shared" deduped on second occurrence.
      // Implicit-by-convention "skills" is NOT present here because the conventional
      // dir <pluginRoot>/skills was not registered in the statMap.
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, [
        "entry-only",
        "shared",
        "manifest-only",
      ]);
    }
  });

  // MANF-03 / D-01-14..D-01-17: the stored component path is canonical.

  test("MANF-03 a declared ./skills/ collapses onto the conventional skills dir", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: ["./skills/"] }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
    }
  });

  test("MANF-03 an interior .. segment dedups against the same directory spelled plainly", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: ["a/../skills", "skills"] }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
    }
  });

  test("MANF-03 a declaration of the plugin root itself stores a dot, never an empty string", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: [".", "./"] }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["."]);
    }
  });

  test("MANF-03 keeps Skills and skills as two distinct stored paths", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: ["Skills", "skills"] }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["Skills", "skills"]);
    }
  });

  test("MANF-03 declared skill subdirectories stay distinct from the conventional parent", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({
        source: "./local",
        skills: ["./skills/ui-theme-designer-help", "./skills/ui-theme-designer-design-tokens"],
      }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, [
        path.join("skills", "ui-theme-designer-help"),
        path.join("skills", "ui-theme-designer-design-tokens"),
        "skills",
      ]);
    }
  });

  test("MANF-03 an escaping component path is refused naming the raw declared spelling", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: "./nested/../../outside" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, [
      'component path for "skills" escapes plugin root: "./nested/../../outside"',
    ]);
  });

  test("MM-5 entry.skills declared -> installable with skills", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: "skills" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
      assert.ok(resolvedPlugin.supported.includes("skills"));
    }
  });

  test("DFEN-02 manifest-only defaultEnabled with a silent entry -> resolves carrying false, not a conflict", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", defaultEnabled: false }) },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.notStrictEqual(
      resolvedPlugin.state,
      "unavailable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    assert.deepStrictEqual(resolvedPlugin.notes, []);
    requirePartialInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  test("DFEN-02 strict: entry false + manifest true -> carries false (entry wins)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", defaultEnabled: true }) },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: false }),
      context,
    );
    requirePartialInstallable(resolvedPlugin);

    // assert
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  test("DFEN-02 strict: entry true + manifest false -> carries true (entry wins both ways)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", defaultEnabled: false }) },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", defaultEnabled: true }),
      context,
    );
    requirePartialInstallable(resolvedPlugin);

    // assert
    assert.strictEqual(resolvedPlugin.defaultEnabled, true);
  });

  test("DFEN-02 strict: absent at both declaration sites -> carries true", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);
    requirePartialInstallable(resolvedPlugin);

    // assert
    assert.strictEqual(resolvedPlugin.defaultEnabled, true);
  });

  test("DFEN-02 strict: manifest-only declaration -> carries the manifest value", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", defaultEnabled: false }) },
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: "skills" }),
      context,
    );
    requirePartialInstallable(resolvedPlugin);

    // assert
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  test("DFEN-02 strict: partially-available arm carries the manifest-resolved defaultEnabled", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", defaultEnabled: false }) },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: "./themes" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "partially-available",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requirePartialInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  test("MM-5 entry.mcpServers present + valid -> installable with mcpServers populated", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: { srv1: { command: "node" } } }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(Object.keys(resolvedPlugin.mcpServers), ["srv1"]);
    }
  });

  test("MM-5 entry.mcpServers malformed (non-object) in strict mode -> unavailable + malformed mcpServers note", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: 42 }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["malformed mcpServers: must be object"]);
  });

  test("PR-3 strict: entry declares unsupported component -> notInstallable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: ["dark"] }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains themes"],
    });
  });

  for (const scenario of unsupportedConventionScenarios) {
    test(`PR-4 strict discovers the unsupported ${scenario.kind} default location`, async () => {
      // arrange
      const localRoot = pathUnderMarketplace(`./local-${scenario.kind}`);
      const context = resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, scenario.relativePath)]: scenario.stat,
      });

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: `./local-${scenario.kind}` }),
        context,
      );

      // assert
      assert.deepStrictEqual(resolvedPlugin, {
        state: "unavailable",
        installable: false,
        name: "p1",
        notes: [`contains ${scenario.kind}`],
      });
    });
  }

  test("D-NSC-01: an LSP server beside an MCP server keeps the plugin partially available", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".lsp.json")]: { contents: "{}" },
      [path.join(localRoot, ".mcp.json")]: { contents: WRAPPED_MCP },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: ["lspServers"],
      notes: ["contains lspServers"],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: { srv: { command: "node" } },
      declaredMcpServers: { srv: { command: "node" } },
      defaultEnabled: true,
    });
  });

  test("D-NSC-01 / D-P3-01: an LSP server beside a server only Pi's built-in MCP runs keeps the plugin partially available", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".lsp.json")]: { contents: "{}" },
      [path.join(localRoot, ".mcp.json")]: {
        contents: JSON.stringify({
          mcpServers: { asker: { command: "node", bareElicitationCapability: true } },
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: ["lspServers"],
      notes: ["contains lspServers"],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: { asker: { command: "node", bareElicitationCapability: true } },
      defaultEnabled: true,
    });
  });

  test("D-NSC-01: a plugin whose only MCP server no implementation runs resolves unavailable with contains mcpServers", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".mcp.json")]: {
        contents: JSON.stringify({
          mcpServers: { live: { type: "ws", url: "wss://mcp.example.com/ws" } },
        }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./local" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["contains mcpServers"],
    });
  });

  test("RSTATE-02: a structural defect beside an unsupported kind and a skills folder keeps its structural note first", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", mcpServers: [1, 2, 3], themes: { dark: {} } }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["malformed mcpServers: must be object", "contains themes"],
    });
  });

  test("MM-5 declared-path happy path: entry declares skills and commands -> installable with both supported", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
      [path.join(localRoot, "commands")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: "skills", commands: "commands" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["skills"]);
      assert.deepStrictEqual(resolvedPlugin.componentPaths.commands, ["commands"]);
      assert.deepStrictEqual(resolvedPlugin.supported.sort(), ["commands", "skills"]);
    }
  });

  test("D-07 strict: entry.skills as multi-element array preserves declared order with dedup", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "a")]: "dir",
      [path.join(localRoot, "b")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", skills: ["a", "b", "a"] }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes: ${resolvedPlugin.notes.join(" / ")}`,
    );

    if (resolvedPlugin.state === "installable") {
      assert.deepStrictEqual(resolvedPlugin.componentPaths.skills, ["a", "b"]);
    }
  });

  test("resolveStrict returns the complete installable true arm", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./materializable");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./materializable" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("resolveStrict returns the complete partially-available true arm", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./partially-materializable");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./partially-materializable", themes: ["dark"] }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "partially-available",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["skills"],
      unsupported: ["themes"],
      notes: ["contains themes"],
      componentPaths: { skills: ["skills"], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("resolveStrict returns the minimal unavailable false arm", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./empty-input" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["source dir does not exist: /abs/marketplace/empty-input"],
    });
  });

  test("resolveStrict preserves declared-first implicit-last ordering with first-wins deduplication", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./ordered");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: {
        contents: JSON.stringify({ name: "p1", skills: ["./shared", "./manifest-only"] }),
      },
      [path.join(localRoot, "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./ordered", skills: ["entry-only", "shared"] }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: ["skills"],
      unsupported: [],
      notes: [],
      componentPaths: {
        skills: ["entry-only", "shared", "manifest-only", "skills"],
        commands: [],
        agents: [],
        workflows: [],
      },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("resolveStrict rejects an absolute component path with the exact unavailable result", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./absolute-component");
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./absolute-component", skills: ["/absolute/skills"] }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ['component path for "skills" must be relative (got absolute "/absolute/skills")'],
    });
  });

  test("resolveStrict classifies a real file source through the default stat reader", async (testContext) => {
    // arrange
    const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "pi-cm-source-file-"));
    const sourcePath = path.join(temporaryMarketplace, "plugin-file");
    await writeFile(sourcePath, "not a directory", "utf8");
    testContext.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./plugin-file" }), {
      marketplaceRoot: temporaryMarketplace,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
    });

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: [`source dir does not exist: ${sourcePath}`],
    });
  });

  test("resolveStrict classifies an existing special-file source through the default stat reader", async () => {
    // arrange
    const context: ResolveContext = {
      marketplaceRoot: "/",
      marketplaceName: "third-party",
      marketplaceSource: undefined,
    };

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./dev/null" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["source dir does not exist: /dev/null"],
    });
  });

  test("resolveStrict reads a real manifest through the default file reader", async (testContext) => {
    // arrange
    const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "pi-cm-default-read-"));
    const localRoot = path.join(temporaryMarketplace, "local");
    const manifestDirectory = path.join(localRoot, ".claude-plugin");
    await mkdir(manifestDirectory, { recursive: true });
    await writeFile(
      path.join(manifestDirectory, "plugin.json"),
      JSON.stringify({ name: "p1", defaultEnabled: false }),
      "utf8",
    );
    testContext.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry(), {
      marketplaceRoot: temporaryMarketplace,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
    });

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot, temporaryMarketplace),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: false,
    });
  });

  test("resolveStrict falls through a non-directory wrapper to the bare manifest", async (testContext) => {
    // arrange
    const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "pi-cm-manifest-notdir-"));
    const localRoot = path.join(temporaryMarketplace, "local");
    await mkdir(localRoot, { recursive: true });
    await writeFile(path.join(localRoot, ".claude-plugin"), "not a directory", "utf8");
    await writeFile(path.join(localRoot, "plugin.json"), '{"name":"p1","defaultEnabled":false}');
    testContext.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));

    // act
    const resolved = await resolveStrict(pluginEntry(), {
      marketplaceRoot: temporaryMarketplace,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
    });

    // assert
    assert.deepStrictEqual(resolved, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot, temporaryMarketplace),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: false,
    });
  });

  for (const code of ["EACCES", "ELOOP", undefined]) {
    test(`resolveStrict propagates a manifest stat failure with code ${String(code)} (not wrapped as malformed)`, async () => {
      // arrange
      const localRoot = pathUnderMarketplace("./local");
      const wrappedManifest = path.join(localRoot, ".claude-plugin", "plugin.json");
      const bareManifest = path.join(localRoot, "plugin.json");
      const context: ResolveContext = {
        marketplaceRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
        statKind(filePath) {
          if (filePath === wrappedManifest) {
            return Promise.reject(Object.assign(new Error("stat refused"), { code }));
          }

          return Promise.resolve(
            filePath === localRoot ? "dir" : filePath === bareManifest ? "file" : null,
          );
        },
        readFileText: () => Promise.resolve('{"name":"p1","defaultEnabled":false}'),
      };

      // act & assert: the stat failure reaches the caller's probe classifier
      // unchanged, and the bare sibling is never consulted (D-01-07).
      await assert.rejects(
        () => resolveStrict(pluginEntry(), context),
        (error: unknown) =>
          error instanceof Error &&
          error.message === "stat refused" &&
          "code" in error &&
          error.code === code,
      );
    });
  }

  test("resolveStrict propagates a source containment error below a non-directory segment", async (testContext) => {
    // arrange
    const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "pi-cm-source-notdir-"));
    await writeFile(path.join(temporaryMarketplace, "afile"), "not a directory", "utf8");
    testContext.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));

    // act & assert
    await assert.rejects(
      () =>
        resolveStrict(pluginEntry({ source: "./afile/child" }), {
          marketplaceRoot: temporaryMarketplace,
          marketplaceName: "third-party",
          marketplaceSource: undefined,
        }),
      (error: unknown) =>
        error instanceof Error && (error as NodeJS.ErrnoException).code === "ENOTDIR",
    );
  });

  test("resolveStrict propagates a component containment error below a non-directory segment", async (testContext) => {
    // arrange
    const temporaryMarketplace = await mkdtemp(path.join(os.tmpdir(), "pi-cm-component-notdir-"));
    const localRoot = path.join(temporaryMarketplace, "local");
    await mkdir(localRoot, { recursive: true });
    await writeFile(path.join(localRoot, "afile"), "not a directory", "utf8");
    testContext.after(() => rm(temporaryMarketplace, { recursive: true, force: true }));

    // act & assert
    await assert.rejects(
      () =>
        resolveStrict(pluginEntry({ skills: ["afile/child"] }), {
          marketplaceRoot: temporaryMarketplace,
          marketplaceName: "third-party",
          marketplaceSource: undefined,
        }),
      (error: unknown) =>
        error instanceof Error && (error as NodeJS.ErrnoException).code === "ENOTDIR",
    );
  });

  test("resolveStrict reports a root-level manifest validation error", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./root-invalid-manifest");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: { contents: "[]" },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./root-invalid-manifest" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["malformed plugin.json: must be object"]);
  });

  test("resolveStrict propagates a non-Error manifest read rejection (not wrapped as malformed)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./manifest-read-rejection");
    const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
    const manifestReadFailure: unknown = "manifest read failure";
    const context: ResolveContext = {
      marketplaceRoot,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
      statKind(filePath) {
        if (filePath === localRoot) {
          return Promise.resolve("dir");
        }

        if (filePath === manifestPath) {
          return Promise.resolve("file");
        }

        return Promise.resolve(null);
      },
      readFileText() {
        return new Promise<string>((_resolve, reject) => {
          Reflect.apply(reject, undefined, [manifestReadFailure]);
        });
      },
    };

    // act & assert
    await assert.rejects(
      () => resolveStrict(pluginEntry({ source: "./manifest-read-rejection" }), context),
      (error: unknown) => error === manifestReadFailure,
    );
  });

  test("resolveStrict unwraps a standalone mcpServers document", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./wrapped-standalone-mcp");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".mcp.json")]: {
        contents: JSON.stringify({ mcpServers: { srv: { command: "node" } } }),
      },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./wrapped-standalone-mcp" }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: localRoot,
      boundary: expectedBoundary(localRoot),
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: { srv: { command: "node" } },
      declaredMcpServers: { srv: { command: "node" } },
      defaultEnabled: true,
    });
  });

  test("resolveStrict propagates a non-Error standalone mcp read rejection (not wrapped as malformed)", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./mcp-read-rejection");
    const mcpPath = path.join(localRoot, ".mcp.json");
    const mcpReadFailure: unknown = "standalone mcp read failure";
    const context: ResolveContext = {
      marketplaceRoot,
      marketplaceName: "third-party",
      marketplaceSource: undefined,
      statKind(filePath) {
        if (filePath === localRoot) {
          return Promise.resolve("dir");
        }

        if (filePath === mcpPath) {
          return Promise.resolve("file");
        }

        return Promise.resolve(null);
      },
      readFileText() {
        return new Promise<string>((_resolve, reject) => {
          Reflect.apply(reject, undefined, [mcpReadFailure]);
        });
      },
    };

    // act & assert
    await assert.rejects(
      () => resolveStrict(pluginEntry({ source: "./mcp-read-rejection" }), context),
      (error: unknown) => error === mcpReadFailure,
    );
  });

  // Manifest location (MANF-01 / MANF-02 / MANF-04, D-01-06 through D-01-10).
  // `readManifest` walks MANIFEST_CANDIDATES -- wrapped first, bare second --
  // and falls through on ABSENCE ONLY. `defaultEnabled` is the observable: it
  // is the one manifest field the resolver carries onto its result, so a case
  // that reads it proves which file was opened.

  test("MANF-01 a manifest at the bare plugin.json path is honored", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./bare-manifest-only");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "plugin.json")]: { contents: '{"name":"p1","defaultEnabled":false}' },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./bare-manifest-only" }),
      context,
    );

    // assert
    assert.strictEqual(
      resolvedPlugin.state,
      "installable",
      `notes if not installable: ${resolvedPlugin.notes.join(" / ")}`,
    );
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  test("MANF-02 the wrapped plugin.json wins over a bare sibling", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./both-manifests");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: {
        contents: '{"name":"p1","defaultEnabled":false}',
      },
      [path.join(localRoot, "plugin.json")]: { contents: '{"name":"p1","defaultEnabled":true}' },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./both-manifests" }),
      context,
    );

    // assert
    requireInstallable(resolvedPlugin);
    assert.strictEqual(resolvedPlugin.defaultEnabled, false);
  });

  // D-01-10: the fall-through is absence-only, so a valid bare file cannot
  // rescue a wrapped file that is present and unparseable.
  test("D-01-10 a malformed wrapped plugin.json is not rescued by a valid bare sibling", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./malformed-wrapped");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, ".claude-plugin", "plugin.json")]: { contents: "{ not json" },
      [path.join(localRoot, "plugin.json")]: { contents: '{"name":"p1","defaultEnabled":true}' },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./malformed-wrapped" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["plugin.json is not valid JSON"]);
  });

  test("MANF-04 a malformed bare plugin.json is reported rather than skipped", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./malformed-bare");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "plugin.json")]: { contents: "{ not json" },
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./malformed-bare" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.deepStrictEqual(resolvedPlugin.notes, ["plugin.json is not valid JSON"]);
  });

  // D-01-09: a bare `"file"` map value exists for statKind but rejects for
  // readFileText -- present and unreadable. Reporting it as an absence would
  // resolve the plugin installable with a null manifest; the read failure
  // propagates unchanged instead, so the caller's probe classifier can name its
  // failure class (the hooks.json EACCES precedent above).
  test("D-01-09 an unreadable plugin.json propagates rather than reading as absent", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./unreadable-bare");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "plugin.json")]: "file",
    });

    // act & assert
    await assert.rejects(
      () => resolveStrict(pluginEntry({ source: "./unreadable-bare" }), context),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "ENOENT",
    );
  });

  test("repeated strict resolution is observationally identical", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./repeat")]: "dir",
    });
    const entry = pluginEntry({ name: "repeat", source: "./repeat" });

    // act
    const firstResolution = await resolveStrict(entry, context);
    const secondResolution = await resolveStrict(entry, context);

    // assert
    assert.deepStrictEqual(secondResolution, firstResolution);
  });

  test("parallel strict resolution keep independent deterministic outcomes", async () => {
    // arrange
    const strictContext = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./strict")]: "dir",
      [path.join(pathUnderMarketplace("./strict"), "skills")]: "dir",
    });
    const declaredContext = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./declared")]: "dir",
    });

    // act
    const [strictResolution, declaredResolution] = await Promise.all([
      resolveStrict(pluginEntry({ name: "strict", source: "./strict" }), strictContext),
      resolveStrict(
        pluginEntry({ name: "declared", source: "./declared", commands: ["first", "second"] }),
        declaredContext,
      ),
    ]);

    // assert
    assert.strictEqual(strictResolution.state, "installable");
    assert.strictEqual(declaredResolution.state, "installable");
    if (strictResolution.state === "installable" && declaredResolution.state === "installable") {
      assert.deepStrictEqual(strictResolution.componentPaths, {
        skills: ["skills"],
        commands: [],
        agents: [],
        workflows: [],
      });
      assert.deepStrictEqual(declaredResolution.componentPaths, {
        skills: [],
        commands: ["first", "second"],
        agents: [],
        workflows: [],
      });
    }
  });

  for (const { label, entrySource, marketplaceSource } of [
    {
      label: "./plugins/demo",
      entrySource: "./plugins/demo",
      marketplaceSource: hostedRecordSource,
    },
    { label: "./", entrySource: "./", marketplaceSource: hostedRecordSource },
    { label: "./../demo", entrySource: "./../demo", marketplaceSource: hostedRecordSource },
    {
      label: "./plugins/demo under a string-form hosted source",
      entrySource: "./plugins/demo",
      marketplaceSource: HOSTED_CATALOG_URL,
    },
  ]) {
    test(`MKT-02 / D-PL5-32: a hosted marketplace's path entry ${label} resolves unavailable with Claude Code's reason`, async () => {
      // arrange
      const context: ResolveContext = {
        ...resolveContext(marketplaceRoot, { [marketplaceRoot]: "dir", [demoRoot]: "dir" }),
        marketplaceSource,
      };

      // act
      const resolvedPlugin = await resolveStrict(pluginEntry({ source: entrySource }), context);

      // assert
      assert.deepStrictEqual(resolvedPlugin, {
        state: "unavailable",
        installable: false,
        name: "p1",
        notes: [HOSTED_ENTRY_REFUSED_NOTE],
      });
    });
  }

  test("MKT-02 / D-PL5-32: a hosted marketplace's pinned path entry is refused without materializing the pin", async () => {
    // arrange
    const pinnedRoots: string[] = [];
    const context: ResolveContext = {
      ...resolveContext(marketplaceRoot, { [CLONE_ROOT]: "dir" }),
      marketplaceSource: hostedRecordSource,
      resolvePathPluginRoot(source): Promise<GitPluginRootResult> {
        pinnedRoots.push(source.raw);
        return Promise.resolve({
          kind: "materialized",
          pluginRoot: CLONE_ROOT,
          resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
        });
      },
      pathPluginPin: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    };

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./plugins/demo" }), context);

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: [HOSTED_ENTRY_REFUSED_NOTE],
    });
    assert.deepStrictEqual(pinnedRoots, []);
  });

  for (const { label, marketplaceSource } of [
    { label: "a path", marketplaceSource: { kind: "path", raw: marketplaceRoot } },
    { label: "a github", marketplaceSource: "acme/tools" },
    { label: "a url", marketplaceSource: "https://h.example/acme/tools.git" },
    { label: "no", marketplaceSource: undefined },
  ]) {
    test(`MKT-02 / D-PL5-32: a path entry of a marketplace with ${label} recorded source resolves under the marketplace root`, async () => {
      // arrange
      const context: ResolveContext = {
        ...resolveContext(marketplaceRoot, { [demoRoot]: "dir" }),
        marketplaceSource,
      };

      // act
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./plugins/demo" }),
        context,
      );

      // assert
      assert.deepStrictEqual(resolvedPlugin, {
        state: "installable",
        installable: true,
        name: "p1",
        pluginRoot: demoRoot,
        boundary: expectedBoundary(demoRoot),
        supported: [],
        unsupported: [],
        notes: [],
        componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
        mcpServers: {},
        declaredMcpServers: {},
        defaultEnabled: true,
      });
    });
  }

  test("MKT-02 / D-PL5-32: a hosted marketplace's url entry still resolves through the git resolver", async () => {
    // arrange
    const context: ResolveContext = {
      ...gitCtx({
        kind: "materialized",
        pluginRoot: CLONE_ROOT,
        resolvedSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
      }),
      marketplaceSource: hostedRecordSource,
    };

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "url", url: "https://gitlab.com/o/p.git" } }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "installable",
      installable: true,
      name: "p1",
      pluginRoot: CLONE_ROOT,
      boundary: { pluginRoot: CLONE_ROOT, roots: [CLONE_ROOT], label: "plugin directory" },
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    });
  });

  test("keeps a hosted marketplace npm entry offline", async () => {
    // arrange
    const context: ResolveContext = {
      ...resolveContext(marketplaceRoot, {}),
      marketplaceSource: hostedRecordSource,
    };

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: { source: "npm", package: "some-plugin" } }),
      context,
    );

    // assert
    assert.deepStrictEqual(resolvedPlugin, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["plugin source has not been fetched"],
    });
  });

  test("D-PL2-24: a path plugin reads a manifest linked inside the plugin at its target", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await writeFile(path.join(tree.pluginRoot, "manifest.json"), LINKED_HOST_MANIFEST);
    await symlink(path.join(tree.pluginRoot, "manifest.json"), tree.wrapped);

    // act
    const resolved = await resolveStrict(
      { name: "host", source: "./host" },
      {
        marketplaceRoot: tree.marketplaceRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      },
    );

    // assert
    assert.strictEqual(defaultEnabledOf(resolved), false);
  });

  test("D-PL2-17: a path plugin read in place reads a manifest linked into its marketplace directory", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await writeFile(path.join(tree.marketplaceRoot, "shared.json"), LINKED_HOST_MANIFEST);
    await symlink(path.join(tree.marketplaceRoot, "shared.json"), tree.wrapped);

    // act
    const resolved = await resolveStrict(
      { name: "host", source: "./host" },
      {
        marketplaceRoot: tree.marketplaceRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      },
    );

    // assert
    assert.strictEqual(defaultEnabledOf(resolved), false);
  });

  test("D-PL2-24: a path plugin whose manifest links outside its marketplace is unavailable", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await writeFile(path.join(tree.outside, "plugin.json"), LINKED_HOST_MANIFEST);
    await symlink(path.join(tree.outside, "plugin.json"), tree.wrapped);

    // act
    const resolved = await resolveStrict(
      { name: "host", source: "./host" },
      {
        marketplaceRoot: tree.marketplaceRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      },
    );

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "host",
      notes: [
        "plugin manifest resolves outside the plugin directory and its marketplace directory",
      ],
    });
  });

  test("D-PL2-24: a path plugin whose manifest link loops rejects with the loop error", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await symlink(tree.wrapped, tree.wrapped);

    // act & assert
    await assert.rejects(
      resolveStrict(
        { name: "host", source: "./host" },
        {
          marketplaceRoot: tree.marketplaceRoot,
          marketplaceName: "third-party",
          marketplaceSource: undefined,
        },
      ),
      { code: "ELOOP" },
    );
  });

  test("D-01-06: a dangling wrapped manifest link falls through to the bare manifest", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await symlink(path.join(tree.pluginRoot, "missing.json"), tree.wrapped);
    await writeFile(path.join(tree.pluginRoot, "plugin.json"), LINKED_HOST_MANIFEST);

    // act
    const resolved = await resolveStrict(
      { name: "host", source: "./host" },
      {
        marketplaceRoot: tree.marketplaceRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
      },
    );

    // assert
    assert.strictEqual(defaultEnabledOf(resolved), false);
  });

  test("D-PL2-17: a git plugin whose manifest links outside its plugin directory is unavailable", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await writeFile(path.join(tree.marketplaceRoot, "shared.json"), LINKED_HOST_MANIFEST);
    await symlink(path.join(tree.marketplaceRoot, "shared.json"), tree.wrapped);

    // act
    const resolved = await resolveStrict(
      { name: "host", source: { source: "github", repo: "acme/host" } },
      {
        marketplaceRoot: tree.outside,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
        resolveGitPluginRoot: () =>
          Promise.resolve({
            kind: "materialized",
            pluginRoot: tree.pluginRoot,
            resolvedSha: "0123456789abcdef0123456789abcdef01234567",
          }),
      },
    );

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "host",
      notes: ["plugin manifest resolves outside the plugin directory"],
    });
  });

  test("D-PL2-17: a pinned path plugin is a copy whose manifest may not link into the marketplace", async (t) => {
    // arrange
    const tree = await plantLinkedHost(t);
    await writeFile(path.join(tree.marketplaceRoot, "shared.json"), LINKED_HOST_MANIFEST);
    await symlink(path.join(tree.marketplaceRoot, "shared.json"), tree.wrapped);

    // act
    const resolved = await resolveStrict(
      { name: "host", source: "./host" },
      {
        marketplaceRoot: tree.marketplaceRoot,
        marketplaceName: "third-party",
        marketplaceSource: undefined,
        pathPluginPin: "0123456789abcdef0123456789abcdef01234567",
        resolvePathPluginRoot: () =>
          Promise.resolve({
            kind: "materialized",
            pluginRoot: tree.pluginRoot,
            resolvedSha: "0123456789abcdef0123456789abcdef01234567",
          }),
      },
    );

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "host",
      notes: ["plugin manifest resolves outside the plugin directory"],
    });
  });
});

describe("requireInstallable", () => {
  // PR-6: requireInstallable

  test("PR-6 requireInstallable on installable narrows to installable variant", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local" }),
      context,
    );
    requireInstallable(resolvedPlugin);
    // After the assertion, TypeScript narrows resolvedPlugin to ResolvedPluginInstallable

    // assert
    assert.strictEqual(typeof resolvedPlugin.pluginRoot, "string");
  });

  test("PR-6 requireInstallable on not-installable throws with 'is not installable' + notes", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./missing" }), context);

    // assert
    assert.throws(
      () => {
        requireInstallable(resolvedPlugin);
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError, "must throw PluginShapeError");
        assert.strictEqual(error.plugin, "p1");
        assert.strictEqual(error.shape.kind, "not-installable");
        if (error.shape.kind === "not-installable") {
          assert.deepStrictEqual(error.shape.reasons, [
            `source dir does not exist: ${pathUnderMarketplace("./missing")}`,
          ]);
        }

        return true;
      },
    );
  });

  for (const [gate, narrow] of [
    [
      "requireInstallable",
      (plugin) => {
        requireInstallable(plugin);
      },
    ],
    [
      "requirePartialInstallable",
      (plugin) => {
        requirePartialInstallable(plugin);
      },
    ],
  ] satisfies readonly (readonly [string, (plugin: ResolvedPlugin) => void])[]) {
    test(`D-CPL5-08: ${gate} hands on why an unavailable plugin is refused`, async () => {
      // arrange
      const refused = { ...pluginEntry({}), [ENTRY_FAULT]: "strict: must be boolean" };
      const resolvedPlugin = await resolveStrict(refused, resolveContext(marketplaceRoot, {}));

      // act & assert
      assert.throws(
        () => {
          narrow(resolvedPlugin);
        },
        (error: unknown) => {
          assert.ok(error instanceof PluginShapeError && error.shape.kind === "not-installable");
          assert.strictEqual(
            error.shape.refusal,
            "malformed marketplace entry: strict: must be boolean",
          );
          return true;
        },
      );
    });
  }

  test("PR-6 requireInstallable(resolvedPlugin, 'update') throws with 'is no longer installable'", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./missing" }), context);

    // assert
    assert.throws(
      () => {
        requireInstallable(resolvedPlugin, "update");
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError, "must throw PluginShapeError");
        assert.strictEqual(error.shape.kind, "no-longer-installable");
        return true;
      },
    );
  });

  // SEV-02 / IN-02 / D-69-03 / RSTATE-05: requireInstallable on the
  // `partially-available` arm carries the partial hint + typed unsupported-kind list

  // requireInstallable throws on a `partially-available` plugin, and the thrown
  // PluginShapeError pins the partial-hint ternaries:
  // `partialable: resolvedPlugin.state === "partially-available"` (true here) and
  // `unsupportedKinds: resolvedPlugin.state === "partially-available" ? resolvedPlugin.unsupported : []` (the typed
  // component-kind list, NOT the empty structural default). A regression that
  // dropped either would silently suppress the `--partial` hint on the render row.
  test("SEV-02 / IN-02: requireInstallable on unsupported throws partialable with the typed unsupportedKinds", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
    });

    // act
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: { dark: {} } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "partially-available");
    assert.throws(
      () => {
        requireInstallable(resolvedPlugin);
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError, "must throw PluginShapeError");
        assert.strictEqual(error.shape.kind, "not-installable");
        if (error.shape.kind === "not-installable") {
          assert.strictEqual(error.shape.partialable, true);
          assert.deepStrictEqual(error.shape.unsupportedKinds, ["themes"]);
        }

        return true;
      },
    );
  });

  test("requireInstallable rejects the partial true arm with secondary detail", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./partial-gate");
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./partial-gate", themes: ["dark"] }),
      resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, "skills")]: "dir",
      }),
    );

    // act & assert
    assert.throws(
      () => {
        requireInstallable(resolvedPlugin);
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError);
        assert.deepStrictEqual(error.shape, {
          kind: "not-installable",
          plugin: "p1",
          reasons: ["contains themes"],
          partialable: true,
          unsupportedKinds: ["themes"],
        });
        return true;
      },
    );
  });

  test("requireInstallable rejects the false arm before secondary state detail", async () => {
    // arrange
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./missing-for-strict-gate" }),
      resolveContext(marketplaceRoot, {}),
    );

    // act & assert
    assert.throws(
      () => {
        requireInstallable(resolvedPlugin, "update");
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError);
        assert.deepStrictEqual(error.shape, {
          kind: "no-longer-installable",
          plugin: "p1",
          reasons: ["source dir does not exist: /abs/marketplace/missing-for-strict-gate"],
          partialable: false,
          unsupportedKinds: [],
        });
        return true;
      },
    );
  });

  test("requireInstallable classifies an update of the partial true arm", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./partial-update-gate");
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./partial-update-gate", themes: ["dark"] }),
      resolveContext(marketplaceRoot, { [localRoot]: "dir" }),
    );

    // act & assert
    assert.throws(
      () => {
        requireInstallable(resolvedPlugin, "update");
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError);
        assert.strictEqual(error.shape.kind, "no-longer-installable");
        return true;
      },
    );
  });

  // NOTINSTALLMSG-01 / PR-6: the resolver writes no note for an entry hooks
  // field in the path or array form (D-CF5-20), or for an sse server under
  // Pi's built-in MCP (MREC-06). The refusal names the kind token, so its
  // message does not end at the colon.
  const entryHooks = "./hooks/extra.json";

  for (const { op, kind, message } of [
    {
      op: "install",
      kind: "not-installable",
      message: 'Plugin "p1" is not installable: unsupported hooks',
    },
    {
      op: "update",
      kind: "no-longer-installable",
      message: 'Plugin "p1" is no longer installable: unsupported hooks',
    },
  ] as const) {
    test(`NOTINSTALLMSG-01: requireInstallable names unsupported hooks for an entry hooks path with no note (${op})`, async () => {
      // arrange
      const resolvedPlugin = await resolveStrict(
        pluginEntry({ source: "./local", hooks: entryHooks }),
        resolveContext(marketplaceRoot, {
          [pathUnderMarketplace("./local")]: "dir",
          [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
        }),
      );

      // act & assert
      assert.throws(
        () => {
          requireInstallable(resolvedPlugin, op);
        },
        (error: unknown) => {
          assert.ok(error instanceof PluginShapeError);
          assert.deepStrictEqual(
            { message: error.message, shape: error.shape },
            {
              message,
              shape: {
                kind,
                plugin: "p1",
                reasons: ["unsupported hooks"],
                partialable: true,
                unsupportedKinds: ["hooks"],
              },
            },
          );
          return true;
        },
      );
    });
  }

  test("NOTINSTALLMSG-01: requireInstallable names unsupported mcp for an sse server under Pi's built-in MCP", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./local");
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local" }),
      resolveContext(marketplaceRoot, {
        [localRoot]: "dir",
        [path.join(localRoot, ".mcp.json")]: {
          contents: JSON.stringify({
            mcpServers: { events: { type: "sse", url: "https://mcp.example.com/sse" } },
          }),
        },
      }),
    );
    const view = resolutionFor(resolvedPlugin, "builtin");

    // act & assert
    assert.throws(
      () => {
        requireInstallable(view, "update");
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError);
        assert.deepStrictEqual(
          { message: error.message, shape: error.shape },
          {
            message: 'Plugin "p1" is no longer installable: unsupported mcp',
            shape: {
              kind: "no-longer-installable",
              plugin: "p1",
              reasons: ["unsupported mcp"],
              partialable: true,
              unsupportedKinds: ["mcpServers"],
            },
          },
        );
        return true;
      },
    );
  });
});

describe("requirePartialInstallable", () => {
  // RSTATE-04 / D-64-04: requirePartialInstallable gate

  test("RSTATE-04 requirePartialInstallable admits installable and exposes pluginRoot", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    requirePartialInstallable(resolvedPlugin);
    // After the assertion resolvedPlugin is ResolvedPluginInstallable | ResolvedPluginPartiallyAvailable.
    assert.strictEqual(typeof resolvedPlugin.pluginRoot, "string");
  });

  test("RSTATE-04 requirePartialInstallable admits unsupported and exposes pluginRoot", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
    });

    // act
    const resolvedPlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: { dark: {} } }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "partially-available");
    requirePartialInstallable(resolvedPlugin);
    // D-64-06: the unsupported arm keeps pluginRoot, so force can degrade it.
    assert.strictEqual(typeof resolvedPlugin.pluginRoot, "string");
  });

  test("RSTATE-04 requirePartialInstallable throws on unavailable with 'is not installable'", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./missing" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.throws(
      () => {
        requirePartialInstallable(resolvedPlugin);
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError, "must throw PluginShapeError");
        assert.strictEqual(error.plugin, "p1");
        assert.strictEqual(error.shape.kind, "not-installable");
        if (error.shape.kind === "not-installable") {
          assert.deepStrictEqual(error.shape.reasons, [
            `source dir does not exist: ${pathUnderMarketplace("./missing")}`,
          ]);
        }

        return true;
      },
    );
  });

  test("RSTATE-04 requirePartialInstallable(resolvedPlugin, 'update') throws with 'is no longer installable'", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./missing" }), context);

    // assert
    assert.throws(
      () => {
        requirePartialInstallable(resolvedPlugin, "update");
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError, "must throw PluginShapeError");
        assert.strictEqual(error.shape.kind, "no-longer-installable");
        return true;
      },
    );
  });

  test("RSTATE-04 strict: requirePartialInstallable admits installable and exposes pluginRoot", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [pathUnderMarketplace("./local")]: "dir" });

    // act
    const resolvedPlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local" }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "installable");
    requirePartialInstallable(resolvedPlugin);
    assert.strictEqual(typeof resolvedPlugin.pluginRoot, "string");
  });

  test("RSTATE-04 strict: requirePartialInstallable admits unsupported and exposes pluginRoot", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {
      [pathUnderMarketplace("./local")]: "dir",
      [path.join(pathUnderMarketplace("./local"), "skills")]: "dir",
    });

    // act
    const resolvedPlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./local", themes: ["dark"] }),
      context,
    );

    // assert
    assert.strictEqual(resolvedPlugin.state, "partially-available");
    requirePartialInstallable(resolvedPlugin);
    assert.strictEqual(typeof resolvedPlugin.pluginRoot, "string");
  });

  test("RSTATE-04 strict: requirePartialInstallable throws on unavailable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, {});

    // act
    const resolvedPlugin = await resolveStrict(pluginEntry({ source: "./missing" }), context);

    // assert
    assert.strictEqual(resolvedPlugin.state, "unavailable");
    assert.throws(
      () => {
        requirePartialInstallable(resolvedPlugin);
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError, "must throw PluginShapeError");
        assert.strictEqual(error.plugin, "p1");
        assert.strictEqual(error.shape.kind, "not-installable");
        return true;
      },
    );
  });

  test("requirePartialInstallable admits both true arms and exposes pluginRoot", async () => {
    // arrange
    const localRoot = pathUnderMarketplace("./narrowable");
    const context = resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [path.join(localRoot, "skills")]: "dir",
    });
    const installablePlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./narrowable" }),
      context,
    );
    const partiallyAvailablePlugin: ResolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./narrowable", themes: ["dark"] }),
      context,
    );

    // act
    requirePartialInstallable(installablePlugin);
    requirePartialInstallable(partiallyAvailablePlugin);

    // assert
    assert.deepStrictEqual(
      [installablePlugin.pluginRoot, partiallyAvailablePlugin.pluginRoot],
      [localRoot, localRoot],
    );
  });

  test("requirePartialInstallable rejects the false arm with the exact shape", async () => {
    // arrange
    const resolvedPlugin = await resolveStrict(
      pluginEntry({ source: "./missing-for-partial-gate" }),
      resolveContext(marketplaceRoot, {}),
    );

    // act & assert
    assert.throws(
      () => {
        requirePartialInstallable(resolvedPlugin);
      },
      (error: unknown) => {
        assert.ok(error instanceof PluginShapeError);
        assert.deepStrictEqual(error.shape, {
          kind: "not-installable",
          plugin: "p1",
          reasons: ["source dir does not exist: /abs/marketplace/missing-for-partial-gate"],
          partialable: false,
        });
        return true;
      },
    );
  });
});

// D-P3-03: the resolver's own verdict is the neutral one, so each case builds
// that neutral resolution as the resolver returns it.
function neutralResolution(
  overrides: Partial<Omit<MaterializablePlugin, "state" | "installable">> & {
    readonly state?: MaterializablePlugin["state"];
  } = {},
): MaterializablePlugin {
  return {
    state: "installable",
    installable: true,
    name: "p1",
    pluginRoot: "/abs/marketplace/local",
    supported: [],
    unsupported: [],
    notes: [],
    componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
    mcpServers: {},
    declaredMcpServers: {},
    defaultEnabled: true,
    ...overrides,
  };
}

function localServer(): Record<string, unknown> {
  return { command: "node" };
}

function eventsServer(): Record<string, unknown> {
  return { type: "sse", url: "https://mcp.example.com/sse" };
}

function askerServer(): Record<string, unknown> {
  return { command: "node", bareElicitationCapability: true };
}

function liveServer(): Record<string, unknown> {
  return { type: "ws", url: "wss://mcp.example.com/ws" };
}

describe("resolutionFor", () => {
  test("D-P3-03: the none view deep-equals the neutral resolution", () => {
    // arrange
    const neutral = neutralResolution({
      state: "partially-available",
      unsupported: ["mcpServers"],
      mcpServers: { local: localServer(), events: eventsServer() },
      declaredMcpServers: {
        local: localServer(),
        events: eventsServer(),
        asker: askerServer(),
        live: liveServer(),
      },
      droppedMcpServers: [{ server: "live", feature: "ws" }],
    });

    // act
    const view = resolutionFor(neutral, "none");

    // assert
    assert.deepStrictEqual(view, neutral);
  });

  test("D-P3-03: the builtin view of an sse plugin is partially available with the sse server dropped", () => {
    // arrange
    const neutral = neutralResolution({
      mcpServers: { events: eventsServer() },
      declaredMcpServers: { events: eventsServer() },
    });

    // act
    const view = resolutionFor(neutral, "builtin");

    // assert
    assert.deepStrictEqual(
      view,
      neutralResolution({
        state: "partially-available",
        unsupported: ["mcpServers"],
        mcpServers: { events: eventsServer() },
        declaredMcpServers: { events: eventsServer() },
        droppedMcpServers: [{ server: "events", feature: "sse" }],
      }),
    );
  });

  test("D-P3-03: the adapter view appends mcpServers after the neutral kinds", () => {
    // arrange
    const neutral = neutralResolution({
      state: "partially-available",
      unsupported: ["hooks"],
      notes: ["contains hooks"],
      declaredMcpServers: { asker: askerServer() },
    });

    // act
    const view = resolutionFor(neutral, "adapter");

    // assert
    assert.deepStrictEqual(
      view,
      neutralResolution({
        state: "partially-available",
        unsupported: ["hooks", "mcpServers"],
        notes: ["contains hooks"],
        declaredMcpServers: { asker: askerServer() },
        droppedMcpServers: [{ server: "asker", feature: "bareElicitationCapability" }],
      }),
    );
  });

  test("D-P3-03: a bundle keeps the plugin partially available under every view", () => {
    // arrange
    const neutral = neutralResolution({
      state: "partially-available",
      unsupported: ["mcpServers"],
      mcpServers: { local: localServer() },
      declaredMcpServers: { local: localServer() },
      mcpBundle: true,
    });

    // act
    const views = [
      resolutionFor(neutral, "adapter"),
      resolutionFor(neutral, "builtin"),
      resolutionFor(neutral, "none"),
    ];

    // assert
    assert.deepStrictEqual(views, [neutral, neutral, neutral]);
  });

  test("D-P3-03: an unavailable resolution returns unchanged", () => {
    // arrange
    const unavailablePlugin: ResolvedPlugin = {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["source dir does not exist: /abs/marketplace/missing"],
    };

    // act
    const view = resolutionFor(unavailablePlugin, "builtin");

    // assert
    assert.strictEqual(view, unavailablePlugin);
  });

  for (const { owner, flags } of [
    { owner: "plugin", flags: { mcpToolHook: true } },
    { owner: "skill", flags: { skillMcpToolHook: true } },
  ] as const) {
    test(`D-RG14-04: only the builtin view drops the MCP tool hook of a ${owner}`, () => {
      // arrange
      const neutral = neutralResolution(flags);

      // act
      const views = [
        resolutionFor(neutral, "adapter"),
        resolutionFor(neutral, "builtin"),
        resolutionFor(neutral, "none"),
      ];

      // assert
      assert.deepStrictEqual(views, [
        neutral,
        neutralResolution({ ...flags, state: "partially-available", unsupported: ["hooks"] }),
        neutral,
      ]);
    });
  }

  for (const active of ["adapter", "builtin", "none"] as const) {
    test(`D-P3-03: the ${active} view of a stdio plugin deep-equals the neutral resolution`, () => {
      // arrange
      const neutral = neutralResolution({
        mcpServers: { local: localServer() },
        declaredMcpServers: { local: localServer() },
      });

      // act
      const view = resolutionFor(neutral, active);

      // assert
      assert.deepStrictEqual(view, neutral);
    });
  }
});

describe("resolveStrict userConfig", () => {
  const localRoot = pathUnderMarketplace("./local");
  const manifestPath = path.join(localRoot, ".claude-plugin", "plugin.json");
  const modeOption = { type: "string", title: "Mode", description: "The mode.", default: "fast" };
  const requiredOption = (title: string) => ({
    type: "string",
    title,
    description: `The ${title}.`,
    required: true,
  });

  function withManifest(
    manifest: Record<string, unknown>,
    extraFiles: Record<string, "dir"> = {},
  ): ResolveContext {
    return resolveContext(marketplaceRoot, {
      [localRoot]: "dir",
      [manifestPath]: { contents: JSON.stringify({ name: "p1", ...manifest }) },
      ...extraFiles,
    });
  }

  test("the channel and plugin can declare the same key with distinct values", async () => {
    // arrange
    const context = withManifest({
      userConfig: { mode: modeOption },
      channels: [
        { server: "chat", displayName: "Chat", userConfig: { mode: requiredOption("Mode") } },
      ],
      mcpServers: { chat: { command: "notify", env: { MODE: "${user_config.mode}" } } },
    });

    // act
    const plugin = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(plugin.state, "installable");
    assert.deepStrictEqual(plugin.declaredUserConfig, {
      mode: modeOption,
      "chat.mode": { ...requiredOption("Mode"), title: "Chat · Mode" },
    });
    assert.deepStrictEqual(plugin.mcpServers, {
      chat: { command: "notify", env: { MODE: "${user_config.chat.mode}" } },
    });
  });

  test("D-PG10-04: options that all have a default resolve installable and carry the schema", async () => {
    // arrange
    const context = withManifest({ userConfig: { mode: modeOption } });

    // act
    const resolved = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(resolved.state, "installable", resolved.notes.join(" / "));
    requireInstallable(resolved);
    assert.deepStrictEqual(resolved.notes, []);
    assert.deepStrictEqual(resolved.unsupported, []);
    assert.deepStrictEqual(resolved.declaredUserConfig, { mode: modeOption });
  });

  test("D-PG10-04: an empty userConfig resolves installable with an empty declared schema", async () => {
    // arrange
    const context = withManifest({ userConfig: {} });

    // act
    const resolved = await resolveStrict(pluginEntry(), context);

    // assert
    requireInstallable(resolved);
    assert.deepStrictEqual(resolved.declaredUserConfig, {});
  });

  test("D-PG10-04: a plugin that declares no userConfig carries no declared schema", async () => {
    // arrange
    const context = withManifest({});

    // act
    const resolved = await resolveStrict(pluginEntry(), context);

    // assert
    requireInstallable(resolved);
    assert.strictEqual(Object.hasOwn(resolved, "declaredUserConfig"), false);
  });

  for (const { title, components } of [
    { title: "beside a skill", components: ["skills"] },
    { title: "and no other component", components: [] },
  ]) {
    test(`D-PO3-01: required options without a default ${title} keep the plugin installable`, async () => {
      // arrange
      const userConfig = {
        token: requiredOption("Token"),
        mode: modeOption,
        region: requiredOption("Region"),
      };
      const context = withManifest(
        { userConfig },
        Object.fromEntries(components.map((name) => [path.join(localRoot, name), "dir"] as const)),
      );

      // act
      const resolved = await resolveStrict(pluginEntry(), context);

      // assert
      requireInstallable(resolved);
      assert.strictEqual(resolved.state, "installable");
      assert.deepStrictEqual(resolved.notes, []);
      assert.deepStrictEqual(resolved.unsupported, []);
      assert.deepStrictEqual(resolved.declaredUserConfig, userConfig);
      assert.deepStrictEqual(Object.keys(resolved.declaredUserConfig), ["token", "mode", "region"]);
    });
  }

  test("D-PO3-01: a required option without a default beside themes leaves the plugin partially available for themes alone", async () => {
    // arrange
    const context = withManifest(
      { userConfig: { token: requiredOption("Token") }, themes: "./themes" },
      { [path.join(localRoot, "skills")]: "dir" },
    );

    // act
    const resolved = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(resolved.state, "partially-available");
    requirePartialInstallable(resolved);
    assert.deepStrictEqual(resolved.unsupported, ["themes"]);
    assert.deepStrictEqual(resolved.notes, ["contains themes"]);
  });

  test("D-PG10-04: a plugin that also declares themes is partially available for themes alone", async () => {
    // arrange
    const context = withManifest(
      { userConfig: { mode: modeOption }, themes: "./themes" },
      { [path.join(localRoot, "skills")]: "dir" },
    );

    // act
    const resolved = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(resolved.state, "partially-available");
    assert.deepStrictEqual(resolved.notes, ["contains themes"]);
    requirePartialInstallable(resolved);
    assert.deepStrictEqual(resolved.unsupported, ["themes"]);
  });

  const malformedUserConfig = "malformed plugin.json: userConfig: Invalid input";

  for (const { shape, userConfig } of [
    {
      shape: "the abbreviated option shape",
      userConfig: { mode: { type: "string", default: "fast" } },
    },
    { shape: "null", userConfig: null },
    { shape: "false", userConfig: false },
    { shape: "an unknown option field", userConfig: { mode: { ...modeOption, colour: "red" } } },
  ]) {
    test(`D-PG10-05 / D-PG10-20: ${shape} makes the plugin unavailable`, async () => {
      // arrange
      const context = withManifest({ userConfig });

      // act
      const resolved = await resolveStrict(pluginEntry(), context);

      // assert
      assert.deepStrictEqual(resolved, {
        state: "unavailable",
        installable: false,
        name: "p1",
        notes: [malformedUserConfig],
        refusal: malformedUserConfig,
      });
    });
  }

  test("D-PG10-05: a malformed option wins over a required option with no default", async () => {
    // arrange
    const context = withManifest({
      userConfig: { token: requiredOption("Token"), mode: { type: "string", default: "fast" } },
    });

    // act
    const resolved = await resolveStrict(pluginEntry(), context);

    // assert
    assert.strictEqual(resolved.state, "unavailable");
    assert.deepStrictEqual(resolved.notes, [malformedUserConfig]);
    assert.throws(() => {
      requirePartialInstallable(resolved);
    }, PluginShapeError);
  });

  test("D-PG10-05: with a plugin.json a malformed entry userConfig is ignored", async () => {
    // arrange
    const context = withManifest({});

    // act
    const resolved = await resolveStrict(pluginEntry({ userConfig: null }), context);

    // assert
    assert.strictEqual(resolved.state, "installable", resolved.notes.join(" / "));
  });

  test("D-PG10-05: without a plugin.json a malformed entry userConfig makes the plugin unavailable", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolved = await resolveStrict(pluginEntry({ userConfig: null }), context);

    // assert
    assert.deepStrictEqual(resolved, {
      state: "unavailable",
      installable: false,
      name: "p1",
      notes: ["malformed userConfig: userConfig is not an object"],
    });
  });

  test("D-PG10-05: with a plugin.json the entry's userConfig is ignored", async () => {
    // arrange
    const context = withManifest({});

    // act
    const resolved = await resolveStrict(
      pluginEntry({ userConfig: { token: requiredOption("Token") } }),
      context,
    );

    // assert
    assert.strictEqual(resolved.state, "installable", resolved.notes.join(" / "));
    requireInstallable(resolved);
    assert.strictEqual(Object.hasOwn(resolved, "declaredUserConfig"), false);
  });

  test("D-PG10-05: without a plugin.json the entry's userConfig is the declared schema", async () => {
    // arrange
    const context = resolveContext(marketplaceRoot, { [localRoot]: "dir" });

    // act
    const resolved = await resolveStrict(
      pluginEntry({ userConfig: { mode: modeOption } }),
      context,
    );

    // assert
    requireInstallable(resolved);
    assert.deepStrictEqual(resolved.declaredUserConfig, { mode: modeOption });
  });
});
