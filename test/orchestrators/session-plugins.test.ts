import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { test } from "node:test";

import { sessionPlugins } from "../../extensions/pi-claude-marketplace/orchestrators/session-plugins.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, seedState, stateFor } from "./scope-state-seeds.ts";

test("Only enabled, contained plugins feed persistent sessions and project events require trust", async (t) => {
  const { cwd, root } = await createHermeticEnvironment(t, "plugin-events-");
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  const active = pluginRecord(cwd, true);
  await seedState(
    user.extensionRoot,
    stateFor("user", cwd, {
      active,
      disabled: pluginRecord(cwd, false),
      blocked: { ...active, dependencyDisabled: true },
      outside: pluginRecord(root, true),
    }),
  );
  await seedState(project.extensionRoot, stateFor("project", cwd, { local: active }));
  const trusted = { cwd, isProjectTrusted: () => true };
  const ids = async (mode: "rpc" | "tui" | "print" | "json", trust = true) =>
    (await sessionPlugins({ ...trusted, mode, isProjectTrusted: () => trust })).map(({ id }) => id);

  assert.deepStrictEqual(await ids("tui"), ["active@catalog", "local@catalog"]);
  assert.deepStrictEqual(await ids("rpc", false), ["active@catalog"]);
  assert.deepStrictEqual(await ids("print"), []);
  assert.deepStrictEqual(await ids("json"), []);
});

test("An unreadable state cannot authorize a session event", async (t) => {
  const { cwd } = await createHermeticEnvironment(t, "unreadable-events-");
  const user = locationsFor("user", cwd);
  await mkdir(user.extensionRoot, { recursive: true });
  await writeFile(user.stateJsonPath, "{");
  assert.deepStrictEqual(
    await sessionPlugins({ cwd, mode: "rpc", isProjectTrusted: () => false }),
    [],
  );
});
