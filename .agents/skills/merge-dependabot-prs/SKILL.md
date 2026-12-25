---
name: merge-dependabot-prs
description: Drive every open Dependabot PR to main, one at a time -- sync from main via GitHub, wait for its checks (fixing failures until green), squash-merge, wait for CI on main, then move to the next PR. Invoke manually; not automatic.
argument-hint: "[PR number] (defaults to every open Dependabot PR, oldest first)"
disable-model-invocation: true
allowed-tools: Bash, Read, Edit, Write, Grep, Glob, Agent
---

# Merge Dependabot PRs

Land the routine dependency-bump PRs Dependabot opens against this repo, one at a time, without a human doing the sync/wait/fix/merge loop by hand. Each PR goes through the same four phases before moving to the next.

Pass `-R <owner>/<repo>` to every `gh pr` command. Without it, `gh` works through the session's checkout, and `gh pr merge --delete-branch` can delete or switch a local branch there.

## How to wait

CI on this repo runs longer than one tool call may last (about 10 minutes). Never use `gh pr checks --watch`, `gh run watch`, or a home-made wait loop (`while pgrep ...`, `until ...`): a blocking call is killed at the tool limit, and a loop whose pattern matches its own command line never ends -- one run stalled for five hours that way. Instead, poll: run one status command, and if anything is still pending, sleep for at most 3 minutes in the same call and run it again in a new call.

## Phase 0 -- Build the queue

`gh pr list --search "author:app/dependabot" --state open --json number,title,headRefName,isDraft`.

`$ARGUMENTS`, if it names a PR number, restricts the queue to that one PR; otherwise process every open Dependabot PR, lowest PR number (oldest) first. Skip drafts. If the queue is empty, say so and stop.

Re-derive this list at the start of every iteration, not just once -- merging one PR can cause Dependabot or GitHub to close, rebase, or update others (e.g. two PRs touching the same lockfile), and a stale in-memory list can point at a PR that no longer needs handling.

## Phase 1 -- Sync from main (GitHub-side)

Record the head SHA (`gh pr view <PR#> --json headRefOid`), then run `gh pr update-branch <PR#>`. This merges `main` into the PR branch server-side and is a no-op if already up to date. Never pass `--rebase` -- this project's convention is merge, not rebase, and rewriting history on a bot-owned branch fights Dependabot's own next push. If it reports a conflict, resolve it in a fix worktree (see below): `git merge origin/main`, resolve, push -- still no rebase.

## Phase 2 -- Wait for checks; fix on failure

1. Read the new head SHA. If it changed, the old checks no longer count, and the new ones take a few seconds to register: poll until `gh api repos/<owner>/<repo>/commits/<head-sha>/check-runs --jq .total_count` is above zero. Then poll `gh pr checks <PR#> --json name,bucket,workflow,link` until no check is `pending`.
2. A `skipping` check is not a failure. SonarCloud skips only when the head is Dependabot's own commit (no secrets); after a sync the head is the user's merge commit, so SonarCloud runs.
3. On any `fail`, fix it:
   - Open a fix worktree (see below).
   - Find the failing run (the check's `link`, or `gh run list --branch <headRefName> --limit 5`) and read it: `gh run view <run-id> --log-failed`.
   - Diagnose the real cause -- usually the bump changed an API, a type, or tripped a lint rule. Fix the code, not the pin: a bump's whole point is to land, so holding the dependency back or reverting the version change to make CI pass defeats it. If a genuine fix isn't mechanical, stop and report this PR instead of merging a workaround.
   - Run tests only through the npm scripts. They point Pi at a throwaway home; a bare `node --test` on a test file can write to the user's real `~/.pi/agent`.
   - Before committing, rerun the check that failed, and run `npm run test:integration`, which the commit hook does not run. The PR's CI runs the full check after the push. Then commit on the detached HEAD as `.agents/skills/committing/SKILL.md` describes, without `--no-verify`, and push with `git push origin HEAD:<headRefName>`.
   - Back to step 1.
4. Cap at 4 fix rounds. If a round doesn't shrink the failing-check count, or a fix reappears, stop, leave this PR unmerged, and move to the next one in the queue.
5. When every check passes or skips, check the two things CI does not fail on:
   - **SonarCloud new issues.** `AGENTS.md` requires zero new issues, and a passed quality gate is not enough. `curl -s "https://sonarcloud.io/api/issues/search?componentKeys=acolomba_pi-claude-marketplace&pullRequest=<PR#>&resolved=false&ps=1" | jq .total` must be 0; otherwise fix the issues like a failing check.
   - **Coupled pins.** Some versions live in more than one file and must move together, and Dependabot bumps only one of them. Search for the package's old version: `git grep -n "<old-version>" -- package.json .github/workflows` in the fix worktree, or through `gh api` without one. The known pair is the `fallow-rs/fallow@<sha> # vX` Action in `.github/workflows/lint.yml` and the exact `fallow` devDependency in `package.json`. If a twin lags, bump it on the same PR (for the Action, the SHA is the tag's commit), then go back to step 1.

**Fix worktree.** Never check the PR out in the session's own checkout: the user may be editing files and switching branches there while this runs. Use a throwaway worktree in the scratchpad instead:

```sh
git fetch origin main <headRefName>
git worktree add --detach <scratch>/dependabot-<PR#> origin/<headRefName>
cd <scratch>/dependabot-<PR#> && npm install
```

Run `npm install`, not `scripts/init/init-worktree.sh`: the PR's own dependencies are all `npm run check` needs, and the init script also builds a CodeGraph index that takes minutes. Remove the worktree (`git worktree remove --force <dir>`) once the PR is merged or parked.

For a nontrivial fix, delegate the diagnose-and-fix work to a subagent (Agent tool) so its transcript doesn't balloon this orchestrating conversation across a multi-PR run. Pass it the waiting, test, and commit rules above.

## Phase 3 -- Squash-merge

`gh pr merge <PR#> -R <owner>/<repo> --squash --delete-branch`. This repo only allows squash merges and doesn't auto-delete branches on merge (`delete_branch_on_merge: false`) -- `--delete-branch` cleans up; Dependabot recreates the branch fresh on its next check-in. Capture the merge commit SHA (`gh pr view <PR#> --json mergeCommit`).

## Phase 4 -- Wait for CI on main

Watch by commit; no local checkout of `main` is needed. Poll `gh run list --commit <merge-sha> --json databaseId,workflowName,conclusion,status` until every expected run has completed.

Runs on `main` can take a minute to appear after the merge, and an empty list is not a pass: it would let the next PR merge before `main` was ever checked. The expected runs are the workflows that ran on the PR and also trigger on a push to `main` (CI and Lint). A commit that touches no build input starts no CI run, so check the `paths` filter in `.github/workflows/ci.yml` before waiting for one that will never come. A `Dependabot Updates` run can also appear on the merge commit; it is Dependabot's own job, so ignore it.

If an expected run fails after the merge, stop the whole run and report -- don't merge the next PR on top of a red main. A post-merge failure (versus a pre-merge PR-branch failure in Phase 2) means something interacted unexpectedly and needs a closer look before continuing.

## Loop

Back to Phase 0. Continue until the queue is empty or a Phase 4 failure stops the run.

## Guards

- **Autonomous but bounded.** No stopping to ask per PR -- that's the point. This repo has no branch protection (`branches/main/protection` → 404), so the fix-round cap and the stop-on-red-main rule are the real safety net, same posture as the `babysit-pr` skill.
- **Never bypass hooks or checks.** No `--no-verify`, no rule turned off in a config, no won't-fix flip to force a merge through. The one allowed suppression is a single `eslint-disable-next-line <rule> -- <reason>` (or `eslint-disable-line`) on test code that is wrong on purpose, such as a negative type test whose rejected value is what the rule flags. Name it in the Finish report.
- **Never rebase, never rewrite history.** Sync and conflict resolution are always a merge.
- **Stop on red main.** One Phase 4 failure halts the run rather than compounding it.

## Finish

Report per PR: merged / parked-with-reason, what fixes were needed (if any), any suppression added, and the final state of main's CI. Name anything left unmerged and why.
