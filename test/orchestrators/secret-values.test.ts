import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { createSecretValues } from "../../extensions/pi-claude-marketplace/orchestrators/secret-values.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import { pluginRecord, savedKey, stateFor } from "./scope-state-seeds.ts";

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

/** What the user has now: the records of each scope, and the saved values by the key of their owner. */
interface UserFiles {
  states: Partial<Record<Scope, ExtensionState>>;
  saved: Readonly<Record<string, SavedPluginOptions>>;
}

/** The reads of `files`, where a scope without records cannot be read. */
function readsOf(files: UserFiles): SecretValuesDependencies {
  return {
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
  assert.deepStrictEqual(known, new Set(["of-the-config", "of-the-secrets"]));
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
  assert.deepStrictEqual(known, new Set(["dummy-value-7"]));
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
          [savedKey("demo@catalog", FIRST)]: secrets({ token: "of-the-first" }),
          [savedKey("demo@catalog", SECOND)]: secrets({ token: "of-the-second" }),
        },
      }),
    );

    // act
    const known = await secretValues.known(CWD, projectTrusted);

    // assert
    assert.deepStrictEqual(known, expected);
  });
}

for (const { title, later } of [
  {
    title: "the user replaced it",
    later: { saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token: "of-the-second" }) } },
  },
  { title: "the saved values are gone", later: { saved: {} } },
  { title: "the plugin has no record", later: { states: { user: stateFor("user", FIRST, {}) } } },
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
    assert.deepStrictEqual(atStart, new Set(["of-the-first"]));
    assert.ok(known.has("of-the-first"));
  });
}

test("D-PO5-06: knows both the replaced secret and the new one", async () => {
  // arrange
  const key = savedKey("demo@catalog", FIRST);
  const files: UserFiles = {
    states: { user: stateFor("user", FIRST, { demo: secretRecord() }) },
    saved: { [key]: secrets({ token: "of-the-first" }) },
  };
  const secretValues = createSecretValues(readsOf(files));
  await secretValues.known(CWD, false);
  files.saved = { [key]: secrets({ token: "of-the-second" }) };

  // act
  const known = await secretValues.known(CWD, false);

  // assert
  assert.deepStrictEqual(known, new Set(["of-the-first", "of-the-second"]));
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
  assert.deepStrictEqual(known, new Set([token, "x-north-of-the-machine", "x-north-"]));
});

test("NFR-2 / D-PO1-09: gives the secrets of the scope that can be read, with one debug line that holds no path", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const secretValues = createSecretValues(
    readsOf({
      states: { project: stateFor("project", SECOND, { demo: secretRecord() }) },
      saved: { [savedKey("demo@catalog", SECOND)]: secrets({ token: "of-the-second" }) },
    }),
  );

  // act
  const known = await secretValues.known(CWD, true);

  // assert
  assert.deepStrictEqual(known, new Set(["of-the-second"]));
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the user scope can't be read: TypeError",
  ]);
});

test("NFR-2 / D-PO5-06: gives the user's secrets when it can't tell whether the project loads", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const secretValues = createSecretValues({
    ...readsOf({
      states: { user: stateFor("user", FIRST, { demo: secretRecord() }) },
      saved: { [savedKey("demo@catalog", FIRST)]: secrets({ token: "of-the-first" }) },
    }),
    projectScopeLoads: () => Promise.reject(new RangeError("no folder")),
  });

  // act
  const known = await secretValues.known(CWD, true);

  // assert
  assert.deepStrictEqual(known, new Set(["of-the-first"]));
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the project scope can't be read: RangeError",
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
  assert.deepStrictEqual(known, new Set());
  assert.deepStrictEqual(logged, [
    "[mcp] secrets of tool results: the user scope can't be read: string",
  ]);
});
