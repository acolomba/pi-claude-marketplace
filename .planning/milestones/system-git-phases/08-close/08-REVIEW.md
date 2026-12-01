---
phase: 08-close
reviewed: 2026-11-30T00:00:00Z
depth: standard
files_reviewed: 42
findings:
  critical: 0
  warning: 6
  info: 5
  total: 11
status: issues_found
---

# Phase 8: Code Review Report

**Reviewed:** 2026-11-30
**Depth:** standard
**Files Reviewed:** 42 (`git diff 1d3cbd8..HEAD`)
**Status:** issues_found

## Summary

The diff changes no executable code. I checked the non-comment lines of the test and
extension diffs: only seven `test(...)` titles differ, and they match their bodies. The one
extension edit, the `resolveRemoteRef` comment in `orchestrators/marketplace/shared.ts`, is
accurate against `platform/git.ts`.

Verified correct against the code:

- **Git floor and `{git missing}`.** The 2.25 floor is consistent with the options the code
  passes. `--end-of-options` (2.24) is the newest. The `{git missing}` token exists.
- **GitHub transport rules.** The plugin and marketplace orders, the Windows order (SSH, then
  HTTPS after a key or host-key failure, then SSH), and the SSH-tag-then-HTTPS retry for a
  `github` dependency all match `domain/github-plugin-transport.ts`, `domain/github-transport.ts`
  and `orchestrators/plugin/dependency-tag-probe.ts`.
- **Env var behavior.** `PREFER_HTTPS`, `KEEP_MARKETPLACE_ON_FAILURE`, `DEBUG`,
  `GIT_ALLOW_PROTOCOL` (network lane only, `platform/git-process.ts:534-552`), and
  `GIT_SSH_COMMAND`/`GIT_SSH` (`platform/git.ts:1566-1595`) behave as documented.
- **README.es.md.** It carries the same facts, the same seven variables and the same links as
  README.md.
- **NFR-5 bullet.** The bullet in AGENTS.md and the one in `.planning/PROJECT.md` are
  byte-identical (5718 bytes each, compared programmatically).
- **Numeric claims in the codebase docs.** These are exact: 404 `.ts` files and 151,271 lines,
  514 tests and every per-directory count, 65 plugin files, 60 strong-mock importers, 12
  `withHermeticHome` definitions, 54 `fallow-ignore` markers, `plugin-resolver.ts` at 1,016
  lines, `eslint.config.js` at 839 lines, and package version 0.23.0.
- **`runPhases` call sites.** The doc says four sites in three modules. The code has
  `install-outcome.ts`, `install-cascade.ts` and two in `enable-disable.ts`.
- **CHANGELOG style.** No banned wording (no `should`, `would`, `could`, `may`, semicolon or
  dash). Every sentence is 25 words or fewer and every bullet is 40 words or fewer.
- **08-0x summaries.** All six have `## Threat Flags`.

The defects are documentation drift: two inaccurate env/transport statements in user-facing
text, one omitted accepted-value rule, and several stale or false test comments.

## Critical Issues

None.

## Warnings

### WR-01: README timeout rule says any other value keeps the default; values above the cap are capped

**File:** `README.md:63`, `README.es.md:63`
**Issue:** The text reads "Use a whole number above 0, up to 2147483647. Any other value keeps
the default of 120000." `platform/git-timeout.ts:28-32` accepts every trimmed all-digit string
above 0 and caps it: `Math.min(limit, MAX_TIMER_MS)`. So `3000000000` is not "any other value"
and does not give 120000. It gives 2147483647 ms. Only a non-digit string, `0`, or an unset
variable gives the default. A reader who sets a large value to disable the limit would believe
they got 120 s.
**Fix:** Both files, same change.
```markdown
- `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`: the time limit of each git command, in milliseconds. Use a whole number above 0. A number above 2147483647 counts as 2147483647. Any other value keeps the default of 120000.
```
Spanish: "Usa un número entero mayor que 0. Un número mayor que 2147483647 cuenta como 2147483647.
Cualquier otro valor mantiene el valor por defecto de 120000."

### WR-02: CHANGELOG states the marketplace transport rule as the rule for every GitHub `owner/repo` source

**File:** `CHANGELOG.md:10`
**Issue:** "A GitHub `owner/repo` source now clones over SSH when your ssh signs in to
github.com, and over HTTPS otherwise." This is true for a marketplace only
(`domain/github-transport.ts:213-215`: `configured` gives SSH first, any other answer gives HTTPS
first). A plugin follows `domain/github-plugin-transport.ts:212-221`. It clones over SSH, and
goes HTTPS first only when the probe reads `not-configured`, the user has no
`GIT_SSH_COMMAND`/`GIT_SSH`/`core.sshCommand`, git does not rewrite the SSH URL, and ssh is
absent or shows a direct hop. A probe answer of `unknown` keeps a plugin on SSH but sends a
marketplace to HTTPS. The README states the plugin rule correctly (`README.md:55`), so the
CHANGELOG contradicts it.
**Fix:** Name the two cases.
```markdown
  - A GitHub `owner/repo` marketplace now clones over SSH when your ssh signs in to github.com, and over HTTPS otherwise. A plugin clones over SSH unless your ssh does not sign in and you have no ssh setting of your own. To always use HTTPS, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.
```
Keep each sentence at 25 words or fewer. The bullet is then about 50 words, so split it into
two sub-bullets to stay under the 40-word limit in `.agents/skills/changelog/rules/entries.md`.

### WR-03: README lists `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` with no accepted values

**File:** `README.md:66`, `README.es.md:66`
**Issue:** The review brief asks that each variable's accepted values match the code. The entry
gives none. `shared/github-base-url.ts:53-96` requires an `https:` URL with no user name,
password, query, fragment or `=`. An empty value counts as unset. Any other value throws
`InvalidGitHubBaseUrlError` on the next GitHub clone or tag read. A user who sets
`http://mirror.example` or `https://user:pw@mirror.example` gets an error the README never
predicted. `.planning/codebase/STACK.md` already records the `=` rule, so the README is the
only place missing it.
**Fix:**
```markdown
- `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`: an `https://` base URL that every GitHub address goes to, SSH addresses included. It cannot hold a user name, a password, a query, a fragment, or `=`. An empty value counts as unset, and any other value fails the command. While it is set, the extension runs no ssh test and makes no SSH attempt.
```
Mirror the change in README.es.md.

### WR-04: marketplace `info` test header says the import closure reaches `platform/git.ts`: it does not

**File:** `test/edge/handlers/marketplace/info.test.ts:30-32`
**Issue:** This sentence was edited in this phase and still says "the import closure of
`edge/handlers/marketplace/info.ts` reaches neither `platform/git.ts` nor `node:https`". A static
import trace shows the opposite for `platform/git.ts`:
`edge/handlers/marketplace/info.ts:10` imports `orchestrators/marketplace/info.ts`, which at line
25 imports `./shared.ts`, and `shared.ts:45` has `import * as defaultGit from
"../../platform/git.ts"`. The sibling header edited in the same phase,
`test/edge/handlers/marketplace/remove.test.ts:35-38`, says the git operations ARE in the graph
through `shared.ts`. The two headers contradict each other. `node:https` is correctly absent, so
the "zero could not rise" conclusion still holds for a different reason.
**Fix:**
```ts
// replacement is NOT an offline proof: the import closure of
// `edge/handlers/marketplace/info.ts` reaches the git operations through
// `orchestrators/marketplace/shared.ts` but no HTTP client, and `info` runs no git, so a
// zero here could not rise whatever this surface did. git runs as a child process ...
```

### WR-05: three test headers still say "the door is in the import graph" after the door was redefined as `https.request`

**File:** `test/edge/handlers/plugin/update.test.ts:83-86`, `test/edge/handlers/plugin/uninstall.test.ts:40-42`, `test/edge/handlers/plugin/enable-disable.test.ts:146-150`
**Issue:** This phase redefines "the door" as `https.request`, Node's in-process HTTPS client.
It rewrites the surrounding sentences, but leaves these:
- `update.test.ts`: "this handler's orchestrator is the one documented git-operations
  exemption, so the door is genuinely in its import graph".
- `uninstall.test.ts`: "the door is in the graph only because
  `orchestrators/marketplace/shared.ts` ... also re-exports the git operations".
- `enable-disable.test.ts`: "The git transport IS in this handler's import graph ... could not
  rise even with the door correct".

`https.request` cannot be in any extension import graph, because the `no-network-modules` rule
pack bans every Node network module. What the graph holds is the git operations. The
`update.test.ts` sentence is false as written, and the other two use "door" in its old meaning
inside a paragraph that now uses it in the new one. Each header is therefore self-contradictory
about what the trap guards.
**Fix:** Replace the stale phrase in each header.
- `update.test.ts` and `uninstall.test.ts`: "the git operations are genuinely in its import
  graph".
- `enable-disable.test.ts`: change "The git transport IS in this handler's import graph" to "The
  git operations ARE in this handler's import graph", and change "even with the door correct" to
  "even if the trap saw git".

### WR-06: codebase docs give the wrong `npm run lint` scope on lines this phase edited

**File:** `.planning/codebase/STACK.md:46`, `.planning/codebase/CONVENTIONS.md:41`
**Issue:** Both say lint "covers `extensions tests scripts eslint.config.js`" and runs `eslint
extensions tests scripts eslint.config.js`. `package.json:98` runs `eslint extensions test
features scripts eslint.config.js`. The directory is `test`, not `tests`, and `features` is
linted. The STACK.md line was rewritten in this phase (eslint version and line count updated)
and the CONVENTIONS.md date was bumped to 2026-11-30, so the "checked against the tree" claim
does not hold for these lines.
**Fix:** In both files replace the list with `extensions test features scripts eslint.config.js`.

## Info

### IN-01: "every GitHub tag read" over HTTPS is broader than the code

**File:** `README.md:64`, `README.es.md:64`, `.planning/codebase/STACK.md:80`, `docs/env-vars.md:315`
**Issue:** `tagReadUrl` (`domain/github-transport.ts:117-125`) returns `networkCloneUrl(source)`
for a `url` source, which is the address as the user typed it. A dependency whose `url` source is
`git@github.com:o/r.git` is therefore still listed over SSH with `PREFER_HTTPS=1`.
The same docs say elsewhere that such a source "still clones as written", so the tag-read wording
is the odd one out. `README.md:55` carries the correct caveat. The variable list does not.
**Fix:** Append "A source that you write as an SSH address stays as written" to the
`PREFER_HTTPS` entry, or say "every GitHub `owner/repo` tag read".

### IN-02: README Windows sentence drops the conditions, and the "full rules" link does not hold the Windows order

**File:** `README.md:55`, `README.es.md:55`, `docs/env-vars.md:309-319`
**Issue:** "It tries HTTPS only after an SSH key or host key failure, and then tries SSH once
more." Two details are missing. HTTPS also needs no user ssh setting, no git rewrite of the SSH
URL, and a direct `ssh -G` hop through git (`github-plugin-transport.ts:143-145`, `186-192`). The
final SSH attempt happens only if the HTTPS attempt fails (`github-plugin-transport.ts:182-184`),
which "and then" does not say. The sentence ends with "For the full rules, see Environment
variables", but `docs/env-vars.md:317` says only "Off Windows ...". The Windows order is
documented nowhere a user can follow the link to.
**Fix:** Add "when you have no ssh setting of your own" and "If HTTPS also fails, it tries SSH
once more". Add one Windows sentence to `docs/env-vars.md` under "Variables that choose the
GitHub transport".

### IN-03: smaller omissions in the README variable list

**File:** `README.md:59-69`, `README.es.md:59-69`
**Issue:**
- The "Environment variables" heading is level 4 under "Git authentication", but most of its
  variables are not about authentication.
- `GIT_ALLOW_PROTOCOL` does not say the list is colon-separated and that names match exactly
  (`git-process.ts:545-547`).
- The `GIT_SSH_COMMAND`/`GIT_SSH` entry does not say that `PREFER_HTTPS` and the base override
  win over it.

**Fix:** Optional. Promote the heading to level 3 and add one clause to each entry.

### IN-04: CHANGELOG entry has no PR number and no issue credit yet

**File:** `CHANGELOG.md:5`
**Issue:** `.agents/skills/changelog/rules/entries.md:8` requires the PR number as the last token
of the top bullet, and credit for non-`@acolomba` reporters. `.planning/PROJECT.md` lists both
(PR number, issue #325 credit) as open items to finish when the PR opens, so this is tracked.
Record it here so it is not missed. Also run `pre-commit run --files CHANGELOG.md` after the
edit.
**Fix:** Add `Thanks to ..., who requested this in #325. (#NNN)` once the PR exists.

### IN-05: ROADMAP.md and STATE.md contradict PROJECT.md and the 08-06 summary

**File:** `.planning/ROADMAP.md:539-545,558`, `.planning/STATE.md:35-37`
**Issue:** ROADMAP shows "5/6 plans executed", `08-06-PLAN.md` unchecked, and the progress row
"5/6 In Progress". STATE shows "Plan: 5 of 6", "Ready to execute Phase 8", and "Current focus:
Phase 6". Yet `08-06-SUMMARY.md` exists and PROJECT.md's new status paragraph says "All eight
phases are done". The orchestrator may update these after verification, but at HEAD the three
planning files disagree, and the milestone audit reads them.
**Fix:** Check `08-06-PLAN.md`, set the row to 6/6, and update STATE position and focus before
`/gsd-audit-milestone`.

---

_Reviewed: 2026-11-30_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

Counts: critical 0, warning 6, info 5, total 11
