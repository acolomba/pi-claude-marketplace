# Phase 10 — Shell environment and watch hook patterns

Mapped on features/gaps15 with the merged Phase 9 tree and initialized dependencies. Phase 10 research and ROADMAP define the scope. Paths below beginning with `bridges/`, `domain/`, `platform/`, or `persistence/` are relative to `extensions/pi-claude-marketplace/`.

## File classification and ownership

| Owner | Files or seams | Role and data flow |
|---|---|---|
| Hook registration and session state | `bridges/hooks/event-router.ts`, `routing-state.ts`; optional focused instructions and watch coordinator modules with paired tests | Hook, event-driven |
| Event contract and execution output | `domain/components/hook-events.ts`, `hooks/matcher.ts`, `hooks/hook-output.ts`; `bridges/hooks/hook-payload.ts`, payload modules, `dispatch.ts`, `wire-protocol.ts`, `exec-result.ts`, `event-adapters.ts` and paired tests | Model, transform |
| File observation | New focused `platform/` watcher and paired test | Service, file I/O and events |
| Hook process environment | `bridges/hooks/hook-env.ts`, `hook-shell.ts`, `spawn-helpers.ts`, sync and async spawn entry points and paired tests | Utility, transform and process I/O |
| Ledger | Applicable source rows under `parity/` and rendered pages under `docs/parity/` | Configuration, batch |

Sequence contract before consumers. Give one task ownership of the router and one of the shared result pipeline. Let the watcher own observation and the bridge own trust, active targets, session identity, and dispatch. Check existing browser tests that deliberately use ConfigChange as an unsupported example once it becomes runnable.

## Pattern assignments

### Registration and instructions

- **Closest analog** `bridges/hooks/event-router.ts:472,1885,1926,1979–2050,2345–2371,2465–2475`. Reuse the registered first-agent and successful-compaction callbacks. Registration uses `bindWithMode((generation) => createBeforeAgentStartHandler(runtime, generation, pi, opts.executor))`; the compaction callback checks the current session and runs compact SessionStart before PostCompact. Preserve the pending context drain and the Phase 9 lifecycle ordering. Follow the same generation guard before dispatch and after any await. Scope state to the own session, reset it on retirement, and recheck actual session identity so a late result cannot be applied to a replacement session.
- Use the native `event.systemPromptOptions.contextFiles` snapshot on the first `before_agent_start`. Preserve order, deduplicate absolute paths, and derive User or Project from the selected path and resolved Pi agent folder. Keep startup pending and queue successful compaction reasons if their event precedes the first snapshot. Replay cached paths on successful compaction with `compact`. No model run means no structured startup snapshot, and the cached paths establish no reread from disk. See Phase 10 research for the installed API evidence and deferred load reasons.
- **Test analog** `test/bridges/hooks/event-router.test.ts:1537–1558,2070,2343,2368,9384`. Capture the callbacks with `registeredHandler(registrations, "before_agent_start")` and invoke with the existing fixture context. Assert exact payloads and counts through repeated turns, pending compaction, successful compaction and retired callback invocation.

### Matchers and payloads

- **Closest analog** `domain/components/hook-events.ts:203,303,380,419` and `bridges/hooks/event-router.ts:824–834`. Add closed-set rules for `InstructionsLoaded.load_reason` and `ConfigChange.source`, using the same vocabulary for payload and matcher validation. In `bridges/hooks/dispatch.ts:276,335–345,608–617,2628,2968–3004`, follow the existing route that filters entries by matcher and `if` before deduplication and execution. Use `collectBucketOutcomes` for event-specific effects, preserving the existing executor and approval boundary.
- FileChanged has two distinct uses for the same raw matcher. Build watched paths from the pipe-separated literal values relative to the working directory. An omitted matcher contributes no names and `*` contributes a literal filename. For dispatch, match the changed file name with the established name-rule parser and predicate in `domain/components/hooks/matcher.ts:147–170`. Use the retained `RoutingEntry.rawMatcher` in `bridges/hooks/routing-state.ts:45–78` for subscriptions. Consult Phase 10 research and the FileChanged ledger before normalizing names.
- **Payload analog** `bridges/hooks/hook-payload.ts:106` and `bridges/hooks/payloads/session-start.ts`. Use the central payload builder for the common envelope and focused event field translators. FileChanged fields are absolute `file_path` and `event: "add" | "change" | "unlink"`. ConfigChange carries `source` and the known absolute `file_path`. InstructionsLoaded carries `file_path`, `load_reason`, and `memory_type`. Follow the research limits on instruction load reasons and Pi settings sources.

### Watch output and observation

- **Closest output analog** `domain/components/hooks/hook-output.ts:91–140` already validates SessionStart `watchPaths` as `Type.Optional(Type.Array(Type.String()))`. Give FileChanged the equivalent validation and retain `hookOutputStatus`'s wrong-event guard. In `bridges/hooks/wire-protocol.ts:289–332`, copy the pattern that lifts validated SessionStart `reloadSkills` into typed result metadata. Thread watch paths through matching outcomes to the coordinator, including late and compact SessionStart. Preserve declaration-order aggregation and distinguish absent and present arrays. Research leaves explicit empty FileChanged behavior uncertain for the baseline. Keep permanent matcher targets when replacing the dynamic list. SessionStart's existing context and notices retain their order.
- **Test analog** `test/domain/components/hooks/hook-output.test.ts:29` already rejects a non-array SessionStart value. Use the existing `test/bridges/hooks/wire-protocol.test.ts` answer harness for valid, malformed and wrong-event output. Exercise overlapping file and settings watches and a stale update at the registered-callback boundary.
- **No existing watcher analog in the platform layer.** The local research provides the closest trial. Watch parent directories and compare only exact target state, including inode changes on atomic replacement. Use nonpersistent handles and close them on retirement. Handle missing parents, absent filenames, duplicate notifications and callbacks queued across teardown. Reject invalid and remote UNC dynamic paths before filesystem access. Deliver each logical change once per event stream. Use only researched Pi settings locations with project trust and shared-root checks. Preserve explicit native reload and apply. Pi's native settings reload has no extension veto.

### PENF-01 environment exclusion

- **Closest analog** `bridges/hooks/hook-env.ts:123–166` builds isolated per-process environment and sets the contained `_shared/claude-env-${transCtx.ownSessionId}.env` path for SessionStart. Extend eligible commands to FileChanged and remove an inherited or injected `CLAUDE_ENV_FILE` on excluded routes. Keep the contained data-root check and existing lifecycle preparation in `event-router.ts:1808,1979` in the environment plan's scope.
- Resolve interpreter eligibility from the selected spawn plan. `bridges/hooks/hook-shell.ts:98–118` chooses PowerShell for explicit selection and Windows fallback without Git Bash. Checking only the declaration misses the fallback. `bridges/hooks/spawn-helpers.ts:112–141` has a separate direct argv route. Reuse its selection and define direct argv eligibility explicitly from the supported hook contract. Both sync `dispatch-exec.ts:199–232` and async `async-rewake/registry.ts:1074–1091` go through `prepareHookEnv`; verify both paths with one shared eligibility contract. Plan for PowerShell exclusion to hold even when the parent environment carries the file variable.
- **Test analog** `test/bridges/hooks/hook-shell.test.ts:67–117` injects a Windows host to exercise implicit selection. `test/bridges/hooks/hook-env.test.ts:87–120,174–224,394–414` covers env precedence, exclusion and distinct foreground child IDs. Assert the effective environment at spawn for explicit and fallback PowerShell, eligible FileChanged and existing SessionStart.

## Shared constraints

D-CPL10-01 and D-CPL10-02 control Setup and shell delivery. Record the native per-call shell import and environment gaps and the Setup decision in the ledger. Existing MCP approval and Pi tool registration remain the execution boundary. Use fixed debug diagnostics for watcher failures and avoid recording private watched paths or file contents.
