# Phase 3: Release Check - Research

**Researched:** 2026-12-26
**Domain:** Extraction of names from TypeScript types and Markdown tables, compared with the parity ledger, in a scheduled GitHub workflow
**Confidence:** HIGH for the numbers of today's sources, MEDIUM for how the documentation pages will change

"Ran" means that a script of this research ran and gave the number. "Read" means that a person or model read the text. All scripts and downloads stand in `/tmp/claude-0/s/516178347256/scratchpad/ph3/`, called `$PH3` below. `$PH3/out/` holds the last prototypes. They are correct but not in the project's style, and a cleanup can remove them.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

#### Decision index

- **D-CPL3-01:** A red run is the whole signal.
- **D-CPL3-02:** What a red run asks of a person, and where the row of a later capability stands.
- **D-CPL3-03:** Two sources: the types of the Agent SDK and the tables of the documentation.
- **D-CPL3-04:** Names are compared in both directions, and each exception stands in a list with its reason.
- **D-CPL3-05:** The baseline holds the release that a person last handled.
- **D-CPL3-06:** A lost place in a source is a failure of its own kind.
- **D-CPL3-07:** Where the check runs, and where it does not.
- **D-CPL3-08:** Text from a download is data.

#### The signal (D-CPL3-01)

- The job has `contents: read` and nothing more. It opens no issue and no pull request. Its summary names each finding.
- An issue opened by a bot needs `issues: write`. The maintainer has not been asked for that, so it stays a question.

#### What a person does then (D-CPL3-02)

- A new name gets a row in the ledger. During this milestone the row is `open` and names a requirement that builds it, or PLDG-09.
- After the milestone, REQUIREMENTS.md is gone, so an `open` row has nothing to name. The proposal is an `open` row that names a BACKLOG ID, which the plain gate accepts and the closed gate refuses. That is a question for the maintainer, and Phase 24 builds the answer. This phase does not change the states of a row.
- The skill `claude-code-compat-research` gets the steps: read the summary, add or correct the rows, raise the baseline.

#### Sources (D-CPL3-03)

- `sdk.d.ts` of `@anthropic-ai/claude-agent-sdk`, read from its syntax tree: events, input and output fields, handler types and fields, the hook group, and marketplace sources.
- The reference tables of the documentation, as `.md` pages: frontmatter of skills and agents, the fields of `plugin.json` and of a marketplace, user configuration, channels, the variables, and the `plugin` commands. Follow redirects: without that, `curl -f` answers with exit 0 and no bytes.
- `package.json` of the SDK names the Claude Code version. The check fails when it is older than the newest `@anthropic-ai/claude-code`.
- Not read: the binary (no stable names), schemastore (old), and `claude plugin validate` (it would run downloaded code). CHANGELOG entries that name a plugin, a hook, a skill, an agent, MCP, or a workflow go into the summary for a person. They never turn the run red.

#### The comparison (D-CPL3-04)

- A family of ids is compared when a source lists it completely, such as `hook.event.*`. A name with no row and a row with no name both turn the run red.
- Many rows have no name in a source: a part of an event, a behavior, or a field that the binary alone shows. Phase 2 also gave some names another id, and `02-MAP.json` records why. Each such case is an entry of an exception list, with its reason. An entry that no longer applies is a finding, so the list cannot rot.
- `AgentDefinition` of the SDK (`sdk.agent.*`) is not compared, because it is the API of the SDK and not the frontmatter of a plugin. The script says so.
- Prefer one general rule (a row whose id holds a further part, a family marked as partial) to a long list of single exceptions.

#### The baseline (D-CPL3-05)

- A small JSON file holds the Claude Code version, the SDK version, and the date of the last reading. It cannot stand in `parity/`, because the gate refuses a file there that is no area. It stands beside the script under `scripts/`, with the exceptions.
- The check compares the text of each SDK type (type and comment) between the baseline and the newest release. A changed text of a name that the ledger holds turns the run red, until a person has read it and raised the baseline. Eleven and three names changed in the two spans that the research measured.
- A newer release with no difference is green, and the summary says that the baseline can be raised.

#### A lost place (D-CPL3-06)

- Each family has a floor. A missing anchor, a family below its floor, a page with no bytes, and an event with no input type are failures with their own words ("the check could not read ..."), apart from "the ledger lacks ...". The exit code is not zero in both cases.

#### Where it runs (D-CPL3-07)

- `npm run check:claude-code-release`, and `.github/workflows/canary-claude-code.yml` in the form of the other canaries: once a week at a minute that is not full, `workflow_dispatch`, and `pull_request` when the workflow, the script, or its data changes.
- It is no part of `npm run check`, `ci.yml`, or `publish.yml`, so an upstream change stops no pull request of others and no release.

#### Safety (D-CPL3-08)

- Nothing from a package runs: `npm pack --ignore-scripts` or the tarball of the registry, only `package/sdk.d.ts` and `package/package.json` are unpacked, and the TypeScript parser reads them.
- A name must match a strict pattern before it goes into the summary, and other text (a CHANGELOG line, a type) goes through an escape. Nothing from a download reaches a shell, an environment file, or a workflow command such as `::set-output`.
- `parity/` text never leaves the repository: the requests name no project and no person.

#### Proof

- Run over the real release: green. Trials with a scratch copy (`--root` or the same means as the ledger check): one event taken out of the ledger, one invented row, one name taken out of the source, an emptied page, a renamed anchor. The output goes into the SUMMARY. No planted fault is committed (project rule).
- Each capability that the first run finds and the ledger lacks gets a row before the phase ends.

### Claude's Discretion

- The split into modules, the form of the summary, the floors, and the fetch client.

### Deferred Ideas (OUT OF SCOPE)

- An issue opened by the job: a question for the maintainer.
- A BACKLOG ID on an `open` row after the milestone: Phase 24.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PLDG-04 | A scheduled check reads each new Claude Code release and turns red when the release has a capability that the ledger does not hold, or lacks one that the ledger holds. It fails when an extraction returns nothing. | Families, rules, and exceptions (below) make today's tree green after 12 new rows. Trials show red for each planted fault. Floors and "could not read" answer the last sentence. |
</phase_requirements>

## Summary

The design of ARCHITECTURE.md section 3 works. Both of its extractors ran without a change on SDK 0.3.358 and today's pages: 413 names from the SDK and 143 from the pages, exit 0. Each of these names (without the 18 `sdk.agent.*`) has a row. So the originally measured families have no miss.

The larger set of families that D-CPL3-04 asks for ("compared when a source lists it completely") has 28 families, and they cover 933 of the 1,337 rows. It finds **12 real misses**: nine options of the `plugin` commands, two fields of an output style, and one field of a dependency. With these 12 rows and 23 single exceptions, the comparison is green (ran). The ledger gate accepts the 12 rows after `npm run parity:render` (ran in a scratch copy).

The text comparison needs one correction. A field type such as `McpServerProvenance` is a named type, and the extractor of the appendix does not follow it. Without that step, five changes between 0.3.322 and 0.3.346 stay hidden.

**Primary recommendation:** Build one script with two helper modules and one JSON file, all under `scripts/`, with `fetch` and no new package. Compare a family only when each of its sources was read. Add the 12 rows in the same phase.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Read the registry and the pages | `scripts/claude-code-download.mjs` | - | The one place with the network, so a trial can replace it with a folder |
| Names from types and tables | `scripts/claude-code-names.mjs` | - | Pure functions from text to names |
| Families, comparison, summary, exit code | `scripts/check-claude-code-release.mjs` | - | The gate itself |
| Baseline and exceptions | `scripts/claude-code-release.json` | - | A person edits it. `parity/` refuses such a file |
| Rows | `parity/*.json` | `scripts/parity-ledger.mjs` (`readLedger`) | The loader and the row checks exist |
| Schedule | `.github/workflows/canary-claude-code.yml` | - | D-CPL3-07 |

Nothing under `extensions/` changes, so the phase has no user-visible behavior and needs no cucumber scenario.

## Standard Stack

| Tool | Version | Purpose | Status |
|------|---------|---------|--------|
| `typescript` | the present devDependency | Parse `sdk.d.ts`, scan its words | `scripts/parity-evidence.mjs` uses it in the same way (read) |
| Node `fetch`, `node:crypto`, `node:zlib`, `node:util` `parseArgs` | Node 24 | Download, sha512, gunzip, options | Ran on 24.24.0 |
| `typebox` | the present devDependency | Shape of the JSON file | As in `scripts/parity-ledger.mjs` |

**Fetch the tarball, do not run `npm pack`.** `fetch` gives a size limit, a timeout, and no npm settings or scripts. zizmor also has a rule against ad-hoc npm installs that `canary-pi.yml` must ignore (read). With `fetch`, the question does not come up.

## Package Legitimacy Audit

The phase installs no package. It downloads the tarball of `@anthropic-ai/claude-agent-sdk` as data, checks it against `dist.integrity`, and runs nothing from it.

**Packages removed due to [SLOP] verdict:** none. **Packages flagged as suspicious [SUS]:** none.

## The sources

All of this ran on 2026-12-26.

| Source | Fact |
|--------|------|
| `https://registry.npmjs.org/-/package/<name>/dist-tags` | SDK `latest` 0.3.358. `@anthropic-ai/claude-code`: `latest` and `next` 2.1.358, `stable` 2.1.352 |
| `https://registry.npmjs.org/<name>/<version>` | Holds `claudeCodeVersion`, `dist.tarball`, `dist.integrity` (sha512) |
| SDK tarball | 1,717,265 bytes. `package/sdk.d.ts` has about 705,000 bytes |
| SDK after `claude-code` | Over the 0.3 versions (189): median 0.5 minutes, longest 773 minutes |
| Pages under `https://code.claude.com/docs/en/` with `.md` | 200, `text/markdown; charset=utf-8`, 12 KB to 503 KB |
| `plugins-reference.md` (old address) | 308 to `plugins/manifest-reference.md` |
| A page that does not exist | 404 with a 531-byte Markdown body |

The version rule of D-CPL3-03 (red when the SDK is older than the newest `claude-code`) can therefore be red for some hours after a release. The message must say: "the SDK for <version> is not published yet, run the check again later". Compare with the tag `latest`, not `stable` or `next`.

## Architecture Patterns

### Data flow

```text
registry: dist-tags -> version JSON -> tarball -> sha512 -> 2 files of the tar
                                                              |
docs pages (.md) -> status, host, type, size                  v
        |                                        sdk.d.ts (newest)   sdk.d.ts (baseline)
        v                                              |        \       /
  tables by heading and column                    names, texts   changed texts
        |                                              |              |
        +------------> families (asks, knows) <--------+              |
                              |                                       |
 parity/*.json --> compare in both directions <-- exceptions (JSON)   |
                              |                                       |
      "could not read" / "no row" / "no name" / "stale exception" / "text changed"
                              |
           log + GITHUB_STEP_SUMMARY (escaped) + exit code      CHANGELOG -> summary only
```

### Files

```text
scripts/check-claude-code-release.mjs   # options, families, comparison, output
scripts/claude-code-download.mjs        # fetch, integrity, tar reader
scripts/claude-code-names.mjs           # SDK reader and table reader
scripts/claude-code-release.json        # baseline and exceptions
.github/workflows/canary-claude-code.yml
```

Options: `--root <folder>` for the ledger, as `check-parity-ledger.mjs` has it, and `--sources <folder>` that reads saved files in place of the network. The trials need the second one. `--save <folder>` is useful to fill it, but it is not required.

### Pattern 1: a family says what it asks for and what it knows

- `asks`: each of these names needs a row or an exception.
- `knows`: a row of the family needs one of these names, or an exception. `knows` holds `asks` and can hold more.
- A family with no `knows` is partial on the row side. A family with an empty `asks` is partial on the name side.

| Family | Source (page: heading, first column) | asks | rows | floor |
|--------|--------------------------------------|-----:|-----:|------:|
| `hook.event` | SDK `HOOK_EVENTS`; hooks: "Hook lifecycle", Event | 35 | 41 | 30 |
| `hook.input` | SDK `<Event>HookInput`, `BaseHookInput` as `*`; hooks: "Common input fields" as `*` | 187 | 197 | 160 |
| `hook.output` | SDK `<Event>HookSpecificOutput`, sync and async output; hooks: "JSON output" as `*` | 74 | 89 | 60 |
| `hook.type`, `hook.handler`, `hook.group` | SDK `Settings.hooks` | 5, 44, 2 | 7, 47, 2 | 5, 35, 2 |
| `hook.exit` | hooks: "Exit code 2 behavior per event", Hook event | 35 | 35 | 30 |
| `hook.notification` | hooks: "Notification", Matcher | 14 | 14 | 10 |
| `hook.matcher` | hooks: "Matcher patterns", Event; not the lines "tool name" and "no matcher support" | 20 | 24 | 18 |
| `hook.tool` (no row check) | tools-reference: any heading, Tool | 60 | 73 | 45 |
| `hook.variable`, `manifest.variable` | manifest-reference: "Environment variables", Variable | 3, 3 | 4, 3 | 3, 3 |
| `frontmatter.skill`, `frontmatter.command` | skills: "Frontmatter reference", Field (one table for both) | 20, 20 | 20, 20 | 15, 15 |
| `frontmatter.agent` | sub-agents: "Frontmatter reference", Field | 19 | 26 | 14 |
| `frontmatter.style` | output-styles: "Frontmatter reference", Field | 4 | 2 | 3 |
| `skill.variable` | skills: "Available string substitutions", names in capitals only | 7 | 8 | 6 |
| `manifest.plugin` | manifest-reference: "Fields", Field; plugins/dependencies: "Declare a dependency with a version constraint" as `dependencies.*` | 38 | 45 | 28 |
| `manifest.command`, `.userConfig`, `.channels` | manifest-reference: "`commands`", "User configuration", "Channels" | 6, 10, 3 | 6, 15, 3 | 5, 8, 3 |
| `marketplace.field` | marketplace-reference: "Top-level fields", Field | 12 | 12 | 9 |
| `marketplace.entry` | marketplace-reference: "Plugin entries", Field | 15 | 19 | 12 |
| `marketplace.source` | SDK `extraKnownMarketplaces`; marketplace-reference: "Plugin sources", Type | 50 | 50 | 40 |
| `cli.plugin` | cli-reference: `### plugin <command>` headings, "/plugin in a session", the Flag and Option tables | 61 | 54 | 48 |
| `setting.key` | settings-reference: "Settings index", topics "MCP", "Plugins and skills", "Hooks and automation"; names with a dot are parts | 39 | 47 | 35 |
| `env.var`, `hook.env` (no name check) | env-vars: "Variables", Variable | 0 | 45, 25 | page: 350 of 455 |

The counts ran. The floors are a proposal at about 70 to 90 percent of today's number, and all of it for the smallest families. A floor under a family is not enough where two sources feed it, so each table and each SDK anchor must also be found and hold at least one name.

**Not compared,** and the script says so: `sdk.agent.*` (D-CPL3-04), each `*.behavior.*`, `hook.if`, `mcp.*`, `workflow.*`, `cli.option`, `cli.command`, `manifest.settings`. No source lists them completely. The Field tables below single hook events repeat the SDK and also hold nested and common fields, so they add only noise.

**Why three families have one direction:** The env-vars page has 455 names, and the ledger holds only 70 rows for variables on purpose. The tools page does not list 13 tools that rows describe, such as `KillShell` and `Task`, because they are old or limited names.

### Pattern 2: general rules before single exceptions

1. **A part.** A row whose id continues a known name is a part of it: `hook.input.PostToolUse.tool_response.Agent`. This holds for every family but `cli.plugin`, where each option has its own docs line.
2. **A field of every event.** `hook.output.PostToolUse.continue` is known because `*.continue` is.
3. **One table for two families.** Commands take the table of skills.
4. **An entry can hold each manifest field.** `marketplace.entry` also knows the names of `manifest.plugin`.
5. **An option of a command that is not built.** It needs no row while the row of its command is not shipped. This covers 28 options of `init`, `eval`, `tag`, and `restore-set-aside`. When the command ships, the check asks for them.

Limit of rule 1: an invented part below a real name passes. The text comparison shows a real change there.

### Pattern 3: the exceptions for today's tree

This is the whole list, 23 ids, grouped by reason (the prototype holds the same data ungrouped). With it and the 12 rows, the check is green (ran).

```json
{
  "namesWithNoRow": [
    {"ids": ["cli.plugin.marketplace"], "why": "The bare command shows nothing. Each of its subcommands has a row."},
    {"ids": ["cli.plugin.marketplace.add.sparse"], "why": "The option stands in the rows of the source types.", "standsIn": ["marketplace.source.github.sparsePaths", "marketplace.source.git.sparsePaths"]},
    {"ids": ["cli.plugin.marketplace.add.claudeai"], "why": "The option stands in the row of its behavior.", "standsIn": ["marketplace.behavior.marketplace-on-claude-ai"]},
    {"ids": ["setting.key.hooks"], "why": "The key stands in the row of its behavior.", "standsIn": ["hook.behavior.hooks-of-user-settings"]}
  ],
  "rowsWithNoName": [
    { "why": "Only the binary names this field.", "ids": [
      "hook.output.PreToolUse.permissionDisplay", "hook.handler.command.rewakeMessage",
      "hook.handler.command.rewakeSummary", "frontmatter.agent.observer",
      "frontmatter.agent.observerMessage", "frontmatter.agent.observeSubagents",
      "frontmatter.agent.observeToolResults", "manifest.plugin.binaries",
      "manifest.plugin.syntaxHighlighting", "hook.env.CLAUDE_CODE_ENTRYPOINT",
      "hook.env.CLAUDE_CODE_SESSION_ATTENDED"
    ] },
    { "why": "Only the changelog names it.", "ids": [
      "manifest.plugin.optionalDependencies", "manifest.plugin.settings", "hook.env.AI_AGENT"
    ] },
    { "why": "The page of user configuration describes the reference in its text and in no table.", "ids": [
      "hook.variable.user_config", "skill.variable.user_config"
    ] },
    { "why": "Another page than the settings index describes the key.", "ids": [
      "setting.key.allowManagedModsOnly", "setting.key.autoUpdate", "setting.key.disabledMcpServers"
    ] }
  ]
}
```

An entry is stale, and a finding, when: the name has a row now, no source has the name any more, the row is gone, a source now has the name of the row, or an id in `standsIn` has no row. Both trials of this ran red. The reasons that name "only the binary" cannot be checked by the script. The `source` of the row says it: `binary:...` for all 11 (ran).

### Pattern 4: compare the texts of the types

Text of a name = its comment, `?`, the words of its type, and the text of each type of the file that it names, followed to the end. Take the words from the TypeScript scanner, not from `getText()`.

| Span | Names whose text changed | In the ledger | New names |
|------|----:|----:|-----------|
| 0.3.357 to 0.3.358 | 0 | 0 | 0 |
| 0.3.346 to 0.3.358 | 12 | 3 | 3, one of them a hook field (`UserPromptSubmit.attachments`) |
| 0.3.322 to 0.3.346 | 47 | 27 (15 hook and marketplace, 12 settings) | about 25 |

Rules that keep noise out, all ran:

- Drop white space, `;`, a leading `|`, a trailing `,`, and the `*` of a comment. Normalise the quotes of strings. A reprint of the file with other layout, tabs, and no semicolons gives 0 changes for 584 names.
- Report only names that the ledger holds. The other 9 and 20 are settings with no row.
- For `hook.group.hooks`, `hook.output.*.hookSpecificOutput`, `setting.key.hooks`, and `setting.key.extraKnownMarketplaces`, take only the comment. Their children are names of their own and would report twice.
- Compare the texts of a union as a sorted set, so a new order is no change. It did not occur in these spans.

CONTEXT.md says that eleven and three names changed in these spans. The three are confirmed. The eleven are 27 when named types are followed and settings with rows are counted (15 without settings).

Baseline side: download the baseline's tarball as well. Then the JSON file holds only two versions and a date, and no copied text. If both versions are equal, skip it.

### Anti-Patterns to Avoid

- **Compare a family whose source was not read.** The trial with a renamed `HOOK_EVENTS` gave 10 lines "could not read" and 311 false lines "no name". Skip such a family and say that it was skipped.
- **Drop unknown type forms.** The appendix code drops each type reference. Resolve them all but `BaseHookInput`, and throw on a form that is not known.
- **Take the first table below a heading.** Match the heading and the name of the first column.
- **Put the release version into the workflow as a shell value.** The script reads it itself.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Reading `sdk.d.ts` | Regular expressions | `ts.createSourceFile`, `ts.createScanner` | Nested types, comments, unions |
| Reading the ledger | A new loader | `readLedger(projectRoot)` of `scripts/parity-ledger.mjs` | It checks the shape too |
| gzip, sha512 | - | `node:zlib` (`maxOutputLength`), `node:crypto` | Built in |
| Retry library | A package | 10 lines (below) | No new dependency is allowed |

Hand-written on purpose: the tar reader (about 20 lines, two plain files of a known archive) and the table reader (17 lines, `$PH3/tools/tables.mjs`).

## Real misses: the rows that Phase 3 adds

The check finds these 12 (ran, and the docs text was read). Full JSON: `$PH3/out/new-rows.json`. All have `claudeCode` 2.1.358. CLI = `https://code.claude.com/docs/en/plugins/cli-reference`.

| Id | Docs text (short) | Row |
|----|-------------------|-----|
| `cli.plugin.uninstall.scope` | "Uninstall from scope: user, project, or local. Defaults to user" | `shipped`. uninstall.feature :: "Uninstalling an installed plugin reports it uninstalled from the chosen scope". The limit about the default is in the row `cli.plugin.uninstall` already |
| `cli.plugin.enable.scope` | "Scope to enable at ... Auto-detected when omitted" | `shipped`. enable.feature :: "Enabling in the project scope leaves the user scope unchanged", and the user twin |
| `cli.plugin.disable.scope` | "Scope to disable at ... Auto-detected when omitted" | `shipped`. disable.feature :: "Disabling in the project scope leaves the user scope unchanged", and the user twin |
| `cli.plugin.prune.scope` | "Prune at scope ... Defaults to user" | `shipped`. prune.feature :: "Pruning the project scope removes its dependency and changes no file of the user scope", "Pruning without a scope prunes the user scope alone" |
| `cli.plugin.marketplace.remove.scope` | "Remove the declaration from one settings scope ... Without it, ... from every scope" | `shipped`. marketplace/remove.feature :: "Removing a marketplace from the user scope keeps the marketplace updatable in the project scope". The limit is in the row of the command (D-MF-05) |
| `cli.plugin.update.scope` | "Scope to update: user, project, local, or managed. Auto-detected when omitted" | `open` PLDG-10. The option is parsed (`edge/handlers/plugin/update.ts`), but no scenario found shows that the other scope stays as it was |
| `cli.plugin.update.yes` | "Accept a changed install command from a command-source plugin, without the prompt" | `open` PLDG-09, proposed: not applicable, as `cli.plugin.install.yes` |
| `cli.plugin.update.accept-command` | "Accept the marketplace-declared command whose sha256 a previous --json run reported" | `open` PSRK-03, as `cli.plugin.install.accept-command` |
| `cli.plugin.uninstall.yes` | "Skip the --prune confirmation prompt" | `open` PLDG-09, proposed: not applicable, as `cli.plugin.prune.yes` |
| `frontmatter.style.name` | "Name of the output style ... Default: the file name" | `open` PKND-01, source `output-styles#frontmatter-reference` |
| `frontmatter.style.description` | "Description of the output style, shown in the /config picker" | `open` PKND-01, same source |
| `manifest.plugin.dependencies.marketplace` | "A different marketplace to resolve `name` in" | `open` PLDG-10, source `plugins/dependencies`. The code reads the key (`domain/dependencies.ts`), but the scenarios write only the form `name@marketplace` |

Each `.scope` row takes the note "The value `local` has the row `cli.behavior.local-scope`.", as `cli.plugin.install.scope` has it.

Steps for a new row: sorted place in `parity/<area>.json`, raise the counts in `AREAS` of `scripts/check-parity-ledger.mjs` (now `["commands", 67]`; the ledger then has 1,349 rows), `npm run parity:render`, `npm run check:parity`. The gate refused the scratch copy before the render and accepted it after (ran).

### Names that the check cannot find

Reading the env-vars page by hand gave 22 variables that touch agents, skills, hooks, or MCP and have no row. No compared family finds them, because the family is partial by choice. D-CPL3-04 does not require them ("each capability that the first run finds"):

`CLAUDE_CODE_SUBAGENT_EFFORT`, `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_FORK_SUBAGENT`, `CLAUDE_AUTO_BACKGROUND_TASKS`, `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL`, `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH`, `CLAUDE_CODE_DISABLE_MCP_TASK_BACKGROUND`, `CLAUDE_CODE_MCP_TOOL_DISCOVERY`, `MCP_DISCOVERY_CACHE_TTL_S`, `MCP_DISCOVERY_CACHE_MAX_STALE_S`, `MCP_DISCOVERY_CACHE_STRIKES`, `CLAUDE_CODE_DISABLE_PERMISSION_PROMPT_NOTIFY_HOOKS`, `CLAUDE_CODE_DISABLE_FILE_MENTIONS`, `CLAUDE_CODE_BASH_EDIT_DIFF`, `CLAUDE_CODE_PROPAGATE_TRACEPARENT`, `CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY`, `CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME`, `CLAUDE_CODE_DROP_UNAVAILABLE_DEFERRED_TOOL`, and for the `headersHelper` of an MCP server `CLAUDE_CODE_MCP_SERVER_NAME`, `CLAUDE_CODE_MCP_SERVER_URL`.

Recommendation: do not add them in the plan that builds the check. Record them as a question for the maintainer (Open Question 1).

## Common Pitfalls

### Pitfall 1: a green run that read nothing
**What goes wrong:** `curl -f` without `-L` answers a moved page with exit 0 and 0 bytes (ran). **How to avoid:** Follow redirects, then demand: status 200, final host in the list, content type `text/markdown`, more than 0 bytes, each code fence closed, each table found, each family at its floor. **Warning sign:** a family count in the summary that falls. Print all counts in each run.

### Pitfall 2: a page that moved
A redirect is no failure, but the summary should say "moved to ..." (`response.redirected`), so that a person corrects the address. A 404 is "could not read". `/docs/en/hooks` without `.md` also answered with Markdown (ran), so the final address proves less than the content type.

### Pitfall 3: Node `fetch` and a proxy
On a GitHub runner, nothing is needed [ASSUMED]. In the cloud sandbox, `fetch` needs `NODE_USE_ENV_PROXY=1` behind some proxies. Here it ran with and without it. Do not put it into the script.

### Pitfall 4: ESLint and fallow on the new scripts
- ESLint reads `scripts/`, with `no-console` (use `process.stdout.write`), `curly`, blank lines after blocks, and cognitive complexity 15. The dense prototypes break these rules (ran).
- fallow reaches a script that a `package.json` script names, and what it imports. Without the `package.json` entry it reported 3 unused files. With it, only exports that nobody imports (both ran). So no `fallow-ignore-file` marker is needed. Export only what another module imports.
- fallow health: cyclomatic 20, cognitive 15. Split the comparison into small functions. fallow dupes fails on each clone group: the `parseArgs` and `try/catch` end of a gate is the likely one.

### Pitfall 5: the JSON file is outside Prettier and the hook
`format:check` covers `scripts/**/*.mjs` and not `scripts/**/*.json`. `build_inputs` in `ci.yml` and the hook patterns also name only `scripts/**/*.mjs` (read). Recommendation: add `scripts/**/*.json` to `format`, `format:check`, and the `prettier` hook. Leave `build_inputs` alone, because no check of `ci.yml` reads the file. A shape check at the start of the script finds a broken file.

### Pitfall 6: text with a meaning that the types do not show
The docs tables have no version, so a changed sentence about a frontmatter field stays unseen. Only the CHANGELOG shows it. The summary must therefore hold the CHANGELOG lines also in a green run.

### Pitfall 7: `parity/**` in the paths of the workflow
Do not add it. A ledger pull request would then turn red for an upstream change, which D-CPL3-07 rules out.

## Code Examples

### Download with a limit (ran: moved page, 404, limit, wrong hash, timeout)

This is the prototype `$PH3/out/fetch.mjs` in a readable form. `final` and `failure` make the errors that stop or allow another try.

```js
const HOSTS = new Set(["registry.npmjs.org", "code.claude.com", "raw.githubusercontent.com"]);

async function once(url, { limit, type }) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) }); // follows redirects
  const end = new URL(response.url);
  if (end.protocol !== "https:" || !HOSTS.has(end.hostname)) throw final("redirects to another host");
  if (!response.ok) throw failure(response.status); // 429 and 5xx: try again. Others: final
  if (!(response.headers.get("content-type") ?? "").startsWith(type)) throw final(`is not ${type}`);
  const parts = [];
  let size = 0;
  for await (const part of response.body) {
    size += part.length;
    if (size > limit) throw final(`is larger than ${limit} bytes`);
    parts.push(part);
  }
  if (size === 0) throw final("holds no bytes");
  return { bytes: Buffer.concat(parts), url: response.url, moved: response.redirected };
}
```

Three tries, with 2 and 4 seconds between them. Limits: 2 MB for JSON, 20 MB for the tarball, 5 MB for a page or the CHANGELOG (1.7 MB). Build the tarball address from the version (`/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-<version>.tgz`) after the version matched `^\d+\.\d+\.\d+$`; do not follow `dist.tarball` blindly. The types: `application/json`, `application/octet-stream`, `text/markdown`, and `text/plain` for the CHANGELOG (ran).

### Integrity and tar (ran: the result equals that of `tar`)

1. `dist.integrity` must match `/^sha512-([A-Za-z0-9+/]{86}==)$/`. Compare it with `createHash("sha512").update(bytes).digest("base64")` before any unpacking.
2. `gunzipSync(bytes, { maxOutputLength: 64 * 2 ** 20 })`.
3. Walk the 512-byte headers: name (0, 100), size (124, 12, octal), checksum (148, 8), kind (156), prefix (345, 155). Check each header sum. Keep only `package/sdk.d.ts` and `package/package.json`, each once, kind `0`. Write nothing to the disk.

Full code: `$PH3/out/fetch.mjs` (41 lines). It has no support for PAX or GNU long names. That is safe: a wanted file with such a name is "not found", which is red.

### Words of a type (ran)

```js
function wordsOf(node, tree) {
  const scanner = ts.createScanner(ts.ScriptTarget.ESNext, false, ts.LanguageVariant.Standard, node.getText(tree));
  const words = [];
  for (let kind = scanner.scan(); kind !== K.EndOfFileToken; kind = scanner.scan()) {
    if (kind === K.WhitespaceTrivia || kind === K.NewLineTrivia || kind === K.SemicolonToken) continue;
    if (kind === K.MultiLineCommentTrivia || kind === K.SingleLineCommentTrivia) {
      words.push(`/*${commentText(scanner.getTokenText())}*/`); // a nested field has its own comment
    } else {
      words.push(kind === K.StringLiteral ? JSON.stringify(scanner.getTokenValue()) : scanner.getTokenText());
    }
  }
  return words.join(" ").replaceAll(/([(<:=]|=>) \| /g, "$1 ").replace(/^\| /, "").replaceAll(/, ([}\]>)])/g, "$1");
}
```

`named(node)` then walks each `TypeReferenceNode`, looks the name up in the file, and adds that text once. Full reader: `$PH3/out/sdk.mjs` (76 lines). It throws on: no `HOOK_EVENTS`, an event with no input type, a `<Event>Hook...` type of no event, a missing hook group, and an unknown type form.

### Safe output (ran on 12 hostile strings)

```js
const NAME = /^[A-Za-z][A-Za-z0-9_.*$-]{0,119}$/; // else print it as other text

function oneLine(text, max = 300) {
  const line = text
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ") // new lines, escapes, U+2028
    .replace(/[\p{Cf}\p{Cs}\p{Co}\p{Cn}]/gu, "") // bidi and zero-width characters
    .replace(/\s+/g, " ")
    .trim();
  const characters = [...line]; // cut between characters, not inside one
  return characters.length > max ? `${characters.slice(0, max).join("")} (cut)` : line;
}
const forLog = (text) => `  - ${oneLine(text)}`.replaceAll("##[", "## [");
const forSummary = (text) =>
  oneLine(text).replace(/[&<>"'`*_~|\\[\](){}#!@$:]/g, (c) => `&#${c.codePointAt(0)};`);
```

The runner reads `::name::` only at the start of a line, after spaces, and the old form `##[name]` anywhere in a line [CITED: github.com/actions/runner, `src/Runner.Common/ActionCommand.cs`]. So a fixed `  - ` in front stops the first, and the replacement stops the second. Write the summary with `appendFileSync(process.env.GITHUB_STEP_SUMMARY, ...)` when the variable is set. GitHub allows 1 MiB for each step [ASSUMED], so cut each list at 100 lines and say how many more there are. Also escape text in error messages: an error can hold downloaded text.

### Workflow (ran: zizmor 1.30.1 "No findings", install rule exit 0)

Full draft: `$PH3/wf/.github/workflows/canary-claude-code.yml`. It has the form of `canary-marketplace.yml`: `permissions: contents: read`, `concurrency`, `actions/checkout@v7` with `persist-credentials: false`, `actions/setup-node@v7` with Node 24, `npm ci --ignore-scripts`, `npm run check:claude-code-release`, `timeout-minutes: 10`. The cron is `29 5 * * 3`. The `pull_request` paths are the workflow, `scripts/check-claude-code-release.mjs`, and `scripts/claude-code-*`.

- `check-workflow-install-scripts.mjs` wants `--ignore-scripts` on each line with `npm ci` or `npm install`. Without it: exit 1 (ran).
- `zizmor.yml` lets `actions/*` stay on a version tag, and wants a commit hash for each other action. The local run was offline, so rules that need the network did not run.
- SonarCloud reads `.github` (`sonar.sources`) and not `scripts`.

### CHANGELOG

Source: `https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md`. It has `## <version>` and `- ` lines, 470 sections, no other head (ran). Prefer it to the docs page `changelog.md`, which is generated from it and regroups long releases.

Filter for 2.1.347 to 2.1.358 (ran, more than 700 entries): keep an entry that names one of `plugin, marketplace, hook, skill, subagent, MCP, workflow, output style, frontmatter` as a whole word, plural included. Leave out entries that start with "Fixed" or "Improved". That gives 48 entries and 7,770 characters. With "Fixed" and "Improved" it is 174. Show the 48 and give the number of the others. Take sections above the baseline version and up to the newest one. If a wanted section is missing, say so in the summary. D-CPL3-03 keeps this from red. About a third of the 48 is not about plugins (sign-in, telemetry), and a tighter filter would lose lines such as "Changed a `$N` written after one or two capitals".

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A GitHub runner reaches the three hosts without a proxy setting | Pitfall 3 | The first run of the workflow is red and says so |
| A2 | The step summary has a limit of 1 MiB | Safe output | None, because the lists are cut |
| A3 | Heading names and column names stay stable for some months | Families | Red with "could not read", as wanted. Then a person corrects the table entry |

## Open Questions

1. **Do the 22 environment variables get rows?** The ledger holds 70 rows of variables on purpose (`env.var` 45, `hook.env` 25), and the page lists 455. Recommendation: ask the maintainer through `tmp/parity-ledger-questionable-decisions.md`, and leave the rows out of this phase.
2. **What happens when only the SDK is late?** D-CPL3-03 says red. Recommendation: keep it, and end that run with its own sentence. A weekly run meets the window rarely.
3. **Does a changed text of a setting turn the run red?** 12 of the 27 changes in the long span are settings with rows. D-CPL3-05 says yes for each name in the ledger. Recommendation: follow it, since three changes in twelve releases is little work.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | Script | yes | 24.24.0 | - |
| registry.npmjs.org, code.claude.com, raw.githubusercontent.com | Script | yes | - | `--sources` with saved files |
| zizmor through `uvx` | Workflow check | yes | 1.30.1 | The Lint workflow |

`zizmor` answers 401 with the sandbox tokens. Unset `GH_TOKEN` and `GITHUB_TOKEN` for it.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json` (read).

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None for scripts. The project proves a gate by its run over the real tree and commits no planted faults (CONVENTIONS.md) |
| Config file | none |
| Quick run command | `node scripts/check-claude-code-release.mjs --sources <saved folder>` (about 2 seconds) |
| Full suite command | `npm run check:claude-code-release`, then `npm run check:static` |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Trial | Prototype result (ran) |
|--------|----------|-----------|-------|------------------------|
| PLDG-04 | Real release is green | gate run | the newest release | exit 0 after the 12 rows |
| PLDG-04 | Capability with no row | trial | remove `hook.event.Setup` from a ledger copy | red, "no row", 1 |
| PLDG-04 | Row with no capability | trial | add `hook.event.Invented` | red, "no name", 1 |
| PLDG-04 | Name gone from a source | trial | delete the line `argument-hint` in skills.md | red, "no name", 2 (skill and command) |
| PLDG-04 | Extraction returns nothing | trial | empty sub-agents.md | red, "could not read", 4 |
| PLDG-04 | Lost heading | trial | rename "Frontmatter reference" | red, "could not read", 5 |
| PLDG-04 | Lost SDK anchor | trial | rename `HOOK_EVENTS` | red, "could not read" |
| PLDG-04 | Stale exception | trial | remove the row `rewakeMessage`; add `observer` to the agent table | red, "stale", 1 each |
| PLDG-04 | Changed text | trial | baseline 0.3.346 | 3 names, so red: `PostToolUse.classifierContext`, `Stop.last_assistant_message`, `SubagentStop.last_assistant_message`. Ran as a separate comparison, not inside the gate |
| PLDG-04 | Newer release, no difference | trial | baseline 0.3.357 | 0 names, so green with a note that the baseline can be raised. Ran in the same separate way |
| PLDG-04 | Hostile text | trial | a CHANGELOG copy with `::error::`, `##[group]`, `<img>` | ran on 12 single strings: no command in the log line, no markup in the summary line. Not yet tried on GitHub |

Each trial uses a copy under the scratchpad, `--root`, and `--sources`. Its output goes into the SUMMARY.

### Sampling Rate

- **Per task commit:** the quick run, plus the hook (`check:commit`, because `scripts/**/*.mjs`, `parity/**`, and workflows are build inputs)
- **Per wave merge:** `npm run check:merge`
- **Phase gate:** `npm run check`, one live `npm run check:claude-code-release`, and all trials above

### Wave 0 Gaps

None. The trials need the option `--sources`, which is part of the script.

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication, V3 Session, V4 Access Control | no | No sign-in. The job has `contents: read` and `persist-credentials: false` |
| V5 Input Validation | yes | Host list, content type, size limits, strict name and version patterns, escape of all other text |
| V6 Cryptography | yes | sha512 through `node:crypto` |
| V10 Malicious Code | yes | Nothing downloaded runs or reaches the disk. `npm ci --ignore-scripts` |

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Workflow command in a downloaded line | Tampering | One line, fixed prefix, `##[` broken |
| Markup or a mention in the summary | Spoofing | Character references |
| Changed tarball | Tampering | `dist.integrity`. It comes from the same registry, so it proves transport and not origin |
| Archive that grows without limit | Denial of service | `maxOutputLength`, stream limit, `timeout-minutes` |
| Redirect to another host | Spoofing | Check the final host |
| Project data in a request | Information disclosure | Requests hold only public package and page names |

## Project Constraints (from AGENTS.md)

- Branch `features/*`, commits as the `committing` skill says, no `--no-verify`, no rewritten history.
- `npm run check` at the end of the phase. `check:merge` after a wave. `local-verification` skill before checks run.
- A new workflow is a build input. `lint:workflows` and zizmor must pass.
- `## Threat Flags` in each plan `SUMMARY.md`.
- Load the `fallow` skill before a script or export is deleted as unused.
- A script gets no committed negative control. A comment says why, and names no phase or plan.
- Also change: `.planning/codebase/STACK.md` ("CI Workflows" and the parity part), `STRUCTURE.md`, `INTEGRATIONS.md` line 77 (list of workflows), the canary list in `.agents/skills/local-verification/SKILL.md`, and the steps in `.agents/skills/claude-code-compat-research/SKILL.md` (D-CPL3-02). No page under `docs/` or the README describes the canaries today (searched).

## Sources

### Primary (HIGH confidence)
- npm registry: `@anthropic-ai/claude-agent-sdk` 0.3.322, .334, .346, .357, .358 and `@anthropic-ai/claude-code` metadata (ran)
- `code.claude.com/docs/en/*.md`: hooks, skills, sub-agents, output-styles, plugins/{manifest-reference, marketplace-reference, cli-reference, dependencies}, settings-reference, env-vars, tools-reference (ran and read)
- This repository: `scripts/*parity*`, `parity/*.json`, `.github/workflows/`, `.fallowrc.json`, `.pre-commit-config.yaml` (read)

### Secondary (MEDIUM confidence)
- `actions/runner` source for workflow commands (read)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - each part ran
- Architecture: HIGH for today's names, MEDIUM for later page changes
- Pitfalls: HIGH - each was seen or tried, except those tagged `[ASSUMED]`

**Research date:** 2026-12-26
**Valid until:** the next Claude Code release for the numbers, 30 days for the design
