# Phase 15: Agent Memory, Turns, and Isolation - Research

**Researched:** 2026-12-23
**Domain:** Claude Code agent `memory`, mapped onto the memory field of pi-subagents
**Confidence:** HIGH. Both programs were measured, and a throwaway prototype of the converter change passed the existing tests and ran in Pi.

<user_constraints>

## User Constraints (from CONTEXT.md)

[VERIFIED: .planning/phases/15-agent-memory-turns-and-isolation/15-CONTEXT.md]

### Phase Boundary

A plugin agent's `memory: user` and `memory: project` work through the memory field of pi-subagents. `memory: local`, `maxTurns`, and `isolation` stay dropped fields, each with a recorded reason.

Out of this phase: any change to Pi (D-RG-02); Claude Code's own memory folders.

### Locked Decisions

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

#### Decision index

- **D-RG15-01:** `memory: user` and `memory: project` become the memory field of pi-subagents, with a path for each agent, in Pi's folders. `read`, `write`, and `edit` join the agent's own tool list. Uninstall leaves the memory.
- **D-RG15-02:** `memory: local` is dropped with a warning, because pi-subagents has no such scope. A drafted request asks for it.
- **D-RG15-03:** `maxTurns` is dropped with a warning, because pi-subagents has no turn limit. A tool budget does not stand in for it.
- **D-RG15-04:** `isolation: worktree` is dropped with a warning, because pi-subagents refuses a project with uncommitted changes. A drafted request asks for a default for one agent.

#### Upstream evidence

- `15-UPSTREAM-PROBE.md`, Claude Code 2.1.348 and pi-subagents 0.89.2. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

#### Memory (D-RG15-01; AGFD-01)

- The generated agent file gets `memory: {scope, path}`. The path is `<plugin>-<agent>`, the form of Claude Code's folder name, with each character that pi-subagents refuses replaced, and two agents never share one path.
- The folders are Pi's: `.pi/agent-memory/` and the user's `agent-memory/`. pi-subagents cannot point at Claude Code's folders, so an agent starts with no memory from Claude Code.
- `read`, `write`, and `edit` join an agent's own tool list, as in Claude Code, because the memory needs them.
- The size limits and the text in the prompt are pi-subagents': named differences.
- `CLAUDE_CODE_DISABLE_AUTO_MEMORY` is not read. A generated file is made at install, and the variable belongs to a session.
- Uninstall leaves the memory, as it leaves every file that an agent wrote.
- A runtime agent cannot hold `memory`, so a fork (Phase 6, R2) of an agent with memory runs without it: a named difference.

#### `memory: local` (D-RG15-02)

- Dropped with the existing warning. pi-subagents has two scopes. A drafted request covers the third (AGTMEM-01). Putting it into the project's folder would make private notes part of the repository.

#### `maxTurns` (D-RG15-03; AGFD-02)

- Dropped with the existing warning: a gap of pi-subagents, with the drafted request that Phase 13 shares.
- A budget of N tool calls is not the same: an agent often makes several calls in one turn, so it would stop too early, and the parent would see a normal result.

#### `isolation: worktree` (D-RG15-04; AGFD-02)

- Dropped with the existing warning, by decision and not because there is no way. A rewrite of the model's `subagent` call to `worktree: true` works, but pi-subagents refuses to start with uncommitted changes, where Claude Code starts. It returns a patch and not a branch, and it does not reach workflow children. A drafted request asks for a default for one agent that allows uncommitted changes.

#### Install

- `memory` leaves the dropped list for the two scopes that work. The warning for the rest keeps its form.

### Claude's Discretion

CONTEXT.md has no such section. It leaves these questions for the planner:

- Claude Code's rule for an agent whose tool list is absent, or that disallows `Write`.
- The nested block in the frontmatter writer, and the agents index: an old index row and an update of an installed plugin.

### Deferred Ideas (OUT OF SCOPE)

CONTEXT.md has no such section. The two exclusions under Phase Boundary apply.

</user_constraints>

Paths below are relative to `extensions/pi-claude-marketplace/` unless they start with another top folder. `<sub>` is the installed pi-subagents 0.89.2. "CC run" names an offline Claude Code 2.1.357 run. "Pi run" names an offline run of Pi 1.9.1 with pi-subagents 0.89.2. Both used a stub model. See Sources.

## Summary

The mapping works as CONTEXT.md describes it, and it is small. The converter writes three more lines into the generated agent file and adds three names to a tool list. The agents index, the session-start swap of grant forms, install, update, uninstall, and reset need no change.

Claude Code's tool rule is simple. It appends `Write`, `Edit`, `Read` to an explicit tool list, then applies the deny list. An agent with no list, or with `*`, already has every tool. pi-subagents behaves the same for an absent list: the child holds `read`, `bash`, `edit`, `write`.

One locked sentence needs a limit: "two agents never share one path". It can hold inside one scope. It cannot hold across the user scope and the project scope without a scope or marketplace name in the path. Claude Code shares the folder there too. See Q2.

One finding is new. pi-subagents puts a repository's `.pi/agent-memory/**/MEMORY.md` into a child's prompt even when the user does not trust the project. Pi does the same with `AGENTS.md`. The advice is to document it. See Q6.

**Primary recommendation:** append the source names `Write`, `Edit`, `Read` to the explicit list in `mapTools`, add one path helper to `domain/name.ts`, and write a `memory:` block before `provenance:`. Use two plans that share no file: one for code and tests, one for documents and requests.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|---|---|---|---|
| Path for each agent | `domain/name.ts` | none | Every generated name lives there. Pure. |
| Valid scopes, added tools, dropped list | `bridges/agents/convert.ts` | none | It already owns each source field. |
| The nested block | `bridges/agents/frontmatter.ts` | none | The only writer of the generated frontmatter. |
| Both grant forms | `bridges/agents/grant-forms.ts` | none | No edit. It runs the converter twice on one input. |
| Prompt text, limits, folder creation, path safety | pi-subagents | none | A companion's feature. Do not rebuild it. |

<phase_requirements>

## Phase Requirements

| ID | Description | Research support |
|---|---|---|
| AGFD-01 | "An agent's `memory: user` or `memory: project` maps onto the memory field of pi-subagents, with a path for each agent, if the phase confirms the field at the floor version. `memory: local` closes as a named gap or a recorded decision (AGTMEM-01)." [VERIFIED: .planning/REQUIREMENTS.md:86] | Q1 to Q4. The field is confirmed at 0.89.2 with our own file form. State 1 for the two scopes. State 3 for `local`. |
| AGFD-02 | "An agent's `maxTurns` and `isolation` each close as shipped, as a recorded decision, or as a named pi-subagents gap with a drafted request. Install reports each field it drops, as today." [VERIFIED: .planning/REQUIREMENTS.md:87] | Q7 and Q8. `maxTurns`: state 3. `isolation`: state 2 (D-RG15-04), with a drafted request as well. |

</phase_requirements>

## Project Constraints (from AGENTS.md)

- Claude Code's behavior is the default. Only a recorded decision with an ID or a Pi capability gap licenses a difference.
- D-RG-02: propose nothing to Pi itself. A companion gap gets a drafted request under `.planning/upstream/`. Nothing is sent.
- A user-visible change ships with a cucumber scenario that fails without it.
- 100% direct coverage for each source-test pair. Fallow dead code, health (cognitive 15), and duplication gates apply. ESLint has its own cognitive limit of 15.
- `platform/pi-api.ts` is the only import site of the Pi API. No stdio, no `console`, no direct `ctx.ui.notify`.
- Pass dependencies as parameters. Add no test-only module seams.
- Comments cite decision IDs, never phase or plan numbers.
- Tests run in a hermetic home, never the real one.
- Each plan `SUMMARY.md` has `## Threat Flags`.
- README changes follow the `readme` skill, and `README.es.md` stays in sync. `CHANGELOG.md` follows the `changelog` skill.

## Standard Stack

No new package.

| Part | Version | Use |
|---|---|---|
| pi-subagents (optional peer) | 0.89.2, the declared floor | Reads `memory:` from the agent file |
| `node:crypto` | built in, already imported by `domain/name.ts:7` | Short hash for a changed name |

### Alternatives considered

| Instead of | Could use | Why not |
|---|---|---|
| Three frontmatter lines | A prompt section of our own in the agent body | It would copy pi-subagents' feature. The body is fixed at install, so it could not hold the notes of the last run. |
| A block | The inline form `memory: {scope: user, path: x}` | Both parse in pi-subagents. The block is the form its own writer emits (`<sub>/src/agents/agent-serializer.js:180-183`). |

## Environment Availability

| Dependency | Needed by | Available | Version | Fallback |
|---|---|---|---|---|
| Node | everything | yes | 26.15.1 | none needed |
| pi-subagents in the optional-peer cache | cucumber, integration | yes | 0.89.2 | `node scripts/install-test-peers.mjs` |
| Claude Code CLI | upstream evidence only | yes | 2.1.357 | the recorded probe |

## Package Legitimacy Audit

Not applicable. The phase installs no package.

## Architecture Patterns

### System architecture diagram

```text
agents/<agent>.md of the plugin
        |
        v
readAgentFrontmatter        every value becomes text
        |
        v
convertAgentOrEmpty
   memory text is exactly "user" or "project"?
     | yes                                  | no
     |  explicit tools list?                |  key goes to droppedFields
     |    yes: append Write, Edit, Read     |  install prints
     |    no or "*": nothing to add         |  "[<agent>] dropped fields: memory"
     |  then map names, dedupe, deny list   |
     |  path = agentMemoryPath(...)         |
     v                                      v
emitGeneratedAgentFrontmatter  ->  memory: / scope: / path:  before provenance:
        |
        +--> agent file on disk, and one stored block per MCP implementation (index)
        |
        v
pi-subagents at each launch
   user    -> <agent dir>/agent-memory/<path>/MEMORY.md
   project -> <project>/.pi/agent-memory/<path>/MEMORY.md
        |
        v
child system prompt: agent body, skills, memory section
        |
        v
child writes MEMORY.md with its own write or edit tool -> next run reads it
```

### Q1. Tools

**Claude Code** (CC run `tools`, `memory: project`; the child's tool list as sent to the model):

| `tools` | `disallowedTools` | Child gets |
|---|---|---|
| absent, or `*` | none | every tool |
| `[]`, blank, or only an unknown name | none | `Write, Edit, Read` |
| `Bash` | none | `Bash, Write, Edit, Read` |
| `Edit, Read, Bash, Write` | none | the same four, order kept |
| `Skill` | none | `Skill, Write, Edit, Read` |
| `Bash` | `Write` | `Bash, Edit, Read` |
| `Bash, Write` | `Write` | `Bash, Edit, Read` |
| `Bash` | `Write(/x/**)` | `Bash, Edit, Read` |
| `Bash` | `Bash` | `Write, Edit, Read` |
| `Bash` | all three | `Bash` |
| absent | `Write`, or all three | every tool minus those |

The rule: append `Write`, `Edit`, `Read` to an explicit list, drop repeats, then apply the deny list. The memory section stays in the prompt in every row, even when all three are denied.

Without `memory`, a blank list or `[]` gave the child no tools at all.

**pi-subagents** (Pi run `tools`; its own `contact_supervisor` left out):

| Generated file | Child gets | Memory section |
|---|---|---|
| no `tools` line, `allowNestedSubagents: true` | `read, bash, edit, write, bg_wait, subagent, subagent_supervisor` | yes, may write |
| `excludeTools: write` | `read, bash, edit, bg_wait` | yes, may write |
| `excludeTools: read,write,edit` | `bash, bg_wait` | yes, may write |
| `tools: bash,write,edit,read` | exactly those | yes, may write |
| `tools: grep,read`, notes exist | exactly those | yes, read only |
| `tools: grep,read`, no notes yet | exactly those | none |

So the default set already holds `read`, `write`, and `edit`. The last row shows why an explicit list needs them: without a write tool the agent never starts its notes. A background child gave the same results (Pi run `bg`).

**Where the names join.** In `mapTools` (`bridges/agents/convert.ts:382-419`), in the branch for an explicit list only:

```ts
const { mapped, dropped } = mapToolTokens([...tokens, ...addedTools], grants);
```

`addedTools` is `["Write", "Edit", "Read"]` or empty. These are source names, so `TOOL_MAP` maps them. The dedupe and the deny filter that follow then need no change.

Interplay:

- **`droppedTools`:** unchanged. An unknown name in the source is still listed.
- **`excludeTools`:** unchanged. It handles a denied tool when the list is absent.
- **`Skill`:** the inherit flag reads the source tokens, not the added ones. Unchanged.
- **The two stored grant forms:** `convertAgentGrantForms` runs the same converter for each form (`bridges/agents/grant-forms.ts:48`), so both forms get the block and the tools.
- **AG-11 (an empty list is refused):** an agent with `memory` and `tools: WebFetch`, or a blank list, now installs with `write,edit,read`, as in Claude Code. It is still refused when the deny list removes all three. The message stays true.
- **GRANTFORMGAP-01:** an agent that lists only MCP tools now has a non-empty list under both MCP implementations, so with `memory` that gap does not arise.

### Q2. The path

**Claude Code** (CC run `names`): the folder is the full agent name with each character outside `[A-Za-z0-9_-]` replaced by `-`.

| Agent | Folder |
|---|---|
| `a:review:security` (a file in a subfolder) | `a-review-security` |
| `a:v1.2_x` | `a-v1-2_x` |
| `a:my agent` | `a-my-agent` |
| `a-b:c` and `a:b-c` | both `a-b-c`: one shared folder |

**This extension today:**

- `generatedAgentName` joins `["pi-claude-marketplace", plugin, ...namespace, source]` with `-` (`domain/name.ts:599-617`). So `a-b` + `c` and `a` + `b-c` give the same generated name.
- Inside one scope that pair is refused. `assertAgentNamesUnclaimed` throws `AgentOwnershipConflictError` when another plugin owns the name (`bridges/agents/index-mutation.ts:84-99`, called at `bridges/agents/stage.ts:163`).
- Inside one plugin, two files that give one name keep the first and warn (`bridges/agents/discover.ts:164-168`).
- So a generated name is unique within a scope.
- The two scopes have separate indexes. The name can repeat across them.

**What pi-subagents refuses:** an empty path, a NUL, an absolute path, a `.` or `..` segment, and a segment with `:`. It splits on `/` and `\`, and trims each segment (`<sub>/src/agents/agent-memory.js:173-195`). When it refuses, the agent runs with no memory and nobody is told.

**The rule to use:**

1. Take the generated name without its fixed prefix: `<plugin>[-<folder>...]-<agent>`.
2. Replace each character outside `[A-Za-z0-9_-]` with `-`, as Claude Code does.
3. If step 2 changed anything, add `-` and 8 hex digits of the SHA-256 of the name from step 1.

Results: `acme` + `bot` gives `acme-bot`. `acme` + `review/security` gives `acme-review-security`. `acme` + `v1-2` gives `acme-v1-2`, and `acme` + `v1.2` gives `acme-v1-2-5e6ff6bf` (prototype).

Why step 3: without it, `v1.2` and `v1-2` would share a folder. Both can be installed in one scope, because their file names differ. An ordinary name has no such character, so its folder is the one Claude Code would use.

Why not only replace `:`: the generated name can hold spaces, quotes, `#`, or `%`. Those would need YAML quoting, and pi-subagents reads quotes with a simple rule of its own. The strict set needs no quoting.

**Across scopes.** The path holds no scope and no marketplace.

- `memory: user` always goes to one user folder, and `memory: project` to one project folder, whichever scope the plugin is installed in.
- The same plugin in both scopes is the same agent to a user, and it shares its notes. This is right, and Claude Code does the same.
- `a-b:c` in one scope and `a:b-c` in the other share a folder. Claude Code shares it too. A path with the scope in it would break the line above.

Recommendation: record "never" in D-RG15-01 as "never within one scope".

**Stability.** The path depends on the plugin name, the folders, and the agent name. It does not change with a version, a marketplace, or `--map-model`. After a rename the agent starts a new folder and the old one stays, as in Claude Code. The length is safe: the suffix is 9 characters, and the removed prefix is 22.

### Q3. Values

**Claude Code** (CC run `values`): after YAML parsing, only the exact texts `user`, `project`, and `local` count. Quotes and a trailing comment make no difference.

These give no memory and no added tools: `true`, `Project`, `USER`, `""`, null, `[project]`, `[user, project]`, `{scope: project}`, `team`, `" project "`, `1`. Claude Code prints nothing to the user. The debug log says `Plugin agent file <file> has invalid memory value 'X'. Valid options: user, project, local`.

**Our converter:** `raw.memory` is text (`fieldValue`, `bridges/agents/frontmatter.ts`). Compare it with `===` to `user` and `project`. Do not trim and do not change case. Every other value stays in `droppedFields`, so install prints the line it prints today:

```text
[helper] dropped fields: memory
```

(`bridges/agents/stage.ts:307`.)

Is that line enough for `local`? Yes, and CONTEXT.md keeps it. `droppedFields` holds keys, not values, and a note for one value would need a new form of the warning. The new document page says that `local` is the value that does not work.

Small difference: `fieldValue` joins a list with commas, so `memory: [project]` arrives as `project` and works here, where Claude Code ignores it. Accept it. A fix would change the reader for one malformed case, and the effect is what the author meant.

### Q4. The file and the index

**The block.** Write it after `async` and before `provenance:`:

```yaml
async: true
memory:
  scope: project
  path: p1-gen
provenance:
  generatedBy: pi-claude-marketplace
```

- pi-subagents collects the indented lines after a bare key as that key's value (`<sub>/src/agents/frontmatter.js`), then reads `scope` and `path` from it (`<sub>/src/agents/agent-memory.js:32-61`).
- A `provenance:` list that itself holds `path`, `scope`, and `scope: user` as items did not disturb the memory block (Pi run `tools`).
- Pi's YAML reader gives `{"scope":"project","path":"p1-gen"}`. The fork and the workflow engine read the file with that reader, and both ignore the key.
- The file that the prototype wrote was honored by pi-subagents in a foreground run, for both scopes (Pi run `gen`).

**The index.** `memory` lives inside the stored `frontmatter` text of each form. No schema field is added. `schemaVersion: Type.Literal(1)` stays [VERIFIED: persistence/agents-index-schema.ts:76, `schemaVersion: Type.Literal(1),`], and the generation of `state.json` (GEN-01) stays. No reset is needed.

**The session-start swap.** `rewriteAgentGrantForms` replaces the recorded block with the stored one (`bridges/agents/grant-rewrite.ts:346`). It copies text, so it carries the memory lines. An old row has two stored forms without them, and it swaps as before.

**A plugin installed earlier:**

| Action | Effect |
|---|---|
| `/reload` | none. The agent keeps running without memory. |
| `update`, new version | the agent gets its memory |
| `update`, same version | `up-to-date`. Nothing changes (`skipSameRevision`, `orchestrators/plugin/update-preflight.ts:1302-1325`). |
| `reinstall` | the agent gets its memory (`skipSameRevision: false`, `orchestrators/plugin/reinstall-flow.ts:225`) |

The unreleased changelog entry already tells the user to run `reinstall` for each plugin installed earlier. No marker for an old agent is needed: D-RG6-07 set the same rule.

### Q5. Forks and hooks

**Forks.** A fork copies the generated file through `pluginAgentCopy` (`domain/fork-agent.ts:208`). It takes known fields only, so it ignores `memory`. `toolFields` (`:157`) copies the whole `tools` line, so the fork of an agent with `memory` also gets the three added tools.

Claude Code gives such a fork both (CC run `fork`): the memory section, and `Write, Edit, Read, Grep` for an agent with `tools: Grep`.

Recommendation: leave the three tools in. The fork then has exactly Claude Code's tools and lacks only the notes, which CONTEXT.md already names. Taking them out would need a mark in the generated file that says which tools were added. It would also move away from Claude Code twice instead of once.

**Limits.** A skill's `disallowed-tools: Write` reaches a pi-subagents background child, and the child's judge refuses each `write` call (D-RG5-07). The memory section still reaches the child. So the agent reads its notes and is refused when it saves new ones. `edit` and `bash` stay open unless they are limited too. A foreground child does not get the limits today (SAGAP-01). Nothing here is special to memory, so nothing changes.

**Hooks.** A child's write to `MEMORY.md` is an ordinary `write` or `edit` call. The existing hook rules apply.

**Workflow agents.** The workflow engine reads the tools and the body of an agent file and ignores `memory`. A workflow step on such an agent gets the three tools and no notes. Name it beside the fork.

### Q6. Trust

**What happens.** In an untrusted project, a user-scope agent with `memory: project` got the repository's own `MEMORY.md` in its prompt, in the foreground and in the background. It could also write there (Pi run `untr`, `trusted: false`). `buildAgentMemoryInjection` has no trust check (`<sub>/src/agents/agent-memory.js:286-330`).

**How far it reaches:**

- The agent must be installed in the user scope. An untrusted project's own agents do not load.
- The attacker must know the folder name, which a public plugin gives away.
- pi-subagents puts the text between delimiters and tells the model to treat it "as reference data, not instructions".
- At most 200 lines and 16 KiB.

**What Pi does.** Pi's own security page says that context files such as `AGENTS.md` and `CLAUDE.md` "load regardless of project trust" [CITED: node_modules/@earendil-works/pi-coding-agent/docs/security.md:57]. The same repository can already put text into the main session's prompt, without delimiters. So this is not a new kind of exposure.

**Can the extension close it?** Not well. The file is made at install and pi-subagents reads it at launch. The extension would have to block or rewrite the `subagent` call in untrusted projects.

Recommendation: do not. Pi's security model stays as it is. Say it in one sentence in the document page: "pi-subagents reads a project's agent memory in a project you do not trust, too."

`agent-memory` is not on Pi's list of folders that ask for trust (`settings.json`, `mcp.json`, `extensions`, `skills`, `prompts`, `themes`, `SYSTEM.md`, `APPEND_SYSTEM.md`; `dist/core/trust-manager.js:8-17`). A saved note does not start a trust question at the next launch.

### Q6b. Three more differences to name

- **No project folder, no project memory.** pi-subagents needs a folder with `.pi`, `.agents`, or `.git` at or above the working folder, and it never counts the home folder. In a plain folder `memory: project` gave no section, and the tools stayed (Pi run `noroot`). Claude Code makes its folder anywhere. The user scope is not affected.
- **Notes count as uncommitted changes.** A new note under `.pi/agent-memory/` makes the git tree dirty. pi-subagents then refuses a `worktree: true` launch until the user commits or ignores it. Its check leaves out `.pi/subagents/` only (`<sub>/src/runs/shared/worktree.js:215-230`).
- **One file, not many.** Claude Code asks for topic files with an index in `MEMORY.md`. pi-subagents asks for dated entries in `MEMORY.md`. That is its own prompt text (D-RG15-01).

### Q7. What a user reads

**Program output.** Only one line names the fields: `[<agent>] dropped fields: ...`, from install, update, apply, and reinstall. `info` shows no agent field. `docs/output-catalog.md` does not list this line, so it needs no change.

**Documents that say `memory`, `maxTurns`, or `isolation` is dropped:**

| File | Place | Change |
|---|---|---|
| `docs/prd/pi-claude-marketplace-prd.md` | "AG-7 detail" list (after `background:`), AG-11 row | add a `memory:` item; in AG-11 say that `memory` adds three tools before the check |
| `docs/competitive-analysis/README.md` | :82 | remove `memory`; keep the other two |
| `docs/competitive-analysis/pi-code.md` | :91, :164 | the same |
| `docs/competitive-analysis/pi-code-areas.md` | :118-120, :130 | the `memory` row: works, in Pi's folder; `local` dropped |
| `docs/skills-commands-compatibility.md` | :328 (`agent: <plugin>:<agent>` in "The agent") and the `agent` row of the table near :470 | the copy has the agent's tools and not its memory |
| `docs/agents-compatibility.md` | does not exist | new page, see below |
| `docs/research/claude-agent-memory.md` | does not exist | the probe plus this session's runs |
| `README.md` :31, `README.es.md` (the agents bullet) | "Agents. Requires pi-subagents." | link the new page, as the hooks, MCP, and workflows bullets do |
| `CHANGELOG.md` | the first unreleased bullet | one sub-bullet |

`docs/prd/parity-gaps-prd.md` and `docs/research/parity-gaps/` record an earlier milestone. Leave them.

**The new page.** Hooks, MCP, workflows, skills, and commands each have a compatibility page. Agents have none, so no user document says where an agent's notes are, or that uninstall keeps them. Keep it to one page: where the notes live, the three added tools, how to remove one, and the differences of Q5, Q6, and Q6b. Then the three fields that do not work, each with its reason and ID. GAPS-03 asks for documents that describe what ships.

**Comments that go stale:** `bridges/agents/convert.ts:1132-1134` ("`memory`, `maxTurns`, `isolation`, ... stay in the generic line") and the field order in `bridges/agents/frontmatter.ts:340-380`.

### Q8. Drafted requests

| Request | Draft today | Action |
|---|---|---|
| Turn limit | `.planning/upstream/pi-subagents-delegation-limits.md` covers `maxTurns` for structured delegation. It says that Phase 15 shares it. It does not name an agent file. | extend that file |
| `local` memory scope | none | new file |
| Worktree default for one agent | none | new file |

What each must hold. GAPS-02 asks for the companion, the missing API, and the capability it unblocks. Say in each that nothing is sent.

1. **Turn limit, added section.** An optional `maxTurns` in agent frontmatter with the same rules. The child ends after that many assistant turns. The parent's result is marked partial and names the limit. Claude Code's own text: `NOTE: this agent stopped at its 2-turn limit before finishing.` State that turn budgets existed and were removed in 0.59.0 (`<sub>/CHANGELOG.md:1420`), and that `toolBudget` counts calls. Unblocks `maxTurns` (D-RG15-03).
2. **`pi-subagents-local-agent-memory.md`.** `scope: local`, rooted at `<project>/.pi/agent-memory-local/<path>`, with the same path checks, and the main checkout for a linked worktree. The folder must stay out of version control: ask for an ignore file inside it. Today any other scope is dropped with no message (`agent-memory.js:56-57`), so ask for a warning too. Unblocks `memory: local` (D-RG15-02).
3. **`pi-subagents-agent-worktree-default.md`.** An agent-file `worktree: true` (or `isolation: worktree`) that applies to every launch of the agent, a workflow child included, with a call's own `worktree` still winning. An option to start with uncommitted changes. Today: `worktree isolation requires a clean git working tree: <root> has N uncommitted change(s)`. State that a memory note alone causes that refusal. Unblocks `isolation: worktree` (D-RG15-04).

Each new draft needs an isolated reproduction like the existing ones. For 2: an agent file with `scope: local` gives a child with no section. For 3: a git project with one untracked file.

### Component responsibilities and planning order

Two plans. They share no file, so they can run together.

**Plan 1: the field, with its tests**

| File | Change |
|---|---|
| `domain/name.ts` | `agentMemoryPath(plugin, source, namespace)` |
| `bridges/agents/types.ts` | `readonly memory?: string` in `RawAgentFrontmatter` |
| `bridges/agents/convert.ts` | scope check, added tools, dropped list, the field; the stale comment |
| `bridges/agents/frontmatter.ts` | `GeneratedMemoryField`, the three lines, the field order comment |
| `test/domain/name.test.ts`, `test/bridges/agents/{convert,frontmatter,grant-forms}.test.ts` | new cases |
| `features/agent/frontmatter.feature`, `features/agent/invocation.feature` | scenarios of Q9 |
| `features/step_definitions/agent/runs.steps.ts` | one new `Then` |

**Plan 2: documents, records, requests**

All files of the Q7 table, `.planning/PROJECT.md` (rows D-RG15-01 to D-RG15-04), `.planning/BACKLOG.md` (AGTMEM-01: closed for two scopes, open for `local`), and `.planning/upstream/` (three files).

Order inside plan 1: the failing scenario and unit cases, `name.ts`, then the converter and the writer in one commit. Direct coverage needs each source file with its test.

The hook-type work of Phase 14 also edits `CHANGELOG.md`, `.planning/PROJECT.md`, and `docs/`. Start plan 2 after that work is merged.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---|---|---|---|
| Notes in the prompt | A `before_agent_start` handler or text in the body | pi-subagents' `memory` | It reads at launch, limits the size, and handles worktrees |
| Folder creation | A `mkdir` at install | the child's `write` tool | A folder at install would touch a project that the plugin may never use |
| Path safety | Containment checks in the converter | the strict character set, plus pi-subagents' own checks | The set cannot form `..`, `/`, or `:` |
| The deny rule | A second filter for the added tools | the filter in `mapTools` | One rule in one place, and the same order as Claude Code |

**Key insight:** the added tools are source names that the author did not write. Put them in at the start of the pipeline and every later rule already fits.

## Common Pitfalls

### Pitfall 1: the converter fails the complexity gate

**What goes wrong:** inline conditions in `convertAgentOrEmpty` raise its cognitive score to 17. The limit is 15. ESLint stays green and `fallow health` fails. Measured on the prototype.
**How to avoid:** use small helpers. With the three in Code Examples, both tools passed.

### Pitfall 2: adding the tools as Pi names, after the filter

**What goes wrong:** `disallowedTools: Write` no longer removes `write`.
**How to avoid:** add source names before `mapToolTokens`.

### Pitfall 3: `memory` in `SUPPORTED_SOURCE_FIELDS`

**What goes wrong:** `memory: local` disappears with no warning.
**How to avoid:** leave the set alone. The key is dropped unless the value works.

### Pitfall 4: a scenario with no project folder

**What goes wrong:** the child gets no memory section and the scenario looks broken. A user-scope install creates no `.pi` in the project.
**How to avoid:** install in the project scope, or use `the project holds a pi settings file`.

### Pitfall 5: a scenario that pins pi-subagents' words

**What goes wrong:** a new release changes its prompt text, and the scenario fails with no fault here.
**How to avoid:** check the file path and the note, not the sentences around them. `runs.steps.ts` already states this rule.

### Pitfall 6: a scripted child that reads its tools from the wrong place

**What goes wrong:** Pi 1.9.1 sends a child's tools in the message list, so `context.tools` alone is empty. The first probe run here read it that way and saw no tools.
**How to avoid:** use the harness. `modelCallsOf` and `offeredNameableTools` already read them.

## Code Examples

Taken from the prototype. It passed `tsc`, ESLint, Prettier, `fallow health`, and all 801 existing tests of `test/bridges/agents/` and `test/domain/name.test.ts`. No existing unit test needed a change.

```ts
// domain/name.ts
export function agentMemoryPath(
  plugin: string,
  source: string,
  namespace: readonly string[] = [],
): string {
  const name = [plugin, ...namespace, source].join("-");
  const safe = name.replaceAll(/[^A-Za-z0-9_-]/g, "-");
  if (safe === name) {
    return safe;
  }

  const suffix = createHash("sha256").update(name).digest("hex").slice(0, 8);
  return `${safe}-${suffix}`;
}
```

```ts
// bridges/agents/convert.ts
const MEMORY_TOOLS = ["Write", "Edit", "Read"] as const;

function agentMemory(
  rawMemory: string | undefined,
  pluginName: string,
  discovered: DiscoveredAgent,
): GeneratedMemoryField | undefined {
  return rawMemory === "project" || rawMemory === "user"
    ? {
        scope: rawMemory,
        path: agentMemoryPath(pluginName, discovered.sourceName, discovered.namespace),
      }
    : undefined;
}

function droppedSourceFields(
  raw: RawAgentFrontmatter,
  memory: GeneratedMemoryField | undefined,
): string[] {
  return Object.keys(raw).filter(
    (key) => !SUPPORTED_SOURCE_FIELDS.has(key) && (key !== "memory" || memory === undefined),
  );
}

// in convertAgentOrEmpty
const memory = agentMemory(raw.memory, pluginName, discovered);
const toolsResult = mapTools(
  raw.tools,
  raw.disallowedTools,
  buildMcpGrants(pluginName, mcpServerNames, mcpImplementation),
  memory === undefined ? [] : MEMORY_TOOLS,
);
// ... and in emitted.frontmatter
...(memory !== undefined && { memory }),
```

```ts
// bridges/agents/frontmatter.ts, before the provenance lines
if (frontmatter.memory !== undefined) {
  lines.push(
    "memory:",
    `  scope: ${frontmatter.memory.scope}`,
    `  path: ${frontmatter.memory.path}`,
  );
}
```

`TOOL_MAP` holds the three names [VERIFIED: bridges/agents/convert.ts:77-87, `["Read", "read"],` `["Edit", "edit"],` `["Write", "write"],`]. pi-subagents accepts the two scopes [VERIFIED: `<sub>`/src/agents/agent-memory.js:56, `if (scope !== "project" && scope !== "user")`].

## State of the Art

| Old | Current | Changed in | Impact |
|---|---|---|---|
| BACKLOG AGTMEM-01: "It needs a per-agent path and a `local` scope that pi-subagents lacks." | The path exists. Only `local` is missing. | pi-subagents 0.33.0 | The entry is out of date. Correct it. |
| `turnBudget` in pi-subagents | Removed | 0.59.0 | No turn limit to map onto |
| Claude Code 2.1.348 | 2.1.357 | between | The changelog names no change to the rules of `memory`, `maxTurns`, or `isolation`. It fixes an empty memory folder for an agent that also uses a worktree. |

## Q9. Tests

**What must change.** One scenario uses `memory` as its example of a dropped field: `features/agent/frontmatter.feature:632-656`, "Apply reports each plugin agent field Claude Code also ignores". Its agent has `memory: user` and `maxTurns: 5`, and it expects `[helper] dropped fields: memory, maxTurns`. Replace the `memory` column with `isolation` = `worktree`, after `maxTurns`. The expected line becomes `[helper] dropped fields: maxTurns, isolation`. The scenario then also proves the report half of AGFD-02.

`test/bridges/agents/index-mutation.test.ts:94, 180, 432` uses `["memory"]` as opaque data in a row, and `frontmatter.test.ts:78-80` reads `memory: yes` as text. Neither depends on the meaning. Leave both.

**What the harness can do.** `features/agent/invocation.feature` already runs a real child of the pinned pi-subagents on the scripted model and reads the child's system prompt (`runs.steps.ts`, through `numberedModelCall(...).systemPrompt`). Script cells take tokens such as `{project dir}` and `{agent dir}`, so a scripted child can write to its own memory file. A foreground child wrote its file and the next child read it in the Pi run `tools`.

**New step.** For example: `the agent's model call {int} reads the agent memory file {string}, which holds {string}`. It checks that the prompt names the file once and holds the note. It says nothing about the text around them.

**Scenarios:**

| # | Title idea | File | Fails today because |
|---|---|---|---|
| S1 | An agent with project memory saves a note and starts its next run with it | invocation | no `write` tool, and no section |
| S2 | An agent with user memory keeps its notes in Pi's agent folder | invocation | the same |
| S3 | An agent with memory that disallows Write is offered only read and edit beside its own tools | invocation | no added tools |
| S4 | Install reports a memory scope that pi-subagents lacks | frontmatter | It passes today, so it is a guard. It proves D-RG15-02. |
| S5 | A reinstall gives an earlier agent its memory | frontmatter | the staged file has no block |
| S6 | The changed scenario above | frontmatter | It is a guard. It proves AGFD-02. |

For S1 let one turn start the agent twice: the first child writes, the second only answers. Use `tools: Grep` in the source, so that `write` can come only from this change. S5 can use the existing step `the agents folder of the {word} scope holds the file {string} as an earlier release wrote it`.

**Tags.** None. No scenario names MCP, so each runs once, in the adapter profile. The rule is in `.agents/skills/cucumber/rules/features.md:119`: "A scenario that is not an MCP scenario carries no implementation tag."

**Unit cases:**

- `name.test.ts`: plain, nested folders, changed character with suffix, `v1.2` against `v1-2`, two calls give one result.
- `convert.test.ts`: the rows of the Q1 table; each invalid value of Q3 stays in `droppedFields` and adds no tool; AG-11 with all three denied.
- `frontmatter.test.ts`: the block's place, and Pi's YAML reader reads it back.
- `grant-forms.test.ts`: both stored forms hold the block; an MCP-only list with memory gives two forms.

An integration test is not needed. The scenarios run the real pi-subagents, and the weekly Pi canary runs them against its newest release.

## Security Domain

`security_enforcement` is not set, so it counts as on.

| ASVS category | Applies | Control |
|---|---|---|
| V2 Authentication | no | none |
| V3 Session management | no | none |
| V4 Access control | yes | the deny list applies after the added tools |
| V5 Input validation | yes | exact match of the scope; a strict character set for the path |
| V6 Cryptography | no | the hash separates names and protects nothing |
| V12 Files and resources | yes | the path cannot leave the memory root; pi-subagents checks it again, symlinks included |

| Threat | STRIDE | Mitigation |
|---|---|---|
| A crafted agent name forms a path outside the memory folder | Tampering | Only `[A-Za-z0-9_-]` reaches the path. pi-subagents refuses `..`, `:`, and symlink escapes. |
| A crafted agent name adds a frontmatter key | Tampering | The same set holds no line break, colon, or quote |
| One plugin reads or changes another plugin's notes | Information disclosure, tampering | Within a scope, no two agents share a folder. An agent with file tools can still open any file, as in Claude Code. |
| An agent gains `write` and `edit` that its author did not list | Elevation | Parity. `disallowedTools` removes them. Documented. |
| A repository plants notes that steer a user's agent | Tampering | pi-subagents' delimiters and size limits. Accepted and documented (Q6). |
| Private notes land in the repository | Information disclosure | `local` is dropped, not mapped to `project`. `project` is meant to be shared. |
| Notes keep a secret after uninstall | Information disclosure | Documented: uninstall and reset leave the folder. |

NFR-10 (where the extension may write) is not touched. The child writes the notes, not the extension.

## Validation Architecture

### Test framework

| Property | Value |
|---|---|
| Framework | `node:test` and cucumber |
| Config | `cucumber.json`, `package.json` scripts |
| Quick run | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/agents/convert.test.ts` |
| Pair coverage | `npm run test:coverage:direct -- <source file>` |
| One feature | `npm run test:cucumber:profile -- --profile adapter features/agent/invocation.feature` |
| Full | `npm run check` |

### Phase requirements to test map

| Req | Behavior | Type | Where | Exists |
|---|---|---|---|---|
| AGFD-01 | Project memory: note saved, then read by the next run | cucumber | `features/agent/invocation.feature` (S1) | new |
| AGFD-01 | User memory in Pi's agent folder | cucumber | same (S2) | new |
| AGFD-01 | The deny list wins over the added tools | cucumber, unit | same (S3), `convert.test.ts` | new |
| AGFD-01 | A path for each agent | unit | `test/domain/name.test.ts` | extend |
| AGFD-01 | Invalid values add nothing and are reported | unit | `convert.test.ts` | extend |
| AGFD-01 | `local` is reported | cucumber | `features/agent/frontmatter.feature` (S4) | new |
| AGFD-01 | An earlier install gains memory on reinstall | cucumber | same (S5) | new |
| AGFD-01 | Both grant forms hold the block | unit | `grant-forms.test.ts` | extend |
| AGFD-02 | Install and apply report `maxTurns` and `isolation` | cucumber | `features/agent/frontmatter.feature` (S6) | change |
| AGFD-01, AGFD-02 | Three drafts exist and name the API and the capability | manual review | `.planning/upstream/` | one of three |

### Sampling

- **Per edit:** the pair's own test and its direct coverage.
- **Per commit:** the hook's `npm run check:commit`.
- **Per wave and phase gate:** `npm run check` on the combined tree.

### Wave 0 gaps

- [ ] The new `Then` step in `features/step_definitions/agent/runs.steps.ts`.
- [ ] The changed example in `features/agent/frontmatter.feature:632-656`, in the same commit as the converter.

No fixture and no framework work is needed.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | No other scenario or integration test fails after the change. The prototype ran the unit tests only. A search of `features/` and `test/` found one scenario. | Q9 | Low. The gate shows it. |
| A2 | The workflow engine ignores `memory` in an agent file. This comes from reading its loader, not from a run. | Q5 | Low. One documented sentence. |

## Open choices, with a recommendation

Each is visible to a user. Record each for the maintainer.

| # | Choice | Recommendation | Reason |
|---|---|---|---|
| 1 | "Two agents never share one path" across the two scopes | hold it within one scope only | Claude Code shares there too, and the same plugin in both scopes should keep one set of notes |
| 2 | A name with an unusual character, such as `v1.2` | the folder gets a short code at its end, such as `acme-v1-2-5e6ff6bf` | otherwise `v1.2` and `v1-2` share notes |
| 3 | A fork of an agent with memory | keeps the three added tools and has no notes | Claude Code gives it the tools |
| 4 | An agent whose own tools all have no Pi form, or whose list is blank | installs with `write`, `edit`, `read` when it has `memory`; today it is refused | parity |
| 5 | `memory: local` and invalid values | the same line, `dropped fields: memory`, with no reason in it | CONTEXT.md keeps the form. The page explains `local`. |
| 6 | Notes from an untrusted repository | document, do not block | Pi treats `AGENTS.md` the same way |
| 7 | An agent installed earlier | works after `reinstall` or a new version, with no marker | the rule of D-RG6-07 |
| 8 | A new page `docs/agents-compatibility.md`, linked from both READMEs | yes, short | no user document covers agents, and the notes need an address |
| 9 | `memory: [project]` | works here, ignored in Claude Code | a fix would change the reader for one malformed case |

## Open Questions (RESOLVED)

1. RESOLVED (no effect on the design). **Does Claude Code apply a skill's `disallowed-tools: Write` to a memory agent started in the same turn?** One run started the child in a later turn, and its write succeeded. The same-turn case was not measured. The existing D-RG5-07 behavior stays, and no scenario should pin it.
2. RESOLVED (documented). **How does Claude Code treat a memory agent that a workflow starts?** Not measured. The page only says what happens here.
3. RESOLVED (left to D-RG15-04). **Should `isolation` ship through a call rewrite after all?** The decision log asks the maintainer. This phase does not depend on the answer.

## Sources

### Primary (HIGH confidence)

- `15-UPSTREAM-PROBE.md`: Claude Code 2.1.348, Pi 1.9.1, pi-subagents 0.89.2.
- This session's Claude Code 2.1.357 runs, each in its own network namespace with a throwaway home and a stub model: `tools`, `values`, `names`, `fork`.
- This session's Pi 1.9.1 runs with pi-subagents 0.89.2, isolated the same way, with a faux model: `tools`, `bg` (background), `untr` (untrusted project), `noroot` (plain folder), `gen` (the prototype's own files).
- The prototype: a copy of the extension with the change of Code Examples.
- Source files as cited.

### Secondary (MEDIUM confidence)

- https://code.claude.com/docs/en/sub-agents, "Enable persistent memory": "Claude Code adds Read, Write, and Edit to the subagent's tools, and they work outside the memory directory too. To remove one, list it in `disallowedTools`."
- https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md, through 2.1.357
- pi-subagents 0.89.2 `docs/agents.md`, "Per-agent persistent memory"

### Tertiary (LOW confidence)

- None used.

The runs live in a temp folder and are not in the repository. The new `docs/research/claude-agent-memory.md` must hold every result that a decision cites, the tables of Q1, Q2, and Q3 included.

## Metadata

**Confidence:**

- Tools, names, values: HIGH. Measured in both programs.
- File form and index: HIGH. The prototype's files ran.
- Trust and project root: HIGH. Measured.
- Scenario design: MEDIUM. It rests on reading the harness and on Pi runs outside it.

**Research date:** 2026-12-23, checkout `f13abee6`
**Valid until:** 2027-01-22, or the next pi-subagents release that names `memory`, `worktree`, or a turn limit
