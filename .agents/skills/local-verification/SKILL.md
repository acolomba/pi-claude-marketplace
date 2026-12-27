---
name: local-verification
description: Select and schedule this repository's build checks when planning, implementing, debugging, or verifying changes through GSD.
---

# Local verification

Each check runs at the scope that its moment needs:

- A commit checks the files that it stages. The pre-commit hook `npm-check` runs `npm run check:commit` when a staged file is a build input.
- A task that can change behavior runs the scenarios that its change can break, not the whole behavioral suite. `.agents/skills/local-verification/rules/focused-scenarios.md` says how to choose them.
- A combined tree, after a GSD wave or a quick task merges, runs `npm run check:merge`. It is `npm run check` without the behavioral suite, which takes most of that check's time.
- The full `npm run check` runs at the checkpoints: the end of each GSD phase, and every release.
- For changes to build inputs, pull request CI is the last checkpoint before a merge. It checks the whole tree on a clean machine with network access, behavioral suite included. It also runs the e2e tests and lints from an empty ESLint cache, which `npm run check` does not. Final PR handoff therefore requires `npm run check:merge` locally, only if the full PR diff against its base changes a build input.
- CI on `main` repeats those checks for changes to build inputs.
- The marketplace canary (`canary-marketplace.yml`) runs the e2e tests each day against the newest `main` of the official Claude marketplace, to catch upstream drift.
- The Pi canary (`canary-pi.yml`) runs the type check and the integration, behavioral, and pinned e2e tests each week against the newest Pi and the newest companion extensions. A red canary gates no pull request and no release.
- The release canary (`canary-claude-code.yml`) runs `npm run check:claude-code-release` each week, which compares the parity ledger with the newest Claude Code release. A red run gates no pull request and no release. The skill `claude-code-compat-research` says what to do then.

The `build_inputs` paths in `.github/workflows/ci.yml` define which files count as build inputs. The `push` and `pull_request` triggers share this list. Keep the `npm-check` hook's `files` pattern in `.pre-commit-config.yaml` in sync with it.

The parity gate, `npm run check:parity`, also reads `.planning/PROJECT.md` and `.planning/REQUIREMENTS.md`. These two files are no build inputs, because every planning commit would then run the commit check. The small hook `parity` runs the gate for a commit that changes one of them. A merge that changes only these two files runs neither the hook nor CI, so run `npm run check:parity` yourself after such a merge (D-CPL1-07).

This scheduling policy takes precedence over generic instructions to run the whole suite after every task. It does not permit skipping a required combined-tree or handoff gate or accepting a failed or timed-out check.

## Read before you act

| When you                                                             | Read                                                           |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| run a check, one test module, one pair's coverage, or one named test | `.agents/skills/local-verification/rules/commands.md`          |
| choose the scenarios to run for a change                             | `.agents/skills/local-verification/rules/focused-scenarios.md` |
| finish a task, pass a gate, or reuse a passing result                | `.agents/skills/local-verification/rules/gates.md`             |
| commit                                                               | `.agents/skills/committing/SKILL.md`                           |
