---
phase: 06-marketplace-management
plan: "08"
subsystem: ui
tags: [tui, marketplace, resize, reload, mcp, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "Scoped marketplace actions, removal confirmation and late results from 06-01 through 06-07"
provides:
  - "Live marketplace and reload journey in both MCP profiles"
  - "Stable selection through a resize below minimum width"
  - "Full comparison routes and marketplace documentation in English and Spanish"
affects: [07-pending-and-autoapply, 08-import-reset-and-command-help]
tech-stack:
  added: []
  patterns:
    - "Verify loaded components in the live Pi session after reload"
    - "Resolve the selected action from the page even when a frame has no drawn items"
key-files:
  created: []
  modified:
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
    - .planning/phases/06-marketplace-management/06-CASES.md
    - .planning/phases/06-marketplace-management/06-VALIDATION.md
    - CHANGELOG.md
    - README.es.md
    - README.md
    - docs/interactive-tui-harness.md
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - features/lib/browser-install.ts
    - features/lib/pi-registry-probe/extension.ts
    - features/plugin/tui/catalog-text.feature
    - features/plugin/tui/marketplace.feature
    - features/plugin/tui/pointer.feature
    - features/plugin/tui/search.feature
    - features/plugin/tui/selection.feature
    - features/step_definitions/plugin/picker-marketplace.steps.ts
    - features/support/world.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/plugin-browser.test.ts
key-decisions:
  - "Compare the journey through installation and use Pi for the live updates and reloads."
  - "Track Enable autoupdate by identity when the action list changes length."
  - "Keep Browse and catalog checks together for pointer and page keys."
requirements-completed: []
actuals:
  tokens: 660192
  tasks: 3
  commits: 3
plan_head_before: 2af4fa8651fd8d6bd8a8c696a7096d63548fae70
plan_head_after: c9cc6b5903c776b0014cbadc4d2b31c653f62cae
coverage:
  - id: D1
    description: "Bootstrap, add, update and remove operate through two live reloads."
    requirement: PBM-06
    human_judgment: false
    verification:
      - kind: e2e
        ref: "features/plugin/tui/marketplace.feature#One session fills an empty browser and empties it again (adapter and builtin)"
        status: pass
  - id: D2
    description: "The active action survives changes in width and a too-small terminal."
    requirement: PBM-01
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#PBM-01: the marked action survives a resize below the minimum width"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/marketplace.feature#A resize keeps the marked action of a marketplace"
        status: pass
  - id: D3
    description: "The longer Browse, catalog and marketplace routes compare all their transitions."
    requirement: PBM-01
    human_judgment: false
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case MV4,Q1-box,C8-long,P8,P9,P15,P15-mixed"
        status: pass
  - id: D4
    description: "Both READMEs explain consequences of removal and the evidence record covers the inventory."
    requirement: PBM-06
    human_judgment: true
    rationale: "The audit checks identifiers and formatting. The accuracy of the user guidance and the Spanish translation requires reading both texts."
    verification:
      - kind: other
        ref: "pre-commit run --files README.md README.es.md CHANGELOG.md docs/interactive-tui-harness.md"
        status: pass
duration: 34 min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 08: Marketplace journey and evidence summary

**One live Pi session starts empty, loads an updated skill and MCP tool, then removes both marketplaces and verifies that both components disappear. The marked action survives a resize through the warning screen.**

## Accomplishments

- MJ1 exercises Bootstrap, correction of a refused Add, installation, an autoupdate cascade, two scoped removals and two reloads. The live skill text, a real call to the local echo server and the final live tool list cover both MCP profiles.
- MV4 found a cursor error. A below-minimum frame changed the action index without drawing items. Looking up the action in the current page before the next resize preserves Enable autoupdate instead of selecting Remove marketplace.
- Q1-box, C8-long, P8, P9, P15 and P15-mixed now continue through the marketplace controls. The two related C8 Info variants also follow the longer path. The ledger has 490 rows.
- Both READMEs explain starting from empty, source correction, credential masking, autoupdate, removal, retention, data loss and the limits on cancellation. The evidence record links all 43 inventory rows, six roadmap criteria, seven requirements, thirty decisions and twelve research decisions to their checks.

## Measurement

Three task commits changed 27 files. The token estimate divides measured characters from the diff, selected file reads and verification logs by four. It omits some reads and intermediate reports.

## Commits

- `3413b0599` test(browser): follow marketplaces through two live reloads
- `b2991ddc8` fix(browser): keep the marked action across small resizes
- `c9cc6b590` docs(browser): explain marketplace changes and record the evidence

## Verification

Run logs are relative to `/var/tmp/pbt/0608/`. Each comparison name below follows `/var/tmp/pbt/pi-tui-compare-`. The tests use temporary homes and local sources. The evidence ledger contains no terminal dump.

| Check | Result | Reports |
| --- | --- | --- |
| MJ1 red, adapter and builtin, with `scripts/tui-case-proof.mjs` | Exit 1 each. The fault removed the final empty-list invitation. Each clean proof passed 60 steps including the proof step | `e1b`, `e1b-*-red`, `e1b-*-green` |
| `npm run test:cucumber:profile -- --profile <adapter or builtin> features/plugin/tui/marketplace.feature --name '^One session fills'` | Exit 0 in each profile, 1 scenario and 59 steps each, including tracer and final repeats | `mj8-*`, `tracemj-*`, `mjdone-*` |
| `node scripts/tui-compare.mjs --case` with the four MJ1 sizes and themes | Exit 0 at each run, 4 folders and 78 matched transitions each | `cmp1d` V8IPqF, `tracecmp` UMXKxe, `mjfinalcmp` tJidFz |
| MV4 on the old resize code | Pin passed. Adapter scenario and the unit test `PBM-01: the marked action survives a resize below the minimum width` failed. The marker jumped to Remove marketplace. The comparison failed at step 9 | `mvpin`, `mvred`, `mvcmp` VTYpjU, `.gsd/tdd-evidence/06-08/{1,2}.json` for accepted red evidence |
| MV4 after the fix | Exit 0. Adapter passed 24 steps, unit test passed, direct coverage 100%, 2 folders and 28 matched transitions | `mvunit`, `mvgreen`, `mvcover`, `mvfix` dkdnzO |
| Nine changed adapter cases with the proof hook | Exit 1, nine intended assertion failures reviewed. Exit 0 for nine clean reruns with 353 steps | `e2`, `e2-adapter-red`, `e2-adapter-green` |
| Route source and retired-comment check | Exit 0. No marketplace control exception | `scripts/tui-browser-cases.mjs` |
| `node scripts/tui-compare.mjs --case` over seven routes at five sizes | Exit 0, 35 folders, 716 matched transitions. Two additional C8 routes matched 26 transitions. Four early routes matched 75 | `matrix2b` N8WPYI, `extras2` oOHLap, `cmp2a` WcMqmh |
| `node scripts/tui-scenarios.mjs` | Exit 0, 276 shared scenarios | `pin2final` |
| `npm run test:cucumber:profile` over `features/plugin/tui` | Exit 0 each. Adapter passed 468 scenarios and 10,654 steps. Builtin passed 22 scenarios and 499 steps | `adapter2`, `builtin2` |
| `node scripts/tui-compare.mjs --self-test` | Exit 0, 39 tests and 26 control frames. The earlier self-test still expected the old Down key on two C8 variants. It now checks End, three Up keys and the missing Enter | `self2` cVYNXQ, `self2b` vWvjFC |
| `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, 6 tests and 468 adapter plus 22 builtin records. Recorded steps exclude the proof hook | `testAudit`, `audit2` |
| Browser handler, TUI, feature, type, lint and Fallow checks | Exit 0, 320 handler tests and two TUI appearances | `handler`, `tui`, `feature2`, `type2`, `lint2`, `fallow2` |
| `npm run test:modules` | Exit 0, with the existing TLS warning from the isolated tests | `modules` |
| README wording, 80 audit IDs, no empty inventory cells, `pre-commit run --files README.md README.es.md CHANGELOG.md docs/interactive-tui-harness.md` | Exit 0, including mdformat and markdownlint | `docs3` |

To reproduce the initial resize failure on the old implementation, run the new test with `node --import ./scripts/isolated-pi-home.mjs --test --test-reporter=tap --test-name-pattern 'the marked action survives' test/edge/browser/plugin-browser.test.ts` or select `--name '^A resize keeps the marked'` in the adapter profile on `features/plugin/tui/marketplace.feature`. The failing step was `Then the plugin browser marks the row "Enable autoupdate"`. The prior implementation marked Remove marketplace.

## Deviations from Plan

- [Rule 3] MJ1 needed a live server call and a check after removal. Extended the browser installer, world, registry probe and marketplace steps. The sandbox stub needs its output folder even without a typed install. An untouched project has no state file. The profile checks also covered the existing server scenario. The pin needed the failure armed only after Bootstrap, because it fails its first operation otherwise.
- [Rule 1] The named action Enable autoupdate is seventh of eight with Info and sixth of seven without it. MV4 tracks the label and uses four resize events including the below-minimum frame that exposed the defect. The shared C8 outline changed both credential variants too. The old key sequence in its independent self-test was updated with the exact new sequence.
- [Rule 2] Removal documentation includes retained dependencies and a warning when holders cannot be read. A user cannot assume that every installed record will go.
- Unit tests and implementation share a commit because the hook requires passing tests. The handoff limits Cucumber to four workers. A redundant wrapper run of MJ1 returned 1 because it inherited unrelated process IDs. Both child runs passed, and the corrected wrapper passed with its own process list. The orchestrator owns shared progress files, full fresh proofs, all 7,306 folders and the merge and phase gates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Decisions to revisit

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| P9 and P15 each run on Browse and in the catalog in one longer route | Two cases per route | Separate the steps and renew the matrix and ledger |
| Describe marketplaces in the README browser section | Give them their own section | Move both translations and check links |
| Extend the browser entry in the changelog | Give marketplace controls a separate entry | Move two bullets |
| Run the complete journey in Pi only, with the common prefix on the pin | Extend the pin beyond installation | Simulate plugin updates and reloads the pinned browser cannot perform |
| Follow the action by label across the warning screen | Keep just two in-range resizes | Lose regression coverage for the cursor jump |
| Extend all three C8 Info variants | Split out the long source | Separate the outline and maintain distinct key sequences |
| Use the pin's 40 mixed offers with descriptions near the start and exercise the longer middle section only in Pi | Compare identical tall entries in both | Reconcile the prototype's different page boundaries |
| Probe live skill and MCP state after both reloads | Inspect disk records alone | Lose proof of the live runtime changes |
| Arm the missing-folder fault on the successful Bootstrap notice | Add a general operation queue | Extend the pin fixture and tests for multiple failures |

The following choices come from the earlier plans. The first two temporary accommodations in 06-01 ended when the corresponding controls shipped.

### 06-01

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| The pin leaves out a missing control before it draws | Cut it out of the finished frame | Medium, one rule for each place, in three scripts |
| The empty browser keeps its old text until Add marketplace ships | No text at all | Small, one text and its scenarios |
| The page Bootstrap stays when the marketplace arrives meanwhile, and the command answers | Leave the page | Small, one condition and its scenario |
| The official marketplace shows as its address | The short name, as on the prototype | Small, one text, the seed of the pin and the cases that show it |
| The configuration of a marketplace is a closed set | A text | None. A change back has no use |
| The message of Bootstrap leaves out how the clone was made (HTTPS or SSH) | Show the note of the typed command | Small, one more cause line |

### 06-02

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| The question for a source is no message | Count it, as the pin does | Small, one call, and one helper of the pin goes |
| The source goes to the handler beside its arguments | Quote it into the arguments | Medium, the handler, its callers and their tests |
| Blanks around a source go for the command and stay in the field | Cut them in both | Small, one call and AD5 |
| A refused source keeps no history across browsers. Its message has it | Fill the next form with the last one | Small, one field of the session |
| A hidden credential stands in the shown command as three stars, so that command cannot be pasted | Leave the command out | Small, one condition |
| Two spellings of one folder are two sources, so Retry stays after an Add by the other spelling. The command then answers | Compare real paths | Medium, the browser has to read the disk |

### 06-03

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| Name the recorded source in a duplicate refusal | Name the scope alone, as on the pin | Change the result, AD9, the pin adjustment and evidence |
| Say when a missing download was repaired | Say already added | Change the formatter and fact tests |
| Mark a failed dependency as an error with no Retry | Offer an apply command | Model a different command and review its scope and consent |
| Name the marketplace when Retry finds it | Use the generic retry notice for all commands | Change retry text, BS4 and evidence |
| Keep the command's refusal for a second spelling of one folder | Compare folders | Revisit source identity, linked paths, the typed contract and retry matching |
| Let a new Add form take input while an earlier add runs | Disable its keyboard until the answer | Change input routing, late-result cases and focus tests |
| Check Info at 62 columns and use a complete Git address rewrite in AD11 | Check wrapping at 60 columns and serve the query directly | Assert a split mask and teach the fixture host how Git appends paths to a query |

### 06-04

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| Name each marketplace in the result of a set | Name just the scopes as in the pin | Change the formatter, fixture results and assertions |
| Treat a kept checkout as failed and offer Retry | Give retention its own warning | Revisit the mark, Retry and message tests |
| Mark a held plugin as an error, as in Update plugins | Mark it as a success | Change severity and both sets of result tests |
| Retry the marketplace when only a plugin failed | Update the plugin alone | Change the saved command and replay path, including dependency checks |
| Show a successful no-op with its own sentence | Show no result | Change the message policy and no-op tests |
| Name a removed record in a set without marking the set as failed | Treat removal as a failure | Change result grouping and MU7 |
| Feed the pin's counter only the offers of the record being counted for later-catalog fixtures | Change the archived prototype | Rebuild the reference and rerun the comparison matrix |

### 06-05

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| Info shows autoupdate | Keep only name and source as on the prototype | Change the pin helper, Info text and credential wrapping tests |
| Show who decides only when both configurations declare the record | Name the deciding configuration every time | Revise both page templates and row assertions |
| Put Enable before Disable | Put the larger count first | Rework marker retention and pin routing |
| Retry the original command for both scopes | Target only the failed scope | Track remaining scopes and revise retry and message text |
| Show the name default on an undeclared record | Omit the field | Change page, Info and missing-declaration tests |
| Cover a closed browser with unit tests and shared session scenarios | Add a separate switch scenario with the held read | Maintain one more lock scenario, route and fault |
| Count effective changes as the pin does | Count differing declarations, including a hidden Base | Revisit D-23 and update counts, labels and fixtures. The existing typed command for All also writes a differing Base when Local already holds the requested value |
| Read installed names from scope records only for an unreadable catalog | Add unavailable plugin rows to the list | Would require separate checks in Open plugin, filters and Retry to avoid treating a recorded name as a readable plugin |

### 06-06

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| Let a change in dependents alone proceed | Ask again | Add the dependent set to the lock comparison and change RM5-warns |
| Wait for the preview before showing the question | Open an empty question immediately | Add loading, cancellation and late-read states |
| Explain each retained name | Show only names as in the pin | Remove the seeded reasons and change narrow rows and RM2 |
| Name apply as the point when plugins are disabled | Use the pin's next-load claim | Pi would need different load behavior for that claim to be true |
| Give each blocked plugin its own row | Combine all refusals | Rework wrapping and the multi-plugin tests |
| Read dependents again after saving | Reuse the preview | Save one scope read but lose additions and removals during confirmation |
| Follow the saved deletion when the name reappears | Keep the page for the new record | Change navigation tests and decide how to distinguish the replacement |

### 06-07

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| Say "Removed the declaration of tools" when a dependency keeps the record. | Use the typed command's "removed" for the record too. | Change one result and its RM4 assertions. |
| Offer Retry after a refusal because it only asks. | Hide it until the holder goes. | Add a live dependency check to message actions and cover the race. |
| Leave an unused dependency of another marketplace unnamed, as the command leaves it installed. | Offer Prune. | Add an action and a separate confirmation with its own tests. |
| Keep a page's text after an outside removal. | Close the page immediately on refresh. | Change refresh and navigation tests for all affected pages. |
| Explain that apply will reinstall what went if the configuration still declares the marketplace. | Omit this consequence. | Change the failure details and RM10-part. |
| For an undeclared record, offer Remove when something can go and otherwise explain what keeps it. | Always hide Remove for undeclared records. | Change one preview rule, two texts and RM4. |
| Hold the first locked configuration read before any change. | Pause between writes. | Supply a filesystem test double with a new synchronization point. |
| Renew a plugin page from a surviving scope, discarding stale offers and any scoped confirmation. | Close the plugin page as well. | Change the page filter and its twin tests. |
| Compare the common part of RM10-closed through close. Pi verifies completion and reopening. | Teach the pin to preserve a command across browsers. | Add session state to the comparison fixture and its replay tests. |

## Self-Check: PASSED

All 27 changed paths exist. All three task commits are ancestors of HEAD. The coverage classifier returned four entries and no errors. Three have automated evidence. The wording and translation need human judgment. The test and comparison gates for this plan passed after the documented corrections.
