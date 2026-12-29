---
phase: 04-current-models
plan: "03"
subsystem: hooks
tags: [path-rules, gitignore, if-field, disallowed-tools, parity-ledger]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The ledger rows of the path rules with their limits, and the backlog entry PATHRULE-01"
provides:
  - "Path rules of a hook's if and of disallowed-tools that match the files that Claude Code 2.1.358 matches"
  - "PathRuleMode (if or deny), and a set of tools for each path rule in each mode"
  - "Claude Code's two texts for an edit and a write of a file under a Read rule"
  - "The first part of the row D-CPL4-09, and the closed backlog entry PATHRULE-01"
affects: [04-05, the hook conditions of a later phase, the milestone audit]

actuals:
  tokens: 150789
  tasks: 3
  commits: 3
  plan_head_before: f06205cfdd7b17aef49d069a8fd272ed63bfec95
  plan_head_after: 06bddc41dd8972674249382c569ec0d3353cf240

tech-stack:
  added: []
  patterns:
    - "Path rules have a tokenizer of their own. Command rules keep theirs, and both share the walk over reachable positions"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts
    - extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts
    - extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - features/hook/configuration.feature
    - features/skill/run-tool-limits.feature
    - features/slash-command/run-tool-limits.feature

key-decisions:
  - "A path rule compiles in one of two modes, which differ in where dir/** is anchored and in the tools that the rule covers (D-CPL4-09)"
  - "Write(<path>) in disallowed-tools goes on to refuse writes, although Claude Code ignores it (D-CPL4-09)"
  - "src/ is read as src, an unclosed [ stays a plain letter, and **/src/** does not select a folder src that is or holds the working directory"

patterns-established:
  - "A new user of compileIfPredicate names its mode. The default is the mode of a hook's if"

# PATHRULE-01 is an entry of the backlog and no requirement of the milestone.
requirements-completed: []

coverage:
  - id: D1
    description: "A path rule in a hook's if selects the files and the tools that Claude Code selects"
    verification:
      - kind: e2e
        ref: "features/hook/configuration.feature#An if path condition fires only on the tool that its rule names"
        status: pass
      - kind: e2e
        ref: "features/hook/configuration.feature#An if path condition selects a file with no folder between, and every file below a folder that it names"
        status: pass
      - kind: e2e
        ref: "features/hook/configuration.feature#An if path condition reads its signs and letter case as Claude Code does"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/if-field/glob.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A path rule in disallowed-tools refuses what Claude Code refuses, a Read rule on an edit and a write included"
    verification:
      - kind: e2e
        ref: "features/skill/run-tool-limits.feature#A path rule refuses a <call> that its pattern selects in Claude Code"
        status: pass
      - kind: e2e
        ref: "features/skill/run-tool-limits.feature#A Read path rule refuses an edit and a write of its file with Claude Code's texts"
        status: pass
      - kind: e2e
        ref: "features/slash-command/run-tool-limits.feature#A command whose Read rule names a file has a write of that file refused"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The ledger, the two pages, the changelog, the decision row, and the backlog say how path rules match"
    verification:
      - kind: other
        ref: "npm run check:parity, and list-fits.mjs"
        status: pass
    human_judgment: true
    rationale: "The maintainer reviews D-CPL4-09, which keeps Write(<path>) as a wanted difference and lets a hook with Edit(...) run less often."

duration: 45min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 03: Path rules Summary

**One matcher of our own reads path rules as gitignore patterns with two modes, so a hook's `if` and a skill's `disallowed-tools` select the files and the tools that Claude Code 2.1.358 selects.**

## Performance

- **Duration:** about 45 min
- **Started:** 2026-12-27T01:19:37Z
- **Tasks:** 3
- **Files modified:** 24

## Accomplishments

- `**` stands for zero or more folders, a pattern that names a folder holds for every file below it, `?`, `[...]`, and `\` are signs, and letter case and a leading `./` do not count.
- In an `if`, `Read(...)`, `Edit(...)`, and `Write(...)` each fire only on the tool that they name.
- In `disallowed-tools`, `Read(secrets/**)` keeps the model from reading, searching, editing, and writing in every folder of that name, with Claude Code's texts.
- Six ledger rows, two pages, the decision row, and the backlog entry say so.

## Task Commits

1. **Task 1: The path rules of `if`** - `34fe64d` (fix)
2. **Task 2: The path rules of `disallowed-tools`** - `b3b3ece` (fix)
3. **Task 3: Ledger, documents, decision, backlog** - `06bddc4` (docs)

The tracer gate after Task 1: its scenarios and its direct coverage passed on the code of the commit. They passed again on the last commit.

## Callers traced

- `compilePathGlob`: only `bridges/hooks/if-field/index.ts`.
- `compileIfPredicate`: `bridges/hooks/event-router.ts` (two places) and `bridges/hooks/skill-hook-overlay.ts` for hooks, and `orchestrators/run-settings/limit-rules.ts` for limits. `domain/components/hooks.ts` takes it as a callback. The hook callers keep the default mode `if`, and `limit-rules.ts` passes `deny`.
- `ifFires`: the dispatch of hooks, and `tool-limits.ts` for path and command limits.
- `IF_PREFIX_TARGETS`: only `if-field/index.ts`.
- The tools of a path limit: `inspectionTools` of `orchestrators/fork/hook-guard.ts`. `edit` and `write` are not in its list of four, so nothing changes. The case "a path-specific Read rule excludes every inspection tool before the guard loads" covers a `Read` limit and passes unchanged, so no row was added.

## How each new scenario failed before the change

`features/hook/configuration.feature`, on the code before the change ("5 scenarios (2 passed, 3 failed)"; the two that passed are the older path scenarios):

- `An if path condition fires only on the tool that its rule names`: the hook with `Edit(src/**)` also ran on the write, and the one with `Read(src/**)` also on the search.
- `An if path condition selects a file with no folder between, and every file below a folder that it names`: only the hook `children` ran, on `src/b.txt`. The runs of the `**` rules on `a.txt` and `src/b.txt`, and every run on `src/deep/c.txt`, were missing.
- `An if path condition reads its signs and letter case as Claude Code does`: only the `./` rule on `a.txt` ran. The runs of `?` and `[...]`, and the `./` rule on `lib/a.txt`, were missing.

The limits, with the three source files of Task 1 put back to the base ("7 scenarios (7 failed)"):

- `A path rule refuses a <call> that its pattern selects in Claude Code`: each of the five examples ran the call. `server.key` and `src/a.txt` were written (`returned: Successfully wrote to server.key`), and the three reads returned `secret`. Expected was `failed: File is in a directory that is denied by your permission settings.`
- `A Read path rule refuses an edit and a write of its file with Claude Code's texts`: `edit returned: Successfully replaced 1 block(s) in a.txt.` and `write returned: Successfully wrote to a.txt` stood in place of the two texts.
- `A command whose Read rule names a file has a write of that file refused`: `write returned: Successfully wrote to a.txt` stood in place of the text.

All of them pass now, and the output names each one.

## Verification

- Direct coverage of the eight pairs that the plan names: exit 0, which means 100% for each.
- The six feature files of the two verify commands, on the last commit: 156 scenarios and 2168 steps, all passed.
- `npm run check:static` on the last commit: exit 0.
- `check:parity` passed, `list-fits.mjs` printed `the list fits the ledger`, and the six rows have the planned number of limits.
- A scratch script, not committed, compared 200,000 random patterns in the mode `if` with the npm library `ignore` 7.0.17: no difference. The generator made no `//`, no `***`, and no slash at the end. There we follow the plan and differ from that library on purpose: `src//a.ts` selects its file, `***` selects nothing, and `src/**/` selects the files directly in `src` too.
- Time: a pattern of 10,001 characters of `**/a/` against a path of 4 KB took 65 ms, and 200,000 `[` took 44 ms.

**Old unit rows.** The old test files were run against the new code. In `glob.test.ts`, 9 cases stated the old behavior or the old tokens, and 4 Windows cases failed only because the path module is now the fourth argument. In `index.test.ts` 3 cases and in `hook-if-targets.test.ts` 1 case stated the old sets of tools. All were changed, and so was each title that said the old behavior. No case of a Bash or PowerShell rule changed. In `limit-rules.test.ts` and `tool-limits.test.ts`, every old case still passes.

**The mode in a background child (D-RG5-07).** The unit case "D-CPL4-09: an inherited Read rule refuses a write in a folder of its name at any depth" proves that inherited rules compile in the mode `deny`.

**From refused to allowed.** No row of the two unit tests. A comparison of 600,000 random pairs of pattern and file, old code against new, found only these groups. The plan's table requires each of them, except the bare `***`:

- A pattern that starts with `!` or `#` matches nothing. `\!x.ts` names such a file.
- `[a].txt` names `a.txt` and not `[a].txt`, and `?` is a sign. The old code read both as plain letters. A `\` is an escape and no letter.
- `src/**.ts` no longer crosses a folder.
- A pattern with `***` as a folder name matches nothing. The table shows it for `src/***/app.ts`. We read a bare `***` in the same way.
- A space at the end of a pattern falls away, so it no longer names a file whose name ends with a space. Write `\ ` for that.

## The three points that the runs did not settle

- `src/` is read as `src`. The path of a call does not say whether it names a folder, so a file of that name is selected too.
- A `[` that nothing closes stays a plain letter.
- `**/src/**` does not select a folder `src` that is or holds the working directory. `hook.behavior.if-folder-globs` keeps this one limit.

## Numbers of the ledger

1,379 rows, of which 569 work with or without a limit, as before. Limits with PLDG-07: 125, before 146. The closed form refuses 1,032 rows and limits, before 1,053. The maintainer list holds these numbers of this tree.

## Decisions Made

D-CPL4-09 holds the main ones. A maintainer could see these smaller ones differently:

- `Read()` in `disallowed-tools` refuses every call that a `Read` rule covers, so edits and writes too.
- `./!x` matches nothing, like `!x`, because `./` falls away first.
- Letter case does not count in the folder at which a rule is anchored either, also on Linux.
- When several path rules match one call, the first one of the list gives the text.
- `docs/hooks-compatibility.md` advised `Read(...)` to select a search by its path. That no longer works, so it now says to leave `if` out and to let the script read the path.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A rule anchored at the root of the filesystem matched nothing**

- **Found during:** Task 1
- **Issue:** With `/` as the working or home folder, the base ended with `/`, and no path lay below it.
- **Fix:** The base loses its last separator. Four unit cases hold it.
- **Files modified:** `bridges/hooks/if-field/glob.ts`, `test/bridges/hooks/if-field/glob.test.ts`
- **Committed in:** `34fe64d`

**2. [Rule 1 - Bug] Moved line references in the page of skills and commands**

- **Found during:** Task 3
- **Issue:** The page names scenarios by line, and the new scenarios moved 20 of these references.
- **Fix:** Each reference was mapped to the new line of the same scenario.
- **Files modified:** `docs/skills-commands-compatibility.md`
- **Committed in:** `06bddc4`

**Total deviations:** 2 auto-fixed (both Rule 1). No scope creep.

## Issues Encountered

- The ledger rows `hook.if.Read` and `hook.if.Edit` cite the scenarios about folders and signs, whose hooks use `Write(...)`. The three rules share one matcher, and unit cases show folders for all three. `thin` in `02-MAP.json` does not name this, because the plan does not list that file.
- `docs/skills-commands-compatibility.md` shows many changed lines, because a longer cell made the formatter pad the whole table again.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three commits are ancestors of HEAD, the modified files exist, no package was installed, and `package-lock.json` is unchanged.
