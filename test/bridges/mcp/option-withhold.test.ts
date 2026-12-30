import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { describe, type TestContext } from "node:test";

import {
  stampServers,
  userCarriedFields,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts";
import {
  syncWithheldOptionServers,
  withHeldBackState,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts";
import {
  secretFieldCommand,
  type ShellHost,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import {
  commitPreparedMcp,
  prepareStageMcpServers,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/stage.ts";
import { adapterFieldEncoder } from "../../../extensions/pi-claude-marketplace/bridges/mcp/substitute.ts";
import {
  ownedOptions,
  resolveOptions,
} from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { OwnerServerFacts } from "../../../extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts";
import type { SecretField } from "../../../extensions/pi-claude-marketplace/domain/secret-field.ts";
import type { OwnedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

// The process variables of the options `token` and `note` of `demo@mp` in the
// user scope.
const OPTION = "${PI_CLAUDE_MARKETPLACE_OPTION_ba42b922c8bbcda5}";
const NOTE = "${PI_CLAUDE_MARKETPLACE_OPTION_d8247000dddc38d2}";
const MARKER = { plugin: "demo", marketplace: "mp" };

/** The scope and the two folders of `demo` that a stage gets beside its options. */
const PLACE = { scope: "user", pluginRoot: "/plugin", pluginData: "/data" } as const;

const TOKEN = {
  type: "string",
  title: "Token",
  description: "The token.",
  required: true,
} as const;
const NOTE_OPTION = {
  type: "string",
  title: "Note",
  description: "The note.",
  default: "n",
} as const;

/** What `resolveOptions` gives for `demo`, with the key of its saved entry. */
function demoOptions(...saved: Parameters<typeof resolveOptions>): OwnedOptions {
  return ownedOptions(resolveOptions(...saved), {
    id: "demo@mp",
    key: "demo@/marketplaces/mp",
    marketplace: "mp",
  });
}

/** The options `token` and `note` of `demo`, with what the user saved for `token`. */
function tokenOptions(token?: unknown): OwnedOptions {
  return demoOptions(
    { token: TOKEN, note: NOTE_OPTION },
    token === undefined ? undefined : { kind: "values", values: new Map([["token", token]]) },
  );
}

/** `tokenOptions` with a sensitive `token`. */
function secretOptions(token?: unknown): OwnedOptions {
  return demoOptions(
    { token: { ...TOKEN, sensitive: true }, note: NOTE_OPTION },
    token === undefined ? undefined : { kind: "values", values: new Map([["token", token]]) },
  );
}

/** The option `note` of `demo`, beside a saved `token` that it does not declare and that is too long. */
const LONG_UNDECLARED = demoOptions(
  { note: NOTE_OPTION },
  { kind: "values", values: new Map([["token", "漢".repeat(50_000)]]) },
);

/** The facts of `demo`, whose servers `keyed`, `noted`, and `plain` name an option or none. */
function factsWith(options: OwnedOptions): OwnerServerFacts {
  return {
    servers: {
      kind: "recorded",
      servers: [
        { name: "keyed", config: { command: "srv", args: ["${user_config.token}"] } },
        { name: "noted", config: { command: "srv", args: ["${user_config.note}"] } },
        { name: "plain", config: { command: "srv" } },
      ],
      bundle: false,
    },
    options,
    ...PLACE,
  };
}

/** One scope's file in the shape the sync takes, with one answer for every owner. */
function userScope(
  filePath: string,
  facts: OwnerServerFacts | undefined,
): Parameters<typeof syncWithheldOptionServers>[0] {
  return { scope: "user", cwd: "/work", filePath, env: {}, factsOf: () => facts };
}

async function adapterFile(t: TestContext, text?: string): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "mcp-option-withhold-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const filePath = path.join(dir, "mcp-adapter.json");
  if (text !== undefined) {
    await writeFile(filePath, text);
  }

  return filePath;
}

function configText(servers: Record<string, unknown>): string {
  return `${JSON.stringify({ mcpServers: servers }, null, 2)}\n`;
}

async function fileIdentity(filePath: string): Promise<readonly bigint[]> {
  const stats = await stat(filePath, { bigint: true });
  return [stats.ino, stats.mtimeNs];
}

const HELD = { ...MARKER, withheld: {} };

// The process variable of the option `team` of `demo@mp` in the user scope.
const TEAM_VARIABLE = "PI_CLAUDE_MARKETPLACE_OPTION_7ad9607a93ebd10b";
const TEAM = `\${${TEAM_VARIABLE}}`;

/** The option `team` of `demo`, whose value is `value`. */
function teamOption(value: string) {
  return { type: "string", title: "Team", description: "The team.", default: value } as const;
}

/** The facts of `demo` with one remote server, whose header names the option `team`. */
function webFacts(options: OwnedOptions): OwnerServerFacts {
  const config = {
    type: "http",
    url: "https://acme.example/mcp",
    headers: { "X-Team": "${user_config.team}" },
  };
  return {
    servers: { kind: "recorded", servers: [{ name: "web", config }], bundle: false },
    options,
    ...PLACE,
  };
}

/** The entry of the remote server of `demo`, its fields in the order of a stage. */
function remoteEntry({
  headers = { "X-Team": TEAM },
  httpTransport,
  auth,
  authLeftOut,
  ...userFields
}: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return {
    url: "https://acme.example/mcp",
    headers,
    ...(httpTransport !== undefined && { httpTransport }),
    ...(auth !== undefined && { auth }),
    directTools: "search",
    toolPrefix: "mcp",
    ...userFields,
    _piClaudeMarketplace: { ...MARKER, ...(authLeftOut !== undefined && { authLeftOut }) },
  };
}

/** The running entry that a stage writes for a server of `demo` in place of `previous`. */
function stagedInPlaceOf(previous: unknown): Record<string, unknown> {
  const { stamped } = stampServers({
    servers: { keyed: { type: "http", url: "https://acme.example/mcp" } },
    pluginName: "demo",
    marketplaceName: "mp",
    substitution: {
      pluginRoot: "/plugin",
      pluginData: "/data",
      projectDir: undefined,
      env: {},
      options: undefined,
    },
    encoder: adapterFieldEncoder(new Map(), () => assert.fail("no value here names a secret")),
    previous: { keyed: previous },
    keptOverrides: {},
  });
  return stamped.keyed as Record<string, unknown>;
}

/** The staged entry with this `disabled` field and this `withheld` marker member, or without. */
function keyedEntry(state: {
  readonly disabled?: boolean;
  readonly withheld?: Readonly<Record<string, unknown>>;
}): Record<string, unknown> {
  const { disabled, withheld } = state;
  return {
    url: "https://acme.example/mcp",
    directTools: "search",
    toolPrefix: "mcp",
    requestTimeoutMs: 300_000,
    openUi: false,
    ...(disabled !== undefined && { disabled }),
    _piClaudeMarketplace: {
      ...MARKER,
      defaultFields: { requestTimeoutMs: 300_000, openUi: false },
      ...(withheld !== undefined && { withheld }),
    },
  };
}

// What the user, a load, and a command that writes the entry again do to it.
// "update" stands for update and reinstall, and "toggle" for a disable and
// enable of the plugin, which keeps only the user's own fields in between.
const ENTRY_STEPS = {
  "user disables": (previous) => ({ ...previous, disabled: true }),
  "user enables": ({ disabled: _disabled, ...previous }) => previous,
  "user writes disabled false": (previous) => ({ ...previous, disabled: false }),
  "load holds back": (previous) => withHeldBackState(previous, true),
  "load releases": (previous) => withHeldBackState(previous, false),
  "held-back update": (previous) => withHeldBackState(stagedInPlaceOf(previous), true),
  "running update": (previous) => withHeldBackState(stagedInPlaceOf(previous), false),
  "held-back toggle": (previous) =>
    withHeldBackState(stagedInPlaceOf(userCarriedFields(previous)), true),
  "running toggle": (previous) =>
    withHeldBackState(stagedInPlaceOf(userCarriedFields(previous)), false),
} satisfies Readonly<Record<string, (previous: Readonly<Record<string, unknown>>) => unknown>>;

const HELD_BACK = { disabled: true, withheld: {} };

describe("withHeldBackState", () => {
  for (const { title, entry, heldBack, state } of [
    {
      title: "holds back an entry with pi-mcp-adapter's own disabled field",
      entry: { command: "srv", _piClaudeMarketplace: MARKER },
      heldBack: true,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: HELD },
    },
    {
      title: "keeps the entry's own disabled false in its marker",
      entry: { command: "srv", disabled: false, url: "u", _piClaudeMarketplace: MARKER },
      heldBack: true,
      state: {
        command: "srv",
        url: "u",
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, withheld: { disabled: false } },
      },
    },
    {
      title: "holds back again an entry that the user enabled",
      entry: { command: "srv", _piClaudeMarketplace: HELD },
      heldBack: true,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: HELD },
    },
    {
      title: "keeps the form of an entry that the user disabled",
      entry: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
      heldBack: true,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
    },
    {
      title: "leaves disabled an entry that the user disabled",
      entry: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
      heldBack: false,
      state: { command: "srv", disabled: true, _piClaudeMarketplace: MARKER },
    },
    {
      title: "releases an entry and keeps the other members of its marker",
      entry: {
        command: "srv",
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, defaultFields: { lifecycle: "lazy" }, withheld: {} },
      },
      heldBack: false,
      state: {
        command: "srv",
        _piClaudeMarketplace: { ...MARKER, defaultFields: { lifecycle: "lazy" } },
      },
    },
    {
      title: "puts back the entry's own disabled false",
      entry: {
        command: "srv",
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, withheld: { disabled: false } },
      },
      heldBack: false,
      state: { command: "srv", disabled: false, _piClaudeMarketplace: MARKER },
    },
    {
      title: "leaves a value that is not an object",
      entry: "text",
      heldBack: true,
      state: "text",
    },
    {
      title: "leaves an entry with no marker",
      entry: { command: "srv" },
      heldBack: true,
      state: { command: "srv" },
    },
    {
      title: "leaves an entry whose marker holds a withheld member of another shape",
      entry: { command: "srv", _piClaudeMarketplace: { ...MARKER, withheld: [] } },
      heldBack: true,
      state: { command: "srv", _piClaudeMarketplace: { ...MARKER, withheld: [] } },
    },
  ]) {
    test(`D-PO1-05: ${title}`, () => {
      // arrange
      const expectedText = JSON.stringify(state);

      // act
      const next = withHeldBackState(entry, heldBack);

      // assert
      assert.strictEqual(JSON.stringify(next), expectedText);
    });
  }

  for (const { title, steps } of [
    {
      title: "a held-back server that the user enables is held back again and then runs",
      steps: [
        ["load holds back", HELD_BACK],
        ["user enables", { withheld: {} }],
        ["load holds back", HELD_BACK],
        ["load releases", {}],
      ],
    },
    {
      title: "a held-back server that the user enables runs when its option has a value by then",
      steps: [
        ["load holds back", HELD_BACK],
        ["user enables", { withheld: {} }],
        ["load releases", {}],
      ],
    },
    {
      title: "a server that the user disabled before the hold stays disabled",
      steps: [
        ["user disables", { disabled: true }],
        ["load holds back", { disabled: true }],
        ["load releases", { disabled: true }],
      ],
    },
    {
      title: "a server that the user disabled and then enabled runs after the hold",
      steps: [
        ["user disables", { disabled: true }],
        ["load holds back", { disabled: true }],
        ["user enables", {}],
        ["load holds back", HELD_BACK],
        ["load releases", {}],
      ],
    },
    {
      title: "a disabled false of the user comes back",
      steps: [
        ["user writes disabled false", { disabled: false }],
        ["load holds back", { disabled: true, withheld: { disabled: false } }],
        ["load releases", { disabled: false }],
      ],
    },
    {
      title: "an update after the user enabled a held-back server leaves it enabled",
      steps: [
        ["load holds back", HELD_BACK],
        ["user enables", { withheld: {} }],
        ["held-back update", HELD_BACK],
        ["running update", {}],
      ],
    },
    {
      title: "an update of a held-back server that nobody disabled leaves it enabled",
      steps: [
        ["load holds back", HELD_BACK],
        ["running update", {}],
      ],
    },
    {
      title: "an update of a server that the user disabled leaves it disabled",
      steps: [
        ["user disables", { disabled: true }],
        ["load holds back", { disabled: true }],
        ["held-back update", { disabled: true }],
        ["running update", { disabled: true }],
      ],
    },
    {
      title: "an update keeps the disabled false that a hold covers",
      steps: [
        ["user writes disabled false", { disabled: false }],
        ["load holds back", { disabled: true, withheld: { disabled: false } }],
        ["held-back update", { disabled: true, withheld: { disabled: false } }],
        ["running update", { disabled: false }],
      ],
    },
    {
      title: "a toggle after the user enabled a held-back server leaves it enabled",
      steps: [
        ["load holds back", HELD_BACK],
        ["user enables", { withheld: {} }],
        ["held-back toggle", HELD_BACK],
        ["running toggle", {}],
      ],
    },
    {
      title: "a toggle of a server that the user disabled leaves it disabled",
      steps: [
        ["user disables", { disabled: true }],
        ["load holds back", { disabled: true }],
        ["held-back toggle", { disabled: true }],
        ["running toggle", { disabled: true }],
      ],
    },
  ] satisfies ReadonlyArray<{
    title: string;
    steps: ReadonlyArray<
      readonly [step: keyof typeof ENTRY_STEPS, state: Parameters<typeof keyedEntry>[0]]
    >;
  }>) {
    test(`D-PO1-05: ${title}`, () => {
      // arrange
      const expectedEntries = steps.map(([, state]) => keyedEntry(state));

      // act
      const entries: Record<string, unknown>[] = [];
      for (const [step] of steps) {
        const previous = entries.at(-1) ?? stagedInPlaceOf(undefined);
        entries.push(ENTRY_STEPS[step](previous) as Record<string, unknown>);
      }

      // assert
      assert.deepStrictEqual(entries, expectedEntries);
    });
  }
});

/** The entry of a server of `demo` whose argument is `arg`. */
function entry(arg: string, held = false): Record<string, unknown> {
  return {
    command: "srv",
    args: [arg],
    ...(held && { disabled: true }),
    _piClaudeMarketplace: held ? HELD : MARKER,
  };
}

const UNREADABLE_SERVERS: OwnerServerFacts["servers"] = { kind: "unreadable" };

describe("syncWithheldOptionServers", () => {
  test("D-PO1-05: holds back the server whose option lost its value and leaves the plugin's others", async (t) => {
    // arrange
    const filePath = await adapterFile(
      t,
      configText({
        plugin_demo_keyed_: entry(OPTION),
        plugin_demo_noted_: entry(NOTE),
        plugin_demo_plain_: entry("--x"),
      }),
    );

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(
      await readFile(filePath, "utf8"),
      configText({
        plugin_demo_keyed_: entry(OPTION, true),
        plugin_demo_noted_: entry(NOTE),
        plugin_demo_plain_: entry("--x"),
      }),
    );
  });

  for (const { title, facts, env } of [
    {
      title: "holds a value that does not fit",
      facts: factsWith(tokenOptions({ a: 1 })),
      env: {},
    },
    {
      title: "holds a home path at the start of an argument",
      facts: factsWith(tokenOptions("~/tool")),
      env: {},
    },
    {
      title: "holds a variable that is set to a home path",
      facts: factsWith(tokenOptions("${PI_CM_TOOLS}")),
      env: { PI_CM_TOOLS: "~/tools" },
    },
    {
      title: "is a saved secret with a home path (D-PO5-01)",
      facts: factsWith(secretOptions("~/dummy-value-7")),
      env: {},
    },
    {
      title: "is a missing secret (D-PO4-04)",
      facts: factsWith(secretOptions()),
      env: {},
    },
    {
      title: "belongs to a record that does not parse",
      facts: factsWith({ ...demoOptions({}), unreadable: true }),
      env: {},
    },
  ]) {
    test(`D-PO1-05: holds back a server whose option ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ plugin_demo_keyed_: entry(OPTION) }));

      // act
      await syncWithheldOptionServers({ ...userScope(filePath, facts), env });

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ plugin_demo_keyed_: entry(OPTION, true) }),
      );
    });
  }

  for (const { title, left, remains } of [
    { title: "without a field of the user", left: entry(OPTION), remains: {} },
    { title: "that it held back before", left: entry(OPTION, true), remains: {} },
    {
      title: "that the user disabled, but for its off state,",
      left: { ...entry(OPTION), disabled: true },
      remains: { plugin_demo_keyed_: { disabled: true } },
    },
  ]) {
    test(`D-PO5-03: takes the entry ${title} out once its argument names a saved secret, and a second run writes nothing`, async (t) => {
      // arrange
      const plain = entry("--x");
      const filePath = await adapterFile(
        t,
        configText({ plugin_demo_keyed_: left, plugin_demo_plain_: plain }),
      );
      const scope = userScope(filePath, factsWith(secretOptions("dummy-value-7")));

      // act
      await syncWithheldOptionServers(scope);
      const synced = { text: await readFile(filePath, "utf8"), file: await fileIdentity(filePath) };
      await syncWithheldOptionServers(scope);

      // assert
      assert.deepStrictEqual(JSON.parse(synced.text), {
        mcpServers: { plugin_demo_plain_: plain, ...remains },
      });
      assert.deepStrictEqual(await fileIdentity(filePath), synced.file);
    });
  }

  for (const { title, options } of [
    { title: "a saved secret", options: secretOptions("dummy-value-7") },
    { title: "a value that is no secret", options: tokenOptions("abc") },
    { title: "no value", options: secretOptions() },
  ]) {
    test(`D-PO5-03: makes no entry for a server whose argument names an option with ${title}`, async (t) => {
      // arrange
      const text = configText({ mine: { command: "mine" } });
      const filePath = await adapterFile(t, text);

      // act
      await syncWithheldOptionServers(userScope(filePath, factsWith(options)));

      // assert
      assert.strictEqual(await readFile(filePath, "utf8"), text);
    });
  }

  test("D-PO5-03 / AFILE-02: leaves an entry with a malformed marker member although its argument names a saved secret", async (t) => {
    // arrange
    const text = configText({
      plugin_demo_keyed_: { ...entry(OPTION), _piClaudeMarketplace: { ...MARKER, withheld: 1 } },
    });
    const filePath = await adapterFile(t, text);

    // act
    await syncWithheldOptionServers(userScope(filePath, factsWith(secretOptions("dummy-value-7"))));

    // assert
    assert.strictEqual(await readFile(filePath, "utf8"), text);
  });

  test("D-PO1-05: releases a server whose option got a value, and writes nothing when it runs again", async (t) => {
    // arrange
    const filePath = await adapterFile(t, configText({ plugin_demo_keyed_: entry(OPTION, true) }));
    const scope = userScope(filePath, factsWith(tokenOptions("abc")));

    // act
    await syncWithheldOptionServers(scope);
    const released = { text: await readFile(filePath, "utf8"), file: await fileIdentity(filePath) };
    await syncWithheldOptionServers(scope);

    // assert
    assert.strictEqual(released.text, configText({ plugin_demo_keyed_: entry(OPTION) }));
    assert.deepStrictEqual(await fileIdentity(filePath), released.file);
  });

  for (const { title, servers, facts } of [
    {
      title: "a server that it already holds back",
      servers: { plugin_demo_keyed_: entry(OPTION, true) },
      facts: factsWith(tokenOptions()),
    },
    {
      title: "a held-back entry whose owner has no record",
      servers: { plugin_demo_keyed_: entry(OPTION, true) },
      facts: undefined,
    },
    {
      title: "an entry with no marker and an entry that is not an object",
      servers: { plugin_demo_keyed_: { command: "srv", args: [OPTION] }, odd: "text" },
      facts: factsWith(tokenOptions()),
    },
    {
      title: "a plugin that declares no options",
      servers: { plugin_demo_keyed_: entry("${user_config.token}") },
      facts: factsWith(demoOptions(undefined)),
    },
  ]) {
    test(`D-PO1-05: writes nothing for ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText(servers));
      const before = await fileIdentity(filePath);

      // act
      const notices = await syncWithheldOptionServers(userScope(filePath, facts));

      // assert
      assert.deepStrictEqual(notices, []);
      assert.deepStrictEqual(await fileIdentity(filePath), before);
    });
  }

  for (const { title, key, facts, arg, heldBefore, heldAfter } of [
    {
      title: "holds back an entry that names an option while a required one has no value",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions() },
      arg: NOTE,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names an option while a saved value does not fit",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions({ a: 1 }) },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names a saved secret (D-PO4-04)",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: secretOptions("dummy-value-7") },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "keeps back an entry that names a secret that is saved by now (D-PO4-04)",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: secretOptions("dummy-value-7") },
      arg: OPTION,
      heldBefore: true,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names an option of a record that does not parse",
      key: "plugin_demo_keyed_",
      facts: {
        servers: UNREADABLE_SERVERS,
        options: { ...demoOptions({}), unreadable: true as const },
      },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an entry that names an option that the plugin does not declare",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: demoOptions({ note: NOTE_OPTION }) },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "leaves an entry that names a good option beside a refused undeclared key",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: LONG_UNDECLARED },
      arg: NOTE,
      heldBefore: false,
      heldAfter: false,
    },
    {
      title: "holds back an entry that names a refused undeclared key",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: LONG_UNDECLARED },
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "leaves an entry that names no option",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions() },
      arg: "--x",
      heldBefore: false,
      heldAfter: false,
    },
    {
      title: "releases an entry once every option has a value",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions("abc") },
      arg: OPTION,
      heldBefore: true,
      heldAfter: false,
    },
    {
      title:
        "keeps back an entry whose argument starts with a path under the user's home (D-PG10-11)",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions("~/tool") },
      arg: OPTION,
      heldBefore: true,
      heldAfter: true,
    },
    {
      title: "releases an entry with such a path inside its argument (D-PG10-11)",
      key: "plugin_demo_keyed_",
      facts: { servers: UNREADABLE_SERVERS, options: tokenOptions("~/tool") },
      arg: `--at=${OPTION}`,
      heldBefore: true,
      heldAfter: false,
    },
    {
      title: "holds back an entry of a server that the record does not name",
      key: "plugin_demo_other_",
      facts: factsWith(tokenOptions()),
      arg: OPTION,
      heldBefore: false,
      heldAfter: true,
    },
  ]) {
    test(`UF-1 / D-PO1-05: with no declared server to judge, ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ [key]: entry(arg, heldBefore) }));

      // act
      await syncWithheldOptionServers(userScope(filePath, { ...facts, ...PLACE }));

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ [key]: entry(arg, heldAfter) }),
      );
    });
  }

  test("D-PO1-05: a value that arrives or is lost gives the bytes that a stage with it or without it writes", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-option-withhold-stage-");
    const locations = locationsFor("user", cwd);
    const stagedBytes = async (options: OwnedOptions): Promise<string> => {
      await rm(locations.mcpAdapterJsonPath, { force: true });
      await commitPreparedMcp(
        await prepareStageMcpServers({
          locations,
          cwd,
          marketplaceName: "mp",
          pluginName: "demo",
          prefix: "demo",
          pluginRoot: path.join(cwd, "demo"),
          pluginData: path.join(cwd, "data"),
          env: {},
          options,
          servers: { keyed: { command: "srv", args: ["${user_config.token}"] } },
        }),
      );
      return readFile(locations.mcpAdapterJsonPath, "utf8");
    };

    const syncedBytes = async (options: OwnedOptions): Promise<string> => {
      await syncWithheldOptionServers(userScope(locations.mcpAdapterJsonPath, factsWith(options)));
      return readFile(locations.mcpAdapterJsonPath, "utf8");
    };

    const running = await stagedBytes(tokenOptions("abc"));
    const heldBack = await stagedBytes(tokenOptions());

    // act
    const arrived = await syncedBytes(tokenOptions("abc"));
    const lost = await syncedBytes(tokenOptions());

    // assert
    assert.notStrictEqual(heldBack, running);
    assert.deepStrictEqual({ arrived, lost }, { arrived: running, lost: heldBack });
  });

  for (const { title, team, before, after } of [
    {
      title: "an option with a text leaves the table's auth",
      team: "blue",
      before: remoteEntry({ auth: "oauth" }),
      after: remoteEntry({ auth: "oauth" }),
    },
    {
      title: "an option with a text adds no auth that the user removed",
      team: "blue",
      before: remoteEntry({}),
      after: remoteEntry({}),
    },
    {
      title: "an option with a text leaves the user's auth",
      team: "blue",
      before: remoteEntry({ auth: "bearer" }),
      after: remoteEntry({ auth: "bearer" }),
    },
    {
      title: "an option that got a text puts back the auth that was left out",
      team: "blue",
      before: remoteEntry({ authLeftOut: true }),
      after: remoteEntry({ auth: "oauth" }),
    },
    {
      title: "an option that got a text leaves the oauth that the user put back",
      team: "blue",
      before: remoteEntry({ auth: "oauth", authLeftOut: true }),
      after: remoteEntry({ auth: "oauth" }),
    },
    {
      title: "an option that got a text leaves the auth that the user set meanwhile",
      team: "blue",
      before: remoteEntry({ auth: false, authLeftOut: true }),
      after: remoteEntry({ auth: false }),
    },
    {
      title: "an option that lost its text takes the table's auth out",
      team: "",
      before: remoteEntry({ auth: "oauth" }),
      after: remoteEntry({ authLeftOut: true }),
    },
    {
      title: "an option with no text notes nothing for an auth that the user removed",
      team: "",
      before: remoteEntry({}),
      after: remoteEntry({}),
    },
    {
      title: "an option with no text leaves the user's auth",
      team: "",
      before: remoteEntry({ auth: { provider: "github" } }),
      after: remoteEntry({ auth: { provider: "github" } }),
    },
    {
      title: "an option with no text keeps auth left out",
      team: "",
      before: remoteEntry({ authLeftOut: true }),
      after: remoteEntry({ authLeftOut: true }),
    },
    {
      title: "an option with no text leaves the oauth that the user put back",
      team: "",
      before: remoteEntry({ auth: "oauth", authLeftOut: true }),
      after: remoteEntry({ auth: "oauth", authLeftOut: true }),
    },
    {
      title: "an option with no text leaves the auth that the user set meanwhile",
      team: "",
      before: remoteEntry({ auth: "bearer", authLeftOut: true }),
      after: remoteEntry({ auth: "bearer", authLeftOut: true }),
    },
    {
      title: "an Authorization header that the user added gets no auth beside it",
      team: "blue",
      before: remoteEntry({
        authLeftOut: true,
        headers: { "X-Team": TEAM, Authorization: "Bearer x" },
      }),
      after: remoteEntry({ headers: { "X-Team": TEAM, Authorization: "Bearer x" } }),
    },
    {
      title: "a header that a shell variable leaves blank gets no auth beside it",
      team: "blue",
      before: remoteEntry({
        authLeftOut: true,
        headers: { "X-Team": TEAM, "X-Org": "${PI_CM_UNSET}" },
      }),
      after: remoteEntry({ headers: { "X-Team": TEAM, "X-Org": "${PI_CM_UNSET}" } }),
    },
    {
      title: "headers that name no option change nothing",
      team: "blue",
      before: remoteEntry({ authLeftOut: true, headers: { "X-Team": "core" } }),
      after: remoteEntry({ authLeftOut: true, headers: { "X-Team": "core" } }),
    },
    {
      title: "the auth of an sse server comes back after its transport",
      team: "blue",
      before: remoteEntry({ authLeftOut: true, httpTransport: "sse" }),
      after: remoteEntry({ auth: "oauth", httpTransport: "sse" }),
    },
    {
      title: "the user's caFile and timeout stay when auth changes",
      team: "",
      before: remoteEntry({ auth: "oauth", caFile: "/etc/ca.pem", requestTimeoutMs: 5000 }),
      after: remoteEntry({ authLeftOut: true, caFile: "/etc/ca.pem", requestTimeoutMs: 5000 }),
    },
    {
      title: "a member of another shape leaves the entry as it is",
      team: "blue",
      before: remoteEntry({ authLeftOut: "yes" }),
      after: remoteEntry({ authLeftOut: "yes" }),
    },
  ]) {
    test(`D-PO1-06: ${title}, and a second run writes nothing`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ plugin_demo_web_: before }));
      const scope = userScope(filePath, webFacts(demoOptions({ team: teamOption(team) })));

      // act
      await syncWithheldOptionServers(scope);
      const first = { text: await readFile(filePath, "utf8"), file: await fileIdentity(filePath) };
      await syncWithheldOptionServers(scope);

      // assert
      assert.strictEqual(first.text, configText({ plugin_demo_web_: after }));
      assert.deepStrictEqual(await fileIdentity(filePath), first.file);
    });
  }

  for (const { title, before } of [
    { title: "a running entry", before: remoteEntry({ auth: "oauth" }) },
    {
      title: "an entry that is held back already",
      before: {
        ...remoteEntry({ auth: "oauth", disabled: true }),
        _piClaudeMarketplace: { ...MARKER, withheld: {} },
      },
    },
  ]) {
    test(`D-PO1-06: takes auth out of ${title} whose option lost its value, although Pi's process still holds the old one`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ plugin_demo_web_: before }));

      // act
      await syncWithheldOptionServers({
        ...userScope(filePath, webFacts(demoOptions({ team: TOKEN }))),
        env: { [TEAM_VARIABLE]: "old" },
      });

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({
          plugin_demo_web_: {
            ...remoteEntry({ disabled: true }),
            _piClaudeMarketplace: { ...MARKER, authLeftOut: true, withheld: {} },
          },
        }),
      );
    });
  }

  test("D-PO1-06 / D-PG9-14: the user's caFile stays through a hold, a release, and a new address", async (t) => {
    // arrange
    const config = { type: "http", url: "https://${user_config.token}/mcp" };
    const facts = (token?: string): OwnerServerFacts => ({
      servers: { kind: "recorded", servers: [{ name: "web", config }], bundle: false },
      options: tokenOptions(token),
      ...PLACE,
    });
    const text = configText({
      plugin_demo_web_: {
        url: `https://${OPTION}/mcp`,
        caFile: "/etc/ca.pem",
        _piClaudeMarketplace: MARKER,
      },
    });
    const filePath = await adapterFile(t, text);

    // act
    await syncWithheldOptionServers(userScope(filePath, facts()));
    const heldBack = await readFile(filePath, "utf8");
    await syncWithheldOptionServers(userScope(filePath, facts("new.example")));

    // assert
    assert.deepStrictEqual(
      { heldBack, released: await readFile(filePath, "utf8") },
      {
        heldBack: configText({
          plugin_demo_web_: {
            url: `https://${OPTION}/mcp`,
            caFile: "/etc/ca.pem",
            disabled: true,
            _piClaudeMarketplace: HELD,
          },
        }),
        released: text,
      },
    );
  });

  test("D-PO1-06: a remote server's entry has the bytes of a fresh stage after it is held back and after it is released", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-option-withhold-remote-");
    const locations = locationsFor("user", cwd);
    const web = {
      type: "http",
      url: "https://acme.example/mcp",
      headers: { "X-Token": "${user_config.token}" },
    };
    const stagedBytes = async (options: OwnedOptions): Promise<string> => {
      await rm(locations.mcpAdapterJsonPath, { force: true });
      await commitPreparedMcp(
        await prepareStageMcpServers({
          locations,
          cwd,
          marketplaceName: "mp",
          pluginName: "demo",
          prefix: "demo",
          pluginRoot: path.join(cwd, "demo"),
          pluginData: path.join(cwd, "data"),
          env: {},
          options,
          servers: { web },
        }),
      );
      return readFile(locations.mcpAdapterJsonPath, "utf8");
    };

    const syncedBytes = async (options: OwnedOptions): Promise<string> => {
      const facts = {
        servers: {
          kind: "recorded" as const,
          servers: [{ name: "web", config: web }],
          bundle: false,
        },
        options,
        ...PLACE,
      };
      await syncWithheldOptionServers(userScope(locations.mcpAdapterJsonPath, facts));
      return readFile(locations.mcpAdapterJsonPath, "utf8");
    };

    const heldBack = await stagedBytes(tokenOptions());
    const running = await stagedBytes(tokenOptions("abc"));

    // act
    const held = await syncedBytes(tokenOptions());
    const released = await syncedBytes(tokenOptions("abc"));

    // assert
    assert.deepStrictEqual({ held, released }, { held: heldBack, released: running });
    assert.deepStrictEqual(
      [heldBack, running].map((text) => text.includes('"auth": "oauth"')),
      [false, true],
    );
  });

  test("AFILE-04: reports dropped comments when it rewrites a commented file", async (t) => {
    // arrange
    const filePath = await adapterFile(
      t,
      `{\n  // mine\n  "mcp-servers": {"plugin_demo_keyed_": ${JSON.stringify(entry(OPTION))}}\n}\n`,
    );

    // act
    const notices = await syncWithheldOptionServers({
      ...userScope(filePath, factsWith(tokenOptions())),
      scope: "project",
    });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
    ]);
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), {
      "mcp-servers": { plugin_demo_keyed_: entry(OPTION, true) },
    });
  });

  test("AFILE-04: a silent run leaves a commented file unwritten", async (t) => {
    // arrange
    const text = `// mine\n${configText({ plugin_demo_keyed_: entry(OPTION) })}`;
    const filePath = await adapterFile(t, text);

    // act
    const notices = await syncWithheldOptionServers({
      ...userScope(filePath, factsWith(tokenOptions())),
      silent: true,
    });

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(filePath, "utf8"), text);
  });

  test("D-PO5-03: a silent run holds back an entry whose move would drop a field, and the next run takes it out and names the field once", async (t) => {
    // arrange
    const marker = { ...MARKER, keptOverride: { tasks: true, directTools: true } };
    const losing = { ...entry(OPTION), tasks: true, _piClaudeMarketplace: marker };
    const filePath = await adapterFile(
      t,
      configText({ plugin_demo_keyed_: losing, plugin_demo_plain_: entry(OPTION) }),
    );
    const facts = factsWith(secretOptions("dummy-value-7"));
    const [keyed] = facts.servers.kind === "recorded" ? facts.servers.servers : [];
    assert.ok(keyed !== undefined);
    const servers = [keyed, { ...keyed, name: "plain" }];
    const scope = userScope(filePath, {
      ...facts,
      servers: { kind: "recorded", servers, bundle: false },
    });

    // act
    const silent = await syncWithheldOptionServers({ ...scope, silent: true });
    const held: unknown = JSON.parse(await readFile(filePath, "utf8"));
    await syncWithheldOptionServers({ ...scope, silent: true });
    const heldAgain: unknown = JSON.parse(await readFile(filePath, "utf8"));
    const shown = await syncWithheldOptionServers(scope);
    const again = await syncWithheldOptionServers(scope);

    // assert
    assert.deepStrictEqual(silent, []);
    assert.deepStrictEqual(held, {
      mcpServers: {
        plugin_demo_keyed_: {
          ...losing,
          disabled: true,
          _piClaudeMarketplace: { ...marker, withheld: {} },
        },
      },
    });
    assert.deepStrictEqual(heldAgain, held);
    assert.deepStrictEqual(shown, [
      {
        kind: "entry-fields-dropped",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "demo",
        server: "plugin_demo_keyed_",
        fields: ["directTools"],
      },
    ]);
    assert.deepStrictEqual(again, []);
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), {
      mcpServers: {},
      _piClaudeMarketplace: {
        serverChoices: { plugin_demo_keyed_: { ...MARKER, fields: { tasks: true } } },
      },
    });
  });

  test("D-PO1-05: gives no notice and writes nothing for a missing file", async (t) => {
    // arrange
    const filePath = await adapterFile(t);

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
    await assert.rejects(stat(filePath), { code: "ENOENT" });
  });

  test("AFILE-02: leaves a file that does not parse as it is", async (t) => {
    // arrange
    const filePath = await adapterFile(t, "{ not json");

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(filePath, "utf8"), "{ not json");
  });

  test("AFILE-02: gives no notice for a path that is not a file", async (t) => {
    // arrange
    const filePath = await adapterFile(t);
    await mkdir(filePath);

    // act
    const notices = await syncWithheldOptionServers(userScope(filePath, factsWith(tokenOptions())));

    // assert
    assert.deepStrictEqual(notices, []);
  });
});

// D-PO5-02: the server `tagged` of `demo`, whose `env` names the secret `token`.
const TAGGED = { command: "srv", env: { TAG: "t-${user_config.token}" } };

/** The command that gives `tagged` its secret, with the parts and the members that differ. */
function tagCommand(
  change: Partial<SecretField> = {},
  host?: Pick<ShellHost, "execPath" | "bun" | "windows">,
): string {
  const user = locationsFor("user", "/work");
  const field: SecretField = {
    plugin: "demo@/marketplaces/mp",
    secretsFile: user.secretsJsonPath,
    configFile: user.baseConfigJsonPath,
    fieldClass: "plain",
    parts: [
      { kind: "text", text: "t-" },
      { kind: "secret", key: "token" },
    ],
    ...change,
  };
  return host === undefined
    ? secretFieldCommand(field)
    : secretFieldCommand(field, {
        ...host,
        program: "/opt/old/print-option.cjs",
        env: {},
        fileExists: () => false,
      });
}

/** The entry of `tagged` with these values of `env`. */
function taggedEntry(env: unknown, held = false): Record<string, unknown> {
  return {
    command: "srv",
    env,
    ...(held && { disabled: true }),
    _piClaudeMarketplace: held ? HELD : MARKER,
  };
}

/** The facts of `demo`, whose one server is `tagged`. */
function taggedFacts(options: OwnedOptions): OwnerServerFacts {
  return {
    servers: { kind: "recorded", servers: [{ name: "tagged", config: TAGGED }], bundle: false },
    options,
    ...PLACE,
  };
}

/** The command that gives the header of the server `web` its secret. */
function tokenHeaderCommand(): string {
  return tagCommand({
    fieldClass: "remote",
    parts: [
      { kind: "text", text: "Bearer " },
      { kind: "secret", key: "token" },
    ],
  });
}

/** The facts of `demo`, whose one server is remote and names the secret in a header. */
function tokenHeaderFacts(options: OwnedOptions): OwnerServerFacts {
  const config = {
    type: "http",
    url: "https://acme.example/mcp",
    headers: { "X-Token": "Bearer ${user_config.token}" },
  };
  return {
    servers: { kind: "recorded", servers: [{ name: "web", config }], bundle: false },
    options,
    ...PLACE,
  };
}

describe("syncWithheldOptionServers: the command of a secret", () => {
  const saved = secretOptions("dummy-value-7");
  const REFERENCE = `t-${OPTION}`;
  for (const { title, options = saved, before, after } of [
    {
      title:
        "takes the place of the option variable once the secret has a value, and the server runs",
      before: taggedEntry({ TAG: REFERENCE }, true),
      after: taggedEntry({ TAG: tagCommand() }),
    },
    {
      title: "becomes the option variable when the secret is gone, and a required one holds back",
      options: secretOptions(),
      before: taggedEntry({ TAG: tagCommand() }),
      after: taggedEntry({ TAG: REFERENCE }, true),
    },
    {
      title: "gets the path of the Node that runs Pi",
      before: taggedEntry({
        TAG: tagCommand({}, { execPath: "/opt/old node/bin/node", bun: false, windows: false }),
      }),
      after: taggedEntry({ TAG: tagCommand() }),
    },
    {
      title: "gets the path of this program",
      before: taggedEntry({ TAG: tagCommand().replace("print-option.ts", "old/print-option.cjs") }),
      after: taggedEntry({ TAG: tagCommand() }),
    },
    {
      title: "names the key that the server names",
      before: taggedEntry({ TAG: tagCommand({ parts: [{ kind: "secret", key: "note" }] }) }),
      after: taggedEntry({ TAG: tagCommand() }),
    },
    {
      title: "names the source that the plugin comes from (D-PO-06)",
      before: taggedEntry({ TAG: tagCommand({ plugin: "demo@/another/source" }) }),
      after: taggedEntry({ TAG: tagCommand() }),
    },
  ]) {
    test(`D-PO5-02: ${title}`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ plugin_demo_tagged_: before }));

      // act
      await syncWithheldOptionServers(userScope(filePath, taggedFacts(options)));

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ plugin_demo_tagged_: after }),
      );
    });
  }

  for (const { title, env, options = saved } of [
    { title: "a text of the user", env: { TAG: "mine" } },
    { title: "a command of the user", env: { TAG: "!op read op://vault/item" } },
    { title: "a value that is no text", env: { TAG: 5 } },
    { title: "an env that is no object", env: "TAG=x" },
    {
      title: "a command under a name that the plugin does not declare",
      env: { TAG: tagCommand(), MINE: tagCommand() },
    },
    {
      title: "an option variable under a name that the plugin does not declare",
      env: { TAG: tagCommand(), MINE: NOTE },
    },
    {
      title: "the command after the secret got another value",
      env: { TAG: tagCommand() },
      options: secretOptions("dummy-value-8"),
    },
  ]) {
    test(`D-PO5-02 / D-PO1-05: leaves ${title}, and writes nothing`, async (t) => {
      // arrange
      const text = configText({ plugin_demo_tagged_: taggedEntry(env) });
      const filePath = await adapterFile(t, text);
      const before = await fileIdentity(filePath);

      // act
      await syncWithheldOptionServers(userScope(filePath, taggedFacts(options)));

      // assert
      assert.strictEqual(await readFile(filePath, "utf8"), text);
      assert.deepStrictEqual(await fileIdentity(filePath), before);
    });
  }

  const optionalSecret = (token?: string): OwnedOptions =>
    demoOptions(
      { token: { ...TOKEN, required: false, sensitive: true }, note: NOTE_OPTION },
      token === undefined ? undefined : { kind: "values", values: new Map([["token", token]]) },
    );
  const REMOTE_REFERENCE = { "X-Token": `Bearer ${OPTION}` };
  const REMOTE_COMMAND = { "X-Token": tokenHeaderCommand() };
  for (const { title, token, before, after } of [
    {
      title: "a secret that arrives becomes a command, and the auth that was left out comes back",
      token: "dummy-value-7",
      before: remoteEntry({ headers: REMOTE_REFERENCE, authLeftOut: true }),
      after: remoteEntry({ headers: REMOTE_COMMAND, auth: "oauth" }),
    },
    {
      title: "a secret that is gone becomes the option variable, and takes the table's auth out",
      token: undefined,
      before: remoteEntry({ headers: REMOTE_COMMAND, auth: "oauth" }),
      after: remoteEntry({ headers: REMOTE_REFERENCE, authLeftOut: true }),
    },
    {
      title: "a secret that arrives adds no auth that the user removed",
      token: "dummy-value-7",
      before: remoteEntry({ headers: REMOTE_REFERENCE }),
      after: remoteEntry({ headers: REMOTE_COMMAND }),
    },
    {
      title: "a command gets no auth that the user removed",
      token: "dummy-value-7",
      before: remoteEntry({ headers: REMOTE_COMMAND }),
      after: remoteEntry({ headers: REMOTE_COMMAND }),
    },
    {
      title: "a header that the user wrote stays, and so does the auth that was left out",
      token: "dummy-value-7",
      before: remoteEntry({ headers: { "X-Token": "mine" }, authLeftOut: true }),
      after: remoteEntry({ headers: { "X-Token": "mine" }, authLeftOut: true }),
    },
    {
      title: "a header that the user added stays beside the command",
      token: "dummy-value-7",
      before: remoteEntry({ headers: { ...REMOTE_REFERENCE, "X-Mine": "m" }, authLeftOut: true }),
      after: remoteEntry({ headers: { ...REMOTE_COMMAND, "X-Mine": "m" }, auth: "oauth" }),
    },
  ]) {
    test(`D-PO5-01 / D-PO1-06: ${title}, and a second run writes nothing`, async (t) => {
      // arrange
      const filePath = await adapterFile(t, configText({ plugin_demo_web_: before }));
      const scope = userScope(filePath, tokenHeaderFacts(optionalSecret(token)));

      // act
      await syncWithheldOptionServers(scope);
      const first = { text: await readFile(filePath, "utf8"), file: await fileIdentity(filePath) };
      await syncWithheldOptionServers(scope);

      // assert
      assert.strictEqual(first.text, configText({ plugin_demo_web_: after }));
      assert.deepStrictEqual(await fileIdentity(filePath), first.file);
    });
  }

  for (const { title, token, heldBefore, heldAfter } of [
    {
      title: "releases a header command whose secret has a value",
      token: "dummy-value-7",
      heldBefore: true,
      heldAfter: false,
    },
    {
      title: "holds back a header command whose secret has no value",
      token: undefined,
      heldBefore: false,
      heldAfter: true,
    },
  ]) {
    test(`UF-1 / D-PO5-01: with no declared server to judge, ${title}`, async (t) => {
      // arrange
      const entryOf = (held: boolean): Record<string, unknown> => ({
        ...remoteEntry({
          headers: REMOTE_COMMAND,
          auth: "oauth",
          ...(held && { disabled: true }),
        }),
        _piClaudeMarketplace: held ? HELD : MARKER,
      });
      const filePath = await adapterFile(t, configText({ plugin_demo_web_: entryOf(heldBefore) }));
      const facts = {
        ...tokenHeaderFacts(optionalSecret(token)),
        servers: UNREADABLE_SERVERS,
      };

      // act
      await syncWithheldOptionServers(userScope(filePath, facts));

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ plugin_demo_web_: entryOf(heldAfter) }),
      );
    });
  }

  const noteVariable = NOTE.slice(2, -1);
  for (const { title, facts, tag, heldBefore, heldAfter } of [
    {
      title: "releases a command whose secret has a value",
      facts: { ...taggedFacts(saved), servers: UNREADABLE_SERVERS },
      tag: tagCommand(),
      heldBefore: true,
      heldAfter: false,
    },
    {
      title: "holds back a command whose secret has no value",
      facts: {
        ...taggedFacts(
          demoOptions({ token: { ...TOKEN, required: false, sensitive: true }, note: NOTE_OPTION }),
        ),
        servers: UNREADABLE_SERVERS,
      },
      tag: tagCommand(),
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back a command of the same plugin from another source (D-PO-06)",
      facts: { ...taggedFacts(saved), servers: UNREADABLE_SERVERS },
      tag: tagCommand({ plugin: "demo@/another/source" }),
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "releases a command whose other option has a variable",
      facts: { ...taggedFacts(saved), servers: UNREADABLE_SERVERS },
      tag: tagCommand({
        parts: [
          { kind: "variable", name: "HOST" },
          { kind: "option", name: noteVariable },
        ],
      }),
      heldBefore: true,
      heldAfter: false,
    },
    {
      title: "holds back a command whose other option has no variable",
      facts: { ...taggedFacts(saved), servers: UNREADABLE_SERVERS },
      tag: tagCommand({ parts: [{ kind: "option", name: TEAM_VARIABLE }] }),
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "holds back an option variable of a secret while the data folder is refused (NFR-10)",
      facts: { ...taggedFacts(saved), pluginData: undefined },
      tag: REFERENCE,
      heldBefore: false,
      heldAfter: true,
    },
    {
      title: "leaves an old command while the data folder is refused (NFR-10)",
      facts: { ...taggedFacts(saved), pluginData: undefined },
      tag: tagCommand({}, { execPath: "/old/node", bun: false, windows: false }),
      heldBefore: false,
      heldAfter: false,
    },
  ] satisfies readonly {
    readonly title: string;
    readonly facts: OwnerServerFacts;
    readonly tag: string;
    readonly heldBefore: boolean;
    readonly heldAfter: boolean;
  }[]) {
    test(`UF-1 / D-PO5-02: with no declared server to judge, ${title}, and changes no text`, async (t) => {
      // arrange
      const filePath = await adapterFile(
        t,
        configText({ plugin_demo_tagged_: taggedEntry({ TAG: tag }, heldBefore) }),
      );

      // act
      await syncWithheldOptionServers(userScope(filePath, facts));

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        configText({ plugin_demo_tagged_: taggedEntry({ TAG: tag }, heldAfter) }),
      );
    });
  }

  for (const { title, config } of [
    {
      title: "a command server",
      config: {
        command: "srv",
        args: ["${CLAUDE_PLUGIN_ROOT}/${user_config.note}"],
        env: {
          TAG: "${PI_CM_HOST}${PI_CM_PORT:-80}${CLAUDE_PROJECT_DIR}${user_config.note}${user_config.token}",
          NOTE: "${user_config.note}",
        },
      },
    },
    {
      title: "a remote server, its auth among them",
      config: {
        type: "http",
        url: "https://acme.example/${user_config.note}",
        headers: {
          "X-Token": "Bearer ${user_config.token}",
          "X-Host": "${PI_CM_HOST}",
          "X-Note": "${user_config.note}",
        },
      },
    },
  ]) {
    test(`D-PO5-02: gives the bytes that a stage of ${title} with the secret or without it writes, and writes nothing after a stage`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "mcp-option-withhold-secret-");
      const locations = locationsFor("project", cwd);
      const folders = { pluginRoot: path.join(cwd, "demo"), pluginData: path.join(cwd, "data") };
      const env = { PI_CM_HOST: "north" };
      const stagedBytes = async (options: OwnedOptions): Promise<string> => {
        await rm(locations.mcpAdapterJsonPath, { force: true });
        await commitPreparedMcp(
          await prepareStageMcpServers({
            locations,
            cwd,
            marketplaceName: "mp",
            pluginName: "demo",
            prefix: "demo",
            ...folders,
            env,
            options,
            servers: { tagged: config },
          }),
        );
        return readFile(locations.mcpAdapterJsonPath, "utf8");
      };

      const syncedBytes = async (options: OwnedOptions): Promise<string> => {
        const facts: OwnerServerFacts = {
          servers: { kind: "recorded", servers: [{ name: "tagged", config }], bundle: false },
          options,
          scope: "project",
          ...folders,
        };
        await syncWithheldOptionServers({
          scope: "project",
          cwd,
          filePath: locations.mcpAdapterJsonPath,
          env,
          factsOf: () => facts,
        });
        return readFile(locations.mcpAdapterJsonPath, "utf8");
      };

      const running = await stagedBytes(saved);
      const heldBack = await stagedBytes(secretOptions());
      const staged = await fileIdentity(locations.mcpAdapterJsonPath);

      // act
      const unchanged = await syncedBytes(secretOptions());
      const afterFirstSync = await fileIdentity(locations.mcpAdapterJsonPath);
      const arrived = await syncedBytes(saved);
      const afterArrival = await fileIdentity(locations.mcpAdapterJsonPath);
      await syncedBytes(saved);
      const afterSecondSync = await fileIdentity(locations.mcpAdapterJsonPath);
      const lost = await syncedBytes(secretOptions());

      // assert
      assert.deepStrictEqual(
        { unchanged, arrived, lost },
        { unchanged: heldBack, arrived: running, lost: heldBack },
      );
      assert.deepStrictEqual([afterFirstSync, afterSecondSync], [staged, afterArrival]);
      assert.strictEqual(running.includes("dummy-value-7"), false);
    });
  }
});
