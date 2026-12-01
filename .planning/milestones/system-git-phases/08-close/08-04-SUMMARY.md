---
phase: 08-close
plan: 04
subsystem: docs
tags: [system-git, close, readme, changelog, sg-cls-03, ssh, https, environment-variables]
plan_base: c0cd085f8070a51b88cfd42b37cc15e875f3c180
plan_head_before: c0cd085f8070a51b88cfd42b37cc15e875f3c180
plan_head_after: 48547ae91f53578a4a865df7fbf5869cd24b91a4

requires:
  - phase: 08-close
    provides: D-CLS-07 to D-CLS-12 decisions in 08-CONTEXT.md
provides:
  - README.md and README.es.md state the git prerequisite, the GitHub transport rules, and one list of the git environment variables
  - the CHANGELOG system-git entry leads with the system git and lists the user-visible transport changes
affects: [08-06]

actuals:
  tokens: 4200
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - README.md
    - README.es.md
    - CHANGELOG.md

key-decisions:
  - "The README names git 2.25 or newer, as D-SG-06 records, and no other floor."
  - "The CRLF hash-version question is settled by measurement: no CHANGELOG note."

requirements-completed: [SG-CLS-03]

coverage:
  - id: D1
    description: "Both READMEs say git is required for git sources, name git 2.25, and name the {git missing} failure"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "awk '/^## Prerequisites/,/^### Git authentication/' README.md | grep -c 'git missing' (1); the same on README.es.md (1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Both READMEs hold the GitHub transport paragraph and the eight-variable Environment variables list, with matching headings"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "the plan's Task 2 verify command: 8 variables in each Git authentication area, 25 headings in each README"
        status: pass
    human_judgment: false
  - id: D3
    description: "The CHANGELOG system-git entry leads with the system git and carries the transport sub-bullets"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "the plan's Task 3 verify command and scratch script verify3.sh: all seven tokens present, no bullet over 40 words, no semicolon, no PR number"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Spanish text is a faithful translation of the new English text"
    requirement: SG-CLS-03
    verification: []
    human_judgment: true
    rationale: "Translation fidelity is a judgment a script cannot make; variable names, values, paths, and links were kept identical by construction."

duration: 4min
completed: 2026-11-30
status: complete
---

# Phase 08 Plan 04: README and CHANGELOG for the system git Summary

**Both READMEs now require git on the PATH for git sources, explain how a GitHub source picks SSH or HTTPS, and list the eight git variables, and the CHANGELOG entry leads with the system git and the end of the bundled `isomorphic-git`.**

## Performance

- **Duration:** 4 min
- **Started:** 2026-11-30T10:55:12Z
- **Completed:** 2026-11-30T10:58:39Z (SUMMARY commit follows)
- **Tasks:** 3
- **Files modified:** 3

## Accomplishments

- A Git bullet in `## Prerequisites` and `## Requisitos previos`: git 2.25 or newer on the `PATH`, the source kinds that need it, the sources that do not, and `{git missing}`.
- One paragraph in `### Git authentication` for GitHub `owner/repo` plugin clones (SSH, the off-Windows HTTPS-first exception, the Windows order, tag reads, what forces HTTPS), linking to `docs/env-vars.md#variables-that-choose-the-github-transport`.
- A `#### Environment variables` subsection (`#### Variables de entorno` in Spanish) with one bullet per variable, in the plan's order.
- The CHANGELOG entry has a new top line, and the old top line is now its first sub-bullet, unchanged. Seven transport sub-bullets sit between them. The entry holds no PR number and no credit.

## PLAN_BASE

`PLAN_BASE=c0cd085f8070a51b88cfd42b37cc15e875f3c180` (the worktree base). The three task commits are the only commits since it: `git rev-list --count` gives 3.

## Task Commits

1. **Task 1: git requirement in both READMEs, CHANGELOG lead line** - `033b404` (docs)
2. **Task 2: transport rules and environment variables list** - `de0b9cf` (docs)
3. **Task 3: CHANGELOG transport sub-bullets** - `48547ae` (docs)

Every README commit holds both READMEs (`same` printed by the acceptance check), and the READMEs have 25 headings each.

## D-CLS-07 version check

The plan's planning-time result was kept as the orchestrator decided. The newest option any git command needs is `--end-of-options` (git 2.24). Every other option is older than 2.24. The settings newer than 2.24 only harden git, and an older git ignores them. LTS references: Ubuntu 20.04 ships 2.25.1, Ubuntu 22.04 2.34.1, Debian 12 2.39, RHEL 9 2.43, macOS Command Line Tools 2.39 or newer. The README names **git 2.25 or newer**, as D-SG-06 records, and no other version floor. It adds no line about the November 2026 advisories (window 144 stays open). The `features/marketplace/without-git.feature` and `features/plugin/without-git.feature` scenarios confirm the "needs no git" claims: dir, file, and hosted marketplaces add, and a plugin of a local marketplace installs, with no git on the `PATH`.

## D-CLS-08 variable classification

In the list (eight variables, seven bullets, the ssh pair in one bullet): `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`, `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`, `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, `PI_CLAUDE_MARKETPLACE_DEBUG`, `GIT_ALLOW_PROTOCOL`, `GIT_SSH_COMMAND`, `GIT_SSH`.

Read but left out:

| Variable | Why left out |
| --- | --- |
| `GIT_SSH_VARIANT` | Kept when the user sets it (D-SG-08); no effect for a user to choose |
| `DEVELOPER_DIR` | macOS git detection (D-SG-04) |
| `PATH` | Where the extension finds git and ssh; not a git setting |
| Repository-location variables the hardened environment removes | The extension removes them; a user cannot set them to any effect |
| `PI_SUBAGENT_CHILD`, `PI_SUBAGENT_PARENT_SESSION` | Set by pi-subagents |
| `DISABLE_UPDATES`, `DISABLE_AUTOUPDATER`, `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`, `FORCE_AUTOUPDATE_PLUGINS`, `PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` | Background update variables, documented in `docs/env-vars.md` |
| `CLAUDE_CONFIG_DIR` | Import |
| `PI_CODING_AGENT_DIR` | Pi's own |
| `CLAUDE_CODE_GIT_BASH_PATH`, `CLAUDE_CODE_USE_POWERSHELL_TOOL` | The hook prompt shell |
| Variables the extension sets for plugin components | Set by the extension, not read |

## D-CLS-09 check (D-SG-17 to D-SG-24 against the README)

| Decision | What the README said before | Gap or none | Action |
| --- | --- | --- | --- |
| D-SG-17 (git address forms) | Marketplace reference: scp-style add, no `ssh://` on the command line | Prerequisites did not name SSH addresses or `git-subdir` | Prerequisites bullet names them; CHANGELOG bullets cover SSH and `http://` |
| D-SG-18 (plugin clone transport, Windows order) | Nothing for plugins | Gap | New paragraph in Git authentication |
| D-SG-19 (`update`, `reinstall`, dependency moves) | Nothing | Gap | One sentence in the new paragraph |
| D-SG-20 (tag reads over SSH, one HTTPS retry) | Nothing | Gap | Two sentences in the new paragraph |
| D-SG-21 (base override covers SSH forms) | Nothing | Gap | `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` bullet |
| D-SG-22 (clone note line) | None needed: the result line explains itself | None | CHANGELOG bullet only |
| D-SG-23 (case folding) | None needed | None | None |
| D-SG-24 (`PREFER_HTTPS`) | Marketplace sentence (line 309) | Plugin side and the SSH-address exception missing | Paragraph and variable bullet |

## D-CLS-10 check (Tokens from an earlier release against D-SG-27 to D-SG-30)

| Decision | README text | Result |
| --- | --- | --- |
| D-SG-27 (no sign-in) | "The extension never asks you to sign in" and the earlier-release lead | Matches |
| D-SG-28 (token stays, never deleted, removal by `git credential reject` with the old username or the keychain app) | Same facts, same command | Matches |
| D-SG-29 (GitLab token expires in about two hours; `glab auth setup-git`, Git Credential Manager, or an ssh key) | Same facts | Matches |
| D-SG-30 | No README text needed | None |

No change to `#### Tokens from an earlier release` or `### Git submodules`.

## D-SG-12 measurement (CRLF and the hash version)

Script: `/tmp/claude-0/-home-user-pi-claude-marketplace/f641c099-e3f5-563d-9ac5-9922f1b9e06a/scratchpad/exec-08-04/crlf-measure.sh`, run outside the repository. It builds a repository of three LF text files, makes a plain clone (`git -c core.autocrlf=false clone`) and a `git -c core.autocrlf=true clone`, and runs `computeHashVersion` from `extensions/pi-claude-marketplace/domain/version.ts` on both.

```text
plain a.txt CR count: 0
crlf  a.txt CR count: 3
plain hash-e07656bdbb85
crlf  hash-e07656bdbb85
```

The second clone checked out CRLF (3 carriage returns in `a.txt`) and both clones gave the same hash version. Conclusion: the hash version collapses CRLF to LF, so the CHANGELOG carries no CRLF note. Plan 08-06 records the outcome in the D-SG-12 row.

## Decisions Made

- The "a source that you write as an SSH address still clones as written" sentence applies to `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` only. The plan's interfaces block attached it to both D-SG-21 and D-SG-24, but D-SG-21 says the base override sends the SSH spellings to the base. The README paragraph keeps the sentence with `PREFER_HTTPS`, and the `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` bullet says "SSH addresses included".
- Task 1's tracer gate: in auto mode the `<verify>` was rerun end-to-end (hooks pass, three acceptance greps pass) before expansion.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. The plan has no TDD tasks. No test files changed. `npm run check` was not run, by instruction: the orchestrator runs it at the wave gate, and none of the three files is a build input.

## Orchestrator actions

None. The plan has no `gsd-tools windows append` step.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

Threat register check: T-08-07 (the variables list names variables and their on values only; no token or token-shaped example; the debug entry says no line shows a password or a token). T-08-08 (the `GIT_ALLOW_PROTOCOL` entry says the extension blocks every listed protocol the user leaves out and advises no wider list; the submodule CVE note is unchanged). T-08-SC (no package added, removed, or upgraded).

## Known Stubs

None.

## Self-Check: PASSED

- `README.md`, `README.es.md`, `CHANGELOG.md`: FOUND and modified.
- Commits `033b404`, `de0b9cf`, `48547ae`: reachable from HEAD.
- All Task 1, 2, and 3 acceptance greps pass. Pre-commit (text hooks) passed on every commit.
