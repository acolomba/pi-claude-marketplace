---
phase: 13-agent-hooks
plan: "08"
subsystem: hooks
tags: [agents, skills, persistence, install, update]
requires:
  - phase: 13-06
    provides: Separate agentHook and skillAgentHook flags on materializable plugins
provides:
  - Optional true-only agent hook requirements in generation 4 records
  - Committed flags in the install ledger summary
  - Independent updates and recovery of each source's requirement
affects: [13-10, 13-11, 13-12]
tech-stack:
  added: []
  patterns: [Commit flags with their owning bridge, read the effective record for swap outcomes]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - test/persistence/state-io.test.ts
    - test/architecture/compat-01-no-expansion.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - test/orchestrators/plugin/update-swap.test.ts
key-decisions:
  - "D-RG13-04 and R5 preserve independent plugin and skill facts through partial swaps."
  - "Use the saved record for declaresAgents after a partial swap and the preflight record when finalize fails."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: Generation 4 accepts either or both positive keys and preserves old records on read.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/persistence/state-io.test.ts
        status: pass
      - kind: unit
        ref: test/architecture/compat-01-no-expansion.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Install and swap report requirements only for committed sources, including partial updates.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/install-outcome.test.ts
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/update-swap.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 6582
  tasks: 3
  commits: 3
plan_head_before: b3b2eb780984755c87200bbb55fbe18719b3f7a4
plan_head_after: 30a6ee402529c72b26ac7ece6bd6b0afdb70de5b
duration: 28min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 08: Persisting agent hook requirements

The install ledger and update swap save separate requirements for plugin and skill hooks. A partial update keeps the old requirement of each failed bridge. A successful removal clears that source's key.

## Task Commits

1. `47825d05` validates `agentHook?: true` and `skillAgentHook?: true` at schema version 4 and updates the exact record key check. Existing event and matcher rows stay unchanged.
2. `9c65980d` sets `InstallLedgerContext.agentHookFlags` after each successful write. The state record and `InstallLedgerSummary` carry the two optional keys at the top level. Pass the record or summary as the fourth argument of `needsPiSubagents`.
3. `30a6ee40` updates each flag with its bridge inventory. The same saved inventory drives the internal `declaresAgents` result on success or partial failure. If the save fails, the result uses the old preflight record. Failed rows still hide dependency markers.

## Verification

Node v26.15.1 used installed dependencies, isolated homes and local fixtures. No provider requests or package installs were needed. The three commits passed the scoped fixers, Fallow audit against `b3b2eb78` and `npm run check:commit`.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed with the architecture test and each paired test. The first task repeated its owner, architecture, direct coverage and type checks after commit. All four test files together passed 652 tests with `--test-isolation=none`.
- `npm run test:coverage:direct -- <paired test file>` passed with 100% line, branch and function coverage on all three pairs. `npm run typecheck` and `npm run fallow` passed.
- All four combinations round-tripped. Reads preserved the original bytes. False and mistyped fields failed validation.
- A typed resolution exercised plugin-only, skill-only, combined and empty staging through the ledger. A failed state commit preserved the previous record and unwound both staged artifacts.
- The update cases kept the event and matcher constant, blocked each bridge independently, checked the exact failed phase and verified the saved keys and returned requirement. The final-save fault retained the old requirement. Removing all components cleared both keys.

## RED evidence

The schema originally accepted unknown keys, including a false plugin flag. GSD accepted the failure that exposed this invalid value. The first positive install failed on the missing plugin key. A successful swap with unchanged public hook entries omitted the new requirement. All three failures received `RED_EVIDENCE_OK`.

## Deviations from Plan

Each task committed the failing test and its fix together to meet the repository's passing hook requirement. Two existing failed-workflow tests now expect the internal agents requirement to remain true for an agent file that committed. No new fields reach public output.

The install hook caught a missing blank line. Fallow identified excess complexity in the first swap implementation. A helper now handles source replacement. The update hook rejected computed deletion, so the helper explicitly deletes the two allowed keys. All corrected checks passed.

## Pending Review

D-RG13-01 through D-RG13-04 await maintainer review. The reader plans consume the new private flags. Plan 13-12 opens admission and enables positive cases through the parser. The coordinator owns shared planning records and the combined-tree `npm run check` gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All seven planned files and this summary exist. The three task commits are ancestors of HEAD. `git diff --check b3b2eb78 HEAD` passed.
