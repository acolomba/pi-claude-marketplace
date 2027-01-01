import assert from "node:assert/strict";
import test from "node:test";

import {
  resolveInstallDeclaredEnabled,
  turnedOnPatch,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-declared-enabled.ts";

import type { ScopeConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";

interface DeclaredEnabledCase {
  readonly title: string;
  readonly current: ScopeConfig;
  readonly other: ScopeConfig | undefined;
  readonly targetIsLocal: boolean;
  readonly promotion?: { readonly enabled: boolean };
  readonly expected: boolean | undefined;
}

const KEY = "hello@marketplace";

const CASES: readonly DeclaredEnabledCase[] = [
  {
    title: "returns true from a selected local declaration",
    current: { schemaVersion: 1, plugins: { [KEY]: { enabled: true } } },
    other: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    targetIsLocal: true,
    expected: true,
  },
  {
    title: "returns the base false under a local entry without enabled",
    current: { schemaVersion: 1, plugins: { [KEY]: {} } },
    other: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    targetIsLocal: true,
    expected: false,
  },
  {
    title: "returns the base true under a local entry without enabled",
    current: { schemaVersion: 1, plugins: { [KEY]: { enabled: true } } },
    other: { schemaVersion: 1, plugins: { [KEY]: {} } },
    targetIsLocal: false,
    expected: true,
  },
  {
    title: "returns false from the local layer when the base layer is the target",
    current: { schemaVersion: 1, plugins: { [KEY]: { enabled: true } } },
    other: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    targetIsLocal: false,
    expected: false,
  },
  {
    title: "falls back to the selected base declaration when local is absent",
    current: { schemaVersion: 1, plugins: { [KEY]: { enabled: true } } },
    other: { schemaVersion: 1 },
    targetIsLocal: false,
    expected: true,
  },
  {
    title: "returns undefined when neither physical file declares the plugin",
    current: { schemaVersion: 1 },
    other: undefined,
    targetIsLocal: false,
    expected: undefined,
  },
  {
    title: "keeps a pending disable for an enabled dependency",
    current: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    other: undefined,
    targetIsLocal: false,
    promotion: { enabled: true },
    expected: false,
  },
  {
    title: "enables a disabled dependency in Base",
    current: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    other: undefined,
    targetIsLocal: false,
    promotion: { enabled: false },
    expected: true,
  },
  {
    title: "keeps a Local disable after a Base promotion",
    current: { schemaVersion: 1 },
    other: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    targetIsLocal: false,
    promotion: { enabled: false },
    expected: false,
  },
  {
    title: "overrides a Base disable after a Local promotion",
    current: { schemaVersion: 1 },
    other: { schemaVersion: 1, plugins: { [KEY]: { enabled: false } } },
    targetIsLocal: true,
    promotion: { enabled: false },
    expected: true,
  },
];

for (const row of CASES) {
  test(row.title, () => {
    // arrange
    const options = {
      current: row.current,
      other: row.other,
      targetIsLocal: row.targetIsLocal,
      promotion: row.promotion,
      key: KEY,
    };

    // act
    const declaredEnabled = resolveInstallDeclaredEnabled(options);

    // assert
    assert.strictEqual(declaredEnabled, row.expected);
  });
}

for (const { base, local, targetIsLocal, expected } of [
  { base: false, local: undefined, targetIsLocal: true, expected: { enabled: true } },
  { base: true, local: false, targetIsLocal: true, expected: { enabled: true } },
  { base: false, local: true, targetIsLocal: true, expected: {} },
  { base: undefined, local: undefined, targetIsLocal: true, expected: {} },
  { base: false, local: false, targetIsLocal: false, expected: {} },
]) {
  test(`an install sets the local override only for an effective false (base ${base}, local ${local}, local target ${targetIsLocal})`, () => {
    // arrange
    const layer = (enabled: boolean | undefined): ScopeConfig => ({
      schemaVersion: 1,
      plugins: { [KEY]: enabled === undefined ? {} : { enabled } },
    });

    // act
    const patch = turnedOnPatch({
      current: layer(targetIsLocal ? local : base),
      other: layer(targetIsLocal ? base : local),
      key: KEY,
      targetIsLocal,
    });

    // assert
    assert.deepStrictEqual(patch, expected);
  });
}
