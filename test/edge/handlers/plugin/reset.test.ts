// Owner for edge/handlers/plugin/reset.ts.
//
// The handler takes the reset operation as a required dependency, so every
// delegating case states the complete options bag in a strict interaction mock
// and ends in `verify()`. Every rejection case builds the operation as a mock
// with no stated expectation, which throws on any call, so a green case proves
// the reset never ran. A rejection also states no `cwd` on the boundary, so the
// early return is proven to read nothing off the context.
//
// The accepted arity is zero positionals. `--keep-data` is consumed through the
// catalog name (WR-01), and `--local` is consumed by the scanner and refused as
// an unknown flag (D-NBC-01, RST-01).
//
// No case re-derives the tokenizer diagnostics (test/edge/args.test.ts), the
// scanner (test/edge/handlers/shared.test.ts), or the reset operation itself
// (test/orchestrators/reset/reset.test.ts).

import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { SCOPE_TARGET_FLAG } from "../../../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import {
  makeResetHandler,
  type ResetHandlerDeps,
} from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";

import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

type ResetOperation = ResetHandlerDeps["resetScopes"];

const RESET_USAGE = "Usage: /claude:plugin reset [--scope user|project] [--keep-data]";

const CWD = "/workspace/project";

test("passes a browser review with the parsed scope and data choice", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
    value: CWD,
    reads: 1,
  });
  const run = runWithNothingLoaded();
  const completionCache = createCompletionCache();
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const resetScopes = mock<ResetOperation>({ exactParams: true, name: "reset scopes" });
  const request = { kind: "review", onReview: () => undefined } as const;
  when(() =>
    resetScopes({
      ctx,
      run,
      cwd: CWD,
      hooksRouting,
      completionCache,
      scope: "user",
      keepData: true,
      request,
    }),
  ).thenResolve(undefined);
  const resetHandler = makeResetHandler({ completionCache, resetScopes }, hooksRouting);

  // act
  await resetHandler("--scope user --keep-data", ctx, run, undefined, request);

  // assert
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
  verify(resetScopes);
});

test("resets both scopes and drops the data when no flag narrows the command (RST-01)", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
    value: CWD,
    reads: 1,
  });
  const run = runWithNothingLoaded();
  const completionCache = createCompletionCache();
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const resetScopes = mock<ResetOperation>({ exactParams: true, name: "reset scopes" });
  when(() =>
    resetScopes({ ctx, run, cwd: CWD, hooksRouting, completionCache, keepData: false }),
  ).thenResolve(undefined);
  const resetHandler = makeResetHandler({ completionCache, resetScopes }, hooksRouting);

  // act
  await resetHandler("", ctx, run);

  // assert
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
  verify(resetScopes);
});

for (const { args, scope } of [
  { args: "--scope user --keep-data", scope: "user" },
  { args: "--keep-data --scope project", scope: "project" },
] satisfies readonly { args: string; scope: Scope }[]) {
  test(`resets the ${scope} scope alone and keeps the data for ${args} (RST-01, WR-01)`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0, {
      value: CWD,
      reads: 1,
    });
    const run = runWithNothingLoaded();
    const completionCache = createCompletionCache();
    const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
    const resetScopes = mock<ResetOperation>({ exactParams: true, name: "reset scopes" });
    when(() =>
      resetScopes({ ctx, run, cwd: CWD, hooksRouting, completionCache, keepData: true, scope }),
    ).thenResolve(undefined);
    const resetHandler = makeResetHandler({ completionCache, resetScopes }, hooksRouting);

    // act
    await resetHandler(args, ctx, run);

    // assert
    assert.deepStrictEqual(notifications, []);
    verifyBoundary();
    verify(resetScopes);
  });
}

for (const { args, sentence, summary } of [
  {
    args: SCOPE_TARGET_FLAG,
    sentence: `Unknown flag: "${SCOPE_TARGET_FLAG}".`,
    summary: "the local flag",
  },
  { args: "--bogus", sentence: 'Unknown flag: "--bogus".', summary: "an unknown flag" },
  { args: "extra", sentence: "Too many arguments.", summary: "a surplus token" },
  {
    args: "--scope",
    sentence: '--scope requires a value: "user" or "project".',
    summary: "a scope flag with no value",
  },
  {
    args: "--scope bad",
    sentence: 'Invalid --scope value: "bad". Must be "user" or "project".',
    summary: "an unrecognised scope value",
  },
]) {
  test(`rejects ${summary} under the reset usage and never resets (RST-01)`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const run = runWithNothingLoaded();
    const completionCache = createCompletionCache();
    const resetScopes = mock<ResetOperation>({ exactParams: true, name: "reset scopes" });
    const resetHandler = makeResetHandler(
      { completionCache, resetScopes },
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
    );

    // act
    await resetHandler(args, ctx, run);

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${sentence}\n\n${RESET_USAGE}`, severity: "error" },
    ]);
    verifyBoundary();
    verify(resetScopes);
  });
}
