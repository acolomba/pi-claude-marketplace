/** @fileoverview The same session serves commands and a page in an open browser. */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { It, mock, verify, when } from "strong-mock";

import {
  runOptionSession,
  type OptionSession,
} from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/option-session.ts";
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

type Mount = NonNullable<OptionSession["mount"]>;
type Factory = Parameters<OptionSession["ctx"]["ui"]["custom"]>[0];

const TARGET = { plugin: "demo", marketplace: "catalog", scope: "project" } as const;
const TEXT = { title: "Name", description: "Your name.", type: "string" };
const REQUIRED = { ...TEXT, required: true };
const THEME = {
  fg: (_color: string, text: string) => text,
  bold: (text: string) => text,
  inverse: (text: string) => text,
};

async function seed(t: TestContext, userConfig: Record<string, unknown> | null) {
  const { cwd } = await createHermeticEnvironment(t, "session-");
  const project = locationsFor("project", cwd);
  const user = locationsFor("user", cwd);
  await mkdir(path.dirname(user.baseConfigJsonPath), { recursive: true });
  const demo = { ...pluginRecord("/sources/catalog/demo", false), userConfig };
  await seedState(project.extensionRoot, stateFor("project", "/sources/catalog", { demo }));
  return { cwd, project, user, demo };
}

function terminal() {
  return { terminal: { columns: 80, rows: 24 }, requestRender: () => undefined };
}

function screen(page: ReturnType<Parameters<Mount>[0]>) {
  return page
    .render(80)
    .map((line) => line.trim())
    .filter(Boolean);
}

for (const { title, origin, config, saved, shown } of [
  {
    title: "skips an optional install",
    origin: "install",
    config: { name: TEXT },
    saved: {},
    shown: [],
  },
  {
    title: "does not prompt for a saved requirement",
    origin: "install",
    config: { name: REQUIRED, other: TEXT },
    saved: { name: "sun" },
    shown: [],
  },
  {
    title: "accepts false and zero defaults",
    origin: "install",
    config: {
      flag: { ...REQUIRED, type: "boolean", default: false },
      number: { ...REQUIRED, type: "number", default: 0 },
    },
    saved: {},
    shown: [],
  },
  {
    title: "prompts when a required default cannot be resolved",
    origin: "install",
    config: { name: { ...REQUIRED, default: "" } },
    saved: {},
    shown: ["❯ Name (name) · required, unset"],
  },
  {
    title: "offers unset siblings after an install",
    origin: "install",
    config: { name: REQUIRED, second: TEXT, other: TEXT },
    saved: { other: "sun" },
    shown: ["❯ Name (name) · required, unset", "Name (second) · optional, unset"],
  },
  {
    title: "offers optional defaults on Enable",
    origin: "enable",
    config: { name: { ...TEXT, default: "a" }, invalid: { ...TEXT, type: "number" } },
    saved: { invalid: [] },
    shown: ["❯ Name (name) · optional, unset"],
  },
  {
    title: "includes set fields in a manual session",
    origin: "manual",
    config: { name: TEXT },
    saved: { name: "sun" },
    shown: ["❯ Name (name) · optional, set  sun"],
  },
  {
    title: "skips auto launch when a plugin declares no options",
    origin: "install",
    config: null,
    saved: {},
    shown: [],
  },
] as const) {
  test(title, async (t) => {
    // arrange
    const { cwd, user } = await seed(t, config);
    const key = savedKey("demo@catalog", "/sources/catalog");
    const original = JSON.stringify({
      schemaVersion: 1,
      pluginConfigs: { [key]: { marketplace: "catalog", options: saved } },
    });
    await writeFile(user.baseConfigJsonPath, original);
    const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });
    const fields: string[][] = [];
    const mount: Mount = (create) => {
      const page = create(terminal(), THEME, () => undefined);
      page.invalidate();
      fields.push(screen(page).slice(1, -3));
      page.handleInput("draft");
      page.dispose();
      page.handleInput("\r");
      assert.deepStrictEqual(screen(page), []);
      return Promise.resolve();
    };

    // act
    const outcome = await runOptionSession({
      ctx,
      run: runWithNothingLoaded(),
      target: TARGET,
      origin,
      mount,
    });

    // assert
    assert.deepStrictEqual(fields, shown.length ? [shown] : []);
    assert.equal(outcome, shown.length ? "cancelled" : "skipped");
    assert.equal(await readFile(user.baseConfigJsonPath, "utf8"), original);
    verifyBoundary();
  });
}

test("a standalone session closes its overlay exactly once", async (t) => {
  // arrange
  const { cwd } = await seed(t, { name: TEXT });
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });
  const ui = mock<OptionSession["ctx"]["ui"]>({ name: "ui", exactParams: true });
  when(() => ctx.ui).thenReturn(ui);
  let opened!: (create: Factory) => void;
  const ready = new Promise<Factory>((resolve) => {
    opened = resolve;
  });
  let close!: (answer: unknown) => void;
  const pending = new Promise<unknown>((resolve) => {
    close = resolve;
  });
  when(() =>
    ui.custom(
      It.matches<Factory>((create) => {
        opened(create);
        return true;
      }),
      {
        overlay: true,
        overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
      },
    ),
  ).thenReturn(pending);

  // act
  const command = runOptionSession({
    ctx,
    run: runWithNothingLoaded(),
    origin: "manual",
    target: { plugin: "demo", marketplace: "catalog" },
  });
  const factory = await ready;
  const page = await factory(
    terminal() as Parameters<Factory>[0],
    THEME as unknown as Parameters<Factory>[1],
    mock<Parameters<Factory>[2]>(),
    close,
  );
  const title = page.render(80)[1];
  page.handleInput?.("\x1b");
  const outcome = await command;

  // assert
  assert.equal(title, "  Configure demo@catalog [project]");
  assert.equal(outcome, "cancelled");
  verify(ui);
  verifyBoundary();
});

test("selecting a scoped plugin saves only there and restores the overview", async (t) => {
  // arrange
  const { cwd, user, demo } = await seed(t, { name: TEXT });
  await seedState(user.extensionRoot, stateFor("user", "/other", { demo }));
  await writeFile(user.baseConfigJsonPath, JSON.stringify({ schemaVersion: 1 }));
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 4,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(false)
    .times(1);
  const frames: string[][] = [];
  const mount: Mount = (create) => {
    let closed = 0;
    const page = create(terminal(), THEME, () => {
      closed++;
    });
    page.invalidate();
    frames.push(screen(page));
    if (frames.length === 1) {
      page.handleInput("\x1b[B");
      page.handleInput("\r");
    } else if (frames.length === 2) {
      page.handleInput("sky");
      page.handleInput("\r");
    } else {
      page.handleInput("\x1b");
    }

    page.dispose();
    page.handleInput("\r");
    assert.equal(closed, 1);
    return Promise.resolve();
  };

  // act
  const outcome = await runOptionSession({
    ctx,
    run: runWithNothingLoaded(),
    origin: "manual",
    target: { plugin: "demo", marketplace: "catalog" },
    mount,
  });

  // assert
  assert.equal(outcome, "saved");
  assert.equal(frames[1]?.[0], "Configure demo@catalog [user]");
  assert.deepStrictEqual(frames[2], [
    "Configure plugin options",
    "catalog",
    "demo [project]",
    "name · Name · optional, unset",
    "❯ demo [user]",
    "name · Name · optional, set",
    "↑↓ Move · Enter Configure · Esc Close",
  ]);
  assert.deepStrictEqual(JSON.parse(await readFile(user.baseConfigJsonPath, "utf8")), {
    schemaVersion: 1,
    pluginConfigs: {
      [savedKey("demo@catalog", "/other")]: { marketplace: "catalog", options: { name: "sky" } },
    },
  });
  assert.deepStrictEqual(notifications, [
    { message: "● catalog [user]\n  ● demo v1.0.0 (configured)" },
  ]);
  verifyBoundary();
});

test("a long name leaves room for both scopes and the selected scope at 60 columns", async (t) => {
  // arrange
  const { cwd, project, user, demo } = await seed(t, { name: TEXT });
  const plugins = { ["a".repeat(56)]: demo };
  await seedState(project.extensionRoot, stateFor("project", "/sources/catalog", plugins));
  await seedState(user.extensionRoot, stateFor("user", "/other", plugins));
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });
  const frames: string[][] = [];
  const mount: Mount = (create) => {
    const page = create(
      { ...terminal(), terminal: { columns: 60, rows: 20 } },
      THEME,
      () => undefined,
    );
    frames.push(
      page
        .render(60)
        .map((line) => stripVTControlCharacters(line).trim())
        .filter(Boolean),
    );
    page.handleInput(frames.length === 1 ? "\r" : "\x1b");
    return Promise.resolve();
  };

  // act
  await runOptionSession({ ctx, run: runWithNothingLoaded(), origin: "manual", mount });

  // assert
  assert.deepStrictEqual(frames[0], [
    "Configure plugin options",
    "catalog",
    "❯ " + "a".repeat(45) + "… [project]",
    "name · Name · optional, unset",
    "a".repeat(48) + "… [user]",
    "name · Name · optional, unset",
    "↑↓ Move · Enter Configure · Esc Close",
  ]);
  assert.equal(frames[1]?.[0], "Configure " + "a".repeat(29) + "…@catalog [project]");
  verifyBoundary();
});

test("an invalid saved option has a reason and long lists scroll without accepting hidden input", async (t) => {
  // arrange
  const config = Object.fromEntries(
    Array.from({ length: 32 }, (_, index) => ["field" + String(index), TEXT]),
  );
  const { cwd, user, project, demo } = await seed(t, {
    number: { ...REQUIRED, type: "number" },
    ...config,
  });
  await seedState(
    project.extensionRoot,
    stateFor("project", "/sources/catalog", {
      demo,
      second: { ...demo, userConfig: { token: { ...TEXT, sensitive: true } } },
    }),
  );
  const key = savedKey("demo@catalog", "/sources/catalog");
  await writeFile(
    user.baseConfigJsonPath,
    JSON.stringify({
      schemaVersion: 1,
      pluginConfigs: { [key]: { marketplace: "catalog", options: { number: "wrong" } } },
    }),
  );
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });
  const frames: string[][] = [];
  const mount: Mount = (create) => {
    const page = create(terminal(), THEME, () => undefined);
    frames.push(page.render(59));
    page.handleInput("\r");
    frames.push(screen(page));
    for (const key of ["\x1b[6~", "\x1b[5~", "\x1b[B", "\x1b[A"]) {
      page.handleInput(key);
      frames.push(screen(page));
    }

    page.handleInput("\x1b");
    return Promise.resolve();
  };

  // act
  await runOptionSession({ ctx, run: runWithNothingLoaded(), origin: "manual", mount });

  // assert
  assert.equal(frames[0]?.[0], "Resize to at least 60 columns × 20 rows. Escape closes.");
  assert.deepStrictEqual(frames[1]?.slice(2, 5), [
    "❯ demo [project]",
    "number · Name · required, set {invalid}",
    "number: It takes a number.",
  ]);
  assert.equal(frames[2]?.[3], "field14 · Name · optional, unset");
  assert.deepStrictEqual(frames[3], frames[1]);
  assert.deepStrictEqual(frames[4]?.slice(2, 5), [
    "❯ second [project]",
    "token · Name · optional, sensitive, unset",
    "2\u20132 of 2",
  ]);
  assert.deepStrictEqual(frames[5], frames[1]);
  verifyBoundary();
});

test("a plugin that moved before selection opens no editor", async (t) => {
  // arrange
  const { cwd, project, demo } = await seed(t, { name: TEXT });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  const mount: Mount = async (create) => {
    const page = create(terminal(), THEME, () => undefined);
    assert.equal(screen(page)[0], "Configure plugin options");
    await seedState(project.extensionRoot, stateFor("project", "/other", { demo }));
    page.handleInput("\r");
  };

  // act
  const outcome = await runOptionSession({
    ctx,
    run: runWithNothingLoaded(),
    origin: "manual",
    mount,
  });

  // assert
  assert.equal(outcome, "skipped");
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n● catalog [project]\n  ⊘ demo (failed) {not installed}",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("an unreadable store leaves the install notice alone", async (t) => {
  // arrange
  const { cwd, user } = await seed(t, { name: REQUIRED });
  await writeFile(user.secretsJsonPath, "{");
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });

  // act
  const outcome = await runOptionSession({
    ctx,
    run: runWithNothingLoaded(),
    target: TARGET,
    origin: "install",
  });

  // assert
  assert.equal(outcome, "skipped");
  verifyBoundary();
});

for (const empty of [false, true]) {
  test(
    empty
      ? "a plugin with no options keeps the command guidance"
      : "unreadable secrets keep the command guidance",
    async (t) => {
      // arrange
      const { cwd, user } = await seed(t, empty ? null : { name: TEXT });
      if (!empty) {
        await writeFile(user.secretsJsonPath, "{");
      }

      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
        value: cwd,
        reads: 1,
      });

      // act
      const outcome = await runOptionSession({
        ctx,
        run: runWithNothingLoaded(),
        target: TARGET,
        origin: "manual",
      });

      // assert
      assert.equal(outcome, "skipped");
      assert.equal(
        notifications[0]?.message,
        empty
          ? "demo@catalog has no options to set."
          : "● catalog [project]\n  ● demo\n    ● name (optional, not set)\n      Name\n\nCorrect the user's claude-plugins.secrets.json first, because its values cannot be read. Then set values with /claude:plugin configure demo@catalog KEY=VALUE.",
      );
      verifyBoundary();
    },
  );
}

test("a scoped prompt refuses a replacement source before mounting", async (t) => {
  // arrange
  const { cwd } = await seed(t, { name: REQUIRED });
  const { ctx, verifyBoundary } = createNotificationBoundary(1, { value: cwd, reads: 1 });

  // act
  const result = await runOptionSession({
    ctx,
    run: runWithNothingLoaded(),
    origin: "install",
    target: TARGET,
    ownsOptions: () => false,
    mount: () => assert.fail("opened the replacement"),
  });

  // assert
  assert.equal(result, "skipped");
  verifyBoundary();
});
