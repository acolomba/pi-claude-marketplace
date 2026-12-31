import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { test } from "node:test";

import { when } from "strong-mock";

import { makeStyleHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/style.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { pluginRecord, seedState, stateFor } from "../../../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";

for (const { args, message } of [
  { args: "--scope user", message: 'Unknown flag: "--scope".' },
  { args: "one two", message: "Too many arguments." },
]) {
  test(`rejects ${args} before reading the styles`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    await makeStyleHandler()(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: message + "\n\nUsage: /claude:plugin style [<name>|off]", severity: "error" },
    ]);
    verifyBoundary();
  });
}

test("the user view omits styles from the project", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "style-view-");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const project = locationsFor("project", cwd);
  await seedState(
    project.extensionRoot,
    stateFor("project", cwd, {
      demo: {
        ...pluginRecord(cwd, true),
        outputStyles: [
          {
            name: "demo:brief",
            description: "",
            prompt: "Be brief.",
            forceForPlugin: true,
            keepCodingInstructions: false,
          },
        ],
      },
    }),
  );

  // act
  await makeStyleHandler()("", ctx, runWithNothingLoaded(), { scope: "user" });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Output style: off", severity: "info" }]);
  verifyBoundary();
});

for (const forced of [true, false]) {
  test(`shows the active style after a choice with force-for-plugin set to ${forced}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "style-show-");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);
    await seedState(
      locationsFor("project", cwd).extensionRoot,
      stateFor("project", cwd, {
        demo: {
          ...pluginRecord(cwd, true),
          outputStyles: [
            {
              name: "demo:brief",
              description: "",
              prompt: "Be brief.",
              forceForPlugin: forced,
              keepCodingInstructions: false,
            },
            {
              name: "demo:Warm",
              description: "Friendly",
              prompt: "Be warm.",
              forceForPlugin: false,
              keepCodingInstructions: true,
            },
          ],
        },
      }),
    );

    // act
    await makeStyleHandler()("demo:Warm", ctx, runWithNothingLoaded());

    // assert
    const active = forced ? "demo:brief (forced)" : "demo:Warm";
    assert.deepStrictEqual(notifications, [
      {
        message: `Output style: ${active}\n  demo:brief\n  demo:Warm -- Friendly`,
        severity: "info",
      },
    ]);
    verifyBoundary();
  });
}

for (const { args, config, reason } of [
  { args: "demo:unknown", config: "{}", reason: /Unknown output style/ },
  { args: "off", config: "{", reason: /invalid manifest/ },
]) {
  test(`refuses ${args} and leaves the config intact on ${reason.source}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "style-refused-");
    const loc = locationsFor("user", cwd);
    await mkdir(loc.scopeRoot, { recursive: true });
    await writeFile(loc.baseConfigJsonPath, config);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(false)
      .times(1);

    // act
    await makeStyleHandler()(args, ctx, runWithNothingLoaded());

    // assert
    assert.match(notifications[0]?.message ?? "", reason);
    assert.equal(await readFile(loc.baseConfigJsonPath, "utf8"), config);
    verifyBoundary();
  });
}
