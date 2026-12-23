// Owner for orchestrators/scope-roots.ts.
//
// D-SI-01, ISO-03: the relation is a strict mock, so the probe asks it once
// for the working folder it got. The debug log is on in each case and its
// lines are collected, so a case states every line the probe writes.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  projectScopeLoads,
  scopeRootsDistinct,
  scopeRootsProbe,
} from "../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";

import type { ScopeRootsRelation } from "../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";

const CWD = "/work/project";

type Relate = (cwd: string) => Promise<ScopeRootsRelation>;

function observeDebugLines(t: TestContext): () => string[] {
  const previous = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const lines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    lines.push(String(line));
  });
  return () => [...lines];
}

for (const expectedRelation of [
  { kind: "distinct" },
  { kind: "shared" },
] satisfies ScopeRootsRelation[]) {
  test(`returns a ${expectedRelation.kind} relation and writes no debug line`, async (t) => {
    // arrange
    const debugLines = observeDebugLines(t);
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    when(() => relate(CWD))
      .thenResolve(expectedRelation)
      .times(1);

    // act
    const relation = await scopeRootsProbe(CWD, relate);

    // assert
    assert.deepStrictEqual(relation, expectedRelation);
    assert.deepStrictEqual(debugLines(), []);
    verify(relate);
  });
}

test("ISO-03: returns an uncertain relation and writes its reason to the debug log", async (t) => {
  // arrange
  const debugLines = observeDebugLines(t);
  const relate = mock<Relate>({ exactParams: true, name: "relate" });
  when(() => relate(CWD))
    .thenResolve({ kind: "uncertain", reason: "user scope root: ELOOP" })
    .times(1);

  // act
  const relation = await scopeRootsProbe(CWD, relate);

  // assert
  assert.deepStrictEqual(relation, { kind: "uncertain", reason: "user scope root: ELOOP" });
  assert.deepStrictEqual(debugLines(), ["[state] scope roots uncertain: user scope root: ELOOP"]);
  verify(relate);
});

for (const { relation, distinct } of [
  { relation: { kind: "distinct" }, distinct: true },
  { relation: { kind: "shared" }, distinct: false },
  { relation: { kind: "uncertain", reason: "project scope root: ELOOP" }, distinct: false },
] satisfies Array<{ relation: ScopeRootsRelation; distinct: boolean }>) {
  test(`ISO-04: a ${relation.kind} relation is ${distinct ? "" : "not "}distinct, and a trusted project's scope ${distinct ? "loads" : "does not load"}`, async (t) => {
    // arrange
    observeDebugLines(t);
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    when(() => relate(CWD))
      .thenResolve(relation)
      .times(2);

    // act
    const answers = [
      await scopeRootsDistinct(CWD, relate),
      await projectScopeLoads(CWD, true, relate),
    ];

    // assert
    assert.deepStrictEqual(answers, [distinct, distinct]);
    verify(relate);
  });
}

test("ISO-04 / D-LOC-01: an untrusted project's scope does not load, and no relation is asked", async () => {
  // arrange
  const relate = mock<Relate>({ exactParams: true, name: "relate" });

  // act
  const loads = await projectScopeLoads(CWD, false, relate);

  // assert
  assert.strictEqual(loads, false);
  verify(relate);
});
