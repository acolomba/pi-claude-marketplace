---
phase: 02-every-row-and-the-corrected-documents
plan: "04"
subsystem: docs
tags: [parity-ledger, skills, forks, skill-hooks, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
provides:
  - "The 62 rows of the behavior of skills, with their page and their map"
  - "Six new scenarios about escaped placeholders, rules for subagents and skills, skill hooks, links, and deeper folders"
affects: [the other areas of the ledger, the correction of the documents, the milestone audit]

actuals:
  tokens: 23650
  tasks: 2
  commits: 2
  plan_head_before: bcf5dc387e97380adede111297a4d2a5874a2f4e
  plan_head_after: c0f49229d32cb7d298124b98fe9c196c6f824aed

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/skills.json
    - docs/parity/skills.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/skills.json
  modified:
    - docs/parity/README.md
    - features/skill/hooks.feature
    - features/skill/invocation.feature
    - features/skill/listing.feature
    - features/skill/run-tool-limits.feature
    - features/skill/sibling-links.feature

key-decisions:
  - "Three rows about forks that the seed calls shipped have a limit"
  - "The rule that a root CLAUDE.md is not loaded stays open, because no step compares the whole system prompt"
  - "The refusal of links out of the marketplace is shipped, although links inside it are refused too, which is an open row of its own"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The 62 rules of a skill stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check skills, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run skills: 6 new scenarios, 11 runs passed"
        status: pass
    human_judgment: false

duration: 35min
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 04: Skills Summary

**62 ledger rows for how a skill is found, named, started, filled, and forked, with three limits of forks that the research had not counted, and six new scenarios that run 11 cases**

## Commits

| Commit | Task | What |
| --- | --- | --- |
| `1cb4d45` | 1 | The 32 rows that the seed calls working, and the six new scenarios |
| `c0f4922` | 2 | The 30 rows that wait |

The commit of this file comes after them, so the measured count is 2. PLDG-03 is shared with the other areas, so it is not marked complete.

## The rows

Output of `node 02-area.mjs check skills`, without the reasons and the thin rows, which stand below:

```text
skills: 62 rows: declined 1, deferred 2, open 28, shipped 27, shipped-with-limit 4
the seed: 62 rows: declined 1, deferred 2, open 27, shipped 31, shipped-with-limit 1
Departures from the seed: 4
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 1
Thin evidence: 8
```

All ids below start with `skill.behavior.`.

Departures:

- `fork-keeps-the-tool-limits`: from `shipped` to `shipped-with-limit` (PLDG-07). A fork with any limit also refuses every start of a subagent and of a workflow.
- `fork-that-still-runs`: from `shipped` to `shipped-with-limit` (PLDG-07). The list of running forks is lost at `/reload`. The research says so in its evidence, and not as a limit.
- `fork-without-a-terminal`: from `shipped` to `shipped-with-limit` (PLDG-09, two limits). Print mode shows no result of a typed fork, and RPC mode starts forks in the background.
- `root-claude-md-is-not-loaded`: from `shipped` to `open` (PLDG-10).

The one row under PLDG-10 is `root-claude-md-is-not-loaded`. No code loads the file. A scenario would need a new step that compares the whole system prompt.

Thin evidence, for the reviewer to open first:

- `hooks-size-limit`: shown for the characters of the matchers. No scenario registers more than 1,024 hooks. A unit test does.
- `fork-without-a-terminal`: shown for JSON mode. No scenario runs a fork in print mode, and the two limits rest on the project's own documents.
- `fork-that-still-runs`: the scenario runs with a stand-in for the launch of pi-subagents.
- `two-items-with-one-bare-name`: shown for two items of one plugin, and not for two plugins.
- `link-out-of-the-marketplace`: shown for a link to a folder, and not for a link to one `SKILL.md`.
- `escaped-dollar-sign`: a doubled backslash is not shown.
- `hooks-end-with-the-session`: the end of Pi itself is not shown.
- `typed-start`: a skill is shown by Pi's name. The row `names-that-start-a-skill` shows Claude Code's names.

## New scenarios

Six of the eight that the plan allows.

| Scenario | Row | Cases | Seen failing |
| --- | --- | --- | --- |
| `invocation.feature`: A backslash before a skill's `<placeholder>` placeholder keeps the placeholder as text | `escaped-dollar-sign` | 3 | One case, with a wrong expected value |
| `run-tool-limits.feature`: The rule `<rule>` in a skill's disallowed-tools refuses the start that it names | `agent-rules-in-disallowed-tools`, `skill-rules-in-disallowed-tools` | 4 | `Task(demo:runner)`, because I expected another text than the code gives, and `Skill(demo:deploy)`, with a wrong expected value |
| `hooks.feature`: A skill's hooks for the start of a session and for the start and stop of a subagent never run | `hook-events-that-never-run` | 1 | With the skill's hook in the place of the plugin's for `SessionStart` |
| `hooks.feature`: A skill that an agent preloads does not start its hooks in the subagent | `preloaded-skill-starts-no-hooks` | 1 | With the skill's hook in the place of the plugin's |
| `sibling-links.feature`: A link to a skill folder outside the marketplace adds no skill | `link-out-of-the-marketplace` | 1 | With a discovery that follows links |
| `listing.feature`: A skill two folders below skills/ is not found | `skill-two-folders-down` | 1 | With the deeper skill in the expected list |

The trial of the link took two tries. My first change of the discovery left a second check of links in place, so the scenario still passed. With both checks gone it failed. The install then broke on the linked skill, so it failed there and not at the list of skills. That also shows that the link reaches a real skill folder. The change was for the trial only and was restored: no file under `extensions/` differs from the base.

For the outlines, I saw one or two cases fail and not each one.

## What would show the five things that do not happen

| Row | The step that would fail |
| --- | --- |
| `hook-events-that-never-run` | `the hooks record these runs:` compares every run. The plugin's hooks for the same events run beside it, and another hook of the same skill runs, so the skill's hooks were on. For `Notification`, the same step of `idle-notification.feature` |
| `link-out-of-the-marketplace` | The install, which must not fail, or `the session offers these skills:` |
| `preloaded-skill-starts-no-hooks` | `the hooks record these runs:`, with the plugin's own hook for the same call as the contrast |
| `root-claude-md-is-not-loaded` | None: the row is open with PLDG-10 |
| `skill-two-folders-down` | `the session offers these skills:`, which compares the whole list |

## Acceptance criteria

| Task | Criterion | Result |
| --- | --- | --- |
| 1 | `check skills --only works` prints 32 rows | Yes |
| 1 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 1 | The five rows of step 2 | Yes, in the table above |
| 1 | Each new scenario is named, and was seen failing | Yes |
| 1 | The commit holds the ledger file, both pages, the map, and the changed feature files | Yes, nine files |
| 2 | `check skills` prints 62 rows | Yes |
| 2 | No `gap` and no `not-applicable` | Yes |
| 2 | This file has the output of `check` | Yes |
| 2 | `git status --porcelain -- parity docs/parity features` is empty | Yes |
| All | `CI=1 npm run --silent check:static` exits 0 | Yes, at `c0f4922` |
| All | A second render changes nothing | Yes |

I did not run the whole behavioral suite, as `02-METHOD.md` asks. I started neither Claude Code nor Pi by hand.

## Decisions Made

- The three limits of forks are new. D-RG6-02 and D-RG6-04 name them as differences from Claude Code. Both decisions wait for a review, so they cannot be the reason. The two that can be built with no known question stand under PLDG-07. The two of `fork-without-a-terminal` stand under PLDG-09, because the decision gives a gap of Pi as the reason for print mode, and because RPC mode was chosen to act like the terminal.
- I read Pi's RPC mode as the counterpart of the Agent SDK, where Claude Code waits for a fork. A maintainer can see that differently. Then that limit goes.
- `link-out-of-the-marketplace` is shipped, because its sentence holds. That a link inside the marketplace is refused too is the open row `linked-skill`.
- `end-text-of-a-background-fork` holds the different words at the end of a fork, so `background-fork` has a note and no limit.
- The number of 1,024 hooks has no scenario. One would need more than a thousand hooks in a feature file, or a YAML alias, whose handling is itself an open requirement (PSKL-01).

## Deviations from Plan

**1. [Rule 3 - Blocking] The optional peers were missing in this worktree**

- **Found during:** Task 1, before the first run of a scenario.
- **Fix:** I copied `node_modules/.cache/optional-peers` from the main checkout and ran `scripts/install-test-peers.mjs`, which accepted it. Git ignores the folder.
- **Commit:** none

**2. The first commit of Task 1 failed in the hook.** The kernel killed ESLint for lack of memory while another executor ran its own check. The same commit passed later, with no change. In between I lost about 15 minutes with wait loops on `pgrep -f`, which found their own command line and never ended.

## For the maintainer

- `fork-without-a-terminal`: should a fork that the user types in print mode print its result, and should RPC mode wait? Both limits wait under PLDG-09.
- Four open rows propose an answer under PLDG-09: `line-from-another-extension` as declined, because the gate refuses D-CF2-05, and `rules-in-user-settings`, `scheduled-task-starts-a-skill`, and `skill-doctor` as not applicable.
- `agent-model-and-isolation-rules`: the documentation describes these rules for the settings of the user. Nobody has checked that Claude Code reads them in the `disallowed-tools` of a skill. Check that before PSKL-02 is built.
- The two limits under PLDG-07 have no requirement of their own: the list of forks after `/reload`, and the refusal of subagents and workflows in a fork with a limit.
- No row fails to work although the seed says that it works. Three work less than the seed says.

## Wrong sentences

- `docs/skills-commands-compatibility.md:518`, under "No scenario proves these behaviors": "A skill's `SessionStart`, `SubagentStart` and `SubagentStop` hooks never run". A scenario proves it now.
- `docs/skills-commands-compatibility.md:522`, in the same list: "A skill that an agent preloads registers no hooks". A scenario proves it now.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and both commits are on the branch.
