import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { editPluginOptions } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/edit-options.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  pluginRecord,
  savedKey,
  seedState,
  stateFor,
} from "../../../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";

import type { ExtensionCommandContext } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

const DEMO = { plugin: "demo", marketplace: "catalog" };
const SOURCE = "/sources/catalog";

async function prepare(t: TestContext) {
  const { cwd } = await createHermeticEnvironment(t, "edit-options-");
  const demo = {
    ...pluginRecord(SOURCE + "/demo", false),
    userConfig: { url: { type: "string", title: "URL", description: "Server address." } },
  };
  await seedState(
    locationsFor("project", cwd).extensionRoot,
    stateFor("project", SOURCE, { demo }),
  );
  return { cwd, user: locationsFor("user", cwd) };
}

test("the terminal renders the plugin form and Escape leaves the file absent", async (t) => {
  // arrange
  const { cwd, user } = await prepare(t);
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 }, 1);
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "form" });
  when(() => ctx.ui).thenReturn(ui);
  const captured = It.willCapture<Parameters<typeof ui.custom>[0]>();
  when(() =>
    ui.custom(captured, {
      overlay: true,
      overlayOptions: { width: "100%", anchor: "bottom-center" },
    }),
  ).thenResolve(undefined);

  // act
  await editPluginOptions(ctx, runWithNothingLoaded(), DEMO, "configure");
  const factory = captured.value;
  assert.ok(factory);
  const tui = mock<Parameters<typeof factory>[0]>({ exactParams: true, name: "terminal" });
  when(() => {
    tui.requestRender();
  }).thenReturn(undefined);
  const terminal = mock<typeof tui.terminal>({ exactParams: true, name: "size" });
  when(() => tui.terminal).thenReturn(terminal);
  when(() => terminal.rows).thenReturn(24);
  const theme = mock<Parameters<typeof factory>[1]>({ exactParams: true, name: "theme" });
  const keys = mock<Parameters<typeof factory>[2]>({ exactParams: true, name: "keys" });
  const closed: unknown[] = [];
  const form = await factory(tui, theme, keys, (answer) => {
    closed.push(answer);
  });
  form.invalidate();
  const lines = form.render(80);
  form.handleInput?.("\u001b");

  // assert
  assert.deepStrictEqual(lines.slice(0, 2), ["Configure demo", "Plugin options"]);
  assert.deepStrictEqual(closed, [undefined]);
  await assert.rejects(readFile(user.baseConfigJsonPath), { code: "ENOENT" });
  verify(tui);
  verify(terminal);
  verify(theme);
  verify(keys);
  verify(ui);
  verifyBoundary();
});

test("a saved edit of a project plugin goes into the user's options", async (t) => {
  // arrange
  const { cwd, user } = await prepare(t);
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command" });
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(2);
  when(() => ctx.cwd).thenReturn(cwd);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(2);
  when(() => ctx.isProjectTrusted()).thenReturn(true);
  const captured = It.willCapture<Parameters<typeof ui.custom>[0]>();
  when(() =>
    ui.custom(captured, {
      overlay: true,
      overlayOptions: { width: "100%", anchor: "bottom-center" },
    }),
  ).thenResolve([{ key: "url", text: "local" }]);
  when(() => {
    ui.notify("● catalog [project]\n  ● demo v1.0.0 (configured)");
  }).thenReturn(undefined);

  // act
  await editPluginOptions(ctx, runWithNothingLoaded(), { ...DEMO, scope: "project" }, "configure");

  // assert
  assert.deepStrictEqual(JSON.parse(await readFile(user.baseConfigJsonPath, "utf8")), {
    schemaVersion: 1,
    pluginConfigs: {
      [savedKey("demo@catalog", SOURCE)]: { marketplace: "catalog", options: { url: "local" } },
    },
  });
  verify(ctx);
  verify(ui);
});

test("print mode lists options without opening the editor", async (t) => {
  // arrange
  const { cwd } = await prepare(t);
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command" });
  const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.mode)
    .thenReturn("print")
    .times(2);
  when(() => ctx.cwd).thenReturn(cwd);
  when(() => ctx.ui).thenReturn(ui);
  when(() => {
    ui.notify(
      "● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      URL\n\nSet values with /claude:plugin configure demo@catalog KEY=VALUE.",
      "info",
    );
  }).thenReturn(undefined);

  // act
  await editPluginOptions(ctx, runWithNothingLoaded(), DEMO, "configure");

  // assert
  verify(ctx);
  verify(ui);
});

test("the browser reports the missing plugin in its own scope", async (t) => {
  // arrange
  const { cwd } = await prepare(t);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    1,
    { value: cwd, reads: 1 },
    2,
  );

  // act
  await editPluginOptions(ctx, runWithNothingLoaded(), { ...DEMO, scope: "user" }, "configure");

  // assert
  assert.match(notifications[0]?.message ?? "", /not installed/u);
  verifyBoundary();
});

test("install opens no form and sends no extra report for optional fields", async (t) => {
  // arrange
  const { cwd } = await prepare(t);
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 }, 1);

  // act
  await editPluginOptions(ctx, runWithNothingLoaded(), { ...DEMO, scope: "project" }, "install");

  // assert
  verifyBoundary();
});
