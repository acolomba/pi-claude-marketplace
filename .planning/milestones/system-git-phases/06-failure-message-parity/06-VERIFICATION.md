---
phase: 06-failure-message-parity
verified: 2026-11-29T12:00:00Z
status: passed
score: 3/3 must-haves verified
covered_files:
  - ".planning/phases/06-failure-message-parity/06-01-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-01-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-02-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-02-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-03-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-03-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-04-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-04-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-05-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-05-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-06-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-06-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-07-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-07-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-08-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-08-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-09-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-09-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-10-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-10-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-11-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-11-SUMMARY.md"
  - ".planning/phases/06-failure-message-parity/06-12-PLAN.md"
  - ".planning/phases/06-failure-message-parity/06-12-SUMMARY.md"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts"
  - "extensions/pi-claude-marketplace/platform/git-process.ts"
  - "extensions/pi-claude-marketplace/platform/git.ts"
  - "extensions/pi-claude-marketplace/shared/child-output.ts"
  - "extensions/pi-claude-marketplace/shared/debug-log.ts"
  - "extensions/pi-claude-marketplace/shared/errors.ts"
  - "extensions/pi-claude-marketplace/shared/git-failure-remedy.ts"
  - "extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts"
  - "extensions/pi-claude-marketplace/shared/redact-credentials.ts"
  - "features/marketplace/failure-messages.feature"
  - "features/plugin/failure-messages.feature"
covered_digest: "v4:sha256:446f32493b2c4aadd4d8605a16357ace89dc4109ddf956992b4c7293d7935b1d"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "On a machine with a real GitHub account and a real credential helper (gh or Git Credential Manager), add a private GitHub marketplace with no stored credential, with CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1, then run the same add after `gh auth login`."
    expected: "The first add fails as {authentication required} with the typed line `git clone --depth failed: https-auth, exit code 128`, then the GitHub remedy that names `gh auth login`, then `git printed:` with git's own words. The second add succeeds. No token shows in the notice or in the debug log."
    why_human: "The sandbox has no real GitHub, no real gh, and no real credential helper. The cucumber scenarios use a loopback git host and a stand-in."
  - test: "Add a marketplace over ssh from a host whose key changed (edit ~/.ssh/known_hosts) and from a host that is not in known_hosts, using a real OpenSSH client."
    expected: "The row reads {authentication required}. The remedy names the real host and `ssh-keygen -R <host>` (changed key) or `ssh -T git@<host>` (unknown key). `git printed:` shows the end of OpenSSH's banner, with the known_hosts path cut to its file name."
    why_human: "The ssh scenarios run against a stand-in that prints fixed OpenSSH text (features/lib/ssh-git-host/launch.ts). The sandbox has no real ssh."
  - test: "On a machine whose git is built with OpenSSL or Schannel instead of GnuTLS (macOS, Windows), run a marketplace add against an unreachable HTTPS host."
    expected: "The row reads {network unreachable}, and `git printed:` shows that git's own connection-failure words. The network remedy shows only when the words name a timeout or a failed host lookup."
    why_human: "The scenarios record git's dropped-connection words per machine ({dropped connection error}) and were run only with the sandbox's GnuTLS git."
---

# Phase 6: Failure-Message Parity Verification Report

**Phase Goal:** A clone or fetch failure tells the user what Claude Code tells its user for the same failure, and no output shows a credential.
**Verified:** 2026-11-29
**Status:** human_needed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | For each failure class that discuss kept (Q4), `marketplace add`, `marketplace update`, and a git-source plugin install report Claude Code's message, adapted only where Pi has no equivalent; a cucumber scenario pins each class (SG-ERR-01) | VERIFIED | `shared/git-failure-remedy.ts` holds the seven remedy classes. I checked each against 06-UPSTREAM-ANALYSIS.md rows 1-7 and the 2.1.332 binary strings. They are timeout, changed key, unknown key, SSH auth, HTTPS auth, network, and empty stderr. Each keeps upstream's facts and its commands and settings exactly (`ssh-keygen -R`, `ssh -T git@<host>`, `gh auth login`, `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`, `300000`). They are reworded under D-SG-33 and name `PI_CLAUDE_MARKETPLACE_DEBUG=1` where upstream says `--debug`. `shared/errors.ts` maps every `GitFailure` kind to a class or `"none"` (`GIT_REMEDY_CLASSES`, `satisfies Record<kind, ...>`), so a new kind is a compile error. D-SG-34 classes show git's redacted tail. The class map in 06-08-SUMMARY.md lists a scenario for every class. I ran the two `failure-messages.feature` files plus `background-update.feature`: 29 of 29 scenarios passed. |
| 2 | The same failure gives the same reason wherever it is reported: the command's own notice, the `apply` and `import` cascades, and the background autoupdate pass | VERIFIED | One source of reason and remedy: the typed kind, expanded by `serializeCauseChain` (`linkEntries` and `gitFailureDetails`). `redactedGitFailure` and `redactOnwardChain` keep the git link's class on the apply and import rows. I ran `apply.feature`, `import.feature`, `github-transport-update.feature`, `github-transport-apply.feature`, `cross-scope-install.feature`, and both `credentials.feature` files: 152 of 152 passed. They pin the apply row with the cause chain the install row shows (the 404, dropped connection, and auth rows), the import row, and the enable re-clone rows with install's reason. The background autoupdate scenario pins the whole `[autoupdate]` notice in the debug log, with reason, remedy, and git's answer. |
| 3 | A failure whose URL carries userinfo, or whose git stderr carries a token or a password, shows neither in the notice, the JSON-mode output, or the debug log, and git's own output never reaches stdout or stderr directly (SG-ERR-02) | VERIFIED | `settleRun` in `platform/git-process.ts` runs `redactShownText` once over git's stderr: the request URL's secret spellings, then `redactCredentials`, then `redactAbsolutePaths`, line by line, before the error stores it. `GitCommandError` redacts it again, and `serializeCauseChain` redacts every entry. `hookDebugLog` runs `redactShownText` on every line. I ran a probe with userinfo, a `?private_token=` query, `glpat-`, and `Authorization: Basic` in stderr. The serialized chain showed `***` for each, and the path `/home/u/x` showed as `x`. `platform/process-run.ts` pipes stdout and stderr. A grep finds no direct `process.stdout`, `process.stderr`, or `console.*` call in the extension outside the two sanctioned files. Scenarios pin the secret-bearing URL in the TUI result, in json mode, in print mode (prints nothing), and in the debug log. |

**Score:** 3/3 truths verified (0 present and behavior-unverified)

### Plan-level truths and decisions checked against the code

| Decision | Status | Evidence |
|----------|--------|----------|
| D-SG-31: keep the row grammar and `{reason}`, add the remedy in the cause chain; a `marketplace add` git failure always carries a cause | VERIFIED | `gitFailureDetails` in `shared/errors.ts` gives typed line, remedy, `git printed:`. `showsAddCause` in `add.ts` now covers every `GitCommandError`. |
| D-SG-32 / D-SG-34: git's compacted, bounded, redacted stderr ends the chain; no Pi-written remedy for classes upstream has none for | VERIFIED | `boundedNote(compactOutput(stderr), "tail")` (500 units, the end kept). `GIT_REMEDY_CLASSES` has `"none"` for 15 kinds, dubious ownership included. `git-missing` shows no output entry. |
| D-SG-33: no "Claude Code" where Pi is meant; `Then run the command again.` on the plugin both-transports wrapper | VERIFIED | `git-failure-remedy.ts` text and `gitHubTransportsMessage` in `errors.ts`. |
| One HTTPS auth message; the D-1-02 recipe and GAUTH-04 text are gone | VERIFIED | `NO_STORED_CREDENTIAL_CAUSE`, `lacksStoredCredential`, and `credential approve` have no match under `extensions/`. `StoredCredentialRejectedError` extends `GitCommandError`, so it shows the typed line. |
| D-SG-35: widened redaction, URL-spelling pass first, central debug redaction | VERIFIED | `redact-credentials.ts` (query and fragment pairs, encoded userinfo, `Authorization: Basic`, provider token table, GitLab). `debug-log.ts` calls `redactShownText`. `git-process.ts` writes one `[git]` debug line for each failed run, with no operand. |
| Enable re-clone failure reads install's reason (the one reason-token change) | VERIFIED | `enableFailureReasons(cause, failingMember)` is used by the direct row and by `apply`. It returns `dependency failed` when a cascade member failed, as install does (review fix A WR-01, 0677998). |
| Review fixes (2 critical, 11 warning) landed | VERIFIED | 06-REVIEW-FIX.md lists 15 of 15 fixed. I confirmed A WR-02 (`failedAddRow` uses `redactedGitFailure(error) ?? error`, add.ts:1476) and A WR-01 in the code. The scenarios that pin them pass. |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `shared/git-failure-remedy.ts` | Leaf with `gitFailureRemedy`, `GitRemedyClass` | VERIFIED | Imports nothing. Used by `errors.ts`. |
| `shared/errors.ts` | `GIT_REMEDY_CLASSES`, `gitFailureDetails`, expanding `serializeCauseChain`, `GitRemote` | VERIFIED | Present and wired. |
| `shared/redact-credentials.ts` | Wider redaction, `redactUrlSpellings` | VERIFIED | Probe run shows the rules fire. |
| `shared/redact-absolute-paths.ts` | `redactShownText`, `redactedGitFailure`, `redactOnwardChain`, git-class-keeping `redactCauseChain` | VERIFIED | Used by `git-process.ts`, `debug-log.ts`, `add.ts`, apply, import, install. |
| `shared/child-output.ts` | Shared compaction and bounding, side parameter | VERIFIED | Used by `errors.ts` and `package-install.ts`. |
| `shared/debug-log.ts` | Central redaction | VERIFIED | Calls `redactShownText`. |
| `platform/git-process.ts`, `platform/git.ts` | Redact in `settleRun`, carry `remote`, one `[git]` debug line | VERIFIED | Present and wired. |
| `features/marketplace/failure-messages.feature`, `features/plugin/failure-messages.feature` | One scenario per class | VERIFIED | 10 and 5 scenarios, all pass. |
| Decision and doc records (PROJECT.md D-SG-31..35, CHANGELOG, READMEs, `docs/output-catalog.md`, `docs/json-output.md`, codebase docs) | Updated | VERIFIED | The diff since 940dcc0 shows each. 14 mentions of D-SG-31..35 in PROJECT.md. |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `errors.ts` `gitFailureDetails` | `git-failure-remedy.ts`, `child-output.ts` | WIRED | `GIT_REMEDY_CLASSES[error.kind]` then `gitFailureRemedy`, `boundedNote(compactOutput(...), "tail")`. |
| `notification-resolve.ts` `resolveFailure` | `serializeCauseChain` | WIRED | Text and JSON read the same chain. |
| `git-process.ts` `settleRun` | `redactShownText` | WIRED | Called on every failed run before the error holds stderr. |
| `debug-log.ts` | `redactShownText` | WIRED | Every debug line passes through it. |
| apply, import, install rows | `redactedGitFailure` / `redactOnwardChain` | WIRED | `apply.ts:373,909`, `apply-outcomes.ts:964`, `notify.ts:512`, `add.ts:1476`. |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Remedy, redaction, and cause-chain unit pairs | `node --test test/shared/{git-failure-remedy,redact-credentials,redact-absolute-paths,debug-log,child-output,errors}.test.ts` | 682 pass, 0 fail | PASS |
| Failure-class scenarios and background pass | `node scripts/cucumber.mjs --profile adapter features/marketplace/failure-messages.feature features/plugin/failure-messages.feature features/marketplace/background-update.feature` | 29 of 29 scenarios | PASS |
| apply, import, enable, cascade, and credential scenarios | `node scripts/cucumber.mjs --profile adapter` on 7 feature files (apply, import, github-transport-update, github-transport-apply, cross-scope-install, two credentials files) | 152 of 152 scenarios | PASS |
| Redaction of a secret-bearing stderr through the real chain | scratch script over `redactShownText`, `GitCommandError`, `serializeCauseChain` | Query token, GitLab token, and Basic value read `***`. Path cut to `x`. | PASS |

### Probe Execution

SKIPPED: no probe is declared by the phase, and none exists under `scripts/*/tests/`.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| SG-ERR-01 | 06-01 to 06-12 (all twelve declare it, or both IDs) | Clone and fetch failures report Claude Code's message per class, adapted only where Pi has no equivalent | SATISFIED | Truths 1 and 2. Remedy classes, scenarios, and the D-SG-31/33/34 records. |
| SG-ERR-02 | 06-01, 06-02, 06-04, 06-05, 06-08, 06-09, 06-12 | No message, notice, or debug log shows a credential, and git's output never reaches stdout or stderr directly | SATISFIED | Truth 3. |

REQUIREMENTS.md maps only SG-ERR-01 and SG-ERR-02 to Phase 6. Both appear in plan frontmatter, so no requirement is orphaned. The traceability table still reads `Pending` for both. The orchestrator should mark them Complete when it closes the phase.

### Anti-Patterns Found

None. A scan of the 120 extension, feature, and test files this phase changed finds no `TBD`, `FIXME`, or `XXX`. No stub or hollow wiring turned up in the files I read.

### Advisory (open Info findings the review fix left out of scope)

These are reported, not blocking. They do not change a reason or break a success criterion.

| # | Finding | Impact |
|---|---------|--------|
| A IN-05 | `apply` and `import` drop the `{status} on {url}` frame that the direct `marketplace add` row puts first in its cause line. | The reason and remedy match across surfaces. The first cause entry can differ for an HTTP-status failure. |
| A IN-04 | `redactOnwardChain` makes remedy and `git printed:` entries real links, so a cascade row's chain has 3 of 5 depth links used by the head. | No current chain is cut. A deeper onward chain would show `(truncated)` on cascade rows only. |
| A IN-03 | A time limit under 500 ms reads "after 0 seconds". | Wording edge. D-SG-13 allows any limit above 0. |
| A IN-01 | `StoredCredentialRejectedError.host` is set and never read. | Dead field. |

### Human Verification Required

The checks below need a real GitHub account, a real OpenSSH client, a real credential helper, or a non-GnuTLS git. The sandbox has none of them, so they are not gaps (per the orchestrator's note).

1. **Real GitHub HTTPS auth with a real credential helper.** Test: add a private GitHub marketplace with no credential (`CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`), then again after `gh auth login`. Expected: first add fails as `{authentication required}` with the typed line, the `gh auth login` remedy, and `git printed:`; the second succeeds; no token shows anywhere. Why human: no real GitHub, gh, or credential helper here.
2. **Real OpenSSH host-key messages.** Test: add a marketplace over ssh with a changed key and with an unknown key. Expected: `ssh-keygen -R <host>` or `ssh -T git@<host>` in the remedy, and the known_hosts path cut to its file name in `git printed:`. Why human: the scenarios use a stand-in that prints fixed text.
3. **A git built without GnuTLS.** Test: add a marketplace from an unreachable HTTPS host on macOS or Windows. Expected: `{network unreachable}`, git's own words in `git printed:`, and the network remedy only for a timeout or failed lookup. Why human: the sandbox git is GnuTLS.

### Human Validation (2026-11-29)

As in Phases 4 and 5, the three environment checks above are left for the pull request: a real GitHub HTTPS auth failure with a real gh or GCM helper, real OpenSSH host-key messages, and a git built without GnuTLS. The maintainer chose this for checks that need a real host or another platform (see "Human Validation" in `.planning/phases/05-credential-surface/05-VERIFICATION.md`). They do not block the phase. The items stay in `human_verification` so the pull request carries them, and the status is `passed`.

### Gaps Summary

No gaps. All three ROADMAP success criteria are met in the code, and the focused scenario and unit runs pass. The orchestrator's combined-tree gate evidence agrees: static, unpaired, integration, and direct coverage pass, and the cucumber adapter profile fails only the 5 documented baseline scenarios (`fd` missing in the sandbox) with the builtin profile at 261 of 261. The status is `human_needed` only because the three real-environment checks above cannot run here.

---

_Verified: 2026-11-29_
_Verifier: Claude (gsd-verifier)_
