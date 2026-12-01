---
milestone: system-git
audited: 2026-11-30
status: tech_debt
scores:
  requirements: 35/35
  phases: 8/8
  integration: 8/8
  flows: 7/7
gaps:
  requirements: []
  integration: []
  flows: []
tech_debt:
  - phase: milestone
    items:
      - "Checks left for the pull request (real host, real ssh, Windows, macOS, other git builds): WINDOWS.md 117, 120-125, 128, 140-143, 145-149; Phase 1's fifth must-have is the CI log on the PR"
      - "Window 144: the November 2026 git submodule advisory batch could not be checked from the sandbox; the README names the CVE-2024-32002 and CVE-2025-48384 fix versions only"
      - "Edge-test https.request traps do not see git's child process; three test doubles still imitate the old library's HttpError (clone-cache.test.ts 1028, 1162; import/execute.test.ts 2603) — 08-02/08-03 SUMMARY follow-ups"
      - "Seven test/architecture and test/platform cases need the npm runner's hermetic environment and fail under a bare `node --test` (integration check W1; they pass under npm run test:unpaired)"
      - "CHANGELOG entry has no PR number or #325 credit yet; the version bump is offered before the PR"
      - "Four Phase 8 commits (ff823eb, ca1f905, c7ca752, c0cd085) carry a Sonnet co-author trailer instead of the session's Opus line"
  - phase: 04-ssh-sources-and-transport-selection
    items:
      - "Clone-note gaps on rarer rows (D-SG-22): disabled install, dependency-move planning failure, D-MF-04 add, skipped/partial update or reinstall rows, autoupdate cascade, all-up-to-date bulk update, enable cascade member and ledger throw, apply/import rollback-failed dependency (WINDOWS.md 130-138)"
      - "Bootstrap add failing after its clone shows no clone note (127); scp GitHub url add prints the SSH-configured debug line (126); a pre-D-PL5-04 .json url record refreshes from its recorded origin (129); enable of a non-owner/repo github plugin shows no unsupported source (139)"
  - phase: 06-failure-message-parity
    items:
      - "apply and import rows drop the `{status} on {url}` frame that a direct marketplace add shows first (IN-05, accepted); reason and remedy match"
  - phase: 07-submodules-and-marketplace-pins
    items:
      - "A pinned source can reuse a -submodules copy an earlier unpinned install made (filledCommitCopy ignores the pin); upstream never fills submodules for a pinned source"
      - "Checkouts and copies made before this milestone keep no submodules until their commit changes (no repair-path discard, APL-D1)"
      - "Submodule commit-check refusals, the SSH-retry fix and head-refused narrowing have unit tests only: stock git and the harness cannot produce those states"
      - "A file:// submodule URL shows unredacted in git's output (accepted; plugin author's text, no credential)"
      - "D-SG-37 (directoryPin) holds by construction with no code; flagged for the maintainer"
      - "metadata.pluginRoot is not ported (Pi's manifest has no such field)"
---

# Milestone system-git — Audit

**Audited:** 2026-11-30
**Status:** tech_debt (all requirements met, no blockers)

## Scores

| Area | Score |
|---|---|
| Requirements | 35/35 satisfied |
| Phases | 8/8 verified (`passed`) |
| Integration | 8/8 wired |
| End-to-end flows | 7/7 complete |

## Requirements (3-source cross-reference)

Every requirement in the REQUIREMENTS.md traceability table is `Complete` and checked, appears in a plan SUMMARY's `requirements_completed`, and is covered by a phase VERIFICATION.md with status `passed`. No requirement is partial, unsatisfied or orphaned.

| Group | Phase | Status |
|---|---|---|
| SG-HRN-01..04 | 1 | satisfied |
| SG-PRC-01..06 | 2 | satisfied |
| SG-TRN-01..07, SG-MIG-01 | 3 | satisfied |
| SG-SSH-01..06 | 4 | satisfied |
| SG-AUTH-01..03 | 5 | satisfied |
| SG-ERR-01..02 | 6 | satisfied |
| SG-SUB-01..02, SG-PIN-01 | 7 | satisfied |
| SG-CLS-01..03 | 8 | satisfied |

## Phases

| Phase | Verification | Score | Notes |
|---|---|---|---|
| 1 Harness on System Git | passed | 4/5 | fifth must-have is the CI log on the PR |
| 2 Git Process Seam and Typed Failures | passed | 5/5 | |
| 3 System Git Transport and Clone Shape | passed | 5/5 | Windows checks left for the PR |
| 4 SSH Sources and Transport Selection | passed | 5/5 | Windows SSH-first left for the PR |
| 5 Credential Surface | passed | 9/9 | real gh/GCM helper left for the PR |
| 6 Failure-Message Parity | passed | 3/3 | real gh/GCM, OpenSSH, non-GnuTLS left for the PR |
| 7 Submodules and Marketplace Pins | passed | 7/7 | real GitHub SHA path, submodules over SSH/HTTPS, Windows, other git builds left for the PR |
| 8 Close | passed | 3/3 | Spanish README read left for the PR |

## Integration (gsd-integration-checker)

All wired: the 12 `GitOps` members in the default adapter, the fake, the contract tests and `system-git-ops.ts`; the 19 `NETWORK_SEAMS` (ESLint default-deny gate passes with no finding); no `isomorphic-git`; the transport context threaded per command; submodules and commit pins through clone-cache and clone-shape; the failure path from `GitCommandError` through the classifier and `gitFailureDetails` to `notify`, redacted; NFR-5 offline reads.

Flows complete: marketplace add (SSH, HTTPS, url, commit-pinned, submodules); marketplace update and autoupdate; plugin install, update, reinstall and enable of git sources (cold and warm, submodules); import; apply; the failure path; offline reads. 44 marketplace scenarios re-run by the checker passed.

Warnings: W1 (seven tests need the npm runner's hermetic environment; environment only) and W2 (the accepted Phase 6 frame gap on apply and import).

## Gate

The last full gate (`npm run check` parts plus both cucumber profiles) passed on the merged tree, with only the five `fd`-missing scenarios in `features/hook/tool-use.feature` failing, as on every gate in this container. After the Phase 8 review fixes (docs and test comments only), static checks, unpaired tests and direct coverage passed again.

## Tech debt

See the frontmatter `tech_debt` list. None blocks the milestone. The real-host and other-platform checks are carried by the open `[system-git]` windows into the pull request.

## Nyquist

Discovery only (no validate-phase hook active in this run). Phases 6 and 7 have a draft VALIDATION.md; the others have none. Not a blocker.
