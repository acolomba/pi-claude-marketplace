---
phase: 05-skill-effort-and-tool-limits
plan: 07
subsystem: skills
status: complete
tags: [skills, commands, install, effort, disallowed-tools, frontmatter, tool-limits, cucumber]
requires: [05-06]
provides:
  - invocationFieldWarnings in domain/invocation-frontmatter.ts, which replaces droppedInvocationFieldsWarning and returns the dropped-fields line, then the unknown effort line
  - fieldWarnings (a list of install lines) on each staged skill and on the staged text of each command
  - the late judge of a pi-subagents child refuses a hook's rewrite into a skill start or a child start under an inherited whole Skill or Agent rule, with the child text
affects: [05-08]
tech-stack:
  added: []
  patterns:
    - "Each install line of a skill or command is one discovery warning, so the install header counts lines"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - test/orchestrators/run-settings/tool-limits.test.ts
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - test/domain/invocation-frontmatter.test.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - test/bridges/skills/stage.test.ts
    - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
    - test/bridges/commands/staged-command.test.ts
    - extensions/pi-claude-marketplace/bridges/commands/stage.ts
    - test/bridges/commands/stage.test.ts
    - features/skill/frontmatter.feature
    - features/slash-command/frontmatter.feature
    - docs/skills-commands-compatibility.md
    - docs/research/parity-gaps/skills-commands.md
key-decisions:
  - "Install no longer names effort or disallowed-tools as dropped fields; the six other fields keep the one dropped-fields line (D-RG5-06, amends D-CF1-05)"
  - "Install names an effort value that is not an effort word with [<source>] unknown effort value <value> -- the session's thinking level applies, after the dropped-fields line; a string is cut to 64 characters, then JSON-quoted, and a list or a mapping shows only its kind (D-RG5-06)"
  - "In a pi-subagents child, the late judge also refuses a hook's rewrite into a skill start or a child start under an inherited whole Skill or Agent rule, with the child text; an inherited whole built-in tool stays with the early judge (D-RG5-07)"
requirements-completed: []
duration: 22min
completed: 2026-12-17
actuals:
  tokens: 40500
  tasks: 2
  commits: 3
plan_head_before: d1413ebef42a3c7dcaf5028197eb3cbff5773c8e
plan_head_after: d48ebfd0b66270bd01988fba4380a7583b238f55
coverage:
  - id: D1
    description: "Install stops naming effort and disallowed-tools as dropped, for a skill and for a command"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/skill/frontmatter.feature#Installing a skill that sets fields pi cannot honor reports them"
        status: pass
      - kind: other
        ref: "features/slash-command/frontmatter.feature#A command that sets only fields pi honors or that have their own decision reports no dropped field"
        status: pass
      - kind: unit
        ref: "test/domain/invocation-frontmatter.test.ts#D-CF1-05: gives no warning for effort and disallowed-tools, which apply during the run"
        status: pass
    human_judgment: false
  - id: D2
    description: "Install names an effort value that does not apply, after the dropped fields of the same skill or command"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/skill/frontmatter.feature#Installing a skill whose effort pi does not know reports the value"
        status: pass
      - kind: other
        ref: "features/slash-command/frontmatter.feature#Installing a command whose effort pi does not know reports the value"
        status: pass
      - kind: unit
        ref: "test/domain/invocation-frontmatter.test.ts#D-RG5-06: names an effort value that is a string that holds an escape sequence"
        status: pass
    human_judgment: false
  - id: D3
    description: "A child's late judge refuses a hook's rewrite into a skill start or a child start under an inherited whole Skill or Agent rule"
    requirement: FMRUN-02
    verification:
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#D-RG5-07: the late judge refuses a hook's rewrite into a child start under an inherited Agent with the child text"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#D-RG5-07: the late judge refuses a hook's rewrite into a read of a staged SKILL.md under an inherited Skill with the child text"
        status: pass
    human_judgment: false
---

# Phase 05 Plan 07: Install Lines for Effort and Tool Limits Summary

Install now reports what this phase changed. It no longer names `effort` or `disallowed-tools` as dropped fields of a skill or command, and it names an `effort` value that does not apply: `[<source>] unknown effort value "turbo" -- the session's thinking level applies`. Before the plan's tasks, one commit closed a hole that the review of 05-06 found: a hook could rewrite a call in a background child into a skill start or a child start that an inherited whole `Skill` or `Agent` rule forbids.

## Performance

- Duration: about 22 min (2026-12-17, 06:06 to 06:28 UTC), after the required reading
- Tasks: 2 of 2, plus the review fix
- Files changed: 14 (594 insertions, 189 deletions)

## What was built

- Review fix, `orchestrators/run-settings/tool-limits.ts`:
  - `inheritedStartRefusal` holds the inherited whole `Skill` and `Agent` checks. Both judges call it. The early judge calls it after the whole built-in tools and the inherited MCP rules. The late judge calls it right after the record's whole built-in tools.
  - In a child, a `subagent` call that a hook rewrote from `action: "list"` into a launch, and a `read` that a hook rewrote into a read of a staged `SKILL.md`, are now refused after the hooks with `Error: No such tool available: <tool>. <tool> is disabled for this session, in subagents as well as here.`, the early judge's text.
  - An inherited whole built-in tool gets no second look, because a hook cannot change the tool's name.
- `domain/invocation-frontmatter.ts`:
  - `UNHONORED_FIELDS` holds six fields: `model`, `agent`, `context`, `background`, `hooks`, `paths`.
  - `invocationFieldWarnings(sourceName, frontmatter)` returns the dropped-fields line, then the effort line.
  - The effort line comes only from an own `effort` key whose value is neither null nor a blank string and that `parseSkillEffort` does not read.
  - How the value shows: a string is cut to 64 characters, `...` goes inside the quotes, and the result is JSON-quoted. A number or a boolean shows as its text. A list shows as `a list`, and any other value as `a mapping`.
- Bridges:
  - `bridges/skills/stage.ts`: `StagedSkill.fieldWarnings` replaces `droppedFields`, and every line is pushed.
  - `bridges/commands/staged-command.ts`: `StagedCommandText.fieldWarnings` is required, and it is empty for a parse failure.
  - `bridges/commands/stage.ts`: pushes every line.
  - Each line stays one discovery warning, so the header counts lines.
- Scenarios:
  - Three in each frontmatter feature were updated. The tidy scenarios gain `effort: high` and `disallowed-tools: Bash` and still report no diagnostic.
  - Two were added: "Installing a skill whose effort pi does not know reports the value" and "Installing a command whose effort pi does not know reports the value".
- Docs:
  - `docs/skills-commands-compatibility.md`: the "Frontmatter fields" bullet and the table row list six fields. A new bullet says that `effort` and `disallowed-tools` apply while the skill or command runs, and it names the effort line.
  - `docs/research/parity-gaps/skills-commands.md`: the dropped-fields row lists six fields, and the line references to `invocation-frontmatter.ts` were updated.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| review fix | c75c81d6 | fix(skills): judge a child's whole Skill and Agent limits after hooks |
| 1 | cba896f3 | feat(skills): stop naming effort and disallowed-tools as dropped |
| 2 | d48ebfd0 | feat(skills): name an effort value that does not apply at install |

## Red evidence

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

| Scenario or cases | Red run | How it was red | Failing step and result |
|---|---|---|---|
| The review fix's unit cases | `05-07-red-hole-unit.txt` | the new cases against the sources at d1413ebe | 6 of 169 cases fail. Example: "the late judge refuses a hook's rewrite into a child start under an inherited Agent with the child text": actual `undefined` |
| The six updated scenarios of the two frontmatter features | `05-07-red-task1.txt` | the updated features against the sources at c75c81d6 | `Then the command reports these results:`: for "A command that sets every field pi cannot honor reports them in its frontmatter order", actual `[audit] dropped fields: paths, hooks, background, context, agent, effort, model, disallowed-tools`. 30 scenarios: 24 passed, 6 failed |
| Installing a skill / a command whose effort pi does not know reports the value | `05-07-red-task2.txt` | the new scenarios against the sources at cba896f3 | `Then the command reports these results:`: the expected diagnostic row `Plugin "demo" [project] installed; 1 declared component has a note.` with `[review] unknown effort value "turbo" -- the session's thinking level applies` is missing (the same for `[deploy]`). Each run: `1 scenario (1 failed)` |

The green runs are in `05-07-green-hole-unit.txt`, `05-07-green-task1.txt`, and `05-07-green-task2.txt`.

## Verification

- Review fix:
  - `tool-limits.test.ts` and `test/edge/run-settings.test.ts` pass (204 cases).
  - Direct coverage of the tool-limits pair exits 0.
  - ESLint on the two files and `fallow health` are clean.
  - The commit hook (`check:commit`) passed.
- Task 1: the whole `<verify>` block passed (`05-07-verify-task1.sh`, output `05-07-green-task1.txt`):
  - The four test files: 124 cases.
  - Direct coverage of the domain pair.
  - The five greps.
  - `check:features`.
  - The anchored run prints `1 scenario (1 passed)`.
  - The adapter profile over the two features: 30 scenarios passed.
  - Tracer gate: the commit hook changed no file, so the committed tree is the tree that the verify passed on. ⚡ Tracer verified end-to-end, then the plan expanded.
- Task 2: the whole `<verify>` block passed (`05-07-verify-task2.sh`, output `05-07-green-task2.txt`):
  - The four test files: 145 cases.
  - Direct coverage of the four pairs.
  - The three greps.
  - `check:features`.
  - Both anchored runs print `1 scenario (1 passed)`.
  - The adapter profile over the two features: 32 scenarios passed.
  - `npx fallow dupes --fail-on-issues` exits 0.
- Acceptance: `rg -n 'dropped fields'` over the two documents shows no line that names `effort` or `disallowed-tools` as dropped.
- `npx tsc --noEmit` is clean. Every commit hook passed. The full `npm run check` was not run, as instructed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A child's late judge did not judge an inherited whole `Skill` or `Agent` rule again**
- Found during: the orchestrator's review of 05-06, closed before Task 1 as the prompt asked
- Issue: a `PreToolUse` hook could rewrite a call that starts nothing into a skill start or a child start, and the late judge let it pass.
- Fix: `inheritedStartRefusal`, which both judges call, with the early judge's child text. Eight unit cases were added (six failed before the fix), and one existing title was corrected.
- Files modified: `orchestrators/run-settings/tool-limits.ts`, `test/orchestrators/run-settings/tool-limits.test.ts`
- Commit: c75c81d6

**2. [Rule 3 - Blocking] The reviewed clone markers of the two stage modules marked no clone group**
- Found during: Task 2
- Issue: the plan asks to restore the marker above a line that its group still spans. With both markers removed, `fallow dupes` finds no clone group in either module. It also finds none with the markers removed from the sources at cba896f3, so the group was gone before this plan.
- Fix: both markers stay removed, because no line is left for them to mark.
- Commit: d48ebfd0

### Plan-text notes

**3. Some test inputs were changed so that each case still proves order.** In `staged-command.test.ts`, three cases used `effort: high` as the second dropped field. They now use `agent: helper`, so each case still names two fields in order. The case "names the fields pi cannot honor ..." keeps `effort: high` and adds `agent: helper`. That case proves both the order and that `effort` is not named.

**4. Two cases cover the new lines at the bridge level.** The commands stage case on line order now also gives `deploy.md` the fields `effort: turbo` and `agent: helper`. A new skills stage case gives one skill both lines as two warnings.

**Total deviations:** 1 auto-fixed bug and 1 auto-fixed blocking issue, plus 2 plan-text notes. **Impact:** the bug fix closes a fail-open path in a child. No other change in behavior.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-05-31 is mitigated: a string is cut to 64 characters, then JSON-quoted (a unit case shows an escape sequence and a newline escaped), a list or a mapping shows only its kind, and the own-key read ignores a prototype `effort` (unit case).

## Questionable decisions

1. **The early judge's order changed a little.** For inherited rules without a specifier, the early judge now checks the MCP rules before the `Skill` start. Before, the `Skill` check came first. A `Skill` start is a `read` or a `run_plugin_command` call, and neither is MCP-shaped, so no call gets a different text. The other option was a second helper that keeps the old order.
2. **The late judge checks inherited whole `Skill` and `Agent` rules right after the record's whole built-in tools.** This comes before the rewrite check of path rules and before the record's own `Skill(<name>)` and `Agent(<type>)` rules. So a call that both an inherited whole rule and a record rule refuse gets the child text, as it does before the hooks. The other option was to put the check after the record's rules.
3. **A value that is not a string, number, boolean, or list shows as `a mapping`.** YAML gives only those kinds and mappings. A `Date`, which a YAML 1.1 timestamp can give, would also show as `a mapping`. The other option was a separate word for it.
4. **The 64-character cut counts code points**, not UTF-16 units, so an emoji is never split in two. The plan says "characters".
5. **`StagedCommandText.fieldWarnings` is required**, as the plan says. Every staged-command assertion now carries `fieldWarnings`.
6. **Both reviewed clone markers are removed.** See deviation 2. The other option was to keep the markers, because fallow never reports a stale `code-duplication` marker. But each one would hide a future clone that a review never saw.
7. **`requirements-completed` is `[]`.** `requirements.ready-ids` reports FMRUN-01 and FMRUN-02 as blocked by the sibling plan 05-08.
8. **The data-row test titles of the dropped-fields rows keep `D-CF1-05`.** This holds also for the rows that prove that `effort` and `disallowed-tools` are not named. The effort rows cite `D-RG5-06`.

## Next

Ready for 05-08.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts (`export function invocationFieldWarnings`)
- FOUND: c75c81d6, cba896f3, d48ebfd0 (ancestors of HEAD)
