// Owner for edge/handlers/plugin/autoapply.ts.
//
// AAP-04 / AAP-D2: the bare form shows the setting. On and Off set it,
// and Inherit clears it. The handler rejects invalid arguments before it
// reads the context's `cwd`.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { when } from "strong-mock";

import { makeAutoapplyHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";

const USAGE = "Usage: /claude:plugin autoapply [on|off|inherit] [--scope user|project] [--local]";

test("AAP-04: the bare form shows the effective value and every config file", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "autoapply-handler-show-");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);

  // act
  await makeAutoapplyHandler()("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Autoapply: off (default)\n\n" +
        "claude-plugins.json [user]: not set\n" +
        "claude-plugins.local.json [user]: not set\n" +
        "claude-plugins.json [project]: not set\n" +
        "claude-plugins.local.json [project]: not set",
      severity: "info",
    },
  ]);
  verifyBoundary();
});

test("AAP-04: a scope and layer filter narrow the bare form", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "autoapply-handler-filter-");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);

  // act
  await makeAutoapplyHandler()("--local --scope project", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: "Autoapply: off (default)\n\nclaude-plugins.local.json [project]: not set",
      severity: "info",
    },
  ]);
  verifyBoundary();
});

test("ISO-01: under the read view the bare form shows the user scope's files and takes its value from them alone", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "autoapply-handler-view-");
  const projectConfig = locationsFor("project", cwd).baseConfigJsonPath;
  await mkdir(path.dirname(projectConfig), { recursive: true });
  await writeFile(projectConfig, JSON.stringify({ schemaVersion: 1, autoapply: true }), "utf8");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });

  // act
  await makeAutoapplyHandler()("--scope project", ctx, runWithNothingLoaded(), {
    scope: "user",
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Autoapply: off (default)\n\n" +
        "claude-plugins.json [user]: not set\n" +
        "claude-plugins.local.json [user]: not set",
      severity: "info",
    },
  ]);
  verifyBoundary();
});

for (const { args, scope, local, value } of [
  { args: "on", scope: "user", local: false, value: true },
  { args: "off --scope project --local", scope: "project", local: true, value: false },
] as const) {
  test(`AAP-04: "${args}" writes the ${scope} ${local ? "local" : "base"} config`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "autoapply-handler-set-");
    const locations = locationsFor(scope, cwd);
    const file = local ? "claude-plugins.local.json" : "claude-plugins.json";
    const token = value ? "on" : "off";
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);

    // act
    await makeAutoapplyHandler()(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          `Set autoapply to ${token} in ${file} [${scope}].\n\n` +
          `Autoapply: ${token} (${file} [${scope}])\n\n` +
          `${file} [${scope}]: ${token}`,
        severity: "info",
      },
    ]);
    const filePath = local ? locations.localConfigJsonPath : locations.baseConfigJsonPath;
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), {
      schemaVersion: 1,
      autoapply: value,
    });
    verifyBoundary();
  });
}

test("inherit clears the project local file when both flags come first", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "autoapply-handler-clear-");
  const project = locationsFor("project", cwd);
  await mkdir(project.scopeRoot, { recursive: true });
  await writeFile(project.localConfigJsonPath, '{"autoapply":false}');
  await writeFile(project.baseConfigJsonPath, '{"autoapply":true}');
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);

  // act
  await makeAutoapplyHandler()("--scope project --local inherit", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Autoapply: on (claude-plugins.json [project])\n\n" +
        "claude-plugins.local.json [project]: not set",
      severity: "info",
    },
  ]);
  assert.strictEqual(await readFile(project.localConfigJsonPath, "utf8"), "{}\n");
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), '{"autoapply":true}');
  verifyBoundary();
});

for (const { args, message } of [
  { args: "yes", message: 'Unknown argument "yes".' },
  { args: "inherit off", message: "Too many arguments." },
  { args: "on off", message: "Too many arguments." },
  { args: "--bogus", message: 'Unknown flag: "--bogus".' },
  {
    args: "on --scope nowhere",
    message: 'Invalid --scope value: "nowhere". Must be "user" or "project".',
  },
]) {
  test(`AAP-04: "${args}" is a usage error that reads no cwd`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    await makeAutoapplyHandler()(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${message}\n\n${USAGE}`, severity: "error" },
    ]);
    verifyBoundary();
  });
}
