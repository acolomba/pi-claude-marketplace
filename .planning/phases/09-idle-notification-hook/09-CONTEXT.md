# Phase 9: Idle Notification Hook - Context

**Gathered:** 2026-12-16
**Status:** Ready for planning (the probe answers the research questions)

<domain>
## Phase Boundary

A `Notification` hook whose matcher admits `idle_prompt` runs once when a run has ended and the user has done nothing for 60 seconds.

Out of this phase: every other notification type (Pi has no source for them, a named Pi limit); any change to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

### Upstream evidence

- `09-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### When it runs (D-RG9-01; HEVT-09)

- 60 seconds after a run ends, also after a run that failed. Not after a run that the user stopped, not before the first prompt. Once for each run.
- Only in the terminal (`ctx.mode` is `tui`), and not in a pi-subagents child. Claude Code does the same.
- The first key after the run ends cancels it for that run. So do a submitted line, a new run, a reload, a session switch, and a shutdown.
- While a background child runs, it waits. The child's end wakes the model, and the clock starts after that run. If no run follows the child's end, the clock starts at that end. The bus client of Phase 6 reads both the start and the end of a child.
- The delay is fixed. Claude Code's setting for it is undocumented and lives in a file that this extension does not read. Code takes the delay and the timer as parameters, so a test does not wait. How a scenario shortens it is the planner's choice: a variable that only the harness sets needs a row in the docs, so prefer the factory's options.
- The timer never keeps Pi alive.

### What the hook gets and gives (D-RG9-02)

- Input: the common fields, `message: "Claude is waiting for your input"`, and `notification_type: "idle_prompt"`. No `title`, `permission_mode`, `effort`, or `model`.
- Claude Code ignores every output of this hook, exit 2 too. So does the bridge.

### Admission (D-RG9-03)

- The event joins the admitted events with the matcher rule of the probe, tested against `notification_type`. A matcher that cannot match `idle_prompt`, such as `permission_prompt`, gives the existing mismatch reason for a matcher that never matches. The entry stays reported as unsupported, as HEVT-09 asks.

</decisions>

<canonical_refs>
## Canonical References

- `09-UPSTREAM-PROBE.md`; Phase 3 and Phase 4 summaries (how an event is admitted)
- `docs/hooks-compatibility.md`, whose reason for `Notification` ("Pi has no subscriber bus") changes
- Source: `domain/components/hook-events.ts`, `bridges/hooks/event-router.ts`, `bridges/hooks/settle.ts`, `platform/subagent-bus.ts`

</canonical_refs>
