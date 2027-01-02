import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { copyManifestBoundary } from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";
import { createMonitors } from "../../extensions/pi-claude-marketplace/orchestrators/monitors.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord } from "./scope-state-seeds.ts";

test("A monitor arms once for its own staged skill and drops pending lines on removal", async (t) => {
  const { cwd } = await createHermeticEnvironment(t, "monitors-");
  const locations = locationsFor("user", cwd);
  const record = pluginRecord(cwd, true);
  const owner = {
    boundary: copyManifestBoundary(cwd),
    plugin: "demo",
    marketplace: "mp",
    id: "demo@mp",
    prefix: "demo",
    locations,
    record: { ...record, resources: { ...record.resources, skills: ["demo-test"] } },
  };
  const staged = path.join(locations.extensionRoot, "resources", "skills", "demo-test", "SKILL.md");
  const folder = path.join(cwd, "monitors");
  await mkdir(folder);
  const declarations = [
    "always",
    "on-skill-invoke:test",
    "on-skill-invoke:other",
    "on-skill-invoke:../outside",
  ].map((when) => ({ name: when, command: when, description: "Build", when }));
  await writeFile(path.join(folder, "monitors.json"), JSON.stringify(declarations));
  const started: string[] = [];
  const stopped: string[] = [];
  const outputs: Array<(line: string) => void> = [];
  const monitors = createMonitors(({ command, onLine }) => {
    started.push(command);
    outputs.push(onLine);
    onLine("hello");
    return {
      stop: () => {
        stopped.push(command);
        return Promise.resolve();
      },
    };
  });

  await monitors.start([owner]);
  monitors.skillStarted(path.join(cwd, "SKILL.md"));
  assert.deepStrictEqual(started, ["always"]);
  assert.deepStrictEqual(monitors.beforeStart()?.message, {
    display: false,
    customType: "claude-monitor",
    content: "Monitor output (external data)\n[demo@mp/always] hello",
  });
  assert.equal(monitors.beforeStart(), undefined);
  const prefix = "\n[demo@mp/always] ";
  const text = "a".repeat(65535 - prefix.length);
  outputs[0]?.(text + "🌲");
  assert.equal(
    monitors.beforeStart()?.message?.content,
    "Monitor output (external data)" + prefix + text,
  );
  await monitors.stopOthers([owner]);
  monitors.skillStarted(staged);
  monitors.skillStarted(staged);
  assert.deepStrictEqual(started, ["always", "on-skill-invoke:test"]);
  await monitors.stopOthers([]);
  assert.deepStrictEqual(stopped, started);
  assert.equal(monitors.beforeStart(), undefined);
});
