# Phase 1: Persistent Browser and First Install - Context

**Gathered:** 2026-12-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Open an empty or populated browser in Pi. Browse offline offers, distinguish scoped installations and install one local plugin into a chosen scope and layer. Return to the updated browser. Keep both invocation forms and all refusal paths. Project decisions D-PBT-01 and D-PBT-02 govern the interaction and its verification. Establish independent visual and behavioral verification.

D-PBT-06 covers the gap where inverse styling leaves both Uninstall choices visually identical. Add a visible marker only in that case. Preserve the pinned interaction everywhere else.

</domain>

<decisions>
## Implementation Decisions

### Browser behavior
- Hide unfinished controls and track differences against the original frames until each owning phase lands. The user approved this staging rule on 2026-12-20. Apply the control inventory in 01-CASES.md.
- Use the approved interaction in spike 029 through TUI-S119. Show the offer inline, keep the trust warning visible and separate scope from Base or Local. Preserve existing typed defaults.
- Require comparison to the independent a0b0e3cbf prototype and regression-sensitive Cucumber scenarios for every functional branch. The comparison contract lives in REQUIREMENTS.md.
- Reuse the upstream comparison and Pi differences recorded in spike 029 on 2026-12-17. High confidence in the interaction chosen by the user. No changes to Claude plugin semantics or new persistent formats.

### Decided autonomously
- [Session] Q: "Where does an action run?" → Selected: "Await the existing handler inside the Pi custom component lifetime and capture its result per invocation." — The adapter is internal and can change independently of the command.
- [Evidence] Q: "How should cases be shared?" → Selected: "Use a small isolated marketplace fixture for corresponding Pi and prototype journeys, with independent assertions on installed files." — Test fixtures can be replaced without migration.

### the agent's Discretion
Record uncertain implementation decisions in tmp/plugin-browser-tui-decisions.md for later review.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- The browse handler loads visible marketplaces and scoped list payloads. Reuse those readers and the completion cache.
- The Pi PTY driver and scripts/tui-verify.mjs already exercise the running extension.

### Established Patterns
- register.ts supplies typed handlers. Preserve notification dispatch, the existing lock and production writes. Treat catalog text as data throughout rendering and dispatch.

### Integration Points
- The current browse handler exits on empty and dispatches after done. Move the operation into the component lifetime and keep done for exit. Guard against repeated confirmations and stale callbacks.

</code_context>

<specifics>
## Specific Ideas

Reuse spike 029, FLOW-COVERAGE.md and the later amendments in sketches/MANIFEST.md. Compare 60×20, 80×24, 100×32 and below-minimum recovery. Preserve targeted installs and cancellation under `features/plugin/tui/`.

</specifics>

<deferred>
## Deferred Ideas

Full search and pointer navigation follow in Phase 2. Fetch, cancellation of long operations and reload follow in Phase 3. Fine-grained reconciliation remains in the backlog.

</deferred>
