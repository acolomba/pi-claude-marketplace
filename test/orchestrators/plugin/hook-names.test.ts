import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  watchHookNames,
  hookNameFacts,
  hooksDoNotRun,
  recordedHookNameClaims,
  otherHolderOf,
  savedHookNameFacts,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/hook-names.ts";
import { pluginRecord, stateFor } from "../scope-state-seeds.ts";

import type { HookNameClaim } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/name-holder.ts";

describe("hookNameFacts", () => {
  test("uses the entry name without a manifest name", () => {
    // arrange
    const record = pluginRecord("/demo", true);

    // act
    const entry = hookNameFacts("demo", record);

    // assert
    assert.deepStrictEqual(entry, { prefix: "demo", installedAt: record.installedAt });
  });
});

describe("savedHookNameFacts", () => {
  test("keeps the manifest name and the original install time", () => {
    // arrange
    const record = { ...pluginRecord("/demo", true), manifestName: "tools" };
    const state = stateFor("user", "/market", { demo: record });

    // act
    const saved = savedHookNameFacts(state, "catalog", "demo");

    // assert
    assert.deepStrictEqual(saved, { prefix: "tools", installedAt: record.installedAt });
  });

  for (const [market, plugin] of [
    ["toString", "demo"],
    ["catalog", "toString"],
  ] as const) {
    test(`rejects an inherited key in ${plugin}@${market}`, () => {
      // arrange
      const state = stateFor("user", "/market", {});

      // act & assert
      assert.throws(() => savedHookNameFacts(state, market, plugin), assert.AssertionError);
    });
  }
});

describe("recordedHookNameClaims", () => {
  test("only enabled plugins with hooks in the requested scope claim names", () => {
    // arrange
    const plain = pluginRecord("/plain", true);
    const guard = {
      ...plain,
      manifestName: "tools",
      resources: { ...plain.resources, hooks: ["guard"] },
    };
    const state = stateFor("user", "/market", { plain, guard, off: { ...guard, enabled: false } });

    // act
    const user = recordedHookNameClaims("user", state);
    const project = recordedHookNameClaims("project", state);

    // assert
    assert.deepStrictEqual(user, [
      { scope: "user", prefix: "tools", installedAt: guard.installedAt, key: "guard@catalog" },
    ]);
    assert.deepStrictEqual(project, []);
  });
});

describe("otherHolderOf", () => {
  test("only a waiting plugin has another holder", () => {
    // arrange
    const user = {
      scope: "user",
      key: "guard@catalog",
      prefix: "tools",
      installedAt: "1",
    } as const;
    const claims = [user, { ...user, scope: "project" }] as const;

    // act
    const holder = otherHolderOf(claims, "user", user.key);
    const waiting = otherHolderOf(claims, "project", user.key);
    const unknown = otherHolderOf(claims, "project", "absent@catalog");

    // assert
    assert.strictEqual(holder, undefined);
    assert.strictEqual(waiting, user);
    assert.strictEqual(unknown, undefined);
  });
});

describe("hooksDoNotRun", () => {
  test("escapes control characters in the name and install key", () => {
    // arrange
    const claim = {
      scope: "project",
      prefix: "a\nb",
      key: "c\td@market",
      installedAt: "1",
    } as const;

    // act
    const note = hooksDoNotRun(claim);

    // assert
    assert.strictEqual(
      note,
      'the hooks do not run: "a\\u{a}b" is also the name of c\\u{9}d@market [project], and one plugin per name runs its hooks',
    );
  });
});

describe("watchHookNames", () => {
  const project = {
    scope: "project",
    prefix: "tools",
    key: "audit@shared",
    installedAt: "1",
  } as const;
  const user = { ...project, scope: "user", key: "guard@main" } as const;
  const installed = {
    status: "installed",
    name: "guard",
    needsReload: true,
    severity: "info",
    dependencies: [],
  } as const;
  const block = { name: "main", scope: "user", plugins: [installed] } as const;

  test("a dependency uses its own key and scope and keeps its earlier warning", () => {
    // arrange
    const noteRows = watchHookNames({ hookNameClaims: () => [user, project] });
    const row = {
      ...installed,
      name: project.key,
      scope: project.scope,
      severity: "warning",
      cause: new Error("earlier"),
    } as const;

    // act
    const noted = noteRows([{ ...block, plugins: [row] }]);

    // assert
    assert.deepStrictEqual(noted, [
      {
        ...block,
        plugins: [
          {
            ...row,
            cause: new Error("earlier", {
              cause: new Error(
                'the hooks do not run: "tools" is also the name of guard@main [user], and one plugin per name runs its hooks',
              ),
            }),
          },
        ],
      },
    ]);
  });

  test("a hook note preserves an error stamp on a partial installation", () => {
    // arrange
    const noteRows = watchHookNames({ hookNameClaims: () => [user, project] });
    const row = {
      status: "partially-installed",
      name: "audit",
      needsReload: true,
      severity: "error",
      reasons: ["lsp"],
    } as const;
    const market = { name: "shared", scope: "project", plugins: [row] } as const;

    // act
    const noted = noteRows([market]);

    // assert
    assert.deepStrictEqual(noted, [
      {
        ...market,
        plugins: [
          {
            ...row,
            cause: new Error(
              'the hooks do not run: "tools" is also the name of guard@main [user], and one plugin per name runs its hooks',
            ),
          },
        ],
      },
    ]);
  });

  test("a takeover warns once across successive marketplace results", () => {
    // arrange
    const claims: HookNameClaim[] = [project];
    const noteRows = watchHookNames({ hookNameClaims: () => claims });
    claims.push(user);

    // act
    const takeover = noteRows([block]);
    const unchanged = noteRows([block]);

    // assert
    assert.deepStrictEqual(takeover, [
      {
        ...block,
        plugins: [
          {
            ...installed,
            severity: "warning",
            cause: new Error(
              'the hooks of audit@shared [project] no longer run: "tools" is also the name of this plugin, and one plugin per name runs its hooks',
            ),
          },
        ],
      },
    ]);
    assert.deepStrictEqual(unchanged, [block]);
  });

  for (const { title, current } of [
    { title: "removed", current: [user] },
    { title: "renamed", current: [user, { ...project, prefix: "other" }] },
  ]) {
    test(`no warning when the former holder was ${title}`, () => {
      // arrange
      let claims: readonly HookNameClaim[] = [project];
      const noteRows = watchHookNames({ hookNameClaims: () => claims });
      claims = current;

      // act
      const noted = noteRows([block]);

      // assert
      assert.deepStrictEqual(noted, [block]);
    });
  }

  test("a skipped row, a list row and a plugin without hooks stay unchanged", () => {
    // arrange
    const noteRows = watchHookNames({ hookNameClaims: () => [project, user] });
    const rows = [
      {
        ...block,
        plugins: [
          { ...installed, name: project.key, scope: project.scope, needsReload: false },
          {
            status: "skipped",
            needsReload: true,
            name: project.key,
            scope: project.scope,
            reasons: [],
          },
          { ...installed, name: "plain" },
        ],
      },
    ] as const;

    // act
    const noted = noteRows(rows);

    // assert
    assert.deepStrictEqual(noted, rows);
  });
});
