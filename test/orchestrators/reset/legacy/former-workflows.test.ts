// Owner suite for orchestrators/reset/legacy/former-workflows.ts.
//
// RST-05 / D-LOC-01: each case builds its scope under a hermetic Pi home, so
// the former saved directory lies under the case's own workflow home. The
// expected directory is composed here, from the hermetic home and the engine's
// project key, so each case also pins where the module looks.

import assert from "node:assert/strict";
import { access, lstat, mkdir, readdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import {
  formerWorkflowArtifactPath,
  removeFormerWorkflows,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts";
import { workflowProjectKey } from "../../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { SymlinkRefusedError } from "../../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";

import type { ScopedLocations } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";

interface FormerScope {
  readonly cwd: string;
  readonly formerDirectory: string;
  readonly locations: ScopedLocations;
}

/** `<workflow home>/projects/<key>/saved` for the project directory `cwd`. */
function formerDirectoryUnder(workflowHome: string, cwd: string): string {
  return path.join(workflowHome, "projects", workflowProjectKey(cwd), "saved");
}

/**
 * A project scope whose former directory lies under the hermetic agent
 * directory, since the hermetic environment sets `PI_CODING_AGENT_DIR`.
 */
async function createFormerScope(t: TestContext, label: string): Promise<FormerScope> {
  const { agentDir, cwd } = await createHermeticEnvironment(t, `reset-former-workflows-${label}-`);
  const formerDirectory = formerDirectoryUnder(path.join(agentDir, "workflows"), cwd);
  return { cwd, formerDirectory, locations: locationsFor("project", cwd) };
}

/** Writes each file into the directory, creating it first. */
async function seedFiles(
  directory: string,
  files: Readonly<Record<string, string>>,
): Promise<void> {
  await mkdir(directory, { recursive: true });
  for (const [name, bytes] of Object.entries(files)) {
    await writeFile(path.join(directory, name), bytes);
  }
}

/** The regular files of the directory and their bytes, by name. */
async function filesIn(directory: string): Promise<Record<string, string>> {
  const names = (await readdir(directory)).sort((left, right) => left.localeCompare(right));
  const entries = await Promise.all(
    names.map(async (name) => [name, await readFile(path.join(directory, name), "utf8")] as const),
  );
  return Object.fromEntries(entries);
}

async function exists(target: string): Promise<boolean> {
  return access(target).then(
    () => true,
    () => false,
  );
}

test("review resolves a project envelope without creating the former directory", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "review");

  // act
  const target = await formerWorkflowArtifactPath(locations, "demo");

  // assert
  assert.strictEqual(target, path.join(formerDirectory, "demo.json"));
  assert.strictEqual(await exists(formerDirectory), false);
});

test("RST-05: removes the named envelopes and keeps the user's own workflow", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "named");
  await seedFiles(formerDirectory, {
    "fixtures-demo-hello.json": '{"name":"fixtures-demo-hello"}\n',
    "fixtures-demo-bye.json": '{"name":"fixtures-demo-bye"}\n',
    "mine.json": '{"name":"mine"}\n',
  });

  // act
  const failure = await removeFormerWorkflows(locations, [
    "fixtures-demo-hello",
    "fixtures-demo-bye",
  ]);

  // assert
  assert.strictEqual(failure, undefined);
  assert.deepStrictEqual(await filesIn(formerDirectory), { "mine.json": '{"name":"mine"}\n' });
});

test("RST-05: with PI_CODING_AGENT_DIR unset, removes the envelope from the former directory under the home", async (t) => {
  // arrange
  const { cwd, home } = await createHermeticEnvironment(t, "reset-former-workflows-home-");
  delete process.env.PI_CODING_AGENT_DIR;
  const formerDirectory = formerDirectoryUnder(path.join(home, ".pi", "workflows"), cwd);
  await seedFiles(formerDirectory, {
    "fixtures-demo-hello.json": "{}\n",
    "mine.json": '{"name":"mine"}\n',
  });

  // act
  const failure = await removeFormerWorkflows(locationsFor("project", cwd), [
    "fixtures-demo-hello",
  ]);

  // assert
  assert.strictEqual(failure, undefined);
  assert.deepStrictEqual(await filesIn(formerDirectory), { "mine.json": '{"name":"mine"}\n' });
});

test("RST-05: skips a name with no envelope, so a second run fails nothing", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "missing");
  await seedFiles(formerDirectory, { "fixtures-demo-bye.json": "{}\n" });
  const names = ["fixtures-demo-hello", "fixtures-demo-bye"];

  // act
  const firstFailure = await removeFormerWorkflows(locations, names);
  const secondFailure = await removeFormerWorkflows(locations, names);

  // assert
  assert.deepStrictEqual(
    { firstFailure, secondFailure, files: await filesIn(formerDirectory) },
    { firstFailure: undefined, secondFailure: undefined, files: {} },
  );
});

test("RST-05: with no names, does not create a missing former directory", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "none-absent");

  // act
  const failure = await removeFormerWorkflows(locations, []);

  // assert
  assert.strictEqual(failure, undefined);
  assert.strictEqual(await exists(formerDirectory), false);
});

test("RST-05: with no names, keeps every entry of the former directory", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "none-present");
  const files = { "fixtures-demo-hello.json": "{}\n", "mine.json": '{"name":"mine"}\n' };
  await seedFiles(formerDirectory, files);

  // act
  const failure = await removeFormerWorkflows(locations, []);

  // assert
  assert.strictEqual(failure, undefined);
  assert.deepStrictEqual(await filesIn(formerDirectory), files);
});

test("RST-05: in the user scope, keeps the project's former envelope of the same name", async (t) => {
  // arrange
  const { cwd, formerDirectory } = await createFormerScope(t, "user");
  await seedFiles(formerDirectory, { "fixtures-demo-hello.json": "{}\n" });
  const userLocations = locationsFor("user", cwd);

  // act
  const failure = await removeFormerWorkflows(userLocations, ["fixtures-demo-hello"]);

  // assert
  assert.strictEqual(failure, undefined);
  assert.deepStrictEqual(await filesIn(formerDirectory), { "fixtures-demo-hello.json": "{}\n" });
});

test("NFR-10: refuses a symbolic link at a name and keeps the link and its target", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "link");
  const outsidePath = path.join(path.dirname(formerDirectory), "outside.json");
  await seedFiles(path.dirname(formerDirectory), { "outside.json": "outside bytes\n" });
  const linkPath = path.join(formerDirectory, "fixtures-demo-hello.json");
  await mkdir(formerDirectory, { recursive: true });
  await symlink(outsidePath, linkPath, "file");

  // act
  const failure = await removeFormerWorkflows(locations, ["fixtures-demo-hello"]);

  // assert
  assert.strictEqual(failure?.basename, "fixtures-demo-hello");
  assert.ok(failure.error instanceof SymlinkRefusedError);
  assert.strictEqual(failure.error.linkPath, linkPath);
  assert.strictEqual((await lstat(linkPath)).isSymbolicLink(), true);
  assert.strictEqual(await readFile(outsidePath, "utf8"), "outside bytes\n");
});

test("NFR-10: refuses an unsafe name before it reaches the filesystem", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "unsafe");
  const parentDirectory = path.dirname(formerDirectory);
  await seedFiles(formerDirectory, { "...json": "{}\n" });
  await seedFiles(parentDirectory, { "..json": "{}\n" });

  // act
  const failure = await removeFormerWorkflows(locations, [".."]);

  // assert
  assert.deepStrictEqual(failure, {
    basename: "..",
    error: new Error('formerWorkflowArtifactPath workflow name ".." must not be "." or "..".'),
  });
  assert.deepStrictEqual(await filesIn(formerDirectory), { "...json": "{}\n" });
  assert.strictEqual(await readFile(path.join(parentDirectory, "..json"), "utf8"), "{}\n");
});

test("RST-05: fails on a directory at a name and keeps the directory", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "directory");
  const directoryPath = path.join(formerDirectory, "fixtures-demo-hello.json");
  await mkdir(directoryPath, { recursive: true });

  // act
  const failure = await removeFormerWorkflows(locations, ["fixtures-demo-hello"]);

  // assert
  assert.strictEqual(failure?.basename, "fixtures-demo-hello");
  assert.ok(failure.error instanceof Error);
  assert.strictEqual((failure.error as NodeJS.ErrnoException).code, "ERR_FS_EISDIR");
  assert.strictEqual((await lstat(directoryPath)).isDirectory(), true);
});

test("D-NBC-05: stops at the first failure and leaves the later names", async (t) => {
  // arrange
  const { formerDirectory, locations } = await createFormerScope(t, "sequence");
  await mkdir(path.join(formerDirectory, "fixtures-demo-hello.json"), { recursive: true });
  await seedFiles(formerDirectory, { "fixtures-demo-bye.json": '{"name":"fixtures-demo-bye"}\n' });

  // act
  const failure = await removeFormerWorkflows(locations, [
    "fixtures-demo-hello",
    "fixtures-demo-bye",
  ]);

  // assert
  assert.strictEqual(failure?.basename, "fixtures-demo-hello");
  assert.strictEqual(
    await readFile(path.join(formerDirectory, "fixtures-demo-bye.json"), "utf8"),
    '{"name":"fixtures-demo-bye"}\n',
  );
});
