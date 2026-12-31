---
phase: 14-agent-fields-and-context
verified: 2026-12-31T00:14:44Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/phases/14-agent-fields-and-context/14-01-PLAN.md",".planning/phases/14-agent-fields-and-context/14-01-SUMMARY.md",".planning/phases/14-agent-fields-and-context/14-02-PLAN.md",".planning/phases/14-agent-fields-and-context/14-02-SUMMARY.md",".planning/phases/14-agent-fields-and-context/14-03-PLAN.md",".planning/phases/14-agent-fields-and-context/14-03-SUMMARY.md",".planning/phases/14-agent-fields-and-context/14-04-PLAN.md",".planning/phases/14-agent-fields-and-context/14-04-SUMMARY.md",".planning/phases/14-agent-fields-and-context/14-05-PLAN.md",".planning/phases/14-agent-fields-and-context/14-05-SUMMARY.md","CHANGELOG.md","docs/agents-compatibility.md","docs/mcp-compatibility.md","docs/parity/README.md","docs/parity/agents.md","docs/parity/skills.md","docs/skills-commands-compatibility.md","extensions/pi-claude-marketplace/bridges/agents/convert.ts","extensions/pi-claude-marketplace/bridges/agents/discover.ts","extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts","extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts","extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts","extensions/pi-claude-marketplace/bridges/skills/skill-names.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/domain/fork-agent.ts","extensions/pi-claude-marketplace/domain/name.ts","extensions/pi-claude-marketplace/edge/agent-model.ts","extensions/pi-claude-marketplace/edge/agent-request.ts","extensions/pi-claude-marketplace/edge/agent-runtime.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/agent-context.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/qualified-skills.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts","extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts","extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts","extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts","extensions/pi-claude-marketplace/platform/git-process.ts","extensions/pi-claude-marketplace/platform/git.ts","features/agent/frontmatter.feature","features/agent/invocation.feature","features/agent/limits.feature","features/agent/options.feature","features/agent/source-fields.feature","features/lib/agent-messages.ts","features/lib/real-subagent-child.ts","features/lib/upstream/subagents.ts","features/mcp-server/agent-grants.feature","features/skill/fork.feature","features/step_definitions/agent/context.steps.ts","features/step_definitions/agent/limits.steps.ts","features/step_definitions/agent/runs.steps.ts","features/step_definitions/agent/source-fields.steps.ts","features/step_definitions/mcp-server/agent-grants.steps.ts","features/support/world.ts","parity/agents.json","parity/skills.json","test/bridges/agents/convert.test.ts","test/bridges/agents/discover.test.ts","test/bridges/agents/frontmatter.test.ts","test/bridges/agents/grant-forms.test.ts","test/bridges/agents/stage.test.ts","test/bridges/skills/skill-names.test.ts","test/bridges/skills/stage.test.ts","test/domain/fork-agent.test.ts","test/domain/name.test.ts","test/edge/agent-model.test.ts","test/edge/agent-request.test.ts","test/edge/agent-runtime.test.ts","test/index.test.ts","test/orchestrators/agent-context.test.ts","test/orchestrators/agent-models/agent-start.test.ts","test/orchestrators/agent-models/qualified-skills.test.ts","test/orchestrators/agent-models/scope-settings.test.ts","test/orchestrators/fork/fork-launch.test.ts","test/orchestrators/fork/plugin-agent.test.ts","test/orchestrators/fork/run-fork.test.ts","test/orchestrators/plugin/install-flow-ledger.test.ts","test/orchestrators/plugin/materialize-latest.test.ts","test/orchestrators/plugin/reinstall-flow.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/platform/git-process.test.ts","test/platform/git.test.ts"]
covered_digest: "v5:sha256:f17b7d0770aaaa87d889ec2be53b3eeb114668a8ec9505f721c12ed6aaddf061"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
decision_coverage: {honored: 0, total: 0, not_honored: []}
---

# Phase 14 verification — Agent Fields and Context

An installed agent runs with the limits, tools, memory, and context that its file gives it in Claude Code.

Initial verification completed 2026-12-30T22:11:18Z. **Passed, 5/5**, with the companion limits below. No override was used.

Reverified 2026-12-31T00:14:44Z after maintainer review. The only change outside planning Markdown since the tested commit is the removal of one sentence from `docs/agents-compatibility.md` in `be87e98a8`. The remaining guidance matches the 32-entry cap and launch-time skill lookup. The file falls outside the CI build inputs. The documentation diff passed `git diff --check`. All 84 fingerprint paths remain covered.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | An agent with `maxTurns` stops at that number in the foreground and in the background, and a fork that reaches the limit is reported as partial. | VERIFIED | `features/agent/limits.feature:6` scripts three tool replies and requires exactly two calls in each mode and a partial result in the waiting fork's records. `edge/agent-runtime.ts:182–203` skips failed attempts, records the limit before abort and allows a final text answer. |
| 2 | An agent and a fork see the user's global context file and a Git status with the project instructions. `omitClaudeMd` skips both files but keeps Git status. Explore and Plan skip all three. | VERIFIED | `features/agent/invocation.feature:1584` and `features/skill/fork.feature:1606` count distinct markers in the captured model prompt. `domain/fork-agent.ts:85–100,224–225` selects the two flags. `orchestrators/agent-context.ts` independently excludes Explore and Plan from Git. |
| 3 | An agent with `memory: local` keeps its warning pending pi-subagents support. A fork sees its plugin agent’s user or project memory. | VERIFIED | `bridges/agents/convert.ts:1125–1143` retains only user and project scopes. `features/agent/frontmatter.feature:1769` checks the apply warning. Fork examples seed both notes and assert the selected marker and absence of the other. The upstream draft remains in `.planning/upstream/pi-subagents-local-agent-memory.md`. |
| 4 | An agent whose tool lists leave no tool starts with none, one whose tool names mean nothing is refused at its start while the plugin stays installed, and a denied MCP server is denied with no `tools` list. | VERIFIED | `features/agent/frontmatter.feature:1817,1844` checks launch after install. `features/mcp-server/agent-grants.feature:18,25` checks a real gateway call with an allowed control and exclusions for both profiles, including wildcard order. |
| 5 | The remaining fields work, covering a long name, a numeric effort, another plugin's skill, the limit of 32 skills, `autoCompactWindow`, `cacheTtl` and lone carriage returns. | VERIFIED | `features/agent/source-fields.feature:6,49,92,131,190` exercises each source case. `features/agent/limits.feature:61` compares compaction and cache markers with an unchanged control. `test/edge/agent-request.test.ts:33,50` checks named effort removal and preservation of messages and output format. |

### Required Artifacts

Paths in implementation tables are relative to `extensions/pi-claude-marketplace/`. All five plans returned exit 66 for both `verify.artifacts` and `verify.key-links`. Those automated checks are inapplicable because the plans use narrative tasks. The following checks derive from the five roadmap criteria. No prohibitions or deferred human checks were declared.

| Artifact | Expected | Status | Details |
|---|---|---|---|
| `bridges/agents/{discover,frontmatter,convert,grant-forms}.ts` | Parse and stage fields | VERIFIED | Normalize lone CR before repair, fall back to stem above 256 characters, cap entries at 32, distinguish empty and omitted grants, bind runtime fields to scope and file. |
| `index.ts`, `edge/{agent-runtime,agent-request}.ts` | Child behavior | VERIFIED | Register foreground, fork and background lanes. Reset fields and counters per start, check file precedence and apply request changes to Anthropic Messages only. |
| `orchestrators/fork/{plugin-agent,fork-launch,run-fork}.ts` | Fork settings and outcome | VERIFIED | Bind the selected agent, store the reason per launch and read it before handling a generic abort. |
| `orchestrators/agent-context.ts`, `platform/{git,git-process}.ts` | Local snapshot and notes | VERIFIED | Local status, symbolic ref and five commit subjects. Check generated memory folder, reject links and nonregular files, cap reads at 16 KiB and 200 lines. |
| `orchestrators/agent-models/{agent-start,qualified-skills}.ts`, `edge/agent-model.ts` | Gate launches and resolve skills | VERIFIED | Enforce refused names and gateway keys. Resolve enabled installed aliases, saved options and trusted project scope on launch. |

### Key Link Verification

| From | To | Via | Status | Details |
|---|---|---|---|---|
| `index.ts:207,379` | Child handlers | registerAgentRuntime | WIRED | File marker selects the installed record and is removed before the model request. |
| turn_end | `run-fork.ts:553` | recordForkLimit and forkLimit | WIRED | The waiting parent returns a partial note only when the child recorded a limit. |
| Generated grant forms | Call and child | unknownTools, excludeTools, deniedMcpServers | WIRED | Refusal precedes model choice. Gateway checks literal and registered keys. |
| before_agent_start | Pi model and prompt | limitWindow, agentContext, readQualifiedSkillPreloads | WIRED | Updates the child model and returns the assembled prompt. |
| before_provider_request | Anthropic payload | applyAgentRequest | WIRED | Adjusts existing cache markers and removes named numeric-effort overrides without traversing tool inputs. |

### Data-Flow Trace (Level 4)

| Artifact | Data variable | Source | Produces real data | Status |
|---|---|---|---|---|
| Child settings | fields | Active name, selected scope, installed record and parsed MCP form | Yes | FLOWING |
| Model prompt | context | Native instruction flags, Git porcelain, origin HEAD, history and selected MEMORY.md | Yes | FLOWING |
| Skill sections | matches | Enabled install records and staged SKILL.md files with owner options | Yes | FLOWING |
| Partial result | limit | Completed tool turns stored on this fork's launch | Yes | FLOWING |

### Behavioral Spot-Checks

I ran each row separately with `timeout 9 node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<pattern>' <file>`. Each selected exactly one test, passed with exit 0 and skipped none.

| Behavior | File under test/ | Pattern | Status |
|---|---|---|---|
| Retry boundary | edge/agent-runtime.test.ts | a retry consumes no turn | PASS |
| Fork reason | edge/agent-runtime.test.ts | a waiting fork keeps the reason | PASS |
| Final answer, restart, window and TTL | edge/agent-runtime.test.ts | only a still-running tool loop | PASS |
| Notes after instructions | edge/agent-runtime.test.ts | a fork appends the matching | PASS |
| Mixed preload order | orchestrators/agent-models/qualified-skills.test.ts | inserts foreign skills | PASS |
| Unknown tools | orchestrators/agent-models/agent-start.test.ts | subagent refuses unknown tools | PASS |

I checked the session logs and exit files against `tmp/verified14.head` at `d15ad62d769627837c7979cbc04337364b52b9bb` on Node v26.15.1. At initial verification the working tree had no changes from that commit outside planning Markdown and no untracked inputs. Per local-verification, I reused these full checks.

| Command | Log in tmp/ | Result |
|---|---|---|
| TEST_CONCURRENCY=8 timeout 2400 npm run check:merge | regression14final.log | Exit 0, 575 direct LCOV records |
| npm run test:cucumber | behavior14quiet.log | Exit 0. Adapter seed 783481 passed 4,536 scenarios and 61,869 steps. Built-in seed 695096 passed 362 scenarios and 5,183 steps. |

### Probe Execution

No plan or summary declares a shell probe path and no conventional probe was found. The disposable upstream trials in 14-RESEARCH.md establish the expected behavior. The production Cucumber scenarios exercise real Pi children with local providers. No live provider result is claimed.

### Requirements Coverage

| Requirement | Source plans | Description | Status | Evidence |
|---|---|---|---|---|
| PAGT-01 | 01, 05 | Turn limits and fork response | SATISFIED | Truth 1, AF-07 and FK-15 |
| PAGT-02 | 03, 05 | Instruction and Git selection | SATISFIED | Truth 2, D-CPL14-02 |
| PAGT-03 | 01, 03, 05 | Local warning and scoped notes | SATISFIED | Truth 3, D-CPL14-01 |
| PAGT-04 | 02, 05 | Tool and server restrictions | SATISFIED | Truth 4, including PowerShell mapping in convert.ts:99 |
| PAGT-05 | 04, 05 | Source fields and provider effects | SATISFIED | Truth 5 and the mixed order test |

All Phase 14 requirements have a plan. No orphaned requirements.

### Decision Coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The automated counts reflect that parser warning. Manual review confirmed both project decisions in PROJECT.md:3365–3366 against truths 2 and 3. The remaining context instruction is reflected in the child tests, the native compaction window and the absence of a numeric-to-named effort mapping.

### Test Quality Audit

| Test file under features/ | Linked requirement | Active | Skipped | Circular | Assertion level | Verdict |
|---|---|---|---|---|---|---|
| agent/limits.feature | 01, 05 | Yes | 0 | No | Behavioral, request counts and control | PASS |
| agent/invocation.feature, skill/fork.feature | 02, 03 | Yes | 0 | No | Behavioral, independent prompt markers | PASS |
| agent/frontmatter.feature, mcp-server/agent-grants.feature | 03, 04 | Yes | 0 | No | Behavioral, warning, refusal and allowed control | PASS |
| agent/source-fields.feature | 05 | Yes | 0 | No | Value and behavioral, boundary and replacement | PASS |

No disabled requirement tests, circular expectations or insufficient assertions found. Fixture writes supply inputs. The tests compare observed calls with explicit expectations, including the trial-derived context and effort rules.

### Anti-Patterns Found

No blocking debt markers, empty implementations or disconnected values in the changed implementation and tests. Empty returns handle missing matches or irrelevant tools. The phase review's six findings have corresponding fixes and regression assertions, including scope binding, retry handling, both gateway keys, wildcard order, mixed preloads and live child request observation.

### Human Verification Required

None for the five criteria. The maintainer approved all six decision groups. The existing preload behavior stays in place. Backlog items AGTTURNS-01 and AGTIDENT-01 track possible native companion support for partial results and agent identity.

### Advisory (New Scope, Unevidenced)

None.

### Gaps Summary

No blocking gaps. Only waiting forks return results through this extension. Detached runs and direct children report a generic abort through pi-subagents, as recorded in FK-15. Local memory remains deferred. Project notes in a fork come from the current checkout. Pi retains its compaction reserve, and Anthropic chooses the effective effort. With a whole server denied, adapter gateway calls must identify an allowed server.

_Reverified 2026-12-31T00:14:44Z by gsd-verifier._
