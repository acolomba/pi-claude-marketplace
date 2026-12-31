---
phase: 06-hook-matching-and-sources
verified: 2026-12-31T05:10:29Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/PROJECT.md",".planning/REQUIREMENTS.md",".planning/phases/06-hook-matching-and-sources/06-01-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-01-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-02-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-02-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-03-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-03-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-04-PLAN.md",".planning/phases/06-hook-matching-and-sources/06-04-SUMMARY.md",".planning/phases/06-hook-matching-and-sources/06-CONTEXT.md",".planning/phases/06-hook-matching-and-sources/06-RESEARCH.md",".planning/phases/06-hook-matching-and-sources/06-REVIEW-FIX.md",".planning/phases/06-hook-matching-and-sources/06-REVIEW.md",".planning/phases/06-hook-matching-and-sources/06-SECURITY.md",".planning/phases/06-hook-matching-and-sources/06-VALIDATION.md","CHANGELOG.md","docs/hooks-compatibility.md","docs/parity/README.md","docs/parity/hook-input.md","docs/parity/hook-matchers.md","docs/parity/hook-output.md","docs/parity/hook-running.md","docs/parity/hook-tool-names.md","docs/parity/settings-and-variables.md","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/equivalent-tool.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts","extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-use.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts","extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/tool-input-equivalent.ts","extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts","extensions/pi-claude-marketplace/domain/components/hook-events.ts","extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts","extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts","extensions/pi-claude-marketplace/domain/components/hooks.ts","extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts","extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts","extensions/pi-claude-marketplace/domain/components/hooks/partition.ts","extensions/pi-claude-marketplace/domain/hooks-composition.ts","extensions/pi-claude-marketplace/domain/hooks-resolution.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/skill-hooks.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts","extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","features/hook/agent-tool.feature","features/hook/configuration.feature","features/hook/disable-all-hooks.feature","features/hook/equivalent-tools.feature","features/hook/handler-types.feature","features/hook/matchers.feature","features/hook/mcp-tool-names.feature","features/hook/rewrite-identity.feature","features/hook/session.feature","features/hook/sources.feature","features/hook/tool-use.feature","features/skill/hooks.feature","features/skill/model-reads.feature","parity/hook-input.json","parity/hook-matchers.json","parity/hook-output.json","parity/hook-running.json","parity/hook-tool-names.json","parity/settings-and-variables.json","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/equivalent-tool.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/if-field/glob.test.ts","test/bridges/hooks/if-field/index.test.ts","test/bridges/hooks/payloads/tool-event-facts.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/tool-input-agent.test.ts","test/bridges/hooks/tool-input-equivalent.test.ts","test/bridges/hooks/unchecked-calls.test.ts","test/domain/components/hook-events.test.ts","test/domain/components/hooks/matcher.test.ts","test/domain/components/hooks/partition.test.ts","test/domain/plugin-resolver.test.ts","test/index.test.ts","test/persistence/config-io.test.ts","test/persistence/config-merge.test.ts"]
covered_digest: "v5:sha256:8a015319aa7f7ceea9a86bd3796c8254a4e25f9de9e736e231e0396e07939547"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
re_verification:
  previous_status: passed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 6 verification — Hook Matching and Sources

**Passed 5/5 on `47182c75e09dbbb40bf87a7a7a6cc59bbd5cb324`** on `features/gaps3`. Reverified at 2026-12-31T05:10:29Z. The previous report was stale after maintainer review. This check covers the original implementation from `ec2ecd409` and the follow-up after `3c515df0f`.

**Goal** — Match Claude Code’s hook selectors where Pi has an equivalent. Preserve the current installation and source rules. Let users turn off all plugin hooks.

## Goal achievement

### Observable truths

The four plans refine five roadmap criteria. The tool criterion follows the revised PHRN-02 and D-CPL6-04 through D-CPL6-06. Scenario paths below are relative to `features/hook/` unless specified.

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | `SessionStart` accepts `start.*` and tool conditions select only eligible calls. | VERIFIED | `session.feature:613` records startup and excludes the resume pattern. `configuration.feature:632` expects exactly one Read, one Grep and one Glob match across six calls. `mcp-tool-names.feature:1001` and the predicate tests distinguish full MCP names from wildcards. Blank, malformed, parameter and named Skill conditions select nothing. Deny rules keep their independent fallback. |
| 2 | Hooks select equivalent Pi and companion operations by provider and call, with translated inputs and supported rewrites. | VERIFIED | `equivalent-tools.feature` exercises edits, staged reads, plugin commands, Workflow, messages, stops, discovery and MCP resources. A single stop reaches the hook as `task_id: run-1` and the tool reports the rewritten target `run-2`. `agent-tool.feature:219–224` sends native `id` and asserts `to`. `rewrite-identity.feature` keeps a schedule listing intact and prevents a read from becoming a skill invocation. |
| 3 | Exact lists naming only unavailable tools require `--partial` to install other components. A mixed group retains the supported tool. | VERIFIED | `matchers.feature:228,249` verifies a Bash run for the mixed group, then a partial-install hint and empty installation state for NotebookEdit alone. All three Cron-only examples in `equivalent-tools.feature` require consent with pi-subagents installed. |
| 4 | Malformed sources make the plugin unavailable. A bare event map works at the default path and produces a diagnostic in a separately named file. | VERIFIED | `sources.feature:324–379` checks the named-file wrapper diagnostic and a malformed sibling alongside a valid source. Line 1340 exercises installation, reload and the default map's effect. `handler-types.feature:121` verifies refusal even with partial consent. |
| 5 | Setting `disableAllHooks` stops plugin hooks. Removing it restores them. | VERIFIED | `disable-all-hooks.feature:31–51` checks zero installed and skill hook runs while Bash creates a marker, then both recordings after removal or an explicit project override and reload. The router test removes the setting and sees both project and user dispatch resume. |

### Required artifacts and key link verification

All four plans specify truths only. Both `verify.artifacts` and `verify.key-links` returned 66 for each plan. The table records direct implementation and caller checks. Production paths are relative to `extensions/pi-claude-marketplace/`.

| Artifact | Key link and evidence | Status |
|---|---|---|
| `domain/components/hook-events.ts:395–432` | `hooks/partition.ts:80` and `bridges/hooks/dispatch.ts:267` call the same closed-set selector. A fixed script limits each regex to 500 ms. Invalid or timed-out patterns select nothing. | VERIFIED, WIRED |
| `domain/components/hooks.ts:487–503` | Only an absent condition bypasses compilation. `bridges/hooks/if-field/index.ts:162–265,424–482` compiles and evaluates the rule. `dispatch.ts:319–330` requires both the matcher and predicate. | VERIFIED, WIRED |
| `domain/components/hooks/matcher.ts:55–140` and `bridges/hooks/equivalent-tool.ts:20–175` | Admission classifies exact alternatives. Before and after execution, `dispatch.ts:199–246,1585–1595,2137–2166,2482–2506` resolves the provider and exposes one verified operation. `index.ts:134` supplies staged skill lookup. | VERIFIED, WIRED |
| `bridges/hooks/tool-input-equivalent.ts` | `tool-input-agent.ts:36–47` supplies pre-call, success and failure payloads. `event-adapters.ts:371–410` decodes rewrites and checks the operation before mutation. `payloads/tool-event-facts.ts` restores the native read for file results and replacements. | VERIFIED, WIRED |
| `domain/hooks-composition.ts:394–416` and `domain/hooks-resolution.ts:112–135` | Form and schema checks precede composition. Dropped groups contribute unsupported hooks. `orchestrators/plugin/install-outcome.ts:979–989` checks consent and `domain/plugin-resolver.ts:1050–1055,1156–1169` rejects structural failures under either gate. | VERIFIED, WIRED |
| `persistence/config-io.ts:79` and `config-merge.ts:210–229` | `bridges/hooks/event-router.ts:2203–2249` includes only a trusted, distinct project and sets the switch before dispatch, including on reload. `runtime.ts:742–752` suppresses all routing buckets while disabled. | VERIFIED, WIRED |

### Data-flow trace

| Source | Observed destination | Status |
|---|---|---|
| Hook file or skill metadata, Pi event and tool arguments | Parsed groups and predicates select actual hook recordings. Unknown skill events are filtered by `domain/skill-hooks.ts:62–92` before partitioning. | FLOWING |
| Pi inventory, command registry and installed skill paths | Verified identity and native facts reach hook input translation. A single stop round-trips through `task_id` to Pi's `ids`. Multiple stops retain `ids`. Staged reads retain the verified path and can return a replaced file result to the model, exercised in `features/skill/model-reads.feature:100,122`. | FLOWING |
| Scope configuration on session start or reload | First valid explicit boolean in project local, project base, user local, user base order controls dispatch. Absence defaults to false. | FLOWING |

### Behavioral spot-checks

Each named case ran independently with `timeout 9s node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern="<pattern>" test/bridges/hooks/<module>.test.ts`. Node reported the named test and zero skips for each run.

| Module | Pattern | Result |
|---|---|---|
| event-router | `a trusted project stops SessionStart hooks in both scopes until the setting is removed` | PASS 1/1 |
| event-adapters | `translates a TaskStop rewrite back to a single Pi target` | PASS 1/1 |
| dispatch | `checks read against \^Read\$ with its proven source` | PASS 1/1 |
| if-field/index | `only a full MCP name selects a tool` | PASS 1/1 |
| if-field/index | `unreadable deny rules keep their whole-tool limit and report it` | PASS 1/1 |

### Full gate evidence

The same-session record in `tmp/verified-gate.log` identifies the commit above and Node v26.15.1. The current Node version matches. The diff against that commit excluding planning Markdown was empty and there were no untracked inputs. The following recorded results match `06-VALIDATION.md` and together satisfy the full phase check. No full suite was repeated during verification.

| Command | Evidence | Status |
|---|---|---|
| `TEST_CONCURRENCY=6 timeout 2400 npm run check:merge` | `tmp/verified-merge.log` shows all eight static checks including features and parity, unpaired tests, integration and direct coverage with 573 merged LCOV records. | PASS, exit 0 |
| `npm run test:cucumber` | `tmp/verified-cucumber.log` shows adapter seed 653445 with 4,531 scenarios and 61,807 steps, then built-in seed 135525 with 360 scenarios and 5,158 steps. All passed. | PASS, exit 0 |

The earlier adapter failure involved an outdated SendMessage expectation. The current fixture verifies the native call and the translated hook input separately.

### Probe execution

No shell probe was declared in a plan or summary or discovered under `scripts/**/tests/`. For TN-21, `06-RESEARCH.md` records a binary inspection and tools-reference comparison. No authenticated cross-session trial was performed. The ledger documents the distinction between message recipients and run status under D-CPL-06. The scenario for messages and stops checks that `subagent_status` does not trigger `ListAgents`.

### Requirements coverage

| Requirement | Plan | Verified behavior | Status |
|---|---|---|---|
| PHRN-01 | 06-01, 06-04 | Closed event patterns, tool conditions, exclusion and deny semantics in row 1 | SATISFIED |
| PHRN-02 | 06-02 | Provenance, equivalent operations, input translation and guarded rewrites in row 2 | SATISFIED |
| PHRN-03 | 06-04 | Unsupported and mixed tool lists in row 3 | SATISFIED |
| PHRN-04 | 06-04 | Structural refusals and source wrappers in row 4 | SATISFIED |
| PHRN-10 | 06-03 | Scope precedence, trust, suppression, reload and restoration in row 5 | SATISFIED |

No orphaned Phase 6 requirements, plan prohibitions or deferred human checks.

### Decision Coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The frontmatter preserves the tool's zero counts. Manual comparison of `06-CONTEXT.md` with `PROJECT.md:3364–3369`, the parity rows, implementation and scenarios verified all six decisions.

| Decision | Evidence |
|---|---|
| D-CPL6-01 | Unsupported exact tools need explicit consent. Mixed lists still run supported hooks, as in row 3. |
| D-CPL6-02 | The default file accepts bare maps. Separately named files require a wrapper. Malformed entries still prevent installation, as in row 4. |
| D-CPL6-03 | `sources.feature:1306` requires partial consent for an unknown plugin event and runs its supported sibling. `features/skill/hooks.feature:867` checks full installation with an unknown skill event. |
| D-CPL6-04 | Pi schedules workflow scripts. The session-prompt Cron selectors have no mapping. The exact-list scenarios require consent and the regex scenario preserves the native schedule listing. |
| D-CPL6-05 | Staged skill reads match only Skill. Unrelated files named SKILL.md match Read. The dispatch and scenario assertions cover literal, regex and conditional selection. |
| D-CPL6-06 | The translated input and rewrite tests verify command, skill, search, stop, message, resource and workflow fields. They check retention of Pi-only options and refusal of a changed staged path, stop mode or cursor owner. |

### Test quality audit

| Test files | Requirement | Active | Skipped | Circular | Strongest assertion | Verdict |
|---|---|---|---|---|---|---|
| configuration, session, mcp-tool-names, if-field/index | PHRN-01 | Yes | 0 | No | Exact recordings and excluded calls | PASS |
| equivalent-tools, rewrite-identity, agent-tool, model-reads, dispatch, event-adapters, tool-input-equivalent | PHRN-02 | Yes | 0 | No | Verified payloads, rewritten target, unchanged original and model result | PASS |
| matchers, sources, handler-types, partition, plugin-resolver | PHRN-03, PHRN-04 | Yes | 0 | No | Installation state, diagnostics and recorded effects | PASS |
| disable-all-hooks, event-router, config-merge, runtime | PHRN-10 | Yes | 0 | No | Suppression, continuing tool execution and restoration | PASS |

The tests compare observed behavior against explicit expectations. Fixture writes supply inputs or record effects. No disabled requirement tests, circular expectations or insufficient assertions were found.

### Anti-patterns found

No unresolved implementation debt markers or output stubs. The empty runtime bucket implements suppression. The regex error path returns no selections. The remaining roadmap placeholders belong to future phase plans. The X sequence in PROJECT.md is a temporary-directory example. The reviewed identity fixes check both pre-mutation operation changes and hidden native names.

### Advisory (New Scope, Unevidenced)

None.

### Human verification required

None. The five criteria have automated evidence. The maintainer's recorded choices determine the limits of tool equivalence.

### Gaps summary

No blocking gaps or regressions. The Cron selectors remain outside the current mapping by D-CPL6-04 until a session prompt scheduler exists.

---

_Verified at 2026-12-31T05:10:29Z by gsd-verifier._
