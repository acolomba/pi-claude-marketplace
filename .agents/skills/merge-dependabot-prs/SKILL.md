---
name: merge-dependabot-prs
description: Drive every open Dependabot PR to main, one at a time -- sync from main via GitHub, wait for its checks (fixing failures until green), squash-merge, wait for CI on main, then move to the next PR. Invoke manually; not automatic.
argument-hint: "[PR number] (defaults to every open Dependabot PR, oldest first)"
disable-model-invocation: true
allowed-tools: Bash, Read, Edit, Write, Grep, Glob, Agent
---

# Merge Dependabot PRs

Land the routine dependency-bump PRs Dependabot opens against this repo, one at a time, without a human doing the sync/wait/fix/merge loop by hand. Each PR goes through the same four phases before moving to the next.

## Phase 0 -- Build the queue

`gh pr list --search "author:app/dependabot" --state open --json number,title,headRefName,isDraft`.

`$ARGUMENTS`, if it names a PR number, restricts the queue to that one PR; otherwise process every open Dependabot PR, lowest PR number (oldest) first. Skip drafts. If the queue is empty, say so and stop.

Re-derive this list at the start of every iteration, not just once -- merging one PR can cause Dependabot or GitHub to close, rebase, or update others (e.g. two PRs touching the same lockfile), and a stale in-memory list can point at a PR that no longer needs handling.

## Phase 1 -- Sync from main (GitHub-side)

`gh pr update-branch <PR#>`. This merges `main` into the PR branch server-side and is a no-op if already up to date. Never pass `--rebase` -- this project's convention is merge, not rebase, and rewriting history on a bot-owned branch fights Dependabot's own next push. If it reports a conflict, resolve it in a fix worktree (see below): `git merge origin/main`, resolve, push -- still no rebase.

## Phase 2 -- Wait for checks; fix on failure

1. `gh pr checks <PR#> --watch` -- blocks until every check completes. `gh` refuses `--watch` together with `--json`, so read the result afterwards with `gh pr checks <PR#> --json name,bucket,workflowName,link`.
2. If everything is `pass` or `skipping` (SonarCloud is expected to skip on Dependabot PRs -- no secrets access -- that's not a failure), go to Phase 3.
3. On any `fail`:
   - Open a fix worktree (see below).
   - Find the failing run (`gh run list --branch <headRefName> --limit 5`, or the check's `link`) and read it: `gh run view <run-id> --log-failed`.
   - Diagnose the real cause -- usually the bump changed an API, a type, or tripped a lint rule. Fix the code, not the pin: a bump's whole point is to land, so holding the dependency back or reverting the version change to make CI pass defeats it. If a genuine fix isn't mechanical, stop and report this PR instead of merging a workaround.
   - Before committing, run `npm run check`: a dependency bump can break anything, and the commit hook does not run the integration or cucumber suites. Then commit as `.agents/skills/committing/SKILL.md` describes, without `--no-verify`.
   - Push to the PR branch: `git push origin HEAD:<headRefName>`.
   - Back to step 1.
4. Cap at 4 fix rounds. If a round doesn't shrink the failing-check count, or a fix reappears, stop, leave this PR unmerged, and move to the next one in the queue.

**Fix worktree.** Never check the PR out in the session's own checkout: the user may be editing files and switching branches there while this runs. Use a throwaway worktree in the scratchpad instead:

```sh
git fetch origin main <headRefName>
git worktree add --detach <scratch>/dependabot-<PR#> origin/<headRefName>
cd <scratch>/dependabot-<PR#> && scripts/init/init-worktree.sh
```

`init-worktree.sh` installs the PR's own dependencies, which `npm run check` needs. Remove the worktree (`git worktree remove --force <dir>`) once the PR is merged or parked.

For a nontrivial fix, delegate the diagnose-and-fix work to a subagent (Agent tool) so its transcript doesn't balloon this orchestrating conversation across a multi-PR run.

## Phase 3 -- Squash-merge

`gh pr merge <PR#> --squash --delete-branch`. This repo only allows squash merges and doesn't auto-delete branches on merge (`delete_branch_on_merge: false`) -- `--delete-branch` cleans up; Dependabot recreates the branch fresh on its next check-in. Capture the merge commit SHA (`gh pr view <PR#> --json mergeCommit`).

## Phase 4 -- Wait for CI on main

Watch by commit; no local checkout of `main` is needed. `gh run list --commit <merge-sha> --json databaseId,workflowName,conclusion,status`, then `gh run watch <id> --exit-status` on each run until all complete.

Runs on `main` can take a minute to appear after the merge, and an empty list is not a pass: an empty list would let the next PR merge before `main` was ever checked. Poll until every workflow that ran on the PR and also triggers on a push to `main` (for example CI and Lint) has a run for the merge commit. A commit that touches no build input starts no CI run, so check the `paths` filter in `.github/workflows/ci.yml` before waiting for one that will never come.

If anything on main fails after the merge, stop the whole run and report -- don't merge the next PR on top of a red main. A post-merge failure (versus a pre-merge PR-branch failure in Phase 2) means something interacted unexpectedly and needs a closer look before continuing.

## Loop

Back to Phase 0. Continue until the queue is empty or a Phase 4 failure stops the run.

## Guards

- **Autonomous but bounded.** No stopping to ask per PR -- that's the point. This repo has no branch protection (`branches/main/protection` → 404), so the fix-round cap and the stop-on-red-main rule are the real safety net, same posture as the `babysit-pr` skill.
- **Never bypass hooks or checks.** No `--no-verify`, no disabling a check, no won't-fix flip to force a merge through.
- **Never rebase, never rewrite history.** Sync and conflict resolution are always a merge.
- **Stop on red main.** One Phase 4 failure halts the run rather than compounding it.

## Finish

Report per PR: merged / parked-with-reason, what fixes were needed (if any), and the final state of main's CI. Name anything left unmerged and why.
