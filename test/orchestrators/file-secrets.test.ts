// Owner suite for orchestrators/file-secrets.ts (D-PO4-02).

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import {
  resolveOptions,
  type ResolvedOptions,
} from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  withMovableFileSecrets,
  type InstallationPlace,
} from "../../extensions/pi-claude-marketplace/orchestrators/file-secrets.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { optionOwnerOf } from "../../extensions/pi-claude-marketplace/persistence/option-owner.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { marketplaceRecord, pluginRecord, seedState, stateFor } from "./scope-state-seeds.ts";

import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";

const TEXT = { type: "string", title: "Text", description: "A text." } as const;

/** The options `mode` and `level`, whose values both stand in the secrets file. */
function optionsInFile(): ResolvedOptions {
  return resolveOptions(
    { mode: TEXT, level: TEXT },
    {
      kind: "none",
      secrets: {
        kind: "values",
        values: new Map([
          ["mode", "dummy-value-7"],
          ["level", "dummy-value-8"],
        ]),
      },
    },
  );
}

async function placeIn(t: TestContext, scope: Scope): Promise<InstallationPlace> {
  const { cwd } = await createHermeticEnvironment(t, "file-secrets-");
  const origin = marketplaceRecord("catalog", scope, "/sources/catalog", {});
  const owner = optionOwnerOf("demo", origin);
  return { scope, cwd, plugin: "demo", marketplace: "catalog", owner };
}

for (const { scope, other } of [
  { scope: "user", other: "project" },
  { scope: "project", other: "user" },
] as const) {
  for (const { label, userConfig, fileSecrets } of [
    { label: "marks no option", userConfig: { level: TEXT }, fileSecrets: ["mode", "level"] },
    { label: "declares no options", userConfig: null, fileSecrets: ["mode", "level"] },
    {
      label: "marks one option as sensitive",
      userConfig: { level: { ...TEXT, sensitive: true } },
      fileSecrets: ["mode"],
    },
  ]) {
    test(`D-PO4-02: keeps the options of a ${scope} plugin that a save can move when the ${other} record ${label}`, async (t) => {
      // arrange
      const place = await placeIn(t, scope);
      const options = optionsInFile();
      const record = { ...pluginRecord("/sources/catalog/demo", true), userConfig };
      await seedState(
        locationsFor(other, place.cwd).extensionRoot,
        stateFor(other, "/sources/catalog", { demo: record }),
      );

      // act
      const movable = await withMovableFileSecrets(options, place);

      // assert
      assert.deepStrictEqual(movable, { ...options, fileSecrets: new Set(fileSecrets) });
    });
  }

  test(`D-PO-06: names no option of a ${scope} plugin that the ${other} scope has from another source`, async (t) => {
    // arrange
    const place = await placeIn(t, scope);
    const { fileSecrets, ...others } = optionsInFile();
    const record = { ...pluginRecord("/sources/other/demo", true), userConfig: { level: TEXT } };
    await seedState(
      locationsFor(other, place.cwd).extensionRoot,
      stateFor(other, "/sources/other", { demo: record }),
    );

    // act
    const movable = await withMovableFileSecrets(optionsInFile(), place);

    // assert
    assert.deepStrictEqual(fileSecrets, new Set(["mode", "level"]));
    assert.deepStrictEqual(movable, others);
  });

  test(`D-PO-06: keeps every option of a ${scope} plugin when another source in the ${other} scope has no such plugin`, async (t) => {
    // arrange
    const place = await placeIn(t, scope);
    const options = optionsInFile();
    await seedState(
      locationsFor(other, place.cwd).extensionRoot,
      stateFor(other, "/sources/other", {}),
    );

    // act
    const movable = await withMovableFileSecrets(options, place);

    // assert
    assert.deepStrictEqual(movable, options);
  });

  test(`D-PO4-02: keeps every option of a ${scope} plugin that the ${other} scope does not have`, async (t) => {
    // arrange
    const place = await placeIn(t, scope);
    const options = optionsInFile();

    // act
    const movable = await withMovableFileSecrets(options, place);

    // assert
    assert.deepStrictEqual(movable, options);
  });
}

test("D-PO4-02: names no option while the record of the other scope cannot be read", async (t) => {
  // arrange
  const place = await placeIn(t, "user");
  const { fileSecrets, ...others } = optionsInFile();
  const { stateJsonPath } = locationsFor("project", place.cwd);
  await mkdir(path.dirname(stateJsonPath), { recursive: true });
  await writeFile(stateJsonPath, "{ not json");
  const debugLog = captureDebugLog(t);

  // act
  const movable = await withMovableFileSecrets(optionsInFile(), place);

  // assert
  assert.deepStrictEqual(fileSecrets, new Set(["mode", "level"]));
  assert.deepStrictEqual(movable, others);
  assert.strictEqual(debugLog.length, 1);
});

test("D-PO4-02: gives options with no value in the secrets file back and reads no record", async (t) => {
  // arrange
  const place = await placeIn(t, "user");
  const { stateJsonPath } = locationsFor("project", place.cwd);
  await mkdir(path.dirname(stateJsonPath), { recursive: true });
  await writeFile(stateJsonPath, "{ not json");
  const options = resolveOptions({ mode: { ...TEXT, sensitive: true } });
  const debugLog = captureDebugLog(t);

  // act
  const movable = await withMovableFileSecrets(options, place);

  // assert
  assert.strictEqual(movable, options);
  assert.deepStrictEqual(debugLog, []);
});
