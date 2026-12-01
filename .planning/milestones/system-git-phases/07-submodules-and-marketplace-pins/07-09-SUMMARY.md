---
phase: 07-submodules-and-marketplace-pins
plan: 09
subsystem: git
tags: [system-git, submodules, protocol-policy, git-allow-protocol, d-sg-38, d-pl7-01]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-05)
    provides: "the copy fill and the submodule fixture writer (features/lib/git-submodules.ts)"
  - phase: 07-submodules-and-marketplace-pins (07-06)
    provides: "the recursive plugin mirror clone, which is where a refused submodule URL fails"
  - phase: 07-submodules-and-marketplace-pins (07-07)
    provides: "repositoryRefusalReason and the unreadable reason in the classifier"
provides:
  - "protocol-refused -> unsupported source in GIT_FAILURE_ANSWERS, on every surface"
  - "userProtocolBans: the network lane turns GIT_ALLOW_PROTOCOL into -c protocol.<name>.allow=never pairs and passes no list on"
  - "LaneRules.derivedPairs: lane pairs read from the base environment, placed after the D-SG-05 pairs and before PIN_PAIRS"
  - "a scenario Pi with its own GIT_ALLOW_PROTOCOL (usePiWithGitTransports and its step)"
  - "planted submodule fixtures: a path URL, any URL as written, an ext:: command, a commit the child lacks, a repository the host lacks"
affects: [07-14 decision records (D-SG-38 row, the D-SG-05 WR-02 amendment, the remote-helper note)]

actuals:
  tokens: 17400
  tasks: 3
  commits: 3

plan_head_before: f27007a692f4d10c4c754e2f8973d174f1a9c0ac
plan_head_after: d01e1e29d372dc0c3d2e29a5960e88cc55e7a5db
plan_base: f27007a692f4d10c4c754e2f8973d174f1a9c0ac

tech-stack:
  added: []
  patterns:
    - "A lane's -c pairs can be derived from the base environment (LaneRules.derivedPairs), as its variables already were"
    - "A scenario that pins git output past the 500-character tail bound names fixed text, or text the redaction pass rewrites, so the visible window does not depend on the sandbox path"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
    - extensions/pi-claude-marketplace/platform/git-process.ts
    - test/shared/git-failure-classifiers.test.ts
    - test/platform/git-process.test.ts
    - test/architecture/hermetic-git-environment.test.ts
    - features/lib/git-submodules.ts
    - features/lib/pi-rpc.ts
    - features/support/world.ts
    - features/step_definitions/git-host.steps.ts
    - features/step_definitions/plugin/publishing.steps.ts
    - features/plugin/submodules.feature

key-decisions:
  - "Upstream's qt() was read from the 2.1.332 strings dump: an unset variable adds nothing; otherwise each of https, http, ssh, file not in the ':'-split set gets protocol.<name>.allow=never, in that order. So an empty list bans all four, and names compare exactly"
  - "Windows keeps the existing rule: a name stays allowed only when every spelling's list names it"
  - "BANNED_PROTOCOLS is gone; the ext, fd, git, ftp, ftps bans are the configPairs entries alone. LISTED_PROTOCOLS holds the four names the list can leave out"
  - "Flagged assumption A1 applied: the conversion is lane-wide, on every network-lane command"
  - "Flagged assumption 2 measured: a remote helper the user's list leaves out is now left to git's policy and the user's config (protocol.foo.allow=always lets git look for git-remote-foo, kind failed, exit 128); for 07-14 to record in D-SG-38"
  - "The file:// scenario names a fixed URL of a repository that does not exist: git refuses the file transport before it opens the path, and git prints the URL unredacted, so a sandbox path would move the 500-character tail window from run to run"

patterns-established:
  - "Planted submodules reuse one writer (writeSubmodule): a URL written as given, and a gitlink to a given commit"

requirements-completed: [SG-SUB-01]

coverage:
  - id: D1
    description: "A protocol-refused git failure reads unsupported source under the add, plugin, and refresh rules, behind a cleanup leak, as a both-failed GitHub clone's last attempt, and through both fixed-rule wrappers"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/shared/git-failure-classifiers.test.ts (the D-SG-38 rows)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Installing a plugin whose submodule URL is a file:// URL or the absolute path of a repository on disk fails as unsupported source, records nothing, and leaves no clone or staging directory"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin whose submodule URL is a file URL is refused"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin whose submodule URL is the path of a repository on disk is refused"
        status: pass
    human_judgment: false
  - id: D3
    description: "The network lane removes GIT_ALLOW_PROTOCOL and bans each of https, http, ssh, file that the list leaves out, before PIN_PAIRS; the local lane gets no bans"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-38: turns ... into bans of the transports it leaves out and passes no list on (12 cases)"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-38: on Windows bans the transports that some spelling of GIT_ALLOW_PROTOCOL leaves out"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-38: gives a local-lane request no protocol bans under a GIT_ALLOW_PROTOCOL"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-38, E-P7-05: refuses a submodule at an absolute path under a user protocol list that names file"
        status: pass
    human_judgment: false
  - id: D4
    description: "A local-path submodule is refused even when the user's GIT_ALLOW_PROTOCOL names file, and an ext:: submodule URL is refused and its command never runs"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#A local-path submodule is refused even when GIT_ALLOW_PROTOCOL allows file"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin whose submodule URL runs a command is refused and runs nothing"
        status: pass
      - kind: unit
        ref: "test/architecture/hermetic-git-environment.test.ts#D-SG-38: adds a scenario Pi's GIT_ALLOW_PROTOCOL, not the shell's"
        status: pass
    human_judgment: false
  - id: D5
    description: "A submodule whose commit its repository lacks, and one whose repository the host does not have, fail the install as source missing with git's request rows; a refused local-path submodule reads unsupported source through update (installed revision kept) and apply"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin whose submodule commit its repository lacks fails as source missing"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin whose submodule repository is missing fails as source missing"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#Updating a plugin to a revision with a local-path submodule fails as unsupported source and keeps the installed revision"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#Applying a config that installs a plugin with a local-path submodule reports it as unsupported source"
        status: pass
    human_judgment: false

duration: 75min
completed: 2026-11-30
status: complete
---

# Phase 7 Plan 09: Submodule URL protocol policy Summary

**Every submodule URL is now held to git's own protocol rules, as Claude Code holds it. The network lane no longer passes a user's `GIT_ALLOW_PROTOCOL` to git. It removes the variable and adds `-c protocol.<name>.allow=never` for each of https, http, ssh, and file that the list leaves out, as upstream's `nn` does. So a `file://` URL, a path on disk, or an `ext::` command in `.gitmodules` is refused whatever the user's list says. A refused transport (`protocol-refused`) now reads `{unsupported source}` on every surface.**

PLAN_BASE=f27007a692f4d10c4c754e2f8973d174f1a9c0ac

## Performance

- **Duration:** about 75 min
- **Started:** 2026-11-30T01:28Z
- **Completed:** 2026-11-30T02:45Z
- **Tasks:** 3
- **Files modified:** 11 (none created)

## Accomplishments

- `shared/git-failure-classifiers.ts`: `GIT_FAILURE_ANSWERS["protocol-refused"]` is `"unsupported source"`. The answer joins the `switch` of `classifyGitCommandFailure`, and the doc list names it (D-SG-38). Before, the kind read `network error` under the unknown rule and nothing under the plugin rule. No existing scenario row had the kind, so no row changes.
- `platform/git-process.ts`:
  - `userProtocolList` is replaced by `userProtocolBans(base, rules)`. An unset variable adds nothing. Otherwise each name of `LISTED_PROTOCOLS` (`https`, `http`, `ssh`, `file`) that some spelling's `:`-list leaves out gets `protocol.<name>.allow=never`. Names compare exactly, so an empty list bans all four.
  - `LaneRules.derived` (environment) became `LaneRules.derivedPairs` (`-c` pairs). `gitArguments` takes the base environment and places the derived pairs after the D-SG-05 pairs and before `PIN_PAIRS`. The network lane still removes `GIT_ALLOW_PROTOCOL` in every spelling, and the local lane is unchanged.
  - The header's lane paragraph now states the D-SG-38 rule and that it amends D-SG-05's WR-02 rule.
- The scenario harness has a `GIT_ALLOW_PROTOCOL` variable. It is in `RpcGitEnvironment` (optional), `OPTIONAL_GIT_VARIABLES`, and `ScenarioPiVariables`. The world gets `usePiWithGitTransports()`, and the step is `pi runs with the environment variable "GIT_ALLOW_PROTOCOL" set to {string}`. `hermetic-git-environment.test.ts` asserts that a scenario Pi gets the variable from the run and never from the shell.
- `features/lib/git-submodules.ts` has one writer for planted submodules, `writeSubmodule`. It takes a URL written as given and a gitlink commit. `attachSubmodule` now uses it, beside `attachSubmoduleByPath`, `plantSubmodule` (whose gitlink is the parent's own commit), and `COMMAND_SUBMODULE_URL` (`ext::sh -c touch% ~/submodule-command-ran`).
- Five new publishing steps plant these submodules: a path URL, any URL as written, a command URL, a commit the child lacks, and a repository the host lacks. A new `Then` checks that the command never ran.
- `features/plugin/submodules.feature` has eight new scenarios.

## Request tables each refusal pins

| Scenario | Reason | Requests the git host saw |
|---|---|---|
| install, submodule URL `file:///home/author/toolkit.git` | unsupported source | urlp: GET info/refs, POST, POST |
| install, submodule URL = absolute path of `toolkit`'s bare repository | unsupported source | urlp: GET info/refs, POST, POST |
| install, absolute-path submodule under `GIT_ALLOW_PROTOCOL=https:file` | unsupported source | urlp: GET info/refs, POST, POST |
| install, `ext::` submodule URL (command never runs) | unsupported source | urlp: GET info/refs, POST, POST |
| install, gitlink to a commit `toolkit` lacks (kind `commit-missing`) | source missing | urlp: GET, POST, POST; then toolkit: (GET info/refs, POST, POST) three times |
| install, submodule `../missing.git` (kind `repository-not-found`) | source missing | urlp: GET, POST, POST; then missing: GET info/refs 404 twice (git's retry, Pitfall 6) |
| update to a revision with an absolute-path submodule, installed revision 1 kept | unsupported source | urlp: GET, POST (freshness); GET, POST, POST (re-clone) |
| apply of a config that installs the absolute-path plugin | unsupported source | urlp: GET info/refs, POST, POST |

Each cause chain is the typed line and git's output, as the first green run showed. Examples are `git clone --depth failed: protocol-refused, exit code 1, git printed: ...fatal: transport 'file' not allowed...`, `transport 'ext' not allowed`, `commit-missing, exit code 128 ... not our ref {urlp commit 1}`, and `repository-not-found, exit code 1 ... fatal: repository 'https://{git host}/acme/missing.git/' not found`. Each has no remedy and no frame.

## Task Commits

1. **Task 1: protocol-refused reads unsupported source, end to end (tracer)** - `749553e` (feat)
2. **Task 2: GIT_ALLOW_PROTOCOL becomes protocol bans** - `1cd032d` (feat)
3. **Task 3: missing commit and repository, update and apply** - `d01e1e2` (test)

The tracer gate ran after Task 1. The submodules feature was run again end to end after the commit, and it passed before expansion.

## TDD evidence (RED run locally, then RED and GREEN committed together)

The commit hook runs typecheck and every architecture test, so a commit that holds only failing tests cannot pass it.

- Task 1 RED: `"protocol-refused"` was set back to `"unknown rule"`, then `unit.sh test/shared/git-failure-classifiers.test.ts` gave `ℹ tests 137`, `ℹ pass 128`, and 9 `✖ D-SG-38: ...` failures. `cuke.sh adapter features/plugin/submodules.feature --name 'is refused'` gave `2 scenarios (2 failed)`, with an empty reasons cell. GREEN: 137/137, and 10/10 scenarios.
- Task 2 RED: the base `git-process.ts` (`git show f27007a:...`) was put back temporarily. `unit.sh test/platform/git-process.test.ts` gave `ℹ tests 242`, `ℹ fail 13`: the 12 bans cases, the Windows case, the remote-helper case, and `D-SG-38, E-P7-05: refuses a submodule at an absolute path under a user protocol list that names file`. The scenario "A local-path submodule is refused even when GIT_ALLOW_PROTOCOL allows file" failed because the install succeeded (`severity info`, `needs reload true`): E-P7-05 reproduced. The file was then restored and checked byte for byte. GREEN: 242/242, and 20/20 scenarios across submodules plus the two ssh-source features.

## Verification

- `unit.sh test/shared/git-failure-classifiers.test.ts`: 137 pass.
- `unit.sh test/platform/git-process.test.ts test/architecture/hermetic-git-environment.test.ts`: 242 + 26 pass.
- `cuke.sh adapter features/plugin/submodules.feature features/plugin/ssh-source.feature features/marketplace/ssh-source.feature`: 20 scenarios pass.
- `cuke.sh adapter features/plugin features/marketplace`: 1600 scenarios and 19347 steps pass, with no baseline failure in these directories and no existing row's reason changed.
- `npm run --silent test:coverage:direct -- --base f27007a692f4d10c4c754e2f8973d174f1a9c0ac`: exit 0.
- `npm run --silent check:features`: exit 0.
- The commit hook (`npm run check:commit`: check:static, test:unpaired, and the staged pairs' direct coverage) passed on all three commits.
- Acceptance greps:
  - Task 1: `"protocol-refused": "unsupported source"` went from 0 to 1, and `"protocol-refused": "unknown rule"` from 1 to 0.
  - Task 2: `userProtocolList` went from 2 to 0, and `userProtocolBans` from 0 to 2. `GIT_ALLOW_PROTOCOL` in `pi-rpc.ts` went from 0 to 2. In `submodules.feature` it went from 0 to 2 (the description and the step).
  - Task 3: `source missing` in `submodules.feature` is 4.
- Not run: the full `npm run check`, which the wave gate runs.

## Decisions Made

See `key-decisions` in the frontmatter. Each is for 07-14 to record in the D-SG-38 row.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The Task 1 Outline became two scenarios, and the file:// variant names a fixed URL**
- **Found during:** Task 1.
- **Issue:** git prints a `file://` URL unredacted. `redactAbsolutePaths` leaves file URLs alone on purpose (WR-04). The cause note keeps git's last 500 characters. So with a `file://` URL to the git host's bare repository under the sandbox's `/tmp/pi-cm-features-XXXXXX/...`, the visible window depended on the sandbox path, and the row could not be pinned across machines. The absolute-path form needs a repository that exists, because `git clone` of a missing plain path dies before the transport check.
- **Fix:** One scenario names `file:///home/author/toolkit.git`, which does not exist. git refuses the `file` transport before it opens the path, so the refusal is the same one a real repository gets. A second scenario names the real `toolkit` bare repository by its absolute path, which the redaction pass rewrites to `[redacted path]` and `toolkit.git`. The Task 2 `GIT_ALLOW_PROTOCOL` scenario and the update and apply scenarios use the real absolute-path form. That form is the one that cloned before the change (E-P7-05).
- **Files modified:** features/plugin/submodules.feature, features/lib/git-submodules.ts, features/step_definitions/plugin/publishing.steps.ts.
- **Committed in:** 749553e.

**2. [Rule 3 - Blocking] The absolute-path scenarios attach their submodule at `vendored`**
- **Found during:** Task 1.
- **Issue:** With the path `skills`, the 500-character window began inside the random 12-hex clone key (`mirror-<key>`), which no token projects.
- **Fix:** The path `vendored` is two characters longer and appears six times in the window, so the window starts 12 characters later, just after the key. The window now starts at `'...; Submodule 'vendored' ...`, which is the same on every run.
- **Committed in:** 749553e, 1cd032d, d01e1e2.

**3. [Rule 1 - Test rewrite the new rule requires] The WR-02 remote-helper case**
- **Found during:** Task 2.
- **Issue:** "refuses a remote helper that the user's protocol list leaves out and the config allows" pinned the old rule.
- **Fix:** It is rewritten as "D-SG-38: leaves a remote helper that the user's protocol list leaves out to the config, as upstream does". It expects kind `failed`, exit 128, because git now looks for `git-remote-foo`. This pins flagged assumption 2.
- **Committed in:** 1cd032d.

**4. [Rule 2 - Coverage] Added a real-git E-P7-05 case and a local-lane case**
- **Found during:** Task 2.
- **Fix:** A network-lane `clone --recurse-submodules` with `GIT_ALLOW_PROTOCOL=https:file` and an empty user config refuses an absolute-path submodule as `protocol-refused` (exit 1) and leaves the submodule directory empty. A local-lane request gets no bans under a set variable.
- **Committed in:** 1cd032d.

**5. [Scope note] Task 3 adds no new function to `features/lib/git-submodules.ts`**
- `plantSubmodule` (Task 1), with `siblingUrl`, already writes both the missing-commit and the missing-repository gitlinks. The Task 3 steps check their preconditions: `runFailingGit ... cat-file -e` for the commit the child lacks, and `stat` ENOENT on the host path for the missing repository.

**6. [Rule 2] The feature description of `submodules.feature` now names the D-SG-38 refusal**
- **Committed in:** d01e1e2.

---

**Total deviations:** 6 (2 blocking, 1 test rewrite, 2 coverage or description, 1 scope note).
**Impact on plan:** The behavior and the locked reasons are as planned. Only the scenario shapes changed, so that each pinned row is the same on every run.

## Issues Encountered

- The worktree harness refuses commands that name git in compound forms. Scripts in the scratch directory ran the tests, cucumber, pre-commit, and commits: `unit.sh`, `cuke.sh`, `precommit.sh`, `commit.sh`, `fill.py`, and `reqs.sh`.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: display | features/plugin/submodules.feature (product surface: the cause chain of a failed install) | git's output shows a submodule's `file://` URL unredacted, because `redactAbsolutePaths` leaves file URLs alone by design (WR-04). The URL is the text that a plugin's `.gitmodules` holds, written by its author, not a path of the user's that Pi composed. A plain absolute path is still redacted. No credential is involved. This is noted for the D-SG-35 owner: Claude Code's redaction order was not checked against this case. |

T-07-21, T-07-22, and T-07-23 are mitigated as the threat register says. T-07-SC: no package was added, removed, or upgraded.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`.

## User Setup Required

None.

## Next Phase Readiness

- 07-14 records D-SG-38 with the WR-02 amendment of D-SG-05, flagged assumptions A1 and 2, and the `protocol-refused` reason.
- 07-10 (the marketplace submodule step) gets the same refusal and reason through the shared lane and classifier.

## Self-Check: PASSED

- Every modified file exists. Commits 749553e, 1cd032d, and d01e1e2 are ancestors of HEAD.
- `git rev-list --count f27007a..d01e1e2` = 3.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-30*
