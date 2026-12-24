---
phase: 14-mcp-tool-hooks
reviewed: 2026-12-23T21:29:24Z
depth: standard
files_reviewed: 99
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/late-session-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-compact.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-failure.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-input.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-need.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/mcp-tool-call.ts
  - features/hook/agent-install.feature
  - features/hook/compaction.feature
  - features/hook/handler-types.feature
  - features/hook/http-info.feature
  - features/hook/mcp-tool-failures.feature
  - features/hook/mcp-tool-hooks.feature
  - features/hook/mcp-tool-install.feature
  - features/hook/mcp-tool-sessions.feature
  - features/lib/hook-files.ts
  - features/lib/hook-mcp-tool-server.ts
  - features/skill/hooks.feature
  - features/step_definitions/hook/mcp-tool-hooks.steps.ts
  - features/step_definitions/hook/mcp-tool-sessions.steps.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/ended-result.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/late-session-start.test.ts
  - test/bridges/hooks/mcp-server-table.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/on-failure.test.ts
  - test/bridges/hooks/payloads/post-compact.test.ts
  - test/bridges/hooks/payloads/session-start.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/mcp-tool-answer.test.ts
  - test/domain/components/hooks/mcp-tool-failure.test.ts
  - test/domain/components/hooks/mcp-tool-input.test.ts
  - test/domain/components/hooks/mcp-tool-need.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/components/hooks/schema.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/mcp-implementation.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/resolver-types.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/integration/mcp-tool-call-conformance.test.ts
  - test/integration/mcp-tool-call-probe.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/mcp-verdict-read.test.ts
  - test/orchestrators/plugin/mcp-verdict.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/convergence.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/mcp-tool-call.test.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
  necessity: 0
status: issues_found
---

# Phase 14: Code Review Report

**Reviewed:** 2026-12-23T21:29:24Z
**Depth:** standard
**Files Reviewed:** 99
**Status:** issues_found

## Summary

The review covers the 99 changed files of Phase 14 in the range `f13abee6..61e5bca1`, with most of the effort on the 42 files under `extensions/`. I also read the callers of the changed functions, the installed pi-mcp-adapter 7.0.1 source, and Pi's session code. The 57 feature and test files got a light look only: their size, their timers and waits, and the cases that touch a finding. I did not read them line by line. There is no critical finding. One warning concerns a `PreToolUse` guard whose denial is lost with no sign.

What I traced and found sound:

- **One call, one answer.** Each dispatch emits one request and never retries. The deadline clears its timer and its abort listener. An answer that comes later is ignored. The session, the bridge generation, the trust and the cancel signal are read again before an answer counts, and once more after its context is saved.
- **Failures.** A timeout, an error result, a missing server and broken JSON each give a notice, and on `PreToolUse` also the line that the hook did not check the action. An answer that the adapter cut refuses the call. Each `onFailure` value that is set and is not `"continue"` blocks, on `mcp_tool` hooks only. With no adapter, the hook is skipped.
- **Input.** Only own properties of the payload fill a reference, and a key `__proto__` stays data. The walk over a deep input cannot overflow the stack.
- **Text.** The debug log gets fixed codes. A notice holds a fixed sentence and the declared server and tool, redacted. The server's error text never appears.
- **Session starts.** Pi gives the reason `startup` at launch, with `--continue` and with `--resume`, so none of them owes a run. `/reload` returns before the ledger. An owed run is taken once, and every error in it is caught.
- **Verdicts.** Install, update, `apply`, enable, list and `info` all read `effectiveMcpCompatibility` and `mcpDependencyOf` with the same two facts. An unreadable record excuses only the kind that the active MCP implementation alone drops.
- **Project scope.** The late run and the server table take the project scope only when Pi trusts it and the two scope roots are distinct.

Two unit test files ran and passed: `test/bridges/hooks/mcp-tool-exec.test.ts` (117 cases) and `test/bridges/hooks/late-session-start.test.ts` (25 cases). A throwaway script ran the adapter's own result code and this project's readers for WR-01. I ran no full check, no cucumber scenario, no network request and no model call. The probe results that I cite come from the phase's research document, not from new runs.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: A denial beside a resource is lost with no sign when the whole result is over 16 KiB

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts:39-56`, `extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts:136-175` (`decisionOf`)

**Issue:** pi-mcp-adapter keeps the server's own result in `details.mcpResult` only up to 16 KiB of JSON. Above that it stores a summary with no `content`. When the text is still within the adapter's output limits, there is no `outputGuard` either. `mcpAnswerText` then reads the text that the adapter shows the model. In that text the adapter has turned each resource, resource link and audio part into a text part. Claude Code leaves these parts out.

Failure scenario, with a `PreToolUse` hook on Bash and no `onFailure`:

1. The server answers with two parts: a text part `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",...}}`, and an embedded text resource of 20,000 characters with the scan report.
2. The adapter sets `mcpResult` to `{ omitted: true, ... }` and gives the denial and `[Resource: scan://report]\nrrr...` as two text parts.
3. `mcpAnswerText` joins them. The text starts with `{` and does not end with `}`, so `isBrokenJson` answers no, and `parseHookStdout` returns `{ kind: "noop" }` with no failure.
4. The Bash command runs. The user sees no notice, not even the line that the hook did not check the action. The debug log has no code for it.

I reproduced steps 2 and 3 with the adapter's `resolveMcpResultContent` and `guardMcpOutput`. With a resource of 1,000 characters the same answer denies the call. With 60,000 characters the adapter cuts the text and the call is refused. Only the range between them passes. A strict hook is safe, because the text counts as no hook output and blocks.

The same path reads a large answer that has only `structuredContent` as hook output, although D-RG14-03 ignores `structuredContent`. It also drops the last text part of the server when that part starts with `structuredContent:` and a line break. Both need more than 16 KiB too.

**Fix:** When `mcpResult` is a summary, use its `contentSummary`. It lists the type of each original part, in the order of `content`. Keep the parts of `content` whose original type is `text` or `image`, and ignore every part after them. That also replaces the test for `structuredContent:`. Return an empty text when `contentBlocks` is 0. Return `undefined`, the cut answer that `PreToolUse` already refuses, when `contentSummary` is missing or its last entry has the type `omitted` (more than 20 parts). Add rows to `mcp-tool-answer.test.ts` for a denial beside a large resource, a large answer with only `structuredContent`, and a summary with no list. The present row for `{ omitted: true }` with no `outputGuard` then expects a cut answer, and the row for a large text needs a `contentSummary`.

## Info

### IN-01: The adapter key of a plugin whose servers cannot be read still reaches its server

**Severity:** INFO

**File:** `extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts:55-77` and `117-131`, `extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts:68-77`

**Issue:** `hookMcpServerKey` refuses an adapter key only when the table holds it. A record whose plugin root lies outside its clone root reads as unreadable, and `recordedMcpServerNames` turns that into an empty list. Its entries can still be in `mcp-adapter.json`. A hook of plugin `a` that names `plugin_b_db` then reaches the server of plugin `b`. Claude Code finds no server under that name. The 14-04 summary records this limit. The harm is small, because a hook may call each server that the user configured, and the state file must already be damaged.

**Fix:** If you close it, let the table also hold the generated keys in the record's `resources.mcpServers`, for refusal only. Do not refuse by a name pattern, because a user's own server can match it. Leaving it as a documented limit is also acceptable.

## Judgements the caller asked for

### 1. No scenario for `/new`, resume and fork with the adapter first, or for `SessionEnd` at exit with the adapter last

**Verdict: no defect, and no scenario is required.**

- **`/new`, resume, fork.** The hook runs from `resources_discover`, which Pi emits after every `session_start` handler has returned. So the adapter has opened its session in either load order, and this extension's code reads nothing that depends on the order. The phase's probe saw the call work after `/new` in both orders. A failed call would show as a debug code, and nothing could throw out of the event. The step that loads the adapter first already exists for the restored model scenario, so one `/new` scenario with it would be a cheap guard against a later Pi or adapter release. It is optional.
- **`SessionEnd` at exit.** With the adapter last, this extension's `session_shutdown` handler runs while the adapter still has its session, so the call can go out. It goes out only after a session with a turn, and the wait has the limit of every `SessionEnd` hook. With the adapter first, the call fails at once as not connected. D-RG14-05 documents both. `SessionEnd` can never block, so neither order can change an action. A scenario would only pin a documented difference.

### 2. A strict copy before a lax copy of the same hook becomes lax

**Verdict: acceptable, not a defect.** Two copies merge only when they come from the same plugin root, so another plugin can never weaken a guard. The case needs one plugin, or a plugin and its own skill, to declare the same call twice with different `onFailure` values. The rule is D-CF5-10: the first copy's place and the last copy's fields. The project measured that rule in Claude Code for command hooks and uses it for each type. The research shows that Claude Code also leaves `onFailure` out of the identity of an `mcp_tool` hook. No run shows which copy wins there, so a stricter rule here would be a divergence with no evidence behind it.

If a later run shows that Claude Code keeps the strict copy, the smallest change is in `mergedHook` (`bridges/hooks/dispatch.ts:248-256`): for `mcp_tool`, keep the first copy's `onFailure` when `blocksOnFailure` holds for it and not for the last copy.

### 3. The handler type at the timeout call sites

**Verdict: correct, nothing left over.** All six call sites of `resolveTimeoutSeconds` pass the type of the entry that they run, as a literal: `mcp-tool-exec.ts` passes `"mcp_tool"`, `http-exec.ts` `"http"`, `dispatch-prompt.ts` `"prompt"`, `dispatch-agent.ts` `"agent"`, and `dispatch-exec.ts` and `async-rewake/registry.ts` `"command"`. The router sends each executor only its own type, and the async lane takes only command hooks. So the literal always equals `entry.handlerDecl.type`.

---

_Reviewed: 2026-12-23T21:29:24Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
