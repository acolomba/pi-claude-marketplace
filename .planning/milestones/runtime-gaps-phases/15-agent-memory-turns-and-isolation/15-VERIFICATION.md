---
phase: 15-agent-memory-turns-and-isolation
verified: 2026-12-24T10:12:57Z
status: passed
score: 21/21 must-haves verified
covered_files:
  - ".agents/skills/analyze-dependency-releases/SKILL.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-01-PLAN.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-01-SUMMARY.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-02-PLAN.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-02-SUMMARY.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-CONTEXT.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-RESEARCH.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-REVIEW.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-SECURITY.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-UPSTREAM-PROBE.md"
  - ".planning/phases/15-agent-memory-turns-and-isolation/15-VALIDATION.md"
  - ".planning/upstream/pi-subagents-agent-worktree-default.md"
  - ".planning/upstream/pi-subagents-delegation-limits.md"
  - ".planning/upstream/pi-subagents-local-agent-memory.md"
  - "README.es.md"
  - "README.md"
  - "docs/agents-compatibility.md"
  - "docs/competitive-analysis/README.md"
  - "docs/competitive-analysis/pi-code-areas.md"
  - "docs/competitive-analysis/pi-code.md"
  - "docs/prd/parity-gaps-prd.md"
  - "docs/prd/pi-claude-marketplace-prd.md"
  - "docs/research/claude-agent-memory.md"
  - "docs/research/parity-gaps/subagents.md"
  - "docs/skills-commands-compatibility.md"
  - "extensions/pi-claude-marketplace/bridges/agents/convert.ts"
  - "extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/fork-agent.ts"
  - "extensions/pi-claude-marketplace/domain/name.ts"
  - "extensions/pi-claude-marketplace/domain/tool-list.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts"
  - "extensions/pi-claude-marketplace/shared/frontmatter-repair.ts"
  - "features/agent/frontmatter.feature"
  - "features/agent/invocation.feature"
  - "features/plugin/staging-warnings.feature"
  - "features/step_definitions/agent/runs.steps.ts"
  - "features/workflow/agent-restrictions.feature"
  - "test/bridges/agents/convert.test.ts"
  - "test/bridges/agents/frontmatter.test.ts"
  - "test/bridges/agents/grant-forms.test.ts"
  - "test/domain/fork-agent.test.ts"
  - "test/domain/name.test.ts"
  - "test/domain/tool-list.test.ts"
  - "test/orchestrators/plugin/discover-names.test.ts"
  - "test/shared/frontmatter-repair.test.ts"
covered_digest: "v4:sha256:0293baa9e7b740f6cb045cf6eadb2b4493b28f3d6d0d28f03b6633f1d76ec47c"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 21/21
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 15: Agent Memory, Turns, and Isolation Verification Report

**Phase goal:** A plugin agent's `memory`, `maxTurns`, and `isolation` fields each close in the state that the evidence gives. `memory: user` and `memory: project` map onto the memory field of pi-subagents, if the floor version has it.
**Verified:** 2026-12-24T10:12:57Z, at `0a9bfbaf`
**Status:** passed, 21/21, with 7 flagged prohibitions (see below)
**Re-verification:** Yes, because later phases edited covered files

The goal still holds on the current code. An agent with user or project memory saves a note in the real pi-subagents 0.89.2 and starts its next run with it. `memory: local`, `maxTurns` and `isolation` stay reported as dropped.

D-RG15-01 to D-RG15-04, and D-RG17-08 and D-RG17-09 which touch this phase, were settled autonomously and wait for the maintainer's review. So do the accepted risks T-15-05 and T-15-06 of 15-SECURITY.md. This report does not treat any of them as approved.

## Re-verification note

**What changed** between the previous report (`7ad8e8ac`) and `bed8b0a9`:

- `bridges/agents/frontmatter.ts` now takes its repair from `shared/frontmatter-repair.ts`, which skills and commands use too (D-RG17-09). A value that opens a list or a mapping, or a quoted word with more text, is quoted only when YAML refuses it alone.
- In `disallowedTools`, an entry that is exactly `*` cancels the list, and `mcp__*` removes every MCP tool (D-RG17-08). `convert.ts`, `domain/tool-list.ts` and `discover-names.ts` changed.
- The guide, the PRD, the READMEs and the research tables changed. The repair path for an earlier installation is now described in the hooks guide (D-RG17-01).

`domain/name.ts`, `memoryTools`, `agentMemory`, the list of supported fields, the memory steps and the three drafts did not change.

**Traced again:** SC1, SC2, SC3, 01-3, 01-4, 01-5, 01-6, 01-8, 01-9, 02-1 to 02-4 and 02-7. The other truths got a check that their evidence still exists.

**Probe of the two changes against memory**, run on the real source:

| Source agent | Result |
| --- | --- |
| `tools: Grep`, `disallowedTools: "*, Write"`, project memory | `grep,write,edit,read`. Nothing is removed |
| `tools: Grep`, `disallowedTools: Write` | `grep,edit,read` |
| `disallowedTools: mcp__*`, with and without a `tools` list | The memory field and its tools stay |
| A block that only the repair reads, with `memory: project` or `[project]` | The memory field is written |
| The same with `local`, `[project] [x]` or `"project" [x]` | `dropped fields: memory`, no added tool |
| `tools: [Read` with project memory | Installs with `write,edit,read`. Without memory the same value is refused (AG-11) |

The last row follows D-RG15-01: an agent whose own tools have no Pi form gets the three memory tools.

## Second refresh (`bed8b0a9` to `0a9bfbaf`)

Three covered files changed: `shared/frontmatter-repair.ts`, its test, and `docs/skills-commands-compatibility.md`. Status and score stay the same.

- **01-6, traced again:** the repair file got the new `mapBodyAndNodes`, which only the skill and command reference rewrite calls. Its one other change lets an empty line continue an open value. The repair that reads an agent already skips empty lines before that test, so an agent's frontmatter reads as before.
- **02-7, traced again:** the changed guide text is about reference names, effort and the staged `agent`. It says nothing about memory.
- **All other truths are carried over** from the run at `bed8b0a9`, and so are the probe table, the failing controls and the prohibition verdicts. The D-RG15 rows and the AGFD closing rows did not change.

I ran no test this time. The caller's full check at `ed2064a1` passed on its first run (logs read): integration, static, unpaired and direct coverage exit 0, and cucumber passed 3,460 adapter and 271 builtin scenarios. Later commits changed records only. D-RG17-09 as amended and D-RG17-10 also wait for the maintainer's review.

## Goal achievement

### Observable truths

`Plan 15-NN` rows are the `must_haves.truths` of that plan.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | User and project memory install with pi-subagents' memory field and a path for each agent. `memory: local` closes as a gap or a decision | VERIFIED | `convert.ts` `agentMemory` gives `{scope, path}` for the two exact words only, the path comes from `agentMemoryPath`, and the emitted fields hold the block. `memory: local` is D-RG15-02 with a drafted request |
| SC2 | `maxTurns` and `isolation` close in a state of REQUIREMENTS.md, and each dropped field stays reported by `apply`, `import`, `reset` and `marketplace update` | VERIFIED | `maxTurns` is a named pi-subagents gap with a draft (D-RG15-03), `isolation` a decision (D-RG15-04). `apply` has scenarios, and `staging-warnings.feature` pins the same path for `marketplace update`. Temporary `import` and `reset` scenarios in this run both gave `[keeper] dropped fields: memory, maxTurns, isolation` |
| SC3 | Each translated field has a scenario that fails without the change, and each named pi-subagents gap has a draft | VERIFIED | The memory scenarios pass, and the controls below still apply. The three drafts cover local memory, the turn limit and the worktree default. See warning 1 |
| 01-1 | A project-memory agent saves a note and its next run starts with it | VERIFIED | `invocation.feature`, project scenario, passed |
| 01-2 | The same for user memory in Pi's agent folder, with no write tool in its own list | VERIFIED | `invocation.feature`, user scenario with `tools: Grep`, passed |
| 01-3 | The three tools join an explicit list before the deny list. No list or `*` gets no other list | VERIFIED | `mapTools` appends `memoryTools` before the deny filter. A deny list that holds `*` now denies nothing, so no memory tool goes (D-RG17-08) |
| 01-4 | No tool with a Pi form, or a blank list, installs with the three. Refused only when the deny leaves none | VERIFIED | `WebFetch` scenario. Unit rows "a blank tools list", "tools WebFetch" and the AG-11 refusal |
| 01-5 | `reinstall` gives an earlier agent its memory | VERIFIED | `frontmatter.feature`, reinstall scenario, passed |
| 01-6 | `memory: [project]` reads as `project` | VERIFIED | `frontmatter.test.ts`, and the probe row for a repaired block |
| 01-7 | Uninstall leaves the notes | VERIFIED | The end of the project scenario reads the note after the uninstall |
| 01-8 | `memory: local` is reported, writes no field and adds no tool | VERIFIED | `apply` scenario and the unit rows in `convert.test.ts` |
| 01-9 | `maxTurns` and `isolation` stay reported | VERIFIED | "Apply reports each plugin agent field Claude Code also ignores" holds `dropped fields: maxTurns, isolation` |
| 01-10 | `v1.2` and `v1-2` keep separate folders | VERIFIED | `name.test.ts`, passed |
| 01-11 | A blank value, another case, two scopes or padding is not a scope | VERIFIED | The unit rows of 01-8 |
| 02-1 | One page, linked from both READMEs, with the place, the three tools and the removal | VERIFIED | `docs/agents-compatibility.md`, `README.md:31`, `README.es.md:31` |
| 02-2 | The page names each difference a user can meet | VERIFIED | "What differs from Claude Code". This is a judgment, not a proof of completeness |
| 02-3 | The page gives the three fields without effect, each with reason and draft | VERIFIED | "Fields that have no effect" |
| 02-4 | The page says which commands print `dropped fields` | VERIFIED | The `import` and `reset` runs print the line that the page shows |
| 02-5 | Three local drafts name pi-subagents, none sent, none to Pi | VERIFIED | The three files under `.planning/upstream/` each say "Nothing sent" |
| 02-6 | The research page holds the results, and the four rows say the review is pending | VERIFIED | `docs/research/claude-agent-memory.md`, four D-RG15 rows in PROJECT.md |
| 02-7 | No other document still says that `user` or `project` memory is dropped | VERIFIED | Search of `docs/`, the READMEs and the dependency skill. The dated research table keeps the old state beside a closing status |

**Score:** 21/21 truths verified. None failed, none is uncertain, and none is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 for both plans, with 5 of 5 and 6 of 6 passed. `agentMemoryPath` and `memoryTools` are both imported and called.

### Key link verification

| Link | Result |
| --- | --- |
| `convert.ts` to `name.ts` | WIRED, `agentMemory` calls `agentMemoryPath` |
| `convert.ts` to `frontmatter.ts` | WIRED, the `memory` member of the emitted fields |
| `frontmatter.ts` to `frontmatter-repair.ts` | WIRED, `parseSource` calls `repairFrontmatter` |
| `grant-forms.ts` to `convert.ts` | WIRED, it calls `convertAgent` and `convertAgentForm` |
| `invocation.feature` to `runs.steps.ts` | WIRED, the two memory steps run in the scenarios |
| Guide to research page | WIRED, "Further reading" |

### Data-flow trace

| Artifact | Data | Source | Status |
| --- | --- | --- | --- |
| Generated agent file | `memory.scope`, `memory.path` | The source frontmatter, then `agentMemoryPath` | FLOWING |
| Child's system prompt | The notes | The `MEMORY.md` that the child wrote in the earlier run | FLOWING |

## Failing controls

These are from the previous run, on a changed copy of `7ad8e8ac`. I did not run them again. The code and scenarios they rest on did not change.

| Change | Failed of 8 |
| --- | --- |
| No memory field is written | 4: project, user, reinstall, no Pi form |
| Memory adds no tool | 5: user, disallows Write, reinstall, no Pi form, workflow note |
| The added tools escape the deny list | 1: disallows Write |
| `memory`, `maxTurns` and `isolation` count as supported | 2: the local `apply` report, the ignored-fields report |
| The workflow note ignores the memory tools | 1: workflow note |

## Checks run

| Check | Result |
| --- | --- |
| 7 unit test files of the phase | 810 passed, 0 failed |
| `test/shared/frontmatter-repair.test.ts` | 110 passed, 0 failed |
| `invocation.feature`, `frontmatter.feature`, `agent-restrictions.feature`, adapter profile | 16, 43 and 6 scenarios passed |
| `staging-warnings.feature`, adapter profile | 17 scenarios passed |
| Temporary `import` and `reset` scenarios in a copy of `bed8b0a9` | Both printed the three dropped fields. Their placeholder rows failed on purpose to show the result |
| `verify.artifacts` for both plans | Passed |
| Full checks at `222c0896`, run by the caller, logs read | integration, unpaired, static and coverage exit 0. Second cucumber run: 3,459 adapter and 271 builtin passed. The first had 1 failure in `failure-messages.feature` |
| Files changed after `222c0896` | Documents only |

No plan names a shell probe. Scratch files are under `/var/tmp/rg/reverify/15/`.

## Flagged prohibitions

**7 prohibitions are unverified-prohibition: human review recommended.** No test enforces them. The verdict is mine from reading, and it is not authoritative.

| Plan | Prohibition | Tier | Verdict | What I read |
| --- | --- | --- | --- | --- |
| 15-01 | No step states pi-subagents' own sentences | judgment | Holds | The step file did not change |
| 15-01 | No change to the agents index row or to the state generation | judgment | Holds | A fact about the phase's own commits, carried from the previous run |
| 15-02 | No draft is sent, none goes to Pi | judgment | Holds | Each draft says "Nothing sent" and names pi-subagents. I had no network to look for a sent one |
| 15-02 | No text says that a direct command prints the dropped fields | judgment | Holds | The guide says that a direct command prints no such note |
| 15-02 | No local path, user name or credential in a page or draft | test, no test wired | Holds | A search of the lines added to the guide and research page found none. The drafts did not change |
| 15-02 | No statement about another project changes | judgment | Holds | The later edits of `pi-code.md` change what it says about this project |
| 15-02 | No behavior is called tested without a scenario, test or run | judgment | Holds, spot check only | The new deny-list section cites its evidence page and scenarios |

The other two prohibitions of 15-01 (no field for another value, no denied tool) are enforced by the unit rows and the `disallowedTools` scenario, which passed.

## Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| AGFD-01 | 15-01, 15-02 | SATISFIED | SC1, 01-1 to 01-8 |
| AGFD-02 | 15-01, 15-02 | SATISFIED | SC2, 01-9, 02-3 |

The rows of "Closing states" are supported: AGFD-01 ends in states 1 and 3, and AGFD-02 in states 2 and 3.

## Warnings and notes

None blocks the goal.

1. **Warning, for the maintainer to judge.** The guide gives "pi-subagents gap" as the reason of several differences that have no drafted request: the two memory folders, the text of the file, the size limits, the folder on the first note, the project detection, and a fork without notes. I read SC3 as the gaps that close a requirement or a field, as 15-CONTEXT.md calls these others "named differences". If SC3 means each of them, the drafts are missing.
2. **Note.** No committed scenario pins the `dropped fields` line of these agent fields for `import` or `reset`, or that `reset` leaves the notes. The first I saw in temporary runs. The second I did not run.
3. **Note, decided.** A direct `install`, `update` or `reinstall` prints no dropped-fields line (D-PL1-02), recorded as `AGTWARN-01`.
4. **Note.** A reinstall deletes the plugin's data folder. To give an earlier agent its memory and keep the data, a user disables and enables the plugin, as the hooks guide says.
5. **Closed since the previous report.** The stale AG-7 sentence in the PRD now names a name that already ends like a code. `*` in `disallowedTools` is decided by D-RG17-08.

## Human verification required

None. Each success criterion was shown on this machine. The flagged prohibitions and the pending decisions are for the maintainer's review.

## Gaps summary

No gaps.

---

_Verified: 2026-12-24T10:12:57Z_
_Verifier: Claude (gsd-verifier)_
