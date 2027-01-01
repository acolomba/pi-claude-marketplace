import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { describe, test } from "node:test";

import { mergeScopeConfigs } from "../../extensions/pi-claude-marketplace/persistence/config-merge.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  projectDisables,
  readProjectDisables,
  sessionRecords,
  withProjectDisables,
} from "../../extensions/pi-claude-marketplace/persistence/project-disables.ts";
import { pluginRecord, stateFor } from "../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

describe("projectDisables", () => {
  test("an explicit local value wins over a base disable", () => {
    // arrange
    const config = mergeScopeConfigs(
      {
        plugins: {
          "one@market": { enabled: false },
          "two@market": { enabled: false },
          "three@market": {},
        },
      },
      { plugins: { "one@market": { enabled: true } } },
    );

    // act
    const hidden = projectDisables(config);

    // assert
    assert.deepEqual(hidden, new Set(["two@market"]));
  });
});

describe("readProjectDisables", () => {
  test("a project that Pi does not trust cannot hide user plugins", async (t) => {
    // arrange
    const { root } = await createHermeticEnvironment(t, "untrusted-disables-");
    const project = locationsFor("project", root);
    await mkdir(project.scopeRoot, { recursive: true });
    await writeFile(
      project.localConfigJsonPath,
      JSON.stringify({ plugins: { "one@catalog": { enabled: false } } }),
    );

    // act
    const hidden = await readProjectDisables(root, false);

    // assert
    assert.deepEqual(hidden, new Set());
  });
});

describe("withProjectDisables", () => {
  test("only the matching user record changes in the session view", () => {
    // arrange
    const state = stateFor("user", "/catalog", {
      one: pluginRecord("/one", true),
      two: pluginRecord("/two", true),
    });
    const expected = stateFor("user", "/catalog", {
      one: pluginRecord("/one", false),
      two: pluginRecord("/two", true),
    });

    // act
    const view = withProjectDisables(state, new Set(["one@catalog", "two@other"]));

    // assert
    assert.deepEqual(view, expected);
    assert.equal(state.marketplaces.catalog!.plugins.one!.enabled, true);
  });
});

describe("sessionRecords", () => {
  test("a project override hides the user's copy and leaves a project installation alone", async (t) => {
    // arrange
    const { root } = await createHermeticEnvironment(t, "session-disables-");
    const project = locationsFor("project", root);
    await mkdir(project.scopeRoot, { recursive: true });
    await writeFile(
      project.baseConfigJsonPath,
      JSON.stringify({ plugins: { "one@catalog": { enabled: false } } }),
    );
    const state = stateFor("user", root, { one: pluginRecord(root, true) });

    // act
    const userView = await sessionRecords(state, locationsFor("user", root), true);
    const projectView = await sessionRecords(state, project, true);

    // assert
    assert.equal(userView.marketplaces.catalog!.plugins.one!.enabled, false);
    assert.equal(projectView, state);
  });
});
