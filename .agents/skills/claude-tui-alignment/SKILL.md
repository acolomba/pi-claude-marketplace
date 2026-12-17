---
name: claude-tui-alignment
description: Compare and refine the Pi plugin TUI against the real Claude Code plugin interface, using isolated terminal studies, visual evidence, command mapping, and an independent review. Use for recurring TUI design or alignment work, not ordinary noninteractive command compatibility research.
---

# Align the plugin TUI with Claude Code

Make the Pi plugin browser familiar to a Claude Code user while preserving Pi's command semantics, scope model, supported components, and iconography. Produce working changes and evidence, not just a list of gaps. This skill does not grant permission to use real accounts, change the user's plugins, publish, or merge.

## Establish the work

Read repository instructions and the user's current decisions. Use the active planning workflow when required. Check the branch, worktree, and uncommitted files before editing. Work in an isolated worktree; never switch a shared checkout out from under another session. Reuse a correctly isolated branch when the user asks. Record its path and base SHA and use explicit working directories.

If the work is tools-only, keep the skill and generic tools separable from the candidate design. At extraction, start a new branch from a freshly fetched base and transfer an explicit file allowlist. Do not merge the prototype branch or copy its planning artifacts, screenshots, fixtures, or UI implementation.

Read [the Pi differences inventory](references/pi-differences.md) and [the review criteria](references/review-criteria.md) before designing. Account explicitly for statuses, partial-install consent, support reasons, runtime companions, scopes/layers, and lifecycle differences in the review. Read [the study procedure](references/study-procedure.md) before running tools. Use [the evidence record](references/evidence-record.md) for the comparison and handoff. These references distinguish project decisions from upstream facts.

## Observe before designing

Use the sibling [Claude compatibility research skill](../claude-code-compat-research/SKILL.md) for the upstream contract. Record the installed Claude version, renderer, date, fixture, terminal dimensions, and exact inputs. A documentation page or screenshot cannot establish keyboard navigation, focus, mouse dragging, or return paths. Operate a real isolated Claude PTY and read the resulting screen after each state-changing action. Test the renderer's hover state before declaring a scrollbar absent. Consult current official documentation for the same features.

Use `scripts/tui-study/cli.mjs` for new studies. Keep the existing `scripts/tui-harness.mjs` and `scripts/tui-verify.mjs` for production Pi journeys. Run `--help` on the study server and use its printed URL and artifacts directory. If isolation or a required tool is unavailable, state the precise gap and continue independent work. Do not silently substitute a static mockup for real interaction.

If Computer cannot access an application, respect that restriction. Do not route Computer through a browser terminal to reach it. An independently permitted CLI probe remains separate from the blocked app and its state. Computer can inspect our permitted candidate UI or a passive recording with no live input connection.

## Map and refine the whole interface

Inventory every current Pi command and option from the router, flag catalog, handlers, and help. Map each to an easy-to-find UI route and its emitted command, scope, configuration layer, and return path. Preserve intentional exceptions such as pagination replacing a result limit. Help text alone is not a UI implementation.

Compare every root view, detail, form, confirmation, message, and help page. Use the same dimensions and renderer for visual comparisons. Look at actual rendered images as well as character grids. Check the whole screen after shared layout changes; do not fix only the tab named in a complaint.

Keep a label's provenance: existing Pi command, observed Claude label, accepted project choice, or ordinary navigation. Prefer the established command name over a new synonym. Do not add an intermediate screen solely to rename or reread the same information. Explain Pi-specific options in content rather than inventing new operation names. Remove controls that do nothing in the current state.

Start with an interactive mockup when the navigation is unsettled. A terminal-style HTML sketch can compare early alternatives, but it does not validate terminal layout or input. Move to the real PTY before claiming those interactions work. Keep fixtures visibly identified as fixtures outside the depicted product UI. Do not present simulated install or dependency effects as production verification.

Make routine decisions within the user's authorized direction. Keep uncertain choices in an untracked scratchpad for later discussion. Record approved behavioral decisions in the project's decision record, not just in chat. Ask only when a missing decision blocks work or creates an unapproved upstream divergence.

## Review, fix, and verify

Use a separate reviewer for a substantive alignment pass. Give them the candidate, upstream evidence, Pi constraints, and the flow inventory. Ask them to exercise flows independently and inspect rendered captures. Require explicit findings about spacing, glyphs, scrollbar, logo, focus, terminology, and incomplete routes. A general design approval is not evidence that each of those passed.

Fix actionable findings and have the reviewer recheck the changed paths. Do not stop after recording gaps. Keep unverified upstream cases and intentional Pi differences distinct from defects. Do not claim every Claude flow was reviewed when only a local-fixture subset was exercised.

Run checks under the repository's local-verification policy. Add behavioral scenarios when production command behavior changes; prototype tests are not a substitute. Use meaningful assertions for navigation, scope/data effects, complete information, notices, paging, resize and mouse geometry. Unit tests alone do not establish visual quality; screenshots alone do not establish behavior.

Stop every session created for the study, inspect exits, preserve the selected evidence, and remove owned temporary state. Leave the user's configuration and other researchers' sessions alone. Keep a requested live candidate preview open.

Before handoff, verify the final branch diff and report what changed, the evidence, remaining limits, and any approved divergences. For a PR, follow the repository's version offer, changelog, commit, and verification rules. Open or publish it only when authorized; never infer permission to merge from a request to create a PR.
