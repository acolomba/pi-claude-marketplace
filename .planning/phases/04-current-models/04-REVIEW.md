---
phase: 04-current-models
reviewed: 2026-12-27T07:10:03Z
depth: standard
files_reviewed: 71
files_reviewed_list:
  - CHANGELOG.md
  - docs/agents-compatibility.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/agents/types.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
  - extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts
  - extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts
  - extensions/pi-claude-marketplace/child-hooks.ts
  - extensions/pi-claude-marketplace/domain/agent-model.ts
  - extensions/pi-claude-marketplace/domain/claude-model.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
  - extensions/pi-claude-marketplace/domain/fork-agent.ts
  - extensions/pi-claude-marketplace/domain/fork-plan.ts
  - extensions/pi-claude-marketplace/domain/model-scope.ts
  - extensions/pi-claude-marketplace/domain/source.ts
  - extensions/pi-claude-marketplace/edge/agent-model.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
  - extensions/pi-claude-marketplace/edge/run-model.ts
  - extensions/pi-claude-marketplace/fork-child.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/child-models.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-models.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/subagent-default.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - extensions/pi-claude-marketplace/platform/prompt-shell.ts
  - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
  - extensions/pi-claude-marketplace/shared/subprocess-env.ts
  - features/hook/configuration.feature
  - features/hook/process.feature
  - features/plugin/git-source.feature
  - features/skill/invocation.feature
  - features/skill/root-source-entries.feature
  - features/skill/run-tool-limits.feature
  - parity/agents.json
  - parity/hook-matchers.json
  - parity/settings-and-variables.json
  - parity/skill-and-command-fields.json
  - parity/workflows.json
  - test/bridges/hooks/hook-env.test.ts
  - test/bridges/hooks/if-field/glob.test.ts
  - test/bridges/hooks/if-field/index.test.ts
  - test/domain/claude-model.test.ts
  - test/domain/components/hooks/claude-model-names.test.ts
  - test/domain/source.test.ts
  - test/integration/agent-model-conformance.test.ts
  - test/orchestrators/agent-models/agent-start.test.ts
  - test/orchestrators/agent-models/virtual-models.test.ts
  - test/orchestrators/run-settings/limit-rules.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/shared/subprocess-env.test.ts
findings:
  critical: 1
  warning: 7
  info: 4
  total: 12
  necessity: 1
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-27T07:10:03Z
**Depth:** standard
**Files Reviewed:** 71
**Status:** issues_found

## Summary

Two reviewers read the phase in the range `f06205c..f5f7a47`. One read the models of agents (plans 04-04 to 04-09), the other the names, plugin sources, removed variables, and path rules (plans 04-01 to 04-03). This report joins both.

### Models of agents

This review covers the part `models` of the phase: plans 04-04 to 04-09 in the range `f06205c..f5f7a47`. Plans 04-01 to 04-03 (the path rules, the plugin sources, and the removed variables) are not in it.

The production files of the list were read in full or as their diff. The call chains of the router and of the call handler were followed through Pi 1.11.0 and through the installed pi-subagents 0.91.0. Of the documents and the ledger files, only the lines that the phase added were read. Of the three test files, only the parts for the router, the nested calls, and the start table were read. The other tests, the step code, and the harness of the scenarios were not reviewed.

What was run: three small scripts against the modules of the checkout, whose output stands in the findings, and the two test files `test/bridges/hooks/event-router.test.ts` and `test/orchestrators/agent-models/virtual-models.test.ts` (486 tests, all passed). No suite, no scenario, and no real child was run. So the findings are proven for the modules and by reading the callers, not in a running Pi.

These points hold by reading:

- The order of the user's settings (project before user, provider before plain, `false` takes the default away too) is that of `src/agents/agents.js` in pi-subagents. The search for the project folder is the same too.
- A `model` on a call with `tasks` or a chain counts for each step, as in pi-subagents.
- In the main session, the model is written after the hooks and the tool limits, and the result and each `subagent_launch` call show the old value again.
- An agent file of an earlier release keeps its real id, and the variable reaches it only as D-CPL4-07 and D-CPL4-09 say.

The weak side is the state that sessions of one process share: the environment variable for background children and the one field for the main session's model. All three warnings come from there.

### Names, sources, variables, and path rules

This part covers the alias table and matcher names, the refusal of a plugin source without `./`, the variables removed from hooks and `!` commands, and the path rules. All findings of weight are in the path rules used as tool limits.

- **Path rules.** I ran our matcher in `deny` mode against a small copy of Claude Code's deny rule. That copy uses the `ignore` library and the pattern preparation that is readable in Claude Code 2.1.141. In 300,000 random pairs of a pattern and a path, no pattern without a final `/**` let a file through that Claude Code refuses. The random patterns covered `*`, `**`, `?`, `[...]`, `\`, letter case, `..`, the anchors, and a trailing slash. They did not cover `!`, `#`, or an unclosed `[`. The error of CR-01 is in the final `/**`.
- **Models.** A script resolved 17 `model` values, among them the short names, dated ids, `[1m]`, and Haiku on Bedrock. No result contradicts D-CPL4-02 or D-CPL4-06.
- **Plugin source.** I read `parseEntrySource` and the callers that commit ed8be26 changed. No defect found.
- **Variables.** Command hooks, async hooks, and `!` commands all go through `withoutRemovedVariables`. An HTTP hook gives an empty value for each removed name. No other way was found beyond those that the ledger, the documents, or the research of the phase already set out of scope (Pi's Bash tool, MCP servers, package installs, git).

**What the evidence is.** The statements about Claude Code come from its permissions page, as the phase downloaded it (`/tmp/claude-0/s/516178347256/scratchpad/ph4/docs/permissions.md`), and from the readable matcher of 2.1.141. Claude Code itself was not started, so nothing here was probed on 2.1.358. The unit tests and scenarios of this part were read and not run. The Windows result comes from `path.win32` on Linux.

**Age.** The gaps of CR-01 and WR-04 to WR-07 are also in the code before this phase. They count here because D-CPL4-09 now states that the path rules "match the files that Claude Code matches".

The necessity rubric was read. No necessity finding.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A limit `Read(secrets/**)` lets a search of the folder `secrets` return the guarded files

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts:601` (also `docs/skills-commands-compatibility.md:192`)
**Issue:** Our matcher reads a final `/**` as "what is inside the folder" and not as the folder itself. Claude Code removes the final `/**` of a deny rule before it matches, so `X/**` holds for `X` and for everything in it. With `disallowed-tools: Read(secrets/**)`, our judge gives:

| Call                                     | Here    | Claude Code's rule |
| ---------------------------------------- | ------- | ------------------ |
| `read` of `secrets/key`                  | refused | refused            |
| `grep` with `pattern: "."`, `path: "secrets"` | passes  | refused            |
| `find` or `ls` on `secrets`              | passes  | refused            |

So one `grep` call returns the text of every file that the rule protects. The same happens for:

- `Read(./secrets/**)` and `Read(/secrets/**)` on `secrets`
- `Read(~/.ssh/**)` on `~/.ssh`
- `Read(//etc/**)` on `/etc`
- `Read(*/**)` on a file in the session's folder, such as `.env`
- `Read(.env/**)` on a file `.env`

`Read(secrets)` works as it should. `Read(secrets/*)` does not hold for the folder in either program.

`docs/skills-commands-compatibility.md:192` describes the passing call and says that Claude Code's behavior "is not known". The permissions page answers it: "Grep and Glob search the directory the `path` argument resolves to. Claude Code applies `Read` deny rules to that directory." It also says that `Read(secrets/**)` "matches a directory named `secrets`". The matcher of 2.1.141 agrees. No limit in the ledger names the gap: `frontmatter.skill.disallowed-tools` and `frontmatter.command.disallowed-tools` name only PHRN-09 and two other kinds of calls.
**Fix:** In `deny` mode only, remove a final `/**` before the pattern is split, when a name other than `/` stands before it. `if` keeps its own rule. Keep `**`, `/**`, `~/**`, and `//**` as they are. The "any depth" rule for one name then follows from the bare name.

```ts
// A limit `X/**` also holds for X itself, as a deny rule of Claude Code does.
function limitPattern(pattern: string): string {
  const folder = pattern.endsWith("/**") ? pattern.slice(0, -3) : "";
  return /[^/~.]/u.test(folder) ? folder : pattern;
}
```

Check a folder name made only of dots or `~` by hand, because this short form skips it. Add unit rows for `secrets`, `~/.ssh`, `/etc`, `*/**`, and `.env/**`, and a scenario in `features/skill/run-tool-limits.feature` in which a `grep` of the folder is refused. Correct line 192 of the document.

## Warnings

### WR-01: A refused start in a child leaves the child's model in the variable for the main session's background agents

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts:263-272`, `extensions/pi-claude-marketplace/child-hooks.ts:71-81`
**Issue:** A child in Pi's own process writes its own model into `PI_CLAUDE_MARKETPLACE_AGENT_MODELS` at `tool_call` and puts the main session's model back at `tool_result`. `child-hooks.ts` registers this handler before the plugin hooks. When a `PreToolUse` hook then refuses the call, Pi sends no `tool_result`: `prepareToolCall` in `pi-agent-core/dist/agent-loop.js` answers such a call at once, and `afterToolCall` never runs. So the child's model stays in the variable. `index.ts` avoids this for a background child and says why in a comment ("so a call that a hook refuses leaves no model behind for a background child"), but `child-hooks.ts` does not.

The next `/run <agent> --bg` of the user makes no tool call, so nothing corrects the variable first. The script loaded the real modules, with the main session on Opus 5.5 and a child on Haiku:

```text
main on opus 5.5; background agent on opus: claude-opus-5-5
after a refused call in a child on haiku: {"parent":"anthropic/claude-haiku-4-5","ids":[]} -> claude-opus-5-6
```

The background agent runs on another version than the conversation, against D-CPL4-03. An agent whose model has no key runs on the child's model and not on that of the conversation. The wrong value stays until the main session starts an agent with a tool call, changes its model, or reloads.

The same handlers fail for two start calls of one child at once. The first `tool_result` puts the main model back while the second call still runs, so a background agent that the second call starts later follows the main session. Limit (g) of D-CPL4-09 names two children, not two calls of one child.

`docs/env-vars.md` says that a child writes its own model "for the time of that call", which does not hold in either case. The unit test does not see it, because `callTool` in `virtual-models.test.ts:82-86` always sends a `tool_result`.

A waiting fork is not affected: pi-subagents loads `fork-child.ts` before the required `child-hooks.ts`, so a refusal there comes before this handler.
**Fix:** Register only the models first. Register the two call handlers after the hooks, and count the open calls:

```ts
// registerChildModels: register the models now, and answer the rest for later
return () => {
  const open = new Set<string>();
  pi.on("tool_call", ({ toolName, toolCallId }, ctx) => {
    if (startsAgents(toolName)) {
      open.add(toolCallId);
      publish(ownModel(ctx, process.slot), process);
    }
  });
  pi.on("tool_result", ({ toolCallId }) => {
    if (open.delete(toolCallId) && open.size === 0) {
      publish(startingModel(undefined, process.slot), process);
    }
  });
};
```

`childHooks` then calls the returned function after `attachChildHooks`. Add a test case with a handler that blocks the call.

### WR-02: A workflow step fails instead of using the session's model when the session is on a `claude-plugins` model

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts:106-114`
**Issue:** `parentName` gives `undefined` for each request of the main session's router while the session is on one of our models. That is right for the session's own request. A step of the workflow engine asks the same router for another model, and there the real model of the session is known: the router kept it in the slot (`startingModel`). The step does not get it. With keys for Opus only, the script gives:

```text
main turn: anthropic/claude-opus-5-6
main on real opus 5.6         step haiku -> anthropic/claude-opus-5-6
main on claude-plugins/opus   step haiku -> ERROR No model with a key can run claude-plugins/haiku. Choose a model with /model, or sign in to a provider.
```

So the step fails although the session runs on a real model. D-CPL4-09 lists "the main session's model" as the last source of the session's model, D-CPL4-05 says that such an agent runs on the conversation's model, and `CHANGELOG.md:18` says the same of a workflow step. No limit of the decision or of the ledger names this case. The documents advise against such a session, but Pi's model list offers the models.
**Fix:** Tell the session's own request from a step, as `route` already does further down:

```ts
function parentName(ctx: ModelsContext, asked: ModelRef, { kind, process }: Registrant) {
  if (ctx.model !== undefined && !isAgentModel(ctx.model)) {
    return modelName(ctx.model);
  }

  if (kind === "main") {
    const isOwn = ctx.model === undefined || modelName(ctx.model) === modelName(asked);
    return isOwn ? undefined : startingModel(undefined, process.slot);
  }

  return startingModel(ctx.sessionManager.getHeader()?.parentSession, process.slot);
}
```

### WR-03: With two sessions open in one Pi, an agent can follow the other session, and the end of one takes the variable from the other

**File:** `extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts:171-185,389-391`, `extensions/pi-claude-marketplace/shared/agent-model-slot.ts:298-304`
**Issue:** The slot keeps the real model of each child by its session file, but that of a main session only in the one field `main`. The header of a child names the file of the session that started it, and for a main session that file is never in the map. So the child gets the model of the session that wrote `main` last. The script opened session A on Opus 5.5 and then session B on Haiku:

```text
child of A (opus 5.5) on opus while B (haiku) is open: claude-opus-5-6
after B ends, variable: undefined
```

A tool call of A writes its model again right before the start, so the first request of that child is mostly right. A start of A without a tool call (`/run`), and a later user message in a child of A, take B's model. When B ends, `end` removes the variable also for A. Until A makes the next start call, a background agent of A that names a full id or a `provider/id` is not known to its child, and pi-subagents ends its start.

D-FCH-02 and limit (h) of D-CPL4-09 treat a second open session as a case that can occur, and limit (h) names only the missing `child-hooks.ts`.
**Fix:** Keep the model of a main session by its file too, so that `startingModel` finds the right one, and let `end` remove the variable only when this load wrote it last:

```ts
const file = ctx.sessionManager.getSessionFile();
if (file !== undefined) {
  rememberSessionModel(file, modelName(model), process.slot);
}

if (kind === "main") {
  keepMainModel(modelName(model), process);
}
```

`followModel` must do the same for a real model, and drop the entry when the session changes to a model that is not known yet. If the case is not worth the code, add it to limit (h) and to the ledger row.

### WR-04: A search from a parent folder returns guarded files, and no ledger limit says so

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:191-209`
**Issue:** The judge tests only the `path` of a call. Under `Read(secrets/**)` or `Read(.env)`, a `grep` with `path: "."` or with no `path` passes both judges and returns lines of the guarded files. Claude Code leaves such files out of the results: it passes the deny patterns to the search as excluded files (2.1.141, and the changelog of 2.1.162, "Read deny rules not hiding files from Glob/Grep results"). The document names only the search of the folder itself, and the ledger rows name neither. This remains after the fix of CR-01.
**Fix:** Either refuse a `grep` or `find` whose folder can hold a file that a path limit names, or filter the result. If neither is done in this phase, add the limit to `frontmatter.skill.disallowed-tools` and `frontmatter.command.disallowed-tools` with a requirement, and add the parent-folder case to `docs/skills-commands-compatibility.md:192`.

### WR-05: A rule that starts with `//` never matches on Windows

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts:571-575, 705-720`
**Issue:** For a `//` rule the base is the empty text, and `stripBase` then needs a path that starts with `/`. A Windows path becomes `c:/x/.env`, so the answer is always "no match". With `path.win32`, `//c/**/.env`, `//C:/x/.env`, and `//**/.env` all miss `C:\x\.env`, in both modes. A limit then refuses nothing and a hook with such an `if` never runs, with no message. The permissions page gives exactly these forms for Windows: `//c/**/.env` for one drive and `//**/.env` for all drives. `docs/skills-commands-compatibility.md:190` says that on Windows "a rule matches a path with either separator", and `docs/hooks-compatibility.md:765` marks the `//abs` anchor as supported, with no exception. The Windows unit cases hold no `//` rule.
**Fix:** For a `//` rule under `path.win32`, write the drive of the tested path as `/c/...`, and read `//C:/...` in the pattern as `//c/...`. Add unit rows for the three forms. If it stays open, name it in both documents and in the ledger.

### WR-06: The ledger does not say that a path rule ignores symbolic links

**File:** `parity/skill-and-command-fields.json` (rows `frontmatter.skill.disallowed-tools`, `frontmatter.command.disallowed-tools`), `extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts:497`
**Issue:** With a link `notes.txt` to `secrets/key` and the limit `Read(secrets/**)`, a `read` of `notes.txt` passes both judges. Claude Code tests the path of the call and the file that it leads to, and refuses. `docs/skills-commands-compatibility.md:191` admits this, and it also names three spellings of a file name that the rule does not judge. The ledger, which is the source of the state of each capability, names neither in its limits or notes. So `check:parity:closed` can pass while a known way around the limit stays open.
**Fix:** Also judge the real path in `deny` mode: take `fs.realpath` of each path that the tool may open, use the nearest existing parent for a new file, and refuse when it cannot be resolved for a reason other than a missing file. The reason in the code against it (cost at each call) weighs less for a limit, which exists only while a skill's run is open. If this waits, add a limit with a requirement to both rows.

### WR-07: A `Read` or `Edit` limit does not cover file commands in Bash, and nothing says so

**File:** `docs/skills-commands-compatibility.md:184-192`, `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:191-209`
**Issue:** Under `Read(secrets/**)`, our judge lets `cat secrets/key` and `head -1 <secrets/key` through `bash`. Under `Edit(secrets/**)`, it lets `echo x > secrets/key` through. The permissions page says that these deny rules "can also apply to redirection targets and file commands it recognizes, such as `cat`, `head`, `tail`, `sed`, and `tee`", in a command that Claude Code can analyze. The list of path rules in the document does not mention Bash, and neither ledger row has a limit or a note about it. An author who ports a skill with `Read(./secrets/**)` cannot learn that `cat` still works.
**Fix:** Name the gap as a limit with a requirement in both ledger rows and in the document, with the advice to limit `Bash` as well when the files must stay closed. To build it, the shell lexer already gives the simple commands of a call.

## Info

### IN-01: The page about agents says that `[1m]` is ignored, but it switches the family rule off

**File:** `docs/agents-compatibility.md:15,21`
**Issue:** The table says that one `[1m]` at the end is ignored. The text below it says that an agent whose file names the family of the conversation runs on the conversation's model. A reader concludes that `opus[1m]` in a conversation on Opus 5.5 runs on Opus 5.5. The code gives the newest one:

```text
opus     -> claude-opus-5-5
opus[1m] -> claude-opus-5-6
```

The code is right: `04-RESEARCH.md` (Q2) shows the same for Claude Code. Only the page is wrong. The same holds for `best`, which the page does not name as an exception.
**Fix:** Add one sentence after the example: "This rule holds for the plain words `opus`, `sonnet`, `haiku`, and `fable`. `best`, `opusplan`, and a word with `[1m]` always select the newest model."

### IN-02: In a waiting fork, the handlers of the start calls are registered twice

**File:** `extensions/pi-claude-marketplace/child-hooks.ts:77-81`, `extensions/pi-claude-marketplace/fork-child.ts:135-138`
**Category:** necessity
**Issue:** The child of a waiting fork loads both entries, and each calls `registerOfferedStarts`. For the hooks, `child-hooks.ts` stands aside there, but not for these handlers. The second set can never change anything. pi-subagents puts the required entries last (`child-tool-plan.js:299`), so `fork-child.ts` has judged and written the call before. A call that it wrote names a real model, which `namedModel` reads as `REAL`. A call that it left alone gives the same answer again, because both sets have the same settings and the same session. The second pass only reads the agents index and the settings files once more. No wrong result was found.
**Fix:** Let `child-hooks.ts` skip the handlers in a child that `fork-child.ts` serves, or say in the comment of `child-hooks.ts` that the second set is known to do nothing there.

### IN-03: The document says that a `!` rule reads as in Claude Code, but Claude Code uses it as an exception

**File:** `docs/skills-commands-compatibility.md:184-188`
**Issue:** The document says that a path rule reads its pattern "like a deny rule of Claude Code" and that a rule with `!` "matches no file". D-CPL4-09 records the second part. In Claude Code, the list `Read(*.env), Read(!sample.env)` blocks every `.env` file except `sample.env` (permissions page, "Special characters and `!` negation"). Here `sample.env` is refused too. This refuses more, so nothing leaks, but a ported skill can lose a file that it needs, and the text claims equality.
**Fix:** Add one sentence to the document and a note to the ledger rows: an exception with `!` does not reopen a file here. A backlog entry can hold the build.

### IN-04: The backlog still says 28 names and Claude Code 2.1.346

**File:** `.planning/BACKLOG.md:5849`
**Issue:** HKMS-02 describes the table as "a closed table of 28 names, pinned to Claude Code 2.1.346". Since D-CPL4-06 the table holds the 30 names of 2.1.358. The summary of plan 04-01 named the stale text and left it. The next person who refreshes the table reads the wrong starting point.
**Fix:** Write "30 names, pinned to Claude Code 2.1.358 (D-CPL4-06)".

---

_Reviewed: 2026-12-27T07:10:03Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
