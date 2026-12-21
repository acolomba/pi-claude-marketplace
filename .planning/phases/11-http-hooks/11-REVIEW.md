---
phase: 11-http-hooks
reviewed: 2026-12-21T21:43:09Z
depth: standard
files_reviewed: 78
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
  - features/hook/handler-types.feature
  - features/hook/http-answers.feature
  - features/hook/http-info.feature
  - features/hook/http-sessions.feature
  - features/hook/http-settings.feature
  - features/hook/http.feature
  - features/lib/hook-files.ts
  - features/lib/http-hook-server.ts
  - features/step_definitions/hook/http-answers.steps.ts
  - features/step_definitions/hook/http-sessions.steps.ts
  - features/step_definitions/hook/http-settings.steps.ts
  - features/step_definitions/hook/http.steps.ts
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
  critical: 7
  warning: 2
  info: 0
  total: 9
  necessity: 0
status: issues_found
---

# Phase 11: Code Review Report

**Reviewed:** 2026-12-21T21:43:09Z

**Depth:** standard

**Files Reviewed:** 78

**Status:** issues_found

## Summary

Hold shipment. HTTP hook errors can expose credentials, and the request can go to a different port from the one the policy allowed. A broken link to a policy file also leaves the hook unrestricted when no other layer sets limits. The remaining blockers concern session lifecycle, deadlines, notices and tests that miss a request after trust changes.

The review covered the supplied paths from `6eb4717d` through `cf6c4200` against D-RG11-01 through D-RG11-06. I used the coordinator's `npm run check` result (exit 0, Node v26.15.1, combined tree at `9b932708`). The comparison outside planning Markdown was empty. I checked URL handling locally without opening a connection and traced reload through the installed Pi 1.9.1 sources. I did not rerun the suite or contact external services.

## Structural Findings (fallow)

The supplied audit at `cf6c4200` uses the merge base with origin/main (`261a45c0`). Filtering to the 78 paths leaves 34 complexity estimates (11 introduced, 11 worsened, 12 inherited) and 155 large-function entries. The audit reports zero dead-code issues and zero duplicate groups. These estimates cover a broader history than Phase 11. They do not measure direct test coverage.

The new HTTP modules account for four of the complexity estimates. Cyclomatic complexity is 13 in `extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts:202`, 13 and 11 in `extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts:25,48`, and 11 in `extensions/pi-claude-marketplace/platform/http-hook-request.ts:160`. The narrative counts below cover verified defects.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A valid URL spelling leaks Basic credentials in hook diagnostics

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts:60-80`

**Issue:** Node accepts `http:///user:pw@localhost/foo` and parses the username and password. In an offline check, `redactHttpHookText(url, url)` returned this entire string unchanged. The prefix check accepts the extra slash. The shared spelling detector then sees an empty authority and no query or fragment (`extensions/pi-claude-marketplace/shared/redact-credentials.ts:229-234`). The raw credential reaches the failure log, notices and model-facing block reason through `extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts:96-111` and `extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts:147-154`. This violates D-RG11-04 even if the request is refused locally.

**Fix:** Parse the declared URL, clear username, password, search and hash, and replace its exact raw occurrence with the sanitized form before the shared redaction pass. Keep the placeholder for invalid inputs. Test a credentialed extra-slash URL without a query in both a refusal and a blocking failure, checking logs and visible output.

### CR-02: An allowed port zero becomes port 80 or 443 on the wire

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/platform/http-hook-request.ts:87-98`

**Issue:** The policy checks the URL with its explicit `:0` at `extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts:182-192`. The adapter then passes the URL directly to Node. With the agent disconnected, Node v26.15.1 selected port 80 for `http://localhost:0/` and 443 for the HTTPS equivalent. Both URLs passed their exact `:0` patterns. The proxy probe already accounts for this substitution at lines 145-146, but authorization and the host inventory still refer to port zero. A different service receives the event.

**Fix:** Reject an explicit zero port before authorization and header expansion, or normalize it to the actual transport port consistently before policy checks, display and sending. Test both protocols with a disconnected agent and verify that an exact zero-port rule cannot authorize a default-port request.

### CR-03: An unreadable symlinked policy can silently enable all HTTP hooks

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/persistence/config-merge.ts:231-254`

**Issue:** If a user links a config file to a managed file and its target disappears, `readFile` reports `ENOENT`. The general config reader maps every such error to `absent` at `extensions/pi-claude-marketplace/persistence/config-io.ts:132-139`. The HTTP merge skips this layer. When it held the only restrictions, the next event defaults to all URLs and all hook-listed variables that pass the credential filter. The participating config entry still exists and cannot be read. D-RG11-02 requires that case to block requests.

**Fix:** For HTTP policy reads, distinguish a missing entry from an unresolved link. On an absent result, use `lstat` to confirm absence and return the existing unreadable result for a dangling link or inspection failure. Cover a working restrictive link, removal of its target, restoration and a genuinely absent config.

### CR-04: A real Pi reload loses the turn that enables the final HTTP event

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts:414,498-504`

**Issue:** After a turn, `/reload` followed by quit without another turn drops the HTTP SessionEnd hook. The reset exception at `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:1944-1946` only preserves a flag on an existing runtime. Pi 1.9.1 invalidates the old runner, reloads extensions and emits the reload event to a new runner (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:3157-3184`). The loader calls the factory again (`node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/loader.js:541-564`), which creates a fresh hooks runtime at `extensions/pi-claude-marketplace/index.ts:164`. The test at `test/bridges/hooks/event-router.test.ts:6538-6552` reuses one runtime. The reload scenario at `features/hook/http-sessions.feature:49-55` never starts a turn.

**Fix:** Transfer the turn flag across a reload for the same live session only. Keep new, resumed, forked and command-only sessions offline. Add a real Pi scenario that runs a turn, reloads, checks zero requests at reload, then quits and checks exactly one final POST.

### CR-05: A stalled policy read can hold shutdown past the entire deadline

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts:225-260`

**Issue:** The settings promise is awaited before `withHookDeadline` starts. A pending read prevents both timeout and cancellation from settling the executor. Even a read that completes after 1.5 seconds can start a fresh 1.5-second SessionEnd request. The concurrent dispatcher waits for every result. The existing timer tests at `test/bridges/hooks/http-exec.test.ts:584-620` advance time only inside the request callback.

**Fix:** Start the event budget before awaiting settings. Race the shared read against cancellation and the deadline, check the signal again before sending, and give the transport only the remaining budget. With a deferred settings promise, verify that shutdown settles at the cap, cancellation settles immediately and resolving the promise later sends nothing.

### CR-06: Blocking failure policy suppresses notices on two events that cannot block

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts:96-111`

**Issue:** On SubagentStart and PostModelSwitch, `onFailure: "block"` converts an HTTP failure to a plain block with no `fromStderr` or failure record. Both handlers discard plain blocks. See `extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts:43-49,101-110` and `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:668-677,750-763,820-824`. A failed request that normally produces a notice becomes silent with this setting. D-RG11-04 requires failures to remain visible on these events. The executor test at `test/bridges/hooks/http-exec.test.ts:724-761` stops at the intermediate block.

**Fix:** Keep the HTTP failure as a nonblocking failure on these two events. Preserve successful context handling and suppression of actual JSON blocks. Verify the final notice for a failed HTTP reply under both policies through the event handlers.

### CR-07: Stale request tests swallow their own failed assertions

**Severity:** BLOCKER

**File:** `test/bridges/hooks/http-exec.test.ts:168-185,235-273`

**Issue:** The test request callback calls `assert.fail` if invoked. When trust or generation has changed, the executor catches that assertion and returns the expected noop at `extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts:266-269`. Removing the pre-send stale check can therefore leave the tests green while the request reaches the adapter. The cancellation case also checks only the final result.

**Fix:** Record calls outside the executor with a spy or array, return a normal reply from the callback, and assert zero calls after awaiting the decision. Use a deferred settings read to control the ordering and a positive control with unchanged trust.

## Warnings

### WR-01: The network exemption covers more modules than the decision permits

**Severity:** WARNING

**File:** `rule-packs/architecture.json:110-132`

**Issue:** The file exclusion applies to the entire import ban. It also exempts runtime imports of TCP, TLS, datagrams, HTTP/2 and Undici in the request adapter. D-RG11-03 grants an exception for HTTP, HTTPS and DNS. The adapter currently uses `node:net` for types only at `extensions/pi-claude-marketplace/platform/http-hook-request.ts:8`.

**Fix:** Split the HTTP, HTTPS and DNS specifiers into a rule with the single exclusion. Keep the remaining runtime imports banned everywhere and accommodate the type-only import separately. Include the DNS promises entry points in the scoped rule and verify it with small import fixtures.

### WR-02: Host wildcard guidance omits that a path can satisfy a host suffix

**Severity:** WARNING

**File:** `docs/hooks-compatibility.md:780`

**Issue:** The full-string wildcard rule permits a slash anywhere in a wildcard. In `extensions/pi-claude-marketplace/domain/components/hooks/http-allowlist.ts:25-47,55-68`, the matcher can locate a literal domain suffix in a path on a different host. The extra check for userinfo does not constrain that match. The guide mentions slashes but leaves readers without a warning that a wildcard subdomain pattern cannot enforce a host boundary.

**Fix:** Document that consequence explicitly and recommend literal authorities with wildcards confined to the path for destination restrictions. Add a test distinguishing host matching from path matching. If the maintainer requires isolated host wildcards, record the change to D-RG11-02 and match the authority separately.

---

_Reviewed: 2026-12-21T21:43:09Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
