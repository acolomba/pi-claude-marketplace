---
phase: 07-pending-and-autoapply
plan: "08"
subsystem: testing
tags: [tui, cucumber, messages, configure, retry, reload]
status: complete
requires:
  - phase: 07-04
    provides: Autoapply and Reload now on Settings
  - phase: 07-05
    provides: Verification of Autoapply across command transports
provides:
  - Marketplace history checks that reach Messages through Browse and Settings
  - Scoped retry and Configure privacy checks on the same routes
  - Busy, search and reload checks independent of Pending
affects: [07-10, 07-12]
actuals:
  tokens: 267509
  tasks: 3
  commits: 3
  plan_head_before: 5b593a45b7107385f12aaf82a6079d22bdca1210
  plan_head_after: 5e12425e509cc8dac30a345e59b9c3368c9c5067
tech-stack:
  added: []
  patterns: [physical keys, real Pi terminals, isolated fault injection]
key-files:
  created: []
  modified:
    - features/plugin/tui/add-marketplace.feature
    - features/plugin/tui/marketplace.feature
    - features/plugin/tui/marketplace-autoupdate.feature
    - features/plugin/tui/update-marketplace.feature
    - features/plugin/tui/remove-marketplace.feature
    - features/plugin/tui/messages.feature
    - features/plugin/tui/retry.feature
    - features/plugin/tui/configure.feature
    - features/plugin/tui/installed.feature
    - features/plugin/tui/update.feature
    - features/plugin/tui/reload-now.feature
    - features/plugin/tui/operations.feature
    - features/plugin/tui/search.feature
    - scripts/tui-scenarios.mjs
key-decisions:
  - Keep the same physical routes through Browse and Settings before and after Pending ships.
requirements-completed: []
coverage:
  - id: D1
    description: Marketplace changes retain their results and show why a plugin retains a marketplace.
    requirement: PBN-03
    verification:
      - kind: e2e
        ref: features/plugin/tui/marketplace.feature and marketplace action features
        status: pass
    human_judgment: false
  - id: D2
    description: Retry preserves scope and consent, and Configure keeps values out of both history views.
    requirement: PBN-03
    verification:
      - kind: e2e
        ref: features/plugin/tui/messages.feature, retry.feature and configure.feature
        status: pass
    human_judgment: false
  - id: D3
    description: The busy browser reaches Settings and a single reload activates the expected plugins.
    requirement: PBN-03
    verification:
      - kind: e2e
        ref: features/plugin/tui/operations.feature, search.feature and reload-now.feature
        status: pass
    human_judgment: false
duration: 26min
completed: 2026-12-29
---

# Phase 7 Plan 08: History routes across tabs

**Ninety-six existing examples reach their intended pages without depending on the position of Pending.** PBN-03 remains open for the combined six-tab navigation and comparison checks.

## Accomplishments

- `8ab860d5b` covers 41 marketplace examples. The checks retain exact safe commands, Base and Local effects, unchanged scopes, and the identity of the dependent after clearing history.
- `b3de2793b` covers 49 examples for history, Installed, Retry, Configure and update recovery. OC9 now compares the complete result list as well as the detail page. Neither includes ordinary or sensitive values.
- `5e12425e5` covers six examples for closing during work, moving to Settings, search and reload. One reload activates the expected resources, leaves the retained data intact and clears Messages.

## Verification

Evidence is in `/var/tmp/pbt/0708.gx0Dsk` with Node v26.15.1, `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=3`. The checks used isolated homes and the title selections from the files below. The patches record the exact inputs before commit. The pinned renderer was spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`.

Run `node scripts/tui-scenarios.mjs '<title expression>'` on each group's titles before `npm run test:cucumber:profile -- --profile <profile> <files>`. The focused commands used the plan's title expressions. Each nonempty positive run and each commit hook exited 0. No production or paired source file changed.

| Commit | Pin | Focused adapter | All adapter | Builtin | Evidence |
| --- | --- | --- | --- | --- | --- |
| `8ab860d5b` | 46 | 5 twice and 5 after commit | 94 | 2 | goodpin0, verify0, tracer0, confirmed0, adapter0, builtin0 |
| `b3de2793b` | 57 | 6 | 108 | 2 | goodpin1, verify1, adapter1, builtin1 |
| `5e12425e5` | 23 | 6 | 34 | No applicable case | pin2-fixed, verify2-fixed, adapter2-fixed |

After the first run of task 2, OC9 gained a check of the Messages list at step 24 and an Enter at step 25. The pin prefix passed again. All 11 Configure cases and all six focused cases passed on the final input (`pin-list.log`, `list.log`, `verify1-list.log`, `task2-list.patch`). Neither builtin case uses Configure.

### Negative controls

With `TUI_CASE_FAULTS=1`, the same profile command included `--import scripts/tui-case-proof.mjs --format message:<report> --format summary` on the selected scenario lines. Each negative run exited 1. The message reports matched the expected fault marker and original assertion step, with passing setup and cleanup. The full matrix remains with the combined verification.

| Report | IDs |
| --- | --- |
| red0-adapter | AD6-retry, RT1, all four AU7 examples, MU5-notices, D09-M |
| red0-builtin | MU5-notices |
| red1-adapter | OC9, E32-base, G3-scope, Y31-rest, X33-half |
| red2-final-adapter | W5-closed, W2-busy, W4-closed, W7-unread, V30-journey, N3 |

## Handoff for 07-10

Every path below is under `features/plugin/tui/`. Each row gives the existing ID and example, intended result, one-based changed step and its input, pin coverage, and the independent assertion to keep. R and L mean Right and Left. Ent means Enter. The original fault indices still apply. OC9 adds the two steps described above. W2-busy now uses three Left presses at steps 27 through 29, passing Installed and Browse to reach Autoapply. Its original fault precedes the added step. Preserve the production assertions when 07-10 adds direct traversal of Pending.

Shared means the pin ran its supported steps. Prefix means replay ended at the existing Pi-only boundary in `firstOnlyInPi`. Pi means the example is in `onlyInPi`. Real files and declarations, credential handling, external process races, retention and rollback, Configure, and activation across a reload need Pi. The pin simulates operations, lacks the options form and starts with a fresh history. These results cover the five-tab production base and the archived pin with its existing replay rules. The combined wave must verify the shipped six-tab strip.

### add-marketplace.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| AD5 | An empty source is asked for | 13 `Esc R` to `Esc L L L L` | Shared | 3 lost result |
| AD6-retry | Retry of a refused add keeps its source, scope and configuration | 8 `Esc R Ent` to `Esc L L L L Ent` | Shared | 9 lost retry |
| AD9 | Another source under a recorded name is refused with the recorded one | 16 `Esc R Ent` to `Esc L L L L Ent` | Shared | 12 lost result |
| AD11 | A credential in a source stays in its field | 10 `Esc R Ent` to `Esc L L L L Ent`, 20 `Esc Esc Esc L L L` to `Esc Esc Esc R R` | Pi | 24 leaked source |
| AD11-slash | A malformed address keeps the password inside the source field | 7 `Esc R` to `Esc L L L L` | Pi | 11 leaked source |
| AD12-blank | A source reaches the command as it was typed (\u0020\u0020../home/marketplaces/my tools\u0020, ../home/marketplaces/my tools, "../home/marketplaces/my tools") | 7 `Ent R Ent` to `Ent L L L L Ent` | Pi | 8 lost row |
| AD12-quote | A source reaches the command as it was typed (../home/marketplaces/it's \u0022tools\u0022, ../home/marketplaces/it's "tools", "../home/marketplaces/it's "'"'"tools"'"') | 7 `Ent R Ent` to `Ent L L L L Ent` | Pi | 8 lost row |
| AD12-home | A source reaches the command as it was typed (~/marketplaces/tools, ~/marketplaces/tools, ~/marketplaces/tools) | 7 `Ent R Ent` to `Ent L L L L Ent` | Pi | 8 lost row |
| AD12-message | Messages identifies an Add source that needs the form | 9 `Esc R` to `Esc L L L L` | Pi | 10 option as source |
| AD8-repair | Retry repairs the missing checkout of a declared marketplace | 11 `Esc R Ent` to `Esc L L L L Ent` | Pi | 15 stale acceptance |
| AD8-folder | Retry adds a different folder with the same relative path | 11 `Esc R Ent` to `Esc L L L L Ent` | Pi | 15 stale acceptance |
| AD8-alias | Retry recognizes a GitHub repository added under its short name | 8 `Esc R Ent` to `Esc L L L L Ent` | Pi | 13 stale acceptance |

### marketplace-autoupdate.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| AU1 | Autoupdate turns on and off from the page of a marketplace | 11 `Esc R Ent` to `Esc L L L L Ent` | Shared | 8 lost row |
| AU1-quoted | Enable keeps a marketplace name with spaces together in Messages | 7 `Esc R Ent` to `Esc L L L L Ent` | Pi | 6 stale acceptance |
| AU4-local | Autoupdate of the Local configurations leaves Base alone | 17 `Esc R Ent` to `Esc L L L L Ent` | Shared | 16 lost result |
| AU6 | A scope that fails is named beside the one that is done | 11 `Esc Esc R Ent` to `Esc Esc L L L L Ent` | Pi | 15 lost result |
| AU7-enable-base | Autoupdate Retry skips a successful scope that changed again (noautoupdate, Down, Enable, Enabled, true, true, scope, autoupdate, user) | 21 `Esc Esc R Ent` to `Esc Esc L L L L Ent` | Prefix | 27 changed project |
| AU7-enable-local | Autoupdate Retry skips a successful scope that changed again (noautoupdate, Enter Down, Enable, Enabled, false, true, scope (Local), autoupdate, user --local) | 21 `Esc Esc R Ent` to `Esc Esc L L L L Ent` | Prefix | 27 changed project |
| AU7-disable-base | Autoupdate Retry skips a successful scope that changed again (autoupdate, Down, Disable, Disabled, false, false, scope, noautoupdate, user) | 21 `Esc Esc R Ent` to `Esc Esc L L L L Ent` | Prefix | 27 changed project |
| AU7-disable-local | Autoupdate Retry skips a successful scope that changed again (autoupdate, Enter Down, Disable, Disabled, true, false, scope (Local), noautoupdate, user --local) | 21 `Esc Esc R Ent` to `Esc Esc L L L L Ent` | Prefix | 27 changed project |
| AU5-empty | Local only succeeds without Retry when the last declaration disappears | 9 `Esc R Ent` to `Esc L L L L Ent` | Pi | 8 stale acceptance |
| AU6-partial | A Local write failure names the marketplace already changed in Base | 13 `Esc Esc R Ent` to `Esc Esc L L L L Ent` | Pi | 14 stale acceptance |
| AU6-replaced | Retry leaves autoupdate off for a replacement marketplace | 9 `Esc R Ent` to `Esc L L L L Ent` | Pi | 15 stale acceptance |
| AU6-declaration | Retry leaves a replacement declaration alone when the record did not change | 8 `Esc R Ent` to `Esc L L L L Ent` | Pi | 13 stale acceptance |

### marketplace.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| RT1 | An undeclared marketplace names the plugin that keeps it | 16 `Esc R Ctrl+L R Ent` to `Esc L L L L Ctrl+L R Ent`, 18 `L Down Ent` to `R R R R Down Ent` | Prefix | 15 missing retention after notice expires |

### remove-marketplace.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| RM10 | Retry of a failed removal asks again | 9 `Esc R Ent` to `Esc L L L L Ent` | Prefix | 10 lost retry |
| RM10-closed | A removal ends by itself after the browser closes | 25 `R R R` to `L L` | Pi | 26 lost notice |
| RM10-part | A removal that stops halfway says what went | 19 `Esc R Ent` to `Esc L L L L Ent` | Pi | 13 missing failed plugin |
| D09-M | A removed marketplace reports undeleted saved data | 19 `R Ent` to `L L L L Ent` | Prefix | 20 missing cleanup warning |

### update-marketplace.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| MU1 | Updating a marketplace from its page | 12 `Esc R Ent` to `Esc L L L L Ent` | Shared | 9 lost row |
| MU6-auto-omissions | A successful automatic update warns about every omitted component | 16 `Esc R Ent` to `Esc L L L L Ent` | Prefix | 14 lost result |
| MU5-moved | A marketplace update names what happened to its plugins | 12 `Esc R Ent` to `Esc L L L L Ent` | Pi | 13 lost plugin line |
| MU5-notices (both) | A marketplace update keeps staging and MCP warnings in Messages | 13 `Esc R Ent` to `Esc L L L L Ent` | Pi | 14 lost staging warning |
| MU5-held | A marketplace update names the plugins that stayed behind | 16 `Esc R Ent` to `Esc L L L L Ent` | Pi | 17 lost retry |
| MU3-user | Updating the marketplaces of one scope leaves the other alone | 17 `Esc R Ent` to `Esc L L L L Ent` | Prefix | 16 lost result |
| MU4 | One marketplace that cannot be reached does not stop the others | 15 `Esc R Ent` to `Esc L L L L Ent` | Pi | 14 lost result |
| MU4-kept | A kept download says that the marketplace was not updated | 10 `Esc R Ent` to `Esc L L L L Ent` | Pi | 11 lost retry |
| MU4-closed | Retry of several marketplaces goes on after the browser closes | 21 `Esc R Ent` to `Esc L L L L Ent` | Pi | 31 wrong reason |
| MU7 | A marketplace that another terminal removes during an update is named | 24 `R Ent` to `L L L L Ent` | Pi | 19 wrong reason |
| MU5-replaced | Retry leaves a replacement marketplace alone | 9 `Esc R Ent` to `Esc L L L L Ent` | Pi | 15 stale acceptance |
| MU5-refused | A refused update of all marketplaces names the reset and the untouched record | 8 `Esc R Ent` to `Esc L L L L Ent` | Pi | 9 stale acceptance |

### configure.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| OC9 | Disabled details open Configure options for the selected scope | 23 `Esc R R Ent` to `Esc L L L`, 27 `Esc L L` to `Esc R R R` | Prefix | 19 exposed secret |

### installed.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| E32-base | Choosing the configuration that Local overrides changes nothing | 21 `Esc R R Down Ent` to `Esc L L L Down Ent` | Shared | 15 wrong reason |
| E34-needed | Disabling a plugin that an enabled plugin needs names that plugin | 10 `R R Down Ent` to `L L L Down Ent` | Pi | 7 wrong reason |

### messages.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| G1-empty | Messages says that there are none yet | 5 `R R R` to `L L` | Shared | 8 lost row |
| G2-list | Messages lists results with their scope and command | 16 `R R` to `L L L` | Shared | 15 wrong total |
| G3-scope | The scope of Messages narrows the list and not the count | 12 `R R Ctrl+S` to `L L L Ctrl+S`, 15 `L L Ent` to `R R R Ent`, 18 `Esc R R` to `Esc L L L` | Shared | 21 wrong scope |
| G4-page | A message opens the plugin it is about | 15 `R R Down Ent` to `L L L Down Ent` | Shared | 16 lost row |
| G5-gone | Open plugin is gone when the catalog lost the plugin | 6 `Esc R R R Ent` to `Esc L L Ent`, 9 `Esc L L Ent` to `Esc R R R Ent`, 12 `R R Ent` to `L L L Ent` | Prefix | 15 lost row |
| G6-dismiss | Dismissing a message removes that one alone | 9 `R R` to `L L L` | Shared | 13 lost sibling |
| G7-many | Messages keeps every result and counts more than a hundred as 100+ | 11 `R R End` to `L L L End` | Shared | 10 wrong total |
| G8-reopen | Messages survive closing the browser and end with a reload | 12 `R R R` to `L L`, 17 `R R R` to `L L` | Prefix | 11 lost result |
| G9-cancel | Clearing the messages asks first and starts on Cancel | 7 `R Space Down Space R R` to `R Space Down Space L L L` | Shared | 14 lost focus |
| G10-clear | Clear empties the history and leaves the plugins alone | 6 `Esc R R R Ctrl+L` to `Esc L L Ctrl+L`, 11 `L L` to `R R R` | Shared | 9 wrong total |
| G13-market | A change that a message led to stays on the page of the plugin | 7 `R R Ent Down Down Ent Esc R Ent Ent Ent Ent` to `R R Ent Down Down Ent Esc L L L L Ent Ent Ent Ent` | Pi | 10 lost focus |
| X30-rows | A result that needs more than two rows names Messages first | 22 `Esc R R Ent` to `Esc L L L Ent` | Shared | 18 late pointer |
| X31-message | The message of several plugins lists each one | 29 `Esc R R` to `Esc L L L` | Shared | 32 lost plugin line |

### retry.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| AU8 | Autoupdate Retry keeps a scope that never started | 11 `Esc Esc R Ent` to `Esc Esc L L L L Ent`, 23 `R R R Ent` to `L L Ent` | Prefix | 24 lost result |
| Y1-fetch | Retry fetches the plugin that could not be fetched | 9 `Esc R R R Ent` to `Esc L L Ent` | Shared | 10 lost retry |
| Y6-market | Retry repeats the fetch of a marketplace | 11 `Esc R Ent` to `Esc L L L L Ent` | Shared | 12 lost retry |
| J4-fail | A failed download installs nothing | 11 `Esc R R R Ent` to `Esc L L Ent` | Shared | 12 lost retry |
| Y2-install | Retry installs in the scope and configuration of the first attempt | 10 `Esc R R R Ent` to `Esc L L Ent` | Shared | 14 wrong scope |
| Y3-gone | A failure that was settled offers no Retry | 12 `R R Down Ent` to `L L L Down Ent`, 15 `Esc L L Space R R Ent` to `Esc R R R Space L L L Ent` | Prefix | 21 stale acceptance |
| Y4-remove | Retry of a removal asks again | 9 `Esc R R Ent Down Ent` to `Esc L L L Ent Down Ent` | Shared | 14 lost focus |
| Y33-again | Retry of a removal keeps the choices and names what goes now | 15 `Esc R R` to `Esc L L L` | Pi | 18 unnamed removal |
| Y5-canceled | Retry after a cancellation fetches only the rest | 15 `Esc R Ent Down Ent` to `Esc L L L L Ent Down Ent` | Pi | 16 wrong count |
| Y7-secret | A failed fetch shows no credential of its source | 12 `Esc Esc R R R Ent` to `Esc Esc L L Ent` | Pi | 14 leaked source |
| Y8-dependency | Retry changes a dependency that no configuration declares | 10 `Ent End Up Ent End Ent R Ent Esc R R Down Ent` to `Ent End Up Ent End Ent R Ent Esc L L L Down Ent` | Pi | 11 lost retry |
| Y9-refused | Retry repeats a fetch that failed before it named a plugin | 10 `Esc R Ent` to `Esc L L L L Ent` | Pi | 11 lost result |
| V1-again | A failed batch can be tried again from its message | 10 `R R R Ent` to `L L Ent`, 18 `Esc L L L` to `Esc R R` | Shared | 9 wrong check |
| V2-rest | Retry installs only the rest, with the choices of the first attempt | 12 `R R R Ent` to `L L Ent` | Pi | 19 wrong layer |
| V3-other | Retry leaves out what another Pi installed | 8 `Esc R R R Ent` to `Esc L L Ent` | Pi | 14 changed sibling |
| V6-more | Retry asks again when Partial would leave out more | 9 `Esc R R R Ent` to `Esc L L Ent` | Pi | 15 lost omission |
| V7-hidden | Retry asks again when only a hidden part of the source changed | 11 `Esc R R R Ent Down Ent` to `Esc L L Ent Down Ent` | Pi | 12 wrong reason |
| V11-hooks | Retry installs nothing in part when one plugin would lose more | 10 `Esc R R R Ent` to `Esc L L Ent` | Pi | 14 false success |
| V13-version | A new version of one plugin takes the consent to Partial from the others | 9 `Esc R R R Ent` to `Esc L L Ent` | Pi | 13 lost names |
| V17-needs | A new dependency of a plugin that needs Partial takes the consent from every plugin | 11 `Esc R R R Ent` to `Esc L L Ent` | Pi | 15 false success |
| V14-open | Retry asks again while another plugin of the attempt still needs Partial | 14 `Esc R R R Ent Ent` to `Esc L L Ent Ent` | Pi | 15 wrong check |
| V15-others | Retry brings in no plugin that still needs Partial | 14 `Esc R R R Ent Ent` to `Esc L L Ent Ent`, 19 `Esc L L L i Down Space End Ent` to `Esc R R i Down Space End Ent` | Pi | 15 lost names |
| V4-declared | A plugin that is declared but not installed can be tried again | 8 `Ent Ent Ent Esc R R R Ent` to `Ent Ent Ent Esc L L Ent` | Pi | 9 lost retry |
| Y30-update | Retry of an update repeats its scope, configuration and options | 10 `Esc R R Ent` to `Esc L L L Ent` | Shared | 14 lost option |
| Y36-confirm | Retry asks before reinstalling without Keep data | 8 `Esc R R Ent` to `Esc L L L Ent` | Prefix | 13 missing reinstall question |
| Y30-reinstall | Retry of a reinstall keeps the choice about saved data | 9 `Esc R R Ent` to `Esc L L L Ent` | Shared | 14 lost data |
| Y34-changed | Retry of an update asks again when it would leave out more | 10 `Esc R R Ent` to `Esc L L L Ent` | Pi | 18 newer version |
| Y36-needs | Retry of the last plugin shows the offer that needs Partial now | 8 `Esc Esc R R Ent` to `Esc Esc L L L Ent` | Pi | 14 older offer |
| Y31-rest | Retry after several plugins runs only what is left | 23 `Esc R R Ent` to `Esc L L L Ent` | Pi | 31 lost option |
| Y31-closed | Retry of several plugins goes on after the browser closes | 23 `Esc R R Ent` to `Esc L L L Ent`, 33 `R R R` to `L L` | Pi | 26 lost progress |
| Y35-prune | Retry of a prune repeats it in the same scope | 16 `Esc Esc R R Ent` to `Esc Esc L L L Ent` | Shared | 17 lost retry |
| AW2 | Retry asks again when Local would undo the install | 9 `Esc R R R Ent` to `Esc L L Ent` | Prefix | 14 missing Apply warning |

### update.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| X33-half | An update that stopped halfway says how to repair it | 11 `Esc R R Ent` to `Esc L L L Ent` | Pi | 12 lost retry |

### operations.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| W5-closed | Closing during a marketplace change leaves its result in Messages | 20 `R R R` to `L L` | Prefix | 10 lost result |
| W2-busy | A second action during an installation only says what still runs | 27 `R` to `L`, 28 `R` to `L L` | Pi | 18 lost progress |
| W4-closed | A result after closing waits for the next browser | 13 `R R R` to `L L` | Pi | 15 lost result |
| W7-unread | A plugin that cannot be read keeps its row and its state | 13 `R R Ent` to `L L L Ent` | Pi | 11 lost result |

### reload-now.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| V30-journey | Four operations in one browser need one Reload now | 25 `Esc R R` to `Esc L L L`, 37 `R R` to `L L L` | Prefix | 26 lost result |

### search.feature

| Case | Scenario and expected effect | Changed input by step | Pin | Fault and assertion step |
| --- | --- | --- | --- | --- |
| N3 | An empty search field passes the tab keys to the tabs | 38 `Shift+Tab` to `Tab Tab Tab Tab` | Shared | 9 lost focus |

## Deviations from Plan

- [Rule 3 - Blocker] The first replay stopped at the stale MU3-user boundary, `Escape Right Enter` (`pin0.log`). The corresponding literal in `scripts/tui-scenarios.mjs` now matches `Escape Left Left Left Left Enter`. The same production-only check follows that boundary. No exception was added.
- [Rule 1 - Bug] The added W2-busy observation initially expected focus on lib at step 28. The captured Pi screen showed app. The corrected expectation retains the focus check. The failed screen and input are in `verify2.log`, `adapter2.log` and `task3.patch`. The passing input is in `task3-fixed.patch`. No unresolved divergence remains in these runs.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The 14 changed files and this summary exist. The three task commits are ancestors of HEAD. The coverage classifier accepted all three deliverables. The 96 case IDs, assertion positions, observations and faults match the original production evidence.
