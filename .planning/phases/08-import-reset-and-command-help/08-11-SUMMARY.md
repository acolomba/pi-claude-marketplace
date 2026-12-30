---
phase: 08-import-reset-and-command-help
plan: "11"
subsystem: ui
tags: [help, browser, completion, configure, cucumber]
requires:
  - phase: 08-10
    provides: Contextual Help and command reference
provides:
  - Correct scope rules for grouped commands and completions
  - Keyboard and pointer checks across Help and Command help
  - Private option entry and search regression checks
affects: [08-12, 08-13, 08-14, 08-15]
tech-stack:
  added: []
  patterns: [shared flag eligibility, paired terminal scenarios]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/command-help.ts
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - test/architecture/flag-catalog-drift.test.ts
    - test/edge/browser/command-help.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/completions/provider.test.ts
    - test/edge/flag-catalog.test.ts
    - features/plugin/command-completion.feature
    - features/plugin/tui/help.feature
    - features/plugin/tui/configure.feature
    - scripts/tui-scenarios.mjs
key-decisions:
  - Use the scope eligibility of flag completion for scope values too.
  - Use a protected boolean for masked validation because the manifest forbids choices on sensitive strings.
requirements-completed: [PBN-09, PBV-03]
coverage:
  - id: D1
    description: Help and completion agree with the active catalog and scope rules.
    requirement: PBV-03
    human_judgment: false
    verification:
      - kind: unit
        ref: test/architecture/flag-catalog-drift.test.ts
        status: pass
      - kind: automated_ui
        ref: features/plugin/tui/help.feature#Help distinguishes flags from browser choices
        status: pass
      - kind: automated_ui
        ref: features/plugin/command-completion.feature#Tab offers no scope value for commands without a scope
        status: pass
  - id: D2
    description: Back restores the command and its origin after resizing.
    requirement: PBN-09
    human_judgment: false
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/help.feature#Help keeps the same command after rewrap
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
  - id: D3
    description: A question mark stays in the active field and protected input stays out of output and history.
    requirement: PBN-09
    human_judgment: false
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/configure.feature#Configure keeps a question mark private
        status: pass
      - kind: automated_ui
        ref: features/plugin/tui/help.feature#Help leaves a typed or pasted question mark in its field
        status: pass
completed: 2026-12-30
status: complete
actuals:
  tokens: 278953
  tasks: 3
  commits: 3
  plan_head_before: ef04241463321a16ef9e661ebe30295a94d90d16
  plan_head_after: 82e9652472c69e0ad065d6a0f42c4977b2000def
duration: 26min
---

# Phase 8 Plan 11: Help and field input Summary

Help distinguishes how Update, Reinstall and Fetch select scopes. Tab offers no scope values on a command that rejects scope.

## Accomplishments

- `b2a1a94f7` fixes the grouped scope descriptions and reuses the command catalog when completing scope values. The architecture test compares the complete flag set of each canonical command and alias with the reference.
- `e926fb362` checks focus on both returns, mouse cancellation, keyboard scrolling, rewrap and the 60×20 minimum. The owner tests cover waiting for Pending, unavailable offers, Autoapply, message actions and destructive questions without dispatch.
- `82e965247` checks typed and pasted question marks through search, marketplace filters, Source and Configure. A real Pi session saves the changed secret only in the mode 600 store and preserves a previous sensitive boolean. The test inspects raw output, every recorded frame, the saved files and the session. Detail install saves an ordinary value with a question mark. Explicit Enable cancels such an edit.

## Evidence

Node v26.15.1 ran with `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=3` and isolated homes. All logs below are in `/var/tmp/pbt/p8-11/`. The archived renderer at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` stayed unchanged. These cases use the adapter profile. The builtin profile selects no examples in the changed files.

- `node scripts/tui-scenarios.mjs` matched all 30 command examples in `pin1.log`. The pin checks Update through its heading and flags. The next assertion checks the current browser paths and target rules in Pi. The existing outline still checks historical spellings and the shorter command list independently.
- `npm run test:cucumber:profile` failed six of eight targeted examples before the fix (`red1.log`). The first visible difference for Update was the claim that all groups span both scopes. Tab after a manually supplied `--scope p` offered Project on Browse, Reload, Help and both spellings of Marketplace Help. The paired tests caught all five completions and the three incorrect scope descriptions in `red1-owner.log`.
- The focused run and the post-commit tracer passed 40 examples and 682 steps each in `green1.log` and `tracer1.log`. They include `npm run test:coverage:direct` for command-help, flag-catalog and completions/provider, each at 100% lines, branches and functions. The full completion feature passed 30 examples in `completion.log`. All 102 catalog checks passed in `catalog.log`.
- `routes.log` records 229 separate command and usage examples, 1,439 steps. It includes both Help features, the plugin usage errors, market aliases and Reload in the terminal, RPC and one-shot JSON. The other named examples below identify the successful routes by feature and line at this revision.

| Command | Example under features/ |
| --- | --- |
| bootstrap, browse | plugin/bootstrap.feature:8, plugin/tui/browse.feature:51 |
| list, ls, info, search | plugin/list.feature:51 and :444, plugin/info.feature:7, plugin/search.feature:109 |
| install, update, fetch, reinstall | plugin/install.feature:14, plugin/update.feature:15, plugin/fetch.feature:7, plugin/reinstall.feature:90 |
| enable, disable, configure | plugin/enable.feature:14, plugin/disable.feature:111, plugin/configure.feature:29 |
| uninstall, prune | plugin/uninstall.feature:14, plugin/prune.feature:7 |
| pending, apply, reset | plugin/pending.feature:16, plugin/apply.feature:42, plugin/reset.feature:15 |
| autoapply inherit, import | plugin/command-completion.feature:44, plugin/import.feature:10 |
| reload, help | plugin/reload.feature:7, plugin/help.feature:7 |
| marketplace add, remove, info, list | marketplace/add.feature:23, marketplace/remove.feature:43 (rm), marketplace/info.feature:33, marketplace/list.feature:160 (ls) |
| marketplace update, autoupdate, noautoupdate, help | marketplace/update.feature:92, marketplace/autoupdate.feature:7 and :38, marketplace/help.feature:6 |

## Navigation and input evidence

- `pin2.log` passed 14 cases. `cuke2.log` passed the 12 new cases and 239 steps. The first draft expected a long status at 60 columns. The pin contracts this row to the status glyph and name. The corrected expectation passed in Pi. All 11 focused Help owner tests passed without inverse styling in `owner2.log`.
- For the negative control, resetting the cursor on Back landed on bootstrap instead of marketplace update. The 42-step case failed at that exact assertion in `fault2.log` and passed after removing the fault in `recheck2.log`.
- `pin3.log` passed four shared cases. `cuke3.log` passed five cases and 144 steps. `coverage3.log` passed direct coverage for footer-hints and plugin-browser. `guard.log` passed nine cases for noninteractive Configure, secret replacement, optional and defaulted requirements, batch installs and enablement without a form.
- Dropping a typed question mark in the shared editor failed both search and Configure at the first changed text, as `fault3.log` shows. Both temporary faults were removed. The negative runs used only disposable local fixtures.
- The final pin run passed all 56 shared examples in `pin-all.log`. `npm run check:features` passed (`check-features.log`). The final adapter run of both changed TUI files passed 57 examples (`pi-owned.log`). All three task commits passed the normal hooks.

## Case handoff

All new examples use the adapter profile. A title with no tuple below has an empty tuple.

| Title | Tuple and shared steps | Independent assertion and fault |
| --- | --- | --- |
| Help distinguishes flags from browser choices | Through the Update heading and flags | Compare the complete reference. Incorrectly cover both scopes for a named marketplace. |
| Tab offers no scope value for commands without a scope | command, seven rows. Typed completion is Pi-only. | Check unchanged input and no menu. Suggest Project. |
| Help keeps the same command after rewrap | Entire path | Resize, click, scroll and return twice. Reset focus to bootstrap. |
| Help returns to the original action | keys, action, eight rows. Entire path. | Restore the same action. Move one row on Back. |
| Help restores an empty tab | keys, empty, three rows. Entire path. | Restore exactly the same empty message. Return to Browse. |
| Help leaves a typed or pasted question mark in its field | Through double Ctrl+D and closing with Ctrl+C. The subsequent list command needs Pi. | Check the text, caret, cut ring, no submit and the working prompt. Drop a question mark. |
| Configure keeps a question mark private | Direct Configure is Pi-only. | Check both validation messages, masking and files. Drop a question mark or expose a dummy fragment. |

The existing detail install and explicit Enable examples now enter question marks without changing the shared boundary at opening the form. Both preserve their original trigger conditions. The install saves the value. Escape on Enable keeps both stores unchanged.

## Deviations from Plan

- The completion provider needed the same eligibility check for flag values as for flag names. The public regression belongs in `features/plugin/command-completion.feature` and the cross-module comparison in `test/architecture/flag-catalog-drift.test.ts`. Existing navigation, footer, storage, step definitions and form logic passed the new checks.
- The first test-only commit stopped when I changed working files while its hook was running. The successful Task 1 commit includes both the red tests and their fix. The other two tasks exercise shipped behavior and used temporary negative controls.
- A first draft of the Configure fixture paired a sensitive string with an explicit list of choices, which the existing manifest rules reject. The corrected fixture uses a sensitive boolean and a sensitive text field. The draft also tried to start two terminal sessions and needed the canonical secret-file serialization from `features/plugin/secrets.feature`. No validation or storage rule changed.
- The parent owns the combined gates and the shared planning files.

## Deferred Issues

The wider `pi-all.log` run passed 62 of 63 scenarios. `features/plugin/tui/browse.feature:6` still expects a footer without Help in this checkout. The sibling 08-12 branch at `6877d8a06` already carries both corrected expectations. The parent will check the combined tree. Other feature groups outside Help, Configure, completion and the independent route examples remain for the phase gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Verified all 11 changed files and three commits. GSD accepted all three coverage entries.
