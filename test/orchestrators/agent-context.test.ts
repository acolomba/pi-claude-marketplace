import assert from "node:assert/strict";
import { link, mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { agentContext } from "../../extensions/pi-claude-marketplace/orchestrators/agent-context.ts";
import { createGitTestRepository } from "../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

const AGENT = "demo:review:bot";
const GENERATED = "pi-claude-marketplace-demo-review-bot";
const MEMORY = { scope: "project", path: "demo-review-bot" };

function projectNotes(cwd: string): string {
  return path.join(cwd, ".pi", "agent-memory", MEMORY.path, "MEMORY.md");
}

for (const agentName of ["Explore", "Plan"]) {
  test(`A fork to ${agentName} leaves out git status`, async (t) => {
    // arrange
    const { dir } = await createGitTestRepository(t, { boundary: "local" });

    // act
    const context = await agentContext(dir, {}, true, agentName);

    // assert
    assert.strictEqual(context, "");
  });
}

test("A regular agent gets git status even when it omits instructions, with no second copy of its notes", async (t) => {
  // arrange
  const { dir, initialOid } = await createGitTestRepository(t, { boundary: "local" });
  const file = projectNotes(dir);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, "Notes.");
  const child = path.join(dir, "child");
  await mkdir(child);
  const fields = { inheritProjectContext: false, inheritGlobalContext: false, memory: MEMORY };

  // act
  const context = await agentContext(child, fields, false, AGENT, GENERATED);

  // assert
  assert.strictEqual(
    context,
    [
      "Git status at startup:",
      "Current branch: main",
      "Main branch (you will usually use this for PRs): main",
      "Status:\n?? .pi/",
      "Recent commits:\n" + initialOid.slice(0, 7) + " initial",
    ].join("\n\n"),
  );
});

test("A fork sees the first 200 lines of the project's notes even outside a repository", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-context-");
  const file = projectNotes(cwd);
  await mkdir(path.dirname(file), { recursive: true });
  const subdir = path.join(cwd, "subdir");
  await mkdir(subdir);
  const notes = "Note.\n".repeat(199) + "Last line.";
  await writeFile(file, notes + "\nMore.");

  // act
  const context = await agentContext(subdir, { memory: MEMORY }, true, AGENT, GENERATED);

  // assert
  assert.strictEqual(context, `Agent memory (${file}):\n${notes}`);
});

test("A fork reads up to 16 KiB from its user's notes", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "agent-context-");
  const file = path.join(agentDir, "agent-memory", MEMORY.path, "MEMORY.md");
  await mkdir(path.dirname(file), { recursive: true });
  const notes = "é".repeat(8192);
  await writeFile(file, notes + "More.");

  // act
  const context = await agentContext(
    cwd,
    { memory: { ...MEMORY, scope: "user" } },
    true,
    AGENT,
    GENERATED,
  );

  // assert
  assert.strictEqual(context, `Agent memory (${file}):\n${notes}`);
});

for (const { label, memory, generatedName } of [
  { label: "absent", memory: undefined, generatedName: GENERATED },
  { label: "null", memory: null, generatedName: GENERATED },
  { label: "without a scope", memory: { path: MEMORY.path }, generatedName: GENERATED },
  { label: "without a path", memory: { scope: MEMORY.scope }, generatedName: GENERATED },
  { label: "local", memory: { ...MEMORY, scope: "local" }, generatedName: GENERATED },
  {
    label: "outside the scope",
    memory: { ...MEMORY, path: "../../private" },
    generatedName: GENERATED,
  },
  { label: "another agent's", memory: MEMORY, generatedName: "pi-claude-marketplace-demo-other" },
  { label: "for a built-in", memory: MEMORY, generatedName: undefined },
  { label: "without a plugin", memory: MEMORY, generatedName: "demo-review-bot" },
]) {
  test(`A fork skips memory that is ${label}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-context-");
    const file = projectNotes(cwd);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "Private.");
    await mkdir(path.join(cwd, "private"));
    await writeFile(path.join(cwd, "private", "MEMORY.md"), "Private.");

    // act
    const context = await agentContext(cwd, { memory }, true, AGENT, generatedName);

    // assert
    assert.strictEqual(context, "");
  });
}

for (const kind of ["missing", "directory", "symlink", "hard link"]) {
  test(`A fork ignores a memory file of this kind: ${kind}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-context-");
    const file = projectNotes(cwd);
    await mkdir(path.dirname(file), { recursive: true });
    const other = path.join(cwd, "private");
    await writeFile(other, "Private.");
    if (kind === "directory") {
      await mkdir(file);
    } else if (kind === "symlink") {
      await symlink(other, file);
    } else if (kind === "hard link") {
      await link(other, file);
    }

    // act
    const context = await agentContext(cwd, { memory: MEMORY }, true, AGENT, GENERATED);

    // assert
    assert.strictEqual(context, "");
  });
}

test("A project whose git marker cannot be read still supplies the agent's notes", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-context-");
  await writeFile(path.join(cwd, ".git"), "broken");
  const file = projectNotes(cwd);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, "Notes.");

  // act
  const context = await agentContext(cwd, { memory: MEMORY }, true, AGENT, GENERATED);

  // assert
  assert.strictEqual(context, `Agent memory (${file}):\nNotes.`);
});

test("The user's home directory supplies no project memory", async (t) => {
  // arrange
  const { home } = await createHermeticEnvironment(t, "agent-context-");
  const file = projectNotes(home);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, "Private.");

  // act
  const context = await agentContext(home, { memory: MEMORY }, true, AGENT, GENERATED);

  // assert
  assert.strictEqual(context, "");
});

test("A new repository has a branch and no recent commit messages", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-context-");
  await mkdir(path.join(cwd, ".git", "objects"), { recursive: true });
  await mkdir(path.join(cwd, ".git", "refs"));
  await writeFile(path.join(cwd, ".git", "HEAD"), "ref: refs/heads/first\n");

  // act
  const context = await agentContext(cwd, {}, true, "general-purpose");

  // assert
  assert.strictEqual(
    context,
    [
      "Git status at startup:",
      "Current branch: first",
      "Main branch (you will usually use this for PRs): main",
      "Status:\n(clean)",
    ].join("\n\n"),
  );
});
