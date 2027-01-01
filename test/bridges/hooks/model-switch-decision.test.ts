import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { modelSwitchRefusal } from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-switch-decision.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";

type Confirm = Parameters<typeof modelSwitchRefusal>[3];

for (const { answer, reason } of [
  { answer: { kind: "block", reason: "Over budget" }, reason: "Over budget" },
  { answer: { kind: "block", fromStderr: true }, reason: "Blocked by hook" },
] satisfies Array<{ answer: HookExecResult; reason: string }>) {
  test(`a refusal wins over an ask and an allow without opening a dialog for "${reason}"`, async () => {
    // arrange
    const confirm = mock<Confirm>({ exactParams: true, name: "confirm" });
    const answers: HookExecResult[] = [
      { kind: "mutate", permissionDecision: "ask" },
      answer,
      { kind: "mutate", permissionDecision: "allow" },
      { kind: "block", reason: "Later refusal" },
    ];

    // act
    const refusal = await modelSwitchRefusal(answers, "tui", "opus", confirm);

    // assert
    assert.strictEqual(refusal, reason);
    verify(confirm);
  });
}

test("an allow and a non-blocking failure leave the switch in place", async () => {
  // arrange
  const confirm = mock<Confirm>({ exactParams: true, name: "confirm" });
  const answers: HookExecResult[] = [
    { kind: "noop", failure: { kind: "exit", stderr: "Offline" } },
    { kind: "mutate", permissionDecision: "allow" },
  ];

  // act
  const refusal = await modelSwitchRefusal(answers, "tui", "opus", confirm);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(confirm);
});

for (const mode of ["print", "json", "rpc"] as const) {
  test(`${mode} refuses an ask without opening a dialog`, async () => {
    // arrange
    const confirm = mock<Confirm>({ exactParams: true, name: "confirm" });
    const ask: HookExecResult = { kind: "mutate", permissionDecision: "ask" };

    // act
    const refusal = await modelSwitchRefusal([ask], mode, "opus", confirm);

    // assert
    assert.strictEqual(refusal, "confirmation required, and this session cannot ask");
    verify(confirm);
  });
}

test("a headless session reports the reason a hook asked for confirmation", async () => {
  // arrange
  const confirm = mock<Confirm>({ exactParams: true, name: "confirm" });
  const ask: HookExecResult = {
    kind: "mutate",
    permissionDecision: "ask",
    permissionDecisionReason: "Higher cost",
  };

  // act
  const refusal = await modelSwitchRefusal([ask], "rpc", "opus", confirm);

  // assert
  assert.strictEqual(refusal, "Higher cost");
  verify(confirm);
});

for (const approved of [true, false]) {
  test(`the terminal asks once with the first supplied reason when approval is ${approved}`, async () => {
    // arrange
    const confirm = mock<Confirm>({ exactParams: true, name: "confirm" });
    when(() => confirm("Switch to opus?", "Higher cost")).thenResolve(approved);
    const ask: HookExecResult = { kind: "mutate", permissionDecision: "ask" };
    const answers: HookExecResult[] = [
      { kind: "mutate", permissionDecision: "allow" },
      ask,
      { ...ask, permissionDecisionReason: "\u001b[31mHigher cost" },
      { ...ask, permissionDecisionReason: "Later reason" },
    ];

    // act
    const refusal = await modelSwitchRefusal(answers, "tui", "opus", confirm);

    // assert
    assert.strictEqual(refusal, approved ? undefined : "\u001b[31mHigher cost");
    verify(confirm);
  });
}

test("a declined request without a reason reports the user's choice", async () => {
  // arrange
  const confirm = mock<Confirm>({ exactParams: true, name: "confirm" });
  when(() => confirm("Switch to opus?", "A PreModelSwitch hook asked you to confirm.")).thenResolve(
    false,
  );
  const ask: HookExecResult = { kind: "mutate", permissionDecision: "ask" };

  // act
  const refusal = await modelSwitchRefusal([ask], "tui", "opus", confirm);

  // assert
  assert.strictEqual(refusal, "You declined the switch.");
  verify(confirm);
});
