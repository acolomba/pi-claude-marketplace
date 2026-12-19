// Owner for orchestrators/workflow-claims.ts.
//
// D-SI-02, WISO-01: the relation of the two workflow folders is a strict mock,
// so a case also proves whether the gate asked for it. No case reads a folder.

import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { assertWorkflowFolderFree } from "../../extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts";
import { WorkflowFolderSharedError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";

import type { DirectoryRelation } from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

type Relate = (cwd: string) => Promise<DirectoryRelation>;

const PLACEMENT = {
  cwd: "/work/project",
  scope: "project",
  plugin: "demo@fixtures",
  workflows: ["demo:hello"],
} as const;

for (const { placement, input } of [
  { placement: "a user workflow", input: { ...PLACEMENT, scope: "user" } },
  {
    placement: "a project plugin with no workflows",
    input: { ...PLACEMENT, workflows: [] },
  },
] satisfies {
  placement: string;
  input: Parameters<typeof assertWorkflowFolderFree>[0];
}[]) {
  test(`WISO-01: allows ${placement} and does not ask how the folders relate`, async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });

    // act & assert
    await assert.doesNotReject(() => assertWorkflowFolderFree(input, relate));
    verify(relate);
  });
}

test("WISO-01: allows a project workflow when the folders are distinct", async () => {
  // arrange
  const relate = mock<Relate>({ exactParams: true, name: "relate" });
  when(() => relate("/work/project")).thenResolve({ kind: "distinct" });

  // act & assert
  await assert.doesNotReject(() => assertWorkflowFolderFree(PLACEMENT, relate));
  verify(relate);
});

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project workflow folder: ELOOP" },
] satisfies DirectoryRelation[]) {
  test(`WISO-01: refuses a project workflow when the relation of the folders is ${relation.kind}`, async () => {
    // arrange
    const relate = mock<Relate>({ exactParams: true, name: "relate" });
    when(() => relate("/work/project")).thenResolve(relation);

    // act
    const placement = assertWorkflowFolderFree(PLACEMENT, relate);

    // assert
    await assert.rejects(placement, (error: unknown) => {
      assert.ok(error instanceof WorkflowFolderSharedError);
      assert.strictEqual(error.plugin, "demo@fixtures");
      assert.strictEqual(error.relation, relation.kind);
      return true;
    });
    verify(relate);
  });
}
