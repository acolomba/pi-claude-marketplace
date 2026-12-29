// Owner for persistence/scope-roots.ts.
//
// D-SI-01, ISO-01: each case runs in its own hermetic environment, which
// points `HOME` and `PI_CODING_AGENT_DIR` at temporary folders and restores
// them after the case, so no case reads the developer's `~/.pi`. A case that
// moves the agent folder sets `PI_CODING_AGENT_DIR` after the environment
// registered its restore.

import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  recordLocations,
  scopeRootsRelation,
} from "../../extensions/pi-claude-marketplace/persistence/scope-roots.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { ScopeRootsRelation } from "../../extensions/pi-claude-marketplace/persistence/scope-roots.ts";
import type { DirectoryIdentity } from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

type Identify = (dir: string) => Promise<DirectoryIdentity>;
type Relate = (cwd: string) => Promise<ScopeRootsRelation>;

const EXISTING = { kind: "exists", real: "/work/agent", dev: 1n, ino: 2n } as const;

test("ISO-01: an agent folder that is this project's existing .pi folder is shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-shared-");
  const piFolder = path.join(environment.cwd, ".pi");
  await mkdir(piFolder);
  process.env.PI_CODING_AGENT_DIR = piFolder;

  // act
  const relation = await scopeRootsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
});

test("ISO-02: an agent folder spelled as this project's missing .pi folder is shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-missing-");
  process.env.PI_CODING_AGENT_DIR = path.join(environment.cwd, ".pi");

  // act
  const relation = await scopeRootsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
});

test("ISO-06: an agent folder outside this project's .pi folder is distinct", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-distinct-");
  await mkdir(path.join(environment.cwd, ".pi"));

  // act
  const relation = await scopeRootsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "distinct" });
});

test("ISO-06: an agent folder spelled relative to the working folder, outside this project's .pi folder, is distinct", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-relative-distinct-");
  await mkdir(path.join(environment.cwd, ".pi"));
  process.env.PI_CODING_AGENT_DIR = path.relative(process.cwd(), environment.agentDir);

  // act
  const relation = await scopeRootsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "distinct" });
});

test("ISO-01: an agent folder spelled relative to the working folder as this project's .pi folder is shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-relative-shared-");
  const piFolder = path.join(environment.cwd, ".pi");
  await mkdir(piFolder);
  process.env.PI_CODING_AGENT_DIR = path.relative(process.cwd(), piFolder);

  // act
  const relation = await scopeRootsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
});

test("ISO-06: the default agent folder inside the .pi folder of a project at home is distinct", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-home-");

  // act
  const relation = await scopeRootsRelation(environment.home);

  // assert
  assert.deepStrictEqual(relation, { kind: "distinct" });
});

test("ISO-02: two missing scope roots whose one parent two mounts reach are shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-mounts-");
  const userRoot = path.join(environment.home, "project", ".pi");
  const projectRoot = path.join(environment.cwd, ".pi");
  process.env.PI_CODING_AGENT_DIR = userRoot;
  const parent = { kind: "missing", dev: 1n, ino: 2n, tail: ".pi" } as const;
  const identify = mock<Identify>({ exactParams: true, name: "identify" });
  when(() => identify(userRoot)).thenResolve({ ...parent, canonical: userRoot });
  when(() => identify(projectRoot)).thenResolve({ ...parent, canonical: projectRoot });

  // act
  const relation = await scopeRootsRelation(environment.cwd, identify);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
  verify(identify);
});

for (const { scope, user, project } of [
  {
    scope: "user",
    user: { kind: "uncertain", reason: "ELOOP" },
    project: EXISTING,
  },
  {
    scope: "project",
    user: EXISTING,
    project: { kind: "uncertain", reason: "ELOOP" },
  },
] satisfies { scope: string; user: DirectoryIdentity; project: DirectoryIdentity }[]) {
  test(`ISO-03: an uncertain ${scope} scope root makes the relation uncertain and names that root`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, `scope-roots-uncertain-${scope}-`);
    const identify = mock<Identify>({ exactParams: true, name: "identify" });
    when(() => identify(environment.agentDir)).thenResolve(user);
    when(() => identify(path.join(environment.cwd, ".pi"))).thenResolve(project);

    // act
    const relation = await scopeRootsRelation(environment.cwd, identify);

    // assert
    assert.deepStrictEqual(relation, { kind: "uncertain", reason: `${scope} scope root: ELOOP` });
    verify(identify);
  });
}

test("ISO-03: an identity check that throws makes the relation uncertain with its message", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-throws-");
  const identify = mock<Identify>({ exactParams: true, name: "identify" });
  when(() => identify(environment.agentDir)).thenReject(new Error("identity failed"));
  when(() => identify(path.join(environment.cwd, ".pi"))).thenResolve(EXISTING);

  // act
  const relation = await scopeRootsRelation(environment.cwd, identify);

  // assert
  assert.deepStrictEqual(relation, { kind: "uncertain", reason: "identity failed" });
  verify(identify);
});

test("ISO-03: a relative agent folder with no working folder to resolve it makes the relation uncertain", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-no-cwd-");
  process.env.PI_CODING_AGENT_DIR = "agent";
  t.mock.method(process, "cwd", () => {
    throw new Error("the working folder is gone");
  });

  // act
  const relation = await scopeRootsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "uncertain", reason: "the working folder is gone" });
});

test("D-SI-01: a project record of a store that both scopes share gets the project's locations", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "scope-roots-record-");
  process.env.PI_CODING_AGENT_DIR = path.join(environment.cwd, ".pi");
  const store = locationsFor("user", environment.cwd);

  // act
  const locations = await recordLocations(store, "project");

  // assert
  assert.strictEqual(locations?.scope, "project");
  assert.strictEqual(locations.scopeRoot, path.join(environment.cwd, ".pi"));
});

for (const relation of [
  { kind: "distinct" },
  { kind: "uncertain", reason: "project scope root: ELOOP" },
] satisfies ScopeRootsRelation[]) {
  test(`D-SI-01: a project record in the user scope's store has no locations while the scope roots are ${relation.kind}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, `scope-roots-record-${relation.kind}-`);
    const store = locationsFor("user", environment.cwd);
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    when(() => relate(environment.cwd)).thenResolve(relation);

    // act
    const locations = await recordLocations(store, "project", relate);

    // assert
    assert.strictEqual(locations, undefined);
    verify(relate);
  });
}

for (const { title, scope, recordScope, isOwn } of [
  { title: "a user record of the user scope", scope: "user", recordScope: "user", isOwn: true },
  {
    title: "a project record of the project scope",
    scope: "project",
    recordScope: "project",
    isOwn: true,
  },
  {
    title: "a user record of the project scope",
    scope: "project",
    recordScope: "user",
    isOwn: false,
  },
] as const) {
  test(`D-SI-01: ${title} gets ${isOwn ? "the store's own" : "no"} locations, and no relation is asked`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "scope-roots-record-own-");
    const store = locationsFor(scope, environment.cwd);
    const relate = mock<Relate>({ exactParams: true, name: "relate" });

    // act
    const locations = await recordLocations(store, recordScope, relate);

    // assert
    assert.strictEqual(locations, isOwn ? store : undefined);
    verify(relate);
  });
}
