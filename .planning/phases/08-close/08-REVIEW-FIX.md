---
phase: 08-close
fixed_at: 2026-11-30T00:00:00Z
review_path: .planning/phases/08-close/08-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 8: Code Review Fix Report

**Fixed at:** 2026-11-30
**Source review:** .planning/phases/08-close/08-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 9 (WR-01 to WR-06, IN-01 to IN-03)
- Fixed: 9
- Skipped: 0
- Not in scope by instruction: IN-04 (the PR number comes when the PR opens) and IN-05
  (the orchestrator already updated ROADMAP and STATE)

Every finding was checked against the code it cites before the edit. All nine were correct.
No finding was a logic fix, so none needs human verification of logic. Each edit is
documentation or a comment.

Verification ran in the isolated worktree, not the main checkout:

- The four touched test files pass: 145 tests, 0 failures
  (`node --import ./scripts/isolated-pi-home.mjs --test`, `GIT_CONFIG_*` unset).
- The diff of the test files holds only comment lines.
- `npm run format:check` passes.
- `pre-commit` (mdformat, markdownlint, gitlint, the text fixers) passed on every commit.
- `.planning/PROJECT.md` and `AGENTS.md` were not touched.

## Fixed Issues

### WR-01: README timeout rule says any other value keeps the default

**Files modified:** `README.md`, `README.es.md`
**Commit:** fa1c10d
**Applied fix:** Checked `platform/git-timeout.ts:28-32`: every trimmed all-digit value above 0
is capped with `Math.min`. The entry now says a number above 2147483647 counts as 2147483647,
and any other value keeps 120000. Spanish copy changed in the same commit.

### WR-02: CHANGELOG states the marketplace transport rule for every GitHub source

**Files modified:** `CHANGELOG.md`
**Commit:** 48b3298
**Applied fix:** Checked `domain/github-transport.ts:213-215` (marketplace) against
`domain/github-plugin-transport.ts` (plugin). Split the bullet into three sub-bullets: the
marketplace rule, the plugin rule (SSH, and off Windows HTTPS first only when the ssh test finds
no sign-in and the user has no ssh setting of their own), and the `PREFER_HTTPS` switch. Each
sub-bullet is 40 words or fewer and each sentence is 25 words or fewer. The review's draft said
a plugin clones over SSH "unless" the conditions hold, which is wrong on Windows (SSH first, no
probe), so the plugin bullet says "Off Windows".

### WR-03: README lists `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` with no accepted values

**Files modified:** `README.md`, `README.es.md`
**Commit:** fa1c10d
**Applied fix:** Checked `shared/github-base-url.ts:53-96`: an `https:` URL, no user name,
password, query, fragment, or `=`, and an empty value counts as unset. The entry now lists these.
The review's draft said "any other value fails the command". The code fails the command only for
a base that breaks one of the rules (a non-URL, a scheme other than `https:`, userinfo, a
fragment, a query, or `=`), so the text says "A base that breaks these rules fails the command
that reads it." Spanish copy changed in the same commit.

### WR-04: marketplace `info` test header says the import closure misses `platform/git.ts`

**Files modified:** `test/edge/handlers/marketplace/info.test.ts`
**Commit:** 95245ac
**Applied fix:** Confirmed the trace: `edge/handlers/marketplace/info.ts` imports
`orchestrators/marketplace/info.ts`, which imports `./shared.ts`, which imports
`platform/git.ts`. The comment now says the closure reaches the git operations through
`orchestrators/marketplace/shared.ts` and no HTTP client, and that `info` runs no git. Comment
only.

### WR-05: three test headers still say "the door is in the import graph"

**Files modified:** `test/edge/handlers/plugin/update.test.ts`,
`test/edge/handlers/plugin/uninstall.test.ts`,
`test/edge/handlers/plugin/enable-disable.test.ts`
**Commit:** 95245ac
**Applied fix:** Replaced the stale phrases as the review proposed: "the git operations are
genuinely in its import graph" (update, uninstall), "The git operations ARE in this handler's
import graph" and "even if the trap saw git" (enable-disable). Comments only. Remaining uses of
"door" in these files already mean `https.request`.

### WR-06: codebase docs give the wrong `npm run lint` scope

**Files modified:** `.planning/codebase/STACK.md`, `.planning/codebase/CONVENTIONS.md`
**Commit:** c439ceb
**Applied fix:** `package.json:98` runs `eslint extensions test features scripts
eslint.config.js`. Both notes now name that list.

### IN-01: "every GitHub tag read" over HTTPS is broader than the code

**Files modified:** `README.md`, `README.es.md`, `docs/env-vars.md`,
`.planning/codebase/STACK.md`
**Commits:** fa1c10d (READMEs), eadc263 (`docs/env-vars.md`, STACK.md)
**Applied fix:** Checked `tagReadUrl` (`domain/github-transport.ts:117-125`): a `url` source
lists tags at the address as written. Added "A source that you write as an SSH address stays as
written" to the README entry, and "clones and lists its tags as written" to `docs/env-vars.md`
and STACK.md. The STACK.md edit went into the `docs(env)` commit, not the README commit.

### IN-02: README Windows sentence drops the conditions, and the linked page lacks the Windows order

**Files modified:** `README.md`, `README.es.md`, `docs/env-vars.md`
**Commits:** fa1c10d (READMEs), eadc263 (`docs/env-vars.md`)
**Applied fix:** Checked `github-plugin-transport.ts:143-145, 182-192`. The README now says HTTPS
follows an SSH key or host key failure "only when you have no ssh setting of your own", and "If
HTTPS also fails, it tries SSH once more." `docs/env-vars.md` gained one Windows sentence under
"Variables that choose the GitHub transport": no probe, SSH first, HTTPS after a key or host key
failure only with no user ssh setting, no git rewrite of the SSH address, and a direct
`ssh -G` hop, then SSH once more if HTTPS fails. Prettier re-padded the table in that file.

### IN-03: smaller omissions in the README variable list

**Files modified:** `README.md`, `README.es.md`
**Commit:** fa1c10d
**Applied fix:** Checked `platform/git-process.ts:536-552` and `domain/github-plugin-transport.ts`
(`force` is tested before `userOverride`). `GIT_ALLOW_PROTOCOL` now says names are separated by
`:` and must match exactly. The `GIT_SSH_COMMAND` and `GIT_SSH` entry now says
`CLAUDE_CODE_PLUGIN_PREFER_HTTPS` and `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` take priority. The
variable list is now its own level-3 section. To keep "Tokens from an earlier release" under
"Git authentication", the section moved to sit before "Git submodules", after the tokens
section. The anchor `#environment-variables` is unchanged, and nothing links to it.

## Skipped Issues

None in scope.

Out of scope by instruction, not attempted:

- IN-04: the CHANGELOG entry has no PR number or issue credit. That comes when the PR opens.
- IN-05: ROADMAP.md and STATE.md. The orchestrator already updated them. This fixer did not
  touch either file.

---

_Fixed: 2026-11-30_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
