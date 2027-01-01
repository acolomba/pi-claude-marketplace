---
phase: 07-pending-and-autoapply
plan: "07"
subsystem: testing
tags: [cucumber, browser, messages]
requires:
  - phase: 07-04
    provides: Settings navigation and scoped Messages
  - phase: 07-05
    provides: Pinned comparison of Settings with Autoapply
provides:
  - Install and batch history routes through Settings
  - Fetch, Bootstrap, catalog and dependency history routes through Settings
  - Maintenance and removal history routes through Settings
affects: [07-10]
actuals:
  tokens: 231495
  tasks: 3
  commits: 3
  plan_head_before: 5b593a45b7107385f12aaf82a6079d22bdca1210
  plan_head_after: 24fc9437e767803514d4470461832742f2abd8f4
tech-stack:
  added: []
  patterns: [Gherkin, terminal replay]
key-files:
  created: []
  modified:
    - features/plugin/tui/install.feature
    - features/plugin/tui/install-scope.feature
    - features/plugin/tui/install-partial.feature
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/install-results.feature
    - features/plugin/tui/fetch.feature
    - features/plugin/tui/fetch-many.feature
    - features/plugin/tui/catalog-text.feature
    - features/plugin/tui/bootstrap.feature
    - features/plugin/tui/plugin-info.feature
    - features/plugin/tui/bulk.feature
    - features/plugin/tui/prune.feature
    - features/plugin/tui/reinstall.feature
    - features/plugin/tui/uninstall.feature
key-decisions:
  - Traverse Settings for message lookups and reverse that path to return to Browse.
requirements-completed: [PBN-03]
coverage:
  - id: D1
    description: Reach install messages and return to install forms.
    requirement: PBN-03
    verification:
      - kind: automated_ui
        ref: npm run test:cucumber:profile -- --profile adapter --name "Installing a remote plugin downloads|A change of the scope keeps|Partial names what it omits|The message of a batch|A failed refresh cannot erase" features/plugin/tui/install.feature features/plugin/tui/install-scope.feature features/plugin/tui/install-partial.feature features/plugin/tui/install-many.feature features/plugin/tui/install-results.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Read scoped fetch and Bootstrap results.
    requirement: PBN-03
    verification:
      - kind: automated_ui
        ref: npm run test:cucumber:profile -- --profile adapter --name "^Fetching a plugin shows|^Fetching the plugins of a marketplace|^A plugin name cannot forge|^Bootstrap adds the official|^Info says when nobody" features/plugin/tui/fetch.feature features/plugin/tui/fetch-many.feature features/plugin/tui/catalog-text.feature features/plugin/tui/bootstrap.feature features/plugin/tui/plugin-info.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Check maintenance, pruning and saved data outcomes.
    requirement: PBN-03
    verification:
      - kind: automated_ui
        ref: npm run test:cucumber:profile -- --profile adapter --name "^Update plugins takes both|^A dry run names|^Reinstall reports a saved|^Uninstall names every" features/plugin/tui/bulk.feature features/plugin/tui/prune.feature features/plugin/tui/reinstall.feature features/plugin/tui/uninstall.feature
        status: pass
    human_judgment: false
duration: 18min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 7: Browser message routes summary

Install, fetch and maintenance scenarios reach Messages through Settings. Adding Pending between Marketplaces and Messages leaves that path unchanged.

## Accomplishments

- Preserved single, batch and delayed install outcomes, including the return to a Partial form.
- Preserved local fetch requests, canceled work, Bootstrap retries, inert catalog text and unreadable dependency diagnostics.
- Preserved dry runs, destructive confirmation, scoped cleanup warnings and activation checks.

## Task commits

- `63e51709d` test(tui): reach install history through Settings
- `bdaac332c` test(tui): keep fetch and bootstrap messages reachable
- `24fc9437e` test(tui): preserve maintenance and removal history routes

## Inputs for 07-10

All paths are under `features/plugin/tui/`. Each link names the original title and each number before a key sequence is its feature line. Only the indicated key steps changed. Titles, example values, all assertions and prior case IDs from `scripts/tui-browser-cases.mjs` are unchanged. The only changed outline has two rows, R32-delete and R32-keep. The keys in the table apply to both profiles where selected.

Both means the shared scenario ran on spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` before Pi. Prefix means the same runner stops at the existing production-only boundary. Pi means the runner classifies the entire scenario as production-only. All real storage, network stand-ins and activation checks run in Pi. The tab strip in this base still has five tabs. The six-tab replay belongs to the combined wave.

| Prior ID | Scenario | Changed input | Runner | Target and evidence |
| --- | --- | --- | --- | --- |
| J1-remote | [Installing a remote plugin downloads it first](../../../features/plugin/tui/install.feature#L370) | 432 `Escape Left Left Enter` | Both | Project install of ghp after download. |
| J5-cancel | [Cancel stops an install while it downloads](../../../features/plugin/tui/install.feature#L500) | 531 `Escape Left Left Enter` | Pi | Canceled Project download. Pi holds the response and checks cleanup. |
| H5-scope | [A change of the scope keeps the options and the marker](../../../features/plugin/tui/install-scope.feature#L237) | 300 `Escape Left Left Enter` | Both | Project install with --partial and the omitted hooks. |
| H1-partial | [Partial names what it omits and installs the rest](../../../features/plugin/tui/install-partial.feature#L7) | 93 `Escape Left Left Enter` | Both | Omitted hooks and MCP server in Project, with remaining files installed. |
| H3-model | [An install keeps the agent's model in its provenance](../../../features/plugin/tui/install-partial.feature#L151) | 195 `Escape Left Left Enter` | Both | Project install, agent model provenance and missing pi-subagents warning. |
| J2-omits | [A download that finds omissions asks for Partial](../../../features/plugin/tui/install-partial.feature#L471) | 524 `Escape Left Left Enter` | Both | Project download needs fresh consent for omitted MCP content. |
| U24-nofit | [A plugin that the scope does not have is named and gets no Partial](../../../features/plugin/tui/install-many.feature#L248) | 270 `Left Left Enter` | Pi | Kit installed in User and app absent from its manifest. Pi resolves scope-specific offers. |
| U13-message | [The message of a batch lists the command of each plugin](../../../features/plugin/tui/install-many.feature#L707) | 716 `Left Left Enter` | Both | Both User install commands in order, app then kit. |
| U4-fail | [A plugin that fails does not stop the others](../../../features/plugin/tui/install-many.feature#L731) | 781 `Left Left Enter` | Pi | Kit installed, gone failed, part needs Partial, bad unavailable. Pi uses real source failures. |
| U11-known | [Partial covers only the plugins whose content was known](../../../features/plugin/tui/install-many.feature#L875) | 908 `Left Left Enter`, 922 `Escape Right Right i` | Pi | Only part installed. Reopen the single ghp offer for consent after Pi reads its MCP file. |
| U17-closed | [Closing the browser lets the running plugin finish and starts no other](../../../features/plugin/tui/install-many.feature#L1270) | 1307 `Left Left Enter` | Prefix | Only two installed when closed, two not started. Pi completes the running job after close. |
| R13-overflow | [A long installation result keeps its last warning reachable](../../../features/plugin/tui/install-results.feature#L142) | 207 `Escape Escape Left Left Enter End` | Both | Last agent warning after resize. |
| J9-broken | [An install that finds the plugin unavailable shows the reason](../../../features/plugin/tui/install-results.feature#L413) | 470 `Escape Left Left Enter` | Pi | Malformed MCP prevents installation. Pi reads the changed source. |
| R8 | [A failed refresh cannot erase the installation result](../../../features/plugin/tui/install-results.feature#L502) | 542 `Left Left Enter` | Pi | Project success survives a failed refresh. Pi corrupts and repairs the config. |
| R14-long | [Down during a marketplace refresh preserves the last warning](../../../features/plugin/tui/install-results.feature#L933) | 1150 `Left Left Left Left Enter End` | Both | Final agent warning after eleven skips and a delayed marketplace refresh. |
| U14-omits | [A result names the parts that a dependency loses](../../../features/plugin/tui/install-results.feature#L1242) | 1267 `Escape Left Left Enter`, 1279 `Escape Right Right Enter Enter Up Space End Enter` | Pi | Dependency lib loses hooks. Return and install app with Partial. Pi resolves the dependency. |
| X1-fetch | [Fetching a plugin shows what it contains](../../../features/plugin/tui/fetch.feature#L6) | 64 `Left Left Enter` | Both | Fetched ghp in Project and opened its scoped command. |
| X5-fail | [A failed fetch keeps the version that was there](../../../features/plugin/tui/fetch.feature#L255) | 295 `Escape Escape Left Left Enter` | Pi | Previous version survives a 404. Pi uses the failing git stand-in. |
| X13-mark | [A marker that the user moved stays there when the fetch ends](../../../features/plugin/tui/fetch.feature#L312) | 341 `Escape Left Left Enter Down` | Pi | Retry cancellation keeps the older failure selected. Pi holds a live request. |
| X6-market | [Fetching the plugins of a marketplace says how many](../../../features/plugin/tui/fetch-many.feature#L7) | 71 `Escape Escape Left Left Left Left Enter` | Both | Two fetched from gits in Project, with the marketplace command. |
| X9-cancel | [Canceling a fetch says what was fetched and what was not](../../../features/plugin/tui/fetch-many.feature#L96) | 153 `Escape Escape Left Left Left Left Enter` | Pi | One fetched, one canceled and one unstarted. Pi interrupts a held request. |
| X7-all | [A fetch of every plugin takes a scope](../../../features/plugin/tui/fetch-many.feature#L169) | 237 `Left Left Enter` | Both | Three fetched across Project and User. |
| X8-none | [A scope with nothing to fetch cannot be chosen](../../../features/plugin/tui/fetch-many.feature#L247) | 292 `Escape Left Left Left Enter` | Both | One fetched from Project, with empty User unavailable. |
| X11-closed | [Closing the browser cancels the fetch that runs](../../../features/plugin/tui/fetch-many.feature#L348) | 385 `Left Left Enter` | Pi | Reopened history retains all three outcomes. Pi closes on a live request. |
| X12-lock | [A held scope fails only its own plugins](../../../features/plugin/tui/fetch-many.feature#L401) | 443 `Left Left Enter` | Pi | One of two fetched. Pi holds a scope lock and reports the failure. |
| C11-forged | [A plugin name cannot forge a row below a failed installation](../../../features/plugin/tui/catalog-text.feature#L496) | 518 `Escape Left Left` | Pi | One inert Project failure row. Pi renders a hostile plugin name under lock. |
| BS2-browse | [Bootstrap adds the official marketplace and shows its plugins](../../../features/plugin/tui/bootstrap.feature#L53) | 71 `Left Left Enter` | Both | Official marketplace added to User with the Bootstrap command. |
| BS2-failed | [A failed Bootstrap can be tried again from its message](../../../features/plugin/tui/bootstrap.feature#L89) | 105 `Escape Left Left Enter` | Both | User lock failure permits Retry and Dismiss. |
| BS3 | [Bootstrap shows while no scope has the official marketplace](../../../features/plugin/tui/bootstrap.feature#L175) | 193 `Left Left Left Left`, 195 `Right Right` | Both | No Bootstrap control on Messages. Return to Browse, search and open Bootstrap. |
| BS4-retry-project | [Retry of Bootstrap leaves a marketplace added in Project alone](../../../features/plugin/tui/bootstrap.feature#L320) | 327 `Enter Enter Escape Left Left Enter`, 350 `Escape Right Right` | Pi | Retry preserves the Project entry and returns to its Browse offer. Pi changes the file concurrently. |
| BS4-project | [Bootstrap leaves a marketplace added in Project alone](../../../features/plugin/tui/bootstrap.feature#L364) | 393 `Left Left` | Pi | Bootstrap skipped the existing Project entry. Pi checks the concurrent add. |
| BS4-local | [Bootstrap leaves a marketplace added in User Local alone](../../../features/plugin/tui/bootstrap.feature#L412) | 441 `Left Left` | Pi | Bootstrap skipped the existing User Local entry. Pi checks that layer on disk. |
| BS4-retry | [Retry of Bootstrap adds nothing when the marketplace has arrived](../../../features/plugin/tui/bootstrap.feature#L461) | 468 `Enter Enter Escape Left Left Enter` | Pi | Retry adds nothing when Pi finds a concurrent installation of the marketplace. |
| E36-unreadable | [Info says when nobody can tell which plugins need this one](../../../features/plugin/tui/plugin-info.feature#L513) | 559 `Escape Left Left Left Enter` | Pi | Disable refused with the unreadable dependency named. Pi reads a broken manifest. |
| B2-installed | [Update plugins takes both scopes and names what it leaves out](../../../features/plugin/tui/bulk.feature#L52) | 111 `Escape Left Left Left Enter` | Both | Two updates across scopes, lib needs Partial, off disabled. |
| B3-market | [Update plugins of a marketplace opens on Configurations](../../../features/plugin/tui/bulk.feature#L126) | 193 `Escape Escape Left Left Left Left Enter` | Both | Two tools updates, with lib losses disclosed. |
| B4-local | [Update plugins can take only the plugins of Local](../../../features/plugin/tui/bulk.feature#L209) | 254 `Escape Left Left Left Enter` | Both | Only both and loc updated with Local selected. |
| B5-causes | [The result of a bulk update names each plugin by its cause](../../../features/plugin/tui/bulk.feature#L372) | 415 `Escape Left Left Left Enter` | Pi | One update, remaining outcomes grouped by reason. Pi reads mixed source and dependency failures. |
| B6-stopped | [A bulk update that stops names what it did not start](../../../features/plugin/tui/bulk.feature#L446) | 490 `Escape Left Left Left Enter` | Pi | One update and three unstarted after Pi receives a git error. |
| B10-confirm | [Retry asks before reinstalling the remaining plugins](../../../features/plugin/tui/bulk.feature#L512) | 556 `Escape Left Left Left Enter Enter` | Prefix | Only kit and lib await renewed consent. Pi verifies retained data on retry. |
| B8-installed | [Reinstall plugins opens on Keep data and keeps what the user wants to keep](../../../features/plugin/tui/bulk.feature#L591) | 643 `Escape Left Left Left Enter` | Both | Two reinstalls with saved data kept across scopes. |
| B8-market | [Reinstall plugins of a marketplace touches no other marketplace](../../../features/plugin/tui/bulk.feature#L658) | 707 `Escape Left Left Left Left Enter` | Both | Only the two Project tools plugins reinstalled. |
| B9-disabled | [Reinstall plugins leaves disabled plugins alone and names them](../../../features/plugin/tui/bulk.feature#L723) | 778 `Escape Left Left Left Down Enter` | Both | Select the older result with lib omissions and off disabled. |
| B11-option | [An option without a value is no content that a reinstall left out](../../../features/plugin/tui/bulk.feature#L872) | 901 `Escape Left Left Left Enter` | Pi | Successful opt upgrade. Pi reads the unset option without reporting content loss. |
| P31-dry | [A dry run names what would go and changes nothing](../../../features/plugin/tui/prune.feature#L92) | 129 `Escape Left Left Left Enter` | Both | Both User orphans listed and files unchanged. |
| P32-prune | [A prune removes unused dependencies and names them](../../../features/plugin/tui/prune.feature#L143) | 195 `Left Left Left Enter` | Both | Both User orphans removed. |
| P32-none | [A prune with nothing to remove says so](../../../features/plugin/tui/prune.feature#L210) | 238 `Escape Left Left Left` | Both | Dry run above real prune, neither requires reload. |
| P34-unreadable | [A prune that cannot read a plugin's dependencies removes nothing](../../../features/plugin/tui/prune.feature#L346) | 384 `Escape Escape Left Left Left Enter` | Pi | Unreadable app dependencies block removal. Pi reads damaged files. |
| P34-changed | [Prune refuses a new orphan after a dry run](../../../features/plugin/tui/prune.feature#L399) | 472 `Escape Left Left Left End Enter` | Prefix | Original dry run names only old after Pi creates another orphan. |
| D09-P | [Prune reports saved data it could not delete](../../../features/plugin/tui/prune.feature#L486) | 522 `Left Left Enter` | Prefix | Both removed, data warning for lib. Pi injects cleanup failure. |
| R32-delete | [Reinstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/reinstall.feature#L89) | 131 `Escape Left Left Left` | Pi | End deletes notes, plain Project command. Pi verifies saved and staged files. |
| R32-keep | [Reinstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/reinstall.feature#L89) | 131 `Escape Left Left Left` | Pi | Enter End keeps notes and adds --keep-data. Pi verifies saved and staged files. |
| R34-offer | [Reinstall asks again when the offered plugin loses another component](../../../features/plugin/tui/reinstall.feature#L212) | 260 `Escape Left Left Left Enter` | Prefix | Retry after a lock renews consent when Pi publishes more losses. |
| D09-R | [Reinstall reports a saved data cleanup failure](../../../features/plugin/tui/reinstall.feature#L330) | 359 `Escape Left Left Left Enter` | Prefix | Project app upgrade with saved data warning. Pi faults cleanup. |
| D09-B | [A bulk reinstall reports the plugin whose saved data may remain](../../../features/plugin/tui/reinstall.feature#L371) | 396 `Escape Left Left Left Left Enter` | Prefix | Two reinstalls with cleanup warning only for app. Pi faults cleanup. |
| N36-reload | [A plugin that needs a removed one still loads](../../../features/plugin/tui/uninstall.feature#L1286) | 1321 `Left Left Left Enter` | Pi | Enable refused with dependency recovery. Pi checks activation on reload. |
| D09-U | [Uninstall names every removed plugin whose saved data may remain](../../../features/plugin/tui/uninstall.feature#L1375) | 1394 `Left Left Left Enter` | Prefix | Both app and lib named for possible remaining Project data. Pi faults cleanup. |

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=3`. Logs and the exact tested diffs are in `/var/tmp/pbt/07-07-a48Sps`. Each numbered group used `node scripts/tui-scenarios.mjs` with the anchored titles saved in its `N-titles` file. Then Pi ran the named adapter command in coverage and each group of full feature files via `npm run test:cucumber:profile -- --profile <profile> <paths>`. No source pair changed.

| Group and log prefix | Pin | Named adapter | Adapter | Builtin |
| --- | --- | --- | --- | --- |
| 1 Install | 41 | 5 | 73 | 14 |
| 2 Fetch, Bootstrap, catalog and Info | 43 | 5 | 59 | 4 |
| 3 Maintenance and removal | 41 | 4 | 61 | 1 |

Each passing run and each commit hook exited 0. `1-tracer` repeats the five named checks after the first commit. The complete install file runs used `--parallel 3`. The remaining groups used the default worker count. No production divergence remained. Comparing the files to the plan base confirmed that only Left and Right changed in 60 steps across 14 files, covering 57 case IDs.

### Wrong-result checks

- `1-wrong` removed one Left in U13-message. The first row assertion after navigation failed on Autoapply instead of the ordered User commands.
- `2-wrong` selected the newer Bootstrap success in BS2-failed with Home. The message actions assertion failed on Open marketplace in place of Dismiss alone.
- `3-wrong` tried Home while already on the first row of B9-disabled and timed out waiting for a redraw. The corrected control in `3-wrong-row` omitted Down. The row assertion then failed on the User result, scope and command where Project was expected.

Each intentional failure exited 1. The tested inputs were restored and compared with the stored diffs before commit.

## Deviations from Plan

None. The orchestrator owns shared state, combined checks and six-tab replay.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All three commits are ancestors of this summary. The coverage classifier accepted all three deliverables without errors. The route comparison found no change outside the 60 arrow sequences.
