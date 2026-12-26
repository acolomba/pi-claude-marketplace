# Phase 3: Release Check - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

A check that a person starts by hand and that also runs on a schedule. It reads the newest Claude Code release and turns red when that release and the ledger do not hold the same capabilities (PLDG-04).

Out of this phase: building any capability, a check of behavior (it reads names and types only), and anything that writes to GitHub.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

### Decision index

- **D-CPL3-01:** A red run is the whole signal.
- **D-CPL3-02:** What a red run asks of a person, and where the row of a later capability stands.
- **D-CPL3-03:** Two sources: the types of the Agent SDK and the tables of the documentation.
- **D-CPL3-04:** Names are compared in both directions, and each exception stands in a list with its reason.
- **D-CPL3-05:** The baseline holds the release that a person last handled.
- **D-CPL3-06:** A lost place in a source is a failure of its own kind.
- **D-CPL3-07:** Where the check runs, and where it does not.
- **D-CPL3-08:** Text from a download is data.
- **D-CPL3-09:** What the research found: 12 rows, more pages, and the variables that no row holds.

### The signal (D-CPL3-01)

- The job has `contents: read` and nothing more. It opens no issue and no pull request. Its summary names each finding.
- An issue opened by a bot needs `issues: write`. The maintainer has not been asked for that, so it stays a question.

### What a person does then (D-CPL3-02)

- A new name gets a row in the ledger. During this milestone the row is `open` and names a requirement that builds it, or PLDG-09.
- After the milestone, REQUIREMENTS.md is gone, so an `open` row has nothing to name. The proposal is an `open` row that names a BACKLOG ID, which the plain gate accepts and the closed gate refuses. That is a question for the maintainer, and Phase 24 builds the answer. This phase does not change the states of a row.
- The skill `claude-code-compat-research` gets the steps: read the summary, add or correct the rows, raise the baseline.

### Sources (D-CPL3-03)

- `sdk.d.ts` of `@anthropic-ai/claude-agent-sdk`, read from its syntax tree: events, input and output fields, handler types and fields, the hook group, and marketplace sources.
- The reference tables of the documentation, as `.md` pages: frontmatter of skills and agents, the fields of `plugin.json` and of a marketplace, user configuration, channels, the variables, and the `plugin` commands. Follow redirects: without that, `curl -f` answers with exit 0 and no bytes.
- `package.json` of the SDK names the Claude Code version. The check fails when it is older than the newest `@anthropic-ai/claude-code`.
- Not read: the binary (no stable names), schemastore (old), and `claude plugin validate` (it would run downloaded code). CHANGELOG entries that name a plugin, a hook, a skill, an agent, MCP, or a workflow go into the summary for a person. They never turn the run red.

### The comparison (D-CPL3-04)

- A family of ids is compared when a source lists it completely, such as `hook.event.*`. A name with no row and a row with no name both turn the run red.
- Many rows have no name in a source: a part of an event, a behavior, or a field that the binary alone shows. Phase 2 also gave some names another id, and `02-MAP.json` records why. Each such case is an entry of an exception list, with its reason. An entry that no longer applies is a finding, so the list cannot rot.
- `AgentDefinition` of the SDK (`sdk.agent.*`) is not compared, because it is the API of the SDK and not the frontmatter of a plugin. The script says so.
- Prefer one general rule (a row whose id holds a further part, a family marked as partial) to a long list of single exceptions.

### The baseline (D-CPL3-05)

- A small JSON file holds the Claude Code version, the SDK version, and the date of the last reading. It cannot stand in `parity/`, because the gate refuses a file there that is no area. It stands beside the script under `scripts/`, with the exceptions.
- The check compares the text of each SDK type (type and comment) between the baseline and the newest release. A changed text of a name that the ledger holds turns the run red, until a person has read it and raised the baseline. Eleven and three names changed in the two spans that the research measured.
- A newer release with no difference is green, and the summary says that the baseline can be raised.

### A lost place (D-CPL3-06)

- Each family has a floor. A missing anchor, a family below its floor, a page with no bytes, and an event with no input type are failures with their own words ("the check could not read ..."), apart from "the ledger lacks ...". The exit code is not zero in both cases.

### Where it runs (D-CPL3-07)

- `npm run check:claude-code-release`, and `.github/workflows/canary-claude-code.yml` in the form of the other canaries: once a week at a minute that is not full, `workflow_dispatch`, and `pull_request` when the workflow, the script, or its data changes.
- It is no part of `npm run check`, `ci.yml`, or `publish.yml`, so an upstream change stops no pull request of others and no release.

### Safety (D-CPL3-08)

- Nothing from a package runs: `npm pack --ignore-scripts` or the tarball of the registry, only `package/sdk.d.ts` and `package/package.json` are unpacked, and the TypeScript parser reads them.
- A name must match a strict pattern before it goes into the summary, and other text (a CHANGELOG line, a type) goes through an escape. Nothing from a download reaches a shell, an environment file, or a workflow command such as `::set-output`.
- `parity/` text never leaves the repository: the requests name no project and no person.

### After the research (D-CPL3-09)

- The 12 capabilities of `03-RESEARCH.md` that the ledger lacks get their rows first, so that the check starts green.
- The documentation page of the environment variables has 22 more variables that touch agents, hooks, skills, or MCP. Each is read. One that changes what a plugin does gets a row, `open` with PLDG-09 and a proposal unless it works today. One that does not gets no row, and the family stays compared in one direction. The list with both outcomes stands in the SUMMARY.
- Besides the pages of D-CPL3-03, the check reads the pages of output styles, dependencies, tools, environment variables, and settings, and more tables of the hooks page. `hook.tool`, `env.var`, and `hook.env` are compared in one direction only, because their pages also list what no plugin meets.
- The text comparison follows named types. The count of changes in D-CPL3-05 was measured without that and is higher (27 names from 0.3.322 to 0.3.346).
- An SDK that is older than the newest Claude Code is red with a message of its own: run the check again later. It follows within a minute in the median, and 13 hours at the longest.
- A family whose source was not read is reported once as not read, and its rows are not compared.
- The changed text of a setting with a row turns the run red, as for every other row.
- `format:check` and the prettier hook cover the data file under `scripts/`.

### Proof

- Run over the real release: green. Trials with a scratch copy (`--root` or the same means as the ledger check): one event taken out of the ledger, one invented row, one name taken out of the source, an emptied page, a renamed anchor. The output goes into the SUMMARY. No planted fault is committed (project rule).
- Each capability that the first run finds and the ledger lacks gets a row before the phase ends.

### Claude's Discretion

- The split into modules, the form of the summary, the floors, and the fetch client.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/research/ARCHITECTURE.md` section 3 and the appendix (the design, what was measured, and two extractors that ran). Where it and this file differ, this file wins: the baseline does not stand in `parity/`.
- `.planning/ROADMAP.md` (Phase 3) and `.planning/REQUIREMENTS.md` (PLDG-04)
- `scripts/check-parity-ledger.mjs`, `scripts/parity-ledger.mjs`, `scripts/parity-evidence.mjs`, `scripts/parity-pages.mjs` (the loader, the syntax tree reader, and the form of a gate)
- `.planning/phases/02-every-row-and-the-corrected-documents/02-METHOD.md` (the ids and what departs from Claude Code's names) and `02-MAP.json` (`departures`)
- `.github/workflows/canary-pi.yml` and `canary-marketplace.yml` (the form of a canary)
- `.agents/skills/claude-code-compat-research/`, `.agents/skills/local-verification/SKILL.md`, `.agents/skills/committing/SKILL.md`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- `typescript` and `typebox` are development dependencies. No new dependency is needed. Node's `fetch` is free in `scripts/`: the ban on it covers the extension only.
- 1,337 rows in 19 files, all read at 2.1.358, which is also the newest release today, with SDK 0.3.358.

### Integration Points

- `package.json` (one script), `.github/workflows/`, `scripts/check-workflow-install-scripts.mjs` (the install rule of each workflow), `.planning/codebase/STACK.md` and `STRUCTURE.md`, `docs/` where the canaries are described, and the skills above.

</code_context>

<deferred>
## Deferred Ideas

- An issue opened by the job: a question for the maintainer.
- A BACKLOG ID on an `open` row after the milestone: Phase 24.

</deferred>
