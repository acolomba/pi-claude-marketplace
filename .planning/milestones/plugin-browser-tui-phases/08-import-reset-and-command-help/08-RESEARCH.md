# Phase 8 — Import, Reset and Command Help

2026-12-30 · Production Pi browser, recovery and acceptance tests · MEDIUM overall

<user_constraints>

## User Constraints (from CONTEXT.md)

<!-- DATA_w5s856l1_START -->

### Locked Decisions

- **D-08-01:** Settings opens one Import menu on All, then Project and User. Selecting runs the corresponding command. All omits the scope and preserves each source scope. Escape before choosing has no effects. Report discoveries, additions, skips and failures, including partial results. Use production command results and cover actual file effects.
- **D-08-02:** Settings opens one Reset menu on All with Keep data as in the pin. Show the actual targets, data consequences and rebuild details before any write, with Cancel selected. All chooses incompatible scopes when present, both otherwise. Preserve recovery access for incompatible state. Do not expand destructive scope past the preview. Retry requires a fresh Cancel-first preview. Show completed effects and outstanding work separately, without silently repeating a reset.
- **D-08-03:** Make Help reachable from Settings and via the contextual shortcut where available. Respect text fields, protected option entry and existing return paths. Preserve focus by action on resize and Back. Command entries open the reference without executing a mutation. Cover every current command, flag, scope and browser route, including Configure and Autoapply Inherit added since the pin. Explain the actual activation and recovery paths.
- **D-08-04:** Preserve existing locks, trust, containment, generation and network constraints. Retain Messages, progress, close, retry and reload behavior. Do not log private configuration, source credentials or secrets. Both guides and the command reference must agree with working Pi journeys.
- **D-08-05:** Finish the pin comparisons and independent Pi tests. Retire the remaining Import, Reset and Help omissions as each ships. Cover affected shortcuts, footer hints, Settings, compact layouts, pointer and keyboard, both profiles, negative controls, every route and docs walkthroughs. Capture intentional production differences separately. Do not change spike 029 or regenerate expectations from production.

### Deferred Ideas (OUT OF SCOPE)

Do not add a new command language, selective reconciliation or new public output schema. Milestone audit and archival follow phase verification.

<!-- DATA_w5s856l1_END -->

[VERIFIED: .planning/phases/08-import-reset-and-command-help/08-CONTEXT.md:18-22,39-41]

</user_constraints>

## Summary

Ship Import first, then Reset, then Help. Finish the guide walkthroughs and the complete evidence run on the combined tree. Give each feature its own scenarios, pin replay, production failure, implementation, proof and removal of the corresponding comparison exceptions. Keep one writer at a time on the shared browser, case registry and ledger. [VERIFIED: .planning/PROJECT.md:2488-2491] [VERIFIED: .planning/REQUIREMENTS.md:19-73]

**Protect the reviewed Reset targets inside the operation.** Today `scopesToReset` runs before the individual locks. A second unconstrained selection after preview could turn recovery of one incompatible scope into deletion in both. Bind confirmation to a specific review and check it before the first mutation of each scope. Keep the startup refusal and typed recovery route. [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:401-424,477-494] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:109-138,178-198,224-264] [VERIFIED: .planning/PROJECT.md:3191-3192]

## Architectural Responsibility Map

Source citations below abbreviate `extensions/pi-claude-marketplace` as the extension root and use `pin` for `.planning/spikes/029-plugin-browser-terminal` at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. [VERIFIED: scripts/tui-reference.mjs:38-42]

| Capability | Primary tier | Secondary tier | Responsibility |
| --- | --- | --- | --- |
| Settings, questions, Help | Pi terminal | Browser session | Keep focus and stack local. Retain results after close. [VERIFIED: edge/browser/plugin-browser.ts:1463-1484,3188-3208] [VERIFIED: edge/browser/browser-session.ts:145-186] |
| Commands | Registered edge | Browser adapter | Inject the same handlers, go through both gates, capture every presentation. [VERIFIED: edge/register.ts:147-165,226-284] [VERIFIED: edge/handlers/plugin/browse.ts:1554-1593] |
| Import | Import orchestrator | Settings reader, marketplace and install operations | Keep discoveries and outcomes scoped throughout. [VERIFIED: orchestrators/import/execute.ts:318-354,2536-2588] |
| Reset | Reset orchestrator | Scope lock, sweep, rebuild | Share the selector and validation with preview. Keep deletion authority in the existing sweep. [VERIFIED: orchestrators/reset/reset.ts:327-352,410-424] [VERIFIED: orchestrators/reset/sweep.ts:109-138,178-264] |
| Reference and guides | Router and flag catalog | Browser and documentation | Test every verb against its real handler, with the pin defining interaction. [VERIFIED: edge/router.ts:113-170,185-226] [VERIFIED: edge/flag-catalog.ts:201-273] |

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
| --- | --- | --- |
| PBS-05 | Settings opens one Import menu on All, then Project and User. | One call with the correct scope filter. Record skips and partial results. [VERIFIED: .planning/REQUIREMENTS.md:147] |
| PBS-06 | One menu, Keep data, Cancel-first preview, actual targets and results. | Guard the selected scopes and their destructive contents through retry. [VERIFIED: .planning/REQUIREMENTS.md:148] |
| PBN-09 | Contextual Help, keys, flags, return and route coverage. | Keep a stable command identity through rewrap and navigation. [VERIFIED: .planning/REQUIREMENTS.md:87] |
| PBV-03 | Follow the shipped guides through operation, recovery and activation. | Trace each documented option to its production scenario and proof. [VERIFIED: .planning/REQUIREMENTS.md:154] [VERIFIED: .planning/ROADMAP.md:489-498] |

</phase_requirements>

## Project Constraints (from AGENTS.md)

- Trace callers before editing. Use CodeGraph first in this indexed tree. Read applicable skills, including Fallow before deleting unused exports, files or dependencies or consolidating duplicates. Use the GSD phase workflow. [VERIFIED: AGENTS.md:5-10,104-118,140-163]
- Keep the feature branch and worktree conventions. Never commit or push to `main`, rewrite history, rebase or bypass hooks. Use the committing skill for commit and PR titles, merge updates into branches and squash PRs. Apply Plain English and humanizer to PR descriptions, offer the version bump and synchronize the lockfile, Sonar version and changelog. Require zero new SonarCloud issues and milestone audit and closure before the milestone merge. [VERIFIED: AGENTS.md:11-21,48-50]
- Prefix window descriptions with the milestone, keep the phase separate, use the tool for the windows file. Link amended constraints to decision IDs. Respect planner effort settings and include `## Threat Flags` in each plan summary. [VERIFIED: AGENTS.md:23-34]
- Maintain upstream parity except recorded decisions and Pi gaps. Use strict TypeScript, keep the resolver discriminant, Pi peer floor, atomic writes, containment, retry safety, scope and workflow isolation. Preserve the two scopes and independent marketplace and plugin ownership. Keep all existing network restrictions and read the applicable decision rows before touching process paths. Keep one output transport per mode, no direct command output, no new console logging or telemetry, English runtime messages. Preserve the recovery exceptions. [VERIFIED: AGENTS.md:60-76]
- Require regression-sensitive public Cucumber scenarios, paired tests and full direct coverage. Follow the build-input checks and merge, phase, PR and release schedule below. [VERIFIED: AGENTS.md:36-46,70-76]

## Standard Stack

Reuse the installed stack. No package installation or version change is proposed. Project runtime constraint `^22.22.2 || ^24.15.0 || >=26.0.0`. [VERIFIED: package.json:42-44]

| Component | Installed version | Use |
| --- | --- | --- |
| Pi agent and TUI | `1.11.0` | Existing custom browser, key handling and width calculations. [VERIFIED: node_modules/@earendil-works/pi-coding-agent/package.json:2-3] [VERIFIED: node_modules/@earendil-works/pi-tui/package.json:2-3] |
| TypeScript | `6.0.3` | Exhaustive command mapping and private review arguments. [VERIFIED: node_modules/typescript/package.json:4-5] |
| Cucumber | `13.3.0` | Isolated production journeys. [VERIFIED: node_modules/@cucumber/cucumber/package.json:10-11] |

## Architecture Patterns

### System Architecture Diagram

```text
Pi command → scope roots gate → generation gate
  ├─ incompatible at admission → refusal → typed reset → reload → reopen
  └─ browser → Settings
       ├─ Help or eligible ? → command reference → Back to same action
       ├─ Import choice → registered gates → Claude settings → scoped execution
       └─ Reset choice → read-only review → Cancel or explicit confirmation
            → registered gates → compare targets → check each sweep
                ├─ changed → stop affected work → report prior effects → fresh review
                └─ approved → sweep → rebuild from config through Apply steps
Operations → captured presentations → scoped Messages → refresh → Reload when due
```

Proposed flow based on the gate, browser and recovery contracts. [VERIFIED: edge/register.ts:147-165,226-284] [VERIFIED: .planning/phases/08-import-reset-and-command-help/08-CONTEXT.md:18-22]

### Import

1. Place `Import`, `Reset`, `Reload now`, `Help` after `Autoapply`. Use direct choices in order All, Project, User. Start on All, omit the scope argument for All, and leave the Settings cursor on the initiating action after Back. Escape before selection must do no import work. [VERIFIED: pin/terminal.mjs:1168-1193,1931-1959] [VERIFIED: .planning/sketches/MANIFEST.md:443-453]
2. Construct `makeImportHandler` and `makeResetHandler` once each in registration and pass the instances to both typed and browser routes. Follow `applyPending` for gated execution and captured output. All passes `["project", "user"]` through one Import run, while a scoped choice passes `[parsed.scope]`. Never coalesce a same-name marketplace or plugin across scopes. [VERIFIED: edge/register.ts:226-284] [VERIFIED: edge/handlers/plugin/import.ts:59-69] [VERIFIED: edge/handlers/plugin/browse.ts:1554-1593]
3. Capture the whole cascade, diagnostics and MCP notices in order. For discovery counts and missing skips, expose a browser-only observer of the actual scoped plan and result. Count distinct scoped discoveries before execution, with separate success, skip and failure totals. The handler discards the return value. The cascade folds scope onto the marketplace and drops `"marketplace-failed"` and `"unmappable-marketplace-source"` warning rows. The result alone omits dependency changes and MCP notices. Test these independently, including a successful scope followed by failure. [VERIFIED: edge/handlers/plugin/import.ts:59-69] [VERIFIED: orchestrators/import/execute.ts:318-354,850-916,2536-2588] [VERIFIED: orchestrators/import/types.ts:95-106]
4. Keep only safe facts such as names, scope, status and reason in Messages. Keep the original command and retry scope. Refresh affected views after partial work and derive activation from `needsReload`, including a late error. Avoid a reload for marketplace-only or already installed results. [VERIFIED: edge/handlers/plugin/browse.ts:164-194,951-958] [VERIFIED: orchestrators/import/execute.ts:873-896] [VERIFIED: .planning/sketches/MANIFEST.md:209-211,225-231]

### Reset

**Admission.** The exemption set is `"plugin reset"`, `"plugin help"`, `"marketplace help"`, `"plugin reload"`. Both bare and explicit Browse resolve to `"plugin browse"`. Keep the refusal when an incompatible scope exists on entry. Demonstrate the remedy through typed Reset and `/reload`, then reopen. For newer or unknown state follow the refusal's instruction to move the record aside first. Test interactive recovery by changing generation after opening a valid browser. Route Reset through the normal gates, allowing its existing exception while retaining the shared-root refusal. A failed Autoapply read must leave Reset reachable. [VERIFIED: edge/state-generation-gate.ts:20-60] [VERIFIED: edge/router.ts:350-356,402-404] [VERIFIED: edge/scope-roots-gate.ts:98-120] [VERIFIED: features/plugin/state-generation-refusal.feature:26-62,145-165,185-209] [VERIFIED: .planning/PROJECT.md:3188-3192]

**Selection.** Factor the existing selector into a shared read-only operation. Preview should use the selector's ordered targets and reason. Explicit scope bypasses generation selection. Only `StateGenerationError` counts as incompatibility. Keep ordinary read errors visible in validation. [VERIFIED: orchestrators/state-generation.ts:33-52] [VERIFIED: orchestrators/reset/reset.ts:401-424]

| All at preview | Sweeps | Rebuild |
| --- | --- | --- |
| Neither incompatible | `["project", "user"]` | User then Project. [VERIFIED: orchestrators/reset/reset.ts:44-48,327-352,418-424] |
| One incompatible | Only that scope | Only that scope if eligible. [VERIFIED: orchestrators/reset/reset.ts:346-352,418-424] |
| Both incompatible | `["user", "project"]` | User then Project. Project with declarations checks User records first. [VERIFIED: shared/types.ts:19-19] [VERIFIED: orchestrators/reset/reset.ts:401-424] [VERIFIED: orchestrators/reset/sweep.ts:220-222] |

**Review and confirmation.** The pin initializes `keep: false`. Show the independent Keep data checkbox, scopes, generated state at risk, declarations and intended rebuilds. Use `RESET_KEEP_DATA_FLAG` for `--keep-data`. Without it all children except `_shared` go, including data with no corresponding installation. With it preserve the entire tree. Saved options remain separate. Show the missing Base reconstruction when applicable and identify invalid or unreadable inputs without their contents. Reuse the earlier-state reader and merged config projection. Never run a sweep or network-backed rebuild as a preview. [VERIFIED: pin/terminal.mjs:878-895,1560-1563,2233-2249] [VERIFIED: edge/flag-catalog.ts:140-149,310-310] [VERIFIED: orchestrators/reset/sweep-removals.ts:32-35,82-103] [VERIFIED: orchestrators/reset/sweep.ts:188-206,350-365] [VERIFIED: README.md:803-815]

**Bound consent.** Pass a private review through the handler, binding scope choice, actual target scopes, generation, Keep data, affected records, rebuild declarations and deletable data children. Compare the whole selection once before any sweep. Check each scope against its own review after the existing root check under `withExistingScopeLock`, before any projected config write or removal. In `sweepWithoutRoot`, recheck absence and the reviewed marker removals immediately before mutation. Keep its no-create policy. Reject newly added or exchanged targets, including same-count replacements. After the first successful sweep, do not recompute global eligibility against state just deleted by this run. Avoid nested locks. Independent locks cannot promise atomic rollback across both scopes. [VERIFIED: orchestrators/reset/sweep.ts:109-175,178-264] [VERIFIED: orchestrators/reset/reset.ts:305-352,477-494] [VERIFIED: .planning/PROJECT.md:2496-2500]

**Results and Retry.** Track completed sweep, actual rebuild rows, outstanding work and data effects separately by scope. A successful empty run can return `"reconcile-pending-empty"` even if unrecorded data was removed. Preserve partial rows on a throw and the final MCP resync. If work remains, return from Messages to a newly read Cancel-first preview limited to unfinished scopes, preserving Keep data. Use an explicit single scope for one remaining target. Show any wider selection anew before executing it. Return to Messages after confirmation. Invalidate stale reviews on Back, resize as appropriate, close and later operations. Suppress repeated confirmation during I/O. [VERIFIED: orchestrators/reset/reset.ts:305-352,378-399,488-501] [VERIFIED: orchestrators/reset/sweep-removals.ts:82-103] [VERIFIED: .planning/sketches/MANIFEST.md:396-410] [VERIFIED: .planning/sketches/DECISION-SCRATCHPAD.md:1596-1598]

### Help and command reference

- Share one eligibility predicate between the `?` shortcut and footer hint. Preserve option-page delegation, minimum-size and waiting guards, active search and source editors. Put Help before list type-to-search and after editing. Suppress recursion in Help and its descendants. Exercise questions, page controls, inactive lists, empty views, nested details and Back. Leave double Ctrl+D to Pi. [VERIFIED: edge/browser/plugin-browser.ts:4656-4697,4852-4870,4920-4926,6172-6198] [VERIFIED: pin/terminal.mjs:3418-3430,4314-4316] [VERIFIED: .planning/sketches/MANIFEST.md:364-366]
- Preserve the pin's key groups and status glyphs. Scroll through read-only text without an inert chevron, then select command actions by stable identity such as `"help-action:" + op`. Enter opens a read-only command document. Restore the selected verb after resize and Back, then restore the originating page. Test pointer release after a rewrap. [VERIFIED: pin/terminal.mjs:677-679,1744-1842] [VERIFIED: edge/browser/plugin-browser.ts:1463-1484,4815-4826] [VERIFIED: .planning/sketches/MANIFEST.md:396-398]
- Use an exhaustive map keyed by `CatalogVerb`. Derive flag rows from `completionFlagEntries` and share the scope eligibility rule with completion. Add `configure [<plugin>@<marketplace> [KEY=VALUE ...]]`, `autoapply [on|off|inherit]`, `help [marketplace|search]`, `marketplace help` and aliases `market`, `ls`, `rm`. The pin shows `[on|off]`. Never offer `--scope` for `"bootstrap"`, `"browse"`, `"reload"`, `"help"`, `"configure"` or `"marketplace help"`. [VERIFIED: edge/router.ts:113-170,185-226] [VERIFIED: edge/completions/provider.ts:123-152] [VERIFIED: edge/flag-catalog.ts:52-76,201-273,348-352] [VERIFIED: pin/terminal.mjs:1805-1837,1901-1913]
- Explain install `--config` and protected editing, the accepted inert `--map-model`, `--partial` as filter versus consent, `--local` for declarations versus filtering, and `--limit` versus browser paging. Include Info `--fetch`, scoped and group targets, `--prune`, `--dry-run` and data retention. Map every actionable entry to its working route separately from opening Help. Preserve the exact typed usage and completion output. [VERIFIED: edge/flag-catalog.ts:103-149,151-273] [VERIFIED: pin/terminal.mjs:1864-1889] [VERIFIED: .planning/PROJECT.md:2498-2505]

## Don't Hand-Roll

| Avoid | Reuse |
| --- | --- |
| A second importer, settings parser or raw notification parser | `importClaudeSettings`, scoped plan facts and all captured presentations. [VERIFIED: orchestrators/import/execute.ts:2536-2588] |
| Two typed reset calls, ad hoc deletion or applying Pending as a preview | `scopesToReset`, `sweepThenRebuild`, `projectedConfig` and the existing safety checks. [VERIFIED: orchestrators/reset/reset.ts:327-352,410-424] [VERIFIED: orchestrators/reset/sweep.ts:178-264,356-365] |
| Another command parser, screen stack or terminal renderer | Existing handler signatures, flag metadata and browser navigation. [VERIFIED: edge/router.ts:162-170,185-226] [VERIFIED: edge/browser/plugin-browser.ts:1463-1484] |

## Common Pitfalls

- Reading the handler comment as the sweep order misses the both-incompatible branch. Test a failed User sweep with Project declarations. [VERIFIED: edge/handlers/plugin/reset.ts:8-14] [VERIFIED: orchestrators/reset/reset.ts:401-424]
- The Apply formatter adds scope only to `"reconcile-applied-cascade"`. An Import `"cascade"` needs explicit ownership carried from its marketplace block. [VERIFIED: edge/handlers/plugin/browse.ts:166-193] [VERIFIED: orchestrators/import/execute.ts:854-869]
- Adding Settings rows moves Reload now. Update complete row assertions, keyboard counts and pointer targets, including callers outside the TUI folder. [VERIFIED: features/plugin/tui/pointer.feature:6-22] [VERIFIED: .planning/phases/08-import-reset-and-command-help/08-CONTEXT.md:30-33]
- Removing just the omissions table breaks the comparison controls. The current self-test requires `"? help"` to disappear. Replace that expectation with failure on a missing hint or shifted row. [VERIFIED: scripts/tui-compare.mjs:2066-2095] [VERIFIED: scripts/tui-unshipped.mjs:17-37]

## Code Examples

Use the existing private handler pattern to carry reviewed inputs without changing the command grammar. The current Apply dispatch is below. [VERIFIED: edge/handlers/plugin/browse.ts:1576-1578]

```typescript
const items = await captureTuiPresentations(ctx, run, (derived) =>
  runThroughGates({ commandId: "plugin apply", handler, args }, ctx, derived),
);
```

Typed examples for the corresponding unscoped browser actions. Confirm Reset only after the preview. [VERIFIED: README.md:786-797,803-815]

```text
/claude:plugin import
/claude:plugin reset --keep-data
/reload
```

## Environment Availability

Node `v26.15.1`, npm `11.21.3`, Git `2.56.1`, Python `3.15.3` with PTY import and the pinned Git object were available. Preserve isolated homes, absolute temporary directories and raw evidence. Recheck available disk before the whole sweep. [VERIFIED: session runtime probes and git show of the pin] [VERIFIED: docs/interactive-tui-harness.md:27-45]

## Validation Architecture

### Test Framework

Use Node's paired tests, per-pair direct line, branch and function coverage and public Cucumber production scenarios. For a quick existing owner check use `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts`. Run focused profiles with `npm run test:cucumber:profile -- --profile adapter` or the corresponding `builtin` profile followed by selected paths and an anchored scenario name. Run `npm run check:features` for step and layout validation. [VERIFIED: .agents/skills/local-verification/rules/commands.md:5-19] [VERIFIED: .planning/phases/07-pending-and-autoapply/07-CASES.md:50-50] [VERIFIED: .agents/skills/cucumber/SKILL.md:8-39]

### Phase Requirements → Test Map

Proposed new files in the existing TUI scenario area. Use each path as a focused selector after adding it. Split slow cases by exact scenario title. [VERIFIED: .planning/REQUIREMENTS.md:19-58]

| ID | Wave 0 selector | Required discriminating checks |
| --- | --- | --- |
| PBS-05 | `features/plugin/tui/import.feature` | All, Project, User, Escape, identical names in both scopes, overrides, empty settings, already installed, unmappable, unsupported, source mismatch, lock failure alongside success, diagnostics, Retry, close and activation. Assert actual files and opposite-scope bytes. [VERIFIED: orchestrators/import/execute.ts:202-225,850-916,2536-2588] |
| PBS-06 | `features/plugin/tui/reset.feature` | All four generation combinations, explicit overrides, both data choices, canceled previews, data-only state, retained options, missing Base, invalid Local, failed lock, absent root, stale targets before and under lock, shared roots and workflows, partial rebuild, late throw, duplicate input, fresh Retry and post-reload registry. Keep deterministic internal race injection in paired tests as well. [VERIFIED: orchestrators/reset/sweep.ts:109-264] [VERIFIED: .planning/PROJECT.md:3182-3192] |
| PBN-09 | `features/plugin/tui/help.feature` | Settings and contextual entry, typing and pasted question marks, protected forms, resize, scroll, pointer, both Back destinations, every reference item and no command side effects. Cross-check each catalog verb and alias against actual routes and flags. [VERIFIED: edge/router.ts:113-170,185-226] [VERIFIED: .planning/sketches/MANIFEST.md:396-398] |
| PBV-03 | Reuse linked scenario titles and examples across the registry | Walk both guides from a fresh home through the documented actions, failures, repair and activation. Distinguish immediate typed Reset from Cancel-first browser Reset. Edit both guides in one commit, using the README skill and identical command blocks. [VERIFIED: README.md:499-526,784-816] [VERIFIED: README.es.md:499-526,784-816] [VERIFIED: .agents/skills/readme/SKILL.md:7-28] |

### Wave 0 Gaps and evidence

1. Create the Phase 8 case inventory before coding. Associate every route, scope, layer, flag and outcome with fixture, title, outline tuple, expected effect, shared steps or explicit Pi-only reason. Start shared examples on the pinned renderer with `node scripts/tui-scenarios.mjs`. Require a failing production assertion at the intended transition. Preserve the first divergence and separate setup, visual and functional failures. [VERIFIED: .planning/REQUIREMENTS.md:19-73]
2. Remove the named entries `import`, `reset`, `help` as each ships. Remove corresponding hidden rows, pin-only Down presses, footer stripping, allowances and obsolete checks in the scenario, comparison and reference drivers. End with zero active omissions. Retain independent raw assertions and adjacent-cell controls. Document pin-only placeholders separately from real results and newer command facts. [VERIFIED: scripts/tui-unshipped.mjs:17-37] [VERIFIED: scripts/tui-scenarios.mjs:594-594,1636-1642] [VERIFIED: scripts/tui-compare.mjs:352-358,495-515,2078-2095] [VERIFIED: docs/interactive-tui-harness.md:41-47]
3. Run `node scripts/tui-reference.mjs --probe`, `node scripts/tui-compare.mjs --self-test`, focused `--case` routes then `--all`. Compare keyboard, pointer, wrapping, compact and undersized recovery, both themes and monochrome. Check the three deliberate failures `--negative focus`, `control`, `missing-transition` for exit 1 and saved frames. Update the harness guide. [VERIFIED: docs/interactive-tui-harness.md:27-47] [VERIFIED: .planning/REQUIREMENTS.md:32-50]
4. Run `node scripts/tui-browser-cases.mjs --test-audit`. Keep selected proof separate from the final unfiltered profile reports. Require fault-on failure at the targeted assertion and fault-off clean completion for every selected example. Use `--record-selected`, then verify the final `--record-cases` candidate and `--audit-cases` with and without reports. Recount the entire matrix including restored siblings and separate admission cases. [VERIFIED: scripts/tui-case-audit.mjs:435-448] [VERIFIED: .planning/phases/07-pending-and-autoapply/07-CASES.md:101-105]

### Sampling Rate

Run the affected scenario first and closest feature groups while developing. Record deferred groups if the impact exceeds about ten files. Include typed Import, Reset, generation refusal, Help, completion and existing Settings journeys. Run `npm run check:merge` after each combined wave plus focused scenarios. At phase end require `npm run check` or reuse the identical passing merge tree with `npm run test:cucumber`. Record command, status, revision, Node version and scope. Keep release and PR gates independent. [VERIFIED: .agents/skills/local-verification/rules/focused-scenarios.md:5-16,25-25] [VERIFIED: .agents/skills/local-verification/rules/gates.md:5-11]

## Security Domain

Use the [OWASP ASVS 5.0 taxonomy](https://github.com/OWASP/ASVS/blob/master/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.json) for threat mapping. [CITED: https://github.com/OWASP/ASVS/blob/master/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.json]

| Category | Threat | Control and negative test |
| --- | --- | --- |
| V1, V14 | Disclosure or terminal injection | Project safe names, reasons and scope only. Seed fake secrets, credentialed sources and control text, then check all frames, errors, history and command echoes. [VERIFIED: .planning/PROJECT.md:2503-2505] [VERIFIED: edge/handlers/plugin/browse.ts:164-194] |
| V2 | Tampering, widened deletion, duplicate submissions | Change the scope generation, replace a target, introduce data after review and press Enter twice. Confirm refusal before any newly affected write, including reconstruction of the Base file. [VERIFIED: orchestrators/reset/sweep.ts:178-264] |
| Scope authorization | Cross-scope mutation and trust bypass | Reuse both gates and existing containment, workflow and network boundaries. Exercise aliasing, lock failure and the permitted recovery exception. Introduce no new authentication, session or cryptographic mechanism. [VERIFIED: edge/scope-roots-gate.ts:98-120] [VERIFIED: edge/state-generation-gate.ts:20-60] [VERIFIED: AGENTS.md:60-76] |

## Assumptions Log

No unverified package or product assumption is needed. The proposed observer, review payload and scenario filenames are implementation suggestions. [VERIFIED: .planning/phases/08-import-reset-and-command-help/08-CONTEXT.md:18-33]

## Open Questions

No additional ruling is needed within the recorded scope. Preserve the startup refusal and its typed recovery path. Opening the full browser against incompatible state would change the explicit generation contract. [VERIFIED: .planning/PROJECT.md:3191-3192] [VERIFIED: .planning/phases/08-import-reset-and-command-help/08-CONTEXT.md:19-21]

## Sources and Metadata

Primary evidence is the pinned renderer for interaction and the cited project code for runtime effects. The external taxonomy has MEDIUM confidence from the verified web provider. This planning pass read source and checked tool availability. It did not run live journeys or the phase gates. Recheck the call paths and acceptance inventory after any changes to the pin or production handlers. [VERIFIED: .planning/REQUIREMENTS.md:11-50] [VERIFIED: session research and environment probes]
