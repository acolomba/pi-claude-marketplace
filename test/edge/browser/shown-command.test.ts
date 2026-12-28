import assert from "node:assert/strict";
import test from "node:test";

import { tokenizeArgs } from "../../../extensions/pi-claude-marketplace/edge/args.ts";
import { bootstrap } from "../../../extensions/pi-claude-marketplace/edge/browser/market-command.ts";
import {
  commandArgs,
  isTypable,
  shownCommands,
  shownSource,
  shownText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/shown-command.ts";

const base = { action: "install", plugin: "app", marketplace: "tools", scope: "project" } as const;

for (const { title, selection, expected } of [
  { title: "a Base target", selection: base, expected: "app@tools --scope project" },
  {
    title: "an explicit Base target in User",
    selection: { ...base, scope: "user", local: false },
    expected: "app@tools --scope user",
  },
  {
    title: "a Local target",
    selection: { ...base, local: true },
    expected: "app@tools --scope project --local",
  },
  {
    title: "consent to a partial install",
    selection: { ...base, partial: true },
    expected: "app@tools --scope project --partial",
  },
  {
    title: "mapped models",
    selection: { ...base, mapModel: true },
    expected: "app@tools --scope project --map-model",
  },
  {
    title: "a Local target with consent",
    selection: { ...base, local: true, partial: true },
    expected: "app@tools --scope project --local --partial",
  },
  {
    title: "a Local target with mapped models",
    selection: { ...base, local: true, mapModel: true },
    expected: "app@tools --scope project --local --map-model",
  },
  {
    title: "consent with mapped models",
    selection: { ...base, partial: true, mapModel: true },
    expected: "app@tools --scope project --partial --map-model",
  },
  {
    title: "a Local target with both options",
    selection: { ...base, local: true, partial: true, mapModel: true },
    expected: "app@tools --scope project --local --partial --map-model",
  },
  {
    title: "a removal that keeps the data",
    selection: { ...base, action: "uninstall", keepData: true },
    expected: "app@tools --scope project --keep-data",
  },
  {
    title: "a removal from Local with both choices",
    selection: { ...base, action: "uninstall", local: true, prune: true, keepData: true },
    expected: "app@tools --scope project --local --keep-data --prune",
  },
  {
    title: "the plugins of a marketplace",
    selection: { action: "fetch", marketplace: "tools", scope: "user" },
    expected: "@tools --scope user",
  },
  {
    title: "the plugins of a scope",
    selection: { action: "fetch", scope: "project" },
    expected: "--scope project",
  },
  { title: "every plugin", selection: { action: "fetch" }, expected: "" },
  { title: "a prune", selection: { action: "prune", scope: "user" }, expected: "--scope user" },
  {
    title: "a prune that changes nothing",
    selection: { action: "prune", scope: "project", dryRun: true },
    expected: "--scope project --dry-run",
  },
] as const) {
  test("names " + title + " in the arguments of its command", () => {
    // act
    const args = commandArgs(selection);

    // assert
    assert.equal(args, expected);
  });
}

for (const { plugin, marketplace, expected } of [
  { expected: true },
  { marketplace: "tools", expected: true },
  { plugin: "app", marketplace: "tools", expected: true },
  { plugin: "@acme/app", marketplace: "tools", expected: true },
  { plugin: "--local", marketplace: "tools", expected: false },
  { plugin: "", marketplace: "tools", expected: false },
  { plugin: "my app", marketplace: "tools", expected: false },
  { plugin: "app", marketplace: "to@ols", expected: false },
  { marketplace: "", expected: false },
]) {
  const name = JSON.stringify([plugin, marketplace]);
  test("a command " + (expected ? "can" : "cannot") + " name the target " + name, () => {
    // act
    const isNamed = isTypable({ plugin, marketplace });

    // assert
    assert.equal(isNamed, expected);
  });
}

test("PBO-04: shows the command that a user could type, with the same arguments", () => {
  // act
  const commands = (["install", "uninstall", "enable", "disable"] as const).flatMap((action) =>
    shownCommands({ ...base, action, local: true }),
  );
  const [fetch] = shownCommands({ ...base, action: "fetch" });
  const [fetchAll] = shownCommands({ action: "fetch" });
  const seen = { info: undefined, scope: "user", sourceKey: "/tools" } as const;
  const batch = shownCommands({
    action: "install",
    scope: "project",
    installs: [
      { seen, command: { ...base, action: "install", partial: true } },
      { seen, command: { ...base, action: "install", plugin: "kit" } },
    ],
  });

  const only = [
    { ...base, action: "update", local: true },
    { ...base, action: "update", plugin: "kit", scope: "user" },
  ] as const;
  const rest = shownCommands({ action: "update", local: true, only });

  // assert
  assert.deepStrictEqual(rest, [
    "/claude:plugin update app@tools --scope project --local",
    "/claude:plugin update kit@tools --scope user",
  ]);
  assert.deepStrictEqual(shownCommands({ action: "prune", scope: "user", dryRun: true }), [
    "/claude:plugin prune --scope user --dry-run",
  ]);
  assert.deepStrictEqual(
    commands,
    ["install", "uninstall", "enable", "disable"].map(
      (action) => "/claude:plugin " + action + " app@tools --scope project --local",
    ),
  );
  assert.deepStrictEqual(shownCommands(bootstrap), ["/claude:plugin bootstrap"]);
  assert.deepStrictEqual(shownCommands(bootstrap, { skippedBootstrap: true }), [
    "Bootstrap skipped it. Typed Bootstrap targets User Base.",
  ]);
  assert.equal(fetch, "/claude:plugin fetch app@tools --scope project");
  assert.deepStrictEqual(batch, [
    "/claude:plugin install app@tools --scope project --partial",
    "/claude:plugin install kit@tools --scope project",
  ]);
  assert.equal(fetchAll, "/claude:plugin fetch");
});

for (const { text, expected } of [
  { text: "../a/b", expected: "../a/b" },
  { text: "C:\\m", expected: "C:\\m" },
  { text: "$HOME/`m`", expected: "$HOME/`m`" },
  { text: "-", expected: "-" },
  { text: "./--local", expected: "./--local" },
  { text: "", expected: '""' },
  { text: "../my tools", expected: '"../my tools"' },
  { text: "\u65e5\u672c\u3000\u8a9e", expected: '"\u65e5\u672c\u3000\u8a9e"' },
  { text: "org's", expected: '"org\'s"' },
  { text: 'a "b" c', expected: "'a \"b\" c'" },
  { text: 'org\'s ""b" c', expected: '"org\'s "\'""\'"b"\'"\'" c"' },
  { text: "\"'", expected: "'\"'\"'\"" },
]) {
  test("PBO-04: shows the source " + JSON.stringify(text) + " as one word of a command", () => {
    // arrange
    const command = {
      action: "marketplace add",
      source: text,
      scope: "user",
      local: false,
    } as const;

    // act
    const [shown = ""] = shownCommands(command);

    // assert
    assert.equal(shown, "/claude:plugin marketplace add " + expected + " --scope user");
    assert.equal(tokenizeArgs(shown)[3]?.value, text);
  });
}

for (const { source, expected } of [
  { source: "../a/b", expected: "../a/b" },
  { source: "../a'b?key=value", expected: "../a'b?key=value" },
  {
    source: "https://example.test/path'o/catalog.json?token=DEMO42",
    expected: "https://example.test/path'o/catalog.json?token=***",
  },
  {
    source: "https://example.test/catalog.json?token=demo?private",
    expected: "https://example.test/catalog.json?token=***",
  },
  { source: "/m/tools", expected: "/m/tools" },
  { source: "~/m/tools", expected: "~/m/tools" },
  { source: "C:\\m", expected: "C:\\m" },
  { source: "owner/repo#v1", expected: "owner/repo#v1" },
  { source: "git@github.com:owner/repo.git", expected: "git@github.com:owner/repo.git" },
  {
    source: "https://example.test:8443/m?user=a@b&token=demo#ref=x",
    expected: "https://example.test:8443/m?user=***&token=***#ref=***",
  },
  {
    source: "alice@example.test:org/m?token=demo#key=private",
    expected: "***@example.test:org/m?token=***#key=***",
  },
  { source: "https://example.test:8443/m", expected: "https://example.test:8443/m" },
  { source: "https://TOKEN71@example.test/m", expected: "https://***@example.test/m" },
  { source: "https://example.test/m@v1", expected: "https://example.test/m@v1" },
  { source: "https://alice:demo@example.test/m", expected: "https://***@example.test/m" },
  { source: "https://alice:de/mo?x@example.test/m", expected: "https://***@example.test/m" },
  { source: "https://alice:/demo@example.test/m", expected: "https://***@example.test/m" },
  { source: "https://alice:12/mo@example.test/m", expected: "https://***@example.test/m" },
  { source: "https://alice:d@e/mo@example.test/m", expected: "https://***@example.test/m" },
  { source: "alice:demo@example.test/m", expected: "***@example.test/m" },
  {
    source: "https://example.test/c.json?token=demo&key=x",
    expected: "https://example.test/c.json?token=***&key=***",
  },
  { source: "../a\u001b[2J\u202eb", expected: "../a [2J b" },
]) {
  test("PBO-04: shows the source " + JSON.stringify(source) + " without what is secret", () => {
    // act
    const shown = shownSource(source);

    // assert
    assert.equal(shown, expected);
  });
}

for (const source of ["--local", "--scope", "--x"]) {
  test("PBM-02: directs the user to the Add form for " + source, () => {
    // arrange
    const command = { action: "marketplace add", source, scope: "user", local: true } as const;

    // act
    const shown = shownCommands(command);

    // assert
    assert.deepStrictEqual(shown, ["Source starts with --. Use the Add marketplace form."]);
  });
}

for (const { source, local, expected } of [
  { source: "/m/my tools", local: false, expected: '"/m/my tools" --scope user' },
  { source: "my --scope", local: true, expected: '"my --scope" --scope user --local' },
  {
    source: "https://alice:demo@example.test/m",
    local: false,
    expected: "https://***@example.test/m --scope user",
  },
]) {
  test("PBO-04: shows an Add of " + source + " with its whole path and no password", () => {
    // act
    const shown = shownCommands({ action: "marketplace add", source, scope: "user", local });

    // assert
    assert.deepStrictEqual(shown, ["/claude:plugin marketplace add " + expected]);
  });
}

for (const { title, line, expected } of [
  { title: "plain text", line: "Installed app.", expected: "Installed app." },
  {
    title: "a command",
    line: "/claude:plugin install app@tools --scope project",
    expected: "/claude:plugin install app@tools --scope project",
  },
  {
    title: "a password in an address",
    line: "Cannot clone https://alice:demo@example.test/m.git now",
    expected: "Cannot clone https://***@example.test/m.git now",
  },
  {
    title: "a token in a query",
    line: "Cannot read https://example.test/catalog.json?token=demo",
    expected: "Cannot read https://example.test/catalog.json?token=***",
  },
  {
    title: "a path in the home folder",
    line: "Cannot read /home/alice/tools/plugin.json",
    expected: "Cannot read plugin.json",
  },
  {
    title: "control and direction characters",
    line: " \u001b[31mred\u202e and\u2028blue\n",
    expected: "[31mred  and blue",
  },
]) {
  test("PBO-04: a kept line holds nothing unsafe from " + title, () => {
    // act
    const text = shownText(line);

    // assert
    assert.equal(text, expected);
  });
}

test("a retry shows each named marketplace command in order", () => {
  // act
  const commands = shownCommands({
    action: "marketplace update",
    only: [
      { marketplace: "tools", scope: "user", sourceKey: "first" },
      { marketplace: "team tools", scope: "project", sourceKey: "second" },
    ],
  });

  // assert
  assert.deepStrictEqual(commands, [
    "/claude:plugin marketplace update tools --scope user",
    '/claude:plugin marketplace update "team tools" --scope project',
  ]);
});

test("PBM-05: the command names the declaration of Local", () => {
  // act
  const commands = shownCommands({
    action: "marketplace noautoupdate",
    scope: "user",
    marketplace: "tools",
    local: true,
  });

  // assert
  assert.deepStrictEqual(commands, [
    "/claude:plugin marketplace noautoupdate tools --scope user --local",
  ]);
});
