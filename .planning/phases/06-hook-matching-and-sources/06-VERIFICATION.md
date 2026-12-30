---
phase: 06-hook-matching-and-sources
verified: 2026-12-30T22:42:06Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/PROJECT.md",".planning/phases/06-hook-matching-and-sources/06-01-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-01-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-02-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-02-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-03-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-03-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-04-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-04-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-CONTEXT.md",".planning/phases/06-hook-matching-and-sources/06-RESEARCH.md",".planning/phases/06-hook-matching-and-sources/06-REVIEW-FIX.md",".planning/phases/06-hook-matching-and-sources/06-REVIEW.md",".planning/phases/06-hook-matching-and-sources/06-SECURITY.md",".planning/phases/06-hook-matching-and-sources/06-VALIDATION.md","CHANGELOG.md","docs/hooks-compatibility.md","docs/parity/README.md","docs/parity/hook-matchers.md","docs/parity/hook-running.md","docs/parity/hook-tool-names.md","docs/parity/settings-and-variables.md","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/equivalent-tool.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts","extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts","extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts","extensions/pi-claude-marketplace/domain/components/hook-events.ts","extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts","extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts","extensions/pi-claude-marketplace/domain/components/hooks.ts","extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts","extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts","extensions/pi-claude-marketplace/domain/components/hooks/partition.ts","extensions/pi-claude-marketplace/domain/hooks-composition.ts","extensions/pi-claude-marketplace/domain/hooks-resolution.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts","extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","features/hook/agent-tool.feature","features/hook/configuration.feature","features/hook/disable-all-hooks.feature","features/hook/equivalent-tools.feature","features/hook/handler-types.feature","features/hook/matchers.feature","features/hook/mcp-tool-names.feature","features/hook/rewrite-identity.feature","features/hook/session.feature","features/hook/sources.feature","features/hook/tool-use.feature","parity/hook-matchers.json","parity/hook-running.json","parity/hook-tool-names.json","parity/settings-and-variables.json","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/equivalent-tool.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/if-field/glob.test.ts","test/bridges/hooks/if-field/index.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/unchecked-calls.test.ts","test/domain/components/hook-events.test.ts","test/domain/components/hooks/matcher.test.ts","test/domain/components/hooks/partition.test.ts","test/domain/plugin-resolver.test.ts","test/index.test.ts","test/persistence/config-io.test.ts","test/persistence/config-merge.test.ts"]
covered_digest: "v5:sha256:139aa3155baebbee4871dede17dc9578765156ce759c5e04dbbf8fdaf6765556"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
---

# Phase 6 verification — Hook matching and sources

Initial verification of `ec2ecd409..da0ba9ae3` on `features/gaps3`. The goal was to match Claude Code’s hook selectors where Pi has an equivalent, preserve installation and source rules, and let users turn off all plugin hooks.

## Goal achievement

### Observable truths

The four plans refine the five roadmap criteria. Each row includes its plan-specific checks. Paths below are relative to `extensions/pi-claude-marketplace/` for production and `features/hook/` for scenarios.

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | SessionStart matches start.* and tool conditions select only eligible calls. | VERIFIED | session.feature:613 records startup and excludes resume. configuration.feature and mcp-tool-names.feature distinguish bare names, search patterns, full identities and misses. Skill(name), MCP wildcards, input-field conditions, blank and malformed rules select nothing. A named deny test confirms the separate whole-tool fallback. |
| 2 | Equivalent Pi and companion operations reach the correct guards. | VERIFIED | equivalent-tools.feature:6–181 records edits, staged reads, commands, Workflow, messaging, stops, schedule operations, discovery and MCP resources. Dispatch and equivalent-tool owner cases reject foreign sources and hidden-name retries. rewrite-identity.feature covers changed operations. ListAgents has no equivalent under D-CPL-06. |
| 3 | Only a wholly unsupported exact tool list requires partial consent for that reason. | VERIFIED | matchers.feature:228,249 checks a Bash run for a mixed group and the partial-install hint plus empty install state for NotebookEdit alone. |
| 4 | Malformed sources make a plugin unavailable. Bare maps work at the default path and fail in named files. | VERIFIED | sources.feature checks a named file missing its wrapper, an invalid sibling alongside valid hooks at line 357, and a default bare map producing exactly one recorded write after reload at line 1340. |
| 5 | One setting suppresses plugin hooks until removed or overridden. | VERIFIED | disable-all-hooks.feature checks zero installed and skill runs while Bash creates a marker. Its three restoration examples require both recordings. The named event-router case removes the project setting and checks both scopes resume. |

### Required artifacts and key links

All four plans declare truths only. Both GSD artifact and key-link queries returned 66 for each plan. The following checks trace the required paths directly.

| Artifact | Consumer and purpose | Status |
|---|---|---|
| domain/components/hook-events.ts:395–425 | hooks/partition.ts and bridges/hooks/dispatch.ts:268 use closedSetMatcherValues for admission and runtime matching. Invalid or timed-out patterns return no values. | VERIFIED, WIRED |
| domain/components/hooks.ts and bridges/hooks/if-field/index.ts:162–265,424–482 | Parsed conditions reach routing entries and dispatch.ts:319–330 alongside the matcher. Unreadable hook rules return no-call. | VERIFIED, WIRED |
| domain/components/hooks/matcher.ts:55–140 and bridges/hooks/equivalent-tool.ts:25–169 | dispatch.ts:199–247,1585–1595,2138–2148 uses provider and operation checks before and after execution. event-adapters.ts:369–396 checks decoded changes before mutation. | VERIFIED, WIRED |
| domain/hooks-composition.ts:394–416 and domain/hooks-resolution.ts:112–135 | Source validation precedes composition. domain/plugin-resolver.ts:1050–1055,1156–1169 rejects structural errors even with partial consent. orchestrators/plugin/install-outcome.ts:979–989 chooses the consent gate. | VERIFIED, WIRED |
| persistence/config-io.ts:79 and config-merge.ts:210–229 | bridges/hooks/event-router.ts:2209–2239 passes only a trusted distinct project and sets the runtime flag before dispatch. runtime.ts:742–752 hides every bucket while disabled. | VERIFIED, WIRED |

### Data-flow trace

| Source | Value and destination | Status |
|---|---|---|
| Plugin source JSON and Pi event | Parsed groups and predicates select recordings for the actual event and input. | FLOWING |
| Pi tool inventory, command registrations and staged files | index.ts supplies stagedSkillName. The bridge verifies ownership, carries native identity through rewrites and selects the hook-visible operation. | FLOWING |
| Scope configuration files | First valid explicit boolean in project local, project base, user local, user base order controls bucket reads. Absence restores the false default. | FLOWING |

### Behavioral spot-checks

Each used `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' test/bridges/hooks/<module>.test.ts` on Node v26.15.1.

| Module | Exact title | Result |
|---|---|---|
| event-router | a trusted project stops SessionStart hooks in both scopes until the setting is removed | PASS 1/1 |
| event-adapters | allows a rewrite within the schedule deletion operation | PASS 1/1 |
| if-field/index | only a full MCP name selects a tool | PASS 1/1 |
| if-field/index | unreadable deny rules keep their whole-tool limit and report it | PASS 1/1 |

I compared the checkout with da0ba9ae39bbc0979cae094c486ffb2f5bb5c97d. Only planning Markdown differed, including untracked files. The same-session logs record Node v26.15.1 and the following full gate results.

| Command | Evidence | Result |
|---|---|---|
| npm run check:merge | tmp/phase6-merge.log and tmp/phase6-final.log, static checks including parity, unpaired tests, integration and direct coverage, 572 LCOV records | Exit 0 |
| npm run test:cucumber:profile -- --profile builtin --parallel 5 | tmp/phase6-final.log, 360 scenarios and 5,158 steps | Exit 0 |
| npm run test:cucumber:profile -- --profile adapter | tmp/phase6-serialized.log, 4,528 scenarios and 61,769 steps | Exit 0 |

The earlier five-worker adapter attempt timed out waiting for the background hook in async.feature:508. The complete serialized rerun passed on unchanged inputs.

### Probe execution

No shell probes declared or discovered. TN-21 research records a binary inspection and a tools-reference comparison. No authenticated cross-session trial was performed. The documented recipient list differs from a list of subagent runs, so the ledger excludes ListAgents and no alias was added.

### Requirements coverage

| Requirement | Plan | Description and evidence | Status |
|---|---|---|---|
| PHRN-01 | 06-01, 06-04 | Event patterns and conditions, row 1 | SATISFIED |
| PHRN-02 | 06-02 | Equivalent operations and source verification, row 2 | SATISFIED |
| PHRN-03 | 06-04 | Missing and mixed tool selections, row 3 | SATISFIED |
| PHRN-04 | 06-04 | Source validation and wrappers, row 4 | SATISFIED |
| PHRN-10 | 06-03 | Disable and restore, row 5 | SATISFIED |

No orphaned Phase 6 requirements or plan prohibitions.

### Decision Coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The frontmatter preserves the parser's zero counts. Manual review matched both headings to PROJECT.md:3364–3365, the hook matchers and hook running ledgers, and rows 3–4 above.

### Test quality audit

| Files | Linked requirements | Active | Skipped | Circular | Strongest assertion | Verdict |
|---|---|---|---|---|---|---|
| configuration, mcp-tool-names, session and if-field tests | PHRN-01 | Yes | 0 | No | Actual recorded calls and exclusions | PASS |
| equivalent-tools, rewrite-identity, dispatch and event-adapters | PHRN-02 | Yes | 0 | No | Operation-specific payloads and retained original inputs | PASS |
| matchers, sources, partition and plugin-resolver | PHRN-03, PHRN-04 | Yes | 0 | No | Consent result, diagnostics, installed state and file contents | PASS |
| disable-all-hooks, event-router, config-merge and runtime | PHRN-10 | Yes | 0 | No | Suppression, continuing command execution and restoration | PASS |

The expected records are explicit fixtures. Test writes supply input files or record observable effects. No insufficient assertions identified for these requirements.

### Anti-patterns and review

No unresolved debt markers or output stubs. The X sequence in PROJECT.md:2925 is a temporary-directory example. The empty runtime bucket implements suppression. CR-01 and CR-02 are addressed by the pre-mutation operation check and verified-name matching. WR-01 is corrected in the predicate and routing contracts. The security review's trust, source and consent controls are present.

### Human verification required

None. All five criteria have automated evidence. The pre-merge interpretation notes remain separate from phase acceptance.

### Gaps summary

Passed 5/5. No blocking or deferred gaps.
