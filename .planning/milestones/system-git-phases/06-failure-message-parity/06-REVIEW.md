---
phase: 06-failure-message-parity
reviewed: 2026-11-29T00:00:00Z
diff: 940dcc0..b26106b
parts: [A source (27 files, deep), B tests, harness and features (86 files, standard)]
findings: {critical: 2, warning: 11, info: 13}
status: issues_found
---

# Phase 6 Code Review

Two reviewers split the diff. IDs below carry their part letter (A or B). Overlap: A IN-03 and the 06-04 "0 seconds" choice are the same item; B IN-01 is the 500-character tail cut noted in A's checked list.

# Part A: source


# Phase 6: Code Review Report

**Reviewed:** 2026-11-29
**Depth:** deep
**Files Reviewed:** 27
**Status:** issues_found

## Summary

I reviewed the 27 production files at `git diff 940dcc0..HEAD`. I also traced their callers: the notification resolve and serialize path (`notification-resolve.ts`, `notification-command-error.ts`, `notification-present.ts`), the enable cascade in `enable-disable.ts`, `process-run.ts` capture, and the classifier ladder.

**Redaction (SG-ERR-02).** The main path is sound. `settleRun` reads the kind from git's raw stderr. Then it runs `redactShownText` once, in this order: the URL spellings, then `redactCredentials`, then `redactAbsolutePaths`, line by line. This happens before the stderr is stored on `GitCommandError`. `serializeCauseChain` runs `redactCredentials` again on every entry, `git printed:` included. That second pass also catches a token that only takes shape after `compactOutput` removes ANSI escapes. In `gitFailureDetails`, the bound runs after redaction, so the 500-unit tail cut cannot split a token before it is masked. The surrogate cleanup in `boundedNote` is correct for both sides. A bare `#ref` fragment is kept, and only a `#name=value` pair is masked.

I ran all the new regexes, and the existing path regexes, on adversarial 64 KB and 1 MB inputs. Every `redactCredentials` rule scales linearly: 1 MB takes 135 ms or less. `remote.url` is redacted when the error is built. Remedies read only its host.

**Remedy text.** Every sentence in `shared/git-failure-remedy.ts` matches the locked table in 06-04-PLAN.md word for word, with the allowed placeholders only. The host rules match too.

**Removed code.** No caller of `NO_STORED_CREDENTIAL_CAUSE`, `lacksStoredCredential`, `keepsRuntimeCause`, `keepsCause`, or the IMP-09 bare row remains in source or tests.

**Remaining concerns:**
- The enable cascade now gives the root row its dependency's git reason, where install says `{dependency failed}`.
- The direct `marketplace add` row now shows an unredacted spawn error, with git's absolute path, for a `failed`-kind git error.
- One branch in clone-swap is now redundant.

## Warnings

### WR-01: An enable cascade puts the dependency's git reason on the root plugin's row, where install puts `{dependency failed}`

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts:250-254` (also `enable-disable.ts:1088`, `1300-1311`, `3089-3093`, `3333-3340`)
**Issue:** When a cascade member's phase throws, `enableCascadeFailedOutcome` sets `cause: failure.error`, which is the member's own error. `run.failingMember` names the member, at line 1088. The direct row `enableFailedRow` and `apply`'s `outcomeToTypedResult` then call `narrowEnableFailure(outcome.cause)`. Its new first rung, `classifyGitHostFailure(cause)`, classifies the dependency's clone failure, so the root plugin's row reads `{source missing}`, `{authentication required}`, and so on. This says the requested plugin's own source is missing or refused, when its dependency failed.

Install handles the same failure differently. Its cascade puts the git reason on the member's row (`install-cascade.messaging.ts:602`, `memberReasons`). The requesting plugin's row reads `{dependency failed}` (`install-cascade.messaging.ts:672`, `757`, D-PL3-15). So 06-10's claim, "the reason install reads for that failure" (06-10-PLAN.md:28, 149), holds only for a root re-clone. For a dependency re-clone it breaks D-PL7-01's one reason per failure: the pinned `app@gits` row in `features/plugin/github-transport-update.feature` now reads `authentication required` for a dependency's clone.
**Fix:** Pick the reason by whether a member failed, before you narrow:
```ts
// enableFailedRow / outcomeToTypedResult
const baseReasons =
  partials.length > 0
    ? (["rollback partial"] as const)
    : outcome.failingMember !== undefined
      ? (["dependency failed"] as const)
      : narrowEnableFailure(outcome.cause);
```
If you prefer, apply `narrowEnableFailure`'s git rung only when `failingMember` is undefined. Then re-pin the two 06-10 scenarios. The dependency's own reason belongs on a member row, as install shows it.

### WR-02: A direct `marketplace add` that fails with a `failed`-kind git error now shows git's absolute path in its cause line and in JSON

**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:1518-1525` (with `failedAddRow` `:1463-1490`, and `platform/git-process.ts:1071-1073`)
**Issue:** `showsAddCause` now returns true for every `GitCommandError`, where it used to cover only `git-missing`. `failedAddRow` puts the raw `error` on the row as `cause`. Nothing on the notify path removes absolute paths. `resolveFailure` calls `serializeCauseChain`, which runs only `redactCredentials`.

When git cannot start for a reason other than "missing" (EACCES, EAGAIN, EMFILE, ENOMEM), `settleRun` returns `new GitCommandError({ kind: "failed" }, details, { cause: run.error })`. Node's spawn error message holds the absolute path of the git it found, for example `spawn /home/alice/.local/bin/git EACCES` (I checked this with a local spawn). Before this phase that add row was bare. Now the row, and the JSON wire, show `cause: git clone --depth failed: failed, ... -> spawn /home/alice/.local/bin/git EACCES`. That leaks the home path and the user name (NFR-9 / SG-ERR-02 path half). `bootstrap` renders through the same code.

The cascade surfaces are not affected. Apply uses `redactedGitFailure`, import uses `redactOnwardChain`, and install uses `installDisplayCause`. The leak exists only on the direct add row that this phase widened.
**Fix:** Rebuild the row's cause through the path pass, as the cascades do:
```ts
// failedAddRow
const shown = redactCauseChain(error);
const cause = hostFrame === undefined ? shown : new Error(hostFrame, { cause: shown });
```
Check that `hasFetchedUrlCause(error)` still reads the raw `error`. Also add a unit case for a `failed` kind whose cause is a spawn error that names an absolute path.

### WR-03: Impossible-state guard: `isUnreachable`'s `StoredCredentialRejectedError` branch can no longer change the answer

**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts:305-311`
**Category:** necessity
**Issue:** `StoredCredentialRejectedError` now extends `GitCommandError` (`shared/errors.ts:1511`). Its `kind` is always `https-auth`, because `platform/git.ts:373-380` builds it only from an `https-auth`/`rejected` failure, and `NOT_REMOTE_FAILURES` (`clone-swap.ts:292-296`) does not hold `https-auth`. So the second clause already returns `true` for every value that the first `instanceof` branch catches. The branch is left over from when the class was a sibling of `GitCommandError`.
**Fix:** Delete the first `if`, and keep the comment's mention of the refused credential:
```ts
function isUnreachable(err: unknown): boolean {
  // A refused stored credential (GAUTH-04) is an `https-auth` GitCommandError.
  return err instanceof GitCommandError && !NOT_REMOTE_FAILURES.has(err.kind);
}
```

## Info

### IN-01: `StoredCredentialRejectedError.host` is now set and never read

**File:** `extensions/pi-claude-marketplace/shared/errors.ts:1511-1523`, `platform/git.ts:380`
**Issue:** The field used to hold the host for the GAUTH-04 message. The message is now the typed git line, and no production module reads `.host`. `clone-swap.ts` reads only the class. The JSDoc says "`host` and the class stay internal", but nothing uses `host`.
**Fix:** Drop the field and the constructor parameter, or name the consumer that needs it.

### IN-02: Server-sent `remote:` text can carry Unicode format and bidi characters into the `git printed:` entry

**File:** `extensions/pi-claude-marketplace/shared/child-output.ts:27-37`
**Issue:** `compactOutput` removes VT sequences and `\p{Cc}`, but it keeps `\p{Cf}`, such as U+202E RIGHT-TO-LEFT OVERRIDE and zero-width characters. Before this phase git's stderr never reached a notice. Now a hostile git server's `remote:` lines are shown in the TUI and in JSON. They are labelled `git printed:`, but bidi overrides can reorder what the user sees.
**Fix:** Also replace `\p{Cf}` (or at least U+202A–U+202E and U+2066–U+2069) with a space in `compactOutput`. Keep the npm path as it is, if you want, by doing this only for the git caller.

### IN-03: A time limit under 500 ms gives a remedy that reads "stopped git after 0 seconds"

**File:** `extensions/pi-claude-marketplace/shared/git-failure-remedy.ts:72-76`
**Issue:** `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` takes any value above 0 (D-SG-13), and `Math.round(timeoutMs / 1000)` makes 1–499 ms read as `0 seconds`. The locked wording defines `{N}` this way, so this is a wording edge, not a deviation.
**Fix:** Record the edge for the wording owner, or use `Math.max(1, …)` if you amend the wording.

### IN-04: `redactOnwardChain` turns a git link's detail entries into real links, so they count against the depth bound

**File:** `extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts:249-258`
**Issue:** `serializeCauseChain` documents "The depth bound counts links, not entries". `redactOnwardChain`, though, makes the remedy and the `git printed:` entries into plain `Error` links in front of the onward chain. A cascade row whose head is a git error therefore uses 3 of the 5 links before the onward chain starts. The direct row uses 1. With today's onward chains (one `FetchedUrlCause` or one spawn error), nothing is cut. A deeper onward chain would show `(truncated)` on the cascade row only, which would break the "same output on every surface" goal.
**Fix:** Mark these synthetic detail links, for example with a private subclass that `causeChain` does not count. Or document the asymmetry next to `CAUSE_CHAIN_MAX_DEPTH`.

### IN-05: `apply` and `import` drop the add's `{status} on {url}` frame that the direct add row shows

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:373`, `orchestrators/import/execute.ts:1523-1541`
**Issue:** `failedAddRow` puts `hostErrorFrame(...)` in front of the cause, for example `403 on https://host/r.git -> git clone … -> …`. `apply`'s new `mp-add-failed` child takes `redactedGitFailure(result.error)`, and `result.error` is the unframed `wrapped` (`add.ts:1671`). `import`'s head is `errorMessage(err)`. The remedy and git's output now match across surfaces, but the cause line still differs for the same failure.
**Fix:** Carry the frame on the orchestrated outcome, or put it in front of the chain in `applyMarketplaceAdds` and `addFailure`.

### IN-06: The central debug pass now runs the quadratic path regexes on every debug line

**File:** `extensions/pi-claude-marketplace/shared/debug-log.ts:31-35`
**Issue:** `hookDebugLog` now calls `redactShownText` on every line from every subsystem, hooks included. The `Failed to (read|write) …(?=: )` and `state.json at …` rules in `redactAbsolutePaths` use `.*?` with the `s` flag and grow quadratically with line length. I measured one line repeating `Failed to read /a a a …`: 58 ms at 64 KB, 890 ms at 256 KB, and 14.2 s at 1 MB. Git's stderr is capped at 64 KB, so the git path is safe. A hooks debug line that echoes a large payload is not capped. This only affects runs with `PI_CLAUDE_MARKETPLACE_DEBUG=1`.
**Fix:** Cut a debug line to a fixed length before redacting it, or anchor those two rules with a bounded quantifier such as `.{0,4096}?`.

---

_Reviewed: 2026-11-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

# Part B: tests, harness and features


# Phase 6: Code Review Report (tests, features, steps, harness)

**Reviewed:** 2026-11-29T00:44:26Z
**Depth:** standard
**Files Reviewed:** 86
**Status:** issues_found

## Summary

I reviewed the changes since `940dcc0` to the 86 test, feature, step, and harness files: the new `host-key-changed` ssh arm, `usePiWithSilentGit()`, `usePiWithDebugLog()`, the two debug-log steps, the TUI debug-output step, the `{uuid}` and `{clone key}` cause-chain projections, the two new `failure-messages.feature` files, the rewritten pins across about 25 feature files, and the unit and architecture test changes.

What is sound:
- Hermeticity holds. Every remote these tests reach is a loopback address (`127.0.0.1:1`, `127.0.0.1:9`, the run's git host), the ssh stub, or the GitHub redirect and CONNECT proxy. The `git.example.invalid` lookup failure comes from the stub (`features/lib/ssh-git-host/stub.ts:168`), not from real DNS. The silent git's PATH holds only its own directory. The release removes that directory after the Pi stops, because releases run in reverse order.
- All 37 cases of the old `redact-credentials.test.ts` are still in the rewritten file. The npm cases removed from `package-install.test.ts` now live in `test/shared/child-output.test.ts`. The deleted `lacksStoredCredential` cases go with the function, which no longer exists.
- The tail-500 cut of git's output runs on text whose paths are already redacted. So the cut point in the host-key-changed pin does not depend on the sandbox path length (I measured the pinned tail at exactly 500 characters).

What is not sound:
- **CR-01:** The debug-log redaction scenario cannot fail. No debug line in that flow ever holds the URL or git's stderr.
- **CR-02:** Eleven feature pins hold libcurl-GnuTLS text that only a Debian- or Ubuntu-built git prints. So `npm run check` fails on any machine whose git uses OpenSSL or SecureTransport.
- Several warnings: the debug-log step has no request window and can race the stderr pipe; the TUI step does substring checks; the new run-token projections have no harness test; a GitHub-branch unit case was deleted with no replacement; and there are rule breaches in the Outlines and the skill documents.

No necessity findings: every guard I looked at protects against a state that can occur.

## Critical Issues

### CR-01: The debug-log scenario passes even with no redaction, because no debug line in its flow holds the URL or git's stderr

**File:** `features/marketplace/failure-messages.feature:25-42` (steps at `features/step_definitions/command.steps.ts:331-347`)

**Issue:** The scenario "With the debug log on, a failed marketplace add logs the git command that failed and no secret of its URL" is meant to prove D-SG-35 and SG-ERR-02 for the debug log, and 06-CONTEXT asks for exactly that proof. But a url-source `marketplace add` whose clone fails writes exactly one debug line. That line comes from `platform/git-process.ts:1274-1277`: `git ${error.operation} failed (${error.kind}, exit code ...)`. It names only the subcommand, the kind, and the exit code. By design it never holds an operand, as the unit test at `test/platform/git-process.test.ts` "logs one line naming the operation ... and no operand" shows. No other `hookDebugLog` call runs on this path: `orchestrators/marketplace/add.ts` logs only cleanup and cache failures, and `clone-swap.ts` and `github-transport.ts` do not run for a url add. So `pi's debug log does not contain "pw-word"` and `... "token-word"` pass even if `redactShownText` is removed from `shared/debug-log.ts:34`. The guard in the step ("requires one tagged line") is met by the `[git]` line, which could never hold the secret. A plausible wrong implementation therefore passes, which the cucumber skill makes a BLOCKER.

**Fix:** Drive a flow whose debug log really carries the URL and git's stderr. Then state those lines whole, in redacted form, instead of only stating what they leave out. One example: a GitHub-source add or update through the github transport, whose `orchestrators/github-transport.ts:271` line logs `run.subject`. Another: an update whose `clone-swap.ts:364` line logs the error message with git's output.
```gherkin
  Scenario: With the debug log on, a failed github marketplace update logs its subject and git's answer with no secret
    Given the marketplace "tools" is published as a github source
    Given the user has run "/claude:plugin marketplace add https://alice:pw-word@github.com/acme/tools.git?private_token=token-word --scope project"
    Given the git host answers 404 for the marketplace "tools"
    Given pi runs with the environment variable "PI_CLAUDE_MARKETPLACE_DEBUG" set to "1"
    When the user runs "/claude:plugin marketplace update tools --scope project"
    ...
    Then pi's debug log holds these git lines:
      | line                                                                         |
      | [git] ... https://***@github.com/acme/tools.git?private_token=*** ...       |
      | [git] git ls-remote failed (repository-not-found, exit code 128)             |
    Then pi's debug log does not contain "pw-word"
```
Before you commit, remove `redactShownText` from `hookDebugLog` for a moment and check that the scenario fails. Then undo the change.

### CR-02: Eleven feature pins hold libcurl-GnuTLS text, so the suite fails on any git that is not built against GnuTLS

**File:** `features/marketplace/failed-add.feature:86`, `features/marketplace/url-source.feature:221`, `features/marketplace/git-source.feature:592`, `features/marketplace/url-source-update.feature:46,82,145`, `features/plugin/git-source.feature:289,363,400`, `features/plugin/apply.feature:1882`, `features/plugin/git-source-update.feature:343`

**Issue:** Every "drops the connection" row now pins `fatal: unable to access '...': GnuTLS recv error (-110): The TLS connection was non-properly terminated.` That line comes from the libcurl that the machine's system git links. Debian and Ubuntu build git against `libcurl-gnutls`. Fedora, RHEL, Arch, Alpine, Homebrew, and Apple git link OpenSSL, LibreSSL, or SecureTransport. Those print other text, such as `OpenSSL SSL_read: SSL_ERROR_SYSCALL, errno 0`, `SSL_read: unexpected eof while reading`, or `Recv failure: Connection reset by peer`. No GnuTLS pin existed at `940dcc0`, so this phase introduced the dependency. CI passes only because every job runs on `ubuntu-latest` (`.github/workflows/ci.yml:57`). On a developer machine with any other git build, the project's mandatory gate (`npm run check`, the GSD gate in AGENTS.md) fails 11 scenarios for reasons that have nothing to do with the product. The GnuTLS code can also change with how the stand-in closes the socket: FIN gives `-110`, an RST gives a different line. `test/platform/git-failure-kind.test.ts:243` already lists a `-9` variant. So the pin can also flake on one machine.

**Fix:** Do not pin what a third-party TLS library prints. Treat git's dropped-connection line the way the skill treats Node's errno text, as an error token. In `BeforeAll`, run the local git once against the git host's drop arm and record its last `fatal:` line. Then project that exact line to a token, for example `{dropped connection error}`, in `projectTokens` for `causeChain`:
```gherkin
      | drops the connection | network unreachable | git clone --depth failed: network, exit code 128, git printed: Cloning into '{uuid}'...; {dropped connection error} |
```
This keeps the proof that git's output is shown (D-SG-32) without tying the suite to one TLS backend. Document the token in `.agents/skills/cucumber/rules/features.md` beside `{uuid}` and `{clone key}`.

## Warnings

### WR-01: A unit test pins curl's version-specific connect-failure text

**File:** `test/edge/handlers/plugin/reinstall.test.ts:679-688`

**Issue:** The rewritten assertion is anchored on `Failed to connect to 127\.0\.0\.1 port 9 after \d+ ms: Couldn't connect to server`. The comment says only the millisecond count varies. That is not true across curl versions. Older curl (Ubuntu 22.04's 7.81, for example) prints `... after 0 ms: Connection refused`, and curl before 7.77 prints no `after N ms` part. So this unit test, which runs the real system git, fails on those machines. The test also assumes nothing listens on loopback port 9, which an existing fixture already assumed.

**Fix:** Pin the part this extension owns, and match git's line only up to curl's part, as `test/platform/git-process.test.ts` already does with `namesSafeUrl`:
```ts
assert.match(
  notifications[0]?.message ?? "",
  /^...cause: git clone --depth failed: network, exit code 128 -> git printed: Cloning into 'mirror-691e110704a7'\.\.\.; fatal: unable to access 'https:\/\/127\.0\.0\.1:9\/far\.git\/': [^\n]+$/u,
);
```

### WR-02: The debug-log steps read all of Pi's stderr since it started, with no window and no wait for the pipe

**File:** `features/step_definitions/command.steps.ts:320-347`

**Issue:** `ownPiDebugLog` returns `world.pi.stderrText`, which is everything since the Pi started. There are two problems:
1. `pi's debug log holds these git lines:` therefore also states the `[git]` lines of any `Given` command that ran through that Pi. The request-log steps were given a per-`When` window to avoid exactly this ("compares only the requests of the last `When` step").
2. stderr and stdout are two separate pipes (`features/lib/pi-process.ts:146-151`), and the step reads the buffer without waiting. When the parent's event loop handles the stdout line that ends the command before the stderr chunk, the step reads a stale buffer. The positive step then fails as a flake. The negative step, `does not contain`, passes without checking anything.

**Fix:** Mark `stderr.length` in the same `BeforeStep` hook that opens the request window at each `When`, and read only the text after the mark. Before reading, wait until the stderr stream has been quiet for a short window, or until the expected number of `[git]` lines has arrived. A negative check needs the quiet window so that a late line cannot slip past it.

### WR-03: The TUI debug-output step does separate substring checks of lines the extension writes whole, and hand-rolls a polling loop

**File:** `features/step_definitions/marketplace/background-update.steps.ts:142-160`, `features/marketplace/background-update.feature:268-280`

**Issue:** The scenario makes four separate `includes` checks: the summary, the row, the remedy's first sentence, and git's line. Every one of those lines is text the extension writes itself to stderr. Only the screen around them belongs to Pi. So the skill's exception for a part inside a whole that Pi composes does not apply. A wrong implementation still passes: one that drops the rest of the remedy, sends the parts to unrelated lines, or puts the `git printed:` entry before the remedy. The step also has its own `while ... await delay(100)` loop, when `PiTuiSession.waitForTextAfter(text, mark, timeoutMs)` (`features/lib/pi-tui.ts:504-510`) already provides this wait.

**Fix:** Pull the extension's tagged lines out of the raw output (lines that match `^\[[\w-]+\] ` after `removeTerminalControls`, together with their continuation lines) and compare the whole `[autoupdate]` block against a doc string. Build the wait on `tui.waitForTextAfter(...)` instead of a private loop.

### WR-04: The new `{uuid}` and `{clone key}` projections in a harness module have no architecture test

**File:** `features/lib/run-tokens.ts:70-75, 216-220`

**Issue:** The skill says that a test of a cucumber harness module under `features/lib/` is an architecture test. `ssh-git-host` got one for its new arm, but nothing tests `projectTokens`. A regex mistake would change what dozens of pins prove, and no test would notice. Examples: an anchor that fails on a UUID that starts with a digit, a `mirror-` key of another length, or the projection reaching a key other than `causeChain`.

**Fix:** Add `test/architecture/run-tokens.test.ts` with these cases:
- a UUID inside a `causeChain` entry becomes `{uuid}`;
- the same UUID under another key stays as it is;
- `mirror-<12 hex>` becomes `mirror-{clone key}`, and `mirror-<11 hex>` and `mirror-<13 hex>` do not;
- a revision token next to a mirror key is projected first.

### WR-05: A deleted unit case leaves the GitHub branch of the HTTPS remedy unproven on the update surface

**File:** `test/orchestrators/marketplace/update.test.ts` (the deleted case "GAUTH-04 / D-SG-27: a GitHub update without the override that git found no credential for ..."; the constant is now at line 92)

**Issue:** That case was the only update-level test of a GitHub HTTPS auth failure without the base override. It was deleted rather than changed to expect the GitHub remedy (`... with GitHub failed ... gh auth login`). Repository-wide, `gh auth login` now appears only in `test/shared/git-failure-remedy.test.ts` and in one marketplace add scenario (`features/marketplace/failure-messages.feature:109`). The `update.test.ts` doubles build `GitCommandError` with no `remote` (`HTTPS_AUTH_REMEDY` says "this host"). So none of the update, PUP-2, or plugin unit tests check that a GitHub request gives the GitHub remedy.

**Fix:** Restore the case. Set `remote: { url: "https://github.com/anthropics/claude-plugins-official.git", gitHub: true }` on the double's `GitCommandError`, and expect the GitHub sentence.

### WR-06: A Scenario Outline has only two Examples rows

**File:** `features/plugin/cross-scope-install.feature:178-203`

**Issue:** `features.md` says "A `Scenario Outline` is for three or more variants of one behavior." This Outline has two rows: the auth refusal and the 404.

**Fix:** Add a third refusal, such as `drops the connection` (with the token from CR-02) or `answers 503`, or split the Outline into two scenarios.

### WR-07: Scenarios use a second `When` on another surface, so each proves two behaviors

**File:** `features/plugin/apply.feature:1843-1883`, `features/plugin/git-source.feature:319-364`, `features/plugin/import.feature:1218-1261`

**Issue:** Each scenario runs the direct command (install or enable) and then `apply` or `import`, and states the same expected cause twice as literal text. `features.md` says "One scenario proves one behavior. A scenario that needs a second `When` to prove its point usually hides a second behavior; split it." The second `When` starts from the state that the first one's failure left. If the first command stops cleaning up, the second scenario's starting state changes too, and the failure then shows up in the wrong place. The tables already state both sides as literals, so nothing in the steps compares the two surfaces.

**Fix:** Split each one into a direct-command scenario and a cascade scenario. Each new scenario starts from its own `Given` state, and the two can share an Examples table through matching Outlines.

### WR-08: The cucumber skill does not describe the new world helpers and steps

**File:** `features/support/world.ts:417-419, 864-878, 912-921`; `.agents/skills/cucumber/rules/world-and-stand-ins.md`

**Issue:** `world-and-stand-ins.md` is the contract for the world. It documents every `usePiWith*` helper with its step, for example "`usePiWithoutGit()`, behind the step `pi runs without git on its path` ... (SG-PRC-06)". This phase adds several pieces without a line there:
- `usePiWithSilentGit()` and its step;
- `usePiWithDebugLog()`;
- `ownPiStarted`;
- the two debug-log `Then` steps;
- the TUI debug-output step;
- the `host-key-changed` ssh arm.

Only the run-token entries in `features.md` were updated. The next author has to read the code to learn which Pi a debug-log step may read.

**Fix:** In `world-and-stand-ins.md`, add one bullet for each helper and step: what it starts, which variable or PATH it sets, its release order, and the rule that the debug-log steps refuse the run's shared Pi.

## Info

### IN-01: The host-key-changed pin is cut in the middle of a word, and `cause truncated` reads false

**File:** `features/marketplace/failure-messages.feature:44-58`

**Issue:** `git printed: een changed.; The fingerprint ...` comes from the tail-500 cut landing inside the stand-in's banner. The pin is stable, but it depends on the banner's exact length and on git's three trailing `fatal:`/`Please make sure` lines. Any change to either one moves the cut. `cause truncated | false` next to visibly cut output may also confuse a reader, because that field counts cut chain links, not cut git output.

**Fix:** Shorten the stand-in banner, or add a sentence to the feature description that says git's output keeps its last 500 characters.

### IN-02: The guard in `does not contain` can be met by a line Pi writes itself

**File:** `features/step_definitions/command.steps.ts:344-345`

**Issue:** `/^\[[\w-]+\] /` matches any bracket-tagged stderr line, including one that Pi or a companion prints. A Pi started without the debug log could then still meet "the debug log holds a tagged line".

**Fix:** Match only the extension's own tags: `git`, `hooks`, `mcp`, `autoupdate`, and the other tags `hookDebugLog` callers pass. Or require at least one `[git] ` line, because both callers are git scenarios.

### IN-03: Some unit test rows skip a phase or assert only part of a value

**File:** `test/shared/git-failure-remedy.test.ts:21-221`, `test/orchestrators/reconcile/apply-outcomes.test.ts:1729, 1764-1772`

**Issue:** The `cases.md` rule says "Data rows still use separate phases", but the remedy rows and the RESV-06 rows have no `// arrange`. The both-transports case compares `causeChain.slice(1)`, so the wrapper entry (index 0) is never stated.

**Fix:** Add `// arrange` (for example `const remedyFacts = input;`). Compare the whole `causeChain`, with the wrapper's first entry stated too.

### IN-04: `usePiWithSilentGit()` repeats `usePiWithoutGit()`

**File:** `features/support/world.ts:857-878`

**Issue:** Three of the four lines in the body are the same in both helpers.

**Fix:** Extract `usePiWithPathDirectory(prefix, populate?)` and call it from both helpers.

### IN-05: The debug-log steps sit in modules named for other functions

**File:** `features/step_definitions/git-host.steps.ts:261-270`, `features/step_definitions/command.steps.ts:316-347`

**Issue:** The `PI_CLAUDE_MARKETPLACE_DEBUG` `Given` is in the git-host module, and the two debug-log `Then` steps are in `command.steps.ts`. An earlier debug-log step, `pi's debug log holds these child hook identity diagnostics:`, lives in `plugin/subagent-hooks.steps.ts`. The layout rule says "a step belongs to the function of the thing it names".

**Fix:** Move the debug-log steps into a debug-log topic module, in a commit of their own.

### IN-06: `{uuid}` hides that an enable re-clone and an install stage their clones under different names

**File:** `features/lib/run-tokens.ts:216-220`; compare `features/plugin/github-transport-apply.feature:179` (`Cloning into '{uuid}'`) with `features/plugin/github-transport.feature:127` (`Cloning into 'mirror-{clone key}'`)

**Issue:** For the same github plugin, the enable re-clone stages into a random folder and the install stages into its mirror. No scenario can tell whether that difference is intended, because every UUID is projected away.

**Fix:** Confirm that the difference is intended. If it is not, open a backlog item.

### IN-07: The silent-git scenario pins a failed row with no reason token

**File:** `features/plugin/failure-messages.feature:81-101`

**Issue:** The row reads `failed` with an empty `reasons` cell. D-SG-31 says "the row keeps its `{reason}` token". For the kind `failed`, `features/plugin/update.feature` reads `network error`. The scenario pins whatever the classifier gives for `no-stderr` and does not say why.

**Fix:** Confirm with the reason ladder that a `no-stderr` install has no reason. Name the rule in the feature description, or pin the reason the ladder should give.

---

_Reviewed: 2026-11-29T00:44:26Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
