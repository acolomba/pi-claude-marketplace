import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import { defaultPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { installOptionalDependencies } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { marketplaceRecord, pluginRecord, seedState } from "../scope-state-seeds.ts";

import { makeCtx } from "./install-flow-fixture.ts";

import type { CascadeMemberOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts";
import type {
  InstallMissingDependencyOptions,
  InstallMissingDependencyOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts";
import type {
  OptionalDependencyArgs,
  OptionalDependencyRows,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";

/** What the installed copy of a plugin says in its `plugin.json`. */
type Installed = Readonly<Record<string, { readonly optional?: unknown; readonly off?: true }>>;

interface Scope {
  readonly cwd: string;
  /** Records `plugins` with a copy on the disk, as an install leaves them. */
  readonly record: (plugins: Installed, declined?: string[]) => Promise<void>;
  readonly configure: (text: string) => Promise<void>;
}

async function withScope(run: (scope: Scope) => Promise<void>): Promise<void> {
  await withHermeticEnvironment("optional-", async ({ root }) => {
    const cwd = await mkdtemp(path.join(root, "project-"));
    const locations = locationsFor("project", cwd);
    const marketplaceRoot = path.join(cwd, "mp");
    const records: Record<string, PluginInstallRecord> = {};
    await run({
      cwd,
      record: async (plugins, declined) => {
        for (const [name, { optional, off }] of Object.entries(plugins)) {
          const pluginRoot = path.join(marketplaceRoot, "plugins", name);
          await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
          await writeFile(
            path.join(pluginRoot, ".claude-plugin", "plugin.json"),
            JSON.stringify({ name, version: "1.0.0", optionalDependencies: optional }),
          );
          records[name] = pluginRecord(pluginRoot, off !== true);
        }

        await seedState(locations.extensionRoot, {
          schemaVersion: STATE_SCHEMA_VERSION,
          ...(declined !== undefined && { declinedOptionalDependencies: declined }),
          marketplaces: { mp: marketplaceRecord("mp", "project", marketplaceRoot, records) },
        });
      },
      configure: async (text) => {
        await mkdir(locations.scopeRoot, { recursive: true });
        await writeFile(locations.baseConfigJsonPath, text);
      },
    });
  });
}

function member(name: string, extra: Partial<CascadeMemberOutcome> = {}): CascadeMemberOutcome {
  return {
    key: `${name}@mp`,
    name,
    marketplace: "mp",
    requiredBy: undefined,
    version: "1.0.0",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    pluginRoot: `/clones/${name}`,
    hasStagedHooks: false,
    userConfig: undefined,
    fellBackToCurrentCopy: false,
    reEnabledFromRecord: false,
    ...extra,
  };
}

type Answer = (
  options: InstallMissingDependencyOptions,
) => InstallMissingDependencyOutcome | Promise<InstallMissingDependencyOutcome>;

/** Runs the step for `parents`, with `answer` in place of the install. */
async function runStep(
  cwd: string,
  parents: readonly string[],
  answer: Answer,
  extra: Partial<Omit<OptionalDependencyArgs, "shared">> & {
    readonly transportContext?: OptionalDependencyArgs["shared"]["transportContext"];
  } = {},
): Promise<{
  readonly calls: readonly InstallMissingDependencyOptions[];
  readonly result: OptionalDependencyRows;
}> {
  const calls: InstallMissingDependencyOptions[] = [];
  const { ctx, run } = makeCtx();
  const { transportContext, ...args } = extra;
  const result = await installOptionalDependencies({
    parents,
    install: async (options) => {
      calls.push(options);
      return await answer(options);
    },
    shared: {
      ctx,
      run,
      scope: "project",
      cwd,
      ...(transportContext !== undefined && { transportContext }),
    },
    ...args,
  });
  return { calls, result };
}

const installs: Answer = ({ plugin }) => ({ status: "installed", members: [member(plugin)] });

function installedRow(name: string) {
  return {
    status: "installed",
    name: `${name}@mp`,
    version: "1.0.0",
    dependencies: [],
    severity: "info",
    needsReload: true,
  };
}

const NOTHING: OptionalDependencyRows = {
  rows: [],
  declined: [],
  declinedKeys: [],
  postCommitWarnings: [],
  mcpConfigNotices: [],
  stagingDiagnostics: [],
};

function chain(row: { readonly cause?: Error } | undefined): readonly string[] {
  const messages: string[] = [];
  for (let error = row?.cause; error instanceof Error; error = error.cause as Error | undefined) {
    messages.push(error.message);
  }

  return messages;
}

describe("D-CPL5-07: what the step installs", () => {
  test("installs each plugin that a parent lists once, for every plugin that lists it", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({
        app: { optional: ["helper", { name: "ranged", version: "^1.0.0" }] },
        kit: { optional: [{ name: "helper", version: ">=1.0.0" }] },
      });

      // act
      const { calls, result } = await runStep(cwd, ["app@mp", "kit@mp"], installs);

      // assert
      assert.deepStrictEqual(
        calls.map(({ ctx: _ctx, run: _run, declinedDependency, ...options }) => ({
          ...options,
          declined: declinedDependency?.("lib@mp"),
        })),
        [
          {
            scope: "project",
            cwd,
            plugin: "helper",
            marketplace: "mp",
            ranges: [">=1.0.0"],
            requiredBy: "app@mp",
            declarers: ["app@mp", "kit@mp"],
            requirers: ["kit@mp"],
            optional: true,
            declined: false,
          },
          {
            scope: "project",
            cwd,
            plugin: "ranged",
            marketplace: "mp",
            ranges: ["^1.0.0"],
            requiredBy: "app@mp",
            declarers: ["app@mp"],
            requirers: ["app@mp"],
            optional: true,
            declined: false,
          },
        ],
      );
      assert.deepStrictEqual(result, {
        ...NOTHING,
        rows: [installedRow("helper"), installedRow("ranged")],
      });
    });
  });

  test("goes on with the plugins that an installed one lists, and ends a circle", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });
      const answer: Answer = async ({ plugin }) => {
        await record({ [plugin]: { optional: ["extra", "app", "helper"] }, dep: {} });
        return { status: "installed", members: [member("dep"), member(plugin)] };
      };

      // act
      const { calls, result } = await runStep(cwd, ["app@mp"], answer);

      // assert
      assert.deepStrictEqual(
        calls.map(({ plugin, requiredBy }) => [plugin, requiredBy]),
        [
          ["helper", "app@mp"],
          ["extra", "helper@mp"],
        ],
      );
      assert.deepStrictEqual(
        result.rows.map((row) => row.name),
        ["dep@mp", "helper@mp", "dep@mp", "extra@mp"],
      );
    });
  });

  test("shows the row of a plugin that landed off, its warnings, and its notices", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });
      const disabledRow = {
        status: "disabled" as const,
        name: "helper@mp",
        reasons: ["installs disabled" as const],
        severity: "info" as const,
        needsReload: false,
      };
      const warnings = [{ kind: "discovery", message: "of helper" }] as const;
      const discoveryWarnings = [{ kind: "discovery", message: "of dep" }] as const;
      const notice = { kind: "comments-dropped", scope: "project", file: "mcp.json" } as const;
      const answer: Answer = () => ({
        status: "installed",
        members: [member("dep", { discoveryWarnings }), member("plain"), member("helper")],
        disabledRow,
        stagingWarnings: warnings,
        postCommitWarnings: ["of helper", "of dep"],
        mcpConfigNotices: [notice],
      });

      // act
      const { result } = await runStep(cwd, ["app@mp"], answer);

      // assert
      assert.deepStrictEqual(result, {
        rows: [installedRow("dep"), installedRow("plain"), disabledRow],
        declined: [],
        declinedKeys: [],
        postCommitWarnings: ["of helper", "of dep"],
        mcpConfigNotices: [notice],
        stagingDiagnostics: [
          {
            key: "dep@mp",
            plugin: "dep",
            scope: "project",
            verb: "installed",
            warnings: discoveryWarnings,
          },
          { key: "helper@mp", plugin: "helper", scope: "project", verb: "installed", warnings },
        ],
      });
    });
  });

  test("puts the clone note of each dependency on its row", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["helper", "gone"] } });
      const note = { note: "via-ssh", url: "git@github.com:org/repo.git" } as const;
      const notes = createGitHubCloneNotes();
      notes.record("helper@mp", note);
      notes.record("gone@mp", note);
      const answer: Answer = (options) =>
        options.plugin === "gone"
          ? { status: "failed", error: new Error("no"), cause: "no", reasons: ["not in manifest"] }
          : installs(options);

      // act
      const { result } = await runStep(cwd, ["app@mp"], answer, {
        transportContext: { ...defaultPluginTransportContext(), notes },
      });

      // assert
      assert.deepStrictEqual(
        result.rows.map((row) => [row.name, "clone" in row ? row.clone : undefined]),
        [
          ["helper@mp", note],
          ["gone@mp", note],
        ],
      );
    });
  });
});

describe("D-CPL5-07: what the step leaves alone", () => {
  test("installs no plugin that is recorded, one that is off included", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["helper", "asleep"] }, helper: {}, asleep: { off: true } });

      // act
      const { calls, result } = await runStep(cwd, ["app@mp"], installs);

      // assert
      assert.deepStrictEqual(calls, []);
      assert.deepStrictEqual(result, NOTHING);
    });
  });

  test("says nothing when another process installed it first", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });

      // act
      const { result } = await runStep(cwd, ["app@mp"], () => ({ status: "skipped" }));

      // assert
      assert.deepStrictEqual(result, NOTHING);
    });
  });

  test("hands back the plugins that the config or the caller turns off", async () => {
    await withScope(async ({ cwd, record, configure }) => {
      // arrange
      await record({
        app: { optional: ["config-off", "settings-off", "own"] },
        kit: { optional: ["config-off"] },
      });
      await configure(
        JSON.stringify({
          marketplaces: { mp: { source: "./mp" } },
          plugins: { "config-off@mp": { enabled: false } },
        }),
      );
      const standing = (key: string) =>
        ({ "settings-off@mp": "off", "own@mp": "own" })[key] as "own" | "off" | undefined;

      // act
      const { calls, result } = await runStep(cwd, ["app@mp", "kit@mp"], installs, { standing });

      // assert
      assert.deepStrictEqual(calls, []);
      assert.deepStrictEqual(result, {
        ...NOTHING,
        declinedKeys: ["config-off@mp", "settings-off@mp"],
        declined: [
          { key: "config-off@mp", declarer: "app@mp" },
          { key: "config-off@mp", declarer: "kit@mp" },
          { key: "settings-off@mp", declarer: "app@mp" },
        ],
      });
    });
  });

  test("reset reports the optional dependency the user removed and installs the others", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["lib", "helper"] } }, ["lib@mp"]);

      // act
      const { calls, result } = await runStep(cwd, ["app@mp"], installs, {
        declaredOffFollows: true,
      });

      // assert
      assert.deepStrictEqual(
        calls.map(({ plugin }) => plugin),
        ["helper"],
      );
      assert.deepStrictEqual(result.declined, [{ key: "lib@mp", declarer: "app@mp" }]);
    });
  });

  test("passes config and imported refusals to each optional graph", async () => {
    await withScope(async ({ cwd, record, configure }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });
      await configure(
        JSON.stringify({
          marketplaces: { mp: { source: "./mp" } },
          plugins: { "lib@mp": { enabled: false }, "other@mp": { enabled: true } },
        }),
      );

      // act
      const { calls } = await runStep(cwd, ["app@mp"], installs, {
        standing: (key) => (key === "off@mp" ? "off" : undefined),
      });

      // assert
      const declined = calls[0]?.declinedDependency;
      assert.ok(declined);
      assert.deepStrictEqual(
        ["lib@mp", "off@mp", "other@mp"].map((key) => declined(key)),
        [true, true, false],
      );
    });
  });

  test("keeps the config refusal when a marketplace is declared by source under an alias", async () => {
    await withScope(async ({ cwd, record, configure }) => {
      // arrange
      await record({ app: { optional: ["helper", { name: "other", marketplace: "elsewhere" }] } });
      await configure(
        JSON.stringify({
          marketplaces: {
            alias: { source: path.join(cwd, "mp") },
            elsewhere: { source: "./other" },
          },
          plugins: { "helper@alias": { enabled: false }, "other@elsewhere": { enabled: false } },
        }),
      );

      // act
      const { result, calls } = await runStep(cwd, ["app@mp"], installs);

      // assert
      assert.deepStrictEqual(calls, []);
      assert.deepStrictEqual(result.declined, [
        { key: "helper@mp", declarer: "app@mp" },
        { key: "other@elsewhere", declarer: "app@mp" },
      ]);
    });
  });

  test("puts the sentence on the row of an installed dependency that lists it", async () => {
    await withScope(async ({ cwd, record, configure }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });
      await configure(
        JSON.stringify({
          marketplaces: { mp: { source: "./mp" } },
          plugins: { "extra@mp": { enabled: false } },
        }),
      );
      const answer: Answer = async (options) => {
        await record({ helper: { optional: ["extra"] } });
        return await installs(options);
      };

      // act
      const { result } = await runStep(cwd, ["app@mp"], answer);

      // assert
      assert.deepStrictEqual(result.declined, []);
      assert.deepStrictEqual(result.declinedKeys, ["extra@mp"]);
      assert.deepStrictEqual(chain(result.rows[0]), [
        "left out: extra@mp, uninstalled or turned off earlier; install it by name to get it back",
      ]);
    });
  });

  test("D-NBC-04: says nothing about a plugin that reset installs turned off itself", async () => {
    await withScope(async ({ cwd, record, configure }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });
      await configure(
        JSON.stringify({
          marketplaces: { mp: { source: "./mp" } },
          plugins: { "helper@mp": { enabled: false } },
        }),
      );

      // act
      const { calls, result } = await runStep(cwd, ["app@mp"], installs, {
        declaredOffFollows: true,
      });

      // assert
      assert.deepStrictEqual(calls, []);
      assert.deepStrictEqual(result, NOTHING);
    });
  });
});

describe("D-CPL5-07: what cannot be installed", () => {
  test("leaves a failed one out with its reasons, the plugins that list it, and its cause", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["gone", "helper"] }, kit: { optional: ["gone"] } });
      const notice = { kind: "comments-dropped", scope: "project", file: "mcp.json" } as const;
      const answer: Answer = (options) =>
        options.plugin === "gone"
          ? {
              status: "failed",
              error: new Error("not found"),
              cause: "not found",
              reasons: ["not in manifest"],
              mcpConfigNotices: [notice],
            }
          : installs(options);

      // act
      const { result } = await runStep(cwd, ["app@mp", "kit@mp"], answer);

      // assert
      const [installed, left] = result.rows;
      assert.deepStrictEqual(installed, installedRow("helper"));
      assert.deepStrictEqual(chain(left), ["app@mp, kit@mp list it as optional", "not found"]);
      assert.deepStrictEqual(
        { ...left, cause: undefined },
        {
          status: "skipped",
          name: "gone@mp",
          reasons: ["not in manifest"],
          cause: undefined,
          severity: "warning",
          needsReload: false,
        },
      );
      assert.deepStrictEqual(result.mcpConfigNotices, [notice]);
    });
  });

  test("REC-06: a failed one whose undo did not finish fails and lists the steps", async () => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      await record({ app: { optional: ["helper"] } });
      const answer: Answer = () => ({
        status: "failed",
        error: new Error("disk full"),
        cause: "disk full",
        rollbackPartials: [{ phase: "skills", msg: "busy", cause: new Error("busy") }],
      });

      // act
      const { result } = await runStep(cwd, ["app@mp"], answer);

      // assert
      const [row] = result.rows;
      assert.strictEqual(row?.status, "failed");
      assert.deepStrictEqual(row.reasons, ["rollback partial"]);
      assert.strictEqual(row.severity, "error");
      assert.deepStrictEqual(
        row.rollbackPartial?.map(({ phase }) => phase),
        ["skills"],
      );
      assert.deepStrictEqual(chain(row), ["app@mp lists it as optional", "disk full"]);
    });
  });

  for (const { thrown, message } of [
    { thrown: new Error("invalid base"), message: "invalid base" },
    { thrown: "a text", message: "a text" },
  ]) {
    test(`leaves one out when its install throws ${typeof thrown === "string" ? "a text" : "an error"}`, async () => {
      await withScope(async ({ cwd, record }) => {
        // arrange
        await record({ app: { optional: ["helper"] } });

        // act
        const { result } = await runStep(cwd, ["app@mp"], () => {
          throw thrown as Error;
        });

        // assert
        assert.deepStrictEqual(chain(result.rows[0]), ["app@mp lists it as optional", message]);
        assert.deepStrictEqual(
          result.rows.map(({ status, reasons }) => ({ status, reasons })),
          [{ status: "skipped", reasons: [] }],
        );
      });
    });
  }

  for (const { title, optional, config, message } of [
    {
      title: "names a commit",
      optional: [{ name: "helper", sha: "0123456789abcdef0123456789abcdef01234567" }],
      config: undefined,
      message: 'Dependency "helper@mp" names a commit, and sha pinning is not supported.',
    },
    {
      title: "stands beside a config that cannot be read",
      optional: ["helper"],
      config: "{ broken",
      message: "The config files of the scope failed schema validation.",
    },
  ]) {
    test(`leaves one out before its install when it ${title}`, async () => {
      await withScope(async ({ cwd, record, configure }) => {
        // arrange
        await record({ app: { optional } });
        if (config !== undefined) {
          await configure(config);
        }

        // act
        const { calls, result } = await runStep(cwd, ["app@mp"], installs);

        // assert
        assert.deepStrictEqual(calls, []);
        assert.deepStrictEqual(chain(result.rows[0]), ["app@mp lists it as optional", message]);
        assert.deepStrictEqual(result.rows[0]?.reasons, ["invalid manifest"]);
      });
    });
  }
});

describe("D-CPL5-07: the step never fails the install", () => {
  test("passes over a parent that it cannot read and goes on with the next", async (t) => {
    await withScope(async ({ cwd, record }) => {
      // arrange
      const logged = captureDebugLog(t);
      await record({ app: { optional: ["helper"] }, broken: {} });
      await writeFile(
        path.join(cwd, "mp", "plugins", "broken", ".claude-plugin", "plugin.json"),
        "{ broken",
      );

      // act
      const { result } = await runStep(cwd, ["app@other", "broken@mp", "app@mp"], installs);

      // assert
      assert.deepStrictEqual(result.rows, [installedRow("helper")]);
      assert.strictEqual(
        result.warning,
        "Optional dependencies could not be checked. Install any missing plugins you need by name.",
      );
      assert.strictEqual(logged.filter((line) => line.includes("not read")).length, 1);
    });
  });

  test("answers what it has when the records cannot be read", async (t) => {
    await withScope(async ({ cwd }) => {
      // arrange
      const logged = captureDebugLog(t);
      const { extensionRoot } = locationsFor("project", cwd);
      await mkdir(extensionRoot, { recursive: true });
      await writeFile(path.join(extensionRoot, "state.json"), "{ broken");

      // act
      const { result } = await runStep(cwd, ["app@mp"], installs);

      // assert
      assert.deepStrictEqual(result, {
        ...NOTHING,
        warning:
          "Optional dependencies could not be checked. Install any missing plugins you need by name.",
      });
      assert.strictEqual(logged.filter((line) => line.includes("not installed")).length, 1);
    });
  });
});

test("an installed copy without a manifest gives no optional-read warning", async () => {
  await withScope(async ({ cwd, record }) => {
    // arrange
    await record({ app: {} });
    await rm(path.join(cwd, "mp", "plugins", "app", ".claude-plugin", "plugin.json"));

    // act
    const { result } = await runStep(cwd, ["app@mp"], installs);

    // assert
    assert.deepStrictEqual(result, NOTHING);
  });
});
