---
phase: 11-http-hooks
reviewed: 2026-12-21T22:37:10Z
depth: standard
files_reviewed: 82
files_reviewed_list:
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/research/claude-http-hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/abort.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-headers.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/http-allowlist.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
  - extensions/pi-claude-marketplace/platform/http-hook-request.ts
  - extensions/pi-claude-marketplace/shared/ipv6.ts
  - extensions/pi-claude-marketplace/shared/redact-credentials.ts
  - features/hook/agent-tool.feature
  - features/hook/handler-types.feature
  - features/hook/http-answers.feature
  - features/hook/http-info.feature
  - features/hook/http-sessions.feature
  - features/hook/http-settings.feature
  - features/hook/http.feature
  - features/hook/model-switch.feature
  - features/lib/hook-files.ts
  - features/lib/http-hook-server.ts
  - features/step_definitions/hook/http-answers.steps.ts
  - features/step_definitions/hook/http-sessions.steps.ts
  - features/step_definitions/hook/http-settings.steps.ts
  - features/step_definitions/hook/http.steps.ts
  - features/step_definitions/skill/frontmatter-hooks.steps.ts
  - features/support/world.ts
  - rule-packs/architecture.json
  - test/bridges/hooks/abort.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/http-headers.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/on-failure.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/subagent-start.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/domain/components/hooks.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/http-address.test.ts
  - test/domain/components/hooks/http-allowlist.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/components/hooks/schema.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/resolver-types.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/persistence/config-io.test.ts
  - test/persistence/config-merge.test.ts
  - test/persistence/config-write-back.test.ts
  - test/platform/hosted-manifest-fetch.test.ts
  - test/platform/http-hook-request.test.ts
  - test/shared/ipv6.test.ts
findings:
  critical: 0
  warning: 0
  info: 0
  total: 0
  necessity: 0
status: clean
---

# Phase 11: Code Review Report

**Reviewed:** 2026-12-21T22:37:10Z

**Depth:** standard

**Files Reviewed:** 82

**Status:** clean

## Summary

All reviewed files meet quality standards. No issues found.

The second review covered the 82 supplied paths at `07b993e8`, including all 22 files changed since `3d8d3084`. All seven prior blockers, both warnings and the additional save failure case T-11-33 are resolved. All 18 focused regression tests passed under Node v26.15.1 in a temporary Pi home. The coordinator's combined `npm run check` was still running at review time.

## Structural Findings (fallow)

The supplied audit at `cf6c4200` recorded 34 complexity estimates and 155 large functions in scope, with no dead code or duplicate groups. For the fixes, `fallow audit --base 3d8d3084 --no-cache --gate all` passed at `07b993e8` with zero dead code, complexity or duplication findings. The default audit could not create a temporary base worktree, so the second check assessed all findings in changed files without attributing them to individual revisions.

## Narrative Findings (AI reviewer)

No open findings. The following checks cover the previous failure modes.

| Prior item | Evidence in the reviewed tree |
| --- | --- |
| CR-01, CR-02, CR-03 | `hook-labels.ts:61-77` replaces the declared URL with its sanitized form. `http-exec.ts:197-210` refuses port zero before header expansion. `config-merge.ts:224-258` distinguishes a missing file from a dangling link. |
| CR-04 | `runtime.ts:697-706` transfers turn eligibility once for the same session manager and ID. `http-sessions.feature:68-84` checks two silent reloads and one final POST. |
| CR-05, CR-07 | `http-exec.ts:240-275` covers the settings read and request with one deadline. `http-exec.test.ts:203-310,358-386` checks adapter calls after delayed reads, including a positive control. |
| CR-06 | `http-exec.ts:96-106` retains failures on SubagentStart and PostModelSwitch. The scenarios in `agent-tool.feature:38-73` and `model-switch.feature:617-644` check both notices and continued execution. |
| T-11-33 | `http-exec.ts:142-157` replaces the filesystem error before truncation. `http-exec.test.ts:1082-1109` and `http-answers.feature:202-224` verify the user and project cases. |
| WR-01, WR-02 | `rule-packs/architecture.json:110-150` limits the adapter's imports. `docs/hooks-compatibility.md:780-782` explains the host wildcard risk, with paired cases in `http-allowlist.test.ts:39-50`. |

---

_Reviewed: 2026-12-21T22:37:10Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
