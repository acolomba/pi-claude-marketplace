# Phase 7 — Pending and Autoapply pattern map

**Mapped** 2026-12-29

**Scope** PBS-01 through PBS-04 and PBN-03

**Inputs** ROADMAP, REQUIREMENTS, PROJECT decisions D-PBT-01 through D-PBT-18, and the decision scratchpad. The phase directory had no CONTEXT or RESEARCH when mapping began. Paths below omit the common `extensions/pi-claude-marketplace/` prefix for production modules.

## File Classification

| Expected touchpoints | Role | Data flow | Closest tracked analog | Match |
|---|---|---|---|---|
| `edge/browser/tab-strip.ts`, `edge/browser/plugin-browser.ts` | Component | Event-driven | Existing strip and Messages focus, Settings buttons | Exact |
| `edge/handlers/plugin/browse.ts`, `edge/register.ts` | Controller | Request-response | `edge/handlers/plugin/browse-market.ts` gated dispatch | Exact |
| `orchestrators/reconcile/pending.ts`, `orchestrators/reconcile/notify.ts` | Service | File I/O, transform | Existing `composePendingReport` and actionable-plan calculation | Exact |
| `edge/handlers/plugin/apply.ts`, `orchestrators/reconcile/apply.ts` | Controller, service | Request-response, batch | Existing full reconcile entry point | Exact |
| `edge/handlers/plugin/autoapply.ts`, `orchestrators/reconcile/autoapply-setting.ts`, `persistence/config-write-back.ts` | Controller, service | Request-response, file I/O | Existing On/Off read, validation, and locked patch | Exact |
| `edge/router.ts`, `edge/scope-roots-gate.ts`, `edge/completions/provider.ts` | Config, middleware, provider | Transform, request-response | Existing Autoapply help, mutator recognition, and value completion | Exact |
| `shared/notification-{types,grammar,json,wire}.ts` | Model, utility | Transform | Existing Autoapply structured response and projections | Exact |
| New Pending and Settings scenarios under `features/plugin/tui/`, typed updates to `features/plugin/autoapply.feature`, `features/plugin/command-completion.feature` | Test | Event-driven, request-response | Existing TUI navigation, retry, and typed reconcile scenarios | Exact |
| Paired tests under `test/edge/`, `test/orchestrators/reconcile/`, `test/persistence/`, `test/shared/` | Test | Event-driven, file I/O, transform | Existing direct source pairs | Exact |
| `scripts/tui-{browser-cases,browser-evidence,reference,scenarios,unshipped}.*` as needed | Test | Batch | Existing pinned declarations, shared scenario replay, and injected faults | Exact |

These are ownership candidates. Reuse an existing source entry point when it already provides the necessary contract.

## Pattern Assignments

### Pending tab and Apply

- `edge/browser/tab-strip.ts:8` owns the tab order and derives the Tab type. Insert Pending in reference order before Messages. Extend the switch points and root position defaults in `edge/browser/plugin-browser.ts:702`, `:1209–1216`, `:1516–1554`, `:3038–3051`, and `:5107`. Copy the current tab position and pointer behavior, and model plan rows as read-only. The existing Settings button branch shows how to place a real action in the keyboard and pointer path. Test wraparound, wide and compact strip behavior with `test/edge/browser/tab-strip.test.ts:36–88`.
- `orchestrators/reconcile/pending.ts:54–102` imports production merge, state, dependency verdict, convergence, and notification functions. Use its existing report reader at `:377` and actionable result at `:628`. The typed wrapper at `:677–701` constructs `scopes`, calls `composePendingReport({ cwd, scopes, mcpImplementation: opts.run.softDeps.mcpImplementation })`, then dispatches either the dedicated empty surface or the report. Reuse its structured data and preserve redacted invalid and missing-base errors (`:145–169`). `orchestrators/reconcile/notify.ts:912–923` explicitly distinguishes rows explaining a mismatch from work Apply can run. Empty, diagnostics-only, and actionable are different states. Browse marks do not enter the report or scope selection.
- `edge/handlers/plugin/apply.ts:22–42` forwards validated scope and injected dependencies to the production reconciler. Keep that same complete path for TUI Apply, including gates and real locking. `orchestrators/reconcile/apply.ts:1399–1416` drives uninstall, marketplace removal/add, installs, and toggles in order. Its coordinator at `:2426` and factory at `:2625` own the remaining reconcile stages. The view should show Apply immediately before actionable rows with initial focus there, default to Cancel when Apply would disable a manual install, and disclose affected plugin, scope and layer before dispatch. Refresh from production after the operation and preserve outcomes, remaining work and the reload signal.

### Settings matrix and typed Inherit

- `persistence/config-merge.ts:291–328` loads Project Local, Project Base, User Local, User Base and selects the first valid file with `config.autoapply !== undefined`. It defaults to off. `orchestrators/reconcile/autoapply-setting.ts:61–114` filters untrusted Project files from the effective calculation while preserving displayed file values in the existing read path. The useful projection is:

  ```typescript
  const autoapply = file.result.status === "valid" ? file.result.config.autoapply : undefined;
  return { ...configFile(file), ...(autoapply !== undefined && { value: autoapply }) };
  ```

  Bind each matrix action to its explicit scope and layer. Render the effective value and default or deciding file separately from the four own values. Preserve Settings' existing Reload action and use the current narrow-terminal behavior for focus and readable scope/layer labels.
- `orchestrators/reconcile/autoapply-setting.ts:117–149` uses `locationsFor`, `writeConfigUnderLock`, the persistence writer, refreshed four-file status, and the existing refusal/error path. `orchestrators/reconcile/config-setting.ts:99–124` reloads inside the existing scope lock and checks invalid config and base write refusals. `persistence/config-write-back.ts:163–173` uses `saveConfig` with a spread preserving neighbors. Extend the patch so Inherit removes only the target key and skips the config write when absent, including a missing local file. Check absence inside the shared lock. The operation remains offline and does not run Apply.
- `edge/handlers/plugin/autoapply.ts:36–69` validates flags, rejects extra operands, and derives the trust and scope from the gate view. Separate the no-operand read from a recognized inherit operand. Extend the usage at `:23`, router help at `edge/router.ts:199`, gated mutator set at `edge/scope-roots-gate.ts:46–52`, and context-sensitive completion at `edge/completions/provider.ts:622–636`. Follow the registration at `edge/register.ts:261–264` when supplying the same handler to the browser.
- `shared/notification-types.ts:1807–1830` distinguishes own value from effective value and deciding file. Preserve On/Off compatibility when expressing a clear. Coordinate the text sentence at `shared/notification-grammar.ts:1483–1506`, JSON mapping at `shared/notification-json.ts:278`, and strict wire schema at `shared/notification-wire.ts:711–718`. Keep the mode-selected notification path for TUI, print, JSON and RPC.

## Shared Patterns

- **Gated dispatch and results.** `edge/handlers/plugin/browse-market.ts:49–63` wraps a browser-driven handler with `runThroughScopeRootsGate` and `runThroughStateGenerationGate`, then passes the derived view to the same handler. Copy the structured presentation capture in `edge/handlers/plugin/browse.ts:1424–1448`. Use existing session results and activation behavior for Apply. Preserve D-PBT-12 intent on any Retry, describe a wider reapply if necessary, and repeat consent if newly affected plugins would be disabled. D-PBT-17 excludes Apply from auto-opening the plugin option form.
- **Behavior, then implementation.** `features/plugin/apply.feature:1301–1346` supplies the all-effects and empty baselines. `features/plugin/autoapply.feature:373–432` and `:455–549` supply default, override and neighbor-preservation baselines. `features/plugin/tui/retry.feature:7–40` supplies partial scoped progress. Add PTY assertions for all tabs, first focus, cancellation and successful full Apply, Browse mark isolation, mixed failures and remainder, four matrix cells, source and trust. Verify exact scope/layer disk effects, and cover typed read, clear, absent, invalid, completion and result modes. Keep tests local and scoped according to the cucumber and local-verification skills.
- **Fault and replay evidence.** `scripts/tui-reference.mjs:38` pins spike 029 and `:1637` seeds pending declarations. `scripts/tui-unshipped.mjs:10–19` identifies the Pending and Settings Autoapply staging differences to retire when implemented. Mirror fixture construction in `scripts/tui-scenarios.mjs:393–423` and its shared replay at `:1127`; use explicit fixtures and classify setup failure, staging omission, presentation difference and functional failure separately. `scripts/tui-browser-cases.mjs:4112` and `:6796–6802` bind a scenario/example, outcome step and isolated fault; `scripts/tui-case-proof.mjs:870` dispatches injected faults. Record proof that the production scenario detects a wrong effect, such as a wrong-layer clear, ignored cancellation or stale Apply result. For internal rollback and lock contention use the isolated paired tests in `test/orchestrators/reconcile/apply.test.ts:3549–3569` and `:5252–5253`. The pinned prototype supplies interaction evidence and real Pi supplies persistence and recovery evidence.
- **Source pairs.** Each production module has a mirrored `test/**/*.test.ts` pair with direct coverage. Use `test/edge/browser/tab-strip.test.ts`, `test/orchestrators/reconcile/autoapply-setting.test.ts` and `test/persistence/config-write-back.test.ts:732–773` for focused examples. Observable behavior goes in Cucumber as well. Keep D-PBT-05's ended fallback superseded by Messages; D-PBT-06 through D-PBT-10 and D-PBT-13 through D-PBT-18 remain applicable to their existing routes.

## No Analog Found

The four-cell Autoapply editor and Pending Apply are new surfaces. Reuse Settings controls and the production APIs above. Choosing Apply starts the reviewed plan immediately. If destructive targets change, refresh the preview before proceeding.

## Metadata

Analog search covered the indexed source, checked-in browser and reconcile modules, mirrored tests, Cucumber features and pinned replay scripts. The analog paths are tracked source and test artifacts.
