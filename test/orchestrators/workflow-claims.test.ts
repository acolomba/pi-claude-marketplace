// Owner for orchestrators/workflow-claims.ts.
//
// D-SI-02, WISO-01 to WISO-05: the relation of the two workflow folders and the
// claims of the other scope are strict mocks, so a case also proves whether the
// module asked for them. The cases of the default reader use a hermetic scope.

import assert from "node:assert/strict";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { describe, test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  assertSoleWorkflowClaimant,
  assertWorkflowFolderFree,
  leftoverWorkflowsOf,
  otherScopePlacingPlugins,
  otherScopeWorkflowClaims,
  planWorkflowRemoval,
  planWorkflowUndo,
  requireWorkflowKeep,
  workflowHolderOf,
  workflowKeepFor,
} from "../../extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { WorkflowTargetOccupiedError } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  WorkflowClaimsUnreadableError,
  WorkflowFolderSharedError,
} from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { withExistingScopeLock } from "../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { WorkflowClaims } from "../../extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { DirectoryRelation } from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";
import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

type Relate = (cwd: string) => Promise<DirectoryRelation>;
type ReadClaims = (cwd: string, scope: Scope) => Promise<WorkflowClaims>;

type LoadState = (extensionRoot: string) => Promise<ExtensionState>;

/** A state with one marketplace, whose plugins have these workflows. */
function stateWith(
  plugins: Readonly<Record<string, Pick<PluginInstallRecord, "enabled"> & { workflows: string[] }>>,
): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      fixtures: {
        name: "fixtures",
        scope: "user",
        source: { kind: "path", raw: "./fixtures" },
        addedFromCwd: "/work/project",
        manifestPath: "/fixtures/.claude-plugin/marketplace.json",
        marketplaceRoot: "/fixtures",
        lastSuccessfulManifest: "",
        plugins: Object.fromEntries(
          Object.entries(plugins).map(([name, { enabled, workflows }]) => [
            name,
            {
              version: "1.0.0",
              resolvedSource: `/fixtures/plugins/${name}`,
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
              hookEntries: [],
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: [],
                prompts: [],
                agents: [],
                mcpServers: [],
                hooks: [],
                workflows,
              },
              enabled,
              provenance: "explicit",
              installedAt: "2026-06-17T00:00:00.000Z",
              updatedAt: "2026-06-17T00:00:00.000Z",
            },
          ]),
        ),
      },
    },
  };
}

const PLACEMENT = {
  cwd: "/work/project",
  scope: "project",
  plugin: "demo@fixtures",
  state: "new",
  workflows: ["demo:hello"],
} as const;

describe("assertWorkflowFolderFree", () => {
  for (const scope of ["user", "project"] as const) {
    test(`WISO-01: allows a ${scope} plugin with no workflows and asks nothing`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

      // act & assert
      await assert.doesNotReject(() =>
        assertWorkflowFolderFree({ ...PLACEMENT, scope, workflows: [] }, relate, readClaims),
      );
      verify(relate);
      verify(readClaims);
    });

    test(`WISO-06: allows a ${scope} workflow when the folders are distinct and does not read the other scope`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve({ kind: "distinct" });

      // act & assert
      await assert.doesNotReject(() =>
        assertWorkflowFolderFree({ ...PLACEMENT, scope }, relate, readClaims),
      );
      verify(relate);
      verify(readClaims);
    });
  }

  for (const relation of [
    { kind: "shared" },
    { kind: "uncertain", reason: "project workflow folder: ELOOP" },
  ] satisfies DirectoryRelation[]) {
    for (const { plugin, state, advice } of [
      {
        plugin: "a new plugin",
        state: "new",
        advice: "Install it with --scope user, or start Pi from the project's own folder.",
      },
      {
        plugin: "an installed plugin",
        state: "installed",
        advice: "Uninstall it at project scope, then install it at user scope.",
      },
    ] as const) {
      test(`WISO-01: refuses a project workflow of ${plugin} when the relation of the folders is ${relation.kind}`, async () => {
        // arrange
        const relate = mock<Relate>({ exactParams: true, name: "relate" });
        const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
        when(() => relate("/work/project")).thenResolve(relation);

        // act
        const placement = assertWorkflowFolderFree({ ...PLACEMENT, state }, relate, readClaims);

        // assert
        await assert.rejects(placement, (error: unknown) => {
          assert.ok(error instanceof WorkflowFolderSharedError);
          assert.strictEqual(error.plugin, "demo@fixtures");
          assert.strictEqual(error.relation, relation.kind);
          assert.ok(error.message.endsWith(advice));
          return true;
        });
        verify(relate);
        verify(readClaims);
      });
    }

    test(`WISO-02: refuses a user workflow when the relation of the folders is ${relation.kind} and the claims of the project are unreadable`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve(relation);
      when(() => readClaims("/work/project", "user")).thenResolve({ kind: "unreadable" });

      // act
      const placement = assertWorkflowFolderFree(
        { ...PLACEMENT, scope: "user" },
        relate,
        readClaims,
      );

      // assert
      await assert.rejects(placement, (error: unknown) => {
        assert.ok(error instanceof WorkflowClaimsUnreadableError);
        assert.strictEqual(error.claimant, "project");
        return true;
      });
      verify(relate);
      verify(readClaims);
    });

    test(`WISO-02: allows a user workflow when the relation of the folders is ${relation.kind} and the claims of the project can be read`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve(relation);
      when(() => readClaims("/work/project", "user")).thenResolve({
        kind: "read",
        names: new Set(["tools:scan"]),
      });

      // act & assert
      await assert.doesNotReject(() =>
        assertWorkflowFolderFree({ ...PLACEMENT, scope: "user" }, relate, readClaims),
      );
      verify(relate);
      verify(readClaims);
    });
  }

  test("WISO-02: reads the folders and the records of the project by default", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "workflow-folder-default-");
    delete process.env.PI_CODING_AGENT_DIR;
    const { extensionRoot, stateJsonPath } = locationsFor("project", home);
    await mkdir(extensionRoot, { recursive: true });
    await writeFile(stateJsonPath, "{");

    // act
    const placement = assertWorkflowFolderFree({ ...PLACEMENT, cwd: home, scope: "user" });

    // assert
    await assert.rejects(placement, (error: unknown) => {
      assert.ok(error instanceof WorkflowClaimsUnreadableError);
      assert.strictEqual(error.claimant, "project");
      return true;
    });
  });
});

const REPLACEMENT = {
  cwd: "/work/project",
  scope: "user",
  workflows: ["demo:hello", "demo:bye"],
} as const;

describe("assertSoleWorkflowClaimant", () => {
  test("WISO-04: allows a record with no workflows and asks nothing", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

    // act & assert
    await assert.doesNotReject(() =>
      assertSoleWorkflowClaimant({ ...REPLACEMENT, workflows: [] }, relate, readClaims),
    );
    verify(relate);
    verify(readClaims);
  });

  test("WISO-06: allows every workflow when the folders are distinct and does not read the other scope", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "distinct" });

    // act & assert
    await assert.doesNotReject(() => assertSoleWorkflowClaimant(REPLACEMENT, relate, readClaims));
    verify(relate);
    verify(readClaims);
  });

  test("WISO-04: allows workflows the other scope does not claim", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "shared" });
    when(() => readClaims("/work/project", "user")).thenResolve({
      kind: "read",
      names: new Set(["tools:scan"]),
    });

    // act & assert
    await assert.doesNotReject(() => assertSoleWorkflowClaimant(REPLACEMENT, relate, readClaims));
    verify(relate);
    verify(readClaims);
  });

  for (const { scope, other, relation } of [
    { scope: "user", other: "project", relation: { kind: "shared" } },
    {
      scope: "user",
      other: "project",
      relation: { kind: "uncertain", reason: "project workflow folder: ELOOP" },
    },
    { scope: "project", other: "user", relation: { kind: "shared" } },
  ] satisfies { scope: Scope; other: Scope; relation: DirectoryRelation }[]) {
    test(`WISO-04: for the ${scope} scope, refuses the first name in sorted order that the ${other} scope claims too when the relation of the folders is ${relation.kind}`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve(relation);
      when(() => readClaims("/work/project", scope)).thenResolve({
        kind: "read",
        names: new Set(["demo:hello", "demo:bye"]),
      });

      // act
      const replacement = assertSoleWorkflowClaimant(
        { ...REPLACEMENT, scope, workflows: ["demo:hello", "demo:bye", "demo:again"] },
        relate,
        readClaims,
      );

      // assert
      await assert.rejects(replacement, (error: unknown) => {
        assert.ok(error instanceof WorkflowTargetOccupiedError);
        assert.strictEqual(error.workflow, "demo:bye");
        assert.strictEqual(error.holder, other);
        return true;
      });
      verify(relate);
      verify(readClaims);
    });
  }

  test("WISO-04: refuses when the claims of the other scope are unreadable, and names that scope", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "shared" });
    when(() => readClaims("/work/project", "user")).thenResolve({ kind: "unreadable" });

    // act
    const replacement = assertSoleWorkflowClaimant(REPLACEMENT, relate, readClaims);

    // assert
    await assert.rejects(replacement, (error: unknown) => {
      assert.ok(error instanceof WorkflowClaimsUnreadableError);
      assert.strictEqual(error.claimant, "project");
      return true;
    });
    verify(relate);
    verify(readClaims);
  });

  test("WISO-04: reads the folders and the records of the other scope by default", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "workflow-sole-default-");
    delete process.env.PI_CODING_AGENT_DIR;
    await saveState(
      locationsFor("project", home).extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:hello"] } }),
    );

    // act
    const replacement = assertSoleWorkflowClaimant({ ...REPLACEMENT, cwd: home });

    // assert
    await assert.rejects(replacement, (error: unknown) => {
      assert.ok(error instanceof WorkflowTargetOccupiedError);
      assert.strictEqual(error.workflow, "demo:hello");
      assert.strictEqual(error.holder, "project");
      return true;
    });
  });
});

describe("the project in the home folder, seen from another project with the variable unset", () => {
  /** A home folder whose project records `state`, and the working folder of another project. */
  async function homeProjectWith(
    t: TestContext,
    state: ExtensionState,
  ): Promise<{ readonly home: string; readonly cwd: string }> {
    const { home, cwd } = await createHermeticEnvironment(t, "workflow-home-project-");
    delete process.env.PI_CODING_AGENT_DIR;
    await saveState(locationsFor("project", home).extensionRoot, state);
    return { home, cwd };
  }

  const CLAIMED = stateWith({
    demo: { enabled: true, workflows: ["demo:hello"] },
    paused: { enabled: false, workflows: ["demo:bye"] },
  });

  test("WISO-04: refuses a user replacement of a workflow that project claims", async (t) => {
    // arrange
    const { cwd } = await homeProjectWith(t, CLAIMED);

    // act
    const replacement = assertSoleWorkflowClaimant({ ...REPLACEMENT, cwd });

    // assert
    await assert.rejects(replacement, (error: unknown) => {
      assert.ok(error instanceof WorkflowTargetOccupiedError);
      assert.strictEqual(error.workflow, "demo:hello");
      assert.strictEqual(error.holder, "home project");
      return true;
    });
  });

  test("WISO-02: names that project as the holder of its workflow", async (t) => {
    // arrange
    const { cwd } = await homeProjectWith(t, CLAIMED);

    // act
    const holder = await workflowHolderOf("demo:hello", {
      cwd,
      scope: "user",
      state: stateWith({}),
    });

    // assert
    assert.strictEqual(holder, "home project");
  });

  test("WISO-03: a user removal keeps only the workflows that project claims", async (t) => {
    // arrange
    const { cwd } = await homeProjectWith(t, CLAIMED);

    // act
    const kept = await workflowKeepFor(cwd, "user", ["demo:hello", "demo:bye"]);

    // assert
    assert.deepStrictEqual(kept, new Set(["demo:hello"]));
  });

  test("WISO-02: refuses a user placement while the records of that project cannot be read", async (t) => {
    // arrange
    const { home, cwd } = await homeProjectWith(t, CLAIMED);
    await writeFile(locationsFor("project", home).stateJsonPath, "{");

    // act
    const placement = assertWorkflowFolderFree({ ...PLACEMENT, cwd, scope: "user" });

    // assert
    await assert.rejects(placement, (error: unknown) => {
      assert.ok(error instanceof WorkflowClaimsUnreadableError);
      assert.strictEqual(error.claimant, "home project");
      return true;
    });
  });

  test("WISO-06: does not ask that project for a placement of this project", async (t) => {
    // arrange
    const { cwd } = await homeProjectWith(t, CLAIMED);

    // act
    const holder = await workflowHolderOf("demo:hello", {
      cwd,
      scope: "project",
      state: stateWith({}),
    });

    // assert
    assert.strictEqual(holder, "unknown");
  });

  test("WISO-03: reads the claims of this project too when its workflow folder is the user's", async (t) => {
    // arrange
    const { home, cwd } = await homeProjectWith(t, CLAIMED);
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate(cwd)).thenResolve({ kind: "shared" });
    when(() => readClaims(cwd, "user")).thenResolve({ kind: "read", names: new Set(["a:one"]) });
    when(() => readClaims(home, "user")).thenResolve({ kind: "read", names: new Set(["b:two"]) });

    // act
    const kept = await workflowKeepFor(
      cwd,
      "user",
      ["a:one", "b:two", "c:three"],
      relate,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(kept, new Set(["a:one", "b:two"]));
    verify(relate);
    verify(readClaims);
  });
});

describe("otherScopeWorkflowClaims", () => {
  for (const { scope, other } of [
    { scope: "user", other: "project" },
    { scope: "project", other: "user" },
  ] as const) {
    test(`WISO-02: for the ${scope} scope, answers the names of the enabled records of the ${other} scope`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "workflow-claims-read-");
      await saveState(
        locationsFor(scope, cwd).extensionRoot,
        stateWith({ own: { enabled: true, workflows: ["own:hello"] } }),
      );
      await saveState(
        locationsFor(other, cwd).extensionRoot,
        stateWith({
          demo: { enabled: true, workflows: ["demo:hello", "demo:bye"] },
          tools: { enabled: true, workflows: ["tools:scan"] },
          paused: { enabled: false, workflows: ["paused:wait"] },
        }),
      );

      // act
      const claims = await otherScopeWorkflowClaims(cwd, scope);

      // assert
      assert.deepStrictEqual(claims, {
        kind: "read",
        names: new Set(["demo:hello", "demo:bye", "tools:scan"]),
      });
    });
  }

  test("WISO-02: answers no names for a scope with no installation record, and creates nothing", async (t) => {
    // arrange
    const { cwd, root } = await createHermeticEnvironment(t, "workflow-claims-missing-");
    const expectedEntries = await readdir(root, { recursive: true });

    // act
    const claims = await otherScopeWorkflowClaims(cwd, "user");

    // assert
    assert.deepStrictEqual(claims, { kind: "read", names: new Set() });
    assert.deepStrictEqual(await readdir(root, { recursive: true }), expectedEntries);
  });

  test("WISO-02: reads the claims while another operation holds the lock of that scope, and writes nothing", async (t) => {
    // arrange
    const { cwd, root } = await createHermeticEnvironment(t, "workflow-claims-locked-");
    const locations = locationsFor("project", cwd);
    await saveState(
      locations.extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:hello"] } }),
    );
    const expectedBytes = await readFile(locations.stateJsonPath);

    // act
    const { claims, before, after } = await withExistingScopeLock(locations, async () => ({
      before: await readdir(root, { recursive: true }),
      claims: await otherScopeWorkflowClaims(cwd, "user"),
      after: await readdir(root, { recursive: true }),
    }));

    // assert
    assert.deepStrictEqual(claims, { kind: "read", names: new Set(["demo:hello"]) });
    assert.deepStrictEqual(after, before);
    assert.deepStrictEqual(await readFile(locations.stateJsonPath), expectedBytes);
  });

  test("WISO-02: answers unreadable when the installation record does not load", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "workflow-claims-unreadable-");
    const load = mock<LoadState>({ exactParams: true, name: "load" });
    when(() => load(locationsFor("project", cwd).extensionRoot)).thenReject(
      new Error("state.json is not valid JSON"),
    );

    // act
    const claims = await otherScopeWorkflowClaims(cwd, "user", load);

    // assert
    assert.deepStrictEqual(claims, { kind: "unreadable" });
    verify(load);
  });
});

describe("otherScopePlacingPlugins", () => {
  for (const { scope, other } of [
    { scope: "user", other: "project" },
    { scope: "project", other: "user" },
  ] as const) {
    test(`WISO-05: for the ${scope} scope, answers the sorted ids of the enabled records of the ${other} scope that have workflows`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "placing-plugins-read-");
      await saveState(
        locationsFor(scope, cwd).extensionRoot,
        stateWith({ own: { enabled: true, workflows: ["own:hello"] } }),
      );
      await saveState(
        locationsFor(other, cwd).extensionRoot,
        stateWith({
          tools: { enabled: true, workflows: ["tools:scan"] },
          demo: { enabled: true, workflows: ["demo:hello", "demo:bye"] },
          plain: { enabled: true, workflows: [] },
          paused: { enabled: false, workflows: ["paused:wait"] },
        }),
      );

      // act
      const placing = await otherScopePlacingPlugins(cwd, scope);

      // assert
      assert.deepStrictEqual(placing, {
        kind: "read",
        plugins: ["demo@fixtures", "tools@fixtures"],
      });
    });
  }

  test("WISO-05: answers no plugins for a scope with no installation record, and creates nothing", async (t) => {
    // arrange
    const { cwd, root } = await createHermeticEnvironment(t, "placing-plugins-missing-");
    const expectedEntries = await readdir(root, { recursive: true });

    // act
    const placing = await otherScopePlacingPlugins(cwd, "user");

    // assert
    assert.deepStrictEqual(placing, { kind: "read", plugins: [] });
    assert.deepStrictEqual(await readdir(root, { recursive: true }), expectedEntries);
  });

  test("WISO-05: answers unreadable when the installation record does not load", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "placing-plugins-unreadable-");
    const load = mock<LoadState>({ exactParams: true, name: "load" });
    when(() => load(locationsFor("project", cwd).extensionRoot)).thenReject(
      new Error("state.json is not valid JSON"),
    );

    // act
    const placing = await otherScopePlacingPlugins(cwd, "user", load);

    // assert
    assert.deepStrictEqual(placing, { kind: "unreadable" });
    verify(load);
  });
});

describe("workflowHolderOf", () => {
  const EMPTY = stateWith({});

  test("WISO-02: names this scope when one of its enabled records has the workflow, and asks nothing else", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    const state = stateWith({ demo: { enabled: true, workflows: ["demo:hello"] } });

    // act
    const holder = await workflowHolderOf("demo:hello", {
      cwd: "/work/project",
      scope: "user",
      state,
      relate,
      readClaims,
    });

    // assert
    assert.strictEqual(holder, "user");
    verify(relate);
    verify(readClaims);
  });

  for (const { scope, relation, expectedHolder } of [
    { scope: "user", relation: { kind: "shared" }, expectedHolder: "project" },
    {
      scope: "user",
      relation: { kind: "uncertain", reason: "project workflow folder: ELOOP" },
      expectedHolder: "project",
    },
    { scope: "project", relation: { kind: "shared" }, expectedHolder: "user" },
  ] satisfies { scope: Scope; relation: DirectoryRelation; expectedHolder: Scope }[]) {
    test(`WISO-02: for the ${scope} scope, names the ${expectedHolder} scope that claims the workflow when the relation of the folders is ${relation.kind}`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve(relation);
      when(() => readClaims("/work/project", scope)).thenResolve({
        kind: "read",
        names: new Set(["demo:hello"]),
      });

      // act
      const holder = await workflowHolderOf("demo:hello", {
        cwd: "/work/project",
        scope,
        state: EMPTY,
        relate,
        readClaims,
      });

      // assert
      assert.strictEqual(holder, expectedHolder);
      verify(relate);
      verify(readClaims);
    });
  }

  for (const { condition, claims } of [
    {
      condition: "the other scope claims another workflow only",
      claims: { kind: "read", names: new Set(["demo:bye"]) },
    },
    { condition: "the claims of the other scope are unreadable", claims: { kind: "unreadable" } },
  ] satisfies { condition: string; claims: WorkflowClaims }[]) {
    test(`WISO-02: answers unknown when ${condition}`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve({ kind: "shared" });
      when(() => readClaims("/work/project", "user")).thenResolve(claims);

      // act
      const holder = await workflowHolderOf("demo:hello", {
        cwd: "/work/project",
        scope: "user",
        state: stateWith({ demo: { enabled: false, workflows: ["demo:hello"] } }),
        relate,
        readClaims,
      });

      // assert
      assert.strictEqual(holder, "unknown");
      verify(relate);
      verify(readClaims);
    });
  }

  test("WISO-06: answers unknown for distinct folders and does not read the other scope", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "distinct" });

    // act
    const holder = await workflowHolderOf("demo:hello", {
      cwd: "/work/project",
      scope: "user",
      state: EMPTY,
      relate,
      readClaims,
    });

    // assert
    assert.strictEqual(holder, "unknown");
    verify(relate);
    verify(readClaims);
  });

  for (const { failing, relate, readClaims } of [
    {
      failing: "the relation of the folders",
      relate: () => Promise.reject(new Error("relation failed")),
      readClaims: () => Promise.resolve({ kind: "read", names: new Set(["demo:hello"]) } as const),
    },
    {
      failing: "the claims of the other scope",
      relate: () => Promise.resolve({ kind: "shared" } as const),
      readClaims: () => Promise.reject(new Error("claims failed")),
    },
  ] satisfies { failing: string; relate: Relate; readClaims: ReadClaims }[]) {
    test(`NFR-3: answers unknown when a read of ${failing} throws`, async () => {
      // act
      const holder = await workflowHolderOf("demo:hello", {
        cwd: "/work/project",
        scope: "user",
        state: EMPTY,
        relate,
        readClaims,
      });

      // assert
      assert.strictEqual(holder, "unknown");
    });
  }

  test("WISO-02: reads the folders and the records of the other scope by default", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "workflow-holder-default-");
    delete process.env.PI_CODING_AGENT_DIR;
    await saveState(
      locationsFor("project", home).extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:hello"] } }),
    );

    // act
    const holder = await workflowHolderOf("demo:hello", {
      cwd: home,
      scope: "user",
      state: EMPTY,
    });

    // assert
    assert.strictEqual(holder, "project");
  });
});

describe("workflowKeepFor", () => {
  test("WISO-03: keeps nothing for a record with no workflows, and asks nothing", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

    // act
    const kept = await workflowKeepFor("/work/project", "user", [], relate, readClaims);

    // assert
    assert.deepStrictEqual(kept, new Set());
    verify(relate);
    verify(readClaims);
  });

  test("WISO-06: keeps nothing for distinct folders, and does not read the other scope", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "distinct" });

    // act
    const kept = await workflowKeepFor("/work/project", "user", ["demo:hello"], relate, readClaims);

    // assert
    assert.deepStrictEqual(kept, new Set());
    verify(relate);
    verify(readClaims);
  });

  for (const { scope, relation } of [
    { scope: "user", relation: { kind: "shared" } },
    {
      scope: "user",
      relation: { kind: "uncertain", reason: "project workflow folder: ELOOP" },
    },
    { scope: "project", relation: { kind: "shared" } },
  ] satisfies { scope: Scope; relation: DirectoryRelation }[]) {
    test(`WISO-03: for the ${scope} scope, keeps only the names the other scope claims when the relation of the folders is ${relation.kind}`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve(relation);
      when(() => readClaims("/work/project", scope)).thenResolve({
        kind: "read",
        names: new Set(["demo:hello", "tools:scan"]),
      });

      // act
      const kept = await workflowKeepFor(
        "/work/project",
        scope,
        ["demo:hello", "demo:bye"],
        relate,
        readClaims,
      );

      // assert
      assert.deepStrictEqual(kept, new Set(["demo:hello"]));
      verify(relate);
      verify(readClaims);
    });
  }

  for (const { condition, relate, readClaims } of [
    {
      condition: "the claims of the other scope are unreadable",
      relate: () => Promise.resolve({ kind: "shared" } as const),
      readClaims: () => Promise.resolve({ kind: "unreadable" } as const),
    },
    {
      condition: "a read of the relation of the folders throws",
      relate: () => Promise.reject(new Error("relation failed")),
      readClaims: () => Promise.resolve({ kind: "read", names: new Set<string>() } as const),
    },
    {
      condition: "a read of the claims of the other scope throws",
      relate: () => Promise.resolve({ kind: "shared" } as const),
      readClaims: () => Promise.reject(new Error("claims failed")),
    },
  ] satisfies { condition: string; relate: Relate; readClaims: ReadClaims }[]) {
    test(`WISO-03: keeps every name when ${condition}`, async () => {
      // act
      const kept = await workflowKeepFor(
        "/work/project",
        "user",
        ["demo:hello", "demo:bye"],
        relate,
        readClaims,
      );

      // assert
      assert.deepStrictEqual(kept, new Set(["demo:hello", "demo:bye"]));
    });
  }

  test("WISO-03: reads the folders and the records of the other scope by default", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "workflow-keep-default-");
    delete process.env.PI_CODING_AGENT_DIR;
    await saveState(
      locationsFor("project", home).extensionRoot,
      stateWith({
        demo: { enabled: true, workflows: ["demo:hello"] },
        paused: { enabled: false, workflows: ["demo:bye"] },
      }),
    );

    // act
    const kept = await workflowKeepFor(home, "user", ["demo:hello", "demo:bye"]);

    // assert
    assert.deepStrictEqual(kept, new Set(["demo:hello"]));
  });
});

/** The part of an installation record a removal reads. */
function workflowRecord(
  enabled: boolean,
  workflows: string[],
): Parameters<typeof planWorkflowRemoval>[2] {
  return { enabled, resources: { workflows } };
}

describe("planWorkflowRemoval", () => {
  for (const { state, enabled } of [
    { state: "an enabled", enabled: true },
    { state: "a disabled", enabled: false },
  ]) {
    test(`WISO-04: removes and keeps nothing for ${state} record with no workflows, and asks nothing`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

      // act
      const removal = await planWorkflowRemoval(
        "/work/project",
        "user",
        workflowRecord(enabled, []),
        relate,
        readClaims,
      );

      // assert
      assert.deepStrictEqual(removal, { previousWorkflowNames: [], keep: new Set() });
      verify(relate);
      verify(readClaims);
    });
  }

  test("WISO-04: keeps the names the other scope claims in a shared folder", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "shared" });
    when(() => readClaims("/work/project", "project")).thenResolve({
      kind: "read",
      names: new Set(["demo:hello", "other:name"]),
    });

    // act
    const removal = await planWorkflowRemoval(
      "/work/project",
      "project",
      workflowRecord(true, ["demo:hello", "demo:bye"]),
      relate,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(removal, {
      previousWorkflowNames: ["demo:hello", "demo:bye"],
      keep: new Set(["demo:hello"]),
    });
    verify(relate);
    verify(readClaims);
  });

  test("D-SI-02: refuses a removal while the claims of the other scope cannot be read", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "shared" });
    when(() => readClaims("/work/project", "project")).thenResolve({ kind: "unreadable" });

    // act
    const removal = planWorkflowRemoval(
      "/work/project",
      "project",
      workflowRecord(true, ["demo:hello"]),
      relate,
      readClaims,
    );

    // assert
    await assert.rejects(removal, (error: unknown) => {
      assert.ok(error instanceof WorkflowClaimsUnreadableError);
      assert.strictEqual(error.claimant, "user");
      return true;
    });
    verify(relate);
    verify(readClaims);
  });

  test("WISO-06: removes the leftover names of a disabled record and keeps nothing", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "workflow-removal-leftover-");
    await saveState(
      locationsFor("project", cwd).extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:bye"] } }),
    );

    // act
    const removal = await planWorkflowRemoval(
      cwd,
      "project",
      workflowRecord(false, ["demo:hello", "demo:bye"]),
    );

    // assert
    assert.deepStrictEqual(removal, { previousWorkflowNames: ["demo:hello"], keep: new Set() });
  });
});

describe("requireWorkflowKeep", () => {
  test("WISO-04: keeps nothing for no names, and asks nothing", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

    // act
    const kept = await requireWorkflowKeep(
      { cwd: "/work/project", scope: "user", names: [], unchanged: "scope" },
      relate,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(kept, new Set());
    verify(relate);
    verify(readClaims);
  });

  for (const unchanged of ["plugin", "scope"] as const) {
    test(`D-SI-02: refuses with the words for a ${unchanged} while the other claims cannot be read`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve({ kind: "shared" });
      when(() => readClaims("/work/project", "user")).thenResolve({ kind: "unreadable" });

      // act
      const keep = requireWorkflowKeep(
        { cwd: "/work/project", scope: "user", names: ["demo:hello"], unchanged },
        relate,
        readClaims,
      );

      // assert
      await assert.rejects(keep, (error: unknown) => {
        assert.ok(error instanceof WorkflowClaimsUnreadableError);
        assert.strictEqual(error.claimant, "project");
        assert.match(error.message, new RegExp(`, and this ${unchanged} was not changed\\. `, "u"));
        return true;
      });
      verify(relate);
      verify(readClaims);
    });
  }

  test("WISO-06: reads the folders by default, and keeps nothing while they are two", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "require-keep-default-");
    await saveState(
      locationsFor("user", cwd).extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:hello"] } }),
    );

    // act
    const kept = await requireWorkflowKeep({
      cwd,
      scope: "project",
      names: ["demo:hello"],
      unchanged: "scope",
    });

    // assert
    assert.deepStrictEqual(kept, new Set());
  });
});

describe("planWorkflowUndo", () => {
  test("WISO-06: removes nothing for a disabled record, and asks nothing", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

    // act
    const removal = await planWorkflowUndo(
      "/work/project",
      "user",
      workflowRecord(false, ["demo:hello"]),
      relate,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(removal, { previousWorkflowNames: [], keep: new Set() });
    verify(relate);
    verify(readClaims);
  });

  test("D-SI-02: keeps every file while the claims of the other scope cannot be read", async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate("/work/project")).thenResolve({ kind: "shared" });
    when(() => readClaims("/work/project", "project")).thenResolve({ kind: "unreadable" });

    // act
    const removal = await planWorkflowUndo(
      "/work/project",
      "project",
      workflowRecord(true, ["demo:hello"]),
      relate,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(removal, {
      previousWorkflowNames: ["demo:hello"],
      keep: new Set(["demo:hello"]),
    });
    verify(relate);
    verify(readClaims);
  });

  test("WISO-04: reads the folders and the records by default", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "workflow-undo-default-");
    delete process.env.PI_CODING_AGENT_DIR;
    await saveState(
      locationsFor("user", home).extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:hello"] } }),
    );

    // act
    const removal = await planWorkflowUndo(
      home,
      "project",
      workflowRecord(true, ["demo:hello", "demo:bye"]),
    );

    // assert
    assert.deepStrictEqual(removal, {
      previousWorkflowNames: ["demo:hello", "demo:bye"],
      keep: new Set(["demo:hello"]),
    });
  });
});

describe("leftoverWorkflowsOf", () => {
  test("WISO-06: answers the names that no enabled record of the same scope claims", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "workflow-leftover-own-");
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => relate(cwd)).thenResolve({ kind: "distinct" });
    when(() => readClaims(cwd, "user")).thenResolve({ kind: "read", names: new Set(["demo:bye"]) });

    // act
    const leftover = await leftoverWorkflowsOf(
      cwd,
      "project",
      ["demo:hello", "demo:bye"],
      relate,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(leftover, ["demo:hello"]);
    verify(relate);
    verify(readClaims);
  });

  test("WISO-03: leaves out a user name that the project in the home folder claims", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "workflow-leftover-home-");
    delete process.env.PI_CODING_AGENT_DIR;
    await saveState(
      locationsFor("project", home).extensionRoot,
      stateWith({ demo: { enabled: true, workflows: ["demo:bye"] } }),
    );

    // act
    const leftover = await leftoverWorkflowsOf(cwd, "user", ["demo:hello", "demo:bye"]);

    // assert
    assert.deepStrictEqual(leftover, ["demo:hello"]);
  });

  for (const relation of [
    { kind: "shared" },
    { kind: "uncertain", reason: "project workflow folder: ELOOP" },
  ] satisfies DirectoryRelation[]) {
    test(`D-SI-02: answers no name when the relation of the folders is ${relation.kind}`, async () => {
      // arrange
      const relate = mock<Relate>({ exactParams: true, name: "relate" });
      const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
      when(() => relate("/work/project")).thenResolve(relation);

      // act
      const leftover = await leftoverWorkflowsOf(
        "/work/project",
        "user",
        ["demo:hello"],
        relate,
        readClaims,
      );

      // assert
      assert.deepStrictEqual(leftover, []);
      verify(relate);
      verify(readClaims);
    });
  }

  test("D-SI-02: answers no name for a project whose folder is the default user workflow folder", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "workflow-leftover-default-dir-");
    process.env.PI_CODING_AGENT_DIR = locationsFor("user", home).scopeRoot;
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

    // act
    const leftover = await leftoverWorkflowsOf(
      home,
      "project",
      ["demo:hello"],
      undefined,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(leftover, []);
    verify(readClaims);
  });

  test("D-SI-02: answers no name while the scope's own claims cannot be read", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "workflow-leftover-own-unreadable-");
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => readClaims(cwd, "user")).thenResolve({ kind: "unreadable" });

    // act
    const leftover = await leftoverWorkflowsOf(
      cwd,
      "project",
      ["demo:hello"],
      undefined,
      readClaims,
    );

    // assert
    assert.deepStrictEqual(leftover, []);
    verify(readClaims);
  });

  test("D-SI-02: answers no user name while the claims of the project in the home folder cannot be read", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "workflow-leftover-home-unreadable-");
    delete process.env.PI_CODING_AGENT_DIR;
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
    when(() => readClaims(cwd, "project")).thenResolve({ kind: "read", names: new Set() });
    when(() => readClaims(home, "user")).thenResolve({ kind: "unreadable" });

    // act
    const leftover = await leftoverWorkflowsOf(cwd, "user", ["demo:hello"], undefined, readClaims);

    // assert
    assert.deepStrictEqual(leftover, []);
    verify(readClaims);
  });

  test("D-SI-02: answers no name when the folders cannot be compared", async () => {
    // arrange
    const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });

    // act
    const leftover = await leftoverWorkflowsOf(
      "/work/project",
      "user",
      ["demo:hello"],
      () => Promise.reject(new Error("the comparison failed")),
      readClaims,
    );

    // assert
    assert.deepStrictEqual(leftover, []);
    verify(readClaims);
  });
});
