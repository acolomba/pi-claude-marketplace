# Phase 8 — Import, Reset and Command Help

**Gathered:** 2026-12-30
**Status:** Ready for planning

<domain>

## Phase Boundary

Finish the browser milestone with PBS-05, PBS-06, PBN-09 and PBV-03. Use the approved decisions D-PBT-01 through D-PBT-18 and TUI-S01 through TUI-S119, especially TUI-S57, S95, S105, S107, S117 and S118. Keep the pin at a0b0e3cbfb846f1d7d836abd227ca34d931dd849. Later decisions supersede earlier interactions. Preserve typed commands, completion, output modes and safety checks.

</domain>

<decisions>

## Implementation Decisions

- **D-08-01:** Settings opens one Import menu on All, then Project and User. Selecting runs the corresponding command. All omits the scope and preserves each source scope. Escape before choosing has no effects. Report discoveries, additions, skips and failures, including partial results. Use production command results and cover actual file effects.
- **D-08-02:** Settings opens one Reset menu on All with Keep data as in the pin. Show the actual targets, data consequences and rebuild details before any write, with Cancel selected. All chooses incompatible scopes when present, both otherwise. Follow D-NBC-10. If incompatible at startup, keep the Browse refusal and typed Reset, reload and reopen path. Cover interactive recovery if the state changes after Browse opens. Do not expand destructive scope past the preview. Retry requires a fresh Cancel-first preview. Show completed effects and outstanding work separately, without silently repeating a reset.
- **D-08-03:** Make Help reachable from Settings and via the contextual shortcut where available. Respect text fields, protected option entry and existing return paths. Preserve focus by action on resize and Back. Command entries open the reference without executing a mutation. Cover every current command, flag, scope and browser route, including Configure and Autoapply Inherit added since the pin. Explain the actual activation and recovery paths.
- **D-08-04:** Preserve existing locks, trust, containment, generation and network constraints. Retain Messages, progress, close, retry and reload behavior. Do not log private configuration, source credentials or secrets. Both guides and the command reference must agree with working Pi journeys.
- **D-08-05:** Finish the pin comparisons and independent Pi tests. Retire the remaining Import, Reset and Help omissions as each ships. Cover affected shortcuts, footer hints, Settings, compact layouts, pointer and keyboard, both profiles, negative controls, every route and docs walkthroughs. Capture intentional production differences separately. Do not change spike 029 or regenerate expectations from production.

</decisions>

<code_context>

## Existing Code Insights

- The registered makeImportHandler and makeResetHandler own typed routes. Use their real orchestration, presentation and gate paths. Reuse existing recovery and target selection rather than implementing a second policy.
- PluginBrowser, browser-session, browse handler and tab pages already support scoped Apply, settings, refresh, notices, retry and navigation. Preserve the Phase 7 guards against stale reads and rapid input.
- Use the actual command metadata for the reference. The prototype's command list predates later changes. Check its interaction separately from production-only facts.
- Follow 07-CASES.md, docs/interactive-tui-harness.md, the ledger and phase requirements. Include browser scenarios outside features/plugin/tui when checking Settings and tab route changes.

</code_context>

<deferred>

## Deferred Ideas

Do not add a new command language, selective reconciliation or new public output schema. Milestone audit and archival follow phase verification.

</deferred>
