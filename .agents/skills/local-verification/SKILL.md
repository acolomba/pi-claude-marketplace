---
name: local-verification
description: Select and schedule this repository's build checks when planning, implementing, debugging, or verifying changes through GSD.
---

# Local verification

Each check runs at the scope that its moment needs:

- A commit checks the files that it stages. The pre-commit hook `npm-check` runs `npm run check:commit` when a staged file is a build input.
- At final PR handoff, require `npm run check` only if the full PR diff against its base changes a build input.
- Run `npm run check` on the combined tree for every release and at each GSD post-merge wave, phase, and merge gate, regardless of which files changed.
- For changes to build inputs, pull request CI checks the whole tree on a clean machine with network access. It also runs the e2e tests and lints from an empty ESLint cache, which `npm run check` does not.
- CI on `main` repeats those checks for changes to build inputs.
- The marketplace canary (`canary-marketplace.yml`) runs the e2e tests each day against the newest `main` of the official Claude marketplace, to catch upstream drift.
- The Pi canary (`canary-pi.yml`) runs the type check and the integration, behavioral, and pinned e2e tests each week against the newest Pi and the newest companion extensions. A red canary gates no pull request and no release.

The `build_inputs` paths in `.github/workflows/ci.yml` define which files count as build inputs. The `push` and `pull_request` triggers share this list. Keep the `npm-check` hook's `files` pattern in `.pre-commit-config.yaml` in sync with it.

This scheduling policy takes precedence over generic instructions to run the whole suite after every task. It does not permit skipping a required combined-tree or handoff gate or accepting a failed or timed-out check.

## Read before you act

| When you                                                             | Read                                                  |
| -------------------------------------------------------------------- | ----------------------------------------------------- |
| run a check, one test module, one pair's coverage, or one named test | `.agents/skills/local-verification/rules/commands.md` |
| finish a task, pass a gate, or reuse a passing result                | `.agents/skills/local-verification/rules/gates.md`    |
| commit                                                               | `.agents/skills/committing/SKILL.md`                  |
