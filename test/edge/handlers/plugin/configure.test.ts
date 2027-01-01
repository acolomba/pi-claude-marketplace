// Owner for edge/handlers/plugin/configure.ts (D-PO1-07, D-PO3-05).
//
// The handler reads the line, refuses what it cannot read before it reads the
// context's `cwd` and Pi's trust answer, and hands the pairs to the save, or a
// line with no pair to the list. The save itself is proved in
// test/orchestrators/plugin/configure.test.ts, and the list in
// test/orchestrators/plugin/option-list.test.ts.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { makeConfigureHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts";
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
import type { TuiPresentation } from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";

type Factory = Parameters<ExtensionCommandContext["ui"]["custom"]>[0];

function deferred<T>() {
  let resolve!: (response: T) => void;
  const promise = new Promise<T>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

for (const { title, save, browse } of [
  {
    title: "direct Configure opens an editor for the selected installation",
    save: true,
    browse: false,
  },
  { title: "leaves both stores alone on Escape", save: false, browse: false },
  { title: "bare Configure opens a selectable overview", save: false, browse: true },
]) {
  test(title, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "options-");
    const demo = {
      ...pluginRecord("/sources/catalog/demo", true),
      userConfig: {
        mode: { type: "string", title: "Mode", description: "The mode." },
        token: { type: "string", title: "Token", description: "The token.", sensitive: true },
      },
    };
    await seedState(
      locationsFor("project", cwd).extensionRoot,
      stateFor("project", "/sources/catalog", { demo }),
    );
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "context" });
    const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "ui" });
    when(() => ctx.ui)
      .thenReturn(ui)
      .times(save ? 2 : 1);
    when(() => ctx.cwd)
      .thenReturn(cwd)
      .times(save ? 4 : 1);
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(save ? 2 : 1);
    if (save) {
      when(() => ctx.isProjectTrusted())
        .thenReturn(true)
        .times(1);
      when(() => {
        ui.notify(
          "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes",
        );
      }).thenReturn(undefined);
    }

    const opened = deferred<Factory>();
    const closed = deferred<unknown>();
    when(() =>
      ui.custom(
        It.matches<Factory>((factory) => {
          opened.resolve(factory);
          return true;
        }),
        {
          overlay: true,
          overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
        },
      ),
    ).thenReturn(closed.promise);

    // act
    const command = makeConfigureHandler()(
      browse ? "" : "demo@catalog",
      ctx,
      runWithNothingLoaded(),
    );
    const factory = await opened.promise;
    const view = await factory(
      {
        terminal: { columns: 80, rows: 24 },
        requestRender: () => undefined,
      } as Parameters<Factory>[0],
      {
        fg: (_color: string, text: string) => text,
        inverse: (text: string) => text,
      } as unknown as Parameters<Factory>[1],
      mock<Parameters<Factory>[2]>(),
      closed.resolve,
    );
    view.invalidate();
    const lines = view.render(80);
    view.handleInput?.("slow");
    view.handleInput?.("\x1b[B");
    if (!save && !browse) {
      view.handleInput?.("draft");
    }

    const editing = view.render(80);
    view.handleInput?.(save ? "\r" : "\x1b");
    view.dispose?.();
    await command;

    // assert
    assert.equal(
      lines[1],
      browse ? "  Configure plugin options" : "  Configure demo@catalog [project]",
    );
    const { baseConfigJsonPath, secretsJsonPath } = locationsFor("user", cwd);
    if (save) {
      assert.deepStrictEqual(JSON.parse(await readFile(baseConfigJsonPath, "utf8")), {
        schemaVersion: 1,
        pluginConfigs: {
          [savedKey("demo@catalog", "/sources/catalog")]: {
            marketplace: "catalog",
            options: { mode: "slow" },
          },
        },
      });
    } else {
      if (!browse) {
        assert.equal(editing[4]?.trim(), "❯ Token (token) · optional, sensitive, unset  *****");
      }

      await assert.rejects(readFile(baseConfigJsonPath), { code: "ENOENT" });
      await assert.rejects(readFile(secretsJsonPath), { code: "ENOENT" });
    }

    verify(ui);
    verify(ctx);
  });
}

const USAGE = "Usage: /claude:plugin configure [<plugin>@<marketplace> [KEY=VALUE ...]]";

test("a shared store offers only the read-only list", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "options-");
  const demo = {
    ...pluginRecord("/sources/catalog/demo", false),
    userConfig: { host: { type: "string", title: "Host", description: "The host." } },
  };
  await seedState(
    locationsFor("user", cwd).extensionRoot,
    stateFor("user", "/sources/catalog", { demo }),
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    1,
    { value: cwd, reads: 1 },
    2,
  );

  // act
  await makeConfigureHandler()("", ctx, runWithNothingLoaded(), { scope: "user" });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: "● catalog [user]\n  ● demo\n    ● host (optional, not set)\n      Host",
      severity: "info",
    },
  ]);
  verifyBoundary();
});

const FLAG_SENTENCE =
  "configure takes no flags. Put the plugin reference first, then one or more KEY=VALUE pairs.";
const CONFIG_FLAG_SENTENCE =
  "configure does not take --config. " +
  "Put the plugin reference first, then one or more KEY=VALUE pairs.";
const REF_SENTENCE = "The first argument must be a <plugin>@<marketplace> reference.";
const PAIR_SENTENCE =
  "Each argument after the plugin reference must be a KEY=VALUE pair. " +
  "Put quotes around a value with spaces.";
const QUOTE_SENTENCE =
  "Quotes must enclose a whole value. " +
  `To type a value that holds a quote, enclose it in the other kind, such as KEY="it's".`;

test("ends each key at its first = and keeps the text of a quoted value or pair", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "configure-handler-");
  const project = locationsFor("project", cwd);
  const text = { type: "string", title: "Text", description: "A text." };
  const record = {
    ...pluginRecord("/sources/catalog/demo", true),
    userConfig: { url: text, label: text, owner: text, quote: text, size: text },
  };
  await seedState(project.extensionRoot, stateFor("project", "/sources/catalog", { demo: record }));
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: cwd,
    reads: 1,
  });
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);

  // act
  await makeConfigureHandler()(
    `demo@catalog url=https://a.example/?q=1 label="two words" owner="O'Brien" 'quote=say "a=b"' size='3"'`,
    ctx,
    runWithNothingLoaded(),
  );
  const written: unknown = JSON.parse(
    await readFile(locationsFor("user", cwd).baseConfigJsonPath, "utf8"),
  );

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: {
      [savedKey("demo@catalog", "/sources/catalog")]: {
        marketplace: "catalog",
        options: {
          url: "https://a.example/?q=1",
          label: "two words",
          owner: "O'Brien",
          quote: 'say "a=b"',
          size: '3"',
        },
      },
    },
  });
  verifyBoundary();
});

for (const { label, args, view, message } of [
  {
    label: "both scopes without a read view",
    args: "demo@catalog",
    view: undefined,
    message:
      "● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n" +
      "● catalog [user]\n  ● demo\n    ● key (optional, not set)\n      Key\n\n" +
      "Set values with /claude:plugin configure demo@catalog KEY=VALUE.",
  },
  {
    label: "the user scope alone with a read view",
    args: "demo@catalog",
    view: { scope: "user" },
    message:
      "● catalog [user]\n  ● demo\n    ● key (optional, not set)\n      Key\n\n" +
      "Set values with /claude:plugin configure demo@catalog KEY=VALUE.",
  },
  {
    label: "all plugins without a reference",
    args: "",
    view: undefined,
    message:
      "● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n" +
      "● catalog [user]\n  ● demo\n    ● key (optional, not set)\n      Key",
  },
  {
    label: "all user plugins in a shared store",
    args: "  ",
    view: { scope: "user" },
    message: "● catalog [user]\n  ● demo\n    ● key (optional, not set)\n      Key",
  },
] as const) {
  test(`D-PO3-05 / ISO-01: lists the options of ${label}, for a line with no pair`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "configure-handler-");
    for (const { scope, userConfig } of [
      {
        scope: "project",
        userConfig: { url: { type: "string", title: "Server URL", description: "The server." } },
      },
      {
        scope: "user",
        userConfig: { key: { type: "string", title: "Key", description: "The key." } },
      },
    ] as const) {
      const demo = { ...pluginRecord("/sources/catalog/demo", true), userConfig };
      const { extensionRoot } = locationsFor(scope, cwd);
      await seedState(extensionRoot, stateFor(scope, "/sources/catalog", { demo }));
    }

    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
      1,
      {
        value: cwd,
        reads: 1,
      },
      0,
    );
    when(() => ctx.mode)
      .thenReturn("print")
      .times(2);

    // act
    await makeConfigureHandler()(args, ctx, runWithNothingLoaded(), view);

    // assert
    assert.deepStrictEqual(notifications, [{ message, severity: "info" }]);
    verifyBoundary();
  });
}

for (const { label, args, sentence } of [
  { label: "a reference that does not split", args: "marked mode=slow", sentence: REF_SENTENCE },
  { label: "a reference with a blank half", args: "marked@ mode=slow", sentence: REF_SENTENCE },
  {
    label: "a pair in the place of the reference",
    args: "token=marked@tools mode=slow",
    sentence: REF_SENTENCE,
  },
  { label: "an argument with no =", args: "demo@tools a=b marked", sentence: PAIR_SENTENCE },
  { label: "a pair with no key", args: "demo@tools =marked", sentence: PAIR_SENTENCE },
  {
    label: "a quote with no partner",
    args: "demo@tools a=mark'ed region=eu",
    sentence: QUOTE_SENTENCE,
  },
  {
    label: "two values with one quote each",
    args: "demo@tools a=marked's b=other's",
    sentence: QUOTE_SENTENCE,
  },
  { label: "a quoted part of a value", args: 'demo@tools a=mar"ked"', sentence: QUOTE_SENTENCE },
  { label: "a quoted key", args: "demo@tools 'marked'=b", sentence: QUOTE_SENTENCE },
  { label: "a quote in the reference", args: "demo@tools' marked", sentence: QUOTE_SENTENCE },
  { label: "a flag before the pairs", args: "demo@tools --marked a=b", sentence: FLAG_SENTENCE },
  { label: "a flag with a value", args: "demo@tools a=b --marked=x", sentence: FLAG_SENTENCE },
  { label: "a flag as the reference", args: "--marked demo@tools a=b", sentence: FLAG_SENTENCE },
  {
    label: "the option flag of install before the reference",
    args: "--config a=marked demo@tools",
    sentence: CONFIG_FLAG_SENTENCE,
  },
  {
    label: "the option flag of install after the reference",
    args: "demo@tools --config a=marked",
    sentence: CONFIG_FLAG_SENTENCE,
  },
  {
    label: "the option flag of install joined with a pair, beside another flag",
    args: "demo@tools --marked --config=a=marked",
    sentence: CONFIG_FLAG_SENTENCE,
  },
  {
    label: "one quote around the reference and the option flag of install",
    args: '"demo@tools --config marked"',
    sentence: CONFIG_FLAG_SENTENCE,
  },
]) {
  test(`D-PO1-09: rejects ${label} with a sentence that repeats no argument`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    await makeConfigureHandler()(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${sentence}\n\n${USAGE}`, severity: "error" },
    ]);
    verifyBoundary();
  });
}

test("a terminal JSON request lists options without opening the form", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "configure-json-");
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 }, 2);
  const items: TuiPresentation[] = [];
  const run = { ...runWithNothingLoaded(), jsonResult: { items } };

  // act
  await makeConfigureHandler()("", ctx, run);

  // assert

  assert.deepStrictEqual(
    items.map((item) => item.text),
    ["No installed plugins have options."],
  );
  verifyBoundary();
});
