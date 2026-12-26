# Phase 2: More wrong claims in our documents (PLDG-06)

This list adds to `02-DOC-CLAIMS.md`, in the same form and with the line numbers of the same commit. The planner found these places when reading the pages again. A number up to 84 adds places to a claim of that list. The helper `02-docs.mjs` reads both lists.

`docs/prd/pi-claude-marketplace-prd.md` holds the requirements, and seven commits have changed it until now. It is no dated report, so its wrong sentence gets corrected, and no line goes to its top.

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 8 | (see the list) | (see the list) | `hook.event.Elicitation` | document: `docs/hooks-compatibility.md:669` |
| 10 | (see the list) | (see the list) | `hook.event.TeammateIdle` | document: `docs/hooks-compatibility.md:668` |
| 49 | (see the list) | (see the list) | `agent.behavior.empty-tool-list` | document: `docs/prd/pi-claude-marketplace-prd.md:454`; code comment: `EXT/bridges/agents/frontmatter.ts:255`; code comment: `EXT/bridges/agents/grant-forms.ts:20` |
| 69 | (see the list) | (see the list) | `workflow.behavior.tool-list-of-the-agent-type` | code comment: `EXT/orchestrators/plugin/discover-names.ts:262` |
| 70 | (see the list) | (see the list) | `workflow.behavior.failed-agent-gives-null` | document: `docs/workflows-compatibility.md:149` |
| 77 | (see the list) | (see the list) | `workflow.behavior.meta-that-breaks-a-rule` | document: `docs/workflows-compatibility.md:73`; document: `docs/output-catalog.md:3622,3624`; code comment: `EXT/orchestrators/plugin/install-outcome.ts:530` |
| 85 | Some hook events can never work in Pi, or they wait until Pi gives them | The ledger has a way for 18 of the 20 missing events. A decision leaves the two task events for later (D-CPL-03). | `hook.event.*` | document: `docs/hooks-compatibility.md:3,176,650,660,672,677` |
| 86 | Pi has no equivalent for seven tool names, so a matcher cannot name them | `MultiEdit` is not built yet. A decision leaves the other six for later (D-CPL-03). | `hook.tool.MultiEdit`, `hook.tool.NotebookEdit`, `hook.tool.WebFetch`, `hook.tool.WebSearch`, `hook.tool.TodoWrite`, `hook.tool.KillShell`, `hook.tool.BashOutput` | document: `docs/hooks-compatibility.md:715` |
| 87 | The bridge declares some features of workflows unsupportable | No row of the ledger says that something can never work. | `workflow.*` | document: `docs/workflows-compatibility.md:3` |
| 88 | The hook events that Pi or a companion cannot carry are gaps that the ledger names | The ledger names no gap. 18 of the 20 missing events have a way, and a decision leaves the two task events for later (D-CPL-03). | `hook.event.*` | document: `.planning/PROJECT.md:2349` |
| 89 | Output styles, monitors, and channels are kinds that the project deliberately does not bridge | They are in the scope of this milestone (D-CPL-02). | `manifest.plugin.*` | document: `.agents/skills/claude-code-compat-research/SKILL.md:43` |
