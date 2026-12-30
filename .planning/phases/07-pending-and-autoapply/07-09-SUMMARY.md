---
phase: 07-pending-and-autoapply
plan: "09"
subsystem: browser
tags: [pending, apply, activation, scope, pi-tui]
requires:
  - phase: 07-06
    provides: Reviewed Pending targets and locked Apply checks
  - phase: 07-07
    provides: Install and maintenance history routes through Settings
  - phase: 07-08
    provides: Marketplace, Configure and Retry routes through Settings
provides:
  - Six-tab keyboard and pointer navigation
  - Scoped review of the production Pending report
  - Immediate Apply for the reviewed scopes and independent Reload
affects: [07-10, 07-11, browser]
tech-stack:
  added: []
  patterns: [registered handlers, scoped reviews, isolated Pi terminals]
key-files:
  created:
    - features/plugin/tui/pending.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/tab-strip.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/browser/tab-strip.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/register.test.ts
key-decisions:
  - Scope changes filter the cached plan. Re-entering Pending reads it again.
  - Carry the displayed reviews to Apply privately and stop if a destructive target appears.
  - Leave activation to Reload. Apply never starts Configure.
requirements-completed: [PBN-03, PBS-01, PBS-02]
actuals:
  tokens: 687637
  tasks: 3
  commits: 1
  plan_head_before: da2d1f68ec360a6273515ec92b9f0d52706cd1d2
  plan_head_after: 9cbea3de3bda84c01fdf56d7d7b8f92eee99dd11
coverage:
  - id: D1
    description: Pending is the fourth of six tabs in both strip layouts.
    requirement: PBN-03
    verification:
      - kind: unit
        ref: test/edge/browser/tab-strip.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/catalog-text.feature, Catalog text fits the terminal cell boundary
        status: pass
    human_judgment: false
  - id: D2
    description: Pending shows real scoped work, holds and diagnostics without using Browse marks.
    requirement: PBS-01
    verification:
      - kind: integration
        ref: features/plugin/tui/pending.feature, PN1, PN2 and PN4
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts, Pending
        status: pass
    human_judgment: false
  - id: D3
    description: Apply runs only the reviewed work and leaves activation separate.
    requirement: PBS-02
    verification:
      - kind: integration
        ref: features/plugin/tui/pending.feature, PN3
        status: pass
      - kind: unit
        ref: test/edge/register.test.ts and test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
duration: 30min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 9: Scoped Pending and Apply Summary

Pending reads the production report for each scope. Apply runs the displayed scopes once and sends the user back to review if more plugins would be affected.

## Accomplishments

- The wide and compact strips count all six tabs. The comparison and replay no longer skip Pending. Only Import, Reset and Help remain staged.
- The browser shows changes in Project then User order. Its scope filter preserves Browse marks and the empty view distinguishes an unreadable plan from a clean one.
- Apply refreshes the catalog and the visible plan. It keeps committed changes, warnings and activation in session history even when a later step fails. The reviewed identities stay private.

## Shared evidence

The six scenarios in `features/plugin/tui/pending.feature` ran against spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` first. Each starts from Browse. The local tools catalog exposes app and lint at 1.0.0. The two-scope cases install app separately in each scope before editing the declarations.

| Scenario | Pin input and check | Pi effect |
| --- | --- | --- |
| PN1, Pending ignores Browse marks and remembers its scope | Ctrl+S, Space, Right three times. Ctrl+S, Left three times, Right three times. | Both changes appear first. The lint mark survives. Pending returns to Project. Both scopes stay unchanged and the git host sees no request. |
| PN2, Pending is empty without an Apply action | Right three times, Enter | The clean empty message stays in place. No git requests. |
| PN3, Apply runs only the displayed scopes and refreshes the plan in sequence | Right three times, Ctrl+S, Enter, Ctrl+S, Right twice, Left twice, Enter | Project changes alone and User stays byte-identical. The empty Project view keeps Reload. Returning to Pending focuses Apply User changes. Both records then show disabled. The Project Local and User Base declarations are intact. |
| PN3, same title for both scopes | Right three times, Enter | Apply all pending changes disables both copies and leaves an empty plan with Reload now. |
| PN3, same title for one scope | Right three times, Enter | All offers Apply User changes when Project is already current. Project bytes stay fixed. |
| PN4, Pending rows never select changes | Right three times, click Install lint@tools, Space | The install and uninstall stay inert. Both scopes' declarations and staged files stay unchanged. |

The prototype omits the layer of a disable. The replay removes only the Base or Local suffix from those two expected lines. Pi checks both layers. After an Apply, the pin keeps Reload selected when the filter changes. Two Right presses lead to Settings. The sequence returns with two Left presses before Enter to choose Apply User changes. The pin cannot prove byte identity, real locks, transport behavior or activation.

## Production evidence

- `test/edge/register.test.ts` installs plain@facts-mp through the registered Apply exactly once with the Project review. A corrupt Local declaration does not dispatch Apply.
- `test/edge/handlers/plugin/browse.test.ts` checks a shared folder once as User, retained workflows, additions without plugin rows, partial installs, updates, a corrupt layer after mount, a changed target, a failed preflight, locked refusal and a committed change followed by a warning and exception.
- `test/edge/browser/plugin-browser.test.ts` checks narrow scrolling, quoted forged controls, a stale read, a failed read or catalog refresh, repeated Enter, notice delivery after close, refresh after another operation and the loading state before Reload becomes visible.

## Verification

Node v26.15.1 used `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. The code revision is `9cbea3de3bda84c01fdf56d7d7b8f92eee99dd11`. The final replay used the exact diff in verified.diff. The command regression and header checks ran during development before the final lint and loading fixes. Successful checks exited 0. The ignored worktree folder `.gsd/tdd-evidence/07-09/` contains temporary logs. The results here survive worktree removal.

| Command | Selection and evidence |
| --- | --- |
| `node scripts/tui-scenarios.mjs '^Pending (ignores Browse\|is empty\|rows never)\|^Apply runs only the displayed'` | Six shared cases passed. See pin3.log and verify-pin.log. |
| `node scripts/tui-compare.mjs --self-test` | 39 tests and 26 control frames. The deliberate wrong-reason control failed at the expected cell. See verify-self.log and /var/tmp/pbt/pi-tui-compare-Qumhnx. |
| `npm run test:cucumber:profile -- --profile adapter --name '^Pending (ignores Browse\|is empty\|rows never)\|^Apply runs only the displayed' features/plugin/tui/pending.feature` | Six scenarios and 114 steps. See verify-pi.log. |
| Same adapter command with `--name '^Catalog text fits the terminal cell boundary' features/plugin/tui/catalog-text.feature` | Three scenarios and 66 steps. See header.log. |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/{apply,pending,missing-config}.feature` | 93 scenarios and 1,407 steps. The builtin profile selected five scenarios and 70 steps. See typed.log and builtin.log. |
| `npm run test:coverage:direct -- test/edge/<pair>.test.ts` | All seven pairs reached 100% direct lines, branches and functions. The pairs were register, handlers/plugin/browse and browser/{tab-strip,plugin-browser,retry,operation,browser-session}. See coverage-*.log and commit.log. |

## Negative controls

The first Pi run exited 1 after the third Right press. PN2 expected the empty Pending message and received the empty Messages message. The comparison failed at row 2, column 45. See red-pi.log and comparison.log. Both TAP failures passed the GSD red evidence check. The registered handler lacked Apply Project changes and the strip lacked Pending. See task2 and task3 TAP and JSON files. A further test found Enter could trigger an unseen Reload while a read was pending. The test counted one exit before the fix and zero after it.

## Deviations from Plan

The tracer asks to land the working route and its proof together. Tasks 2 and 3 share the compiled browser contract and the hooks require passing owner tests and direct coverage. The code and tests therefore share a commit. The tests ran red before implementation. Caller searches used the worktree files because it had no CodeGraph index.

The browser session, operation and Retry types now recognize Apply separately from a plugin command. The mounted picker waits for multiword Apply progress. The first commit hook found lint errors. The fix kept both stale-read checks and serial preflight checks. The hidden Reload fix now withholds actions until the read finishes. A Fallow audit identified five complex functions. The revised audit passed. The estimate counts the diff, changed files and saved output in characters divided by four.

The broader six-tab journey migration belongs to 07-10. Retry for unfinished scopes and live activation cases belong to 07-11. The orchestrator owns the combined and full gates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 19 changed files and this summary exist. The tested diff matches the committed diff. The commit is an ancestor of HEAD and the coverage classifier accepted all three deliverables without errors.
