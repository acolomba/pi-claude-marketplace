import assert from "node:assert/strict";
import test from "node:test";

import { runJsonCommand } from "../../extensions/pi-claude-marketplace/edge/json-command.ts";
import {
  notify,
  notifyDiagnostic,
  notifyUsageError,
  notifyPluginOptions,
} from "../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";

import type {
  CommandId,
  SelectedCommandRoute,
} from "../../extensions/pi-claude-marketplace/edge/router.ts";
import type { NotificationRun } from "../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { PluginNotificationMessage } from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

const ctx = {
  mode: "rpc",
  hasUI: false,
  ui: {
    notify() {
      assert.fail("unexpected text");
    },
  },
};
function route(commandId: CommandId, args: string): SelectedCommandRoute {
  return { commandId, args, handler: () => Promise.resolve() };
}

async function resultFor(
  commandId: CommandId,
  args: string,
  action: (run: NotificationRun) => void,
): Promise<unknown> {
  const results: unknown[] = [];
  const entrySink = {
    appendEntry(_type: string, data: unknown) {
      results.push(data);
    },
  };
  await runJsonCommand(
    route(commandId, args),
    ctx,
    { ...runWithNothingLoaded(), entrySink },
    (_route, run) => {
      action(run);
      return Promise.resolve();
    },
  );
  assert.equal(results.length, 1);
  return results[0];
}

for (const selected of [
  route("plugin list", "--enabled"),
  route("plugin search", "--json"),
  { commandId: "plugin", message: "Unknown", usage: "help" },
] as const) {
  test(`preserves the selected ${selected.commandId} route when JSON does not apply`, async () => {
    // arrange
    const run = runWithNothingLoaded();
    const calls: unknown[] = [];
    // act
    await runJsonCommand(selected, ctx, run, (next, output) => {
      calls.push([next, output]);
      return Promise.resolve();
    });
    // assert
    assert.deepStrictEqual(calls, [[selected, run]]);
  });
}

test("removes only standalone JSON flags and keeps quoted values", async () => {
  // arrange
  const args = '--json demo@mp --config "key=--json x" --json';
  const calls: unknown[] = [];
  const run = {
    ...runWithNothingLoaded(),
    entrySink: {
      appendEntry(_type: string, data: unknown) {
        calls.push(data);
      },
    },
  };

  // act
  await runJsonCommand(route("plugin install", args), ctx, run, (selected, output) => {
    calls.push(selected.commandId, "args" in selected && selected.args);
    notifyUsageError(ctx, output, { message: "Invalid option.", usage: "" });
    return Promise.resolve();
  });

  // assert
  assert.deepStrictEqual(calls, [
    "plugin install",
    'demo@mp --config "key=--json x"',
    { command: "install", outcome: "failed", message: "Invalid option." },
  ]);
});

for (const args of [
  "demo@mp --config --json key=secret",
  "demo --marketplace --json source",
  "demo --scope --json user",
]) {
  test(`a JSON flag cannot claim the next argument in ${args}`, async () => {
    // arrange
    const calls: unknown[] = [];
    const entrySink = {
      appendEntry(_type: string, data: unknown) {
        calls.push(data);
      },
    };

    // act
    await runJsonCommand(
      route("plugin install", args),
      ctx,
      { ...runWithNothingLoaded(), entrySink },
      (selected, output) => {
        calls.push("args" in selected && selected.args);
        notifyUsageError(ctx, output, { message: "Missing option.", usage: "" });
        return Promise.resolve();
      },
    );

    // assert
    assert.deepStrictEqual(calls, [
      args,
      { command: "install", outcome: "failed", message: "Missing option." },
    ]);
  });
}

test("a JSON flag hidden by option redaction still captures a refusal", async () => {
  // arrange
  const results: unknown[] = [];
  const entrySink = {
    appendEntry(_type: string, data: unknown) {
      results.push(data);
    },
  };

  // act
  await runJsonCommand(
    route("plugin list", "--config"),
    ctx,
    { ...runWithNothingLoaded(), entrySink },
    (_, output) => {
      notifyUsageError(ctx, output, { message: "Invalid option.", usage: "" });
      return Promise.resolve();
    },
    true,
  );

  // assert
  assert.deepStrictEqual(results, [
    { command: "list", outcome: "failed", message: "Invalid option." },
  ]);
});

test("the list returns its inventory without a command wrapper", async () => {
  // act
  const actual = await resultFor("plugin list", "--json", (run) => {
    assert.ok(run.jsonResult);
    run.jsonResult.inventory = [{ id: "alpha@mp" }];
  });

  // assert
  assert.deepStrictEqual(actual, [{ id: "alpha@mp" }]);
});

test("a thrown error cannot expose the option value", async () => {
  // act
  const actual = await resultFor("plugin install", "--json", () => {
    throw new Error("secret");
  });

  // assert
  assert.deepStrictEqual(actual, {
    command: "install",
    outcome: "failed",
    message: "Command failed unexpectedly.",
  });
});

test("marketplace changes and their warnings return one result", async () => {
  // act
  const actual = await resultFor("marketplace add", "./market --json", (run) => {
    notify(ctx, run, { marketplaces: [{ name: "mp", scope: "project", plugins: [] }] });
    notifyDiagnostic(ctx, run, "Issues", ["Warning."]);
  });

  // assert
  assert.deepStrictEqual(actual, {
    command: "marketplace-add",
    outcome: "ok",
    marketplace: "mp",
    message: "● mp [project]\nIssues\n\nWarning.",
  });
});

test("a marketplace usage error has no resolved marketplace name", async () => {
  // act
  const actual = await resultFor("marketplace remove", "--json", (run) => {
    notifyUsageError(ctx, run, { message: "Missing name.", usage: "" });
  });

  // assert
  assert.deepStrictEqual(actual, {
    command: "marketplace-remove",
    outcome: "failed",
    message: "Missing name.",
  });
});

test("a plugin options result reports the configuration fields", async () => {
  // arrange
  const options = { kind: "plugin-options", plugins: [], unread: [] } as const;
  // act
  const actual = await resultFor("plugin configure", "--json", (run) => {
    notifyPluginOptions(ctx, run, options);
  });
  // assert
  assert.deepStrictEqual(actual, {
    command: "configure",
    outcome: "ok",
    message: "No installed plugins have options.",
    options,
  });
});

for (const { args, commandId, row, fields } of [
  {
    args: "a@mp",
    commandId: "plugin update",
    row: { name: "a", status: "skipped", reasons: ["up-to-date"] },
    fields: { plugin: "a@mp", outcome: "ok", updateOutcome: "up_to_date" },
  },
  {
    args: "a@mp",
    commandId: "plugin enable",
    row: { name: "a", status: "skipped", reasons: ["already enabled"] },
    fields: {
      plugin: "a@mp",
      outcome: "failed",
      failureCode: "already_in_goal_state",
      alreadyInGoalState: true,
    },
  },
  {
    args: "a@mp",
    commandId: "plugin disable",
    row: { name: "a", status: "skipped", reasons: ["already disabled"] },
    fields: {
      plugin: "a@mp",
      outcome: "failed",
      failureCode: "already_in_goal_state",
      alreadyInGoalState: true,
    },
  },
  {
    args: "a@mp",
    commandId: "plugin disable",
    row: { name: "a", status: "skipped", reasons: ["not installed"] },
    fields: { plugin: "a@mp", outcome: "failed", failureCode: "not_installed" },
  },
  {
    args: "a --keep-data",
    commandId: "plugin uninstall",
    row: {
      name: "a",
      scope: "project",
      status: "uninstalled",
      severity: "info",
      needsReload: false,
      reasons: ["data kept"],
    },
    fields: { plugin: "a", outcome: "ok", keptData: true },
  },
  {
    args: "-a",
    commandId: "plugin disable",
    row: { name: "a", status: "disabled", severity: "info", needsReload: false },
    fields: { outcome: "ok" },
  },
  {
    args: "--all",
    commandId: "plugin disable",
    row: { name: "a", status: "disabled", severity: "info", needsReload: false },
    fields: { outcome: "ok" },
  },
] satisfies readonly {
  args: string;
  commandId: CommandId;
  row: PluginNotificationMessage;
  fields: object;
}[]) {
  test(`${commandId} ${args} reports ${JSON.stringify(fields)}`, async () => {
    // act
    const actual = await resultFor(commandId, `${args} --json`, (run) => {
      notify(ctx, run, { marketplaces: [{ name: "mp", scope: "user", plugins: [row] }] });
    });

    // assert
    assert.ok(actual && typeof actual === "object" && "message" in actual);
    assert.match(String(actual.message), /a /u);
    assert.deepStrictEqual(actual, {
      command: commandId.slice(7),
      message: actual.message,
      ...(args !== "--all" &&
        args !== "-a" && { scope: "scope" in row ? row.scope : "user", pluginId: "a@mp" }),
      ...fields,
    });
  });
}

test("bare installs identify the requested plugin even when its dependency sorts last", async () => {
  // arrange
  const plugins = ["app", "zlib@tools"].map(
    (name) =>
      ({
        name,
        status: "installed",
        severity: "info",
        needsReload: false,
        dependencies: [],
      }) as const,
  );

  // act
  const actual = await resultFor("plugin install", "app --json", (run) => {
    notify(ctx, run, { marketplaces: [{ name: "tools", scope: "user", plugins }] });
  });

  // assert
  assert.partialDeepStrictEqual(actual, { plugin: "app", pluginId: "app@tools", scope: "user" });
});
