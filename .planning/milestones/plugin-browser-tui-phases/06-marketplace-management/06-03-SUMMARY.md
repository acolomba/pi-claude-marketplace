---
phase: 06-marketplace-management
plan: "03"
subsystem: ui
tags: [tui, browser, marketplace, bootstrap, retry, credentials]
requires:
  - phase: 06-marketplace-management
    provides: "The Bootstrap page, Add form, marketplace command adapter and comparison harness from 06-01 and 06-02"
provides:
  - "Saved outcome facts for marketplace Add and Bootstrap"
  - "Whole-session credential checks and command replay"
  - "Dependency results, reload and arrival-aware Retry"
affects: [plugin-browser, tui-compare, 06]
tech-stack:
  added: []
  patterns:
    - "Carry the saved fact beside typed notifications and reuse the fresh record snapshot"
    - "Read child results from the same notification rows as the command"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - features/plugin/tui/add-marketplace.feature
    - features/plugin/tui/bootstrap.feature
    - scripts/tui-browser-evidence.json
key-decisions:
  - "Use the saved fact for the result and fresh records for duplicate sources and scope labels."
  - "When a child failed after the save, name the installed marketplace and the failure together. Do not offer to repeat Add."
  - "When Retry discovers that a marketplace arrived, say so without another command."
requirements-completed: []
actuals:
  tokens: 59131
  tasks: 3
  commits: 4
plan_head_before: 5cc55f56caf3878bc9cd04d6739e019ffecb98f3
plan_head_after: 892a9b444855c0863d6a977f2da934b570aa96ff
coverage:
  - id: D1
    description: "A second add distinguishes a declaration from a repair, an existing source and a conflicting name."
    requirement: PBM-02
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/add.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD8, AD9, AD10)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Only Source shows the credential. Copied commands preserve blanks and quotes. A leading dash does not set an option."
    requirement: PBM-02
    verification:
      - kind: unit
        ref: "test/architecture/no-credential-leak.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD11, AD12-blank, AD12-quote, AD12-home, AD12-dash)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Dependencies and reload survive closing the browser. A late result leaves another form in place."
    requirement: PBM-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD12-needed, AD12-closed, AD12-left)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/market-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Neither Bootstrap nor Retry downloads an official marketplace added by another terminal."
    requirement: PBM-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bootstrap.feature (BS4-action, BS4-retry)"
        status: pass
    human_judgment: false
duration: 35min
completed: 2026-12-27
status: complete
---

# Phase 06 Plan 03: Marketplace add results summary

**The browser distinguishes a new marketplace, another declaration, a repaired download and an existing record. It names dependencies and checks again before Retry.**

## Accomplishments

- Add and Bootstrap carry a saved fact from the guard into the browser. Typed output is unchanged.
- A duplicate refusal names the masked recorded source. The terminal checks include overwritten rows, the copied command, Info, Retry and the leading dash of an option-like source.
- Dependencies, omitted content and failures appear in the result. A later browser keeps the message and reload notice. A different form keeps its input.
- Bootstrap and Add report a marketplace that arrived before Retry. Other operations retain their existing notice.

## Task commits

1. `63d810b0c` and `0e8f99a4b` cover repeated adds, duplicate names and the saved fact.
2. `6678cf126` checks credentials and replays copied commands.
3. `892a9b444` reports dependencies and rechecks retries.

## Red and green evidence

The token estimate counts the diff and selected verification reports. It excludes partial file reads. Reports live in `/var/tmp/pbt/0603/` unless indicated. The Node command for each red test was `node --import ./scripts/isolated-pi-home.mjs --test --test-reporter=tap --test-name-pattern "<test>" <file>`. The three commands and exact TAP records are in `.gsd/tdd-evidence/06-03/{1,2,3}.json`. All three exited 1 and passed the RED evidence check. Each test passed after the change.

| Test | File | Failure |
| --- | --- | --- |
| reports a declaration even though the command prints added | `test/edge/browser/market-outcome.test.ts` | Reported Added instead of Declared |
| detects a source credential on a discarded terminal row | `test/architecture/plugin-picker.test.ts` | Missing expected exception when a cursor move overwrote a credential |
| names the dependency installed by the add | `test/edge/browser/market-outcome.test.ts` | The success lacked `Also installed: lib@tools.` |

- `npm run test:cucumber:profile -- --profile adapter` with the new scenarios selected gave `red1` with two expected failures. AD8-local said Added, and AD9 said duplicate name without the source. The four fault runs failed at their intended steps and passed cleanly in `proof-t1` (80 steps). The tracer rerun passed all eight pairs, four reference scenarios and 91 adapter scenarios.
- The odd sources worked immediately. While building AD11, the narrow Info expectation and navigation through the message needed adjustment. `proof-t2b` has 11 assertion failures and 11 clean reruns (219 steps), including the six earlier Source checks whose line numbers moved. The injected address and the tokenized leading option both failed their checks.
- `red3` showed missing dependency text in the immediate and reopened results and `Nothing left to retry.` on Bootstrap. The late-form check needed the canonical URL without the Git suffix, as defined by `stripGitSuffix`. `proof-t3` has five assertion failures and five clean reruns (114 steps).

## Final verification

| Command or selection | Exit | Evidence |
| --- | --- | --- |
| `npm run test:coverage:direct -- test/<pair>.test.ts` | 0 | `coverage3` and `again`, 10 pairs at 100% including both handlers, both orchestrators, browse, browse-market, market-outcome, install-outcome, retry and plugin-browser |
| `git diff --exit-code 5308406d4 -- features/marketplace/add.feature features/plugin/bootstrap.feature` | 0 | Typed contracts unchanged |
| `node scripts/tui-scenarios.mjs` focused and full | 0 | `pin1d` 4 and `pin3` 258 |
| Adapter Add, both typed features and Browse | 0 | `adapter1`, 99 scenarios and 1224 steps |
| Adapter credential and odd-source selection | 0 | `adapter2`, 5 scenarios and 94 steps |
| Adapter browser Add, Bootstrap and Retry | 0 | `adapter3`, 70 scenarios and 1507 steps |
| Isolated Node credential gate and picker tests | 0 | `verify2` 124 credential checks, `arch3` 325 combined |
| `npm run check:features`, typecheck, ESLint and fallow | 0 | `verify2`, `ts3b`, `lint3b`, `fall3` |
| `npm run test:tui` | 0 | `tui3`, two journeys, artifacts in `tmp/tui-verification` |
| `node scripts/tui-compare.mjs --case` in four shards | 0 | `cmp3`, 36 matched folders under `/var/tmp/pbt/pi-tui-compare-{pPK4Fk,KUss8i,HGGSs1,gqYva0}` |
| Comparison self-test, case audit tests and ledger audit | 0 | `self3` 39, `audit3` 6, 426 adapter and 21 builtin records |
| `npm run test:modules` | 0 | `modules`, all module tests passed. The reporter prints failures only. Node warned about TLS verification. The existing HTTP hook test sets and restores that variable |

## Deviations from Plan

- The handler in `edge/handlers/plugin/browse.ts` owns the record read. Its result carries that snapshot to the browser. This avoids reading twice and keeps the command adapter independent of the view.
- The shared install notes moved from that handler into `install-outcome.ts`, with direct tests. The existing add finally block always emits its saved row even if dependency installation throws.
- The picker helper and the busy-key step expand scenario tokens. The credential case uses a Git rewrite in its disposable home and a 62-column Info view. The comparison also ran at 60 columns. Pi-only routes compare common interactions and leave real Git, typed commands and concurrent changes to the public scenarios.
- The handoff assigns project state and the merge gate to the orchestrator. Checks ran in parallel with bounded Cucumber workers. Hook-compatible tests and code share a commit when a failed unit test would block the hook.

## Decisions to revisit

| Choice | Alternative | Cost of a change |
| --- | --- | --- |
| Name the recorded source in a duplicate refusal | Name the scope alone, as on the pin | Change the result, AD9, the pin adjustment and evidence |
| Say when a missing download was repaired | Say already added | Change the formatter and fact tests |
| Mark a failed dependency as an error with no Retry | Offer an apply command | Model a different command and review its scope and consent |
| Name the marketplace when Retry finds it | Use the generic retry notice for all commands | Change retry text, BS4 and evidence |
| Keep the command's refusal for a second spelling of one folder | Compare folders | Revisit source identity, linked paths, the typed contract and retry matching |
| Let a new Add form take input while an earlier add runs | Disable its keyboard until the answer | Change input routing, late-result cases and focus tests |
| Check Info at 62 columns and use a complete Git address rewrite in AD11 | Check wrapping at 60 columns and serve the query directly | Assert a split mask and teach the fixture host how Git appends paths to a query |

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

The orchestrator runs the merge check and updates the shared planning records. The next marketplace commands should use the refreshed records and preserve source masking.

## Self-Check: PASSED

All four task commits are ancestors of the recorded head. The case catalog, features, evidence ledger and this summary exist. The coverage classifier reported no errors. The stub scan found no unfinished implementation.
