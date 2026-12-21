---
phase: 01-persistent-browser-and-first-install
verified: 2026-12-21T19:25:52Z
status: gaps_found
score: 24/33 must-haves verified
"covered_files": [
    ".agents/skills/cucumber/rules/layout.md",
    ".fallowrc.json",
    ".planning/phases/01-persistent-browser-and-first-install/01-01-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-01-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-02-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-02-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-03-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-03-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-04-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-04-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-05-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-05-SUMMARY.md",
    "README.es.md",
    "README.md",
    "docs/interactive-tui-harness.md",
    "extensions/pi-claude-marketplace/domain/source.ts",
    "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/uninstall.ts",
    "extensions/pi-claude-marketplace/edge/register.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/install-disable-cascade.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.messaging.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts",
    "extensions/pi-claude-marketplace/platform/pi-api.ts",
    "extensions/pi-claude-marketplace/shared/notification-dispatch.ts",
    "extensions/pi-claude-marketplace/shared/redact-credentials.ts",
    "features/lib/browser-install.ts",
    "features/lib/pi-registry-probe/extension.ts",
    "features/lib/pi-rpc.ts",
    "features/lib/pi-tui.ts",
    "features/lib/plugin-picker.ts",
    "features/plugin/tui/browse.feature",
    "features/plugin/tui/catalog-text.feature",
    "features/plugin/tui/entry.feature",
    "features/plugin/tui/install-configuration.feature",
    "features/plugin/tui/install-results.feature",
    "features/plugin/tui/install-scope.feature",
    "features/plugin/tui/install.feature",
    "features/plugin/tui/installed.feature",
    "features/plugin/tui/navigation.feature",
    "features/plugin/tui/terminal.feature",
    "features/plugin/tui/uninstall.feature",
    "features/step_definitions/command.steps.ts",
    "features/step_definitions/plugin/picker.steps.ts",
    "features/support/world.ts",
    "scripts/check-features.mjs",
    "scripts/tui-browser-cases.mjs",
    "scripts/tui-browser-evidence.json",
    "scripts/tui-case-audit.mjs",
    "scripts/tui-case-proof.mjs",
    "scripts/tui-compare.mjs",
    "scripts/tui-gherkin.mjs",
    "scripts/tui-reference.mjs",
    "scripts/tui-scenarios.mjs",
    "scripts/tui-verify.mjs",
    "test/architecture/plugin-picker.test.ts",
    "test/edge/browser/plugin-browser.test.ts",
    "test/edge/handlers/plugin/browse.test.ts",
    "test/edge/register.test.ts",
    "test/orchestrators/plugin/info.test.ts",
    "test/orchestrators/plugin/shared.test.ts",
    "test/platform/pi-api.test.ts",
    "test/shared/notification-dispatch.test.ts"
  ]
covered_digest: "v4:sha256:3fc0526320304c196b8ab4c1a84eca6611f2262b1a3d160d7fd17a08fb2399e0"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 0
  total: 0
  not_honored: []
gaps:
  - id: CR-01
    truth: "Uninstall selects Cancel on Left and does not remove anything after cancellation."
    status: failed
    category: safety
    requirements: [PBO-01, PBV-01, PBV-02]
    threats: [T-01-17]
    reason: "On the Cancel-first prompt, Left, Right and Tab all invert the choice. The pin assigns the arrows to fixed choices. The current Right-once scenario passes for either implementation."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 716–725 treat both arrows as a toggle."
    missing:
      - "Provide fixed directional selection and prove repeated Left and Right, Tab behavior and unchanged state and saved data after Left and Enter."
  - id: CR-02
    truth: "An uninstall confirmation authorizes only the removal and data disposition shown in its preview."
    status: failed
    category: safety
    requirements: [PBO-01, PBV-02]
    threats: [T-01-18]
    reason: "The retained-data preview comes from a cached layered record. The transaction can subsequently see the selected layer as the last declaration and remove the installation and its data."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 580–604 and 944–965 build a preview but carry no removal precondition."
      - path: extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
        issue: "The locked decision at lines 1564–1624 can take the full-removal branch after the preview changes."
    missing:
      - "Verify the confirmed disposition under the write lock before any write, refuse when it has changed, and require a new confirmation."
      - "Exercise two sessions with both layers and saved data, and verify the stale confirmation preserves both the surviving declaration and data."
  - id: CR-03
    truth: "Marketplace credentials remain private on every browser source surface."
    status: failed
    category: safety
    requirements: [PBC-06, PBV-02]
    threats: [T-01-19]
    reason: "The source value used for target identity also flows into the marketplace list, detail and long Source document without credential redaction."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "Lines 94–109 store the sourceLogical value directly on the browser record."
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 359, 385 and 1003 display source text. Control cleanup does not redact credentials."
    missing:
      - "Use the credential redactor for each display surface while preserving the private comparison value. Cover URL userinfo, sensitive query values and the long Source document with synthetic credentials."
  - id: CR-04
    truth: "Catalog text cannot impersonate browser action rows or result feedback."
    status: failed
    category: safety
    requirements: [PBC-06, PBV-01, PBV-02]
    threats: [T-01-07]
    reason: "Wrapped printable description text and a focused button use the same two-space gutter. C5 proves terminal byte filtering and a mid-line marker but misses an action-shaped display row."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 853–864 and 932–941 let description text and focus glyphs occupy the same visual position."
    missing:
      - "Keep untrusted prose out of the action and feedback gutters on every line. Add leading and wrapped lookalike cases at the minimum size in color and monochrome."
  - id: CR-05
    truth: "Space and the toggle form target the layer that controls the displayed effective enabled state."
    status: failed
    category: product
    requirements: [PBO-01, PBV-01, PBV-02]
    reason: "Both paths derive the choice from the display label. A Base-and-Local record selects Base even when Local sets enabled. The typed operation refuses an opposing Base write."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 442–454 and 741–751 choose Local only for a Local-only declaration."
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "Layer membership is rendered without carrying which layer supplies enabled."
    missing:
      - "Use the scoped explicit enabled value and layer membership for both defaults. Cover true, false and absent Local enabled values with both layers declared and assert the exact affected file."
  - id: CR-06
    truth: "Success retains warnings, reasons and relevant remedy details for the target."
    status: failed
    category: product
    requirements: [PBO-01, PBV-02]
    threats: [T-01-12]
    reason: "The target row is excluded from the member summary. Cascade notes retain advisories only. Target warnings about missing companions and dependent plugins can disappear."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "Lines 212–216 and 286–292 discard target reasons and details."
    missing:
      - "Preserve safe target reasons and remedy details with one summary. Prove the missing-companion and dependent-warning paths through Pi."
  - id: CR-07
    truth: "All settled diagnostics remain reachable in the open browser."
    status: failed
    category: product
    requirements: [PBO-01, PBV-01, PBV-02]
    threats: [T-01-12]
    reason: "The footer caps a long result at three lines at 60×20 and at six lines at any height. Recognized input clears it. Later diagnostics are unreachable."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 705, 1162–1173 and 1224–1232 truncate the sole copy presented to the user."
    missing:
      - "Expose the full result on overflow within the existing session and preserve its return destination. Make the public minimum-size case verify the final diagnostic."
  - id: CR-08
    truth: "A committed disabled install reports its actual outcome, retains the reload fact and focuses Info."
    status: failed
    category: product
    requirements: [PBO-01, PBV-01, PBV-02]
    threats: [T-01-12]
    reason: "A fresh install with defaultEnabled false can persist a disabled record. The browser treats that outcome as failure and drops the success focus protection."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "Lines 226–231 and 279–292 accept installed as the only successful install status."
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 623–625 and 680–684 show failure feedback and focus the first available action for this completed install."
    missing:
      - "Report the disabled disposition and actual reload requirement. Focus Info and prove another Enter leaves the persisted disabled state intact."
  - id: CR-09
    truth: "Removing one declaration reports the changed layer and preserved installation."
    status: failed
    category: product
    requirements: [PBO-01, PBV-02]
    threats: [T-01-12]
    reason: "The transaction deletes the selected declaration and emits a kept-installation skip. The browser recognizes only install's declaration-add reasons and reports no change."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "Lines 195–204 and 269–277 fail to interpret the declaration-removal outcome."
      - path: extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
        issue: "Lines 551–557 emit a skipped row after the selected layer has changed."
    missing:
      - "Explain both changed and retained layers without claiming a reload. Prove both removal directions and compare the exact configuration effects."
  - id: CR-10
    truth: "A fresh blocked inspection gives accurate status and reasons without allowing installation."
    status: failed
    category: product
    requirements: [PBO-01, PBV-01, PBV-02]
    threats: [T-01-12]
    reason: "The fresh status blocks the action, but the document renders cached status and version and leaves out the fresh reasons."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 167–183 and 466–474 show stale availability in blocked Info."
    missing:
      - "Use fresh scoped status, version and reasons for blocked Info and assert them in R9 along with no dispatch, no write and a usable Back path."
  - id: CR-11
    truth: "A mutation from a scoped marketplace catalog preserves the originating page and Back path."
    status: failed
    category: product
    requirements: [PBO-01, PBV-01, PBV-02]
    reason: "Refresh discards the navigation stack and restores only the root and at most a plugin detail. This skips the marketplace and catalog, including on a scoped install."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "Lines 652–684 discard scoped ancestors and interpret the root cursor as a plugin-row index on all tabs."
    missing:
      - "Rebuild surviving navigation positions using refreshed scoped identities and restore the nearest surviving row. Prove install, uninstall and refusal from the scoped catalog, including each Escape and the matched pin transitions."
  - id: CR-12
    truth: "K9 fails when an older inspection replaces a newer selection after the old read resolves."
    status: failed
    category: test
    requirements: [PBV-02]
    threats: [T-01-16]
    reason: "The settlement wait uses offset zero and accepts the already drawn second detail. Closing the fixture writer does not establish that the browser processed the old read."
    artifacts:
      - path: features/lib/plugin-picker.ts
        issue: "Lines 249–256 allow a previous ready frame to satisfy this barrier."
      - path: features/step_definitions/plugin/picker.steps.ts
        issue: "Lines 436–441 await release and the generic screen predicate only."
    missing:
      - "Wait for an observable completion boundary for the old read and verify the newer detail with a fresh interaction. Exercise the old-after-new promise order in the owner test and prove that K9 fails on stale repaint."
  - id: CR-13
    truth: "R5 independently proves the complete changed configuration and preserves every unrelated file."
    status: failed
    category: test
    requirements: [PBL-02, PBV-02]
    threats: [T-01-16]
    reason: "The assertion looks for a plugin substring, then discards the changed target bytes before comparing maps. It can miss a lost marketplace, altered sibling fields or an incorrect enabled value."
    artifacts:
      - path: features/step_definitions/plugin/picker.steps.ts
        issue: "Lines 444–458 replace or remove the target from the observed file comparison."
    missing:
      - "Compare the complete parsed target against independent expectations for both R5 examples while checking byte identity of untouched files. Prove a retained plugin key with an altered sibling or enabled value fails."
warnings:
  - id: WR-01
    category: presentation
    requirements: [PBV-01]
    path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    reason: "Lines 853–876 wrap the description before reserving a component row. At 60×20 a long description can suppress the summary without a truncation marker. The pin reserves that row when room permits."
    missing: "Reserve room for the summary, mark clipped prose and compare the long detail frame at 60×20. Record explicit approval if the presentation is intentionally changed."
---

# Phase 1 Verification Report

**Goal**

Users can install a plugin from a local marketplace in a running Pi session and continue browsing.

**Verdict**

`gaps_found`. The ordinary install journey works in the exercised cases. Phase 1 must stay open. Four high-severity threats and two medium-severity threats remain open, and the comparison and production suites miss branches of the controls already shipped.

**Verification scope**

Initial verification of merged head `6665cbbb4`. The build inputs match `0cb99ab10`, which passed `npm run check` on Node v26.15.1. The archived terminal run at `cf8f4557d` also has identical build inputs. The combined gate and full matrix were reused. The named tests and probes below ran independently in this verification. No previous verification or accepted override exists.

## Observable Truths

VERIFIED denotes evidence for the stated truth at its stated scope. FAILED rows contain a product or coverage blocker. Plan truths that narrow a roadmap criterion are listed separately to show which boundaries pass.

| Source | Truth | Status | Evidence |
| --- | --- | --- | --- |
| Roadmap 1 | Both aliases, empty guidance, argument errors and existing noninteractive behavior | VERIFIED | Register and router delegate to the same browse handler. Arguments are rejected before the mode guard. A1–A6, E1–E2 and the focused print test cover the public contracts. |
| Roadmap 2 | Addable Browse, distinct scoped Installed and inert catalog text | FAILED | Scoped joins and original dispatch identifiers hold. CR-04 disproves action isolation and CR-03 exposes sensitive source text. |
| Roadmap 3 | Scoped local install with warning, independent layer, matching effects and safe cancel | VERIFIED | I1–I3, I6–I8, I10 and K1 prove the principal install and cancel paths. CR-13 remains a separate coverage gap for adding a declaration to an existing installation. |
| Roadmap 4 | One production call, refreshed rows, accurate outcomes and safe exit | FAILED | Duplicate confirmation and dismissal pass. CR-01, CR-02 and CR-05–CR-11 affect confirmation, results or navigation. |
| Roadmap 5 | Every interaction has a regression-sensitive reference comparison and production proof | FAILED | The matrix passed for exercised tuples. CR-01, CR-04, CR-05, CR-07, CR-08, CR-10, CR-11 and WR-01 leave unapproved differences or uncovered states. CR-12 and CR-13 weaken production proof. |
| 01-01 | Adjacent confirms cause one Project/Base write and result | VERIFIED | R1 asserts the real installation, and the focused browser test proves one dispatch while busy. |
| 01-01 | Empty/diagnostic-only calls do not claim success, and cancel leaves both scopes intact | VERIFIED | Silent handler tests and K1/K2 prove result and persistence boundaries. |
| 01-01 | Equal-looking rows and diagnostics retain action-local ordering and reload facts in a single result | FAILED | Collection is action-local and ordered. The projection drops target reasons and the footer drops later diagnostics. CR-06, CR-07. |
| 01-01 | Invalid flags beside surplus text stay invalid and dispatch no action | VERIFIED | Parser arguments precede the mode gate. A3 and A6 check mixed invalid input and no writes. |
| 01-01 | Bare, whitespace and explicit Browse agree and direct noninteractive callers to list | VERIFIED | Router and register owner tests, E1/E2 and A1/A2/A4/A5. |
| 01-01 | Argument errors precede mode refusal and notifications keep their transport | VERIFIED | A6, mode refusals, notification isolation tests and the named print test. |
| 01-02 | 60×20 and 61×21 usable, smaller views inert and resize restores focus | VERIFIED | The size guard checks render and live viewport. K4, E1 and the viewport owner tests verify the boundary. |
| 01-02 | Adjacent identical-looking frames are distinct and a changed focus cell fails | VERIFIED | Fresh comparator self-test and archived focus control. |
| 01-02 | Empty fixture has frames and missing pin, run or side fails | VERIFIED | Fresh isolated live E1 and I1 probe, pin check and missing-evidence controls. |
| 01-02 | Ordered events and resize acknowledgments reach both hosts, and missing or reordered steps fail | VERIFIED | Comparator validates transition records and exact ordered inputs. Self-test rejects missing transitions and sequences. |
| 01-02 | Terminal cell comparison preserves wide cells, combining marks and 79/80-column boundaries | VERIFIED | Comparator uses styled terminal cells. C7 and the archived size sweep exercise both boundaries, with exact cell comparison. |
| 01-03 | Both empty aliases stay open and unreadable sources are distinct | VERIFIED | E1/E3/E4 and active empty and broken-catalog owner checks. |
| 01-03 | Empty, one-offer and empty Installed states are distinct, with no fabricated choices | VERIFIED | `readScope` records unreadable catalog separately. E1/E3/E4, I1 and empty browser checks. |
| 01-03 | Equal, clipped and canonically similar names retain raw scoped identity | VERIFIED | C2–C4, C6 and same-name owner tests use underlying raw identity. |
| 01-03 | Empty or control-only descriptions cannot add a selectable row or hide trust | VERIFIED | C7 and browser detail tests. The trusted warning is rendered separately from the offer text. |
| 01-03 | Terminal control bytes are cleaned, wide and combining strings fit, and selection uses the raw identifier | VERIFIED | `clean`, cell helpers and parser round-trip checks. C5–C7 establish this narrower byte/identity boundary. CR-04 concerns printable lookalikes. |
| 01-03 | Escape, Ctrl+C and undersized resize leave Pi usable and restore focus | VERIFIED | K4/K6 and the late-dismissal and live viewport tests. |
| 01-04 | Same-name installations in two scopes coexist, and Base/Local declare one per-scope installation | VERIFIED | I7, I8 and R5 exercise independent records and layer membership. CR-13 concerns unrelated changes within the R5 target file. |
| 01-04 | User fallback occurs only for absent Project marketplace, and unreadable layers refuse | VERIFIED | I3, I5 and I9 plus `readScope`, `checkTarget` and fresh Info offer checks. |
| 01-04 | Valid User/Base preference and explicit layer survive scoped changes, and pending overrides are preserved | VERIFIED | I2, I6 and I8, including false values and forced Local. |
| 01-04 | Each confirmed choice has an independent exact typed-equivalent effect comparison | FAILED | Fresh installs and companion activation are proven through I2/I7/I8/I10. The R5 declaration-only target can change outside the allowed delta undetected. CR-13. |
| 01-04 | All outcomes are accurate and second-scope install keeps the original page at Info | FAILED | I7 and its owner test prove the ordinary second-scope route. CR-06–CR-11 cover missing or inaccurate outcome branches and dropped ancestors. |
| 01-04 | Interrupt, disposal and host reload leave no obsolete view or orphaned work | VERIFIED | `dispose` advances the epoch and the handler awaits `settle`. K6–K8 and late-dismissal owner tests verify the lifecycle. |
| 01-05 | Every delivered visual interaction has independently paired states and unexplained drift fails | FAILED | Comparator sensitivity is proven. The delivered routes still contain unexercised differences, including Left from Cancel and minimum-size long detail. |
| 01-05 | Similar examples and same-name scope records have distinct observable assertions | VERIFIED | C2–C4 and I7 independently match scoped records and effects. Case audit keys include example and profile. |
| 01-05 | Empty case IDs/results fail and both Cucumber profiles execute actual cases | VERIFIED | `checkInventory`, archived profile results, the isolated pair and matrix missing-case self-test. |
| 01-05 | Wrong scope, order, missing artifact, early close and stale results fail the respective production journeys | FAILED | K9 can see the newer ready frame before the stale read completes. R5 can hide unrelated changes. CR-12, CR-13. |
| 01-05 | Both READMEs describe supported browser use and return to the editor | FAILED | Ordinary entry/exit instructions and localized copies exist. The documented single-screen Escape behavior fails after a mutation from a scoped catalog. CR-11. |

## Required Artifacts and Wiring

| Plans | Substantive artifacts and live links | Status |
| --- | --- | --- |
| 01-01 | `edge/register.ts` injects the registered handlers into `edge/handlers/plugin/browse.ts`. Browser actions round-trip through parsing and the state generation gate, then through the same handlers and invocation-local TUI capture in `shared/notification-dispatch.ts`. `scripts/tui-verify.mjs` drives the running extension through `features/lib/plugin-picker.ts`. | WIRED. Outcome projection has CR-06–CR-09. |
| 01-02 | `scripts/tui-reference.mjs` verifies and extracts the pin, then uses `features/lib/pi-tui.ts` and the explicit reference entry path in `pi-rpc.ts`. `tui-compare.mjs` consumes the case registry and checks independently captured paired frames and events. | WIRED and exercised in fresh probes. |
| 01-03 | `readScope` loads real scoped list payloads via `orchestrators/plugin/list-flow.ts`, with the active MCP implementation and cache. `ctx.ui.custom` owns `PluginBrowser`. Cucumber picker steps and the replay both reach the PTY driver. The registered-cache owner test exists and built cleanly. | WIRED. Data is live. CR-03, CR-04 and CR-11 affect display or refresh. |
| 01-04 | `checkTarget` reads physical layers and marketplace precedence from `orchestrators/plugin/shared.ts`. Registered `pluginInfo` supplies fresh inspection. Registered Install receives scope and optional Local, with its ordinary defaultEnabled behavior. `PluginBrowser` callback refreshes via `makeBrowseHandler`, and `browser-install.ts` compares the typed twin. | WIRED. CR-02, CR-05, CR-08, CR-10 and CR-13 identify outcome and target boundaries that need coverage or correction. |
| 01-05 | `--all` consumes the modeled case matrix. `tui-browser-cases.mjs` connects to concrete `features/plugin/tui/` examples, and `tui-case-audit.mjs` checks recorded positive and negative outcomes. `01-CASES.md` and `docs/interactive-tui-harness.md` document the audit, commands and artifacts. Both READMEs document the browser. | WIRED. The delivered route inventory and driver checks need the gap cases. |

The GSD artifact and link checks were run against all five plans. Their literal path check reports the original `features/plugin/browse.feature` as missing for 01-01, 01-03 and 01-04. The final phase moved those scenarios to `features/plugin/tui/`, where the named cases and step definitions run. The tool also misses relative imports, a directory endpoint and injected callbacks. The source and test traces above resolve the corresponding links. These mechanical results do not indicate missing production routes.

### Data Flow

| Rendered data | Production source | Status |
| --- | --- | --- |
| Marketplace counts, offers and installed rows | Scope state and marketplace readers → scoped list payloads → browser root and catalog collections | FLOWING. Source display needs redaction. CR-03. |
| Detail and confirmation | Registered offline Info, physical layer read and recheck → scoped form and document | FLOWING. Blocked Info reads cached list fields. Toggle and remove preview lose required layer facts. CR-02, CR-05, CR-10. |
| Result and refreshed records | Real command → action-local TUI capture → result projection → browser footer and refreshed list payloads | FLOWING. CR-06–CR-09 affect result accuracy and visibility. CR-11 drops navigation ancestors. |
| Prototype expectations | Verified pinned Git blobs → reference-only Pi app → paired terminal-cell capture | FLOWING, independent of product output. Reference fixture writes are simulated. The Cucumber and standalone paths assert durable production effects. |

## Requirements Coverage

All nine Phase 1 IDs from `REQUIREMENTS.md` appear in PLAN frontmatter. No orphaned Phase 1 requirement exists.

| ID | Plans | Status | Evidence |
| --- | --- | --- | --- |
| PBN-01 | 03, 05 | SATISFIED | A/E journeys, common registered entry and empty guidance. |
| PBN-02 | 01, 05 | SATISFIED | A1–A6, argument-first guard and preserved print, JSON and RPC transport. |
| PBC-01 | 03, 04, 05 | SATISFIED | C1–C4 and C6, scoped catalog joins, addable default rows and raw identifiers. |
| PBC-06 | 03, 04, 05 | BLOCKED | Control bytes are neutralized. Printable action lookalikes and unsafe credential display remain. CR-03, CR-04. |
| PBO-01 | 01, 04, 05 | BLOCKED | The busy guard and refresh run. Safe confirmation, truthful results and preservation of the scoped route fail in other branches. CR-01, CR-02, CR-05–CR-11. |
| PBO-07 | 01, 03, 04, 05 | SATISFIED | Overlay lifecycle, late completion owner test and terminal close, interrupt, reload and reopen cases. |
| PBL-02 | 01, 03, 04, 05 | BLOCKED ON PROOF | I2/I7/I8/I10 prove real installs, retained overrides and MCP activation. R5 leaves the declaration-only target unchecked beyond substring presence. CR-13. |
| PBV-01 | 02, 03, 05 | BLOCKED | The comparator works and the archived matrix covers its registered tuples. Unapproved drift remains on already available routes. |
| PBV-02 | 01, 02, 03, 04, 05 | BLOCKED | The public cases run. Exceptions and boundary variants identified above lack regression-sensitive assertions, and K9/R5 can pass despite a broken behavior. |

### Decision Coverage

The CLI reported no trackable decisions in CONTEXT.md. Manual tracing confirms the Pi-owned persistent session, existing typed defaults, independent prototype pin and disposable neutral fixtures. D-PBT-04 governs the tests-first replay. The user approved hiding unfinished controls, and the case ledger records the exact omissions and expiry. It records the temporary unchecked Prune path with Phase 5 expiry. Cancel, enable/disable, install outcomes and Back are delivered paths whose defects require Phase 1 closure.

## Executed Checks and Evidence

| Check | Result |
| --- | --- |
| Focused browser test `rejects repeated confirmation while a write is outstanding` | PASS. One named test executed. |
| Focused browser test `dismisses a pending write on Escape and drains a late rejection without another notification` | PASS. One named test executed. |
| Focused browse handler test `keeps skipped dependencies, changed dependencies and diagnostics beside one success` | PASS for separate member rows and diagnostics. The test does not establish that target reasons survive. |
| Focused browse handler test `refuses browse in print with only the error and remedy before state or picker access` | PASS. One named test executed. |
| `gsd_run run-with-timeout 30 -- node scripts/tui-reference.mjs --probe` | PASS. Exit 0, three checks. Empty E1 and populated I1 use separate real Pi processes, entries and homes. |
| `gsd_run run-with-timeout 30 -- node scripts/tui-compare.mjs --self-test` | PASS. Exit 0, five checks, 25 matching control frames. The comparator rejects altered focus and cells, sequences and missing evidence. |
| Retained `npm run check` at `0cb99ab10` | PASS. `tmp/p1w4-check.log` records 2,716 Adapter and 251 Builtin scenario passes, seven Linux-only skips on macOS and 408 direct coverage records. The build-input diff against merged head was empty. |
| Retained `node scripts/tui-compare.mjs --all` at `cf8f4557d` | Parsed `final-matrix.json` independently. 1,067 distinct passing runs and 9,030 planned and matched transitions at the local pin. Sampled paired archive metadata and uninstall event records. The reviewed tree has the same runtime and harness files. |

### Test Quality Audit

| Evidence | Strongest level and limitation |
| --- | --- |
| Pi fixture and Cucumber effects for I1/I2/I7/I8/I10, K1 and R1 | Behavioral and value-level proof with separate homes, typed companions, exact staged resources and post-reload checks. |
| Pinned visual comparator | Independent expectation provenance and exact terminal-cell assertions. No production frame is used as its own oracle. Passing tuples do not imply coverage of the missing branches. |
| K9 | Driver assertion gap. Existing ready output can satisfy the settling wait. The production epoch guard is substantive. CR-12 does not establish a production stale repaint. |
| R5 Base and Local | Assertion gap. The existing negative removes the declaration, which the substring catches. A lost sibling with the declaration retained escapes it. CR-13 does not establish a production configuration write defect. |
| M3, C5 and R9 | Fixture or assertion boundaries. Single Right is insufficient to test arrow semantics. Mid-line markers miss renderer-aligned lookalikes. R9 checks Info and action absence but misses stale status and reasons. The separately traced product defects remain open. |

No disabled phase-linked owner test or circular expected-frame path was identified. The archived orphan-dependency fixture deliberately checks Prune off and proves the expected surviving Project dependency and User installations for that approved interim behavior. That fixture cannot establish safe navigation at confirmation or retention after a change between preview and confirmation.

### Anti-Patterns and Warning

The changed runtime, test and harness files have no unreferenced TBD, FIXME or XXX blocker. Empty arrays and guarded returns used for initialization, unavailable state or cancellation have real producers and consumers. WR-01 is an unapproved visible clipping difference in a delivered detail. It remains a warning and has a machine-readable closure item above. PBV-01 remains blocked by broader parity failures and the missing tuples.

### Prohibition Review

The plans contain seven judgment-tier prohibitions. Code and test evidence supports the following interim judgments. Human judgment is still required before closure. These are **unverified-prohibition — human review recommended** items.

| Plan | Prohibition and interim evidence |
| --- | --- |
| 01-01 | A returned handler, warning, skipped declaration or closed view cannot imply an activated install. The silent/declaration-only owners, action-local capture and reload separation exercise the stated invariant. |
| 01-02 | Production output cannot be the expected frame source. The independent pin, fresh isolation probe and negative comparison controls support this. |
| 01-03 | An empty catalog cannot bootstrap or download by itself. E1, the offline read path and empty control list support this. |
| 01-03 | Display collisions cannot substitute another plugin or scope. Raw scoped records and the parser round-trip, C4/C6 and owner tests support this. |
| 01-04 | Local-only declarations and overrides cannot be silently promoted or replaced. I6 and I8 support the exercised installs. Full R5 changed-file proof remains open. |
| 01-04 | Dismissal cannot imply rollback or activation. The browser suppresses late drawing and the command waits for settlement, as the owner test and K7 show. |
| 01-05 | Reference simulation cannot stand in for actual installation evidence. Cucumber and the standalone replay check separate real effects. Missing effect assertions remain a PBV-02 gap. |

## Gaps Summary

The four safety blockers are destructive confirmation semantics, a stale uninstall retention promise, credential disclosure, and printable action spoofing. The security record also reopens outcome accountability and test evidence. Its frontmatter counts four high-severity threats while its register and audit trail show six open threats overall. Phase 1 cannot advance with any of them open.

Use the structured gaps for a tests-first closure pass, one functional area at a time. Fix the exposed behavior and add proof for each uncovered branch. Rerun the affected independent frame tuples and the production cases with a failing control before the combined gate. Later phases own the staged controls, including Prune and Keep data. The existing safety, outcome and navigation defects require Phase 1 closure.

_Initial verification 2026-12-21T19:25:52Z. Verifier gsd-verifier._
