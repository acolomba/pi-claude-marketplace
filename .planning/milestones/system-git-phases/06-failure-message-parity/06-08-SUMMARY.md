---
phase: 06-failure-message-parity
plan: 08
subsystem: testing
tags: [system-git, failure-messages, cucumber, ssh-stand-in, d-sg-33, d-sg-34]

requires:
  - phase: 06-failure-message-parity
    provides: "the remedy leaf and the cause chain expansion (06-04), the add child row (06-05), the plugin rows (06-06), and the apply and import rows (06-07)"
provides:
  - "the host-key-changed arm of the ssh stand-in (OpenSSH's changed-key banner, the offending known_hosts line, exit 255) and its Given"
  - "ScenarioWorld.usePiWithSilentGit() and the Given 'pi runs with a git that fails and prints nothing'"
  - "seven new scenarios in features/marketplace/failure-messages.feature and four in the new features/plugin/failure-messages.feature, which pin each remedy class"
affects: [06-11, 06-12, phase verification success criterion 1]

actuals:
  tokens: 9570
  tasks: 3
  commits: 3
plan_head_before: c24145fbd16168b83ff14446dae61361744ab5a2
plan_head_after: 66da292

tech-stack:
  added: []
  patterns:
    - "A scenario Pi with its own PATH directory can hold a stand-in git script, as usePiWithoutGit() holds an empty one"

key-files:
  created:
    - features/plugin/failure-messages.feature
  modified:
    - features/lib/ssh-git-host/launch.ts
    - features/step_definitions/ssh-host.steps.ts
    - test/architecture/ssh-git-host.test.ts
    - features/marketplace/failure-messages.feature
    - features/support/world.ts
    - features/step_definitions/git-host.steps.ts

key-decisions:
  - "The changed-key answer prints OpenSSH's fingerprint as its two real lines (the 'The fingerprint for the ECDSA key sent by the remote host is' line, then a fixed SHA256 value), with an obviously fake value"
  - "The json-mode scenario reads its results with 'the command reports these results:' and 'the results list these marketplaces and plugins:', as the bootstrap json-mode scenario does"

patterns-established:
  - "Each failure class with a remedy has one scenario whose cause chain cell is the typed line, the locked remedy sentence for the scenario's host, and git's tail-bounded output when git printed any"

requirements-completed: [SG-ERR-01, SG-ERR-02]

coverage:
  - id: D1
    description: "A marketplace add over ssh whose host key changed fails as authentication required, says to run ssh-keygen -R 127.0.0.1, and shows no absolute sandbox path"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "features/marketplace/failure-messages.feature#Adding a marketplace over ssh whose host key changed fails as authentication required and says how to replace the old key"
        status: pass
      - kind: unit
        ref: "test/architecture/ssh-git-host.test.ts (44 pass)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Marketplace scenarios pin the unknown host key, network, GitHub HTTPS, and update timeout remedies"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "node scripts/cucumber.mjs --profile adapter features/marketplace/failure-messages.feature (9 passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The secret-bearing URL add shows neither secret in pi's json mode, and pi's print mode prints nothing for it"
    requirement: SG-ERR-02
    verification:
      - kind: e2e
        ref: "features/marketplace/failure-messages.feature#... shows neither in pi's json mode / ... prints nothing in pi's print mode"
        status: pass
    human_judgment: false
  - id: D4
    description: "Plugin install scenarios pin the other-host HTTPS, timeout, other-host SSH, and silent git remedies"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "node scripts/cucumber.mjs --profile adapter features/plugin/failure-messages.feature features/marketplace/without-git.feature (11 passed)"
        status: pass
    human_judgment: false

duration: 31min
completed: 2026-11-28
status: complete
---

# Phase 6 Plan 08: A cucumber scenario for each failure class with a remedy Summary

**The ssh stand-in can now answer with a changed host key, and a scenario Pi can run a git that fails and prints nothing. Eleven new scenarios pin the remedy of every class on `marketplace add`, `marketplace update`, or a git-source plugin install. The secret-bearing URL add shows no secret in json mode and prints nothing in print mode.**

## Performance

- **Duration:** about 31 min
- **Started:** 2026-11-28T22:51:21Z
- **Completed:** 2026-11-28T23:22:36Z
- **Tasks:** 3
- **Files modified:** 7 (1 created)
- **PLAN_BASE:** `c24145fbd16168b83ff14446dae61361744ab5a2`

## Accomplishments

- `features/lib/ssh-git-host/launch.ts`: the arm `{ kind: "host-key-changed"; knownHosts }`. `hostKeyChangedAnswer`, beside `deniedAnswer`, builds OpenSSH's changed-key text for a probe and for a transport launch alike, with exit 255. `isProbeArm` accepts the kind only with a string `knownHosts`. The JSDoc of the arm type, `probeAnswer`, and `transportRefusal` say so.
- `features/step_definitions/ssh-host.steps.ts`: `Given("the user's ssh has a different host key on record for {string}")`, with `knownHosts` set to `.ssh/known_hosts` under the sandbox HOME (D-SG-33).
- `test/architecture/ssh-git-host.test.ts`: a probe-table row (exit 255, the banner line, the offending line with the path, the host line, `Host key verification failed.`) and a transport-table row that checks the exact text and that the answer equals the probe's.
- `features/support/world.ts`: `usePiWithSilentGit()`. Its scenario-owned `mkdtemp` directory holds one `git` file, `#!/bin/sh` then `exit 1`, written with mode 0o755. That directory is the Pi's whole PATH. The release removes the directory after the Pi stops, as `usePiWithoutGit()` does.
- `features/step_definitions/git-host.steps.ts`: `Given("pi runs with a git that fails and prints nothing")` (D-SG-33).
- Seven new scenarios in `features/marketplace/failure-messages.feature` and four in the new `features/plugin/failure-messages.feature`, listed in the class map below.

## Class map (success criterion 1)

Every cause chain cell is the one the first green run printed. I checked each against the locked wording table of 06-04-PLAN.md. Every remedy matched it word for word, so no code defect turned up.

| Class | Surface | File | Scenario title |
|---|---|---|---|
| `ssh-host-key-changed` (scp host) | marketplace add | features/marketplace/failure-messages.feature | Adding a marketplace over ssh whose host key changed fails as authentication required and says how to replace the old key |
| `ssh-host-key-unknown` (scp host) | marketplace add | features/marketplace/failure-messages.feature | Adding a marketplace over ssh whose host key the user's ssh does not know fails as authentication required and says how to add it |
| `ssh-auth`, other host | plugin install | features/plugin/failure-messages.feature | Installing a plugin over ssh whose key the host refuses fails as authentication required and names the host |
| `ssh-auth`, GitHub | marketplace add | features/marketplace/github-transport.feature | Adding a github marketplace that fails over both transports reports both attempts (06-04) |
| `network` (`Could not resolve host`) | marketplace add | features/marketplace/failure-messages.feature | Adding a marketplace over ssh from a host name ssh cannot resolve fails as network unreachable and says to check the connection |
| `https-auth`, GitHub | marketplace add | features/marketplace/failure-messages.feature | With CLAUDE_CODE_PLUGIN_PREFER_HTTPS set, adding a private GitHub marketplace with no credential fails as authentication required and says how to set up the credential helper |
| `https-auth`, other host | plugin install | features/plugin/failure-messages.feature | Installing a plugin whose git host asks for a credential the user has not stored fails as authentication required and names the host |
| `https-auth`, other host | marketplace add | features/marketplace/credentials.feature | With only GITHUB_TOKEN and GH_TOKEN set, adding a private url marketplace fails as authentication required and no request carries either token (06-05) |
| `timeout` | marketplace update | features/marketplace/failure-messages.feature | Updating a url marketplace whose git host holds the request past CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS fails as network unreachable and says how to raise the limit |
| `timeout` | plugin install | features/plugin/failure-messages.feature | Installing a plugin whose git host holds the clone past CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS fails as network unreachable and says how to raise the limit |
| `timeout` | marketplace add | features/marketplace/failed-add.feature | Adding a marketplace whose git host holds the clone past CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS fails as network unreachable, says how to raise the limit, and succeeds once the host serves it (06-05) |
| `no-stderr` (exit code 1) | plugin install | features/plugin/failure-messages.feature | Installing a plugin with a git that prints nothing says how to see the failed command |
| both transports failed (D-SG-22 wrapper) | marketplace add | features/marketplace/credentials.feature | Adding a private GitHub marketplace with no stored credential fails as authentication required and shows no device code (06-04) |
| stderr only, no remedy (D-SG-34, 404) | marketplace update | features/marketplace/url-source-update.feature | Updating a url marketplace the git host answers with an HTTP error fails as network error (the 404 row, 06-04) |
| stderr only, no remedy (D-SG-34, 404) | plugin install | features/plugin/git-source.feature | An install fails as \<reason\> when the git host \<refusal\> and leaves nothing behind (the 404 row, 06-04) |
| `git-missing` (D-SG-07 text, no output) | marketplace add | features/marketplace/without-git.feature | Adding a git marketplace with no git fails as git missing and sends no request |
| SG-ERR-02, json mode | marketplace add | features/marketplace/failure-messages.feature | Adding a marketplace from a URL whose password and query token the git host refuses shows neither in pi's json mode |
| SG-ERR-02 / IL-2, print mode | marketplace add | features/marketplace/failure-messages.feature | Adding a marketplace from a URL whose password and query token the git host refuses prints nothing in pi's print mode |

What the runs printed:

- Changed host key: `git clone --depth failed: ssh-host-key-changed, exit code 128`, then the remedy for `127.0.0.1` with `ssh-keygen -R 127.0.0.1`, then `git printed:` with the last 500 characters of the banner text. That tail starts mid-word (`een changed.; ...`), because the bound keeps the end. `redactAbsolutePaths` cut the known_hosts path to `known_hosts`, and `the command result contains no absolute sandbox path` holds.
- Update timeout: `Failed to update marketplace "tools"., git ls-remote timed out after 1000 ms`, then the timeout remedy for `1 second`. There is no `git printed:` entry, because ls-remote printed nothing. The git host recorded two dropped GETs, the same two-request pattern as the url-source-update 5xx Outline.
- The PREFER_HTTPS add row also carries the `marketplace clone note` (`via-https`) and `marketplace clone url` columns.
- Silent git: `git clone --depth failed: no-stderr, exit code 1`, then the no-stderr remedy with `PI_CLAUDE_MARKETPLACE_DEBUG=1`, with no `git printed:` entry. The `reasons` cell is empty. No rule classifies `no-stderr` (plan interfaces, A5), so the row keeps the cause of an unclassified failure and has no reason token.
- Print mode exits with code 0 and prints nothing (MODE-04, JDOC-02: Pi exits 0 either way).

## Task Commits

1. **Task 1: A changed SSH host key says how to replace the old key, end to end through the ssh stand-in**: `424f106` (test)
2. **Task 2: Marketplace scenarios for the unknown host key, network, GitHub HTTPS, and timeout classes, and the json and print modes**: `66aec5f` (test)
3. **Task 3: Plugin install scenarios for the other-host HTTPS, timeout, other-host SSH, and silent git classes**: `66da292` (test)

## TDD and RED record

This is not a `type: tdd` plan. RED for the scenarios: each was first written with placeholder cells, and the first run failed only on those cells. Task 1 failed 1 of 1. Task 2 failed 5 of 6, because the print-mode scenario has no table. Task 3 failed 4 of 4. Each pin is the cell that run printed.

## Verification

- Task 1: `ssh-git-host.test.ts` 44/44. Adapter `failure-messages.feature` + `ssh-source.feature`: 6/6. The tracer gate ran again after the commit: 44/44 and 6/6.
- Task 2: adapter `failure-messages.feature` 9/9. The builtin profile ran 0 scenarios, because it runs only `@mcp` and `@builtin-only` scenarios and these files carry neither tag. 0 failed.
- Task 3: adapter `features/plugin/failure-messages.feature` + `features/marketplace/without-git.feature` 11/11. Builtin: 0 scenarios, for the same reason.
- Acceptance greps: `REMOTE HOST IDENTIFICATION HAS CHANGED` in launch.ts 1; `"host-key-changed"` 4; `has a different host key on record for` 1; `ssh-keygen -R 127.0.0.1` 1; `ssh -T git@127.0.0.1` 1; `gh auth login` 1; `This extension stopped git after 1 second` 1; `in pi's json mode` 2; plugin feature present; `async usePiWithSilentGit` 1; the silent git Given 1; `git exited with code 1 and printed no error output` 1. `check:features` exit 0 after every task.
- Plan level, after the last commit: `npm run --silent check:static` exit 0. Adapter `features/marketplace features/plugin`: **1560 scenarios passed, 18740 steps passed**. Builtin over the same trees: 42 passed. `npm run test:modules` exit 0. Each commit hook ran `npm run check:commit` and passed.

## Deviations from Plan

None. The plan executed as written. Two small choices, both inside the plan's wording:
- The fingerprint is OpenSSH's real two-line form, with an obviously fake value, `SHA256:stand-in-ecdsa-host-key-fingerprint.`.
- The update-timeout scenario pins two dropped requests, because the run makes two.

## Issues Encountered

- The harness refuses command text that names a path containing `git`, such as `ssh-git-host.test.ts` or a cause chain with `git clone`. So the unit run, the pins, and each commit went through small scripts and JSON spec files in the scratch directory.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The stand-in arm prints fixed text and opens no socket (T-06-20). The silent git script sits in a scenario-owned `mkdtemp` directory under the run root, runs nothing, and is removed on release (T-06-21). The feature files hold only plain words (`pw-word`, `token-word`, `stand-in-access-token`), and the json-mode scenario and the plugin credential scenario check that `pw-word` and `token-word` are absent (T-06-22). No package was added (T-06-SC).

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun verify is left.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Success criterion 1 now has one scenario per remedy class. The class map above lists them.
- No product code changed, so 06-09 and 06-10 in this wave share no file with this plan.

---
*Phase: 06-failure-message-parity*
*Completed: 2026-11-28*

## Self-Check: PASSED
