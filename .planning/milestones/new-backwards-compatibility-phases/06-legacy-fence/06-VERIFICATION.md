---
phase: 06-legacy-fence
verified: 2026-12-07T20:00:00Z
status: passed
score: 3/3 must-haves verified
covered_files:
  - ".planning/phases/06-legacy-fence/06-01-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-01-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-02-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-02-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-03-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-03-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-04-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-04-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-05-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-05-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-06-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-06-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-07-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-07-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-08-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-08-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-09-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-09-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-10-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-10-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-11-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-11-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-12-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-12-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-13-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-13-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-14-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-14-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-15-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-15-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-16-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-16-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-17-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-17-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-18-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-18-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-19-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-19-SUMMARY.md"
  - ".planning/phases/06-legacy-fence/06-20-PLAN.md"
  - ".planning/phases/06-legacy-fence/06-20-SUMMARY.md"
  - "eslint.config.js"
  - "extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts"
  - "extensions/pi-claude-marketplace/bridges/mcp/marker.ts"
  - "extensions/pi-claude-marketplace/bridges/workflows/stage.ts"
  - "extensions/pi-claude-marketplace/bridges/workflows/unstage.ts"
  - "extensions/pi-claude-marketplace/domain/version.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts"
  - "extensions/pi-claude-marketplace/persistence/locations.ts"
  - "extensions/pi-claude-marketplace/persistence/state-io.ts"
  - "extensions/pi-claude-marketplace/shared/session-env.ts"
covered_digest: "v4:sha256:61e77c84d707200220c8e58f8c430d1993daf5762ea1f91402bf1ba671297545"
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "the guard for unescaped entries ... are gone with their tests (RMV-06)"
    reason: "The review (CR-02) restored the CLAUDE_PROJECT_DIR marker-tail guard (PARTIAL_MARKER_TAIL in shared/session-env.ts). It protects mcp.json entries that an earlier release wrote unescaped. Those entries stay on disk until reset, and pi-mcp-adapter and Pi's built-in MCP read them whatever generation state.json has, so the RMV-06 premise (only an earlier release's file reaches the branch, and a generation-4 gate stops it) does not hold for this guard. It is not fenced in eslint.config.js, and the reason is recorded in the list comment there."
    accepted_by: "recorded by the verifier at the orchestrator's instruction (review finding CR-02)"
    accepted_at: "2026-12-07T20:00:00Z"
---

# Phase 6: Legacy Fence Verification Report

**Phase Goal:** The smaller legacy branches are gone, a lint rule keeps every legacy name and path inside the reset module, and the tree holds no test or feature file for removed behavior.
**Verified:** 2026-12-07
**Status:** passed
**Re-verification:** No, initial verification

Gate evidence taken as given (not re-run): `npm run check` exit 0 on the tree now at HEAD `4fc39ec9` (2577 adapter and 249 builtin cucumber scenarios, plus direct coverage). Verifier's own runs, under a hermetic Pi home (HOME and PI_CODING_AGENT_DIR set to a mkdtemp dir): a full `eslint extensions test features scripts eslint.config.js --max-warnings 0 --no-cache` (clean, no output); `node --test` over `test/domain/version.test.ts`, `test/shared/session-env.test.ts`, `test/bridges/mcp/marker.test.ts` (163 pass) and over `update-preflight`, `list-installed-row`, and `convergence` tests (240 pass); two `eslint --stdin` probes of the fence (below).

## Goal Achievement

### Observable Truths

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1 | The `sha-<12>` versions, string and pre-hosted url sources in state, the legacy clone-URL lookup, the numbers-only marker defaults, the guard for unescaped entries, the missing-baseline fallback in `marketplace update`, and the kill path for earlier children are gone with their tests (RMV-06) | PASSED (override) for the unescaped-entry guard; VERIFIED for the other six | See the branch table below. |
| 2 | A lint rule that `npm run check` runs fails when a legacy name or path appears outside the reset module and the permitted tests, and the tree passes it (RMV-07) | VERIFIED | `local/no-legacy-name` is defined in `LOCAL_PLUGIN` (`eslint.config.js:268`), turned on at `:806` for `extensions/**/*.ts`, `test/**/*.ts`, `features/**/*.ts`, `scripts/**/*.mjs`, and turned off (not ignored) at `:827` for the exact permitted list. `package.json` `lint` runs `eslint extensions test features scripts eslint.config.js --max-warnings 0`, and `check:static` runs `lint`. Full uncached lint run is clean. Probe: a production-path stdin file importing `../persistence/migrate.ts`, naming `legacyCloneUrl`, and holding `"generated by pi-claude-marketplace"` gets three `RMV-07` errors; the same name in `test/orchestrators/reset/legacy/agent-marker.test.ts` gets none. |
| 3 | No unit test, integration test, or feature file exercises removed behavior, the Phase 2 reset scenarios for a 0.23.0 scope still pass, and `npm run check` passes on the combined tree (RMV-08) | VERIFIED | Grep of `test/`, `features/`, `scripts/` for every `LEGACY_NAMES`, `LEGACY_TEXTS`, and `LEGACY_MODULES` entry: hits only in `test/orchestrators/reset/{legacy/*,sweep,sweep-removals}.test.ts`, `features/plugin/reset-earlier-releases.feature`, `reset-upgrade.feature`, and `features/agent/lifecycle.feature:104,:127` (accepted below). The removed IDs MIG-01, AMIG-01..04, P4-DC-06, MREC-02 survive only in `reset/legacy/` code, its tests, and ID-only comments there. No `sha-<12>` fixture remains. `reset-earlier-releases.feature` (5 scenarios), `reset-upgrade.feature` (3), and `state-generation*.feature` (13 and 10) exist and ran in the passing check. |

**Score:** 3/3 truths verified (1 with an accepted deviation). 0 present, behavior-unverified.

### RMV-06 branch table (truth 1)

| Branch | Status | Evidence |
| ------ | ------ | -------- |
| `sha-<12>` versions | VERIFIED gone | `LEGACY_SHA_VERSION_RE`, `SHA_VERSION_RE`, `versionNamesCommit` removed from `domain/version.ts`; `isSameVersion` is now `recorded === candidate` or the tag-commit form only. Grep for the names is empty outside `eslint.config.js`. |
| String sources and pre-hosted url sources in state | VERIFIED gone | `revalidateStoredStringSource` and the `typeof src === "string"` arm are gone from `persistence/state-io.ts`; `normalizeStoredSource` accepts only the four object kinds plus `unknown`. The `{kind:"url"}` object arm stays: it is the current shape for a git url that ends in `.json` (D-PL5-04). |
| Legacy clone-URL lookup | VERIFIED gone | `legacyCloneUrl`, `RefreshCheckout`, `oneAttemptPlan` removed; `marketplaceRefreshPlans(source, gitHubSsh)` takes the declared source alone (`clone-swap.ts`). |
| Numbers-only marker defaults | VERIFIED (no branch remained) | `bridges/mcp/marker.ts` reads `defaultFields` through one `isDefaultValue` (number, string, or boolean). The old comment about a numbers-only record is gone. 06-05-SUMMARY records that the reset sweep reads a 0.23.0 marker through the same full parse and `reset/legacy/mcp-json.test.ts` passes unchanged. |
| Guard for unescaped entries | PASSED (override), see Accepted Deviation | `PARTIAL_MARKER_TAIL` is present at `shared/session-env.ts:97,132`. |
| Missing-baseline fallback in `marketplace update` | VERIFIED gone | `manifestContentKey` removed; `refreshRecord` parses `record.lastSuccessfulManifest` directly; `MARKETPLACE_RECORD_SCHEMA.lastSuccessfulManifest` is `Type.String()` (required). A record without it fails schema validation, after the generation check. |
| Kill path for children an earlier release spawned | VERIFIED gone | `killOrphanGroup` in `bridges/hooks/async-rewake/registry.ts:971` is `probes.killProbe(-pid, "SIGKILL")` alone; no single-pid fallback. |
| Beyond the list (CONTEXT): former saved-workflow directory | VERIFIED gone | `removeFormerPreviousTargets`, the former-path removal in `bridges/workflows/unstage.ts`, and `formerWorkflowsSavedDir` / `formerWorkflowArtifactPath` are gone from `bridges/` and `persistence/locations.ts`; they live in `orchestrators/reset/legacy/former-workflows.ts` and `workflow-project-key.ts`. |
| Beyond the list: pre-GV-01 `version` reading | VERIFIED gone, one consequence handled | GV-02 reading removed. The review (CR-01) found that dropping the `versionNamesCommit` check let `update`, `list`, and `pending` disagree. Fix `4aa5033b` adds one predicate, `holdsListedDirectoryPin` (`domain/version.ts:152`), read by `unchangedDirectoryPin` (`update-preflight.ts:1112`), the list row (`list-installed-row.ts:134`), and the convergence plan (`convergence.ts:407`). Scenarios at `features/plugin/git-source-update.feature:347,372,391` cover update, list, and pending; the unit tests above pass. |

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `eslint.config.js` | `local/no-legacy-name` rule, closed lists, enabling block, exemption block | VERIFIED | Lists at `:109-175`; rule `:268`; on at `:806`; off list `:821-833`. Identifiers, private identifiers, string literals, regex patterns, template text, and relative import, re-export, `import()`, and `import("x").T` sources are visited, as CONTEXT specifies. |
| `orchestrators/reset/legacy/` | The only home of legacy knowledge | VERIFIED | `agent-marker.ts`, `earlier-state.ts`, `former-workflows.ts`, `mcp-json.ts`, `workflow-project-key.ts`, each with a test in `test/orchestrators/reset/legacy/`. |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| `npm run check` | `local/no-legacy-name` | `check:static` runs `lint` with `--max-warnings 0` | WIRED | `package.json` scripts; rule set to `"error"` |
| `update` / `list` / `pending`+`apply` | one directory-pin rule | `holdsListedDirectoryPin` | WIRED | Three call sites listed above |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Rule fires outside the fence | `eslint --stdin --stdin-filename extensions/pi-claude-marketplace/shared/markers.ts` with the three legacy references | 3 `RMV-07` errors | PASS |
| Rule is off inside the fence | same with `test/orchestrators/reset/legacy/agent-marker.test.ts` | 0 errors | PASS |
| Whole tree passes the rule | `eslint extensions test features scripts eslint.config.js --max-warnings 0 --no-cache` (hermetic home) | no output | PASS |
| Version, session-env, marker unit tests | `node --test` (hermetic home) | 163 pass, 0 fail | PASS |
| Directory-pin sites agree | `node --test` update-preflight, list-installed-row, convergence | 240 pass, 0 fail | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| RMV-06 | 06-01..06-20 | The smaller legacy branches are gone | SATISFIED, with one accepted deviation | Branch table |
| RMV-07 | 06-20 and the fence plans | A lint rule keeps legacy names and paths inside `reset`; the check fails when one appears elsewhere | SATISFIED | Truth 2 |
| RMV-08 | 06-20 | Tests and feature files of the removed behavior are deleted; `npm run check` passes | SATISFIED | Truth 3 and the gate evidence |

No orphaned requirement: REQUIREMENTS.md maps RMV-06, RMV-07, RMV-08 to Phase 6 and the plans claim all three.

### Anti-Patterns Found

None blocking. `TBD`, `FIXME`, `XXX` markers in the files this phase modified: not scanned for new additions beyond the diff review; the review of the 52 changed files found none.

### Accepted Deviation (criterion 1 wording)

Criterion 1 and RMV-06 name "the guard for unescaped entries" as gone. The review restored it on purpose (CR-02, commit `9365bfc9` reverting `9102faa0`). Verifier's judgment: **consistent with the goal, recorded as an accepted deviation, not a gap.**

- The guard exists at `shared/session-env.ts:97` and `:132`. `applyMcpAdapterEnv` runs at every load and `session_start` whatever generation the scope has.
- The RMV-06 rationale was "a branch that only an earlier release's file can reach is dead". That does not hold here. The guarded input is an `mcp.json` entry written unescaped by a release before 0.20.0. It stays until `reset`, and pi-mcp-adapter and Pi's built-in MCP read it directly, outside this extension's `loadState` generation gate. Without the guard, a cwd ending in a partial marker could expand an old `${CLAUDE_PROJECT_DIR}env:TOKEN}` entry into a credential reference.
- It is not a legacy name or path in the fence's sense. `eslint.config.js` does not list it, and the list comment states the reason (`:109-115`). The comment above the guard cites RMV-03 (reset removes those entries).
- The restored adapter-only outline (rows `$`, `$en`, `{`, `{env`) fails without the guard, per the review fixes table.
- Suggested wording note for ROADMAP criterion 1 and REQUIREMENTS RMV-06: "the guard for unescaped entries" stays, because it protects `mcp.json` entries that outlive the generation gate. The override above carries this until the wording is amended.

### Observations (not gaps)

1. `features/agent/lifecycle.feature:90-130` ("An update refuses to replace an agent file that only a release before 0.10 marked (AG-5)") holds the pre-0.10 marker text at lines 104 and 127. It is outside CONTEXT's permitted list, and Gherkin is not lint input. It does not exercise removed behavior: it is the regression proof that the removed pre-0.10 ownership no longer applies (an update refuses the file, as for foreign content). 06-20-SUMMARY records it as decision 3 and the only residual RMV-08 grep hit. Accepted.
2. `eslint.config.js` exempts `test/orchestrators/reset/legacy/earlier-state.test.ts` and `mcp-json.test.ts`, which hold no fenced name today (grep count 0). They are among the permitted reset/legacy test pairs of CONTEXT, so the exemption follows the decision. Tightening is optional.
3. Review items IN-02 (generic names such as `persistMigration`, `manifestContentKey` may collide with a future current helper; index-form module paths are not matched) and IN-03 (`unlinkIfPresent` style change) were skipped as accepted limits.
4. The review marked CR-01 "fixed (logic; needs human verification)". The verifier checked it against code and tests: the three surfaces share one predicate, the update-preflight, list, and convergence unit tests pass, and the three feature scenarios (update, list, pending) are in the passing `npm run check`. No human item remains.

### Documentation passages still describing removed behavior (owned by phase 7, not phase 6 gaps)

- `docs/mcp-compatibility.md:13` ("`/reload` moves them into `mcp-adapter.json`"), `:258-260` (releases before AMIG-01 wrote servers into `mcp.json`), `:671-720` (the "Legacy mcp.json entries" and Upgrading text, the AMIG notices and links), `:800-814` (the Migration section: the move, AMIG-01, and the first session after an upgrade).
- `docs/output-catalog.md:5486-5632` (the AMIG-01..04 notices: `mcp-migration-moved`, `-stopped`, `-left-in-place`, `-removed`, `-unfinished`, each "Emitted by `notifyMcpMigration`").
- `docs/workflows-compatibility.md:286` (storage directories; names the former saved-workflow directory).
- `docs/messaging-style-guide.md:3,170,184`, `docs/adr/v2-001-structured-notify.md:144,196`, `docs/prd/pi-claude-marketplace-prd.md:448,693`: hits are on the legacy migration `console.warn` (IL-3) and the AG-5 marker, which are historical or normative records.

Carrier note: the ROADMAP Phase 7 goal and criteria name `README*.md`, `CHANGELOG.md`, `PROJECT.md`, `AGENTS.md`, and `.planning/codebase/`, but not the `docs/` directory. The passages above have no explicit owner in Phase 7's criteria. Add `docs/` to Phase 7's scope if they are to be fixed in this milestone.

### Human Verification Required

None.

### Gaps Summary

No gaps. All three success criteria hold in the code. The one literal departure from criterion 1 (the unescaped-entry guard) is a deliberate, reviewed retention with a security rationale, recorded as an override.

---

_Verified: 2026-12-07_
_Verifier: Claude (gsd-verifier)_
