# Phase 8 — Import, Reset and Command Help — Pattern Map

Mapped 2026-12-30. 28 planning targets including conditional edits. Source paths beginning with edge/ or orchestrators/ are relative to extensions/pi-claude-marketplace/. The case sheet belongs in this phase. Only CONTEXT was present at mapping time.

## File Classification

| Target | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `edge/register.ts` | controller | request-response | `edge/register.ts` | exact |
| `edge/handlers/plugin/browse.ts` | controller | request-response | `edge/register.ts` | role-match |
| `edge/handlers/plugin/browse-market.ts` | controller | request-response | `edge/register.ts` | role-match |
| `edge/state-generation-gate.ts` | middleware | request-response | `edge/state-generation-gate.ts` | exact |
| `orchestrators/reset/reset.ts` | service | batch | `orchestrators/reset/reset.ts` | exact |
| `edge/handlers/plugin/reset.ts` | service | batch | `orchestrators/reset/reset.ts` | role-match |
| `edge/browser/plugin-browser.ts` | component | event-driven | `edge/browser/plugin-browser.ts` | exact |
| `edge/browser/open-pages.ts` | component | event-driven | `edge/browser/plugin-browser.ts` | role-match |
| `edge/browser/footer-hints.ts` | component | event-driven | `edge/browser/plugin-browser.ts` | role-match |
| `edge/browser/browser-session.ts` | store | event-driven | `edge/browser/browser-session.ts` | exact |
| `edge/browser/retry.ts` | utility | transform | `edge/browser/retry.ts` | exact |
| `features/plugin/tui/import.feature` | test | event-driven | `features/plugin/tui/autoapply.feature` | role-match |
| `features/plugin/tui/reset.feature` | test | event-driven | `features/plugin/tui/autoapply.feature` | role-match |
| `features/plugin/tui/help.feature` | test | event-driven | `features/plugin/tui/autoapply.feature` | role-match |
| `features/plugin/tui/autoapply.feature` | test | event-driven | `features/plugin/tui/autoapply.feature` | exact |
| `features/plugin/tui/navigation.feature` | test | event-driven | `features/plugin/tui/autoapply.feature` | role-match |
| `features/plugin/tui/pointer.feature` | test | event-driven | `features/plugin/tui/autoapply.feature` | role-match |
| `features/step_definitions/plugin/picker.steps.ts` | test | event-driven | `features/step_definitions/plugin/picker.steps.ts` | exact |
| `scripts/tui-compare.mjs` | test | batch | `scripts/tui-compare.mjs` | exact |
| `scripts/tui-unshipped.mjs` | test | batch | `scripts/tui-compare.mjs` | role-match |
| `scripts/tui-reference.mjs` | test | batch | `scripts/tui-compare.mjs` | role-match |
| `scripts/tui-scenarios.mjs` | test | batch | `scripts/tui-compare.mjs` | role-match |
| `scripts/tui-browser-cases.mjs` | test | batch | `scripts/tui-compare.mjs` | role-match |
| `scripts/tui-browser-evidence.json` | test | batch | `scripts/tui-compare.mjs` | role-match |
| `README.md` | documentation | transform | `README.md` | exact |
| `README.es.md` | documentation | transform | `README.md` | role-match |
| `docs/interactive-tui-harness.md` | documentation | transform | `README.md` | role-match |
| `08-CASES.md` | documentation | transform | `.planning/phases/07-pending-and-autoapply/07-CASES.md` | role-match |

Every changed production module also has a test (request-response or event-driven as above) under test/ at the same relative path with .test.ts replacing .ts. Extend its own pair, especially test/edge/handlers/plugin/browse.test.ts (handler fixture line 179, `autoapply: unused,`), test/edge/browser/plugin-browser.test.ts and test/orchestrators/reset/reset.test.ts. New feature names are suggestions. Reuse steps first.

## Pattern Assignments

### Registration, admission and dispatch

edge/router.ts lines 350–356 map typed verbs to handlers. edge/register.ts lines 230–282 constructs Browse before these two factories run.

```ts
    pluginReset: makeResetHandler(deps, hooksRouting),
    import: makeImportHandler(deps, hooksRouting),
```

Share factory dependencies with Browse. Keep command IDs `plugin import` and `plugin reset`. Copy edge/handlers/plugin/browse.ts lines 1576–1578 with the appropriate handler, ID and flags.

```ts
      const items = await captureTuiPresentations(ctx, run, (derived) =>
        runThroughGates({ commandId: "plugin apply", handler, args }, ctx, derived),
      );
```

edge/handlers/plugin/browse-market.ts lines 55–63 wrap nested actions. Preserve the view, trust and lock ownership.

```ts
  await runThroughScopeRootsGate(route, ctx, run, (view) =>
    runThroughStateGenerationGate(
      route,
      ctx,
      run,
      () => route.handler(route.args, ctx, run, view),
      generationProbeFor(view),
    ),
  );
```

edge/state-generation-gate.ts lines 22–27 exempt reset, help, marketplace help and reload. Browse currently fails before entry. Under D-NBC-10, retain the refusal for bare and explicit Browse. Use typed Reset for startup recovery. Test the browser preview when incompatibility develops during an open session. Verify incompatible stores still refuse ordinary actions, aliased roots still refuse writes and noninteractive behavior stays unchanged.

### Import and Reset

edge/handlers/plugin/import.ts lines 63–69 supply the scope contract.

```ts
      selectedScopes: parsed.scope === undefined ? ["project", "user"] : [parsed.scope],
```

All passes empty arguments. Project and User pass --scope explicitly. Use orchestrators/import/execute.messaging.ts and the final summary plus failures across both scopes. Check actual configuration additions, skips and partial errors using features/plugin/import.feature fixtures. Refresh after partial writes even when the last result fails. Escape before dispatch must leave files and calls untouched.

edge/handlers/plugin/reset.ts lines 13–14 and 60–73 delegate locking and flags. orchestrators/reset/reset.ts lines 410–423 and 478–491 own target selection and execution.

```ts
    const scopes = await scopesToReset(composition.loadState, opts);
```

Expose the same read-only selection to preview. Bind confirmation to the ordered scopes and Keep data choice. Compare the resolved execution targets before the first sweep and stop on drift. Never re-resolve All into a broader run. Preserve project-first sweep and user-first rebuild, including reportUnrebuilt (lines 311–347) and final resync. Use orchestrators/reset/reset.messaging.ts for actual outcomes. Use features/plugin/reset.feature for removal, retained data and rebuild fixtures. Exercise stale preview, failed second scope, Escape and repeated Enter. Retry always returns to a new Cancel-first preview.

### Settings, Help, Messages and guides

edge/browser/plugin-browser.ts lines 441–453 define injected actions. Lines 4943–4945 load Settings and 3368 guards asynchronous completion.

```ts
    if (epoch === this.epoch && this.tab === "Settings") {
```

Keep Import, Reset and Help usable independently of Autoapply status. Extend page and return handling in open-pages.ts, hints in footer-hints.ts and keyboard and pointer activation in plugin-browser.ts. Preserve action identity through resize, Back and async refresh. Give protected fields and text editors precedence over ?. Keep Help entries read-only. Reuse edge/router.ts lines 183–204, edge/flag-catalog.ts and edge/handlers/plugin/help.ts lines 19–55 for usage, flags and topics. Check aliases, Configure, Inherit, scopes, activation, recovery and Back against actual routes in both README languages.

edge/browser/browser-session.ts lines 148–160 show the existing Apply reconciliation.

```ts
          const remaining = prior.remaining.filter((scope) => !message.scopes.includes(scope));
```

Keep partial outcomes visible in Messages. Audit retry.ts for automatic redispatch, preserve close and reload sequencing in browse.ts lines 1752–1756. Use safe display text for failures and command history. Exclude credentials and option values.

## Shared Patterns

features/plugin/tui/autoapply.feature lines 12–14 show public entry through the real terminal.

```gherkin
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
```

Reuse features/step_definitions/plugin/picker-input.steps.ts and picker.steps.ts. Assert complete visible rows and disk effects. Cover keyboard, canceled pointer presses, compact resize, rapid input, progress and Back. Include affected features outside tui, particularly apply-after-promotion, configure, option-status, model-tools, enable and install-dependencies.

scripts/tui-unshipped.mjs lines 18–29 hold the three remaining Settings exclusions. scripts/tui-compare.mjs line 26 imports the shared machinery.

```js
import { lacks, pinTabs, unshipped, unshippedControls, unshippedRows } from "./tui-unshipped.mjs";
```

Retire each rule as its route ships. Trace marked rows, omitted lines and hints at 358, 495–496 and 515, runtime discovery at 1926–1936 and controls from 2021 onward. Check both tui-reference and tui-scenarios consumers before removing unused machinery. Preserve pinTabs and unrelated differences where needed. Keep spike 029 at a0b0e3cbfb846f1d7d836abd227ca34d931dd849. Run pin first and independently check Pi-only facts. Record case IDs, outline tuples, profile, fingerprint and deliberate assertion failures in the registry and ledger following 07-CASES.md. Verify negative controls still detect missing rows and hints. Walk both guides and document approved differences in the harness guide.

Run focused test:cucumber:profile with adapter and builtin, affected comparison cases via node scripts/tui-compare.mjs --case, paired direct coverage, check:merge after combined waves and npm run check at phase end.

## No Analog Found

No complete existing browser Reset preview binds a destructive All action to generation-dependent targets. Combine the production selector with the browser confirmation lifecycle and verify drift explicitly.

## Metadata

Tracked sources inspected across edge, orchestrators, test, features, scripts and docs. Five primary patterns cover dispatch, gating, selection, Settings and terminal scenarios. Mapping date 2026-12-30.
