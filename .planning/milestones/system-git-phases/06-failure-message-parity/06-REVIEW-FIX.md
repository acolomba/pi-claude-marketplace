---
phase: 06-failure-message-parity
fixed_at: 2026-11-29T00:00:00Z
review_path: .planning/phases/06-failure-message-parity/06-REVIEW.md
iteration: 1
findings_in_scope: 15
fixed: 15
skipped: 0
status: all_fixed
---

# Phase 6: Code Review Fix Report

**Fixed at:** 2026-11-29
**Source review:** .planning/phases/06-failure-message-parity/06-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 15 (every Critical and Warning of Part A and Part B, plus A IN-02 and A IN-06)
- Fixed: 15
- Skipped: 0 in scope; the 11 other Info findings are listed under "Out of scope" with a reason

Scope came from the orchestrator's config. It included A WR-03, a necessity finding, as one of the Warnings.

## Results

| Finding | Status                             | Commit             |
| ------- | ---------------------------------- | ------------------ |
| A WR-01 | fixed: requires human verification | 0677998            |
| A WR-02 | fixed                              | 242c27c            |
| A WR-03 | fixed: requires human verification | 770623f            |
| A IN-02 | fixed                              | 29a233b            |
| A IN-06 | fixed                              | 9f473c8            |
| B CR-01 | fixed                              | 1262745            |
| B CR-02 | fixed                              | 4401c1d            |
| B WR-01 | fixed                              | b1b3c23            |
| B WR-02 | fixed                              | 1262745 (with CR-01) |
| B WR-03 | fixed                              | 4c166f0            |
| B WR-04 | fixed                              | c5bde72            |
| B WR-05 | fixed                              | 9cdf957            |
| B WR-06 | fixed                              | fe4fe17            |
| B WR-07 | fixed                              | 678aef1            |
| B WR-08 | fixed                              | 97d6435            |
| A IN-01 | skipped: out of scope              | none               |
| A IN-03 | skipped: out of scope              | none               |
| A IN-04 | skipped: out of scope              | none               |
| A IN-05 | skipped: out of scope              | none               |
| B IN-01 | skipped: out of scope              | none               |
| B IN-02 | skipped: out of scope              | none               |
| B IN-03 | skipped: out of scope              | none               |
| B IN-04 | skipped: out of scope              | none               |
| B IN-05 | skipped: out of scope              | none               |
| B IN-06 | skipped: out of scope              | none               |
| B IN-07 | skipped: out of scope              | none               |

## Fixed Issues

### A WR-01: An enable cascade put the dependency's git reason on the root plugin's row

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts`, `features/plugin/github-transport-update.feature`, `test/orchestrators/plugin/enable-disable.messaging.test.ts`, `test/orchestrators/plugin/enable-disable.test.ts`
**Commit:** 0677998
**Applied fix:** A new function, `enableFailureReasons(cause, failingMember)`, returns `dependency failed` when a cascade member failed. Otherwise it narrows the root's own cause, as before. The direct row (`enableFailedRow`) and apply's row (`outcomeToTypedResult`) both read it, so an enable reads the reason install reads (D-PL3-15, D-PL7-01). The direct row also no longer reads the root's stale gate from a member's error. `narrowEnableFailure` lost its export, and its unit cases now call `enableFailureReasons`. Four enable unit cases now expect `{dependency failed}`. The github enable scenario in `github-transport-update.feature` pins `dependency failed` on the `app@gits` row and still names the dependency's clone. A scenario run with `unreadable` in that cell failed, so the pin can fail. The apply pin of a root re-clone (`ghp@gits` in `github-transport-apply.feature`) still reads `authentication required`. Status `requires human verification`, because this changes which reason a row shows.

### A WR-02: A failed `marketplace add` showed git's absolute path

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts`, `test/orchestrators/marketplace/add.test.ts`
**Commit:** 242c27c
**Applied fix:** `failedAddRow` now builds the row's cause from `redactedGitFailure(error) ?? error`, as the apply, import, and install surfaces do. The row checks (`hasFetchedUrlCause`, `showsAddCause`) still read the raw error. A `failed`-kind error is not an add precondition, so the standalone add rethrows it and renders no row. The reachable leak is a `git-missing` failure from the D-SG-04 backstop: it keeps Node's spawn error, `spawn /abs/path/git ENOENT`, as its cause. The new unit case uses that shape. It expects `spawn git ENOENT`, and it fails without the fix with `spawn /home/alice/.local/bin/git ENOENT`.

### A WR-03: `isUnreachable`'s `StoredCredentialRejectedError` branch could no longer change the answer (necessity)

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts`
**Commit:** 770623f
**Applied fix:** The redundant `instanceof StoredCredentialRejectedError` branch is gone. The comment still names the refused credential (GAUTH-04). The clone-swap pair still has 100% direct coverage. This removes code, so the status is `requires human verification`.

### A IN-02: Format and bidi characters reached the `git printed:` entry

**Files modified:** `extensions/pi-claude-marketplace/shared/child-output.ts`, `test/shared/child-output.test.ts`
**Commit:** 29a233b
**Applied fix:** `compactOutput` replaces `\p{Cf}` with a space, as it already did for `\p{Cc}`. The package-install path shares the rule. A new case pins a `remote:` line that holds U+202E, U+202C, U+200B, U+2066, U+2069, and U+FEFF.

### A IN-06: The quadratic path regexes ran on every debug line

**Files modified:** `extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts`
**Commit:** 9f473c8
**Applied fix:** The four `.*?` path quantifiers between a fixed prefix and a fixed end are now `.{0,4096}?` (POSIX `PATH_MAX`). A comment gives the reason. Measured locally on one line that repeats `Failed to read /a a a `: 75.8 s at 1 MB before, 0.72 s after. 256 KB went from 4.8 s to 0.19 s. A longer path is left to the general path rule.

### B CR-01 and B WR-02: The debug-log scenario could not fail, and the debug-log steps had no window

**Files modified:** `features/marketplace/failure-messages.feature`, `features/step_definitions/command.steps.ts`, `features/step_definitions/marketplace/checkout.steps.ts`, `features/lib/pi-process.ts`, `features/support/world.ts`, `features/support/pi-debug-log.ts` (new)
**Commit:** 1262745 (one commit for both, because they change the same steps)
**Applied fix:**

- No current flow writes a debug line that holds a URL or git's stderr that only the central pass redacts. Every git debug line that names a URL runs `redactCredentials` where it is written, and `GitCommandError.message` never holds stderr. The central pass is the only redactor of the absolute paths that a debug line names. So the new scenario, "With the debug log on, an update whose checkout git cannot read logs the failed read with no absolute path", uses a path. Its new Given writes a HEAD file that git cannot read. The step makes the same `git rev-parse` and requires git to fail. The scenario then pins both `[git]` lines whole: `git rev-parse --verify failed (not-a-repository, exit code 128)`, and `checkout HEAD of tools unreadable: ...`, with the checkout path cut to `tools`. It also requires that the log names no sandbox path.
- **Negative proof:** with `redactShownText` removed from `shared/debug-log.ts` (the line `console.error(`[${tag}] ${detail}`)`), the scenario failed. The debug line read `checkout HEAD of {project dir}/.pi/pi-claude-marketplace/sources/tools unreadable: ...`. The change was then restored, and the restored file shows no diff.
- The add scenario keeps its pin of the one operand-free `[git]` line. It drops the two "does not contain" checks, which could not fail. The step `pi's debug log does not contain {string}` is replaced by `pi's debug log holds no absolute sandbox path`. That step requires one `[git]` line, which also settles B IN-02's loose tag guard.
- WR-02: a `BeforeStep` hook in the new `features/support/pi-debug-log.ts` records the own Pi's stderr length at each `When` (`world.debugLogWindow`). The steps read only the text after that mark, through `PiProcess.settledStderr(300)`, which waits until no stderr chunk has arrived for 300 ms.

### B CR-02: Eleven pins held libcurl-GnuTLS text

**Files modified:** `features/step_definitions/git-host.steps.ts`, `features/lib/hermetic-git.ts`, `features/lib/run-tokens.ts`, `.agents/skills/cucumber/rules/features.md`, and seven feature files (`marketplace/failed-add`, `marketplace/url-source`, `marketplace/git-source`, `marketplace/url-source-update`, `plugin/git-source`, `plugin/apply`, `plugin/git-source-update`)
**Commit:** 4401c1d
**Applied fix:** `the git host drops the connection for <repository>` arms the drop, then runs the machine's git (`runFailingGit ls-remote <url>`) against the same arm. It records the words after `fatal: unable to access '<url>/': ` as the error token `{dropped connection error}`. A hosted catalog is read without git, so its arm records nothing. Error tokens are projected before any other token, so every pin now reads `...: {dropped connection error}`. The pins still prove that git's output is shown (D-SG-32), and they no longer name one TLS library. The token is documented in `features.md` and in the `run-tokens.ts` overview.

### B WR-01: A unit test pinned curl's connect-failure text

**Files modified:** `test/edge/handlers/plugin/reinstall.test.ts`
**Commit:** b1b3c23
**Applied fix:** The regex pins git's line up to `fatal: unable to access 'https://127.0.0.1:9/far.git/': ` and then accepts `[^\n]+`. The comment says why.

### B WR-03: The TUI debug-output step made substring checks and had its own polling loop

**Files modified:** `features/step_definitions/marketplace/background-update.steps.ts`, `features/marketplace/background-update.feature`
**Commit:** 4c166f0
**Applied fix:** The new step `the debug output of the tui session holds this notice:` waits for the doc string's first line through `waitForTextAfter`, then for a quiet terminal. It compares as many lines from that line on as the doc string holds, whole, with the run tokens projected. The scenario pins the whole 5-line `[autoupdate]` notice. The substring step and its `while ... delay(100)` loop are gone. The scenario passed 3 times in a row.

### B WR-04: The `{uuid}` and `{clone key}` projections had no architecture test

**Files modified:** `test/architecture/run-tokens.test.ts` (new)
**Commit:** c5bde72
**Applied fix:** Six cases cover the review's list:

- a UUID in a cause chain entry is projected, including one that starts with a digit;
- the same UUID under another key is kept;
- a 12-hex mirror key is projected, and an 11-hex or 13-hex one is not;
- a mirror folder under another key is kept;
- a revision is projected before the mirror key;
- the `{dropped connection error}` words are projected.

### B WR-05: The GitHub branch of the HTTPS remedy was unproven on the update surface

**Files modified:** `test/orchestrators/marketplace/update.test.ts`
**Commit:** 9cdf957
**Applied fix:** The update case for a GitHub HTTPS auth failure without the override is back. The double's `GitCommandError` carries `remote: { url: "https://github.com/anthropics/claude-plugins-official.git", gitHub: true }`, and the row ends with the `gh auth login` remedy.

### B WR-06: A Scenario Outline had two Examples rows

**Files modified:** `features/plugin/cross-scope-install.feature`
**Commit:** fe4fe17
**Applied fix:** Added a third row, `drops the connection`. It fails as `network unreachable` and shows `{dropped connection error}`.

### B WR-07: Scenarios used a second `When` on another surface

**Files modified:** `features/plugin/apply.feature`, `features/plugin/failure-messages.feature`, `features/plugin/git-source.feature`, `features/plugin/import.feature`
**Commit:** 678aef1
**Applied fix:**

- The url-source "install and apply" Outline is now two Outlines with the same Examples. The install Outline moved to `plugin/failure-messages.feature` and has no config Given. The apply Outline in `apply.feature` keeps the config Given.
- The "enable directly and in apply" Outline is now two. The direct enable stays in `git-source.feature` and drops the config Given. The apply enable Outline moved to `apply.feature`.
- The import scenario keeps only the import. Its direct-install half already exists as `git-source.feature`'s "An install fails as authentication required when the git host asks for a credential...". That scenario pins the same cause chain text, so no new direct scenario was added.

### B WR-08: The cucumber skill did not describe the new world helpers and steps

**Files modified:** `.agents/skills/cucumber/rules/world-and-stand-ins.md`
**Commit:** 97d6435
**Applied fix:** Added bullets for:

- `usePiWithSilentGit()` and its step, with its PATH and release order;
- `usePiWithDebugLog()` and its step, with `ownPiStarted` and the rule that the debug-log steps refuse the run's shared Pi;
- the debug-log window, `settledStderr`, and the two debug-log steps;
- the TUI debug-output step;
- the ssh stand-in's `host-key-changed` arm.

## Out of scope (left unfixed)

| Finding | Reason                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------ |
| A IN-01 | Info, outside the requested scope: dropping `StoredCredentialRejectedError.host` changes a constructor signature that is not used for behavior. |
| A IN-03 | Info, outside the requested scope: the wording owner decides the 0-second edge, and D-SG-33's locked wording must not change. |
| A IN-04 | Info, outside the requested scope: no onward chain today is deep enough to be cut.                                       |
| A IN-05 | Info, outside the requested scope: the frame difference on apply and import rows is a design follow-up.                  |
| B IN-01 | Info, outside the requested scope: the tail cut is a stable pin, and the wording is a reader aid.                        |
| B IN-02 | Info, outside the requested scope. The B CR-01 commit removed the step it names: the new step requires a `[git]` line.    |
| B IN-03 | Info, outside the requested scope: test phase markers and the `slice(1)` comparison are style.                           |
| B IN-04 | Info, outside the requested scope: the duplicated helper body is a small refactor.                                       |
| B IN-05 | Info, outside the requested scope: moving the debug-log steps into their own module is a layout change for its own commit. |
| B IN-06 | Info, outside the requested scope: whether an enable re-clone should stage under a random folder needs a maintainer's decision. |
| B IN-07 | Info, outside the requested scope: the reason ladder's answer for a `no-stderr` install needs a maintainer's decision.   |

## Verification

All checks ran in the isolated worktree `/home/user/pi-claude-marketplace/.claude/worktrees/agent-a356bc9f69deb7318`, on Node 24.22.3 and git 2.43.0 (Ubuntu, GnuTLS libcurl), not in the main checkout.

- Each commit passed the pre-commit hook, which includes `npm run check:commit`.
- Each changed source pair ran `npm run test:coverage:direct` at 100%: `enable-disable.ts`, `enable-disable.messaging.ts`, `marketplace/add.ts`, `clone-swap.ts`, `child-output.ts`, `redact-absolute-paths.ts`, and `debug-log.ts`.
- The changed feature files ran under the adapter profile.
- After the last fix, at HEAD 97d6435:
  - `npm run test:cucumber:profile -- --profile adapter features/marketplace features/plugin` passed all 1577 scenarios (18988 steps).
  - `npm run test:modules` exited 0.
  - `npm run check:static` passed typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, and check:features.
- The builtin profile and the full `npm run check` were not run, as instructed. No test reaches a real remote host or runs a real ssh.

---

_Fixed: 2026-11-29_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
