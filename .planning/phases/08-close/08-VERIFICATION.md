---
phase: 08-close
verified: 2026-11-30T00:00:00Z
status: passed
score: 3/3 must-haves verified
covered_files:
  - ".planning/PROJECT.md"
  - ".planning/phases/08-close/08-01-PLAN.md"
  - ".planning/phases/08-close/08-01-SUMMARY.md"
  - ".planning/phases/08-close/08-02-PLAN.md"
  - ".planning/phases/08-close/08-02-SUMMARY.md"
  - ".planning/phases/08-close/08-03-PLAN.md"
  - ".planning/phases/08-close/08-03-SUMMARY.md"
  - ".planning/phases/08-close/08-04-PLAN.md"
  - ".planning/phases/08-close/08-04-SUMMARY.md"
  - ".planning/phases/08-close/08-05-PLAN.md"
  - ".planning/phases/08-close/08-05-SUMMARY.md"
  - ".planning/phases/08-close/08-06-PLAN.md"
  - ".planning/phases/08-close/08-06-SUMMARY.md"
  - "AGENTS.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "package-lock.json"
  - "package.json"
  - "rule-packs/architecture.json"
covered_digest: "v4:sha256:2b152b6412bfaf1875d26515252940264d8fd842959bc69e3ea19a937c826956"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 8: Close Verification Report

**Phase Goal:** `isomorphic-git` is gone from the project, and PROJECT.md, the READMEs, the codebase docs, and the CHANGELOG describe the system git transport and the decisions the milestone made.
**Verified:** 2026-11-30
**Status:** passed
**Re-verification:** No, initial verification (HEAD ac4ea46, branch features/system-git)

## Goal Achievement

### Observable Truths

| #   | Truth (ROADMAP success criterion) | Status     | Evidence |
| --- | --------------------------------- | ---------- | -------- |
| 1   | SG-CLS-01: `package.json` and `package-lock.json` no longer list `isomorphic-git`; no production, test, script, or `features/` file imports it; `fallow --trace-dependency` is clean; the chokepoint rule is a total ban; `npm run check` passes | VERIFIED | `grep isomorphic package.json package-lock.json` finds nothing. `node_modules/isomorphic-git` is absent. A scan for `from`, `require`, and dynamic `import()` forms of the package over `extensions test scripts features` finds nothing. `npx fallow dead-code --trace-dependency isomorphic-git` prints `UNUSED isomorphic-git (0 import(s))`. `rule-packs/architecture.json` rule `isomorphic-git-chokepoint` is `banned-import` over `extensions/pi-claude-marketplace/**` with no `exclude` key (D-CLS-01). The code diff `1d3cbd8..HEAD` has no non-comment line change except seven `test(...)` titles. Gate evidence is from the orchestrator (see Notes). |
| 2   | SG-CLS-02: PROJECT.md records the D-21 reversal under its own ID, and Constraints and Key Decisions carry each amendment to NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, and the AAP rules, each citing what it amends | VERIFIED | D-SG-01 (PROJECT.md line 2625, "reverses D-21") is the reversal. D-21 row (line 2011) says "Reversed 2026-11-23 by D-SG-01". NFR-5 heading (line 1983) cites D-SG-02, 09, 18, 20, 27, 36, 39, 40, and each of those rows says "amends NFR-5". NFR-10 heading (line 1984) cites D-SG-03, the row says "amends NFR-10", and the bullet text states the user's-git-and-ssh-writes exemption. D-MF-01 (2114) carries "Amended by D-SG-16, D-SG-21, D-SG-27". D-PL8-12 (2262) carries "Amended by D-SG-27". AAP-D1 (2123) carries "Amended by D-SG-27", and D-SG-27 names AAP-D1. D-76-01 is amended by D-SG-17, and the url-source shipped line (1761) cites both ways. NFR-5 text also carries the network-free lane of D-SG-02 (the "Phase 8 adds" promise in the D-SG-02 row is met). |
| 3   | SG-CLS-03: README.md and README.es.md state that git is required, give the SSH and HTTPS rules and the variables the extension reads, and tell Device Flow users what changed; codebase docs and CHANGELOG describe the transport | VERIFIED | See Requirements Coverage and the artifact table. |

**Score:** 3/3 truths verified (0 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `package.json`, `package-lock.json` | No `isomorphic-git` | VERIFIED | No match. |
| `rule-packs/architecture.json` | Total-ban rule | VERIFIED | `isomorphic-git-chokepoint`, message cites D-SG-01 and SG-TRN-01, no exemption. |
| `.planning/PROJECT.md` | Reversal, two-way amendment citations, Current Milestone status | VERIFIED | Counted 40 `D-SG-` rows; every row that says "amends" NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, or AAP-D1 has a matching back-reference. Current Milestone has a dated "Status (2026-11-30)" block listing the version bump, WINDOWS.md checks, PR number and #325 credit, audit and completion, and zero new Sonar issues. It is not archived (D-CLS-06). |
| `AGENTS.md` NFR-5 bullet vs PROJECT.md | Byte-identical | VERIFIED | Compared the two `- **Network policy (NFR-5` lines programmatically: 5717 bytes each, equal. |
| `README.md`, `README.es.md` | Git requirement, GitHub SSH/HTTPS rules, variables, Device Flow | VERIFIED | Prerequisites bullet: Git 2.25 or newer on `PATH`, which sources need it, which need none, `{git missing}`. This matches D-SG-06 and the options in `platform/git.ts` (the newest is `--end-of-options`, git 2.24). "Git authentication" gives the plugin and Windows order, the dependency-tag SSH-then-HTTPS retry, and `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, and it links to `docs/env-vars.md#variables-that-choose-the-github-transport`, whose heading exists. "Environment variables" lists seven entries: `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` (cap rule from review WR-01 present), `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`, `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, `PI_CLAUDE_MARKETPLACE_DEBUG`, `GIT_ALLOW_PROTOCOL`, and `GIT_SSH_COMMAND`/`GIT_SSH`. The extension code reads no other user-facing git variable. "Tokens from an earlier release" covers Device Flow users, with `git credential reject` commands for GitHub and GitLab and the GitLab two-hour expiry. README.es.md has the same sections, the same seven variables, and the same commands (line numbers match: git bullet 39, auth 45, variables, submodules 89). |
| `CHANGELOG.md` | Lead line on the system git; transport sub-bullets | VERIFIED | `[Unreleased]` leads with "clones with your system `git` ... no longer bundles `isomorphic-git`. Git sources need git on your `PATH`." Sub-bullets cover `{git missing}`, SSH addresses, `http://`, the marketplace and plugin GitHub rules, `PREFER_HTTPS`, timeout, keep-on-failure, auth and Device Flow removal, the token notes, the autoupdate dependency range, failure messages, the debug log, submodules, and commit pins. No PR number and no #325 credit yet (known, for the PR). |
| `.planning/codebase/*.md` (7 files) | Describe system git; no stale `isomorphic-git` as running | VERIFIED | The only `isomorphic-git` mentions are the rule-pack ban and the history note. STACK.md names system git as the one transport, the ssh launches, and `GIT_SSH`/`GIT_SSH_COMMAND`. ARCHITECTURE and STRUCTURE list the `platform/` git modules, and each listed file exists. All seven files carry Analysis Date 2026-11-30. The version in STACK.md (0.23.0) matches `package.json`. |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| README.md | docs/env-vars.md | anchor link | WIRED | Heading "Variables that choose the GitHub transport" exists at line 309. |
| PROJECT.md NFR-5 heading | D-SG rows | "amended by" list | WIRED | Each amending row is in the list. |
| D-SG-02 and D-SG-03 "Phase 8 adds" notes | NFR-5 and NFR-10 text | restated in the constraint | WIRED | Network-free lane text is in NFR-5. The `~/.git-credentials` and `known_hosts` exemption is in NFR-10. |
| D-SG-01 close note | README, CHANGELOG, 08-01 checks | "Done 2026-11-30" | WIRED | Names D-SG-06 and D-CLS-07. |

### Data-Flow Trace (Level 4)

Not applicable. The phase changes docs and comments.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Dependency is unused | `npx fallow dead-code --trace-dependency isomorphic-git` | `UNUSED isomorphic-git (0 import(s))` | PASS |
| Formatting of changed docs | `npx prettier --check README.md CHANGELOG.md` | all matched files pass | PASS |
| Working tree clean at HEAD | `git status --short` | empty | PASS |

### Probe Execution

Step 7c: SKIPPED. The phase declares no probes.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| SG-CLS-01 | 08-01, 08-02, 08-03 | No dependency, no import | SATISFIED | Truth 1. Remaining mentions in `test/platform/git.test.ts`, `features/lib/git-clones.ts`, and the two `features/step_definitions/` files describe the SG-MIG-01 and D-SG-11 migration of clones an earlier release made, which D-CLS-03 allows. |
| SG-CLS-02 | 08-06 | Reversal and amendments recorded | SATISFIED | Truth 2. |
| SG-CLS-03 | 08-04, 08-05, 08-06 | README, codebase docs, CHANGELOG | SATISFIED | Truth 3. |

No orphaned requirements: REQUIREMENTS.md maps only SG-CLS-01..03 to Phase 8, and the plans claim them. The REQUIREMENTS.md and ROADMAP.md checkboxes are still open by instruction, and they are for the orchestrator.

### Anti-Patterns Found

None. The code diff has no `TBD`, `FIXME`, or `XXX` markers added. All six SUMMARYs carry `## Threat Flags`. The review (`08-REVIEW.md`, 6 warnings and 5 info) found no logic defect, and `08-REVIEW-FIX.md` records 9 of 9 in-scope findings fixed. I confirmed two fixes in the tree: the timeout cap wording in both READMEs (WR-01) and the CHANGELOG split of the marketplace and plugin rules (WR-02).

### Human Verification Required

None blocks the status. These are known items for the PR, not gaps in this phase:

1. A human read of README.es.md. It matches README.md fact by fact, but I checked structure and commands, not Spanish prose quality.
2. The CHANGELOG PR number and the #325 credit, once the PR opens.
3. The version bump offer (AGENTS.md "Versioning").
4. The open `[system-git]` windows in `.planning/WINDOWS.md`, the milestone audit and completion, and zero new SonarCloud issues, as the Current Milestone status lists.

### Gaps Summary

No gaps. Notes on evidence:

- `npm run check` was not re-run here, by instruction. The orchestrator reports it green on the tree after plans 08-01 to 08-05 (static, unpaired, integration, direct coverage, builtin cucumber 262/262). The adapter cucumber profile had 5 known failures in `features/hook/tool-use.feature`. `fd` is not on PATH in this sandbox, which fits the cause. After 08-06 and the review fixes, static, unpaired and direct coverage passed again. The diff since Phase 7 changes only comments, docs, and seven test titles, so the earlier gate results hold. CI on the PR is the final proof of criterion 1.
- Widenings the CONTEXT accepted (competitive-analysis "Since the baseline" notes, CHANGELOG Phase 2 to 4 sub-bullets, the refreshed "Key context" and "Open for discuss" bullets) are present and consistent with the recorded decisions.

---

_Verified: 2026-11-30_
_Verifier: Claude (gsd-verifier)_
