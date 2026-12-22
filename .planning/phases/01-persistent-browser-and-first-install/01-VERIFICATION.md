---
phase: 01-persistent-browser-and-first-install
verified: 2026-12-22T05:03:24Z
status: gaps_found
score: 27/33 must-haves verified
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
    ".planning/phases/01-persistent-browser-and-first-install/01-06-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-06-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-07-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-07-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-08-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-08-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-09-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-09-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-10-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-10-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-11-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-11-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-12-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-12-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-13-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-13-SUMMARY.md",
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
    "extensions/pi-claude-marketplace/shared/notification-resolve.ts",
    "extensions/pi-claude-marketplace/shared/redact-credentials.ts",
    "features/lib/browser-install.ts",
    "features/lib/pi-registry-probe/extension.ts",
    "features/lib/pi-rpc.ts",
    "features/lib/pi-tui.ts",
    "features/lib/picker-inspection.ts",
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
    "test/edge/handlers/plugin/uninstall.test.ts",
    "test/edge/register.test.ts",
    "test/orchestrators/plugin/info.test.ts",
    "test/orchestrators/plugin/shared.test.ts",
    "test/orchestrators/plugin/uninstall.test.ts",
    "test/platform/pi-api.test.ts",
    "test/shared/notification-dispatch.test.ts"
  ]
"covered_digest": "v4:sha256:8bc2d366cfade2e35dc9d510f9c778485f8603cda32762ac14f713ecb6b3ed43"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 24/33
  gaps_closed:
    - "CR-01 fixed directional selection in the exercised confirmation cases."
    - "CR-02 enforces the confirmed disposition under the write lock."
    - "CR-05 selects the layer controlling the effective state."
    - "CR-06 preserves the target diagnostics in the result projection."
    - "CR-08 classifies a committed disabled installation and focuses Info."
    - "CR-09 reports a changed declaration and retained installation."
    - "CR-10 displays fresh blocked Info and reasons."
    - "CR-11 restores the originating scoped catalog and its parents."
    - "CR-12 proves settlement before the fresh Info assertion."
    - "CR-13 compares the complete changed document and untouched files."
    - "WR-01 reserves the component summary and marks clipped prose."
  gaps_remaining:
    - "CR-14 narrows CR-03 to credential-bearing URL forms that the prose redactor mishandles."
    - "CR-15 narrows CR-04 to visually ignored prefixes that evade the row guard."
    - "CR-16 preserves the CR-07 visibility concern for results lost before the overflow view can open."
  regressions: []
gaps:
  - id: CR-14
    truth: "Marketplace credentials remain private on each browser source surface."
    status: failed
    category: safety
    requirements: [PBC-06, PBV-02]
    threats: [T-01-19, T-01-24]
    reason: "The structured source identity is sent through a prose scanner. Valid URL punctuation can end its match early and leave query secrets in the public label."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "readScope passes sourceLogical output to redactCredentials before it is rendered."
      - path: extensions/pi-claude-marketplace/shared/redact-credentials.ts
        issue: "Prose URL matching and query splitting do not respect full parsed query values."
    missing:
      - "Create the display label from the parsed source. Redact complete user information and query values and use a safe fallback for unformattable input."
      - "Test every source display and verify a change in private identity still refuses the pending install."
  - id: CR-15
    truth: "Catalog prose remains visibly distinct from focused actions and result rows after wrapping."
    status: failed
    category: safety
    requirements: [PBC-06, PBV-01, PBV-02]
    threats: [T-01-07, T-01-25]
    reason: "The prefix check skips spaces and format code points. A zero-width combining mark can remain before a reserved glyph and leave that glyph aligned with the true focus marker."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "safeProse inspects code points, and proseRows sends the resulting line to the terminal."
      - path: features/step_definitions/plugin/picker.steps.ts
        issue: "The lookalike assertion matches a raw string prefix and misses marker alignment in terminal cells."
    missing:
      - "Separate untrusted prose from the trusted action and result gutters for all wrapped lines and retain raw dispatch identifiers."
      - "Assert the rendered marker positions for leading and wrapped invisible prefixes at 60×20 in monochrome and color."
  - id: CR-16
    truth: "A committed action's full outcome survives navigation ignored during the refreshed inspection."
    status: failed
    category: product
    requirements: [PBO-01, PBV-01, PBV-02]
    threats: [T-01-12]
    reason: "The follow-up read displays Working while handleInput clears the saved notice before applying its reading guard. Both an inline result and a result document can be lost."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "mutate saves the outcome, reconcile starts a read, and handleInput clears the notice before declining navigation."
    missing:
      - "Keep a result until Pi presents it, including long results under D-PBT-05. Preserve Escape and superseded-read handling."
      - "Hold the post-write inspection open, send Down, then verify the summary, last diagnostic, refreshed selection and one actual write."
  - id: CR-17
    truth: "The displayed selection identifies which Uninstall confirmation action Enter will run."
    status: failed
    category: safety
    requirements: [PBO-01, PBV-01, PBV-02]
    threats: [T-01-38]
    reason: "When Pi's inverse style emits plain text, arrow navigation changes the confirmation cursor without a visible difference."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "The prompt renders both cursor positions with the same displayed cells whenever inverse is the identity function."
    missing:
      - "Provide a visible choice when inverse formatting is unavailable. Record the resulting capability difference from the pinned prototype."
      - "Drive both choices with styling explicitly disabled, check selected terminal cells before confirming, and assert cancellation preserves files while explicit confirmation removes only the requested target."
warnings:
  - id: WR-02
    category: evidence
    requirements: [PBV-01]
    path: scripts/tui-compare.mjs
    reason: "The exact folder name documented for replay fails for restored refusal runs. The parent journey and full sweep still execute that branch."
    missing: "Resolve each archived folder name to its journey with the same viewport and appearance and assert replay without duplicate full-sweep runs."
---

# Phase 1 Verification Report

**Goal**

Users can install a plugin from a local marketplace in a running Pi session and continue browsing.

**Verdict**

`gaps_found`. The normal local installation route works and retains its browser path. Four defects in delivered routes block Phase 1. A separate replay defect blocks selecting an archived refusal run by its exact folder name.

**Scope**

First re-verification after the gap closure, on `features/tui` at `145378a244e29`. The combined build inputs match `9cfc617d6`. The prior report's 33 truths remain the score denominator for comparison. The closure plans are checked separately below.

## Goal Achievement

### Observable Truths

| Source | Truth | Status | Evidence |
| --- | --- | --- | --- |
| Roadmap 1 | Both aliases, empty guidance, argument errors and existing noninteractive behavior | VERIFIED | Register shares the browse handler. Argument validation precedes the mode guard. A1–A6 and E1–E5 cover entry and refusal, and the fresh E1 probe reached the empty view. |
| Roadmap 2 | Addable Browse, distinct scoped Installed and inert catalog text | FAILED | Scoped rows and original identities are intact. CR-15 shows action impersonation. CR-14 exposes query credentials on source displays. |
| Roadmap 3 | Scoped local install with trust warning, independent layer, matching effects and safe install cancellation | VERIFIED | I1–I3, I6–I8 and I10 assert real artifacts and scope/layer choices, K1 checks untouched files, and R5 now checks both complete declaration documents. |
| Roadmap 4 | One production call, refreshed rows, accurate outcomes and safe exit | FAILED | One dispatch and refresh work on the ordinary path. CR-16 loses outcome before display. CR-17 can hide a destructive selection. |
| Roadmap 5 | Each interaction is replayable and a changed frame or effect fails the respective proof | FAILED | The archived matrix establishes the enumerated cases. CR-14–CR-17 lack paired/production boundary coverage. WR-02 breaks the documented exact-folder lookup for the restored refusal. |
| 01-01 | Adjacent confirms cause one Project/Base write and result | VERIFIED | Busy guard, named owner test in prior verification and R1 persisted install. |
| 01-01 | Empty or diagnostic-only calls avoid false success and cancel leaves both scopes intact | VERIFIED | Silent handler owners and K1/K2. |
| 01-01 | Equal-looking rows and diagnostics retain action-local ordering and reload facts in one result | FAILED | Projection retains ordering. CR-16 suppresses the only presentation after refresh starts a read. |
| 01-01 | Invalid flags beside surplus text stay invalid and dispatch no action | VERIFIED | Argument-first router path and A3/A6. |
| 01-01 | Both aliases and whitespace agree and noninteractive calls get list guidance | VERIFIED | A1/A2/A4/A5 and E1/E2 exercise the shared registered route. |
| 01-01 | Arguments precede mode refusal and output uses the selected transport | VERIFIED | A6 and output isolation test, with no picker access on the print refusal. |
| 01-02 | 60×20 and 61×21 work, smaller views are inert and resize restores focus | VERIFIED | Live viewport guards, K4 and owner tests. This concerns the size threshold. CR-17 concerns styling capability. |
| 01-02 | Identical-looking adjacent frames remain distinct and a changed focus cell fails | VERIFIED | Fresh comparator self-test rejects changed style on equal text. |
| 01-02 | Empty fixture yields frames and missing pin, run or side fails | VERIFIED | Fresh E1/I1 probe used separate homes, entry modules and process IDs. Self-test rejects missing evidence. |
| 01-02 | Ordered events and resize acknowledgments reach both hosts and drift fails | VERIFIED | Comparator validates input records and the self-test rejects missing and reordered transitions. |
| 01-02 | Cell comparison preserves wide cells, combining marks and 79/80 boundaries | VERIFIED | Cell-level comparison with C7 and archived viewport sweep. This checks the comparator's rendering evidence. |
| 01-03 | Both empty aliases stay open and unreadable catalogs are distinct | VERIFIED | E1–E4 and empty/broken catalog owner test. |
| 01-03 | Empty, one-offer and empty Installed states remain distinct | VERIFIED | Real `readScope` counts, E1/E3/E4 and I1. |
| 01-03 | Equal, clipped and canonically similar names retain raw scoped identity | VERIFIED | C2–C4/C6 and exact raw identifiers at dispatch. |
| 01-03 | Empty or control-only prose adds no action and leaves trust visible | VERIFIED | C7 and browser tests. |
| 01-03 | Control bytes are cleaned, wide and combining strings fit, and identifiers remain raw | VERIFIED | Control cleanup, terminal cell helpers and C5–C7 prove this boundary. CR-15 concerns visually indistinguishable printable markers. |
| 01-03 | Escape, Ctrl+C and undersized resize leave Pi usable | VERIFIED | K4/K6 and late dismissal behavior. |
| 01-04 | Two scoped installations coexist, with Base/Local declaring one per scope | VERIFIED | I7/I8 and R5 exact saved state. |
| 01-04 | User fallback requires absent Project marketplace and unreadable layers refuse | VERIFIED | I3/I5/I9, `readScope` and `checkTarget`. |
| 01-04 | Scope preferences, explicit layers and pending override values survive | VERIFIED | I2/I6/I8, including false enabled and forced Local. |
| 01-04 | Confirmed choices have independent typed-equivalent effects | VERIFIED | I2/I7/I8/I10 compare installations and activation. R5 removes the previous declaration-only proof gap. |
| 01-04 | Outcomes are accurate and second-scope install keeps the original page at Info | FAILED | I7 verifies second-scope Info. In a scoped marketplace a pending refresh can swallow either result presentation. CR-16. |
| 01-04 | Interrupt, disposal and host reload leave no obsolete view or orphaned work | VERIFIED | Epoch invalidation and `settle` drain after disposal, checked by K6–K8 and named late-dismissal behavior. |
| 01-05 | Every delivered visual interaction has an independent paired comparison | FAILED | All 1,531 registered runs match. Styling-disabled confirmation, catalog boundaries and the result-during-read event lack equivalent coverage. WR-02 affects exact replay selection. |
| 01-05 | Similar examples and same-name scope records use distinct assertions | VERIFIED | C2–C4 and I7 plus independent profile/example ledger keys. |
| 01-05 | Empty IDs/results fail and both production profiles run | VERIFIED | Inventory rejects missing IDs/results. Both archived report streams have independent row and step counts. |
| 01-05 | Wrong scope, order, missing artifacts, early close and stale reads fail the respective journeys | VERIFIED | K9 now requires the old read to settle, and R5 checks the exact config and footprint. The archived fault proofs and clean runs bind each assigned failure to its assertion. |
| 01-05 | Both READMEs describe supported usage and return to the editor | VERIFIED | K10 and owner tests now prove the documented scoped Back path, including after operations. |

### Gap Closure Plans

| Plan | Disposition | Evidence |
| --- | --- | --- |
| 01-06 | Arrow assignments, Tab cycling and separate evidence verified for styled selection. Visible selection fails when inverse is unavailable. | `navigate` assigns a fixed direction and cycles only on Tab. M3-left/arrows/tab/reverse exercise distinct events and unchanged files on Cancel. Rendering uses inverse only. CR-17. |
| 01-07 | Verified for both locked removal races and ordinary typed behavior. | The preview carries the full expectation via the internal handler argument. `decideRemoval` compares the locked decision before either write branch. M4 cases reject both changes and preserve files. |
| 01-08 | Component summary, empty prose and raw identity checks pass. Redaction and visual separation fail at additional inputs. | C8/C9 establish the original cases, C10 and its named owner show the summary at 60×20. CR-14 and CR-15 remain. |
| 01-09 | Verified. | The own Local enabled value and membership select the controlling layer. M5 examples cover Space and form defaults. M6 checks both changed declarations, preserved installations and unchanged reload. |
| 01-10 | Result projection, disabled installation and overflow paging work when the notice reaches rendering. Full delivery still fails. | R11–R13 and the overflow owner show target/member notes and a final warning on settled screens. The fresh delayed-read control shows an ignored key erasing short and long results. CR-16. |
| 01-11 | Verified. | R9 uses the fresh unavailable result and reasons. K9 compares ordered inspection events through the dedicated observer, then opens Info for the newer selection. The archived fault fails after the old read settles. |
| 01-12 | Scoped route restoration verified. Exact restored-folder selection warns. | The fresh owner test traversed two refreshes. K10 install/removal/refusal checks each parent and the correct scope. The archived restored refusal proves the path exists. WR-02 covers exact replay lookup. |
| 01-13 | Exact declaration changes, retained-key fault controls and assigned profile proofs verified. Complete branch coverage remains open. | Both R5 variants compute expected state independently, compare the changed document and both scope maps, and catch lost source, sibling and enabled value with the selected key retained. CR-14–CR-17 expose additional branches outside the archived inventory. |

### Required Artifacts and Key Links

| Plans | Substantive artifacts and production wiring | Status |
| --- | --- | --- |
| 01-01, 01-03, 01-04 | `edge/register.ts` injects the typed handlers into `browse.ts`. The Pi custom component owns the browser. Scoped reads use active MCP selection and the completion cache. The chosen target goes through parsing, mode/generation checks and invocation-local TUI capture. | WIRED |
| 01-02, 01-05 | `tui-reference.mjs` loads the pinned Git tree and isolated entry, `pi-tui.ts` drives both processes and `tui-compare.mjs` compares the shared case inputs and terminal cells. | WIRED. Exact restored folder selection has WR-02. |
| 01-06, 01-07 | Cucumber steps send the keys to Pi. The form passes a frozen expectation through `browse.ts` and `handlers/plugin/uninstall.ts` to `decideRemoval`. | WIRED. Focus rendering has CR-17. |
| 01-08, 01-09 | `readScope` keeps a private identity and supplies a display label and effective toggle target to the browser. C8–C10 and M5/M6 exercise the display and persistence. | WIRED. Source rendering and prose have CR-14/15. |
| 01-10, 01-12 | `resultFor` projects the actual target/member rows. `mutate` receives them, refreshes the scoped data, and `reconcile` restores surviving pages. | WIRED. CR-16 clears stored results before presentation. |
| 01-11, 01-13 | Fresh Info and the inspection observer connect to R9 and K9. `picker.steps.ts` checks R5 against precomputed expectation and actual files. The proof script and case audit check row, profile, action and failing assertion. | WIRED |

GSD artifact and link queries ran against all 13 plans. Three artifact checks identify the original `features/plugin/browse.feature` pathname. The moved scenarios have live replacements under `features/plugin/tui/`. The literal key-link query misses relative imports, injected callbacks and Cucumber bindings. The source and execution paths in the table resolve those links.

### Data Flow

| Displayed data | Real source and consumer | Status |
| --- | --- | --- |
| Marketplace, offer and installation rows | Scoped marketplace records, configuration and list payload → `readScope` → live browser lists | FLOWING. CR-14 affects the source label. |
| Offer, details and removal authority | Offline typed Info and physical layers → fresh form and preview → production operation | FLOWING. CR-15 affects the visual boundary around prose and CR-17 the confirmation cue. |
| Outcomes and refreshed rows | Production command presentation → scoped capture and result projection → notice or result page and reconciled catalog | FLOWING. CR-16 loses the notice during an ignored keypress. |
| Expected and actual terminal frames | Frozen pinned tree and independent running extension → separate PTY homes → comparator | FLOWING. Reference simulation supplies frame expectations. Production assertions inspect actual files. |

### Requirements Coverage

All nine IDs mapped to Phase 1 in `REQUIREMENTS.md` appear in PLAN frontmatter. There are no orphaned requirements.

| ID | Plans | Status | Evidence |
| --- | --- | --- | --- |
| PBN-01 | 03, 05, 13 | SATISFIED | Shared persistent alias behavior and empty guidance verified by A/E journeys and the fresh pin probe. |
| PBN-02 | 01, 05, 13 | SATISFIED | Arguments fail first. Terminal, print, JSON and RPC preserve their refusal and guidance contracts. A1–A6. |
| PBC-01 | 03–05, 08, 09, 12, 13 | SATISFIED | Real scoped records, addable Browse and C2–C4/C6 identity checks. |
| PBC-06 | 03–05, 08, 13 | BLOCKED | Escapes are inert and raw identity survives. Credential display and visually aligned markers remain unsafe. CR-14/15. |
| PBO-01 | 01, 04–07, 09–13 | BLOCKED | One write and refreshed data hold on ordinary paths. CR-16 loses feedback and CR-17 prevents users from seeing the selection that controls destructive dispatch. |
| PBO-07 | 01, 03–05, 11–13 | SATISFIED | Pi-owned overlay lifecycle and K4/K6–K8 interruption and reopening cases. |
| PBL-02 | 01, 03–05, 10, 12, 13 | SATISFIED | I2/I7/I8/I10 prove scoped typed-equivalent effects and R5 checks exact declaration state and untouched files. |
| PBV-01 | 02, 03, 05–13 | BLOCKED ON COVERAGE | Passed matrix is limited to its registered inputs. CR-17 is shared by the pin. It requires a verified Pi capability exception and a focused comparison, with WR-02 tracked for exact replay. |
| PBV-02 | 01–13 | BLOCKED ON COVERAGE | The observed faults have no complete public regression-sensitive scenarios for their new boundaries. Both existing profiles and assigned controls passed within the archived inventory. |

### Behavioral Spot-Checks and Probe Execution

| Check | Result |
| --- | --- |
| Named browser test `rebinds a retained installation and follows its marketplace through two refreshes` | PASS, one test. |
| Named browser test `keeps the component summary below a visibly clipped description` | PASS, one test. |
| Named browser test `pages the entire result and returns to Info on the refreshed disabled plugin` | PASS, one test. |
| Named handler test `refuses an install when only the private source token changes` | PASS, one test. The check proves private comparison. |
| `gsd-tools run-with-timeout 30 -- node scripts/tui-reference.mjs --probe` | PASS, three checks. E1/I1 loaded separate Pi entries and homes at the full pin. |
| `gsd-tools run-with-timeout 30 -- node scripts/tui-compare.mjs --self-test` | PASS, ten checks. Matched 26 control frames and rejected altered cells, sequences and missing evidence. |
| `node scripts/tui-browser-cases.mjs --audit-cases` | PASS for the committed proof inventory. 107 Adapter and 2 Builtin negative assertions have passing reruns, totaling 2,219 passing steps. Independently checked the four archived stream digests and candidate digest against `message-digests.txt`. |
| CR-16 isolated `PluginBrowser` component control using the existing delayed-inspection owner fixture | FAILS the required outcome invariant. Held the second Info promise after issuing Install from the scoped marketplace at 60×20, optionally sent Down during Working, then resolved the promise. Both short and long results were visible in the untouched controls. Both disappeared after Down. Every variant dispatched Install once. |
| `node scripts/tui-compare.mjs --case K10-refuse-restored-60x20-dark-color` | FAIL, exit 1 with `unknown case K10-refuse-restored-60x20-dark-color`. The archived matrix names this exact folder and records a passing run. |
| Retained `npm run check` at `9cfc617d6`, Node v26.15.1 | PASS, exit 0. `tmp/01-13-check.log` records 2,744 Adapter and 251 Builtin passes, seven platform skips and 408 direct coverage records. No build-input diff to reviewed head. |
| Retained `node scripts/tui-compare.mjs --all` from `e70f04e65` | Independently parsed archived `matrix.json`. 1,531 passing results, 14,174 planned and matched transitions, pinned to `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Relative to the measured replay inputs, the intervening non-planning change is the proof ledger. |

### Anti-Patterns and Evidence Classification

No unresolved debt marker or stub was found in the phase's changed runtime, harness or test files. The `XXXXXX` matches in the harness documentation are temporary filename templates.

| Finding | Classification | Verification |
| --- | --- | --- |
| CR-14 | BLOCKER · unsafe source presentation | `readScope` sends the URL identity through a prose redactor before passing the label to the marketplace views. The independently reviewed synthetic inputs expose both early URL termination and an incomplete query mask. The fresh named test establishes that the private comparison itself remains effective. |
| CR-15 | BLOCKER · unsafe catalog presentation | `safeProse` skips spacing and format categories. The review's terminal-cell observation shows the remaining visually ignored combining prefix leaves the marker in the same column as the real focus. The production assertion currently compares a raw prefix. |
| CR-16 | BLOCKER · incorrect operation feedback | Direct four-variant component observation corroborates the source ordering in `mutate`, `reconcile`, `handleInput` and `feedback`. |
| CR-17 | BLOCKER · hidden destructive selection shared by the pin | Pi changes the logical choice through `navigate`. The confirmation renderer supplies only an inverse style. Pi's Theme delegates to Chalk, which can emit plain text. The follow-up review observed a byte-identical forced-no-style frame using that method. The pin uses the same inverse-only cue. |
| WR-02 | WARNING · exact replay lookup | Direct CLI failure. The restored case runs through its parent in the full sweep. The failing lookup degrades the documented reproduction route. |

The evidence gate permits the new blockers. CR-14/15/16 concern carried-forward truth boundaries, the implementation files changed during the gap round, and the current reports contain concrete reproductions. CR-17 concerns a changed confirmation renderer file and a reproducible capability case. The security register lists six open entries covering the four product findings. Its `threats_open: 5` field counts the high-severity entries, while the current audit also includes the medium-severity outcome risk. No risk is accepted.

### Advisory (New Scope, Unevidenced)

None.

### Decisions and Staged Controls

D-PBT-01 sets the prototype contract, including safe visible choices. D-PBT-02 requires both independent terminal comparison and public effect coverage. D-PBT-03's Autoapply Inherit belongs to Phase 7 and is outside the delivered controls. D-PBT-04 governs the shared tests-first cases and distinguishes setup failures, permitted omissions, frame differences and production defects. D-PBT-05 authorizes the temporary overflow document only. The matched matrix supports the [staged control inventory](01-CASES.md#controls-that-span-phases), including Prune off through Phase 5 and the temporary overflow document through Phase 3.

The later roadmap was checked for explicit deferrals. Later work on Messages, monochrome navigation, full Uninstall options and marketplace controls does not relieve Phase 1 of protecting its currently available confirmation, feedback, source and catalog routes. None of the four blockers is deferred.

### Prohibition Review

All 15 PLAN prohibitions use the judgment tier. The visibility boundary in 01-06 remains failed under CR-17. The other 14 carry **unverified-prohibition — human review recommended** pending explicit resolution. Interim judgments support the following boundaries.

| Plans | Interim evidence |
| --- | --- |
| 01-01, 01-04, 01-10 | Diagnostic-only, default-disabled, skipped and dismissed outcomes remain distinct from activation. Local-only choices and retained overrides stay in their intended layer. |
| 01-02, 01-05, 01-13 | Reference expectations are independently pinned. Production effect checks and exact R5 footprint assertions stand on their own. |
| 01-03, 01-08, 01-09 | Empty browsing uses offline reads. Raw identity, private source comparison and effective layer facts govern selection authority. |
| 01-06, 01-07 | The actual Cancel cursor and locked retention checks preserve files in the recorded cases. Invisible confirmation focus remains unresolved. |
| 01-11, 01-12 | The observer and new Info event establish the old read boundary. Scope-aware reconciliation restores an eligible row without substituting a sibling scope. |

## Gaps Summary

Fix the four delivered behavior defects and make each new boundary fail in the corresponding production case before rechecking it against the pin. For styled-off confirmation, the pin also needs a documented capability difference and real visible selection proof. WR-02 is separate replay work. The approved control omissions and the long-result presentation exception retain their recorded expiry.

_Verified 2026-12-22T05:03:24Z by gsd-verifier._
