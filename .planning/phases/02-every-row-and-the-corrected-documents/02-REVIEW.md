---
phase: 02-every-row-and-the-corrected-documents
reviewed: 2026-12-26T18:15:00Z
depth: standard
files_reviewed: 118
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/agents/target-check.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/async-answer.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/session-end.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-expansion.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/bridges/workflows/discover.ts
  - extensions/pi-claude-marketplace/domain/argument-substitution.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/user-config.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/reload.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/edge/typed-refusal.ts
  - extensions/pi-claude-marketplace/orchestrators/github-transport.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/staging-diagnostics.ts
  - extensions/pi-claude-marketplace/platform/mcp-builtin-status.ts
  - features/agent/frontmatter.feature
  - features/agent/invocation.feature
  - features/agent/project-trust.feature
  - features/hook/additional-context.feature
  - features/hook/agent-tool.feature
  - features/hook/compaction.feature
  - features/hook/configuration.feature
  - features/hook/failures.feature
  - features/hook/mcp-tool-hooks.feature
  - features/hook/mcp-tool-names.feature
  - features/hook/messages.feature
  - features/hook/process.feature
  - features/hook/sources.feature
  - features/hook/stop-failure.feature
  - features/hook/tool-use.feature
  - features/marketplace/background-update.feature
  - features/marketplace/credentials.feature
  - features/mcp-server/builtin-status.feature
  - features/mcp-server/builtin-values.feature
  - features/mcp-server/configuration.feature
  - features/mcp-server/invocation.feature
  - features/mcp-server/listing.feature
  - features/plugin/browse.feature
  - features/plugin/component-directories.feature
  - features/plugin/git-source.feature
  - features/plugin/import.feature
  - features/plugin/info.feature
  - features/plugin/install-dependencies.feature
  - features/plugin/install.feature
  - features/plugin/list.feature
  - features/plugin/options.feature
  - features/plugin/reload.feature
  - features/plugin/subagent-child.feature
  - features/skill/frontmatter.feature
  - features/skill/hooks.feature
  - features/skill/invocation.feature
  - features/skill/listing.feature
  - features/skill/run-tool-limits.feature
  - features/skill/sibling-links.feature
  - features/slash-command/invocation.feature
  - features/step_definitions/workflow/refusals.steps.ts
  - features/workflow/agent-restrictions.feature
  - features/workflow/agent-steps.feature
  - features/workflow/agent-types.feature
  - features/workflow/listing.feature
  - features/workflow/refusals.feature
  - features/workflow/run.feature
  - parity/agents.json
  - parity/commands.json
  - parity/hook-events.json
  - parity/hook-handlers.json
  - parity/hook-input-other-events.json
  - parity/hook-input-prompts.json
  - parity/hook-input.json
  - parity/hook-matchers.json
  - parity/hook-output.json
  - parity/hook-running.json
  - parity/hook-tool-names.json
  - parity/manifest.json
  - parity/marketplaces.json
  - parity/mcp-servers.json
  - parity/plugin-components.json
  - parity/settings-and-variables.json
  - parity/skill-and-command-fields.json
  - parity/skills.json
  - parity/workflows.json
  - scripts/check-parity-ledger.mjs
  - scripts/parity-evidence.mjs
  - scripts/parity-pages.mjs
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/fixtures/marketplace-add.ts
  - test/architecture/catalog-uat/fixtures/plugin-info.ts
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/grant-forms.test.ts
  - test/bridges/workflows/discover.test.ts
  - test/integration/agents-adapter-grant-conformance.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
findings:
  critical: 0
  warning: 8
  info: 8
  total: 16
  necessity: 0
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-12-26T18:15:00Z
**Depth:** standard
**Files Reviewed:** 118
**Status:** issues_found

## Summary

The scope is `git diff 7b93ee6 HEAD -- extensions scripts test features parity`.

No defect in the behavior of the extension was found. The gate has one hole that matters: it does not compare the 59 rows `hook.exit.<Event>` and `hook.matcher.<Event>` with the code. The other warnings are rows with the state `shipped` or `shipped-with-limit` whose cited scenario shows less than the row says. One of them is a security guard.

What was read, and how far:

- The three gate scripts, and the diff of `extensions/` and `test/`, in full.
- Every new or renamed scenario of the diff, with the steps that it needs.
- Of the 1,337 ledger rows, about 50 against their scenarios. The gate ran over all rows. The other rows were not read one by one.

What was run:

- Trials of the gate, each in a fresh scratch copy with its pages rendered again. No fault was planted in the real tree.
- Four test files: `discover-names.test.ts`, `discover.test.ts` of the workflows bridge, `convert.test.ts`, and `catalog-contract.test.ts`. All 380 tests pass.
- Not run: the cucumber suite, Claude Code, lint, type check, and the other tests. So each statement about a scenario comes from reading it.

No finding of the kind "necessity" was made. What the phase 1 review settled is not repeated, and neither is the free wording of `*.behavior.*` rows, which D-CPL2-02 settles.

## Narrative Findings (AI reviewer)

### Trials of the gate

| Trial | Result | Right? |
| --- | --- | --- |
| The ledger as it is | accepted | yes |
| `hook.event.PermissionRequest` set to `shipped`, citing the scenario that shows the event is unsupported | refused | yes |
| `hook.exit.PermissionRequest` set to `shipped`, same citation | **accepted** | no, WR-01 |
| `hook.matcher.PermissionRequest` set to `shipped`, same citation | **accepted** | no, WR-01 |
| A row with the misspelled id `hook.exit.PermisionRequest` | **accepted** | no, WR-01 |
| An unrelated scenario added beside a fitting one on `hook.exit.PreToolUse` | accepted | IN-01 |
| `manifest.plugin.workflows` set to `open`, although the code supports the kind | accepted | IN-01 |
| Half of the rows of `hook-output.json` deleted (95 to 48) | accepted | IN-01 |
| All rows of `skills.json` but one deleted (62 to 1) | accepted | IN-01 |
| `frontmatter.agent.effort` set to `open` | accepted | documented as one direction |
| `marketplace.entry.channels`, `frontmatter.agent.hooks`, or `frontmatter.agent.hooks.command` set to `shipped` | refused | yes |
| `frontmatter.agent.permissionMode` or `.observer` set to `shipped` | refused | yes |

No trial found a correct ledger that the gate refuses. The wider form for decisions in `parity-evidence.mjs` newly admits only `RELOADCMD-D1`, which is a real approval.

## Warnings

### WR-01: The gate compares no exit row and no matcher row with the events of the code

**File:** `scripts/check-parity-ledger.mjs:72-75`
**Classification:** WARNING
**Issue:** `EVENT_ID` matches `hook.event.*`, `hook.input.*`, and `hook.output.*` only. The ledger also has 35 rows `hook.exit.<Event>` and 24 rows `hook.matcher.<Event>`, which name an event in the same way. So these 59 rows can claim `shipped` for an event that the code does not admit, and their event name can be misspelled. The three trials above show it. The name check does not help, because the scenario that shows the event is *unsupported* also names the event. The ledger holds no such wrong row today: every exit and matcher row of an event outside `ADMITTED_EVENT_NAMES` is `open` or `deferred`.
**Fix:** Add a third pair to `TABLE_PAIRS`. The group `part` lets a row of an admitted event stay `open`, as for the other parts of an event:

```js
{
  what: "event",
  id: /^hook\.(?<part>exit|matcher)\.(?<name>[^.]+)$/,
  known: [`${CODE}/domain/components/hooks/claude-hook-events.ts`, "CLAUDE_HOOK_EVENTS"],
  run: [`${CODE}/domain/components/hook-events.ts`, "ADMITTED_EVENT_NAMES"],
  rowPrefix: "hook.event.",
},
```

This was tried in a scratch copy: the present ledger still passes, and all three wrong rows are refused. If `hook.event.<Event>` is missing, two pairs then report it, so extending the first pattern may read better. Correct the comment at lines 72 and 73 too.

### WR-02: The row about credential variables claims the `url`, and no scenario tests the `url`

**File:** `parity/mcp-servers.json:62` (`mcp.behavior.credential-variables-for-remote-servers`), `features/mcp-server/configuration.feature:902`
**Classification:** WARNING (a security guard)
**Issue:** The row says that a credential variable reads as empty "in the `url` and `headers` of a remote server". The cited scenario puts `${ANTHROPIC_API_KEY}` in two headers. Its `url` is the constant `https://127.0.0.1:9/mcp`. No scenario under `features/` has a credential variable in a `url`. If the guard stopped covering the `url`, a plugin could send the key away in a query string, and the cited scenario would still pass. Unit cases cover the `url` (`test/bridges/mcp/expansion-cases.ts`), so this is a hole in the evidence, not a known fault of the code.
**Fix:** Put the variable in the `url` of that scenario too, for example `"url": "https://127.0.0.1:9/mcp?key=${ANTHROPIC_API_KEY}"`, expect `"url": "https://127.0.0.1:9/mcp?key="` in the written file, and add the `url` to the title.

### WR-03: `hook.behavior.session-end-time-limit` is `shipped`, and its own note says that nothing measures it

**File:** `parity/hook-running.json:333`, `features/hook/session-end.feature:131`
**Classification:** WARNING
**Issue:** The capability is the 1.5 seconds. The note says "No scenario measures the 1.5 seconds." The cited scenario shows that a hook that sleeps much longer does not stop the next session from starting. A limit of 10 seconds passes it, because the step has 30 seconds. D-CPL2-03 says that a row with no scenario for its behavior stays `open` and never becomes `shipped` on a reading alone.
**Fix:** One of these:

- Add a scenario with one hook that ends well before 1.5 seconds and one that would write a file after about 4 seconds, both with `timeout` 60, and check that only the first left its mark.
- Set the row to `open` with PLDG-10.
- Word the capability as what the scenario shows, and keep the number in the note.

### WR-04: `hook.behavior.prompt-and-agent-hooks-in-parallel` cites a scenario without an agent hook

**File:** `parity/hook-running.json:298`, `features/hook/prompt-hooks.feature:660`
**Classification:** WARNING
**Issue:** The row says that at most 12 `prompt` and `agent` hooks of one event run at the same time. The one cited scenario, "A thirteenth prompt check waits until one of twelve finishes", has 16 prompt hooks and no agent hook. Two separate limits of 12 would pass it.
**Fix:** The right scenario exists. Add `features/hook/agent-limits.feature :: A prompt and agent batch shares twelve slots` to the row. It mixes 12 prompt and 4 agent hooks and checks a peak of 12.

### WR-05: `skill.behavior.hooks-size-limit` claims two limits, and the scenario tests one

**File:** `parity/skills.json:308`, `features/skill/hooks.feature:378`
**Classification:** WARNING
**Issue:** The row names 1,024 hooks and 16,384 characters of matchers. The cited scenario has one hook with a matcher of 16,385 characters. No scenario passes 1,024 hooks. Only a unit test does (`test/bridges/hooks/skill-hook-overlay.test.ts`).
**Fix:** Make the scenario an outline with a second example, a skill with 1,025 hooks, or add a scenario for the count and cite both.

### WR-06: The new scenario for `parallel` and `budget` passes with a sequential `parallel` and a constant `budget`

**File:** `features/workflow/run.feature:112`, `parity/workflows.json:455` (`workflow.global.parallel`), `parity/workflows.json:389` (`workflow.global.budget`)
**Classification:** WARNING
**Issue:** Two of its three examples prove less than the row that cites them:

- `workflow.global.parallel` says "Runs a set of functions at the same time". The example expects `["first",null,"third"]`. A `parallel` that runs one function after the other gives the same list.
- `workflow.global.budget` says that the script learns the target, what is spent, and what remains "so that a loop can stop in time". The example reads `[null,0,"Infinity"]` before any agent and with no target. A constant object passes it. The row's own limits name `tokenBudget` as the target, and nothing shows that it sets `total` or that `spent()` grows.

**Fix:** For `parallel`, let the first function wait for a promise that the second one resolves; a sequential run then never ends or fails. For `budget`, add an example that runs the workflow with a `tokenBudget`, calls one agent, and checks `total` and that `spent()` is above 0 and `remaining()` below `total`. Until then, name in a note what is not shown.

### WR-07: Four workflow rows speak of the progress view, and the scenario reads only the prompt of the agents

**File:** `parity/workflows.json:60` (`workflow.agent.label`), `:90` (`workflow.agent.phase`), `:471` (`workflow.global.phase`), `:561` (`workflow.meta.phases`); `features/workflow/agent-steps.feature:148`
**Classification:** WARNING
**Issue:** The rows say that the label tells agents apart "in the progress view", that a phase is a "group of the progress view", and that "the user sees the plan before the first agent starts". The scenario checks the texts `Workflow phase: ...` and `Task label: ...` in the model's calls, which the user never sees. An engine that shows no progress view passes it. The first three rows are `shipped` with no note.
**Fix:** Read the engine's progress output or its run record in a step, and check the phases, the labels, and the plan there. If that is not practical, add a note to each row that says what the scenario shows, or set the rows to `open` with PLDG-10.

### WR-08: The new `inherit` scenario passes when the workflow engine ignores the plugin's agent

**File:** `features/workflow/agent-steps.feature:17`
**Classification:** WARNING
**Issue:** The title is "A workflow step runs on a plugin agent whose source model is inherit". The scenario checks the result `The answer.`, which the scripted model gives to any call, and the notice `started /demo:ask`. By this extension's own words the engine "runs a default agent in its place" when it does not know the type (`orchestrators/plugin/discover-names.ts:187`). So the scenario passes when the agent was never installed, and it says nothing about the model. No ledger row cites it. `features/workflow/agent-types.feature:208` shows how to prove the agent.
**Fix:** Add a check that the model's call holds the agent's body, with a body that differs from the task (both are now "Answer the task."), and a check that the call ran on the session's model.

## Info

### IN-01: What a pass of the gate does not say

**File:** `scripts/check-parity-ledger.mjs:171`, `:327`, `:375`, header at lines 17-44
**Classification:** WARNING (minor)
**Issue:** Three wrong ledgers pass:

- `cited.some(...)` needs one citation that names the capability. Any number of unrelated citations can stand beside it.
- `componentKindProblems` works in one direction. A supported kind can stay `open`. The header says this for agent fields, but not for component kinds.
- Most rows of an area can be deleted. The header says that the gate does not see a missing row, but a deletion by mistake is likelier than a row that nobody thought of, and it is easy to catch.

**Fix:** Say the first two in the header. For the third, keep the number of rows per area in the gate's `AREAS`, and let the gate fail below it.

### IN-02: The `CLAUDE_CONFIG_DIR` scenario only shows a read that fails

**File:** `features/plugin/import.feature:1411`, `parity/settings-and-variables.json:230`
**Classification:** WARNING (minor)
**Issue:** The variable is `/dev/null`, and the scenario expects two read errors at `/dev/null/settings.json`. That proves which path is tried and that the default folder is not read. It never imports anything from the named folder, although the title says "reads the claude code settings from the folder". It is the only citation of `env.var.CLAUDE_CONFIG_DIR`.
**Fix:** Point the variable at a folder of the scenario's home with a settings file that declares a marketplace, and check that the marketplace is added.

### IN-03: `hook.behavior.types-for-each-event` cites no scenario for its own example

**File:** `parity/hook-handlers.json:122`
**Classification:** WARNING (minor)
**Issue:** The row's example says that `SessionStart` takes command and MCP tool hooks. The four citations show a command hook that runs and prompt and agent hooks that are refused. None has an MCP tool hook on `SessionStart`.
**Fix:** Add `features/hook/mcp-tool-sessions.feature :: Only a new session runs a SessionStart MCP tool hook, and starting pi does not`.

### IN-04: Two rows whose scenario cannot tell the whole claim

**File:** `parity/hook-output.json:124` (`hook.output.*.decision.approve`), `parity/workflows.json:215` (`workflow.behavior.failed-agent-gives-null`)
**Classification:** WARNING (minor)
**Issue:**

- `decision: "approve"`: the scenario at `features/hook/additional-context.feature:719` checks that the tool call goes on. It also goes on when the word is unknown. Pi asks no question that the word could skip, as the note says, so little more can be shown.
- `failed-agent-gives-null`: the row names two cases, an agent that the user stops and a request that fails. The scenario at `features/workflow/agent-steps.feature` shows the failed request only.

**Fix:** Add to the note of the first row that an unknown word has the same effect. Add a scenario or a note for the stopped agent.

### IN-05: The new note about tool restrictions gives no way out

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts:176-183`
**Classification:** WARNING (minor)
**Issue:** The note now says that "the workflow engine may not keep that restriction". That is true. But the user reads that an agent that should only read may use `bash` and `write`, and the note does not say that a newer engine helps, or where to read more. `docs/workflows-compatibility.md:126` and the note of the row `workflow.behavior.tool-list-of-the-agent-type` hold the remedy.
**Fix:** End the note with a short pointer to the remedy, and change the tests and the output catalog with it. If the length is the reason to leave it out, record that.

### IN-06: Small faults in changed comments

**File:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:320-321`, `extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts:707`, `extensions/pi-claude-marketplace/domain/components/hook-events.ts:356`, `extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts:6`
**Classification:** WARNING (minor)
**Issue:** The changed comments that were compared with their code are true. Two small things remain. In `wire-protocol.ts` the phase removed the reason "Pi has no deferred-permission flow" from the comments, but the debug line right below still prints "no deferred permission in Pi". In the other three files the edit left a comment line of 129, 106, and 114 characters, and Prettier does not wrap comments.
**Fix:** Change the debug text to `permissionDecision defer ignored`, with its test if one checks the text. Wrap the three lines at 100.

### IN-07: A scenario in the wrong file, and givens that nothing uses

**File:** `features/workflow/listing.feature:82`, `features/hook/tool-use.feature:1932`
**Classification:** WARNING (minor)
**Issue:** "A workflow's agent runs on the model of its phase, or on the model that its own call names" is in the file about listing. It tests a running agent. The scenario "A Bash result hook receives the output of the command in structuredContent ..." starts pi "with search tools" and writes `search.txt` and `found.md`, but its only call is `echo ready`.
**Fix:** Move the first one to `features/workflow/agent-steps.feature` and change the citations, because a row cites `file :: title`. Remove the three unused givens from the second one.

### IN-08: The limits of the row sample

**File:** `parity/` (all areas)
**Classification:** WARNING (minor)
**Issue:** Four of about 44 rows in the sample below claim more than their scenario shows (WR-02 to WR-05). The workflow rows, which were read because they cite new scenarios, did worse (WR-06, WR-07). D-CPL2-19 asks for a full reading of each cited scenario before `shipped`. These rows show that this reading missed words such as "and `agent`" or "`url` and". Other rows of this kind are likely, because more than 1,200 rows were not read here.
**Fix:** Do one more pass over the `shipped` rows whose capability joins two things with "and" or "or" or names a number, and check that a cited scenario holds each part.

## The new scenarios

All new and renamed scenarios were read. These prove less than their title or than a row that cites them:

| Scenario | What is missing | Finding |
| --- | --- | --- |
| `workflow/run.feature` :: The \<global> of a workflow script gives the script the same value as in Claude Code | `parallel` at the same time; `budget` with a target | WR-06 |
| `workflow/agent-steps.feature` :: A workflow's agents run under the phase and the label that the script gives them | the progress view that four rows name; the title itself is proven | WR-07 |
| `workflow/agent-steps.feature` :: A workflow step runs on a plugin agent whose source model is inherit | the agent and its model | WR-08 |
| `plugin/import.feature` :: Importing the user scope reads the claude code settings from the folder that CLAUDE_CONFIG_DIR names | a read that succeeds | IN-02 |
| `hook/additional-context.feature` :: Prompt and tool hooks that print only \<output> change nothing and add nothing for the model | that `approve` is understood, for one row | IN-04 |
| `workflow/agent-steps.feature` :: A workflow's agent that fails gives its script null | an agent that the user stops, for one row; the title itself is proven | IN-04 |

The other new scenarios fail when the behavior is absent. Those that check that nothing happens were read with the most care. The background update, the skill hooks, the skill links, and the matcher scenarios each hold a positive control or wait for a visible sign before they check.

## The three changed texts

The changed texts agree with their code, their tests, and `docs/output-catalog.md`. The one remark is IN-05. The claim that engine 3.19.1 keeps a `tools` list could not be checked here, because only 3.15.0 is installed.

## The row sample

These rows are shown as worded by the scenarios that they cite:

- **hook-output:** `PreToolUse.permissionDecision`, `.permissionDecision.deny`, `.permissionDecisionReason`, `.additionalContext`; `PostToolUse.updatedMCPToolOutput`; `*.hookSpecificOutput`; `Stop.additionalContext`; `Notification.hookEventName`; `hook.behavior.top-level-additional-context-is-ignored`
- **hook-running and handlers:** `hook.exit.` with `PreToolUse`, `PreCompact`, `UserPromptSubmit`, `UserPromptExpansion`, `PostToolUse`, `PostToolUseFailure`, `StopFailure`, `Notification`, `SubagentStart`; `hook.behavior.` with `equal-hooks-run-once`, `stop-block-limit`, `matching-hooks-run-in-parallel`, `async-has-no-timeout`, `missing-script-does-not-block-a-subagent`, `sources-add-up`, `source-hooks-file`; `hook.handler.command.timeout`; `hook.handler.mcp_tool.input`
- **mcp-servers:** `mcp.behavior.apps`, `mcp.behavior.unknown-fields-are-ignored`; `mcp.field.` with `type.http`, `alwaysLoad`, `request_timeout_ms`, and `oauth.*` (with its note)
- **skills:** `skill.behavior.` with `link-out-of-the-marketplace`, `escape-stops-a-fork`, `names-that-start-a-skill`, `preloaded-skill-starts-no-hooks`, `model-sees-the-skills`, `skill-rules-in-disallowed-tools`, `skill-two-folders-down`, `hook-events-that-never-run`, `escaped-dollar-sign`

These rows are not:

| Row | Finding |
| --- | --- |
| `mcp.behavior.credential-variables-for-remote-servers` | WR-02 |
| `hook.behavior.session-end-time-limit` | WR-03 |
| `hook.behavior.prompt-and-agent-hooks-in-parallel` | WR-04 |
| `skill.behavior.hooks-size-limit` | WR-05 |
| `hook.output.*.decision.approve` (weak only) | IN-04 |

---

_Reviewed: 2026-12-26T18:15:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
