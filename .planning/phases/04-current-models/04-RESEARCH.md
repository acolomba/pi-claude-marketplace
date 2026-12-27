# Phase 4: Current Models - Research

**Researched:** 2026-12-26
**Domain:** Model selection for skills, commands, subagents, and hook matchers on Pi 1.11.0 with pi-subagents 0.91.0, compared with Claude Code 2.1.358. Also three safety fixes: plugin source text, path rules, hook environment.
**Confidence:** HIGH for what Claude Code 2.1.358 does (isolated runs of the binary) and for the route through pi-subagents (trial with the real packages). MEDIUM for the parts of the design that no trial covered; each is marked.

How a fact was found:

- **Probe:** Claude Code 2.1.358 ran in a network namespace with loopback only, an empty environment, hidden credentials, and a stub in place of the model API. The scripts and logs are in `/tmp/claude-0/s/516178347256/scratchpad/ph4/cc/`.
- **Trial:** Pi 1.11.0, pi-subagents 0.91.0, and `@quintinshaw/pi-dynamic-workflows` 3.15.0 ran in the same kind of namespace against a scripted loopback model. The scripts are in `/tmp/claude-0/s/516178347256/scratchpad/ph4/trial/`.
- **Docs:** pages of code.claude.com, fetched 2026-12-26.

The scratch folders do not outlive this session. The results that a plan needs are written here.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

#### Decision index

- **D-CPL4-01:** An agent runs on the model of its frontmatter with no flag.
- **D-CPL4-02:** The aliases select what Claude Code 2.1.358 selects.
- **D-CPL4-03:** A family is resolved when the run starts.
- **D-CPL4-04:** `CLAUDE_CODE_SUBAGENT_MODEL` takes the place that Claude Code gives it.
- **D-CPL4-05:** A model that cannot run falls back and says so once.
- **D-CPL4-06:** The matcher table holds each name of 2.1.358.
- **D-CPL4-07:** Agents that are installed today.
- **D-CPL4-08:** The three early fixes.

#### The model of an agent (D-CPL4-01, amends AG-7 and D-PG7-11)

- Claude Code runs an agent on its `model` with no question. So does a typed skill here (D-RG7-01). The flag `--map-model` has no counterpart upstream, and no recorded gap needs it any more.
- The flag stays accepted, so that a script or a habit does not break, and it changes nothing. Help and documentation say so. Its removal is a question for the maintainer.
- It costs money and quality when an author names a larger or a smaller model than the session's. That is what Claude Code does, and it stands in the CHANGELOG as a changed behavior.

#### Aliases (D-CPL4-02)

- `opus`, `best` select Opus 5.6, `sonnet`, `opusplan` select Sonnet 5.6, each when Pi has the model and a key. The research pins the table against the documentation and the binary of 2.1.358.
- When Pi has a key for no provider that offers the newest version, the research says what Claude Code does (its providers differ in the default version). Take that, and else an older version of the same family before the session's model.

#### At the run (D-CPL4-03)

- No fixed id is written at install for a family word. The research tries the routes with the real pi-subagents 0.91.0: a virtual model of Pi that each kind of child also sees (`pi.registerVirtualModel`, `child-hooks.ts`), or a `tool_call` handler that fills `model` of the call. Choose the one that covers the most ways to start an agent (single call, `tasks`, chain, workflow, fork, `/run`), and name what is left as a limit.
- An alias in the call that starts an agent works too.
- An agent of the family of the session's model runs on the session's model, as in Claude Code.

#### The variable (D-CPL4-04)

- The order of the variable, the call, the frontmatter (`inherit` included) follows Claude Code 2.1.358. D-PG7-11 says that `inherit` ranks above the variable; check it again.

#### A model that cannot run (D-CPL4-05)

- As D-RG7-03 for a skill: the agent runs on the session's model, with one warning. When Claude Code does something else, its behavior wins if Pi allows it.

#### The matcher table (D-CPL4-06)

- `claude-model-names.ts` is pinned to 2.1.358 and holds `claude-opus-5-6` and `claude-sonnet-5-6`. `resolveClaudeModel` uses the same table, so both land together.

#### Agents installed today (D-CPL4-07)

- No change of `schemaVersion` (GEN-01) unless nothing else works. An agent file that an earlier release wrote gets the new behavior at the latest with `/claude:plugin reinstall` or an update. A way that needs no command is better when it breaks no rule about loads (APL-D1).

#### Early fixes (D-CPL4-08)

- **BAREPLUGINSRC-01:** a text source of a plugin entry that is no relative path starting with `./` is refused as Claude Code refuses it. An object source and `marketplace add owner/repo` stay.
- **PATHRULE-01:** path rules of a hook's `if` and of `disallowed-tools` follow the gitignore patterns of Claude Code for all points of the backlog entry that the research confirms.
- **The token part of PENF-03:** a hook process does not get `CLAUDE_CODE_OAUTH_TOKEN` and the other variables that Claude Code removes for hooks. The shell prefix stays in Phase 7.

#### Proof

- A cucumber scenario for each change that a user can see, and each fails without the change. The rows of the ledger that name PMDL-01 to 04 and the limits of the three fixes change state in the same plan as the code.
- The files touched here are hot: `domain/claude-model.ts`, `bridges/agents/`, `bridges/hooks/if-field/`. Trace the callers first.

### Claude's Discretion

- The split into plans, the module layout, and the wording of notices in the style of the existing ones.

### Deferred Ideas (OUT OF SCOPE)

04-CONTEXT.md has no Deferred section. Its phase boundary leaves out: other fields of an agent (Phases 13 and 14), the rest of PENF-03 (Phase 7), the four ways past a guard of tool calls (question Q16), and new text for the install notes of question Q12.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PMDL-01 | The model aliases of a skill, a command, and an agent select the models that Claude Code 2.1.358 selects, `opus` and `sonnet` 5.6 included, and an agent's `model` that names a family selects a model of that family when the run starts. A call that starts an agent takes the aliases too. Rows: SK-15, AF-06. | "Q1: the alias table", "Pattern 1", "Pattern 2" |
| PMDL-02 | A hook matcher on a model name knows every model name of Claude Code 2.1.358. Rows: MA-16. | "Q3: the matcher table" |
| PMDL-03 | `CLAUDE_CODE_SUBAGENT_MODEL` selects the model of subagents as in Claude Code. Rows: AR-14. | "Q2: the order of the sources", "Pattern 4" |
| PMDL-04 | An agent runs on the model that its frontmatter names, with no `--map-model`, when Pi has that model and a key for it. This amends AG-7 and D-PG7-11. **[decision]** Rows: AF-04. | "Pattern 2", "Q6: agents installed today", "Q8: what is touched" |
| PENF-03 (token part only) | A hook process does not get the variables that Claude Code removes, and the shell prefix variable wraps hook commands. Rows: EN-21, EN-22, EN-23. | "Q7c: the environment of a hook". The shell prefix and the scrub stay in Phase 7. |
| BAREPLUGINSRC-01, PATHRULE-01 (backlog, D-CPL4-08) | Source text and path rules | "Q7a", "Q7b" |
</phase_requirements>

## Summary

Claude Code 2.1.358 maps `opus` and `best` to `claude-opus-5-6`, `sonnet` and `opusplan` to `claude-sonnet-5-6`, `haiku` to `claude-haiku-5-5`, and `fable` to `claude-fable-5-2`. Its matcher table has exactly two names more than ours. Pi 1.11.0 does not offer the 5.6 models on Amazon Bedrock, GitHub Copilot, Cloudflare AI Gateway, and Radius, so a step down inside the family is needed now, not later. The rule that an agent keeps the session's version of its own family holds only for a family word in the agent's field or in the call. It does not hold for a skill's `model`, a hook's `model`, `best`, `opus[1m]`, or the variable. So it must not go into `resolveClaudeModel`.

A virtual model of Pi covers every way to start an agent that the trial tried: a foreground call, a background call, `tasks`, a workflow child, `/run`, and the pi-dynamic-workflows engine. A `tool_call` handler does not reach workflow children, `/run`, or RPC. The recommended route is a set of virtual models under a provider id of our own. The main session registers them at `session_start`, a background child in its factory, and an in-process child through `child-hooks.ts`. The generated agent file names the virtual model, and its router picks the physical model when each run starts.

The variable stands below the call and the frontmatter, `inherit` included, so D-PG7-11 is right about the order. It decides more than CONTEXT.md suggests: it also sets the model of a `context: fork` skill that names no model. The three fixes are small, but each reaches further than its backlog entry. Path rules also ignore letter case and strip a leading `./`. The removed variables include every name that begins with `OTEL_`, and `!` commands lose them too.

**Primary recommendation:** Land the alias and matcher tables first. Then land the virtual models and the new agent files in one plan, because a file that names a virtual model fails its launch when nobody registered that model.

## Architectural Responsibility Map

This project has no web tiers. The table uses the layers of `ARCHITECTURE.md`.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Alias table, family order, step down inside the family | `domain/` | none | Pure rule with no I/O. Every consumer shares it |
| Names a matcher knows | `domain/components/hooks/` | none | The table is already there (D-RG3-01) |
| Writing the virtual model into the agent file | `bridges/agents/` | `persistence/` (`originalModel`) | The bridge owns the generated frontmatter |
| Registering and routing the virtual models | `orchestrators/` (new folder, such as `orchestrators/agent-models/`) | `platform/pi-api.ts` for the types | It joins the registry, the session's model, and the domain rule. The three entries (`index.ts`, `child-hooks.ts`, `fork-child.ts`) call it |
| Handing the session's model to a child | `shared/` (a slot on `globalThis`, like `child-hooks-slot.ts`) and an environment variable | none | The child is another module instance or another process |
| `CLAUDE_CODE_SUBAGENT_MODEL` | `orchestrators/` | `orchestrators/fork/` | A decision at launch, with the index row of the agent |
| The one warning | `orchestrators/`, through `notifyDiagnostic` | none | IL-2 allows one output channel |
| Refusing a source text | `domain/plugin-resolver.ts` | none | `parsePluginSource` also serves `marketplace add`, so it must not change |
| Path rules | `bridges/hooks/if-field/` | `orchestrators/run-settings/` for the deny mode | One engine, two ways to anchor |
| Removed variables | `shared/` (one pure function) | `bridges/hooks/hook-env.ts`, the `!` lane | Two lanes build an environment |

`.fallowrc.json` lets `child-hooks` import only `platform` and `shared`. So `child-hooks.ts` cannot import the router. It must get a function through the slot, as it gets the hooks factory today.

## Findings by question

### Q1: the alias table

Probe with `set_model`, and docs [model-config#model-aliases](https://code.claude.com/docs/en/model-config.md#model-aliases):

| Word | Anthropic API (probe and docs) | Bedrock, Google Cloud, Foundry, Claude Platform on AWS (docs) |
|------|------|------|
| `opus`, `best` | `claude-opus-5-6` | Opus 5.6 |
| `sonnet`, `opusplan` (outside plan mode) | `claude-sonnet-5-6` | Sonnet 5.6 |
| `haiku` | `claude-haiku-5-5` | **Haiku 4.5** |
| `fable` | `claude-fable-5-2` | Fable 5.2 |

- Letter case and spaces around the word do not matter. `OPUS` and ` opus ` act as `opus`. [probe]
- `[1m]` is removed from the id that is sent. [probe] For the 5.6 models the window is 1M anyway. [CITED: https://code.claude.com/docs/en/model-config.md]
- On the first-party API, `claude-opus-4-1` and `claude-opus-4-0` select the current Opus. [probe]
- `ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-4-8` makes `opus` mean that model, in the field and in the call. [probe] The other families have the same kind of variable. [CITED: model-config.md] No requirement names them, so they are left out (see Open Questions).

**When the newest version is not available.** The stub answered 404 `model_not_found` [probe]:

| The agent asks for | Requests that followed |
|---|---|
| `opus` | `claude-opus-5-6`, `claude-opus-5-5`, then `claude-opus-5`, then the agent ends with an error |
| `fable` | `claude-fable-5-2`, then `claude-fable-5-1` |
| `claude-opus-5-5` | `claude-opus-5-5`, then `claude-opus-5` |
| `haiku`, `claude-opus-4-6`, or an unknown id | the same model only, then an error |

The step down needs no setting. The parent reads `⚠ This agent switched to Opus 5.5 because its earlier model could not be used.` On a 404, neither the variable nor the session's model is tried. The step down of `sonnet` was not probed `[ASSUMED]`.

**What Pi 1.11.0 offers.** The catalogs in `node_modules/@earendil-works/pi-ai/dist/providers/data/` were searched for each id:

| Model | Providers |
|---|---|
| Opus 5.6 and Sonnet 5.6 | `anthropic`, `opencode`, `openrouter`, `vercel-ai-gateway` |
| Opus 5.5 | those four and `amazon-bedrock`, `cloudflare-ai-gateway`, `github-copilot`, `radius` |
| Haiku 5.5 | the same eight and `opencode-go` |
| Haiku 4.5 | the same eight |

So with a Bedrock or Copilot key only, a table that just moves `opus` to 5.6 would make `resolveClaudeModel` answer `no-key` where it finds 5.5 today. The step down must land in the same plan as the new table.

**The same-family rule.** Docs [sub-agents#which-version-a-model-alias-selects](https://code.claude.com/docs/en/sub-agents.md#which-version-a-model-alias-selects), confirmed by probe. "Family" is the word in the model's name: opus, sonnet, haiku, or fable.

| Where the word stands, session on `claude-opus-4-7` | Model used |
|---|---|
| Agent field `opus`, `OPUS`, or ` opus ` | `claude-opus-4-7` |
| Call `model: "opus"`, whatever the field says | `claude-opus-4-7` |
| `context: fork` skill whose `agent` has `model: opus` | `claude-opus-4-7` |
| Agent field `best` or `opus[1m]` | `claude-opus-5-6` |
| Skill field `model: opus`, with or without `context: fork` | `claude-opus-5-6` |
| `CLAUDE_CODE_SUBAGENT_MODEL=opus` | `claude-opus-5-6` |
| Agent hook with `model: opus` | `claude-opus-5-6` |
| Agent field with a full id | that id |
| Agent field `inherit`, empty, or absent | `claude-opus-4-7` |

The parent is the conversation that starts the agent, so for a nested agent it is the outer agent. [CITED: https://code.claude.com/docs/en/sub-agents.md#which-model-a-nested-subagent-runs-on]

The second case of the docs, an unknown family of the parent, holds only for `opus` on a provider other than the Anthropic API. On Pi a session can run on a model that is not Claude at all. Reading that as "unknown family" would keep every `model: opus` agent of a GPT session on GPT. Do not build it. The case is about a Bedrock ARN, which Pi's catalog names differently.

### Q2: the order of the sources

Docs [sub-agents#choose-a-model](https://code.claude.com/docs/en/sub-agents.md#choose-a-model) and probe agree:

1. `model` of the call. It takes only `sonnet`, `opus`, `haiku`, and `fable`. Another value fails with `Invalid option: expected one of "sonnet"|"opus"|"haiku"|"fable"`. [probe]
2. `model` of the agent, `inherit` included.
3. `CLAUDE_CODE_SUBAGENT_MODEL`.
4. The model of the conversation that starts the agent.

**D-PG7-11 is confirmed:** with the variable set to `haiku`, an agent with `model: inherit` ran on the session's model. [probe]

| Variable | Agent with no model |
|---|---|
| `haiku` | `claude-haiku-5-5` |
| `claude-sonnet-4-5` | that id |
| `opus`, session on Opus 4.7 | `claude-opus-5-6`, so no same-family rule |
| `inherit`, or only spaces | the session's model |
| `no-such-model` | that id is sent, and the agent fails |

Where it decides and where it does not [probe unless cited]:

| Start | Variable decides |
|---|---|
| Agent with no `model`, call with no `model` | yes |
| `context: fork` skill with no `model` and no `agent` | **yes** |
| `context: fork` skill with `model: inherit` or another model | no |
| `context: fork` skill whose agent has a model | no |
| `context: fork` skill with `agent: Explore` | no |
| Skill that does not fork | no |
| Prompt hook and agent hook | no |
| Workflow agent with no model | yes [CITED: https://code.claude.com/docs/en/env-vars.md] |
| Built-in Explore and Plan | no [CITED: https://code.claude.com/docs/en/sub-agents.md] |

`CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` puts the variable above everything. [probe] Its ledger row names PLDG-09, so it is outside this phase. `CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL` occurs in the CHANGELOG of Claude Code. It is outside too.

### Q3: the matcher table

476 ids were sent through `set_model`, and the `PostModelSwitch` input was read. 2.1.358 knows **30 names: our 28, `claude-opus-5-6`, and `claude-sonnet-5-6`**. There is no `haiku-5-6` and no `fable-5-3`. [probe]

- `claude-opus-5-6` stands before `claude-opus-5-5`, and `claude-sonnet-5-6` before `claude-sonnet-5-5`. The order of the families is unchanged.
- The refusal rules of `versioned`, `bare`, and `legacy` names, and the handling of dates, `-v1:0`, `@date`, upper case, and a provider prefix, gave the same names as ours for every other id.

Today's entries that the two new lines join, `[VERIFIED: extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts:45-59]`:

```ts
  versioned("claude-fable-5-2"),
  versioned("claude-fable-5-1"),
  versioned("claude-mythos-5-2"),
  versioned("claude-mythos-5-1"),
  versioned("claude-opus-5-5"),
  versioned("claude-opus-4-8"),
  versioned("claude-opus-4-7"),
  versioned("claude-opus-4-6"),
  versioned("claude-opus-4-5"),
  versioned("claude-opus-4-1"),
  versioned("claude-sonnet-5-5"),
  versioned("claude-sonnet-4-6"),
  versioned("claude-sonnet-4-5"),
  versioned("claude-haiku-5-5"),
  versioned("claude-haiku-4-5"),
```

Three texts must move with it: "The table holds the names of Claude Code 2.1.346" (lines 4-5), "The 28 names" (line 43), and the pinned version in `test/domain/components/hooks/claude-model-names.test.ts`. In `extensions/`, `2.1.346` occurs only on line 5 of this file, so no other table there names that version.

Until this lands, `canonicalModelName("claude-opus-5-6")` and `canonicalModelName("claude-sonnet-5-6")` give `undefined` (run in this session), so a switch to one of them runs every `PostModelSwitch` hook (D-RG3-01).

### Q4: a model that cannot run

| Case in Claude Code | Result |
|---|---|
| The API answers 404 for the newest version of a family | an older version (table in Q1), with the `⚠ This agent switched to` line |
| The API answers 404 and no older version is left | the agent ends: `Agent terminated early due to an API error: There's an issue with the selected model (<id>). It may not exist or you may not have access to it.` |
| An `availableModels` list blocks the model | newest permitted version of the family, then the variable, then the parent's model [CITED: https://code.claude.com/docs/en/sub-agents.md#when-an-allowlist-blocks-a-subagent-model] |

On Pi the usual cause is another one: no provider with a key offers the model. That is closest to the third row, "the user may not use this model", and D-CPL4-05 names the same end. Recommendation: newest, then older versions of the family, then the session's model, with one warning. Do not put the variable between the family and the session's model. D-CPL4-05 names the session's model, and `availableModels` has no counterpart here. A full id that fails at the API with an error still fails, because the catalog of Pi said that it exists.

A step down inside the family gives no warning: D-RG7-03 warns only when the session's model is used, and on Bedrock the user could do nothing about it. Claude Code does show a line, so this is an open question below.

### Q5: the route at run time

What the trial covered, with the agent file naming `model: claude/opus` and the child reaching the stub on a physical model:

| Start | Virtual model | `tool_call` handler that fills `model` |
|---|---|---|
| `subagent` single, foreground | works | works |
| `subagent` single, background | works | works |
| `subagent` with `tasks` | works | works |
| chain | In 0.91.0 a chain is a workflow script, so its children are workflow children (pi-subagents `docs/workflows.md`, "Migrating old chain shapes"). `options.chain`, which holds only when scripts are off, was not tried `[ASSUMED]` | **no effect** in a script, as for the next row |
| `subagent_workflow` child | works | **no effect**: `subagent_launch` lets a handler change only `agent` and `task` |
| `/run` | works | **not reached**, no tool call |
| RPC start | not tried, same launch code `[ASSUMED]` | **not reached** |
| pi-dynamic-workflows step with `agentType` | works, routed in the main process | not reached |
| Alias in the call, `model: "haiku"` | works, the bare word finds the virtual id | works |
| Waiting or background fork | the copy of the agent keeps `model` as text, so the same launch path | not reached |

Other routes that failed:

- A runtime agent that shadows a file agent: pi-subagents refuses two agents with one name.
- `pi.setModel` inside the child: pi-subagents compares the child's model with the one that it asked for and fails the run.

What the trial showed about virtual models:

- **Registration in each child is required.** Without it a foreground launch fails with `Model "claude/opus" not found`. Registration by the required child extension is enough for a foreground child, also with `subagents.defaultExtensions: []`. A background child loads the whole extension, so the factory can register there.
- **Do not register in the factory of the main session.** With no provider key, Pi then picks `claude/opus` as its default model and fails with `Virtual model claude/opus routed to claude/opus, which is not a physical model`. `pi --model opus` also lands on the virtual model. Registration at `session_start`, and only when `getAvailable()` is not empty, avoids both, and every launch still works.
- **The parent's model.** A slot on `globalThis` reaches an in-process child, and an environment variable that the main process sets at `session_start` and `model_select` reaches a background child. The same-family rule then followed a later switch too.
- **Records.** `model_select` in the child names `claude/opus` with `api: "pi-virtual"`. The usage row of pi-subagents names `claude/opus`. Assistant messages name the physical model. [CITED: `node_modules/@earendil-works/pi-coding-agent/docs/virtual-models.md`: "Assistant messages name the physical model"]
- **Thinking.** The level passes through when `thinkingLevels` lists every level. Pi clamps it to the physical model.
- **`modelScope` of pi-subagents.** With an `allow` list that leaves out the virtual provider: the file's model runs with a warning on stderr, `strict: true` fails the launch, and an alias in the call is always refused with `Model 'claude/haiku' is outside the configured subagent model scope`.
- **Settings that still win.** `subagents.agentOverrides.<name>.model` beats the file. `subagents.defaultModel` applies only to an agent with no `model`.
- **Visible side effect.** The virtual models appear in `/model`, in `get_available_models`, and in `cycle_model`. Pi has no flag that hides them.

**Recommended route: virtual models.** What is left is listed under "Limits to record".

### Q6: agents installed today

- An index row holds `originalModel` only when a model was mapped. `[VERIFIED: extensions/pi-claude-marketplace/persistence/agents-index-schema.ts:53-56]`: `sourcePath: Type.String(),` ... `sourceHash: Type.String(),` `originalModel: Type.Optional(Type.String()),`. `mapModel` returns `originalModel: undefined` for every other value when the flag is off (`bridges/agents/convert.ts`, `mapModel`). So a load cannot tell from the index that an installed agent has `model: opus`.
- It could read `sourcePath` again. That needs the hash check, a containment check, the scope lock, and a rewrite of the file and its stored forms, as the agent grants step does (D-MB-03). It would be a third amendment of APL-D1, and it would change the cost of an agent with no command of the user.
- **Recommendation:** no rewrite at load. Installed agents get the new behavior with `/claude:plugin reinstall` or an update that installs a new version. CONTEXT.md allows that end, and the CHANGELOG says it. Agents installed with `--map-model` keep their fixed 5.5 id until then, and that id still runs.
- From this phase on, always store `originalModel` when the source has a `model`. The field is optional, so `schemaVersion: Type.Literal(1)` stays.

### Q7a: the text source of a plugin entry (BAREPLUGINSRC-01)

`claude plugin validate`, `marketplace add`, and `install` ran for 25 values [probe]:

| `source` | Result |
|---|---|
| `./p`, `./p/`, `.//p`, `./` | accepted |
| `.` | **accepted**, the marketplace root |
| `p` (one bare word) | refused: `Bare source names resolve under metadata.pluginRoot, which this marketplace does not set (or sets to a path outside the marketplace root). Use a "./relative/path" source, or set metadata.pluginRoot to allow bare names.` |
| `plugins/p`, `owner/repo`, `../p`, `..`, `/abs/p`, `~/p`, `.\p`, `C:\x`, `https://…`, `git@…`, `file:///x`, `npm:foo`, `""`, ` ./p` | refused: `Invalid string: must start with "./"` |
| `./../p`, `./a/../p` | the text passes, and install refuses: `its marketplace entry path does not stay inside the marketplace directory (…)` |
| `5`, `null` | refused: `Invalid input` |

- The words are `This plugin's marketplace entry is invalid: source: Invalid string: must start with "./"`.
- `marketplace add` succeeds, and the other plugins of the catalog install. **Only the entry is refused.**
- Ours accepts more than the backlog says: `parsePathSourceForm` returns a path for `~`, `~/x`, `../x`, and `/x` too. `[VERIFIED: extensions/pi-claude-marketplace/domain/source.ts:449]`: `if (raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("/")) {`. The containment check stops the ones outside the root. Ours refuses `.` today, because it is no path form.
- `metadata.pluginRoot` is PMNF-04 (Phase 5). This phase refuses the bare word. Phase 5 then lifts the refusal when the field is set.

**Where:** a check of `entry.source` in `domain/plugin-resolver.ts` before line 688, `const parsedSource: ParsedSource = parsePluginSource(entry.source);`. Not in `parsePluginSource`, which also parses `marketplace add owner/repo`, the recorded marketplace source, and the clone origin. Five other readers parse an entry's source themselves and must use the same helper: `domain/manifest-containment.ts:87`, `orchestrators/plugin/list-candidate-version.ts:59`, `orchestrators/plugin/dependency-declaration-read.ts:213`, `orchestrators/plugin/install-cascade.ts:836`, and `orchestrators/reconcile/convergence.ts:315`. Put `parseEntrySource(raw)` in `domain/source.ts`: it returns `{ kind: "unknown", raw, reason }` for a refused text and otherwise calls `parsePluginSource`. Map `.` to `./`.

An installed plugin whose entry is refused now shows as unavailable in its catalog, and its files stay. That is what a changed catalog does today.

### Q7b: path rules (PATHRULE-01)

59 patterns × 21 files were tried for `if` (the script and its log hold 59, corrected 2026-12-27), and a set for `disallowed-tools`. [probe] All open points of the backlog entry are settled:

| Point | Claude Code 2.1.358 | Ours today |
|---|---|---|
| `**` | matches zero or more folders: `**/x`, `a/**/b`, `**/.env` | at least one |
| A pattern that matches a folder | also holds for everything below: `src`, `src/`, `src/*`, `/src`, `./src` | only the entry itself |
| `?`, `[ab]`, `[a-c]*` | wildcards, and `\[` escapes one | plain letters |
| Letter case | **ignored** (not in the backlog) | respected |
| Leading `./` | **stripped**: `./x.ts` acts as `x.ts`, at any depth (not in the backlog) | anchored at the folder |
| `!pat`, `#pat` | match nothing | plain letters |
| `**` inside a name, `src/**.ts` | one segment only | crosses folders |
| Trailing space, `a//b` | trimmed, read as `a/b` | plain letters |
| `{a,b}`, `..` | no match | no match |
| `Read()` | every call | a glob with no text |
| `src/**` in a hook's `if` | only at the working directory [also CITED: https://code.claude.com/docs/en/hooks.md#common-fields] | the same |
| `src/**` in `disallowed-tools` | a folder `src` **at any depth**. `/src/**` and `a/src/**` stay anchored | only at the working directory |
| `Read(path)` in `disallowed-tools` | also refuses Edit and Write: `File is covered by a Read deny rule in your permission settings and cannot be edited.` or `… cannot be written.` | only the readers |
| `Edit(path)` in `disallowed-tools` | refuses Edit and Write, not Read | the same |
| `Write(path)` in `disallowed-tools` | refuses **nothing** | refuses writes |
| `Read(path)`, `Edit(path)`, `Write(path)` in `if` | each fires only on the tool that it names. `Write(path)` **does** fire on Write, and `Edit(path)` does not | `Read` covers `grep`, `find`, `ls`, and `Edit` covers `write` |

`[VERIFIED: extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts:98-109]`: `Read: { piEvents: new Set<PiToolName>(["read", "grep", "find", "ls"]), …`, `Edit: { piEvents: new Set<PiToolName>(["edit", "write"]), …`, `Write: { piEvents: new Set<PiToolName>(["write"]), …`.

**One case needs care.** The probe shows that `./` is stripped in `if` rules. In `disallowed-tools`, `Read(./src/**)` also held at any depth.

**Recommendation:**

1. Keep the engine of our own (D-61-01) and give `compilePathGlob` a second argument `mode: "if" | "deny"`. The modes differ only in where `dir/**` is anchored.
2. In the deny mode, `Read` also covers `edit` and `write`, with the two texts above.
3. Keep `Write(<path>)` in `disallowed-tools` working. It refuses more, a plugin author means it, and the documentation page already states the difference. Record it as a decision, because AGENTS.md wants one for a divergence.
4. Narrow `if` rules to the named tool as well? See Open Questions.

### Q7c: the environment of a hook (token part of PENF-03)

About 1,520 names were set, and a hook, an async hook, a skill's `!` command, and the Bash tool printed their environment. All four lose the same names. [probe] Docs: [hooks#environment-variables-a-hook-inherits](https://code.claude.com/docs/en/hooks.md#environment-variables-a-hook-inherits).

**Removed, and of use here:**

- every name that begins with `OTEL_`, in any letter case
- `CLAUDE_CODE_OAUTH_TOKEN`
- `CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR`
- `CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR`
- `CLAUDE_CODE_WEBSOCKET_AUTH_FILE_DESCRIPTOR`
- `CCR_AGENT_PROXY_TOKEN_FILE_DESCRIPTOR`
- `CLAUDE_TRUSTED_DEVICE_TOKEN`

**Removed too:** about 30 names with which Claude Code controls its own process, such as `CLAUDE_CODE_RESUME_PROMPT` and `CLAUDE_CODE_SESSION_KIND`. They hold no secret and mean nothing to a hook. Leave them out of the list and say so in the ledger row's note.

**Kept:** `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_OAUTH_REFRESH_TOKEN`, `CLAUDE_CODE_OAUTH_SCOPES`, `CLAUDE_CODE_ENABLE_TELEMETRY`, `TRACEPARENT`, `NPM_TOKEN`, and the AWS names. They fall to `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` (Phase 7).

The list is a lower bound: names were taken from strings of the binary, and a name glued to another string can be missing. The docs also say that hooks of some official Anthropic plugins can get the token as `ANTHROPIC_AUTH_TOKEN`. Do not build that.

**Where ours is built:**

| Lane | Place |
|---|---|
| Exec, async, and rewake hooks | `prepareHookEnv` in `bridges/hooks/hook-env.ts`, one builder for all lanes. `[VERIFIED: extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts:116-117]`: `const env: NodeJS.ProcessEnv = {` `...process.env,` |
| `!` commands of a skill or command | `NODE_PROMPT_SHELL_HOST.env`. `[VERIFIED: extensions/pi-claude-marketplace/platform/prompt-shell.ts:91]`: `env: process.env,`. The host also chooses the shell, so filter the request's `env` and not the host's |
| The Bash tool | Pi's own tool, which reads the live environment. We cannot filter it without a change of `process.env`, which would break Pi. It is a limit |
| HTTP hooks | no process. Header values come from the allow lists of D-RG11-02 |
| MCP servers, package install, git | not hooks, and out of scope |

Option values are added after `process.env`, so filter only the inherited part. A plugin option can then never lose its variable.

### Q8: what is touched

**Source.** Callers of `resolveClaudeModel`: `edge/run-model.ts:61`, `bridges/hooks/hook-model.ts:25` and `:33`. Consumers of the name table: `domain/components/hooks/partition.ts:241`, `bridges/hooks/model-switch.ts:229`, `domain/claude-model.ts`. The agent side: `bridges/agents/convert.ts` (`mapModel`, option at 817, call at 931, emit at 1012, provenance at 1024 and 1045), `frontmatter.ts:417,482`, `stage.ts:88,143,249,289`, `types.ts:95-104`, `orchestrators/fork/plugin-agent.ts`, and `domain/fork-agent.ts` (`settingFields` copies `model` as text).

**`--map-model` plumbing** (becomes inert): `edge/handlers/plugin/install.ts:35,61,66,99`, `update.ts:24,40,45,63`, `shared.ts:110-201`, `edge/flag-catalog.ts:184-203`, `orchestrators/plugin/dependency-bindings.ts:55,80,144`, `dependency-move.ts:72-74,180`, `update-swap.ts:243,529-532`, `update-flow.ts:432-434`, `update-preflight.ts:121`, `install-flow-results.ts:432,514`, `install-flow-dependency-ledger.ts:99`, `install-flow-cascade-context.ts:63,88,104-106,168`, `install-flow-ledger.ts:150-157`, `install-outcome.ts:245,1542-1546`. Parse the flag at the edge and drop it there. Then remove the option from every inner layer, or `fallow` keeps a dead parameter alive.

**Path rules.** `bridges/hooks/if-field/{glob,index}.ts`; users `bridges/hooks/{skill-hook-overlay,dispatch,routing-state,event-router}.ts`, `orchestrators/run-settings/{limit-rules,tool-limits}.ts`, and `orchestrators/fork/hook-guard.ts:49`, which removes each tool that a path limit can match.

**Tests.** `test/domain/{claude-model,source,plugin-resolver}.test.ts`, `test/domain/components/hooks/claude-model-names.test.ts`, `test/bridges/agents/{convert,grant-forms,stage,types}.test.ts`, `test/bridges/hooks/{hook-model,model-switch,hook-env}.test.ts`, `test/bridges/hooks/if-field/{glob,index}.test.ts`, `test/orchestrators/run-settings/{limit-rules,tool-limits,run-record}.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/orchestrators/plugin/{dependency-bindings,dependency-move,install-flow-cascade-context,install-flow-ledger,install-flow-planning}.test.ts`, `test/edge/{flag-catalog,register,run-model}.test.ts`, `test/edge/completions/provider.test.ts`, `test/edge/handlers/shared.test.ts`, `test/edge/handlers/plugin/{install,shared,update}.test.ts`, `test/platform/prompt-shell.test.ts`, `test/architecture/flag-catalog-drift.test.ts`, and `test/integration/{agents-adapter-grant,agents-builtin-grant,pi-subagents-child-launch}-conformance.test.ts`, `workflow-engine-agent-registry.test.ts`.

**Scenarios that change.** `features/agent/frontmatter.feature` (the scenario that lists ten agents under `--map-model`, and `Without --map-model every agent inherits the session's model` at 585, which now states the opposite of the goal, and 619, 632, 788, 1491, 1521, 1535), `features/agent/invocation.feature`, `features/hook/{agent-usage,model-switch,prompt-hooks}.feature`, `features/plugin/usage-errors.feature`, `features/skill/run-model.feature`, `features/slash-command/manifest-forms.feature`, `features/workflow/agent-steps.feature:28`, `features/step_definitions/hook/agent-limits.steps.ts`, `features/hook/configuration.feature:552`, `features/skill/run-tool-limits.feature`, `features/slash-command/run-tool-limits.feature`.

**Documents.** `README.md:520` and `README.es.md:520`, `CHANGELOG.md`, `docs/agents-compatibility.md`, `docs/skills-commands-compatibility.md:137,183-189,239`, `docs/hooks-compatibility.md` (`if` table at 744, environment), `docs/env-vars.md`, `docs/dependency-resolution.md:152`, `docs/mcp-compatibility.md:438`, `docs/output-catalog.md:1591`, `docs/prd/pi-claude-marketplace-prd.md` (AG-7), `.agents/skills/claude-tui-alignment/references/pi-differences.md`, and `STACK.md` and `ARCHITECTURE.md` under `.planning/codebase/`.

**Ledger rows** (then `npm run parity:render`):

| File | Row | State now |
|---|---|---|
| `parity/agents.json` | `agent.behavior.model-by-family`, `frontmatter.agent.model` | open |
| `parity/agents.json` | `agent.behavior.call-sets-model-effort-and-folder` | limit "The call must name a model of Pi" |
| `parity/agents.json` | `frontmatter.agent.model.inherit` | shipped, check its scenario title |
| `parity/skill-and-command-fields.json` | `skill.behavior.model-alias-selects-the-current-model` | open |
| `parity/skill-and-command-fields.json` | `frontmatter.skill.disallowed-tools`, `frontmatter.command.disallowed-tools` | five path limits each, under PLDG-07 |
| `parity/hook-matchers.json` | `hook.matcher.PostModelSwitch` | open |
| `parity/hook-matchers.json` | `hook.behavior.if-folder-globs`, `hook.if.Read`, `hook.if.Edit`, `hook.if.Write` | path limits under PLDG-07 |
| `parity/settings-and-variables.json` | `env.var.CLAUDE_CODE_SUBAGENT_MODEL` | open |
| `parity/hook-handlers.json` | `hook.behavior.removed-telemetry-and-token-variables` | open, PENF-03 |

No ledger row speaks about the text source of an entry. Add none unless the plan finds that the gate wants one: the catalog field `source` keeps its rows, and the scenario is the proof.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.11.0 (installed, peer floor `>=1.11.0`) | `pi.registerVirtualModel`, `ctx.modelRegistry`, `tool_call`, `model_select` | The host. `registerVirtualModel` is a documented API of the floor `[VERIFIED: node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/types.d.ts:1493]`: `registerVirtualModel<TState = unknown>(model: ExtensionVirtualModel<TState>): void;` |
| `pi-subagents` | 0.91.0 (optional peer, floor) | Starts the agents | The trial ran against this version |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@quintinshaw/pi-dynamic-workflows` | 3.15.0 (optional peer, floor) | Workflow steps with `agentType` | Conformance test of the route |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Virtual models | `tool_call` handler that fills `model` | No entries in `/model`, but it misses workflow children, `/run`, RPC, and the engine. It also changes the call that the model sees |
| Own glob engine | the npm package `ignore` | Exact gitignore behavior, but a new runtime dependency against D-61-01, and it still needs our anchors `//`, `~/`, and `/`, and the two modes |

**Installation:** none. This phase installs no package.

## Package Legitimacy Audit

This phase installs no external package. The check was not run, because there is no candidate.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
install / update / reinstall                         main session
  agent source `model: opus`                           session_start, model_select
        |                                                 |
  bridges/agents  mapModel                                +--> register virtual models (only when a model is available)
        |  opus      -> claude-plugins/opus               +--> parent's physical model -> slot (globalThis)
        |  inherit   -> ""  (as today)                    |                            -> environment variable
        |  no model  -> no field                          |
        v                                                 v
  generated agent file  <------------ a start: call, tasks, chain, workflow, /run, fork
        |                                    |
        |        call has no model, agent has no model, variable set? -- yes --> fill `model` with the variable's id
        |                                    |
        v                                    v
   pi-subagents starts the child on `claude-plugins/<word>`
        |                                    |
   in Pi's own process                 background process (PI_SUBAGENT_CHILD=1)
   child-hooks.ts registers            the factory registers
   (function from the slot)            (parent's model from the environment)
        |                                    |
        +---------------> router <-----------+
                            |
      same family as the parent? -- yes --> parent's physical model
                            | no
      newest of the family with a key -> older version -> parent's model (one warning from the main session)
                            |
                            v
                  physical model of Pi's registry -> provider
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/claude-model.ts                    # table, family order, resolveClaudeModel with the step down
├── domain/agent-model.ts                     # pure: source value -> virtual id; virtual id + parent -> physical model
├── orchestrators/agent-models/
│   ├── virtual-models.ts                     # registers and routes, for main session and children
│   ├── subagent-default.ts                   # CLAUDE_CODE_SUBAGENT_MODEL in the tool_call and fork lanes
│   └── fallback-notice.ts                    # the one warning
├── shared/agent-model-slot.ts                # the parent's model and the register function for a child
└── shared/subprocess-env.ts                  # withoutRemovedVariables(env)
```

### Pattern 1: the table with a step down

**What:** each word gives an ordered list of names, newest first. `resolveClaudeModel` tries each name with today's ranking, and the first with a key wins.
**When to use:** for every consumer: typed skills and commands, forks, prompt hooks, agent hooks, and the agent router.

Today `[VERIFIED: extensions/pi-claude-marketplace/domain/claude-model.ts:27-34]`:

```ts
const MODEL_MAP: ReadonlyMap<string, string> = new Map([
  ["sonnet", "claude-sonnet-5-5"],
  ["opusplan", "claude-sonnet-5-5"],
  ["opus", "claude-opus-5-5"],
  ["haiku", "claude-haiku-5-5"],
  ["fable", "claude-fable-5-2"],
  ["best", "claude-opus-5-5"],
]);
```

Rules for the plan:

- The older versions of a family come from `CLAUDE_MODEL_NAME_LIST`, so that no second table can drift. That list puts `claude-opus-4-8` before the bare `claude-opus-5`, while Claude Code stepped from 5.5 to 5. Sort the versions of a family by their numbers.
- Keep the ranking of D-RG7-02 inside one version. A newer version on another provider with a key beats an older one on the session's provider? D-RG7-02 ranks only candidates of one id. Try the whole version across all providers first, then step down. It is the direct reading of "each when Pi has the model and a key".
- `haiku` on a session whose provider is `amazon-bedrock` starts at 4.5, as in the docs. Everywhere else it starts at 5.5.
- A full id steps down only inside its family and only to older versions.
- `unknown` and `no-key` stay as they are for a value with no family.

### Pattern 2: virtual models of our own provider

**What:** six virtual models, `claude-plugins/{opus,sonnet,haiku,fable,best,opusplan}`, and one per full Claude id that an installed agent file names. The word `best` needs its own id, because it does not follow the parent's version. `opus[1m]` is written as `best` and `sonnet[1m]` as `opusplan`, which select the newest version in the same way.
**When to use:** the generated agent file names one of them. `inherit` stays the empty string, and no `model` stays no field.

```ts
// Pattern of the trial; API: node_modules/@earendil-works/pi-coding-agent/docs/virtual-models.md
pi.registerVirtualModel({
  provider: "claude-plugins",
  id: word,
  name: `Claude plugins: ${word}`,
  thinkingLevels: ALL_LEVELS,
  route(request, ctx) {
    // One run keeps its model: prompt cache and thinking signatures stay valid.
    const sticky = request.failed ?? request.previous;
    if (request.reason !== "user" && sticky !== undefined) {
      return { model: sticky.model, thinkingLevel: request.thinkingLevel };
    }

    return { model: routeAgentModel(word, parentModel(), snapshotOf(ctx)), thinkingLevel: request.thinkingLevel };
  },
});
```

Rules for the plan:

- The provider id must be one that no provider of Pi uses, so that the models are available without a key of their own. The trial used `claude`. `claude-plugins` was not tried `[ASSUMED]`, but the id is free text in the API.
- `[ASSUMED]` The entries for full ids were not part of the trial. They use the same registration. Without them, an agent with `model: claude-opus-4-6` fails its launch when Pi lacks that model, against D-CPL4-05. The main session reads the ids from the agent index of both scopes and puts the list into the slot. A background child reads the index itself.
- A value that is neither a word nor a `claude-` id, such as `gpt-5`, is left out of the file with the warning that `mapModel` gives today under the flag.
- `Type` of the router's snapshot: leave out models whose `provider` is ours. `getAvailable()` returns them too.

### Pattern 3: hand the parent's model over

The main session writes the physical model `<provider>/<id>` at `session_start` and at each `model_select`: into a slot on `globalThis` for a child in this process, and into an environment variable for a background child, as `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` does today (D-RG5-07). When the main session itself runs on one of our virtual models, it writes the model of its last answer, or nothing. A nested child writes the model of its own last answer.

An environment variable that a user or a hostile parent process sets can only choose among models with a key. The router looks the value up in the registry and ignores it when it is not there.

### Pattern 4: the variable

- **Agents:** in the main session's `tool_call` handler for the proven `subagent` tool, for the single form, each entry of `tasks`, and each step of `options.chain`. Fill `model` when all hold: the variable gives a model, the entry names none, the agent is one of ours by its index row, that row has no `originalModel`, and `agentOverrides` names none. Write the id of the virtual model `best` for `opus`, `opusplan` for `sonnet`, and the word for `haiku` and `fable`, because the variable has no same-family rule.
- **Forks:** in `orchestrators/fork/run-fork.ts`, when the start names no `model` at all and the agent has none, and the `agent` is not `Explore` or `Plan`. A `model: inherit` must stay apart from no value: `edge/run-model.ts` gives `undefined` for both today.
- `inherit` and an empty value mean that the variable is not set. A value that names no model here gives the warning of D-CPL4-05.

### Pattern 5: one warning

The main session decides about the warning in `tool_call` (`subagent` and `subagent_launch`), because a child has no user interface of its own. It asks the same pure rule as the router. When the result is the parent's model although the agent asked for another, it calls `notifyDiagnostic`, as `edge/run-model.ts` does, with the texts of D-RG7-03: header `The agent <name> runs on this session's model.`, line `No provider with a key offers the model "<value>".` or `pi has no model named "<value>".`. Show it once per session for each agent and value. A start with no tool call (`/run`, RPC, engine) writes a debug line.

### Anti-Patterns to Avoid

- **The same-family rule in `resolveClaudeModel`:** a typed skill with `model: opus` in an Opus 4.7 session runs on Opus 5.6 in Claude Code.
- **Registering in the factory of the main session:** Pi picks a virtual model as the default when no key exists, and `--model opus` finds it.
- **Agent files without the registration, or in an earlier release:** the launch of every such agent fails.
- **Changing `parsePluginSource`:** `marketplace add owner/repo` and recorded sources go through it.
- **Deleting names from `process.env`:** Pi and its Bash tool read it, and D-RG7 style state lives there.
- **One path mode for both users:** `src/**` is anchored in `if` and floats in `disallowed-tools`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Choosing a model at each request | A wrapper around `streamSimple` or a provider | `pi.registerVirtualModel` | Pi keeps history, usage, thinking level, and retries right |
| Reaching a child in Pi's own process | A new entry file | `child-hooks.ts` and its slot (D-FCH-01, D-FCH-02) | The registry of required extensions is already handled, with its failure cases |
| The canonical name of an id | A second regular expression | `canonicalModelName` | Dates, regions, and `-v1:0` are covered and were compared with 2.1.358 |
| A notice | `ctx.ui.notify` | `notifyDiagnostic` | IL-2, and the fallow rule bans the call |
| Which tool is pi-subagents' own | A test of the name | `bridges/hooks/agent-tool-source.ts` (D-RG4-01) | Another extension can own the name `subagent` |

**Key insight:** the path engine is the one place where the project keeps its own code on purpose (D-61-01). Extend it with a table of cases taken from the probe, and do not write a second one.

## Limits to record

These stay after the recommended route. Each needs a line in the docs and, where a row exists, in the ledger:

1. The virtual models appear in `/model` and in the model lists of RPC.
2. A pi-subagents `modelScope` must allow `claude-plugins/*`. With `strict: true` the launch fails otherwise, and an alias in the call is refused in both cases.
3. The usage row and the agent list of pi-subagents name `claude-plugins/opus`, and not the physical model.
4. An agent file of ours fails to start in a Pi without this extension.
5. `CLAUDE_CODE_SUBAGENT_MODEL` does not reach a workflow child, `/run`, an RPC start, an engine step, or an agent that is not ours. Success criterion 4 says "wherever Claude Code lets the variable decide", and in Claude Code workflow agents belong to that. The row becomes shipped with a limit, or the plan takes the alternative in Open Question 1.
6. Pi's Bash tool still sees `CLAUDE_CODE_OAUTH_TOKEN` and `OTEL_*`.

## Common Pitfalls

### Pitfall 1: our own virtual models as candidates
**What goes wrong:** `resolveClaudeModel` picks `claude-plugins/claude-opus-4-6`, and the router returns a virtual model. Pi then ends the request with an error.
**Why it happens:** `getAll()` and `getAvailable()` list virtual models, and `canonicalModelName` finds the name in the id.
**How to avoid:** filter our provider out of every snapshot: `edge/run-model.ts`, `bridges/hooks/hook-model.ts`, and the router.
**Warning signs:** `which is not a physical model` in an answer.

### Pitfall 2: the user picks a virtual model in `/model`
**What goes wrong:** `PostModelSwitch` hooks get an id with no canonical name, so each of them runs. The same-family rule compares with a virtual id.
**How to avoid:** for a virtual model of ours, hand over the model of the last answer, and let the router use the newest version when there is none. Decide in the plan what `PostModelSwitch` reports, and write a unit test.

### Pitfall 3: a table that only moves to 5.6
**What goes wrong:** skills, hooks, and agents of a Bedrock or Copilot user fall back to the session's model with a warning, although 5.5 is there.
**How to avoid:** the step down lands with the table. The scripted Pi of the harness reads extra models from a file, so a scenario can offer 5.5 only.

### Pitfall 4: the default Haiku of prompt hooks
**What goes wrong:** D-RG12-02 asks `resolveClaudeModel("haiku", …)` on the session's provider. With the step down it also finds 4.5, where it found nothing before.
**How to avoid:** that is wanted. Say it in the decision row, and update `test/bridges/hooks/hook-model.test.ts`.

### Pitfall 5: `inherit` and "no model" look alike
**What goes wrong:** the variable overrides an agent or a fork with `model: inherit`.
**How to avoid:** store `originalModel` for each value. In the fork lane, pass "no value" and `inherit` as two cases.

### Pitfall 6: rows that an earlier release wrote
**What goes wrong:** a row without `originalModel` can come from an agent with `model: opus` that was installed without the flag. The variable would then decide for it.
**How to avoid:** the generated file has no `model` either, so today that agent runs on the session's model. Accept it until the reinstall, and state it in the CHANGELOG.

### Pitfall 7: stored grant forms
**What goes wrong:** `mcpForms` holds the whole frontmatter for each MCP implementation, and the session-start swap compares the file with the stored block. A `model` line that is changed in the file only makes the file look edited by the user (AG-5).
**How to avoid:** `model` is written by `convert.ts` into both forms. Never edit the file alone.

### Pitfall 8: path rules now hold in more cases
**What goes wrong:** a plugin's hook with `if: Edit(src)` starts to run, and a skill with `Read(secrets/**)` starts to refuse edits. A `PreToolUse` guard that never ran can now block.
**How to avoid:** it is the fix. The CHANGELOG names it as a changed behavior, and `hook-guard.ts` must also remove `edit` and `write`. That is a no-op today, because the child has only readers.

### Pitfall 9: quadratic path matching
**What goes wrong:** character classes and zero-folder `**` added by recursion bring exponential time for `**/**/**/a`.
**How to avoid:** keep the set-of-positions matcher. `[VERIFIED: extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts:39-41]`: "The match keeps the set of text positions that each token reaches, so every pattern matches in `O(pattern.length * text.length)` time". "Holds for everything below" is one more accept state at a `/`.

### Pitfall 10: windows of the rename
**What goes wrong:** the scenario `Without --map-model every agent inherits the session's model` stays green by accident when Pi has only the scripted model `faux-1`.
**How to avoid:** offer a Claude model with a key in the scenario, and assert the model of the child's call.

## Code Examples

### The refused source text

```ts
// domain/source.ts. The words are those of Claude Code 2.1.358 (probe).
export function parseEntrySource(raw: unknown): ParsedSource {
  if (typeof raw !== "string") {
    return parsePluginSource(raw);
  }

  if (raw === ".") {
    return parsePluginSource("./");
  }

  return raw.startsWith("./")
    ? parsePluginSource(raw)
    : { kind: "unknown", raw, reason: 'Invalid string: must start with "./"' };
}
```

`classifySourceSupport` turns the kind `unknown` into the note `` `unsupported source kind: unknown (${parsedSource.reason})` `` (`domain/plugin-resolver.ts:305-309`), which `narrowResolverNotes` maps to a reason of the closed set. Claude Code calls the entry invalid. Check whether the row should read `{invalid manifest}` or `{unsupported source}`; both tokens exist.

### The removed variables

```ts
// shared/subprocess-env.ts. The names come from the probe of 2.1.358.
const REMOVED: ReadonlySet<string> = new Set([
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR",
  "CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR",
  "CLAUDE_CODE_WEBSOCKET_AUTH_FILE_DESCRIPTOR",
  "CCR_AGENT_PROXY_TOKEN_FILE_DESCRIPTOR",
  "CLAUDE_TRUSTED_DEVICE_TOKEN",
]);

export function withoutRemovedVariables(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([name]) => !REMOVED.has(name) && !name.toUpperCase().startsWith("OTEL_"),
    ),
  );
}
```

On Windows the names of variables ignore letter case, so compare the upper-case form there too.

### Cases for the path engine (from the probe)

| Pattern | Matches | Does not match |
|---|---|---|
| `**/x.ts` | `x.ts`, `a/x.ts` | |
| `src/**/app.ts` | `src/app.ts`, `src/deep/app.ts` | |
| `src`, `src/` | `src/a.ts`, `lib/src/a.ts` | |
| `/src` | `src/a.ts` | `lib/src/a.ts` |
| `src/*` | `src/a.ts`, `src/deep/a.ts` | `lib/src/a.ts` |
| `./x.ts` | `x.ts`, `a/x.ts` | |
| `*.TS`, `SRC/**` | `x.ts`, `src/a.ts` | |
| `src/**.ts` | `src/app.ts` | `src/deep/app.ts` |
| `\[a\].txt` | `[a].txt` | `a.txt` |
| `!x.ts`, `#x.ts`, `src/{app,x}.ts`, `src/***/app.ts` | | anything tried |

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `opus`, `sonnet` select 5.5 | 5.6 | between 2.1.346 and 2.1.358 | PMDL-01, PMDL-02 |
| The variable overrides the call and the frontmatter | It is a default below both | Claude Code 2.1.251 | Older advice about the variable is wrong |
| No way to force one model | `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` | 2.1.257 | Deferred row, PLDG-09 |
| An extension writes a fixed model id into an agent | A virtual model routes each request | Pi virtual models, in the floor 1.11.0 | Makes D-CPL4-03 possible |

**Deprecated/outdated:**

- `advertise: true` in the generated agent file has no effect since pi-subagents 0.91. The backlog entry AGTADVERT-01 says to pick it up with the next change to the generated agent files. That is this phase, and dropping the line is one small task of the agent plan.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `options.chain` (scripts turned off) and an RPC start resolve a virtual model as `tasks` and a single call do | Q5 | Those starts fail. Test them in the conformance test first |
| A2 | The provider id `claude-plugins` behaves as the tried id `claude` | Pattern 2 | Rename the id |
| A3 | Virtual models for full ids, listed from the agent index, reach each child in time | Pattern 2 | An agent with a full id that Pi lacks fails its launch. Else write the plain id, as `--map-model` does today, and record the failure as a limit |
| A4 | `sonnet` steps from 5.6 to 5.5 in Claude Code as `opus` does | Q1 | None here: D-CPL4-02 asks for the step in every family |
| A5 | The list of removed variables is complete for secrets | Q7c | One more name can be added later |
| A6 | A background child inherits the variable with the parent's model through pi-subagents' own copy of the environment. The trial proved it for one background call and for `tasks` | Pattern 3 | The child uses the newest version instead of the session's |

## Open Questions (RESOLVED)

1. **How far must the variable reach?**
   - What we know: the `tool_call` lane covers single calls and `tasks`, and the fork runner covers forks. Workflow children, `/run`, RPC, and the engine stay out.
   - What's unclear: whether criterion 4 accepts the limit. The alternative writes `claude-plugins/default` into each agent file that has no `model`. It reaches every start. But it takes `subagents.defaultModel` of the user out of play, and a strict `modelScope` then stops every plugin agent.
   - Recommendation: the `tool_call` lane, with the limit in the row. An agent with no model should not depend on our extension to start.
   - RESOLVED: D-CPL4-09 takes the `tool_call` lane, `options.chain` included, and names the limits, those of 2026-12-27 too.

2. **A warning when an older version of the family runs?**
   - What we know: Claude Code shows `This agent switched to Opus 5.5 because its earlier model could not be used.` to the model that started the agent.
   - Recommendation: one debug line and no notice. On Bedrock or Copilot the notice would come in each session, and the user can do nothing.
   - RESOLVED: D-CPL4-09 ("Step down"): one debug line, no notice.

3. **An id that names no model at all.** Claude Code fails the agent. D-CPL4-05 says that the session's model runs with a warning, and also that Claude Code's behavior wins where Pi allows it.
   - Recommendation: the session's model with the warning. The skill rule D-RG7-03 already does this, and one rule for both is easier to learn. Record it as a decision with that reason, because AGENTS.md asks for one.
   - RESOLVED: D-CPL4-09 ("Step down") and D-CPL4-05: the session's model, with one warning.

4. **`ANTHROPIC_DEFAULT_OPUS_MODEL` and its siblings.** They change what each alias means, and no row of this phase names them.
   - Recommendation: leave them out. Check that a ledger row exists, and add an open one if not.
   - RESOLVED: D-CPL4-09: out of scope, and the plan adds the missing rows.

5. **Should an `if` rule fire only on the tool that it names?** Today `Edit(src/**)` also fires on Write, and `Read(…)` on grep, find, and ls. The rows of `hook.if.Edit` and `hook.if.Read` list this as a limit under PLDG-07. The backlog entry does not.
   - Recommendation: include it. The two modes separate `if` from `disallowed-tools` anyway, so it is a second table of tools per mode. It makes a hook run less often, so it needs its own line in the CHANGELOG. If the plan leaves it out, the limits stay as they are.
   - RESOLVED: D-CPL4-09 includes it, with a line of its own in the CHANGELOG.

6. **`Write(<path>)` in `disallowed-tools`.** Claude Code ignores it.
   - Recommendation: keep it working, as written in Q7b, with a decision row.
   - RESOLVED: D-CPL4-09 keeps it.

7. **Remove the token from Pi's Bash tool?** Claude Code does so.
   - Recommendation: no. It would need a change of `process.env` or of the command text. Record the limit, and leave the scrub to Phase 7.
   - RESOLVED: D-CPL4-09 ("Pi's Bash tool"): the limit stands in the row, and Phase 7 decides with PENF-03.

8. **Pi's own `ANTHROPIC_OAUTH_TOKEN`.** It is the counterpart of `CLAUDE_CODE_OAUTH_TOKEN` on Pi, and Claude Code does not know it, so it stays in the environment of a hook.
   - Recommendation: leave it, and name it for Phase 7, where the user can choose what to scrub.
   - RESOLVED: D-CPL4-09 leaves it to Phase 7, and D-CPL4-08 names it as what stays.

9. **The removal of `--map-model`.** CONTEXT.md leaves it to the maintainer.
   - Recommendation: accept and ignore it now, with no notice, and remove it in a later release.
   - RESOLVED: D-CPL4-01 accepts and ignores it. The removal stays a question for the maintainer.

## Proposed split into plans

| Plan | Content | Depends on |
|---|---|---|
| 1 | Alias table 5.6, the step down, Haiku on Bedrock, the 30 names. Rows SK-15 and MA-16. Skills, commands, forks, and hooks gain at once | none |
| 2 | BAREPLUGINSRC-01 and the removed variables (hooks and `!`) | none |
| 3 | PATHRULE-01 for `if` and `disallowed-tools` | none |
| 4 | Virtual models in the main session, the background child, and `child-hooks.ts`; the hand-over; the agent files; `originalModel`; `advertise` dropped; `--map-model` inert; the warning. Rows AF-04, AF-06, and the call's limit | 1 |
| 5 | `CLAUDE_CODE_SUBAGENT_MODEL` in the call and in forks. Row AR-14 | 4 |

Plans 1, 2, and 3 can run side by side. They share only `CHANGELOG.md`, the ledger, and the docs. Plan 4 is the large one. Its first task is a conformance test under `test/integration/` that starts a real child on a virtual model, before any agent file changes. If it must be split, land the registration first and the agent files second, never the other way round. Each plan writes its own decision rows, ledger rows, docs, and CHANGELOG line, so no close-out plan is needed.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | everything | ✓ | 24.24.0 | none |
| git | source scenarios | ✓ | present in `/usr/bin` | none |
| `@earendil-works/pi-coding-agent`, `pi-ai` | virtual models | ✓ | 1.11.0 | none |
| `pi-subagents` in `node_modules/.cache/optional-peers` | child tests and scenarios | ✓ | 0.91.0 | none |
| `@quintinshaw/pi-dynamic-workflows` | engine test | ✓ | 3.15.0 | none |
| Claude Code binary `/opt/claude-code/bin/claude` | more probes | ✓ | 2.1.358 | the results above |
| bubblewrap | only the scrub of Phase 7 | ✗ | none | not needed here |

**Missing dependencies with no fallback:** none.

**Missing dependencies with fallback:** bubblewrap. Claude Code refuses to start with `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` without it, so Phase 7 needs it for a probe.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` on Node 24 for unit and integration tests, cucumber-js for behavior |
| Config file | `cucumber.json` (profiles `adapter` and `builtin`); none for `node:test` |
| Quick run command | `npm run test:coverage:direct -- <source file>` for a pair, `npx cucumber-js --profile adapter --name '<scenario title>'` for a scenario |
| Full suite command | `npm run check` (phase gate only) |

`.agents/skills/local-verification/rules/{commands,focused-scenarios}.md` give the exact forms. A single test file also runs with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`. This research ran none of these commands.

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PMDL-01 | A skill with `model: opus` runs on 5.6 | cucumber | `features/skill/run-model.feature` | ✅ change |
| PMDL-01 | The same for a command | cucumber | `features/slash-command/manifest-forms.feature` | ✅ change |
| PMDL-01 | With only 5.5 offered, `opus` runs on 5.5 and gives no warning | cucumber and unit | `features/skill/run-model.feature`, `test/domain/claude-model.test.ts` | ❌ new scenario |
| PMDL-01 | An agent with `model: opus` runs on a version that was offered after the install | cucumber | `features/agent/frontmatter.feature` | ❌ new scenario |
| PMDL-01 | In a session on an older Opus the agent keeps that version, and `best` does not | cucumber and unit | `features/agent/frontmatter.feature`, unit of the router | ❌ new |
| PMDL-01 | A call with `model: "haiku"` runs on Haiku | cucumber | `features/agent/invocation.feature` | ❌ new scenario |
| PMDL-01 | Virtual model in a foreground child, a background child, `tasks`, a chain, a workflow child, `/run`, and the engine | integration | `test/integration/pi-subagents-child-launch-conformance.test.ts`, `workflow-engine-agent-registry.test.ts` | ✅ extend |
| PMDL-02 | A hook with matcher `claude-opus-5-6` runs, one for `claude-opus-5-5` does not, and install shows no `{hook matcher mismatch}` | cucumber | `features/hook/model-switch.feature` | ❌ new scenario |
| PMDL-02 | 30 names in order | unit | `test/domain/components/hooks/claude-model-names.test.ts` | ✅ change |
| PMDL-03 | The variable sets an agent with no model. `inherit`, a field, and a call win over it | cucumber | `features/agent/invocation.feature` | ❌ new scenarios |
| PMDL-03 | The variable sets a fork with no model, and not one with `model: inherit` | cucumber | `features/skill/fork.feature` | ❌ new scenario |
| PMDL-04 | An agent runs on its model with no flag, and `--map-model` changes nothing | cucumber | `features/agent/frontmatter.feature:585` and its neighbors | ✅ change |
| PMDL-04 | A model that cannot run gives one warning and the session's model | cucumber | `features/agent/frontmatter.feature` | ❌ new scenario |
| PENF-03 | A hook, an async hook, and a `!` command do not see `CLAUDE_CODE_OAUTH_TOKEN` and `OTEL_X`, and still see another variable | cucumber and unit | `features/hook/configuration.feature`, `test/bridges/hooks/hook-env.test.ts` | ❌ new scenario |
| BAREPLUGINSRC-01 | `plugins/formatter` is refused with no clone, and its neighbor installs | cucumber and unit | `features/plugin/git-source.feature` or a new file, `test/domain/source.test.ts` | ❌ new scenario |
| PATHRULE-01 | One hook scenario and one limit scenario per point of the table in Q7b | cucumber outline and unit table | `features/hook/configuration.feature:552`, `features/skill/run-tool-limits.feature`, `test/bridges/hooks/if-field/glob.test.ts` | ✅ extend |

For each new scenario, check that it fails on the code before the change. The pitfall with `faux-1` (Pitfall 10) makes a false pass likely for the model scenarios.

Two edges need a unit or a manual proof:

- The scripted model of the harness does not run under `anthropic`. The extra models file gives it Claude ids, and `features/lib/real-subagent-child.ts` runs real children against a loopback provider, which today offers `claude-haiku-5-5` only. Extend that list for the family scenarios.
- "No virtual model without a key" needs a Pi with no available model. The keyless-provider file of the scripted model extension covers a part of it. Else prove it with a unit test of the registration.

### Sampling Rate

- **Per task commit:** the direct coverage of the changed pairs and the changed scenarios. The commit hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check:merge`
- **Phase gate:** `npm run check` green before `/gsd-verify-work`

### Wave 0 Gaps

- [ ] `test/integration/pi-subagents-child-launch-conformance.test.ts` extended with a virtual model in each kind of child. It proves A1, A2, and A6 before the agent files change.
- [ ] `features/lib/real-subagent-child.ts` offers more than one version of a family.
- [ ] The path cases of Q7b as a table in `test/bridges/hooks/if-field/glob.test.ts`.

No framework is missing.

## Security Domain

`.planning/config.json` has no `security_enforcement` key, so it counts as enabled.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | The extension holds no sign-in |
| V3 Session Management | no | |
| V4 Access Control | yes | `disallowed-tools` path limits and `PreToolUse` guards. A pattern that misses a file fails open, so the deny mode must match at least what Claude Code matches |
| V5 Input Validation | yes | The entry's `source`, the variable, the handed-over model, and the glob text are untrusted. Check the text first, and look models up in the registry |
| V6 Cryptography | no | |

### Known Threat Patterns for this phase

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A catalog entry `plugins/x` makes the install clone a repository of a third party | Spoofing, Elevation of Privilege | Refuse the text before any network step (Q7a). Assert in the scenario that no git ran |
| A hook script reads `CLAUDE_CODE_OAUTH_TOKEN` or the headers in `OTEL_EXPORTER_OTLP_HEADERS` | Information Disclosure | Remove both in the one environment builder and in the `!` lane. Pi's Bash tool stays a stated limit |
| A path rule misses `server.key` or `SRC/a.ts` | Elevation of Privilege | The case table of Q7b, and the matching ignores letter case |
| A glob that takes exponential time | Denial of Service | Keep the matcher with a set of positions, also for classes and for the match below a folder |
| A plugin author names a costly model | Repudiation, cost | Accepted by D-CPL4-01. The user sees the model in the usage row, and `agentOverrides` can replace it |
| A frontmatter value breaks out of the generated YAML | Tampering | Write only an id built from the fixed words or from the full-id pattern of `fullModelId`, `/[\s:]/` refused |
| A forged environment variable with the parent's model | Tampering | The router takes only a model of the registry with a key |
| A model name in a notice holds control characters | Spoofing | `shownValue` of D-RG7-03: quoted, cut, control characters shown |

Each plan's `SUMMARY.md` needs a `## Threat Flags` section.

## Project Constraints (from CLAUDE.md)

`CLAUDE.md` points to `AGENTS.md`. The directives that bind this phase:

- Trace the callers of a function before you change it.
- Claude Code's behavior is the default. A divergence needs a recorded decision with an ID, or a capability gap of Pi. The divergences proposed here are the session's model for an unknown id, `Write(<path>)` in `disallowed-tools`, and no notice on a step down.
- A change that a user can see ships with a cucumber scenario that fails without it.
- No commit on `main`, no rebase, no `--no-verify`. Follow `.agents/skills/committing/SKILL.md`.
- All output goes through `notify()` and its relatives. No `console.*`, no `process.stdout`.
- Import Pi only through `platform/pi-api.ts`. The types of virtual models must be exported there.
- Every disk change is atomic, and no fix needs a restart of Pi (NFR-1, NFR-2).
- A load changes no installation state (APL-D1). No `schemaVersion` change (GEN-01).
- 100% direct coverage of each source-test pair, cognitive complexity 15 by both ESLint and fallow, and no dead export.
- Comments and test titles cite durable IDs, and no phase or plan numbers.
- When a decision amends a constraint in `PROJECT.md`, add its ID there. AG-7 and D-PG7-11 change.
- `README.md` and `README.es.md` change together (skill `readme`). The CHANGELOG follows the skill `changelog`.
- `npm run check:merge` after a merge, `npm run check` at the end of the phase. While developing, run focused scenarios only.
- After a change of the ledger: `npm run parity:render`, then `npm run check:parity`.

## Sources

### Primary (HIGH confidence)

- Claude Code 2.1.358, run in isolation: `set_model` (476 ids), subagent starts (about 80), skills and forks (18), hooks with models (16), `plugin validate`, `add`, and `install` (25 sources), path rules (57 × 21), environment (about 1,520 names)
- Pi 1.11.0, pi-subagents 0.91.0, and pi-dynamic-workflows 3.15.0, run in isolation with virtual models and a `tool_call` handler
- `node_modules/@earendil-works/pi-coding-agent/docs/virtual-models.md` and `dist/core/extensions/types.d.ts`
- `node_modules/@earendil-works/pi-ai/dist/providers/data/*.json`
- The files of this repository that are named with lines above

### Secondary (MEDIUM confidence)

- https://code.claude.com/docs/en/model-config.md
- https://code.claude.com/docs/en/sub-agents.md
- https://code.claude.com/docs/en/env-vars.md
- https://code.claude.com/docs/en/hooks.md
- https://code.claude.com/docs/en/permissions.md
- The CHANGELOG of Claude Code

### Tertiary (LOW confidence)

- none used

## Metadata

**Confidence breakdown:**

- What Claude Code does: HIGH. Runs of the pinned binary, and the docs agree. One difference: the permissions page says that no `Write(<path>)` rule matches, and a hook's `if` does match it
- The route: HIGH for the starts in the table of Q5 marked "works", MEDIUM for full ids, `options.chain`, and RPC
- Path rules and source text: HIGH
- Removed variables: MEDIUM. The list is a lower bound

**Not looked at:** the default model of a prompt or agent hook. In the probe it was the session's model, while the docs name the background model, and the stub may be the reason. D-RG12-02 stays as it is.

**Research date:** 2026-12-26
**Valid until:** 2027-01-09. Claude Code changes its aliases with new releases, and the release check of Phase 3 reports new names
