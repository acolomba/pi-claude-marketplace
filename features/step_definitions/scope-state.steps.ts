/**
 * @fileoverview Steps about the state of a scope: the state lock a command
 * takes before it changes the scope, held by a live process or left by one
 * that died (D-BG-11), the files under the scope's root, which a refused
 * command leaves as they were, and a cache folder that is a symbolic link to
 * another folder, whose files every command leaves alone (SCACHE-06), and a
 * Pi whose agent folder is this project's `.pi` folder, so both scopes have
 * one root (D-SI-01), whether or not it trusts the project, or whose agent
 * folder reaches that folder through a symbolic link, a project `.pi` folder
 * that is a symbolic link to pi's agent folder or to a folder that does not
 * exist (ISO-02), a Pi started in the home folder, whose project scope root
 * holds its user scope root (ISO-06), a Pi started in the home folder with
 * PI_CODING_AGENT_DIR unset, whose user and project saved workflow folders
 * are one folder (D-SI-02), a Pi whose agent folder is a relative path
 * (D-SI-01), and a Pi restarted with its own agent folder (ISO-05), or in the
 * home folder with the default agent folder or with PI_CODING_AGENT_DIR unset,
 * whether or not the user trusts that folder, or in a second project folder
 * with PI_CODING_AGENT_DIR unset (D-SI-02).
 */

import assert from "node:assert/strict";
import {
  lstat,
  mkdir,
  readdir,
  readFile,
  readlink,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { parseCompanionName } from "../lib/companions.ts";
import { holdStateLock, isStateLockHeld, leaveStaleStateLock } from "../lib/state-lock-holder.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../support/world.ts";

import type { ScenarioWorld, ScopeFiles } from "../support/world.ts";

// In the home folder, the project scope root is the home's `.pi` folder, which
// holds the user scope root, Pi's agent folder there (ISO-06).
function assertHomeScopeRoots(world: ScenarioWorld): void {
  assert.strictEqual(world.scopeRoot("project"), path.join(world.tokens.home, ".pi"));
  assert.strictEqual(world.scopeRoot("user"), path.join(world.scopeRoot("project"), "agent"));
}

// In another project folder, the project scope root is that folder's own.
function assertSecondProjectScopeRoots(world: ScenarioWorld): void {
  assert.strictEqual(world.scopeRoot("user"), path.join(world.tokens.home, ".pi", "agent"));
  assert.notStrictEqual(world.scopeRoot("project"), path.join(world.tokens.home, ".pi"));
}

// Every entry under the scope's root, so a new empty directory, a new file,
// and a changed byte each change the list.
async function scopeFiles(world: ScenarioWorld, scope: string): Promise<ScopeFiles> {
  const root = world.scopeRoot(scope);
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry): Promise<readonly [string, string]> => {
      const file = path.join(entry.parentPath, entry.name);
      const relative = path.relative(root, file);
      if (entry.isDirectory()) {
        return [`${relative}/`, ""];
      }

      if (entry.isSymbolicLink()) {
        return [relative, `-> ${await readlink(file)}`];
      }

      return [relative, (await readFile(file)).toString("base64")];
    }),
  );
  return files.sort(([left], [right]) => left.localeCompare(right));
}

// Every file under `folder` with its text, sorted by name, under the header
// of a files table.
async function fileTextRows(folder: string): Promise<string[][]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const rows = await Promise.all(
    entries
      .filter((entry) => !entry.isDirectory())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .map(async (file): Promise<[string, string]> => [
        path.relative(folder, file),
        await readFile(file, "utf8"),
      ]),
  );
  rows.sort(([left], [right]) => left.localeCompare(right));
  return [["file", "text"], ...rows];
}

Given(
  "another process holds the state lock of the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const extensionRoot = path.join(this.scopeRoot(scope), "pi-claude-marketplace");
    const lockFile = path.join(extensionRoot, ".state-lock");
    const release = await holdStateLock(extensionRoot, lockFile);
    let released = false;
    const releaseOnce = async () => {
      if (released) {
        return;
      }

      await release();
      released = true;
    };

    this.onRelease(releaseOnce);
    this.heldStateLocks.set(scope, releaseOnce);
    assert.equal(await isStateLockHeld(extensionRoot, lockFile), true);
  },
);

// The command under test takes and releases the lock; the release only
// removes a lock directory that a failed scenario left behind.
Given(
  "a process that died left the state lock of the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const extensionRoot = path.join(this.scopeRoot(scope), "pi-claude-marketplace");
    const lockFile = path.join(extensionRoot, ".state-lock");
    this.onRelease(() => rm(lockFile, { recursive: true, force: true }));
    await leaveStaleStateLock(extensionRoot, lockFile);
  },
);

Given(
  "pi runs with its agent folder at this project's .pi folder",
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirectory("this project's .pi folder");
    assert.strictEqual(this.scopeRoot("user"), this.scopeRoot("project"));
  },
);

// ISO-03: Pi's trust decision changes nothing about the refusal.
Given(
  "pi runs with its agent folder at this project's .pi folder, trusting the project",
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirectory("this project's .pi folder", { trust: "trusted" });
    assert.strictEqual(this.scopeRoot("user"), this.scopeRoot("project"));
  },
);

// ISO-02: one store under two spellings; Pi gets the link unresolved.
Given(
  "pi runs with its agent folder at a symbolic link to this project's .pi folder",
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirectory("a symbolic link to this project's .pi folder");
    assert.strictEqual((await lstat(this.scopeRoot("user"))).isSymbolicLink(), true);
  },
);

// ISO-02: the project's spelling is the link; the run's Pi keeps running,
// because the scope-roots check runs again for every command.
Given(
  "this project's .pi folder is a symbolic link to pi's agent folder",
  async function (this: ScenarioWorld) {
    const link = this.scopeRoot("project");
    await symlink(this.scopeRoot("user"), link);
    assert.strictEqual(await realpath(link), await realpath(this.scopeRoot("user")));
  },
);

// ISO-02: Pi starts before this project's .pi folder exists.
Given(
  "pi runs with its agent folder at this project's .pi folder through a linked parent folder",
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirectory("this project's .pi folder through a linked parent folder");
    assert.strictEqual(
      path.dirname(this.scopeRoot("user")),
      path.join(this.tokens.home, "project-link"),
    );
    assert.strictEqual(
      await realpath(path.dirname(this.scopeRoot("user"))),
      this.tokens.projectDir,
    );
  },
);

// ISO-02: whether the two roots are one folder cannot be told, so the
// identity is uncertain.
Given(
  "this project's .pi folder is a symbolic link to a folder that does not exist",
  async function (this: ScenarioWorld) {
    const link = this.scopeRoot("project");
    await symlink(path.join(this.tokens.home, "missing-folder"), link);
    assert.strictEqual((await lstat(link)).isSymbolicLink(), true);
    await assert.rejects(stat(link), { code: "ENOENT" });
  },
);

// ISO-06: the project scope root holds the user scope root, and the two stay
// distinct.
Given(
  "pi runs in the home folder with the default agent folder",
  async function (this: ScenarioWorld) {
    await this.usePiAtHome();
    assertHomeScopeRoots(this);
  },
);

// WISO-06: at home, the user's saved workflow folder is in pi's agent folder
// and the home project's is in the home's `.pi` folder, so they are distinct.
Given(
  "pi runs in the home folder with the default agent folder and the companion {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, companion: string) {
    await this.usePiAtHome({ companions: [parseCompanionName(companion)] });
    assertHomeScopeRoots(this);
  },
);

// D-SI-02: the scope roots stay distinct, but Pi derives its workflow folder
// from HOME, so the user's saved workflow folder is the home project's.
Given(
  'pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset',
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirVariableUnset("home");
    assertHomeScopeRoots(this);
  },
);

// D-SI-02: the saved workflow folders of the two scopes are separate, until a
// link makes them one.
Given(
  'pi runs in this project with the environment variable "PI_CODING_AGENT_DIR" unset',
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirVariableUnset("project");
    assert.strictEqual(this.scopeRoot("user"), path.join(this.tokens.home, ".pi", "agent"));
    assert.strictEqual(this.scopeRoot("project"), path.join(this.tokens.projectDir, ".pi"));
  },
);

// D-SI-01: Pi takes a relative agent folder as spelled, and the two roots
// stay distinct.
Given(
  "pi runs with its agent folder at a relative path inside this project, outside its .pi folder",
  async function (this: ScenarioWorld) {
    await this.usePiWithAgentDirectory(
      "a relative path inside this project, outside its .pi folder",
    );
    assert.notStrictEqual(this.scopeRoot("user"), this.scopeRoot("project"));
  },
);

When(
  "the other process releases the state lock of the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const release = this.heldStateLocks.get(scope);
    assert.ok(release, `no step holds the state lock of the ${scope} scope`);
    await release();
    this.heldStateLocks.delete(scope);
  },
);

// ISO-05: the way out the refusal names. The restarted Pi's first session is
// kept as a new session's is.
When("the user restarts pi with its own agent folder", async function (this: ScenarioWorld) {
  const report = await this.usePiWithAgentDirectory("its own agent folder");
  assert.notStrictEqual(this.scopeRoot("user"), this.scopeRoot("project"));
  this.recordResults(report.payloads, "session");
  this.skills = report.skills;
});

// D-SI-02: with PI_CODING_AGENT_DIR set to the default agent folder, the
// restarted Pi has two separate saved workflow folders.
When(
  "the user restarts pi in the home folder with the default agent folder",
  async function (this: ScenarioWorld) {
    const report = await this.usePiAtHome();
    assertHomeScopeRoots(this);
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
  },
);

// D-SI-02: what the scenario installed while the two saved workflow folders
// were distinct stays, and they are one folder for the restarted Pi.
When(
  'the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset',
  async function (this: ScenarioWorld) {
    const report = await this.usePiWithAgentDirVariableUnset("home");
    assertHomeScopeRoots(this);
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
  },
);

// D-SI-02: as above, with `false` saved for the home folder in Pi's trust
// store, which is what Pi's "Do not trust" option saves.
When(
  'the user restarts pi in the home folder, which the user marked "do not trust", with the environment variable "PI_CODING_AGENT_DIR" unset',
  async function (this: ScenarioWorld) {
    const report = await this.usePiWithAgentDirVariableUnset("home", { trust: "refused" });
    assertHomeScopeRoots(this);
    const trustFile = path.join(this.scopeRoot("user"), "trust.json");
    assert.deepStrictEqual(JSON.parse(await readFile(trustFile, "utf8")), {
      [await realpath(this.tokens.home)]: false,
    });
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
  },
);

// D-SI-02: the user's saved workflow folder is the home project's, and the
// second project has its own.
When(
  'the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset',
  async function (this: ScenarioWorld) {
    const report = await this.usePiWithAgentDirVariableUnset("a second project folder");
    assertSecondProjectScopeRoots(this);
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
  },
);

// D-SI-02: as above, so the workflow engine offers here what it found there.
When(
  'the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset and the companion {string}',
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, companion: string) {
    const report = await this.usePiWithAgentDirVariableUnset("a second project folder", {
      companions: [parseCompanionName(companion)],
    });
    assertSecondProjectScopeRoots(this);
    this.recordResults(report.payloads, "session");
    this.skills = report.skills;
  },
);

Given(
  "the files of the {word} scope are remembered",
  async function (this: ScenarioWorld, scope: string) {
    this.rememberedScopeFiles.set(scope, await scopeFiles(this, scope));
  },
);

// A cloned repository can commit such a link (NFR-10).
Given(
  "the cache folder of the {word} scope is a symbolic link to the folder {string} beside the extension folder, which holds these files:",
  async function (this: ScenarioWorld, scope: string, folder: string, table: DataTable) {
    const target = path.join(this.scopeRoot(scope), folder);
    const link = path.join(this.scopeRoot(scope), "pi-claude-marketplace", "cache");
    this.onRelease(() => rm(target, { recursive: true, force: true }));
    this.onRelease(() => rm(link, { force: true }));
    for (const [file = "", text = ""] of table.rows()) {
      await mkdir(path.dirname(path.join(target, file)), { recursive: true });
      await writeFile(path.join(target, file), text, { flag: "wx" });
    }

    await mkdir(path.dirname(link), { recursive: true });
    await symlink(path.join("..", folder), link);
    assert.strictEqual((await lstat(link)).isSymbolicLink(), true);
    assert.deepStrictEqual(await fileTextRows(link), table.raw());
  },
);

Then(
  "the files of the {word} scope are unchanged",
  async function (this: ScenarioWorld, scope: string) {
    const remembered = this.rememberedScopeFiles.get(scope);
    assert.ok(remembered !== undefined, `the files of the ${scope} scope were not remembered`);
    assert.deepStrictEqual(await scopeFiles(this, scope), remembered);
  },
);

Then(
  "the folder {string} beside the extension folder of the {word} scope holds these files:",
  async function (this: ScenarioWorld, folder: string, scope: string, table: DataTable) {
    const target = path.join(this.scopeRoot(scope), folder);
    assert.deepStrictEqual(await fileTextRows(target), table.raw());
  },
);
