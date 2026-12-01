# Phase 8: Close - Context

**Gathered:** 2026-11-30
**Status:** Ready for planning
**Mode:** `--auto` (every gray area resolved with the recommended option; each choice is logged below)

<domain>
## Phase Boundary

This phase closes the system-git milestone. It ships no new behavior. It makes the records and the user docs describe what Phases 1–7 shipped:

- **SG-CLS-01:** `isomorphic-git` is gone. Most of this already landed: Phase 3 removed it from `package.json` and `package-lock.json`, and the `isomorphic-git-chokepoint` rule bans it in every extension file with no exemption (D-SG-01). This phase proves the criterion and clears stale mentions.
- **SG-CLS-02:** `.planning/PROJECT.md` records the D-21 reversal (already D-SG-01) and every amendment the milestone made to NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, and the AAP rules, each citing what it amends.
- **SG-CLS-03:** `README.md` and `README.es.md` state that git is required, give the SSH and HTTPS rules and the variables the extension reads, and tell Device Flow users what changed; `.planning/codebase/*.md` and `CHANGELOG.md` describe the system git transport.

Out of scope: the version bump (offered to the maintainer before the PR, per AGENTS.md "Versioning"), the milestone audit and completion (milestone lifecycle, after this phase), and the deferred PR checks in `.planning/WINDOWS.md`.

</domain>

<decisions>
## Implementation Decisions

### SG-CLS-01: isomorphic-git

- **D-CLS-01: keep the total ban.** The `isomorphic-git-chokepoint` rule stays as a total ban with no sanctioned file (it guards against a re-introduction). `[auto] Q: "Remove the rule or keep it as a total ban?" → Selected: "Keep the total ban" (recommended)`
- **D-CLS-02: prove, don't redo.** A plan task runs the criterion checks and records their output in its SUMMARY: no `isomorphic-git` in `package.json` or `package-lock.json`; no import in `extensions/`, `test/`, `scripts/`, or `features/`; `npx fallow dead-code --trace-dependency isomorphic-git` clean.
- **D-CLS-03: stale mentions.** Mentions of `isomorphic-git` in comments under `test/`, `features/`, and `extensions/` stay only when they explain history that still matters (for example, a migration of a clone an earlier release made, SG-MIG-01, D-SG-11). A comment that describes current behavior as if `isomorphic-git` still ran is rewritten. `[auto] Q: "Delete every mention or keep historical ones?" → Selected: "Keep historical, fix stale" (recommended)` Known hits: `test/edge/handlers/{marketplace,plugin}/info.test.ts`, `test/platform/git.test.ts`, `features/step_definitions/marketplace/checkout.steps.ts`, `features/step_definitions/plugin/git-source.steps.ts`, `features/lib/git-clones.ts`.

### SG-CLS-02: PROJECT.md

- **D-CLS-04: D-SG-01 is the reversal.** D-SG-01 already reverses D-21 under its own ID. The D-21 row gets a pointer ("reversed by D-SG-01") if it lacks one, and D-SG-01's trailing note "The README text remains for the close phase (Phase 8)" is updated once the README lands. No new decision ID.
- **D-CLS-05: amendment audit.** A plan task walks every D-SG-NN row and lists each amendment it makes to NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, and the AAP rules (AAP-01..04, AAP-D1/D2). For each, both the amending row and the amended row (or constraint) must cite the other. Missing back-references are added in place, in the existing "amended by D-SG-NN" style. The NFR-5 text in `.planning/PROJECT.md` and the AGENTS.md Network policy bullet stay word-for-word identical.
- **D-CLS-06: Current Milestone section.** The "Current Milestone" section of PROJECT.md is updated to say the milestone's phases are complete and what remains (PR checks, audit). It is not archived here; `/gsd-complete-milestone` does that.

### SG-CLS-03: README, CHANGELOG, codebase docs

- **D-CLS-07: git in Prerequisites.** `README.md` Prerequisites gains a git bullet: git on `PATH` is required for git sources (github, url, git-subdir, and git marketplaces); path-source and hosted-manifest marketplaces work without it; a missing git fails as `{git missing}`. `[auto] Q: "State a minimum git version?" → Selected: "No floor unless research finds a command that needs one" (recommended; D-SG-38 records no version floor in code)` The planner checks the git version each command in `platform/git.ts` needs (for example `--filter=blob:none`, `for-each-ref --contains`, `submodule update --depth`, `config --blob`); if any needs a git newer than what common LTS distributions ship, the README names that version, otherwise it names none.
- **D-CLS-08: one variables list.** The README gets one short list of the environment variables the extension reads, each with a one-line effect: `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`, `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`, `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, `PI_CLAUDE_MARKETPLACE_DEBUG`, and `GIT_ALLOW_PROTOCOL`. The planner confirms the list against the code (every reader under `extensions/`, including `shared/upstream-flag.ts`, `platform/git-timeout.ts`, `shared/github-base-url.ts`, `shared/debug-log.ts`) and against `.planning/codebase/STACK.md` "Environment", and adds any variable the code reads that a user can set. `[auto] Q: "Where do the variables go?" → Selected: "One list in the Git authentication area, with existing in-place mentions kept" (recommended)`
- **D-CLS-09: SSH and HTTPS rules.** The README's existing text (Git authentication, `owner/repo` over SSH or HTTPS, `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, scp-style SSH addresses) already covers the rules. The plan checks it against D-SG-18..24 and fills only gaps; it does not restructure the section.
- **D-CLS-10: Device Flow.** "Tokens from an earlier release" already tells Device Flow users what changed. Keep it; check it against D-SG-27..30.
- **D-CLS-11: README.es.md in step.** Every README change lands in `README.es.md` in the same commit, per the `readme` skill.
- **D-CLS-12: CHANGELOG.** The system-git entry under `[Unreleased]` gains a lead line, if missing, that the extension now runs the system `git` (git is required for git sources) and no longer bundles `isomorphic-git`. Follow the `changelog` skill (one entry per PR; sub-bullets ≤ 25 words). The PR number is unknown until the PR opens; leave the entry without one.
- **D-CLS-13: codebase docs.** `.planning/codebase/*.md` are checked for statements that describe `isomorphic-git` as running, or that predate Phases 6–7, and corrected; their analysis dates are refreshed. No full re-map.

### Orchestrator notes after planning (2026-11-30)

- **D-CLS-07 resolved by D-SG-06:** the planning check found the newest option any command needs is `--end-of-options` (git 2.24). The README names git 2.25 or later, as the recorded D-SG-06 says, rather than amending D-SG-06 to name no version.
- **Accepted widenings** (each plan's SUMMARY flags them so the maintainer can veto): 08-01 adds "Since the baseline" notes to three `docs/competitive-analysis/` files; 08-04 adds CHANGELOG sub-bullets for the Phase 2–4 transport changes (SG-CLS-03 "describe the new transport"); 08-06 also refreshes the "Key context" and "Open for discuss" bullets of Current Milestone.

### Claude's discretion

- Section order and wording inside the README, within the `readme`, `simple-english` and `humanizer` skills.
- Whether the variables list is a table or a bullet list.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` Phase 8 section (goal, success criteria, notes)
- `.planning/REQUIREMENTS.md` SG-CLS-01..03
- `.planning/PROJECT.md` D-21, D-SG-01..40, NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, AAP-01..04, AAP-D1/D2
- `AGENTS.md` Network policy bullet (must match PROJECT.md NFR-5 word for word)
- `.agents/skills/readme/SKILL.md`, `.agents/skills/changelog/SKILL.md`, `.agents/skills/simple-english/SKILL.md`, `.agents/skills/humanizer/SKILL.md`
- `.planning/codebase/STACK.md` "Environment" (the variable list)
- `rule-packs/architecture.json` (`isomorphic-git-chokepoint`)

</canonical_refs>

<code_context>
## Existing Code Insights

- `isomorphic-git` is absent from `package.json` and `package-lock.json`; no file under `extensions/` imports it.
- `README.md` already has "Git authentication", "Tokens from an earlier release", and "Git submodules"; Prerequisites lists Pi and the optional peers but not git.
- `CHANGELOG.md` `[Unreleased]` has the system-git entry with sub-bullets for authentication, failure messages, submodules, and commit pins.

</code_context>

<deferred>
## Deferred Ideas

- Version bump in `package.json`, `sonar-project.properties`, `package-lock.json`: offered to the maintainer before the PR.
- The November 2026 git submodule advisory line (window 144).
- Open review items for the maintainer: QD log in the session scratchpad.

</deferred>
