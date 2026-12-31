---
phase: 08-import-reset-and-command-help
plan: "15"
subsystem: documentation
tags: [browser, readme, spanish, help, recovery]
requires:
  - phase: 08-11
    provides: Help routes, flag inventory and editor checks
  - phase: 08-12
    provides: Settings and navigation checks
  - phase: 08-13
    provides: Configure, marketplace and batch evidence
provides:
  - English and Spanish browser instructions and command defaults
  - Scoped Import, Reset and recovery walkthroughs
  - Historical closure of the Settings and Help exceptions
affects: [PBV-03, PBN-09, PBS-05, PBS-06]
actuals:
  tokens: 717207
  tasks: 3
  commits: 2
  plan_head_before: c23e9adabf31f52b9a7643ef031197fb1c8188de
  plan_head_after: e60609a0ffc05650180582bfd668003402f54740
tech-stack:
  added: []
  patterns: [localized guides, isolated Pi homes, pinned replay]
key-files:
  created: []
  modified:
    - README.md
    - README.es.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
    - .planning/phases/05-installed-plugin-management/05-CASES.md
    - .planning/phases/06-marketplace-management/06-CASES.md
    - .planning/phases/07-pending-and-autoapply/07-CASES.md
key-decisions:
  - Use the scoped Reset command with --keep-data for the startup recovery example.
  - Retain historical counts and approved differences alongside links to current cases.
requirements-completed: [PBV-03, PBS-05, PBS-06, PBN-09]
coverage:
  - id: D1
    description: The two guides cover the working browser, scopes, layers, Configure and activation.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/install-configuration.feature and features/plugin/tui/configure.feature
        status: pass
      - kind: other
        ref: /var/tmp/pbt/agent-p8-15/guide-parity.log
        status: pass
    human_judgment: true
    rationale: Automated comparisons cover literal commands, links and paths. The language review checks how the prose explains those actions.
  - id: D2
    description: Import preserves scope and the two guides explain how to retry a failed scope.
    requirement: PBS-05
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/import.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Both guides distinguish the browser review from immediate typed Reset and explain recovery.
    requirement: PBS-06
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/reset.feature and features/plugin/state-generation-refusal.feature
        status: pass
    human_judgment: false
  - id: D4
    description: Both guides explain Help, contextual keys and how to return. Earlier inventories close all corresponding exceptions.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/help.feature and features/plugin/tui/search.feature#L568
        status: pass
      - kind: other
        ref: Links from 01-CASES.md through 07-CASES.md to 08-CASES.md
        status: pass
    human_judgment: false
duration: 26min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 15: Browser guides and historical comparison records Summary

Both guides take readers from a local marketplace to an active plugin and explain what happens when an import or rebuild stops partway through.

## Accomplishments

- `b3d921449` covers tasks 1 and 2 together as requested. Both guides describe scoped installs and updates, explicit and automatic Configure, the Help shortcut, Import and Reset. The Phase 6 and Phase 7 records point to the current comparison.
- `e60609a0f` closes the earlier Settings and Help exceptions for task 3 in the Phase 1 through Phase 5 inventories. N18 now records Help from a list, and Z3-settings records the three Down presses from Autoapply to Reload now. Historical counts, dates and approved differences remain intact. No scenario, tuple, registry ID, pin or decision changed.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=3`. The worktree started at `c23e9adab` and finished the task commits at `e60609a0f`. Only the two READMEs and seven Markdown inventories changed. No source or test pair changed. The parent owns the combined source, browser and release checks.

Each final command below exited 0. The focused Pi reports came from `npm run test:cucumber:profile -- --profile adapter`, with builtin runs for the MCP cases. Each language used fresh isolated homes. The logs include the complete name filters and feature paths.

| Check | Result per language unless noted |
| --- | --- |
| `node scripts/tui-scenarios.mjs` with the walkthrough titles at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` | 134 shared examples once in `pin.log`. The additional option, marketplace and shortcut selections passed 6, 4 and 3 examples in `options-shared.log`, `scope-pin.log` and `task3-pin.log`. |
| Task 1 prescribed filter, including the repeat | 4 scenarios, 124 steps. Both runs passed. |
| Task 2 prescribed filter | 11 scenarios, 351 steps. Both runs passed. |
| Task 3 prescribed filter and the extra Settings reload | 2 scenarios, 33 steps once in `task3.log`. Z3-settings passed another 31 steps in `task3-reload.log`. |
| Additional typed and browser option tests | 10 scenarios, 170 steps in each language. |
| Bootstrap, marketplace scopes and Local declaration tests | 15 scenarios, 223 steps in each language. |
| Broad browser walks, typed Reset, refusal and Configure | 174 adapter scenarios and 3,951 steps, then 6 builtin scenarios and 140 steps. English seeds 360196 and 937971. Spanish seeds 963190 and 748232. The JSON comparison matched every title and example line across languages. Every recorded step passed. |
| Guide comparison and hooks | 43 headings in each guide, 66 identical blocks, 145 inline commands, paths and flags, 57 corresponding links and 4 image sources. Both guides contain all 29 Help commands and their flags. The translated anchors resolve to matching headings. Both task hooks passed, including TruffleHog. |

## First differences and controls

The original Usage sections omitted the browser path. The old instructions applied User Base as a blanket default, omitted Help and the browser Import route, and placed the data loss warning after a command that ran immediately. Both now give the warning first and use the scoped `--keep-data` example for recovery. Removing that flag in memory from the Spanish example made the comparison fail at the exact Reset block in `guide-loss-fault.log`. The unchanged on-disk files passed again. The comparison permits translated headings and inline prose such as the Spanish explanation of `commit`.

The first extra filter against the pin selected only Pi-specific option and status tests. It returned `empty reference selection` in `options-pin.log`. The six shared form cases passed on the pin before the Pi-only checks. Production-only registration, files and protected editing use Pi assertions. The [Help evidence](08-11-SUMMARY.md) maps the typed command routes and the [Configure evidence](08-13-SUMMARY.md) records the earlier regression checks.

## English and Spanish walkthroughs

Each language used a separate set of Pi homes and projects. Each example began with its own inputs. I matched the instructions to the public command and keystroke sequences in the feature files. The production terminal exercised the extension with local fixtures, including a loopback server for remote sources. The command examples in the READMEs keep their published plugin names. The tests used the equivalent local plugins below. No live registry account or credentials were used.

| Guide | Headings reviewed | Evidence under `/var/tmp/pbt/agent-p8-15/` |
| --- | --- | --- |
| [English](../../../README.md) | Usage, Scopes and layers, Plugin options, Command reference, plugin browse, Import, Reset | `task1-en.log`, `task2-en.log`, `en-adapter.json`, `en-builtin.json`, `options-en.json`, `scope-en.json` |
| [Spanish](../../../README.es.md) | Uso, Ámbitos y capas, Opciones de los complementos, Referencia de comandos, plugin browse, Import, Restablecer | `task1-es.log`, `task2-es.log`, `es-adapter.json`, `es-builtin.json`, `options-es.json`, `scope-es.json` |

Both languages use the same commands, English control names and examples. Each row below applies to both runs. The source references identify the exact scenario and example inputs under [features/plugin](../../../features/plugin). A single scenario has tuple `[]`. An outline includes every example row unless noted. The JSON reports preserve each scenario title, row number, input and step outcome. Use the [case inventory](08-CASES.md) for the full mapping to shared and Pi-only assertions.

### Installation and configuration

| Guide section and input | Expected and observed in Pi | Scenario and tuple |
| --- | --- | --- |
| Usage / Uso. Enter `/claude:plugin` and `/claude:plugin browse`. Cycle Tab and Shift+Tab. | Both opened Browse and showed the same offers. The six tabs wrapped in both directions. | `tui/browse.feature:6,51`, `tui/navigation.feature:119` |
| plugin browse. On an empty catalog press Enter twice for Bootstrap. In a fresh browser press Right twice, Enter, type `../home/marketplaces/tools`, then Down three times and Enter. | The official fixture appeared in User. The folder added tools in User Base. Ctrl+N, the same path and Down Down Right Down Enter wrote the Local declaration. | `tui/bootstrap.feature:53`, `tui/add-marketplace.feature:6,423` |
| plugin browse. Type `"code review"`, Enter. Use Ctrl+F, Space, Down twice, Space, Esc. Open a remote plugin with Enter, Down, Enter. | Search agreed with the typed command. Filters changed the visible statuses. Fetch warmed the cache before Info. Marketplace Fetch counted its plugins. | `tui/search.feature:6`, `tui/filters.feature:234`, `tui/fetch.feature:6`, `tui/fetch-many.feature:7` |
| Scopes and layers / Ámbitos y capas. Add `extras` with `--scope project` and install `lint@extras` at 80×24. For `app@tools`, Enter twice then confirm with Enter for Base, Home Down Right End Enter for User Local, or Home Right End Enter for Project Local. | Project installed lint 2.0.0. The declaration, installed version and reload matched the typed install in every layer. | `tui/install.feature:7`, `tui/install-configuration.feature:6` with User and Project × Base and Local |
| plugin browse. Mark two offers with Space Down Space, then `i` and Enter. In the partial example press Up Space End Enter after the refusal. | The batch ran in order. Partial omitted the unsupported hook and MCP server. The skill loaded after Ctrl+R. | `tui/install-many.feature:58`, `tui/install-partial.feature:7` |
| Plugin options / Opciones de los complementos. Open Install on `app@tools`. Type `fast?` into Mode and advance with Enter. Try typed install, optional only, a default and a saved requirement. | Missing required input opened Configure and saved Mode. Optional, valid default and saved cases finished directly. A dependency and marked installs opened no form. | `tui/configure.feature:6,55,106,147,198,230,271`, `install-options.feature:25,53,91,182` |
| plugin configure. Run `/claude:plugin configure` and press Down Down Enter. Open `/claude:plugin configure demo@fixtures` directly and Configure options on a disabled plugin. | The picker opened the disabled User copy under fixtures and returned to it on Esc. The forms explained invalid values, masked the synthetic secret and retained unchanged fields. A question mark remained text. | `configure.feature:29,142,211,1115,1235`, `tui/configure.feature:303,535` |
| plugin configure. Run the bare command in print, JSON and RPC. Save `mode=slow count=3` on `demo@fixtures`. | Print stayed silent. The structured modes returned lists and explicit assignments saved without a form. Installed and disabled rows showed `{invalid options, requires config}` in order. Unreadable records showed only `{unreadable}`. | `configure.feature:415`, `option-status.feature:6,92`, `options.feature:422`, `install-options.feature:787` |
| Plugin enablement / Activación de complementos. Choose Enable plugin, then Esc. On Installed press Space twice. | Explicit Enable offered unset options. Space toggled only the selected installation and skipped Configure. | `tui/configure.feature:390,454`, `enable.feature:718`, `tui/installed.feature:270` |
| plugin update, reinstall, uninstall and prune. Choose Update now. On Reinstall use End or Enter End, then Enter. On Uninstall use End or Space End, then Enter Right Enter. Use Ctrl+A on Installed for Dry run and Prune. | The update installed the new version. Each Keep data setting matched the file outcome. Uninstall pruned lib. Dry run left dependencies intact before actual removal. | `tui/update.feature:465`, `tui/reinstall.feature:89` and `tui/uninstall.feature:240` with delete and keep, `tui/prune.feature:92,143` |
| Marketplace / Mercado. Open the marketplace with Right Right Enter. Use Update marketplace and toggle Autoupdate. Open Remove marketplace and cancel before confirming. Use Ctrl+A to update a scope or all. | The page showed the effective layer. Updating one scope preserved its sibling. Updating both refreshed both. Cancel preserved the marketplace. Confirmation removed the displayed targets. | `tui/marketplace.feature:7`, `tui/update-marketplace.feature:6,344,390`, `tui/marketplace-autoupdate.feature:6`, `tui/remove-marketplace.feature:6` |
| Autoapply / Aplicación automática. Use Left Enter Space Down Right Enter Space Space. Open Pending with Right three times and cycle scopes with Ctrl+S. | Inherit removed the Project Local override and restored User Base On. Apply disabled Project Local first and User Base next. Messages identified the action and scope. Ctrl+R activated the installed skill. | `tui/autoapply.feature:6`, `tui/pending.feature:59`, `tui/messages.feature:26`, `tui/reload-now.feature:8` |

### Import, Reset and Help

| Guide section and input | Expected and observed in Pi | Scenario and tuple |
| --- | --- | --- |
| Import. Use Left Down Enter and Esc. Reopen and press Enter on All, or move Down, Down Down, or End Up before Enter. | Esc preserved both scopes. All kept Project app 1.0.0 and User app 2.0.0 separate. The individual choices changed only Project, User and Project respectively. | `tui/import.feature:24,107,208` |
| Import. Hold the User lock, choose All, release it and use Left Enter to read Messages. Select Retry. | The result separated discoveries, additions, skips and failures. Retry read User again and left Project bytes unchanged. Ctrl+R activated the skill and the local MCP server in the activation example. | `tui/import.feature:349,508,648` |
| Reset / Restablecer. Left Down Down Enter opens Reset. Choose All or a single scope. Use End Space Up Up for Project with Keep data, End Enter Up for User with Keep data. Confirm with Right Enter. | Cancel was selected first. Enter on Cancel left both scopes intact. Without Keep data the chosen notes disappeared. Saved options, shared data and unrelated owners survived. | `tui/reset.feature:12,89,147,169` with Project and User × delete and keep |
| Reset / Restablecer. Change record generations after Browse opens. Review All, Project and User. | All chose both current scopes, either incompatible scope alone, or both incompatible scopes. A single choice kept its sibling unchanged. | `tui/reset.feature:233,261` with all four rows in each outline |
| Reset / Restablecer. Remove Base, damage Local or make a record unreadable. Change an installation, declaration, record or data after review. | Pi restored missing Base on confirmation. Invalid Local excluded Project. An unreadable User record could exclude both. Changed targets refused the old approval. | `tui/reset.feature:288,322,461,484` including both MCP files |
| Reset / Restablecer. Hold one lock, confirm, release it and choose Retry in Messages. Cancel, then use Enter Right Enter. | Retry reviewed only the unfinished scope with Cancel selected. The completed files stayed unchanged. A failed rebuild after removal suggested `/claude:plugin apply --scope project`. Reload activated the skill and server. | `tui/reset.feature:353,390,443,566,584` with both locks × keep and delete |
| Reset / Restablecer. Try either browser spelling with an incompatible scope. Type `/claude:plugin reset --scope project --keep-data` or its User equivalent. Run `/reload`, reopen and press Right. | Typed Reset ran without a preview. The notes survived, the healthy scope stayed unchanged, and only reload registered demo-skill. Unknown or corrupt records required moving the file aside first. | `state-generation-refusal.feature:13,74,118` with both browser spellings, plus `reset.feature:254,279,349` |
| Command reference / Referencia de comandos. Use Left End Enter from Browse or Space then `?`. Use Down Enter and Esc twice. Try `a? i1` and `?` on a list. | Help opened from Settings and from the selected row. Enter displayed flags without writing. Back restored the command, then the checked offer. Search treated the question mark as text. | `tui/help.feature:12,35,56,105,129,167,193,216` with moves 0–28, all eight actions and all three empty tabs. `tui/search.feature:568` |

## Deviations from Plan

The two synchronized guide tasks share one commit, as the plan requires. The test walks used executable Pi scenarios against disposable local equivalents of the guide examples. They did not install packages from the public marketplace. The linked checkout had no CodeGraph index. I used the router, flag catalog, Help and scenario sources directly. The root executor owns shared state and roadmap changes.

## Review follow-up

The parent checkout's `08-REVIEW.md` recorded WR-03 on this base. The named `marketplace update` path resolves a single copy with Project first. Omitting the name visits both scopes unless scoped explicitly. Both guides reflect the two paths. The additional Help sentence on this base still needs that qualification. The reported Reset concurrency, credential handling, Import retry and scoped diagnostics issues belong to the production follow-up. The passing scenarios above cover these walkthroughs. The production follow-up must recheck the separate fault probes.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All nine changed files and the summary exist. Both task commits are ancestors of the recorded head. The GSD classifier accepted four entries. It leaves the quality of the translated instructions for human judgment. The feature references matched 166 adapter examples per language. All seven earlier inventories link to the current index.
