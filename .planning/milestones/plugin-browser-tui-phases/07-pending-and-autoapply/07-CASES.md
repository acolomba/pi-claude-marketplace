# Pending and Autoapply cases

The [case registry](../../../scripts/tui-browser-cases.mjs) and the [evidence ledger](../../../scripts/tui-browser-evidence.json) use the same IDs. The fixture for a production case is the set of Given steps in the linked scenario. Each outline row supplies its own values. The registry stores those tuples in header order. The ledger records the profile, fingerprint, assertion, fault, source location of the failure and number of clean steps. A red run must fail only at that assertion after a real action. A timeout, a failure in setup or cleanup, a missing transition or an unrun assertion cannot count.

## Routes and effects

Start in a disposable home with `/claude:plugin browse`. Use the local tools catalog and the exact setup from each feature. Unless a case says otherwise the project is trusted. For the two-scope fixture install app@tools separately in each scope, then change its declarations. Keep real records for the production run. Seed the same initial offers, installations, layers and trust in the shared reference. Pi alone owns filesystem effects, invalid stores, races, command results, network stand-ins and activation.

| Decisions and requirements | Route, fixture and expected effect | Evidence |
| --- | --- | --- |
| D-PBT-01, 02, 04, PBN-03 | Use spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` before Pi. From Browse use Right three times to reach Pending, twice more to Settings. Reverse with Left. Check Tab and Shift+Tab, wide labels, compact arrows, canceled presses, resize recovery, Back and Ctrl+C. | PN5 through PN8, N3, W2-busy, [six tabs](07-10-SUMMARY.md#cases-for-07-12) |
| TUI-S109, S115, PBS-01 | Browse marks stay independent. Ctrl+S cycles All, Project and User. An empty plan has no Apply action. The read-only rows ignore clicks and Space. On a short page the wheel has no effect. At 60x20 count Apply and all 25 changes. Scroll, drag and resize to see the full list. | PN1, PN2, PN4, PN9, [production plan](07-09-SUMMARY.md) |
| TUI-S56, S115, PBS-01 | Preserve the reasons for holds, missing Base, invalid Local, unreadable state and retained workflows. Compare the opposite scope byte for byte after the repair. A marketplace alone can have work. | PN10 through PN12, [fixtures and production effects](07-11-SUMMARY.md#scenario-evidence) |
| D-PBT-09, 11, 13, PBS-02 | Focus Apply on entry and run the complete reviewed scopes. With Project Local and User Base disabled, Ctrl+S and Enter change only Project. Show User on the next review. Compare both, only User and only Project. Recheck under lock for a larger or exchanged target set, a new marketplace holder or a new dependent. | PN3, PN13, [protected effects](07-06-SUMMARY.md#production-evidence) |
| D-PBT-12, TUI-S56, S57, PBS-02 | Hold the User lock. Project stays done with its reload notice. Messages and Retry return to unfinished work for a new review, including a replacement uninstall. A settled failure loses Retry. Repeat Enter, click, close and reopen during a delayed operation. Require exactly one message. | PN14, PN17, PN18 |
| D-PBT-16, 17, 18, TUI-S57, PBS-02 | Keep matching skills, update an eligible version and show `requires config` after Apply without a dialog. A marketplace-only change must not request activation. Ctrl+R reloads independently. A busy tool defers reload. Check skill and MCP activation in both profiles. | PN15, PN16, PN19, OC9. The OC9 control exposes a dummy secret only in the observed row. |
| D-PBT-03, TUI-S116, PBS-03, PBS-04 | From Browse press Left then Enter. Arrows choose a cell. Space or Enter cycles Inherit, On, Off. Click a different cell, cancel a press and compare all four files. Default Off yields to the first explicit value in Project Local, Project Base, User Local, User Base order. Ignore untrusted Project settings. | AA1 through AA6, [keyboard](07-03-SUMMARY.md), [pointer and files](07-04-SUMMARY.md#cases-and-proofs). The selected AA3 proof below supersedes the original screen-only control. |
| TUI-S56, S57, PBS-03, PBS-04 | A setting edit alone leaves activation unchanged. Reload applies a pending declaration. An invalid sibling, lock, generation mismatch or shared root refuses the write. Retry after unlock. Hold a save across navigation. Repair a broken read after a successful save without repeating it. | AA7 through AA10 |
| D-PBT-05 through 08, 10, 14, 15 | Check full Messages results, focus, name order, component labels, new omissions, retained marketplaces, search and selection through the changed tab order. The temporary long-result fallback ended with Messages. Keep earlier destructive and privacy controls. | X30, X31, G1 through G10, V30, B11, V11, V13, RT1, N3, AD11, Y7-secret and OC9. See the migrated cases below. |

From Browse, Installed and Marketplaces, use two, three and four Left presses respectively to reach Messages. Reverse to return. Keep the earlier action, scope, flags and result. The [install, fetch and maintenance inputs](07-07-SUMMARY.md#inputs-for-07-10), [marketplace, Configure and Retry inputs](07-08-SUMMARY.md#handoff-for-07-10) and [terminal routes](07-10-SUMMARY.md#cases-for-07-12) give the individual changes. RM1 at `6996c5fe6` also uses four Left presses then Enter from Marketplaces to inspect the removal of tools and both plugins.

## Typed commands outside the browser ledger

Spike 029 has no command parser, completion provider, Pi result transports, lock or persistent store. The links give exact titles, example values, failure controls, revisions, paths and passing reports under the adapter profile unless marked otherwise. Paths below are relative to `features/plugin/`.

| Command and route | Fixture and assertion | Evidence |
| --- | --- | --- |
| `autoapply` with no value, `on`, `off` or `inherit`, with `--scope user`, `--scope project`, `--local` or neither | In autoapply.feature, read all four layers and the winner, preserve explicit false, then clear the chosen key. Retain unknown fields and siblings. Keep an absent key or file absent even with orphaned installs. Reject linked stores before generation errors in shared-scope-roots.feature and state-generation-refusal.feature. | [07-01 registered cases](07-01-SUMMARY.md#registered-command-cases) |
| Tab and Enter, `help`, unknown verbs and usage errors | In command-completion.feature complete `--scope project --local inh` and submit. Compare bare reads and full choices. In help.feature, usage-errors.feature and autoapply.feature include Inherit and reject extra values or flags without echoing the dummy secret. | [07-02 public cases](07-02-SUMMARY.md#public-cases) |
| `autoapply inherit` in the terminal, print, JSON and RPC | Clear Project Local, then User Base. Check the resulting source, default, one structured result or silent print. Reject invalid siblings, preserve unrelated settings, release the lock and retry. In missing-config.feature an absent Base stays absent. | [07-05 public cases](07-05-SUMMARY.md#public-cases) |
| `pending` and `apply` with either scope or both | In apply.feature keep a matching installation, disable only User, verify unchanged Project bytes and rerun to an empty plan. Guard the reviewed targets against stale reads and check the filtered text, JSON and RPC results. | [07-06 cases and negative controls](07-06-SUMMARY.md#production-evidence), [07-11 adapter and builtin runs](07-11-SUMMARY.md#verification) |

## Comparison limits

- Setup failure invalidates the run. Correct the fixture before comparing, as for the trust dialog in the first PN19 attempt. The final User example needs no trust response.
- Phase 7 compared Pending and Autoapply in full. It omitted the Import, Reset and Help rows in Settings and the `? help` hint. Phase 8 retired these last exceptions. See [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md). On the raw pin, Disable lacks a layer. Only the paired terminal derives it from the declaration under D-PBT-11. Pi alone names the typed Inherit command in AA6.
- Presentation differences require both frames and the first input. PN9-scroll first differed on the third Right at 60x20, index 4 after the resize. Row 20 omitted PgUp/Dn. Keep `/var/tmp/pbt/pi-tui-compare-TE7zkl/PN9-scroll-120x40-dark-color/4-{expected,actual}.json` and `run.json`. The resize-recovery variant first differed at index 9.
- Functional defects include writes to the opposite scope, accepting stale destructive work, hiding diagnostics and losing a reload request. The [first production failures](07-11-SUMMARY.md#tdd-gate-compliance) include PN9 step 10, PN14 step 14 and PN17 steps 17 and 18. An injected failure proves detection only after the corresponding clean run passes.

## Focused evidence

Run from the repository root with Node v26.15.1, `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. The production base was `e85c4fc82`. Registry commit `1382f5758` adds the controls and input sequences. Local evidence is under `/var/tmp/pbt/07-12-1000/`. Keep the raw Cucumber messages there. The committed ledger contains only proof metadata.

- Compare the feature signatures and the ID, example tuple, fault and step in each fingerprint with the previous ledger. The 210 changed examples include RM1 and all four AA3 tuples. In `selection`, line 1 lists the IDs, line 2 holds the anchored title expression and line 3 names the seven builtin cases. The adapter profile runs every selected example. The builtin profile also runs U4-fail, U11-known, H1-partial, J2-omits, J9-broken, PN19-install and MU5-notices.
- Run `node scripts/tui-scenarios.mjs "$names"` first. All 112 shared examples or prefixes passed in `pin.log`. The tracer selection `^Autoapply changes only the clicked|^Apply runs only the displayed` passed seven examples. The audit self-test passed six. `node scripts/tui-compare.mjs --case AA3-pl,PN3-project` matched 13 transitions each in `/var/tmp/pbt/pi-tui-compare-cTgagh` and again in `/var/tmp/pbt/pi-tui-compare-W7bV6g`. The key sequences and raw frames live under each case folder.
- Use [Replay a changed case](../../../docs/interactive-tui-harness.md#replay-a-changed-case) with `--parallel 7`, the two profiles and separate red and green reports in `selected.HWdpHt`. The four invocations of `npm run test:cucumber:profile` returned 1, 0, 1, 0. All 210 adapter and seven builtin assertions failed at the nominated step. All hooks passed. The clean runs passed 4,983 and 167 steps. `node scripts/tui-browser-cases.mjs --record-selected "$reports" "$ids"` exited 0. The candidate changed 217 profile rows. The four AA3 failures in `final-aa3` reproduced the identical candidate after the fault moved into its own branch. Step 11 detects the extra sibling in config.steps.ts. PN3-project step 17 detects a disabled User copy in installation.steps.ts.
- On the initial ten paired replays in `/var/tmp/pbt/pi-tui-compare-TE7zkl`, PN9-page, PN13-extra, PN13-scope, PN14, PN15-config, PN18 and both PN19 prefixes passed. The two PN9-scroll failures led to the additional hint assertions described below.

- The pin passed both paging examples with the new hint checks (`pin-paging.log`). Pi and the paired unit test reproduced the missing hint before the fix (`paging-red.log`, `owner-red.log`, exit 1). The corrected owner test and `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` exited 0 at full direct coverage. `node scripts/tui-compare.mjs --case PN9-scroll,PN9-scroll-60x20-dark-color,PN9-scroll-100x32-light-color` matched 19, 24 and 19 transitions under `/var/tmp/pbt/pi-tui-compare-WOhsmu`. After adding the two hints, repeat the selected proof for PN9-scroll alone with one worker. The `paging.teSUsK` reports have the expected exit 1 and exit 0. Only the fingerprint and clean step count changed. Step 10 still rejects the wrong range.

## Guide walkthrough

The walkthrough at `3f3fb2ecf` used the production changes in this worktree. Both guides use the same commands, paths and flags. From the repository root run the following on the adapter profile. All nine scenarios, 187 steps and 32 hooks passed. The audit self-test passed six checks. Both commands exited 0. See `walk.log` and `walk-audit.log` in the focused evidence folder.

```sh
npm run test:cucumber:profile -- --profile adapter --name "^Inherit leaves the chosen|^Autoapply shows the winning|^Apply runs only the displayed" features/plugin/autoapply.feature features/plugin/tui/autoapply.feature features/plugin/tui/pending.feature
node scripts/tui-browser-cases.mjs --test-audit
```

1. In AA1 press Left and Enter from Browse. All four cells inherit. The default is Off. Space turns on User Base. Down, Right and Enter turn on Project Local. Press Space once for Off and again for Inherit. User Base now supplies On. The typed Inherit examples check that sibling files, unknown fields and installations survive.
2. In PN3-project install app@tools in both scopes. Disable it in Project Local and User Base. Press Right three times and Ctrl+S. Review the Project plan and press Enter. Only the Project copy changes. Press Ctrl+S to see User work with Reload now still selected. Press Right twice, Left twice and Enter to apply the User plan.
3. Check activation separately in the selected reports. PN19-install covers both profiles. PN19-busy keeps the reload request while Pi is busy.

The comparison self-test passed 40 tests and matched 26 control frames in `/var/tmp/pbt/pi-tui-compare-WVqi8F`. The audit of the recorded ledger found 583 adapter examples with 11,432 steps and 25 builtin examples with 482 steps. Both exited 0. The combined runs below require fresh reports.

## Review follow-up

The [review fixes](07-REVIEW-FIX.md) at `aaac55249` added five TUI scenarios and revised two. The Base edit case uses the browser in tui/autoapply.feature. All seven run under the adapter profile. From the repository root on Node v26.15.1, use `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. Follow [Replay a changed case](../../../docs/interactive-tui-harness.md#replay-a-changed-case) with seven workers and these selectors.

```sh
ids=PN3-fast,PN12-open,PN13-layer,PN13-holder,PN13-dependent,AA8-done,AA9-base
names='^(Apply (waits until|closes an open|stops when a disable|stops for a changed destructive plan with a new)|A failed Autoapply message|Inherit preserves a Base edit)'
```

| Finding | Fixture, route and result |
| --- | --- |
| CR-01, PN3-fast | Declare tools for Project and spare for User. From Pending send Ctrl+S and Enter in one write. Wait for Apply Project changes, then press Enter. Only tools is added. The pin cannot model a key arriving before the next Pi render. |
| CR-02, PN12-open | Remove the tools declaration. Hold Apply while opening Marketplaces and tools. On release the old page closes and the list is empty. Only Pi can pause that read. |
| CR-03, PN13-layer | Disable app in Base and leave the Local entry empty. The shared route reaches Pending with Right three times. Set Local to false during review. Pi refuses the old approval. The installation stays enabled until Enter on the new plan. |
| CR-04, PN13-holder and PN13-dependent | Add a marketplace holder or dependent during review. The fresh plan names two@spare and the lib@tools requirement. Keep the previous file checks at steps 22 and 20. Only Pi can check these concurrent changes and the resulting files. |
| CR-05, AA9-base | Start with Project Base Off. Use Left, Enter and Down. Select Inherit and edit another field before the save finishes. The file keeps that edit. Only Pi can hold the read and inspect the saved bytes. |
| WR-01, AA8-done | Use Left, Enter, Down and Right. Hold the Project lock while turning on Local. Resolve the failure outside the browser. Opening the message again after a later change still offers only Dismiss message. The pin has no state lock. |

Raw logs are under `/var/tmp/pbt/07-12-review-1000/`. The initial audit rejected the unmapped Autoapply message. The shared PN13-layer prefix passed on spike 029 first (`pin.log`). The seven paired routes matched 21 transitions in `/var/tmp/pbt/pi-tui-compare-AptAiI`. They stop before the Pi-only effects above. Both runs exited 0.

The two production runs in `selected.yPd0Df` exited 1 with the seven intended assertion failures and 0 with 126 passing steps. All 28 hooks passed in each run. The candidate from `--record-selected` changed only those seven rows. After grouping the file controls in the test helper, both runs in `selected.m0sSvb` reproduced the same failures, clean steps and byte-identical candidate. The recorded audit passed for 588 adapter examples with 11,490 steps and 25 builtin examples with 482 steps. The audit and comparison self-tests passed six and 40 tests respectively. The 26 control frames are in `/var/tmp/pbt/pi-tui-compare-0eLJ3V`. The full runs below remain separate.

### CR-02 follow-up

Commit `8e9879bb5` adds PN12-configure. Install app@tools with optional Mode in both scopes. Disable the Project copy and clear the Project declaration. Hold Apply, open Installed and select Configure options for that copy. When Apply removes it, the User page must keep Configure selected. Enter opens the User form with Mode unset. Escape returns to the browser. The Project marketplace is gone.

On Node v26.15.1 the paired route matched Browse, Installed and Marketplaces in `/var/tmp/pbt/pi-tui-compare-cEvPi5`. Only Pi can hold Apply and inspect the form. Use `ids=PN12-configure`, `names='^Apply keeps Configure selected on the remaining User installation$'` and one adapter worker. The reports in `/var/tmp/pbt/07-12-configure-1000/selected.ZELepp` show exit 1 for lost focus at step 20 and exit 0 for all 25 clean steps plus four hooks. The candidate changed only that row. After the focus timing fix at `5c1a77d3a`, the paired replay matched all three transitions in `/var/tmp/pbt/pi-tui-compare-HGUUmM`. The repeat runs in `selected.dKkipE` reproduced the same failure and clean outcome. Their candidate matched the ledger byte for byte. The audit self-test passed six checks. The recorded audit passed for 589 adapter examples with 11,515 steps and 25 builtin examples with 482 steps. The 577 visual cases generate 9,224 primary folders and 16 restored siblings. The 14 admission cases run outside the matrix.

## Combined verification

All final checks used Node v26.15.1 and commit `72e6a17d9` with `TMPDIR=/var/tmp/pbt`. Paths below are relative to that directory. Each positive command exited 0. Expected negative runs exited 1 at the named observations.

| Check | Evidence |
| --- | --- |
| `npm run check:merge` and `npm run test:cucumber` | Full phase check passed. 593 direct records, 4,939 adapter and 379 builtin scenarios. See `pbt-07-full-Edpxot/{merge,check}`. The first run caught three obsolete Messages shortcuts in apply-after-promotion.feature. Commit 3d415b047 fixed the inputs. |
| `npm run test:modules` and `npm run test:tui` | Both passed. Dark and light screenshot journeys also passed in a production copy without Git or planning files. Logs in `pbt-07-full-Edpxot/{modules,tui,standalone.log}`. |
| Shared replay and controls | `node scripts/tui-scenarios.mjs` passed 357 tests. Reference probe 3, comparison self-tests 40, audit self-tests 6. The separate `--negative focus`, `control` and `missing-transition` runs rejected cell 7/3, cell 39/33 and 11 of 12 frames. See `pbt-07-full-Edpxot` including each named log. |
| Complete matrix | Sharded the full inventory of `node scripts/tui-compare.mjs --all` by exact `--case` folder names. `pbt-07-matrix-iEzwSt` holds four input lists and logs plus expected.json. All 9,224 primary folders and 16 restored siblings matched, each exactly once, across 577 visual cases. The four matrix.json reports in pi-tui-compare-{OlMJJc,M69Jop,EcxTyl,Ou1ZWP} each passed 2,310 folders. All 108,564 transitions matched their planned counts. The 14 admission cases run separately. |
| Unfiltered `features/plugin/tui` proof | `pbt-07-evidence-iglrG5` contains four message reports run with `--parallel 7 --import scripts/tui-case-proof.mjs`, faults on then off. All 589 adapter and 25 builtin examples failed at their own targeted assertions and passed cleanly. The profiles overlap. These cover 591 distinct cases. `--record-cases` reproduced the committed file byte for byte. Both `--audit-cases` checks passed, with the report directory and without it. |

The first unfiltered proof found stale assertion line numbers in the selected-run ledger. Every other field matched. Commit 72e6a17d9 updated 271 picker and eight operation locations after their definitions moved by 19 and 16 lines respectively. All checks above ran again on that commit. Pi shows the controlling layer on disables. The paired expectation uses the scoped fixture. Pi assertions check real state and effects. The standalone pin remains unchanged.

## Changed examples

Each link gives the exact feature, title, setup, input, flags and assertions. Example numbers follow the table in that feature. The assertion column numbers the outcome from the first Given. Shared means the named example or its common prefix ran on the original pin. Pi means the Gherkin outcome depends on a real host, store or controlled operation. The paired input count refers to the default journey, including entry. For an exact sequence or a limit, use the ID to inspect `events`, `fixture` and `productionOnly` in the case registry. Entry alone never proves the following Pi operation.

```sh
node --input-type=module -e '
import { cases, productionCases } from "./scripts/tui-browser-cases.mjs";
const id = process.argv[1];
const route = cases.find(c => c.id === id);
const example = productionCases.find(c => c.id === id);
if (!route || !example) throw Error(id);
console.log(JSON.stringify({ route, example }, null, 2));
' PN3-project
```

### add-marketplace.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| AD5 | [An empty source is asked for](../../../features/plugin/tui/add-marketplace.feature#L193) | Shared · 19 | 3 · lost result |
| AD6-retry | [Retry of a refused add keeps its source, scope and configuration](../../../features/plugin/tui/add-marketplace.feature#L270) | Shared · 22 | 9 · lost retry |
| AD9 | [Another source under a recorded name is refused with the recorded one](../../../features/plugin/tui/add-marketplace.feature#L464) | Shared · 18 | 12 · lost result |
| AD11 | [A credential in a source stays in its field](../../../features/plugin/tui/add-marketplace.feature#L539) | Pi · 8 | 24 · leaked source |
| AD11-slash | [A malformed address keeps the password inside the source field](../../../features/plugin/tui/add-marketplace.feature#L612) | Pi · 7 | 11 · leaked source |
| AD12-blank | [A source reaches the command as it was typed](../../../features/plugin/tui/add-marketplace.feature#L639) · example 1 | Pi · 7 | 8 · lost row |
| AD12-quote | [A source reaches the command as it was typed](../../../features/plugin/tui/add-marketplace.feature#L639) · example 2 | Pi · 7 | 8 · lost row |
| AD12-home | [A source reaches the command as it was typed](../../../features/plugin/tui/add-marketplace.feature#L639) · example 3 | Pi · 7 | 8 · lost row |
| AD12-message | [Messages identifies an Add source that needs the form](../../../features/plugin/tui/add-marketplace.feature#L695) | Pi · 7 | 10 · option as source |
| AD8-repair | [Retry repairs the missing checkout of a declared marketplace](../../../features/plugin/tui/add-marketplace.feature#L856) | Pi · 6 | 15 · stale acceptance |
| AD8-folder | [Retry adds a different folder with the same relative path](../../../features/plugin/tui/add-marketplace.feature#L881) | Pi · 6 | 15 · stale acceptance |
| AD8-alias | [Retry recognizes a GitHub repository added under its short name](../../../features/plugin/tui/add-marketplace.feature#L902) | Pi · 7 | 13 · stale acceptance |

### autoapply.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| AA1 | [Autoapply shows the winning file after each change](../../../features/plugin/tui/autoapply.feature#L6) | Shared · 11 | 17 · lost row |
| AA2 | [Autoapply keeps the winning file under an override](../../../features/plugin/tui/autoapply.feature#L113) | Shared · 6 | 9 · lost row |
| AA3-ub | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L157) · example 1 | Shared · 13 | 11 · wrong Autoapply layer |
| AA3-ul | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L157) · example 2 | Shared · 12 | 11 · wrong Autoapply layer |
| AA3-pb | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L157) · example 3 | Shared · 12 | 11 · wrong Autoapply layer |
| AA3-pl | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L157) · example 4 | Shared · 13 | 11 · wrong Autoapply layer |
| AA4 | [Autoapply ignores a canceled or misplaced click](../../../features/plugin/tui/autoapply.feature#L202) | Shared · 11 | 12 · lost row |
| AA5 | [Autoapply ignores Project until Pi trusts it](../../../features/plugin/tui/autoapply.feature#L229) | Shared · 8 | 4 · lost row |
| AA6 | [Autoapply reports a shadowed save in Messages](../../../features/plugin/tui/autoapply.feature#L250) | Shared · 8 | 7 · lost row |
| AA7 | [An Autoapply edit waits until the next load](../../../features/plugin/tui/autoapply.feature#L294) | Pi · 9 | 8 · lost result |
| AA8-invalid | [Autoapply preserves the files after a refusal for a malformed sibling](../../../features/plugin/tui/autoapply.feature#L316) | Pi · 3 | 7 · lost result |
| AA8-lock | [Autoapply preserves the files after a refusal for a locked target](../../../features/plugin/tui/autoapply.feature#L334) | Pi · 5 | 14 · lost row |
| AA8-done | [A failed Autoapply message drops Retry when the file already matches](../../../features/plugin/tui/autoapply.feature#L365) | Pi · 5 | 12 · stale retry |
| AA8-generation | [Autoapply preserves the files after a refusal for a changed generation](../../../features/plugin/tui/autoapply.feature#L391) | Pi · 4 | 10 · lost result |
| AA8-roots | [Autoapply preserves the files after a refusal for shared roots](../../../features/plugin/tui/autoapply.feature#L407) | Pi · 3 | 7 · lost result |
| AA9 | [Autoapply keeps a late save out of another page](../../../features/plugin/tui/autoapply.feature#L418) | Pi · 5 | 11 · lost row |
| AA9-base | [Inherit preserves a Base edit made during the save](../../../features/plugin/tui/autoapply.feature#L450) | Pi · 4 | 7 · lost Base edit |
| AA10 | [Autoapply recovers after a failed refresh](../../../features/plugin/tui/autoapply.feature#L471) | Pi · 5 | 11 · lost row |

### bootstrap.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| BS2-browse | [Bootstrap adds the official marketplace and shows its plugins](../../../features/plugin/tui/bootstrap.feature#L53) | Shared · 8 | 6 · lost result |
| BS2-failed | [A failed Bootstrap can be tried again from its message](../../../features/plugin/tui/bootstrap.feature#L89) | Shared · 12 | 6 · wrong reason |
| BS3 | [Bootstrap shows while no scope has the official marketplace](../../../features/plugin/tui/bootstrap.feature#L175) | Shared · 14 | 18 · lost control |
| BS4-retry-project | [Retry of Bootstrap leaves a marketplace added in Project alone](../../../features/plugin/tui/bootstrap.feature#L320) | Pi · 9 | 18 · lost result |
| BS4-project | [Bootstrap leaves a marketplace added in Project alone](../../../features/plugin/tui/bootstrap.feature#L364) | Pi · 8 | 19 · skipped bootstrap command |
| BS4-local | [Bootstrap leaves a marketplace added in User Local alone](../../../features/plugin/tui/bootstrap.feature#L412) | Pi · 8 | 19 · skipped bootstrap command |
| BS4-retry | [Retry of Bootstrap adds nothing when the marketplace has arrived](../../../features/plugin/tui/bootstrap.feature#L461) | Pi · 9 | 13 · lost result |

### bulk.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| B2-installed | [Update plugins takes both scopes and names what it leaves out](../../../features/plugin/tui/bulk.feature#L52) | Shared · 12 | 17 · wrong neighbor |
| B3-market | [Update plugins of a marketplace opens on Configurations](../../../features/plugin/tui/bulk.feature#L126) | Shared · 22 | 15 · wrong neighbor |
| B4-local | [Update plugins can take only the plugins of Local](../../../features/plugin/tui/bulk.feature#L209) | Shared · 17 | 15 · wider update |
| B5-causes | [The result of a bulk update names each plugin by its cause](../../../features/plugin/tui/bulk.feature#L372) | Pi · 13 | 16 · lost group |
| B6-stopped | [A bulk update that stops names what it did not start](../../../features/plugin/tui/bulk.feature#L446) | Pi · 14 | 20 · lost group |
| B10-confirm | [Retry asks before reinstalling the remaining plugins](../../../features/plugin/tui/bulk.feature#L512) | Shared · 7 | 19 · missing reinstall question |
| B8-installed | [Reinstall plugins opens on Keep data and keeps what the user wants to keep](../../../features/plugin/tui/bulk.feature#L591) | Shared · 15 | 19 · lost data |
| B8-market | [Reinstall plugins of a marketplace touches no other marketplace](../../../features/plugin/tui/bulk.feature#L658) | Shared · 18 | 20 · lost data |
| B9-disabled | [Reinstall plugins leaves disabled plugins alone and names them](../../../features/plugin/tui/bulk.feature#L723) | Shared · 21 | 17 · lost group |
| B11-option | [An option without a value is no content that a reinstall left out](../../../features/plugin/tui/bulk.feature#L872) | Pi · 14 | 10 · wrong reason |

### catalog-text.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| C11-forged | [A plugin name cannot forge a row below a failed installation](../../../features/plugin/tui/catalog-text.feature#L496) | Pi · 8 | 8 · unquoted name |

### configure.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| OC9 | [Disabled details open Configure options for the selected scope](../../../features/plugin/tui/configure.feature#L303) | Shared · 3 | 19 · exposed secret |

### fetch-many.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| X6-market | [Fetching the plugins of a marketplace says how many](../../../features/plugin/tui/fetch-many.feature#L7) | Shared · 20 | 12 · wrong count |
| X9-cancel | [Canceling a fetch says what was fetched and what was not](../../../features/plugin/tui/fetch-many.feature#L96) | Pi · 14 | 12 · lost cancel |
| X7-all | [A fetch of every plugin takes a scope](../../../features/plugin/tui/fetch-many.feature#L169) | Shared · 13 | 21 · wrong count |
| X8-none | [A scope with nothing to fetch cannot be chosen](../../../features/plugin/tui/fetch-many.feature#L247) | Shared · 15 | 12 · lost focus |
| X11-closed | [Closing the browser cancels the fetch that runs](../../../features/plugin/tui/fetch-many.feature#L348) | Pi · 8 | 20 · lost result |
| X12-lock | [A held scope fails only its own plugins](../../../features/plugin/tui/fetch-many.feature#L401) | Pi · 14 | 20 · wrong reason |

### fetch.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| X1-fetch | [Fetching a plugin shows what it contains](../../../features/plugin/tui/fetch.feature#L6) | Shared · 13 | 11 · lost result |
| X5-fail | [A failed fetch keeps the version that was there](../../../features/plugin/tui/fetch.feature#L255) | Pi · 16 | 12 · lost action |
| X13-mark | [A marker that the user moved stays there when the fetch ends](../../../features/plugin/tui/fetch.feature#L312) | Pi · 14 | 14 · lost focus |

### install-many.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| U24-nofit | [A plugin that the scope does not have is named and gets no Partial](../../../features/plugin/tui/install-many.feature#L248) | Pi · 11 | 11 · forged action |
| U13-message | [The message of a batch lists the command of each plugin](../../../features/plugin/tui/install-many.feature#L707) | Shared · 11 | 7 · forged action |
| U4-fail | [A plugin that fails does not stop the others](../../../features/plugin/tui/install-many.feature#L731) | Pi · 12 | 16 · wrong selection count |
| U11-known | [Partial covers only the plugins whose content was known](../../../features/plugin/tui/install-many.feature#L875) | Pi · 10 | 14 · missing skill |
| U17-closed | [Closing the browser lets the running plugin finish and starts no other](../../../features/plugin/tui/install-many.feature#L1270) | Shared · 10 | 21 · lost retry |

### install-partial.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| H1-partial | [Partial names what it omits and installs the rest](../../../features/plugin/tui/install-partial.feature#L7) | Shared · 18 | 17 · lost omission |
| H3-model | [An install keeps the agent's model in its provenance](../../../features/plugin/tui/install-partial.feature#L151) | Shared · 10 | 12 · lost model |
| J2-omits | [A download that finds omissions asks for Partial](../../../features/plugin/tui/install-partial.feature#L471) | Shared · 17 | 9 · write on cancel |

### install-results.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| R13-overflow | [A long installation result keeps its last warning reachable](../../../features/plugin/tui/install-results.feature#L142) | Shared · 13 | 34 · lost final warning |
| J9-broken | [An install that finds the plugin unavailable shows the reason](../../../features/plugin/tui/install-results.feature#L413) | Pi · 9 | 11 · wrong reason |
| R8 | [A failed refresh cannot erase the installation result](../../../features/plugin/tui/install-results.feature#L502) | Pi · 3 | 11 · lost result |
| R14-long | [Down during a marketplace refresh preserves the last warning](../../../features/plugin/tui/install-results.feature#L933) | Shared · 20 | 52 · lost final warning |
| U14-omits | [A result names the parts that a dependency loses](../../../features/plugin/tui/install-results.feature#L1242) | Pi · 9 | 13 · lost omission |

### install-scope.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| H5-scope | [A change of the scope keeps the options and the marker](../../../features/plugin/tui/install-scope.feature#L237) | Shared · 16 | 9 · lost focus |

### install.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| J1-remote | [Installing a remote plugin downloads it first](../../../features/plugin/tui/install.feature#L370) | Shared · 10 | 18 · missing skill |
| J5-cancel | [Cancel stops an install while it downloads](../../../features/plugin/tui/install.feature#L500) | Pi · 6 | 10 · lost cancel |

### installed.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| E32-base | [Choosing the configuration that Local overrides changes nothing](../../../features/plugin/tui/installed.feature#L449) | Shared · 19 | 15 · wrong reason |
| E34-needed | [Disabling a plugin that an enabled plugin needs names that plugin](../../../features/plugin/tui/installed.feature#L511) | Pi · 8 | 7 · wrong reason |

### marketplace-autoupdate.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| AU1 | [Autoupdate turns on and off from the page of a marketplace](../../../features/plugin/tui/marketplace-autoupdate.feature#L6) | Shared · 16 | 8 · lost row |
| AU1-quoted | [Enable keeps a marketplace name with spaces together in Messages](../../../features/plugin/tui/marketplace-autoupdate.feature#L67) | Pi · 8 | 6 · stale acceptance |
| AU4-local | [Autoupdate of the Local configurations leaves Base alone](../../../features/plugin/tui/marketplace-autoupdate.feature#L288) | Shared · 23 | 16 · lost result |
| AU6 | [A scope that fails is named beside the one that is done](../../../features/plugin/tui/marketplace-autoupdate.feature#L403) | Pi · 8 | 15 · lost result |
| AU7-enable-base | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · example 1 | Shared · 8 | 27 · changed project |
| AU7-enable-local | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · example 2 | Shared · 9 | 27 · changed project |
| AU7-disable-base | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · example 3 | Shared · 8 | 27 · changed project |
| AU7-disable-local | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · example 4 | Shared · 9 | 27 · changed project |
| AU5-empty | [Local only succeeds without Retry when the last declaration disappears](../../../features/plugin/tui/marketplace-autoupdate.feature#L525) | Pi · 11 | 8 · stale acceptance |
| AU6-partial | [A Local write failure names the marketplace already changed in Base](../../../features/plugin/tui/marketplace-autoupdate.feature#L540) | Pi · 11 | 14 · stale acceptance |
| AU6-replaced | [Retry leaves autoupdate off for a replacement marketplace](../../../features/plugin/tui/marketplace-autoupdate.feature#L614) | Pi · 8 | 15 · stale acceptance |
| AU6-declaration | [Retry leaves a replacement declaration alone when the record did not change](../../../features/plugin/tui/marketplace-autoupdate.feature#L636) | Pi · 8 | 13 · stale acceptance |

### marketplace.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| RT1 | [An undeclared marketplace names the plugin that keeps it](../../../features/plugin/tui/marketplace.feature#L144) | Shared · 7 | 15 · missing retention after notice expires |

### messages.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| G1-empty | [Messages says that there are none yet](../../../features/plugin/tui/messages.feature#L6) | Shared · 4 | 8 · lost row |
| G2-list | [Messages lists results with their scope and command](../../../features/plugin/tui/messages.feature#L26) | Shared · 21 | 15 · wrong total |
| G3-scope | [The scope of Messages narrows the list and not the count](../../../features/plugin/tui/messages.feature#L66) | Shared · 26 | 21 · wrong scope |
| G4-page | [A message opens the plugin it is about](../../../features/plugin/tui/messages.feature#L105) | Shared · 25 | 16 · lost row |
| G5-gone | [Open plugin is gone when the catalog lost the plugin](../../../features/plugin/tui/messages.feature#L161) | Shared · 10 | 15 · lost row |
| G6-dismiss | [Dismissing a message removes that one alone](../../../features/plugin/tui/messages.feature#L206) | Shared · 18 | 13 · lost sibling |
| G7-many | [Messages keeps every result and counts more than a hundred as 100+](../../../features/plugin/tui/messages.feature#L240) | Shared · 108 | 10 · wrong total |
| G8-reopen | [Messages survive closing the browser and end with a reload](../../../features/plugin/tui/messages.feature#L257) | Shared · 6 | 11 · lost result |
| G9-cancel | [Clearing the messages asks first and starts on Cancel](../../../features/plugin/tui/messages.feature#L288) | Shared · 16 | 14 · lost focus |
| G10-clear | [Clear empties the history and leaves the plugins alone](../../../features/plugin/tui/messages.feature#L329) | Shared · 11 | 9 · wrong total |
| G13-market | [A change that a message led to stays on the page of the plugin](../../../features/plugin/tui/messages.feature#L464) | Pi · 19 | 10 · lost focus |
| X30-rows | [A result that needs more than two rows names Messages first](../../../features/plugin/tui/messages.feature#L543) | Shared · 19 | 18 · late pointer |
| X31-message | [The message of several plugins lists each one](../../../features/plugin/tui/messages.feature#L643) | Shared · 28 | 32 · lost plugin line |

### navigation.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| PN5 | [Pending is the fourth tab and Back leaves Autoapply on Settings](../../../features/plugin/tui/navigation.feature#L6) | Shared · 18 | 16 · lost focus |
| PN6 | [Tab and Shift Tab reach every root in order](../../../features/plugin/tui/navigation.feature#L101) | Shared · 14 | 20 · lost row |

### operations.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| W5-closed | [Closing during a marketplace change leaves its result in Messages](../../../features/plugin/tui/operations.feature#L7) | Shared · 6 | 10 · lost result |
| W2-busy | [A second action during an installation only says what still runs](../../../features/plugin/tui/operations.feature#L69) | Pi · 18 | 18 · lost progress |
| W4-closed | [A result after closing waits for the next browser](../../../features/plugin/tui/operations.feature#L153) | Pi · 6 | 15 · lost result |
| W7-unread | [A plugin that cannot be read keeps its row and its state](../../../features/plugin/tui/operations.feature#L302) | Pi · 10 | 11 · lost result |
| W9-reopen | [A browser that opens during an installation says what still runs](../../../features/plugin/tui/operations.feature#L439) | Pi · 5 | 20 · lost result |

### pending.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| PN1 | [Pending ignores Browse marks and remembers its scope](../../../features/plugin/tui/pending.feature#L6) | Shared · 14 | 15 · lost row |
| PN2 | [Pending is empty without an Apply action](../../../features/plugin/tui/pending.feature#L49) | Shared · 6 | 3 · lost row |
| PN3-project | [Apply runs only the displayed scopes and refreshes the plan in sequence](../../../features/plugin/tui/pending.feature#L59) | Shared · 13 | 17 · disabled |
| PN3-fast | [Apply waits until the browser displays the selected scope](../../../features/plugin/tui/pending.feature#L133) | Pi · 3 | 8 · wrong scope |
| PN3-both | [Apply runs only the displayed scopes and refreshes the plan for both scopes](../../../features/plugin/tui/pending.feature#L155) | Shared · 6 | 16 · unchanged enabled |
| PN3-user | [Apply runs only the displayed scopes and refreshes the plan for one scope](../../../features/plugin/tui/pending.feature#L198) | Shared · 6 | 16 · disabled |
| PN4 | [Pending rows never select changes](../../../features/plugin/tui/pending.feature#L242) | Shared · 8 | 12 · write on cancel |
| PN9-page | [Pending scrolls a complete inert plan on one page](../../../features/plugin/tui/pending.feature#L266) | Shared · 9 | 14 · write on cancel |
| PN9-scroll | [Pending scrolls a complete inert plan across pages](../../../features/plugin/tui/pending.feature#L294) | Shared · 19 | 10 · wrong range |
| PN10-held | [Pending explains a blocked plan without Apply for a held move](../../../features/plugin/tui/pending.feature#L386) | Pi · 1 | 9 · lost row |
| PN10-base | [Pending explains a blocked plan without Apply for a missing base file](../../../features/plugin/tui/pending.feature#L409) | Pi · 1 | 9 · lost row |
| PN10-invalid | [Pending explains a blocked plan without Apply for an invalid layer](../../../features/plugin/tui/pending.feature#L430) | Pi · 1 | 9 · lost row |
| PN10-record | [Pending explains a blocked plan without Apply for an unreadable record](../../../features/plugin/tui/pending.feature#L452) | Pi · 1 | 9 · lost row |
| PN10-retained | [Pending explains a blocked plan without Apply for a retained workflow](../../../features/plugin/tui/pending.feature#L473) | Pi · 1 | 5 · lost row |
| PN11-project | [Pending keeps diagnostics beside actionable work in Project](../../../features/plugin/tui/pending.feature#L486) | Pi · 1 | 16 · write on cancel |
| PN11-user | [Pending keeps diagnostics beside actionable work in User](../../../features/plugin/tui/pending.feature#L525) | Pi · 1 | 16 · write on cancel |
| PN12-add | [Pending includes marketplace changes without plugin rows for an addition](../../../features/plugin/tui/pending.feature#L564) | Pi · 3 | 6 · lost row |
| PN12-remove | [Pending includes marketplace changes without plugin rows for a removal](../../../features/plugin/tui/pending.feature#L580) | Pi · 3 | 7 · lost row |
| PN13-layer | [Apply stops when a disable moves from Base to Local](../../../features/plugin/tui/pending.feature#L598) | Shared · 4 | 13 · disabled |
| PN13-extra | [Apply stops for a changed destructive plan after an extra disable](../../../features/plugin/tui/pending.feature#L632) | Shared · 4 | 13 · disabled |
| PN13-swap | [Apply stops for a changed destructive plan after a swapped target](../../../features/plugin/tui/pending.feature#L668) | Shared · 4 | 13 · disabled |
| PN13-scope | [Apply stops for a changed destructive plan in another scope](../../../features/plugin/tui/pending.feature#L704) | Shared · 4 | 16 · disabled |
| PN14 | [Apply preserves a completed scope after a failure](../../../features/plugin/tui/pending.feature#L739) | Shared · 4 | 15 · unchanged enabled |
| PN15-version | [Apply keeps a matching version and converges an eligible move](../../../features/plugin/tui/pending.feature#L776) | Pi · 1 | 13 · wider update |
| PN16 | [Apply changes no activation for a marketplace alone](../../../features/plugin/tui/pending.feature#L810) | Pi · 3 | 11 · false reload |
| PN12-open | [Apply closes an open marketplace when it removes the record](../../../features/plugin/tui/pending.feature#L841) | Pi · 3 | 10 · lost row |
| PN12-configure | [Apply keeps Configure selected on the remaining User installation](../../../features/plugin/tui/pending.feature#L860) | Pi · 3 | 20 · lost focus |
| PN13-holder | [Apply stops for a changed destructive plan with a new marketplace holder](../../../features/plugin/tui/pending.feature#L924) | Pi · 1 | 22 · write on cancel |
| PN13-dependent | [Apply stops for a changed destructive plan with a new dependent](../../../features/plugin/tui/pending.feature#L967) | Pi · 1 | 20 · write on cancel |
| PN15-config | [Apply keeps a matching plugin and installs a required option without opening Configure](../../../features/plugin/tui/pending.feature#L1003) | Pi · 4 | 13 · lost result |
| PN18 | [Closing during Apply keeps one result](../../../features/plugin/tui/pending.feature#L1043) | Shared · 4 | 21 · duplicate result |
| PN19-install | [Pending reload activates the changes once for a new plugin](../../../features/plugin/tui/pending.feature#L1080) | Shared · 5 | 18 · false reload |
| PN19-busy | [Pending reload activates the changes once after a busy session](../../../features/plugin/tui/pending.feature#L1119) | Shared · 5 | 18 · lost notice |
| PN17-failure | [Apply Retry returns to the unfinished scope for review after a failure](../../../features/plugin/tui/pending.feature#L1174) | Shared · 4 | 24 · unchanged enabled |
| PN17-removal | [Apply Retry returns to the unfinished scope for review with newly destructive work](../../../features/plugin/tui/pending.feature#L1220) | Shared · 4 | 21 · disabled |
| PN17-done | [Apply Retry returns to the unfinished scope for review when the work is already done](../../../features/plugin/tui/pending.feature#L1268) | Shared · 4 | 18 · lost focus |

### plugin-info.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| E36-unreadable | [Info says when nobody can tell which plugins need this one](../../../features/plugin/tui/plugin-info.feature#L513) | Pi · 8 | 12 · missing fact |

### pointer.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| PN7-wide | [Pointer reaches each tab and cancels a stale press on the wide strip](../../../features/plugin/tui/pointer.feature#L6) | Shared · 21 | 22 · lost row |
| PN7-compact | [Pointer reaches each tab and cancels a stale press on the compact strip](../../../features/plugin/tui/pointer.feature#L59) | Shared · 19 | 19 · lost focus |

### prune.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| P31-dry | [A dry run names what would go and changes nothing](../../../features/plugin/tui/prune.feature#L92) | Shared · 16 | 19 · write on cancel |
| P32-prune | [A prune removes unused dependencies and names them](../../../features/plugin/tui/prune.feature#L143) | Shared · 16 | 23 · lingering data |
| P32-none | [A prune with nothing to remove says so](../../../features/plugin/tui/prune.feature#L210) | Shared · 17 | 8 · false reload |
| P34-unreadable | [A prune that cannot read a plugin's dependencies removes nothing](../../../features/plugin/tui/prune.feature#L346) | Pi · 13 | 16 · wrong reason |
| P34-changed | [Prune refuses a new orphan after a dry run](../../../features/plugin/tui/prune.feature#L399) | Shared · 9 | 16 · missing prune refusal |
| D09-P | [Prune reports saved data it could not delete](../../../features/plugin/tui/prune.feature#L486) | Shared · 7 | 21 · missing cleanup warning |

### reinstall.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| R32-delete | [Reinstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/reinstall.feature#L89) · example 1 | Pi · 13 | 12 · lingering data |
| R32-keep | [Reinstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/reinstall.feature#L89) · example 2 | Pi · 14 | 12 · lost data |
| R34-offer | [Reinstall asks again when the offered plugin loses another component](../../../features/plugin/tui/reinstall.feature#L212) | Shared · 7 | 25 · lost omission |
| D09-R | [Reinstall reports a saved data cleanup failure](../../../features/plugin/tui/reinstall.feature#L330) | Shared · 8 | 16 · missing cleanup warning |
| D09-B | [A bulk reinstall reports the plugin whose saved data may remain](../../../features/plugin/tui/reinstall.feature#L371) | Shared · 10 | 15 · missing cleanup warning |

### reload-now.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| Z3-settings | [Settings offers Reload now when nothing has changed](../../../features/plugin/tui/reload-now.feature#L59) | Shared · 8 | 10 · lost row |
| V30-journey | [Four operations in one browser need one Reload now](../../../features/plugin/tui/reload-now.feature#L277) | Shared · 31 | 26 · lost result |

### remove-marketplace.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| RM1 | [Removing a marketplace asks with Cancel selected and names what goes](../../../features/plugin/tui/remove-marketplace.feature#L6) | Shared · 18 | 15 · lost row |
| RM10 | [Retry of a failed removal asks again](../../../features/plugin/tui/remove-marketplace.feature#L925) | Shared · 26 | 10 · lost retry |
| RM10-closed | [A removal ends by itself after the browser closes](../../../features/plugin/tui/remove-marketplace.feature#L1010) | Pi · 10 | 26 · lost notice |
| RM10-part | [A removal that stops halfway says what went](../../../features/plugin/tui/remove-marketplace.feature#L1056) | Pi · 9 | 13 · missing failed plugin |
| D09-M | [A removed marketplace reports undeleted saved data](../../../features/plugin/tui/remove-marketplace.feature#L1222) | Shared · 8 | 20 · missing cleanup warning |

### retry.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| AU8 | [Autoupdate Retry keeps a scope that never started](../../../features/plugin/tui/retry.feature#L7) | Shared · 8 | 24 · lost result |
| Y1-fetch | [Retry fetches the plugin that could not be fetched](../../../features/plugin/tui/retry.feature#L41) | Shared · 14 | 10 · lost retry |
| Y6-market | [Retry repeats the fetch of a marketplace](../../../features/plugin/tui/retry.feature#L100) | Shared · 18 | 12 · lost retry |
| J4-fail | [A failed download installs nothing](../../../features/plugin/tui/retry.feature#L165) | Shared · 14 | 12 · lost retry |
| Y2-install | [Retry installs in the scope and configuration of the first attempt](../../../features/plugin/tui/retry.feature#L225) | Shared · 18 | 14 · wrong scope |
| Y3-gone | [A failure that was settled offers no Retry](../../../features/plugin/tui/retry.feature#L300) | Shared · 11 | 21 · stale acceptance |
| Y4-remove | [Retry of a removal asks again](../../../features/plugin/tui/retry.feature#L375) | Shared · 24 | 14 · lost focus |
| Y33-again | [Retry of a removal keeps the choices and names what goes now](../../../features/plugin/tui/retry.feature#L442) | Pi · 20 | 18 · unnamed removal |
| Y5-canceled | [Retry after a cancellation fetches only the rest](../../../features/plugin/tui/retry.feature#L516) | Pi · 15 | 16 · wrong count |
| Y7-secret | [A failed fetch shows no credential of its source](../../../features/plugin/tui/retry.feature#L569) | Pi · 8 | 14 · leaked source |
| Y8-dependency | [Retry changes a dependency that no configuration declares](../../../features/plugin/tui/retry.feature#L634) | Pi · 10 | 11 · lost retry |
| Y9-refused | [Retry repeats a fetch that failed before it named a plugin](../../../features/plugin/tui/retry.feature#L674) | Pi · 15 | 11 · lost result |
| V1-again | [A failed batch can be tried again from its message](../../../features/plugin/tui/retry.feature#L716) | Shared · 19 | 9 · wrong check |
| V2-rest | [Retry installs only the rest, with the choices of the first attempt](../../../features/plugin/tui/retry.feature#L791) | Pi · 12 | 19 · wrong layer |
| V3-other | [Retry leaves out what another Pi installed](../../../features/plugin/tui/retry.feature#L904) | Pi · 12 | 14 · changed sibling |
| V6-more | [Retry asks again when Partial would leave out more](../../../features/plugin/tui/retry.feature#L947) | Pi · 15 | 15 · lost omission |
| V7-hidden | [Retry asks again when only a hidden part of the source changed](../../../features/plugin/tui/retry.feature#L997) | Pi · 10 | 12 · wrong reason |
| V11-hooks | [Retry installs nothing in part when one plugin would lose more](../../../features/plugin/tui/retry.feature#L1216) | Pi · 13 | 14 · false success |
| V13-version | [A new version of one plugin takes the consent to Partial from the others](../../../features/plugin/tui/retry.feature#L1251) | Pi · 15 | 13 · lost names |
| V17-needs | [A new dependency of a plugin that needs Partial takes the consent from every plugin](../../../features/plugin/tui/retry.feature#L1285) | Pi · 15 | 15 · false success |
| V14-open | [Retry asks again while another plugin of the attempt still needs Partial](../../../features/plugin/tui/retry.feature#L1371) | Pi · 11 | 15 · wrong check |
| V15-others | [Retry brings in no plugin that still needs Partial](../../../features/plugin/tui/retry.feature#L1428) | Pi · 13 | 15 · lost names |
| V4-declared | [A plugin that is declared but not installed can be tried again](../../../features/plugin/tui/retry.feature#L1542) | Pi · 11 | 9 · lost retry |
| Y30-update | [Retry of an update repeats its scope, configuration and options](../../../features/plugin/tui/retry.feature#L1585) | Shared · 21 | 14 · lost option |
| Y36-confirm | [Retry asks before reinstalling without Keep data](../../../features/plugin/tui/retry.feature#L1648) | Shared · 13 | 13 · missing reinstall question |
| Y30-reinstall | [Retry of a reinstall keeps the choice about saved data](../../../features/plugin/tui/retry.feature#L1698) | Shared · 20 | 14 · lost data |
| Y34-changed | [Retry of an update asks again when it would leave out more](../../../features/plugin/tui/retry.feature#L1738) | Pi · 15 | 18 · newer version |
| Y36-needs | [Retry of the last plugin shows the offer that needs Partial now](../../../features/plugin/tui/retry.feature#L1808) | Pi · 13 | 14 · older offer |
| Y31-rest | [Retry after several plugins runs only what is left](../../../features/plugin/tui/retry.feature#L1884) | Pi · 13 | 31 · lost option |
| Y31-closed | [Retry of several plugins goes on after the browser closes](../../../features/plugin/tui/retry.feature#L2020) | Pi · 6 | 26 · lost progress |
| Y35-prune | [Retry of a prune repeats it in the same scope](../../../features/plugin/tui/retry.feature#L2084) | Shared · 18 | 17 · lost retry |
| AW2 | [Retry asks again when Local would undo the install](../../../features/plugin/tui/retry.feature#L2147) | Shared · 11 | 14 · missing Apply warning |

### search.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| N3 | [An empty search field passes the tab keys to the tabs](../../../features/plugin/tui/search.feature#L432) | Shared · 21 | 9 · lost focus |

### terminal.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| PN8-pending | [The active tab survives a shrink and restore on Pending](../../../features/plugin/tui/terminal.feature#L6) | Shared · 9 | 8 · lost row |
| PN8-autoapply | [The active tab survives a shrink and restore on Autoapply](../../../features/plugin/tui/terminal.feature#L30) | Shared · 11 | 8 · lost row |

### uninstall.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| N36-reload | [A plugin that needs a removed one still loads](../../../features/plugin/tui/uninstall.feature#L1286) | Pi · 11 | 12 · wrong reason |
| D09-U | [Uninstall names every removed plugin whose saved data may remain](../../../features/plugin/tui/uninstall.feature#L1375) | Shared · 10 | 17 · missing cleanup warning |

### update-marketplace.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| MU1 | [Updating a marketplace from its page](../../../features/plugin/tui/update-marketplace.feature#L6) | Shared · 16 | 9 · lost row |
| MU6-auto-omissions | [A successful automatic update warns about every omitted component](../../../features/plugin/tui/update-marketplace.feature#L127) | Shared · 5 | 14 · lost result |
| MU5-moved | [A marketplace update names what happened to its plugins](../../../features/plugin/tui/update-marketplace.feature#L182) | Pi · 8 | 13 · lost plugin line |
| MU5-notices | [A marketplace update keeps staging and MCP warnings in Messages](../../../features/plugin/tui/update-marketplace.feature#L220) | Pi · 8 | 14 · lost staging warning |
| MU5-held | [A marketplace update names the plugins that stayed behind](../../../features/plugin/tui/update-marketplace.feature#L290) | Pi · 8 | 17 · lost retry |
| MU3-user | [Updating the marketplaces of one scope leaves the other alone](../../../features/plugin/tui/update-marketplace.feature#L390) | Shared · 10 | 16 · lost result |
| MU4 | [One marketplace that cannot be reached does not stop the others](../../../features/plugin/tui/update-marketplace.feature#L440) | Pi · 8 | 14 · lost result |
| MU4-kept | [A kept download says that the marketplace was not updated](../../../features/plugin/tui/update-marketplace.feature#L471) | Pi · 8 | 11 · lost retry |
| MU4-closed | [Retry of several marketplaces goes on after the browser closes](../../../features/plugin/tui/update-marketplace.feature#L494) | Pi · 8 | 31 · wrong reason |
| MU7 | [A marketplace that another terminal removes during an update is named](../../../features/plugin/tui/update-marketplace.feature#L548) | Pi · 8 | 19 · wrong reason |
| MU5-replaced | [Retry leaves a replacement marketplace alone](../../../features/plugin/tui/update-marketplace.feature#L591) | Pi · 9 | 15 · stale acceptance |
| MU5-refused | [A refused update of all marketplaces names the reset and the untouched record](../../../features/plugin/tui/update-marketplace.feature#L610) | Pi · 8 | 9 · stale acceptance |

### update.feature

| ID | Scenario and expected behavior | Replay and paired inputs | Assertion and fault |
| --- | --- | --- | --- |
| X33-half | [An update that stopped halfway says how to repair it](../../../features/plugin/tui/update.feature#L1233) | Pi · 18 | 12 · lost retry |
