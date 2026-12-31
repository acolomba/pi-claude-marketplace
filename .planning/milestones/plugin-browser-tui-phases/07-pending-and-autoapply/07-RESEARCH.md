# Phase 7 — Pending and Autoapply research

2026-12-29 · Pi plugin browser and reconciliation · MEDIUM overall confidence

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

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

### Deferred Ideas (OUT OF SCOPE)

RECONUI-01 owns selective reconciliation. Import, Reset and the command help browser belong to Phase 8. Help for typed inherit ships with the command in this phase.

[VERIFIED: .planning/phases/07-pending-and-autoapply/07-CONTEXT.md:18-34,48-54]

</user_constraints>

## Summary

Use one browser adapter for the existing commands. Capture a structured Pending result for each scope, reuse the production Apply handler once for the actionable scopes, and read the matrix through the unfiltered Autoapply show operation. A diagnostic row can be visible with no action. The production flag is `needsApply`, while activation uses `needsReload`. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts:617-629,677-701] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-resolve.ts:148-168] [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:839-846]

Start with typed Inherit and its scope gate. Ship the matrix next, then the working Pending tab with Apply, refresh and activation. Keep each interaction's tests ahead of its implementation. “Work on one functional area at a time” and “Apply and noninteractive calls open nothing” apply throughout. [VERIFIED: .planning/PROJECT.md:2489-2491,2503-2505]

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Contract |
|---|---|---|---|
| Preview | Reconcile orchestrator | Browser projection | `composePendingReport` owns scope plans, invalid inputs, dependency checks, cached convergence and retained workflow advisories. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts:377-466,475-543,617-629] |
| Apply | Handler and reconcile orchestrator | Transaction and persistence | `makeApplyHandler` delegates to `deps.applyReconcile`. The existing path owns locks, hooks and completion cache. [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/apply.ts:3-11,27-42] |
| Autoapply | Setting orchestrator | Merge and persistence | `showAutoapply` and `setAutoapply` share the effective status calculation. Extend the locked mutation. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts:78-150] |
| Navigation, feedback and reload | Browser | Pi command host | `PluginBrowser` receives operations, `createBrowserSession` retains history and reload need, and the host awaits `settle()` before reload. [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:1405-1445,1488-1519] [VERIFIED: extensions/pi-claude-marketplace/edge/browser/browser-session.ts:105-134] |

<phase_requirements>

## Phase Requirements

| ID | Description | Research support |
|---|---|---|
| PBS-01 | Pending compares merged configuration with actual state through the production planner. It shows the read-only differences directly, independently of Browse selections, with a clear empty state. | Scoped production reports and three preview states. [VERIFIED: .planning/REQUIREMENTS.md:143-143] |
| PBS-02 | Only a nonempty plan offers Apply, immediately before the list and focused on entry. It applies the complete plan for the selected scopes. Refresh shows remaining differences, failures and activation needs. | Single dispatch and verified refresh. [VERIFIED: .planning/REQUIREMENTS.md:144-144] |
| PBS-03 | Autoapply shows User and Project rows, Base and Local columns, each cell’s On, Off or Inherit value and the effective value and source under existing precedence, default and trust rules. | Four raw cells and one trusted effective value. [VERIFIED: .planning/REQUIREMENTS.md:145-145] |
| PBS-04 | The matrix and `/claude:plugin autoapply [on\|off\|inherit] [--scope user\|project] [--local]` share the same write behavior. Inherit removes only the selected key. An absent key is a no-op. No value still reads settings. Update completion, help and all result modes. | Shared typed mutation, result projections and gates. [VERIFIED: .planning/REQUIREMENTS.md:146-146] |
| PBN-03 | Users can reach Browse, Installed, Marketplaces, Pending, Messages and Settings by keyboard and pointer. Each tab appears in the phase that gives it content: Messages and Settings in Phase 3, Pending in Phase 7. Nested pages retain their own controls. Escape clears a search, returns one level or closes at the root as applicable. | Retire both comparison exceptions and retest all tab routes. [VERIFIED: .planning/REQUIREMENTS.md:81-81] |

</phase_requirements>

## Project Constraints (from AGENTS.md)

- Use the active GSD workflow. Trace callers through CodeGraph before edits. Load matching skills and use Fallow before removing unused exports, files, dependencies or consolidating duplication. Match the local conventions and change only what is needed. [VERIFIED: AGENTS.md:5-9,78-117,138-161]
- Keep Claude Code parity unless a recorded decision or Pi limitation applies. Retain strict TypeScript, the resolver’s `installable: true | false`, supported Node and Pi floors, atomic contained writes, retry safety, scope and workflow isolation, existing recovery exceptions and the network policy. Read the cited network decisions before changing process launch paths. Keep English, no telemetry, one output transport and no direct terminal writes. [VERIFIED: AGENTS.md:62-74]
- Add a failing public Cucumber case for each visible change. Use the local verification schedule below. CI defines build inputs, hooks are mandatory, and a commit check cannot replace a gate. [VERIFIED: AGENTS.md:36-46]
- Use `features/<name>` for new feature branches and `agent-*` for temporary worktrees. Never commit or push `main`, rewrite history or rebase. Merge updates and limit any authorized pushes to needed branches. Follow committing conventions for commits and PR titles, use Plain English and humanizer for PR text, offer a version bump and record changes before PR creation. Squash PRs after zero new SonarCloud issues and milestone audit and closure when applicable. [VERIFIED: AGENTS.md:11-21,48-50]
- Prefix window descriptions with the milestone and use the tool. Record amended constraint IDs and decision details. Keep phase planner effort and the quick planner exception. Include `## Threat Flags` in every plan summary. [VERIFIED: AGENTS.md:23-34]

## Standard Stack

Use the checked-out tools and existing Pi UI, TypeScript, Node test runner and Cucumber. No package installation, dependency update or new schema for configuration files is needed. The manifest specifies `"^13.3.0"` for Cucumber, `"^1.11.0"` for the two Pi development dependencies and `"^6.0.3"` for TypeScript. [VERIFIED: package.json:18-21,39-40,65-66] [VERIFIED: extensions/pi-claude-marketplace/persistence/config-io.ts:69-83]

## Architecture Patterns

### Data flow

```text
Tab or Settings entry → gated read → captured structured results
  Pending → per-scope rows → actionable? → no → empty text or diagnostics
                                     ↳ yes → focused Apply → gated production command
  Autoapply → four own values + trusted effective source → select cell → typed mutation
Typed input → validate arguments → show or gated mutation → lock → validate → save or no-op
Results → existing transport or browser capture → Messages → refresh → reload if due
```

Use the handler wiring and capture patterns below. The typed route already passes both gates before dispatch. Check them again at each browser action, including a retry. [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:49-63] [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:346-379] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-dispatch.ts:117-149]

### Pending and Apply

1. Insert `"Pending"` between `"Marketplaces"` and `"Messages"`. The pin uses `["Browse", "Installed", "Marketplaces", "Pending", "Messages", "Settings"]`. Update the tab-indexed nouns, query and scope records, list dispatch, empty view, header, help hints, pointer mapping and compact count. Keep its own `"all"` filter, no search or marks. Scope visibility depends on work across scopes or reload due, so a filtered empty view can return to All. [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/terminal.mjs:85-88,413-424,3308-3316] [VERIFIED: extensions/pi-claude-marketplace/edge/browser/tab-strip.ts:8-24,52-67] [VERIFIED: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:697-703,1203-1219,1536-1557,3037-3052]
2. Read once per scope per refresh outside render, project first for display. Use a gated capture of the existing scoped Pending handler for each, with `opts.run.softDeps.mcpImplementation`. Retain the raw scope alongside its rows and separate actionable flag. Filtering then needs no repeat planning. Distinguish a clean empty result, diagnostics or holds only, and actionable work possibly alongside diagnostics. Retain advisories even when `"reconcile-pending-empty"` is returned. Keep a failed read distinct from a successful empty read. [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts:24-41] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts:537-555,617-646,677-701] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts:916-935]
3. Match the pin's shared `"Install"`, `"Enable"`, `"Disable"` and `"Uninstall"` rows and scope tags. Preserve extra real changes such as `"will update"`, `"will add"` and `"will remove"`, including marketplace-only rows, partial installs, held moves and reasons. APL-D1 requires catalog convergence. TUI-S109 prevents the mock from restoring a stale version or components. Leave the production convergence policy intact and label these comparisons production-only where the pin lacks data. [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/terminal.mjs:2004-2018,2055-2073] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-types.ts:362-368] [VERIFIED: .planning/PROJECT.md:2630-2631] [VERIFIED: .planning/sketches/MANIFEST.md:411-413]
4. With two actionable scopes, focus `"Apply all pending changes"` and run one unscoped Apply. With one, even under All, use the scoped label and `/claude:plugin apply --scope ${scope}`. Enter runs immediately. There is no second routine prompt. The combined form has the fixed text `"Scopes: Project and User"` and executes directly. With no work, omit Apply. When reload is due, retain `"Reload now"` below the rows or empty notice. Long lists must scroll while keeping the rows inert. [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/terminal.mjs:85-88,941-963,1536-1540,2020-2053,3409-3415] [VERIFIED: .planning/sketches/MANIFEST.md:432-437]
5. Inject `pluginApply`, `pending` and `autoapply` alongside browser actions at registration. Use dedicated callbacks for these commands because the ordinary plugin action dispatch asserts `selection.plugin !== undefined`. Capture every result including warnings, post-commit notices and failures after partial success. Fold them into one session result, deriving activation from the captured envelopes even on failure. A declaration alone never sets reload due. Refresh both catalog and plan and never open Configure during Apply. [VERIFIED: extensions/pi-claude-marketplace/edge/register.ts:233-268] [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:1445-1466,839-846] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:2426-2457,2550-2591] [VERIFIED: .planning/sketches/MANIFEST.md:201-211,225-231] [VERIFIED: .planning/PROJECT.md:2504-2504]
6. Recheck a changed preview before dispatch and return the user to a fresh review when the targets widen. Keep the existing independent locks. A browser preflight alone cannot guarantee atomicity with the subsequent read pass. Preserve production safeguards and the original scope on Retry. Show the full remaining plan before repeating destructive work. Track outstanding work through close, prevent duplicate starts and discard obsolete read completions. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:281-315] [VERIFIED: .planning/PROJECT.md:2496-2501] [VERIFIED: .planning/REQUIREMENTS.md:101-107]

### Autoapply command and matrix

1. Preserve distinct parsing outcomes for omission, explicit boolean, explicit clear and unknown input. The handler uses `VALUES.get(value)` and `enabled === undefined` for the current read branch. Avoid conflating a clear with either. Update usage, help, positional completion and especially `["plugin autoapply", new Set(["on", "off"])]` in the write gate to include `inherit`. Otherwise a shared-root invocation can enter the read-only user view. Test both root alias and uncertain probe refusals. [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts:23-28,43-69] [VERIFIED: extensions/pi-claude-marketplace/edge/router.ts:195-201] [VERIFIED: extensions/pi-claude-marketplace/edge/completions/provider.ts:627-639] [VERIFIED: extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:45-75,92-120] [VERIFIED: .planning/BACKLOG.md:6161-6170]
2. Use `writeConfigUnderLock` for every mutation. Keep invalid-file checks, lock ownership, refusals and containment. When the selected key is missing, skip saving entirely, including for missing files. Check the absent clear under lock before any guard specific to **creating** a missing Base. Preserve the guard for on/off and all existing Configure writes. If the key is present, copy the current object, delete only `autoapply`, then `saveConfig`. Preserve unknown keys and even absence of `schemaVersion`. The boolean writer explicitly adds `schemaVersion: 1` and is unsuitable unchanged for clearing. Never remove the file or store a string or null in it. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts:73-88,99-125] [VERIFIED: extensions/pi-claude-marketplace/persistence/config-write-back.ts:162-173] [VERIFIED: extensions/pi-claude-marketplace/persistence/config-io.ts:69-83,207-220] [VERIFIED: .planning/PROJECT.md:3187-3187] [VERIFIED: .planning/BACKLOG.md:6161-6165]
3. Keep `"autoapply-status"`, `enabled`, `source`, `files` and boolean `set` semantics. The wire schema uses `value: Type.Boolean()` for a set and `value: Type.Optional(Type.Boolean())` for file state. For Inherit, report the selected file with its own value absent, omit `set`, and recompute the effective `enabled` and optional `source`. Use the same result for a no-op. Existing text renders `not set`. Keep show/on/off bytes stable, document the inherited result in both output references, and test the existing closed schema. [VERIFIED: .planning/phases/07-pending-and-autoapply/07-CONTEXT.md:27-29] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-types.ts:1807-1830] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-wire.ts:702-737] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-json.ts:277-293] [VERIFIED: extensions/pi-claude-marketplace/shared/notification-grammar.ts:1475-1507] [VERIFIED: docs/json-output.md:458-473] [VERIFIED: docs/output-catalog.md:6438-6451]
4. Put Autoapply first in Settings and show the effective summary there too. Open on User Base. Up/down selects scope and left/right selects column. Space, Enter or a hit on the cell cycles `"Inherit"` → `"On"` → `"Off"` → `"Inherit"`. Match the pin's row-relative `lead = 10`, `stride = 13` and nine-cell target widths. A gutter click must not write. Escape returns to Settings. Re-read all four files after success since the mutation returns one file. Keep focus on the changed cell and explain any override as a successful write. [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/terminal.mjs:1167-1176,2081-2170,3391-3391] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts:102-150] [VERIFIED: .planning/sketches/MANIFEST.md:201-207]
5. Source order is Project Local, Project Base, User Local, User Base. The first defined boolean wins, including false. The default is `{ status: "valid", enabled: false }`. D-LOC-01 supersedes the earlier unrestricted trust wording. Only trusted Project files contribute to the effective value and automatic work. Show own values even when ignored. Separate untrusted filtering on read from the four-file invalid check on mutation. Setting a value starts no Apply. [VERIFIED: extensions/pi-claude-marketplace/persistence/config-merge.ts:291-329] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts:5-11,78-99] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts:203-254] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts:108-122] [VERIFIED: .planning/PROJECT.md:2632-2634,2838-2838]

## Don't Hand-Roll

| Problem | Use instead | Reason |
|---|---|---|
| A diff between Browse entries and config | `composePendingReport` through the Pending handler | The production report covers layer gaps, missing Base, dependency verdicts and moves that a record comparison misses. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts:433-505] |
| Matrix precedence or a private config writer | `effectiveAutoapply` and `writeConfigUnderLock` | They already distinguish missing from false and own refusal semantics. [VERIFIED: extensions/pi-claude-marketplace/persistence/config-merge.ts:316-329] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts:99-125] |
| Parsing command text or writing directly to the terminal | `captureTuiPresentations` and the existing browser session | Capture preserves earlier emissions when later work throws. [VERIFIED: extensions/pi-claude-marketplace/shared/notification-dispatch.ts:117-149] |

## Common Pitfalls

- **Setup failure.** The initial catalog reader throws on `"unreadable"` layers, and the outer handler reports a failure and returns before mounting. Exercise that refusal separately. For an in-browser fault, corrupt the fixture after opening and before entering Pending. Never loosen the startup gate to make an invalid fixture pass. [VERIFIED: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:189-193,1181-1207]
- **Hidden data loss.** A row count misses the distinction between a blocked move and an applicable move. A plugin-only projection drops marketplace errors with `plugins: []`. Test mixed and diagnostic-only cases. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts:420-430,622-629]
- **Wrong expectation.** The pin uses `"Reload now"` after simulated work. Real marketplace-only changes require no reload. TUI-S56 and S57 govern feedback. The pin's earlier CLI examples are superseded by D-PBT-03. [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/terminal.mjs:2046-2053,2072-2073,2139-2143] [VERIFIED: .planning/sketches/MANIFEST.md:201-211] [VERIFIED: .planning/PROJECT.md:2490-2490]

## Code Examples

Reuse the scoped read pattern. The two literals are `["project", "user"]`. The production handler supplies the active MCP implementation. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts:677-685]

```ts
const scopes: readonly Scope[] = opts.scope === undefined ? ["project", "user"] : [opts.scope];
const report = await composePendingReport({
  cwd: opts.cwd,
  scopes,
  mcpImplementation: opts.run.softDeps.mcpImplementation,
});
```

For both an absent key and a successful clear, use the existing projection below. The target's absent `value` is distinct from `false`. [VERIFIED: extensions/pi-claude-marketplace/shared/notification-json.ts:284-288]

```ts
files: surface.files.map((file) => ({
  scope: file.scope,
  file: file.file,
  ...(file.value !== undefined && { value: file.value }),
})),
```

## State of the Art

**Parity record, 2026-12-29.** What should upstream dictate here? Claude Code documents plugin management and `/reload-plugins`. No upstream position is established for this Pi-specific Pending preview or the four-cell matrix. Use the approved pin, SC-1's two scopes and D-PBT-03's typed extension. No new upstream divergence proposed. [CITED: https://code.claude.com/docs/en/plugins/cli-reference] [VERIFIED: AGENTS.md:74-74] [VERIFIED: .planning/PROJECT.md:2488-2491,2632-2634]

## Environment Availability

Observed Node `v26.15.1`, npm `11.21.3`, Python `3.15.3`, tmux `3.8a`, Pi agent and TUI `1.11.0`, TypeScript `6.0.3`, Cucumber `13.3.0`. Git could read the pinned renderer. [VERIFIED: local version probes, installed manifests and git show, 2026-12-29] [VERIFIED: scripts/tui-reference.mjs:38-43]

## Validation Architecture

### Test framework and sampling

Use `node:test` with paired tests and direct coverage. Run `npm run test:coverage:direct -- test/edge/handlers/plugin/autoapply.test.ts` for a fast owner check and repeat for each changed owner. For each feature below, run `npm run test:cucumber:profile -- --profile adapter <path>` and repeat with `builtin`. Use one title or example during red/green development. Run `npm run check:features`, then `npm run check:merge` on merged waves. Finish with `npm run check`, `npm run test:tui` and separate reference evidence. [VERIFIED: .agents/skills/local-verification/rules/commands.md:5-19] [VERIFIED: .agents/skills/local-verification/rules/focused-scenarios.md:9-25] [VERIFIED: .planning/REQUIREMENTS.md:152-165] [VERIFIED: package.json:96-100,117-130]

### Phase requirements → test map

Proposed additional titles and feature destinations follow. Use the focused command above for each. Include a wrong-effect control per case and record the exact example row and outcome step. [VERIFIED: .planning/REQUIREMENTS.md:19-66,81-86,143-146]

| ID | Proposed case and destination | Independent production assertions |
|---|---|---|
| PBN-03 | Extend `features/plugin/tui/navigation.feature` with “Pending is the fourth tab and Back leaves Autoapply on Settings” | Keyboard, compact arrows and wide click, all six positions, pointer cancellation, resize and reentry. Recheck previous Messages and Settings shortcuts and Reload now. |
| PBS-01 | Add `features/plugin/tui/pending.feature` with “Pending ignores Browse marks and remembers its scope” | Local overrides Base, duplicates across scopes, checked unrelated offer, inert rows and scroll, empty and filtered-empty views, retained advisories and no writes. |
| PBS-02 | Same feature, “Apply runs only the displayed scopes and refreshes the plan” | Both scopes, one under All, explicit filter, failures mixed with successes, orphan protection, held moves, marketplace-only, delayed or repeated input, expanded destructive set, unchanged other scope, real reload activation and no Configure. Cross-check `features/plugin/apply.feature`, `pending.feature` and `missing-config.feature`. |
| PBS-03 | Add `features/plugin/tui/autoapply.feature` with “Autoapply shows the winning file after each change” | All four cells by key and click, ignored Project, shadowed Base, false overriding true, all missing, safe failure, no reload or immediate install. Verify on next load. |
| PBS-04 | Extend `features/plugin/autoapply.feature` with “Inherit leaves the chosen file without an Autoapply key” and `shared-scope-roots.feature` with a refusal | Four destinations, missing key or file including orphaned installs, unknown keys, no added schema version, lost or held lock, malformed sibling, generation gate, defaults and filtered show. Check bytes or absence and unchanged opposite files. Exercise TUI, print, JSON and RPC, completion and usage errors. |

### Wave 0 gaps and reference replay

- Prepare matching offers, records, layer declarations, four own settings and trust. Extend the fixture beyond the existing `"tools"` declaration seed where needed. Confirm the initial state before comparing. Register cases and intentional faults, then run `node scripts/tui-scenarios.mjs 'Pending|Autoapply'` with titles matching the new shared cases. Verify each new behavior fails at its intended production step. [VERIFIED: scripts/tui-reference.mjs:1637-1652] [VERIFIED: scripts/tui-scenarios.mjs:2200-2220] [VERIFIED: .planning/REQUIREMENTS.md:19-30,52-66]
- Replay the pin's two disabled declarations. From Pending press Ctrl+S, Enter, Ctrl+S, Right, Right, Enter. Confirm `"No pending changes in Project scope."`, then `"Apply User changes"`, then `"Effective: Off · default"`. Press Space, Down, Right, Enter, Space for `"Effective: Off · [project] Local"`, then Space for `"Effective: On · [user] Base"`. Exercise the mouse and long list separately. [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/terminal.mjs:297-301] [VERIFIED: a0b0e3cbf:.planning/spikes/029-plugin-browser-terminal/verify-terminal.mjs:117-137]
- Retire `pending: { tab: "Pending" }` and the Settings Autoapply omission as they ship. Remove corresponding skips including `passHiddenTab`, update stale counts, reference tests and harness docs. Keep Import, Reset and Help exclusions. Run `node scripts/tui-compare.mjs --self-test`, `node scripts/tui-compare.mjs --case <ID>` and the case audit with `--audit-cases`. Compare 60×20, 80×24, 100×32 and below-minimum recovery in both themes and monochrome. Save first difference, paired frames and inputs. [VERIFIED: scripts/tui-unshipped.mjs:10-33] [VERIFIED: scripts/tui-scenarios.mjs:2293-2310] [VERIFIED: scripts/tui-compare.mjs:2323-2332,2389-2498] [VERIFIED: scripts/tui-case-audit.mjs:435-440] [VERIFIED: docs/interactive-tui-harness.md:34-45] [VERIFIED: .planning/REQUIREMENTS.md:32-50]

## Security Domain

Apply OWASP ASVS 5 as a review checklist. V1/V2 cover hostile display text and argument validation, V5/V13 cover contained config changes, V8 covers scope and trust, and V14/V16 cover sensitive data and failures. No new authentication, web sessions or cryptography are proposed. [CITED: https://github.com/OWASP/ASVS/tree/master/5.0/en]

- **Tampering and elevation.** Recheck scope identity and generation through both gates. Preserve the specific exceptions `"plugin reset"`, `"plugin help"`, `"marketplace help"`, `"plugin reload"`. Exercise a change after the browser opens. [VERIFIED: extensions/pi-claude-marketplace/edge/state-generation-gate.ts:20-60] [VERIFIED: extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:92-120]
- **Spoofing and disclosure.** Use `clean`, `cut` and `safeProse` when rendering external text. Keep original identifiers for command dispatch, and exclude credentials and option values from every outcome and history. [VERIFIED: extensions/pi-claude-marketplace/edge/browser/browser-text.ts:7-39] [VERIFIED: .planning/REQUIREMENTS.md:96-97] [VERIFIED: .planning/PROJECT.md:2505-2505]

## Assumptions Log

No unverified package or product assumption is required. The cases above are proposed tests. This research inspected source and fixtures and ran no application suites.

## Open Questions

None requiring a new product ruling. The context covers expanded destructive targets, existing status shape and absent Base. Adapter placement and async refresh scheduling remain reversible implementation details. [VERIFIED: .planning/phases/07-pending-and-autoapply/07-CONTEXT.md:20-34]

## Sources and confidence

The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Its renderer and verification script establish interaction expectations. The checked-out handlers, settings schema and reconcile code establish actual effects. [VERIFIED: scripts/tui-reference.mjs:38-43] [VERIFIED: .planning/REQUIREMENTS.md:11-17,68-73]

**MEDIUM** for external context and overall planning. The official Claude Code command reference and OWASP chapter index were checked on 2026-12-29. The project-specific findings cite local source inline. Recheck at implementation if the renderer pin, reconcile contracts, or context changes. [CITED: https://code.claude.com/docs/en/plugins/cli-reference] [CITED: https://github.com/OWASP/ASVS/tree/master/5.0/en]
