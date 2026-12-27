---
phase: 04-current-models
plan: "10"
reviewed: 2026-12-27T14:22:01Z
depth: deep
files_reviewed: 37
files_reviewed_list:
  - .planning/PROJECT.md
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/STACK.md
  - .planning/codebase/STRUCTURE.md
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/agents-compatibility.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/skills-commands-compatibility.md
  - docs/workflows-compatibility.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts
  - extensions/pi-claude-marketplace/child-hooks.ts
  - extensions/pi-claude-marketplace/domain/agent-model.ts
  - extensions/pi-claude-marketplace/domain/claude-model.ts
  - extensions/pi-claude-marketplace/domain/model-scope.ts
  - extensions/pi-claude-marketplace/edge/agent-model.ts
  - extensions/pi-claude-marketplace/edge/run-model.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
  - parity/agents.json
  - parity/workflows.json
findings:
  critical: 2
  warning: 3
  info: 1
  total: 6
  necessity: 0
status: issues_found
---

# Phase 4, Plan 10: Code Review Report

**Reviewed:** 2026-12-27T14:22:01Z
**Depth:** deep
**Files Reviewed:** 37
**Status:** issues_found

## Summary

This review covers the range `92dbf70..b6ddda1`. The extension now writes a real model into each `subagent` call that starts an agent of a plugin. The main rule works. The two critical findings have one cause: the extension writes a model where pi-subagents would have made another choice from the user's own configuration. Before this change it left those calls alone, so both are regressions.

**What was run.** Small Node scripts loaded the modules of the checkout and those of the parent commit `92dbf70` (a copy outside the repository). They used the real settings reader, agent discovery and model resolution of pi-subagents 0.91.0, with a made-up list of models. One more script ran `restoreLaunch`. No Pi, child, lint, typecheck or suite was started, so nothing here is proven in a running Pi.

**What was read only in part.** Of the documents and ledger files, the changed parts were read. Of the tests, only parts of `agent-model-conformance.test.ts` and `changed-calls.test.ts` were read. The feature files, the step code, the other tests and the pages under `docs/parity/` were not reviewed.

**Checked, with no finding:**

- `opus:high`, `opus[1m]:high` and `OPUS` select the Claude model, and the thinking level stays.
- `inherit`, an empty text and a full `provider/id` in a call are left to pi-subagents. A `provider/id` in the agent's file selects exactly that model.
- A model outside an enforced `subagents.modelScope` is never written.
- In a waiting fork, `fork-child.ts` comes first in pi-subagents' load order (`child-tool-plan.js:280-299`). Its order is first limit check, hooks, last limit check, writer. So the hooks and limits see the call as written.
- The extension code holds no leftover of the virtual models.
- Both README files, `docs/agents-compatibility.md` and the ledger rows describe workflow starts correctly.

The necessity rubric was read. There is no necessity finding.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: `subagents.defaultProvider` no longer decides which provider gets the prompt

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts:109-134` and `:188-200`, `extensions/pi-claude-marketplace/domain/claude-model.ts:349-350`
**Issue:** pi-subagents has the settings `subagents.defaultProvider` and `subagents.agentOverrides.<name>.defaultProvider`. They say which provider a model id without a provider means (`docs/models.md:8,10,87` of pi-subagents). The extension never reads them. `listedModel` tries only the session's provider and an id that exactly one provider offers. The extension then writes a full `provider/id`, which pi-subagents takes as it is.

The case: the session runs on `openai/gpt-5.5`, and both `anthropic` and `corp` offer `claude-opus-4-8`.

| Settings and call                                                      | Parent commit            | Now                         |
| ---------------------------------------------------------------------- | ------------------------ | --------------------------- |
| `defaultProvider: "corp"`, call with `model: "claude-opus-4-8"`        | `corp/claude-opus-4-8`   | `anthropic/claude-opus-4-8` |
| Override of the agent `{model: "claude-opus-4-8", defaultProvider: "corp"}` | `corp/claude-opus-4-8` | `anthropic/claude-opus-4-8` |
| `defaultModel: "claude-opus-4-8"`, `defaultProvider: "corp"`           | `corp/claude-opus-4-8`   | `anthropic/claude-opus-4-8` |
| `defaultProvider: "corp"`, agent that an earlier release installed with `--map-model` | `corp/claude-opus-4-8` | `anthropic/claude-opus-4-8` |

So the prompt goes to a provider that the user did not choose, with no warning. No page, ledger row or decision names the setting.
**Fix:** Read `defaultProvider` in `domain/model-scope.ts`, beside `subagentDefaultModelOf`. The project comes before the user, and the override of the agent before the global value. `false` in an override clears it. Then use it in place of the session's provider in two places: in `listedModel`, and in `resolveClaudeModel`.

```ts
const preferred = defaultProviderOf(settings, name) ?? ctx.model?.provider;
sameId.find(({ provider }) => provider === preferred)
```

Add one test for each row of the table and one for a file value `opus`. Name the setting under "Which setting wins" in `docs/agents-compatibility.md`.

### CR-02: The user's own project agent gets the model of the plugin agent with the same name

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts:145-169` and `:318-329`, `extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts:89-97`
**Issue:** The extension finds an agent only in its own index. pi-subagents also reads the user's files, and a project agent replaces a user agent of the same name (`src/agents/agent-selection.js:7-12`). The extension does not check which file wins.

The case: the plugin agent `demo:reviewer` with `model: opus` is installed in the user scope. In a trusted project, the user has their own `.pi/agents/mine.md` with `name: demo:reviewer` and `model: openai/gpt-5.5`. A call with `agent: "demo:reviewer"` names no model.

- pi-subagents picks `mine.md`.
- On the parent commit, the call stayed as it was, and the agent ran on `openai/gpt-5.5`.
- Now the call gets `anthropic/claude-opus-4-8`, which wins over the user's file. The user's prompt goes to another provider, with no warning.

This contradicts `docs/env-vars.md:415` and D-CPL-09, which say that agents that no plugin installed are not reached. A user can easily get here, because `docs/mcp-compatibility.md:407` says not to edit the generated files, and a project file of the same name is pi-subagents' way to replace an agent.
**Fix:** Before a row counts, check that its file is the one that pi-subagents would run. For a row of the user scope in a project that loads, read the names in the project's agent folders. When another file declares the name, answer `undefined`, so that the entry stays as it is. Add a unit test and a scenario with such a project agent.

## Warnings

### WR-01: The CHANGELOG and the PRD name the wrong model for a workflow step

**File:** `CHANGELOG.md:10`, `docs/prd/pi-claude-marketplace-prd.md:466`
**Issue:** The suspicion of the task is right. The CHANGELOG says that an agent that a workflow starts "keeps the model of the conversation or your `subagents.defaultModel`". The PRD says the same. A plugin's workflows run on the workflow engine, and its `resolveAgentModelSpec` (`src/agent.ts:242-266`, release 3.15.0) gives a step without a model the configured medium model, else nothing, which means Pi's default model. It takes the session's model only with `inheritMainModel`, and that function never reads `subagents.defaultModel`.

The case: Pi's default model is Haiku, and the user picks Opus with `/model`. A workflow step on a plugin agent runs on Haiku, not on Opus. The comment at `test/integration/agent-model-conformance.test.ts:356` and `docs/workflows-compatibility.md:224` say this correctly. The sentence holds only for `/run`, for another extension, and for pi-subagents' own workflows.
**Fix:** Replace the CHANGELOG line, and correct the PRD line in the same way:

```markdown
- An agent that `/run` or another extension starts keeps the model of the conversation or your `subagents.defaultModel`. A step of a plugin's workflow runs on Pi's default model, or on the medium model of the workflow engine.
```

### WR-02: Agents installed earlier with `--map-model` change at once, and the texts say that they do not

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts:104-114`, `CHANGELOG.md:8`, `docs/agents-compatibility.md:92`, `.planning/PROJECT.md:3257` and `:3259`
**Issue:** `agentFileModel` reads only `originalModel` of the row. An earlier release stored that field when the user gave `--map-model`. So the next `subagent` call after the upgrade gets a new model, with no `reinstall` and no plugin update. Two cases:

- The row holds `opus`, and the file holds an older fixed id. The call now gets the newest Opus of the session's provider, or one of another provider.
- The row holds `gpt-5`, and the file has no `model` line. With `subagents.defaultModel: "corp/claude-opus-4-8"`, the agent ran on that model on the parent commit. Now the call gets `inherit`, the agent runs on the session's model, and a warning shows.

The CHANGELOG and the page say that such an agent changes with `reinstall` or an update. D-CPL4-07 says that the new file is what gives the agent its own model. D-CPL4-05 says that no warning shows when the file is of an earlier release. `04-10-SUMMARY.md` lists the behavior as an open decision for the maintainer.
**Fix:** The maintainer decides. If the behavior stays, correct the four texts: agents installed with `--map-model` change at the first start after the upgrade. If the texts stay, leave a row alone while its stored frontmatter shows a file of an earlier release, that is, a `model` line that is not empty. The `gpt-5` row has no such line, so it needs a mark of its own.

### WR-03: A hook can see the written model when two entries of a call name the same agent

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts:91-105`, `docs/hooks-compatibility.md:437`
**Issue:** `restoreLaunch` finds the entry of a `subagent_launch` call by agent and written model. When several entries match and they asked for different values, it restores none.

The case: the agent's file says `opus`, and the call holds `tasks: [{agent: "demo:reviewer", task: "A", model: "opus"}, {agent: "demo:reviewer", task: "B"}]`. Both entries get `anthropic/claude-opus-5-6`. In the script, both launches kept that text. So a `PreToolUse` hook on `Agent` reads `tool_input.model: "anthropic/claude-opus-5-6"` for both. The page promises `opus` for the first and no `model` for the second. A hook that refuses or logs by model then judges a value that nobody named. The unit test case "one of two entries that asked for different models" (`changed-calls.test.ts:147`) keeps this behavior. It was rarer before, because most calls got no written model.
**Fix:** Also remember the `task` of each entry, and prefer the match whose `task` equals that of the launch. Keep the present rule for entries that still cannot be told apart, and name that limit on the page.

## Info

### IN-01: With several open sessions in one process, a child can get the project trust of another session

**File:** `extensions/pi-claude-marketplace/shared/agent-model-slot.ts:31-33`, `extensions/pi-claude-marketplace/edge/agent-model.ts:183`
**Issue:** By reading: each `session_start` replaces the one slot on `globalThis`. When session A is open and session B starts, the next child of A gets B's trust of the project. So a start inside that child can read the `agentOverrides` of a project that A does not trust. The slot for hooks avoids this, because the first open session holds it (D-FCH-02). The parent commit has the same code, and only a program with several Pi sessions is affected.
**Fix:** Key the offer by session, or keep the first offer until its session ends, as `shared/child-hooks-slot.ts` does.

---

_Reviewed: 2026-12-27T14:22:01Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
