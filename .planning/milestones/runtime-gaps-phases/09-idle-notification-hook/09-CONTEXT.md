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
- The delay is 60 seconds. Claude Code's setting for it is undocumented and lives in a file that this extension does not read. Code takes the delay and the timer as parameters, so a test does not wait.
- The clock starts at the run's end, before the `StopFailure` hooks of a failed run, as Claude Code's does. A key typed while the run is still open does not cancel it: the probe did not verify that case.
- A background child that never reports its end holds the clock for the rest of the load. No hook runs, which is the safe side.
- Amended 2026-12-20 after the second code review: a background run that started before a `/reload`, a session switch, or a resume does not hold the notice, because pi-subagents does not report it to the new load's bus. It announces a run only at launch, and it reports the runs that its new load restores only in its RPC `status` answer, which nothing gives when pi-subagents is not installed and which can leave runs out (20 top-level runs at most, a workflow's child under its `workflowKey`). A named gap of the companion (D-RG-02: no change to pi-subagents is suggested). Settled autonomously 2026-12-20, pending the maintainer's review.
- The timer never keeps Pi alive.

### What the hook gets and gives (D-RG9-02)

- Input: the common fields, `message: "Claude is waiting for your input"`, and `notification_type: "idle_prompt"`. No `title`, `permission_mode`, `effort`, or `model`.
- Claude Code ignores every output of this hook, exit 2 too. So does the bridge.
- Amended 2026-12-19 after the research: an `async` or `asyncRewake` hook of this event still runs in the background, and the bridge drops its answer and its exit 2 wake, so it never reaches the model and never starts a run. Not verified in Claude Code.
- Claude Code's docs say it still emits a hook's `terminalSequence`. The bridge does not: no extension code writes to the terminal directly (IL-2). The compatibility page names the difference.
- The handler types are those that Claude Code's docs give this event: `command`, `http`, and `mcp_tool`, of which this extension runs `command` today (D-RG1-01).

### Admission (D-RG9-03)

- The event joins the admitted events with the matcher rule of the probe, tested against `notification_type`. A matcher that cannot match `idle_prompt`, such as `permission_prompt`, gives the existing mismatch reason for a matcher that never matches. Such a plugin installs without `--partial`, as for the other mismatch (D-RG3-02).
- Amended 2026-12-19 after the research: the sentence "the entry stays reported as unsupported" meant the compatibility page. That page lists every other notification type as a Pi gap (Pi has no source for it), as HEVT-09 asks. A group with no matcher and a mixed list such as `idle_prompt|permission_prompt` install with no reason, because the hook does run for `idle_prompt`.

### The delay variable (D-RG9-04, added 2026-12-19 after the research)

- `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` replaces the 60 seconds: whole milliseconds from 1 to 2147483647, else 60000. It is Pi-only, read once at the load, and gets a row in `docs/env-vars.md`, as `PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` has (D-PL8-14).
- Why not the factory's options, which this file preferred before: Pi calls an extension's factory with its API only, and the terminal harness always loads the real entry. Options would need a second exported factory, a harness wrapper, and scenarios that run another entry than users do.

### Notes for later phases

- Phase 10: in one probe run, Claude Code registered a skill's own `Notification` hook and did not run it for `idle_prompt`. Phase 10 does not run a skill's `Notification` hooks for this event, or records the point as not verified.

</decisions>

<canonical_refs>
## Canonical References

- `09-UPSTREAM-PROBE.md`; Phase 3 and Phase 4 summaries (how an event is admitted)
- `docs/hooks-compatibility.md`, whose reason for `Notification` ("Pi has no subscriber bus") changes
- Source: `domain/components/hook-events.ts`, `bridges/hooks/event-router.ts`, `bridges/hooks/settle.ts`, `platform/subagent-bus.ts`

</canonical_refs>
