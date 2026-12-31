# Phase 1 — Persistent Browser and First Install

<user_constraints>

## User Constraints (from CONTEXT.md)

[VERIFIED: 01-CONTEXT.md:14-26,52-55]

### Locked Decisions

### Browser behavior
- D-PBT-01 adopts the interaction in spike 029 through TUI-S119. Show the offer inline, keep the trust warning visible and separate scope from Base or Local. Preserve existing typed defaults.
- D-PBT-02 requires comparison to the independent a0b0e3cbf prototype and regression-sensitive Cucumber scenarios for every functional branch. The comparison contract lives in REQUIREMENTS.md.
- Reuse the upstream comparison and Pi differences recorded in spike 029 on 2026-12-17. High confidence in the interaction chosen by the user. No changes to Claude plugin semantics or new persistent formats.

### Decided autonomously
- [Session] Q: "Where does an action run?" → Selected: "Await the existing handler inside the Pi custom component lifetime and capture its result per invocation." — The adapter is internal and can change independently of the command.
- [Evidence] Q: "How should cases be shared?" → Selected: "Use a small isolated marketplace fixture for corresponding Pi and prototype journeys, with independent assertions on installed files." — Test fixtures can be replaced without migration.

### the agent's Discretion
Record uncertain implementation decisions in tmp/plugin-browser-tui-decisions.md for later review.

### Deferred Ideas (OUT OF SCOPE)

Full search and pointer navigation follow in Phase 2. Fetch, cancellation of long operations and reload follow in Phase 3. Fine-grained reconciliation remains in the backlog.

</user_constraints>

## Summary

Build a single Pi overlay. Keep its controller alive across inspection, confirmation, install and refresh. Reuse the registered handlers with a private result collector for each call. Preserve the command’s actual installation, trust and recovery decisions. [VERIFIED: 01-CONTEXT.md:16-23,33-41] [VERIFIED: .planning/PROJECT.md:2170-2172]

Start with independent replay and the existing Cucumber journeys. Then deliver the session and offline catalog, followed by install and refresh. Compare each route as it lands. The December 17 study used Claude Code `2.1.348` in `fullscreen`. Pi’s persistent result and separate configuration layer are deliberate decisions. The study is historical evidence, not production acceptance. [VERIFIED: ALIGNMENT-REVIEW-2026-12-17.md:1-14] [VERIFIED: FLOW-COVERAGE.md:73-79] [VERIFIED: .planning/ROADMAP.md:47-87]

## Architectural Responsibility Map

| Capability | Primary owner | Supporting owner | Evidence |
|---|---|---|---|
| Admission | Router and browse handler | Command and generation gates | [VERIFIED: edge/register.ts:220-241] |
| Session | Pi custom component | Browser controller owns state, lifecycle and callbacks | [VERIFIED: edge/browser/plugin-browser.ts:86-105] |
| Catalog | Scoped list and info readers | Browser joins source, installation and layer facts | [VERIFIED: orchestrators/plugin/list-flow.ts:804-835] |
| Writes | Existing install handler | Locked ledger and config selection | [VERIFIED: orchestrators/plugin/install-flow-ledger.ts:747-801] |
| Evidence | PTY comparison and Cucumber | Isolated homes and real file assertions | [VERIFIED: .planning/REQUIREMENTS.md:19-54] |

<phase_requirements>

## Phase Requirements

| ID | Description | Research support |
|---|---|---|
| PBN-01 | In Pi, bare `/claude:plugin` and `/claude:plugin browse` open the same persistent browser, even with no marketplaces. Empty views explain the next available action. | Session [VERIFIED: .planning/REQUIREMENTS.md:60-60] |
| PBN-02 | Browse still rejects arguments and directs noninteractive callers to `list`. Existing print, JSON and RPC contracts remain intact. | Admission [VERIFIED: .planning/REQUIREMENTS.md:61-61] |
| PBC-01 | Browse defaults to addable plugins. Installed shows scoped records. Users can distinguish identical names across marketplaces and scopes, including a plugin already installed elsewhere. | Catalog [VERIFIED: .planning/REQUIREMENTS.md:72-72] |
| PBC-06 | Untrusted catalog text displays as inert text without executing terminal controls, spoofing action rows or breaking cell layout. Preserve original identifiers for command dispatch. | Input boundary [VERIFIED: .planning/REQUIREMENTS.md:77-77] |
| PBO-01 | An action runs the production operation once with the chosen arguments. The browser stays open, refreshes affected data and presents one outcome, including no-ops, skipped items, warnings and failures. | Result capture [VERIFIED: .planning/REQUIREMENTS.md:82-82] |
| PBO-07 | Closing, interrupting or reloading the browser leaves Pi usable. Cleanup releases owned listeners, timers and input handlers without taking over Pi’s terminal or writing directly to its output streams. | Session [VERIFIED: .planning/REQUIREMENTS.md:88-88] |
| PBL-02 | Users can install in each permitted scope and layer, including a second scope. The resulting declarations, installation, companion artifacts and retained overrides match the typed command. | Target resolution [VERIFIED: .planning/REQUIREMENTS.md:93-93] |
| PBV-01 | Each implemented interaction has a reproducible comparison between the pinned prototype and a running Pi browser. Record the matched states and any approved differences. An unexplained mismatch fails verification. | Replay [VERIFIED: .planning/REQUIREMENTS.md:122-122] |
| PBV-02 | Every functional branch has a production Cucumber scenario that fails if the behavior breaks. Trace each branch to its feature and scenario or example row. Verify effects and absence of unintended changes through the public surface. | Validation [VERIFIED: .planning/REQUIREMENTS.md:123-123] |

</phase_requirements>

## Standard Stack

Keep the existing dependencies. The manifest declares Node `^22.22.2 || ^24.15.0 || >=26.0.0`, Pi coding agent and Pi TUI development ranges `^1.9.1`, TypeScript `^6.0.3`, Cucumber `^13.3.0` and xterm headless `^6.0.0`. No new package or registry upgrade is needed. [VERIFIED: package.json:18-42,65-66]

## Architecture Patterns

```text
bare command / browse → route and generation gate → admission → refusal via existing mode
                                                        ↓ TUI
            Pi overlay ← scoped list + layer facts → Browse / Installed
                ↑                                         ↓
                │                         detail → scoped offline Info
                │                               ↙ unavailable     ↓ eligible
                │                          explanation     scope + layer + trust
                │                                           ↓ confirm once
                └─ refresh ← one result ← dispatcher ← install handler → locked writes
            exit → dispose → Pi editor
```

### Admission and session

Both routes select `"plugin browse"`. Keep surplus rejection before `mode !== "tui"`, including the blank print usage and structured refusal. Separate empty data from read failure. Replace the empty early exit and `done(r)` followed by post-close dispatch. [VERIFIED: edge/router.ts:334-353] [VERIFIED: edge/handlers/plugin/browse.ts:163-207,216-245]

Use the spike’s Pi overlay shape and `capturesViewportInput = true`. Render to the width Pi passes and the current terminal rows. Preserve focus by identity. Ignore releases and hidden actions below 60×20, accept Escape or Ctrl+C there and recover the same page on resize. Keep a synchronous busy guard, request generation and closed flag. Dispose once, invalidate outstanding reads, release timers and suppress late callbacks. If interrupted during a write, keep the command owner awaiting settlement even after the overlay closes. Never report rollback merely because the view closed. [VERIFIED: terminal.mjs:196-216,4083-4105,4340-4361] [VERIFIED: MANIFEST.md:325-326] [CITED: [Pi custom screen lifecycle](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/tui.md)]

### Catalog and target resolution

- Reuse `loadVisibleMarketplaces` and call `loadPluginListPayload` once per explicit scope with the active MCP implementation and completion cache. The unscoped view folds a shared project clone under User. Each call already reads both states. Avoid repeated reads per row. The status cache may change during reads, so compare durable installation and configuration facts separately. [VERIFIED: edge/handlers/plugin/browse.ts:69-117] [VERIFIED: orchestrators/plugin/list-flow.ts:804-855]
- Keep raw marketplace, plugin, catalog scope, install scope and layer membership distinct. Default Browse includes `available`, `"partially-available"`, `remote` offers, excluding already installed identities in the default combined view. Installed sorts by name then scope and retains both records. Expose the remaining valid scope from installed detail. Keep the offered version separate from the installed version. [VERIFIED: edge/browser/plugin-browser.ts:123-132] [VERIFIED: MANIFEST.md:77-85,454-458] [VERIFIED: terminal.mjs:1028-1048,1397-1406]
- Use `resolveInstallMarketplaceSource` semantics. User requires a User marketplace. Project uses Project first, falling back to User only if the marketplace record itself is missing. A missing plugin in an existing Project marketplace does not authorize User fallback. Inspect the resolved source via the registered Info handler without fetch. The Info lookup filters by its own scope, so a Project target with a User-only marketplace needs User offer facts plus Project declaration and override facts. Reinspect on scope change and reject stale responses. [VERIFIED: orchestrators/plugin/shared.ts:509-533] [VERIFIED: orchestrators/plugin/info.ts:3743-3762] [VERIFIED: edge/handlers/plugin/info.ts:67-83]
- Read physical layer facts with the existing layer reader. Treat `"unreadable"` as a failure. Default User/Base where possible. Show Project alone for Project-only records and Local alone when the target marketplace is declared only locally. Restore the prior choice when both layers become available. Preserve a pending declaration and its overrides. Install owns same-layer marketplace write-back and revalidation under lock. [VERIFIED: orchestrators/plugin/shared.ts:583-601,678-715] [VERIFIED: orchestrators/plugin/install-flow-results.ts:948-975] [VERIFIED: MANIFEST.md:61-63,212-217,232-248,421-423]
- Show the local offer inline. Keep the trust warning and controls visible while details scroll. Follow TUI-S55 focus, TUI-S111 failed inspection and TUI-S73 post-install Info focus. Treat the installed page as the original scoped record after second-scope installation. [VERIFIED: MANIFEST.md:198-200,273-279,417-420,454-458] [VERIFIED: terminal.mjs:1519-1528]

### Result capture

The registered install handler returns `Promise<void>` and sets `applyDefaultEnabled: true`. It can emit both a cascade and staging diagnostics. Promise resolution alone cannot identify success. The dispatcher processes both raw and structured values and accumulates `needsReload` before mode delivery. [VERIFIED: edge/handlers/plugin/install.ts:47-103] [VERIFIED: orchestrators/plugin/install-flow-results.ts:660-685] [VERIFIED: shared/notification-dispatch.ts:98-143,638-679]

Inject a fresh action-local collector via a derived notification run. Preserve context, origin, snapshot and original entry sink. At the dispatcher’s TUI branch after bookkeeping, route captured presentations exclusively to that collector. Leave ordinary delivery intact. Accumulate all rows and diagnostics, including partial effects, in order. Project one result after settlement. Keep inspection separate. Do not parse rendered English, change modes, monkey-patch the host or enable orchestrated install mode, which bypasses standalone refusal. Recheck generation at dispatch using the selected action. Catch throws and refresh after every settled action. If refresh fails, preserve the actual result and invalidate stale actions. [VERIFIED: shared/notification-run.ts:43-68] [VERIFIED: shared/notification-dispatch.ts:167-189,638-679] [VERIFIED: edge/state-generation-gate.ts:29-61] [VERIFIED: orchestrators/plugin/install-flow-results.ts:952-969]

### Replay

1. Verify and materialize the full pinned tree `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` in a disposable directory. Resolve dependencies there. The spike imports its sibling support fixture and relative tokenizer, ranker and flag catalog. Copying only the renderer leaves the reference incomplete. [VERIFIED: .planning/REQUIREMENTS.md:9-17] [VERIFIED: terminal.mjs:1-20]
2. Run two isolated Pi PTYs. The harness adds extensions after `EXTENSION_ENTRY`. Provide an explicit reference-only launch path in test support, preserving sandbox checks, offline CLI and cleanup. In the reference process wrap the exported `BrowserPrototype` in the original overlay with `themePalette`. Seed its `"empty"` fixture’s markets, plugins, installations, declarations and selected markets from a small neutral input fixture. Keep the renderer, key handling, transitions and expected results untouched. Build production data separately through real commands. [VERIFIED: features/lib/pi-rpc.ts:370-391] [VERIFIED: features/lib/pi-tui.ts:234-251] [VERIFIED: terminal.mjs:260-277,322-328,4340-4361]
3. Replay identical events after entry, waiting for each settled transition. Compare entire browser rows, focus, selected values, glyphs, styles, wrapping, Back and feedback. Snapshot lines omit styling as a separate field, so use the recorded output and resize events for styled cell comparison. Test 60×20, 80×24, 100×32, 59×20 and 60×19 through restoration, both Pi themes and applicable monochrome. Distinguish the standalone `NO_COLOR` palette from Pi’s theme. Retain inputs and paired frames on mismatch. Fail on unapproved differences or missing reference. Never mask a control or regenerate expectations from production. [VERIFIED: features/lib/tui-screen.ts:5-17] [VERIFIED: terminal.mjs:25-50] [VERIFIED: .planning/ROADMAP.md:60-79]
4. Keep the production replay and reference comparison separate. Record case, commit, fixture, theme, dimensions, events, matched transitions, approved differences and failure artifacts. Prove sensitivity by perturbing a captured focus cell and checking that comparison fails. [VERIFIED: .planning/REQUIREMENTS.md:21-47,126-135]

## Don't Hand-Roll

Use Pi width, truncation and wrapping helpers, the existing PTY and screen recorder, typed handler map, offline readers and transaction ledger. Keep the standalone terminal driver, synthetic mutation engine and reference files out of production. [VERIFIED: terminal.mjs:10-20,4340-4375] [VERIFIED: edge/register.ts:163-176] [VERIFIED: .planning/REQUIREMENTS.md:49-54]

## Common Pitfalls

- A displayed partial label conflates an offer and an installed record. Dispatch only from a typed row identity. [VERIFIED: edge/browser/plugin-browser.ts:123-132]
- `hasOutcome` is updated on append delivery. TUI delivery takes another branch. A diagnostic may follow the principal outcome. [VERIFIED: shared/notification-dispatch.ts:197-227,652-678]
- The prototype offers later-phase controls. Inventory these explicitly against the phase boundary. Never treat a dead control or unexplained mismatch as a pass. [VERIFIED: terminal.mjs:1554-1558] [VERIFIED: .planning/ROADMAP.md:38-45,64-75]

## Code Examples

Use the existing lookup in the controller and the pinned overlay options in Pi. [VERIFIED: edge/handlers/plugin/browse.ts:114-115] [VERIFIED: terminal.mjs:4358-4358]

```ts
const block = payload.find((b) => b.name === mp.name && b.scope === mp.scope);
return block?.plugins ?? [];
```

```ts
{ overlay: true, overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" } }
```

## Security Domain

Use the [OWASP ASVS 4.0.3 categories](https://github.com/OWASP/DevGuide/blob/main/docs/en/03-requirements/05-asvs.md) as a checklist. [CITED: github.com/OWASP/DevGuide/blob/main/docs/en/03-requirements/05-asvs.md]

- **Input boundary, V5.** Keep original identifiers separate from display strings. Neutralize escapes, C0/C1, bidi controls, tabs and line breaks before measuring text. Reserve renderer-owned gutters and style only after sanitization. Hook notice sanitization deliberately permits tabs and newlines. Test hostile descriptions, wide glyphs and lookalike labels. The parser splits on the first `"@"` and tokenizes quoted arguments. Verify exact one-reference round trips with only selected flags and reject ambiguous input before dispatch. [VERIFIED: shared/notification-resolve.ts:683-696] [VERIFIED: edge/handlers/plugin/shared.ts:30-43] [VERIFIED: edge/args.ts:7-17,31-58]
- **Authority, V2/V4.** A trust warning does not confer Pi trust. Preserve `projectTrusted: ctx.isProjectTrusted()`, existing dependency reachability and git credential helpers. No sign-in or credential collection in the browser. Avoid raw errors and secrets in frames. V3 and V6 introduce no new session credentials or cryptography in this design. [VERIFIED: edge/handlers/plugin/info.ts:72-82] [VERIFIED: orchestrators/auth-host.ts:1-24] [VERIFIED: orchestrators/plugin/shared.ts:535-553]

## Validation Architecture

### Test framework and phase requirements

Use Node’s test runner and mirrored source pairs. Quick feedback uses `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts` or the corresponding browser pair. Run focused feature cases via `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` and repeat with `builtin`. [VERIFIED: .agents/skills/local-verification/rules/commands.md:5-13] [VERIFIED: package.json:115-116]

| Requirement | Production cases to preserve or add | Focused proof |
|---|---|---|
| PBN-01/02 | Both aliases, empty and populated, surplus, print, JSON and RPC refusal | Existing feature lines 65–92, 251–257 plus new mode cases |
| PBC-01/06 | Same-name offers, duplicated scope records, two versions, hostile text, exact target | Existing lines 92–141, 258 onward plus adversarial fixtures |
| PBL-02 | User and Project × Base and Local, fallback, local-only, second scope, pending override, cancellation | Existing lines 142–250 plus layer matrix, compare typed twin in separate home |
| PBO-01/07 | Double confirmation, skip, warning, no-op, failure, interrupt, reopen, late completion | New PTY cases plus deferred-promise component tests |
| PBV-01/02 | Every delivered transition, effect, negative and refusal branch | New comparison runner and case inventory plus production scenarios |

[VERIFIED: features/plugin/browse.feature:8-274] [VERIFIED: .planning/ROADMAP.md:60-101]

### Wave 0 gaps and sampling rate

Create the case inventory before replacing picker assertions. Map each case to exact feature, scenario, example, scope, layer, input, outcome and reference sequence or reason for no model. Extend the PTY driver and build the independent comparator. Assert actual declared keys, companion artifacts, retained values and unchanged other scope, including cancellation. Verify activation where applicable through Pi. Make the wrong target or a missing artifact fail the scenario. [VERIFIED: .planning/REQUIREMENTS.md:32-54,126-135]

Run owner pairs per task, `npm run check:features`, both profiles, `npm run test:tui` and the separate comparison. Run `npm run check` after each merged wave, phase and merge on the combined tree. A hook cannot replace it. [VERIFIED: .planning/ROADMAP.md:76-87] [VERIFIED: AGENTS.md:30-40]

## Environment Availability

Observed Node `v26.15.1`, npm `11.21.3`, Git `2.56.1`, Python `3.15.3`, Pi and Pi TUI `1.9.1`, Cucumber `13.3.0`, TypeScript `6.0.3` and xterm headless `6.0.0`. The pinned commit resolves locally. Probe the two PTYs before accepting any comparison. [VERIFIED: local version commands, installed manifests and git rev-parse, 2026-12-20]

## Project Constraints (from AGENTS.md)

- Trace callers before modification. Start edits through GSD except a fully specified small edit. Use CodeGraph first when indexed and consult the project maps. Apply the relevant project skills, including Fallow before unused deletions or deduplication. [VERIFIED: AGENTS.md:5-9,74-118,139-152]
- Work off main on approved branches. Follow the committing skill for messages and PR titles, keep hooks, merge updates without rewriting history, follow cloud push limits and never push main. Use Plain English and humanizer for PR descriptions. Offer version and lock updates and record the changelog. Squash PRs after zero new Sonar issues and milestone audit and close where applicable. [VERIFIED: AGENTS.md:11-21,43-46]
- Prefix window descriptions with the milestone. Use the append command, keep the phase field separate, link amended constraints to decision rows and include `## Threat Flags` in every plan summary. [VERIFIED: AGENTS.md:22-31]
- Respect CI build inputs, staged checks, combined-tree gates, every release and build-input PR handoff. Cover every visible change in Cucumber. Use one mirrored test per source with 100% direct line, function and branch coverage. [VERIFIED: AGENTS.md:32-42] [VERIFIED: .agents/skills/typescript-unit-tests/rules/pairing-and-design.md:5-13]
- Follow Claude parity with only recorded decisions or Pi capability gaps. Keep strict TypeScript, the `installable: true | false` resolver, Node and Pi floors, English-only output, no telemetry and exactly `user` and `project` scopes. Preserve one mode-selected transport, no stream or console output outside the existing debug exception. [VERIFIED: AGENTS.md:54-72]
- Keep writes atomic and within approved roots and owning clones. Preserve fail-clean retries and apply or generation-reset recovery followed by reload. Respect NFR-5 offline reads, network-free Git and noninteractive authorization. Read every referenced network decision before touching process launch paths. [VERIFIED: AGENTS.md:56-72]

## Assumptions Log

No new product decisions. Collector placement and reference seeding are implementation recommendations. Verify both with tests before depending on them. [VERIFIED: 01-CONTEXT.md:21-26]

## Open Questions (RESOLVED)

The user approved hiding unfinished controls until delivery. See [Controls that span phases](01-CASES.md#controls-that-span-phases) for the affected frames, exact comparison rules and expiration. Keep the pinned prototype unchanged. Record any other unresolved difference in the local decision log and resolve it before acceptance.

## Sources and metadata

Research date 2026-12-20. Confidence MEDIUM for implementation feasibility pending integration tests. Source citations use paths relative to the extension, repository, sketches or spike 029. The active requirement contract and decision record outrank earlier study notes. Recheck on changes to the pinned reference or Pi lifecycle. [VERIFIED: .planning/REQUIREMENTS.md:9-17] [CITED: [Pi TUI](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/tui.md)]
