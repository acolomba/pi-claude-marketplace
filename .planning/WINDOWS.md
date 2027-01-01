---
schema_version: 1
open_count: 1
waived_count: 78
fixed_count: 77
total_count: 156
last_updated: 2026-12-30T19:14:47.561Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 86 | unrun-verify | extensions/pi-claude-marketplace/bridges/skills/stage.ts |  | SKILL-01 backstop: after /reload a degraded skill's /skill:<name> resolves and the model never auto-invokes it (disable-model-invocation) — needs a live Pi session, not exercised in unit tests | waived | SKILL-01 backstop needs a live Pi session — after `/reload`, a degraded skill's `/skill:<name>` resolves and the model never auto-invokes it. Not exercisable in unit tests, so it is outside this milestone's boundary. | 2026-07-26T13:18:03.001Z | 2026-09-12T16:13:08.655Z |
| 2 | 88 | stub | extensions/pi-claude-marketplace/bridges/hooks/settle.ts |  | stop_hook_active hardcoded false in synthetic Stop event; loop-protection flag + 8-block cap land in plan 03 (STOP-07) | waived | Stub retained deliberately: `stop_hook_active` is hardcoded `false` in the synthetic Stop event. The loop-protection flag and 8-block cap are scoped to STOP-07, which is unshipped feature work, not a defect here. | 2026-07-30T12:26:37.974Z | 2026-09-12T16:13:09.102Z |
| 3 | 88 | stub | extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts |  | thin StopFailure translator; errorMessage classifier lands in plan 04 (SFAIL-03) | waived | Stub retained deliberately: the StopFailure translator is thin because the `errorMessage` classifier is scoped to SFAIL-03, which is unshipped feature work, not a defect here. | 2026-07-30T12:26:38.396Z | 2026-09-12T16:13:09.487Z |
| 4 | 109 | deviation | tests/shared/atomic-json.test.ts | 55 | TypeScript inferred a literal-only expected-document set before the Task 2 type check widened it to Set<string>. | fixed |  | 2026-08-29T18:04:33.606Z | 2026-08-29T18:04:45.703Z |
| 5 | 112 | deviation | .planning/ROADMAP.md |  | Closed the canonical P112-15 row and current activity after the generic progress update left them stale. | fixed |  | 2026-08-31T04:43:18.412Z | 2026-08-31T04:43:40.050Z |
| 6 | 115 | unmet-truth | tests/orchestrators/reconcile/apply.test.ts |  | Backfill's owner stopped driving applyReconcile, so the apply-tier facts it used to carry (one cascade with a promotion row plus an install row, the rendered (installed)/(failed) row bytes, no reload-hint trailer) now need an owner in reconcile/apply.test.ts (P115-05). | fixed |  | 2026-09-02T01:30:10.208Z | 2026-09-02T04:33:38.886Z |
| 7 | 115 | deviation | tests/orchestrators/reconcile/backfill.test.ts |  | The two runScopeIsolated cases own no temporary tree; that entrypoint touches no filesystem, HOME or agent directory, so the plan's per-case tree requirement is satisfied vacuously. | waived | Vacuous, not unmet: `runScopeIsolated` touches no filesystem, HOME or agent dir, so the per-case temporary-tree requirement is satisfied with nothing to own. | 2026-09-02T01:30:10.510Z | 2026-09-12T16:13:09.898Z |
| 8 | 115 | deviation | tests/orchestrators/reconcile/pending.test.ts |  | Two force-preview guards in pending.ts (record === undefined, manifestEntry === undefined) are behaviorally redundant with the per-install catch in resolvePendingForceInstalls: removing either leaves the owner suite green because the resulting throw is caught per install and degrades the row to the same plain (will install). The two cases still make the guards reachable, so they are not dead code, but no public behavior discriminates them. | waived | Two force-preview guards in `pending.ts` are behaviorally redundant with the per-install catch in `resolvePendingForceInstalls`. Reachable, so not dead code, but no public behavior discriminates them. | 2026-09-02T01:56:56.047Z | 2026-09-12T16:13:10.378Z |
| 9 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts |  | Three per-entry catch clauses (marketplace add, plugin install, plugin toggle) were removed under the unreachable-code rule because addMarketplace, installPlugin and setPluginEnabled each answer with a typed outcome for every throw they can meet. RECON-03 per-entry isolation for those three now rests on an internal contract with no compile-time enforcement. WR-02 corrects the blast radius recorded here: an escape is NOT confined to one entry losing its failed row. applyPlan is called bare inside applyReconcile's per-scope loop, unlike its neighbours applyBackfillForScopeIsolated and rebuildScopeRoutingTableIsolated (both wrapped in runScopeIsolated) and unlike the read pass (its own try). An escape from any of the three uncaught loops therefore aborts the remaining entries in that bucket, skips backfill and the routing-table rebuild for that scope, skips the sibling scope entirely (project runs first, so a project-scope throw means user scope never reconciles), and DISCARDS EVERY OUTCOME ACCUMULATED SO FAR because notifyReconcileAppliedWithContext is never reached. The user gets a raw error out of resources_discover instead of a cascade. WR-02 also records that no test can ever prove the loops safe: installPlugin, addMarketplace and setPluginEnabled are static imports and ApplyReconcileOptions exposes no injection seam, so apply.test.ts physically cannot plant a throwing collaborator (contrast the two loops that kept their catch, which ARE covered through raceStateFromRead). Two margins the header comment does not mention: installPlugin has one awaited statement outside its try (collectPostCommitWarnings) plus buildInstalledOutcome, both dereferencing a definitely-assigned installCtx and safe only because runInstallLedgerBody returns a two-armed union 500 lines away; and handleInstallThrow composes a full failure message BEFORE its orchestrated branch, so a future throw inside composeInstallFailureMessage would escape from inside the entrypoint's own catch handler. Neither remedy is in bounds for the fix pass: restoring the catches creates arms no input can reach, which breaks the 100 percent direct-branch-coverage requirement for this pair, and adding the three orchestrators as injected collaborators is the test seam D-115-03 and CONVENTIONS.md forbid. DECIDED 2026-09-02: the operator accepted the recorded exposure. No code change - both structural remedies collide with phase 115's own bounds (100% branch coverage; no test-only DI seam on apply.ts), and the removed arms are unreachable today, so there is no live defect. This entry stays `open` deliberately, as the durable record of the residual risk rather than as a pending action. Resolution recorded in 115-VERIFICATION.md human_verification item 2. | waived | Operator accepted the exposure 2026-09-02; recorded in `115-VERIFICATION.md` human_verification item 2. RECON-03 per-entry isolation rests on an internal contract with no compile-time enforcement; the three orchestrators are static imports with no injection seam, so no test can prove the loops safe. Retained as the durable record of residual risk. | 2026-09-02T04:33:39.238Z | 2026-09-12T16:13:10.798Z |
| 10 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts |  | applyPlan's documented remove-before-add ordering is not discriminated by any input: swapping the two leaves the owner suite green, because the planner makes the removal and add buckets disjoint by name. The add-before-install and project-before-user orderings ARE discriminated and are pinned. | waived | `applyPlan`'s documented remove-before-add ordering is not discriminated by any input — the planner makes the buckets disjoint by name. The add-before-install and project-before-user orderings ARE discriminated and pinned. | 2026-09-02T04:33:39.577Z | 2026-09-12T16:13:11.296Z |
| 11 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/import/execute.ts |  | CR-01: installOnePlannedPlugin's default assertNever arm was removed on the stated ground that TypeScript proves the InstallPluginOutcome switch exhaustive. It does not: a switch in a void-returning function with a missing arm compiles clean, so a third outcome arm would have fallen through, recorded the plugin in no result bucket, rendered no cascade row and under-counted the Import tally with typecheck, lint, fallow and the owner suite green. FIXED: the function now declares a PlannedPluginBucket return, restoring the TS2366 check at the switch. Verified by planting a third arm on InstallPluginOutcome (no diagnostic before, TS2366 after). | fixed |  | 2026-09-02T06:22:19.083Z | 2026-09-02T06:22:29.213Z |
| 12 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts |  | WR-03: three default assertNever arms were removed from applyMarketplaceOutcomeToBlock, applyPluginOutcomeToBlock and applyOutcomeToBlock on the ground that the narrowed Extract parameter makes each switch exhaustive. The union was narrow but the CHECK was absent: all three returned void, so a newly-added PerEntryOutcome kind compiled clean at all three sites and silently produced no row. FIXED: each applier now answers with the block it mutated, restoring TS2366 at the edit site. Verified by planting a PerEntryOutcome kind (no diagnostic before; after, TS2366 at the dispatcher and at each inner applier once the planted kind is routed into its narrowed parameter). | fixed |  | 2026-09-02T06:22:29.544Z | 2026-09-02T06:22:29.869Z |
| 13 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts |  | WR-01: the D-115-10 mode-discriminated overloads on addMarketplace, removeMarketplace, uninstallPlugin and setPluginEnabled are unchecked assertions, not compile-time proofs. TypeScript accepts a narrower overload return against a wider implementation with no diagnostic, and never verifies the body honours it; confirmed against this repository's compiler by making addMarketplace's orchestrated success arm return undefined, which typechecks clean at exit 0. Three runtime guards in reconcile/apply.ts were deleted on the strength of that narrowing, so the assertion was relocated from the consumer to the producer's signature rather than removed. Every orchestrated arm of all four producers returns a defined outcome today and the reconcile owner suite pins the exercised paths behaviourally; an arm that suite does not reach is covered by neither. The reviewer's structural fix (split each entrypoint so the narrow overload delegates to a helper whose DECLARED return type is Promise<TOutcome>) was not applied: it restructures three production modules whose Phase 114 owner suites are complete and closed to edits. Doc comments at all four sites now state that the narrowing is asserted, not proved. | waived | WR-01: the `D-115-10` mode-discriminated overloads are unchecked assertions, not compile-time proofs. TypeScript accepts a narrower overload return against a wider implementation with no diagnostic; confirmed by planting (`addMarketplace`'s orchestrated success arm returning `undefined` typechecks clean at exit 0). Recorded risk. | 2026-09-02T06:22:46.935Z | 2026-09-12T16:13:11.739Z |
| 14 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/import/execute.ts |  | WR-04: buildImportNotificationMarketplaces iterates the header map byMp and looks plugin rows up in the sibling rowsByMp map, so any row whose (scope, marketplace) key carries no header is never visited and vanishes without trace behind the ?? [] fallback. Making MarketplaceBlock.status required prevents a STATUSLESS HEADER; it does not prevent a HEADERLESS ROW. What rules that out is an invariant spanning four functions: every pushMarketplaceRow site is reachable only for a plugin that passed the blockedMarketplaces gate, and scopedPlan derives pluginsToInstall and marketplacesToEnsure from the same refs set under one scope. No structural gate was added because the check would be an arm no input can reach, which breaks the 100 percent direct-branch-coverage requirement for this pair. The overstated doc comment was corrected to describe the invariant instead of implying the type enforces it. WR-06's fix removed the one concrete near-miss (the unknown-stored branch now assigns a status). | waived | WR-04: `buildImportNotificationMarketplaces` iterates the header map and looks rows up in a sibling map, so a headerless row vanishes behind the `?? []` fallback. What rules it out is an invariant spanning four functions, not a type. Recorded risk. | 2026-09-02T06:22:47.283Z | 2026-09-12T16:13:12.137Z |
| 15 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/handlers/marketplace/update.ts | 41 | Usage-string collapse arm is unreachable through the module exports, so the 116-13 pair falls one branch short of complete direct coverage. NOT compiler-forced: parseCommandArgs passes the usage string only for a required positional and this schema declares its sole positional optional, so the arm is dead here and stays live for sibling handlers that declare a required one. Pinned by identity under the amended D-116-01a (commit ed0e490f); closes only by a production rewrite | waived | One branch short of complete direct coverage, pinned by identity under the amended `D-116-01a`. The usage-string collapse arm is dead here (this schema's sole positional is optional) and live for sibling handlers that declare a required one. Closes only by a production rewrite. | 2026-09-02T22:03:02.310Z | 2026-09-12T16:13:12.621Z |
| 16 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/completions/data.ts | 188 | Right-hand side of the nullish fallback on the last-token read is unreachable through the module exports, so the 116-03 pair falls one branch short of complete direct coverage. Compiler-forced: Array.prototype.at() is typed T or undefined by the standard library, so the fallback must exist though the array is non-empty on every path reaching it. Proved by construction, by a brute force over all 65,536 BMP code points in five shapes, and by a plant that stayed green. Pinned by identity under the amended D-116-01a (commit ed0e490f); closes only by a production rewrite | waived | Compiler-forced: `Array.prototype.at()` is typed `T \| undefined`, so the nullish-fallback RHS cannot be reached. Proved by construction, by brute force over all 65,536 BMP code points in five shapes, and by a plant that stayed green. Closes only by a production rewrite. | 2026-09-02T22:04:43.869Z | 2026-09-12T16:12:26.465Z |
| 17 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/completions/provider.ts | 125 | Empty-object arm of the optionalDescription conditional is unreachable through the module exports, so the 116-05 pair falls one branch short of complete direct coverage. NOT compiler-forced; structural: the only two producers of the flagCompletions entry list are a written-out literal that carries a description and completionFlagEntries, whose every element derives from a FlagEntry whose description field is required. The declared element type keeps the field optional, so the guard must exist and nothing reachable can supply an entry without one. Proved by a plant that replaced the arm with a distinguishable description and stayed green, and by an independent route over 406 long-flag cursor prefixes spanning every top-level head, every marketplace subcommand, unknown heads and scope-, partial- and reference-bearing prefixes, which emitted 169 items with zero missing a description and zero carrying the marker. Pinned by identity under the amended D-116-01a; closes only by a production rewrite | waived | Structural, not compiler-forced: both producers of the entry list supply a description, but the declared element type keeps the field optional, so the empty-object arm of `optionalDescription` is unreachable. Closes only by a production rewrite. | 2026-09-03T00:18:38.629Z | 2026-09-12T16:13:13.053Z |
| 18 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/handlers/plugin/import.ts | 31 | String-conversion arm of the catch-block error formatter is unreachable through the module exports, so the 116-17 pair falls one branch short of complete direct coverage. COMPILER-FORCED: the only throw reaching this catch comes from parseArgs, which constructs a new Error at both of its throw sites, but a catch binding is typed unknown under useUnknownInCatchVariables, so the residual arm must exist; narrowing it needs a type assertion, which is barred throughout extensions/. Proved by a plant that replaced the arm with a distinguishable literal and stayed green across all 8 cases, by a live-arm plant that turned the tokenizer case red, and by an independent brute force over 3615 argument strings that produced 521 throws and zero non-Error values. Pinned by identity under the amended D-116-01a; closes only by a production rewrite (routing the catch through shared/errors.ts errorMessage) | waived | Compiler-forced: the only throw reaching the catch constructs an `Error`, but the binding is `unknown` under `useUnknownInCatchVariables` and narrowing needs a type assertion, which is barred throughout `extensions/`. Closes only by a production rewrite. | 2026-09-03T00:44:13.846Z | 2026-09-12T16:13:13.498Z |
| 19 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts | 39 | Nullish-fallback arm on the first positional is unreachable through the module exports, so the 116-21 pair falls one branch short of complete direct coverage. COMPILER-FORCED: the guard on the line above has already proven the positional list non-empty and parseArgs pushes only non-undefined tokens onto it, but noUncheckedIndexedAccess (tsconfig.json:12) types the index read as possibly undefined, so the fallback must exist; removing it raises TS18048 at its consumption site and narrowing it needs a non-null or type assertion, both barred throughout extensions/. Proved by a plant that replaced the fallback with a distinguishable literal and stayed green across all 15 cases, by an OBSERVABLE plant that would have named a long-flag-shaped sentinel in the emission and also stayed green, and by an independent brute force over 19530 argument strings of up to six characters drawn from the tokenizer's significant alphabet that produced zero sentinel emissions while the same brute force with the index moved out of range reported it for 136 of 155. Pinned by identity under the amended D-116-01a; closes only by a production rewrite | fixed |  | 2026-09-03T04:09:41.716Z | 2026-09-11T21:38:24.643Z |
| 20 | 116 | deviation | extensions/pi-claude-marketplace/edge/register.ts | 18 | Two production comments assert a property the code does not have: register.ts:18-20 ("The cwd captured here is per-command-registration") and register.ts:104-106 ("Captured at registration time; threads through every keystroke's completion lookup via the closed-over resolver") both claim the working directory is read ONCE when the command is registered. It is not. process.cwd() is evaluated INSIDE the getArgumentCompletions arrow (register.ts:107-108), so it is read on every completion invocation and nothing is closed over. Measured by the 116-28 owner: registering under one hermetic root, moving the process into a second root, then driving the captured callback returns the SECOND root's marketplace names; Plant C, which hoists the read above pi.registerCommand into a registrationCwd binding, turns exactly that case RED. The plan's own must_haves inherited the comment's claim as a truth to prove, and its literal Plant 3 ("move the working-directory read from registration time into the completion callback") has NO TARGET because the read is already there. Behaviourally harmless today, because index.ts registers once per session and Pi does not chdir; it needs an operator decision on which of the two is authoritative. Not fixed: both production licences for this phase (116-06 flag-catalog.ts, 116-27 tools.ts) are spent and no remaining plan may edit a production file. | fixed |  | 2026-09-03T06:11:16.092Z | 2026-09-12T16:13:18.920Z |
| 21 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/args.ts | 34 | Index-read guard at 34-37 is unreachable at runtime, so the 116-02 pair falls one branch short of complete direct coverage. COMPILER-FORCED: noUncheckedIndexedAccess (tsconfig.json:12) types every index read as T or undefined, so a loop whose bounds already guarantee the read must still carry a guard the loop can never enter. Removing it needs a non-null assertion, which is an error throughout extensions under strictTypeChecked. Pinned by identity in the 116-02 pair; original D-116-01a claimant | fixed |  | 2026-09-03T11:00:38.155Z | 2026-09-11T21:38:24.999Z |
| 22 | 116 | unmet-truth | extensions/pi-claude-marketplace/edge/handlers/shared.ts | 53 | Cross-cutting flag scanner guard at 53-55 is unreachable at runtime, so the 116-26 pair falls one branch short of complete direct coverage. COMPILER-FORCED, same class as the args.ts claimant. Pinned by identity in the 116-26 pair; original D-116-01a claimant | fixed |  | 2026-09-03T11:00:38.508Z | 2026-09-11T21:38:25.338Z |
| 23 | 117 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts | 476 | Doc comment on isHooksResolverNote still cites tests/orchestrators/plugin/cross-surface-reason-parity.test.ts; 117-04 moved that suite to tests/architecture/ and may not edit production | fixed |  | 2026-09-03T18:15:25.451Z | 2026-09-12T16:13:19.286Z |
| 24 | 117 | stub | docs/output-catalog.md | 2729 | Output catalog still names the deleted tests/shared/device-flow-prompt.test.ts as the AUTH-03 byte-form lock; the lock now lives in tests/domain/github-auth.test.ts | fixed |  | 2026-09-03T18:29:36.570Z | 2026-09-12T16:13:19.637Z |
| 25 | 117 | deviation | .planning/codebase/TESTING.md | 124 | TESTING.md still describes tests/helpers/ as live and names four modules by their pre-move paths; the directory and both glob alternatives are gone as of 117-07 | fixed |  | 2026-09-03T19:17:31.820Z | 2026-09-12T16:13:19.987Z |
| 26 | 117 | deviation | extensions/pi-claude-marketplace/bridges/hooks/event-router.ts | 741 | Comment justifying the SessionStart gate on ensureSharedDataDir names tests/edge/index-handler.test.ts as the pin for the WR-05 clean-reconcile invariant; 117-08 deleted that suite and may not edit production. The invariant itself survives: tests/index.test.ts asserts neither scope root is created by a clean reconcile. | fixed |  | 2026-09-03T19:50:24.976Z | 2026-09-12T16:13:20.331Z |
| 27 | 117 | unrun-verify | scripts/test-coverage-direct.mjs |  | test:coverage:direct:all cannot complete on this tree: it throws on the first of the seven accepted D-116-01a single-branch shortfalls (ledger 15-19, 21, 22), so COV-05's 204-row result is 190 complete records + 7 accepted shortfalls + 7 type-only, not D-117-20's 197 + 7 | fixed |  | 2026-09-03T21:13:03.167Z | 2026-09-03T22:06:14.027Z |
| 28 | 117 | deviation | tests/bridges/agents/marker.test.ts | 232 | PATH node was upgraded v26.7.0 -> v26.8.1 mid-phase (26.7.0 no longer in the Cellar). On 26.8.1 readFile on a directory attaches path to the EISDIR error; eleven whole-value assertions across ten suites compare against path: undefined and now fail. Measured: npm test is 5131/11 on v26.8.1 and 5142/0 on /usr/bin/node v22.22.2. CI is unaffected (pins Node 24). Same class as D-117-18: a whole-value comparison capturing a runtime-owned value. | fixed |  | 2026-09-03T21:13:11.747Z | 2026-09-03T22:06:08.080Z |
| 29 | 117 | deviation | .planning/codebase/CONVENTIONS.md | 151 | CONVENTIONS.md:151 claims barrels exist per bridge kind 'plus the aggregate bridges/index.ts'. Measured in 117-12: extensions/pi-claude-marketplace/bridges/ holds agents/, commands/, hooks/, mcp/, skills/ and README.md — there is no bridges/index.ts. The five per-kind barrels do exist. Documentation drift in a planning document, outside the source tree and outside this phase's scope (D-117-13 opened no production licence and this plan edits no source); recorded, not fixed. | fixed |  | 2026-09-03T22:29:00.933Z | 2026-09-12T16:13:20.671Z |
| 30 | 117 | unrun-verify | scripts/test-coverage-direct.mjs |  | WR-05 (review iteration 2): the two direct-coverage sweeps have no automated control. Both stop at the first accepted D-116-01a shortfall, so a red run does not distinguish a genuine new gap from a known one, and test:coverage:direct:negative runs in every CI job while the gate it controls runs nowhere. The reviewer's remedy (teach the script an accepted-shortfall list) is barred in terms by D-117-20: 'not by a ledger-keyed verdict (which would be D-116-01a's banned pragma wearing a different hat)'. Built and measured during the fix pass, then reverted unshipped: with the list the changed-pairs sweep runs 204 pairs at exit 0 (197 passed, 7 accepted shortfalls each named with its ledger entry), and both self-expiry refusals work (a listed module that becomes complete, and an entry naming a module no longer in the tree). All seven readings are identical on Node v22.22.2 and v26.8.1. Mitigated in documentation only: CONTRIBUTING.md now names the seven modules and their exact readings, so a contributor can tell an expected stop from a regression without opening a planning artifact. Needs an operator decision to close: either revisit D-117-20 or accept that the gate has no CI control. RESOLVED 2026-09-04 by operator decision: D-117-20 stands (no ledger-keyed gate verdict); SC-4's literal wording accepted as superseded via an overrides entry on 117-VERIFICATION.md. The reproducibility half was fixed outright by npm run test:coverage:direct:report (commit 1495488b), which regenerates all 204 rows from the gate's own enumeration and blocks nothing. | fixed |  | 2026-09-04T01:03:42.619Z |  |
| 31 | 106 | deviation | tests/architecture/compat-01-no-expansion.test.ts |  | The workflows reason required the inherited compatibility lock to append the new closed-set member. | fixed |  | 2026-08-29T19:13:44.624Z | 2026-08-29T19:13:48.337Z |
| 32 | 06 | deviation | scripts/check-unused-type-members.contracts.json |  | Live gate closes with 138 unread members, each recorded in 06-LIVE-TRIAGE.md with evidence and one of six bounded owner repair plans (06-09..06-14); 06-08 activation is blocked on them | waived | [json-output] Moot: records a scope deviation against the unused-type-member live gate (lint:type-members), which #236 (d7213bc2, 2026-10-05) deleted; nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-15T18:22:05.279Z | 2026-10-10T20:21:01.363Z |
| 33 | 06 | deviation | extensions/pi-claude-marketplace/bridges/hooks/stage.ts | 227 | WriteHookConfigResult.written left unread on purpose: nine deepStrictEqual sites read the whole result, so the row is an analyzer lineage under-credit through a factory-returned closure, not a dead member | waived | [json-output] Moot: records a scope deviation against the unused-type-member live gate (lint:type-members), which #236 (d7213bc2, 2026-10-05) deleted; nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-15T22:02:05.511Z | 2026-10-10T20:21:01.732Z |
| 34 | 06 | deviation | extensions/pi-claude-marketplace/edge/handlers/tools.ts | 140 | PluginRow.marketplace and .scope stay unread: an external-output arrival chain breaks at a destructured binding, which the flow walk records no transfer into | waived | [json-output] Moot: records a scope deviation against the unused-type-member live gate (lint:type-members), which #236 (d7213bc2, 2026-10-05) deleted; nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-16T22:12:40.622Z | 2026-10-10T20:21:02.086Z |
| 35 | 06 | deviation | extensions/pi-claude-marketplace/orchestrators/edge-deps.ts | 92 | LocationsResolverLike.loadStateForScope.marketplaces stays unread: aliasing edge/completions/data.ts::LocationsResolver onto it leaves MarketplaceStateRecord with no consumer inside the extension and fallow dead-code exits 1; the clean fix moves three test imports | fixed |  | 2026-09-17T04:14:48.891Z | 2026-09-17T06:03:02.798Z |
| 36 | 06 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/info.messaging.ts | 68 | PLUGIN_INFO_RENDER.status stays unread by a recorded decision the gate carries as a per-row exception: A type-selection contract was drafted for this filter, submitted to the real contract engine against this tree, and refused: "filter ...:68:37 selects over a type that does not discriminate on status". PluginInfoCascadeMsg is PluginSkippedMessage, a single variant, so the selected-over type is not a union and discriminates nothing. The draft was withdrawn rather than reshaped. The filter itself was NOT dropped: every sibling render map in the family carries the same Extract<Msg, { status: K }> shape with an accepted entry, and dropping it here hands each arm the whole union the moment info gains a second cascade status -- a widening the as const satisfies pin cannot catch. | waived | Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one. | 2026-09-17T06:03:12.118Z | 2026-09-17T06:03:21.334Z |
| 37 | 06 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts | 129 | enableRowDependencies.signals.partition stays unread by a recorded decision the gate carries as a per-row exception: A partition?: never refusal marker. LedgerDegradationSignals declares no partition and the Pick<...> left operand declares none either, so there is no slot to narrow and every restatement ADDS a key; the type-refinement prover refuses it by construction rather than by coordinate, so no contract entry can reach it. Its documented job (WR-01) is to refuse PluginUpdateUpdatedOutcome, which declares the same two optional facts and would otherwise match structurally and silently return an empty dependency list for every update. Weakening the refusal to clear this row reintroduces exactly that bug. | waived | Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one. | 2026-09-17T06:03:12.782Z | 2026-09-17T06:03:21.649Z |
| 38 | 06 | deviation | extensions/pi-claude-marketplace/orchestrators/types.ts | 155 | UpdatePhaseFailure.msg stays unread by a recorded decision the gate carries as a per-row exception: The reader survey agrees the slot has no reader today -- the only syntax naming this declaration is the write at update-swap.ts:929, and the f.msg reads at :921 and :929 land on Phase3Failure.msg through UpdatePhase3Failure, a different declaration. The removal is still refused: phaseFailures is populated by exactly one path, the phase-3 rollback aggregation, and its own header states the contract, to surface failures structurally so the cascade renderer can build the rollback-partial parent plus indented children. A slot a rollback path populates is behaviour even with no reader today, and deleting it forces a future consumer to re-parse the per-phase text back out of notes prose. | waived | Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one. | 2026-09-17T06:03:13.396Z | 2026-09-17T06:03:21.958Z |
| 39 | 06 | deviation | extensions/pi-claude-marketplace/platform/git-auth-callbacks.ts | 41 | AuthAttemptResult.authAttempted stays unread by a recorded decision the gate carries as a per-row exception: D-32-05 put authAttempted: true on BOTH arms deliberately, as a reference-only future-proofing marker, and the declaration own comment states the implementation never branches on it: onAuthFailure(url, cred) is called with only the credential and never receives this value. The analyzer is not involved -- there is no read to find. Its structural twin DeviceFlowResult.authAttempted in domain/github-auth.ts is test-only-observed with 36 witnesses; this platform copy exists only because platform/README.md forbids a platform to domain import, so it carries no witness of its own and the orchestrators rely on structural typing to pass initiateDeviceFlow across. Clearing this row means revisiting D-32-05, not repairing source. | waived | Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one. | 2026-09-17T06:03:14.040Z | 2026-09-17T06:03:22.325Z |
| 40 | 06 | deviation | extensions/pi-claude-marketplace/platform/git-auth-callbacks.ts | 42 | AuthAttemptResult.authAttempted stays unread by a recorded decision the gate carries as a per-row exception: D-32-05 put authAttempted: true on BOTH arms deliberately, as a reference-only future-proofing marker, and the declaration own comment states the implementation never branches on it: onAuthFailure(url, cred) is called with only the credential and never receives this value. The analyzer is not involved -- there is no read to find. Its structural twin DeviceFlowResult.authAttempted in domain/github-auth.ts is test-only-observed with 36 witnesses; this platform copy exists only because platform/README.md forbids a platform to domain import, so it carries no witness of its own and the orchestrators rely on structural typing to pass initiateDeviceFlow across. Clearing this row means revisiting D-32-05, not repairing source. | waived | Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one. | 2026-09-17T06:03:14.703Z | 2026-09-17T06:03:22.673Z |
| 41 | 07 | deviation | scripts/coverage-producer.convert.mjs |  | Producer adapter split into coverage-producer.convert.mjs (library) and coverage-producer.mjs (CLI) so fallow's unused-export gate has a static consumer; plan named one file | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-17T19:10:51.585Z | 2026-10-10T20:21:02.521Z |
| 42 | 07 | deviation | .gitignore |  | Added !vendor/coverage/*.tgz so the delivered producer archive is tracked despite the repository-wide *.tgz ignore; .gitignore was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-17T19:10:59.969Z | 2026-10-10T20:21:02.868Z |
| 43 | 07 | deviation | package.json |  | coverage:producer:build script alias added with the delivery tool (Task 2) instead of Task 3 because fallow reports an unreferenced script as an unused file | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-17T19:11:00.326Z | 2026-10-10T20:21:03.256Z |
| 44 | 07 | deviation | scripts/coverage-producer.convert.mjs |  | convertScripts now unwraps the merger's FileCoverage instances into plain records (their maps sat under data, hidden by JSON.stringify); the file was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-17T20:09:28.277Z | 2026-10-10T20:21:03.576Z |
| 45 | 07 | deviation | tests/scripts/coverage-source-map-fixtures.ts |  | Mapping fixtures (endpoints, declarations, crlf) live in a sibling support module mirroring coverage-producer-fixtures.ts instead of the test file; the module was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-17T20:09:28.640Z | 2026-10-10T20:21:03.925Z |
| 46 | 07 | deviation | scripts/coverage-source-map.mjs |  | The AST walker primitives (fresh parse, child-node walk, newline-only line model, declared-function spans) moved from coverage-source-map.mjs and coverage-correspondence.mjs into scripts/coverage-syntax.mjs so fallow's duplicate gate passes; neither coverage-source-map.mjs nor the new module was in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T13:01:14.775Z | 2026-10-10T20:21:04.268Z |
| 47 | 07 | deviation | tests/scripts/coverage-run-support.ts |  | Capture-and-convert, map publishing and installed-Fallow helpers shared by the correspondence, schema and validation controls live in a support module that was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T13:01:15.144Z | 2026-10-10T20:21:04.622Z |
| 48 | 07 | deviation | tests/scripts/coverage-correspondence-fixtures.ts |  | The twins fixture (two same-name callbacks with equal hits and statement ratio) lives in a sibling fixture module mirroring coverage-producer-fixtures.ts; the module was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T13:01:15.464Z | 2026-10-10T20:21:04.970Z |
| 49 | 07 | deviation | scripts/coverage-capture.mjs |  | The capture records an executed text for every production source no test loaded (inventory snapshot stripped under the same runtime) so consumers find every production source in the run; the file was not in the plan's list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T14:53:44.164Z | 2026-10-10T20:21:05.345Z |
| 50 | 07 | deviation | scripts/coverage-source-map.mjs |  | recordedModule serves unloaded production records from the inventory snapshot store and reports whether the run loaded the module; the file was not in the plan's list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T14:53:44.869Z | 2026-10-10T20:21:05.675Z |
| 51 | 07 | deviation | scripts/coverage-validate.mjs |  | coverage:validate verifies an accepted bundle (producer identity, full re-validation, receipt equality) and refuses execution counters on an unloaded source; the file postdates the plan and was not in its list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T14:53:45.504Z | 2026-10-10T20:21:06.050Z |
| 52 | 07 | deviation | scripts/coverage-producer.convert.mjs |  | The adapter exports createCoverageMerger and returns merged files in path order so snapshot order cannot change the map bytes; the file was not in the plan's list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T14:53:46.246Z | 2026-10-10T20:21:06.403Z |
| 53 | 07 | deviation | tests/scripts/coverage-projection.ts |  | The projection helpers the producer corpus and the unit-bundle controls share live in a support module that was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T14:53:46.812Z | 2026-10-10T20:21:06.756Z |
| 54 | 07 | deviation | tests/scripts/coverage-unit-fixtures.ts |  | The four-source production population fixture lives in a sibling fixture module mirroring coverage-producer-fixtures.ts; the module was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T14:53:47.434Z | 2026-10-10T20:21:07.109Z |
| 55 | 07 | deviation | tests/scripts/coverage-source-map.test.ts |  | The strip proof admits the two- and three-byte blanks (U+00A0, U+2002) strip mode writes for removed characters, found by the full-population conversion; the control was added to a test file outside the plan's list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T15:10:44.507Z | 2026-10-10T20:21:07.463Z |
| 56 | 07 | deviation | tests/scripts/check-coverage-risk-fixtures.ts |  | The production CRAP policy corpus (classify, grade, below, twins, unicode fixtures with anchors, complexities and statement counts written from the source text) lives in a sibling fixture module mirroring coverage-producer-fixtures.ts; the module was not in the plan's file list | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T16:56:44.890Z | 2026-10-10T20:21:07.813Z |
| 57 | 07 | deviation | scripts/coverage-acceptance.mjs |  | 07-07 Task 1 touched five files outside the plan's list (Rule 2, T-07-07-01): scripts/coverage-acceptance.mjs (new), scripts/coverage-unit.mjs, scripts/coverage-validate.mjs, scripts/coverage-capture.manifest.mjs and tests/scripts/check-coverage-risk-fixtures.ts, so the accepted-bundle readback recomputes the recorded population and denominators and refuses copied counts (summary-mismatch) | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T18:18:32.642Z | 2026-10-10T20:21:08.173Z |
| 58 | 07 | deviation | tests/architecture/pre-commit-hooks.ts |  | 07-08 Task 1 touched five files outside the plan's list: scripts/coverage-capture.mjs (--plain mode the plan names as its example), tests/architecture/pre-commit-hooks.ts (new; the hook reader moved out of unused-type-member-gate.test.ts so both gates share one parser), tests/architecture/unused-type-member-gate.test.ts, tests/architecture/unit-suite-glob-completeness.test.ts and tests/scripts/coverage-capture.test.ts (both scraped the unit glob out of package.json and now read the one authoritative selection); no production source changed | waived | [json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close. | 2026-09-18T20:55:54.554Z | 2026-10-10T20:21:08.517Z |
| 59 | 114 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts | 125 | [workflows-replay] enable and update rows raise severity to warning for an absent host workflow engine but render no {requires pi-dynamic-workflows} marker: enableRowDependencies and update-row.ts::outcomeDependencies do not yet push "workflows" | fixed |  | 2026-09-08T05:17:30.752Z | 2026-09-08T06:07:43.302Z |
| 60 | 114 | deviation | README.md |  | [workflows-replay] both README taglines still list five component kinds and omit workflows; the Features and Prerequisites lists were updated but the tagline was out of the plan's scope | fixed |  | 2026-09-08T07:41:37.490Z | 2026-09-08T08:05:26.612Z |
| 61 | 114 | unmet-truth | docs/workflows-compatibility.md | 23 | [workflows-replay] the compatibility doc cites 15 exact line ranges inside @quintinshaw/pi-dynamic-workflows 3.10.1, a package this repo does not vendor, so no gate can detect that an engine upgrade has moved them; the doc now states the pin explicitly and this entry names it as the subject WPIN-01's machine-checkable re-read has to cover | waived | Carried by BACKLOG.md WPIN-01 (the deferred requirement, moved there at archive): nothing cheaper than vendoring can detect a moved line range, and vendoring is out of scope. | 2026-09-08T08:05:03.125Z | 2026-09-21T15:05:10.463Z |
| 62 | 115 | lint-warning | .planning/HANDOFF.json |  | [workflows-replay] .planning/HANDOFF.json fails prettier, so npm run check stops at format:check before its test steps (pre-existing at 9a1c0180) | fixed |  | 2026-09-09T04:15:17.661Z | 2026-09-09T04:22:45.271Z |
| 63 | 115 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts | 1453 | [workflows-replay] surfaceDiscoveryWarnings heads a gate warning with '1 declared component was skipped', contradicting the gate line's 'was installed'; newly reachable via D-115-05 | fixed |  | 2026-09-09T04:15:18.020Z | 2026-09-09T07:58:46.692Z |
| 64 | 115 | unmet-truth | extensions/pi-claude-marketplace/shared/path-safety.ts | 13 | [workflows-replay] PathContainmentError interpolates the untrusted resolved child path raw into its message, so escaping a caller's label cannot close the forgery; five bridges share the class and measured 58 assertPathInside call sites of which 15 pass a non-constant label, several manifest-derived (plugin source path, git-subdir path) -- the fix is one line in the shared class, the follow-up audit covers 15 labels | waived | Carried to BACKLOG.md PCERR-01: five bridges and 58 call sites share PathContainmentError; scope the message change before touching it. | 2026-09-09T08:38:50.166Z | 2026-09-21T15:05:09.801Z |
| 65 | 115 | unrun-verify | .planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/114-degradation-and-documentation/114-VERIFICATION.md | 1 | [workflows-replay] a VERIFICATION covered_files list naming REQUIREMENTS.md makes its phase permanently un-completable: phase.complete rewrites that file as its final act, so completing the phase invalidates the verification that authorized it. Phase 114 has been stuck at verification:stale since 2026-09-08 for this reason; phase 115 hit it and was cleared by dropping REQUIREMENTS.md and WINDOWS.md from its covered set. Phases 110-113 are immune only because they emit no covered_files at all. Same class for any ledger a later pass owns. | waived | Misattributed evidence, superseded by the corrected entry that follows. The defect itself is real and was observed directly on phase 115: phase.complete rewrote the active REQUIREMENTS.md, a covered file, and flipped that phase's verification from passed to stale. The claim that phase 114 was stuck for the same reason is WRONG -- 114 is stale because six files it genuinely grades (docs/output-catalog.md, docs/workflows-compatibility.md, orchestrators/plugin/install.ts, orchestrators/plugin/shared.ts, tests/architecture/catalog-uat.test.ts, tests/orchestrators/plugin/install.test.ts) were changed by phase 115's work. That is correct staleness needing re-verification, not a digest problem. | 2026-09-09T13:21:34.003Z | 2026-09-09T13:23:49.408Z |
| 66 | 115 | unrun-verify | .planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/115-install-time-admission-gate-warnings/115-VERIFICATION.md | 1 | [workflows-replay] a VERIFICATION covered_files list that names a file a LATER pass rewrites makes its phase permanently un-completable. Observed directly on phase 115: gsd-tools phase.complete rewrote the active REQUIREMENTS.md, turning six Pending rows to Complete, and that flipped the phase's own verification from passed to stale -- completing a phase invalidates the verification that authorized it, and re-verifying never escapes. Cleared here by dropping REQUIREMENTS.md and WINDOWS.md from the covered set and recomputing via verification fingerprint; BACKLOG.md stays because criterion 5 grades it. Phases 110-113 are immune only because they emit no covered_files at all, so the exposure grows as more verifiers emit one. NOT the reason phase 114 is stale -- see waived entry 38. | waived | Carried to BACKLOG.md VSTALE-01 (with #80): the covered_files inclusion rule is one decision for every phase in the workstream and can flip completion state, so it is its own task after the archive. The four stale phases at close were re-derived, not re-listed. | 2026-09-09T13:24:02.268Z | 2026-09-21T15:05:08.569Z |
| 67 | 116 | deviation | docs/output-catalog.md |  | [workflows-replay] catalog state id backfill-partially-installed-no-reasons now under-describes its row: it carries the components-now-supported marker, so it is not brace-less; rename deferred to 116-03 which owns the catalog corpus | fixed |  | 2026-09-09T15:07:24.389Z | 2026-09-21T15:04:50.777Z |
| 68 | 116 | deviation | tests/orchestrators/reconcile/backfill.test.ts | 1445 | [workflows-replay] the ENBL-08 case 'skips a disabled record whose supported set grew' does not gate the filter it names: with isRecordedButDisabled deleted it stays GREEN, because reinstall's own refusal of a disabled record yields a skipped partition and no row either way. Measured 2026-09-09 by deleting the filter (2 of 34 cases redden, and this is not one of them). It correctly pins the second layer, but its title claims the first. Rename or re-aim; 116-02 added the measured-zero pair that does gate the filter. | fixed |  | 2026-09-09T15:45:15.791Z | 2026-09-10T15:14:28.239Z |
| 69 | 116 | unmet-truth | tests/orchestrators/reconcile/backfill.test.ts |  | [workflows-replay] ENBL-08: skips a disabled record whose supported set grew stays GREEN when the isRecordedButDisabled filter it names is deleted -- reinstall's own refusal produces the same missing row, so the case gates the second layer, not the filter in its title. Measured in 116-02's control: 2 of 34 cases redden and this is not one of them. | fixed |  | 2026-09-09T16:21:30.222Z | 2026-09-10T15:14:28.547Z |
| 70 | 116 | unmet-truth | tests/orchestrators/reconcile/backfill.test.ts | 557 | [workflows-replay] two ungated line-number citations drifted and were caught only by the security audit re-reading the sites: T-116-02's mitigation and 116-04-SUMMARY section 7 cite the WR-01 control at backfill.test.ts:529, but 529 is inside the D-68-03/WCONV-02 case and the control is at :557; WINDOWS entry 41 cites :1445 for the ENBL-08 case, which is at :1582. Same class as the compatibility doc's ungated engine line citations (entry 34) -- a line number in prose that no gate reads rots silently. | fixed |  | 2026-09-09T16:39:28.798Z | 2026-09-10T15:14:28.844Z |
| 71 | 116 | todo | extensions/pi-claude-marketplace/orchestrators/reconcile/backfill.ts | 175 | [workflows-replay] scanForceInstalledBackfills and hasForceInstalledPlugin still assert the filter this phase deleted -- hasForceInstalledPlugin's own doc comment now has to open by contradicting its name. Code review WR-03 proposed renaming; skipped because 116-CONTEXT locks 'Names are left alone'. Half that lock's rationale did not survive measurement: the proposed replacements contain no 'force', so partial-vocabulary-guard.test.ts cannot fire on them. The surviving half -- rename is churn beyond what WCONV-01..03 ask for -- is why it stayed skipped. Operator call for a later phase. | fixed |  | 2026-09-09T17:51:43.533Z | 2026-09-10T17:34:24.535Z |
| 72 | 117 | unrun-verify | .planning/milestones/ws-workflows-2026-09-27/milestones/workflows-phases/105-workflow-degradation-and-documentation/105-VERIFICATION.md | 91 | [workflows-replay] The W1/W2/W3 storage assertions were never driven against a live engine and their driver (tests/live-uat/workflow-storage-canary.mjs) was never re-landed on this branch, so the storage half of the host-engine route has no live coverage here. Re-landing it is a recorded deferred idea (D-117-01), not scope of WEVID-01/WEVID-02/WDOCS-02. | waived | Carried to BACKLOG.md WSTOR-01: needs a scratch engine (npm install --prefix + PI_WORKFLOW_ENGINE_ROOT) this close did not have; re-land the storage canary and drive it with a negative control. | 2026-09-09T19:27:52.900Z | 2026-09-21T15:05:10.144Z |
| 73 | 117 | unmet-truth | tests/live-uat/stop-canary.mjs |  | [workflows-replay] stop-canary.mjs:193 and manifest-absence-canary.mjs:142 guard PI_CODING_AGENT_DIR with agentDir.includes(path.join("tmp","pi-uat")) — a substring test on the un-normalized value, not containment. A path such as $(pwd)/tmp/pi-uat/../../../somewhere carries the substring, survives existsSync, and is then created and used as agent state outside the sandbox. workflow-agent-failure-canary.mjs was fixed in place (resolve both sides, require a path separator after the root); the two siblings share the pattern and were left alone as out of phase scope. | fixed |  | 2026-09-09T20:11:19.722Z | 2026-09-10T17:34:24.885Z |
| 74 | 105 | unmet-truth | docs/messaging-style-guide.md | 90 | [workflows-replay] The Computed reload-hint trailer bullet (line 90) says notify() emits the trailer iff a plugin status is in {installed, updated, reinstalled, uninstalled}, or is 'disabled' on a cascade dispatched with the disable-cascade kind. shouldEmitReloadHint does neither: per RLD-02 / RLD-05 / D-07 it OR-reduces the caller-stamped per-row needsReload over the flattened marketplace and plugin rows, with a kind-level short-circuit that returns false for every info surface and for reconcile-applied-cascade (RECON-04) even though those rows stamp needsReload:true. Its own comment says 'no status-token or cascade-kind inference'. The PLUGIN_STATUSES bullet (line 37) repeats the same stale mechanism: 'the reload-hint distinction is carried by the cascade's disable-cascade kind, not by the token'. needsReload occurs 34 times in shared/notify.ts and once in the guide, in the RLD-04 sentence this task added. Left out of MSGDOC-01 scope because it is a mechanism claim rather than an enumeration defect; correcting it needs its own measurement of the needsReload plumbing across the producers that stamp it. | waived | Carried to BACKLOG.md RLHINT-01: measure the needsReload plumbing across its producers, then restate the guide at the grade that holds and pin it. | 2026-09-09T22:31:31.534Z | 2026-09-21T15:05:09.494Z |
| 75 | 111 | unmet-truth | extensions/pi-claude-marketplace/bridges/workflows/stage.ts | 414 | [workflows-replay] the staging root gets a symlink-anchored containment check and its sibling saved directory does not. stage.ts:215 anchors assertPathInside one level ABOVE the staging segment precisely so a symlink planted at that segment is lstat'ed; commitPreparedWorkflows then calls mkdir(workflowsSavedDir, {recursive:true}) at stage.ts:414 with nothing anchored above it, and workflowArtifactPath (locations.ts:362-378) trusts workflowsSavedDir as its own boundary. A symlink at ~/.pi/workflows/saved or at projects/<key>/saved would be followed. Practical significance is low - planting it needs write access to the user's home, outside the careless-or-malicious-plugin-author model at path-safety.ts:70-74 - but the reasoning at stage.ts:207-214 was applied to one of two sibling directories and reads as deliberate. Found by the retroactive phase-111 security audit; not a register row, so it was never counted in threats_open. | fixed |  | 2026-09-10T02:05:16.541Z | 2026-09-21T15:04:51.112Z |
| 76 | 113 | unmet-truth | .planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/111-workflows-bridge/111-01-PLAN.md | 206 | [workflows-replay] three threat mitigations name a regression gate that was never built. T-111-03 (111-01-PLAN.md:206) says a bare path join is kept out of the workflows bridge by 'a source assertion in the acceptance criteria' - no such criterion exists in either plan, and no architecture test scans the bridge for it (no-probe-in-workflows-bridge.test.ts covers probe surface only). T-113-08 promises 'a grep gate pins the callback's presence' - grep -rn onPlaced tests/architecture/ returns 0. T-113-20 promises 'a grep gate pins the absence of write calls in the module', which cannot exist as worded because the same module hosts the destructive sweep and imports rm. All three properties were verified TRUE at HEAD by direct read, so nothing is broken today; none is guarded against reintroduction. A durable gate belongs beside assertNoForbiddenSurface in tests/architecture/source-scan.ts. Found by the retroactive phase-111 and phase-113 security audits. | fixed |  | 2026-09-10T02:05:16.905Z | 2026-09-10T14:59:05.218Z |
| 77 | 112 | unmet-truth | extensions/pi-claude-marketplace/orchestrators/plugin/workflows-staging-gc.ts | 148 | [workflows-replay] the staging sweep's containment refusal is silent, and the comment above it says otherwise. workflows-staging-gc.ts:148-154 states the refusal is 'still loud'; the WR-01 fix turned the propagating throw into a per-entry leak string (:155-164), and BOTH call sites then discard the leak array in a bare catch {} - install.ts:1740-1744 and uninstall.ts:478-482 - so a symlinked staging segment is refused with no user-visible signal on either path. The tampering vector is fully closed either way (rm never runs on a refused entry, proven by two symlink tests asserting external trees survive); what is wrong is the stated observability. Three planning artifacts still assert the superseded propagate behavior: 112-04-PLAN.md:389, 112-04-SUMMARY.md:101, and 112-VERIFICATION.md:32's citation of it. Found by the retroactive phase-112 security audit. | fixed |  | 2026-09-10T02:05:17.280Z | 2026-09-10T17:34:25.230Z |
| 78 | 113 | todo | .planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases |  | [workflows-replay] not one SUMMARY across phases 109-113 carries a '## Threat Flags' section - 21 summaries, zero sections. The section is ABSENT rather than empty, so the executor's new-attack-surface channel produced nothing for any security audit to cross-check against, and every register's completeness rests entirely on register_authored_at_plan_time:true. All four auditors independently flagged this and none treated the absence as evidence that no new surface appeared; each verified mitigations by reading the implementation instead. Mitigating factor for these five phases: the new surface was independently enumerated by the code-review iterations, and each finding mapped onto a register row. The fix is a template change so the section is emitted even when the answer is None. | fixed |  | 2026-09-10T02:05:17.644Z | 2026-09-21T15:04:51.444Z |
| 79 | 113 | todo | extensions/pi-claude-marketplace/orchestrators/plugin/update.ts | 1992 | [workflows-replay] the commit-SUCCEEDED arm records the prepare's staged names, and it is the arm that reasons about a post-success failure. update.ts:1992-1994 sets sRecord.resources.workflows from handles.workflows.result.stagedNames when args.workflows.committed is true, and from previousWorkflowNames + the commit-reported placedNames otherwise. The stated rationale for the succeeded arm is that on a commit which ran, what it staged is the truth - but a staging-cleanup leak is a recorded failure over a commit that fully succeeded, and the comment directly above that line reasons about exactly that case (envelopes left in .previous/ rather than at their targets, producing a false stale-workflow-command stamp on the next update and phantom entries on info). So the arm whose premise is 'the commit ran, therefore the intent is the truth' is the same arm that handles the case where the commit ran and the placement did not survive. Surfaced while writing the WLIF-02 architecture gate: the gate could not be written to the property as originally promised (never source from the prepare) because that property is false by design on this arm, which is what exposed the question. Not changed here - it is behavior rather than coverage, and deciding it needs the leak path measured rather than read. | waived | Carried to BACKLOG.md WLREC-01: a source read cannot settle which names the succeeded arm should record on a staging-cleanup leak; drive the leak path and observe. | 2026-09-10T13:23:19.387Z | 2026-09-21T15:05:09.176Z |
| 80 | 114 | unmet-truth | .planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/114-degradation-and-documentation/114-VERIFICATION.md |  | [workflows-replay] the covered_files inclusion rule is inconsistent, so which later edits stale a phase is partly luck. Phase 114's list carried 114-CONTEXT.md, 114-REVIEW.md and 114-REVIEW-FIX.md while omitting 114-PATTERNS.md, 114-RESEARCH.md, 114-SECURITY.md, 114-VALIDATION.md and deferred-items.md. deferred-items.md moved during the messaging quick task and the staleness signal never saw it; docs/messaging-style-guide.md was caught only because it happened to be in the list. Two entries were added by the third re-verification pass, but the general rule was left alone because changing it changes what staleness means for every phase in the workstream. Related to #39, which records the other half of the same defect: a covered_files list naming a file a LATER pass rewrites makes its phase permanently un-completable. Together they say the list is both too narrow to detect all drift and too broad to stay stable. Deciding it needs a rule stated once and applied to every phase, not a per-phase judgement call. | waived | Carried to BACKLOG.md VSTALE-01 (with #66): the too-narrow half of the same covered_files rule question. | 2026-09-10T14:45:10.435Z | 2026-09-21T15:05:08.869Z |
| 81 | 113 | unmet-truth | tests/architecture |  | [workflows-replay] one of the three promised-but-unbuilt regression gates is still unbuilt: the abort-path call-site enumeration. Entry #49 recorded three, and two were built on 2026-09-10 - tests/architecture/workflows-update-placed-names.test.ts for the onPlaced source, and tests/architecture/no-write-in-workflows-staging-scan.test.ts for the read-only scan, each planted and observed red before being trusted. The third has no gate. T-111-03 (111-01-PLAN.md:206) claims a source assertion keeps a bare path join out of the workflows bridge, and separately the removed grep threshold on abortPreparedWorkflows guarded that no unwind path omits the workflows arm. Both properties hold at HEAD by direct read, and update.test.ts#WLIF-02 would catch the single-function regression - what neither catches is a SECOND function-level entry point into the abort flow that skips the workflows arm on a different failure branch. The operator chose the two gates and not a third; recorded so the absence stays visible rather than dissolving into a closed entry. | waived | Accepted residual, decided at 116: two gates chosen (update.test.ts#WLIF-02 and the removed grep threshold's replacement), not a third. What stays ungated is a SECOND function-level entry point skipping the workflows arm on a different failure branch. Listed so the absence stays visible. | 2026-09-10T14:59:05.576Z | 2026-09-21T15:05:10.770Z |
| 82 | 116 | unmet-truth | extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts | 404 | [workflows-replay] one cause reaches the cascade under two different reason tokens depending on which layer catches it. A held state lock during a backfill re-materialize is reported to the user as 'unreadable', not 'lock held'. reinstallPlugin catches StateLockHeldError and routes it through handleSinglePluginFailure -> reasonsFromTypedError, which knows only PluginShapeError, ManualRecoveryError and errno codes, so it falls through narrowReason's last-resort return at reinstall.messaging.ts:404 to 'unreadable'. maybeBackfillPlugin's failed arm then prefers outcome.reasons[0] over classifyOrchestratorThrow, which DOES map StateLockHeldError to 'lock held' at apply-outcomes.ts:380. So applyBackfillForScopeIsolated's own WR-02 wrapper says 'lock held' while the re-materialize path says 'unreadable' for the same cause, both from the same closed ContentReason set. narrowReason's own comment for the already-disabled arm states the principle this breaks: falling through to unreadable makes the row claim the cascade could not read the plugin, which is false - nothing was unreadable, another operation held the lock, and the operator loses the one word that would tell them to retry. Found while building the ENBL-08 lock-collision twin; the test pins 'unreadable' as OBSERVED not endorsed, with the mechanism in its assert block, so it reddens loudly if someone fixes this. | fixed |  | 2026-09-10T15:14:27.879Z | 2026-09-21T15:04:50.412Z |
| 83 | 117 | deviation | extensions/pi-claude-marketplace/domain/name.ts | 163 | [workflows-live-uat] a bridged plugin agent is unaddressable as a workflow agentType, so every workflow agent() call that names one silently degrades. generatedAgentName builds "pi-claude-marketplace-<plugin>-<agent>"; the host engine keys its registry on the frontmatter name (agent-registry.ts:117-133 at 3.13.0) and upstream Claude Code namespaces plugin agents as "<plugin>:<agent>". Measured 2026-09-22 driving code-modernization:modernize-harden-scan against a scoped legacy/demo slice: the engine logged [INFO] unknown agentType "code-modernization:security-auditor"; using default tools/model five times, once per finder, and completed. The bound tool allowlist (read,find,grep,bash), model and systemPromptMode: replace are all dropped with no warning to the user. The sibling generator in the same file, generatedWorkflowName at name.ts:171+, already uses the colon form, so the divergence is internal as well as upstream. | fixed |  | 2026-09-22T12:10:09.555Z | 2026-09-22T13:20:31.198Z |
| 84 | 117 | unrun-verify | tests/live-uat/README.md |  | [workflows-live-uat] the bridge-to-engine path is proven end to end but workflow OUTPUT quality is not, and the blocker is the sandbox rather than the bridge. Measured 2026-09-22, engine 3.13.0, pi 0.85.1, tmp/pi-uat sandbox: code-modernization:modernize-harden-scan ran to status completed in 16.5s with all five Find-phase agents done, the staged envelope loaded from the user saved store, the Claude-authored script parsed unmodified, log()/dedup/refutation stages ran and the script return value came back as JSON. It returned zero findings because every subagent declined to call any tool -- each emitted "structured_output recovered from prose extraction (the model never called the tool)" and then asserted in prose that no filesystem was available, which is false: agent.ts:818 defaults to createCodingTools(cwd) when the invocation passes none. A one-agent negative control that only asked for one file name field failed identically with SCHEMA_NONCOMPLIANCE at 217 output tokens, so the cause is not code-modernization, the six envelopes or this bridge. Sandbox has only openai-codex authed; gpt-5.5 and gpt-5.6-terra both failed this way and gpt-5.3-codex-spark hung past 200s without writing a run record, so the openai-codex-responses API path cannot be isolated from the engine subagent layer here. Closing this needs a second provider (an Anthropic key in tmp/pi-uat/agent) and one re-run; until then the Verify phase and the adversarial second pass are unobserved. | waived | [json-output] Carried to BACKLOG.md WOUT-01: workflow output quality is unobserved because engine subagents declined every tool call under the sandbox's only authed provider; settle it with an Anthropic key in tmp/pi-uat/agent and one canary re-run. | 2026-09-22T12:10:21.345Z | 2026-10-10T20:21:08.882Z |
| 85 | 1 | unrun-verify | tests/orchestrators/marketplace/update.test.ts |  | 20 unit cases in the plugin and edge surfaces remain RED by design until plan 01-03 realigns them; whole-suite npm run test:coverage:unit exits 1 | fixed |  | 2026-09-26T03:28:56.741Z | 2026-10-10T20:21:09.247Z |
| 86 | 01 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/info.ts |  | buildRemoteNotInstalledRow spreads a dependencies field the componentsResolved:false row shape does not carry, so the D-01-32 cold-git fallback renders nothing | fixed |  | 2026-09-13T19:27:02.848Z | 2026-09-17T16:14:30.946Z |
| 87 | 09 | deviation | tests/orchestrators/plugin/install-flow.test.ts | 11732 | ESLint @typescript-eslint/require-await on marketplaceTagProbe (introduced by 09-03's 71dcea21); plan 09-04 defers the fix per Task 3's own instruction not to fix earlier-plan defects | fixed |  | 2026-09-22T07:47:54.363Z | 2026-09-22T08:03:16.136Z |
| 88 | 04 | stub | extensions/pi-claude-marketplace/bridges/mcp/substitute.ts |  | [mcp-4] VariableReport.blanked is always empty until the credential deny-list arm lands (plan 04-03) | fixed |  | 2026-10-07T16:56:58.753Z | 2026-10-07T17:39:33.278Z |
| 89 | 04 | stub | extensions/pi-claude-marketplace/bridges/mcp/stage.ts |  | [mcp-4] prepareStageMcpServers ignores stampServers variableReports until the missing-variable notice lands (plan 04-02) | fixed |  | 2026-10-07T16:56:59.121Z | 2026-10-07T17:11:49.465Z |
| 90 | 08 | deviation | extensions/pi-claude-marketplace/domain/dependency-closure.ts | 490 | [mcp-4] install __proto__@<mp> is refused by the closure root-key token rule as (failed) {invalid manifest} with the cause 'declares an unusable dependency (root: ...)', not the resolver's (unavailable) {unsupported source}; the same cause text reaches any root name outside the dependency token alphabet (e.g. _x@mp) | waived | [mcp-4] Carried by BACKLOG.md ROOTKEY-01 (f47a2c9e): the refusal is correct and no record or file changes; only the cause text misleads, and choosing the right verdict for an invalid root name needs an upstream check first. Not fixed in the debt phase. | 2026-10-10T06:58:57.793Z | 2026-10-10T07:14:44.742Z |
| 91 | 04 | deviation | extensions/pi-claude-marketplace/shared/notification-dispatch.ts |  | [json-output] composeContextBlocks kept in dispatch: renderMpHeader and composePluginLines have no other production reader; ~110 test sites import them | waived | [json-output] Accepted design: composeContextBlocks stays in shared/notification-dispatch.ts as the one production reader of renderMpHeader and composePluginLines; removing it fails the fallow dead-code gate, 15 test files hold 138 references to the two exports, and the catalog gate pins the output bytes either way. Reversible: a later change can still move the composer. | 2026-10-03T15:02:22.034Z | 2026-10-10T20:21:09.615Z |
| 92 | 07 | skipped-test | tests/integration/skill-path-resolution.test.ts | 124 | [json-output] Existing optional pi-subagents resolver integration case skips because its module is unavailable; no new test skip was introduced. Evidence: TEST-07-06-01 in phase deferred-items.md. | fixed |  | 2026-10-10T04:04:37.773Z | 2026-10-10T20:21:09.962Z |
| 93 | 2 | deviation | README.es.md |  | [marketplace-features] README.es.md drifted from README.md before this phase: it lacks the GitLab marketplace paragraph and its note under Mercado, and its --local paragraph says something different | fixed |  | 2026-10-16T01:44:57.366Z | 2026-12-22T13:37:34.055Z |
| 94 | 03.1 | deviation | tests/orchestrators/plugin/install-flow.test.ts |  | [marketplace-features] FIX-02 D-04 truth 'reload after a local plugin install writes a base file with the shared marketplace and no plugin key' is unreachable: install adopts the marketplace into claude-plugins.local.json (CR-02), so the reload writes no base file; the DFEN-06 case pins ENOENT and rule 2 is proven by unit and convergence cases instead | waived | The expected truth cannot occur: install puts the marketplace in claude-plugins.local.json, so the reload writes no base file. Other cases prove the rule. | 2026-10-16T16:20:58.926Z | 2026-12-22T13:37:38.582Z |
| 95 | 03.1 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts |  | [marketplace-features] notifyInvalidConfigWriteBack JSDoc says the S5 warning follows the success row; measured, the S5 row is emitted first (update-flow S5 local-file case) | fixed |  | 2026-10-16T17:04:18.661Z | 2026-10-16T17:48:34.896Z |
| 96 | 03.2 | todo | extensions/pi-claude-marketplace/shared/notification-json.ts | 410 | [marketplace-features] A cascade row for a cross-marketplace dependency renders id lib@tools@upstream on the JSON wire (wireRow appends the block name to a row name that already carries @marketplace); found by the cross-scope install scenario, which pins the current value | fixed |  | 2026-10-17T04:13:17.267Z | 2026-10-17T06:00:11.386Z |
| 97 | 03.2 | todo | README.md | 305 | [marketplace-features] The command reference line 'Remove a marketplace and all plugins installed from it.' (and its README.es.md twin) predates the layer partition: a remove from one config file uninstalls only that file's plugins, and a dependency another plugin needs stays | fixed |  | 2026-10-17T04:38:40.511Z | 2026-10-17T06:03:01.499Z |
| 98 | 03.2 | todo | extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts |  | [marketplace-features] A marketplace-level refusal row (marketplaceFailureRows: remove, autoupdate, add under the GitHub base override) carries a synthetic failed child named after the marketplace, so its JSON wire id reads <mp>@<mp> (tools@tools), as if a plugin named tools existed; the scenarios pin that value. Fixing it needs a wire decision (mark the child as a marketplace subject, or give it no plugin id), so the review fix left it open | waived | [marketplace-features] The failed git marketplace add child row now has the bare source as its JSON id (D-19). The other marketplace-level failure rows from marketplaceFailureRows (remove, update, autoupdate, info) keep <mp>@<mp> by the user's scope for D-19; BACKLOG ROWID-01 carries them. | 2026-10-17T06:00:17.471Z | 2026-10-21T04:17:09.380Z |
| 99 | 03.3 | deviation | extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts |  | [marketplace-features] LAYER-06: in the MIG-01 pre-migration window (no claude-plugins.json, a populated state.json, and a local layer), pending checks the layer files on disk while the load checks them after the first-run migration writes the shared layer from state, so a local plugin whose marketplace only the migrated shared layer would declare is an error on load but not in pending | fixed |  | 2026-10-17T19:17:47.670Z | 2026-10-17T20:49:33.381Z |
| 100 | 09 | deviation | docs/output-catalog.md | 2563 | [marketplace-features] The add-authentication-required catalog state (docs/output-catalog.md and tests/architecture/catalog-uat/fixtures/marketplace-add.ts:222) shows the 401 reason on a synthetic child row with a cause, but a real url marketplace add answered 401 renders a bare failed row with reasons [authentication required] and no cause; features/marketplace/url-source.feature pins the measured shape. The catalog is unchanged. | fixed |  | 2026-10-21T03:59:49.683Z | 2026-12-22T13:37:34.298Z |
| 101 | 10 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts | 184 | [marketplace-features] The github marketplace sync of plugin update (orchestrators/plugin/update-flow.ts) under PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL still fails a 401 without the git credential approve line, while its url arm has it (UPD-12 fixed this only in marketplace update). | fixed |  | 2026-10-21T14:53:20.602Z | 2026-12-22T13:37:34.527Z |
| 102 | 10 | lint-warning | features/marketplace/add.feature | 208 | [marketplace-features] cucumber review: features/marketplace/add.feature:208 the duplicate-name Outline, a behavior the git kinds share, has no @github Examples block, so the github kind's duplicate-name refusal is never run | fixed |  | 2026-10-21T15:20:46.310Z | 2026-12-22T13:37:34.745Z |
| 103 | 10 | lint-warning | features/marketplace/add.feature | 287 | [marketplace-features] cucumber review: features/marketplace/add.feature:287 the invalid-manifest Outline has no @github Examples block, so a github marketplace whose manifest is malformed or schema-invalid is never added in a scenario | fixed |  | 2026-10-21T15:20:46.677Z | 2026-12-22T13:37:34.947Z |
| 104 | 10 | lint-warning | features/marketplace/autoupdate.feature | 556 | [marketplace-features] cucumber review: features/marketplace/autoupdate.feature:556 the already-autoupdate skip states the local config but not the base config, unlike its siblings, so a skip that rewrote the base autoupdate value is not compared | fixed |  | 2026-10-21T15:20:46.996Z | 2026-12-22T13:37:35.195Z |
| 105 | 10 | lint-warning | features/marketplace/list.feature | 3 | [marketplace-features] cucumber review: features/marketplace/list.feature:3 the feature description does not say that the scenarios use local marketplaces in place of published ones (features.md: the description names what the scenarios stand in for) | fixed |  | 2026-10-21T15:20:47.362Z | 2026-12-22T13:37:35.424Z |
| 106 | 10 | lint-warning | features/marketplace/url-source-update.feature | 7 | [marketplace-features] cucumber review: features/marketplace/url-source-update.feature:7 the failed url update Outline does not state that the config still declares the marketplace, as update.feature states for the local kinds | fixed |  | 2026-10-21T15:20:47.728Z | 2026-12-22T13:37:35.665Z |
| 107 | 10 | lint-warning | features/marketplace/url-source-update.feature | 31 | [marketplace-features] cucumber review: features/marketplace/url-source-update.feature:31 the bare update past a dropped connection does not state that the config still declares both marketplaces | fixed |  | 2026-10-21T15:20:48.101Z | 2026-12-22T13:37:35.943Z |
| 108 | 10 | lint-warning | features/plugin/disable.feature | 3 | [marketplace-features] cucumber review: features/plugin/disable.feature:3 the description says disabling keeps the plugin installed, but both scenarios are refusals; no scenario of the file disables a plugin and shows what it keeps | fixed |  | 2026-10-21T15:24:37.024Z | 2026-12-22T13:37:36.151Z |
| 109 | 10 | lint-warning | features/plugin/enable.feature | 3 | [marketplace-features] cucumber review: features/plugin/enable.feature:3 the description says enabling materializes the plugin again, but both scenarios are refusals; no scenario of the file enables a plugin and shows it materialized | fixed |  | 2026-10-21T15:24:37.353Z | 2026-12-22T13:37:36.412Z |
| 110 | 1 | deviation | features/step_definitions/config.steps.ts |  | [lifecycle-coverage] No committed seed fails when the marketplaces config writer leaves a run token in a source: pending never reads the source of a marketplace it would add (DIFF-01, NFR-5). Close it in Phase 11 with a reconcile seed whose new session adds a marketplace declared only by this writer. | fixed |  | 2026-10-23T04:22:25.048Z | 2026-10-23T04:36:21.369Z |
| 111 | 07 | deviation | test/edge/register.test.ts | 1851 | [plugin-lifecycle] registered prune cases pin one lockfile.lock call; the locked clone cleanup makes it two, so test:modules fails | fixed |  | 2026-10-27T05:29:00.773Z | 2026-12-22T13:37:36.663Z |
| 112 | 2 | unmet-truth | features/mcp-server/lifecycle.feature |  | [mcp-builtin] 'A new session offers the plugin's tool again (BLT-01)' runs @adapter-only, not @mcp: Pi 1.5.0 RPC new_session emits session_start twice and Pi's built-in MCP leaves the first connection's stub running past the profile Pi, so the HAR-05 stand-in check fails the builtin run; lift to @mcp once the harness tolerates it | fixed |  | 2026-11-04T15:04:12.808Z | 2026-11-05T02:11:02.263Z |
| 113 | 01 | deviation | features/plugin/config-migration.feature | 27 | [behavioral-gaps] CFGMIG-01 seed pins today's MIG-01 output for a deleted config: a disabled plugin is declared {} (enabled lost) and the load reports will enable; Phase 8 owns the fix in persistence/migrate-config.ts and the seed rewrite | fixed |  | 2026-11-08T03:04:18.774Z | 2026-12-22T13:37:36.931Z |
| 114 | 02 | deviation | features/hook/async.feature |  | [parity-gaps] Async lifecycle scenarios intermittently report the wrong exit code, miss rewake, or leave a hook running. Cleanup failure also reproduced on pre-wave commit 309a45559e9f086d76198acae906b038a4c9e1bc, so it predates atomic edit preflight. Preserve assertions and investigate under ASYNCLIFECYCLE-01; no gate waived. | waived | Two test-harness causes are fixed (a01d79d6, #323). The one unexplained symptom, exit code 0 instead of 1, is carried by BACKLOG ASYNCLIFECYCLE-01. | 2026-11-13T02:44:26.169Z | 2026-12-22T13:37:38.846Z |
| 115 | 03 | deviation | docs/hooks-compatibility.md | 27 | [parity-gaps] 03-08-02 verify 'npx --no prettier --check' on the two compatibility pages cannot pass: prettier and mdformat disagree on two pre-existing lines of hooks-compatibility.md (27, 144; also failing at 1a8aa893); mdformat/markdownlint pass and mcp-compatibility.md passes prettier | waived | mdformat owns Markdown in this repository, and no gate runs prettier on it. | 2026-11-13T23:19:58.582Z | 2026-12-22T13:37:39.123Z |
| 116 | 4 | deviation | .fallowrc.json |  | [parity-gaps] ignoreExports exempts isMarketplaceRootSource (domain/component-paths.ts) from unused-export until orchestrators/plugin/info.ts imports it; remove the entry then | fixed |  | 2026-11-14T03:05:14.930Z | 2026-11-14T04:26:15.162Z |
| 117 | 1 | unrun-verify | .github/workflows/ci.yml |  | [system-git] zizmor's online audits (ref-confusion) could not run on the new git version steps in the sandbox (401 from github.com, also on unchanged lint.yml); offline audits passed; the pull request's Lint workflow runs them | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-23T02:48:28.712Z | 2026-12-22T13:37:39.961Z |
| 118 | 02 | deviation | extensions/pi-claude-marketplace/platform/git-process.ts |  | [system-git] three unused-export markers on createGitProcess, NODE_GIT_HOST, NODE_GIT_SPAWN until a production module imports them | waived | Accepted: CONVENTIONS.md allows the unused-export marker on an export that only its own module and a test use, and names createGitProcess as the example. | 2026-11-23T15:38:44.200Z | 2026-12-22T13:37:39.402Z |
| 119 | 02 | deviation | .planning/codebase/CONVENTIONS.md |  | [system-git] fallow-ignore marker counts are now 54 total and 16 unused-export | fixed |  | 2026-11-23T15:38:44.330Z | 2026-12-22T13:37:37.212Z |
| 120 | 2 | unrun-verify | extensions/pi-claude-marketplace/platform/git-process.ts |  | [system-git] the manual macOS and Windows check of the git process module (02-08 steps 1-10: no-git message, shim and lookup rules, no credential window, no console window, no process left after a hanging helper) is deferred to the pull request | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-23T18:29:44.674Z | 2026-12-22T13:37:40.229Z |
| 121 | 2 | unrun-verify | extensions/pi-claude-marketplace/platform/git-neutral-directory.ts |  | [system-git] the Windows branches added by the code-review fixes (neutral directory without owner/mode checks, GIT_ALLOW_PROTOCOL spelling intersection, lookup with unreadable real paths) have fake-host unit cases only; the manual Windows check covers them | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-23T20:17:06.190Z | 2026-12-22T13:37:40.554Z |
| 122 | 3 | unrun-verify | extensions/pi-claude-marketplace/platform/git.ts |  | [system-git] a copy of an old clone checks out with core.symlinks unset, so Git for Windows' system config decides symlinks; the manual Windows check covers it (A9) | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-24T03:43:08.597Z | 2026-12-22T13:37:40.818Z |
| 123 | 3 | unrun-verify | extensions/pi-claude-marketplace/platform/git-one-shot-credential.ts |  | [system-git] the Device Flow retry's '!'-prefixed one-shot credential helper runs through Git for Windows' sh with a Windows path in single quotes; the manual Windows check covers it (A4) | waived | [system-git] the one-shot credential helper was removed with the Device Flow sign-in (D-SG-27); nothing remains to check | 2026-11-24T05:05:07.972Z | 2026-11-28T04:09:38.702Z |
| 124 | 3 | unrun-verify | extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts |  | [system-git] a marketplace checkout held open by another process (EBUSY/EPERM on rename) is kept and retried on the next update; only injected renames prove it, and the manual Windows check covers it | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-24T08:44:49.906Z | 2026-12-22T13:37:41.126Z |
| 125 | 3 | unrun-verify | extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts |  | [system-git] a plugin mirror held open by another process (EBUSY/EPERM on rename) fails the plugin's row as permission denied and is retried by the next command; only injected renames prove it, and the manual Windows check covers it | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-24T10:40:23.053Z | 2026-12-22T13:37:41.390Z |
| 126 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/github-transport.ts |  | [system-git] The 'SSH configured for GitHub, using SSH for <subject>' debug line keys on the via-ssh note, so it now prints for an scp GitHub url add that ran no probe; key it on the probe (04-04 note) | waived | Debug log wording only; carried by BACKLOG SSHDEBUGLINE-01. | 2026-11-25T20:05:15.462Z | 2026-12-22T13:37:39.680Z |
| 127 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/bootstrap.ts |  | [system-git] A bootstrap add that fails after its clone shows no clone note, because notifyAddFailure has no collector; marketplace add of the same source shows it (D-SG-22) | fixed |  | 2026-11-25T20:05:15.637Z | 2026-11-26T22:21:43.164Z |
| 128 | 4 | unrun-verify | extensions/pi-claude-marketplace/domain/github-plugin-transport.ts |  | [system-git] the Windows SSH-first github plugin install, the ssh -G check run through Git for Windows' sh (git ls-remote with Pi's wrapped GIT_SSH_COMMAND plus ' -G >&2'), and the HTTPS-then-SSH retry after a publickey or host-key failure are proven by fake-platform unit rows only; the manual Windows check at the pull request covers them (SG-SSH-05) | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-25T21:29:31.350Z | 2026-12-22T13:37:41.710Z |
| 129 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts |  | [system-git] a url record whose URL now parses as a hosted catalog (pre-D-PL5-04 .json record) still refreshes from its checkout's recorded origin; OQ-5 parity holds for every other source | fixed |  | 2026-11-25T21:29:31.467Z | 2026-12-22T13:37:37.482Z |
| 130 | 4 | deviation | extensions/pi-claude-marketplace/shared/notification-types.ts |  | [system-git] An install that lands disabled (DFEN-04) shows no clone note: PluginDisabledMessage has no clone field (D-SG-22) | fixed |  | 2026-11-26T00:08:31.423Z | 2026-11-26T22:21:49.653Z |
| 131 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts |  | [system-git] A failure while an install plans its dependency moves shows no clone note: projectCaughtFailure is called without the install's notes (D-SG-22) | fixed |  | 2026-11-26T00:08:31.525Z | 2026-11-26T22:21:49.779Z |
| 132 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts |  | [system-git] A D-MF-04 add of a dependency's other marketplace shows no clone note: the install notification has no block for that marketplace (D-SG-22) | fixed |  | 2026-11-26T00:08:31.629Z | 2026-11-26T22:21:49.898Z |
| 133 | 4 | deviation | extensions/pi-claude-marketplace/shared/notification-types.ts |  | [system-git] A skipped, partially-upgradable, or manual-recovery update or reinstall row that cloned shows no clone note: the row types have no clone field (D-SG-22) | fixed |  | 2026-11-26T01:23:48.974Z | 2026-11-26T22:21:50.016Z |
| 134 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts |  | [system-git] The autoupdate cascade's plugin rows show no clone note for the plugin clones the cascade runs (D-SG-22) | fixed |  | 2026-11-26T01:23:49.108Z | 2026-11-26T22:21:50.132Z |
| 135 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts |  | [system-git] A bulk update where every plugin stayed up to date drops its blocks, so a PUP-2 marketplace sync re-clone there shows no clone note (D-SG-22) | fixed |  | 2026-11-26T01:23:49.245Z | 2026-11-26T22:21:50.247Z |
| 136 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts |  | [system-git] A failing enable cascade member's re-clone shows no clone note: the enable reports only the root's failed row (D-SG-22) | fixed |  | 2026-11-26T02:56:01.708Z | 2026-11-26T22:21:50.365Z |
| 137 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts |  | [system-git] An enable that fails after its ledger (a transaction-level throw) shows no clone note on its failed row (D-SG-22) | fixed |  | 2026-11-26T02:56:01.845Z | 2026-11-26T22:21:50.481Z |
| 138 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts |  | [system-git] An apply or import install whose dependency's rollback failed shows the dependency's row with no clone note (D-SG-22) | fixed |  | 2026-11-26T04:22:27.255Z | 2026-11-26T22:21:50.606Z |
| 139 | 4 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts |  | [system-git] An enable that re-clones a github plugin whose repository is not owner/repo shows no unsupported source: narrowEnableFailure classifies no clone failure (IN-A-01, D-SG-18) | fixed |  | 2026-11-26T19:09:36.657Z | 2026-12-22T13:37:37.764Z |
| 140 | 5 | unrun-verify | extensions/pi-claude-marketplace/orchestrators/auth-host.ts |  | [system-git] a real gh or Git Credential Manager credential helper answering a private GitHub clone, with no prompt and no device code, is a manual check on the pull request (05-VALIDATION manual item) | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-28T04:09:38.872Z | 2026-12-22T13:37:41.987Z |
| 141 | 6 | unrun-verify | features/marketplace/failure-messages.feature |  | [system-git] Deferred to the PR: SG-ERR-01 real gh or GCM helper on a GitHub HTTPS auth failure: gh auth login remedy shows, retry succeeds | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-29T02:06:23.450Z | 2026-12-22T13:37:42.310Z |
| 142 | 6 | unrun-verify | features/marketplace/failure-messages.feature |  | [system-git] Deferred to the PR: SG-ERR-01 real OpenSSH changed-key and unknown-key messages match the remedies | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-29T02:06:23.547Z | 2026-12-22T13:37:42.578Z |
| 143 | 6 | unrun-verify | features/marketplace/failure-messages.feature |  | [system-git] Deferred to the PR: SG-ERR-01 a non-GnuTLS git (macOS, Windows) on an unreachable HTTPS host fills the dropped connection error token | fixed |  | 2026-11-29T02:06:23.647Z | 2026-12-22T13:37:38.024Z |
| 144 | 7 | unrun-verify | README.md |  | [system-git] Verify the November 2026 git submodule advisory batch (github.blog, openwall, NVD unreachable from the sandbox) and add its fix versions to the README note | waived | [system-git] Maintainer waived: the README submodule note was removed at the PR review, so there is no fix-version list to update | 2026-11-29T18:10:00.305Z | 2026-12-01T20:18:59.798Z |
| 145 | 7 | unrun-verify | .planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md |  | [system-git] Deferred to the PR: SG-PIN-01 real github.com SHA-pinned marketplace: add, update, and apply with a changed id through GitHub's partial-clone server and lazy fetch | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-30T09:04:40.955Z | 2026-12-22T13:37:42.862Z |
| 146 | 7 | unrun-verify | .planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md |  | [system-git] Deferred to the PR: SG-SUB-01 real GitHub plugin with submodules on the same and another host, over SSH and HTTPS: an auth failure names the submodule's host | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-30T09:04:41.106Z | 2026-12-22T13:37:43.159Z |
| 147 | 7 | unrun-verify | .planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md |  | [system-git] Deferred to the PR: SG-SUB-01/SG-SUB-02 Windows (Git for Windows): a submodule plugin install and a submodule marketplace add | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-30T09:04:41.271Z | 2026-12-22T13:37:43.425Z |
| 148 | 7 | unrun-verify | .planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md |  | [system-git] Deferred to the PR: SG-SUB-01 a non-GnuTLS or other-distribution git on the refused submodule URL cases (cells pin Ubuntu git 2.43 wording) | fixed |  | 2026-11-30T09:04:41.412Z | 2026-12-22T13:37:38.290Z |
| 149 | 8 | unrun-verify | README.es.md |  | [system-git] Deferred to the PR: SG-CLS-03 a human read of the Spanish README text the milestone added (git prerequisite, GitHub transport paragraph, Variables de entorno) | waived | Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01. | 2026-11-30T11:55:57.336Z | 2026-12-22T13:37:43.715Z |
| 150 | 261120-i6p | unrun-verify | test/bridges/hooks/dispatch-exec.test.ts |  | [quick] the env -i runs of the portable dispatch case and of the integration hook and fork tests were not run: the session's permission classifier denied env -i | waived | [quick] Maintainer waived: the classifier blocked the env -i cross-check, and the full-environment gate plus a case with an extra 20,000-character variable cover what it was meant to show | 2026-12-01T19:28:13.846Z | 2026-12-01T20:13:51.367Z |
| 151 | 02 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts |  | [scope-isolation] The enable refusal reason is in narrowEnableFailure, not in classifyTransactionThrow as 02-06-PLAN.md and 02-09-PLAN.md line 84 say | waived | The reason is computed in narrowEnableFailure, one module away from where the plans placed it. The behavior is the planned one, with scenarios; verified in 02-VERIFICATION.md. | 2026-12-19T06:03:19.794Z | 2026-12-19T20:15:04.960Z |
| 152 | 02 | deviation | extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts |  | [scope-isolation] An update whose workflow name is occupied reads {rollback partial}, not {workflow name taken} as 02-10-PLAN.md requires, because its workflows commit fails in the third phase | fixed |  | 2026-12-19T06:48:43.784Z | 2026-12-19T09:28:57.704Z |
| 153 | 02 | deviation | extensions/pi-claude-marketplace/bridges/workflows/stage.ts |  | [scope-isolation] A workflow target that another file took during a commit is named in the error text only, not in onPlaced as 02-08-PLAN.md truth 4 reads, because the install undo removes by name what onPlaced reports | waived | Naming the target in onPlaced would let the install undo delete another owner's file. The error text names it instead; verified in 02-VERIFICATION.md. | 2026-12-19T08:02:09.026Z | 2026-12-19T20:15:05.261Z |
| 154 | 02 | deviation | features/step_definitions/workflow/storage.steps.ts |  | [scope-isolation] 02-09 added a step outside the plan's file list that compares a saved workflow file's whole text, because no Given may follow a When | waived | One extra test step in the suite's own step module. No product code is affected. | 2026-12-19T08:40:53.025Z | 2026-12-19T20:15:05.557Z |
| 155 | 06 | deviation | extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts |  | [runtime-gaps] A background fork child that does not load this extension (loaded only by --extension, or under denyExtensions) never reads its binding and runs the skill body with no tool limits | waived | The --extension case is fixed by d0043ed5: fork-child.ts refuses every tool call of a limited background fork that the extension does not judge. The denyExtensions case stays open. Only a program that uses the pi-subagents API can set that ceiling. The maintainer accepted this risk on 2026-12-24 (AR-06-08). It is documented in docs/skills-commands-compatibility.md and deferred to FORKPLACEHOLDER-01. | 2026-12-18T15:35:45.945Z | 2026-12-25T04:16:39.900Z |
| 156 | 7 | unrun-verify | features/hook/shells.feature |  | [parity-ledger] Run the Windows shell scenarios with Git Bash present and absent. Confirm PowerShell fallback and the failed PreToolUse guard on a native Windows host. | open |  | 2026-12-30T19:14:47.561Z |  |

````json
[
  {
    "id": 1,
    "kind": "unrun-verify",
    "phase": "86",
    "file": "extensions/pi-claude-marketplace/bridges/skills/stage.ts",
    "line": null,
    "description": "SKILL-01 backstop: after /reload a degraded skill's /skill:<name> resolves and the model never auto-invokes it (disable-model-invocation) — needs a live Pi session, not exercised in unit tests",
    "status": "waived",
    "reason": "SKILL-01 backstop needs a live Pi session — after `/reload`, a degraded skill's `/skill:<name>` resolves and the model never auto-invokes it. Not exercisable in unit tests, so it is outside this milestone's boundary.",
    "recorded_at": "2026-07-26T13:18:03.001Z",
    "resolved_at": "2026-09-12T16:13:08.655Z"
  },
  {
    "id": 2,
    "kind": "stub",
    "phase": "88",
    "file": "extensions/pi-claude-marketplace/bridges/hooks/settle.ts",
    "line": null,
    "description": "stop_hook_active hardcoded false in synthetic Stop event; loop-protection flag + 8-block cap land in plan 03 (STOP-07)",
    "status": "waived",
    "reason": "Stub retained deliberately: `stop_hook_active` is hardcoded `false` in the synthetic Stop event. The loop-protection flag and 8-block cap are scoped to STOP-07, which is unshipped feature work, not a defect here.",
    "recorded_at": "2026-07-30T12:26:37.974Z",
    "resolved_at": "2026-09-12T16:13:09.102Z"
  },
  {
    "id": 3,
    "kind": "stub",
    "phase": "88",
    "file": "extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts",
    "line": null,
    "description": "thin StopFailure translator; errorMessage classifier lands in plan 04 (SFAIL-03)",
    "status": "waived",
    "reason": "Stub retained deliberately: the StopFailure translator is thin because the `errorMessage` classifier is scoped to SFAIL-03, which is unshipped feature work, not a defect here.",
    "recorded_at": "2026-07-30T12:26:38.396Z",
    "resolved_at": "2026-09-12T16:13:09.487Z"
  },
  {
    "id": 4,
    "kind": "deviation",
    "phase": "109",
    "file": "tests/shared/atomic-json.test.ts",
    "line": 55,
    "description": "TypeScript inferred a literal-only expected-document set before the Task 2 type check widened it to Set<string>.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-29T18:04:33.606Z",
    "resolved_at": "2026-08-29T18:04:45.703Z"
  },
  {
    "id": 5,
    "kind": "deviation",
    "phase": "112",
    "file": ".planning/ROADMAP.md",
    "line": null,
    "description": "Closed the canonical P112-15 row and current activity after the generic progress update left them stale.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-31T04:43:18.412Z",
    "resolved_at": "2026-08-31T04:43:40.050Z"
  },
  {
    "id": 6,
    "kind": "unmet-truth",
    "phase": "115",
    "file": "tests/orchestrators/reconcile/apply.test.ts",
    "line": null,
    "description": "Backfill's owner stopped driving applyReconcile, so the apply-tier facts it used to carry (one cascade with a promotion row plus an install row, the rendered (installed)/(failed) row bytes, no reload-hint trailer) now need an owner in reconcile/apply.test.ts (P115-05).",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T01:30:10.208Z",
    "resolved_at": "2026-09-02T04:33:38.886Z"
  },
  {
    "id": 7,
    "kind": "deviation",
    "phase": "115",
    "file": "tests/orchestrators/reconcile/backfill.test.ts",
    "line": null,
    "description": "The two runScopeIsolated cases own no temporary tree; that entrypoint touches no filesystem, HOME or agent directory, so the plan's per-case tree requirement is satisfied vacuously.",
    "status": "waived",
    "reason": "Vacuous, not unmet: `runScopeIsolated` touches no filesystem, HOME or agent dir, so the per-case temporary-tree requirement is satisfied with nothing to own.",
    "recorded_at": "2026-09-02T01:30:10.510Z",
    "resolved_at": "2026-09-12T16:13:09.898Z"
  },
  {
    "id": 8,
    "kind": "deviation",
    "phase": "115",
    "file": "tests/orchestrators/reconcile/pending.test.ts",
    "line": null,
    "description": "Two force-preview guards in pending.ts (record === undefined, manifestEntry === undefined) are behaviorally redundant with the per-install catch in resolvePendingForceInstalls: removing either leaves the owner suite green because the resulting throw is caught per install and degrades the row to the same plain (will install). The two cases still make the guards reachable, so they are not dead code, but no public behavior discriminates them.",
    "status": "waived",
    "reason": "Two force-preview guards in `pending.ts` are behaviorally redundant with the per-install catch in `resolvePendingForceInstalls`. Reachable, so not dead code, but no public behavior discriminates them.",
    "recorded_at": "2026-09-02T01:56:56.047Z",
    "resolved_at": "2026-09-12T16:13:10.378Z"
  },
  {
    "id": 9,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts",
    "line": null,
    "description": "Three per-entry catch clauses (marketplace add, plugin install, plugin toggle) were removed under the unreachable-code rule because addMarketplace, installPlugin and setPluginEnabled each answer with a typed outcome for every throw they can meet. RECON-03 per-entry isolation for those three now rests on an internal contract with no compile-time enforcement. WR-02 corrects the blast radius recorded here: an escape is NOT confined to one entry losing its failed row. applyPlan is called bare inside applyReconcile's per-scope loop, unlike its neighbours applyBackfillForScopeIsolated and rebuildScopeRoutingTableIsolated (both wrapped in runScopeIsolated) and unlike the read pass (its own try). An escape from any of the three uncaught loops therefore aborts the remaining entries in that bucket, skips backfill and the routing-table rebuild for that scope, skips the sibling scope entirely (project runs first, so a project-scope throw means user scope never reconciles), and DISCARDS EVERY OUTCOME ACCUMULATED SO FAR because notifyReconcileAppliedWithContext is never reached. The user gets a raw error out of resources_discover instead of a cascade. WR-02 also records that no test can ever prove the loops safe: installPlugin, addMarketplace and setPluginEnabled are static imports and ApplyReconcileOptions exposes no injection seam, so apply.test.ts physically cannot plant a throwing collaborator (contrast the two loops that kept their catch, which ARE covered through raceStateFromRead). Two margins the header comment does not mention: installPlugin has one awaited statement outside its try (collectPostCommitWarnings) plus buildInstalledOutcome, both dereferencing a definitely-assigned installCtx and safe only because runInstallLedgerBody returns a two-armed union 500 lines away; and handleInstallThrow composes a full failure message BEFORE its orchestrated branch, so a future throw inside composeInstallFailureMessage would escape from inside the entrypoint's own catch handler. Neither remedy is in bounds for the fix pass: restoring the catches creates arms no input can reach, which breaks the 100 percent direct-branch-coverage requirement for this pair, and adding the three orchestrators as injected collaborators is the test seam D-115-03 and CONVENTIONS.md forbid. DECIDED 2026-09-02: the operator accepted the recorded exposure. No code change - both structural remedies collide with phase 115's own bounds (100% branch coverage; no test-only DI seam on apply.ts), and the removed arms are unreachable today, so there is no live defect. This entry stays `open` deliberately, as the durable record of the residual risk rather than as a pending action. Resolution recorded in 115-VERIFICATION.md human_verification item 2.",
    "status": "waived",
    "reason": "Operator accepted the exposure 2026-09-02; recorded in `115-VERIFICATION.md` human_verification item 2. RECON-03 per-entry isolation rests on an internal contract with no compile-time enforcement; the three orchestrators are static imports with no injection seam, so no test can prove the loops safe. Retained as the durable record of residual risk.",
    "recorded_at": "2026-09-02T04:33:39.238Z",
    "resolved_at": "2026-09-12T16:13:10.798Z"
  },
  {
    "id": 10,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts",
    "line": null,
    "description": "applyPlan's documented remove-before-add ordering is not discriminated by any input: swapping the two leaves the owner suite green, because the planner makes the removal and add buckets disjoint by name. The add-before-install and project-before-user orderings ARE discriminated and are pinned.",
    "status": "waived",
    "reason": "`applyPlan`'s documented remove-before-add ordering is not discriminated by any input — the planner makes the buckets disjoint by name. The add-before-install and project-before-user orderings ARE discriminated and pinned.",
    "recorded_at": "2026-09-02T04:33:39.577Z",
    "resolved_at": "2026-09-12T16:13:11.296Z"
  },
  {
    "id": 11,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/import/execute.ts",
    "line": null,
    "description": "CR-01: installOnePlannedPlugin's default assertNever arm was removed on the stated ground that TypeScript proves the InstallPluginOutcome switch exhaustive. It does not: a switch in a void-returning function with a missing arm compiles clean, so a third outcome arm would have fallen through, recorded the plugin in no result bucket, rendered no cascade row and under-counted the Import tally with typecheck, lint, fallow and the owner suite green. FIXED: the function now declares a PlannedPluginBucket return, restoring the TS2366 check at the switch. Verified by planting a third arm on InstallPluginOutcome (no diagnostic before, TS2366 after).",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T06:22:19.083Z",
    "resolved_at": "2026-09-02T06:22:29.213Z"
  },
  {
    "id": 12,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts",
    "line": null,
    "description": "WR-03: three default assertNever arms were removed from applyMarketplaceOutcomeToBlock, applyPluginOutcomeToBlock and applyOutcomeToBlock on the ground that the narrowed Extract parameter makes each switch exhaustive. The union was narrow but the CHECK was absent: all three returned void, so a newly-added PerEntryOutcome kind compiled clean at all three sites and silently produced no row. FIXED: each applier now answers with the block it mutated, restoring TS2366 at the edit site. Verified by planting a PerEntryOutcome kind (no diagnostic before; after, TS2366 at the dispatcher and at each inner applier once the planted kind is routed into its narrowed parameter).",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T06:22:29.544Z",
    "resolved_at": "2026-09-02T06:22:29.869Z"
  },
  {
    "id": 13,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts",
    "line": null,
    "description": "WR-01: the D-115-10 mode-discriminated overloads on addMarketplace, removeMarketplace, uninstallPlugin and setPluginEnabled are unchecked assertions, not compile-time proofs. TypeScript accepts a narrower overload return against a wider implementation with no diagnostic, and never verifies the body honours it; confirmed against this repository's compiler by making addMarketplace's orchestrated success arm return undefined, which typechecks clean at exit 0. Three runtime guards in reconcile/apply.ts were deleted on the strength of that narrowing, so the assertion was relocated from the consumer to the producer's signature rather than removed. Every orchestrated arm of all four producers returns a defined outcome today and the reconcile owner suite pins the exercised paths behaviourally; an arm that suite does not reach is covered by neither. The reviewer's structural fix (split each entrypoint so the narrow overload delegates to a helper whose DECLARED return type is Promise<TOutcome>) was not applied: it restructures three production modules whose Phase 114 owner suites are complete and closed to edits. Doc comments at all four sites now state that the narrowing is asserted, not proved.",
    "status": "waived",
    "reason": "WR-01: the `D-115-10` mode-discriminated overloads are unchecked assertions, not compile-time proofs. TypeScript accepts a narrower overload return against a wider implementation with no diagnostic; confirmed by planting (`addMarketplace`'s orchestrated success arm returning `undefined` typechecks clean at exit 0). Recorded risk.",
    "recorded_at": "2026-09-02T06:22:46.935Z",
    "resolved_at": "2026-09-12T16:13:11.739Z"
  },
  {
    "id": 14,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/import/execute.ts",
    "line": null,
    "description": "WR-04: buildImportNotificationMarketplaces iterates the header map byMp and looks plugin rows up in the sibling rowsByMp map, so any row whose (scope, marketplace) key carries no header is never visited and vanishes without trace behind the ?? [] fallback. Making MarketplaceBlock.status required prevents a STATUSLESS HEADER; it does not prevent a HEADERLESS ROW. What rules that out is an invariant spanning four functions: every pushMarketplaceRow site is reachable only for a plugin that passed the blockedMarketplaces gate, and scopedPlan derives pluginsToInstall and marketplacesToEnsure from the same refs set under one scope. No structural gate was added because the check would be an arm no input can reach, which breaks the 100 percent direct-branch-coverage requirement for this pair. The overstated doc comment was corrected to describe the invariant instead of implying the type enforces it. WR-06's fix removed the one concrete near-miss (the unknown-stored branch now assigns a status).",
    "status": "waived",
    "reason": "WR-04: `buildImportNotificationMarketplaces` iterates the header map and looks rows up in a sibling map, so a headerless row vanishes behind the `?? []` fallback. What rules it out is an invariant spanning four functions, not a type. Recorded risk.",
    "recorded_at": "2026-09-02T06:22:47.283Z",
    "resolved_at": "2026-09-12T16:13:12.137Z"
  },
  {
    "id": 15,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/handlers/marketplace/update.ts",
    "line": 41,
    "description": "Usage-string collapse arm is unreachable through the module exports, so the 116-13 pair falls one branch short of complete direct coverage. NOT compiler-forced: parseCommandArgs passes the usage string only for a required positional and this schema declares its sole positional optional, so the arm is dead here and stays live for sibling handlers that declare a required one. Pinned by identity under the amended D-116-01a (commit ed0e490f); closes only by a production rewrite",
    "status": "waived",
    "reason": "One branch short of complete direct coverage, pinned by identity under the amended `D-116-01a`. The usage-string collapse arm is dead here (this schema's sole positional is optional) and live for sibling handlers that declare a required one. Closes only by a production rewrite.",
    "recorded_at": "2026-09-02T22:03:02.310Z",
    "resolved_at": "2026-09-12T16:13:12.621Z"
  },
  {
    "id": 16,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/completions/data.ts",
    "line": 188,
    "description": "Right-hand side of the nullish fallback on the last-token read is unreachable through the module exports, so the 116-03 pair falls one branch short of complete direct coverage. Compiler-forced: Array.prototype.at() is typed T or undefined by the standard library, so the fallback must exist though the array is non-empty on every path reaching it. Proved by construction, by a brute force over all 65,536 BMP code points in five shapes, and by a plant that stayed green. Pinned by identity under the amended D-116-01a (commit ed0e490f); closes only by a production rewrite",
    "status": "waived",
    "reason": "Compiler-forced: `Array.prototype.at()` is typed `T | undefined`, so the nullish-fallback RHS cannot be reached. Proved by construction, by brute force over all 65,536 BMP code points in five shapes, and by a plant that stayed green. Closes only by a production rewrite.",
    "recorded_at": "2026-09-02T22:04:43.869Z",
    "resolved_at": "2026-09-12T16:12:26.465Z"
  },
  {
    "id": 17,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/completions/provider.ts",
    "line": 125,
    "description": "Empty-object arm of the optionalDescription conditional is unreachable through the module exports, so the 116-05 pair falls one branch short of complete direct coverage. NOT compiler-forced; structural: the only two producers of the flagCompletions entry list are a written-out literal that carries a description and completionFlagEntries, whose every element derives from a FlagEntry whose description field is required. The declared element type keeps the field optional, so the guard must exist and nothing reachable can supply an entry without one. Proved by a plant that replaced the arm with a distinguishable description and stayed green, and by an independent route over 406 long-flag cursor prefixes spanning every top-level head, every marketplace subcommand, unknown heads and scope-, partial- and reference-bearing prefixes, which emitted 169 items with zero missing a description and zero carrying the marker. Pinned by identity under the amended D-116-01a; closes only by a production rewrite",
    "status": "waived",
    "reason": "Structural, not compiler-forced: both producers of the entry list supply a description, but the declared element type keeps the field optional, so the empty-object arm of `optionalDescription` is unreachable. Closes only by a production rewrite.",
    "recorded_at": "2026-09-03T00:18:38.629Z",
    "resolved_at": "2026-09-12T16:13:13.053Z"
  },
  {
    "id": 18,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/handlers/plugin/import.ts",
    "line": 31,
    "description": "String-conversion arm of the catch-block error formatter is unreachable through the module exports, so the 116-17 pair falls one branch short of complete direct coverage. COMPILER-FORCED: the only throw reaching this catch comes from parseArgs, which constructs a new Error at both of its throw sites, but a catch binding is typed unknown under useUnknownInCatchVariables, so the residual arm must exist; narrowing it needs a type assertion, which is barred throughout extensions/. Proved by a plant that replaced the arm with a distinguishable literal and stayed green across all 8 cases, by a live-arm plant that turned the tokenizer case red, and by an independent brute force over 3615 argument strings that produced 521 throws and zero non-Error values. Pinned by identity under the amended D-116-01a; closes only by a production rewrite (routing the catch through shared/errors.ts errorMessage)",
    "status": "waived",
    "reason": "Compiler-forced: the only throw reaching the catch constructs an `Error`, but the binding is `unknown` under `useUnknownInCatchVariables` and narrowing needs a type assertion, which is barred throughout `extensions/`. Closes only by a production rewrite.",
    "recorded_at": "2026-09-03T00:44:13.846Z",
    "resolved_at": "2026-09-12T16:13:13.498Z"
  },
  {
    "id": 19,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts",
    "line": 39,
    "description": "Nullish-fallback arm on the first positional is unreachable through the module exports, so the 116-21 pair falls one branch short of complete direct coverage. COMPILER-FORCED: the guard on the line above has already proven the positional list non-empty and parseArgs pushes only non-undefined tokens onto it, but noUncheckedIndexedAccess (tsconfig.json:12) types the index read as possibly undefined, so the fallback must exist; removing it raises TS18048 at its consumption site and narrowing it needs a non-null or type assertion, both barred throughout extensions/. Proved by a plant that replaced the fallback with a distinguishable literal and stayed green across all 15 cases, by an OBSERVABLE plant that would have named a long-flag-shaped sentinel in the emission and also stayed green, and by an independent brute force over 19530 argument strings of up to six characters drawn from the tokenizer's significant alphabet that produced zero sentinel emissions while the same brute force with the index moved out of range reported it for 136 of 155. Pinned by identity under the amended D-116-01a; closes only by a production rewrite",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T04:09:41.716Z",
    "resolved_at": "2026-09-11T21:38:24.643Z"
  },
  {
    "id": 20,
    "kind": "deviation",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/register.ts",
    "line": 18,
    "description": "Two production comments assert a property the code does not have: register.ts:18-20 (\"The cwd captured here is per-command-registration\") and register.ts:104-106 (\"Captured at registration time; threads through every keystroke's completion lookup via the closed-over resolver\") both claim the working directory is read ONCE when the command is registered. It is not. process.cwd() is evaluated INSIDE the getArgumentCompletions arrow (register.ts:107-108), so it is read on every completion invocation and nothing is closed over. Measured by the 116-28 owner: registering under one hermetic root, moving the process into a second root, then driving the captured callback returns the SECOND root's marketplace names; Plant C, which hoists the read above pi.registerCommand into a registrationCwd binding, turns exactly that case RED. The plan's own must_haves inherited the comment's claim as a truth to prove, and its literal Plant 3 (\"move the working-directory read from registration time into the completion callback\") has NO TARGET because the read is already there. Behaviourally harmless today, because index.ts registers once per session and Pi does not chdir; it needs an operator decision on which of the two is authoritative. Not fixed: both production licences for this phase (116-06 flag-catalog.ts, 116-27 tools.ts) are spent and no remaining plan may edit a production file.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T06:11:16.092Z",
    "resolved_at": "2026-09-12T16:13:18.920Z"
  },
  {
    "id": 21,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/args.ts",
    "line": 34,
    "description": "Index-read guard at 34-37 is unreachable at runtime, so the 116-02 pair falls one branch short of complete direct coverage. COMPILER-FORCED: noUncheckedIndexedAccess (tsconfig.json:12) types every index read as T or undefined, so a loop whose bounds already guarantee the read must still carry a guard the loop can never enter. Removing it needs a non-null assertion, which is an error throughout extensions under strictTypeChecked. Pinned by identity in the 116-02 pair; original D-116-01a claimant",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T11:00:38.155Z",
    "resolved_at": "2026-09-11T21:38:24.999Z"
  },
  {
    "id": 22,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/edge/handlers/shared.ts",
    "line": 53,
    "description": "Cross-cutting flag scanner guard at 53-55 is unreachable at runtime, so the 116-26 pair falls one branch short of complete direct coverage. COMPILER-FORCED, same class as the args.ts claimant. Pinned by identity in the 116-26 pair; original D-116-01a claimant",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T11:00:38.508Z",
    "resolved_at": "2026-09-11T21:38:25.338Z"
  },
  {
    "id": 23,
    "kind": "deviation",
    "phase": "117",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts",
    "line": 476,
    "description": "Doc comment on isHooksResolverNote still cites tests/orchestrators/plugin/cross-surface-reason-parity.test.ts; 117-04 moved that suite to tests/architecture/ and may not edit production",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T18:15:25.451Z",
    "resolved_at": "2026-09-12T16:13:19.286Z"
  },
  {
    "id": 24,
    "kind": "stub",
    "phase": "117",
    "file": "docs/output-catalog.md",
    "line": 2729,
    "description": "Output catalog still names the deleted tests/shared/device-flow-prompt.test.ts as the AUTH-03 byte-form lock; the lock now lives in tests/domain/github-auth.test.ts",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T18:29:36.570Z",
    "resolved_at": "2026-09-12T16:13:19.637Z"
  },
  {
    "id": 25,
    "kind": "deviation",
    "phase": "117",
    "file": ".planning/codebase/TESTING.md",
    "line": 124,
    "description": "TESTING.md still describes tests/helpers/ as live and names four modules by their pre-move paths; the directory and both glob alternatives are gone as of 117-07",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T19:17:31.820Z",
    "resolved_at": "2026-09-12T16:13:19.987Z"
  },
  {
    "id": 26,
    "kind": "deviation",
    "phase": "117",
    "file": "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts",
    "line": 741,
    "description": "Comment justifying the SessionStart gate on ensureSharedDataDir names tests/edge/index-handler.test.ts as the pin for the WR-05 clean-reconcile invariant; 117-08 deleted that suite and may not edit production. The invariant itself survives: tests/index.test.ts asserts neither scope root is created by a clean reconcile.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T19:50:24.976Z",
    "resolved_at": "2026-09-12T16:13:20.331Z"
  },
  {
    "id": 27,
    "kind": "unrun-verify",
    "phase": "117",
    "file": "scripts/test-coverage-direct.mjs",
    "line": null,
    "description": "test:coverage:direct:all cannot complete on this tree: it throws on the first of the seven accepted D-116-01a single-branch shortfalls (ledger 15-19, 21, 22), so COV-05's 204-row result is 190 complete records + 7 accepted shortfalls + 7 type-only, not D-117-20's 197 + 7",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T21:13:03.167Z",
    "resolved_at": "2026-09-03T22:06:14.027Z"
  },
  {
    "id": 28,
    "kind": "deviation",
    "phase": "117",
    "file": "tests/bridges/agents/marker.test.ts",
    "line": 232,
    "description": "PATH node was upgraded v26.7.0 -> v26.8.1 mid-phase (26.7.0 no longer in the Cellar). On 26.8.1 readFile on a directory attaches path to the EISDIR error; eleven whole-value assertions across ten suites compare against path: undefined and now fail. Measured: npm test is 5131/11 on v26.8.1 and 5142/0 on /usr/bin/node v22.22.2. CI is unaffected (pins Node 24). Same class as D-117-18: a whole-value comparison capturing a runtime-owned value.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T21:13:11.747Z",
    "resolved_at": "2026-09-03T22:06:08.080Z"
  },
  {
    "id": 29,
    "kind": "deviation",
    "phase": "117",
    "file": ".planning/codebase/CONVENTIONS.md",
    "line": 151,
    "description": "CONVENTIONS.md:151 claims barrels exist per bridge kind 'plus the aggregate bridges/index.ts'. Measured in 117-12: extensions/pi-claude-marketplace/bridges/ holds agents/, commands/, hooks/, mcp/, skills/ and README.md — there is no bridges/index.ts. The five per-kind barrels do exist. Documentation drift in a planning document, outside the source tree and outside this phase's scope (D-117-13 opened no production licence and this plan edits no source); recorded, not fixed.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-03T22:29:00.933Z",
    "resolved_at": "2026-09-12T16:13:20.671Z"
  },
  {
    "id": 30,
    "kind": "unrun-verify",
    "phase": "117",
    "file": "scripts/test-coverage-direct.mjs",
    "line": null,
    "description": "WR-05 (review iteration 2): the two direct-coverage sweeps have no automated control. Both stop at the first accepted D-116-01a shortfall, so a red run does not distinguish a genuine new gap from a known one, and test:coverage:direct:negative runs in every CI job while the gate it controls runs nowhere. The reviewer's remedy (teach the script an accepted-shortfall list) is barred in terms by D-117-20: 'not by a ledger-keyed verdict (which would be D-116-01a's banned pragma wearing a different hat)'. Built and measured during the fix pass, then reverted unshipped: with the list the changed-pairs sweep runs 204 pairs at exit 0 (197 passed, 7 accepted shortfalls each named with its ledger entry), and both self-expiry refusals work (a listed module that becomes complete, and an entry naming a module no longer in the tree). All seven readings are identical on Node v22.22.2 and v26.8.1. Mitigated in documentation only: CONTRIBUTING.md now names the seven modules and their exact readings, so a contributor can tell an expected stop from a regression without opening a planning artifact. Needs an operator decision to close: either revisit D-117-20 or accept that the gate has no CI control. RESOLVED 2026-09-04 by operator decision: D-117-20 stands (no ledger-keyed gate verdict); SC-4's literal wording accepted as superseded via an overrides entry on 117-VERIFICATION.md. The reproducibility half was fixed outright by npm run test:coverage:direct:report (commit 1495488b), which regenerates all 204 rows from the gate's own enumeration and blocks nothing.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-04T01:03:42.619Z",
    "resolved_at": null
  },
  {
    "id": 31,
    "kind": "deviation",
    "phase": "106",
    "file": "tests/architecture/compat-01-no-expansion.test.ts",
    "line": null,
    "description": "The workflows reason required the inherited compatibility lock to append the new closed-set member.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-29T19:13:44.624Z",
    "resolved_at": "2026-08-29T19:13:48.337Z"
  },
  {
    "id": 32,
    "kind": "deviation",
    "phase": "06",
    "file": "scripts/check-unused-type-members.contracts.json",
    "line": null,
    "description": "Live gate closes with 138 unread members, each recorded in 06-LIVE-TRIAGE.md with evidence and one of six bounded owner repair plans (06-09..06-14); 06-08 activation is blocked on them",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the unused-type-member live gate (lint:type-members), which #236 (d7213bc2, 2026-10-05) deleted; nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-15T18:22:05.279Z",
    "resolved_at": "2026-10-10T20:21:01.363Z",
    "milestone": null
  },
  {
    "id": 33,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/bridges/hooks/stage.ts",
    "line": 227,
    "description": "WriteHookConfigResult.written left unread on purpose: nine deepStrictEqual sites read the whole result, so the row is an analyzer lineage under-credit through a factory-returned closure, not a dead member",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the unused-type-member live gate (lint:type-members), which #236 (d7213bc2, 2026-10-05) deleted; nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-15T22:02:05.511Z",
    "resolved_at": "2026-10-10T20:21:01.732Z",
    "milestone": null
  },
  {
    "id": 34,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/edge/handlers/tools.ts",
    "line": 140,
    "description": "PluginRow.marketplace and .scope stay unread: an external-output arrival chain breaks at a destructured binding, which the flow walk records no transfer into",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the unused-type-member live gate (lint:type-members), which #236 (d7213bc2, 2026-10-05) deleted; nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-16T22:12:40.622Z",
    "resolved_at": "2026-10-10T20:21:02.086Z",
    "milestone": null
  },
  {
    "id": 35,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts",
    "line": 92,
    "description": "LocationsResolverLike.loadStateForScope.marketplaces stays unread: aliasing edge/completions/data.ts::LocationsResolver onto it leaves MarketplaceStateRecord with no consumer inside the extension and fallow dead-code exits 1; the clean fix moves three test imports",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-17T04:14:48.891Z",
    "resolved_at": "2026-09-17T06:03:02.798Z",
    "milestone": null
  },
  {
    "id": 36,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/info.messaging.ts",
    "line": 68,
    "description": "PLUGIN_INFO_RENDER.status stays unread by a recorded decision the gate carries as a per-row exception: A type-selection contract was drafted for this filter, submitted to the real contract engine against this tree, and refused: \"filter ...:68:37 selects over a type that does not discriminate on status\". PluginInfoCascadeMsg is PluginSkippedMessage, a single variant, so the selected-over type is not a union and discriminates nothing. The draft was withdrawn rather than reshaped. The filter itself was NOT dropped: every sibling render map in the family carries the same Extract<Msg, { status: K }> shape with an accepted entry, and dropping it here hands each arm the whole union the moment info gains a second cascade status -- a widening the as const satisfies pin cannot catch.",
    "status": "waived",
    "reason": "Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one.",
    "recorded_at": "2026-09-17T06:03:12.118Z",
    "resolved_at": "2026-09-17T06:03:21.334Z",
    "milestone": null
  },
  {
    "id": 37,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts",
    "line": 129,
    "description": "enableRowDependencies.signals.partition stays unread by a recorded decision the gate carries as a per-row exception: A partition?: never refusal marker. LedgerDegradationSignals declares no partition and the Pick<...> left operand declares none either, so there is no slot to narrow and every restatement ADDS a key; the type-refinement prover refuses it by construction rather than by coordinate, so no contract entry can reach it. Its documented job (WR-01) is to refuse PluginUpdateUpdatedOutcome, which declares the same two optional facts and would otherwise match structurally and silently return an empty dependency list for every update. Weakening the refusal to clear this row reintroduces exactly that bug.",
    "status": "waived",
    "reason": "Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one.",
    "recorded_at": "2026-09-17T06:03:12.782Z",
    "resolved_at": "2026-09-17T06:03:21.649Z",
    "milestone": null
  },
  {
    "id": 38,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/orchestrators/types.ts",
    "line": 155,
    "description": "UpdatePhaseFailure.msg stays unread by a recorded decision the gate carries as a per-row exception: The reader survey agrees the slot has no reader today -- the only syntax naming this declaration is the write at update-swap.ts:929, and the f.msg reads at :921 and :929 land on Phase3Failure.msg through UpdatePhase3Failure, a different declaration. The removal is still refused: phaseFailures is populated by exactly one path, the phase-3 rollback aggregation, and its own header states the contract, to surface failures structurally so the cascade renderer can build the rollback-partial parent plus indented children. A slot a rollback path populates is behaviour even with no reader today, and deleting it forces a future consumer to re-parse the per-phase text back out of notes prose.",
    "status": "waived",
    "reason": "Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one.",
    "recorded_at": "2026-09-17T06:03:13.396Z",
    "resolved_at": "2026-09-17T06:03:21.958Z",
    "milestone": null
  },
  {
    "id": 39,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/platform/git-auth-callbacks.ts",
    "line": 41,
    "description": "AuthAttemptResult.authAttempted stays unread by a recorded decision the gate carries as a per-row exception: D-32-05 put authAttempted: true on BOTH arms deliberately, as a reference-only future-proofing marker, and the declaration own comment states the implementation never branches on it: onAuthFailure(url, cred) is called with only the credential and never receives this value. The analyzer is not involved -- there is no read to find. Its structural twin DeviceFlowResult.authAttempted in domain/github-auth.ts is test-only-observed with 36 witnesses; this platform copy exists only because platform/README.md forbids a platform to domain import, so it carries no witness of its own and the orchestrators rely on structural typing to pass initiateDeviceFlow across. Clearing this row means revisiting D-32-05, not repairing source.",
    "status": "waived",
    "reason": "Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one.",
    "recorded_at": "2026-09-17T06:03:14.040Z",
    "resolved_at": "2026-09-17T06:03:22.325Z",
    "milestone": null
  },
  {
    "id": 40,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/platform/git-auth-callbacks.ts",
    "line": 42,
    "description": "AuthAttemptResult.authAttempted stays unread by a recorded decision the gate carries as a per-row exception: D-32-05 put authAttempted: true on BOTH arms deliberately, as a reference-only future-proofing marker, and the declaration own comment states the implementation never branches on it: onAuthFailure(url, cred) is called with only the credential and never receives this value. The analyzer is not involved -- there is no read to find. Its structural twin DeviceFlowResult.authAttempted in domain/github-auth.ts is test-only-observed with 36 witnesses; this platform copy exists only because platform/README.md forbids a platform to domain import, so it carries no witness of its own and the orchestrators rely on structural typing to pass initiateDeviceFlow across. Clearing this row means revisiting D-32-05, not repairing source.",
    "status": "waived",
    "reason": "Accepted by a recorded decision and enforced as one: the gate carries this exact member coordinate in scripts/check-unused-type-members.exceptions.json with its measured mechanism, prints it on every run, and refuses the run outright if the entry ever stops matching a reported finding. It is not a silent allowance and it cannot be widened into one.",
    "recorded_at": "2026-09-17T06:03:14.703Z",
    "resolved_at": "2026-09-17T06:03:22.673Z",
    "milestone": null
  },
  {
    "id": 41,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-producer.convert.mjs",
    "line": null,
    "description": "Producer adapter split into coverage-producer.convert.mjs (library) and coverage-producer.mjs (CLI) so fallow's unused-export gate has a static consumer; plan named one file",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-17T19:10:51.585Z",
    "resolved_at": "2026-10-10T20:21:02.521Z",
    "milestone": null
  },
  {
    "id": 42,
    "kind": "deviation",
    "phase": "07",
    "file": ".gitignore",
    "line": null,
    "description": "Added !vendor/coverage/*.tgz so the delivered producer archive is tracked despite the repository-wide *.tgz ignore; .gitignore was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-17T19:10:59.969Z",
    "resolved_at": "2026-10-10T20:21:02.868Z",
    "milestone": null
  },
  {
    "id": 43,
    "kind": "deviation",
    "phase": "07",
    "file": "package.json",
    "line": null,
    "description": "coverage:producer:build script alias added with the delivery tool (Task 2) instead of Task 3 because fallow reports an unreferenced script as an unused file",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-17T19:11:00.326Z",
    "resolved_at": "2026-10-10T20:21:03.256Z",
    "milestone": null
  },
  {
    "id": 44,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-producer.convert.mjs",
    "line": null,
    "description": "convertScripts now unwraps the merger's FileCoverage instances into plain records (their maps sat under data, hidden by JSON.stringify); the file was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-17T20:09:28.277Z",
    "resolved_at": "2026-10-10T20:21:03.576Z",
    "milestone": null
  },
  {
    "id": 45,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/coverage-source-map-fixtures.ts",
    "line": null,
    "description": "Mapping fixtures (endpoints, declarations, crlf) live in a sibling support module mirroring coverage-producer-fixtures.ts instead of the test file; the module was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-17T20:09:28.640Z",
    "resolved_at": "2026-10-10T20:21:03.925Z",
    "milestone": null
  },
  {
    "id": 46,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-source-map.mjs",
    "line": null,
    "description": "The AST walker primitives (fresh parse, child-node walk, newline-only line model, declared-function spans) moved from coverage-source-map.mjs and coverage-correspondence.mjs into scripts/coverage-syntax.mjs so fallow's duplicate gate passes; neither coverage-source-map.mjs nor the new module was in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T13:01:14.775Z",
    "resolved_at": "2026-10-10T20:21:04.268Z",
    "milestone": null
  },
  {
    "id": 47,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/coverage-run-support.ts",
    "line": null,
    "description": "Capture-and-convert, map publishing and installed-Fallow helpers shared by the correspondence, schema and validation controls live in a support module that was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T13:01:15.144Z",
    "resolved_at": "2026-10-10T20:21:04.622Z",
    "milestone": null
  },
  {
    "id": 48,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/coverage-correspondence-fixtures.ts",
    "line": null,
    "description": "The twins fixture (two same-name callbacks with equal hits and statement ratio) lives in a sibling fixture module mirroring coverage-producer-fixtures.ts; the module was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T13:01:15.464Z",
    "resolved_at": "2026-10-10T20:21:04.970Z",
    "milestone": null
  },
  {
    "id": 49,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-capture.mjs",
    "line": null,
    "description": "The capture records an executed text for every production source no test loaded (inventory snapshot stripped under the same runtime) so consumers find every production source in the run; the file was not in the plan's list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T14:53:44.164Z",
    "resolved_at": "2026-10-10T20:21:05.345Z",
    "milestone": null
  },
  {
    "id": 50,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-source-map.mjs",
    "line": null,
    "description": "recordedModule serves unloaded production records from the inventory snapshot store and reports whether the run loaded the module; the file was not in the plan's list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T14:53:44.869Z",
    "resolved_at": "2026-10-10T20:21:05.675Z",
    "milestone": null
  },
  {
    "id": 51,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-validate.mjs",
    "line": null,
    "description": "coverage:validate verifies an accepted bundle (producer identity, full re-validation, receipt equality) and refuses execution counters on an unloaded source; the file postdates the plan and was not in its list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T14:53:45.504Z",
    "resolved_at": "2026-10-10T20:21:06.050Z",
    "milestone": null
  },
  {
    "id": 52,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-producer.convert.mjs",
    "line": null,
    "description": "The adapter exports createCoverageMerger and returns merged files in path order so snapshot order cannot change the map bytes; the file was not in the plan's list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T14:53:46.246Z",
    "resolved_at": "2026-10-10T20:21:06.403Z",
    "milestone": null
  },
  {
    "id": 53,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/coverage-projection.ts",
    "line": null,
    "description": "The projection helpers the producer corpus and the unit-bundle controls share live in a support module that was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T14:53:46.812Z",
    "resolved_at": "2026-10-10T20:21:06.756Z",
    "milestone": null
  },
  {
    "id": 54,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/coverage-unit-fixtures.ts",
    "line": null,
    "description": "The four-source production population fixture lives in a sibling fixture module mirroring coverage-producer-fixtures.ts; the module was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T14:53:47.434Z",
    "resolved_at": "2026-10-10T20:21:07.109Z",
    "milestone": null
  },
  {
    "id": 55,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/coverage-source-map.test.ts",
    "line": null,
    "description": "The strip proof admits the two- and three-byte blanks (U+00A0, U+2002) strip mode writes for removed characters, found by the full-population conversion; the control was added to a test file outside the plan's list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T15:10:44.507Z",
    "resolved_at": "2026-10-10T20:21:07.463Z",
    "milestone": null
  },
  {
    "id": 56,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/scripts/check-coverage-risk-fixtures.ts",
    "line": null,
    "description": "The production CRAP policy corpus (classify, grade, below, twins, unicode fixtures with anchors, complexities and statement counts written from the source text) lives in a sibling fixture module mirroring coverage-producer-fixtures.ts; the module was not in the plan's file list",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T16:56:44.890Z",
    "resolved_at": "2026-10-10T20:21:07.813Z",
    "milestone": null
  },
  {
    "id": 57,
    "kind": "deviation",
    "phase": "07",
    "file": "scripts/coverage-acceptance.mjs",
    "line": null,
    "description": "07-07 Task 1 touched five files outside the plan's list (Rule 2, T-07-07-01): scripts/coverage-acceptance.mjs (new), scripts/coverage-unit.mjs, scripts/coverage-validate.mjs, scripts/coverage-capture.manifest.mjs and tests/scripts/check-coverage-risk-fixtures.ts, so the accepted-bundle readback recomputes the recorded population and denominators and refuses copied counts (summary-mismatch)",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T18:18:32.642Z",
    "resolved_at": "2026-10-10T20:21:08.173Z",
    "milestone": null
  },
  {
    "id": 58,
    "kind": "deviation",
    "phase": "07",
    "file": "tests/architecture/pre-commit-hooks.ts",
    "line": null,
    "description": "07-08 Task 1 touched five files outside the plan's list: scripts/coverage-capture.mjs (--plain mode the plan names as its example), tests/architecture/pre-commit-hooks.ts (new; the hook reader moved out of unused-type-member-gate.test.ts so both gates share one parser), tests/architecture/unused-type-member-gate.test.ts, tests/architecture/unit-suite-glob-completeness.test.ts and tests/scripts/coverage-capture.test.ts (both scraped the unit glob out of package.json and now read the one authoritative selection); no production source changed",
    "status": "waived",
    "reason": "[json-output] Moot: records a scope deviation against the coverage-producer pipeline, which test-backlog removed in 0affe79e (2026-09-20) before it merged as #202 (feb04658); none of its files reached main, so nothing remains to fix. The shipped work was audited at the test-backlog close.",
    "recorded_at": "2026-09-18T20:55:54.554Z",
    "resolved_at": "2026-10-10T20:21:08.517Z",
    "milestone": null
  },
  {
    "id": 59,
    "kind": "deviation",
    "phase": "114",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts",
    "line": 125,
    "description": "[workflows-replay] enable and update rows raise severity to warning for an absent host workflow engine but render no {requires pi-dynamic-workflows} marker: enableRowDependencies and update-row.ts::outcomeDependencies do not yet push \"workflows\"",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-08T05:17:30.752Z",
    "resolved_at": "2026-09-08T06:07:43.302Z"
  },
  {
    "id": 60,
    "kind": "deviation",
    "phase": "114",
    "file": "README.md",
    "line": null,
    "description": "[workflows-replay] both README taglines still list five component kinds and omit workflows; the Features and Prerequisites lists were updated but the tagline was out of the plan's scope",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-08T07:41:37.490Z",
    "resolved_at": "2026-09-08T08:05:26.612Z"
  },
  {
    "id": 61,
    "kind": "unmet-truth",
    "phase": "114",
    "file": "docs/workflows-compatibility.md",
    "line": 23,
    "description": "[workflows-replay] the compatibility doc cites 15 exact line ranges inside @quintinshaw/pi-dynamic-workflows 3.10.1, a package this repo does not vendor, so no gate can detect that an engine upgrade has moved them; the doc now states the pin explicitly and this entry names it as the subject WPIN-01's machine-checkable re-read has to cover",
    "status": "waived",
    "reason": "Carried by BACKLOG.md WPIN-01 (the deferred requirement, moved there at archive): nothing cheaper than vendoring can detect a moved line range, and vendoring is out of scope.",
    "recorded_at": "2026-09-08T08:05:03.125Z",
    "resolved_at": "2026-09-21T15:05:10.463Z"
  },
  {
    "id": 62,
    "kind": "lint-warning",
    "phase": "115",
    "file": ".planning/HANDOFF.json",
    "line": null,
    "description": "[workflows-replay] .planning/HANDOFF.json fails prettier, so npm run check stops at format:check before its test steps (pre-existing at 9a1c0180)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T04:15:17.661Z",
    "resolved_at": "2026-09-09T04:22:45.271Z"
  },
  {
    "id": 63,
    "kind": "deviation",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts",
    "line": 1453,
    "description": "[workflows-replay] surfaceDiscoveryWarnings heads a gate warning with '1 declared component was skipped', contradicting the gate line's 'was installed'; newly reachable via D-115-05",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T04:15:18.020Z",
    "resolved_at": "2026-09-09T07:58:46.692Z"
  },
  {
    "id": 64,
    "kind": "unmet-truth",
    "phase": "115",
    "file": "extensions/pi-claude-marketplace/shared/path-safety.ts",
    "line": 13,
    "description": "[workflows-replay] PathContainmentError interpolates the untrusted resolved child path raw into its message, so escaping a caller's label cannot close the forgery; five bridges share the class and measured 58 assertPathInside call sites of which 15 pass a non-constant label, several manifest-derived (plugin source path, git-subdir path) -- the fix is one line in the shared class, the follow-up audit covers 15 labels",
    "status": "waived",
    "reason": "Carried to BACKLOG.md PCERR-01: five bridges and 58 call sites share PathContainmentError; scope the message change before touching it.",
    "recorded_at": "2026-09-09T08:38:50.166Z",
    "resolved_at": "2026-09-21T15:05:09.801Z"
  },
  {
    "id": 65,
    "kind": "unrun-verify",
    "phase": "115",
    "file": ".planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/114-degradation-and-documentation/114-VERIFICATION.md",
    "line": 1,
    "description": "[workflows-replay] a VERIFICATION covered_files list naming REQUIREMENTS.md makes its phase permanently un-completable: phase.complete rewrites that file as its final act, so completing the phase invalidates the verification that authorized it. Phase 114 has been stuck at verification:stale since 2026-09-08 for this reason; phase 115 hit it and was cleared by dropping REQUIREMENTS.md and WINDOWS.md from its covered set. Phases 110-113 are immune only because they emit no covered_files at all. Same class for any ledger a later pass owns.",
    "status": "waived",
    "reason": "Misattributed evidence, superseded by the corrected entry that follows. The defect itself is real and was observed directly on phase 115: phase.complete rewrote the active REQUIREMENTS.md, a covered file, and flipped that phase's verification from passed to stale. The claim that phase 114 was stuck for the same reason is WRONG -- 114 is stale because six files it genuinely grades (docs/output-catalog.md, docs/workflows-compatibility.md, orchestrators/plugin/install.ts, orchestrators/plugin/shared.ts, tests/architecture/catalog-uat.test.ts, tests/orchestrators/plugin/install.test.ts) were changed by phase 115's work. That is correct staleness needing re-verification, not a digest problem.",
    "recorded_at": "2026-09-09T13:21:34.003Z",
    "resolved_at": "2026-09-09T13:23:49.408Z"
  },
  {
    "id": 66,
    "kind": "unrun-verify",
    "phase": "115",
    "file": ".planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/115-install-time-admission-gate-warnings/115-VERIFICATION.md",
    "line": 1,
    "description": "[workflows-replay] a VERIFICATION covered_files list that names a file a LATER pass rewrites makes its phase permanently un-completable. Observed directly on phase 115: gsd-tools phase.complete rewrote the active REQUIREMENTS.md, turning six Pending rows to Complete, and that flipped the phase's own verification from passed to stale -- completing a phase invalidates the verification that authorized it, and re-verifying never escapes. Cleared here by dropping REQUIREMENTS.md and WINDOWS.md from the covered set and recomputing via verification fingerprint; BACKLOG.md stays because criterion 5 grades it. Phases 110-113 are immune only because they emit no covered_files at all, so the exposure grows as more verifiers emit one. NOT the reason phase 114 is stale -- see waived entry 38.",
    "status": "waived",
    "reason": "Carried to BACKLOG.md VSTALE-01 (with #80): the covered_files inclusion rule is one decision for every phase in the workstream and can flip completion state, so it is its own task after the archive. The four stale phases at close were re-derived, not re-listed.",
    "recorded_at": "2026-09-09T13:24:02.268Z",
    "resolved_at": "2026-09-21T15:05:08.569Z"
  },
  {
    "id": 67,
    "kind": "deviation",
    "phase": "116",
    "file": "docs/output-catalog.md",
    "line": null,
    "description": "[workflows-replay] catalog state id backfill-partially-installed-no-reasons now under-describes its row: it carries the components-now-supported marker, so it is not brace-less; rename deferred to 116-03 which owns the catalog corpus",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T15:07:24.389Z",
    "resolved_at": "2026-09-21T15:04:50.777Z"
  },
  {
    "id": 68,
    "kind": "deviation",
    "phase": "116",
    "file": "tests/orchestrators/reconcile/backfill.test.ts",
    "line": 1445,
    "description": "[workflows-replay] the ENBL-08 case 'skips a disabled record whose supported set grew' does not gate the filter it names: with isRecordedButDisabled deleted it stays GREEN, because reinstall's own refusal of a disabled record yields a skipped partition and no row either way. Measured 2026-09-09 by deleting the filter (2 of 34 cases redden, and this is not one of them). It correctly pins the second layer, but its title claims the first. Rename or re-aim; 116-02 added the measured-zero pair that does gate the filter.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T15:45:15.791Z",
    "resolved_at": "2026-09-10T15:14:28.239Z"
  },
  {
    "id": 69,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "tests/orchestrators/reconcile/backfill.test.ts",
    "line": null,
    "description": "[workflows-replay] ENBL-08: skips a disabled record whose supported set grew stays GREEN when the isRecordedButDisabled filter it names is deleted -- reinstall's own refusal produces the same missing row, so the case gates the second layer, not the filter in its title. Measured in 116-02's control: 2 of 34 cases redden and this is not one of them.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T16:21:30.222Z",
    "resolved_at": "2026-09-10T15:14:28.547Z"
  },
  {
    "id": 70,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "tests/orchestrators/reconcile/backfill.test.ts",
    "line": 557,
    "description": "[workflows-replay] two ungated line-number citations drifted and were caught only by the security audit re-reading the sites: T-116-02's mitigation and 116-04-SUMMARY section 7 cite the WR-01 control at backfill.test.ts:529, but 529 is inside the D-68-03/WCONV-02 case and the control is at :557; WINDOWS entry 41 cites :1445 for the ENBL-08 case, which is at :1582. Same class as the compatibility doc's ungated engine line citations (entry 34) -- a line number in prose that no gate reads rots silently.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T16:39:28.798Z",
    "resolved_at": "2026-09-10T15:14:28.844Z"
  },
  {
    "id": 71,
    "kind": "todo",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/orchestrators/reconcile/backfill.ts",
    "line": 175,
    "description": "[workflows-replay] scanForceInstalledBackfills and hasForceInstalledPlugin still assert the filter this phase deleted -- hasForceInstalledPlugin's own doc comment now has to open by contradicting its name. Code review WR-03 proposed renaming; skipped because 116-CONTEXT locks 'Names are left alone'. Half that lock's rationale did not survive measurement: the proposed replacements contain no 'force', so partial-vocabulary-guard.test.ts cannot fire on them. The surviving half -- rename is churn beyond what WCONV-01..03 ask for -- is why it stayed skipped. Operator call for a later phase.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T17:51:43.533Z",
    "resolved_at": "2026-09-10T17:34:24.535Z"
  },
  {
    "id": 72,
    "kind": "unrun-verify",
    "phase": "117",
    "file": ".planning/milestones/ws-workflows-2026-09-27/milestones/workflows-phases/105-workflow-degradation-and-documentation/105-VERIFICATION.md",
    "line": 91,
    "description": "[workflows-replay] The W1/W2/W3 storage assertions were never driven against a live engine and their driver (tests/live-uat/workflow-storage-canary.mjs) was never re-landed on this branch, so the storage half of the host-engine route has no live coverage here. Re-landing it is a recorded deferred idea (D-117-01), not scope of WEVID-01/WEVID-02/WDOCS-02.",
    "status": "waived",
    "reason": "Carried to BACKLOG.md WSTOR-01: needs a scratch engine (npm install --prefix + PI_WORKFLOW_ENGINE_ROOT) this close did not have; re-land the storage canary and drive it with a negative control.",
    "recorded_at": "2026-09-09T19:27:52.900Z",
    "resolved_at": "2026-09-21T15:05:10.144Z"
  },
  {
    "id": 73,
    "kind": "unmet-truth",
    "phase": "117",
    "file": "tests/live-uat/stop-canary.mjs",
    "line": null,
    "description": "[workflows-replay] stop-canary.mjs:193 and manifest-absence-canary.mjs:142 guard PI_CODING_AGENT_DIR with agentDir.includes(path.join(\"tmp\",\"pi-uat\")) — a substring test on the un-normalized value, not containment. A path such as $(pwd)/tmp/pi-uat/../../../somewhere carries the substring, survives existsSync, and is then created and used as agent state outside the sandbox. workflow-agent-failure-canary.mjs was fixed in place (resolve both sides, require a path separator after the root); the two siblings share the pattern and were left alone as out of phase scope.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-09T20:11:19.722Z",
    "resolved_at": "2026-09-10T17:34:24.885Z"
  },
  {
    "id": 74,
    "kind": "unmet-truth",
    "phase": "105",
    "file": "docs/messaging-style-guide.md",
    "line": 90,
    "description": "[workflows-replay] The Computed reload-hint trailer bullet (line 90) says notify() emits the trailer iff a plugin status is in {installed, updated, reinstalled, uninstalled}, or is 'disabled' on a cascade dispatched with the disable-cascade kind. shouldEmitReloadHint does neither: per RLD-02 / RLD-05 / D-07 it OR-reduces the caller-stamped per-row needsReload over the flattened marketplace and plugin rows, with a kind-level short-circuit that returns false for every info surface and for reconcile-applied-cascade (RECON-04) even though those rows stamp needsReload:true. Its own comment says 'no status-token or cascade-kind inference'. The PLUGIN_STATUSES bullet (line 37) repeats the same stale mechanism: 'the reload-hint distinction is carried by the cascade's disable-cascade kind, not by the token'. needsReload occurs 34 times in shared/notify.ts and once in the guide, in the RLD-04 sentence this task added. Left out of MSGDOC-01 scope because it is a mechanism claim rather than an enumeration defect; correcting it needs its own measurement of the needsReload plumbing across the producers that stamp it.",
    "status": "waived",
    "reason": "Carried to BACKLOG.md RLHINT-01: measure the needsReload plumbing across its producers, then restate the guide at the grade that holds and pin it.",
    "recorded_at": "2026-09-09T22:31:31.534Z",
    "resolved_at": "2026-09-21T15:05:09.494Z"
  },
  {
    "id": 75,
    "kind": "unmet-truth",
    "phase": "111",
    "file": "extensions/pi-claude-marketplace/bridges/workflows/stage.ts",
    "line": 414,
    "description": "[workflows-replay] the staging root gets a symlink-anchored containment check and its sibling saved directory does not. stage.ts:215 anchors assertPathInside one level ABOVE the staging segment precisely so a symlink planted at that segment is lstat'ed; commitPreparedWorkflows then calls mkdir(workflowsSavedDir, {recursive:true}) at stage.ts:414 with nothing anchored above it, and workflowArtifactPath (locations.ts:362-378) trusts workflowsSavedDir as its own boundary. A symlink at ~/.pi/workflows/saved or at projects/<key>/saved would be followed. Practical significance is low - planting it needs write access to the user's home, outside the careless-or-malicious-plugin-author model at path-safety.ts:70-74 - but the reasoning at stage.ts:207-214 was applied to one of two sibling directories and reads as deliberate. Found by the retroactive phase-111 security audit; not a register row, so it was never counted in threats_open.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-10T02:05:16.541Z",
    "resolved_at": "2026-09-21T15:04:51.112Z"
  },
  {
    "id": 76,
    "kind": "unmet-truth",
    "phase": "113",
    "file": ".planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/111-workflows-bridge/111-01-PLAN.md",
    "line": 206,
    "description": "[workflows-replay] three threat mitigations name a regression gate that was never built. T-111-03 (111-01-PLAN.md:206) says a bare path join is kept out of the workflows bridge by 'a source assertion in the acceptance criteria' - no such criterion exists in either plan, and no architecture test scans the bridge for it (no-probe-in-workflows-bridge.test.ts covers probe surface only). T-113-08 promises 'a grep gate pins the callback's presence' - grep -rn onPlaced tests/architecture/ returns 0. T-113-20 promises 'a grep gate pins the absence of write calls in the module', which cannot exist as worded because the same module hosts the destructive sweep and imports rm. All three properties were verified TRUE at HEAD by direct read, so nothing is broken today; none is guarded against reintroduction. A durable gate belongs beside assertNoForbiddenSurface in tests/architecture/source-scan.ts. Found by the retroactive phase-111 and phase-113 security audits.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-10T02:05:16.905Z",
    "resolved_at": "2026-09-10T14:59:05.218Z"
  },
  {
    "id": 77,
    "kind": "unmet-truth",
    "phase": "112",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/workflows-staging-gc.ts",
    "line": 148,
    "description": "[workflows-replay] the staging sweep's containment refusal is silent, and the comment above it says otherwise. workflows-staging-gc.ts:148-154 states the refusal is 'still loud'; the WR-01 fix turned the propagating throw into a per-entry leak string (:155-164), and BOTH call sites then discard the leak array in a bare catch {} - install.ts:1740-1744 and uninstall.ts:478-482 - so a symlinked staging segment is refused with no user-visible signal on either path. The tampering vector is fully closed either way (rm never runs on a refused entry, proven by two symlink tests asserting external trees survive); what is wrong is the stated observability. Three planning artifacts still assert the superseded propagate behavior: 112-04-PLAN.md:389, 112-04-SUMMARY.md:101, and 112-VERIFICATION.md:32's citation of it. Found by the retroactive phase-112 security audit.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-10T02:05:17.280Z",
    "resolved_at": "2026-09-10T17:34:25.230Z"
  },
  {
    "id": 78,
    "kind": "todo",
    "phase": "113",
    "file": ".planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases",
    "line": null,
    "description": "[workflows-replay] not one SUMMARY across phases 109-113 carries a '## Threat Flags' section - 21 summaries, zero sections. The section is ABSENT rather than empty, so the executor's new-attack-surface channel produced nothing for any security audit to cross-check against, and every register's completeness rests entirely on register_authored_at_plan_time:true. All four auditors independently flagged this and none treated the absence as evidence that no new surface appeared; each verified mitigations by reading the implementation instead. Mitigating factor for these five phases: the new surface was independently enumerated by the code-review iterations, and each finding mapped onto a register row. The fix is a template change so the section is emitted even when the answer is None.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-10T02:05:17.644Z",
    "resolved_at": "2026-09-21T15:04:51.444Z"
  },
  {
    "id": 79,
    "kind": "todo",
    "phase": "113",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/update.ts",
    "line": 1992,
    "description": "[workflows-replay] the commit-SUCCEEDED arm records the prepare's staged names, and it is the arm that reasons about a post-success failure. update.ts:1992-1994 sets sRecord.resources.workflows from handles.workflows.result.stagedNames when args.workflows.committed is true, and from previousWorkflowNames + the commit-reported placedNames otherwise. The stated rationale for the succeeded arm is that on a commit which ran, what it staged is the truth - but a staging-cleanup leak is a recorded failure over a commit that fully succeeded, and the comment directly above that line reasons about exactly that case (envelopes left in .previous/ rather than at their targets, producing a false stale-workflow-command stamp on the next update and phantom entries on info). So the arm whose premise is 'the commit ran, therefore the intent is the truth' is the same arm that handles the case where the commit ran and the placement did not survive. Surfaced while writing the WLIF-02 architecture gate: the gate could not be written to the property as originally promised (never source from the prepare) because that property is false by design on this arm, which is what exposed the question. Not changed here - it is behavior rather than coverage, and deciding it needs the leak path measured rather than read.",
    "status": "waived",
    "reason": "Carried to BACKLOG.md WLREC-01: a source read cannot settle which names the succeeded arm should record on a staging-cleanup leak; drive the leak path and observe.",
    "recorded_at": "2026-09-10T13:23:19.387Z",
    "resolved_at": "2026-09-21T15:05:09.176Z"
  },
  {
    "id": 80,
    "kind": "unmet-truth",
    "phase": "114",
    "file": ".planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-phases/114-degradation-and-documentation/114-VERIFICATION.md",
    "line": null,
    "description": "[workflows-replay] the covered_files inclusion rule is inconsistent, so which later edits stale a phase is partly luck. Phase 114's list carried 114-CONTEXT.md, 114-REVIEW.md and 114-REVIEW-FIX.md while omitting 114-PATTERNS.md, 114-RESEARCH.md, 114-SECURITY.md, 114-VALIDATION.md and deferred-items.md. deferred-items.md moved during the messaging quick task and the staleness signal never saw it; docs/messaging-style-guide.md was caught only because it happened to be in the list. Two entries were added by the third re-verification pass, but the general rule was left alone because changing it changes what staleness means for every phase in the workstream. Related to #39, which records the other half of the same defect: a covered_files list naming a file a LATER pass rewrites makes its phase permanently un-completable. Together they say the list is both too narrow to detect all drift and too broad to stay stable. Deciding it needs a rule stated once and applied to every phase, not a per-phase judgement call.",
    "status": "waived",
    "reason": "Carried to BACKLOG.md VSTALE-01 (with #66): the too-narrow half of the same covered_files rule question.",
    "recorded_at": "2026-09-10T14:45:10.435Z",
    "resolved_at": "2026-09-21T15:05:08.869Z"
  },
  {
    "id": 81,
    "kind": "unmet-truth",
    "phase": "113",
    "file": "tests/architecture",
    "line": null,
    "description": "[workflows-replay] one of the three promised-but-unbuilt regression gates is still unbuilt: the abort-path call-site enumeration. Entry #49 recorded three, and two were built on 2026-09-10 - tests/architecture/workflows-update-placed-names.test.ts for the onPlaced source, and tests/architecture/no-write-in-workflows-staging-scan.test.ts for the read-only scan, each planted and observed red before being trusted. The third has no gate. T-111-03 (111-01-PLAN.md:206) claims a source assertion keeps a bare path join out of the workflows bridge, and separately the removed grep threshold on abortPreparedWorkflows guarded that no unwind path omits the workflows arm. Both properties hold at HEAD by direct read, and update.test.ts#WLIF-02 would catch the single-function regression - what neither catches is a SECOND function-level entry point into the abort flow that skips the workflows arm on a different failure branch. The operator chose the two gates and not a third; recorded so the absence stays visible rather than dissolving into a closed entry.",
    "status": "waived",
    "reason": "Accepted residual, decided at 116: two gates chosen (update.test.ts#WLIF-02 and the removed grep threshold's replacement), not a third. What stays ungated is a SECOND function-level entry point skipping the workflows arm on a different failure branch. Listed so the absence stays visible.",
    "recorded_at": "2026-09-10T14:59:05.576Z",
    "resolved_at": "2026-09-21T15:05:10.770Z"
  },
  {
    "id": 82,
    "kind": "unmet-truth",
    "phase": "116",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts",
    "line": 404,
    "description": "[workflows-replay] one cause reaches the cascade under two different reason tokens depending on which layer catches it. A held state lock during a backfill re-materialize is reported to the user as 'unreadable', not 'lock held'. reinstallPlugin catches StateLockHeldError and routes it through handleSinglePluginFailure -> reasonsFromTypedError, which knows only PluginShapeError, ManualRecoveryError and errno codes, so it falls through narrowReason's last-resort return at reinstall.messaging.ts:404 to 'unreadable'. maybeBackfillPlugin's failed arm then prefers outcome.reasons[0] over classifyOrchestratorThrow, which DOES map StateLockHeldError to 'lock held' at apply-outcomes.ts:380. So applyBackfillForScopeIsolated's own WR-02 wrapper says 'lock held' while the re-materialize path says 'unreadable' for the same cause, both from the same closed ContentReason set. narrowReason's own comment for the already-disabled arm states the principle this breaks: falling through to unreadable makes the row claim the cascade could not read the plugin, which is false - nothing was unreadable, another operation held the lock, and the operator loses the one word that would tell them to retry. Found while building the ENBL-08 lock-collision twin; the test pins 'unreadable' as OBSERVED not endorsed, with the mechanism in its assert block, so it reddens loudly if someone fixes this.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-10T15:14:27.879Z",
    "resolved_at": "2026-09-21T15:04:50.412Z"
  },
  {
    "id": 83,
    "kind": "deviation",
    "phase": "117",
    "file": "extensions/pi-claude-marketplace/domain/name.ts",
    "line": 163,
    "description": "[workflows-live-uat] a bridged plugin agent is unaddressable as a workflow agentType, so every workflow agent() call that names one silently degrades. generatedAgentName builds \"pi-claude-marketplace-<plugin>-<agent>\"; the host engine keys its registry on the frontmatter name (agent-registry.ts:117-133 at 3.13.0) and upstream Claude Code namespaces plugin agents as \"<plugin>:<agent>\". Measured 2026-09-22 driving code-modernization:modernize-harden-scan against a scoped legacy/demo slice: the engine logged [INFO] unknown agentType \"code-modernization:security-auditor\"; using default tools/model five times, once per finder, and completed. The bound tool allowlist (read,find,grep,bash), model and systemPromptMode: replace are all dropped with no warning to the user. The sibling generator in the same file, generatedWorkflowName at name.ts:171+, already uses the colon form, so the divergence is internal as well as upstream.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-22T12:10:09.555Z",
    "resolved_at": "2026-09-22T13:20:31.198Z",
    "milestone": null
  },
  {
    "id": 84,
    "kind": "unrun-verify",
    "phase": "117",
    "file": "tests/live-uat/README.md",
    "line": null,
    "description": "[workflows-live-uat] the bridge-to-engine path is proven end to end but workflow OUTPUT quality is not, and the blocker is the sandbox rather than the bridge. Measured 2026-09-22, engine 3.13.0, pi 0.85.1, tmp/pi-uat sandbox: code-modernization:modernize-harden-scan ran to status completed in 16.5s with all five Find-phase agents done, the staged envelope loaded from the user saved store, the Claude-authored script parsed unmodified, log()/dedup/refutation stages ran and the script return value came back as JSON. It returned zero findings because every subagent declined to call any tool -- each emitted \"structured_output recovered from prose extraction (the model never called the tool)\" and then asserted in prose that no filesystem was available, which is false: agent.ts:818 defaults to createCodingTools(cwd) when the invocation passes none. A one-agent negative control that only asked for one file name field failed identically with SCHEMA_NONCOMPLIANCE at 217 output tokens, so the cause is not code-modernization, the six envelopes or this bridge. Sandbox has only openai-codex authed; gpt-5.5 and gpt-5.6-terra both failed this way and gpt-5.3-codex-spark hung past 200s without writing a run record, so the openai-codex-responses API path cannot be isolated from the engine subagent layer here. Closing this needs a second provider (an Anthropic key in tmp/pi-uat/agent) and one re-run; until then the Verify phase and the adversarial second pass are unobserved.",
    "status": "waived",
    "reason": "[json-output] Carried to BACKLOG.md WOUT-01: workflow output quality is unobserved because engine subagents declined every tool call under the sandbox's only authed provider; settle it with an Anthropic key in tmp/pi-uat/agent and one canary re-run.",
    "recorded_at": "2026-09-22T12:10:21.345Z",
    "resolved_at": "2026-10-10T20:21:08.882Z",
    "milestone": null
  },
  {
    "id": 85,
    "kind": "unrun-verify",
    "phase": "1",
    "file": "tests/orchestrators/marketplace/update.test.ts",
    "line": null,
    "description": "20 unit cases in the plugin and edge surfaces remain RED by design until plan 01-03 realigns them; whole-suite npm run test:coverage:unit exits 1",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-26T03:28:56.741Z",
    "resolved_at": "2026-10-10T20:21:09.247Z",
    "milestone": null
  },
  {
    "id": 86,
    "kind": "deviation",
    "phase": "01",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts",
    "line": null,
    "description": "buildRemoteNotInstalledRow spreads a dependencies field the componentsResolved:false row shape does not carry, so the D-01-32 cold-git fallback renders nothing",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-13T19:27:02.848Z",
    "resolved_at": "2026-09-17T16:14:30.946Z"
  },
  {
    "id": 87,
    "kind": "deviation",
    "phase": "09",
    "file": "tests/orchestrators/plugin/install-flow.test.ts",
    "line": 11732,
    "description": "ESLint @typescript-eslint/require-await on marketplaceTagProbe (introduced by 09-03's 71dcea21); plan 09-04 defers the fix per Task 3's own instruction not to fix earlier-plan defects",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-22T07:47:54.363Z",
    "resolved_at": "2026-09-22T08:03:16.136Z",
    "milestone": "v1.20"
  },
  {
    "id": 88,
    "kind": "stub",
    "phase": "04",
    "file": "extensions/pi-claude-marketplace/bridges/mcp/substitute.ts",
    "line": null,
    "description": "[mcp-4] VariableReport.blanked is always empty until the credential deny-list arm lands (plan 04-03)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-07T16:56:58.753Z",
    "resolved_at": "2026-10-07T17:39:33.278Z",
    "milestone": null
  },
  {
    "id": 89,
    "kind": "stub",
    "phase": "04",
    "file": "extensions/pi-claude-marketplace/bridges/mcp/stage.ts",
    "line": null,
    "description": "[mcp-4] prepareStageMcpServers ignores stampServers variableReports until the missing-variable notice lands (plan 04-02)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-07T16:56:59.121Z",
    "resolved_at": "2026-10-07T17:11:49.465Z",
    "milestone": null
  },
  {
    "id": 90,
    "kind": "deviation",
    "phase": "08",
    "file": "extensions/pi-claude-marketplace/domain/dependency-closure.ts",
    "line": 490,
    "description": "[mcp-4] install __proto__@<mp> is refused by the closure root-key token rule as (failed) {invalid manifest} with the cause 'declares an unusable dependency (root: ...)', not the resolver's (unavailable) {unsupported source}; the same cause text reaches any root name outside the dependency token alphabet (e.g. _x@mp)",
    "status": "waived",
    "reason": "[mcp-4] Carried by BACKLOG.md ROOTKEY-01 (f47a2c9e): the refusal is correct and no record or file changes; only the cause text misleads, and choosing the right verdict for an invalid root name needs an upstream check first. Not fixed in the debt phase.",
    "recorded_at": "2026-10-10T06:58:57.793Z",
    "resolved_at": "2026-10-10T07:14:44.742Z",
    "milestone": null
  },
  {
    "id": 91,
    "kind": "deviation",
    "phase": "04",
    "file": "extensions/pi-claude-marketplace/shared/notification-dispatch.ts",
    "line": null,
    "description": "[json-output] composeContextBlocks kept in dispatch: renderMpHeader and composePluginLines have no other production reader; ~110 test sites import them",
    "status": "waived",
    "reason": "[json-output] Accepted design: composeContextBlocks stays in shared/notification-dispatch.ts as the one production reader of renderMpHeader and composePluginLines; removing it fails the fallow dead-code gate, 15 test files hold 138 references to the two exports, and the catalog gate pins the output bytes either way. Reversible: a later change can still move the composer.",
    "recorded_at": "2026-10-03T15:02:22.034Z",
    "resolved_at": "2026-10-10T20:21:09.615Z",
    "milestone": null
  },
  {
    "id": 92,
    "kind": "skipped-test",
    "phase": "07",
    "file": "tests/integration/skill-path-resolution.test.ts",
    "line": 124,
    "description": "[json-output] Existing optional pi-subagents resolver integration case skips because its module is unavailable; no new test skip was introduced. Evidence: TEST-07-06-01 in phase deferred-items.md.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-10T04:04:37.773Z",
    "resolved_at": "2026-10-10T20:21:09.962Z",
    "milestone": null
  },
  {
    "id": 93,
    "kind": "deviation",
    "phase": "2",
    "file": "README.es.md",
    "line": null,
    "description": "[marketplace-features] README.es.md drifted from README.md before this phase: it lacks the GitLab marketplace paragraph and its note under Mercado, and its --local paragraph says something different",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-16T01:44:57.366Z",
    "resolved_at": "2026-12-22T13:37:34.055Z",
    "milestone": null
  },
  {
    "id": 94,
    "kind": "deviation",
    "phase": "03.1",
    "file": "tests/orchestrators/plugin/install-flow.test.ts",
    "line": null,
    "description": "[marketplace-features] FIX-02 D-04 truth 'reload after a local plugin install writes a base file with the shared marketplace and no plugin key' is unreachable: install adopts the marketplace into claude-plugins.local.json (CR-02), so the reload writes no base file; the DFEN-06 case pins ENOENT and rule 2 is proven by unit and convergence cases instead",
    "status": "waived",
    "reason": "The expected truth cannot occur: install puts the marketplace in claude-plugins.local.json, so the reload writes no base file. Other cases prove the rule.",
    "recorded_at": "2026-10-16T16:20:58.926Z",
    "resolved_at": "2026-12-22T13:37:38.582Z",
    "milestone": null
  },
  {
    "id": 95,
    "kind": "deviation",
    "phase": "03.1",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts",
    "line": null,
    "description": "[marketplace-features] notifyInvalidConfigWriteBack JSDoc says the S5 warning follows the success row; measured, the S5 row is emitted first (update-flow S5 local-file case)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-16T17:04:18.661Z",
    "resolved_at": "2026-10-16T17:48:34.896Z",
    "milestone": null
  },
  {
    "id": 96,
    "kind": "todo",
    "phase": "03.2",
    "file": "extensions/pi-claude-marketplace/shared/notification-json.ts",
    "line": 410,
    "description": "[marketplace-features] A cascade row for a cross-marketplace dependency renders id lib@tools@upstream on the JSON wire (wireRow appends the block name to a row name that already carries @marketplace); found by the cross-scope install scenario, which pins the current value",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-17T04:13:17.267Z",
    "resolved_at": "2026-10-17T06:00:11.386Z",
    "milestone": null
  },
  {
    "id": 97,
    "kind": "todo",
    "phase": "03.2",
    "file": "README.md",
    "line": 305,
    "description": "[marketplace-features] The command reference line 'Remove a marketplace and all plugins installed from it.' (and its README.es.md twin) predates the layer partition: a remove from one config file uninstalls only that file's plugins, and a dependency another plugin needs stays",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-17T04:38:40.511Z",
    "resolved_at": "2026-10-17T06:03:01.499Z",
    "milestone": null
  },
  {
    "id": 98,
    "kind": "todo",
    "phase": "03.2",
    "file": "extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts",
    "line": null,
    "description": "[marketplace-features] A marketplace-level refusal row (marketplaceFailureRows: remove, autoupdate, add under the GitHub base override) carries a synthetic failed child named after the marketplace, so its JSON wire id reads <mp>@<mp> (tools@tools), as if a plugin named tools existed; the scenarios pin that value. Fixing it needs a wire decision (mark the child as a marketplace subject, or give it no plugin id), so the review fix left it open",
    "status": "waived",
    "reason": "[marketplace-features] The failed git marketplace add child row now has the bare source as its JSON id (D-19). The other marketplace-level failure rows from marketplaceFailureRows (remove, update, autoupdate, info) keep <mp>@<mp> by the user's scope for D-19; BACKLOG ROWID-01 carries them.",
    "recorded_at": "2026-10-17T06:00:17.471Z",
    "resolved_at": "2026-10-21T04:17:09.380Z",
    "milestone": null
  },
  {
    "id": 99,
    "kind": "deviation",
    "phase": "03.3",
    "file": "extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts",
    "line": null,
    "description": "[marketplace-features] LAYER-06: in the MIG-01 pre-migration window (no claude-plugins.json, a populated state.json, and a local layer), pending checks the layer files on disk while the load checks them after the first-run migration writes the shared layer from state, so a local plugin whose marketplace only the migrated shared layer would declare is an error on load but not in pending",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-17T19:17:47.670Z",
    "resolved_at": "2026-10-17T20:49:33.381Z",
    "milestone": null
  },
  {
    "id": 100,
    "kind": "deviation",
    "phase": "09",
    "file": "docs/output-catalog.md",
    "line": 2563,
    "description": "[marketplace-features] The add-authentication-required catalog state (docs/output-catalog.md and tests/architecture/catalog-uat/fixtures/marketplace-add.ts:222) shows the 401 reason on a synthetic child row with a cause, but a real url marketplace add answered 401 renders a bare failed row with reasons [authentication required] and no cause; features/marketplace/url-source.feature pins the measured shape. The catalog is unchanged.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T03:59:49.683Z",
    "resolved_at": "2026-12-22T13:37:34.298Z",
    "milestone": null
  },
  {
    "id": 101,
    "kind": "deviation",
    "phase": "10",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts",
    "line": 184,
    "description": "[marketplace-features] The github marketplace sync of plugin update (orchestrators/plugin/update-flow.ts) under PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL still fails a 401 without the git credential approve line, while its url arm has it (UPD-12 fixed this only in marketplace update).",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T14:53:20.602Z",
    "resolved_at": "2026-12-22T13:37:34.527Z",
    "milestone": null
  },
  {
    "id": 102,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/marketplace/add.feature",
    "line": 208,
    "description": "[marketplace-features] cucumber review: features/marketplace/add.feature:208 the duplicate-name Outline, a behavior the git kinds share, has no @github Examples block, so the github kind's duplicate-name refusal is never run",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:20:46.310Z",
    "resolved_at": "2026-12-22T13:37:34.745Z",
    "milestone": null
  },
  {
    "id": 103,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/marketplace/add.feature",
    "line": 287,
    "description": "[marketplace-features] cucumber review: features/marketplace/add.feature:287 the invalid-manifest Outline has no @github Examples block, so a github marketplace whose manifest is malformed or schema-invalid is never added in a scenario",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:20:46.677Z",
    "resolved_at": "2026-12-22T13:37:34.947Z",
    "milestone": null
  },
  {
    "id": 104,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/marketplace/autoupdate.feature",
    "line": 556,
    "description": "[marketplace-features] cucumber review: features/marketplace/autoupdate.feature:556 the already-autoupdate skip states the local config but not the base config, unlike its siblings, so a skip that rewrote the base autoupdate value is not compared",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:20:46.996Z",
    "resolved_at": "2026-12-22T13:37:35.195Z",
    "milestone": null
  },
  {
    "id": 105,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/marketplace/list.feature",
    "line": 3,
    "description": "[marketplace-features] cucumber review: features/marketplace/list.feature:3 the feature description does not say that the scenarios use local marketplaces in place of published ones (features.md: the description names what the scenarios stand in for)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:20:47.362Z",
    "resolved_at": "2026-12-22T13:37:35.424Z",
    "milestone": null
  },
  {
    "id": 106,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/marketplace/url-source-update.feature",
    "line": 7,
    "description": "[marketplace-features] cucumber review: features/marketplace/url-source-update.feature:7 the failed url update Outline does not state that the config still declares the marketplace, as update.feature states for the local kinds",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:20:47.728Z",
    "resolved_at": "2026-12-22T13:37:35.665Z",
    "milestone": null
  },
  {
    "id": 107,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/marketplace/url-source-update.feature",
    "line": 31,
    "description": "[marketplace-features] cucumber review: features/marketplace/url-source-update.feature:31 the bare update past a dropped connection does not state that the config still declares both marketplaces",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:20:48.101Z",
    "resolved_at": "2026-12-22T13:37:35.943Z",
    "milestone": null
  },
  {
    "id": 108,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/plugin/disable.feature",
    "line": 3,
    "description": "[marketplace-features] cucumber review: features/plugin/disable.feature:3 the description says disabling keeps the plugin installed, but both scenarios are refusals; no scenario of the file disables a plugin and shows what it keeps",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:24:37.024Z",
    "resolved_at": "2026-12-22T13:37:36.151Z",
    "milestone": null
  },
  {
    "id": 109,
    "kind": "lint-warning",
    "phase": "10",
    "file": "features/plugin/enable.feature",
    "line": 3,
    "description": "[marketplace-features] cucumber review: features/plugin/enable.feature:3 the description says enabling materializes the plugin again, but both scenarios are refusals; no scenario of the file enables a plugin and shows it materialized",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-21T15:24:37.353Z",
    "resolved_at": "2026-12-22T13:37:36.412Z",
    "milestone": null
  },
  {
    "id": 110,
    "kind": "deviation",
    "phase": "1",
    "file": "features/step_definitions/config.steps.ts",
    "line": null,
    "description": "[lifecycle-coverage] No committed seed fails when the marketplaces config writer leaves a run token in a source: pending never reads the source of a marketplace it would add (DIFF-01, NFR-5). Close it in Phase 11 with a reconcile seed whose new session adds a marketplace declared only by this writer.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-23T04:22:25.048Z",
    "resolved_at": "2026-10-23T04:36:21.369Z",
    "milestone": null
  },
  {
    "id": 111,
    "kind": "deviation",
    "phase": "07",
    "file": "test/edge/register.test.ts",
    "line": 1851,
    "description": "[plugin-lifecycle] registered prune cases pin one lockfile.lock call; the locked clone cleanup makes it two, so test:modules fails",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-27T05:29:00.773Z",
    "resolved_at": "2026-12-22T13:37:36.663Z",
    "milestone": null
  },
  {
    "id": 112,
    "kind": "unmet-truth",
    "phase": "2",
    "file": "features/mcp-server/lifecycle.feature",
    "line": null,
    "description": "[mcp-builtin] 'A new session offers the plugin's tool again (BLT-01)' runs @adapter-only, not @mcp: Pi 1.5.0 RPC new_session emits session_start twice and Pi's built-in MCP leaves the first connection's stub running past the profile Pi, so the HAR-05 stand-in check fails the builtin run; lift to @mcp once the harness tolerates it",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-04T15:04:12.808Z",
    "resolved_at": "2026-11-05T02:11:02.263Z",
    "milestone": null
  },
  {
    "id": 113,
    "kind": "deviation",
    "phase": "01",
    "file": "features/plugin/config-migration.feature",
    "line": 27,
    "description": "[behavioral-gaps] CFGMIG-01 seed pins today's MIG-01 output for a deleted config: a disabled plugin is declared {} (enabled lost) and the load reports will enable; Phase 8 owns the fix in persistence/migrate-config.ts and the seed rewrite",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-08T03:04:18.774Z",
    "resolved_at": "2026-12-22T13:37:36.931Z",
    "milestone": null
  },
  {
    "id": 114,
    "kind": "deviation",
    "phase": "02",
    "file": "features/hook/async.feature",
    "line": null,
    "description": "[parity-gaps] Async lifecycle scenarios intermittently report the wrong exit code, miss rewake, or leave a hook running. Cleanup failure also reproduced on pre-wave commit 309a45559e9f086d76198acae906b038a4c9e1bc, so it predates atomic edit preflight. Preserve assertions and investigate under ASYNCLIFECYCLE-01; no gate waived.",
    "status": "waived",
    "reason": "Two test-harness causes are fixed (a01d79d6, #323). The one unexplained symptom, exit code 0 instead of 1, is carried by BACKLOG ASYNCLIFECYCLE-01.",
    "recorded_at": "2026-11-13T02:44:26.169Z",
    "resolved_at": "2026-12-22T13:37:38.846Z",
    "milestone": null
  },
  {
    "id": 115,
    "kind": "deviation",
    "phase": "03",
    "file": "docs/hooks-compatibility.md",
    "line": 27,
    "description": "[parity-gaps] 03-08-02 verify 'npx --no prettier --check' on the two compatibility pages cannot pass: prettier and mdformat disagree on two pre-existing lines of hooks-compatibility.md (27, 144; also failing at 1a8aa893); mdformat/markdownlint pass and mcp-compatibility.md passes prettier",
    "status": "waived",
    "reason": "mdformat owns Markdown in this repository, and no gate runs prettier on it.",
    "recorded_at": "2026-11-13T23:19:58.582Z",
    "resolved_at": "2026-12-22T13:37:39.123Z",
    "milestone": null
  },
  {
    "id": 116,
    "kind": "deviation",
    "phase": "4",
    "file": ".fallowrc.json",
    "line": null,
    "description": "[parity-gaps] ignoreExports exempts isMarketplaceRootSource (domain/component-paths.ts) from unused-export until orchestrators/plugin/info.ts imports it; remove the entry then",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-14T03:05:14.930Z",
    "resolved_at": "2026-11-14T04:26:15.162Z",
    "milestone": null
  },
  {
    "id": 117,
    "kind": "unrun-verify",
    "phase": "1",
    "file": ".github/workflows/ci.yml",
    "line": null,
    "description": "[system-git] zizmor's online audits (ref-confusion) could not run on the new git version steps in the sandbox (401 from github.com, also on unchanged lint.yml); offline audits passed; the pull request's Lint workflow runs them",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-23T02:48:28.712Z",
    "resolved_at": "2026-12-22T13:37:39.961Z",
    "milestone": null
  },
  {
    "id": 118,
    "kind": "deviation",
    "phase": "02",
    "file": "extensions/pi-claude-marketplace/platform/git-process.ts",
    "line": null,
    "description": "[system-git] three unused-export markers on createGitProcess, NODE_GIT_HOST, NODE_GIT_SPAWN until a production module imports them",
    "status": "waived",
    "reason": "Accepted: CONVENTIONS.md allows the unused-export marker on an export that only its own module and a test use, and names createGitProcess as the example.",
    "recorded_at": "2026-11-23T15:38:44.200Z",
    "resolved_at": "2026-12-22T13:37:39.402Z",
    "milestone": null
  },
  {
    "id": 119,
    "kind": "deviation",
    "phase": "02",
    "file": ".planning/codebase/CONVENTIONS.md",
    "line": null,
    "description": "[system-git] fallow-ignore marker counts are now 54 total and 16 unused-export",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-23T15:38:44.330Z",
    "resolved_at": "2026-12-22T13:37:37.212Z",
    "milestone": null
  },
  {
    "id": 120,
    "kind": "unrun-verify",
    "phase": "2",
    "file": "extensions/pi-claude-marketplace/platform/git-process.ts",
    "line": null,
    "description": "[system-git] the manual macOS and Windows check of the git process module (02-08 steps 1-10: no-git message, shim and lookup rules, no credential window, no console window, no process left after a hanging helper) is deferred to the pull request",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-23T18:29:44.674Z",
    "resolved_at": "2026-12-22T13:37:40.229Z",
    "milestone": null
  },
  {
    "id": 121,
    "kind": "unrun-verify",
    "phase": "2",
    "file": "extensions/pi-claude-marketplace/platform/git-neutral-directory.ts",
    "line": null,
    "description": "[system-git] the Windows branches added by the code-review fixes (neutral directory without owner/mode checks, GIT_ALLOW_PROTOCOL spelling intersection, lookup with unreadable real paths) have fake-host unit cases only; the manual Windows check covers them",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-23T20:17:06.190Z",
    "resolved_at": "2026-12-22T13:37:40.554Z",
    "milestone": null
  },
  {
    "id": 122,
    "kind": "unrun-verify",
    "phase": "3",
    "file": "extensions/pi-claude-marketplace/platform/git.ts",
    "line": null,
    "description": "[system-git] a copy of an old clone checks out with core.symlinks unset, so Git for Windows' system config decides symlinks; the manual Windows check covers it (A9)",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-24T03:43:08.597Z",
    "resolved_at": "2026-12-22T13:37:40.818Z",
    "milestone": null
  },
  {
    "id": 123,
    "kind": "unrun-verify",
    "phase": "3",
    "file": "extensions/pi-claude-marketplace/platform/git-one-shot-credential.ts",
    "line": null,
    "description": "[system-git] the Device Flow retry's '!'-prefixed one-shot credential helper runs through Git for Windows' sh with a Windows path in single quotes; the manual Windows check covers it (A4)",
    "status": "waived",
    "reason": "[system-git] the one-shot credential helper was removed with the Device Flow sign-in (D-SG-27); nothing remains to check",
    "recorded_at": "2026-11-24T05:05:07.972Z",
    "resolved_at": "2026-11-28T04:09:38.702Z",
    "milestone": null
  },
  {
    "id": 124,
    "kind": "unrun-verify",
    "phase": "3",
    "file": "extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts",
    "line": null,
    "description": "[system-git] a marketplace checkout held open by another process (EBUSY/EPERM on rename) is kept and retried on the next update; only injected renames prove it, and the manual Windows check covers it",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-24T08:44:49.906Z",
    "resolved_at": "2026-12-22T13:37:41.126Z",
    "milestone": null
  },
  {
    "id": 125,
    "kind": "unrun-verify",
    "phase": "3",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts",
    "line": null,
    "description": "[system-git] a plugin mirror held open by another process (EBUSY/EPERM on rename) fails the plugin's row as permission denied and is retried by the next command; only injected renames prove it, and the manual Windows check covers it",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-24T10:40:23.053Z",
    "resolved_at": "2026-12-22T13:37:41.390Z",
    "milestone": null
  },
  {
    "id": 126,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/github-transport.ts",
    "line": null,
    "description": "[system-git] The 'SSH configured for GitHub, using SSH for <subject>' debug line keys on the via-ssh note, so it now prints for an scp GitHub url add that ran no probe; key it on the probe (04-04 note)",
    "status": "waived",
    "reason": "Debug log wording only; carried by BACKLOG SSHDEBUGLINE-01.",
    "recorded_at": "2026-11-25T20:05:15.462Z",
    "resolved_at": "2026-12-22T13:37:39.680Z",
    "milestone": null
  },
  {
    "id": 127,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/bootstrap.ts",
    "line": null,
    "description": "[system-git] A bootstrap add that fails after its clone shows no clone note, because notifyAddFailure has no collector; marketplace add of the same source shows it (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-25T20:05:15.637Z",
    "resolved_at": "2026-11-26T22:21:43.164Z",
    "milestone": null
  },
  {
    "id": 128,
    "kind": "unrun-verify",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/domain/github-plugin-transport.ts",
    "line": null,
    "description": "[system-git] the Windows SSH-first github plugin install, the ssh -G check run through Git for Windows' sh (git ls-remote with Pi's wrapped GIT_SSH_COMMAND plus ' -G >&2'), and the HTTPS-then-SSH retry after a publickey or host-key failure are proven by fake-platform unit rows only; the manual Windows check at the pull request covers them (SG-SSH-05)",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-25T21:29:31.350Z",
    "resolved_at": "2026-12-22T13:37:41.710Z",
    "milestone": null
  },
  {
    "id": 129,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts",
    "line": null,
    "description": "[system-git] a url record whose URL now parses as a hosted catalog (pre-D-PL5-04 .json record) still refreshes from its checkout's recorded origin; OQ-5 parity holds for every other source",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-25T21:29:31.467Z",
    "resolved_at": "2026-12-22T13:37:37.482Z",
    "milestone": null
  },
  {
    "id": 130,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/shared/notification-types.ts",
    "line": null,
    "description": "[system-git] An install that lands disabled (DFEN-04) shows no clone note: PluginDisabledMessage has no clone field (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T00:08:31.423Z",
    "resolved_at": "2026-11-26T22:21:49.653Z",
    "milestone": null
  },
  {
    "id": 131,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts",
    "line": null,
    "description": "[system-git] A failure while an install plans its dependency moves shows no clone note: projectCaughtFailure is called without the install's notes (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T00:08:31.525Z",
    "resolved_at": "2026-11-26T22:21:49.779Z",
    "milestone": null
  },
  {
    "id": 132,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts",
    "line": null,
    "description": "[system-git] A D-MF-04 add of a dependency's other marketplace shows no clone note: the install notification has no block for that marketplace (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T00:08:31.629Z",
    "resolved_at": "2026-11-26T22:21:49.898Z",
    "milestone": null
  },
  {
    "id": 133,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/shared/notification-types.ts",
    "line": null,
    "description": "[system-git] A skipped, partially-upgradable, or manual-recovery update or reinstall row that cloned shows no clone note: the row types have no clone field (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T01:23:48.974Z",
    "resolved_at": "2026-11-26T22:21:50.016Z",
    "milestone": null
  },
  {
    "id": 134,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts",
    "line": null,
    "description": "[system-git] The autoupdate cascade's plugin rows show no clone note for the plugin clones the cascade runs (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T01:23:49.108Z",
    "resolved_at": "2026-11-26T22:21:50.132Z",
    "milestone": null
  },
  {
    "id": 135,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts",
    "line": null,
    "description": "[system-git] A bulk update where every plugin stayed up to date drops its blocks, so a PUP-2 marketplace sync re-clone there shows no clone note (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T01:23:49.245Z",
    "resolved_at": "2026-11-26T22:21:50.247Z",
    "milestone": null
  },
  {
    "id": 136,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts",
    "line": null,
    "description": "[system-git] A failing enable cascade member's re-clone shows no clone note: the enable reports only the root's failed row (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T02:56:01.708Z",
    "resolved_at": "2026-11-26T22:21:50.365Z",
    "milestone": null
  },
  {
    "id": 137,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts",
    "line": null,
    "description": "[system-git] An enable that fails after its ledger (a transaction-level throw) shows no clone note on its failed row (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T02:56:01.845Z",
    "resolved_at": "2026-11-26T22:21:50.481Z",
    "milestone": null
  },
  {
    "id": 138,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts",
    "line": null,
    "description": "[system-git] An apply or import install whose dependency's rollback failed shows the dependency's row with no clone note (D-SG-22)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T04:22:27.255Z",
    "resolved_at": "2026-11-26T22:21:50.606Z",
    "milestone": null
  },
  {
    "id": 139,
    "kind": "deviation",
    "phase": "4",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts",
    "line": null,
    "description": "[system-git] An enable that re-clones a github plugin whose repository is not owner/repo shows no unsupported source: narrowEnableFailure classifies no clone failure (IN-A-01, D-SG-18)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-26T19:09:36.657Z",
    "resolved_at": "2026-12-22T13:37:37.764Z",
    "milestone": null
  },
  {
    "id": 140,
    "kind": "unrun-verify",
    "phase": "5",
    "file": "extensions/pi-claude-marketplace/orchestrators/auth-host.ts",
    "line": null,
    "description": "[system-git] a real gh or Git Credential Manager credential helper answering a private GitHub clone, with no prompt and no device code, is a manual check on the pull request (05-VALIDATION manual item)",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-28T04:09:38.872Z",
    "resolved_at": "2026-12-22T13:37:41.987Z",
    "milestone": null
  },
  {
    "id": 141,
    "kind": "unrun-verify",
    "phase": "6",
    "file": "features/marketplace/failure-messages.feature",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-ERR-01 real gh or GCM helper on a GitHub HTTPS auth failure: gh auth login remedy shows, retry succeeds",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-29T02:06:23.450Z",
    "resolved_at": "2026-12-22T13:37:42.310Z",
    "milestone": null
  },
  {
    "id": 142,
    "kind": "unrun-verify",
    "phase": "6",
    "file": "features/marketplace/failure-messages.feature",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-ERR-01 real OpenSSH changed-key and unknown-key messages match the remedies",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-29T02:06:23.547Z",
    "resolved_at": "2026-12-22T13:37:42.578Z",
    "milestone": null
  },
  {
    "id": 143,
    "kind": "unrun-verify",
    "phase": "6",
    "file": "features/marketplace/failure-messages.feature",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-ERR-01 a non-GnuTLS git (macOS, Windows) on an unreachable HTTPS host fills the dropped connection error token",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-29T02:06:23.647Z",
    "resolved_at": "2026-12-22T13:37:38.024Z",
    "milestone": null
  },
  {
    "id": 144,
    "kind": "unrun-verify",
    "phase": "7",
    "file": "README.md",
    "line": null,
    "description": "[system-git] Verify the November 2026 git submodule advisory batch (github.blog, openwall, NVD unreachable from the sandbox) and add its fix versions to the README note",
    "status": "waived",
    "reason": "[system-git] Maintainer waived: the README submodule note was removed at the PR review, so there is no fix-version list to update",
    "recorded_at": "2026-11-29T18:10:00.305Z",
    "resolved_at": "2026-12-01T20:18:59.798Z",
    "milestone": null
  },
  {
    "id": 145,
    "kind": "unrun-verify",
    "phase": "7",
    "file": ".planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-PIN-01 real github.com SHA-pinned marketplace: add, update, and apply with a changed id through GitHub's partial-clone server and lazy fetch",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-30T09:04:40.955Z",
    "resolved_at": "2026-12-22T13:37:42.862Z",
    "milestone": null
  },
  {
    "id": 146,
    "kind": "unrun-verify",
    "phase": "7",
    "file": ".planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-SUB-01 real GitHub plugin with submodules on the same and another host, over SSH and HTTPS: an auth failure names the submodule's host",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-30T09:04:41.106Z",
    "resolved_at": "2026-12-22T13:37:43.159Z",
    "milestone": null
  },
  {
    "id": 147,
    "kind": "unrun-verify",
    "phase": "7",
    "file": ".planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-SUB-01/SG-SUB-02 Windows (Git for Windows): a submodule plugin install and a submodule marketplace add",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-30T09:04:41.271Z",
    "resolved_at": "2026-12-22T13:37:43.425Z",
    "milestone": null
  },
  {
    "id": 148,
    "kind": "unrun-verify",
    "phase": "7",
    "file": ".planning/phases/07-submodules-and-marketplace-pins/07-VERIFICATION.md",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-SUB-01 a non-GnuTLS or other-distribution git on the refused submodule URL cases (cells pin Ubuntu git 2.43 wording)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-30T09:04:41.412Z",
    "resolved_at": "2026-12-22T13:37:38.290Z",
    "milestone": null
  },
  {
    "id": 149,
    "kind": "unrun-verify",
    "phase": "8",
    "file": "README.es.md",
    "line": null,
    "description": "[system-git] Deferred to the PR: SG-CLS-03 a human read of the Spanish README text the milestone added (git prerequisite, GitHub transport paragraph, Variables de entorno)",
    "status": "waived",
    "reason": "Needs another system, a real account, or a person; carried by BACKLOG HOSTCHECK-01.",
    "recorded_at": "2026-11-30T11:55:57.336Z",
    "resolved_at": "2026-12-22T13:37:43.715Z",
    "milestone": null
  },
  {
    "id": 150,
    "kind": "unrun-verify",
    "phase": "261120-i6p",
    "file": "test/bridges/hooks/dispatch-exec.test.ts",
    "line": null,
    "description": "[quick] the env -i runs of the portable dispatch case and of the integration hook and fork tests were not run: the session's permission classifier denied env -i",
    "status": "waived",
    "reason": "[quick] Maintainer waived: the classifier blocked the env -i cross-check, and the full-environment gate plus a case with an extra 20,000-character variable cover what it was meant to show",
    "recorded_at": "2026-12-01T19:28:13.846Z",
    "resolved_at": "2026-12-01T20:13:51.367Z",
    "milestone": null
  },
  {
    "id": 151,
    "kind": "deviation",
    "phase": "02",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts",
    "line": null,
    "description": "[scope-isolation] The enable refusal reason is in narrowEnableFailure, not in classifyTransactionThrow as 02-06-PLAN.md and 02-09-PLAN.md line 84 say",
    "status": "waived",
    "reason": "The reason is computed in narrowEnableFailure, one module away from where the plans placed it. The behavior is the planned one, with scenarios; verified in 02-VERIFICATION.md.",
    "recorded_at": "2026-12-19T06:03:19.794Z",
    "resolved_at": "2026-12-19T20:15:04.960Z",
    "milestone": null
  },
  {
    "id": 152,
    "kind": "deviation",
    "phase": "02",
    "file": "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts",
    "line": null,
    "description": "[scope-isolation] An update whose workflow name is occupied reads {rollback partial}, not {workflow name taken} as 02-10-PLAN.md requires, because its workflows commit fails in the third phase",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-19T06:48:43.784Z",
    "resolved_at": "2026-12-19T09:28:57.704Z",
    "milestone": null
  },
  {
    "id": 153,
    "kind": "deviation",
    "phase": "02",
    "file": "extensions/pi-claude-marketplace/bridges/workflows/stage.ts",
    "line": null,
    "description": "[scope-isolation] A workflow target that another file took during a commit is named in the error text only, not in onPlaced as 02-08-PLAN.md truth 4 reads, because the install undo removes by name what onPlaced reports",
    "status": "waived",
    "reason": "Naming the target in onPlaced would let the install undo delete another owner's file. The error text names it instead; verified in 02-VERIFICATION.md.",
    "recorded_at": "2026-12-19T08:02:09.026Z",
    "resolved_at": "2026-12-19T20:15:05.261Z",
    "milestone": null
  },
  {
    "id": 154,
    "kind": "deviation",
    "phase": "02",
    "file": "features/step_definitions/workflow/storage.steps.ts",
    "line": null,
    "description": "[scope-isolation] 02-09 added a step outside the plan's file list that compares a saved workflow file's whole text, because no Given may follow a When",
    "status": "waived",
    "reason": "One extra test step in the suite's own step module. No product code is affected.",
    "recorded_at": "2026-12-19T08:40:53.025Z",
    "resolved_at": "2026-12-19T20:15:05.557Z",
    "milestone": null
  },
  {
    "id": 155,
    "kind": "deviation",
    "phase": "06",
    "file": "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts",
    "line": null,
    "description": "[runtime-gaps] A background fork child that does not load this extension (loaded only by --extension, or under denyExtensions) never reads its binding and runs the skill body with no tool limits",
    "status": "waived",
    "reason": "The --extension case is fixed by d0043ed5: fork-child.ts refuses every tool call of a limited background fork that the extension does not judge. The denyExtensions case stays open. Only a program that uses the pi-subagents API can set that ceiling. The maintainer accepted this risk on 2026-12-24 (AR-06-08). It is documented in docs/skills-commands-compatibility.md and deferred to FORKPLACEHOLDER-01.",
    "recorded_at": "2026-12-18T15:35:45.945Z",
    "resolved_at": "2026-12-25T04:16:39.900Z",
    "milestone": null
  },
  {
    "id": 156,
    "kind": "unrun-verify",
    "phase": "7",
    "file": "features/hook/shells.feature",
    "line": null,
    "description": "[parity-ledger] Run the Windows shell scenarios with Git Bash present and absent. Confirm PowerShell fallback and the failed PreToolUse guard on a native Windows host.",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-30T19:14:47.561Z",
    "resolved_at": null,
    "milestone": null
  }
]
````
