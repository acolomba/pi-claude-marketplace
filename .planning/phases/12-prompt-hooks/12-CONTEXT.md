# Phase 12: Prompt Hooks - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

A hook of the type `prompt` sends its prompt and the hook input to a model, and the `{ok, reason, impossible}` answer acts for each event as in Claude Code.

Out of this phase: any change to Pi (D-RG-02); a direct use of `@earendil-works/pi-ai`.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

### Upstream evidence

- `12-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### The call (D-RG12-01, amends NFR-5; HTYP-05)

- The call goes through Pi's own model registry (`ctx.modelRegistry.complete()`), with the key and the provider of the user, and no tools. A rule `pi-ai-chokepoint` bans the model package in the extension.
- One request of one user message: the prompt with the input in place of `$ARGUMENTS`, or with the input after it. On `Stop`, the conversation goes along, as in Claude Code. The system text is our own words.
- Pi cannot force an answer schema for every provider, so the text asks for the JSON and a reader parses it, also inside a code fence: a named Pi limit.
- At most 12 at once. The hook's own timeout ends the call. The call does not retry.

### The model (D-RG12-02)

- With no `model` field: the Haiku model by the name rule of D-RG7-02, when the session's own provider has it with a key. Else the session's model. Claude Code uses its small background model, so this keeps the cost near its cost.
- With a `model` field: the rule of D-RG7-02. A model that cannot run falls back to the rule for no field, with a debug line.
- A child uses the same rule with its own session model.

### The cost (D-RG12-03)

- Each call adds its usage to the session with `pi.appendUsage`, so the footer counts it, as Claude Code counts it.

### The answers (D-RG12-04)

- The table of the probe, for each event. An answer that does not parse, an error of the provider, and a timeout give no verdict, and the action goes on, as in Claude Code. One debug line says it.
- `ok: false` with no reason: Claude Code shows the word "undefined". Here a short sentence says that the hook gave no reason.

### Install (D-RG12-05)

- The type leaves the list of unsupported hook types on the events that take it.

### Questions for the research

- The table of events against answers for the 14 admitted events, with the ones that the probe did not run.
- How a hook's call is cancelled where `ctx.signal` is undefined, and what Escape does during one.
- The conversation for `Stop`: what Claude Code sends, its size, and how to build it from Pi's session without secrets that the main model did not see.
- Whether `before_provider_request` hooks of other extensions fire for the call.
- The harness: a second scripted model for the hook's call.

### Rulings after the research (R1 to R9)

`12-RESEARCH.md` answers the questions above. Where a ruling and an earlier section differ, the ruling holds.

- **R1, the call** is `streamSimple(...).result()` of the same registry and not `complete()`, because only it runs a virtual model. It sets a limit for the output, because the default is the model's greatest output.
- **R2, retries** replace "the call does not retry" in D-RG12-01: Claude Code tries again inside the hook's timeout. The call uses the retry option that Pi's call has, and the timeout bounds it. The planner checks which providers honor the option.
- **R3, no verdict is shown.** Claude Code warns the user, so a notice like the one of a failed command hook joins the debug line of D-RG12-04. The text names the hook and the kind of failure, and never the answer of the model.
- **R4, `PreToolUse` with `ok: false`** blocks the call and ends the turn, as in Claude Code.
- **R5, `PostToolUse` with `ok: false`** and without `continueOnBlock` gives the model the reason, and the turn goes on: a named Pi limit, the same one that a command hook's `continue: false` has. The extension does not abort the turn to imitate it.
- **R6, a child that the main session only observes** (the `SubagentStop` observer lane, D-RG4-04) gets no model call, because its answer could not act.
- **R7, a session model that cannot run** gives no verdict, with the notice of R3.
- **R8, Escape** does not reach a hook on `UserPromptSubmit`, `UserPromptExpansion`, or `Stop`, because Pi gives no signal there. The timeout is the bound: a named Pi limit.
- **R9, thinking** is off where the provider lets a caller turn it off. An OpenAI reasoning model keeps its server's default: a named difference.

</decisions>

<canonical_refs>
## Canonical References

- `12-UPSTREAM-PROBE.md`; `07-CONTEXT.md` (the name rule); Phase 1 summaries (the result reader, hook types, concurrency)
- Source: `bridges/hooks/dispatch.ts`, `bridges/hooks/dispatch-exec.ts`, `bridges/hooks/settle.ts`, `platform/pi-api.ts`, `domain/hooks-resolution.ts`

</canonical_refs>
