import assert from "node:assert/strict";
import { chmod, link, mkdir, readFile, readdir, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { producerApproval } from "../../extensions/pi-claude-marketplace/persistence/source-approvals.ts";
import { SymlinkRefusedError } from "../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

async function store(t: TestContext) {
  const { agentDir, cwd } = await createHermeticEnvironment(t, "plugin-grants-");
  const root = path.join(agentDir, "pi-claude-marketplace");
  const target = {
    scope: "user" as const,
    scopeRoot: agentDir,
    cwd,
    marketplace: "local",
    marketplaceIdentity: "secret catalog",
    plugin: "skill",
    command: "echo secret",
  };
  return { target, root };
}

async function approvalFile(root: string) {
  const files = await readdir(root);
  assert.strictEqual(files.length, 1);
  const [name] = files;
  assert.ok(name);
  return path.join(root, name);
}

test("writes only a private digest and replaces the last command for the target", async (t) => {
  // arrange
  const { target, root } = await store(t);
  const first = await producerApproval(target);
  assert.ok(first);

  // act
  await first.remember();
  const seen = await producerApproval(target);
  const change = await producerApproval({ ...target, command: target.command + " " });
  assert.ok(change);
  await change.remember();
  const previous = await producerApproval(target);
  const file = await approvalFile(root);

  // assert
  assert.strictEqual(first.matches, false);
  assert.strictEqual(seen?.matches, true);
  assert.strictEqual(change.matches, false);
  assert.strictEqual(previous?.matches, false);
  assert.match(await readFile(file, "utf8"), /^"[a-f0-9]{64}"\n$/u);
  assert.strictEqual((await stat(file)).mode & 0o777, 0o600);
});

for (const change of [
  { scope: "project" as const },
  { scopeRoot: "/other" },
  { marketplace: "another" },
  { marketplaceIdentity: "another" },
  { plugin: "new" },
]) {
  test("asks again for " + JSON.stringify(change), async (t) => {
    // arrange
    const { target } = await store(t);
    await (await producerApproval(target))?.remember();

    // act
    const approval = await producerApproval({ ...target, ...change });

    // assert
    assert.strictEqual(approval?.matches, false);
  });
}

test("refuses a project-controlled user store", async (t) => {
  // arrange
  const { target } = await store(t);
  const projectAgent = path.join(target.cwd, ".pi");
  await mkdir(projectAgent);
  process.env.PI_CODING_AGENT_DIR = projectAgent;

  // act
  const approval = await producerApproval(target);

  // assert
  assert.strictEqual(approval, undefined);
  assert.deepStrictEqual(await readdir(projectAgent), []);
});

test("refuses a symlink at the extension root", async (t) => {
  // arrange
  const { target, root } = await store(t);
  await symlink(target.cwd, root);

  // act & assert
  await assert.rejects(producerApproval(target), SymlinkRefusedError);
});

test("ignores malformed approvals", async (t) => {
  // arrange
  const { target, root } = await store(t);
  await (await producerApproval(target))?.remember();
  const file = await approvalFile(root);
  await writeFile(file, "bad");

  // act
  const approval = await producerApproval(target);

  // assert
  assert.strictEqual(approval?.matches, false);
});

for (const pathKind of ["agent", "extension", "file", "hard link"] as const) {
  test("does not read or replace an unsafe " + pathKind, async (t) => {
    // arrange
    const { target, root } = await store(t);
    const approval = await producerApproval(target);
    assert.ok(approval);
    await approval.remember();
    const file = await approvalFile(root);
    const redirect = {
      agent: () => chmod(target.scopeRoot, 0o777),
      extension: () => chmod(root, 0o777),
      file: () => chmod(file, 0o644),
      "hard link": () => link(file, path.join(target.cwd, "grant")),
    };
    await redirect[pathKind]();
    const before = await stat(file);

    // act
    const unsafe = await producerApproval(target);
    await approval.remember();

    // assert
    assert.strictEqual(unsafe, undefined);
    assert.strictEqual((await stat(file)).ino, before.ino);
  });
}
