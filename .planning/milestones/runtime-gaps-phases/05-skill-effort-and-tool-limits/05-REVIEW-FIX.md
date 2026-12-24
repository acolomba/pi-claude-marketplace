---
phase: 05-skill-effort-and-tool-limits
fixed_at: 2026-12-17T10:30:00Z
review_path: .planning/phases/05-skill-effort-and-tool-limits/05-REVIEW.md
iteration: 2
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report

**Fixed at:** 2026-12-17T09:27:00Z
**Source review:** .planning/phases/05-skill-effort-and-tool-limits/05-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 16 (4 Critical, 3 Warning, 9 Info; IN-03 and IN-09 share one commit, and IN-07 and IN-08 share one commit)
- Fixed: 16
- Skipped: 0

The fixes ran in the main checkout on `features/runtime-gaps`, with no
worktree. Each commit passed the commit hook (`npm run check:commit`). The
checks before the last commit, listed under "Verification", ran in the same
checkout. The red runs are kept in the session scratch directory as
`05-fix-<finding>-red.txt` (scenario) and `05-fix-<finding>-unit-red.txt`
(unit).

## Fixed Issues

### CR-01: A proxy call that names a limited MCP tool whose own name contains `__` passes the limit

**Status:** fixed: requires human verification (logic)
**Commit:** a65c09cb
**What changed:** With no server in the call, a limit on a whole server refuses
a proxy call, because pi-mcp-adapter reads a tool's own name on every server
before it reads a prefix. Under a limit on one tool, the call passes only when
no spelling of it names that tool: an `mcp__` name with another server's prefix
passes unless it is the tool's own name, and other names pass unless they end in
the tool's name or are the adapter's cut form of it. The check also knows the
adapter's legacy prefix (`_5f_`), its cut forms with `-` read as `_`, and own
names with characters outside letters, digits, and `_`.
**Tests and scenarios:** proxy table rows in the judge's unit test (now
`test/orchestrators/run-settings/mcp-limits.test.ts`); scenario "A proxy call
that names a limited MCP tool whose own name holds two underscores is refused
(D-RG5-03)" in `features/skill/run-tool-limits.feature`.
**Red evidence:** `05-fix-CR-01-red.txt`. The scenario is red by its text only:
the stub server cannot hold a tool whose own name the old code misread on a
second server, so the red run shows the call passing with the old text.

### CR-02: A namespace proxy call with any `action` key passes every MCP limit and still runs the tool

**Status:** fixed: requires human verification (logic)
**Commit:** d0f72c2c
**What changed:** The judge reads a proxy input as the adapter runs it. The
`mcp` gateway calls a tool only for a set `tool` with no `action` and no
`cancelTask`, and reads an empty `server` as no server. A namespace proxy calls
nothing for an empty tool or one that is not a string, and reaches its own
server whatever else the call holds.
**Tests and scenarios:** gateway and namespace proxy rows (now in
`mcp-limits.test.ts`); scenario "A proxy call that names a limited MCP tool
whose own name holds two underscores is refused, also with an empty server
(D-RG5-03)".
**Red evidence:** `05-fix-CR-02-red.txt` (red by text, as CR-01).

### CR-03: `Skill(<name>)` compares a command's Pi name with Claude Code's name, so it misses shortened names and every command on Windows

**Status:** fixed: requires human verification (logic)
**Commit:** b9ae26b5
**What changed:** The plugin name table maps each loaded command's Pi name to
its Claude Code name (the stored name, or `<plugin>:<name>` for a frontmatter
`name`), and `Skill(<name>)` compares that name. A command staged with no
stored name is judged by its Pi name. Install no longer rewrites the
`disallowed-tools` value of the frontmatter into Pi names.
**Tests and scenarios:** unit cases in `test/domain/skill-tokens.test.ts`,
`test/edge/skill-aliases.test.ts`, `test/orchestrators/skill-alias-state.test.ts`,
`test/orchestrators/typed-expansion.test.ts`, and the Skill rows (now in
`start-limits.test.ts`); scenario "A Skill name limit refuses a plugin command
the model runs by its Claude Code name, which its Pi name shortens or its
frontmatter name replaces".
**Red evidence:** `05-fix-CR-03-red.txt`, `05-fix-CR-03-unit-red.txt`.

### CR-04: `Agent(<type>)` compares the raw `agent` input, which pi-subagents trims before it resolves the agent

**Status:** fixed: requires human verification (logic)
**Commit:** 50221774
**What changed:** The judge trims the agent and refuses the alias that install
gives the plugin agent's file, `pi-claude-marketplace-<plugin>-<agent>`, for
`subagent` and `subagent_launch`. A name that is not a string starts no child
in pi-subagents and still passes. A user's own agent can be started by its
aliases or local name, which the extension cannot see; the compatibility
document names that gap.
**Tests and scenarios:** Agent rows (now in `start-limits.test.ts`); scenario
"An Agent type limit refuses a subagent call for that agent by the alias of its
file or with spaces around its type".
**Red evidence:** `05-fix-CR-04-red.txt`, `05-fix-CR-04-unit-red.txt`.

### WR-01: `disallowed-tools: Agent` does not stop children that a `tasks` or `chain` call starts, and nothing documents this

**Status:** fixed: requires human verification (logic)
**Commit:** 461f0424
**What changed:** The source of pi-subagents 0.89.2 shows that each child of a
workflow, a `tasks` run, or a `chain` goes through the workflow runner, which
calls `subagent_launch` first only when Pi has that tool; `resume` and the
schedule actions start children with no such call. Under a whole `Agent` limit,
and while the run's limits are too large to reach a child, the judge refuses
those actions, and refuses a workflow, `tasks`, or `chain` call when Pi has no
`subagent_launch`. `Agent(<type>)` refuses a `tasks` run or a `chain` with a
step for that agent, `parallel` groups included. D-RG4-02 for hooks is kept.
**Tests and scenarios:** unit rows in `test/domain/components/hooks/agent-call.test.ts`
and the Agent rows (now in `start-limits.test.ts`); scenario "An Agent limit
refuses a resume of a child, and a tasks run when pi has no subagent_launch to
ask before each child".
**Red evidence:** `05-fix-WR-01-red.txt` (red by text), `05-fix-WR-01-unit-red.txt`.

### WR-02: A failed source proof lets the `Agent` call through, though the header says it refuses

**Status:** fixed
**Commit:** 8fe6931e
**What changed:** The source proof answers own, foreign, or unknown, and keeps
no unknown answer. The judge refuses an unknown source while an `Agent` limit
is open. The hooks still read an unknown source as another package's (D-RG4-01).
**Tests and scenarios:** `test/bridges/hooks/agent-tool-source.test.ts`,
`test/bridges/hooks/mcp-tool-view.test.ts`, `test/bridges/hooks/dispatch.test.ts`,
and the unknown-proof cases of the judge. No scenario: the harness has no way
to make a real `package.json` unreadable during a call.
**Red evidence:** `05-fix-WR-02-unit-red.txt`.

### WR-03: The install line for a bad `effort` escapes only C0 controls, so C1 and bidi controls reach the terminal

**Status:** fixed
**Commit:** 6f5dfbf4
**What changed:** The line shows each control or format character and each line
or paragraph separator as `\u{<hex>}`. The helper moved from the commands bridge
to `shared/hidden-characters.ts`, so both use it.
**Tests and scenarios:** `test/shared/hidden-characters.test.ts`,
`test/domain/invocation-frontmatter.test.ts`; scenario "Installing a skill whose
effort holds a control or bidi character shows each one by its code point".
**Red evidence:** `05-fix-WR-03-red.txt`, `05-fix-WR-03-unit-red.txt`.

### IN-01: Split `tool-limits.ts` (836 lines) before a later phase imports the judge

**Status:** fixed
**Commit:** 7044294f
**What changed:** `tool-limits.ts` (1,091 lines before the split) now holds
`createToolLimitJudge`, the built-in tool and path limits, and the inherited
rules of a background child (281 lines). `limit-rules.ts` reads the rules as
limits, `mcp-limits.ts` judges the MCP limits, and `start-limits.ts` judges the
`Agent` and `Skill` limits. No behavior change. `skill-invocation.ts` and
`command-invocation.ts` stay where they are. `.planning/codebase/ARCHITECTURE.md`
and `STRUCTURE.md` name the new modules; no fallow entry named the file.
**Tests and scenarios:** before the split, `tool-limits.test.ts` held 235 cases,
95 `assert.*` calls, and 85 `verify(...)` calls. After it, the same 235 titles
(compared as sorted lists) and the new Skill case below are split as 92 in
`tool-limits.test.ts`, 56 in `mcp-limits.test.ts`, and 88 in
`start-limits.test.ts`, with the same 95 asserts and 85 verifies. The MCP and
the Agent and Skill cases call their part's function; the cases of the judge's
order, of the early and late judges, of a rejecting read, and of inherited rules
stay with the judge. New:
`limit-rules.test.ts` (25 cases) and one Skill case for a call under no Skill
limit, so each of the four pairs reaches full direct coverage alone. Shared
doubles moved to `test/orchestrators/run-settings/tool-call-doubles.ts`. 261
cases in all. No scenario: no behavior change.
**Red evidence:** none; a refactor with no behavior change.

### IN-02: Each tool call compiles every rule again and can write the rule text to the debug log

**Status:** fixed
**Commit:** ea6cb6c6
**What changed:** The judge keeps the limits of the last rules it compiled and
compiles again only when the rules change or the session's directory moves.
The `if` compiler takes the log it writes to; the judge gives it one that names
only the tool.
**Tests and scenarios:** compile-once and directory-change cases in the judge's
test; a log case in `test/bridges/hooks/if-field/index.test.ts`. No scenario:
the change shows only in the debug log.
**Red evidence:** `05-fix-IN-02-unit-red.txt`.

### IN-03: A model with no thinking gets two useless "open" session entries for each skill start

**Status:** fixed
**Commit:** 45e57799
**What changed:** A start for a model whose only level is `off` changes no level
and appends no entry.
**Tests and scenarios:** `test/orchestrators/run-settings/run-record.test.ts`;
scenario "A typed skill with an effort leaves the level of a model that cannot
think alone".
**Red evidence:** `05-fix-IN-03-red.txt`, `05-fix-IN-03-unit-red.txt`.

### IN-04: Two new scenarios keep the tool running with `sleep 3`, a margin that depends on the machine

**Status:** fixed
**Commit:** c6da0e22
**What changed:** A new step steers once the running tool has created its marker
file and ends the tool by removing it. The two run effort scenarios use it.
**Tests and scenarios:** the two scenarios of `features/skill/run-effort.feature`.
**Red evidence:** none. The race needs a loaded machine; a run with `sleep 0`
still passed (`05-fix-IN-04-race-probe.txt`).

### IN-05: A `SKILL.md` read through a symbolic link, or with another letter case, starts nothing and passes a `Skill` limit

**Status:** fixed (documented, as ruled)
**Commit:** 710e3821
**What changed:** `docs/skills-commands-compatibility.md` names the three reads
that start nothing: a symbolic link, another letter case, and, under
`Skill(<name>)`, a project that is not trusted.
**Tests and scenarios:** none (documents).
**Red evidence:** none.

### IN-06: A non-string item of a `disallowed-tools` YAML list is silently dropped

**Status:** fixed
**Commit:** 4a7b0c5e
**What changed:** A list item that is no string stays skipped (decided before).
A sandboxed probe of Claude Code 2.1.348 showed that it reads each YAML list
item as its own entry, so each item is now split on its own: an unclosed
`Bash(git push` no longer takes in the next item. The unclosed rule still limits
its whole tool (D-RG5-04), where Claude Code limits nothing. The probe is in
`05-UPSTREAM-PROBE.md` and `docs/research/claude-skill-run-settings.md`.
**Tests and scenarios:** `test/domain/tool-list.test.ts`; scenario "A list item
of disallowed-tools whose parenthesis is not closed leaves the next item a limit
of its own".
**Red evidence:** `05-fix-IN-06-red.txt`, `05-fix-IN-06-unit-red.txt`; probe in
`05-fix-IN-06-probe-case/` and `05-fix-IN-06-probe-requests.log`.

### IN-07: `docs/env-vars.md` omits that an oversized limit list refuses the run's `Agent` calls

**Status:** fixed
**Commit:** 47b81c40
**What changed:** `docs/env-vars.md` says that the run's `Agent` calls are
refused while the list is too large for the variable.
**Tests and scenarios:** none (documents).
**Red evidence:** none.

### IN-08: 05-RESEARCH.md says a proxy call makes no nested Pi call, which is wrong for pi-mcp-adapter 7.0.1

**Status:** fixed
**Commit:** 47b81c40
**What changed:** `05-RESEARCH.md` and the comment above `isMcpProxyCall` say
that the adapter hands the call to Pi as a nested call only when its deferred
registry is live, the direct tool is registered and active, the surface is not
frozen, and the arguments pass the tool's schema; otherwise only the outer call
is judged. `docs/hooks-compatibility.md` and `docs/mcp-compatibility.md` already
said this.
**Tests and scenarios:** none (documents and a comment).
**Red evidence:** none.

### IN-09: Impossible-state guard: a try/catch around `record.inputArrived`

**Status:** fixed
**Commit:** 45e57799 (with IN-03)
**What changed:** The try/catch and its test are removed; `inputArrived` calls
no port and cannot throw.
**Tests and scenarios:** `test/edge/run-settings.test.ts` (the case of the
removed guard is gone).
**Red evidence:** none; a removal.

## Verification

All checks ran in the main checkout at `features/runtime-gaps`, after the
last fix commit (7044294f), so they can be repeated from this tree.

- `npm run check:static`: passed (typecheck, lint, lint:workflows, fallow,
  format:check, test:corresponding, check:features).
- Direct coverage of the 18 source-test pairs that the fixes changed
  (`npm run test:coverage:direct -- <tests>`): passed, 100% for each pair.
  The commit hook of 7044294f also ran every pair, because the commit adds
  shared test support.
- Unit tests of those pairs plus `test/index.test.ts`: 1,131 passed, 0 failed.
- `npm run test:cucumber:profile -- --profile adapter features/skill
  features/slash-command features/hook/agent-tool.feature
  features/plugin/subagent-child.feature`: 291 scenarios passed, 3,744 steps
  passed.
- The full `npm run check` was not run here; the orchestrator runs it.

## Iteration 2

**Fixed at:** 2026-12-17T10:30:00Z
**Source review:** the `## Iteration 2` section of
.planning/phases/05-skill-effort-and-tool-limits/05-REVIEW.md
**Iteration:** 2

**Summary:**

- Findings in scope: 7 (1 Critical, 1 Warning, 5 Info)
- Fixed: 7 (R2-WR-01 by a document, as ruled; R2-IN-01 in part, as ruled)
- Skipped: 0

The fixes ran in the main checkout on `features/runtime-gaps`, with no
worktree, from base 629524b2. Each commit passed the commit hook (`npm run
check:commit`). The red runs are kept in the session scratch directory as
`05-fix-R2-<finding>-red.txt` (scenario) and `05-fix-R2-<finding>-unit-red.txt`
(unit).

### R2-CR-01: `disallowed-tools: Agent` does not stop the `refine` action, nor a `steer` that relaunches a paused run

**Status:** fixed: requires human verification (logic)
**Commit:** bfd076e0
**What changed:** A whole `Agent` limit now names the management actions of
pi-subagents 0.89.2 that start no child, read one by one in its source, and
refuses every other action, an unknown one included. Those that start none:
list, get, models, children.list, guide, validate, create, update, delete,
eject, disable, enable, reset, the mission actions (create, list, show,
update, resolve-decision, attach-run, close), worktree.discard,
worktree.cleanup, lane.status, lane.recordMerge, lane.recordSupersession,
refine.show, refine.rollback, the inspector actions (open, command, status,
close), project.status, project.close, status, debug.run, grant-spawn-budget,
interrupt, stop, command.status, command.yield, command.cancel, dismiss,
doctor, the watchdog actions (status, check, configure, recommend-model),
schedule.list, schedule.show, schedule.history, schedule.pause, and
schedule.delete. Those it refuses: resume, refine (a `reviewer` child),
append-step, project.open (a Pi session in a new pane), schedule.create,
schedule.resume, schedule.run, schedule.run-due, every unknown action, and
steer, unless the call sets `steeringRecovery` to `false`, at the top level or
in `options`, with no other value beside it. The source shows that the steer
relaunches a paused run only through its recovery callback; its other paths
deliver to a running child. Stopping and reading a child stay possible. The
action is trimmed as pi-subagents trims it, and a field whose value is the
text `null` counts as absent, as pi-subagents drops it.
**Tests and scenarios:** `test/orchestrators/run-settings/start-limits.test.ts`
names each action of the floor on its side; scenario "An Agent limit refuses a
refine and a steer that can start a child, while a stop and a steer with no
recovery reach pi-subagents".
**Red evidence:** `05-fix-R2-CR-01-red.txt` (the refine reached pi-subagents),
`05-fix-R2-CR-01-unit-red.txt` (12 cases failed against the old source).

### R2-WR-01: A skill or command that an earlier release installed keeps its rewritten `disallowed-tools`

**Status:** fixed (documented, as ruled)
**Commit:** d3d1c9fc
**What changed:** `docs/skills-commands-compatibility.md` says that a
`Skill(<name>)` rule in a plugin that an earlier release installed matches
nothing until the plugin is staged again, by `/claude:plugin reinstall`, or by
`/claude:plugin update` when it has a new version. The old spelling is not read
(RMV-07).
**Tests and scenarios:** none (documents).
**Red evidence:** none.

### R2-IN-01: `Agent(<type>)` lets through a `resume`, a schedule, and a workflow's resumed child, with no recorded reason

**Status:** fixed in part, as ruled: requires human verification (logic)
**Commit:** a8995c85
**What changed:** `Agent(<type>)` refuses a call that names the agent anywhere
pi-subagents starts it from: the call's `agent`, a `tasks` step, a `chain` step,
the `step` of an `append-step`, a `parallel` group in any of them, and
`reviewer` for a `refine`. A `schedule.create` is refused under any typed limit,
because the script it schedules cannot be read before it runs. A call that names
no agent (resume, steer, a schedule that only continues) passes, because it
continues a child or a schedule that passed the limit at its start (D-RG5-04).
The reason is in the module header and in the compatibility document.
**Tests and scenarios:** `start-limits.test.ts`; scenario "An Agent type limit
refuses a refine, which starts the reviewer agent, while a resume that names no
agent reaches pi-subagents".
**Red evidence:** `05-fix-R2-IN-01-red.txt`, `05-fix-R2-IN-01-unit-red.txt`.

### R2-IN-02: `asksBeforeWorkflowChildren` reads `getAllTools()`, but pi-subagents asks only when `subagent_launch` is callable

**Status:** fixed: requires human verification (logic)
**Commit:** fd0d4e2a
**What changed:** The judge asks what Pi gives the model to call: a
`subagent_launch` tool with exposure `codemode` or `deferred`, or `direct` and
active (`pi.getActiveTools()`). A read that throws refuses the workflow, with one
debug line for the tool list. The judge's Pi port gains `getActiveTools`.
**Tests and scenarios:** `start-limits.test.ts` (each exposure, and a throw of
either read). No scenario: the harness cannot make pi-subagents register
`subagent_launch` as an inactive direct tool.
**Red evidence:** `05-fix-R2-IN-02-03-unit-red.txt` (with R2-IN-03).

### R2-IN-03: `mayBeAgentTool` reads Pi's tool list a second time for nothing

**Status:** fixed
**Commit:** fd0d4e2a (with R2-IN-02)
**What changed:** The read is gone, and so is the function's `pi` parameter. The
view already answers that a source proves nothing when its read of Pi's tools
throws, and the judge refuses such a source.
**Tests and scenarios:** the Agent cases of `start-limits.test.ts` and
`tool-limits.test.ts` now use a Pi that must not be read.
**Red evidence:** `05-fix-R2-IN-02-03-unit-red.txt`.

### R2-IN-04: An unproved source is read again at every hook event, and its debug line still calls it foreign

**Status:** fixed: requires human verification (logic)
**Commit:** 8c43cdbb
**What changed:** The source proof keeps every answer except one that comes
from a failed `package.json` read, which the next ask reads again. The debug
line reads "the tool source <path> proves nothing: <reason>".
**Tests and scenarios:** `test/bridges/hooks/agent-tool-source.test.ts`. No
scenario: `features/lib/foreign-subagent-tool.ts` sits under the repository's
`package.json`, so a foreign tool with no `package.json` above it would need an
extension written outside the repository at run time.
**Red evidence:** `05-fix-R2-IN-04-unit-red.txt` (12 cases failed against the
old source).

### R2-IN-05: Comments that the fixes moved or left behind

**Status:** fixed
**Commits:** fd0d4e2a (the `start-limits.ts` header now leads with FMRUN-02 and
D-RG5-04 and keeps D-RG4-01 for the source proof), 126b7aec (the domain module
exports `SEGMENT_SEPARATOR`; the limit rules and the MCP limits import it, and
the copy is gone), c12f07f4 (the HAR-03 comment is back above the prompt step).
**Tests and scenarios:** none; no behavior change.
**Red evidence:** none.

### Iteration 1 report

The iteration 1 text above said that the split put 52 cases in
`mcp-limits.test.ts` and 91 in `start-limits.test.ts`. A run of the three files
at 7044294f gives 92, 56, and 88; the text now says so, and that the 236 cases
are the 235 moved cases and the new Skill case.

### Verification of iteration 2

All checks ran in the main checkout at `features/runtime-gaps`, after the last
fix commit (c12f07f4), so they can be repeated from this tree.

- `npm run check:static`: passed (typecheck, lint, lint:workflows, fallow,
  format:check, test:corresponding, check:features).
- Direct coverage of the six source-test pairs that the fixes changed
  (`npm run test:coverage:direct -- <tests>`): passed, 100% for each pair.
- Unit tests of those pairs plus `test/index.test.ts`: 497 passed, 0 failed.
- `npm run test:cucumber:profile -- --profile adapter features/skill
  features/slash-command features/hook/agent-tool.feature
  features/plugin/subagent-child.feature`: 293 scenarios passed, 3,770 steps
  passed, no timeout.
- The full `npm run check` was not run here; the orchestrator runs it.

---

_Fixed: 2026-12-17T10:30:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
