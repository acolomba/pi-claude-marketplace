---
phase: 15-agent-memory-turns-and-isolation
verified: 2026-12-24T00:15:50Z
status: passed
score: 21/21 must-haves verified
covered_files:
  - .agents/skills/analyze-dependency-releases/SKILL.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-01-PLAN.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-01-SUMMARY.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-02-PLAN.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-02-SUMMARY.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-CONTEXT.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-RESEARCH.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-REVIEW.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-SECURITY.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-UPSTREAM-PROBE.md
  - .planning/phases/15-agent-memory-turns-and-isolation/15-VALIDATION.md
  - .planning/upstream/pi-subagents-agent-worktree-default.md
  - .planning/upstream/pi-subagents-delegation-limits.md
  - .planning/upstream/pi-subagents-local-agent-memory.md
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/agents-compatibility.md
  - docs/competitive-analysis/README.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/prd/parity-gaps-prd.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/research/claude-agent-memory.md
  - docs/research/parity-gaps/subagents.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/domain/fork-agent.ts
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - features/agent/frontmatter.feature
  - features/agent/invocation.feature
  - features/step_definitions/agent/runs.steps.ts
  - features/workflow/agent-restrictions.feature
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/frontmatter.test.ts
  - test/bridges/agents/grant-forms.test.ts
  - test/domain/fork-agent.test.ts
  - test/domain/name.test.ts
  - test/domain/tool-list.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
covered_digest: "v4:sha256:366735b0ad64d1d6b3c89710bf9c92c943f92bd12f13cb1f0ecde707fe0db9b6"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 15: Agent Memory, Turns, and Isolation Verification Report

**Phase goal:** A plugin agent's `memory`, `maxTurns`, and `isolation` fields each close in the state that the evidence gives. `memory: user` and `memory: project` map onto the memory field of pi-subagents, if the floor version has it.
**Verified:** 2026-12-24T00:15:50Z, at `7ad8e8ac`
**Status:** passed, 21/21, with 7 flagged prohibitions (see below)
**Re-verification:** No, this is the first verification

The goal is met. An agent with user or project memory saves a note in the real pi-subagents 0.89.2 and starts its next run with it. `memory: local`, `maxTurns` and `isolation` stay reported as dropped. Changes that break the behavior in a scratch copy make the scenarios fail.

D-RG15-01 to D-RG15-04 were settled autonomously and wait for the maintainer's review. So do the accepted risks T-15-05 and T-15-06 of 15-SECURITY.md. This report does not treat any of them as approved.

## Goal achievement

### Observable truths

`Plan 15-NN` rows are the `must_haves.truths` of that plan.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | User and project memory install with pi-subagents' memory field and a path for each agent. `memory: local` closes as a gap or a decision | VERIFIED | `convert.ts` `agentMemory` gives `{scope, path}` for the two exact words only, the path comes from `agentMemoryPath`, and `frontmatter.ts` writes the block. `memory: local` is D-RG15-02 with a drafted request |
| SC2 | `maxTurns` and `isolation` close in a state of REQUIREMENTS.md, and each dropped field stays reported by `apply`, `import`, `reset` and `marketplace update` | VERIFIED | `maxTurns` is a named pi-subagents gap with a draft (D-RG15-03), `isolation` a decision (D-RG15-04). `apply` has scenarios, `marketplace update` has one in `staging-warnings.feature` (field `color`, same path). `import` and `reset` have none for these fields: my temporary scenarios showed `[keeper] dropped fields: memory, maxTurns, isolation` from both |
| SC3 | Each translated field has a scenario that fails without the change, and each named pi-subagents gap has a draft | VERIFIED | See "Failing controls". The three drafts cover local memory, the turn limit and the worktree default. See warning 1 on the reading of "named gap" |
| 01-1 | A project-memory agent saves a note and its next run starts with it | VERIFIED | `invocation.feature`, project scenario, passed |
| 01-2 | The same for user memory in Pi's agent folder, with no write tool in its own list | VERIFIED | `invocation.feature`, user scenario with `tools: Grep`, passed |
| 01-3 | The three tools join an explicit list before the deny list. No list or `*` gets no other list | VERIFIED | `mapTools` appends `memoryTools` before the deny filter. The `disallowedTools: Write` scenario and the table rows in `convert.test.ts` passed |
| 01-4 | No tool with a Pi form, or a blank list, installs with the three. Refused only when the deny leaves none | VERIFIED | `WebFetch` scenario. Unit rows "a blank tools list", "tools WebFetch" and the AG-11 refusal case |
| 01-5 | `reinstall` gives an earlier agent its memory | VERIFIED | `frontmatter.feature`, reinstall scenario |
| 01-6 | `memory: [project]` reads as `project` | VERIFIED | `frontmatter.test.ts`, "a memory list of one scope as that scope" |
| 01-7 | Uninstall leaves the notes | VERIFIED | The end of the project scenario reads the note after the uninstall |
| 01-8 | `memory: local` is reported, writes no field and adds no tool | VERIFIED | `apply` scenario and nine unit rows in `convert.test.ts` |
| 01-9 | `maxTurns` and `isolation` stay reported | VERIFIED | "Apply reports each plugin agent field Claude Code also ignores" |
| 01-10 | `v1.2` and `v1-2` keep separate folders | VERIFIED | `name.test.ts`. The later fixes add the rows for a name that already ends like a code, in either letter case |
| 01-11 | A blank value, another case, two scopes or padding is not a scope | VERIFIED | The unit rows of 01-8 |
| 02-1 | One page, linked from both READMEs, with the place, the three tools and the removal | VERIFIED | `docs/agents-compatibility.md`, `README.md:31`, `README.es.md:31` |
| 02-2 | The page names each difference a user can meet | VERIFIED | "What differs from Claude Code". I compared it with the research page. This is a judgment, not a proof of completeness |
| 02-3 | The page gives the three fields without effect, each with reason and draft | VERIFIED | "Fields that have no effect" |
| 02-4 | The page says which commands print `dropped fields` | VERIFIED | My runs match it: `import` and `reset` print the line, a direct `install` does not |
| 02-5 | Three local drafts name pi-subagents, none sent, none to Pi | VERIFIED | The three files under `.planning/upstream/` |
| 02-6 | The research page holds the results, and the four rows say the review is pending | VERIFIED | `docs/research/claude-agent-memory.md`, four D-RG15 rows in PROJECT.md. Spot check only |
| 02-7 | No other document still says that `user` or `project` memory is dropped | VERIFIED | Search of `docs/`, the READMEs, `.agents/` and `.planning/codebase/`. Dated research tables keep the old state beside a closing status |

**Score:** 21/21 truths verified. None failed, none is uncertain, and none is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 for both plans, with 11 of 11 passed. I read the source diff, and nothing is a stub. `agentMemoryPath` and `memoryTools` are both imported and called.

### Key link verification

The plans declare 8 links. `verify.key-links` recognizes 2, because it looks for full paths. I traced the other 6.

| Link | Result |
| --- | --- |
| `convert.ts` to `name.ts` | WIRED, `agentMemory` calls `agentMemoryPath` |
| `convert.ts` to `frontmatter.ts` | WIRED, the `memory` member of the emitted fields |
| `grant-forms.ts` to `convert.ts` | WIRED, it calls `convertAgent` and `convertAgentForm`, and `stage.ts` calls it |
| `invocation.feature` to `runs.steps.ts` | WIRED, the two memory steps run in the scenarios |
| Guide to research page | WIRED, "Further reading" |
| BACKLOG `AGTMEM-01` to the local-memory draft | WIRED |

### Data-flow trace

| Artifact | Data | Source | Status |
| --- | --- | --- | --- |
| Generated agent file | `memory.scope`, `memory.path` | The source frontmatter, then `agentMemoryPath` | FLOWING |
| Child's system prompt | The notes | The `MEMORY.md` that the child wrote in the earlier run | FLOWING |

## Failing controls

I changed one thing at a time in a copy of `7ad8e8ac` under `/var/tmp/rg`, ran the 8 scenarios about memory and the ignored fields, and restored the file. The copy is removed.

| Change | Failed of 8 |
| --- | --- |
| No memory field is written | 4: project, user, reinstall, no Pi form |
| Memory adds no tool | 5: user, disallows Write, reinstall, no Pi form, workflow note |
| The added tools escape the deny list | 1: disallows Write |
| `memory`, `maxTurns` and `isolation` count as supported | 2: the local `apply` report, the ignored-fields report |
| The workflow note ignores the memory tools | 1: workflow note |

The scenarios for `local`, `maxTurns` and `isolation` are guards of unchanged behavior, as their plan says.

## Checks run

| Check | Result |
| --- | --- |
| Full `npm run check` at `7ad8e8ac`, run by the caller | Exit 0 for each part. 3,435 adapter and 268 builtin scenarios, 497 coverage records. I read the logs |
| 7 unit test files of the phase | 771 passed, 0 failed |
| `invocation.feature`, `frontmatter.feature`, `agent-restrictions.feature`, adapter profile | 15, 43 and 5 scenarios passed |
| Temporary `import`, `reset` and direct `install` scenarios in the copy | Read the reported results, as SC2 and 02-4 say |
| `verify.commits` over 11 task and fix commits | All valid |
| `TBD`, `FIXME`, `XXX`, `TODO` and skipped scenarios in added lines outside `docs/` and `.planning/` | None |

No plan names a shell probe.

## Fixes after the summaries

| Commit | Change | Checked by |
| --- | --- | --- |
| `ef12a1ec` | The workflow note knows the three memory tools | Its scenario, which fails when the note ignores them |
| `3900e34d` | An empty `tools` list gets the workflow note | `discover-names.test.ts` |
| `bb65c4d3`, `2f59709d` | A name that already ends like a code gets its own folder, in either case | `name.test.ts` |

## Flagged prohibitions

**7 prohibitions are unverified-prohibition: human review recommended.** No test enforces them. The verdict is mine from reading, and it is not authoritative.

| Plan | Prohibition | Tier | Verdict | What I read |
| --- | --- | --- | --- | --- |
| 15-01 | No step states pi-subagents' own sentences | judgment | Holds | The new steps compare only the file path and the note |
| 15-01 | No change to the agents index row or to the state generation | judgment | Holds | The phase changes no file under `persistence/` |
| 15-02 | No draft is sent, none goes to Pi | judgment | Holds | Each draft says "Nothing sent" and names pi-subagents. I had no network to look for a sent one |
| 15-02 | No text says that a direct command prints the dropped fields | judgment | Holds | The guide, the research page and `AGTWARN-01` say that it does not |
| 15-02 | No local path, user name or credential in a page or draft | test, no test wired | Holds | A search of the added lines for home and temporary paths and mail addresses found none |
| 15-02 | No statement about another project changes | judgment | Holds | The word diff of `docs/competitive-analysis/` changes statements about this project and its conclusions |
| 15-02 | No behavior is called tested without a scenario, test or run | judgment | Holds, spot check only | The research page labels each paragraph and keeps a "Not verified" list |

The other two prohibitions of 15-01 (no field for another value, no denied tool) are enforced by the unit rows and the `disallowedTools` scenario, which passed.

## Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| AGFD-01 | 15-01, 15-02 | SATISFIED | SC1, 01-1 to 01-8 |
| AGFD-02 | 15-01, 15-02 | SATISFIED | SC2, 01-9, 02-3 |

Both plans declare `[AGFD-01, AGFD-02]`, and REQUIREMENTS.md maps no other ID to this phase. The lines that mark both complete are an uncommitted change in the working tree. So is the "Final evidence" section of 15-VALIDATION.md.

## Warnings and notes

None blocks the goal.

1. **Warning, for the maintainer to judge.** The guide gives "pi-subagents gap" as the reason of several differences that have no drafted request: the two memory folders, the text of the file, the size limits, the folder on the first note, the project detection, and a fork without notes. I read SC3 as the gaps that close a requirement or a field, as 15-CONTEXT.md calls these others "named differences". If SC3 means each of them, the drafts are missing. No later phase clearly carries that.
2. **Warning, one stale sentence.** `docs/prd/pi-claude-marketplace-prd.md`, the `memory:` item of AG-7, says that a changed name gets a code. It omits that a name which already ends like a code gets one too (`bb65c4d3`). The guide, the research page and PROJECT.md say it.
3. **Note.** No committed scenario pins the `dropped fields` line of these agent fields for `import` or `reset`, or that `reset` leaves the notes. The first I saw in temporary runs. The second I did not run.
4. **Note, decided.** A direct `install`, `update` or `reinstall` prints no dropped-fields line (D-PL1-02), recorded as `AGTWARN-01`.
5. **Note.** `disallowedTools: "*"` beside a `tools` list takes nothing away. D-RG17-08 in 17-CONTEXT.md carries it to Phase 17.
6. **Note.** The research page's "Not verified" items stand.

## Human verification required

None. Each success criterion was shown on this machine. The flagged prohibitions and the pending decisions are for the maintainer's review.

## Gaps summary

No gaps.

---

_Verified: 2026-12-24T00:15:50Z_
_Verifier: Claude (gsd-verifier)_
