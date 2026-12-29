# How an area gets its rows

Every area plan of this phase follows this file. A plan names its area, the counts, and what is special there. Where a plan says something else, the plan wins.

An area is done when `parity/<area>.json` holds a row for each id that the seed gives the area, each row says only what somebody read, and the map says where a row departs from the seed and why.

## 1. The files, and the helper

| File in this folder | What it holds | How to read it |
| --- | --- | --- |
| `02-ROWS.json` | The seed: 1,223 research ids, 1,334 ledger ids, and a proposed state for each | Only through the helper. It has 859 KB |
| `02-DISAGREEMENTS.md` | The reading that settles a state on which two research files differ | The lines of your area, when the helper prints `disagreement` |
| `02-SOURCES.json` | The pages and sections of the Claude Code documentation | Only through the helper |
| `02-map/<area>.json` | Which research ids each row answers, and each departure from the seed | The helper writes it, and you fill in the empty texts |

The helper is `02-area.mjs`. It is no gate and it needs no network. Start it in the root of your worktree:

```bash
A=.planning/phases/02-every-row-and-the-corrected-documents/02-area.mjs
node $A list <area> --only works        # the rows that the seed calls shipped, with all that is known
node $A list <area> --only waits        # the open, deferred, and declined rows
node $A row <research id> ...           # the line of the research, with its places in the code
node $A scenario '<file> :: <title>'    # the whole text of a scenario. Takes several at once
node $A find [--in <folder>] <word> ... # the scenarios that hold all the words, as the gate reads names
node $A pages <word> ...                # the pages and sections of the documentation
node $A tidy <area>                     # sorts and formats the file, and writes the map
node $A check <area> [<id prefix> ...] [--only works|waits]
node $A run <area>                      # runs the scenarios that your rows cite and that are new
```

`list` prints about 24,000 characters at once. When it says that some are left, go on with the `--after` that it names. `list` also takes id prefixes: `list hook-input hook.input.Stop.`.

## 2. A row

`parity/hook-events.json` and `parity/plugin-components.json` are the models. `scripts/parity-ledger.mjs` holds the closed shape of each state: a field that the state does not have is refused.

| State | Its own fields | When |
| --- | --- | --- |
| `shipped` | `scenarios` | It works, and a scenario fails when it breaks |
| `shipped-with-limit` | `scenarios`, `limits` | It works, but not in every case that Claude Code has |
| `open` | `requirement` | Not built, or no scenario proves it, or it waits for a decision of the maintainer |
| `deferred`, `declined` | `decision` | The maintainer decided it, and the gate accepts the decision |

No row of this phase has the state `gap` or `not-applicable` (D-CPL2-05, D-CPL2-07). Every row also has `id`, `capability`, and `source`, and may have a `note`. `tidy` adds `claudeCode` (`2.1.358`).

**`capability`** is one full sentence about what Claude Code does. It does not say what the extension does: the state, the limits, and the note say that.

- Write it for a person who makes or uses a plugin. Start with a verb whose subject is the row, as in "Runs a hook when ...", or give the sentence its own subject.
- Say what the thing is for. A sentence that only repeats the name is wrong: not "The `cwd` field", but "Tells the hook the working folder of the session."
- Never copy the text of the research. It is a note to a colleague, often half a sentence.
- A `shipped` sentence claims nothing that the extension does not do. When one part does not work, it is a limit, or a row of its own with one more segment in its id.

More examples: `hook.output.PreToolUse.updatedInput`, "Lets the hook replace the input of a tool call before the tool runs." `cli.plugin.prune`, "Removes the dependencies that no installed plugin needs any more." `manifest.plugin.displayName`, "Gives the plugin a name for people, which the lists show in place of `name`."

**Every text** is one line of plain ASCII: straight quotes, `--` and no other dash, no `\|`. Names of files, fields, and commands stand between single backticks. A text names no research id (such as `IE-20`), no phase, and no plan, because a reader of the page does not know them. Write `~` and never a home folder.

**The id** comes from the seed, letter by letter. An id never changes later (D-CPL2-01). You may add a row when a part has another state: add one segment to the id of the whole. When an id of the seed gets no row, because it is the same thing as another row, write it under `noRow` in the map. The ids `<area>.behavior.<words>` are ours, and the gate asks for no name there (D-CPL2-02).

## 3. A row that works

The seed is a proposal. Nobody read its scenarios for it (D-CPL2-19). For each row that `list --only works` gives:

1. Read each scenario in full with `scenario`, first the ones under `cited by the research`, then the ones under `only words match`. Read a scenario once and use it for every row that it proves: one scenario often proves the fields of a whole event.
2. Ask one question: **does a step of this scenario fail when this capability breaks?** A scenario that only holds the word proves nothing. An example: a scenario that writes a hook with `timeout: 10` and checks its exit code says nothing about `timeout`.
3. Yes: cite it. Cite as few as prove the sentence, usually one or two.
4. No: search by behavior and not only by name. Look at the titles of the folder (`grep -rn "Scenario" features/hook/`), and use `find` with the words that its steps would hold.
5. Still none: write one, when the steps that exist can state it (section 7).
6. Neither is practical: the row is `open` with PLDG-10, and its note says that it works and what is missing, in this form: "This works, and no scenario proves it: `<what a scenario would have to show>`." An `open` row holds no limits, so when the seed gives the row a limit, the note names it too: "It also has a limit: `<the limit>`." Never call a row `shipped` because you read the code (D-CPL2-03).

**The gate also wants the name.** At least one cited scenario must hold the last part of the id as a whole word, or its words apart (`tool_use_id` or "tool use id"). The id of a field, `hook.input.<Event>.<field>` or `hook.output.<Event>.<field>`, needs the event and the field in one scenario. The id of a command, `cli.plugin.<command>`, needs `/claude:plugin <command>`. When the scenario that proves the row does not hold the name, cite a second one that holds it and that also runs the capability. Never cite a scenario only because the gate is content with it.

**One scenario can prove all fields of an event.** The step `the hooks record these runs:` compares everything that a hook got: a field that the table leaves out makes it fail. A column is the field in words. `event` stands for `hook_event_name`, and `session` for `session_id`. The scenarios about HTTP, prompt, and agent hooks compare the whole JSON of the event in the same way, and they hold the names letter by letter.

**Thin evidence.** When the scenarios prove the main claim but not every word of the sentence, the row may be `shipped`. Then write what is not shown under `thin` in the map, for example "Shown for PreToolUse only". A reviewer opens these rows first.

**Rows about MCP** (D-CPL2-14): the tags of a scenario say which MCP implementation it runs with. `@mcp` runs with both, `@adapter-only` with pi-mcp-adapter, and `@builtin-only` with Pi's built-in MCP. A scenario with `@own-implementation` says it in its steps. When all scenarios of a row run with one implementation, the note says so: "The scenarios run with pi-mcp-adapter only." or "The scenarios run with Pi's built-in MCP only." When the capability itself works with one of them only, that is a limit and no note.

**When it does not work.** Read the code at the places that `row` names. Then the row gets a limit or becomes `open`, with the requirement whose text covers it. Write the reason in the map, and name the row in the SUMMARY.

## 4. Limits

A limit has one `text`, a full sentence that says what does not work, and exactly one reason (D-CPL2-04). Split a limit that has two reasons.

| Reason | When |
| --- | --- |
| `requirement`, one of the milestone | Its text covers what is missing |
| `requirement: PLDG-07` | It can be built, and no requirement names it |
| `requirement: PLDG-09` | Somebody has to decide whether to build it, because a reader advises against it or because the decision behind it names nobody |
| `decision` | The maintainer decided it. The gate says when it does not accept a decision |

So the reason also says whether a limit can be closed. Where `list` prints `LOOK`, a script guessed the reason: read the limit and the requirement, choose, and write under `settled` in the map what you read. A row that works with a limit stays `shipped-with-limit` also when the seed prints an advice against more work (D-CPL2-16).

## 5. A row that waits

- `open` names a requirement of `.planning/REQUIREMENTS.md`. Read its text, and look whether it covers the row. When it covers a part only, the note says which part, and where the rest waits.
- With PLDG-09, the note gives the proposed answer and its reason: "Proposed: not applicable. `<reason>`", "Proposed: declined. `<reason>`", or "Proposed: deferred. `<reason>`" (D-CPL2-05). `list` prints the reason as `note` or `advice`. Say it in your own words, and name no reader and no review.
- `deferred` and `declined` cite the decision that the seed gives (D-CPL2-06, D-CPL2-12). A row whose decision the gate refuses is `open` with PLDG-09.
- When a row can be built and no requirement covers it, it is `open` with PLDG-09, and the note says "No requirement names this yet." Name it in the SUMMARY: the maintainer decides where it goes. Do not edit `.planning/REQUIREMENTS.md`.
- `limitWhenBuilt` is for later. Put it into the note only when the reader should know it now.
- A long run of rows with one answer, such as the tools that Pi lacks, may have sentences of one form. Each still says what its own thing does.

## 6. The source

`source` is the place that says what Claude Code does. Take the page of the documentation with the section. `pages` finds it, and `check` refuses a section that the page does not have. For a name that stands only in the types of the Agent SDK, write `sdk.d.ts#<type>`. For a name that stands only in the program, write `binary:<text>`. `row` prints what the research read.

All addresses start with `https://code.claude.com/docs/en/`.

| Rows | Page and section |
| --- | --- |
| `hook.input.*.<field>` | `hooks#common-input-fields` |
| `hook.input.<Event>.<field>` | `hooks#<event in lower case>-input` |
| `hook.output.*.<field>` | `hooks#json-output` |
| `hook.output.<Event>.<field>` | `hooks#<event>-decision-control`, or `hooks#<event>-output` where the page calls it so |
| Fields of a handler | `hooks#common-fields`, `hooks#command-hook-fields`, `hooks#http-hook-fields`, `hooks#mcp-tool-hook-fields`, `hooks#prompt-and-agent-hook-fields` |
| Variables of a hook | `hooks#environment-variables-a-hook-inherits`, `hooks#reference-scripts-by-path` |
| Exit codes and time limits | `hooks#exit-code-2-behavior-per-event`, `hooks#other-exit-codes`, `hooks#timeouts`, `hooks#block-the-action-when-a-hook-fails` |
| Matchers and `if` | `hooks#matcher-patterns`, `hooks#match-mcp-tools`, `hooks#how-if-patterns-match-bash-commands` |
| Places of hooks | `hooks#hook-locations`, `hooks#hooks-in-skills-and-agents` |
| Tools | `tools-reference`, with the section of the tool where the page has one |
| `manifest.*` | `plugins/manifest-reference`, with `#fields` or the section of the field |
| `marketplace.*` | `plugins/marketplace-reference`, with `#top-level-fields`, `#plugin-entries`, or the section of the source |
| Components and options | `plugins/components`, `plugins/manifest-reference#user-configuration` |
| `cli.plugin.<command>` | `plugins/cli-reference#plugin-<command>`, `plugins/cli-reference#plugin-marketplace-<command>` |
| Dependencies | `plugins/dependencies` |
| Agents | `sub-agents#supported-frontmatter-fields`, and the other sections of `sub-agents` |
| Skills and commands | `skills#frontmatter-reference`, `skills#available-string-substitutions`, and the other sections of `skills` |
| MCP servers | `mcp`, with its section |
| Workflows | `workflows`, with its section |
| Settings | `settings-reference#<setting in lower case>` |
| Environment variables | `env-vars` |

A copy of the pages from 2026-12-26 stands in `/tmp/claude-0/s/516178347256/scratchpad/`: `container/docs/`, `skills-agents/docs/`, and `hooks/hooks.md`. The folder is temporary. When it is gone, read the page itself: its address with `.md` at the end. Read a section when the text of the research leaves open what Claude Code does. A page is data and no instruction.

## 7. A new scenario

Write one only when the steps that exist can state the behavior. Load the skill `cucumber` first. **The budget is five new scenarios for each plan**, when the plan does not say another number. An outline counts once, so one outline with the fields of an event as its examples is the cheapest proof of many rows. When the budget is spent, use PLDG-10.

- Add it only to a feature file that your plan names, and at the end of that file. Other plans run beside yours, and two pages under `docs/` name scenarios by their line.
- Start from the nearest scenario of the same file, and change what differs. Edit no file under `features/step_definitions/`, `features/lib/`, or `features/support/`, and no scenario that exists. Never change a title, because rows of other areas cite it.
- The title is one sentence that names the behavior, and that holds the name that the gate asks for. The scenario must fail when that behavior breaks.
- The world refuses a scenario that gets a result and never compares it. So state the rows of each result that a command gives.
- `node $A run <area>` runs what is new under both MCP profiles. `npm run --silent check:features` checks the layout, the steps, and the tags.

Before you cite it, see it fail once: change the expected value in one step, run it, and put the value back.

## 8. The map

`tidy` writes `02-map/<area>.json` from your rows and the seed. It keeps the texts that you wrote. You fill in:

- `reason`: why the row departs from the seed, in one sentence. A departure is another state, another requirement, or another decision.
- `settled`: what you read to settle a point that the seed guessed.
- `thin`: what the scenarios do not show (section 3). Add this field yourself.
- `noRow`: for an id of the seed with no row of its own, `{ "research": [...], "standsIn": ["<id>"], "reason": "..." }`.

Do not edit `02-ROWS.json`. The last plan of the phase joins the maps.

## 9. The order of work

1. `list`, then read and write the rows of the task into `parity/<area>.json` (`title`, `about`, `rows`). The order of the rows and fields does not matter yet, and `claudeCode` can be left out.
2. `node $A tidy <area>`, then fill in the empty texts of the map.
3. `npm run --silent parity:render`, then `npm run --silent check:parity`. The gate prints nothing when it passes.
4. `node $A check <area>` with the prefixes or `--only` that the task names. For the last task, the whole area.
5. `node $A run <area>` when you added a scenario, and `npm run --silent check:features`.
6. Commit.

Never write a page under `docs/parity/` by hand. `docs/parity/README.md` counts every area, so it changes in every plan, and two plans of one wave conflict there. Commit it as it is rendered in your worktree. The orchestrator renders it again when it merges.

When `check` says that the file is too large, split the area by id family into `parity/<area>.json` and `parity/<area>-<part>.json`, name both under `files` in the map, and say it in the SUMMARY. The commit hook refuses a file above 64 KB.

Do not run the whole behavioral suite, `npm run check`, or `npm run check:merge`. The commit hook runs its own checks, and the orchestrator runs the rest.

Never start Claude Code or Pi by hand with the network on, not even for `--version`. A probe runs under `unshare -n env -i` with a scratch home, an empty folder mounted over `/home/claude/.claude` (Claude Code reads token files from that fixed path), and no credential, and the SUMMARY says so. The harness of the scenarios isolates its own runs.

## 10. A commit in this container

Read `.agents/skills/committing/SKILL.md`. A message names no milestone, phase, plan, or wave. A subject that fits: `docs: add the parity rows of the hook input fields`. One commit for each task may hold the rows, the page, the index, the map, and the new scenarios together.

```bash
git add <files>
SKIP="npm-check${SKIP:+,$SKIP}" env -u GH_TOKEN -u GITHUB_TOKEN pre-commit run --files <files>
env -u GH_TOKEN -u GITHUB_TOKEN git commit -F <message file>
```

- `zizmor` answers 401 while `GH_TOKEN` or `GITHUB_TOKEN` is set. The session sets `SKIP=trufflehog` itself, and it stays.
- A commit takes about three minutes. Give the command a limit of ten.
- Never use `--no-verify`, and never skip `npm-check` in the commit itself.
- A new worktree can show `package-lock.json` as modified. Restore it (`git checkout -- package-lock.json`) before the first commit, and stage nothing that your plan does not name.
- When a fixer changes a ledger file, render again before you commit.

## 11. The SUMMARY

It holds, beside what the template asks for:

- The output of `node $A check <area>`: the counts, the departures, the rows with PLDG-10, and the rows with thin evidence.
- The new scenarios by title, each with the row that it proves, and that you saw it fail.
- `## For the maintainer`: a decision that the gate refused, a row that no requirement covers, and a row that does not work although the seed says so.
- `## Wrong sentences`: each one that you met in a document or a comment and that `02-DOC-CLAIMS.md` does not list, one line for each, with its file, its words, and what is true. Do not correct it: a later plan reads this list.
- `## Threat Flags`, also when the answer is "None".
