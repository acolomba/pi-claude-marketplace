---
phase: 01-persistent-browser-and-first-install
plan: "14"
subsystem: ui
tags: [pi, plugin-browser, catalog, credentials, xterm, cucumber]
requires:
  - phase: "01-08"
    provides: Catalog fixtures and the private source identity check
  - phase: "01-13"
    provides: The production case registry and selected Cucumber report checks
provides:
  - Public marketplace source labels that leave the private offer identity intact
  - Quoted catalog descriptions with measured terminal columns
  - Selected proof reports for fourteen C8 and C9 outcomes
affects: [plugin-browser, catalog, production-evidence, paired-replay, phase-verification]
actuals:
  tokens: 11884
  tasks: 3
  commits: 6
plan_head_before: a0989b6c532c113ab76c1ba7336cb7e3c7352fc2
plan_head_after: 0c334521a7b01d8f46db0eca36e93a879cb2d9f1
tech-stack:
  added: []
  patterns:
    - Format the public source from parsed fields and compare the full logical identity on confirmation.
    - Replay PTY output in xterm and compare the complete set of visible marker cells.
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts
    - test/edge/browser/marketplace-source.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/catalog-text.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - Preserve literal paths and ports. Mask user information and complete values up to the next field separator.
  - Keep the private WeakMap and typed command formatting unchanged.
  - Protect visible marker prefixes after wrapping while retaining the catalog code points.
  - Use explicit public fixtures for the pin and check stored inputs, dispatch and file effects in Pi.
patterns-established:
  - Attach the observed change at the faulted assertion, then check the report against the compiled example.
requirements-completed: [PBC-01, PBC-06, PBO-01, PBV-01, PBV-02]
coverage:
  - id: D1
    description: List, detail and paged Source Info mask credentials in both punctuation cases.
    requirement: PBC-01
    verification:
      - kind: unit
        ref: "npm run test:coverage:direct -- test/edge/browser/marketplace-source.test.ts"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^(Marketplace source credentials|Source Info keeps|A hidden source change)' --parallel 2"
        status: pass
    human_judgment: false
  - id: D2
    description: A token-only replacement invalidates the offer before installation and preserves both scopes.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: "npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/catalog-text.feature#A hidden source change invalidates the selected offer"
        status: pass
    human_judgment: false
  - id: D3
    description: Actual cells distinguish catalog text from action and result markers in color and monochrome.
    requirement: PBC-06
    verification:
      - kind: unit
        ref: "npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts"
        status: pass
      - kind: automated_ui
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^Catalog descriptions stay' --parallel 2"
        status: pass
      - kind: automated_ui
        ref: "/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-selected.2vVRr1/executor/mono-green.log"
        status: pass
    human_judgment: false
  - id: D4
    description: All shared journeys and the selected existing pairs pass with the current presentation rules.
    requirement: PBV-01
    verification:
      - kind: integration
        ref: node scripts/tui-scenarios.mjs
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --case C8-short,C8-long,C9-start,C9-wrap,C9-feedback,C10,C6
        status: pass
    human_judgment: false
  - id: D5
    description: Each of the fourteen registered outcomes rejects its own fault and passes on clean Pi.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-selected.2vVRr1/executor/final-registry.log"
        status: pass
      - kind: e2e
        ref: "/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-selected.2vVRr1/executor/review-final.log"
        status: pass
      - kind: other
        ref: npm run check:features
        status: pass
    human_judgment: false
duration: 31 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 14: Catalog text and offer identity Summary

**The browser masks complete source credentials, rejects a changed private offer and quotes action-like catalog text at the first visible terminal cell.**

## Performance

- Started at 2026-12-22T13:31:45Z and completed verification at 2026-12-22T14:02:51Z.
- Duration was 31 min for three tasks and twelve source, test and harness files.
- The six task commits changed 47,535 characters of Git diff, measured before this summary.

## Accomplishments

- D1. The browser formats public source fields once for the list, detail and Source Info. The apostrophe and second question mark no longer expose query text.
- D2. An equal public label cannot authorize a changed private source. Confirmation stops before dispatch. The tests check both managed scopes after the deliberate replacement.
- D3. Catalog markers keep their quote on detail, installation and Info, including after wrapping. The checks include the actual focus position, full rows and unchanged manifest text.
- D4. All 81 shared examples and 57 transitions in the seven requested pairs passed. The extra C5 comparison matched six more transitions.
- D5. All fourteen catalog examples have exact production mappings. Each injected fault failed at its designated assertion. Each clean example passed through cleanup.

## Task Commits

1. **Task 1 RED: Expose query leaks and check stale source refusal** - `0790c3995` (test)
2. **Task 1 GREEN: Mask source fields without changing offer identity** - `ea4e36781` (fix)
3. **Task 2 RED: Check catalog markers at their terminal cells** - `d1688f6fa` (test)
4. **Task 2 GREEN: Quote catalog markers after invisible prefixes** - `5f4acf721` (fix)
5. **Task 3 RED: Register catalog leak and cell assertion controls** - `de332c744` (test)
6. **Task 3 GREEN: Replay catalog faults at the observed terminal cells** - `0c334521a` (fix)

Each test commit precedes its implementation on this branch. Every accepted commit ran the normal hooks including `npm run check:commit`. The test and implementation commits use the repository's descriptive scope. No further refactor was necessary.

## Files Created or Modified

- `edge/browser/marketplace-source.ts` and its new test pair format the browser label, including hosted catalogs, URL-bearing subdirectories, SCP addresses, local paths, GitHub and npm. Unknown or unformattable input gets `[redacted source]`.
- `edge/handlers/plugin/browse.ts` supplies the public field. Its owner tests verify exact labels and zero install calls for replacements after both `=` and `same?`.
- `edge/browser/plugin-browser.ts` guards the first visible glyph. The paired tests cover mixed whitespace, formatting characters, combining marks, default-ignorable characters and a second wrap.
- `catalog-text.feature`, `picker.steps.ts` and `features/lib/plugin-picker.ts` exercise the real saved records and replay the settled terminal events. They check both scopes, editor return and the absence of git host requests.
- `scripts/tui-scenarios.mjs` maps the raw fixtures to explicit public reference values. `scripts/tui-browser-cases.mjs` lists the examples and their assertion numbers. `scripts/tui-case-proof.mjs` changes only the observed output in the optional test import.

## Decisions Made

The URL formatter validates the address and uses the original spelling for the path, port and key order. A second question mark or equals sign remains part of its value until the next ampersand. User information and assigned fragment values are masked. Bare repository references survive. The text redactor still covers provider tokens. Typed commands and persisted records retain their contracts. The existing WeakMap holds the full logical identity, and the handler resolves the scope and compares that identity again on confirmation.

The renderer keeps meaningful characters and adds the existing quote to a dangerous visible prefix. It checks the final wrapped lines too. The terminal check uses cell widths and glyphs because a combining character can attach to indentation. The optional fault import writes a terminal event at the quote row for C9, preserving U+034F and the true focus.

## Verification and evidence

The final immutable pin was `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The final Pi input was `0c334521a7b01d8f46db0eca36e93a879cb2d9f1` with an empty working diff, Node v26.15.1 and Pi 1.9.1 on macOS.

- The fresh reports directory is `/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-selected.2vVRr1`. It holds `inputs`, `changes.diff`, `red-adapter.ndjson` and `green-adapter.ndjson`. The `executor/` subdirectory is a verified copy of the ignored evidence before worktree cleanup. Its `.meta` files give exact commands, Node, revision, start time, diff hash and exit status. Matching logs, hook results, unmodified test reports, classifier records and verdicts are beside them.
- The seven C8 examples passed on the pin and on Pi with 183 steps and eight hooks. The tracer ran again after the implementation commit. The seven C9 examples passed on the pin and on Pi with 147 steps and eight hooks. Setting `NO_COLOR=1` in the disposable World passed all seven again with 154 steps including setup. See `tracer-*`, `final-0` through `final-7`, `mono-green` and `final-formatter`. The three direct coverage commands passed the 100% thresholds. Feature checks passed.
- `confirmed-8` and `confirmed-9` passed 14 selected and 81 default pin examples before either Pi report. `confirmed-10` required Pi exit 1 and returned 0. There were 217 passed steps, 14 nominated failures and 113 subsequent skips. `confirmed-11` returned 0 with all 344 steps passing. All eight hooks passed in each run.
- `review-final.log` records the report inspection. The verifier used the existing report reader on the selected subset of the complete index. It checked timestamps, input hashes, unique IDs, adapter applicability, hook results, action and assertion order, attachment content, source locations, actual changed observations and clean completion. The faults each changed one observation and had one fault attachment. The clean run had neither. No retry or timeout counted.
- `final-12.log` records 10 passing comparator tests and 26 control frames in `pi-tui-compare-jGAuNS`. `final-13.log` and `review-matrix.log` cover the 120×40 dark color pairs under `pi-tui-compare-qTvi0v`. These directories are siblings of the fresh reports directory. C8-short matched 6, C8-long 10, C9-start, C9-wrap and C9-feedback 9 each, C10 and C6 7 each. Every planned transition has both raw frames. Only the existing cross-phase controls from `01-CASES.md` applied.
- The extra report directory `browser-selected.zv2R9r` under the same parent records C3, C4, C5, C6, C7-empty, C7-controls, C7-wide, C10, K1, K10-refuse and M3-left. All 11 fault controls failed at their target. All 289 clean steps and eight hooks passed. See `validated.log` and `controls-ok-*` for the exact earlier input and selection. Ten shared examples ran on the pin. C5 uses the paired reference journey in `pi-tui-compare-6dZmFy` and the raw escape assertion in Pi.

### Pin and Pi observations

The raw prototype accepts caller-supplied labels. With the synthetic private inputs it printed `alice:demo@`, `token=DEMO42`, `org's/catalog.json?token=demo` and `m?token=demo?private`, including the wrapped secret tails. It displayed unquoted action and result rows when given those descriptions directly. See the 79 observations in `raw-pin.jsonl`. The shared pin replay supplies independently specified public fixtures. Pi reads the real stored source and manifest. Only Pi can establish the storage, credential, dispatch and file assertions.

At 120 columns the list and detail showed the same labels. At 60×20 the 23 path segments ran from `catalog-01/regional/2026/manifest/` through `catalog-23/regional/2026/manifest/`. The list clipped at `https://***@example.test/catalog-…` and detail at `https://***@example.test/catalog-01/regiona…`. Source Info showed rows 1–12 of 19 and 8–19 of 19 after End. The following table gives each expected label or final pair of lines without scrollbar padding. The step numbers are one-based.

| Case | Clean pin and Pi display or Pi outcome | Changed observation and target |
| --- | --- | --- |
| C8-short | `https://***@example.test/m?token=***` | `alice:demo@` at 12 |
| C8-apostrophe | `https://example.test/org's/catalog.json?token=***` | `demo` at 12 |
| C8-question | `https://example.test/m?token=***` | only `private` at 9 |
| C8-long | `anifest/catalog-23/regional/2026/manifest/end?token` then `=***&key=***#ref=***` | split `PRIV` and `ATE8` at 19 |
| C8-apostrophe-info | `anifest/catalog-23/regional/2026/manifest/org's/cat` then `alog.json?token=***&token=***#ref=***` | split `de` and `mo` at 19 |
| C8-question-info | `anifest/catalog-23/regional/2026/manifest/m?token=*` then `**&token=***#ref=***` | split `pri` and `vate` at 19 |
| C8-stale | Pin checks the Project form. Pi refuses `demo?private` changed to `demo?replacement` with `⊘ The marketplace changed. Check the offer again.` and `❯ Install` | `✓ Installed app. Run /reload after closing.` at 15 |

The C8 leak checks cover raw output, control-stripped output, screen lines and reconstructed text across row boundaries, including after Back and exit. The stale case changes only the stored fixture. The sentinel in the user scope, both declarations and staged files stay intact.

At 60×20 the pin fixture and Pi both quote `❯ Install` for C9-start and C9-wrap and `✓ Installed` for C9-feedback. C9-join-start and C9-join-wrap put U+034F before `❯ Install`. C9-join-ok and C9-join-stop put it before `✓ Installed` and `⊘ Install failed`. The wrap fixtures use 51 digits and seven spaces. The detail quote is at row 9, or 10 after wrapping, in column 3. The catalog glyph is in column 5. Form and Info use columns 5 and 7. The only true focus on detail and form stays at column 3. Info has no focus arrow. All seven faults moved the unquoted catalog glyph to column 3 at step 10. The combined check compared the entire marker list and then the complete rows.

### TDD evidence

The classifier returned `RED_EVIDENCE_OK` for the intentional failures below. The reports show that the named tests reached their assertions with the planned inputs.

1. `source-proof.xml` failed four source checks on the original Pi. The short labels leaked `demo` and `private`. The wrapped labels exposed `demo`, `HIDDEN71` and `PRIVATE8` or the suffix `private`. The other three examples passed. `owner-red.log` captured the remaining private suffix in the handler label. Injecting the suffix alone and substituting public label equality for private comparison independently broke the intended assertions in `suffix-only.log` and `stale-fault.log`. Both experiments were reverted.
2. `cells-red.xml` and `mono-red.xml` each failed the four new marker checks on unchanged rendering. Leading glyphs were at row 9, column 3. The continuation had a retained space at row 10 and put its glyph in column 4. Neither had the required quote. `ui-owner-red.log` covers the owner assertions. Removing only the prefix protection reproduced all four failures in `no-protection.log`. The restored implementation passed.
3. `registry-red.log` failed the complete mapping assertion because the old C8-short entry had no example values. `final-registry.log` indexed all 116 compiled production examples. Omitting any of the fourteen examples or its registration was rejected individually. The optional proof import now reaches the credential, refusal and cell assertions in `picker.steps.ts` at lines 405, 575 and 384 respectively.

### Finding and threat map

| Parent review | Threats | Evidence |
| --- | --- | --- |
| CR-14 | T-01-19, T-01-24, T-01-39, T-01-40 | C8 page and output checks, replacement refusal, zero dispatch and exact managed files |
| CR-15 | T-01-07, T-01-25, T-01-41 | C9 cell ownership in both appearances, width and wrapping controls, C6 identity and C10 summary |
| Dependencies | T-01-SC | Existing locked dependencies and cached peers. Package files unchanged. |

## Deviations from Plan

1. **[Rule 2 - Repository commit policy]** All tasks used `test(browser)` and `fix(browser)` under AGENTS.md. Numeric plan scopes are forbidden here. The subject-only GSD query therefore found no matches. The persisted base, six Git ancestors, hook logs and measured range identify the work.
2. **[Rule 2 - Source coverage]** Task 1 needed tests for parsed kinds that cannot all pass through the saved-state reader. The browser formatter and direct test pair in `ea4e36781` cover those cases without exposing handler internals. The handler and formatter coverage checks passed.
3. **[Rule 3 - Terminal replay]** Task 2 reused the existing replay in `features/lib/plugin-picker.ts` after Fallow flagged a duplicate. The reference description helper shares the explicit fixture expectations in `scripts/tui-browser-cases.mjs`. The visual array stayed unchanged. The hook and color and monochrome runs passed with `d1688f6fa` and `5f4acf721` in sequence.

Three adjustments kept the work within the catalog and its checks. No presentation exception, package, persisted schema or shared phase record changed.

## Issues Encountered

The initial peer lookup could not reach npm. The existing matching test peer cache supplied the fixtures without an install. Early probes also caught the macOS `/private/var/` path, an extra wrapped fixture line and a suffix injection removed by later masking. The final checks distinguish the sandbox path, use the verified 19-row fixture and inject at the observed output. A broad optional pin filter included C5's Pi-only assertion. The paired C5 route and its Pi controls passed separately. Hook findings on complexity, duplication and formatting were corrected before committing. The final reports exclude those setup and diagnostic attempts.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-15. Plan 01-17 owns the new paired routes, recording selected entries and the two complete audits. The current production registry intentionally leads the unchanged visual inventory and evidence ledger. The parent owns the combined-tree `npm run check`, review, security and requirement status. The read-only gap-closure query returned no ready IDs.

## Self-Check: PASSED

Both new files and this summary exist. All six task commits are ancestors of the recorded head. The saved base and head give the measured count of six. Both report streams and the external copy of the verified evidence exist. The task commits changed no shared planning records.
