# Phase 15: Agent Memory, Turns, and Isolation - Pattern Map

**Mapped:** 2026-12-23, checkout `f13abee6`
**Files analyzed:** 29
**Analogs found:** 29 / 29

`X/` is `extensions/pi-claude-marketplace/`. The converter design is in `15-RESEARCH.md` ("Code Examples"). This file does not repeat it. Line numbers move as you edit: search for the quoted text.

## File Classification

| New/Modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `X/domain/name.ts` | utility | transform | `generatedAgentName`, same file :599 | exact |
| `X/bridges/agents/types.ts` | model | transform | the other `?: string` fields, same file :26 | exact |
| `X/bridges/agents/convert.ts` | service | transform | `optionalThinking`, `toolsFields`, same file | exact |
| `X/bridges/agents/frontmatter.ts` | service | transform | the `provenance:` block, same file :480 | exact |
| `X/domain/fork-agent.ts` (comment only) | utility | transform | its own list of left-out fields, :200-207 | exact |
| `test/domain/name.test.ts` | test | transform | `generatedAgentName` cases, :1407-1540 | exact |
| `test/bridges/agents/convert.test.ts` | test | transform | :60-110, :1011-1043 | exact |
| `test/bridges/agents/frontmatter.test.ts` | test | transform | :405-445 | exact |
| `test/bridges/agents/grant-forms.test.ts` | test | transform | :44-110 | exact |
| `test/domain/fork-agent.test.ts` (optional) | test | transform | `pluginAgentCopy` cases | exact |
| `features/agent/invocation.feature` | test | event-driven | :221, :305, :375; `project-trust.feature:65` | exact |
| `features/agent/frontmatter.feature` | test | request-response | :280 (reinstall), :632 (dropped fields) | exact |
| `features/step_definitions/agent/runs.steps.ts` | test | event-driven | the body step, same file :58 | exact |
| `docs/agents-compatibility.md` (new) | doc | none | `docs/skills-commands-compatibility.md` | role-match |
| `docs/research/claude-agent-memory.md` (new) | doc | none | `docs/research/claude-prompt-hooks.md` | exact |
| `docs/skills-commands-compatibility.md` | doc | none | its own rows | exact |
| `docs/prd/pi-claude-marketplace-prd.md` | doc | none | `background:` item, :473 | exact |
| `docs/competitive-analysis/{README,pi-code,pi-code-areas}.md` | doc | none | their own rows | exact |
| `README.md`, `README.es.md` | doc | none | the workflows bullet | exact |
| `CHANGELOG.md` | doc | none | sub-bullets of the first unreleased entry | exact |
| `.agents/skills/analyze-dependency-releases/SKILL.md` | config | none | the `pi-subagents` row, :65 | exact |
| `.planning/PROJECT.md` | record | none | D-RG13-02 row, :3081 | exact |
| `.planning/BACKLOG.md` | record | none | a "Narrowed" entry (:5254) | exact |
| `.planning/upstream/pi-subagents-delegation-limits.md` | record | none | itself | exact |
| `.planning/upstream/pi-subagents-local-agent-memory.md` (new) | record | none | `pi-subagents-hook-lifecycle.md` | exact |
| `.planning/upstream/pi-subagents-agent-worktree-default.md` (new) | record | none | `pi-subagents-hook-lifecycle.md` | exact |

## 1. Readers that compile clean when missed

### Must change

| Place | Why nothing complains |
|---|---|
| `X/bridges/agents/types.ts:26-36` `RawAgentFrontmatter` | It has `readonly [extra: string]: unknown`. Without the new field, `raw.memory` still compiles, as `unknown`. |
| `X/bridges/agents/frontmatter.ts:407` `emitGeneratedAgentFrontmatter` | It reads fields one by one. A `memory` member in `GeneratedFrontmatterFields` that no `if` writes gives a file with the added tools and no memory. Only a test shows it. |
| `X/bridges/agents/convert.ts:974` the `emitted` object | `memory` is optional, so leaving it out compiles. |
| `X/bridges/agents/convert.ts:940-947` the dropped list | A plain loop over `Object.keys(raw)`. Without the exception, a working `memory` is still reported as dropped. |
| `X/bridges/agents/convert.ts:391` `mapTools`, early return | `rawTools === undefined` or `*` returns through `omittedToolMapping` first. The added names must not reach that branch. |

`emitted` feeds both writers, so one edit covers the file and the stored block (`convert.ts:996` and `:1006`):

```ts
const fileContent = emitGeneratedAgentFile({ ...emitted, body: ... });
// ...
frontmatter: emitGeneratedAgentFrontmatter(emitted),
```

Put `memory` in `emitted.frontmatter`. Do not add it to `ConvertedAgent`: nothing reads it there.

The conditional-spread form to copy (`convert.ts:984`):

```ts
...((backgroundForMcp || isTrueBackground(raw.background)) && { async: true }),
```

The optional-line form to copy (`frontmatter.ts`, end of the scalar lines). Add the memory lines right after it:

```ts
if (frontmatter.async !== undefined) {
  lines.push(`async: ${frontmatter.async ? "true" : "false"}`);
}
```

The import line to extend is `convert.ts:17`: `import { declaredAgentName, generatedMcpServerKey } from "../../domain/name.ts";`. The type import is `:33`: `import type { GeneratedToolsFields } from "./frontmatter.ts";`.

### Comments that go stale

- `convert.ts:1132-1134`: "`memory`, `maxTurns`, `isolation`, ... stay in the generic line".
- `frontmatter.ts:370-383`: the field order list. Add `memory` after `async`.
- `X/domain/fork-agent.ts:200-207`: "The copy leaves out `name` and `aliases` ..., and `advertise`, `async`, and `provenance`, which a runtime definition does not take." Add `memory` (D-RG15-01). The research does not list this one. A comment-only edit of this file still makes the commit hook run its pair.

### Checked, no change

| Reader | What it does |
|---|---|
| `X/bridges/agents/grant-forms.ts:48-69` | Calls `convertAgent` for the file's form and `convertAgentForm` for the other, on one input. `storedForm` copies `agent.frontmatter` as text. |
| `X/persistence/agents-index-schema.ts:48-65` | `droppedFields: Type.Array(Type.String())`; the block is inside the stored `frontmatter` text. |
| `X/bridges/agents/stage.ts:250` | Copies `droppedFields` to the index row. No production code reads it back. |
| `X/bridges/agents/stage.ts:305-308` | Prints `[<agent>] dropped fields: ...`, minus `GUIDED_DROPPED_FIELDS`. Do not add `memory` to that table. |
| `X/bridges/agents/grant-rewrite.ts:346` | The session-start swap. It replaces one stored text with the other. |
| `X/bridges/agents/marker.ts:31` | Whole-file substring check for `generatedBy: pi-claude-marketplace`. |
| `X/bridges/agents/discover.ts:157` | `readAgentFrontmatter` turns every value into text. `memory: [project]` arrives as `project`. |
| `X/orchestrators/fork/plugin-agent.ts:113` | `parseFrontmatter`, then `pluginAgentCopy`, which picks known fields. `toolFields` copies the added tools. |
| `X/orchestrators/plugin/info.ts:1361` | `discoverPluginAgents`, for the names in workflow notes only. |
| `X/orchestrators/plugin/{update-swap,reinstall-flow,install-outcome}.ts` | Go through `stage.ts`. None reads an agent field. |
| `X/bridges/hooks/agent-delegation.ts:173` | Builds the runtime agent of an `agent` hook. It reads no generated file. |

### Tests and fixtures that compare or hold a whole generated file

All stay valid, because the block appears only for `memory: user` or `memory: project`. None needs an edit.

- `test/bridges/agents/{convert,frontmatter,grant-forms,stage,grant-rewrite,unstage,target-check,marker}.test.ts` and `test/bridges/agents/agent-grant-seeds.ts`
- `test/orchestrators/plugin/{reinstall-flow,update-swap,install-flow-ledger}.test.ts`
- `test/orchestrators/reset/{sweep,sweep-removals}.test.ts`, `test/orchestrators/reset/legacy/agent-marker.test.ts`
- `test/orchestrators/fork/{run-fork,plugin-agent}.test.ts`, `test/domain/fork-agent.test.ts`
- `test/architecture/markers-snapshot.test.ts`, `test/integration/provenance-invisibility.test.ts`
- `features/agent/{frontmatter,options}.feature`, `features/mcp-server/agent-grants.feature`, and `features/step_definitions/mcp-server/agent-grants.steps.ts:74-103` (`grantBlock`)
- `test/live-uat/`: no script reads an agent file.

Exactly one existing expectation changes: `features/agent/frontmatter.feature:632-656`.

## 2. Unit test patterns

- **`name.test.ts`**: table loops with `// arrange`, `// act`, `// assert` (:1495-1507): `const agentName = generatedAgentName("demo", "security", folders);` then `assert.strictEqual(agentName, expectedAgentName);`.
- **`convert.test.ts`**: `expectedMcpAgentFile({...})` (:78) builds a whole expected file; dropped-field cases assert `assert.deepStrictEqual(agent.droppedFields, [field])` (:147). Give each row of the research's Q1 table one case.
- **`frontmatter.test.ts`**: whole text through `assert.strictEqual(agentFile, expectedAgentFile)` with an input literal of `frontmatter`, `provenance`, and `body` (:411-443).
- **`grant-forms.test.ts`**: `expectedFrontmatter({...})` (:45) has a slot for `async` between `advertise` and `provenance`. Add an optional memory slot after it, in the same way.

## 3. Cucumber patterns

### S1, a child writes a note and the next child reads it

**Setup analog: `features/agent/project-trust.feature:65-85`.** Use this one for project memory. It installs in the project scope, so `.pi` exists, and it starts a new session where the other scenarios reload:

```gherkin
    Given the project holds a pi settings file
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    ...
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
```

**The agent.** The agents table makes each extra column a frontmatter key and leaves an empty cell out (`features/lib/agent-files.ts`, `readAgentFileRows`), so a `memory` column needs no new step:

```gherkin
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description       | tools | memory  | body             |
      | keeper.md | keeper | Keeps the notes.  | Grep  | project | Answer the task. |
```

**The script.** Rows run in the order of model calls, the children's included (analog: `invocation.feature:320-328`, where a child's own tool row follows the parent's). `the scripted model plays these steps` expands `{project dir}` and `{agent dir}` in each cell (`model.steps.ts:643-651`; used at `features/skill/fork.feature:481`):

```gherkin
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                                                       |
      |                      | subagent | {"agent":"demo:keeper","task":"Save a note.","async":false}                                     |
      |                      | write    | {"path":"{project dir}/.pi/agent-memory/demo-keeper/MEMORY.md","content":"The build uses npm."} |
      | The note is saved.   |          |                                                                                                 |
      |                      | subagent | {"agent":"demo:keeper","task":"Say what you know.","async":false}                               |
      | The build uses npm.  |          |                                                                                                 |
      | The keeper answered. |          |                                                                                                 |
```

Model calls: 1 parent, 2 and 3 first child, 4 parent, 5 second child, 6 parent. So the new step reads call 5.

- No existing scenario starts two foreground children one after the other in one turn. The pieces all exist. `invocation.feature:305` nests them instead.
- Write no `\n` in a `content` value. Gherkin turns `\n` in a cell into a line break, and the JSON then fails to parse.
- The child's write row reads `write returned: Successfully wrote to {project dir}/...` (`features/hook/tool-use.feature:1415`).
- A `Then` for the file on disk exists: `the project directory holds the file {string} with the text {string}` (`features/step_definitions/plugin/packages.steps.ts:186`). It covers the project only.

**S2** is the same with the user scope, `memory: user`, `{agent dir}/agent-memory/demo-keeper/MEMORY.md`, and the setup of `invocation.feature:221-235` (`added to the user scope`, `--scope user`, `the user has reloaded pi`).

### S3, the tools the child is offered

Analog: `invocation.feature:240-244`. The table compares in the order Pi offers the tools, so take the order from a run:

```gherkin
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool |
      | read |
      | bash |
```

It sees only `read, bash, edit, write, grep, find, ls, subagent` (`AGENT_NAMEABLE_TOOLS`, `runs.steps.ts:26`).

### The new step in `runs.steps.ts`

Copy the body step (:58-79). It reads a file, takes the prompt of a numbered call, and counts:

```ts
    const { systemPrompt } = numberedModelCall(this.requireTurn().logs, number);
    assert.strictEqual(
      occurrences(systemPrompt, body),
      1,
      `the system prompt of model call ${number} does not hold the agent body once:\n${systemPrompt}`,
    );
```

- `occurrences` (:52), `numberedModelCall`, and `projectTokens` are already there. For the path cell, import `expandTokens` as `listing.steps.ts` does.
- pi-subagents may name the path more than once in its text. Run it before you require exactly one; "at least once" is the safe rule for the path, and "once" fits the note.
- Put a comment above it with D-RG15-01, and say that pi-subagents' own words go unstated, as the file header does.
- The step reads the last turn only. S1 must do both runs in one turn, or read the second turn.

### S5, an agent of an earlier install, then a reinstall

Analog: `frontmatter.feature:280-370`, "An installed ordinary agent adopts the delegated preference on reinstall". The order: publish the agent, install, replace the staged file, `When the user reloads pi`, `Then the session reports no results`, `When the user runs "/claude:plugin reinstall demo@fixtures --scope user"`, compare the whole file.

```gherkin
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:plain
      ...
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
```

- Write `droppedFields:` with `    - memory` in the earlier text, and `droppedFields: []` in the text after the reinstall.
- The step replaces the file only. The index row still holds the new forms. An index row of an earlier release has its own fixture (`agent-grants.steps.ts`, `EarlierIndexRow`), which this scenario does not need.
- Expected after the reinstall, between `advertise: true` and `provenance:`: `memory:`, `  scope: user`, `  path: demo-plain`.
- The result rows are at :349-356: `kind cascade`, `severity info`, `needs reload true`, status `reinstalled`.

### S4 and S6, the dropped line

S6 edits `frontmatter.feature:648-650`. Today:

```gherkin
      | ... | observeSubagents | memory | maxTurns | body                |
      | ... | true             | user   | 5        | Help with the task. |
```

and the diagnostic row ends `[helper] dropped fields: memory, maxTurns`. Replace the two columns with `maxTurns` = `5` and `isolation` = `worktree`. The row ends `[helper] dropped fields: maxTurns, isolation`. "5 staging warnings" stays.

S4 uses an install. The Given form for a setup install that warns is `the user has run "...", which warned` (:641). For an install that a `When` runs, copy the result tables of :845 ("Installing an agent whose frontmatter cannot be parsed reports the agent").

Tags: none. Keep the table cells aligned. `npm run check:features` runs in the static checks.

## 4. Document patterns

### `docs/agents-compatibility.md` (new)

Analog: `docs/skills-commands-compatibility.md:1-8` for the opening. Title, one sentence on what the page compares, the legend, one sentence on the sources of each column:

```markdown
# Skill and command compatibility

Feature-by-feature comparison of how Claude Code runs a plugin's skills and commands against how the Pi-Claude bridge runs them in Pi.

Legend: `✓` supported, `✗` not supported, `⚠` partial (see notes), `--` not stated by the sources read.
```

- Table form: `| Field or behavior | Claude Code | Pi | Notes |` (`docs/workflows-compatibility.md:30`).
- Dropped fields: a short bullet list with a reason and an ID each, as in `docs/mcp-compatibility.md:332-344`.
- Differences: bullets that end with `Reason: Pi gap.` or an ID (`skills-commands-compatibility.md:177`).
- Name the scenario behind a claim by its feature file (`skills-commands-compatibility.md` and `hooks-compatibility.md:1043`).
- End with `## Further reading`, one bullet per link: `- [Claude Code forked skills](research/claude-forked-skills.md) -- the evidence for ...`.
- Do not copy the length of the workflows page. The decision asks for one short page.

Also add the new page to the `pi-subagents` row of `.agents/skills/analyze-dependency-releases/SKILL.md:65`, which lists the documents to recheck for each companion. The research does not list this file. Without it, a pi-subagents release that adds a `local` scope leaves the page out of date.

### `docs/research/claude-agent-memory.md` (new)

Analog: `docs/research/claude-prompt-hooks.md`. Its sections, in order:

1. An opening paragraph of four or five plain sentences with the main findings.
2. `## Sources and method`: the date and the exact versions, then one bullet for each evidence tag (`[docs]`, `[probe]`, `[pi-probe]`, `[repo]`, `[assumed]`), the confidence, the isolation (`unshare`, `env -i`, temporary `HOME`), and the command.
3. One section for each program, with tables of input and outcome. Each paragraph starts with its tag.
4. `## Extension decisions pending maintainer review`, one bullet per decision ID, with a link to `../../.planning/PROJECT.md#key-decisions`.
5. `## Not verified`.

Two Claude Code versions apply here: 2.1.348 (probe) and 2.1.357 (runs). State which result came from which.

### `.planning/upstream/` drafts

Analog: `pi-subagents-hook-lifecycle.md`, 27 lines. Same frame as `pi-subagents-delegation-limits.md`:

```markdown
# pi-subagents guard and hook lifecycle

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG13-01 and D-RG13-04](../PROJECT.md). Nothing sent.

## What the user sees

## Proposed companion contract

## Isolated reproduction
```

- "What the user sees" gives Claude Code's behavior, the companion's, and what the extension does today.
- The contract is a list of testable rules, with the refusal case in each.
- The reproduction names Pi 1.9.1, the cached companion, a temporary home, Pi directory, and project, no network, `PI_OFFLINE=1`, a faux provider, and a process timeout, then numbered steps with the observed result.
- For the turn limit, extend `pi-subagents-delegation-limits.md`. Its first line already says "Phase 15 shares the request for `maxTurns`." and its rule 1 defines the count. Add a section for the agent file that points at rule 1, and add D-RG15-03 to the ID list.

### `.planning/PROJECT.md` rows

Analog: D-RG13-02, :3081. The `| Decision | Rationale | Outcome |` table starts at :3078. D-RG13-04 (:3083) is directly followed by D-PS-01. Put the new rows after the last D-RG row there, before D-PS-01. Phase 14 may add rows first.

```markdown
| **D-RG13-02 (runtime-gaps, Phase 13, settled autonomously, pending the maintainer's review, HTYP-06, R3)** Use a 60-second default ... | Claude Code stopped after 50 assistant turns. pi-subagents 0.89.2 has no such bound. ... See [agent hook evidence](../docs/research/claude-agent-hooks.md). Reversible when the companion supports a hard turn limit. | -- Locked (settled autonomously 2026-12-22, pending the maintainer's review) |
```

D-RG15-01 changes what D-CF4-05 deferred, so name it as amended in that row.

### `.planning/BACKLOG.md`, AGTMEM-01 (:4730)

Today it is two sentences: "Deferred by component-features Phase 4 (D-CF4-05). Map an agent's `memory` onto pi-subagents' `memory`. It needs a per-agent path and a `local` scope that pi-subagents lacks."

A closed entry strikes the heading and puts the closing line first (`AGTCHILD-01`, just below it):

```markdown
## ~~AGTCHILD-01: a `PI_SUBAGENT_CHILD` guard for the load-time reconcile~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: done by D-MB-12. ... Original report follows.
```

AGTMEM-01 stays open for `local`, so use the narrowed form (:5254) and keep the heading: `Narrowed <date> (runtime-gaps, Phase 15, D-RG15-01, D-RG15-02): ...`. Say what works, name the scenario file, say what stays open, and point at the draft. The closing words of a drafted entry are in SAGAP-01 (:5800): `Drafted only; nothing sent (D-RG-02).`

### README bullets

`README.md:31`: `- Agents. Requires [pi-subagents](https://pi.dev/packages/pi-subagents).`
`README.es.md:31`: `- Agentes. Requiere [pi-subagents](https://pi.dev/packages/pi-subagents).`

Append the sentence that the workflows bullets use:

- English: `For more information, see [Workflow compatibility](docs/workflows-compatibility.md).` becomes `For more information, see [Agent compatibility](docs/agents-compatibility.md).`
- Spanish: `Para más información, consulta [Compatibilidad de workflows](docs/workflows-compatibility.md).` becomes `Para más información, consulta [Compatibilidad de agentes](docs/agents-compatibility.md).`

### CHANGELOG

One sub-bullet under the first unreleased entry, in the form `<thing> now <does>`, for example its neighbor: ``- A skill or command with `context: fork` now runs in a pi-subagents child.`` The parent bullet already gives the reinstall step.

### Other documents

- PRD `:473`: `- `background:` -- ... (D-CF4-05).` Add a `memory:` item in the same form. AG-11 is `:454`.
- `docs/competitive-analysis/pi-code-areas.md:119`: `| memory | Yes, a store ... | Dropped (AGTMEM-01) | pi-code |`. Lines :118 and :120 (`maxTurns`, `isolation`) stay. Line :130 names all three.
- `docs/competitive-analysis/README.md:82`, `pi-code.md:91` and `:164`: remove `memory`.
- `docs/skills-commands-compatibility.md:328`: `agent: <plugin>:<agent>` "gets a copy of the plugin agent's generated file". Add that the copy has no memory. The table row is :470.

## Shared Patterns

- **Comments** cite decision IDs (`D-RG15-01`) and say why. No phase or plan number in code.
- **Exports** need a return type. A helper that one module uses stays private. `agentMemoryPath` and the `GeneratedMemoryField` type cross a module, so they are exported.
- **Optional members**: `exactOptionalPropertyTypes` is on, so spread a member in. Never assign `undefined`.
- **Error handling**: none is added. `generatedAgentName` has already refused an unsafe name before the converter runs, so `agentMemoryPath` needs no second check.
- **Commit scope**: `convert.ts`, `frontmatter.ts`, their tests, and the edited scenario at `frontmatter.feature:632` go into one commit.

## No Analog Found

None. The only new combination is two foreground children in one scripted turn (S1).

## Metadata

**Pattern extraction date:** 2026-12-23
**Not run:** no test and no scenario. The S1 script is composed from existing pieces.
