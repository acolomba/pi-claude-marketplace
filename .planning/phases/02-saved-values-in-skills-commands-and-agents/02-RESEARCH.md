# Phase 2: Saved Values in Skills, Commands, and Agents - Research

**Researched:** 2026-12-26
**Domain:** This extension's start paths for skills and commands, the generated agent files, Pi 1.11.0 session events and read tool, pi-subagents 0.91.0
**Confidence:** HIGH for the start paths and the mechanism (measured with a prototype), HIGH for the agent timing (measured), MEDIUM for the agent rewrite (designed, not built) and for the plan cut

Paths without a prefix are under `extensions/pi-claude-marketplace/`. "Measured" means a run of real Pi 1.11.0 with real pi-subagents 0.91.0 through the project's cucumber harness, or through a scratch driver where the text says so. "Prototype" means a scratch copy of the repository at commit a4e1665 with the mechanism of question 2 built in. No repository file was changed.

**No decision fails as a whole.** One start path cannot keep D-PO2-02 without a trick (N1), and one path gets worse if D-PO2-01 is built as its list reads (N2). These points need the planner's attention first:

| # | Point | Evidence | Smallest answer |
|---|---|---|---|
| N1 | **A background fork deletes `{previous}` from the task.** pi-subagents' background runner replaces every `{previous}` with the output of an earlier step, which is empty for a fork. So a value that holds `{previous}` does not arrive letter for letter. The body and typed arguments have the same fault today | Measured with a real background child: `P[{previous}]` arrived as `P[]`. `{task}`, `{chain_dir}`, `{outputs.x}` stayed. Cause: pi-subagents `src/runs/background/subagent-runner.js:505-506` | In the background lane only, `orchestrators/fork/run-fork.ts` sends `{prev{previous}ious}` for each `{previous}`. Measured: it arrives as `{previous}`. A real-fork scenario pins it, so a change in pi-subagents shows |
| N2 | **A child that runs in Pi's own process reads a staged `SKILL.md` with no fill at all.** D-PO2-01 lists "a skill that the model reads", but the read fill is registered only in `index.ts`. Today such a child sees the default, because staging wrote it. After D-PO2-01 it would see `${user_config.KEY}` | Measured: the child got `SESSION=${CLAUDE_SESSION_ID}` raw, and in the prototype the raw reference | Attach the read fill to these children through the slot that already carries the hooks (`shared/child-hooks-slot.ts`). Prototype: it works, with the command list of the **main** session, because the child's own `getCommands()` is empty. Build it before the stage stops filling |
| N3 | **A failing command of the author repeats the value.** The message holds the pattern, and the shell's stderr quotes parts of the command | Measured: `bash: line 1: nosuchcmd-…: command not found`, where that word came from the value | Show the pattern with the reference in it. When the command held an option value, leave out its output and say so. This differs from Claude Code, which shows the output (new questionable decision) |
| N4 | The file mention debug line repeats a path that a value gave | `orchestrators/mention-attachments.ts:129` | Leave the path out of the line |
| N5 | **Two later steps still change a value in an agent's body today**: `rewriteMarkdownReferences` runs after the fill in `convert.ts`, so a value `demo:helper` became `/skill:demo-helper`. In a command the same rewrite ran on the filled text | Measured on today's code | Fill the options last, over the finished body with its preloaded skills |
| N6 | The step of D-PO2-05 cannot simply join `agentGrantsStep`: that step returns before it reads anything while no MCP implementation is active | `orchestrators/mcp/agent-grants-step.ts`: `if (isSubagentChild(env) \|\| active === "none")` | The option part runs also with `none`; only the grant swap keeps that return |
| N7 | **D-PO2-06 opens tool limits.** `disallowed-tools: Edit(${user_config.folder}/**)` limits the folder today. It becomes the literal text and limits nothing, as in Claude Code | `features/slash-command/run-tool-limits.feature:170` pins today's rule | Build as decided. Say it in the documents and the CHANGELOG, because the change removes a protection without a message |
| N8 | Two fields get an odd effect from a literal reference: `user-invocable: ${user_config.x}` does not spell true, so a typed start is refused; `model: ${user_config.x}` gives the one warning for an unknown model | Read: `domain/user-invocable.ts`, `edge/run-model.ts` | Accept. Both are what Claude Code's rule gives |
| N9 | "The values in effect since the last load" needs a holder that `configure` does not refresh, and an install, update, or enable does | Read; question 4 | One holder for each extension load, filled in the factory and refreshed per plugin when its record changed |

## User Constraints (from CONTEXT.md)

<user_constraints>

### Locked Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/plugin-options-questionable-decisions.md`.

#### Upstream evidence

- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`: Claude Code 2.1.358, run in a sandbox. "Probe D3" below names its section. No scenario pins an item of its "Not verified" list.
- Since 2.1.334, Claude Code fills content with a declared default. So a default in content is parity now, and the premise of D-PG10-19 is out of date for content.

#### Decision index

- **D-PO2-01:** A skill and a command take the value when they start, not when they are installed.
- **D-PO2-02:** A value reaches the model letter for letter.
- **D-PO2-03:** A value inside the author's own shell command.
- **D-PO2-04:** A value that names a file with `@`.
- **D-PO2-05:** Agents: the generated file follows the values.
- **D-PO2-06:** Frontmatter takes no option value.
- **D-PO2-07:** An option with a refused value.
- **D-PO2-08:** Plugins that an earlier release installed.

#### When a skill or a command takes the value (D-PO2-01; OPTUSE-02, OPTUSE-05)

- The staged file of a skill or a command keeps `${user_config.KEY}` in its body. Each start fills it: a typed skill, a typed command, a skill that the model reads, `run_plugin_command`, and a fork.
- A start uses the values that are in effect since the last load, not the file of that moment. So a change arrives at `/reload` for every component alike, as in Claude Code (probe D4). An install, an update, or an enable in the session uses the values at that moment, as Phase 1 does for hooks.
- No load rewrites a staged skill or command. APL-D1 holds for them.
- A sensitive option gives Claude Code's placeholder text, `[sensitive option 'KEY' not available in skill content]`. An option without a value and without a default keeps the reference, as in Claude Code (probe D3).
- A reader that takes the staged file as it is, such as `cat`, sees the reference, as it sees `${CLAUDE_SKILL_DIR}` today. The documents say so.

#### Letter for letter (D-PO2-02; OPTUSE-03)

- `$ARGUMENTS`, `$1`, a variable reference, and `` !`cmd` `` inside a value reach the model unchanged. None expands, and no command runs. The rule holds on every way that starts a skill, a command, or an agent.
- Claude Code adds a backslash before the `!` (probe D3). The approved success criterion asks for the exact letters, so this is a licensed divergence.
- The value is therefore put in after the last step that reads the text for something to expand. A step that needs to know where a value goes uses a token that no author can have written.
- A reference that a user types in the arguments is filled too, as in Claude Code. The output of a command is never filled.

#### Inside the author's own shell command (D-PO2-03; OPTUSE-03)

- A reference inside a command that the author wrote, as in `` !`tool ${user_config.dir}` ``, takes the value as it is, as in Claude Code (probe D3). So `~` works, and one value can hold several flags.
- A value that holds `$(`, a backtick, or a line end stops the start with a message, as in Claude Code. The message names the option and not the value.
- A value such as `x; echo y` runs both parts, as in Claude Code. The user wrote the value and the user installed the plugin. OPTUSE-03 speaks of a command that a value holds in the text for the model, and that one never runs. The documents warn about this case.

#### File mentions (D-PO2-04; OPTUSE-03)

- A value with `@path` at the start of a line or after a blank attaches the file, as in Claude Code (probe D3) and as D-PG11-02 has it for a default today. The text itself stays as the user saved it.

#### Agents (D-PO2-05; OPTUSE-02, OPTUSE-05)

- pi-subagents reads the generated agent file itself, so the file holds the values. The agents index stores what is needed to write the file again, for each agent whose body, or whose preloaded skill, names an option.
- The step at `session_start` that switches the MCP grants of an agent (D-MB-03) also writes the file again when a value in it has changed. This amends APL-D1 in the same way as D-MB-03 did. — **Reversibility:** costly — released index rows carry the stored text.
- The rules of D-MB-03 hold: the step runs under the scope's state lock, a file that the user edited stays as it is, a pi-subagents background child writes nothing, a project that Pi does not trust is left alone, and a failure never stops the load.
- A value in an agent's prompt is unchanged text (probe D3). A value never changes the frontmatter of the generated file.

#### Frontmatter (D-PO2-06; OPTUSE-02)

- No field of a skill, a command, or an agent takes an option value. Claude Code fills none (probe D3). Today a skill's and a command's fields take the declared default (D-PG10-13, D-RG17-09), and nothing upstream supports that.
- A field with a value would also have to be written again at each load, because Pi reads the frontmatter from the staged file. So parity is also the smaller design.
- The path variables of D-RG17-09 stay as they are. Its refusals stay for them.
- The scenarios that pin a filled field change, and each changed expectation names this decision.

#### A refused value (D-PO2-07; OPTST-05)

- A skill or a command that names an option with a refused value (D-PO1-03) does not start. The user or the model reads the reason, which names the option and not the value. This is the rule of the hooks in D-PO1-04.
- An agent cannot be stopped from here. Its text keeps the reference, and the load's row of D-PO1-08 tells the user.

#### Earlier installs (D-PO2-08; OPTUSE-05)

- Content that release 0.24 staged holds the default as text, and nothing in it says where the reference was. One `reinstall --keep-data` or the next `update` brings it back. The documents and the CHANGELOG say so. No generation change is made for this, because a scope of another generation is refused as a whole until `reset`.

#### Rules for the plans

- Each success criterion has a cucumber scenario that fails without the change. Criterion 2 has one for each way that starts a skill, a command, or an agent.
- The research lists each start path with the order of its steps, measured and not read from a document only, and answers: which step still reads the text after the value is in it; how the line numbers of a model's read behave when the staged text has a reference and the shown text a value; when pi-subagents reads an agent file, and whether `session_start` comes before that in each mode; and which limits of size apply to a value.
- D-PO1-09 holds: no message, debug line, or test title repeats a value.
- Each document that becomes false changes in this phase: `docs/env-vars.md`, the documents of skills, commands, and agents, and `docs/output-catalog.md` when a row changes.
- A decision that amends an older one gets a row in `.planning/PROJECT.md`: APL-D1, D-PG10-13, D-PG10-19, and D-RG17-09.

#### Specific Ideas

- One example runs through the scenarios and the documents: a text option whose value holds `$ARGUMENTS`, `$1`, `${CLAUDE_PLUGIN_ROOT}`, and `` !`touch <marker>` ``. The model reads the letters, and the marker file does not exist.

### Claude's Discretion

The CONTEXT.md states none. The maintainer asked for an autonomous run, so each choice that this research adds is listed under Open Questions.

### Deferred Ideas (OUT OF SCOPE)

None.

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| OPTUSE-02 | Skills, commands, and agents get a saved non-sensitive value for `${user_config.KEY}`. A sensitive option stays the placeholder text of Claude Code. | Questions 1, 2, 4, 5: one fill function and one holder for skills and commands; the agent rewrite at `session_start` |
| OPTUSE-03 | `$ARGUMENTS`, `$1`, a variable reference, or an embedded shell command inside a saved value reaches the model as plain text and never expands or runs. | Question 2: tokens after the arguments, values last. Measured on 10 paths; N1 and N5 are the two that need extra work |
| OPTUSE-05 | After a user changes a value and runs `/reload`, every component uses the new value, with no reinstall and no restart of Pi. | Question 4 (holder), question 5 (`/reload` runs `session_start` before any agent read), Phase 1 for hooks and MCP servers |

</phase_requirements>

## Summary

Today staging writes each option's default into skills, commands, and agents. Every later step then reads that text again: arguments, `${CLAUDE_*}` variables, `!` commands, and `@` mentions. With a hostile default all of them expanded or ran on a typed start (measured).

The phase moves the fill to the start for skills and commands. The staged file keeps the reference. A start substitutes the arguments first, then swaps each reference for a random token, then runs the author's commands with raw values in place of tokens, then looks for `@` files, and puts the values in last, in one pass. The prototype did this on the typed skill, the typed command, `run_plugin_command`, the model's read, a waiting fork, all four background forks, and a read in an in-process child. The example value arrived letter for letter on each path, and its command never ran.

Agents need the value in the file, because pi-subagents reads that file. The file is read at each call, through a cache that checks size and time, and never before `session_start` has ended: measured in print, JSON, RPC, and terminal mode, in both load orders, at start, `/reload`, and a new session. So a rewrite at `session_start` is early enough everywhere.

**Primary recommendation:** Build `domain/option-fill.ts` with one fill function and one token set, give every start a per-load holder of the values, let the child readers follow before the stage stops filling, and flip the stage last.

## Architectural Responsibility Map

The extension has no browser or server tiers, so the tiers are its layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Replace a reference; tokens; the check of a value in a command | `domain/` | - | Pure text rules, used by orchestrators and by the agents bridge |
| Which values a start uses | `orchestrators/` (new holder) | `persistence/saved-options.ts` | It joins the store, the record, and the scope |
| Order of steps in a start | `orchestrators/skill-invocation.ts`, `command-invocation.ts` | `domain/` | They own the order today |
| Refusal to the user or the model | `edge/` | `shared/notification-*` | Edge owns the channels |
| Stage that keeps references | `bridges/skills`, `bridges/commands` | - | Stage owns the staged bytes |
| Agent text with references, and the rewrite | `bridges/agents` | `persistence/agents-index-schema.ts` | Same owner as the grant rewrite |
| When an agent file is written again | `orchestrators/mcp/agent-grants-step.ts` | `transaction/` lock | D-PO2-05 |
| Read fill in in-process children | `index.ts` offer, `shared/child-hooks-slot.ts` | `edge/skill-read.ts` | The only bridge into those children |

## Project Constraints (from CLAUDE.md)

- Claude Code's behavior is the default for each decision that a user can see. A divergence needs a recorded ID or a Pi capability gap.
- All writes are atomic (NFR-1), contained (NFR-10), and safe to retry (NFR-3). No fix may need a Pi restart (NFR-2). A load uses no network (NFR-5).
- One output channel: `notify` helpers only. No `console` or `process.stdout`. `ctx.ui.notify` only in `shared/notification-dispatch.ts`.
- Layer rules: `edge` to `orchestrators` to `bridges`, `domain`, `transaction`, `persistence` to `platform`, `shared`. A bridge does not import another bridge kind. `child-hooks.ts` may import `platform` and `shared` only.
- `npm run check` stays green: strict TypeScript, ESLint, fallow (dead code included, so an export lands with its consumer), Prettier, pairing, 100% direct coverage for each source-test pair. Cognitive complexity at most 15 in both tools.
- A change that a user can see ships with a cucumber scenario that fails without it.
- Trace the callers before changing a function. Comments and test titles name durable IDs only, never a phase or a plan.
- Commit as the `committing` skill says, no `--no-verify`, no rebase, not on `main`. A commit that stages a file under `test/` that does not end in `.test.ts` runs every coverage pair in the hook.
- Each plan `SUMMARY.md` has `## Threat Flags`. A decision that amends a constraint goes into `.planning/PROJECT.md`.
- Prose follows `simple-english`; the CHANGELOG follows its skill.

## Question 1: every way that a skill, a command, or an agent starts (measured)

The value in the runs, as one line, with a real file for the mention:

```text
A[$ARGUMENTS] B[$1] C[${CLAUDE_PLUGIN_ROOT}] D[${CLAUDE_SKILL_DIR}] E[${user_config.other}] F[ !`touch <marker>` ] G[demo:helper] H[\$1] I[{task} {previous}] J[$&$`] K[<U+FFFF><U+FFFE>] @<file>
```

"Today" was run with the value as a declared **default**, which staging writes into the content, and arguments `ONE TWO`.

| Start | Steps on the text, in real order | What today's later steps did to the value | Prototype |
|---|---|---|---|
| Typed skill (`/skill:demo-s`, alias too) | read the file, split the frontmatter, trim, variables, arguments, `!` commands, `@` files, skill block | `$ARGUMENTS`, `$1`, both `${CLAUDE_*}` expanded; `\$1` became `$1`; the command **ran**; the file was attached | letter for letter, marker absent, file attached |
| Typed command (`/demo:c`) | the same, untrimmed, no skill directory, no block; U+200B in front when the finished text starts with `/` | the same; `${CLAUDE_SKILL_DIR}` stayed; staging had also turned `demo:helper` into `/skill:demo-helper` | the same |
| `run_plugin_command` | read, variables, arguments. No `!`, no `@` | arguments and variables expanded | letter for letter |
| Model reads `SKILL.md` | Pi's read; check that the text is Pi's own read of the file; variables and empty arguments on the body lines returned. No `!`, no `@` | `$ARGUMENTS` became empty, variables expanded, `\$1` became `$1` | letter for letter |
| Waiting fork, typed skill or command | the typed steps, then the finished text is the task (`skillForkTask` adds the directory line for a skill) | as typed | letter for letter in the child's first message |
| Waiting fork from a read or from `run_plugin_command` | the read or tool steps, then the task | as the read or the tool | same code path |
| Background fork, all four origins | as the waiting fork, then an RPC `spawn`; **pi-subagents replaces `{previous}`** | as above, and `{previous}` is lost | the launch request holds every letter; a real child lost `{previous}` until the N1 form was used |
| Agent | staging: path variables and options, then the reference rewrite, then the preloads. pi-subagents reads the file and makes it the system prompt | `$ARGUMENTS`, `$1`, variables, `!` stay; `demo:helper` was **rewritten** (N5) | not built; question 5 |
| Agent with preloaded skills | staging: rewrite, then fill, then append to the body | every letter stays | as the agent |
| Skill read in a background child | the child is a Pi of its own that loads `index.ts`, so the row "Model reads" | as that row | same code; the child was not run [ASSUMED for the values: its factory reads the store at its start] |
| Skill read in an in-process child (foreground child, some workflow children, a waiting fork's child) | Pi's read only. **No fill** (N2) | nothing; `${CLAUDE_*}` stayed raw too | with the slot: letter for letter |
| A `skills` list of pi-subagents' own | pi-subagents 0.91 names the skill and its path in the prompt, and the child reads it | as the two rows above | as above |
| An embedded skill in a command | does not exist. A command body can name `/skill:x`; the model then reads the skill | - | - |
| A skill or command line in a child's task | the task text stays literal; Pi expands nothing (`Task: ` stands in front) | - | - |

[VERIFIED: 9 scenarios on today's code, 21 on the prototype, 4 background launches with the stand-in that records the request, 2 runs with a real background child, all this session]

Which step still reads the text after the value is in it, once built: none in this extension. Outside it: pi-subagents' `{previous}` in the background (N1). Pi's own `/` handling of a line that starts with `/` is covered by `finishedTransform` in `edge/input-transform.ts`; measured with the value `/compact x` at the start of a command body.

## Question 2: the mechanism (D-PO2-02, D-PO2-03, D-PO2-04)

**Use one token set for each start.** Order, for the typed lanes:

1. `substituteArguments` as today, on the body with its references. A reference that the user typed is now in the text too.
2. `mark`: replace each `${user_config.KEY}` that has a value or a placeholder by `<nonce:index>`, with 16 random bytes in hex for each start. A reference with no value stays. A refused key throws here.
3. `expandContextInjections` on the marked text. For each command, first check the value of each token in it, then put the raw value in, then run.
4. Find the mentions on the **authored** text (variables filled, no arguments), marked too: strip the injections, **then** fill, then scan. So a value's `@path` and an author's `@${user_config.KEY}` count, and a value's `` !`…` `` never looks like an injection.
5. Append the file blocks, then fill all tokens in one pass. Use a function as the replacement, so `$&` in a value stays.

The model lanes have no command and no mention, so they fill the references directly after `substituteArguments`, in one pass.

| Case | Result (prototype, measured) |
|---|---|
| typed argument `${user_config.KEY}` | `$ARGUMENTS` shows the value letter for letter, and its command does not run. A sensitive one gives the placeholder. In an indexed argument the word is lost before the fill: with `x ${user_config.word} ${user_config.mode} ${user_config.sec} y`, `$1` was `y`. `splitArguments` drops a `${…}` word today too; leave it |
| `` !`printf ${user_config.word}` `` with `x; printf INJECTED` | both parts ran, output `xINJECTED` (D-PO2-03) |
| the same in a ```` ```! ```` block | the same |
| the value holds `$(` or a backtick in a command | refused, no model call, message names the option |
| the output of a command is `${user_config.other}` | stays as text |
| the value holds another reference, `$&`, U+FFFF, U+FFFE, `{task}` | letter for letter |
| the value looks like a token | cannot match: 128 random bits, new for each start, and the last pass does not scan what it wrote |
| sensitive option, saved or not | the placeholder, also in a command |
| unset, no default | the reference stays, also in a command, where Bash fails with `bad substitution` and the start stops (measured; Claude Code was not probed for this case) |

**The alternatives in the code, and why not:**

- Escaping the value before `substituteArguments` (`\$`, `guardBangs`, `separateBangBeforeValue`): it changes letters, must know every pass, and does not cover mentions or an author's command that needs the raw value.
- The second `authored` text of D-PG11-02: it answers "who wrote this mention". Keep it for that. It cannot place a value.
- Filling before the arguments, as today: this is the fault that the phase fixes.
- The markers U+FFFF and U+FFFE of `domain/argument-substitution.ts`: a value can hold them, and they are fixed.

**Size.** `const MAX_CHARACTERS = 4_000_000;` [VERIFIED: domain/argument-substitution.ts:35] is checked before the values go in. A value has at most `const TEXT_LIMIT = 65_536;` [VERIFIED: domain/option-values.ts:45], but a declared default has no such limit, and one key can stand many times. Add up the lengths before building the text and throw the existing `InvocationTooLargeError`. A command line with a long value can also fail in the kernel; the run then reports a failed command (N3).

**Sensitive before refused.** The placeholder needs no value. So a skill that names only a sensitive option starts even when the store cannot be read. `resolveOptions` keeps a refused key in `sensitive` for this [VERIFIED: domain/user-config.ts:114 "A refused key is in none of the other members but `sensitive`"].

**No `userConfig`.** `declaredOptions` gives `undefined`, and every reference stays. An undeclared saved key of a plugin that declares any option does fill, as in Claude Code.

## Question 3: a model's read with another length (measured)

Pi's read tool prints no line numbers. `offset` and `limit` count lines of the **staged** file, and so does the closing notice of a cut read.

| Case | What the model got |
|---|---|
| `offset: 10, limit: 1`, a value of 60,000 characters on that line | the whole filled line, about 60 KB, then Pi's notice |
| a file above Pi's limit | Pi cut the staged text at its limit, the fill ran on the returned lines, so the result was a little longer than the limit |
| `offset: 8, limit: 2`, a default of three lines on line 8 | four lines. The next `offset` is still right, because it counts the staged file |
| the last read starts after the reference | the reference is not in the lines, so nothing is filled and nothing is refused |

A **saved** value is always one line: `savedOptionText` refuses `[\r\n]` [VERIFIED: domain/option-values.ts, "must be a single line"]. Only a default can hold line ends. So the reads need no new rule. The check that the text is Pi's own read of the file (D-CF1-03) compares the staged bytes and keeps working, because the staged file keeps the reference.

A whole read of a skill that forks starts the fork; a cut read does not, as today.

`cat` and `grep` show the reference (D-PO2-01). An edit by the model of the shown text does not match the file; the file is generated and not for editing.

## Question 4: which values a start uses

**Holder.** One object for each extension load, made in the factory of `index.ts` beside `createPluginOptionVariables`: `createContentOptions()` in a new `orchestrators/content-options.ts`.

- It keeps the snapshot of `readSavedOptions(locationsFor("user", …))`, which never throws, and answers `optionsOf({ kind, name, projectScope, cwd })`.
- The owner comes from the scope's `state.json` at the start: the record whose `resources.skills` or `resources.prompts` lists the generated name. `pluginOf` in `orchestrators/skill-hooks.ts` does the same for skill hooks. Share one function, or fallow reports a clone.
- The schema comes from the record's `userConfig` through `recordedOptionsOf(record, saved)`. The staged frontmatter record names neither the plugin nor the marketplace, so it cannot be the source. Do not add them to the staged file: content of an earlier release would lack them.
- A start whose text names no option needs no owner. Test the text first, so most starts read no `state.json`.
- An owner that cannot be found, or a record whose `userConfig` does not parse: refuse a start whose text names an option. Whether an option is sensitive is not known then. This replaces the sentence of D-PG10-25 that content is unaffected.

**Who refreshes it.**

| Event | What happens | Evidence |
|---|---|---|
| Pi start, `/reload`, a new or resumed session | Pi runs the factory again, so there is a new holder | measured for start, `/reload`, and `new_session` |
| `configure`, a hand edit | nothing until the next load | by design |
| install, update, enable, reinstall, `apply`, import in the session | the plugin's entry is read from the store again | every restage writes a new `updatedAt` on the record (`install-outcome.ts:1898`, `update-swap.ts:823, 1210`) |
| `resources_discover` with `autoapply` | the same, after `loadReconcile` | read |
| background autoupdate pass | the same, at the end of the pass; if it is missed, the plugin keeps the value of the load, which is harmless | read |

Do the refresh where `applyAgain` runs today, at the end of `runForeground` in `index.ts:714-719`: compare each record's `updatedAt` with the last one seen, and take the store's entry for the changed ones. Do not compare at the start of a skill: a `configure` between the install and the start would then show too early.

**Scope and trust.** Values come from the user scope only (D-PO1-01). A project's skill uses the project record's schema with the user's values. The existing gates stay in front: an untrusted project's typed skill or command is refused, and a read of its skill gets no fill. While the two scope roots are one folder, `findBridgedSkill` takes the user scope, so the owner lookup must take the same root.

**Children.** A background child has its own factory and reads the store at its start, which can be later than the main session's load. In-process children must use the main session's holder, through the closure of the offer (N2).

## Question 5: agents (D-PO2-05)

**When the file is read (measured with a stand-in that rewrites an agent file 300 ms into its `session_start`).**

| Mode | Load orders | Order seen |
|---|---|---|
| print, JSON, RPC, terminal | extension first; pi-subagents first | factory, `session_start` (Pi waits for the 300 ms), `resources_discover`, `before_agent_start`, then the read at each `subagent` call |
| `/reload` | both | the same; the child got the text written in that `session_start` |
| a new session in RPC | both | factory, `session_start`, `resources_discover`; the same |

The child's system prompt held the new body in every run, 8 of 8 at start and after each reload. pi-subagents caches the parsed agents in its process under a key of size and modification time that it checks at each call, and it clears the cache at `session_start`. A rename gives a new time, so a value of the same length is seen too. For `async: true` the **parent** reads the file at the launch, so a background child does not read it.

pi-dynamic-workflows reads the same folders with `readFileSync` once for each workflow run, with no cache [VERIFIED: `src/agent-registry.ts` `loadAgentRegistry`, `src/workflow.ts:693`]. Pi itself does not read agent files [ASSUMED: no such read in the logs or in the sources that were searched].

**What the row must store.** One optional field in `AGENTS_INDEX_ENTRY_SCHEMA`; `schemaVersion: Type.Literal(1)` stays [VERIFIED: persistence/agents-index-schema.ts:76]:

```ts
// names are proposals
optionBody: Type.Optional(
  Type.Object({
    /** The file's text after its frontmatter block, preloads included, with each option reference. */
    template: Type.String(),
    /** sha256 of that text as it was last written, with the values in it. */
    writtenHash: Type.String(),
  }),
),
```

- Present only when the plugin declares options and the finished body holds a reference. Other rows do not grow.
- `template` is what `emitGeneratedAgentFile` gives after the frontmatter, so newline rules and preloads are already applied. The fill is then truly last (N5), and the grant forms need no change: the block and the body are independent (MGRT-01).
- A row of release 0.24 lacks the field. It is left alone until a reinstall or an update (D-PO2-08).

**The step.** `rewriteAgentGrantForms` becomes one pass with two independent questions for each row:

| File on disk | Grant block | Body |
|---|---|---|
| starts with the recorded block, body hash is `writtenHash` | swap when the implementation differs | write when `fill(template)` differs |
| body hash is another one | swap as today (D-MB-03 keeps the user's body bytes) | leave: the user edited it (AG-5) |
| body equals `fill(template)`, hash is old | as today | only the row is fixed: an earlier run stopped before the index save |
| starts with neither block, is missing, or fails containment | leave | leave |

- `needsAgentGrantRewrite` keeps its rule that a scope with nothing to do takes no lock. It must count an edited body as nothing to do, or each load takes the lock.
- With no active MCP implementation, only the body question runs (N6).
- A refused value, an unreadable store, or a record that does not parse: the reference stays in the text. So an agent that held an earlier value goes back to the reference. Phase 1's load row of D-PO1-08 already tells the user.
- The step reads `state.json` for the schema, which the grant step does not do today. If the record cannot be read, leave the bodies and still swap the grants.
- The values: the step reads the store itself at `session_start`. That is the same load as the factory, and it keeps `index.ts` out of this plan.
- The gates stay: no background child (D-MB-12), project only when trusted and the roots are distinct, no scope of another generation, the scope lock, staging and rename, index last, debug lines on failure and no reject.
- Install, update, and enable write the file with `resolveOptions(declared, saved.of(id))` in place of `resolveOptions(declared)` at `install-outcome.ts:1559` and `update-swap.ts:424`.

## Question 6: frontmatter (D-PO2-06)

**Who takes a filled value today.** `fillSkillSource` fills the whole source of a skill and of a command. These readers then use the staged frontmatter:

| Field | Reader | After the change |
|---|---|---|
| `description`, `argument-hint` | Pi's skill list in the system prompt, Pi's `/` menu, `edge/skill-aliases.ts`, `listModelCommands` | the reference as text |
| `disallowed-tools` | `runSettingsOf`, the tool limit judge | a literal rule that matches nothing (N7) |
| `effort` | `parseSkillEffort` | not a level, so no effort |
| `model` | `resolveClaudeModel` | unknown model, one warning |
| `context`, `agent`, `background` | `forkFrontmatterOf` | not `fork`; or an unknown agent |
| `arguments`, `shell` | `parseArgumentNames`, `selectPromptShell` | literal text |
| `user-invocable`, `disable-model-invocation` | refusal, `modelMayStart` | not true (N8) |
| `hooks` | the skill hook record | already keeps the reference (D-PO1-04); no change |

Agents: `convert.ts` fills only the body, so nothing changes. A command without a `description` takes its text from the first body line; that line then shows the reference in the menu.

**What pins a filled field today:**

| Test | Line | Change |
|---|---|---|
| `features/slash-command/run-tool-limits.feature` "install refused because an option value would replace a limit" | 127, `argument-hint` at 153 | the install succeeds and the limit holds; name D-PO2-06 |
| `features/slash-command/run-tool-limits.feature`, limits from an option folder | 170, field at 195 | the limit keeps the reference as text. Add the same skill with a path variable, so that D-RG17-09 keeps a scenario |
| `features/skill/options.feature`, reinstall and update refuse | 124, 171 | no longer refused by an option. D-RG17-15 needs another cause for its scenario: a path value that breaks the block |
| `features/skill/options.feature` | 77 | "a reinstall writes a changed default" is still true through the record; the staged file no longer holds it |
| `features/skill/options.feature`, `features/slash-command/options.feature` | 7, 7 | results stay for the body; an expected staged text or description changes |
| unit: `test/bridges/skills/stage.test.ts`, `test/bridges/commands/{stage,staged-command}.test.ts`, `test/shared/vars.test.ts`, `test/domain/skill-source-frontmatter.test.ts`, `test/orchestrators/plugin/{install-outcome,update-swap,update-flow}.test.ts`, `test/shared/errors-bridges.test.ts` | - | drop the option cases, keep the path cases |

**What stays of D-RG17-09:** the YAML repair, the one-pass fill for `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_SKILL_DIR}`, and `${CLAUDE_PROJECT_DIR}`, `assertLimitsAndAgent`, the JSON form of a changed list, and the refusals. A path can hold `:`, `#`, or a quote. The message `writing plugin options, paths and names into its frontmatter` loses "plugin options"; it is in `shared/errors-bridges.ts`, two features, five test files, and `docs/output-catalog.md:1141`.

## Question 7: where a start can be refused (D-PO2-07)

| Path | Channel today for a like refusal | Use for an option |
|---|---|---|
| Typed skill, alias | outcome `abort` in `edge/skill-aliases.ts`, then `notifyUsageError`, `handled`; no model call | same. Prototype: `usage-error` entry, 0 model calls |
| Typed command | outcome `refuse` in `edge/command-invocation.ts`, the same notice | same, measured |
| `run_plugin_command` | a tool result with `isError: true` | same, measured |
| Model reads `SKILL.md` | none. A failed fill keeps the raw text and writes a debug line | **new**: `fillSkillRead` gets an outcome `refused`; `edge/skill-read.ts` returns `{ content, isError: true }`, a form it already uses for a failed fork. The skill's settings and hooks must not start. Only when the returned lines name the option |
| Typed fork | the typed channels, before the launch | same |
| Fork from a read or the tool | the read or tool channel | same |
| In-process child's read | none | the same `isError` result in the child |
| Agent, preloaded skill | none | the reference stays, and the load row tells it |

**Text.** Phase 1 has the sentence: `Plugin option "${key}" has no usable value. ${reason}` [VERIFIED: shared/errors-bridges.ts, `RefusedPluginOptionError`], and its reasons never hold the value. Reuse that class. For a value that a command cannot take, a new sentence, for example: `Plugin option "dir" cannot be used in a shell command of this skill, because its value holds "$(", a backtick, or a line break.` Claude Code's own sentence names the pattern with the value in it, so it cannot be used (D-PO1-09).

`skill-invocation.ts` turns only two error classes into an abort today. Any other error leaves the handler and Pi goes on with the raw line. Add the new classes to that test in both files.

## Question 8: other readers of the staged text or of the filled default

| Reader | Effect |
|---|---|
| Pi's `/` menu, Pi's skill list, the alias menu, `run_plugin_command`'s list | show the reference in a description (question 6) |
| `info` | reads the plugin's **source** files (`plugin/info.ts`, `fileForks`), not the staged ones. No change. A value of `context` from an option counted no fork there already |
| `list`, `search`, completion, the status cache | read the resolver's facts, no content. No change |
| `import`, `apply` | install through the ledger. No change of their own |
| `reset` | sweeps by the records and the index, then installs again. New rows get the new field. No generation change |
| `skill-hooks.ts`, `skill-hooks-entry.ts` | digest of the hooks record, which has no option value. No change |
| `typed-refusal`, `typed-expansion` | read the frontmatter (N8) |
| `bridges/agents/skill-preload.ts` | reads the skill's source; its text must join the agent's template before the fill |
| the resolver's facts on an unset required option | Phase 3 |
| `shared/vars.ts` `substituteClaudeContent` | loses its last user. Remove its `options` argument, or the function in favor of `substituteClaudeVars`; fallow reports the rest |

## Question 9: documents that become false

| File | Where | What |
|---|---|---|
| `docs/env-vars.md` | line 11 (delivery "S"), 34 (matrix), 91, 106 (skills, commands, "frontmatter included"), 119 (agents), 294 ("no way yet to save a value"), 297 ("filled when the content is staged") | start-time fill; agents at load; no field. Phase 1 plan 11 edits 294 and the hooks lines first |
| `docs/skills-commands-compatibility.md` | 46 (whole item, with the D-PG10-25 sentence), 80 (mentions), 173, 174 (options in fields and limits), 467 (table row) | as above, the value in a `!` command with the warning about `x; echo y`, `cat` shows the reference, reads in children |
| `docs/agents-compatibility.md` | has no option text | add: the file is written again at a load; an edited file stays |
| `docs/output-catalog.md` | 1141 | "writing plugin options, paths and names"; a new row for the refused start |
| `docs/research/claude-plugin-options.md` | written by Phase 1 plan 11 | add the content facts of probe D3 and D4 |
| `CHANGELOG.md` | Unreleased, line 24: "A plugin does not install when one of its option values would change the fields or the tool limits of a skill or command." | false after D-PO2-06: remove or reword to paths. New bullet with the `reinstall --keep-data` hint |
| `.planning/PROJECT.md` | APL-D1 (2546), D-PG10-19 (3043), D-PG10-25 (3046, "skills, commands, and agents are unaffected"), D-RG17-09 (3202), D-RG17-15 (3208), D-PG11-02 (3048) | new rows. D-PG10-25 and D-PG11-02 are not in the CONTEXT's list and need a word too. D-PG10-13 has **no row** in PROJECT.md; it stands in the parity-gaps `10-CONTEXT.md:226`, so its amendment goes into the row of D-PO2-01 |
| `.planning/codebase/ARCHITECTURE.md` | "A load changes no installation state", the skill-source paragraph, the grants step, `skill-invocation` | amend |
| code comments | `domain/argument-substitution.ts:18`, `bridges/commands/staged-command.ts:19, 300`, `bridges/skills/stage.ts`, `bridges/agents/convert.ts` before the fill, `orchestrators/mention-attachments.ts` | same commit as the code |

The README has no sentence on option values. `docs/prd/*` and `docs/research/parity-gaps/*` are records of their time; leave them.

## Question 10: plan cut

Phase 1's plans 04 to 11 must be merged first. They change `index.ts`, `install-outcome.ts`, `update-swap.ts`, `plugin-options.ts`, and `docs/env-vars.md`, so each line number above moves. No plan needs a file under `test/` that does not end in `.test.ts`.

| Plan | Wave | Content | Scenario that fails first | Files (source / test / feature / doc) |
|---|---|---|---|---|
| 02-01 Typed starts fill options | 1 | `domain/option-fill.ts`, `orchestrators/content-options.ts` (holder, owner lookup shared with `skill-hooks.ts`), `skill-invocation.ts`, `command-invocation.ts`, `mention-attachments.ts`, `domain/file-mentions.ts`, `domain/context-injection.ts`, the two typed edges, `index.ts`; refusals; N3, N4 | "A reference in typed arguments shows the saved value"; "A skill whose arguments name a refused option does not start". Staging still fills bodies, so typed references are the part that shows here | 12 / 11 / 2 + a step file / 0 |
| 02-02 Model starts and forks | 2 | `skill-invocation.ts` (read, fork), `command-invocation.ts` (tool), `edge/skill-read.ts`, `edge/command-tool.ts`, `orchestrators/fork/run-fork.ts` (N1), `index.ts` | "`run_plugin_command` with a reference in its arguments shows the value"; "a background fork keeps `{previous}`" (real child) | 6 / 6 / 4 / 0 |
| 02-03 Agents follow the values | 2 | `agents-index-schema.ts`, `agents-index-io.ts`, `bridges/agents/{convert,grant-forms,stage,skill-preload,types,grant-rewrite}.ts`, `agent-grants-step.ts`, `install-outcome.ts`, `update-swap.ts` | "An agent shows the saved value after a hand edit and `/reload`"; "an agent file that the user edited stays"; "a value that names a skill stays as written" | 11 / 11 / 2 / 0 |
| 02-04 Reads in in-process children | 3 | `edge/skill-read.ts` (a fill-only registration), `index.ts` (the offer's `attach`) | "A foreground child that reads a plugin skill gets its variables filled" | 2 / 2 / 1 / 0 |
| 02-05 The stage keeps references | 4 | `bridges/skills/{stage,types}.ts`, `bridges/commands/{stage,staged-command,types}.ts`, `domain/skill-source-frontmatter.ts`, `shared/{vars,errors-bridges}.ts`, `install-outcome.ts`, `update-swap.ts`, comments; the pinned scenarios of question 6 | the example value on every start: typed skill, typed command, tool, read, waiting and background fork, child read; marker absent. "A field keeps the reference" | 11 / 9 / 8 / 1 |
| 02-06 One reload, and the documents | 5 | one plugin with a hook, a server, a skill, a command, and an agent: `configure`, `/reload`, all new; the same with a hand edit; question 9; four or more PROJECT rows; CHANGELOG | criterion 3. It passes once 02-05 is in; see it fail by running it against the commit before 02-03 | 0 / 0 / 1 / 9 |

- Waves share no file: 02-02 and 02-03 are the only two in one wave. 02-02 has `index.ts`, 02-03 has `install-outcome.ts` and `update-swap.ts`.
- Each commit is green: until 02-05 the staged text holds no reference with a value, so the new fill meets only typed references and unset options. 02-05 is the one switch, after every reader can fill.
- 02-05 is one task for the two bridges and the ledger call sites. A half switch would leave commands filled twice or not at all.
- The prompt step refuses a literal `${user_config.x}`, because `expandTokens` reads `{…}` as a run token [VERIFIED: features/lib/run-tokens.ts:199-201]. 02-01 adds a step that sends its doc string as written.
- 02-03 needs `domain/option-fill.ts` from 02-01.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node `crypto.randomBytes`, `createHash` | Node 24 | token nonce, body hash | in use already (`shared/atomic-json.ts`, `domain/user-config.ts`) |
| `typebox` | the repository's version | optional row field | the index schema uses it |
| `@earendil-works/pi-coding-agent` | 1.11.0 | `tool_result`, `session_start` | floor of the project |
| pi-subagents | 0.91.0 (test peer) | agents, forks | floor of the project |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| the template in the agents index | the template in a file beside the agent | a second file to contain, stage, and remove; the index already stores the grant forms |
| the holder with the schema from the record | the resolved options in the staged frontmatter | a load would have to rewrite staged files; against D-PO2-01 |

**Installation:** none. The phase adds no package, so there is no package audit to run.

## Architecture Patterns

### System Architecture Diagram

```text
claude-plugins.json (user) --+                         state.json (scope of the item)
                             | factory; per plugin after a restage   |
                             v                                       v
                   content options holder <--- owner + schema of the item
                             |
   typed line --> arguments -+-> tokens -> author's commands -> @ files -> values -> message or fork task
   run_plugin_command, read -> arguments, variables ----------------------> values -> tool result or fork task
   read in an in-process child --(child slot, main session's holder)------> values -> tool result
                             |
                             +-- refused key -> usage notice (typed) | isError result (model)

   session_start -> agents index row {template, writtenHash} + store + record
                 -> file unedited and text differs? -> staging, rename, index last
                 -> pi-subagents reads the file at each call
```

### Patterns to follow

- `orchestrators/plugin-options.ts`: one object per load, `applyUserScope` in the factory, `applyAgain` after a command.
- `bridges/agents/grant-rewrite.ts`: unlocked check, lock, containment, staging, rename, index last, debug line for each row that is left.
- Ports as defaulted last parameters (`SkillInvocationDependencies`): give `optionsOf` and `randomToken` there, so unit tests pass a fixed token.
- Outcomes as unions (`abort`, `refuse`), never a thrown error across the edge.

### Anti-Patterns to Avoid

- Filling at the top of a start because it is one line. Every later step then reads the value.
- `text.replace(token, value)` with a string value: `$&` and `` $` `` in the value expand.
- Reading the store at the start of a skill: a change would show before `/reload` in skills and not in hooks.
- Passing the filled text to `hookDebugLog` or into an error.
- Registering the whole `registerSkillReadFill` in a child: it would also start run settings, hooks, and forks there. Only the fill goes into the child.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Value, default, refusal, sensitive | a second resolver | `recordedOptionsOf`, `resolveOptions` | D-PO1-03: one resolver |
| Reading the store | another JSON read | `readSavedOptions` | it never throws and gives the refusal |
| Finding references | a new regular expression | `replaceUserConfigReferences` in `domain/user-config.ts` | one pattern, one pass |
| Refusal text | new wording | `RefusedPluginOptionError` | same sentence as a hook |
| Reaching a child in Pi's process | an own extension path | `shared/child-hooks-slot.ts` | its rules for a second session and for failures are tested |
| Rewriting an agent file | a new writer | `replaceAgentFile` in `grant-rewrite.ts` | containment, lock, atomic rename |

## Runtime State Inventory

The phase changes where a value stands, so installed state matters.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | staged skills and commands of 0.24 hold the default as text; index rows of 0.24 lack `optionBody` | none in code; `reinstall --keep-data` or an update (D-PO2-08) |
| Live service config | none: no outside service holds content | none |
| OS-registered state | none | none |
| Secrets and env vars | none new. `PI_CLAUDE_MARKETPLACE_OPTION_*` belongs to Phase 1 | none |
| Build artifacts | `child-hooks.ts` and `fork-child.ts` are entries of the package build; the slot's shape must stay readable for a child of the same release | the build check of `npm run build:package`; no new entry |

## Common Pitfalls

### Pitfall 1: the child has no commands
**What goes wrong:** the read fill in an in-process child finds no skill and does nothing, in silence.
**Why:** the child's `pi.getCommands()` returned an empty list (measured), and `readSkill` looks the skill up there.
**How to avoid:** take the list from the main session's `pi`, which the offer's closure has. It answered with 26 commands in the same run.
**Warning sign:** the scenario passes for `${CLAUDE_PLUGIN_ROOT}`, which staging fills, and fails for `${CLAUDE_SESSION_ID}`.

### Pitfall 2: the order of `tool_result` handlers in the child
**What goes wrong:** a `PostToolUse` hook gets the filled text or replaces it afterwards.
**How to avoid:** attach the hooks first and the fill after them, as `index.ts` does. The own-text check then keeps a text that a hook replaced (D-CF1-03).

### Pitfall 3: a refused read that still starts the skill
**What goes wrong:** the model gets the error, but the skill's `disallowed-tools` and hooks are active.
**How to avoid:** return before `started(request, ctx)`.

### Pitfall 4: an error class that the start does not know
**What goes wrong:** the handler throws, and Pi sends the raw line or its own expansion.
**How to avoid:** both `instanceof` lists get the new classes; a unit test for each.

### Pitfall 5: the unlocked check and the locked pass disagree
**What goes wrong:** a file that the user edited makes each load take the scope lock and write nothing.
**How to avoid:** one function decides a row's work, and both passes call it.

### Pitfall 6: a value in a snapshot of the session
**What goes wrong:** a test or an artifact shows a value as a title or a debug line.
**How to avoid:** D-PO1-09. A value belongs in the model's text, the agent file, and nowhere else. In scenarios use words such as `slow`.

### Pitfall 7: a fallow clone or an unused export
**What goes wrong:** the owner lookup copies `pluginOf`, or `option-fill.ts` lands before a caller.
**How to avoid:** share the lookup; land the module with the typed starts.

## Code Examples

The core of the prototype, as it ran (scratch code: names, error texts, and lint are not final):

```ts
// domain/option-fill.ts
export function createOptionMarks(options: ResolvedOptions | undefined, nonce: string): OptionMarks {
  const marks: { key: string; reference: string; text: string }[] = [];
  const MARK = new RegExp(`<${nonce}:(\\d+)>`, "g");
  const swap = (text: string, to: (mark: (typeof marks)[number]) => string): string =>
    text.replaceAll(MARK, (_matched, index: string) => to(marks[Number(index)]!));
  return {
    // after the arguments: each reference with a value becomes a token
    mark: (text) => /* replaceUserConfigReferences; sensitive -> placeholder, refused -> throw, unset -> as written */,
    // the author's command: raw value, or a refusal for "$(", a backtick, a line end
    command: (text) => swap(text, (mark) => shellText(mark)),
    // for a message: the reference in place of the token
    named: (text) => swap(text, (mark) => mark.reference),
    // last of all, one pass
    fill: (text) => swap(text, (mark) => mark.text),
  };
}
```

```ts
// orchestrators/skill-invocation.ts, typed start
const marks = createOptionMarks(await optionsOf(skill), randomToken());
const expanded = await expandContextInjections(marks.mark(substituted), (line) => run(marks.command(line)));
const attached = marks.fill(
  await appendMentionedFiles({ authored: marks.mark(authored), fill: marks.fill, rendered: expanded, cwd }, mentions),
);
```

```ts
// domain/file-mentions.ts: fill between the two steps, never before the first
const text = fill(withoutContextInjections(body));
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Claude Code filled content with saved values only | content gets a declared default too | 2.1.334 [CITED: 02-CONTEXT.md, 01-UPSTREAM-PROBE.md] | the divergence of D-PG10-19 is gone for content |
| D-PG10-13: options written at staging | filled at the start; agents at the load | this phase | question 9 |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A real background child fills its reads from its own factory's snapshot | Question 1 | a child shows the raw reference; the scenario of 02-05 with a real child would show it |
| A2 | Pi itself never reads agent files | Question 5 | none for the timing: `session_start` ends before any prompt |
| A3 | The agent rewrite works as designed; it was not built. The timing it rests on was measured with a stand-in | Question 5 | rework inside 02-03 |
| A4 | Claude Code shows a failed command's output with a value in it | N3 | only the wording of the record; the probe did not run this case |
| A5 | File counts of the plans | Question 10 | a plan needs a split; 02-01 and 02-05 are the largest |

## Open Questions (RESOLVED)

1. **Fill all variables in an in-process child, or only options?** All. It is one function, Claude Code's subagents get the rendered skill, and a skill with a filled option and a raw `${CLAUDE_SESSION_ID}` helps nobody. It is a visible change beyond the phase's words, so it gets a decision row and a CHANGELOG line.
2. **`{previous}` in a background fork: escape or document?** Escape (N1). The success criterion says each way, the change is one line, and it also repairs typed arguments and bodies. Add a request to pi-subagents under `.planning/upstream/` as the lasting answer.
3. **What does a failed command show when it held a value?** The pattern with the reference, and a sentence in place of the output (N3).
4. **What if the owner of a skill cannot be found at the start?** Refuse when the text names an option, else go on (question 4).
5. **Does the read fill in the child follow the hooks' lane?** No. The lane can stay closed, for example for an agent hook's child. The fill is not a hook and does not depend on it. Without an offer, the child keeps the raw text, as today.
6. **Is a hash of the written body a disclosure?** No. The file beside it holds the same text, and a sensitive value is never in it.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | all | yes | 24.24.0 | - |
| Pi | scenarios | yes | 1.11.0 | - |
| pi-subagents, pi-mcp-adapter, pi-dynamic-workflows | scenarios | yes, `node_modules/.cache/optional-peers` | 0.91.0, 7.0.1, floor | `node scripts/install-test-peers.mjs` |
| `fd` | five find scenarios of the full suite | yes, `/usr/local/bin/fd` | - | install it before `npm run check` |
| Bash | commands in scenarios | yes | - | - |

Nothing is missing.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` for units, cucumber-js for behavior |
| Config file | `package.json` scripts; profiles `adapter` and `builtin` |
| Quick run command | `node --test test/<path>.test.ts`; `npx cucumber-js --profile adapter --name '<title>'` |
| Full suite command | `npm run check:merge` after a merge; `npm run check` at the end of the phase |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| OPTUSE-02 | typed skill, model-read skill show the saved value; a sensitive one the placeholder | cucumber | `npm run test:cucumber:profile -- --profile adapter features/skill/options.feature features/skill/model-reads.feature` | yes, new scenarios |
| OPTUSE-02 | typed command, `run_plugin_command` | cucumber | `… features/slash-command/options.feature features/slash-command/model-runs.feature` | yes, new scenarios |
| OPTUSE-02 | agent, preloaded skill | cucumber | `… features/agent/options.feature` | yes, new scenarios |
| OPTUSE-03 | the example value on each start; the marker file is absent | cucumber | the features above, and `features/skill/fork.feature`, `features/slash-command/fork.feature`, `features/slash-command/fork-background.feature` | yes, new scenarios |
| OPTUSE-03 | the author's command with a value; the three refused forms | cucumber, unit | `… features/skill/options.feature`; `node --test test/domain/option-fill.test.ts` | unit file is new |
| OPTUSE-05 | `configure` or a hand edit, one `/reload`, all five kinds | cucumber, both profiles | `… features/plugin/options.feature`, and with `--profile builtin` | yes, new scenarios |
| OPTUSE-05 | an edited agent file stays; no lock without work | cucumber, unit | `… features/agent/options.feature`; `node --test test/bridges/agents/grant-rewrite.test.ts` | yes |
| D-PO2-07 | a refused option stops each kind of start | cucumber | the option features | yes, new scenarios |

One feature file takes 5 to 30 seconds here; six scenarios of the prototype took 26 seconds, a real background fork about 8.

### Sampling Rate

- **Per task commit:** the paired unit tests and the focused scenarios. The hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check:merge`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps

None as a separate wave. 02-01 creates `test/domain/option-fill.test.ts`, `test/orchestrators/content-options.test.ts`, and the step that sends a prompt as written.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication, V3 Session Management | no | - |
| V4 Access Control | yes | project trust before any fill; the user's store only; no write by a child |
| V5 Input Validation | yes | the rules of `domain/option-values.ts`; the check of a value in a command |
| V6 Cryptography | partly | `randomBytes(16)` for the token; sha256 for change detection only |
| V7 Errors and Logging | yes | D-PO1-09, N3, N4 |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A value's `` !`cmd` `` runs at a start | Elevation | tokens; values go in after the last run (measured: marker absent) |
| A value adds commands to the author's command | Elevation | accepted by D-PO2-03, as upstream: the user wrote the value. `$(`, a backtick, and a line end are refused. A warning in the documents |
| A plugin's **default** adds commands | Elevation | no new right: the plugin's author can write the command itself |
| A project repository sets a value for a user's plugin | Tampering | the store is the user scope's file only (OPTST-03) |
| A text guesses the token and pulls a value into another place | Tampering, Disclosure | 128 random bits for each start; a command never sees a token, because tokens become values before the run |
| A value reaches the session file through an error | Disclosure | pattern with the reference, no command output, no path in the debug line |
| A sensitive value reaches a model or an agent file | Disclosure | the sensitive test comes before every lookup |
| A tool limit that named an option no longer holds (N7) | Elevation | parity; stated in the documents and the CHANGELOG |
| `@path` in a value reads a file without a Read rule | Disclosure | the user wrote the value (D-PO2-04). A reference that comes from typed arguments gives no mention, because the scan reads the authored text |
| The rewrite replaces a file that is not ours, or follows a link out | Tampering | containment, the marker, the recorded block, the body hash, all under the lock |
| Another extension in Pi's process puts a fake offer in the slot | Spoofing | unchanged and accepted (T-01-05): such code can already read everything |

## Sources

### Primary (HIGH confidence)

- This repository at commit a4e1665; the files named in the text were opened in this session. [VERIFIED: codebase]
- Runs of real Pi 1.11.0 with pi-subagents 0.91.0: today's code (9 scenarios), the prototype (typed, tool, read, fork, child, refusals, offsets), background launches, a real background child, and the agent timing driver. Scratch files: `/tmp/claude-0/s/747546746061/scratchpad/p2-research/` (`m1.feature` to `m9.feature`, `ag/`, `repo/`). [VERIFIED: measured]
- pi-subagents 0.91.0 and pi-dynamic-workflows sources in `node_modules/.cache/optional-peers`. [VERIFIED: read]
- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`, D1, D3, D4, D5: Claude Code 2.1.358. [CITED]

### Secondary (MEDIUM confidence)

- The rows of `.planning/PROJECT.md` named in question 9.

No web source was used.

## Metadata

**Confidence breakdown:**
- Mechanism for skills and commands: HIGH - built as a prototype and run on every path
- Agent timing: HIGH - measured in four modes and two load orders. Agent rewrite: MEDIUM - designed after an existing step, not built
- Child reads: HIGH - prototype run; the order against hooks is read from code
- Plan cut and sizes: MEDIUM - Phase 1's open plans change several of the files

**Research date:** 2026-12-26
**Valid until:** the merge of Phase 1's plans for line numbers; 30 days, or the next pi-subagents release, for N1 and the agent timing
