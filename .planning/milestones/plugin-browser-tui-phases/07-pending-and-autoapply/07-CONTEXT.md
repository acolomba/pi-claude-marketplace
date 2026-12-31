# Phase 7 — Pending and Autoapply

**Gathered:** 2026-12-29
**Status:** Ready for planning

<domain>

## Phase Boundary

Reconcile the selected scopes from Pending and manage Autoapply from Settings or the typed command. Cover PBS-01 through PBS-04 and PBN-03. The approved interactions in D-PBT-01 through D-PBT-18, especially TUI-S56, S57, S109, S115 and S116 in the sketch manifest, govern this phase. A later amendment wins. Compare shared behavior to spike 029 at a0b0e3cbf under D-PBT-02 and D-PBT-04. Production owns the plan, effects, refusals and activation needs.

</domain>

<decisions>

## Implementation Decisions

### Pending and Apply

- Pending follows Marketplaces and precedes Messages. Support keyboard, pointer, compact widths and the existing scope choices. Keep Browse selections independent. The read-only list has no selection boxes. TUI-S115 supersedes TUI-S114.
- Show the complete production plan for the chosen scope filter. Explain an empty plan and omit Apply. A read failure must never appear as an empty configuration or suggest mass removal. Use the production actionable flag to distinguish diagnostics from work.
- Focus Apply before the list when there is work. Follow the pinned single-scope and multi-scope actions. Invoke the real Apply path on the chosen scopes. Do not implement a second planner, per-row reconciliation or an implicit reinstall. Preserve reload as an independent action. Apply itself authorizes the displayed work. Refresh for review if destructive targets expand. Keep diagnostics visible even when there is no actionable work.
- After a change show outstanding work, failures and reload status. Use the session's lifecycle, close behavior, Messages and Retry rules. Do not expose credentials or option values.

### Autoapply

- User and Project rows each have Base and Local cells. Arrow keys move. Space or Enter cycles Inherit, On, Off and back to Inherit. A pointer changes the cell it targets. The effective setting and its source use the same precedence, default Off and project trust as the typed command.
- D-PBT-03 and AAPINHERIT-01 authorize the typed inherit action. It removes only the selected autoapply key. Leave the file untouched if absent, including when no file exists. No value still reads. Keep existing boolean write and read contracts intact. Include completion, help, text, JSON and RPC tests. Prefer reporting the resulting settings through the existing status shape. Do not encode Inherit as a boolean. An absent Base key needs no file creation even if orphaned installs would make creating an empty Base unsafe.
- A successful write can be shadowed or ignored. Explain the effective value without reporting a refusal or requesting a plugin reload for the setting alone. Preserve existing gate, lock and recovery behavior.

### Decided autonomously

- [Pending] Q: "Where does the preview come from?" → Selected: "Reuse the production pending report." — The browser can change presentation without duplicating planner semantics.
- [Autoapply] Q: "Where does the matrix read and write?" → Selected: "Reuse the typed operations and structured results." — The browser can change the cell presentation without changing the storage format.

</decisions>

<code_context>

## Existing Code Insights

- Use orchestrators/reconcile/pending.ts and autoapply-setting.ts, the Apply handler, the browser session and existing action lifetimes.
- scripts/tui-unshipped.mjs currently hides Pending and Autoapply. End only those exceptions when their controls work. Update tab, pointer, message and settings routes together.
- Match prior production scenarios, owner tests, real Pi captures, replay ledger and audited fault injection. Validate scope and layer effects against actual files.

</code_context>

<deferred>

## Deferred Ideas

RECONUI-01 owns selective reconciliation. Import, Reset and the command help browser belong to Phase 8. Help for typed inherit ships with the command in this phase.

</deferred>
