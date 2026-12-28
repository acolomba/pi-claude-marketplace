import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { secretFieldCommand } from "../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import { createSecretValues } from "../../extensions/pi-claude-marketplace/orchestrators/secret-values.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, savedKey, stateFor } from "./scope-state-seeds.ts";

import type { SecretsFile } from "../../extensions/pi-claude-marketplace/domain/option-stores.ts";
import type { SavedPluginOptions } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { SecretValuesDependencies } from "../../extensions/pi-claude-marketplace/orchestrators/secret-values.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";

const CWD = "/work/project";

// The folders of two marketplaces, which are two sources.
const FIRST = "/marketplaces/first";
const SECOND = "/marketplaces/second";

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

/** A record that declares the sensitive options `token` and `pin` and the plain option `mode`. */
function secretRecord(enabled = true): PluginInstallRecord {
  const option = { type: "string", title: "Option", description: "An option." };
  return {
    ...pluginRecord("/plugins/demo", enabled),
    userConfig: {
      token: { ...option, sensitive: true },
      pin: { ...option, sensitive: true, default: "of-the-manifest" },
      mode: option,
    },
  };
}

/** What the secrets file holds for a plugin that has nothing in `claude-plugins.json`. */
function secrets(values: Readonly<Record<string, string>>): SavedPluginOptions {
  return { ...NOTHING_SAVED, secrets: { kind: "values", values: new Map(Object.entries(values)) } };
}

/** What `claude-plugins.json` holds for a plugin that has nothing in the secrets file. */
function configValues(values: Readonly<Record<string, string>>): SavedPluginOptions {
  return { kind: "values", values: new Map(Object.entries(values)) };
}

/** What the user has now: the records of each scope, and the saved values by the key of their owner. */
interface UserFiles {
  states: Partial<Record<Scope, ExtensionState>>;
  saved: Readonly<Record<string, SavedPluginOptions>>;
}

/** The secrets file that gives the secrets of `saved`. */
function secretsFileOf(saved: UserFiles["saved"]): SecretsFile {
  const entries = Object.entries(saved).flatMap(([key, { secrets: stored }]) =>
    stored?.kind === "values" ? [[key, { options: Object.fromEntries(stored.values) }]] : [],
  );
  return { kind: "read", content: { pluginSecrets: Object.fromEntries(entries) as unknown } };
}

/** The reads of `files`, where a scope without records cannot be read. */
function readsOf(files: UserFiles): SecretValuesDependencies {
  return {
    loadSecretsFile: () => Promise.resolve(secretsFileOf(files.saved)),
    loadState: (extensionRoot) => {
      const scopes = ["user", "project"] as const;
      const scope = scopes.find((name) => locationsFor(name, CWD).extensionRoot === extensionRoot);
      const state = scope && files.states[scope];
      return state === undefined
        ? Promise.reject(new TypeError(`${extensionRoot} is broken`))
        : Promise.resolve(state);
    },
    readSavedOptions: () => Promise.resolve({ of: ({ key }) => files.saved[key] ?? NOTHING_SAVED }),
    projectScopeLoads: (cwd, projectTrusted) => Promise.resolve(cwd === CWD && projectTrusted),
    env: { REGION: "north", AWS_SECRET_ACCESS_KEY: "of-the-machine" },
  };
}

test("D-PO5-06: knows the secrets of both files and no default, and no value of an option that is not sensitive", async () => {
  // arrange
  const saved: SavedPluginOptions = {
    kind: "values",
    values: new Map([
      ["mode", "of-the-mode"],
      ["pin", "of-the-config"],
    ]),
    secrets: { kind: "values", values: new Map([["token", "of-the-secrets"]]) },
  };
  const secretValues = createSecretValues(
    readsOf({
      states: {
        user: stateFor("user", FIRST, { demo: secretRecord(), other: secretRecord() }),
      },
      saved: { [savedKey("demo@catalog", FIRST)]: saved },
    }),
  );

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, {
    kind: "known",
    secrets: new Set(["of-the-config", "of-the-secrets"]),
  });
});

test("D-PO5-06: knows the secrets of a disabled plugin, whose server can still run", async () => {
  // arrange
  const secretValues = createSecretValues(
    readsOf({
      states: { user: stateFor("user", FIRST, { demo: secretRecord(false) }) },
      saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token: "dummy-value-7" }) },
    }),
  );

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set(["dummy-value-7"]) });
});

for (const { title, projectTrusted, expected } of [
  {
    title: "knows the secrets of both sources that give the two scopes one plugin name",
    projectTrusted: true,
    expected: new Set(["of-the-first", "of-the-second"]),
  },
  {
    title: "leaves out a project that does not load",
    projectTrusted: false,
    expected: new Set(["of-the-first"]),
  },
]) {
  test(`D-PO5-06 / D-PO-06: ${title}`, async () => {
    // arrange
    const secretValues = createSecretValues(
      readsOf({
        states: {
          user: stateFor("user", FIRST, { demo: secretRecord() }),
          project: stateFor("project", SECOND, { demo: secretRecord() }),
        },
        saved: {
          [savedKey("demo@catalog", FIRST)]: configValues({ token: "of-the-first" }),
          [savedKey("demo@catalog", SECOND)]: configValues({ token: "of-the-second" }),
        },
      }),
    );

    // act
    const known = await secretValues.known(CWD, projectTrusted);

    // assert
    assert.deepStrictEqual(known, { kind: "known", secrets: expected });
  });
}

for (const { title, later, replacedBy } of [
  {
    title: "the user replaced it",
    later: { saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token: "of-the-second" }) } },
    replacedBy: ["of-the-second"],
  },
  { title: "the saved values are gone", later: { saved: {} }, replacedBy: [] },
  {
    title: "the plugin and the saved values are gone",
    later: { saved: {}, states: { user: stateFor("user", FIRST, {}) } },
    replacedBy: [],
  },
]) {
  test(`D-PO5-06: still knows a secret after ${title}, because a server can hold it`, async () => {
    // arrange
    const files: UserFiles = {
      states: { user: stateFor("user", FIRST, { demo: secretRecord() }) },
      saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token: "of-the-first" }) },
    };
    const secretValues = createSecretValues(readsOf(files));
    const atStart = await secretValues.known(CWD, false);
    Object.assign(files, later);

    // act
    const known = await secretValues.known(CWD, false);

    // assert
    const expected = { kind: "known", secrets: new Set(["of-the-first", ...replacedBy]) };
    assert.deepStrictEqual(atStart, { kind: "known", secrets: new Set(["of-the-first"]) });
    assert.deepStrictEqual(known, expected);
  });
}

test("D-PO5-06: knows a secret of a plugin that no record names, and no text beside the secrets", async () => {
  // arrange
  const pluginSecrets = {
    [savedKey("gone@catalog", FIRST)]: {
      marketplace: "of-the-marketplace",
      options: { token: "of-the-first", port: 12_345_678 },
    },
    [savedKey("empty@catalog", FIRST)]: { marketplace: "of-the-marketplace" },
  };
  const secretValues = createSecretValues({
    ...readsOf({ states: { user: stateFor("user", FIRST, {}) }, saved: {} }),
    loadSecretsFile: () => Promise.resolve({ kind: "read", content: { pluginSecrets } }),
  });

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set(["of-the-first"]) });
});

for (const { title, secretsFile, expected } of [
  {
    title: "says that the secrets file cannot be read, although a record names a secret",
    secretsFile: { kind: "unreadable", reason: "claude-plugins.secrets.json cannot be read" },
    expected: { kind: "unreadable" },
  },
  {
    title: "knows the secret of claude-plugins.json for a user without a secrets file",
    secretsFile: { kind: "absent" },
    expected: { kind: "known", secrets: new Set(["of-the-config"]) },
  },
] satisfies readonly {
  readonly title: string;
  readonly secretsFile: SecretsFile;
  readonly expected: unknown;
}[]) {
  test(`D-PO5-06: ${title}`, async () => {
    // arrange
    const secretValues = createSecretValues({
      ...readsOf({
        states: { user: stateFor("user", FIRST, { demo: secretRecord() }) },
        saved: { [savedKey("demo@catalog", FIRST)]: configValues({ token: "of-the-config" }) },
      }),
      loadSecretsFile: () => Promise.resolve(secretsFile),
    });

    // act
    const known = await secretValues.known(CWD, false);

    // assert
    assert.deepStrictEqual(known, expected);
  });
}

test("D-PO5-06: remembers a secret that it knew while the secrets file could not be read", async () => {
  // arrange
  const files: UserFiles = {
    states: { user: stateFor("user", FIRST, { demo: secretRecord() }) },
    saved: { [savedKey("demo@catalog", FIRST)]: configValues({ token: "of-the-config" }) },
  };
  let secretsFile: SecretsFile = { kind: "unreadable", reason: "broken" };
  const secretValues = createSecretValues({
    ...readsOf(files),
    loadSecretsFile: () => Promise.resolve(secretsFile),
  });
  await secretValues.known(CWD, false);
  files.saved = {};
  secretsFile = { kind: "absent" };

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set(["of-the-config"]) });
});

test("D-PO5-06 / D-PO1-05: knows a secret with a variable as saved and as a server gets it", async () => {
  // arrange
  const token = "x-${REGION}-${AWS_SECRET_ACCESS_KEY}";
  const secretValues = createSecretValues(
    readsOf({
      states: { user: stateFor("user", FIRST, { demo: secretRecord() }) },
      saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token }) },
    }),
  );

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, {
    kind: "known",
    secrets: new Set([token, "x-north-of-the-machine", "x-north-"]),
  });
});

/** The command in an entry that prints the secret `key` of `demo` from the user's files in `folder`. */
function commandFor(key: string, folder = locationsFor("user", CWD).scopeRoot): string {
  return secretFieldCommand({
    plugin: savedKey("demo@catalog", FIRST),
    secretsFile: path.join(folder, "claude-plugins.secrets.json"),
    configFile: path.join(folder, "claude-plugins.json"),
    fieldClass: "plain",
    parts: [
      { kind: "text", text: "Bearer " },
      { kind: "secret", key },
    ],
  });
}

test("D-PO5-06 / D-PO5-02: knows the secrets that the entries of a scope name when its records can't be read", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { cwd } = await createHermeticEnvironment(t, "secret-values-");
  const { mcpAdapterJsonPath } = locationsFor("project", cwd);
  const mcpServers = {
    local: { command: "srv", env: { TOKEN: commandFor("token"), MODE: "plain", LEVEL: 7 } },
    remote: { url: "https://stub.example/", headers: { "X-Key": commandFor("key") } },
    unset: { command: "srv", env: { TOKEN: commandFor("unset") } },
    broken: "srv",
  };
  await mkdir(path.dirname(mcpAdapterJsonPath), { recursive: true });
  await writeFile(mcpAdapterJsonPath, JSON.stringify({ mcpServers }));
  const saved: SavedPluginOptions = {
    ...configValues({ token: "of-the-config", mode: "of-the-mode" }),
    secrets: { kind: "values", values: new Map([["key", "of-the-secrets"]]) },
  };
  const secretValues = createSecretValues({
    ...readsOf({ states: {}, saved: { [savedKey("demo@catalog", FIRST)]: saved } }),
    loadState: () => Promise.reject(new TypeError("broken")),
    projectScopeLoads: () => Promise.resolve(true),
  });

  // act
  const known = await secretValues.known(cwd, true);

  // assert
  const expectedSecrets = new Set(["of-the-config", "of-the-secrets"]);
  assert.deepStrictEqual(known, { kind: "known", secrets: expectedSecrets });
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the user scope can't be read: TypeError",
    "[mcp] secrets of tool results: the project scope can't be read: TypeError",
  ]);
});

test("D-PO5-06 / D-PO5-02: knows the secret that an entry names when the options of its record are broken", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "secret-values-");
  const mcpServers = { local: { command: "srv", env: { TOKEN: commandFor("token") } } };
  await writeFile(locationsFor("user", cwd).mcpAdapterJsonPath, JSON.stringify({ mcpServers }));
  const record: PluginInstallRecord = {
    ...secretRecord(),
    userConfig: "broken",
  };
  const state = stateFor("user", FIRST, { demo: record });
  const secretValues = createSecretValues({
    ...readsOf({
      states: {},
      saved: { [savedKey("demo@catalog", FIRST)]: configValues({ token: "of-the-config" }) },
    }),
    loadState: () => Promise.resolve(state),
  });

  // act
  const known = await secretValues.known(cwd, false);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set(["of-the-config"]) });
});

test("D-SI-01 / D-PO5-06: knows the secret that an entry takes from the user's former folder", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "secret-values-");
  const former = path.join(cwd, "former");
  const gone = path.join(cwd, "gone");
  const key = savedKey("demo@catalog", FIRST);
  await mkdir(former);
  await writeFile(
    path.join(former, "claude-plugins.secrets.json"),
    JSON.stringify({ pluginSecrets: { [key]: { options: { token: "of-the-former" } } } }),
  );
  await writeFile(
    path.join(former, "claude-plugins.json"),
    JSON.stringify({ pluginConfigs: { [key]: { options: { pin: "of-the-config" } } } }),
  );
  const env = {
    TOKEN: commandFor("token", former),
    PIN: commandFor("pin", former),
    UNSET: commandFor("unset", former),
    GONE: commandFor("token", gone),
  };
  await writeFile(
    locationsFor("user", cwd).mcpAdapterJsonPath,
    JSON.stringify({ mcpServers: { local: { command: "srv", env } } }),
  );
  const secretValues = createSecretValues({
    ...readsOf({ states: {}, saved: {} }),
    loadState: () => Promise.resolve(stateFor("user", FIRST, {})),
  });

  // act
  const known = await secretValues.known(cwd, false);

  // assert
  assert.deepStrictEqual(known, {
    kind: "known",
    secrets: new Set(["of-the-former", "of-the-config"]),
  });
});

test("NFR-2 / D-PO5-06: knows the secrets file when neither the records nor the entries of a scope can be read", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { cwd } = await createHermeticEnvironment(t, "secret-values-");
  await writeFile(locationsFor("user", cwd).mcpAdapterJsonPath, "{ of-the-file");
  const secretValues = createSecretValues({
    ...readsOf({
      states: {},
      saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token: "of-the-secrets" }) },
    }),
    loadState: () => Promise.reject(new TypeError("broken")),
  });

  // act
  const known = await secretValues.known(cwd, false);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set(["of-the-secrets"]) });
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the user scope can't be read: TypeError",
    "[mcp] secrets of tool results: the mcp-adapter.json of the user scope can't be read: McpConfigFileError",
  ]);
});

test("NFR-2 / D-PO1-09: gives the secrets of the scope that can be read, with one debug line that holds no path", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const secretValues = createSecretValues(
    readsOf({
      states: { project: stateFor("project", SECOND, { demo: secretRecord() }) },
      saved: { [savedKey("demo@catalog", SECOND)]: configValues({ token: "of-the-second" }) },
    }),
  );

  // act
  const known = await secretValues.known(CWD, true);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set(["of-the-second"]) });
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the user scope can't be read: TypeError",
  ]);
});

test("NFR-2 / D-PO5-06: counts the project when it can't tell whether the project loads", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const secretValues = createSecretValues({
    ...readsOf({
      states: {
        user: stateFor("user", FIRST, { demo: secretRecord() }),
        project: stateFor("project", SECOND, { demo: secretRecord() }),
      },
      saved: {
        [savedKey("demo@catalog", FIRST)]: configValues({ token: "of-the-first" }),
        [savedKey("demo@catalog", SECOND)]: configValues({ token: "of-the-second" }),
      },
    }),
    projectScopeLoads: () => Promise.reject(new RangeError("no folder")),
  });

  // act
  const known = await secretValues.known(CWD, true);

  // assert
  assert.deepStrictEqual(known, {
    kind: "known",
    secrets: new Set(["of-the-first", "of-the-second"]),
  });
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: whether the project loads can't be read: RangeError",
  ]);
});

test("NFR-2: does not reject when a read fails with a value that is no error", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const secretValues = createSecretValues({
    ...readsOf({ states: {}, saved: {} }),
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case covers a rejection that is no error.
    loadState: (extensionRoot) => Promise.reject(path.basename(extensionRoot)),
  });

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, { kind: "known", secrets: new Set() });
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the user scope can't be read: string",
  ]);
});
