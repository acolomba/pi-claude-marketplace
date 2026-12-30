import assert from "node:assert/strict";
import { mkdir, readdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { warnHookConflicts } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/hook-conflicts.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { withExistingScopeLock } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { HookNameClaim } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/name-holder.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

const holder: HookNameClaim = {
  scope: "user",
  key: "audit@team",
  prefix: "tools",
  installedAt: "2026-01-01",
};
const waiting: HookNameClaim = { ...holder, key: "guard@work", scope: "project" };
const warning =
  'Plugin hooks blocked by a name conflict\n\nguard@work [project] does not run its hooks. audit@team [user] runs the hooks for "tools".';

async function load(
  cwd: string,
  claims: readonly HookNameClaim[],
  scopes: readonly Scope[] = ["project", "user"],
  before = claims,
): Promise<string[]> {
  await Promise.all(
    scopes.map((scope) => mkdir(locationsFor(scope, cwd).extensionRoot, { recursive: true })),
  );
  const notices: string[] = [];
  await warnHookConflicts(
    {
      cwd,
      run: runWithNothingLoaded(),
      ctx: {
        mode: "tui",
        hasUI: true,
        ui: {
          notify(message) {
            notices.push(message);
          },
        },
      },
      hooksRouting: { hookNameClaims: () => claims },
    },
    before,
    scopes,
  );
  return notices;
}

test("a change of holder warns again but a change of claim order does not", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-conflict-");
  const next = { ...holder, key: "next@team" };

  // act
  const first = await load(cwd, [holder, waiting]);
  const reordered = await load(cwd, [waiting, holder]);
  const changed = await load(cwd, [waiting, next]);

  // assert
  assert.deepStrictEqual(first, [warning]);
  assert.deepStrictEqual(reordered, []);
  assert.deepStrictEqual(changed, [
    'Plugin hooks blocked by a name conflict\n\nguard@work [project] does not run its hooks. next@team [user] runs the hooks for "tools".',
  ]);
});

test("a resolved conflict warns again if it returns", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-resolution-");
  await load(cwd, [holder, waiting]);

  // act
  const resolved = await load(cwd, [waiting]);
  const returned = await load(cwd, [holder, waiting]);

  // assert
  assert.deepStrictEqual(resolved, []);
  assert.deepStrictEqual(returned, [warning]);
});

test("loading another project leaves the first project's warning alone", async (t) => {
  // arrange
  const { cwd, home } = await createHermeticEnvironment(t, "hook-project-");
  await load(cwd, [holder, waiting]);

  // act
  const secondProject = await load(home, [holder, waiting]);
  const userOnly = await load(cwd, [holder], ["user"]);
  const original = await load(cwd, [holder, waiting]);

  // assert
  assert.deepStrictEqual(secondProject, [warning]);
  assert.deepStrictEqual(userOnly, []);
  assert.deepStrictEqual(original, []);
});

test("autoapply's own conflict warning suffices on that load and the next", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-autoapply-");

  // act
  const applying = await load(cwd, [holder, waiting], ["project", "user"], [holder]);
  const unchanged = await load(cwd, [holder, waiting]);

  // assert
  assert.deepStrictEqual(applying, []);
  assert.deepStrictEqual(unchanged, []);
});

test("a symlink in the cache path cannot hide a conflict or send a write outside the scope", async (t) => {
  // arrange
  const { cwd, root } = await createHermeticEnvironment(t, "hook-cache-link-");
  const project = locationsFor("project", cwd);
  const elsewhere = path.join(root, "elsewhere");
  await mkdir(elsewhere);
  await mkdir(project.extensionRoot, { recursive: true });
  await symlink(elsewhere, project.cacheDir, "dir");

  // act
  const warnings = await load(cwd, [holder, waiting]);

  // assert
  assert.deepStrictEqual(warnings, [warning]);
  assert.deepStrictEqual(await readdir(elsewhere), []);
});

test("a malformed cache does not suppress a warning", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-cache-bad-");
  const project = locationsFor("project", cwd);
  await mkdir(project.cacheDir, { recursive: true });
  await writeFile(path.join(project.cacheDir, "hook-conflicts.json"), "{}");

  // act
  const warnings = await load(cwd, [holder, waiting]);

  // assert
  assert.deepStrictEqual(warnings, [warning]);
});

test("when autoapply removes a holder, the still blocked plugin learns which hooks now run", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-handover-");
  const older = { ...holder, key: "first@team", installedAt: "2025-12-01" };
  const before = [older, holder, waiting];
  await load(cwd, before);

  // act
  const handover = await load(cwd, [holder, waiting], ["project", "user"], before);

  // assert
  assert.deepStrictEqual(handover, [warning]);
});

test("simultaneous starts report a new conflict only once", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-concurrent-");

  // act
  const starts = await Promise.all([load(cwd, [holder, waiting]), load(cwd, [holder, waiting])]);

  // assert
  assert.deepStrictEqual(starts.flat(), [warning]);
});

test("a busy scope leaves its conflict due for the next load", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-busy-");
  const project = locationsFor("project", cwd);
  await mkdir(project.extensionRoot, { recursive: true });

  // act
  const busy = await withExistingScopeLock(project, () => load(cwd, [holder, waiting]));
  const available = await load(cwd, [holder, waiting]);

  // assert
  assert.deepStrictEqual(busy, []);
  assert.deepStrictEqual(available, [warning]);
});
