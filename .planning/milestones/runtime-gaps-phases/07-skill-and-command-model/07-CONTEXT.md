# Phase 7: Skill and Command Model - Context

**Gathered:** 2026-12-16
**Status:** Ready for planning

<domain>
## Phase Boundary

A skill or command that the user types and whose frontmatter sets `model` runs on that model. The session gets its own model and thinking level back when the run ends. A fork (Phase 6) runs on the skill's model.

Out of this phase: any change to Pi (D-RG-02); the model of agents (`--map-model` stays as it is); a skill that the model starts in the main session, which keeps the session model, as in Claude Code.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Upstream evidence

- `07-UPSTREAM-PROBE.md` holds the sandboxed runs of Claude Code 2.1.348 and Pi 1.9.1. One plan task copies it to `docs/research/claude-skill-model.md`. No scenario pins an item of its "Not verified" list.

### The field ships (D-RG7-01; FMRUN-05)

- Claude Code honors `model` for a typed skill and a typed command, with no question and no switch line. So does this extension, without `--map-model`. The docs say that a skill can change the cost of a run.
- A skill or command that the model starts in the main session keeps the session model.

### From a name to a Pi model (D-RG7-02)

- The words are those of `MODEL_MAP`, which moves to `domain/`: any case, `[1m]` stripped, also from a full id. `inherit` and an empty value mean no switch.
- Of the Pi models whose canonical Claude name (`claude-model-names.ts`) is the mapped name, the first of these wins: the session's provider, then a provider with a key, then a plain id over a batch id. A fixed rule, no fuzzy search.
- A value that names a Pi model exactly as `provider/id` is that model.

### A model that this user cannot run (D-RG7-03)

- The run goes on with the session's model, and one warning names the skill and the value. This covers a name that no Pi model has, a provider with no key, and a word that is no model.
- Claude Code fails the turn for a word that it does not know. Here, a missing model is normal: a Pi user may have no Anthropic model at all. The skill's `effort` still applies.

### The switch and the return (D-RG7-04)

- The switch is part of the Phase 5 run record: at the user message that starts the run, the model first, then the level. Pi resets the level at each model switch, so the record keeps the session's level also when the skill sets no effort.
- With no `effort` in the skill, the level of the run is the one Pi gives that model. Claude Code uses the model's own default too.
- At the end of the run, the session's model comes back, then its level, but only while the current model is still the one that the record set. A user who picks a model during the run keeps it.
- A later typed start in the same run switches the model for the rest of the run. The return model stays the one from before the run, or the model that the user last picked during the run (amended 2026-12-19 after the code review, WR-06). Claude Code runs such a line as a turn of its own, which Pi cannot do: a named difference.
- The model to restore goes into the session entry of Phase 5, so a crash heals at the next `session_start`, the model before the level. `pi.setModel` writes no user setting.

### Hooks (D-RG7-05)

- The switches of this extension run no `PostModelSwitch` hook, as in Claude Code. A flag in a small shared module marks them, because Pi awaits its `model_select` handlers inside `setModel`.

### A fork (D-RG7-06)

- The definition of the fork's own agent (Phase 6, R2) gets the resolved `provider/id`. The skill's model beats the agent's. `inherit`, an empty value, and a model that cannot run set nothing, the last with the warning of D-RG7-03. The main session's model does not change. This holds for a fork that the model starts too.

### Install (D-RG7-07; FMRUN-08 in part, amends D-CF1-05)

- `model` leaves the list of dropped fields. Install says nothing about a value that this user cannot run, because the models of a user change. The warning comes at the run.

### Questions for the research

- The order of the level and the model at each point of the Phase 5 code as built, and what `settle` must read first.
- The registry calls: the list of models with a key, at what cost, and what a model's id looks like in each provider that Pi ships.
- The harness: two scripted models under two providers, one with no key, and how a scenario reads the model of each call.
- Whether `model_select` reaches the hooks bridge inside `await pi.setModel` at every point that switches.

### Rulings after the research (R1 to R8)

`07-RESEARCH.md` answers the questions above. Where a ruling and an earlier section differ, the ruling holds.

- **R1, the order of the rule** in D-RG7-02: only models with a key count. Then the session's provider, the exact id that the value gives, a plain id over a batch or fast id, the id prefix of the session's model (it keeps a Bedrock region), and Pi's own order. When only models without a key match, the warning says that the key is missing.
- **R2, the module** is `domain/claude-model.ts`, for the agents bridge and for Phases 6, 7, 12, and 13.
- **R3, a switch to the current model** is left out, because Pi resets the level for it.
- **R4, the level after the run.** The record reads the model and the level before it changes one of them. When the user changed only the level during the run, the session's model comes back and the user's level stays. A model that the user picks during the run stays after the run, and the level follows D-RG5-02, as in a run with no `model`: Pi sets a level for the picked model, the record takes that level as the level it set, and at the end of the run the session's level from before the run comes back while the level is still that one. A level that the user chooses after the pick stays. (amended 2026-12-19 after the code review, CR-01: the level follows D-RG5-02)
- **R5, the mark** of our own switch holds the target model and not a yes or no, so that a switch by the user at the same moment still runs its hooks.
- **R6, `default`** as a value names no model and gets the warning.
- **R7, a typed start only.** The paths that the model starts (plan 05-05) ignore `model`, and a test pins that.
- **R8, costs to document:** each switch starts with a cold prompt cache, and a model with a smaller context window can compact a long session. Phase 6 is built before this phase, so the fork's plan needs no gate.

### Rulings after the research refresh (R9 to R13)

`07-RESEARCH.md` was refreshed on 2026-12-18 against the code of Phases 5 and 6 as built. Where one of these rulings and an earlier section differ, the ruling holds.

- **R9, a typed fork that runs in the session.** When a fork ends inline (no pi-subagents, or a refused typed start, D-RG6-05), the body runs like the same start with no `context`. So a typed inline end switches the session's model, with the return of D-RG7-04, and an inline end that the model started does not (R7). The sentence of D-RG7-06 "the main session's model does not change" covers a fork that runs in a child.
- **R10, the `model` of a command map entry** (amends D-RG7-07). Staging writes the map's `model` into the staged command, over the source's, so the command runs on it. `frontmatterWithManifestModel` goes. A command that an earlier release installed runs without the map's model until `/claude:plugin reinstall` or `update`, and the docs say so.
- **R11, the mark of D-RG7-05** is one object for each load of the extension. `index.ts` makes it and passes it to the run record and to the hooks bridge. No module holds it as a variable.
- **R12, the warning of D-RG7-03** uses the `diagnostic` notice, as the inline notice of a fork does. No new kind in the JSON output. The header names the skill or command and says that it runs on the session's model. The line says either that Pi has no model of that name or that no provider with a key offers it. The value is JSON-quoted and cut to 64 characters. One warning for each start, also for a fork that the model starts. No warning for a start by the model that does not fork.
- **R13, the proof of a fork's model.** A waiting fork is proven by the model of the child's call. A background fork is proven by the definition that the extension registers, and by one scenario with a real background child when the real-child fixture can take a second model with a change to the fixture alone. When it cannot, the plan says why, and the item is a manual check with a line in the roadmap.

</decisions>

<canonical_refs>
## Canonical References

- `07-UPSTREAM-PROBE.md`; `05-CONTEXT.md` and the summaries of Phase 5; `06-CONTEXT.md` R2 and R5
- `.planning/PROJECT.md`: D-RG3-01 to D-RG3-05, D-CF1-05, D-CF4-07, D-PG1-04, D-PG1-15
- Source: `orchestrators/run-settings/run-record.ts`, `domain/run-settings.ts`, `bridges/agents/convert.ts`, `domain/components/hooks/claude-model-names.ts`, `bridges/hooks/model-switch.ts`, `platform/pi-api.ts`

</canonical_refs>

<deferred>
## Deferred Ideas

- Agents keep `[1m]` on a full id, and Claude Code strips it. A one-line fix in the moved table, if the planner finds that it needs no other change.

</deferred>
