// Owner for persistence/workflow-dirs.ts.
//
// D-SI-02, WISO-01: each case runs in its own hermetic environment, which
// points `HOME` and `PI_CODING_AGENT_DIR` at temporary folders and restores
// them after the case, so no case reads the developer's `~/.pi`. A case that
// unsets or moves the variable does so after the environment registered its
// restore.

import assert from "node:assert/strict";
import { mkdir, symlink } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  defaultWorkflowDirRelation,
  userWorkflowFolderProject,
  workflowDirsRelation,
} from "../../extensions/pi-claude-marketplace/persistence/workflow-dirs.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { DirectoryIdentity } from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

type Identify = (dir: string) => Promise<DirectoryIdentity>;

const EXISTING = { kind: "exists", real: "/work/saved", dev: 1n, ino: 2n } as const;

test("WISO-01: at home with the variable unset, the workflow folders are shared before either exists", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-missing-");
  delete process.env.PI_CODING_AGENT_DIR;

  // act
  const relation = await workflowDirsRelation(environment.home);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
});

test("WISO-01: at home with the variable unset, the existing workflow folder is shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-exists-");
  delete process.env.PI_CODING_AGENT_DIR;
  await mkdir(path.join(environment.home, ".pi", "workflows", "saved"), { recursive: true });

  // act
  const relation = await workflowDirsRelation(environment.home);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
});

test("WISO-01: at home with the variable set to the default agent folder, the workflow folders are distinct", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-home-");
  process.env.PI_CODING_AGENT_DIR = path.join(environment.home, ".pi", "agent");

  // act
  const relation = await workflowDirsRelation(environment.home);

  // assert
  assert.deepStrictEqual(relation, { kind: "distinct" });
});

test("WISO-01: a working folder that links to home shares the workflow folder", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-linked-cwd-");
  delete process.env.PI_CODING_AGENT_DIR;
  const link = path.join(environment.root, "home-link");
  await symlink(environment.home, link);

  // act
  const relation = await workflowDirsRelation(link);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
});

for (const { linked, folder } of [
  { linked: ".pi folder", folder: ".pi" },
  { linked: ".pi/workflows folder", folder: path.join(".pi", "workflows") },
]) {
  test(`WISO-01: a project whose ${linked} links to the user's shares the workflow folder`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "workflow-dirs-linked-folder-");
    delete process.env.PI_CODING_AGENT_DIR;
    const target = path.join(environment.home, folder);
    const link = path.join(environment.cwd, folder);
    await mkdir(target, { recursive: true });
    await mkdir(path.dirname(link), { recursive: true });
    await symlink(target, link);

    // act
    const relation = await workflowDirsRelation(environment.cwd);

    // assert
    assert.deepStrictEqual(relation, { kind: "shared" });
  });
}

test("WISO-01: a dangling link at the project's .pi/workflows folder makes the relation uncertain", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-dangling-");
  delete process.env.PI_CODING_AGENT_DIR;
  await mkdir(path.join(environment.cwd, ".pi"), { recursive: true });
  await symlink(
    path.join(environment.root, "missing"),
    path.join(environment.cwd, ".pi", "workflows"),
  );

  // act
  const relation = await workflowDirsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, {
    kind: "uncertain",
    reason: "project workflow folder: dangling link",
  });
});

test("WISO-01: two existing workflow folders that no link joins are distinct", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-two-");
  delete process.env.PI_CODING_AGENT_DIR;
  await mkdir(path.join(environment.home, ".pi", "workflows", "saved"), { recursive: true });
  await mkdir(path.join(environment.cwd, ".pi", "workflows", "saved"), { recursive: true });

  // act
  const relation = await workflowDirsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "distinct" });
});

test("WISO-01: with the variable unset, the workflow folder of a project outside home is distinct", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-project-");
  delete process.env.PI_CODING_AGENT_DIR;

  // act
  const relation = await workflowDirsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "distinct" });
});

test("WISO-01: two missing workflow folders whose one parent two mounts reach are shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-mounts-");
  const userDir = path.join(environment.agentDir, "workflows", "saved");
  const projectDir = path.join(environment.cwd, ".pi", "workflows", "saved");
  const parent = { kind: "missing", dev: 1n, ino: 2n, tail: "saved" } as const;
  const identify = mock<Identify>({ exactParams: true, name: "identify" });
  when(() => identify(userDir)).thenResolve({ ...parent, canonical: userDir });
  when(() => identify(projectDir)).thenResolve({ ...parent, canonical: projectDir });

  // act
  const relation = await workflowDirsRelation(environment.cwd, identify);

  // assert
  assert.deepStrictEqual(relation, { kind: "shared" });
  verify(identify);
});

for (const { side, user, project } of [
  { side: "user", user: { kind: "uncertain", reason: "ELOOP" }, project: EXISTING },
  { side: "project", user: EXISTING, project: { kind: "uncertain", reason: "ELOOP" } },
] satisfies { side: string; user: DirectoryIdentity; project: DirectoryIdentity }[]) {
  test(`WISO-01: an uncertain ${side} workflow folder makes the relation uncertain and is named in its reason`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, `workflow-dirs-uncertain-${side}-`);
    const identify = mock<Identify>({ exactParams: true, name: "identify" });
    when(() => identify(path.join(environment.agentDir, "workflows", "saved"))).thenResolve(user);
    when(() => identify(path.join(environment.cwd, ".pi", "workflows", "saved"))).thenResolve(
      project,
    );

    // act
    const relation = await workflowDirsRelation(environment.cwd, identify);

    // assert
    assert.deepStrictEqual(relation, {
      kind: "uncertain",
      reason: `${side} workflow folder: ELOOP`,
    });
    verify(identify);
  });
}

test("WISO-01: a relative agent folder with no working folder to resolve it makes the relation uncertain", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-dirs-no-cwd-");
  process.env.PI_CODING_AGENT_DIR = "agent";
  t.mock.method(process, "cwd", () => {
    throw new Error("the working folder is gone");
  });

  // act
  const relation = await workflowDirsRelation(environment.cwd);

  // assert
  assert.deepStrictEqual(relation, { kind: "uncertain", reason: "the working folder is gone" });
});

test("WISO-03: with the variable unset, the project in the home folder owns the user's workflow folder, seen from another project", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-owner-project-");
  delete process.env.PI_CODING_AGENT_DIR;

  // act
  const owner = await userWorkflowFolderProject(environment.cwd);

  // assert
  assert.strictEqual(owner, environment.home);
});

test("WISO-03: a working folder that links to home leaves no other project that owns the user's workflow folder", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-owner-linked-cwd-");
  delete process.env.PI_CODING_AGENT_DIR;
  const link = path.join(environment.root, "home-link");
  await symlink(environment.home, link);

  // act
  const owner = await userWorkflowFolderProject(link);

  // assert
  assert.strictEqual(owner, undefined);
});

for (const { agentFolder, name } of [
  { agentFolder: "the default agent folder", name: path.join(".pi", "agent") },
  { agentFolder: "a .pi folder", name: path.join("elsewhere", ".pi") },
]) {
  test(`WISO-03: no project owns the user's workflow folder while the variable names ${agentFolder}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "workflow-owner-set-");
    process.env.PI_CODING_AGENT_DIR = path.join(environment.home, name);

    // act
    const owner = await userWorkflowFolderProject(environment.cwd);

    // assert
    assert.strictEqual(owner, undefined);
  });
}

test("WISO-03: a home .pi folder that cannot be told from the current project's still counts as another project's", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "workflow-owner-uncertain-");
  delete process.env.PI_CODING_AGENT_DIR;
  await symlink(path.join(environment.root, "missing"), path.join(environment.cwd, ".pi"));

  // act
  const owner = await userWorkflowFolderProject(environment.cwd);

  // assert
  assert.strictEqual(owner, environment.home);
});

for (const { place, folder, expected } of [
  { place: "the home folder", folder: "home", expected: "shared" },
  { place: "another folder", folder: "cwd", expected: "distinct" },
] as const) {
  test(`D-SI-02: the workflow folder of a project in ${place} is ${expected} with the default user folder while the variable is set`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "workflow-dirs-default-");

    // act
    const relation = await defaultWorkflowDirRelation(environment[folder]);

    // assert
    assert.deepStrictEqual(relation, { kind: expected });
  });
}
