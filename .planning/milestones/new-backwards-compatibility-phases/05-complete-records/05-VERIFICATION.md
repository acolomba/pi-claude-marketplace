---
phase: 05-complete-records
verified: 2026-12-07T08:30:00Z
status: passed
score: 5/5 must-haves verified
covered_files:
  - ".planning/phases/05-complete-records/05-01-PLAN.md"
  - ".planning/phases/05-complete-records/05-01-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-02-PLAN.md"
  - ".planning/phases/05-complete-records/05-02-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-03-PLAN.md"
  - ".planning/phases/05-complete-records/05-03-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-04-PLAN.md"
  - ".planning/phases/05-complete-records/05-04-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-05-PLAN.md"
  - ".planning/phases/05-complete-records/05-05-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-06-PLAN.md"
  - ".planning/phases/05-complete-records/05-06-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-07-PLAN.md"
  - ".planning/phases/05-complete-records/05-07-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-08-PLAN.md"
  - ".planning/phases/05-complete-records/05-08-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-09-PLAN.md"
  - ".planning/phases/05-complete-records/05-09-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-10-PLAN.md"
  - ".planning/phases/05-complete-records/05-10-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-11-PLAN.md"
  - ".planning/phases/05-complete-records/05-11-SUMMARY.md"
  - ".planning/phases/05-complete-records/05-12-PLAN.md"
  - ".planning/phases/05-complete-records/05-12-SUMMARY.md"
  - "extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts"
  - "extensions/pi-claude-marketplace/bridges/agents/marker.ts"
  - "extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts"
  - "extensions/pi-claude-marketplace/persistence/agents-index-schema.ts"
  - "extensions/pi-claude-marketplace/persistence/state-io.ts"
covered_digest: "v4:sha256:4666f2756801f4e8b47ada995ddbc57c80a64488ef4ae410ce78fa7b7a90432e"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 5: Complete Records Verification Report

**Phase Goal:** Every install writes every field a current record can carry, and every reader takes a record's MCP servers, hook entries, options, skill names, and agent grants from the record and its agents-index row alone, with the legacy agent grant translation and the pre-0.10 agent marker left only in `reset`.
**Verified:** 2026-12-07 at HEAD `e955f2c2` (includes the review fixes)
**Status:** passed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
| - | ----- | ------ | -------- |
| 1 | Every writer carries every record field (empty included), and the state type marks each required (GEN-05) | VERIFIED | `PLUGIN_INSTALL_RECORD_SCHEMA` in `persistence/state-io.ts:100-198` requires `hookEntries`, `dependencyDisabled`, `mcpServerConfigs`, `userConfig`, `mcpBundle`, `compatibilityBasis` (literal `"neutral"`). Only `resolvedSha`/`resolvedVersion` stay optional, as CONTEXT decided (absence is a value a current install writes). The only two record literals in `extensions/` are `install-outcome.ts:~1690-1760` (every field set, `[]`/`false`/`null` defaults) and `convergence.ts:219-235` (`PLANNED_INSTALL_RECORD`, complete). Update swap and preflight pin refill `mcpServerConfigs`, `mcpBundle`, `userConfig`, compatibility and basis (`update-swap.ts:946-958`, `update-preflight.ts:816-946`); disabled/enable paths spread or rebuild the full record. `npx tsc --noEmit` is clean at HEAD. `state-io.test.ts` (288 tests in the 9-file persistence/agents batch) passes, including the GEN-05 save refusal of an `undefined` option or server config (WR-01 fix). `schemaVersion` stays `4` (`STATE_SCHEMA_VERSION`). |
| 2 | `list`, `info`, built-in MCP registration and hook routing take servers, hook entries, options and skill names from the record, even after plugin files change | VERIFIED | `info.ts` `composeRecordComponents` reads `record.resources.*`, `record.hookEntries`, `recordedOptionsOf(record)`, and `installed.verdict` (record servers). `readStateOnlyHookEntries` and the hooks-file read are gone (grep: no hit). After the WR-02/WR-03 fix the installed row's status and reasons come from `recordVerdictFacts(installed.verdict.effective.unsupported)`, and current files give only file advisories. `list`, the built-in registration, convergence and the hooks server table all go through `recordedMcpServers` (`mcp-verdict-read.ts`, `builtin-registration-step.ts`, `bridges/hooks/mcp-server-table.ts`). Skill names: `skill-alias-state.ts` `names` reads stored names only. Behavioral proof: `features/plugin/info.feature:53` (RMV-04) installs, then edits the plugin's skills, hooks and adds an output style, and `info` shows the record's inventory and `(installed)`. It passed (adapter profile). `info.test.ts`, `info-mcp-status.test.ts`, `builtin-registration-step.test.ts`, `catalog-contract.test.ts` pass (418 tests). Hook routing reads the staged hooks config the install wrote, not a plugin file (CONTEXT decision, `hookEntries` holds no handler payload). |
| 3 | Legacy reader of `recorded-servers.ts` and `LegacyServersSource` gone from every caller (RMV-04) | VERIFIED | `orchestrators/mcp/recorded-servers.ts` is 235 lines with one read: `source.record.mcpServerConfigs` / `mcpBundle`. Grep over `extensions features test docs scripts` for `LegacyServers`, `readLegacyServers`, `re-resolved` (as a reader answer), `legacyAliases`, `skillSuffix`, `readStateOnlyHookEntries`, `hooks-degraded`: no code hit. The branded source is `RecordedServersSource`. The UF-1 containment check stays on the stored-servers path by CONTEXT decision (see Notes). `recorded-servers.test.ts` passes. |
| 4 | Session-start grants step swaps from the agents-index row alone; legacy grant translation and pre-0.10 marker only in `reset` (RMV-05) | VERIFIED | `bridges/agents/legacy-grant-form.ts` and its test deleted. `grant-rewrite.ts` `storedSwap` reads `row.mcpImplementation`/`row.mcpForms` only (no `isLegacyCandidate`/`translateLegacyFile`). `agents-index-schema.ts` requires `mcpImplementation` and `mcpForms`; `agents-index-io.ts` drops a row that lacks the form of its implementation (AG-4). `mcp-async-warning.ts` exports only `mcpAsyncWarning`. `bridges/agents/marker.ts` has `GENERATED_AGENT_MARKER` only; the only copy of the pre-0.10 phrase is `orchestrators/reset/legacy/agent-marker.ts` (`PRE_TEN_AGENT_MARKER`). Grep for `GENERATED_AGENT_MARKER_LEGACY`, the HTML-comment marker, and `legacy-grant-form` outside reset: none. `grant-rewrite.test.ts`, `marker.test.ts`, `markers-snapshot.test.ts`, `agents-index-schema/io` tests pass. Scenarios: `features/agent/lifecycle.feature` (update refuses a pre-0.10 file, AG-5) and `agent-grants.feature` passed. |
| 5 | Tests and scenarios of removed fallbacks gone; `npm run check` passes (GEN-05, RMV-04, RMV-05) | VERIFIED | Deleted: `features/lib/mcp-agent-earlier-index.ts`, `mcp-builtin-earlier-record.ts`, `test/bridges/agents/legacy-grant-form.test.ts`, the MREC-02 earlier-record scenarios in `builtin-status.feature` and `implementation-switch.feature`, and the legacy rows of `agent-grants.feature`, `mcp-tool-names.feature`, `matchers.feature`. The fixer's tree has identical source to HEAD and a green full `npm run check` (cucumber 2571 adapter, 249 builtin); not rerun, per instruction. I reran `tsc --noEmit` (clean) and targeted unit tests (288 + 418 pass, 0 fail) and five feature files (72 scenarios, 1010 steps, all passed, adapter profile, hermetic HOME/PI_CODING_AGENT_DIR). |

**Score:** 5/5 truths verified (0 behavior-unverified)

### Required Artifacts / Key Links

| Artifact | Status | Details |
| -------- | ------ | ------- |
| `persistence/state-io.ts` required fields | VERIFIED | schema above; `STORED_JSON_VALUE_SCHEMA` keeps `undefined` out of the static type, and `saveState` validates the JSON round trip |
| `persistence/agents-index-schema.ts` required pair | VERIFIED | `mcpImplementation` and `mcpForms` required per row |
| `orchestrators/mcp/recorded-servers.ts` | VERIFIED | record-only read, wired into list, info, builtin registration, convergence, hooks table |
| `bridges/agents/{grant-rewrite,marker,mcp-async-warning}.ts` | VERIFIED | current marker and stored forms only |
| `orchestrators/reset/legacy/agent-marker.ts` | VERIFIED | sole home of the pre-0.10 phrase |

### Behavioral Coverage of User-Visible Changes (AGENTS.md rule)

| Change | Scenario | Status |
| ------ | -------- | ------ |
| Skill with no stored names gets no alias | `features/skill/aliases.feature` (RMV-04) | passed |
| Update refuses an agent file only a pre-0.10 release marked | `features/agent/lifecycle.feature` (AG-5) | passed |
| Agent grants swap from the index row only; row without forms is left | `features/mcp-server/agent-grants.feature` | passed |
| `info` shows the record's inventory after files change | `features/plugin/info.feature:53` | passed |
| A record lacking any of 7 members leaves its scope `{unreadable}` until `reset` | `features/plugin/reset-recovery.feature` outline (7 rows) | passed |

### Requirements Coverage

| Requirement | Status | Evidence |
| ----------- | ------ | -------- |
| GEN-05 | SATISFIED | truth 1; schema, writers, reset-recovery outline |
| RMV-04 | SATISFIED | truths 2, 3 |
| RMV-05 | SATISFIED | truth 4 |

No orphaned requirements: REQUIREMENTS.md maps GEN-05, RMV-04 and RMV-05 to Phase 5, and the plans claim them.

### Anti-Patterns

TBD/FIXME/XXX scan over every file the phase added or changed under `extensions`, `features`, `test`, `docs`: no hits. No stub or hollow data flow found: record writers fill real values from the resolver (`mcpServerConfigsOf(declaredMcpServers)`, `userConfigFieldsOf(declaredUserConfig)`, `installCtx.hookEntries`).

### Code Review Closure (05-REVIEW.md Fixes)

WR-01 to WR-04, IN-03 and IN-04 are fixed in the tree (commits `181f2922`, `27f8ca14`, `6d90d43a`, `23caa4d1`, `8849dec9`). I confirmed WR-01 (`STORED_JSON_VALUE_SCHEMA`, round-trip validation, two `saveState` tests pass) and WR-02/WR-03 (`recordVerdictFacts` in `buildInstalledRow` and `installedPathFacts`; scenario adds an output style after install and still reads `(installed)`). Deferred by the fixer's scope and not required by any success criterion:

- IN-01: the lock-held row of an installed git plugin carries record components under `(failed)`, with no catalog state documenting it.
- IN-02: `compatibilityBasis` is a required single-value literal that no reader consults. It works as a generation marker; the review calls it judgment, not proof.
- IN-05: the `dependencies:` line of an installed `info` row still comes from the plugin's current `plugin.json`. RMV-04 lists MCP servers, hook entries, options and skill names only, so this is outside the requirement.

## Notes and Deviations

1. **UF-1 containment check stays.** ROADMAP's Phase 5 note says the containment check goes with the legacy reader. 05-CONTEXT overrode it on purpose (a project `state.json` is committable, and the built-in registration substitutes `record.resolvedSource` into stored commands), so `isPluginRootContained` remains in `recorded-servers.ts`. No success criterion requires its removal, and it follows NFR-10. The ROADMAP note is stale and could be reworded.
2. **Hook routing source.** SC 2 names "hook routing". Routing reads the staged hooks config the install wrote under the extension root, because `hookEntries` holds no handler payload (D-100-02). It reads no plugin file, so "even after the plugin's files change" holds. CONTEXT records this.
3. **Flip checks not rerun.** I did not re-prove that each new scenario fails without its change (that would need a modified tree). The plan summaries claim flip checks. The scenarios exercise the changed behavior and pass at HEAD.
4. **Bookkeeping, not gaps.** ROADMAP.md still reads "11/12 plans" and the Phase 5 checkbox is unchecked, and REQUIREMENTS.md still shows GEN-05, RMV-04, RMV-05 as Pending. The orchestrator updates these on phase completion.

## Human Verification Required

None.

---

_Verified: 2026-12-07_
_Verifier: Claude (gsd-verifier)_
