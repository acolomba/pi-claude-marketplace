---
phase: "4"
slug: "documentation"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-14"
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (the catalog tests under `test/architecture/catalog-uat/` and the architecture tests that read a changed document); `grep`, `awk`, and `diff` gates for the documents; pre-commit's `mdformat` and `markdownlint-cli2` for Markdown outside `.planning/` |
| **Config file** | none for `node:test` (`scripts/isolated-pi-home.mjs` gives each run a temporary Pi home); `.pre-commit-config.yaml` |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/*.test.ts` |
| **Document readers** | `test/architecture/partial-vocabulary-guard.test.ts`, `json-output-docs.test.ts`, `compat-01-no-expansion.test.ts`, `background-update-notice.test.ts`, `hooks-cap-notify.test.ts`, `hooks-notice-notify.test.ts`, `mcp-config-notices.test.ts` (all read `docs/output-catalog.md` or `docs/json-output.md`), and `integration-suite-charter.test.ts` (reads `.planning/codebase/TESTING.md`) |
| **Static checks for `.ts`** | `npx tsc --noEmit && npx eslint --max-warnings 0 test/architecture/catalog-uat && npm run fallow` |
| **Markdown check** | `SKIP=npm-check pre-commit run --files <files>` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | the catalog tests and the gates: seconds; `npx tsc --noEmit`: about 90 s; a commit hook that runs the direct coverage of every pair: several minutes; `npm run check`: about 15 minutes |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook. A commit that stages a build input (`docs/output-catalog.md`, `docs/json-output.md`, any file under `test/`) runs `npm run check:commit`; a staged file under `test/` that is not a `.test.ts` file makes it cover every pair, which takes several minutes. The other commits run only the Markdown and text hooks.
- **After every plan:** the plan's verify commands, each with its expected value
- **After the wave:** `npm run check`, run by the orchestrator, not by an executor
- **Before `/gsd-verify-work`:** `npm run check` green on the final tree
- **Max feedback latency:** seconds for the catalog tests and the gates; minutes for a commit hook that covers every pair

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-01 T1 | 04-01 | 1 | SROW-05 | T-04-01, T-04-02 | The first search block equals what `notifySearchWithContext` prints for its fixture, and its JSON form converts | architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts test/architecture/catalog-uat/catalog-wire.test.ts test/architecture/catalog-uat/catalog-parser.test.ts`; the grep gates of 04-01 Task 1 | ✅ tests; the task creates `fixtures/plugin-search.ts` in the same commit | ✅ green |
| 04-01 T2 | 04-01 | 1 | SROW-05 | T-04-01, T-04-03 | All 13 search blocks are proven by fixtures; the copied `help search` lines equal `help.ts`; every other reader of the catalog still passes | architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/*.test.ts test/architecture/partial-vocabulary-guard.test.ts test/architecture/json-output-docs.test.ts test/architecture/compat-01-no-expansion.test.ts test/architecture/background-update-notice.test.ts test/architecture/hooks-cap-notify.test.ts test/architecture/hooks-notice-notify.test.ts test/architecture/mcp-config-notices.test.ts`; the help-line gate of 04-01 Task 2 | ✅ | ✅ green |
| 04-01 T3 | 04-01 | 1 | SROW-05 | T-04-01 | The Conventions describe the search row and name it as the exception to four rules; the help usage line names `search`; the JSON Success tally `count` names `plugin-search` | architecture and grep | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/*.test.ts test/architecture/partial-vocabulary-guard.test.ts test/architecture/json-output-docs.test.ts test/architecture/compat-01-no-expansion.test.ts`; the gates of 04-01 Task 3 | ✅ | ✅ green |
| 04-02 T1 | 04-02 | 1 | SDOC-01 | T-04-04 | Both READMEs document `search` in the same place with identical example lines, and claim no network use beyond D-PS-03 | grep and Markdown hooks | the gates of 04-02 Task 1; `SKIP=npm-check pre-commit run --files README.md README.es.md` | ✅ | ✅ green |
| 04-02 T2 | 04-02 | 1 | SDOC-02 | — | The search entry is first under `## [Unreleased]`, ends its top line with `(#PR)`, and has one to four sub-bullets of 40 words or fewer | grep and Markdown hooks | the gates of 04-02 Task 2; `SKIP=npm-check pre-commit run --files CHANGELOG.md` | ✅ | ✅ green |
| 04-02 T3 | 04-02 | 1 | SDOC-03 | T-04-05 | The live UAT guide holds the script header's run line, character for character, and its sandbox rule | grep and Markdown hooks | the gates of 04-02 Task 3; `SKIP=npm-check pre-commit run --files test/live-uat/README.md` | ✅ | ✅ green |
| 04-03 T1 | 04-03 | 1 | SDOC-03 | T-04-06, T-04-08 | D-PS-04 to D-PS-09 follow D-PS-03 in order and name their sources; the NFR-5 line of AGENTS.md equals PROJECT.md's | awk and diff | the gates of 04-03 Task 1; `SKIP=npm-check pre-commit run --files .planning/PROJECT.md AGENTS.md` | ✅ | ✅ green |
| 04-03 T2 | 04-03 | 1 | SDOC-03 | — | ARCHITECTURE, STACK, and INTEGRATIONS describe the search command, its index, and its network rule; their date lines moved | awk | the gates of 04-03 Task 2 | ✅ | ✅ green |
| 04-03 T3 | 04-03 | 1 | SDOC-03 | T-04-07 | STRUCTURE, TESTING, and CONCERNS name the search files, the timing script, and T-01-02; CONVENTIONS is unchanged | awk and architecture | the gates of 04-03 Task 3; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/integration-suite-charter.test.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] Every test file that the map names exists at `b9afaa21`. The one new test-support file, `test/architecture/catalog-uat/fixtures/plugin-search.ts`, lands with the test changes that read it, in 04-01 Task 1.

There is no separate stub wave: a catalog fixture and its block fail the catalog tests unless they land in the same commit.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The README passage reads plainly, and the Spanish passage says the same thing | SDOC-01 | The quality of the language and of the translation is not machine-checked | Read both passages side by side. Check each sentence against the `readme`, `simple-english`, and `humanizer` skills, and each fact against `features/plugin/search.feature`. |
| Each new codebase map statement and decision row is true of the code at the final commit | SDOC-03 | The gates check that the statements are present, not that they are true | Open the file each statement names and confirm it. Check every number in D-PS-06 and TESTING.md against the second run of `03-MEASUREMENT.md`. |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency under the hook's run time
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-14 by the orchestrator of the autonomous run

---

## Validation Audit 2026-12-14

| Metric | Count |
|--------|-------|
| Tasks in the map | 9 |
| Tasks with an automated check that passed | 9 |
| Gaps found | 0 |

- `npm run check` exits 0 on the final tree, commit `1568d3ea`: 2,637 scenarios under the adapter profile and 249 under the builtin profile. It also passed at `20544d81` (the plans as executed), `09df345b` (the first round of review fixes), and `8db8562f` (the second round).
- The plans' own gates passed when each executor ran them, as the three summaries record.
- The review fixes changed some planned facts, and the map's wording above is the plan's: the search section has 15 states, not 13; the fixture imports the `help search` text from `help.ts` and holds no copy; the catalog pins are 361 states, 375 presented, and 68,324 bytes; `features/plugin/search.feature` has 45 scenarios, three more than before the phase, for the two `--scope` errors and the order of the checks.
- The verifier passed 18 of 18 after one false sentence of the catalog was corrected (`04-VERIFICATION.md`).
- The two manual checks stay with the operator: the language of the README passages and of the Spanish translation. The second, the truth of each statement, was sampled by three review passes, the security audit, and the verifier; every false statement they found is corrected.
