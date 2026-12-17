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

</decisions>

<canonical_refs>
## Canonical References

- `12-UPSTREAM-PROBE.md`; `07-CONTEXT.md` (the name rule); Phase 1 summaries (the result reader, hook types, concurrency)
- Source: `bridges/hooks/dispatch.ts`, `bridges/hooks/dispatch-exec.ts`, `bridges/hooks/settle.ts`, `platform/pi-api.ts`, `domain/hooks-resolution.ts`

</canonical_refs>
