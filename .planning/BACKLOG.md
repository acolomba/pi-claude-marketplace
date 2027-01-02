# Backlog

Ideas surfaced during planning that are deferred from active scope but worth retaining for future milestones.

## ~~UAT-02: reconcile cascade invisible on `/reload` (host TUI limitation)~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the defect no longer exists, and a terminal scenario now shows it. Pi rebuilds the chat before `session_start` on `/reload` (since Pi 0.79.10), so a notification sent during the load is kept. In `features/plugin/state-generation.feature`, "Pi's terminal shows the warning for a project scope that release 0.23.0 left" runs `/claude:plugin reload` in Pi's terminal and reads the load's warning above Pi's own reload line. The pending block goes through the same notification path. No scenario reads that block itself after a reload. Original report follows.

**Out of date 2026-11-15** (parity-gaps Phase 11, 11-06). The premise below is out of date. On `/reload`, Pi's `handleReloadCommand` passes `beforeSessionStart: restoreChatBeforeSessionStart` to `session.reload()`, so Pi rebuilds the chat before `session_start`, and a notification sent during the reload is not erased by the rebuild. Source: `dist/modes/interactive/interactive-mode.js` of the installed Pi 1.5.0, read in code. The fix came in Pi 0.79.10, cited from the Pi changelog by `docs/research/parity-gaps/core.md`. This is unmeasured: it was read in code, not run in a live terminal, and no scenario reads a notice after a terminal `/reload`. The candidate directions and the workaround below rest on the old premise. The manual check that the last paragraph names would settle it.

Surfaced by v1.12 milestone runtime UAT (2026-06-11). The load-time reconcile
cascade (RECON-04) is emitted correctly via `ctx.ui.notify`, and IS visible at
Pi startup -- but on `/reload`, pi's `handleReloadCommand` calls
`rebuildChatFromMessages()` after `session.reload()`, reconstructing the chat
from the LLM transcript only. Extension notifications (any severity) emitted
during the reload pipeline are erased. `@earendil-works/pi-coding-agent` is not
our fork; operator decided (2026-06-11) NOT to file an upstream issue for now.

Candidate directions for later brainstorming:

- queue-and-flush: stash the cascade when `reason === "reload"`, emit on the
  next extension event with a live UI (deterministic but late-arriving)
- persistent `ui.setWidget` badge summarizing the last reconcile
- upstream change: re-append extension notifications after the chat rebuild
- do nothing: results remain verifiable via `/claude:plugin pending` / `list`

Workaround today: run `/claude:plugin pending` before reloading, or `list` after.

Lifecycle-coverage (2026-10-25): since APL-03 a load prints the pending block when the configuration and the records differ, so that block is now also lost on `/reload`. The lifecycle-coverage milestone audit lists a manual check of it in a live Pi as owed.

## ~~REASON-01: unify malformed-input failures under a "malformed X" reason family~~ -- CLOSED

Closed 2026-09-11 by the `refine-unit-tests` milestone. Disposition:
`implemented` for the terminal route the milestone carried -- `PDEF-03` ("The
terminal malformed-MCP input case returns its typed stable failure without an
unexpected throw or configuration write") and `PDEF-05` ("Terminal
lock-contention, sibling-sweep, and malformed-input reasons use explicit typed
classifications instead of message-substring flow"). The `{malformed <feature>}`
family this item asked for does exist and is closed-set.

The scope was measured before this disposition was written, not after. Verbatim
output of `grep -n 'malformed'
extensions/pi-claude-marketplace/shared/notification-types.ts` on 2026-09-11:

```
44:  "malformed mcp",
45:  "malformed skill",
46:  "malformed command",
```

Three members, inside the `REASONS` closed set, each reached by a typed
classification rather than by a message-substring test.

NOT closed by the same change: **both** of the two mislabeled cases this item
named by hand. Each was re-read the same day in
`extensions/pi-claude-marketplace/shared/probe-classifiers.ts::classifyResolverNote`,
and each still reaches the token the item complained about.

- Inline malformed `mcpServers` still reaches `{unsupported source}`. The note
  is emitted as `malformed mcpServers[: detail]`
  (`domain/mcp-resolution.ts:34,36`), and `classifyResolverNote` matches the
  FULL `malformed mcp reference` prefix deliberately, so that the inline note
  does NOT match -- its own comment states that a bare `malformed mcp` match
  "would also match the inline `malformed mcpServers` note and silently reroute
  it away from `unsupported source`". The note therefore falls through to the
  permissive catch-all arm, exactly as this item reported.
- Malformed `hooks.json` still reaches `{unsupported hooks}`. The note is
  emitted as `malformed hooks.json: <reason>`
  (`domain/hooks-resolution.ts:42`), and `classifyResolverNote`'s `isHooksNote`
  arm matches `startsWith("malformed hooks.json:")`. There is no
  `malformed hooks` member in `REASONS` for it to reach -- see the grep above.

So the family exists and the terminal malformed-input cases route into it, but
the re-audit of `narrowResolverNotes` this item asked for -- rerouting the two
named supported-feature parse failures out of the unsupported family -- was not
done. That residual is a product change with no terminal finding inside the
unit-test-quality boundary, and `D-22` bars it from creating milestone work
here.

Original report follows.


Surfaced during v1.14 Phase 85 discuss (2026-07-22). The `UNSUPPORTED_REASONS`
tokens (`unsupported hooks`, `lsp`, `unsupported source`) semantically mean a
_well-formed but unsupported component KIND_ -- lsp / monitors / themes / etc.,
whose content the resolver never parses. Malformed input to a _supported_
feature is a different axis (a parse / structural defect) and belongs with the
failure family, parallel to `{invalid manifest}` and `{unparseable}`.

Two existing cases mislabel that axis:

- inline malformed `mcpServers` -> `{unsupported source}` (the `narrowResolverNotes` catch-all)
- malformed `hooks.json` (invalid JSON / schema) -> `{unsupported hooks}`

Phase 85 introduces the correct token `{malformed mcp}` for a broken/malformed
mcpServers _string reference_, but deliberately leaves the two cases above
unchanged (existing behavior, out of scope for this milestone).

Direction for later: introduce a consistent `{malformed <feature>}` failure-class
family and reroute the mislabeled supported-feature parse failures to it. Requires
re-auditing `narrowResolverNotes`, which currently forces every resolver note into
the unsupported family -- parse / structural notes need to reach failure-class
tokens (the `narrowProbeError` path already does this for I/O errors).

## ~~COV-01: coverage exclusion policy, and the two out-of-bound orchestrators~~ -- SUPERSEDED

**Disposition 2026-09-11: `superseded`** (`RCOV-04`, `SCOPE-REQ-RCOV-04`,
formerly Phase 8). The standalone remeasurement this item asked for is subsumed
by `RCOV-01`'s complete all-pair coverage baseline, regenerated from the
`refine-unit-tests` branch across every current source-test pair -- 230 of them,
reported in the run's own `All-pair report written:` row count. The two
orchestrators named below, `orchestrators/import/execute.ts` and
`orchestrators/marketplace/update.ts`, are both inside that baseline, and
neither is a current terminal shortfall: neither appears in the committed pin
`scripts/test-coverage-direct.pin.json`, which records one reason per uncovered
site and is not an allowlist.

Note 2026-10-05: `f342e3de` deleted that pin; the direct coverage gate now
fails on any shortfall, with no recorded exceptions.

This is not a flattering exclusion and it is not an implementation claim. No
`sonar.coverage.exclusions` entry was added for either module, and the
exclusion-policy reasoning in part 1 below is retained unchanged as the standing
answer for the next low-coverage wiring module that raises the same question.
The same wording carries in `.planning/REQUIREMENTS.md` §"Evidence and History".

Promoted from the 2026-08-10 todo at the v1.18 close (2026-08-12). Both parts sit
outside the D-99-05b bound (update / reinstall / install only), which is why the
bounded sweep could not carry them.

**The premise has already narrowed.** A fresh unit-coverage run on 2026-08-10
measured `orchestrators/edge-deps.ts` at **100%** line coverage, against the
49.7% capture from 2026-06-12 that raised the question. Whatever landed between
the two captures answered it by measurement: no exclusion is needed there, and
adding one now would exclude a module that already carries real tests.

**1. The exclusion policy itself.** Record the reasoning, not only the verdict,
because the next low-coverage wiring module raises the same question. A
`sonar.coverage.exclusions` entry raises the reported percentage without
executing one additional line -- the excluded file's uncovered arms stay
uncovered, they merely stop being counted. That trades a true statement about the
tree for a flattering one, and it does it silently: a later reader sees a high
number and infers safety the tests do not provide. An exclusion is defensible
only for code that cannot regress in a way tests would catch (generated files,
type-only declarations). Wiring glue does not qualify -- a mis-wired dependency
is exactly the defect an integration test catches. So the default answer is
tests, and any exclusion must carry its justification in
`sonar-project.properties` next to the entry.

**2. The two remaining orchestrators.** `import/execute.ts` (59 uncovered lines,
94.53%) and `marketplace/update.ts` (50 uncovered, 95.49%) were named by the
original carrier. Their uncovered remainder is the same shape the bounded sweep
worked -- rare-failure and cascade-diagnostic arms. Decide whether they get a
follow-on bounded sweep or are accepted as-is. Do not decide it by exclusion.

## FLOW-01: unzoned files are boundary-unchecked and nothing says so (CLOSED)

Filed 2026-08-15 alongside the fallow adoption (quick task 260815-h7g).

**CLOSED 2026-08-16** (quick task 260816-qov). `.fallowrc.json` now sets
`boundaries.coverage.requireAllFiles: true`, so zone coverage is complete by
construction rather than by accident of the current tree. Both questions the
item asked are settled: the failure names the unzoned path
(`extensions/.../probe.ts:1 no matching boundary zone`), and `test/**` plus
`eslint.config.js` are explicitly out of scope through `allowUnmatched`, which
records them as unmatched by design rather than by oversight.

Two zones were added so no file under `extensions/` is unzoned: `entry` for
`index.ts` and `bridges-barrel` for the aggregate `bridges/index.ts`, bringing
the total to 14. `bridges-barrel` is deliberately on no other zone's allow
list -- it re-exports across all five bridge kinds, so any zone permitted to
import it would gain a laundering route around the no-cross-bridge-imports
rule. `orchestrators/plugin/discover-names.ts` was repointed at the three
per-kind barrels for exactly that reason.

Verified as the item asked: a throwaway directory outside every zone pattern
took `npm run fallow` to exit 1 naming the path, and deleting it returned the
gate to exit 0.

`.fallowrc.json`'s `boundaries` block names 12 zones, one per layer plus one
per bridge kind. Every file under `extensions/pi-claude-marketplace/` matches
one today, so the gate is complete by accident of the current tree rather than
by construction. A new top-level directory -- say
`extensions/pi-claude-marketplace/telemetry/` -- would match no zone, and
fallow would boundary-check none of it while still reporting a clean run.

`fallow config-schema` exposes `boundaries.coverage`, documented as an
"Optional policy for files that match no zone." It is currently unset. Setting
it should turn an unzoned file into a loud failure that says "add a zone,"
instead of silence that reads as "no violations."

Two things to settle when picking this up. First, the failure has to name the
unzoned path, or it just moves the confusion. Second, decide whether `test/`
and repo-root config files are in or out of the policy's scope -- they match no
zone either, by design, and a naive policy would flag every one of them.

Verify by creating a throwaway directory outside all 12 zone patterns,
confirming `npm run fallow` fails on it, then deleting it. A clean run against
the current tree proves nothing here, because the current tree has no unzoned
files.

## FLOW-02: circular dependencies are gated in CI but not locally (CLOSED)

Filed 2026-08-15 alongside the fallow adoption (quick task 260815-h7g).

**CLOSED 2026-08-15:** `npm run fallow` now runs `--boundary-violations
--circular-deps --re-export-cycles`, so the local gate and the pull-request
gate see the same finding classes. The 8 inherited cycles described below are
gone -- the `bridges/hooks/` knot was untangled by extracting its shared module
state into the `bridges/hooks/routing-state.ts` leaf, so the gate could adopt
`--circular-deps` in the same change rather than suppress or baseline it.

`npm run fallow` passes `--boundary-violations`, which isolates the run to
boundary violations. Cycles are computed and discarded. The full report on the
current tree is `4 files, 190 exports, 93 types, 1 class member, 4 duplicate
pairs, 8 circular dependencies` -- none of which fails a commit, a
`npm run check`, or a `ci.yml` run.

CI is better off: `fallow audit` reports `circular_dependencies` and
`re_export_cycles` under its default `gate: new-only`, so a newly introduced
cycle fails a pull request while inherited ones pass with attribution. The
local gate has no equivalent, so a developer can introduce a cycle and see
green until the pull request opens.

All 8 inherited cycles are the single `bridges/hooks/` knot ARCHITECTURE.md
already documents by name (`event-router.ts` <-> `dispatch.ts` <->
`async-rewake/registry.ts`). That knot is why the local gate cannot simply add
`--circular-deps`: it would fail on day one.

Options, cheapest first: accept the 8 with `fallow-ignore-next-line
circular-dependency` markers at the knot (the codebase currently has zero
suppression markers, so this would be the first -- weigh that); adopt a
baseline if fallow supports one for cycles as it does for `dupes`; or untangle
the knot, which is a real refactor of the hooks bridge and out of proportion to
the gap.

Note the asymmetry this leaves today: a green local `npm run check` does not
imply the pull-request gate will pass.

## ~~FLOW-03: should `import-x/no-cycle` widen past `orchestrators/` now?~~ -- CLOSED

Closed 2026-08-17: the question is moot because the rule is gone.

Following this item's own verification recipe surfaced something larger
than the glob question. Widening the glob was free -- lint stayed clean
and took 19.23s against a 19.37s baseline, so the type-aware cost this
item worried about is measurably zero. But the planted two-file cycle
the recipe calls for was never reported, at ANY glob, including inside
`orchestrators/` where the rule already applied.

Six probes: the original config, a real `platform/` <-> `shared/` cycle,
`createNodeResolver` with `.ts` extensions, the vendor's whole
`flatConfigs.typescript` preset, that preset's parsers with the node
resolver, and `eslint-import-resolver-typescript` via
`createTypeScriptImportResolver`. Only the fourth made the rule emit
anything, and only a resolve error from the missing dependency. A
control unused-var error proved eslint was linting the files, and
`import-x/no-unresolved` firing on a bogus specifier while staying
silent on the real one proved resolution worked. The failure is in the
graph traversal, on eslint-plugin-import-x@4.17.1. Untested hypothesis:
this repository writes explicit `.ts` extensions in import specifiers,
which is not the convention import-x is built around.

The rule and its pinning test are removed. Cycles are gated by the bare
`fallow dead-code` run, which was measured catching the identical cycle
and exiting 1, and the replacement test pins that the invocation stays
unfiltered.

Original report follows.

Filed 2026-08-15 alongside the FLOW-02 closure (quick task 260815-p25).

`import-x/no-cycle` (BLOCK C-2 of `eslint.config.js`) is scoped to
`extensions/pi-claude-marketplace/orchestrators/**/*.ts`. The stated reason it
stops there was the `bridges/hooks/` cycle knot, which no longer exists. The
question the knot was masking is now askable: should the glob cover
`extensions/pi-claude-marketplace/**` instead?

It is not a free win. `npm run fallow --circular-deps` already covers the whole
repo, so the ESLint rule would be defense in depth rather than new coverage --
it buys editor-time feedback and a second opinion on the graph, at the cost of
a type-aware rule running over the full extension tree. Weigh the lint-time
cost against that.

`test/architecture/import-boundaries.test.ts` pins both the current glob and
the `import-x/extensions` setting the rule depends on (without `.ts` in that
setting the rule walks a one-node graph and greens on any cycle). Widening the
glob means updating that test in the same change, and the test is the thing
that would otherwise let a silently-broken rule pass for a wide tree.

Verify by widening the glob against the current tree and confirming a clean
`npm run lint`, then planting a two-file cycle outside `orchestrators/` and
confirming the rule -- not just fallow -- fails on it.

## FLOW-04: converge the local and pull-request fallow gates on whole-repo, all-checks (CLOSED)

Filed 2026-08-15 alongside the FLOW-02 closure (quick task 260815-p25).

**CLOSED 2026-08-16** (quick task 260816-qov). The two gates are now one
command. `npm run fallow` is three explicit invocations --
`fallow dead-code --fail-on-issues`, `fallow health --fail-on-issues` and
`fallow dupes --fail-on-issues` -- and that identical command runs in
`npm run check`, in the `.pre-commit-config.yaml` `npm-fallow` hook, and in
`.github/workflows/lint.yml`. `fallow:audit`, `--changed-since` and the
new-only verdict are gone from the repository, so a green local run and a green
pull request now mean the same thing.

The sequence the item prescribed was followed: each class was driven to zero
BEFORE its invocation joined the gate, never the reverse.

| Check | At filing | At closure |
|-------|-----------|------------|
| Dead code | 156 findings | 0 |
| Complexity (`fallow health`) | 439 above threshold | 0 |
| Duplication (`fallow dupes`) | 3.5% | 2.12%, gated at a 3% threshold |

The `production` question the item called "the unlock" was settled as
`production: false`. That admits tests to the reachability graph, which retires
the ~130 false positives the `_*ForTest` seam convention manufactured and let
the one existing suppression in the tree -- on the load-bearing `currentEpoch`
and `getRoutingBucket` re-exports -- be deleted rather than kept.

Complexity and duplication were NOT closed by threshold tuning. The health
profile is fallow's own default (cyclomatic 20, cognitive 15) and all 36
findings were decomposed; duplication was consolidated from 66 clone groups to
41, measured at 2.12%.

The duplication threshold is set at 3%, deliberately above the measured figure.
A near-zero margin was rejected as too brittle for routine work: it would fail
CI on a single moderate copy-paste mid-refactor. 3% still enforces, because it
sits below the 3.62% the branch started at -- regressing to the pre-cleanup
level fails the gate -- while leaving room to consolidate within a PR rather
than being blocked on the first duplicated block.

One caveat worth carrying forward, recorded in STACK.md: under
`production: false` fallow promotes every discovered file to an entry point, so
the unused-file and unused-export classes are close to vacuous. Boundary,
coverage and cycle enforcement are unaffected and were each verified by a
planted violation. See the new FLOW-05 for the reckoning.

FLOW-02 closed the specific hole where a new cycle failed CI but not the local
gate. The two gates still answer different questions, and neither is a superset
of the other:

| | local `npm run fallow` | CI `fallow:audit` |
|---|---|---|
| Subcommand | `dead-code` | `audit` |
| Scope | whole repo | changed files only |
| Classes | boundary violations, circular deps, re-export cycles | dead-code + complexity + duplication + styling |
| Verdict | any finding, inherited or new | only newly-introduced findings |

A green local run therefore does not imply a green pull-request gate -- add a
complex or duplicated function and CI fails on something local never examines.
The delta-scoping in CI exists only because of inherited findings; drive those
to zero and `--changed-since` can become `--gate all`, at which point the two
gates converge and the asymmetry is gone for good.

**Why this is not a flag flip.** Whole-repo counts as of this filing:

| Check | Findings |
|-------|----------|
| Dead code (`--no-production --include-entry-exports`) | 156 -- 2 files, 62 exports, 91 types, 1 stale suppression |
| Complexity (`fallow health`) | 439 above threshold of 1517 analyzed, maintainability 87.5 (good) |
| Duplication (`fallow dupes`) | 2,104 lines (3.5%) across 55 files |

**Do the config fix first -- it is the unlock.** `.fallowrc.json` sets
`production: true`, which excludes tests from the reachability graph. Against
this project's deliberate `_*ForTest` seam convention that manufactures roughly
130 false positives: unisolated dead-code reports 294 findings under
`production: true` versus 156 under `--no-production --include-entry-exports`.
Until that is settled, "suppress the false positives" means ~130 suppression
comments, and no dead-code finding can be trusted on sight. This is not
hypothetical -- it is exactly why fallow flagged the load-bearing `currentEpoch`
and `getRoutingBucket` re-exports in `event-router.ts`, which now carry an
inline suppression rather than a removal.

The tradeoff to decide: `production: true` is designed to catch production code
whose only consumer is its own test, which is real dead weight. This project's
seam convention makes that same signal overwhelmingly false. Pick deliberately.

**Sequence.** Same clean-then-gate pattern that landed `--circular-deps`: get a
class to zero, then add its flag in that same change. Never add a flag first --
it fails on the inherited findings at the first commit.

1. Settle the `production` question; re-baseline the dead-code count.
2. Triage the resulting dead-code findings; gate dead-code whole-repo at zero.
3. Then, and only then, switch CI from `--changed-since` to `--gate all`.

**Complexity and duplication are threshold tuning, not a defect list.** 439
findings against maintainability 87.5 ("good") says the default thresholds are
stricter than this codebase's norm. Gating them means choosing thresholds
first; otherwise the options are raising them until green (cosmetic -- and the
spike series already caught one cosmetic-lever trap in `rules.<name>` severity)
or a large refactor. Advisory in CI is the honest posture for these two until
someone decides what the thresholds should be.

Related: FLOW-01 (unzoned files are boundary-unchecked) is the same class of
problem -- a gate that is complete by accident of the current tree rather than
by construction.

## ~~FLOW-05: revisit CRAP and real coverage in the fallow health gate~~ -- CLOSED

Closed 2026-09-18 in test-backlog Phase 7; recorded here at the Phase 8
reconciliation. CRAP is now measured from the verified Istanbul map that the
`scripts/coverage-unit.mjs` pipeline publishes (`docs/coverage-metrics.md`). It
is gated at the threshold in `scripts/coverage-risk-policy.json` (30) through
`npm run coverage:risk`, a member of `check`, pre-commit and CI. The whole-tree
`.fallowrc.json` `maxCrap: 0` is unchanged by design: the policy file, not the
fallow configuration, owns the threshold. The fresh result in
`08-MEASUREMENT.md` section 5 is 0 of 1865 production functions at or above 30,
maximum 20.00. Independent verification passed 8/8 (frontmatter; the report
body counts 10/10). See
[verification](phases/07-reliable-coverage-metrics/07-VERIFICATION.md).
The original filing below is preserved as history. Its three bullets about
`c8` `-1` columns and the 25 to 238 swing are why the conversion had to be
owned first.

Filed 2026-08-16 alongside the FLOW-04 closure (quick task 260816-qov).

`health.maxCrap` is set to `0`, which fallow documents as "disable CRAP
enforcement entirely: no findings, nothing counts above threshold." That is the
current posture and it is deliberate, not an oversight: complexity is gated
directly (cyclomatic 20, cognitive 15), coverage is gated by SonarCloud, and
CRAP is a product of the two, so it would be a third opinion about facts two
gates already own.

Record these so a future attempt does not rediscover them:

- Fallow needs Istanbul `coverage-final.json` and rejects lcov. This project
  emits lcov (`coverage/{unit,integration,e2e}.lcov`) for SonarCloud, so wiring
  real coverage is a conversion step, not a flag.
- `c8` emits `-1` branchMap columns that fallow's parser rejects outright.
- Naively clamping those columns is UNSAFE. One `c8` flag change silently
  zeroed 119 files and swung the `extensions/` CRAP figure from 25 to 238 --
  the metric moved by an order of magnitude with no code change, which means a
  gate built on it would have been enforcing the coverage pipeline's
  configuration rather than the code's risk.

Picking this up means owning the coverage-format conversion first. Until then
`maxCrap: 0` is the honest setting, because a CRAP number this project cannot
compute reliably is worse than no CRAP number.

## FLOW-06: `production: false` makes the dead-code classes nearly vacuous (CLOSED)

Filed 2026-08-16 alongside the FLOW-04 closure (quick task 260816-qov).

**CLOSED 2026-08-16**, same quick task. The fix was `includeEntryExports: true`
rather than reverting `production`. Fallow documents it as making "exports of
entry-point files subject to unused-export detection instead of being
auto-credited as used", which is exactly the arm the entry-point promotion was
short-circuiting. `production` stays `false`, so the ~130 false positives from
the `_*ForTest` seam convention do not return.

Enabling it surfaced 154 real findings. All 154 are resolved, and the
resolution mix is the evidence they were genuine rather than noise:

| Resolution | Count |
|---|---|
| Export used only inside its own file -> dropped the `export` keyword | 60 |
| Dead name removed from a re-export list | 32 |
| Unreferenced declaration deleted, plus what it solely supported | 27 |
| `as const` tuple whose only consumer was a derived type -> direct union | 13 |
| Dead barrel FILE deleted (`orchestrators/{plugin,marketplace}/index.ts`) | 2 |
| Suppressed with a written justification | 6 |

The two deleted barrels had no production consumer at all; each one's only
consumer was a test asserting that the barrel re-exports. Those two tests went
with them.

All six suppressions are compile-time assertions, not unused code:
`_DroppedHookDriftCheck`, `_DroppedHookArmKeysCheck` and
`_ReasonsCoverageProof` fail the BUILD on drift and their `export` is
load-bearing (dropping it was observed failing typecheck with TS6196);
`AddPrivateReason` and `RemovePrivateReason` derive through `_ReasonInSet`,
which is what asserts their literals are members of the closed `Reason` set;
and `ResolvedPluginSchema` is the canonical typebox definition of the NFR-7
union, where un-exporting trips `no-unused-vars` and deleting would orphan all
three arm schemas.

Method note worth keeping: textual grep could not classify these. Symbols
appeared elsewhere only in comments, in string literals, or as same-named local
declarations -- `FETCH_STATUSES` and `INSTALL_STATUSES` each collide with an
unrelated local const in `edge/completions/data.ts`. Typecheck was the decisive
test, and it caught two real importers a comment-stripped census missed,
including dynamic `await import()` call sites.

`.fallowrc.json` sets `production: false` so tests join the reachability graph.
That was the right call for the reason FLOW-04 gives -- it retires roughly 130
false positives from the `_*ForTest` seam convention -- but it has a cost that
was measured, not assumed:

Under `production: false`, fallow reports "439 entry points detected (437
plugin, 1 manual entry, 1 package.json)" against 440 discovered files. It is
promoting essentially every file to its own entry point. An orphan file planted
at `shared/zz-orphan.ts` was NOT reported as unused. Under `production: true`
the same tree reports 2 entry points and 289 findings, almost all false.

So today the `dead-code` invocation earns its place through boundary
violations, boundary coverage and circular dependencies -- each verified by a
planted violation -- while `unused_files` and `unused_exports` are close to
no-ops. The `adoption` skill's warning about a high plugin-entry-point count
being "a red flag, not a healthy signal" applies here.

Worth investigating whether the per-analysis form
`production: { deadCode: true, health: false, dupes: false }` (supported, and
verified working) plus a small number of individually justified suppressions
can recover real unused-code detection without reintroducing the false-positive
wall. Measured at filing: that form yields 4 unused files, 192 unused exports,
93 unused types and 4 duplicate pairs, so it is not a small triage.

## ~~FLOW-07: is the ESLint `no-restricted-paths` zone matrix now redundant?~~ -- CLOSED

Reconfirmed 2026-09-14: archived GGAT-03 remains checked complete and its
Phase 7 verification remains passed (7/7). No duplicate work is opened.

Closed 2026-09-11 by the `refine-unit-tests` milestone. Disposition:
`implemented`, carried by `GGAT-03` (Phase 7), whose clause names this item by
ID: "`FLOW-07` varies effective config sources and broad overrides across the
terminal ESLint/Fallow boundary gaps and proves target visitation."

This is the one route of the four items closed here that a requirement clause
names by ID, so it rests on a record rather than on inference. The three weaker
routes say so in their own entries; the difference between a named route and a
derived one is the point of recording it.

`.planning/milestones/refine-unit-tests-phases/07-gate-integrity/07-16-SUMMARY.md` carries the satisfaction
row: plan `07-07` resolved both boundary gates through
`ESLint#calculateConfigForFile` and deleted the two gates it replaced, verified
by `node --test test/architecture/eslint-effective-config.test.ts` and by
`npm run lint` inside `npm run check`.
`.planning/milestones/refine-unit-tests-phases/07-gate-integrity/07-VERIFICATION.md` reads `status: passed`,
7/7, with the `GGAT-03` row `SATISFIED`.

The edge-by-edge matrix comparison this entry said removal would need was
therefore never what settled it, and the removal question was not the thing that
got answered. What got answered is the question underneath it: the ESLint gate
now proves its own effective config and its target visitation, which is what
makes two boundary gates independently trustworthy rather than nominally
redundant.

Original report follows.


Filed 2026-08-16 alongside the FLOW-04 closure (quick task 260816-qov).

Deliberately NOT acted on in 260816-qov, which left the rule and its three
pinning tests untouched.

Fallow's 13-zone model is a finer-grained superset of the ESLint 8-zone matrix,
and it is the only thing enforcing that cross-bridge imports are forbidden.
That invites the question of whether the ESLint rule still earns its keep.

Two reasons it might. Fallow's boundary checking is reachability-gated, so a
violation in a file unreachable from `entry` is invisible to it, while ESLint's
glob-based rule is reachability-blind and would still catch it. And the three
architecture tests pin the ESLint rule's CONFIGURATION -- deleting them while
keeping the rule would leave a silently-misconfigured lint rule undetected,
which is the exact failure mode the `import-x/no-cycle` test was written to
catch.

**Update 2026-08-18: the reachability gap is not real. Measured, not reasoned.**

Two probes, each a file under `domain/` that imports `orchestrators/` -- a
forbidden edge -- and that NOTHING imports, so it is unreachable from the
configured `entry`:

| probe | import form | verdict |
| --- | --- | --- |
| unreachable file, runtime import | `import { installPlugin }` | REPORTED |
| unreachable file, type-only import | `import type { InstallPluginOptions }` | REPORTED |

Both produced `domain/_probe-unreachable.ts:2 -> orchestrators/plugin/install.ts
(domain -> orchestrators)`. The reason is FLOW-06's setting rather than anything
about boundaries: under `production: false` fallow promotes every discovered
file to an entry point, so no file under `extensions/` is unreachable in the
first place. The gap this item worried about was inherited from a
`production: true` mental model that the repository no longer runs.

So the FIRST reason to keep the ESLint rule is gone, and the second one does not
survive on its own -- it argues that deleting the three tests while KEEPING the
rule is unsafe, which is true and beside the point, because removing the rule
takes its tests with it and leaves nothing to misconfigure.

**What is still unproven, and what actually blocks removal.** Nobody has shown
fallow's 13-zone matrix forbids every edge the ESLint 8-zone matrix forbids.
Superset is asserted in three places and derived from zone COUNT, which proves
nothing about the allow-lists: fallow is finer-grained on `bridges` (five
sub-zones) and adds `entry`, but a finer partition can still admit an edge the
coarser one refuses. Removal needs an edge-by-edge comparison of the two
matrices, not another count.

**The standing argument against removing it at all.** CONVENTIONS.md keeps TWO
cognitive-complexity gates on the explicit grounds that ESLint and fallow use
different algorithms and do not agree, so a function must satisfy both. The same
reasoning defends two boundary gates: ~90 lines of config and three tests are
cheap next to an architecture rule silently ceasing to fire, which is exactly
what happened to `import-x/no-cycle` (FLOW-03). Redundancy between independently
implemented gates is the feature, not the waste.

Reopen the removal question only with the matrix comparison in hand. The
reachability half is settled and needs no re-measuring.

## ~~FLOW-08: barrel re-export hygiene is unenforced~~ -- CLOSED

Filed 2026-08-16 alongside the barrel prune (quick task 260816-qov). CLOSED the
same day: the cause was found and removed rather than tracked.

**The diagnosis below was wrong**, and is kept because the correction is the
useful part. The gate was never blind to "barrel re-exports" as a class. It was
blind to exactly five files, and the reason was an `export *`.

`bridges/index.ts` did `export * from "./agents/index.ts"` and the same for the
other four per-kind barrels. A star re-export consumes EVERY export in its
target, so all five barrels had their exports auto-credited as used. Removing
the single `export *` line for agents made a planted dead export in
`bridges/agents/index.ts` report immediately.

It was not about re-exports -- a plain `export const` in those files was missed
identically. It was not about the `index.ts` filename --
`bridges/hooks/if-field/index.ts` and `bridges/index.ts` itself were both
caught. Exactly the five `export *` targets were blind, nothing else.

Resolution: the aggregate `bridges/index.ts` was deleted. Its only consumer was
the ESLint boundary canary fixture, via a bare side-effect import taking no
symbols; that fixture now points at `bridges/agents/index.ts`. All five barrels
were then verified enforced by planting a dead export in each. The same file was
independently an architectural laundering route across bridge kinds, so one
deletion closed both problems. See ARCHITECTURE.md.

Carry-forward rule, now in CONVENTIONS.md: never write an `export *` barrel; it
suppresses unused-export detection for everything it re-exports.

---

Original entry, retained for the record:

The five per-kind bridge barrels were pruned from 115 declared symbols to 49 --
the 66 removed were re-exported by the barrel and imported through it by
nobody. Before the prune `bridges/agents/index.ts` declared 36 symbols public
while 12 were consumed, publishing internals such as `convertAgent`,
`MODEL_MAP`, `TOOL_MAP`, `parseFrontmatter`, `emitYamlScalar` and
`sanitizeProvenanceValue` as public API when only the bridge itself used them.
That contradicted each barrel's own header, which declares the module's public
surface and cites D-01 opaque-handle discipline.

~~**The shipping gate does NOT catch this class, and that is the point of this
item.** Measured directly: re-adding `export { convertAgent } from
"./convert.ts"` to the agents barrel leaves `npm run fallow` at exit 0. The
findings were only ever visible under `production: true`, which is rejected for
the reasons in FLOW-04 and FLOW-06. So the prune is a one-time cleanup with no
ongoing protection -- a new dead barrel line can be added tomorrow and nothing
will notice.~~

The exit-0 measurement was real; the attribution was not. It was the `export *`
in the aggregate barrel, not the shipping config, and not re-exports as a
class. No architecture test is needed -- deleting the aggregate restored native
fallow coverage on all five barrels.

Distinct from FLOW-09: that one is about internals exported for TESTS, a
different cause with a different fix.

## FLOW-09: internals exported only for tests -- CLOSED

**Promoted 2026-09-14:** test-backlog Phase 5 owns the ordinary-helper population
and production-mode gate (EXPORT-01/02). Fallow 3.22.0 on this checkout reports
111 production findings: 93 unused exports, 12 unused types, one unused file,
one unused class member, and four duplicate-export groups. These are analyzer
findings for triage, not 111 confirmed defects.

**Ordinary-helper population: DONE.** The 111-finding snapshot above was a
planning figure; the executable baseline measured after the preceding phases was
57. Twenty-seven owner plans took it to one unused file, one entry export and one
class member, with zero net additions at any step, each removal carried by a real
production consumer, a private declaration, a retired implementation or a
coherent module split -- never by a pin entry. This is the "roughly 94 ordinary
internal helpers" population the status notes below separate out, and it is the
half that actually stood between this repository and production reachability.
The retired historical `scripts/check-phase-06-hub-ledger.mjs` census verifier is
the unused file: its work is complete, its archives are preserved, and it had no
package-script, workflow or production caller.

**Production mode: DONE, and this closes the item.** `.fallowrc.json` sets
`production` per analysis to `{deadCode: true, health: false, dupes: false}`,
keeping `includeEntryExports` and every existing boundary, rule, health and
duplication setting. `npm run fallow` -- the command the quality gate runs, with
no production flag of its own -- discovers 11 production entry points and
reports zero issues. `unowned-exports-census.test.ts` requires that report to
equal the explicit `--production` report and requires both to be empty in every
category; `fallow-production-mode.test.ts` runs its offender and benign controls
against the shipping settings verbatim, so reverting the config fails them.

Exactly two declarations carry an exception, each one line, each adjacent to its
own declaration, each naming its real consumer: the entry default that
`pi.extensions` loads from the package manifest, and `RingBuffer.read`, which
the async-rewake registry's exit handler calls through the entry's stderr and
stdout buffer fields. Controls prove neither exception covers a sibling export,
an unrelated default, or the same member name on another class. There are no
`health.thresholdOverrides`, no widened patterns, and no pinned identities
standing in for an answer.

Closing evidence, one snapshot: `npm run check` exit 0 with 6,263 unit tests and
32 integration tests passing; production aggregate unit coverage exactly 100%
(62,889/62,889 lines, 1,834/1,834 functions, 9,050/9,050 branches across 227
emitted modules, the remaining nine production files being type-only and so
emitting no records); 236 direct pairs green with the two existing pinned
shortfalls matched exactly and unchanged.

The explicit-seam/reset-export portion closed 2026-09-11 by the `refine-unit-tests` milestone. Disposition:
`implemented`, carried by `TREF-05` and `TREF-06` (Phases 5-6), with the
standing `no-test-only-production-surface` gate under `GGAT-04` keeping the
surface at zero.

The clause fragments that make the match, quoted from `.planning/REQUIREMENTS.md`:

- `TREF-05`: "Terminal mutable module state moves to legitimate lifecycle or
  factory ownership without reset exports created only for tests." That is this
  item's `_*ForTest` state-accessor half, in its own terms.
- `TREF-06`: "Tests exercise public contracts, and terminal test-only exports,
  reset hooks, and test-shaped branches follow the trace-preserving removal
  disposition." That is the `__test_*` re-export half.
- `GGAT-04`: "Terminal closed-set and delegated-contract gates cover their real
  production consumers and any public seams created by approved splits, with
  visitation, offender, and benign controls."
  `test/architecture/no-test-only-production-surface.test.ts` is the standing
  gate that stops the count returning above zero.

**This route is derived from clause text, not from a record that names
`FLOW-09` against a requirement ID.** No artifact states the mapping in one
place; it is read off the clauses above, whose wording matches this item's two
halves almost verbatim. An honest "derived from clause text" is a record; an
unqualified assertion would be a hope.

NOT closed by the same change: this item's OTHER population, which its own
status note below already separates out -- the roughly 94 ordinary internal
helpers exported so a test can reach them, which is what still stands between
this repository and `production: true` under fallow. The 27 seams this item
tracked are at zero; the `production: true` payoff it was named for is not
unlocked, and nothing in this milestone claims otherwise.

Original report follows.


**Status 2026-08-18: the seams are at ZERO. The item is NOT closed -- see the
`production: true` measurement below, which is what it was actually named
after.**

All 27 exported `__test_*` re-exports and `_*ForTest` accessors are gone,
resolved site by site under the item's own (a)/(b) rule rather than swept:

- **Moved to the module that owns the concept (a).** The `ManualRecoveryError`
  protocol to `shared/errors.ts`; `clonePluginRecord` to `state-io.ts` beside
  the schema it copies; reinstall's and marketplace-update's outcome-to-row
  projections and install's error-classification family to their own
  `*.messaging.ts` siblings; `narrowCascadeFailure` beside the error class it
  dispatches on; the enable/disable failure narrowing to
  `enable-disable.messaging.ts`; and the ~450-line reconcile backfill pass to
  its own `reconcile/backfill.ts`, which already had a test file of its own.
- **Deleted, the behavior tested through the public interface (b).**
  `snapshotAfterRefresh`'s seam test was a narrower duplicate of an end-to-end
  companion sitting directly beneath it; the companion took over its NFR-5
  no-network assertion and the seam went.
- **Renamed to the honest contract.** The six `event-router.ts` accessors were
  pass-throughs to functions `routing-state.ts` already exported, so the
  wrappers went and the tests call the real ones; `_resetForTest` became
  `resetRoutingState` in the module that owns all four cells. The remaining
  read accessors in `settle.ts`, `registry.ts` and `completion-cache.ts` became
  `settleCacheSnapshot` / `loopProtectionState` / `asyncRewakeEntries` /
  `awaitPidTablePersist` / `resetCompletionCache`. `availableRowMessage` lost
  its `__test_` prefix, which this item had already called for.

**Four duplications were hiding behind seams**, which is the item's thesis
paid out. Three depth-5 `Error.cause` walkers, each with its own `MAX_DEPTH = 5`
and each documenting itself as "mirroring" the others, now share one
`causeChain` generator. Three byte-identical `isErrnoException` type guards
(uninstall.ts, marketplace/remove.ts, enable-disable.ts) are one definition in
`shared/errors.ts`. `errorMessageOf` in reconcile/apply.ts was a fourth verbatim
copy of `errorMessage`. None of these was visible while the third copy was
reachable only through a `__test_` export.

**The payoff this item was named for is NOT unlocked, and the seams were not
what blocked it.** Measured after the sweep:

| Configuration | Findings |
|---|---|
| `production: true`, at this item's filing | 288 |
| `production: true`, now | 94 unused exports + 2 unused files |
| `production: false` + `includeEntryExports: true` (shipping) | 0 |

So the 27 seams were roughly a fifth of the gap. The remaining ~94 are the
item's OTHER population -- ordinary internal helpers exported so a test can
reach them, spread thin (the worst file contributes one). That is the ~84-site
decision pass the item explicitly warns must not be done mechanically, and it
is what still stands between here and `production: true`.

**Status 2026-08-18: 27 seams down to 24; `reinstall.ts` went 5 to 2.**

One pass on the `defaults-enabled` branch, applying the item's own (a)/(b) rule
rather than sweeping. All three were outcome (a) -- the code was a coherent unit
sitting in the wrong module, and moving it gave it a public interface for free:

- `errorWithManualRecovery` and `findManualRecoveryError` were declared in
  `reinstall.ts` but are the `ManualRecoveryError` PROTOCOL: three bridges throw
  the class and the notify renderer reads it. Both moved to `shared/errors.ts`
  beside the class, and their ten tests moved to `test/shared/errors.test.ts`
  against the public interface.
- `clonePluginRecord` moved to `persistence/state-io.ts`, beside the
  `PLUGIN_INSTALL_RECORD_SCHEMA` it copies field by field. Its own comment warns
  that a forgotten key vanishes silently; the point of the move is that the
  schema and the enumeration are now adjacent, so whoever adds a field sees the
  clone that must copy it. Its two tests moved to `test/persistence/`.

The move surfaced something the seam had been hiding. THREE separate depth-5
`Error.cause` walkers existed -- `causeChainTrailer` in `errors.ts`,
`collectManualRecoveryLeaks` in `notify.ts`, and `findManualRecoveryError` in
`reinstall.ts` -- each declaring its own `MAX_DEPTH = 5` and each documenting
itself as "mirroring" the others. That is a contract maintained by comment
across three modules. They now share one `causeChain` generator and one
`CAUSE_CHAIN_MAX_DEPTH`, with the walkers differing only in their predicate.
Worth noting as evidence for the item's thesis: the duplication was invisible
while the third copy was reachable only through a `__test_` seam.

What is left, by concentration: `event-router.ts` 6, `install.ts` 4, then
`apply.ts` / `reinstall.ts` / `marketplace/update.ts` / `settle.ts` /
`registry.ts` at 2 each, and five files at 1. The `event-router.ts` six are
`_*ForTest` state accessors, which is the dependency-injection half rather than
the re-export half.

`reinstall.ts`'s remaining two -- `outcomeToPluginMessage` and
`renderReinstallPartitionAndNotify` -- are a single outcome-(a) move that was
scoped OUT of this pass deliberately: `outcomeToPluginMessage` pulls
`narrowReasons`, `narrowReason` and `reinstalledRowFromOutcome` with it, and the
whole family belongs in `reinstall.messaging.ts`. No cycle blocks it
(`reinstall.ts` already imports that module and nothing points back), so it is
ready to pick up as its own change.

**Status 2026-08-17: the type-leak half is done; the seams remain.**

All ten `private-type-leak` suppressions that cited this item are gone,
and no code references FLOW-09 any more. They came off four different
ways, and the split is the useful part of the record:

- Two were not a seam problem at all. `list.ts` re-exported
  `narrowProbeError` / `narrowListFailReason` to reach a ladder that
  `shared/probe-classifiers.ts` already exports publicly and already has
  a test file for. The tests moved to that file; the seams went.
- Two were a type in the wrong module. `EntityErrorRow` is a message-row
  shape and now lives beside `InstallMsg` in `install.messaging.ts`.
- One was a redundant alias. `reinstall.ts`'s `PluginRecord` duplicated
  `PluginInstallRecord`, already exported by `persistence/state-io.ts`.
- Five were contracts that were private for no reason. `HookExecutor`,
  `OrphanProbes`, `RefreshOneArgs`, `RefreshSnapshot`, `ScopeReadResult`
  and `FilterBucket` are the parameter and return types of functions the
  module already exports. A type you cannot name is not injectable, so
  exporting the contract is the honest shape.

What is NOT done is the thing this item is actually named after. The
`__test_`-prefixed re-exports and the `_set*ForTest` module-global
mutators still exist in `install.ts`, `update.ts`, `apply.ts`,
`list.ts`, `dispatch.ts` and `registry.ts`. They no longer leak private
types, so fallow is quiet about them, which makes this item HARDER to
find rather than closed. `registry.ts` alone carries eight seams.

The remaining work is dependency injection proper: pass the executor,
the probe bundle and the spawn function in, after which the seams
disappear rather than moving. Note `__test_availableRowMessage` is
different in kind -- it feeds a real cross-surface drift guard in
`test/orchestrators/edge-deps.test.ts`, so it wants a public contract,
not deletion.

**Update 2026-08-18: the "fallow is quiet about them" claim above is only
half true, and the half that is false matters.**

Measured with three planted probes under the committed config:

| probe | shape | verdict |
| --- | --- | --- |
| exported, referenced by nothing | orphan | REPORTED |
| exported, referenced only by a module-PRIVATE function | internal-only | REPORTED |
| exported, named in an EXPORTED function's signature | contract | not reported |

So `unused-types` (default severity `error`, active) does catch an export
whose only consumer is its own file -- row 2 is exactly the shape this item
worried was invisible. `ignoreExportsUsedInFile` defaults to `false`
("suppress nothing"), not true. What fallow does NOT flag is row 3, and that
is correct rather than a hole: a type named in an exported signature is
genuinely public API, because a caller needs the name to call the function.

The consequence for this item: a seam is invisible to fallow only while it is
reachable through an exported signature. That makes the fix directional --
narrow the signature and the type goes private as a side effect, with no
suppression and no new gate. `runInstallLedger` is the worked example: it
returned its mutable `InstallCtx` scratchpad (25 fields, 11 mutable, including
the four rollback prep handles and a live `stateSnapshot`), which is what
forced the export. Returning a readonly `InstallLedgerSummary` projection of
the four fields that actually cross the module boundary made `InstallCtx`
module-private again (PR #132).

An export-surface pin test was considered and rejected: it would restate what
`unused-types` already enforces for rows 1-2 and cannot judge row 3.


Filed 2026-08-16 alongside the routing-state test repointing (quick task
260816-qov).

CONVENTIONS.md now states the principle: tests are written against the public
interface; pressure to reach inside is signal that a module wants to exist; and
exporting inner code for a test is the anti-pattern that relieves the pressure
without doing the design work.

Roughly 84 internal helpers are currently exported only so a test can reach
them, plus roughly 39 explicit test seams (`_setSpawnForTest`,
`_resetSpawnForTest`, `_setDispatchIdGeneratorForTest` and the like).

**This is NOT an item to perform 84 extractions.** Each site is a decision with
two legitimate outcomes:

  (a) the inner code is a semantically coherent unit -> promote it to a module
      with its own public interface and its own test; or
  (b) it is not -> delete the export and rewrite the test against the public
      interface.

Outcome (b) is a real and expected result, not a failure to extract. An attempt
that mechanically converted all 84 into modules would be applying the principle
wrongly and would leave the codebase worse -- 84 modules that exist only because
a test asked for them are the same defect in a new shape.

For the ~39 seams the answer is dependency injection, which is the same
principle rather than an exception: pass the dependency in, and it becomes part
of the public interface the test legitimately exercises. Relocating the state
holder does not help -- `routing-state.ts` is the proof, since production still
never calls the setter.

**The measured payoff, which is the actual reason to do this.** These exports
are precisely why `production: true` was unusable, because it flags every
test-only export as dead:

| Configuration | Findings |
|---|---|
| `production: true` | 288 |
| `production: false` + `includeEntryExports: true` (shipping) | 154 |
| Exclusively an artifact of the difference | 196 |

Applied fully there would be no test-only exports left, so `production: true`
becomes viable and yields genuine orphan-file and unused-export detection
WITHOUT the `includeEntryExports` workaround.

Distinct from FLOW-08: that one is dead re-export lines in the bridge barrels,
a different cause with a different fix.

## ~~FLOW-10: duplication is gated by one repo-wide percentage and nothing else~~ -- CLOSED

Closed again 2026-10-05 by quick task 261005-la5. Failing the Lint
workflow's `fallow-audit` job on a `warn` verdict is the intended policy,
because a warning must fail every check. A pull request that introduces a
clone group fails CI on purpose, so nothing is left to track.

Reopened 2026-10-05 by quick task 261005-jdx: a warning now fails every
check. The Lint workflow's `fallow-audit` job fails on a `warn` verdict, so
a pull request that introduces a clone group fails CI. The 3% threshold in
`npm run fallow` is unchanged.

Closed 2026-08-17 as accepted, same day it was filed. Up to 3% duplication
is the deliberate posture: `duplicates.threshold` is the gate, one
whole-repo percentage, and the headroom between the current 2.1% and
that ceiling is budget rather than leak. Audit's warn-not-fail verdict
on introduced duplication is consistent with that and needs no change.

Reopen only if the intent changes, i.e. if introduced clones should be
blocked independently of the repo-wide total. Original report follows.

Filed 2026-08-17 while measuring the audit job's real behaviour on PR #132.

`fallow audit` reports introduced duplication but does not fail on it. The
verdict is `warn` and the exit code is 0, and this holds under BOTH gate
modes -- `--gate all` was measured exiting 0 on a branch carrying 3
introduced and 26 inherited clone groups, exactly as `new-only` did. So the
PR-time job contributes attribution, not enforcement, for this one class.

That leaves `duplicates.threshold` in `npm run fallow` as the only real
duplication gate, and it is a whole-repo percentage. The repository sits at
2.1% against a threshold of 3, so roughly 0.9 points of headroom can be
spent by any pull request without either job objecting. At the current
62,170 analysed lines that is on the order of 500 duplicated lines.

This is the direct consequence of raising the threshold from 2.2 to 3
earlier on the same branch, which was the right call at the time: 2.2 was
set against a tree that had just been cleaned and left no room to work.
The question is whether the headroom should be ratcheted back down as the
number settles, or whether a percentage is simply the wrong instrument and
introduced-clone-count wants its own gate.

Not urgent. It is a slow leak, not a hole -- but it is invisible until
someone reads the exit code rather than the red `✗ 1,321 lines (2.1%)`
line, which prints on a passing run.

Code seams: `.fallowrc.json` (`duplicates.threshold`), `package.json`
(`npm run fallow`), `.github/workflows/lint.yml` (`fallow-audit`).

## ~~FLOW-11: PR annotations are capped below the finding count~~ -- CLOSED (not as first attempted)

Closed 2026-08-17, but NOT the way this item proposed. The premise was
partly wrong and the proposed fix does not work.

The premise: the job log was said to be the only uncapped view. It is
not. The action runs a `Job summary` step in addition to the annotation
step, on every run, independent of `format`:

```text
Emit inline annotations -> rendered via native github-annotations
Job summary             -> rendered via native github-summary
```

So a complete, uncapped report already renders on the run page. The
10-per-type-per-step ceiling only ever truncated the INLINE markers on
the diff, which is a presentation limit rather than lost data.

The proposed fix: `sarif: true` was tried and reverted the same day. It
fails the job outright, and not for want of permission --
`security-events: write` was granted at job scope and the audit's own
verdict was `warn`:

```text
##[error]The CodeQL Action does not support uploading multiple SARIF runs
with the same category. Please update your workflow to upload a single
run per category.
```

Fallow emits one SARIF run per analysis (dead-code, health, dupes,
styling) under a single `fallow` category, and Code Scanning stopped
combining those in July 2025. That is inside the action's SARIF
generation, so no workflow-level setting reaches it. Reopen only if the
action starts emitting one run per category, and note the fork caveat
still stands: forks never get `security-events: write`, so a
SARIF-only reporting path would go dark on fork pull requests, which
log-based annotations do not.

Original report follows.

Filed 2026-08-17 from the first `fallow-rs/fallow@v3` run on PR #132.

The audit job reports through `--format github-annotations`, which emits
log-based `::warning` lines the runner turns into inline markers. The format
was chosen because it renders on fork pull requests without a write token,
unlike the PR-comment and review formats. That reasoning still holds.

The limit is GitHub's, and the action states it in the job log:

```text
##[notice]fallow emitted 8 annotations; GitHub shows at most 10 per type per step
```

Eight is under the cap, so nothing was lost on that run. But the count
scales with the diff, and a hand-rolled whole-repo variant of the same
command emitted 59 locally. A larger pull request will cross 10 silently.
Findings on lines outside the diff also fall back to the check summary
rather than rendering inline.

Two ways out, neither taken. The action exposes `sarif: true`, which
uploads to GitHub Code Scanning -- free on public repositories, no
per-step cap, findings persist across runs -- at the cost of a
`security-events: write` permission. Or `github-summary`, which renders the
full markdown report in the job summary and also survives fork pull
requests without a token.

The job log always carries the complete list, so nothing is unreachable
today; it is a discoverability ceiling, not a data loss.

Code seams: `.github/workflows/lint.yml` (`fallow-audit`).

## MRO-01: mode-aware structured output via `ctx.mode` and `pi.appendEntry` — CLOSED

Closed 2026-10-10. Surfaced during the 2026-08-10 competitive analysis of
`@nklisch/pi-plugins` (`docs/competitive-analysis/pi-plugins.md`,
recommendation #11).

The extension reads `ctx.mode` and selects exactly one transport. In
`tui`/`print`, it uses `ctx.ui.notify`. Pi keeps print notifications silent,
so scripts use `--mode json`. In `json`/`rpc`, the JSON strategy uses
`pi.appendEntry` to emit versioned custom `claude-plugin` entries. Pi owns
the event framing. The extension never writes directly to stdout/stderr.

The earlier claim that JSON and RPC receive the same human notification
string was incorrect. These modes receive structured payloads. The earlier
proposal to emit structured output alongside `notify`, or to use print
stdout, was also incorrect. Transport selection is exclusive. RPC
front-ends render the entries, including device-flow instructions.

The [JSON output guide](../docs/json-output.md) documents every payload kind,
field, compatibility rule, command verdict, and delivery limitation.
[Real-runtime tests](../test/e2e/pi-json-output.test.ts) passed on Pi
0.87.1 and exact 0.86.1, including startup stream absence, RPC `get_entries`,
and slash-only persistence timing. The executed commands and results are in
[the runtime summary](phases/07-mode-refusals-real-pi-verification-and-docs/07-03-SUMMARY.md#verification-evidence).

<!--
Pruned 2026-09-09: shipped under workflows-detection and workflows-replay, one
half each -- the mechanical fix under workflows-detection (PR #154, 2026-08-29),
and the bridge itself under workflows-replay, which re-landed it on this branch.
- "`workflows` component kind -- mechanical fix shipped, bridge planned"
  -> closed by WFLW-01..04, WBRG-01..04, WNAM-01..06, WPTH-01..05,
  WLIF-01..06, WDEP-01..04, WVAL-01..03 and WDOC-01..03 (the bridge modules
  under bridges/workflows/, the admission module domain/workflow-script.ts,
  and the published contract docs/workflows-compatibility.md).
-->


## PSRC-01: two real Claude Code plugin-source kinds unresolved (`npm`, `archive`)

**Reviewed 2026-12-13** (backlog review). Still open. Claude Code documents seven source kinds (docs read 2026-12-13): beside `npm` and `archive` it has `command`, a marketplace-declared command that installs the plugin after the user accepts it, which this entry does not cover. The resolver named below is now `domain/plugin-resolver.ts`. In the field, `@nklisch/pi-plugins` removed its npm sources in v0.5.0, and `@anthara/pi-claude` ships npm (install scripts off, sha512 checked), archive (pinned `sha256`), and command sources with stored consent. See `docs/competitive-analysis/anthara-pi-claude.md`.

Surfaced 2026-08-13 auditing Claude Code's official plugin-marketplace docs
against `domain/source.ts` and `domain/resolver.ts`.

**`npm`**: Claude Code's documented shape --
`{source: "npm", package, version?, registry?}`, installed via `npm install`
-- matches our own `NpmSource` interface field-for-field. We parse and list
it, but the resolver hard-rejects it: `unsupported source kind: npm`. This is
the same gap recommendation #5 in `docs/competitive-analysis/pi-plugins.md`
names ("npm plugin sources... removes our one unsupported plugin-source
kind") -- confirmed here as real Claude Code parity, not a competitor-only
convenience.

**`archive`**: a second, genuinely distinct Claude Code source kind --
`{source: "archive", url, sha256?}`, a zip archive downloaded over HTTPS,
"works without git or npm on the user's machine," requires Claude Code
v2.1.224+. `domain/source.ts`'s `ParsedSource` union (`PathSource |
GitHubSource | UrlSource | GitSubdirSource | NpmSource | UnknownSource`) has
no representation for it at all -- not even a recognized-but-unsupported case
in `parseKindObjectSource`'s switch, so an `archive`-sourced entry falls
through to `unknown` today. Neither `@nklisch/pi-plugins` nor this project
implements it; their own TAR-reader hardening is npm-tarball-specific and
does not cover Claude's zip-based `archive` format either.

Direction for later: `npm` needs resolver-side materialization (packument
fetch, tarball fetch, verify, extract -- the acquisition mechanics
`@nklisch/pi-plugins` already built, minus the SHA-512 absolutism their own
backlog flags as harmful -- see the cautions in `pi-plugins.md`). `archive`
needs a new `ArchiveSource` variant in `ParsedSource` plus a
zip-download-and-extract materialization path, likely sharing
containment/hardening concerns with whatever npm-tarball work lands first
(path traversal, symlink escapes, decompression bombs -- the same class of
hazard `@nklisch/pi-plugins`' `tar-reader.ts` defends against, for a
different archive format).

Code seams: `domain/source.ts` (`ParsedSource` union, `parsePluginSource`),
`domain/resolver.ts` (source-kind dispatch), `orchestrators/plugin/clone-cache.ts`
(the only existing acquisition seam, currently git-only).

## ~~PKGDEP-01: no auto-install of a plugin's own Node.js/Bun dependencies~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 9 (PR #289, PKD-01 to PKD-03). Disposition: fixed. Install and update run the plugin's npm or bun install from its lockfile, with Claude Code's lockfile check (D-PL9-01 to D-PL9-22). Leftovers: PKGDEP-02, PKGDEP-03, PKGDEP-04.


Surfaced 2026-08-13 auditing Claude Code's plugins-reference docs
(`code.claude.com/docs/en/plugins-reference`, "Node.js package
dependencies"). When a plugin's own root ships a `package.json` plus a
supported lockfile (`bun.lock`, `bun.lockb`, `npm-shrinkwrap.json`, or
`package-lock.json`), Claude Code runs a frozen-resolution, `--ignore-scripts`,
60-second-bounded install (`npm ci --ignore-scripts` or `bun install
--frozen-lockfile --ignore-scripts`) into the cached copy at install time,
update time, and at session start on a fresh machine, so the plugin's own
hooks and MCP servers can load their dependencies. A failed or skipped
install never blocks the plugin; a `package.json` with no recognized
lockfile is skipped silently.

We have no equivalent anywhere in the codebase (confirmed by grep -- zero
hits for lockfile names or `--ignore-scripts`/`--frozen-lockfile`). A plugin
that bundles its own npm dependencies installs today with hooks or MCP
servers that fail at runtime on an unresolved `node_modules`, with no
diagnostic pointing at the real cause.

Direction for later: a new phase in the install/update ledger (or a step
inside the existing skills/commands/agents/hooks/mcp five-phase sequence)
that detects `<pluginRoot>/package.json` + a recognized lockfile and runs the
matching frozen, no-lifecycle-scripts install into the staged copy, mirroring
Claude Code's exact lockfile-priority order and timeout. Failure should
degrade (warning-level note), never block the install.

Code seams: `transaction/phase-ledger.ts` (the 5-phase ledger pattern),
`orchestrators/plugin/install.ts` / `update.ts` (ledger composition),
`shared/notify.ts` (a new closed-set reason for a skipped/failed dependency
install).

## ~~DFEN-01: `defaultEnabled` manifest field unsupported~~ -- CLOSED

**CLOSED 2026-08-19** by `8992d850` ("feat: honor defaultEnabled so a plugin
can install disabled", #130). Found stale on 2026-09-07 during the same backlog
triage sweep that closed [WFLW-01], and missed by the same later edit
(`9abdf9e4`, #160, 2026-09-01).

`defaultEnabled` now threads through ten files: `domain/components/plugin.ts`,
`domain/resolver.ts`, `orchestrators/plugin/install.ts`,
`orchestrators/plugin/install.messaging.ts`, `orchestrators/types.ts`,
`orchestrators/reconcile/apply.ts`,
`orchestrators/reconcile/apply-outcomes.ts`,
`edge/handlers/plugin/install.ts`, `shared/notify.ts` and
`shared/notify-reasons.ts`.

Two details are worth recording, because both go past what this entry asked
for:

- **The precedence rule shipped whole.** `resolveDefaultEnabled(entry,
  manifest)` (`domain/resolver.ts:751`) lets the marketplace entry win when it
  carries a boolean and falls back to the manifest otherwise, which is the rule
  this entry named. Above both, an explicit user `enabled` declaration wins in
  either direction and is never overwritten
  (`install.ts::readDeclaredEnabled`) -- the equivalent of Claude Code's
  `enabledPlugins` override.
- **The resolved value is non-optional** on the materializable arms
  (`domain/resolver.ts:201`, DFEN-02 / DFEN-03), so no consumer re-derives the
  rule behind a `?? true` fallback. `list` and `info` also predict the outcome
  through one shared `rowClaimsInstallDisabled` (DFEN-04 / DFEN-05, OUT-02 /
  OUT-03), so the two surfaces cannot answer it differently. This entry asked
  for neither.

Original report follows.

Surfaced 2026-08-13 auditing Claude Code's plugins-reference docs. A
`plugin.json` (or marketplace entry, which takes precedence) can set
`defaultEnabled: false` (requires Claude Code v2.1.154+) so a plugin installs
in a disabled state until the user explicitly turns it on -- intended for
plugins that add cost or scope a user should opt into. Two things override it
when present: an existing `enabledPlugins` setting for the plugin, and a
dependency requirement from another active plugin.

We have no representation of this field anywhere (confirmed by grep). Every
plugin we install is enabled by default with no way for a plugin author to
request otherwise, and no field carries the marketplace-entry override
precedence rule either.

Direction for later: read `defaultEnabled` from the manifest
(marketplace entry wins per Claude's precedence rule) at install time, and
thread it into the same state-write the install ledger already performs for
the `enabled` flag -- this is a small, self-contained resolver + install-ledger
change with no new component-kind or bridge involved.

Code seams: `domain/components/plugin.ts` (schema field), `domain/resolver.ts`
(read + surface the value), `orchestrators/plugin/install.ts` (state write),
`persistence/state-io.ts` (the `enabled` flag this would set the initial
value of).

## ~~AUTOUP-01: autoupdate is a manual-trigger flag, not a background update~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 8 (PR #288, AUP-01 to AUP-03). Disposition: fixed. After the first message in a `tui` runtime, a background pass updates each autoupdate marketplace, with Claude Code's opt-outs and notice (D-PL8-01 to D-PL8-26). Leftovers: AUTOUP-02.


Surfaced 2026-08-13 comparing our `marketplace autoupdate`/`noautoupdate`
against Claude Code's own autoupdate model (`code.claude.com/docs/en/
discover-plugins#configure-auto-updates`) and the parallel design pattern
already named in `docs/competitive-analysis/pi-plugins.md` ("Update
discovery, notices, and staged updates" -- `@nklisch/pi-plugins` built a
lease-based background coordinator toward the same end).

Claude Code's real behavior: after a session starts, with a random delay of
up to ten minutes (so the running session keeps using what it loaded at
launch), Claude Code refreshes the marketplace catalog AND updates installed
plugins to their latest versions on disk, unattended -- no command, no
prompt. If anything updated, the user sees a passive notification offering
`/reload-plugins`; otherwise the new versions are just there on next launch.
The default is kind-aware: official Anthropic marketplaces have autoupdate
on by default, third-party and local-dev marketplaces have it off by
default. `DISABLE_AUTOUPDATER` / `FORCE_AUTOUPDATE_PLUGINS=1` let an
operator decouple "update the Claude Code binary" from "update plugins."

Ours is a different mechanism wearing the same name. `marketplace
autoupdate` / `noautoupdate` (`orchestrators/marketplace/autoupdate.ts`)
only flips a per-marketplace boolean in `claude-plugins.json`. That flag is
read in exactly one place (`orchestrators/marketplace/update.ts:508,542,978`)
to decide whether an explicitly user-run `marketplace update <name>` also
cascades into updating that marketplace's installed plugins, or only
refreshes the manifest. Nothing runs on a timer, nothing runs unattended,
and neither `session_start` nor `resources_discover` in `index.ts` triggers
any refresh-and-update sweep -- confirmed by grep, and by reading both
lifecycle handlers directly. The flag governs cascade SCOPE of a manual
command, not automaticity.

Direction for later: a real background sweep is a genuinely new capability,
not a rename of the existing flag. Open design questions before scoping a
plan: (1) a bare `setTimeout` from `session_start` is enough to get
"jittered delay after startup" -- Pi extensions are long-lived JS in the
host process, no special API needed -- but the sweep would then contend for
the SAME `withLockedStateTransaction` lock (`retries: 0`, not re-entrant)
that a concurrently-typed `/claude:plugin` command holds, which Claude
Code's single-process model doesn't have to reason about; (2) NFR-2's
"never propagate past resources_discover/session_start" boundary discipline
would need to extend to whatever fires the background sweep; (3) our
architecture has no "official marketplace" concept to hang a kind-aware
default off of -- the on-by-default / off-by-default split may not port
directly and needs its own decision; (4) the passive
"updated -- run /reload-plugins" notification is close to what `pending`
already renders network-free, but this would be the first NOTIFICATION
that fires with no user-issued command behind it at all.

Code seams: `orchestrators/marketplace/autoupdate.ts` (the existing flag,
kept as the per-marketplace opt-in surface), `orchestrators/marketplace/update.ts`
(the cascade logic to reuse, currently manual-trigger only), `index.ts`
(`session_start` / `resources_discover` -- candidate trigger sites),
`transaction/with-state-guard.ts` (the lock a background sweep would need to
coordinate with foreground commands around), `shared/notify.ts` (a new
notification shape for an update that fired with no command behind it).

## ~~MIGR-01: replace field-level backward-compat migration with a staleness gate~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: already done by the new-backwards-compatibility milestone (0.24.0, #353). The field-level migrations are gone, with `persistence/migrate.ts` and `migrate-config.ts`. `state.json` carries one generation (`STATE_SCHEMA_VERSION`, GEN-01). A scope of another generation is skipped at load with one warning and refused by every command except reset, help, and reload (GEN-02, GEN-03), and `/claude:plugin reset` rebuilds it from the config (D-NBC-01, D-NBC-07). D-NBC-06 guards a load that has no `claude-plugins.json`. Original report follows.

Surfaced 2026-08-13 spiking whether `state.json` and `claude-plugins.json`
still need per-field backward-compat migration now that a desired-state
config file exists to rebuild from, and the project has few enough users
that a forced resync on upgrade is an acceptable cost. Full investigation,
prototype, and requirements: `.claude/skills/spike-findings-pi-claude-marketplace/`
(3 spikes: `installed-record-backcompat-audit` VALIDATED,
`config-file-backcompat-audit` PARTIAL, `force-reinstall-on-version-mismatch`
PARTIAL).

**The finding, in short:** `persistence/migrate.ts` (283 prod / 529 test
LOC -- `state.json` field-fills for `manifestPath`/`marketplaceRoot`,
`resources.*` defaults, `enabled` default) is pure legacy-catchup with
zero overlap with the live install/add write paths, and
`STATE_VALIDATOR.Check()` on the RAW un-migrated JSON already fails on
every shape it exists to heal -- proven against the real, unmodified
validator in `sources/003-force-reinstall-on-version-mismatch/prototype.ts`.
No new version-stamp field is needed; the existing strict schema already
is the staleness detector, for both plugin- and marketplace-level records
in one check. `persistence/migrate-config.ts` (197 prod / 570 test LOC --
first-run `state.json` -> `claude-plugins.json` bootstrap) looks
structurally similar but is NOT free to delete: it is the only thing
stopping "config file absent" from being read as "uninstall everything"
by `reconcile/plan.ts`'s `buildUninstallBucket`. Net estimated impact if
implemented as designed: `migrate.ts` deleted outright; `migrate-config.ts`
deleted and replaced by a small (~10-20 LOC) loud-failure guard for the
one edge case (stale state + absent config) that must notify and refuse
rather than silently wipe or silently auto-migrate; `bridges/agents/marker.ts`'s
legacy marker constant and the scattered D-13 `autoupdate` scrub are
explicitly left alone (both provably inert / out of scope).

Direction for later: the guard's exact `notify()` wording and the recovery
command it should point users at (re-run install per plugin? a
`--rebuild-config-from-disk` escape hatch?) is unresolved -- an open design
question for planning, not answered by the spike.

Code seams: `persistence/migrate.ts` (delete), `persistence/migrate-config.ts`
(delete, replace call site), `persistence/state-io.ts` (`loadState`,
`STATE_SCHEMA.schemaVersion` union simplification), `orchestrators/reconcile/apply.ts`
(`migrateFirstRunConfig` call site, new loud-failure guard).

## ~~PDEP-01: `claude:plugin info` silently drops version-pinned plugin dependencies~~ -- CLOSED

**CLOSED 2026-10-26** at the plugin-lifecycle milestone start: already fixed. `info` parses dependencies with `parseDeclaredDependencies` and renders object entries with range and sha (`orchestrators/plugin/info.ts`), and dependencies are resolved and installed since #198 (8b6ac3bc). Original report follows.

Surfaced 2026-08-13 spiking whether Claude Code plugins support declaring
dependencies on other plugins and how this repo handles the field. Full
investigation, live prototype, and requirements:
`.claude/skills/spike-findings-pi-claude-marketplace/references/plugin-dependencies.md`
(2 spikes: `claude-plugin-dependency-spec` VALIDATED,
`pi-cm-dependency-behavior` PARTIAL).

**The finding, in short:** Claude Code's `plugin.json` `dependencies` field
accepts array elements in two shapes -- a bare string (plugin name) or an
object `{name, version, marketplace}` carrying a semver constraint --
confirmed against the official reference docs, not inferred. Upstream
auto-resolves and auto-installs these; this repo intentionally stays
opaque (no auto-resolution -- PI-13/PR-5, a standing scope decision, not
in question here). What IS a real defect: the "manual-install warning"
meant to compensate for the missing auto-resolution does not reliably
reach the user. `claude:plugin install` drops the note per D-19-01;
`claude:plugin list` only reads resolver notes for an `unavailable`
plugin, never an `installable` one; and `claude:plugin info` --
`orchestrators/plugin/info.ts`'s `normalizeDependencies()` -- filters the
`dependencies` array to `typeof d === "string"` only, silently dropping
every object-shaped (version-pinned) entry. Confirmed live against the
real resolver and `info` orchestrator
(`sources/005-pi-cm-dependency-behavior/prototype.ts`): an array of three
shapes (all-strings, mixed, all-objects) renders correctly, partially, and
not at all, respectively -- no crash, pure lost information. Net effect: a
plugin declaring a version-pinned dependency, the shape upstream documents
as the primary use case, is invisible to a pi-claude-marketplace user
through every command surface.

Direction for later: the minimum fix is narrow -- `normalizeDependencies`
should render object-shaped entries too (at minimum `name`, ideally
`name@version`) instead of filtering them out. Separate, still-open
question: whether the PI-13 note should also reappear on `install`/`list`
for an installable plugin, or whether `info` remains the intended sole
surface (in which case only the display fix is needed, but requirements
docs should say "discoverable via `info`" rather than implying a warning
appears at install time).

Code seams: `orchestrators/plugin/info.ts` (`normalizeDependencies`),
`domain/resolver.ts` (`resolveStrict`/`resolveLoose`, the PI-13 note-push
-- shape-agnostic, no change needed), `orchestrators/plugin/install.ts`
(D-19-01 drop site, if install-time surfacing is later decided),
`orchestrators/plugin/list.ts` (`sharedNarrowResolverNotes` scoping, if
list-time surfacing is later decided).

## ~~USRCFG-01: `userConfig` values that a user sets (declared defaults shipped)~~ -- CLOSED

**CLOSED 2026-12-28** by the milestone plugin-options (D-PO-01 to D-PO-08, D-PO1-01 to D-PO5-07). A user saves the values of a plugin's options with `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE` or with `install --config KEY=VALUE`, and `configure` with only the plugin lists the options. The values stand in the user scope: a secret in `claude-plugins.secrets.json`, every other value in `claude-plugins.json`. They belong to the plugin and the source of its marketplace (D-PO-06), and no command deletes them (D-PO-05). Hooks, MCP servers, skills, commands, and agents get them, and a secret reaches only the plugin's own command hooks and its MCP servers (D-PO4-04, D-PO5-01). See `docs/env-vars.md`, "Plugin options".

The points that step 2 had to settle:

- Content expands nothing in a value. Each start of a skill or command puts a mark in the place of a value, and the value goes in after the last step that reads the text (D-PO2-01, D-PO2-02).
- An MCP field that names `PI_CLAUDE_MARKETPLACE_OPTION_*` stays as written, so a server cannot read an option of another plugin there (D-PO1-05). Bash and hooks still inherit these variables (D-PG10-11), and none of them holds a secret (D-PO4-04).
- An option that is not set no longer makes a plugin partial. A record that release 0.24.0 left with only that reason reads as fully installed (D-PO3-01). `apply` still does not restage such a plugin. Skills, commands, and agents that hold a default as text, and a server that the release left out, need one `reinstall` (D-PO1-05, D-PO2-08), and `docs/env-vars.md` names the step.

What is left has entries of its own: the form in the terminal (OPTFORM-01), a command that deletes saved values (SECRETSCMD-01), and the gaps OPTENABLE-01, MCPOPTFALLBACK-01, and HOOKOPTFAIL-01. Out of scope: the options of a bundled `.mcpb` server (D-CF6-01) and of a channel, and the values that a user saved in Claude Code. PC-16 in `docs/competitive-analysis/pi-code.md` keeps the idea of copying those values with `import`.

The report below is wrong or out of date in these points. Secrets need no keychain: where there is none, Claude Code itself keeps them in `~/.claude/.credentials.json` (`docs/research/parity-gaps/core.md` W4). The values stand in the config files of the user and not in `state.json`. `sensitive` options are built. `userConfig` no longer makes a plugin partial. `@nklisch/pi-plugins` removed its implementation in v0.5.0, and `@anthara/pi-claude` has one (backlog review of 2026-12-13). The named code seams have moved.

Original report follows.

Surfaced 2026-08-13 reviewing `docs/competitive-analysis/` against
`.planning/BACKLOG.md` for coverage gaps, then researching Claude Code's
official `userConfig` spec and `@nklisch/pi-plugins`' implementation of it
directly.

Claude Code's `plugin.json` `userConfig` field lets a plugin declare
settings (`type`: string/number/boolean/directory/file, `title`,
`description`, `required`, `sensitive`, `default`, `min`/`max`, `multiple`)
that Claude Code prompts the user for at enable time, then substitutes as
`${user_config.KEY}` into skill/agent content, MCP/LSP server fields, and
hook commands (exec-form only -- shell-form hook/monitor commands reject the
substitution as of v2.1.207 to block injection; those read
`CLAUDE_PLUGIN_OPTION_<KEY>` from the environment instead). Non-sensitive
values store in `settings.json` under `pluginConfigs[<plugin-id>].options`
(user settings / `--settings` / managed policy only -- project settings are
explicitly excluded); sensitive values go to macOS Keychain or
`~/.claude/.credentials.json` (~2KB, shared with OAuth tokens).

We have no equivalent (confirmed by grep -- zero hits for `userConfig`
anywhere). A plugin declaring it downgrades to `partially-available` today,
treated as an unsupported component-kind field.

Pi itself provides no comparable primitive to build this on -- confirmed
against `@earendil-works/pi-coding-agent`'s docs and shipped types directly,
not inferred. `pi.registerFlag()` is ephemeral CLI-only; the provider
credential system (`interaction.prompt({type: "secret"})`,
`~/.pi/agent/auth.json`) is scoped to model-provider auth and not callable
by an arbitrary extension; `context.store` is scoped to `refreshModels()`'s
catalog cache; and `ctx.ui.input()` has no masked/secret mode. There is no
OS Keychain integration exposed to extensions at all.

`@nklisch/pi-plugins` (`docs/competitive-analysis/pi-plugins.md`) is the one
project in the field that implements `userConfig`, and it proves the shape
of the problem rather than solving it for us: they built their own schema
parser (`src/formats/claude/user-config-reader.ts`), their own masked-input
TUI component (`MaskedInputSurface` / `SensitiveValue`, built on raw
`pi-tui` primitives via `ctx.ui.custom()`, since Pi's own `ctx.ui.input()`
has no masking), and their own SQLite storage for non-sensitive values --
none of it drawn from a Pi-provided `userConfig` API, because none exists.
Their sensitive-value custody is unfinished even so:
`src/infrastructure/secrets/create-platform-secret-store.ts` returns
`createUnavailableSecretStore()` unconditionally on every platform at this
commit -- no Keychain, libsecret, or Credential Manager code shipped, and a
plugin requiring a sensitive value cannot activate on their own
implementation either (diagnostic: `SECRET_CUSTODY_UNAVAILABLE`).

Direction for later: non-sensitive subset first, matching both competitor
reports' own recommendation and the only part `@nklisch/pi-plugins` has
actually gotten working. Read the `userConfig` schema from `plugin.json`,
prompt-and-validate via `ctx.ui.input()`/`confirm()` dialogs at
install/enable time (no schema-driven form exists in Pi; validation is ours
to write), store plaintext values in `state.json` using the existing atomic
per-scope write path, and extend `shared/vars.ts`'s
`${CLAUDE_PLUGIN_DATA}`-style substitution to cover `${user_config.KEY}` /
`CLAUDE_PLUGIN_OPTION_<KEY>`. Explicitly scope out `sensitive: true` (would
require building OS-level secret custody from scratch -- a separate, much
larger piece of work with no Pi primitive and no working prior art to
borrow from, per the competitor's own unfinished attempt).

Code seams: `domain/components/plugin.ts` (`UNSUPPORTED_COMPONENT_FIELDS`
-- `userConfig` currently classified here), `domain/resolver.ts`
(component-kind handling), `shared/vars.ts` (substitution machinery to
extend), `persistence/state-io.ts` (storage location for non-sensitive
values), `orchestrators/plugin/install.ts` / `enable-disable.ts`
(prompt-at-install/enable touchpoints).

## ~~UDISP-01: uninstall deletes plugin data unconditionally, no `--keep-data` escape hatch~~ -- CLOSED

**CLOSED 2026-10-26** at the plugin-lifecycle milestone start: already fixed. `uninstall --keep-data` shipped with #198 (8b6ac3bc, DATA-01); scenario in `features/plugin/uninstall.feature`. Original report follows.

Surfaced 2026-08-13 from a competitive-analysis gap review
(`docs/competitive-analysis/pi-plugins.md` recommendation #1: "Uninstall
data disposition... the smallest change here... closes a real data-loss
path") -- initially framed against the competitor's own model (a required
`--keep-data`/`--delete-data` mutex pair), then re-checked directly against
Claude Code's own official behavior
(`code.claude.com/docs/en/plugins-reference`). The two differ, and upstream
is the one worth matching per this project's stated `/claude:plugin`
alignment goal.

**Claude Code's actual behavior**, read off the installed CLI v2.1.236 on
2026-09-09 rather than from docs prose:
`claude plugin uninstall|remove [options] <plugin>`.

| Flag | Description |
|---|---|
| `--keep-data` | Preserve the plugin's persistent data directory (`~/.claude/plugins/data/{id}/`) |
| `--prune` | Also remove auto-installed dependencies that are no longer needed (requires `-y` in non-interactive contexts) |
| `-s, --scope <scope>` | `user`, `project`, or `local` |
| `-y, --yes` | Skip the `--prune` confirmation prompt (required when stdin or stdout is not a TTY) |

There is no `--delete-data`. `-y` gates the `--prune` confirmation
specifically and has nothing to do with data deletion. The required mutex
pair this item was first framed against is the competitor's model, not
upstream's, and is the wrong one to copy.

**Our behavior today:** `orchestrators/plugin/uninstall.ts:429` -- `await
rm(dataDir, { recursive: true, force: true })` -- runs on every uninstall,
with no flag and no way to opt out. Confirmed by direct read, not inferred.

**Corrected 2026-09-09: the cross-scope check this entry prescribed solves
upstream's problem, not ours.** Upstream's data directory is global -- one
`~/.claude/plugins/data/{id}/` backs every scope -- so upstream has to ask
whether another scope still needs the directory before deleting it. Ours is
already partitioned per scope: `dataRoot` is
`<scopeRoot>/pi-claude-marketplace/data` (`persistence/locations.ts:165`).
A user-scope uninstall cannot reach project-scope data, so the cross-scope
data-loss case this entry used to describe cannot happen here. The
other-scope presence check is removed from the direction below, and the
reason is recorded here so it is not re-added from the same upstream
sentence. The item is cheaper than it was filed: the whole fix is the flag.

**The silent-delete claim is only half true.** The original text said
deletion is "scope-aware and silent -- no confirmation prompt for data
specifically". That describes the CLI. Upstream's interactive `/plugin`
interface shows the data directory size and prompts before deleting it. The
CLI deletes by default with no prompt.

**Resolution, decided 2026-09-09: match the CLI -- delete silently, with
`--keep-data` as the opt-out.** `uninstallPlugin()`
(`orchestrators/plugin/uninstall.ts`) has two callers: the interactive
`/claude:plugin uninstall` command, and `orchestrators/reconcile/apply.ts`'s
`applyPluginUninstalls()`, which fires non-interactively from
`resources_discover` / `session_start` whenever a plugin is dropped from
`claude-plugins.json`. The reconcile path has no command line, so it can
carry no flag. A promptless default is the only behavior both call sites
can share. Prompt-with-size would give one operation two behaviors
depending on which entry point reached it.

Direction for later: add an optional `--keep-data` flag to the interactive
command, matching upstream exactly. Do not add a delete flag; upstream has
none, and inventing one would copy the competitor's model instead. Delete
the data directory unless `--keep-data` was passed. No cross-scope check:
our data directories are already per scope, so there is nothing another
scope could still need. A GC sweep for orphaned `--keep-data`-retained data
directories is out of scope here -- keeping is opt-in under this model, not
a default-driven accumulation path, so it is a reasonable separate
follow-on item, not a blocker.

Code seams: `orchestrators/plugin/uninstall.ts` (the unconditional `rm()`
call, line 429), `persistence/locations.ts` (`dataRoot`, which establishes
the per-scope partition), `orchestrators/reconcile/apply.ts`
(`applyPluginUninstalls()`, the non-interactive call site),
`edge/handlers/plugin/uninstall.ts` (new `--keep-data` flag parsing),
`edge/args.ts` / `edge/flag-catalog.ts` (flag registration, drift-gated).

## ~~MCPSRC-01: MCP collision slot list has drifted behind pi-mcp-adapter~~ -- CLOSED

Closed 2026-10-03 by AFILE-05: a nine-source, later-wins walk of
pi-mcp-adapter 5's config sources, where only full definitions declare
and the refusal names the winning source.

Surfaced 2026-08-13 from the upstream release review covering
2026-08-05..2026-08-12 (pi 0.84.0-0.84.1, pi-subagents 0.41.0-0.47.1,
pi-mcp-adapter 2.21.0-2.23.0). The agent-plugin half is in-window; the
`.agents` half is older drift the same review turned up.

**The problem:** `MCP_COLLISION_SLOTS(cwd)`
(`bridges/mcp/collision-slots.ts:29`) returns four frozen paths and its
doc comment calls them "the four pi-mcp-adapter configuration paths".
Read against pi-mcp-adapter 2.23.0 `config.ts::getConfigSources()`, the
adapter reads six, plus a seventh source added in the review window:

```text
~/.config/mcp/mcp.json          checked
~/.agents/mcp.json              NOT CHECKED  (added 2.13.0, 2026-07-25)
~/.agents/mcp/mcp.json          NOT CHECKED  (added 2.13.0)
<agentDir>/mcp.json             checked
<cwd>/.mcp.json                 checked
<cwd>/.pi/mcp.json              checked
settings.agentPluginPaths ->    NOT CHECKED  (added 2.21.0, 2026-08-06)
  <plugin>/mcp.json
```

Verified by reading `config.ts` at tag v2.23.0, not from the changelog
prose. The `.agents` pair traces to upstream commit `084c56c`
("feat: discover global .agents MCP configs"), first tagged v2.13.0.

**Why the two halves differ in severity:** the `.agents` slots hold
VERBATIM server names -- the same namespace our bridge writes into, since
`bridges/mcp/stage.ts:220` takes `Object.keys(servers)` straight from the
Claude plugin with no prefixing. A user with `~/.agents/mcp.json`
declaring `github` who installs a Claude plugin also declaring `github`
gets no MC-4/RN-5 collision warning at all, and precedence silently
decides which one the adapter actually connects. That is the realistic
failure. The agent-plugin source is narrower: those names are normalized
to `<plugin>__<server>` by `formatAgentPluginServerName`
(`agent-plugin-loader.ts:250`), so colliding needs a Claude plugin to
declare a server literally named `foo__bar`. Real, but unlikely.

**Which side wins on collision:** `loadMcpConfig` ends with
`mergeConfigs(pluginConfig, config)`, and `mergeConfigs(base, next)` lets
`next` win -- so standard config, including the `<scopeRoot>/mcp.json` we
write, beats an agent-plugin entry. On an undetected collision OUR server
shadows the user's, which is the worse direction: the user's own
declaration disappears with no diagnostic from either side.

**Amended 2026-09-01** from the upstream release review covering
2026-08-24..2026-08-31, verified first-hand against the published
`pi-mcp-adapter@2.31.0` tarball. Two further defects, one of them worse than
the missing paths.

**Our precedence direction is inverted.** The paragraph above already records
that `mergeConfigs(base, next)` lets `next` win. It never connects that to our
own walk, which does the opposite:

```ts
if (!map.has(name)) {
  map.set(name, slotPath); // first-declarer wins
}
```

(`bridges/mcp/collision-slots.ts:79`; the tuple's doc comment at line 21 also
states "Order is FIRST-DECLARER-WINS".)

`loadMcpConfig` folds sources in order through `mergeServerMaps(base, next)`,
which builds `{...base}` and lets `next` overwrite, and its own conflict
reporter names `sources[sources.length - 1]` as the winner (`config.ts:410`).
Last source wins. So `<cwd>/.pi/mcp.json` is the HIGHEST-precedence slot, not
the lowest, and every cross-slot collision we report names the wrong owning
file. The frozen tuple order is a reviewed contract, so the fix is a
deliberate reorder plus a comment rewrite plus a snapshot update -- not a
one-line flip.

**Two server sources are not files at all.** pi-mcp-adapter 2.27.0 added two
registration paths no file walk can reach:

- `registerMcpServer({pi, name, definition})` -- session-scoped, in-memory,
  never persisted. It checks duplicates against the merged file config, so it
  shares our namespace and fails closed with
  `MCP server "x" is already registered` once we have written that name. Read
  at changelog and export level only; the runtime map was not read in source.
- `pi.mcp` package manifest entries, loaded outside `getConfigSources()` and
  merged as the LOWEST-precedence base --
  `mergeConfigs({mcpServers: packageServers}, mergeConfigs(pluginConfig, config))`
  (`config.ts:335`). Anything we write silently overrides them. Confirmed in
  source.

**A third direction, now available.** 2.28.0 published `./config` and
`./metadata-cache` as package subpath exports (confirmed in
`package.json#exports` at 2.31.0). `dist/config.d.ts` exports
`getConfigDiscoveryPaths()`, `loadMcpConfig()`, and `getServerProvenance()`
returning `Map<string, ServerProvenance>`. `getServerProvenance()` answers our
exact question -- who owns this name -- and would make both the path drift and
the precedence inversion structurally impossible. The cost is that
pi-mcp-adapter becomes a real dependency, which it currently is not. That is a
scope decision, not a mechanical swap.

Direction for later: extend the slot tuple with the two `.agents` paths
and re-word the MC-4/RN-5 contract comment away from "four". The
agent-plugin source is a separate and harder question -- its paths are
not fixed, they come from `settings.agentPluginPaths` inside whichever
config slot declares it, so enumerating them means reading `settings`
across slots first and then resolving each plugin's own `mcp.json`. Worth
deciding whether that is in scope for collision detection at all, or
whether MC-4 should explicitly document agent-plugin servers as out of
contract. Do NOT silently widen the tuple without also updating the user
contract text -- the array is frozen and snapshot-tested precisely so the
slot order and membership are a deliberate, reviewed change.

Code seams: `bridges/mcp/collision-slots.ts` (`MCP_COLLISION_SLOTS`, the
frozen tuple and its doc comment; `loadEffectiveServerNames`'s
first-declarer-wins walk), `bridges/mcp/stage.ts`
(`assertNoMcpCollisions` call site, ~line 224), plus the snapshot test
that locks the slot order, and the RN-5 user-contract wording wherever it
enumerates the slots.

## ~~ENVDOC-01: `docs/env-vars.md` has drifted behind two upstreams~~ -- CLOSED

Closed 2026-10-09 by ADOC-01 in the `mcp-4` milestone. `docs/env-vars.md`
now re-anchors the "MCP runtime env inheritance" section to pi-mcp-adapter
5.2.0, around `resolveCommandSecret` and its `!` and `!!` rules, and gives
`AI_AGENT` a pi-only row with no spawn-order caveat.

Surfaced 2026-08-13 from the same upstream release review that produced
[MCPSRC-01]. Two independent staleness points, both in `docs/env-vars.md`,
both small enough for one `/gsd-quick` pass over the file.

**Point 1 -- the pi-mcp-adapter anchor is 13 minor versions old.** The
"MCP runtime env inheritance" subsection (`docs/env-vars.md:151`) opens
with "behavior verified against 2.10.0". Current upstream is 2.31.0.

**Corrected 2026-09-01: the claim below was NOT still correct, and was
already wrong on the day this entry was written.** The original text read
"the CLAIM is still correct: `server-manager.ts::resolveEnv` at v2.23.0
still builds `{...process.env, ...interpolated(config.env)}`". It does
not. `resolveEnv` (`server-manager.ts:1306` at 2.31.0) calls
`resolveCommandSecretsRecord`, which routes every value through
`resolveCommandSecret` -- and a value beginning with a single `!` is
EXECUTED as a shell command. That landed in 2.15.0 (2026-07-25), three
weeks BEFORE the 2.23.0 reading this entry claimed. Verified first-hand
against the published 2.31.0 tarball, not from changelog prose.

So the doc is not merely under-anchored; its divergence text describes
behavior the adapter has not had since 2.15.0. Re-anchor to 2.31.0 and
rewrite the subsection around `resolveCommandSecretsRecord`, the `!` /
`!!` marker contract, and the `literalEnv` opt-out (the signature became
`resolveEnv(env, serverName, literalEnv = false)` in 2.21.0). The
behavioral question the opt-out raises stays in [ENVLIT-01]; the one the
`!` marker raises is filed as [MENVX-01]. Keep this entry to doc accuracy.

**Point 2 -- `AI_AGENT=pi` has no row in the overview matrix.** pi 0.84.0
added it (#7493). It is set as `process.env.AI_AGENT = "pi"` at the top of
`packages/coding-agent/src/cli.ts` and `rpc-entry.ts` -- on the Pi process
itself, at startup, before any extension code runs. It therefore reaches
every surface the matrix documents purely by inheritance, with no work
from us: bash children, both hook lanes (both spread `...process.env`),
and MCP servers (pi-mcp-adapter's `resolveEnv` seeds from
`{...process.env}`). No Claude Code equivalent exists, so it belongs in
the matrix the same way `CLAUDE_SESSION_ID` and
`PI_CLAUDE_MARKETPLACE_PATH` do (rows at `docs/env-vars.md:29-30`), with
`--` in the Claude Code column.

One real difference from those two pi-only rows, worth getting right in
the footnote rather than copying theirs verbatim: `AI_AGENT` is set at
process start, so it carries NO spawn-order caveat. The `‡` footnote
exists because our session vars are set in the `session_start` handler and
so miss servers spawned before it runs. `AI_AGENT` cannot miss anything.

Code seams: `docs/env-vars.md` (overview matrix at lines 19-31 and its
footnote list at 33-35; per-surface tables; the "MCP runtime env
inheritance" subsection at 151). Documentation only -- no extension source
changes, since we neither set nor consume `AI_AGENT`.

Source for the rewrite (2026-10-07): the "Variables" section of
`docs/mcp-compatibility.md` states the current MCP variable rules.

## ~~ENVLIT-01: `literalEnv` opt-out is unevaluated for MCP env fidelity~~ -- CLOSED

Closed 2026-10-07 by AVAR-03 in the `mcp-4` milestone. The missing fact is now
known: Claude Code 2.1.291 expands `${VAR}` and `${VAR:-default}` in stdio
`env` values (all keys except `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA`).
Verdict: `literalEnv` is not used. `literalEnv: true` turns off the adapter's
runtime `${VAR}` expansion of `env`, and Claude's rule needs that expansion,
because this extension never writes a resolved environment value. The
install-time rewrite keeps `${VAR}` for the adapter and escapes the
adapter-only syntax instead. `docs/mcp-compatibility.md` section "Variables"
records the verdict.


Surfaced 2026-08-13 from the upstream release review. The doc-accuracy
half of this is [ENVDOC-01]; this item is the behavioral question, which
is genuinely open and needs a fact we do not currently have.

**What upstream added:** pi-mcp-adapter 2.21.0 added
`literalEnv?: boolean` to `ServerEntry`, consumed in
`server-manager.ts::resolveEnv` as an early return:

```text
if (literalEnv) return env ? { ...resolved, ...env } : resolved;
```

It skips `resolveCommandSecretsRecord` entirely while still inheriting
`process.env`. Upstream uses it for Agent Plugin env rules, where declared
values are already fully resolved and must not be re-interpolated.

**Why it might matter to us:** we never set it, so every `env` value our
MCP bridge writes takes the interpolating path -- `${VAR}` and `$env:VAR`
are expanded, and an unknown variable resolves to the empty string, not to
the literal text. A Claude plugin author who writes a literal `$` or a
`${...}` that is NOT meant as host interpolation therefore gets a
different value under Pi than the one they wrote.

**The fact we are missing:** whether Claude Code interpolates `${VAR}` in
stdio MCP server `env` values at all. `docs/env-vars.md`'s existing claim
that our behavior "matches Claude Code" is about which vars Claude Code
INJECTS into the spawn env, not about whether it EXPANDS declared values;
the interpolation half was never verified. Establish that first, because
it decides the whole item:

- if Claude Code also interpolates, our pass-through is already correct
  and `literalEnv` should stay unused -- close this as verified-no-change
- if Claude Code treats declared `env` values as literals, we have a real
  and undocumented MENV divergence, and `literalEnv: true` is the exact
  lever that closes it

Do not set `literalEnv` speculatively. Turning it on would silently stop
expanding `${CLAUDE_PLUGIN_ROOT}`-style values that plugins may already
depend on, which would be a worse regression than the defect it targets --
check how our own `bridges/mcp/substitute.ts` install-time substitution
interacts before touching the runtime path, since the two layers both
rewrite the same values at different times.

Code seams: `bridges/mcp/substitute.ts` (install-time `${CLAUDE_*}`
substitution -- the layer that runs BEFORE pi-mcp-adapter sees the value),
`bridges/mcp/stage.ts` (where the `env` map is composed and where a
`literalEnv` field would be written), `docs/env-vars.md` ("MCP runtime env
inheritance" and the MCP env column of the overview matrix).

## ~~SRCP-01/02: git-subdir url expansion (SRCP-01 withdrawn)~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: SRCP-02 is covered, and SRCP-01 was withdrawn. A git-subdir `url` written as `owner/repo` is accepted (`domain/source.ts`: "The shorthand keeps its `url` as written") and is cloned from GitHub by the plugin clone plan (`domain/github-plugin-transport.ts`, D-SG-17, D-SG-20). The stored url is not rewritten, as this entry proposed: the expansion happens when the clone is planned. Unit tests cover it, and no cucumber scenario does. Original report follows.

Surfaced by a GitLab-parity spike (2026-08-14, `.planning/spikes/008-gitlab-bare-source-parsing`),
triggered by an upstream Claude Code changelog entry ("bare gitlab.com repo
URLs, including nested subgroups, now clone like github.com URLs"). Two
related gaps in `domain/source.ts`'s `parsePluginSource`:

- SRCP-01 (WITHDRAWN 2026-08-14 -- see the correction below):
  bare host-prefixed strings (no `https://` scheme) are unrecognized
  for ANY host, including `github.com` itself -- `gitlab.com/group/project`,
  `gitlab.com/group/subgroup/project`, and `github.com/owner/repo` all fall
  through to `{kind: "unknown", reason: "non-relative string source ...
  cannot be classified"}`. Only the already-assumed-GitHub, host-less
  `owner/repo` shorthand (exactly one slash, D-76-04) is recognized.
  Full-scheme URLs (`https://gitlab.com/...`) already work today regardless
  of nested-subgroup depth -- no fix needed there, since the generic `url`
  source kind treats the whole path as opaque.
- SRCP-02: the `git-subdir` object source's `url` field is taken as a literal
  string with no shorthand expansion (`gitSubdirObjectSource`,
  `domain/source.ts`) -- confirmed against upstream's own git-subdir schema
  (`https://code.claude.com/docs/en/plugin-marketplaces.md#git-subdirectories`),
  which documents `url` accepting the bare `owner/repo` GitHub shorthand
  alongside the separate `path` field. Feeding our parser
  `{"source": "git-subdir", "url": "owner/repo", "path": "..."}` today stores
  `"owner/repo"` verbatim as `GitSubdirSource.url`, which is not a valid git
  remote and would fail at actual clone time.

**SRCP-01 is withdrawn: upstream rejects this form too.** Probed 2026-08-14
against the installed `claude` CLI v2.1.232 -- the shipped binary, not our
reimplementation of it. `claude plugin marketplace add
"gitlab.com/acolomba/pi-cm-test-marketplace"` is rejected outright:
`not a valid GitHub owner/repo shorthand. For a git repo, use the full
https:// clone URL from your host...`, and identically so with a `.git`
suffix appended. The host-less `acolomba/pi-cm-test-marketplace` shorthand
still routes to GitHub (`git@github.com:acolomba/pi-cm-test-marketplace.git`),
never to GitLab -- the same already-assumed-GitHub rule we implement as
D-76-04. Meanwhile `https://gitlab.com/acolomba/nonexistent-repo` and
`https://gitlab.com/somegroup/somesubgroup/nonexistent-repo` both passed
source-format validation and reached a real clone attempt.

Read against that behavior, the changelog line this item was filed from ("bare
`gitlab.com` repo URLs, including nested subgroups, now clone like `github.com`
URLs") describes the full `https://gitlab.com/...` form getting
GitHub-URL-equivalent treatment -- nested-subgroup-safe parsing and host-aware
auth hints -- not a new scheme-less input syntax. Our `{kind: "unknown"}` for
`gitlab.com/group/project` is therefore agreement with upstream, not a gap
behind it, and teaching `parsePluginSource` that form would leave us accepting
input upstream refuses: a parity regression, not a parity fix. The clone
attempt above also named `gitlab.com` in its auth-failure message, which
corroborates the other half of the same changelog line -- that half belongs to
the git-host auth-failure hint item immediately below (spike 009) and is
unaffected here. Spike 008's other finding stands confirmed: full-scheme GitLab
URLs, nested subgroups included, already resolve today with no change.

Direction for later, SRCP-02 only: expand a host-less `owner/repo` value in the
`git-subdir` object source's `url` field to its full GitHub clone URL -- the
same already-assumed-GitHub rule D-76-04 applies to string sources -- so what
lands in `GitSubdirSource.url` is a usable git remote. Do not pair it with a
scheme-less host-prefixed recognition branch in `parsePluginSource`: upstream
rejects that input form itself, so accepting it would put us ahead of upstream
rather than level with it. This is a `domain/source.ts`-only change; no
bridge/orchestrator/NFR-10/NFR-5 impact (confirmed by spike 008).

## ~~GAUTH-01: git host auth-failure hint coverage~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the premise is out of date, and the request is covered. `NO_PROVIDER_CAUSE`, the auth registry, and Device Flow are gone (D-SG-27). Every failed git command now carries one remedy that names the host (`shared/git-failure-remedy.ts`, D-SG-33, 0.24.0), for install, marketplace add, fetch, and update alike (`features/plugin/failure-messages.feature`, `features/marketplace/credentials.feature`). `reinstall` shares the path and has no assertion of its own. Original report follows.

**Disposition 2026-09-11: `deferred` -- and it is the named prescription that is
deferred, not the whole family.** What exists today, measured: the host-named
diagnostic `NO_PROVIDER_CAUSE(host)` (`orchestrators/auth-host.ts`) is
host-generic and is wired into exactly ONE of five auth-relevant call sites --
`marketplace update`'s url-source refresh path
(`orchestrators/marketplace/update.ts:394`). What the prescription asks for and
did not get: the same cause line at the other four call sites -- `plugin
install`, `plugin reinstall`, `plugin fetch`, and `marketplace add` -- each of
which still surfaces only the bare, host-less `authentication required` token on
a no-provider host.

It is not implemented, and it is not an open defect inside this milestone's
boundary either. It is a product change with no terminal finding inside the
unit-test-quality boundary, which is why `D-22` bars it from creating milestone
work here; `AUTH-01` retains only the independently terminal authentication
findings. It is routed forward rather than closed.

Do not read the family as an open pair: its sibling `GAUTH-02`, the GitLab
Device Flow provider from the same spike, shipped separately via quick task
`260814-a7m`. One shipped item, one deferred prescription.

Surfaced by the same GitLab-parity spike (2026-08-14,
`.planning/spikes/009-git-host-auth-hint-coverage`), prompted by the same
upstream changelog line ("...and clone auth-failure hints name your actual
git host"). The host-named diagnostic `NO_PROVIDER_CAUSE(host)`
(`orchestrators/auth-host.ts`) exists and is already host-generic, but is
wired into exactly one of five auth-relevant call sites -- `marketplace
update`'s url-source refresh path (`orchestrators/marketplace/update.ts:394`).
`plugin install`, `plugin reinstall`, `plugin fetch`, and `marketplace add`
all still surface only the bare, host-less `"authentication required"`
token on a no-provider host. Pure code, no external dependency -- wire the
same cause line into the other four call sites.

(GAUTH-02, the sibling item from the same spike -- registering a GitLab
Device Flow auth provider -- has already shipped: quick task 260814-a7m
added `GITLAB_PROVIDER` to `domain/auth-registry.ts`.)

## ~~HKDIR-01: factory-time `_shared` mkdir is gated cross-scope, not per-scope~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the factory loop no longer creates `_shared`. `prepareSessionStartDataDirs` (`bridges/hooks/event-router.ts`) is the only caller, and it creates the directory for a scope only when that scope has a SessionStart entry. Original report follows.

Surfaced 2026-08-14 while reviewing PR #127 (project-scope SessionStart
hooks never dispatching). The PR fixes the dispatch defect and its own
mkdir gate is correct; this item is the adjacent pre-existing one it
leaves in place.

**The defect.** `registerHooksBridge` walks both scopes and, per scope,
conditionally creates that scope's `_shared` data dir so a `SessionStart`
hook can rely on `CLAUDE_ENV_FILE`'s directory existing
(`bridges/hooks/event-router.ts`, the `for (const { loc } of hydrated)`
loop). The gate reads:

```ts
if ((routingTable.get("SessionStart") ?? []).length > 0) {
  await ensureSharedDataDir(loc);
}
```

`routingTable` is a single cross-scope map. So the presence of ANY
`SessionStart` entry, in EITHER scope, satisfies the gate for BOTH
iterations. A user-scope-only hooks plugin therefore provokes a project
`_shared` mkdir as well -- at `locationsFor("project", opts.cwd)`, where
`opts.cwd` is the factory's `homedir()`. In production that lands a
`~/.pi/pi-claude-marketplace/data/_shared` tree nobody asked for; run the
factory with any other cwd and it lands there instead. Verified by probe:
booting the bridge with only a user-scope `SessionStart` plugin creates
`.pi/` under the boot cwd.

**Why it is only cosmetic today.** The directory is empty, `mkdir` is
recursive and idempotent, and `assertPathInside` still contains the write,
so nothing escapes containment and nothing breaks. It is a WR-05
("no files on a clean reconcile") violation in spirit rather than a
functional bug -- which is also why it survived this long.

**Fix shape.** One line, matching what PR #127 already does on the
session_start path:

```ts
if ((routingTable.get("SessionStart") ?? []).some((e) => e.scope === loc.scope)) {
```

Worth a regression test in the shape of `HOOK-E2E-03`, which pins the same
invariant for the lazy-hydrate path: boot with a user-scope-only
`SessionStart` plugin, assert the OTHER scope's root stays empty.

Code seams: `bridges/hooks/event-router.ts` (the factory hydrate loop and
`ensureSharedDataDir`), `test/integration/hooks-dispatch-end-to-end.test.ts`.

## HKDR-01: a hook process that the kill does not reach can still pin a turn

Narrowed 2026-11-10 by D-BG-211. Both hook lanes now spawn a hook as the
leader of its own process group and send every signal to the group, and once
the ladder's SIGTERM has fired, its SIGKILL follows after the grace whenever
the group still has a member, also after the hook's shell exited. A grandchild
that stays in the hook's group no longer pins a turn past the SIGKILL grace.

What remains:

- A descendant that leaves the hook's process group, such as one that calls
  `setsid` or `setpgid`, gets no signal from the timeout, `/reload`, or the
  orphan reap. Claude Code 2.1.319 also signals every descendant it finds with
  `ps -A -o pid=,ppid=,pgid=` (its `mE` kill). If such a descendant keeps the
  hook's stdout open, the blocking lane, which settles on `close`, waits until
  it exits.
- A group member that keeps the hook's stdout open after the hook's shell
  exits on its own, before the timeout, also holds the blocking lane until it
  exits: the SIGTERM leg finds the shell gone and sends nothing, so no SIGKILL
  follows. Claude Code does not kill it either; it stops waiting after a
  bounded drain of the streams (the `boundMs` wait that D-BG-605 defers).

Code seams: `bridges/hooks/process-group.ts` (the group signal),
`bridges/hooks/exec-timer.ts` (the ladder), `bridges/hooks/dispatch-exec.ts`
(`spawnAndCollect`, which settles on `close`).

## ~~HKTO-01: `SessionEnd` hooks do not share a timeout budget~~ -- CLOSED

**Note 2026-12-26** (parity-ledger). Pi has two ways to run the event `MessageDisplay`, which the text below takes for impossible: `registerMarkdownTransformer`, and the awaited `message_update` event. The row is `hook.event.MessageDisplay`, and its requirement is PHEV-08.

**CLOSED 2026-11-08** by behavioral-gaps Phase 6 (D-BG-604, commit `c5c5643b`). A turn-blocking SessionEnd hook's declared `timeout` is capped at the 1.5 s budget, because a plugin hook's `timeout` does not raise Claude Code's budget (hooks docs and the 2.1.319 budget function). The matching hooks of one event start together (D-CF5-09), so they share the 1.5 s. Still open (D-BG-605): no bounded wait like upstream's `boundMs`, so a hook that ignores SIGTERM holds the session for the 5 s SIGKILL grace, and a grandchild that keeps stdout open holds it until it exits (HKDR-01); and `CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS` is not read (SESSIONENDENV-01).

Surfaced while landing PR #138 (2026-08-19). That change made the per-event
`timeout` defaults match Claude Code -- 600 s for a `command` handler, lowered
to 30 s on `UserPromptSubmit` and 1.5 s on `SessionEnd`. One mechanism behind
those numbers is still missing.

Upstream states: "`SessionEnd` hooks share a 1.5-second budget; if your
settings set a longer per-hook `timeout`, Claude Code raises the budget to
match, up to 60 seconds." Two behaviors sit in that sentence, and the bridge
implements neither:

- **The budget is shared across the fan-out.** Three SessionEnd hooks get
  1.5 s between them upstream. The bridge gives each its own 1.5 s, so the
  worst case is 4.5 s.
- **An explicit `timeout` raises the budget, capped at 60 s.** The bridge
  honors a declared SessionEnd `timeout` with no ceiling, so
  `"timeout": 600` on a SessionEnd hook holds shutdown for ten minutes where
  upstream would stop at sixty seconds.

**Why it was not done with the defaults.** The fan-out is
`reduceBucket` (`bridges/hooks/dispatch.ts`), a sequential awaited loop shared
by every dispatched event. A shared budget means threading a deadline through
that reducer and into the `HookExecutor` seam -- widening a signature every
event and every executor-injecting test depends on, for one event's semantics.
The defaults were a lookup table; this is a dispatch-shape change.

**Fix shape.** Give `reduceBucket` an optional per-invocation deadline,
computed once by the SessionEnd composite handler as
`min(60, max(1.5, max(declared timeouts)))`, and have each executor call clamp
its own timeout to the remaining budget. `MessageDisplay`'s 10 s reduction
needs nothing until the bridge runs that event.

Code seams: `bridges/hooks/dispatch.ts` (`reduceBucket`,
`compositeHandlerFor`), `bridges/hooks/timeout.ts` (`BLOCKING_EVENT_DEFAULT_SECONDS`),
`bridges/hooks/event-router.ts` (the `session_shutdown` registration).

## ~~AGCOL-01: the agents collision gate is dead by the same argument that retired the skills one~~ — CLOSED

**Current disposition, 2026-09-14:** Closed in test-backlog Phase 3, commit
`b663bc68`; review clean and independent goal verification passed 18/18. The user chose Claude-compatible
complete source names and migration of owned names. Distinct `reviewer` and
`<plugin>-reviewer` sources now coexist; true duplicates keep the discovered
incumbent and warn with both full source paths. The unreachable post-discovery
throw is removed. AG-12, RN-1/RN-6, Appendix B, and source comments agree.

Real install/update/reinstall tests cover ownership, legacy filename/index
migration, coexistence, occupied destinations, rollback, and retry. Independent
review found and repaired index-save failure recovery: new targets are reversed
while the old index remains available for retry. The four direct agent owners
retain 100% coverage; the combined final unit run passes 6,267 tests with exact
100% production line/function/branch coverage. See
[Phase 3 review](phases/03-reachable-agent-collision-contract/03-REVIEW.md)
and the phase's verification report for final gate evidence.

The following disposition and original report describe the archived
refine-unit-tests scope; they do not restrict this authorized milestone.


**Disposition 2026-09-11: `evidence-only`** (`GGAT-02`, `SCOPE-REQ-GGAT-02`,
formerly Phase 7). This item asserts that the agents-collision gate is dead by
the same argument that retired the skills one. Exhaustive canonical mapping of
the `refine-unit-tests` review corpus found no dedicated terminal finding behind
that premise, so the premise was never revalidated against the post-refactor
tree. Revalidation is required before it can return to active scope.

It is not implemented. `assertNoAgentCollisions` and its call site are still in
place, `bridges/agents/discover.ts`'s comment and PRD AG-12 still promise the
throw, and nothing in this milestone touched any of them. The report below is
retained for traceability and authorizes no implementation on its own. The same
wording carries in `.planning/REQUIREMENTS.md` §"Evidence and History".

Surfaced by review while landing PR #141 (2026-08-23), directly beside the
retirement of `assertNoSkillCollisions` (D-141-04).

`assertNoAgentCollisions` (`bridges/agents/convert.ts:605`) is called from
`bridges/agents/stage.ts:133` on the array `discoverPluginAgents` returned.
That array is `[...seenByGenerated.values()]` from a `Map` keyed on the
generated name (`bridges/agents/discover.ts`), so it is duplicate-free by
construction and the gate cannot fire -- the identical mechanism, in the
identical position, as the skills gate that was just retired. A collision has
already taken the first-wins-plus-warning branch inside discovery.

Two documents still describe it as live: `bridges/agents/discover.ts:93-95`
("within-dir collisions on generated name are caught later by
`assertNoAgentCollisions` (hard error)") and PRD AG-12 ("Source-name
collisions within a single plugin MUST throw with both source names listed").
PRD RN-6 points the reader at AG-12 for exactly this, so the two rows now
disagree about whether an agents collision throws. The two tests of the gate
(`test/bridges/agents/convert.test.ts:220`, `:238`) hand-build the colliding
array and call the function directly, which is why the suite says nothing.

**Out of scope now.** PR #141's brief locked the skills gate as its subject
and named the agents gate as untouched. Retiring a second documented hard
error is its own measured change: it needs the same before/after grep of every
comment that promises the throw, a replacement regression test proving
first-wins, and an AG-12 amendment -- and AG-12 is cited from RN-6, so the two
rows move together or not at all.

**Fix shape.** Repeat what D-141-04 did for skills: delete the gate and its
call site, correct `discover.ts`'s comment and `stage.ts`'s step narration,
amend AG-12 to state first-wins plus a warning, add a discovery-level
regression test for a within-dir collision, and record the decision beside
D-141-04. The agents `duplicateWarning`
(`bridges/agents/discover.ts:41`) still blames "an earlier
componentPaths.agents entry", which is false for a within-dir collision --
fix it the way the skills and commands bridges were fixed, by naming the
winner.

## ~~ENWARN-01: `enable` re-materializes a plugin and discards every warning~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 1 (PR #281). Disposition: fixed. A standalone `enable` shows its root's discovery warnings, and the orchestrated outcome carries them for `apply` (D-PL1-12, D-PL1-07).


Surfaced by review while landing PR #141 (2026-08-23).

D-141-05 records that the discovery/hygiene split is every staging verb's
policy. `enable` does not have it, and the reason is a projection, not a
missing fold.

`setPluginEnabled`'s enable branch (`orchestrators/plugin/enable-disable.ts`)
re-materializes through `runInstallLedger`. That function returns
`toInstallLedgerSummary(installCtx)` (`orchestrators/plugin/install.ts`),
which projects four fields -- `resolved`, `frontmatterDegradations`,
`stagedAgentNames`, `stagedMcpServerNames` -- and no warnings member at all.
The ledger phases push into `installCtx.discoveryWarnings` and
`installCtx.bridgeWarnings` exactly as they do for a real install; the
projection then drops both on the floor. Enabling a plugin whose skills
collide therefore reports nothing, where installing the same plugin reports
the skip.

**Out of scope now.** The projection is deliberate: `InstallCtx` is
module-private specifically so no caller can reach into the ledger's working
context (see its own doc comment), and widening the outward summary is a
contract change that touches every `runInstallLedger` consumer, not a fold.

**Fix shape.** Add the two arrays to `InstallLedgerSummary`, then have the
enable branch surface the discovery half through
`orchestrators/plugin/shared.ts::surfaceDiscoveryWarnings` with a new
`"enabled"` verb after its own row, and carry both halves on the orchestrated
outcome. The verb union is closed, so the compiler names every header site.

## ~~UPCASC-01: update's cascade warning channel is a carrier with no consumer~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 1 (PR #281). Disposition: fixed. Every verb's header names the scope, and `marketplace update`, autoupdate and `apply` render each plugin's warnings, both halves, in one diagnostic per plugin (D-PL1-05, D-PL1-07, D-PL1-09, D-PL1-20, D-PL1-25; D-PL1-08 superseded).


Surfaced by review while landing PR #141 (2026-08-23), in the change that
built the channel.

In cascade mode `collectUpdateWarnings(handles, true)`
(`orchestrators/plugin/update.ts`) folds BOTH halves onto the `updated`
outcome's `notes`, so the payload is correct. Nothing reads it. The only
`notes` readers on the update union are `narrowSkipReasons` and
`narrowFailReasons`, each typed on its own partition's arm, plus the direct
path's own `surfaceUpdateDiscoveryWarnings`. So `marketplace update`,
autoupdate, and the reconcile `pluginUpdate` seam all receive every warning an
update produced and render none of it.

Install shows what the other side looks like: its `postCommitWarnings` field
is read and rendered by `orchestrators/reconcile/apply.ts` and by
`orchestrators/import/execute.ts`, so a cascade install genuinely surfaces its
warnings.

**Out of scope now.** Rendering them means deciding where a per-plugin
warning block sits inside a multi-plugin marketplace cascade, which is a
message-shape question for `MarketplaceNotificationMessage`, not a plumbing
one -- and the same question governs the reinstall cascade.

The reconcile backfill has the same hole, and loses BOTH halves rather than
one. `orchestrators/reconcile/backfill.ts:349` calls `reinstallPlugin` directly
with `render: "none"`, reached from `resources_discover` -> `applyReconcile` ->
`applyBackfillForScopeIsolated`. The outcome it builds,
`PluginBackfilledOutcome` (`orchestrators/reconcile/apply-outcomes.ts:137`),
declares no warnings field at all, and
`orchestrators/reconcile/apply.ts:924::surfacePostCommitWarnings` filters to
`plugin-installed`/`plugin-disabled` regardless. So a reconcile-driven
re-materialize of a plugin with a generated-name collision reports nothing,
while a reconcile-driven INSTALL of the same plugin reports it.

A smaller parity gap rides along: the diagnostic header
(`orchestrators/plugin/shared.ts::surfaceDiscoveryWarnings`) names the plugin
but not its scope, so a two-scope cascade renders two headers that read alike.
`surfaceUpdateDiscoveryWarnings` and `surfaceReinstallDiscoveryWarnings` share
the shape, so this is a pre-existing gap on every verb rather than a
regression on one -- fix it with the cascade rendering, not before.

**Fix shape.** Decide the cascade rendering once, then apply it to the update,
reinstall and backfill cascades together. The install cascade's existing
`postCommitWarnings` rendering is the precedent to match rather than to
reinvent.

## ~~WCHAN-01: the two warning channels are the same type, so a swap compiles~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 1 (PR #281). Disposition: fixed. Each bridge tags its warnings as discovery or hygiene, one classifier serves install, the update swap and reinstall, and the renderer takes `readonly DiscoveryWarning[]` (D-PL1-01 to D-PL1-04).


Surfaced by review while landing PR #141 (2026-08-23).

The discovery channel and the hygiene channel differ only by which variable a
string was pushed into. Both are `readonly string[]` at all five assignment
sites -- the four inline pushes in `orchestrators/plugin/install.ts`'s ledger
phases and the returns of
`orchestrators/plugin/shared.ts::splitStagingWarnings`. Swapping the two
halves type-checks, passes lint, and turns a standalone-visible warning silent
(or leaks a hygiene note to a user who can do nothing about it). Only the
per-verb tests catch it, and only for the shapes they happen to seed.

The repo already has the machinery for the weaker half of a fix: `ScopedLocations`
(`persistence/locations.ts`) is branded with a unique symbol precisely so a
project-scope bundle cannot stand in for a user-scope one.

**Out of scope now.** A brand on the arrays would make the swap a compile
error, but it would also be a second concept doing the job of a missing first
one, and it does not help the case that motivated the split.

**Fix shape.** Tag the warning at the PRODUCER instead: have each bridge emit
`{ kind: "discovery" | "hygiene"; message: string }` and let the orchestrators
partition on the discriminant. That removes the classification decision from
the call site entirely, so install's four inline pushes and the shared
splitter converge on one rule (see D-141-05). It also splits what the agents
bridge cannot split today: it aggregates index corruptions, per-agent
conversion notes and D-07 skips onto ONE array, which is the sole reason its
whole array rides the hygiene channel, and a per-warning tag would let the
D-07 skips reach the user like every other bridge's.

## ~~HKNC-01: session_start lazy-hydrate `?? []` fallback is unreachable~~ -- CLOSED

Closed 2026-08-17 by the routingTable encapsulation, which removed both
`?? []` call sites as a side effect rather than as a targeted fix. The
`routingTable` cell is module-private now, so the two reads go through
`getRoutingBucket("SessionStart")` and the nullish arms this item named no
longer exist. The fix note asked for both sites together; both went.

NOT closed by the same change: the single `?? []` inside `getRoutingBucket`
itself, which predates this item and has four other callers in dispatch.ts
and settle.ts. Whether that arm is covered was not measured. And HKDIR-01,
which merely QUOTED the same idiom, is untouched -- its defect is the
cross-scope gate, and rewriting the expression preserved that semantics
exactly.

Original report follows.

Surfaced 2026-08-14 measuring branch coverage on PR #127. Cosmetic; the
only cost is a branch that can never go green.

**The defect.** The lazy project hydrate rebuilds the routing tables and
then reads the bucket back through a nullish fallback
(`bridges/hooks/event-router.ts`, the `session_start` wrapper):

```ts
rebuildRoutingTables();
if ((routingTable.get("SessionStart") ?? []).some((e) => e.scope === "project")) {
```

`rebuildRoutingTables` pre-seeds a bucket for every `BUCKET_A_EVENTS`
member before it returns, and `SessionStart` is the first of them. So one
line after that call `routingTable.get("SessionStart")` cannot be
`undefined`, and the `?? []` arm is dead by construction. Branch coverage
confirms it: `BRDA` for that line reports `taken=0` on the fallback arm
across the whole unit + integration suite, while both arms of the `if`
itself are exercised (`HOOK-E2E-02` true, `HOOK-E2E-03` false).

**Fix shape.** Drop the `??` and read the bucket directly, or keep it and
accept a permanently-uncovered branch. No test can close this one -- it is
a code change or nothing.

Note the same `?? []` idiom appears on the factory-side gate quoted in
HKDIR-01, where it is equally unreachable for the same reason; fix both
together or neither.

Code seams: `bridges/hooks/event-router.ts` (the `session_start` wrapper),
`domain/components/hook-events.ts` (`BUCKET_A_EVENTS`).

## ~~ARGS-01: the edge parse layer silently swallows unknown flags and surplus positionals~~ — CLOSED

**Current disposition, 2026-09-14:** Closed in test-backlog Phase 4, commit
`a8ef0dac`; review clean and independent goal verification passed 7/7. All 19
canonical verbs and three aliases reject unknown flags and surplus operands
before dispatch. Explicit empty quoted operands remain arguments and are rejected
where invalid; they cannot silently select bulk operations. The flag catalog and
its independent missing/extra controls cover both command families.

Marketplace info/list/update accept and document `--local` under the user's
approved policy: reads remain merged; local selects configuration writes only.
Real named and bulk update tests preserve both config files byte-for-byte while
upgrading plugins. Complete unit coverage remains 100%; all 6,267 unit and 32
integration tests pass. See [Phase 4 verification](phases/04-strict-command-arguments/04-VERIFICATION.md).

The original report below is retained as historical evidence; its verb counts
and examples describe the earlier implementation.

Surfaced 2026-08-24 while probing what a usage error looks like, during the
cross-scope reason-token work. Two independent defects in the same layer,
neither one a regression -- both predate the branch that found them. Measured
by sweeping all 18 verbs with a junk long flag and with one extra positional.

**Defect A -- unknown long flag accepted on three marketplace verbs.**
`marketplace info`, `marketplace list`, and `marketplace update` accept any
unrecognized `--flag` and ignore it. The other fifteen verbs reject it:

```text
/claude:plugin marketplace remove m --bogus
    Unknown flag: "--bogus".

    Usage: /claude:plugin marketplace <remove|rm> <name> [--scope user|project] [--local]

/claude:plugin marketplace info m --bogus
    A marketplace operation has failed.

    ⊘ m (failed) {marketplace not added}
```

The gate already exists -- `extractLocalFlag` (`edge/handlers/shared.ts`) scans
for `--` tokens and emits `Unknown flag: "<tok>".` before parsing positionals.
The three holes are exactly the three marketplace handlers that never call it:
`info` goes through `makeSingleNameMarketplaceHandler`, and `list` / `update`
call `parseCommandArgs` directly. `add` / `remove` reach the gate via
`openMarketplaceCommand`; `autoupdate` / `noautoupdate` call it themselves.

An unrecognized token survives because `parseArgs` (`edge/args.ts`) files every
non-`--scope` token as a positional, and the schema loop below never looks at
the surplus.

**Defect B -- surplus positionals ignored on eleven verbs.** `parseCommandArgs`
(`edge/args-schema.ts`) iterates `schema.positional` and never compares its
length against `parsed.positional.length`, so anything past the last declared
name is dropped without comment. `marketplace info a b` reports on `a`.
Eleven verbs accept the surplus: `uninstall`, `enable`, `disable`, `list`, and
all seven `marketplace` subcommands. The seven that reject (`install`,
`update`, `reinstall`, `fetch`, `info`, `pending`, `import`) do so incidentally,
via their own exactly-one-`<plugin>@<marketplace>`-argument checks -- not via
the shared parser.

**The open design question, and why this is not a pure tightening.** The three
Defect-A verbs also ignore `--local` today. Routing them through
`extractLocalFlag` would make `--local` *work* on them, which is a feature
addition, not a rejection. Their usage strings advertise only
`[--scope user|project]`. So the fix has to choose: extract the unknown-flag
scan into a standalone gate that rejects without granting `--local`, or decide
`--local` is meaningful for these three and widen the usage strings to match.
That choice is the whole cost of the item; the scan itself is mechanical.

**Why the drift guard did not catch it.**
`test/architecture/flag-catalog-drift.test.ts` pins each verb's parse set
against `flag-catalog.ts`, but `CatalogVerb` enumerates only the twelve
plugin-family verbs. No `marketplace <subcommand>` has a catalog entry or a
drift assertion, so the three holes are outside what the guard can see. Closing
Defect A should widen the catalog to the marketplace family rather than fix the
three handlers and leave the guard blind.

Impact is low -- a typo'd flag runs the command it was attached to instead of
warning. It matters most on `marketplace update`, where the user believes a
modifier applied and it did not.

Code seams: `edge/args-schema.ts` (`parseCommandArgs`, the arity gap),
`edge/args.ts` (`parseArgs`, the everything-is-a-positional tokenizer),
`edge/handlers/shared.ts` (`extractLocalFlag`, the existing gate),
`edge/handlers/marketplace/{info,list,update}.ts` (the three holes),
`edge/flag-catalog.ts` + `test/architecture/flag-catalog-drift.test.ts`
(the guard that needs to grow a marketplace half).

## ~~SEV-01: "absent target" renders at two severities depending on the verb~~ -- CLOSED

Filed and closed the same day (2026-08-24). `enable` / `disable` stamped
`warning` on `{not installed}` where `uninstall` / `update` / `reinstall` stamp
`error`, each citing D-01. Closed by re-grading `composeOutcomeRow`'s
`not-recorded` arm to `error`, so all five verbs now agree under the tri-state
rule (info = reached, warning = fell short, error = not carried out).

The re-grade moves the IN-SCOPE case too, which is why it needed a decision
rather than a drive-by: the `enable-not-installed` catalog state was re-graded
with it, not worked around.

## ~~HKMS-01: the two new model-switch hook events (`PreModelSwitch`, `PostModelSwitch`)~~ -- CLOSED

Closed 2026-12-15 by runtime-gaps Phase 3 (D-RG3-01 to D-RG3-05, HEVT-01 to HEVT-04). `PostModelSwitch` runs on Pi's `model_select` event and after the `SessionStart` hooks of a resumed session. Its matcher reads Claude Code 2.1.346's name of the new model, so the matcher question below is settled for parity (D-RG3-01), and a matcher that matches no name is reported at install (D-RG3-02). Its output reaches the next request, which corrects the claim below that the output is ignored: that was true of 2.1.251 only. `PreModelSwitch` does not run yet: Pi has no event before a model change that a handler can cancel, but the extension can put the model back after `model_select` (corrected 2026-12-26, PHEV-06, row `hook.event.PreModelSwitch`). Under D-RG-02 the project drafts no request to Pi, so the paragraph below about an upstream request is out of date. A choice in the list of `/model` arrives as `command` and not as `picker`, and so does the model that Pi itself chooses after the first sign-in, which is `auto` in Claude Code (corrected 2026-12-26: the row `hook.input.PostModelSwitch.source` holds both as open points). The evidence is `docs/research/claude-model-switch-hooks.md`, and the table refresh is HKMS-02. The original note follows.

**Reviewed 2026-12-13** (backlog review). Partly covered. The docs half is done: `docs/hooks-compatibility.md` has a row for both events ("not bridged yet (HKMS-01)"). Open: the `PostModelSwitch` admission. `docs/research/claude-hooks-vs-pi-events.md` still says that `model_select` has no analog, while `pi-code` and `@anthara/pi-claude` both run `PostModelSwitch` on Pi's `model_select` event (their READMEs, 2026-12-13).

Surfaced by an upstream hooks review (2026-09-01). Claude Code 2.1.251 added
two hook events the bridge does not know: `PreModelSwitch` and
`PostModelSwitch`. Both carry `from_model` / `to_model` (canonical model names)
and both match against `to_model`. They differ on control: `PreModelSwitch` is
sequential and can block the switch (exit 2, or `permissionDecision: "deny"`;
a timeout also blocks), while `PostModelSwitch` is async and observation-only
-- output and exit code are ignored apart from `systemMessage` /
`terminalSequence` -- and it fires for self-initiated changes too, such as
restoring the model on resume.

Today both are non-bucket-A event keys, so `partitionHooks` drops them as
`kind:"event"` and the plugin resolves `partially-available`. Nothing
mis-fires; the hooks simply never run.

**`PostModelSwitch` is a direct bucket-A admission.** Pi's `model_select`
carries `{ model, previousModel, source: "set" | "cycle" | "restore" }`, its
handler returns `void` (observation-only, matching upstream exactly), and
`source: "restore"` covers the self-initiated arm. `from_model` / `to_model`
come from `previousModel?.id` and `model.id` (`Model` carries `id`, `name`,
`provider`). No peer-dep floor move is needed: `model_select` landed in pi
0.44.0, far below the `>=0.80.5` floor.

Two gaps to decide, neither blocking:

- `previousModel` is `undefined` on the first selection, so `from_model` needs
  an omit-or-empty rule where upstream always carries both.
- **The matcher is the real design question.** Upstream matches the canonical
  `to_model` with regex and `|` alternatives. Pi model ids are provider-scoped
  and do not share Claude's canonical vocabulary, so `claude-opus-5` would
  silently never fire while `.*opus.*` happens to work -- the exact
  under-fire / over-fire pair D-58-06 refuses to ship. Recommended disposition
  is the `SessionEnd` precedent: an empty closed set, match-all only, with
  non-empty matchers group-dropped through the existing gate and documented
  `⚠`. The alternative -- pass the matcher through as a regex against
  `model.id` -- buys partial fidelity at the price of a silent never-fire.

**`PreModelSwitch` is blocked on upstream Pi.** (Corrected 2026-12-26: it is not blocked, see the ledger row `hook.event.PreModelSwitch` and PHEV-06.) `model_select` fires after the
change and cannot cancel, and Pi has no before-model-switch event. The
cancelable shape already exists next door (`session_before_switch`,
`session_before_fork`, and `session_before_compact` all take
`{ cancel: true }`), so the ask is a small, idiomatic upstream feature request
rather than a new concept. A synthesis that reverts through `pi.setModel()`
after the fact is mechanically possible and should be rejected: it is a
visible flip-flop rather than a block, and it re-enters `model_select`
recursively.

**Docs drift, independent of whether the events ship.**
`docs/hooks-compatibility.md` predates both events, so its table is two rows
short. `docs/research/claude-hooks-vs-pi-events.md` is worse than incomplete
-- it lists `model_select` under "Pi events with no Claude analog", which
`PostModelSwitch` has made false.

Code seams: `domain/components/hook-events.ts` (`BUCKET_A_EVENTS`,
`DISPATCHABLE_EVENTS`, `NON_TOOL_EVENT_FIELDS`, `NON_TOOL_EVENT_CLOSED_SETS`),
`shared/concerns/hooks.ts` (`ClaudeHookEvent`), a new
`bridges/hooks/payloads/post-model-switch.ts`,
`bridges/hooks/dispatch-exec.ts` (`TRANSLATORS` and the required-field table),
`bridges/hooks/async-rewake/registry.ts`, `bridges/hooks/event-adapters.ts`
(observation narrowing), `bridges/hooks/timeout.ts`, and one
`pi.on("model_select", ...)` registration in `bridges/hooks/event-router.ts`.

## ~~FMBOM-01: a UTF-8 BOM silently discards skill and agent frontmatter~~ -- CLOSED

**CLOSED 2026-09-07** by `8058d530` (agents), `b256b719` (skills) and
`fb54c5d7` (commands) on `features/fmbom-01`. The fix is the one this entry
specified -- strip a single leading BOM at the read sites -- delivered as a
shared `stripBom` helper (`shared/bom.ts`) called from three sites.

`shared/` is the helper's only legal home: fallow's zone boundaries forbid
`bridges-agents`, `bridges-skills` and `bridges-commands` from importing one
another, and all three need it.

**Two corrections to the report below, both established by reading the code and
running the installed peer, not from the changelog.**

1. **A third bridge was exposed and this entry never named it: commands.**
   `bridges/commands/stage.ts` has the identical read-parse-writeback shape.
   A BOM makes the PARSE-01 gate RETURN rather than throw, so no CMD-01
   degrade fires, and the marker reaches the staged artifact -- where a peer
   at the `>=0.80.5` floor drops the frontmatter at load time. Same defect
   class, same one-line fix, fixed here alongside the two this entry names.

2. **The skills half is not caused by Pi's parser, and does not depend on the
   peer version at all.** This entry attributes it to
   `normalized.startsWith("---")` inside Pi's parser. The actual cause is OUR
   OWN `content.startsWith("---")` in `rewriteFrontmatterName`
   (`bridges/skills/rewrite-frontmatter.ts:67`): a marker makes that false, so
   the rewrite takes the `freshBlock()` path and buries the source block in
   the body. The SKILL-03 backstop then parses that RESULT, finds the
   generated `name`, and passes. Reproducible on the current peer, which is
   **0.84.4** -- upstream has since fixed their own parser, so this entry's
   0.84.2 transcript no longer reproduces. The item stood anyway: the declared
   floor is `>=0.80.5`, so every peer in `0.80.5..0.84.2` still has it broken.

That second correction has a testing consequence worth carrying forward: on the
installed peer, a test that stages a BOM'd source and asserts on a PARSE of the
result passes with the fix reverted and proves nothing. The skills and commands
cases therefore read the committed file back and assert on whole bytes. Every
new case was confirmed red with its production strip reverted.

**Deliberately NOT done.**

- **No peer floor bump.** This entry already argued it buys half a fix; the
  read-site strip makes it unnecessary outright. See [FLOOR-01], which does not
  count this item toward its justification.
- **No wrapper at `platform/pi-api.ts:38`.** PARSE-01 exists so our staging
  gates mirror Pi's loaders byte-for-byte. A stripping wrapper would make the
  gate accept bytes an in-floor Pi loader still rejects -- the mirror would stop
  mirroring. It also cannot fix the corruption, since skills and commands write
  `content` back out and the STAGED bytes are what Pi loads.
- **No hashing change.** `sourceHash` (raw bytes) and
  `domain/version.ts::normalizeBytes` both already normalize the marker away,
  so nothing in the version layer notices that an existing install needs
  re-staging. **Operator-facing consequence:** after this fix, an
  already-installed BOM'd plugin lands in `update`'s `unchanged` partition and
  renders `(skipped) {up-to-date}`. Repairing it requires
  `/claude:plugin reinstall`. Changing hashing semantics is a separate decision
  with its own blast radius; operator decided 2026-09-07 to record the
  consequence rather than file it.
- **Exactly ONE marker is stripped** -- never a loop, never a global regex.
  Stripping repeatedly would let a doubled marker smuggle a fence past a
  `startsWith` guard; a doubled marker still fails closed to the
  no-frontmatter path, pinned by its own test case.

Adjacent, untouched: a BOM on `plugin.json` / `marketplace.json` would make
`JSON.parse` throw. Different defect -- loud, not silent.

Original report follows.


Surfaced by the upstream release review covering 2026-08-18..2026-08-25 and
re-verified against the installed peer on 2026-09-01. Marked IMPORTANT: this
is the only item in this group that corrupts what the model reads, and it
never self-heals.

pi 0.84.3 shipped "Fixed UTF-8 BOM markers preventing frontmatter and user
configuration files from loading (#8337)". The line reads routine. It is not.
Pi 0.84.2's parser -- the one we re-export at `platform/pi-api.ts:38` -- gates
on `normalized.startsWith("---")` with no BOM strip:

```text
no-BOM : {"frontmatter":{"description":"hi"},"body":"body"}
BOM    : {"frontmatter":{},"body":"\ufeff---\ndescription: hi\n---\nbody"}
```

Run against the installed `@earendil-works/pi-coding-agent@0.84.2`, not read
from the changelog.

Both bridges are exposed, for different reasons:

- **Skills** parse through Pi's parser, so empty frontmatter takes the
  `freshBlock()` path in `bridges/skills/stage.ts`. No guard fires: the
  SKILL-01 degrade needs a throw, SKILL-03 verifies the generated name and
  passes, and the PARSE-02 backstop sees a valid `{name}`. The plugin's
  original `---` block survives as literal body text the model reads, and its
  `description` is gone.
- **Agents** never reach Pi's parser. `bridges/agents/frontmatter.ts:90`
  matches `/^---\r?\n/` itself, so a BOM drops `name`, `description`, `tools`,
  and `model`, and `sourceName` falls back to the filename stem
  (`bridges/agents/discover.ts:88`).

`sourceHash` is deliberately BOM-tolerant (`bridges/agents/discover.ts:80`),
so update and reinstall both see "unchanged" and never repair it.

Note for whoever picks this up: a later upstream review dismissed #8337 as
"already handled" by citing `domain/version.ts:95`. That site strips a BOM for
the content hash only. It has nothing to do with frontmatter parsing, and the
dismissal was wrong.

**Fix shape.** Strip a leading BOM at both read sites. A peer floor bump to
`>=0.84.3` fixes the skills half only -- the agents parser is ours on every Pi
version -- so it buys half a fix for a full NFR-11 floor move. See [FLOOR-01].

Code seams: `bridges/agents/frontmatter.ts` (`parseFrontmatter`),
`bridges/skills/stage.ts` (the gate-1 parse call), `platform/pi-api.ts:38`
(the re-exported parser).

## ~~MENVX-01: a staged MCP `env` value beginning with `!` executes as a shell command~~ -- CLOSED

Closed 2026-10-07 by AVAR-03 in the `mcp-4` milestone. Disposition: escape.
A written `env` or `headers` value that starts with `!` is written with one
more `!`, so `!x` becomes `!!x`. pi-mcp-adapter drops one `!` from a `!!`
value and interpolates the rest, so it outputs the literal value that Claude
Code passes and runs no shell command. The adapter conformance test
(`test/integration/adapter-expansion-conformance.test.ts`) proves this
against pi-mcp-adapter 5.1.0 in CI. `docs/mcp-compatibility.md` section
"Variables" records the rule.


Surfaced by the upstream release review covering 2026-08-24..2026-08-31,
verified first-hand against the published `pi-mcp-adapter@2.31.0` tarball on
2026-09-01. The doc-accuracy half is [ENVDOC-01]; this is the behavioral
question.

`resolveEnv` (`server-manager.ts:1306`) no longer interpolates. It calls
`resolveCommandSecretsRecord`, and `resolveCommandSecret` (`utils.ts:125`)
treats a leading single `!` as a command:

```ts
if (value.startsWith("!!")) return interpolateEnvVars(value.slice(1));
if (!value.startsWith("!")) return interpolateEnvVars(value);
const result = spawnSync(value.slice(1), { shell: true, ... });
```

A 10 s timeout, a 1 MiB output cap, trimmed stdout becomes the value, `!!`
escapes to a literal `!`, and `literalEnv: true` on the entry bypasses the
path entirely. The adapter's changelog dates this to **2.15.0 (2026-07-25)**:
"connection-time command resolution for HTTP bearer tokens and headers, OAuth
client secrets, and stdio environment values, with `!!` escaping and
fail-closed execution".

It reaches us because `bridges/mcp/stage.ts` passes a plugin's declared `env`
through substitution and writes it verbatim into `<scopeRoot>/mcp.json`. We
set no `literalEnv` and inspect no value prefixes.

**What this is, and what it is not.** It is NOT a privilege escalation: a
plugin the user chose to install can already run arbitrary commands through
its hooks, so a leading `!` grants it nothing new. It IS a fidelity
divergence -- the same manifest sets a literal string under Claude Code and
executes under Pi -- and it is invisible at install time.

Three dispositions, deliberately unranked because the choice is a product
call:

- **Warn.** Detect a leading `!` at stage time and surface it as an install
  warning, in the same channel that already reports a malformed `env`.
- **Escape.** Rewrite `!x` to `!!x` on the way out, making Pi match Claude
  Code exactly. Highest fidelity, but it silently overrides the author who
  meant it.
- **Document only.** Record it in `docs/env-vars.md` and leave behavior alone.

`literalEnv` is the fourth lever and is filed separately as [ENVLIT-01].
Decide the two together: setting `literalEnv: true` also disables `${VAR}`
interpolation, so it is not a free opt-out of just this behavior.

Code seams: `bridges/mcp/stage.ts` (`substituteAndInject`, and the declared-env
warning at ~line 177), `bridges/mcp/substitute.ts`, `docs/env-vars.md` (the
"MCP runtime env inheritance" subsection).

## CFGDIR-01: project scope hardcodes `.pi` where two upstreams resolve it dynamically

Surfaced by the upstream release review covering 2026-08-18..2026-08-25,
re-verified 2026-09-01.

`locationsFor` builds every project-scope path from a literal:

```ts
const scopeRoot = scope === "user" ? getAgentDir() : path.join(cwd, ".pi");
```

(`persistence/locations.ts:145`)

Pi exports the value it actually uses: `CONFIG_DIR_NAME`, re-exported from the
package root (`dist/index.d.ts:2`) and derived from
`pkg.piConfig?.configDir || ".pi"`. pi-mcp-adapter resolves it through
`getConfigDirName()`, pi-subagents through `getProjectConfigDir()`. We are the
outlier, and the user half of our own function already resolves dynamically
through `getAgentDir()`.

Under a host that sets `piConfig.configDir`, our entire project scope --
`state.json`, `mcp.json`, `agents/`, `claude-plugins.json` and its `.local`
sibling -- lands in a directory neither Pi nor either companion extension
reads. Nothing warns: installs report success and materialize nothing anyone
can see.

**Why this is filed rather than fixed.** The change is one line and the
constant is already importable from a package we already depend on. What is
not established is whether a rebranded Pi host is a scenario we support at
all. If it is not, the honest fix is a comment saying so, not an import.
Answer that first -- and note that `getAgentDir()` handling the user side may
already be the precedent that says we implicitly do support it.

Code seams: `persistence/locations.ts` (`locationsFor`), `platform/pi-api.ts`
(where a `CONFIG_DIR_NAME` re-export would land), plus any test that
constructs a project scope root from a literal.

## IDXDOC-01: `agents-index.json` is documented as pi-subagents' file; it is ours -- IMPORTANT

Surfaced by the upstream release review covering 2026-08-18..2026-08-25,
verified 2026-09-01. Marked IMPORTANT because it is two doc lines and it
retires a whole risk class: upstream reviews have been budgeting for
pi-subagents index-schema drift that cannot happen.

`locationsFor` puts the file at
`<scopeRoot>/pi-claude-marketplace/agents-index.json`
(`persistence/locations.ts:152`) -- inside our own extension root, which
pi-subagents never scans. pi-subagents reads `<scopeRoot>/agents/**/*.md`,
which is our separate `agentsDir`, and the string `agents-index.json` does not
appear anywhere in its source.

Two corrections:

- `.planning/codebase/ARCHITECTURE.md:125` calls
  `agents-index-io.ts` / `agents-index-schema.ts` the "pi-subagents index
  file". It is our own ownership ledger.
- `.planning/codebase/INTEGRATIONS.md:22` gives the path as
  `agents/agents-index.json`. The real path is
  `pi-claude-marketplace/agents-index.json`.

Code seams: the two doc lines above. No source change -- the code is correct,
only its description is wrong.

## ~~SAEVT-01: "pi-subagents already publishes the events the bridge needs" is async-only -- IMPORTANT~~ -- CLOSED

Closed 2026-12-16 by runtime-gaps Phase 4 (D-RG4-01 to D-RG4-05, HEVT-05 to HEVT-08). `SubagentStart` and `SubagentStop` run in both lanes of pi-subagents 0.89.2. A background child runs both itself, with full effect. The main session observes a foreground child through `tool_call`, `tool_execution_update`, and `tool_result`, as the bucket-B plan below proposed, and an in-process workflow child ends at the live update that shows its end. The qualifier that this entry asked for is in `docs/research/claude-hooks-vs-pi-events.md`: the soft-dep claim near line 9 and the 2026-12-16 amendment. pi-subagents 0.90.0's `task:subagent:lifecycle` is not used, because the floor stays 0.89.2 (D-CPR-01). The gaps that remain are drafted as SAGAP-01 to SAGAP-07, and `docs/hooks-compatibility.md` names them in its section "Subagent hooks".

**Reviewed 2026-12-13** (backlog review). Partly covered. `docs/hooks-compatibility.md` no longer says "blocked on pi-subagents wiring". The unqualified sentence is still in `docs/research/claude-hooks-vs-pi-events.md`, now near line 9. The admission itself is open.

Surfaced by the upstream release review covering 2026-08-18..2026-08-25.
Marked IMPORTANT for the same reason as [IDXDOC-01]: one sentence, and left
alone it reads as a green light for a `SubagentStart` / `SubagentStop`
admission the event surface does not actually support.

`docs/research/claude-hooks-vs-pi-events.md:458` states that pi-subagents
"already publishes the events the bridge needs".
`docs/hooks-compatibility.md:23` more cautiously says the pair is "blocked on
pi-subagents wiring". The precise position, as of pi-subagents 0.56.0:

- `subagent:async-started` and `subagent:async-complete` are live and
  unrenamed, and 0.55.0 added `subagent:child-status`.
- **Synchronous runs emit neither start nor stop.**
  `subagent:foreground-complete` has a single emit site, reachable only via
  `onDetachedExit`.

The sentence is therefore true for the async lane and false for the sync one.
The research doc's bucket-B plan -- synthesize the sync half from `tool_call`
/ `tool_result` -- is unaffected and still correct; only the unqualified claim
needs the qualifier.

This one is inherited from an upstream-verification agent and was NOT
re-confirmed against pi-subagents source in the 2026-09-01 pass. Confirm the
single emit site before writing the qualifier.

Code seams: `docs/research/claude-hooks-vs-pi-events.md` (the bucket-B
paragraph at ~line 308), `docs/hooks-compatibility.md` (the `SubagentStart` /
`SubagentStop` row at line 23).

**Updated 2026-12-12** (upstream release review). pi-subagents 0.90.0
(nicobailon/pi-subagents#3318, commit 66e64869) emits
`task:subagent:lifecycle` for a foreground single run too, so the sync lane
now has a start and a stop signal. It covers single runs only: a chain or a
parallel run emits none. The payload holds no transcript and no last
message, so `SubagentStop`'s `agent_transcript_path` and
`last_assistant_message` still need another source. The qualifier changes:
the sync claim is now true for single runs and false for chain and parallel
runs. Read in the release notes and the commit, not run.

## RTREG-01: runtime agent and MCP registration evaluated and declined

**Reviewed 2026-12-13** (backlog review). The MCP half of this record is out of date. The extension now registers plugin servers at run time with Pi's built-in MCP (`bridges/mcp/builtin-registration.ts`, D-MB-10). The decline stands for pi-mcp-adapter's own `registerMcpServer` and for pi-subagents' `registerAgent()` only. The floor-cost reason no longer applies: the pi-subagents floor is `>=0.89.2`.

Surfaced across two upstream release reviews (2026-08-18..08-25 and
2026-08-24..08-31), which independently flagged the same shape. Filed as a
decision record so the next changelog mentioning it does not restart the
argument.

pi-subagents 0.53.0 added `registerAgent()`. pi-mcp-adapter 2.27.0 added
`registerMcpServer({pi, name, definition})`, and 2.28.0 / 2.30.0 extended it
to cross-extension registration over a versioned shared event contract (#443,
#453). All are the same offer: materialize a component in memory instead of
writing a file.

Declined, on four reasons that compound:

- **Ephemeral by design.** Both die with the process. Our recovery model is
  that `/reload` alone converges from on-disk state (NFR-2); runtime
  registration inverts it, and the adapter's own note calls registrations
  "never persisted".
- **Floor cost.** `pi-subagents/agents` does not exist below 0.53.0, against
  our optional peer floor of `>=0.35.0`.
- **Expressiveness gap.** `RuntimeAgentDefinition` cannot express `package:`,
  `memory:`, or `fast:`.
- **Worse collision behavior.** A runtime agent colliding with an on-disk one
  throws from `mergeRuntimeAgents`, which has three call sites and no
  wrapping -- poisoning agent discovery for the whole session rather than
  failing one agent.

What would reopen this: a persisted variant, or a Pi-side guarantee that
re-registration happens on `/reload` without our involvement. Neither exists
today.

The cross-extension contract (#443 / #453) was read at changelog and export
level only, not at the event-contract level. "Declined" therefore rests on the
persistence argument, which holds regardless of what that contract says.

## ~~FLOOR-01: bank pi 0.84.3 (#8424) as floor-bump justification, do not bump for it alone~~ -- CLOSED

Closed 2026-12-12 by the amendment of D-PFL-01. Every Pi that this extension supports has the 0.84.3 fix, because the floor passed 0.84.3 with D-PG1-15 (Pi 1.5.1) and is now Pi 1.9.1.

Surfaced by the upstream release review covering 2026-08-18..2026-08-25.

pi 0.84.3 fixed "failed extension factories leaving event subscriptions,
provider registrations, and default flag state active". We are exactly such a
factory: `index.ts:63` awaits `registerHooksBridge` (seven `pi.on` calls)
before registering `resources_discover`. On a host below 0.84.3, a throw
between those two points leaves hooks live while reconcile never runs -- hooks
firing against a half-built routing table, with no `/reload` path back
(NFR-2).

**Why not bump.** Both lifecycle handlers already wrap in try/catch and wrap
the notify again, and the hooks bridge's own async I/O precedes its `pi.on`
calls, so the common failure is already clean. The window is narrow and the
failing sequence has not been constructed -- this is defense-in-depth, not a
live bug. Raising `>=0.80.5` to `>=0.84.3` costs every user on an older host
(NFR-11) for a defect nobody has hit.

Bank it instead: when the next genuinely floor-worthy item lands, this is the
second justification that makes the move cheap to argue. [FMBOM-01]
deliberately does NOT count toward it -- its recommended fix avoids the floor
precisely so the bump stays optional.

## ~~TESTQ-01: act on the two-pass unit-test review corpus~~ -- CLOSED

Reconfirmed 2026-09-14: the archived completed requirements preserve this
closure. The new milestone promotes only the separately authorized follow-ups.

Closed 2026-09-11 by the `refine-unit-tests` milestone, which was cut from this
item. Disposition: `implemented`.

This is an umbrella item, so "the whole milestone carried it" is not a claim a
reader can check. The mapping from this item's own five numbered workstreams
onto the requirement IDs that carried each one, so the route can be walked
rather than trusted:

| this item's workstream | requirement IDs that carried it |
| --- | --- |
| 1. Production bugs -- 14 confirmed | `PDEF-01` through `PDEF-08` (Phases 2-3), plus `AUTH-01` for the authentication cluster |
| 2. The 9 operator decisions in `META-FINDINGS.md` | `RVAL-03` (Phase 1), which resolves them only after their current premises are revalidated |
| 3. The 13 ranked leverage items | `TREF-01` through `TREF-09` (Phases 4-6): hermeticity is `TREF-01`, the `git-ops-fake.ts` auth strip is `TREF-02`, the cast clusters are `TREF-03`, the injection seams are `TREF-04`, the fragment-assertion sweep is `TREF-07`, the approved splits are `TREF-09` |
| 4. Re-arm the inert gates (36 rows) | the `GGAT` family -- `GGAT-01`, `GGAT-03`, `GGAT-04` (Phase 7) |
| 5. Wire `test:coverage:direct` into the check chain | `RCOV-03` (Phase 8), with `RCOV-01` and `RCOV-02` supplying the honest baseline it gates against |

The framing requirements `RVAL-01` through `RVAL-04` (Phase 1) are what made
the corpus usable at all: all 110 files individually inspected, every report and
recorded finding mapped to a current disposition with live source and test
references, and stale, struck or displaced claims moved out of active scope with
explicit current evidence before any implementation was planned.
`.planning/milestones/refine-unit-tests-phases/01-live-evidence-revalidation/01-67-SUMMARY.md:128` records
the routing: "`TESTQ-01`, `FLOW-09`, `REASON-01`, and `FLOW-07` retain exact
routes through their terminal findings."

**This route is assembled, not stated.** No single artifact says "TESTQ-01 is
closed by these IDs"; the table above is read off this item's own workstream
list and the requirement clause text. Where a row rests on that inference it
rests on it, and a reader checking the route should start from
`.planning/milestones/refine-unit-tests-REQUIREMENTS.md` and the per-phase verification reports rather than
from this table.

This item's own calibration warning survives its closure and is now repository
policy rather than a caveat: per-pair coverage is not evidence of assertion
strength. `CONTRIBUTING.md` and `RCOV-03` both hold coverage to reachability
evidence only.

Original report follows.


Filed 2026-09-04 at the close of the unit-test-refactor review sweep. Deferred
by operator decision until the branch merges to main. This is ONE umbrella item
by design: the archived corpus carries the per-finding detail, and its findings
must NOT be re-filed here individually.

**Evidence:** `.planning/reviews/unit-test-adversarial/` -- 45 first-pass area
reports, 58 adversarial second-pass reports, briefs, and two synthesis
documents. See its README for provenance; all line references anchor to commit
`c8417fbc` on `features/unit-test-refactor`. Reading order: `META-FINDINGS.md`
(the plan-from document -- production-bug table, 13 ranked leverage items,
36-row inert-gate table, patterns to propagate, struck findings, 9 operator
decisions, sequencing), then `_AUDIT.md` (corrected tallies and the
per-reviewer calibration table saying whose clean verdicts to trust).

**Scale:** first pass 78 BLOCKER / 378 WARNING; adversarial pass added 231 /
708 and re-graded the first pass (~70% of recorded findings held; clean
verdicts held ~1 in 3). Numbers are the audit's marker counts, not the
reports' self-declared headers (27 of 58 headers disagree with their own body).

**What must be done, in severity order** (each expanded in META-FINDINGS.md):

1. **Production bugs -- 14 confirmed, several user-visible.** The NFR-10
   containment cluster leads: `assertPathInside`'s symlink+`..` bypass (latent,
   held only by unenforced caller convention), `info.ts` re-admitting
   resolver-refused paths, all eight commands-staging guards untested. Then the
   uncontained NFR-2 throw route in `index.ts`, the lock-held uninstall
   `{unreadable}` mislabel, substring-based reason classification flippable by
   user-controlled names, `update.ts` discarding leak descriptors,
   `writePidTable` copy-after-first-await, `mapPiToClaudeToolName` returning
   `Object.prototype` members, `compileIfPredicate`'s empty-inner inversion,
   agents multi-directory discovery silently dropped, `import/execute.ts`
   void-switch that can vanish a marketplace, the CR-01 reconcile dead-end
   (P-1; confirm with a fixture before fixing), the stale compact-trigger
   peer-dep belief pinned five layers deep, and `transaction/rollback.ts`
   having zero production callers.
2. **The 9 operator decisions** in META-FINDINGS' Decisions section -- several
   gate the mechanical work (catalog-UAT re-target must ride the same change
   as the planned file split; the coverage gate will go red broadly when
   enabled). Decide these before cutting tickets.
3. **The 13 ranked leverage items** -- top of the list: hermeticity
   (`getAgentDir()` env read + `homedir()`-derived reads; one
   parameter-narrowing dissolves ~14 hand-rolled helpers), the
   `git-ops-fake.ts` auth-strip (22 workaround sites across 12 files), the
   cast clusters (test-only fix unblocked today via the existing strong-mock
   boundary factories), the injection seams (one 17-module ticket), and the
   fragment-assertion sweep (only with the three recorded caveats --
   same-payload-sibling check, input widening, catalog-gate ownership).
4. **Re-arm the inert gates** (36 rows) under the recorded acceptance
   criterion: every scanning gate proves it visited its targets and carries
   synthetic offender/benign rows in the spelling the guarded code actually
   uses.
5. **Wire `test:coverage:direct` into the check chain.** The script exists and
   enforces; `npm run check` runs only its negative control. It exits 1 today
   on 7 one-branch shortfalls, all in `edge/` (the D-116-01a ledger; entries
   21-22 were found removable via `for...of`).

Measured baseline to re-verify against: 204 test/source pairs = 190 complete /
7 type-only / 7 accepted-shortfall (`coverage/all-pairs-report.ndjson`,
regenerated 2026-09-04, reproducible). Calibration warning that frames the
whole item: 93% pair completeness coexists with ~231 surviving-mutation
BLOCKERs -- per-pair coverage is not evidence of assertion strength.

Code seams: named per-finding throughout the corpus; the two synthesis
documents carry `file:line` for every claim.

## NAMEFOLD-01: generated-name collision checks compare bytes, filesystems fold

**Reviewed 2026-12-13** (backlog review). The mechanism below is out of date, and the substance is open. The three `assertNo*Collisions` gates are gone. Collisions are now first-wins maps at discovery (`bridges/commands/stage.ts`, `bridges/agents/discover.ts`), and their keys are still exact strings, so a case-folding filesystem can still merge two names.

Surfaced by the Phase 110 code review (WR-07, 2026-09-05). Every generated
resource name in this extension becomes a path basename, and every collision
gate compares names as exact strings:

| gate | file | becomes on disk |
| --- | --- | --- |
| `assertNoAgentCollisions` | `bridges/agents/convert.ts` | `<scopeRoot>/agents/<name>.md` |
| `assertNoCommandCollisions` | `bridges/commands/stage.ts` | prompt file per command |
| `assertNoWorkflowNameCollisions` | `domain/workflow-script.ts` | `<savedDir>/<name>.json` (engine, `dist/workflow-saved.js`) |

Two names that differ only by ASCII case, or only by Unicode normalization form,
pass every one of these gates and then name the SAME file on a case-insensitive
volume (APFS/HFS+ default, NTFS) or a normalizing one. One artifact silently
overwrites the other -- the misnaming the collision gates exist to prevent,
arriving through a door none of them watches.

The review proposed folding the key (`name.normalize("NFC").toLowerCase()`) in
the workflows gate. That was declined for the workflows gate alone, for two
reasons worth preserving here:

- **It would make one gate disagree with its four siblings.** The exposure is
  identical for agents, commands and skills; fixing one leaves a rule that reads
  as arbitrary at the other four.
- **Folding refuses installs that work.** On a case-sensitive volume -- Linux,
  which is the only platform CI runs -- `acme:Ship` and `acme:ship` are two
  distinct working files. A fold turns that into a hard install failure for the
  whole plugin. **This reason holds only for the case and normalization
  variants. It is false for the lone-surrogate variant recorded below**, which
  collapses on every platform.

So the real question is a policy one, and it is repo-wide: does this extension
promise that an install portable across volumes, or does it promise that an
install valid on THIS volume succeeds? Candidate directions:

- fold on every gate, accepting the Linux-side refusals (portable-by-default)
- warn rather than refuse on a fold-only clash, keeping the install (matches the
  workflow milestone's own never-turn-a-reading-into-a-refusal anchor)
- probe the target volume's behavior and fold only when it actually folds
- do nothing and document the exposure

`test/domain/workflow-script.test.ts` currently pins the NFC/NFD pair as
explicitly NOT colliding, so whichever direction wins has a test to retitle.
`.planning/WINDOWS.md` is the other document this touches.

### Amended 2026-09-05: a third variant, which is not a policy question

The Phase 110 iteration-2 review (WR-12) found a third way two distinct
generated names name one file, and it does not belong to the policy question
above: a name carrying a **lone surrogate**.

A lone surrogate has no UTF-8 encoding, so Node substitutes U+FFFD when it turns
the name into a path. Measured on Linux/ext4:

```text
writeFileSync(dir + "/acme:\uD800.json", "A");
writeFileSync(dir + "/acme:\uDC00.json", "B");
readdirSync(dir) -> [ "acme:<U+FFFD>.json" ]   // one entry
readFileSync(a)  -> "B"                        // A silently overwritten
```

Two facts separate this from the case and normalization variants:

- **The collapse is at the encoding layer, not the volume layer.** It happens on
  every platform, so the "on Linux they are two distinct working files" reason
  recorded above does not apply. Nothing is refused that would otherwise work.
- **Nothing accepts such a name downstream.** The host engine screens only
  `\p{Cc}` and `\p{Cf}`, so `isSafeSavedWorkflowName` admits it and
  `sourcePath` writes `${name}.json` -- meaning the engine's own save/load pair
  loses one of the two as well.

**Closed for the workflows gate.** `domain/name.ts::generatedWorkflowName` now
refuses a generated name matching `/\p{Cs}/u`, with the pair of lone-surrogate
rows and a well-formed-astral acceptance row pinned in `test/domain/name.test.ts`.
The screen is documented at its site as the one place this gate deliberately
exceeds the engine.

**Still open for the sibling gates.** `assertNoAgentCollisions` and
`assertNoCommandCollisions` compare exact strings over names that also become
path basenames, and `assertSafeName` has no surrogate screen, so agents and
commands keep this exposure. Whether it is worth a shared screen is the part of
this entry that remains a decision.

<!--
Pruned 2026-09-07: HKPS-01 shipped as quick task 260907-qqo (commits
e901432b, ed0bf623, ae06d27f). `PowerShell(...)` if-field rules now compile
to a sixth `powershell` predicate arm: case-insensitive matching, upstream's
alias canonicalization (table mirrored verbatim from Claude Code v2.1.251),
compound split on `;` `|` `&&` `||` and newline, backtick-as-escape, `$(...)`
recursion, no wrapper stripping. Both command arms now guard on
`event.toolName` so `Bash(...)` rules no longer fire on powershell events.
-->

## ~~SWTEST-01: the Sonar way ruleset stops at `extensions/`; `test/` is unmeasured by it~~ -- CLOSED

**Closed 2026-09-14 — test-backlog Phase 2.** The three assertion rules now
run as errors on tests. Seven exact type-only owner files retain their compile-time
proofs; five helper/strict-mock cases have narrow, explained analyzer controls.
The overload proof now also checks the full runtime outcome. Thirteen planted
violation/benign controls pass, including controls that re-enable the exempt rule.
The current full recommended scan found 1,083 flags across 354 files; all clusters
have measured dispositions in [02-SONAR-POLICY.md](phases/02-sonar-rules-for-tests/02-SONAR-POLICY.md).
Independent [verification](phases/02-sonar-rules-for-tests/02-VERIFICATION.md) passed
4/4; full lint, typecheck, Fallow, formatting, direct checks, and 6,016 unit tests
passed with exact 100% aggregate production coverage. Original filing follows
as historical evidence; its counts and proposed dispositions are superseded.

Filed 2026-09-07 alongside the change that adopted the ruleset (`fe1313c6`,
quick task 260907-qsx). Deferred deliberately, with the cost measured rather
than guessed, so the decision is a scoping call and not a discovery exercise.

`eslint.config.js` runs `sonarjs.configs.recommended.rules` over
`extensions/pi-claude-marketplace/**/*.ts` only. That scope mirrors
`sonar.sources`. The test tree is outside it for two independent reasons:
`sonar.test.exclusions=test/**` means SonarCloud never reads it, so there is
no upstream parity pressure; and the same ruleset reports 1021 problems there
today.

**There is no blanket exemption to lean on.** The `test/**/*.ts` block turns
off five sonarjs rules and a handful of typescript-eslint ones, nothing more.
Every other active rule already runs on the test tree and passes. So this is
an opt-in decision about 1021 specific findings, not a wall.

**The measured breakdown**, from the full ruleset against `test/`:

| Count | Rule | Reading |
|---|---|---|
| 797 | `void-use` | The house `void (x satisfies T)` compile-time assertion idiom, plus `void symbol;` to mark an intentional reference. Not a defect. |
| 48 | `no-alphabetical-sort` | Probably real. `.sort()` with no comparator. |
| 46 | `publicly-writable-directories` | Fixture temp paths. |
| 34 | `no-hardcoded-passwords` | Fixture credentials. |
| 14 | `no-unused-vars` | Overlaps the typescript-eslint rule already configured with a `^_` ignore pattern. |
| 13 | `super-linear-regex` | Probably real; worth reading. |
| 12 | `assertions-in-tests` | See below. |
| 10 | `different-types-comparison` | Probably real. |
| 8 | `no-nested-conditional` | Currently `off` for tests by choice. |
| 7 | `no-empty-test-file` | See below. |
| 6 each | `regex-complexity`, `no-identical-functions`, `no-clear-text-protocols` | |
| 4 | `no-misleading-array-reverse` | |
| 2 each | `no-trivial-assertions`, `no-os-command-from-path`, `no-invariant-returns` | |
| 1 each | `no-extra-arguments`, `use-type-alias`, `no-nested-template-literals`, `no-selector-parameter` | |

Drop `void-use` and roughly 224 remain, most of them fixture artifacts.

**The reason to pick this up is narrower than the total, and it is the
interesting part.** Three of these rules measure assertion strength directly:
`assertions-in-tests` (S2699, a test with no assertion at all, 12 hits),
`no-empty-test-file` (S2187, 7 hits) and `no-trivial-assertions` (S5914, an
assertion that cannot fail, 2 hits). That is 21 findings against exactly the
gap [TESTQ-01] names in its own calibration warning -- "93% pair completeness
coexists with ~231 surviving-mutation BLOCKERs; per-pair coverage is not
evidence of assertion strength". These three rules are a cheap, automated
probe for that class, and nothing in the repo currently runs them.

Direction for later: do NOT enable the ruleset wholesale on `test/`. Enable
the three assertion-strength rules first and read their 21 findings, since
they carry the value and are separable from the noise. Then decide the rest
per cluster: `void-use` should almost certainly stay off for the test tree
(the idiom is deliberate and documented), the fixture clusters
(`publicly-writable-directories`, `no-hardcoded-passwords`) want a
`test/fixtures/**` carve-out rather than a rule-level disable, and
`no-unused-vars` should be left to the typescript-eslint rule already
configured for it rather than run twice under two ignore patterns.

Sequence it against [TESTQ-01] rather than beside it. That item already owns a
large test-quality corpus with 9 operator decisions pending, and its
`test:coverage:direct` work would collide with a broad test-tree lint change.

Code seams: `eslint.config.js` (the Sonar way block, currently scoped to
`extensions/`; and the `test/**/*.ts` block that disables five sonarjs
rules), `.planning/codebase/CONVENTIONS.md` (the "Sonar way on `extensions/`
only" bullet, which states the scope this item would change).

## ~~PMAN-01: a bare `<pluginRoot>/plugin.json` is never read~~ -- CLOSED

**CLOSED 2026-10-26** at the plugin-lifecycle milestone start: already fixed. `domain/manifest-path.ts` `MANIFEST_CANDIDATES` reads the wrapped then the bare `plugin.json` at every reader, and `domain/component-paths.ts` normalizes paths before the dedup check (#198, 8b6ac3bc). Original report follows.

Surfaced 2026-09-09 while correcting [UDISP-01]. Verified by source read,
against the installed Claude Code CLI v2.1.236, and against the four
plugins named below, each fetched at the sha its `marketplace.json` entry
pins.

**The gap:** Claude Code accepts both
`<pluginRoot>/.claude-plugin/plugin.json` and a bare
`<pluginRoot>/plugin.json`. We only ever build the wrapped path, at two
independent hardcoded call sites -- `domain/resolver.ts:627`
(`readManifest()`) and `orchestrators/plugin/shared.ts:921`
(`resolvePluginVersion()` tier 1). On a stat miss `readManifest` returns
`{ ok: true, manifest: null }`, so an absent manifest is deliberately
non-fatal. Bare-manifest plugins therefore install fine. We silently ignore
a manifest that is there.

**Who ships it:** four plugins in the official Anthropic marketplace ship
the bare form today.

| Plugin | Repository | Declared skills |
|---|---|---|
| `ui5` | `github.com/UI5/plugins-coding-agents` | `["./skills/"]` |
| `ui5-modernization` | `github.com/UI5/plugins-coding-agents` | `["./skills/"]` |
| `ui5-typescript-conversion` | `github.com/UI5/plugins-coding-agents` | `["./skills/"]` |
| `ui-theme-designer` | `github.com/SAP/ui-theme-designer-plugins-for-coding-agents` | `["./skills/ui-theme-designer-help", "./skills/ui-theme-designer-design-tokens"]` |

The three UI5 plugins ship theirs at `plugins/<name>/plugin.json`. None of
the four declares commands, agents, `mcpServers`, hooks, or any unsupported
kind.

**Severity: no component is dropped today.** Three independent reasons.

1. `collectStrictComponentKind` (`domain/resolver.ts:1051`) probes
   `<pluginRoot>/skills` and adds it additively and unconditionally, so the
   convention path already yields the same set the declarations name.
   Checked against the git trees: `ui5` has 8 skill directories under
   `skills/`, and `ui-theme-designer` has exactly the 2 it names.
2. The declared versions do not land either. All four are git-subdir
   sources with a pinned sha, and `deriveInstallVersion`
   (`orchestrators/plugin/install.ts:640`) makes a resolved sha replace the
   whole three-tier ladder, so `plugin.json`'s `version` is unreachable for
   them by design.
3. The manifest `description` is not consumed anywhere in `extensions/`.

So this is a parity gap with no in-the-wild victim in the official
marketplace today.

**The obvious fix carries a regression trap, and that is why this entry is
worth reading.** The resolver dedups component paths by raw relative-path
string (`addComponentPath`, `domain/resolver.ts:1001`), so `"./skills/"`
and `"skills"` are two distinct keys. A naive fallback yields
`componentPaths.skills = ["./skills/", "skills"]` and enumerates one
directory twice. The skills bridge dedups by generated name, first wins, so
nothing breaks -- but `ui5` would emit 8 spurious "ignoring duplicate"
warnings per install and `ui-theme-designer` 2. That is an output
regression on exactly the plugins the fix is for.

Direction for later: try the two paths in order at BOTH call sites --
`.claude-plugin/plugin.json` first, then bare `plugin.json` -- and add a
normalized dedup key so `"./skills/"` and `"skills"` collapse to one. Keep
the miss non-fatal. A malformed bare `plugin.json` must still route to the
existing `malformed plugin.json: ...` reason rather than being silently
skipped.

An absent `plugin.json` needs no change and is not part of this item.
Upstream accepts absence too: `learn-with-coursera` and `amd-skills`
install, and their skills are discovered by directory convention. Our
`manifest: null` behavior already matches.

Code seams: `domain/resolver.ts` (`readManifest` line 627, the wrapped path
that needs the ordered fallback; `addComponentPath` line 1001, the
raw-string dedup key that needs normalizing; `collectStrictComponentKind`
line 1051, the additive convention probe that masks the gap today),
`orchestrators/plugin/shared.ts` (`resolvePluginVersion()` tier 1, line
921, the second hardcoded wrapped path), `orchestrators/plugin/install.ts`
(`deriveInstallVersion` line 640 -- evidence that the version tier is
unreachable for these four, so no change is needed there).

## NEGCTL-01: the direct-coverage negative control cannot capture its child's stderr on Node 26 — CLOSED

Closed 2026-09-14 in test-backlog Phase 1. The failure was isolated to the
sandbox/process-pipe observation path on Node v26.8.2; file-backed separate
stdout/stderr capture preserves the exact CLI diagnostic. Launch errors,
signals, wrong status, and missing diagnostics have discriminating controls.
The full negative suite passes inside and outside the sandbox; independent
GSD review found no issues and verification passed 5/5. See
[verification](phases/01-reliable-negative-controls/01-VERIFICATION.md).
The original report below is preserved as history.

Carried out of the `refine-unit-tests` milestone close (2026-09-13) as an open
audit item. Recorded during Plan 06-39 repository verification.

`npm run test:coverage:direct:negative` asserts that the child process writes
`Path is outside the project` to `stderr`. Under Node 26 the spawned child exits
non-zero with an **empty** captured `stderr`; running the identical child command
directly in a shell does emit the expected message. So the control's subject
behaves correctly and only the capture is broken.

Why it matters more than a flaky test: this is the negative control for the
direct-coverage gate -- the thing that proves the gate fails when it should. A
control that cannot observe its own failure signal is the "green run that checked
nothing" class this project has already been bitten by. It currently passes on the
Node version CI pins (24), so nothing is red today; the exposure is that a future
Node bump silently converts the control into a no-op.

Not caused by the update-owner extraction that surfaced it: the positive
direct-coverage gates for both new owners read 100%, and the negative-control
source was unchanged by that plan.

Candidate directions:

- assert on the child's exit status plus a stdout/stderr union, rather than on
  `stderr` alone
- reproduce under Node 26 first and determine whether this is a Node change in
  how a failing child's stderr is flushed, or an artifact of how the harness
  spawns it
- if it is a Node behavior change, check whether any OTHER subprocess-asserting
  test in the tree makes the same assumption

Code seams: `scripts/test-coverage-direct.negative.mjs:134` (the capture and the
assertion), `package.json` (`test:coverage:direct:negative`), `.github/workflows/ci.yml`
(pins Node 24, which is why this is latent rather than red).

## ~~E2EIMP-01: three `import` e2e tests assert a summary header the command no longer emits~~ -- CLOSED AS STALE

**Revalidated 2026-09-14 (test-backlog HIST-01):** the current tests already
assert the folded marketplace grammar. `env -u PI_CODING_AGENT_DIR node
test/e2e/import-command.test.ts` passes all three cases (3 pass, 0 fail) on
Node v26.8.2. No test rewrite is needed. The original report below describes
a condition that no longer exists.

Carried out of the `refine-unit-tests` milestone close (2026-09-13) as an open
audit item. Originally recorded in Phase 25, which archived with milestone v1.4.1.

Three cases in `test/e2e/import-command.test.ts` fail: `import imports enabled
Claude settings across both scopes`, `import --scope project narrows writes to
project scope`, and `import reports source mismatches and skips dependent
plugins`. All three match on a `Claude plugin import summary` header. The command
no longer renders that header -- it emits the v2 marketplace block grammar
instead. The tests encode a retired output contract, so this is drift in the
assertions, not a regression in `import`.

Scope note, so this is not over-read: the failures are confined to the `import`
command's output surface. The source-load runtime smoke in the same suite passes,
including the test that matters for extension loading (`real Pi runtime package
bin loads the extension under isolated HOME and cwd`).

Why it has stayed open: `test/e2e/**` is excluded from `npm run check`, so these
never gate a commit. CI does run `pinned e2e tests` as its own job, which is where
they would surface.

Candidate directions:

- re-derive each expected string from the current block grammar rather than
  patching the three literals, so the next grammar change fails loudly in one place
- check whether the assertions should target the notification vocabulary
  (`shared/notification-grammar.ts`) instead of rendered stdout, which is what the
  unit suites do

Code seams: `test/e2e/import-command.test.ts` (the three cases and the header
regex), `extensions/pi-claude-marketplace/orchestrators/import/execute.messaging.ts`
(the message builder that replaced the old header), `package.json`
(`test:e2e`, and the `check` chain that excludes it).

<!--
Pruned 2026-06-08: both prior items shipped in v1.10 Error Attribution.
- "Install error misattribution when marketplace is missing" -> closed by ATTR-01..10
  (every op converges on the marketplace-subject `{not added}` model; see
  test/orchestrators/plugin/install.test.ts "ATTR-01").
- "Structural `{not added}` variant for `PluginInfoMessage`" -> closed by TYPE-01..04
  (dedicated `marketplace-not-added` kind in shared/notify.ts; placeholder/sole-reason
  renderer carve-out removed).
-->

## ~~CASCADEAX-01: the cascade `dropped` fold reads its axes structurally, so a new kind is silently ignored~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 5 (PR #285). Disposition: fixed (D-PL5-15).


Surfaced by the Phase 112 research (2026-09-05), while measuring the blast radius
of widening `UnstageOutcome.dropped` with a `workflows` axis.

Widening the type produces 12 `tsc` errors — **none of them at the two sites that
matter**:

| site | file | why the compiler stays quiet |
| --- | --- | --- |
| `applyPartialCascadeFold` | `orchestrators/plugin/shared.ts:1188` | reads `dropped` structurally rather than by exhaustive destructuring |
| hand-rolled duplicate | `orchestrators/marketplace/remove.ts:325-335` | same shape, independently written |

Both therefore keep compiling and silently omit the new axis from the fold. This
is the same defect class this project has already shipped repeatedly: adding a
member to a closed set compiles clean at every derivation site that reads the set
structurally instead of exhaustively.

**Separately and pre-existing:** `remove.ts`'s filter is four-axis and already
omits the `hooks` axis — a divergence that predates the workflows work entirely.
Phase 112 adds only `workflows` and files this rather than fixing it, per
CLAUDE.md's surgical-changes rule.

**The durable fix** is not to add one more axis. It is to make the fold
exhaustive so the compiler leads on the next kind — an exhaustive destructure, a
`Record<UnstageAxis, …>` keyed on the union, or an `assertNever` arm. Any of the
three converts a future silent omission into a build error. Doing this while
touching `remove.ts` for an unrelated reason is the cheapest moment.

## ~~WARN-01: a failed install discards every bridge's prepare warnings~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 1 (PR #281). Disposition: fixed. Failed installs, updates and reinstalls show the staging warnings of the phases that ran (D-PL1-13, D-PL1-14, D-PL1-24).


Surfaced by the Phase 112 code review, iteration 2 (WR-04). Not workflows-specific
and not repairable inside a workflows phase, which is why it is filed here rather
than as a phase criterion.

`InstallCtx.bridgeWarnings` has exactly one consumer, `collectPostCommitWarnings`,
which the install orchestrator calls only after the ledger has returned and the
state record has been committed. The array is not a member of
`InstallLedgerSummary`, and the failure arm composes its `PluginFailedMessage`
from the thrown error and the rollback partials. So when any bridge phase throws,
`runPhases` unwinds and the whole context — including every warning pushed into it
by the phases that already succeeded — is discarded.

Reinstall has the same shape from the other direction: `bridgeWarnings` is
composed only after `replaceAll` returned, so a throw there loses the same
warnings.

What the user loses is the prepare's observations about the SOURCE — refused
scripts, unreadable files, skipped directories, agents-index corruptions,
duplicate-name skips. Those describe why the install may be worth retrying, and a
failed run is exactly when they are worth reading. The loss is bounded: the
observations are properties of the source, so a retry re-derives them.

The narrow per-bridge fix (catch the commit and `appendLeaks(err, warnings)`) was
considered and rejected. It routes discovery warnings through a carrier whose
documented meaning is a manual-cleanup hint, and applying it to one bridge makes
that bridge inconsistent with the other five for a defect all six share.

**The durable fix** is a channel: either give `InstallLedgerSummary` a warnings
member the failure arm can read, or have `runPhases` surface the context's
accumulated warnings alongside its `RollbackPartial[]`. Either converts a
discarded array into a rendered one for every bridge at once.

## ~~WFLOW-01: the `info` surface reads every candidate workflow script body, uncapped~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the body records the close of 2026-09-21, and the heading was left unmarked. `WORKFLOW_SCRIPT_MAX_BYTES` (`bridges/workflows/discover.ts`) caps each script read at 512 KiB (0.20.0). Original report follows.

Raised by the Phase 113 code review as IN-02 and deliberately not fixed there.

`discoverPluginWorkflows` must read each candidate script's body, because a
workflow's command name lives in its `meta.name` rather than its filename. The
read-only `info` surface consumes that same discovery pass, so `info` on a
workflow-bearing plugin reads every `.js` under every declared workflows
directory, with no size ceiling and no cap on the number of files. A plugin
shipping a large generated script makes a read-only command do proportional IO.

**Why it was not fixed in place.** `info` and the install-time stage share ONE
discovery pass -- that sharing is deliberate and documented in
`bridges/workflows/types.ts` and the discovery module header. So a size ceiling
added for `info` also applies to `install`, which would begin refusing large but
perfectly well-formed third-party scripts. That is a product decision, not a
cleanup: it needs a ceiling number nobody has chosen, and "too large to inspect"
is a new user-visible string requiring both tense tables, a paired catalog
fixture, and a UAT case. The review itself hedged ("if a bound is wanted").

**What a scoped item must decide.**

1. The ceiling: bytes per script, and whether a file count per directory is also
   needed.
2. Whether `install` shares the ceiling or only `info` does. If they diverge,
   the shared-discovery-pass claim in `types.ts` stops being true and the header
   must change with it.
3. The refusal wording in both tenses, plus its catalog states.

**Not urgent.** The read is bounded by what the plugin author shipped, and a
plugin that large is already pathological. It is filed so the uncapped read is
a recorded decision rather than an oversight.

Closed 2026-09-21 on the workflows branch: the ceiling is Claude Code's own.
Its plugin-workflow loader (2.1.267 binary) skips a script above 524,288 bytes
with a warning, so discovery now `lstat`s each candidate and skips one above
that size before reading it, on `install` and `info` alike, with both tense
phrases and a per-file line. `WORKFLOW_SCRIPT_MAX_BYTES` in
`domain/workflow-script.ts` is the one declaration.

## RCSEAM-01: `applyReconcile`'s three uncaught per-entry loops cannot be tested

**Reviewed 2026-12-13** (backlog review). Partly covered. "No input reaches a throw" no longer holds: the add and install loops rethrow `InvalidGitHubBaseUrlError` by design (GHB-03), and tests and two `apply.feature` scenarios drive that path. `uninstallPlugin` is injected. Add, install, and toggle are still not injectable.

Residue of the WINDOWS id 9 waiver (decided 2026-09-02). The exposure itself was
reviewed and accepted; this item records only the actionable half.

`applyPlan` in `orchestrators/reconcile/apply.ts` drives three per-entry loops --
marketplace add, plugin install, plugin toggle -- with no per-entry catch. The
arms were removed under the unreachable-code rule, because `addMarketplace`,
`installPlugin` and `setPluginEnabled` each answer with a typed outcome for every
throw they can meet. That claim rests on an internal contract, and no test can
check it: all three orchestrators are STATIC imports, and `ApplyReconcileOptions`
exposes no injection seam, so `test/orchestrators/reconcile/apply.test.ts`
physically cannot plant a throwing collaborator. Contrast the two loops that kept
their catch, which ARE covered, because `raceStateFromRead` gives the test a way
to force the throw.

**What a scoped item would decide.** Whether the three orchestrators become
injected collaborators on `ApplyReconcileOptions`, and if so how that squares
with D-115-03 and CONVENTIONS.md, which forbid a test-only DI seam. A seam that
is genuinely part of the function's public interface (the pattern
`makeMockGitOps` / `makeMockCredentialOps` already follow) satisfies both; a
`_setXForTest`-style hole does not.

**Not a live defect.** No input reaches the removed arms today, which is why
restoring them is not the answer either -- they would be branches no test can
enter, breaking the 100% direct-branch-coverage requirement that pairs
`apply.ts` with its owner suite.

## VSTALE-01: state one `covered_files` rule for VERIFICATION.md and apply it to every phase

Carried from the workflows-replay close (WINDOWS #66, #80; OPEN-QUESTIONS Q1).

A phase's `VERIFICATION.md` lists the files its conclusions depend on and stores
a digest over them; any later edit to a listed file flips the phase to `stale`.
Both failure directions were observed on this milestone:

- **Too broad** (#66): a list naming a file a later pass rewrites makes its
  phase permanently un-completable. Phase 114 went stale from a docs quick task,
  again from the messaging-guide rewrite, and phases 114-117 went stale together
  when main was merged in -- none of those edits changed what the phases graded.
- **Too narrow** (#80): the inclusion rule was picked per phase. Phase 114 listed
  its CONTEXT, REVIEW and REVIEW-FIX files while omitting PATTERNS, RESEARCH,
  SECURITY, VALIDATION and `deferred-items.md`; the one that moved during the
  quick task was never seen, and the one that DID trip the signal was caught by
  luck of inclusion.

**Why it is a decision, not a fix.** Any rule change alters what `stale` means
for every phase in the workstream, and phase completion is computed from it.
Picking a rule per phase is what produced the inconsistency.

**Recommendation.** Cover what a criterion actually grades, plus the phase's
own PLAN and SUMMARY files. Exclude CONTEXT, RESEARCH, PATTERNS, REVIEW and the
sibling SECURITY / VALIDATION artifacts -- no criterion grades them. Do it as
its own task: it touches every phase's report and can flip completion state on
the spot. The four `stale` phases at this milestone's close were re-derived
rather than re-listed, so the rule question is still open.

## ~~WLREC-01: does the succeeded-arm record the right workflow names on a staging-cleanup leak?~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the question is answered by a test. "WR-01: a workflows staging-cleanup leak is a recorded failure over a committed record" (`test/orchestrators/plugin/update-flow.test.ts`) drives the leak on a real tree and asserts that the record holds the staged names and that the retired envelope is gone. The code is now in `orchestrators/plugin/update-swap.ts`. Original report follows.

Carried from the workflows-replay close (WINDOWS #79; OPEN-QUESTIONS Q2).

`orchestrators/plugin/update.ts` sets `resources.workflows` from the prepare's
`stagedNames` when the commit succeeded, and from the commit-reported
`placedNames` otherwise, on the rationale "on a commit that ran, what it staged
is the truth." A staging-cleanup leak is a recorded failure over a commit that
fully succeeded -- and the comment directly above that line reasons about that
exact case: envelopes left in `.previous/` rather than at their targets, a false
`{stale workflow command}` stamp on the next update, phantom `info` rows. So the
arm whose premise is "the commit ran, therefore the intent is the truth" is the
arm that handles the case where the commit ran and the placement did not
survive.

Surfaced while writing the WLIF-02 architecture gate, which could not be written
to the property as originally promised.

**To settle it:** drive the leak path against a real tree and observe what the
record carries. Do not decide it from the source; the source is what disagrees
with itself.

## ~~RLHINT-01: the messaging guide's reload-hint mechanism claim is stale~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: `docs/messaging-style-guide.md` now states the mechanism: the trailer shows when any row carries `needsReload: true` (RLD-02, SNM-33), which is what `shouldEmitReloadHint` (`shared/notification-summary.ts`) does. Original report follows.

Carried from the workflows-replay close (WINDOWS #74; OPEN-QUESTIONS Q3).

`docs/messaging-style-guide.md` describes the `Run /reload` trailer as emitted
on a status-set test plus a cascade kind. `shouldEmitReloadHint`
(`shared/notify.ts`) instead OR-reduces a caller-stamped per-row `needsReload`,
with a kind-level short-circuit for info surfaces and
`reconcile-applied-cascade`; its own comment says "no status-token or
cascade-kind inference." `needsReload` occurs 34 times in `notify.ts` and once
in the guide.

**To settle it:** measure the `needsReload` plumbing across every producer that
stamps it, then restate the guide at the grade that holds. A doc pin
(`test/architecture/messaging-guide-doc-pins.test.ts`) should bind the restated
sentence to the source the way the variant names are bound.

Note 2026-10-05: `ce38da6a` deleted that test with the other documentation
agreement tests, so the restated sentence gets no doc pin; settle it by editing
the guide alone.

## PCERR-01: `PathContainmentError` interpolates the untrusted path raw

Carried from the workflows-replay close (WINDOWS #64; OPEN-QUESTIONS Q6).

`shared/path-containment.ts` interpolates the untrusted resolved child path into
its message, so escaping a caller's label cannot close the forgery. Five bridges
share the class and there are 58 measured `assertPathInside` call sites.

**Scope before touching.** This is the widest blast radius of anything carried
from the milestone: every caller's error text, every test that pins one, and
the redaction pass (`redactAbsolutePaths`) that some surfaces already apply
downstream. A scoped item decides whether the path belongs in the message at
all, or only in a structured field the renderer redacts.

## ~~WSTOR-01: the W1/W2/W3 storage assertions were never driven against a live engine~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the body records the close of 2026-09-21, and the heading was left unmarked. `test/live-uat/workflow-storage-canary.mjs` is in the tree, and `test/live-uat/README.md` documents its run. Original report follows.

Carried from the workflows-replay close (WINDOWS #72; OPEN-QUESTIONS Q7).

The storage assertions in the archived phase-105 verification were never driven
against a live engine, and their driver
(`test/live-uat/workflow-storage-canary.mjs`) was never re-landed on this
branch. The storage half of the host-engine contract rests on a source read;
the `agent()` failure half was measured at 3.10.1 and refuted the source read.

**To settle it:** re-land the driver and run it the way the `agent()` failure
canary was run -- a disposable `npm install --prefix` scratch engine plus
`PI_WORKFLOW_ENGINE_ROOT`, with the negative control.

Closed 2026-09-21 on the workflows branch: `test/live-uat/workflow-storage-canary.mjs`
landed and was driven against engine 3.13.0 in both scopes (W0-W5 all PASS),
with `--invert`, a missing engine and an out-of-sandbox agent directory each
exiting 1. The transcript is in `test/live-uat/README.md`; the compatibility
doc's storage claims carry the `runtime-measured at 3.13.0` grade.

## WPIN-01: machine-check the engine internals the compatibility doc cites

**Reviewed 2026-12-13** (backlog review). Partly covered. `docs/workflows-compatibility.md` now cites files and symbols of engine 3.15.0, not 15 line ranges of 3.10.1. The tests install the engine floor (`scripts/install-test-peers.mjs`), and `features/workflow/refusals.feature` runs the engine's admission refusals against it. Open: a check that a cited symbol or the blocklist moved.

Carried from the workflows-replay REQUIREMENTS.md at archive (it was a deferred
Future Requirement there) and folds in WINDOWS #61 (OPEN-QUESTIONS Q8).

`docs/workflows-compatibility.md` cites 15 exact line ranges inside
`@quintinshaw/pi-dynamic-workflows` 3.10.1, which this repo does not vendor, and
instructs a human to re-read the vendored `DETERMINISM_BLOCKLIST` and the
envelope/storage internals on every engine bump. No gate can detect that an
upgrade moved them.

Re-read by hand once, 2026-09-21, against 3.13.0: the admission checks, the
blocklist, the name validator, `workflow-paths.ts` and the registration path
are byte-identical, and the doc now says so per claim. The machine-check is
still open; the storage canary (WSTOR-01) covers the layout half at run time.

**What a scoped item decides.** How to make the re-read machine-checkable
without declaring the engine as a dependency, which is out of scope (a 0.x
package with ~50 releases since May 2026 and no exported contract). The
scratch-engine route above (WSTOR-01) is the only recorded way to reach the
package's source from a test.

## ~~ENBL-DEP-01: a cascade enables a disabled, already-installed dependency~~ -- CLOSED

**CLOSED 2026-09-21** by v1.20 Phase 8 (EDEP-01, EDEP-03), plans 08-01 and
08-03. Both halves of the operator rule now hold: a plugin asked for by
name (Phase 4) OR by another plugin's dependency declaration (this phase)
becomes enabled, with nothing left for the user to remember to do.

Walking the "Scope when picked up" list against what actually closed it:

- **"the cascade's RESV-05 arm enables the disabled member through the
  existing enable branch instead of skipping it"** -- closed on BOTH call
  sites. 08-01's `enable <plugin>` resolves its own declared dependency
  closure and re-materializes every installed-and-disabled member through
  its record (`orchestrators/plugin/enable-disable.ts::buildEnableCascadeMemberPhase`).
  08-03's `install <plugin>` cascade does the same for an already-installed,
  disabled member it meets mid-closure
  (`orchestrators/plugin/install-cascade.ts::buildReEnableMemberPhase`,
  `partitionAlreadyInstalled`) -- RESV-05's general (enabled) case is
  otherwise untouched.
- **"retire the `dependency disabled` skip row (a catalog removal: fixture,
  both contract constants, length lock, both enumeration pins)"** -- closed
  by 08-03: the token is gone from `REASONS`, `notify-reasons.ts`'s
  `CommandPrivateReason`, the closed-set length lock, and both enumeration
  pins (`compat-01-no-expansion.test.ts`, `notification-types.test.ts`);
  `docs/output-catalog.md`'s `dependency-cascade-disabled-skip` state is
  replaced by `install-cascade-dependency-enabled`, and its fixture swapped
  to match.
- **"rewrite the `plugin-enablement.md` divergence paragraph"** -- closed by
  08-03: the "A plugin required by another active plugin is not enabled on
  its behalf" divergence is gone from `docs/plugin-enablement.md`; the new
  "A dependency's own enablement" section states the current behavior for
  both call sites, and `docs/dependency-resolution.md`'s already-installed
  section states the same for install's side, gated by
  `test/architecture/dependency-doc-agreement.test.ts` driving the real
  composer against both.
- **"a decision record superseding the Phase 3 policy"** -- D-08-02 (the
  `{dependency enabled}` token) and this phase's `<threat_model>` entries
  (T-08-10..13) are that record; RESV-05's own module comment in
  `install-cascade.ts` is updated in place to state the narrowed invariant.

`DEPS-STATUS-01` stays open. It is a different report surfaced by the same
review, about a plugin's OWN status reflecting a partially-supported
dependency -- not about enablement, and not upstream parity. Nothing in
this closure pulls it in.

## ~~DEPS-STATUS-01: dependency status propagates to the dependent~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 3 (PR #283). Disposition: closed as decided. No propagation, as Claude Code (D-PL3-06).


Surfaced in the same review. Operator statement: a fully supported plugin
that depends on a partially supported plugin is itself partially supported
because of its dependency, and that extends to its status token and reasons
on `list` / `info` / install rows. Today a plugin's status is computed from
its own record alone. Needs: a walk from a record to its declared
dependencies' records at render time (network-free, NFR-5), a reason naming
which dependency degrades it, and the catalog rows that follow. Interacts
with `--partial` consent on the promotion arm (WR-03 in `04-REVIEW.md`).

## ~~PRUNE-CMD-01: standalone `/claude:plugin prune` with `--dry-run`~~ -- CLOSED

Closed 2026-09-23 by Phase 12. The delivered `prune` command removes orphaned
dependency installs without uninstalling a named plugin. Its `--dry-run` flag
shows the current candidates without removing them. Pi has no confirmation
prompt or `-y` flag (D-02-05).

D-12-03 drops the proposed `{orphaned}` marker on `list` and `info`. The preview
command supplies the orphan inventory, and Claude Code shows no marker on those
surfaces. The marker is not a separate backlog item.

## ~~PRUNE-GUARD-MR-01: `marketplace remove` bypasses the dependents guard~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 5 (PR #285). Disposition: closed as decided, no code change (D-PL5-14).


Surfaced while planning the v1.20 prune work (2026-09-16). `marketplace
remove` unstages every plugin under the marketplace through
`cascadeUnstagePlugin` directly and never reaches `uninstallPlugin`, so it
carries no dependents guard: a plugin in ANOTHER marketplace that depends on
one of the removed plugins is left dangling. PRUNE-05 names `uninstall`, so
this is a recorded decision, not an omission -- and the bypass is the
documented exit for the two-stale-records scenario (D-05-07), which any change
here must keep open. That scenario is less pressing than it was, because the
deadlock it worked around (two plugins each refusing the other's uninstall)
was itself removed with the refusal.

**Re-triaged in Phase 6 on 2026-09-18 (LOAD-03 / D-06-07), still OPEN.** The
gap is real and unchanged: `marketplace remove` still strands dependents in
other marketplaces without consulting the declaration index. What changed is
the outcome, not the gap. The dependents are now REPORTED at the next load --
the load-time check disables each of them with its own remedy row -- instead
of being prevented by a refusal. The original scope is no longer reachable:
the `dependents remain` row and the refusal it belonged to are retired.

Scope when picked up, restated: this is now a reporting question, not a guard
question. Should `marketplace remove` name the dependents it is about to
strand on its own row, given that the next reload reports them anyway with a
full remedy? The trade is one emission that tells the user immediately against
one that states the same fact twice across two commands -- the same trade
LOAD-03 already settled for the reconcile-driven uninstall, which deliberately
carries no dependents brace for exactly this reason. Refusing the removal is
NOT on the table: it would re-introduce the deadlock this phase removed.

## ~~PENDING-VERDICT-01: `pending` previews an enable the next reload will undo~~ -- CLOSED

**CLOSED 2026-10-26** at the plugin-lifecycle milestone start: already fixed. `orchestrators/reconcile/pending.ts` computes `buildScopeSatisfactionVerdict` and passes it to `planReconcile` (D-21, #274, eab57d73). Original report follows.

Surfaced by the Phase 6 load-time dependency check (2026-09-18), recorded by
all three of its implementation plans and by none of their file scopes.
`orchestrators/reconcile/pending.ts` calls `planReconcile` with three
arguments, so it takes the optional verdict parameter's frozen empty default
(D-06-10) and plans as though nothing were held down. `/claude:plugin pending`
therefore previews `will enable` for a plugin whose declared dependency is
unsatisfied, and the reload it is previewing disables that plugin instead. The
preview is wrong in exactly the situation the check exists to report.

Scope when picked up: decide whether the preview computes a satisfaction
verdict of its own. It can -- `buildScopeSatisfactionVerdict` is offline and
reads only the scope's own records and cached manifests, so NFR-5 holds -- at
the cost of the declaration walk on a read-only command. If it does, the
preview also needs a row for the disable it would then foresee, which is a
closed-set question, not just a wiring one. Doing nothing is defensible if the
preview is read as "what the config says", but it is not what the row claims.

## ~~STALE-DECLARER-01: one unreadable declarer aborts the whole scope's dependency check~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 2 (PR #282). Disposition: closed as decided. The whole scope fails closed, as Claude Code does (D-PL2-05).


Surfaced by the Phase 6 code review (`06-REVIEW.md` WR-03, 2026-09-19). Rewritten 2026-10-26 after lifecycle-coverage phases 17 and 28 changed the row and narrowed the cause.

The dependency walk still stops at the first record whose declarations it cannot read. `buildScopeDeclarationDetail` and `buildScopeDeclarationIndex` in `orchestrators/plugin/dependency-index.ts` both return on the first failed `readRecordDeclarations`. So one broken record turns off the load-time dependency check (LOAD-01) for every other plugin in the scope, and it makes `update`, `reinstall`, and the other walk callers refuse with `{unreadable}` (D-17).

What changed since the first text:

- Delisted plugins no longer trip the walk. DLS-01 (phase 28, DLS-D1) reads a plugin that its marketplace no longer lists from its installed copy. Only a record whose installed copy is also gone fails closed (`features/plugin/reconcile.feature:157`).
- The row is no longer `⊘ <plugin> (failed) {unreadable}` at error. Since REC-05 (phase 17, D-10, D-11) every new session prints a `(failed)` row at warning severity with the narrowed token and a cause, for example `{unparseable}` and "cannot read the dependencies of demo@fixtures: its marketplace manifest is invalid" (`features/plugin/reconcile.feature:126-155`). The plugin keeps working.
- What still fails closed for the whole scope: a marketplace manifest that does not load (missing, unreadable, invalid JSON), and a delisted record with no installed copy. `28-CONTEXT.md` keeps both out of scope on purpose.

Decision: keep the whole-scope fail-closed unit, or narrow it to one record (skip the unreadable declarer, keep checking the rest, and report `{unreadable}` only on that plugin's row).

Recommendation (lifecycle-coverage triage, 2026-10-26): keep fail-closed. The same reader feeds `uninstall`'s dependents guard (D-05-07) and the other callers in `orchestrators/plugin/{uninstall,prune,enable-disable,constraint-fold,update-constraint-gate}.ts`, `orchestrators/marketplace/remove.ts`, and `orchestrators/reconcile/{dependency-verdict,convergence,read-pass}.ts`. A per-record walk would let an uninstall go past a dependent it cannot see. The project rule is to refuse on corrupt data, not to skip it. If the user picks the per-record walk instead, judge it against every caller above, and move the tests that pin D-05-07 with it.

## ~~MISS-MPADD-01: marketplace add and post-install activation do not resolve missing dependencies~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 2 (PR #282). Disposition: fixed. `marketplace add`, `bootstrap` and the autoupdate cascade run the missing-dependency step (D-PL2-09, D-PL2-10, D-PL2-11, D-PL2-19 to D-PL2-21).


Surfaced by Phase 9's upstream check (D-09-15, 2026-09-22). Upstream runs its
missing-dependency resolver on `marketplace add` and again after an install
completes, so a plugin that gained a satisfiable declaration through either
path resolves it right away. Here, neither `marketplace add`, `bootstrap.ts`
nor `autoupdate.ts` reaches `applyReconcile`, so nothing installs a missing
dependency until the next `/reload` completes the closure instead.

Scope when picked up: run the load-time verdict and the dependency-install
step for one scope from each of those call sites, the same step `/reload`
already drives.

## ~~RECON-REPLAN-01: the toggles are re-planned only after a dependency install~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 2 (PR #282). Disposition: closed as fixed by APPLY1-D1, proven by the scenario "Apply disables a plugin whose dependency a config drops in the same run, as pending lists it" (D-PL2-04).


Surfaced by Phase 9's D-09-07 design (2026-09-22). The reload's toggle buckets
are re-planned from a fresh read pass only when the dependency-install step
itself installed or found something (D-09-07). A config-driven uninstall of a
dependency in the SAME pass is invisible to the round-1 read-pass verdict, so
the dependent it should hold down is only caught one reload late.

Scope when picked up: re-plan the toggle buckets after any mutating bucket,
not only the dependency-install step, and measure the added read-pass cost on
a steady-state reload before shipping it.

## ~~TEST-TMPLEAK-01: clone-cache tests leak their mkdtemp fixtures into /tmp~~ -- CLOSED

**CLOSED 2026-10-26** at the plugin-lifecycle milestone start: already fixed. every `mkdtemp` in `test/orchestrators/plugin/clone-cache.test.ts` has a `t.after` removal (#274, eab57d73). Original report follows.

Surfaced during Phase 9's code review (2026-09-22): the host `/tmp` tmpfs hit
100% inodes with ~29.8k `clone-cache*`, `clone-cache-marketplace-*` and
`clone-cache-nongit-*` directories dated across several days of `npm test`
runs. `test/orchestrators/plugin/clone-cache.test.ts` creates them with
`mkdtemp(path.join(tmpdir(), ...))` and never removes them; every run of the
suite on this machine leaves hundreds behind. The orchestrator removed the
ones older than two hours to unblock the run.

Scope when picked up: add the `rm(dir, { recursive: true, force: true })`
teardown the sibling fixtures already use (a `finally` per case or a
`t.after`), then grep the tree for other `mkdtemp` sites with no matching
removal.


## ~~TEST-PHANTOMMP-01: fixtures hand-build marketplace records that exist only in state~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: both named fixtures now seed a real marketplace through `seedMarketplaceRecord` (`test/orchestrators/plugin/marketplace-seed.ts`), which writes `marketplace.json` and each `plugin.json` with the record. Other tests were not swept. Original report follows.

Surfaced while fixing a Phase 10 regression (2026-09-22). Several tests assign
a second marketplace straight into `state.marketplaces[...]` with a
`manifestPath` / `marketplaceRoot` pointing at a directory the test never
creates. Nothing read those paths, so the fixtures passed — until Phase 10's
constraint gate made `buildScopeDeclarationDetail` walk every installed record
in the scope before candidate resolution, at which point the unreadable
manifest made the walk refuse closed (D-10-05) and held an unrelated plugin's
update. `update-flow.test.ts`'s PDEF-01 case was fixed in `afa96ed2` by
seeding a real `other-mp/marketplace.json`.

Two more carry the same shape and pass today only because their verbs never
reach that walk: `test/orchestrators/plugin/reinstall-flow.test.ts:882` and
`test/orchestrators/plugin/install-flow.test.ts:785` (the
`conflictingMarketplaceRecord` helper, used by PI-6, PDEF-01 and RESV-06).
They are latent, not broken — the next phase that puts a scope-wide
declaration read in front of install or reinstall will turn both red for a
reason that has nothing to do with that phase.

Scope when picked up: give both fixtures a loadable on-disk manifest the way
`afa96ed2` did, and consider a shared seeding helper so a record and its
manifest cannot be created apart. `uninstall.test.ts::seedDeclaringScope`
already writes both and is the model.

## GHCAN-01: `any-git-host` Phase 1 live canary -- a real private repo clone on a non-registry host

**Reviewed 2026-12-13** (backlog review). The code this entry names is gone (system git only, D-SG-01; no `git credential` command, D-SG-27). The stand-in run is now a committed scenario: "Adding a git marketplace with a stored credential clones it" (`features/marketplace/git-source.feature`). A hosted forge is still unexercised, which is the only reason to keep this entry.

**Status (2026-09-28): closed against a local stand-in.** `01-UAT.md` tests 1-3
ran the composed chain in one pi process against a real smart-HTTP server (git
http-backend behind HTTPS + Basic auth on `localhost:8443`) with a real
`credential.helper=store`: add succeeded with the helper, failed clean without
it. A run against a hosted forge (GitLab, Gitea, Forgejo, Bitbucket) is still
unexercised; keep this entry only if that distinction matters.

Carried from the `any-git-host` milestone at Phase 3 close (SC6 in
`milestones/ws-git-hosts-2026-10-01/milestones/any-git-host-ROADMAP.md`; § Deferred
Verification in `milestones/ws-git-hosts-2026-10-01/STATE.md`).

Every seam in the chain -- `buildAuthForHost`, `credentialOps.fill`, the
`git credential fill` shell-out, `buildAuthCallbacks.onAuth`'s host-match guard
-- is individually proven against a real component (`01-VERIFICATION.md`'s
scoped canary at `130d68a9` closed the credential-helper-subprocess link with a
negative control). What is not proven is their composition in one process
against one real server: an end-to-end `marketplace add` or `plugin install` of
a genuinely private repository on a host the provider registry does not claim
(self-hosted GitLab, Gitea, Forgejo, Bitbucket), using an operator PAT stored in
a real git credential helper.

**Blocking reason: an environment fact, not an unfinished implementation.**
This machine has no operator PAT and no configured credential helper for a
non-registry host. The feature is not unproven in code -- every link is closed
by the canary above -- only the end-to-end run against real infrastructure is
outstanding.

**To settle it:** on a machine with a PAT for a non-registry host stored via
`git credential approve`, run `marketplace add <url>` or `plugin install` and
confirm the clone succeeds. Resume with `/gsd-verify-work 1`.

## ~~GHCAN-02: `any-git-host` Phase 2 live canary -- a real verbatim-only smart-HTTP server~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: a committed scenario covers it. "A url source is cloned at exactly the url typed" (`features/marketplace/url-source.feature`) runs real git against the stand-in and asserts that the host receives no `.git` request. Original report follows.

**Status (2026-09-28): closed against a local stand-in.** `02-UAT.md` test 1 ran
`marketplace add` and a later `marketplace update` through pi against a real
smart-HTTP server (git http-backend behind HTTPS) that answers only at the
verbatim path and 404s the `.git` form: both succeeded with no `.git` request.

Carried from the `any-git-host` milestone at Phase 3 close (SC6 in
`milestones/ws-git-hosts-2026-10-01/milestones/any-git-host-ROADMAP.md`; § Deferred
Verification in `milestones/ws-git-hosts-2026-10-01/STATE.md`).

Every phase-2 test proves the URL that is SENT through the offline
`createGitOpsFake`; none exercises a real HTTP round trip. What remains is one
`marketplace add` against a REAL smart-HTTP server that answers only at the
verbatim path and returns 404 for the `.git`-suffixed form, plus a later
`resolveRemoteRef` against it -- recorded in `02-UAT.md`.

**Blocking reason: an environment fact, not an unfinished implementation.**
This machine has no such server available to stand up and test against. The
derivation (`networkCloneUrl`) is proven offline at 100% branch coverage; only
the real-server round trip is outstanding.

**To settle it:** stand up (or find) a smart-HTTP git server that serves only
the verbatim path and 404s the suffixed form, then run `marketplace add
<url>` and a subsequent update against it. Resume with `/gsd-verify-work 2`.

## ~~GHRED-01: harden the redirect and auth-callback edges left open at the `any-git-host` close~~ -- CLOSED

Closed 2026-09-30 by quick task 260930-j4y. Disposition per finding:

- WR-01: fixed in `4f7e4f35`. A 401 or 203 on a hop reached after the redirect
  chain left the original origin throws `CrossOriginChallengeError` before
  isomorphic-git's auth loop runs, so no credential is filled, evicted, or
  minted through a Device Flow (Q-02). It classifies as
  `{authentication required}`, and `marketplace update` keeps the error's own
  cause text instead of the stored-credential line.
- WR-02: already fixed in `a2db444e` (the `CROSS_ORIGIN_POST_REDIRECTS` rows).
- WR-03: fixed in `4f7e4f35`. A cross-origin hop keeps only `accept`,
  `accept-encoding`, `content-length`, `content-type`, `git-protocol` and
  `user-agent`. `GitCredentials.headers` stays in the type, because
  isomorphic-git merges `auth.headers` at runtime whatever the type says; the
  allowlist is the runtime guarantee.
- WR-04 and IN-02: fixed in `4f7e4f35`. A 3xx whose `Location` is absent,
  empty or not a URL goes back to isomorphic-git after one request and fails
  as its `HttpError`; no error carries the `Location` value.
- IN-01: fixed in `4f7e4f35`. The `http` JSDoc states the origin rule, the
  Q-02 failure, and the parity scope (git follows redirects only on the
  initial `info/refs` request).
- IN-03: fixed in `4f7e4f35` (`TooManyRedirectsError`).
- IN-04: fixed in `4f7e4f35`. New rows cover a cookie and a custom credential
  header, a return to the original origin after a detour, a 203, and a
  `device-flow` bundle.
- IN-05: fixed in `4f7e4f35` (`PostRedirectRow` is at module scope).

Original report follows.

Carried from `any-git-host` (`01-REVIEW-DISPOSITION.md`; milestone audit, 2026-09-30).
No credential reaches another origin today. These are the residual edges:

- WR-01: `onAuth` sees only the caller's URL, so a 401 from a cross-origin
  redirect target fills the bound host's credential. On a Device Flow host, a
  second 401 evicts it.
- WR-03: the cross-origin scrub in `platform/git.ts` is a denylist
  (`authorization`, `cookie`). A `GitCredentials.headers` entry would survive a
  cross-origin hop. `credentialFill` never produces one today.
- WR-04: an empty `Location` header is followed as a redirect to the same URL
  until `too many redirects`.
- IN-01..IN-05: the docstring parity claim, an untyped `TypeError` on a
  malformed `Location`, an untyped `too many redirects`, guard-contract cases
  with no discriminating test, and a test row type declared inside `describe`.

## ~~GHADD-01: `marketplace add` leftover-recognition cleanups left open at the `any-git-host` close~~ -- CLOSED

Closed 2026-09-30 by quick task 260930-j4y. Disposition per finding:

- WR-03: fixed in `727939fc`. `marketplace add` writes
  `.git/pi-claude-marketplace.json` into every clone before the rename, and
  recognizes a leftover only when that marker is present and its `origin`
  names the source (Q-01). An unmarked tree refuses as `{stale clone}`.
- WR-04: wrong at HEAD. `locations.sourceCloneDir` runs `assertPathInside`
  before recognition, and its segment walk lstats `sources/<name>` and throws
  `SymlinkRefusedError` for a symlink (`shared/path-containment.ts`). Guarded
  by `test/persistence/locations.test.ts` "source clones refuse a symlinked
  marketplace component". `add.ts` now records this in a comment.
- IN-05: fixed in `727939fc`. `domain/clone-key.ts::originMatchesSource`
  parses the origin through the source parser and compares normalized
  identities, so host letter case and pre-fold `github.com` spellings are
  recognized; the cache identity is unchanged (Q-03). The path still compares
  exactly, so an owner or repository letter-case difference refuses.
- IN-04, IN-06, IN-08, WR-01, WR-06, WR-08 and IN-02: fixed in `727939fc`.
- WR-02: fixed in `0476e0f9`. The standalone row carries one advisory line
  naming the cleanup failure, with absolute paths reduced to their last
  segment (NFR-9); the catalog state is `add-stale-clone-cleanup-leak`.
- WR-09, IN-03 and the IN-01 remainder: fixed in `0476e0f9`. The four MA-14
  cases act once, compare whole values, and fault `fs.promises.rm` instead of
  using `chmod`.
- WR-07: already fixed in `23cc2218` and `c1286475`.
- IN-07: already fixed in `add75890`.

Original report follows.

Carried from `any-git-host` (`03-REVIEW-DISPOSITION.md`; milestone audit, 2026-09-30).

- WR-03/WR-04: a user-placed clone of the same repository under
  `sources/<name>` is recognized and removed, and recognition follows a
  symlinked destination that the removal does not. Both are intentional under
  D-3-01 but unguarded.
- IN-05: a case-differing url host cannot recognize its own leftover and
  refuses as `{stale clone}`. `c1286475` folded `github.com`. Other hosts, and
  leftovers from before that fold, still refuse.
- IN-04: the `else if (finalDir !== undefined)` cleanup arm drops
  `leftoverLeak`. WR-02: the standalone path's rendering of that leak was not
  re-checked after the leak began joining the thrown error.
- IN-01 (partial): the MA-14 `chmod` cases in `add.test.ts` pass vacuously as
  root. The `listRemotes` arm no longer uses `chmod`.
- Code hygiene: WR-01/WR-06/WR-07 (stale JSDoc and flow header), WR-08
  (five positional parameters), WR-09, IN-02, IN-03, IN-06, IN-07, IN-08.

## WOUT-01: workflow output quality on a real plugin is unobserved

**Out of date 2026-11-15** (parity-gaps Phase 8, 08-03 and 08-04). Workflow subagents get Pi's `read`, `bash`, `edit`, and `write` since engine 3.13.1. In the scenario "A workflow step that asks for worktree isolation runs in a git worktree of the project, which the engine keeps where Claude Code removes an unchanged one" (`features/workflow/agent-steps.feature`), two workflow subagents each ran `bash` and got its result. Output quality on a real plugin is still unmeasured. The scenario ran engine 3.15.0. The 3.13.1 bound is read in the engine source by `docs/research/parity-gaps/workflows.md`, not run.

Carried from the json-output close (WINDOWS #84).

The bridge-to-engine path is proven end to end; workflow output quality is not.
Measured 2026-09-22 with engine 3.13.0 and pi 0.85.1 in the `tmp/pi-uat`
sandbox: `code-modernization:modernize-harden-scan` reached status `completed`
in 16.5 s with all five Find-phase agents done. The staged envelope loaded from
the user saved store, the script parsed unmodified, its log, dedup, and
refutation stages ran, and its return value came back as JSON with zero
findings.

Every subagent declined to call any tool. Each one emitted "structured_output
recovered from prose extraction" and then claimed that no filesystem was
available. That claim is false: `agent.ts:818` defaults to
`createCodingTools(cwd)` when the invocation passes no tools.

A one-agent negative control that asked for one file name failed the same way,
with `SCHEMA_NONCOMPLIANCE` at 217 output tokens. So the cause is not
code-modernization, the six envelopes, or this bridge.

The sandbox had only `openai-codex` authed. gpt-5.5 and gpt-5.6-terra failed
the same way, and gpt-5.3-codex-spark hung past 200 s without a run record, so
the provider path could not be separated from the engine subagent layer. The
Verify phase and the adversarial second pass are unobserved.

**To settle it:** put an Anthropic key in `tmp/pi-uat/agent` and re-run
`code-modernization:modernize-harden-scan` once in that sandbox. Subagents that
call tools and return findings settle the question; the same refusal under a
second provider points at the engine subagent layer.

## ~~DEPADV-01: Pi's shrinkwrap pins a vulnerable nested brace-expansion~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the nested copy is gone. `package-lock.json` holds Pi 1.9.1, which ships no shrinkwrap, and its only `brace-expansion` entry is the root one at 5.0.12. The peer-floor fixture lock is at Pi 1.9.1 and 5.0.12 too. `npm audit` was not run in this review. Original report follows.

Carried from the json-output close (DEP-07-03-01 in the 07/ deferred items).

GHSA-q2hr-2g5m-vwhr, GHSA-qhr7-859c-m2p7, and GHSA-6j4f-fj2g-mc7p cover
`brace-expansion` 4.0.0 - 5.0.11 and are fixed in >=5.0.12. Lock commit
`a12dfa16` pinned the root `node_modules/brace-expansion` at 5.0.12.

`npm audit --package-lock-only` still reports
`node_modules/@earendil-works/pi-coding-agent/node_modules/brace-expansion` at
5.0.9. Pi 0.87.1 publishes an `npm-shrinkwrap.json` that pins
`brace-expansion` 5.0.9 and `minimatch` 10.2.6, and npm honors a dependency's
shrinkwrap: `overrides`, `npm dedupe`, and a fresh lock all left it at 5.0.9
(measured 2026-10-10). Deleting the nested lock entries clears the audit on
paper only, because `npm ci` re-extracts the shrinkwrapped tree.

The copy is a dev-only dependency that no attacker-controlled glob reaches. The
peer-floor fixture lock under `test/e2e/pi-peer-floor/` keeps Pi 0.86.1's
shrinkwrapped 5.0.9 by design, as `07-PEER-FLOOR-AUDIT.md` decided; the
json-output close kept that fixture byte-identical.

Measured 2026-10-10 with
`npm view @earendil-works/pi-coding-agent@<V> _hasShrinkwrap`: 0.87.1 true,
0.99.2 true, 1.0.0 true, 1.0.1 false, 1.1.0 false. 1.0.1 is the first release
that ships no shrinkwrap. `origin/main` at `94160614` (#250, the Pi 1.0 floor)
locks `@earendil-works/pi-coding-agent` at 1.0.0, which still ships the
shrinkwrap (nested `brace-expansion` 5.0.9), and its root
`node_modules/brace-expansion` at 5.0.9.

**To settle it:** the clearing action is the Pi devDependency bump to 1.x (its
own work, not the json-output close). It clears this copy only once the lock
resolves Pi at 1.0.1 or later, the first release with no shrinkwrap; for
example, when this branch merges main's Pi 1.0 floor and refreshes the lock
past 1.0.0. Keep the root `node_modules/brace-expansion` at >=5.0.12 in that
merged lock. Then `npm audit --package-lock-only` reports no `brace-expansion`
path. This residual has no WINDOWS.md entry.

## ~~MCPOVR-01: MCP server overrides do not survive plugin disable then enable~~ -- CLOSED

Closed 2026-10-10 by the `mcp-4` milestone debt work. Disposition:
`implemented` by D-08-01 and D-08-02. `openUi` and `trace` join the carried
fields (D-08-01). A user's per-server choices now survive plugin disable then
enable, uninstall then reinstall, and an update that drops the server: they
move into the top-level `_piClaudeMarketplace.serverChoices` member of
`mcp-adapter.json`, recorded with the plugin and marketplace names (review fix 28a1bf0c), in the same atomic write
that removes or writes the entry (D-08-02, NFR-1). Commits: `fb345e31` and
`00e310e7` (code and lifecycle tests), `57182472` (pi-mcp-adapter 5.2.0
loads a user file that holds a stored choice), `73200878` (docs). The
original entry follows.

Surfaced by the `mcp-4` adapter-file delivery work (2026-10-03), source
D-02-15. AFILE-06 carries a user's own fields (`disabled`, `approveTools`,
`lifecycle` and the rest of the closed set) from the previous marked entry
into the new one on `update` and `reinstall`. `disable` unstages the plugin's
marked entries instead, so a `/mcp-adapter disable` choice, or any other
carried field, is gone when the plugin is disabled and enabled again: the
enable re-stages from the plugin's own entry with nothing to carry from.

Scope when picked up: keeping the choices needs persisted state, because the
MC-5 marker is a byte-stable contract and cannot hold them. Decide where the
carried fields live while the plugin is disabled (the install record is the
natural candidate) and how enable reads them back.

Changed by D-02-21 (2026-10-04): a marker-less override that a plugin's entry
absorbed at install now survives disable then enable. Disable writes it back
from `_piClaudeMarketplace.keptOverride`, and enable keeps it again. A choice
the user writes into the plugin's own entry while the plugin owns the name
(for example `/mcp-adapter disable` after install) still does not survive.
The `keptOverride` member shows that the marker can carry an additive member,
so "the marker cannot hold them" no longer holds as written. Whether those
choices belong in the marker or in persisted state is still open.

## ~~MCPROW-01: review the `enable` and `import` row grammar when MCP notices follow~~ -- CLOSED

Closed 2026-10-10 by the `mcp-4` milestone debt work. Disposition:
`no renderer change`, by D-08-03. `(installed)` is the catalog's normal
enable row, and the MCP variable notices print as their own warning lines,
as for `install`. The warning severity the pinned test recorded came from
SEV-01: pi-mcp-adapter was not loaded, which raises the row exactly as it
does for install, and SEV-01 is kept for that consistency. Commits:
`f1a31171` and `6a85e010` pin the enable and import rows with the adapter
loaded; `73200878` adds the catalog sentence. The original entry follows.

Surfaced by the `mcp-4` variable expansion verification (2026-10-07). The
staging-verb tests record two behaviors as found rather than designed:

- `enable` of a plugin whose servers carry unset variables or withheld
  credentials renders the plugin row as `(installed)` at warning severity, not
  as an enabled row.
- An `import` row that carries the two MCP notices is info severity and has no
  "needs attention" summary line, unlike a standalone install row.

The operator accepted both for the variable expansion phase. Scope when picked
up: decide whether each matches the tri-state severity model (info = desired
state reached, warning = carried out but short) and the import grammar, check
Claude Code's `/plugin` behavior first, then update the renderer, the catalog
and the pinned tests together.

## ~~ROOTKEY-01: a root plugin name outside the token alphabet gets a dependency cause~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 3 (PR #283). Disposition: fixed. The root is looked up before the id check and gets Claude Code's invalid-id refusal (D-PL3-04, D-PL3-05, D-PL3-14).


Surfaced by the `mcp-4` reserved record-key work (2026-10-10, broken-windows
ledger entry 90). `install` checks the root `<plugin>@<marketplace>` key
against the dependency token rule before the resolver runs:
`resolveDependencyClosure` in `domain/dependency-closure.ts` calls `splitKey`,
and `TOKEN_PATTERN` in `domain/dependencies.ts` needs a leading letter or
digit. So `install __proto__@<mp>`, and any root name outside that alphabet
(for example `_x@mp`), is refused as `(failed) {invalid manifest}` with the
cause `Plugin "__proto__@hostile" declares an unusable dependency (root:
expected <plugin>@<marketplace>).` The plugin declares no dependency, so the
cause is misleading. `list` and `info` show the resolver's verdict for the
same name, `(unavailable) {unsupported source}`. The refusal itself is
correct: no record is dropped and no file changes. The case
`test/integration/reserved-record-keys.test.ts` pins the current text.

Scope when picked up: decide which verdict an invalid root name should get,
check what Claude Code's `/plugin install` prints for such a name first, then
either run the resolver before the closure root check or give the root check
its own cause, and update the catalog and the pinned case together.

## ~~MKTPAR-01: three Claude Code marketplace behaviors are missing~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 5 (PR #285). Disposition: fixed. b1 reserved names (D-PL5-01, D-PL5-02, then D-PL5-27, D-PL5-28), b2 hosted `marketplace.json` (D-PL5-04 to D-PL5-10, D-PL5-29 to D-PL5-36), b3 `market` alias (D-PL5-11, D-PL5-24). Leftovers: MKTNAME-01, HOSTED-PUP-01, HOSTED-DNS-01, HOSTED-REL-02.


Found by the marketplace-features research (2026-10-15,
`.planning/research/FEATURES.md`). Claude Code's `/plugin marketplace`:

- refuses reserved official marketplace names; this extension accepts them;
- adds a marketplace from a plain https URL to a hosted `marketplace.json`;
  here that URL parses as a git `url` source and the clone fails;
- accepts `market` as an alias of `marketplace`; here it is
  `Unknown subcommand`.

The marketplace-features milestone keeps them out of scope. Scope when picked
up: confirm each against the upstream docs and binary first, then implement it
with a behavioral scenario under `features/marketplace/`.

## ~~GITERR-01: a git host's HTTP answer is classified per caller, not in one place~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-01). Disposition: fixed. `classifyGitFailure` with a per-operation rule (D-PL7-01 to D-PL7-03, D-PL7-14).


Found during marketplace-features (2026-10-20), after quick task 261019-fvd
(`d430aca1`) made `marketplace add` report a host's HTTP answer as
`{network error}`. That fix moved the status helpers into
`shared/git-failure-classifiers.ts` (`hostHttpStatus`, `hostHttpFailureFrame`)
and added `classifyGitSourceAccessFailure`: errno -> `network unreachable`,
401/403 -> `authentication required`, 404/410 -> `source missing`, any other
status -> `network error`. Each operation still composes these pieces itself:

| Remote git access | Classifier | Host 5xx reports |
|---|---|---|
| `marketplace add` | `classifyGitSourceAccessFailure` | `{network error}` + status/URL cause frame |
| `marketplace update` (and the autoupdate cascade) | `classifyGitTransportFailure` + `hostHttpStatus` in `update.ts` | `{network error}` + frame (404 is `network error` here by design, UPD-11) |
| git-source plugin `install` (`install.messaging.ts`) | only extracts `authentication required` | the generic cause chain |
| plugin `update` (`update-flow.ts`, `update-preflight.ts`), `fetch`, `info`, the dependency tag probe, `marketplace/shared.ts` | `classifyGitTransportFailure` only | not `{network error}` |

Scope when picked up: research Claude Code's behavior for plugin git-source
failures first (claude-code-compat-research), then route every remote git
access through one classification entry point with an explicit per-operation
404/410 rule, so plugin install/update/fetch/info report a host's HTTP answer
the way marketplace add and update do. Paired unit tests at 100% direct
coverage, the output-catalog entries, and a CHANGELOG line. Related:
`GAUTH-01` (the auth-hint cause line has the same one-call-site-at-a-time
shape).

## ~~ROWID-01: marketplace-level failure rows carry a plugin-shaped JSON id~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 5 (PR #285). Disposition: fixed (D-PL5-12, D-PL5-26). Import's own `<mp>@<mp>` row moved to Phase 10 (XPH-01).


Found during marketplace-features (2026-10-21), when D-19 fixed the id of a
failed git `marketplace add` child row. `marketplaceFailureRows` in
`orchestrators/marketplace/shared.ts` names its synthetic failed child row
after the marketplace, so the wire id reads `<mp>@<mp>` (`tools@tools`) on the
failure rows of `marketplace remove`, `update`, `autoupdate`, and `info`, as if
a plugin of that name existed. Scenarios in `remove.feature`, `update.feature`,
`autoupdate.feature`, `info.feature`, and `file-source-update.feature` pin it.

What exists: a failed `marketplace add` child row sets `marketplaceSubject` on
its `PluginFailedMessage`, and `rowId` in `shared/notification-json.ts` then
uses the row name alone, so its id is the bare source (marketplace-features,
D-19). The user kept the other rows out of D-19's scope.

Scope when picked up: set the same marker in `marketplaceFailureRows`, change
the pinned cells and any unit case that pins `<mp>@<mp>`, update
`docs/json-output.md`, and add a CHANGELOG line, because it changes the
published payload. WINDOWS entry 98 was waived to this entry.

## ~~SHORTREF-01: the `owner/repo@ref` shorthand splits at the last `@`, upstream at the first~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 5 (PR #285). Disposition: fixed. The shorthand splits at the first `@` or `#`; D-76-04 is retired, D-MF-07 stays (D-PL5-13).


Found during marketplace-features (2026-10-21), in the review of the `#ref`
shorthand fix (D-12, review finding IN-04). Pi's `parseShorthandSourceForm`
in `domain/source.ts` splits `owner/repo@ref` at the LAST `@` (D-76-04).
Claude Code 2.1.296 parses the shorthand with `/^([^#@]+)(?:[#@](.+))?$/`,
which splits at the FIRST `@` or `#`. So `acme/tools@a@b` is repo `tools`,
ref `a@b` upstream, but repo `tools@a`, ref `b` in Pi. Only sources with two
or more `@` differ. The user chose to record it as a follow-up rather than
reverse D-76-04 inside the suite close.

Scope when picked up: decide parity (switch to the first-`@` split and retire
D-76-04) or record D-76-04 as a divergence with an ID. A switch is test-first
in `test/domain/source.test.ts`, keeps the `#` arm's rule (D-12, D-MF-07),
and adds a CHANGELOG line, because it changes which sources parse.

## ~~APPLY1-01: a dependent shipped with the newer dependency it needs takes two `apply` runs~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the body records the resolution of 2026-10-25 (APPLY1-D1), and the heading was left unmarked. Scenarios in `features/plugin/apply.feature` and `features/plugin/pending.feature` cover the one-run case. Original report follows.

**Resolved 2026-10-25** (decision APPLY1-D1, user option C; reworked after two
review rounds, APPLY1-REVIEW and APPLY1-REVIEW-2): the catalog moves run as one
cascade, dependencies first. `settleMoveCascade`
(`orchestrators/reconcile/convergence.ts`) releases a dependent held for a
dependency's version when the planned moves satisfy it, so `pending` and
`apply` agree. `apply` enables released and held-down records in cascade
order, after their moves, and then `judgeFinalScope`
(`dependency-verdict.ts`) checks every enabled record of the final state,
strictly and to a fixed point, and disables each unmet one. Scenarios in
`features/plugin/apply.feature` and `features/plugin/pending.feature`.

Found in the lifecycle-coverage phase 29 code review (2026-10-25, CR-01,
deferred; D-12b). A marketplace update ships `widget` 1.1.0, which declares
`zcore@^2.0.0`, together with `zcore` 2.0.0, both recorded at 1.0.0. The
first `apply` disables `widget` (its catalog range is unmet by the recorded
`zcore`) and moves `zcore`; `pending` then lists `widget (will enable)` and
`widget (will update)`, and the second `apply` makes them. No run leaves a
dependent enabled with its range unmet. The user accepted the two runs at
the phase close (ROADMAP phase 29 criterion 1, CONTEXT D-08).

A release loop inside the planner (121c6168, reverted in 288f5c6b) reached
one run but could move a released dependent to a version whose range stays
unmet, and released it on every pass when the planned move never landed.

Scope when picked up: re-check the ranges inside `convergeScope`
(`orchestrators/reconcile/apply.ts`) after the moves run, over the moves that
actually landed, and enable and move the dependents those moves satisfy in
the same `apply`. `pending` must preview the same result. Test-first with the
reviewer's probe shapes (co-shipped bump, a marker-held dependent, a move that
keeps failing). Then drop the exception from `docs/dependency-resolution.md`.

## ~~VERSTR-01: a hold row's cause interpolates the raw catalog `version` string~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 3 (PR #283). Disposition: fixed. A version is cut at render to 64 code units; a parse-time bound was declined (D-PL3-12, D-PL3-16).


Lifecycle-coverage phase 29 security audit, T-29-24 (medium, open below the
blocking threshold). `describeConstraint` in `orchestrators/plugin/constraint-fold.ts`
puts the catalog `version` string, unbounded manifest text, into the
`{dependents constrain}` hold cause. It predates the phase. Close it one of
two ways: bound the manifest `version` string at parse time (a
`VERSION_PATTERN`-style allowlist), or accept it under T-29-21, since the
same strings already render in the `will update` / `updated` version slots.

## ~~APPLYTHROW-01: an apply pass that throws drops the rows it already collected~~ -- CLOSED

**CLOSED 2026-10-25** by `20ee9b25` (quick task 261025-j40), confirmed against the code on 2026-10-26 (`orchestrators/reconcile/apply.ts:1776-1780`). Disposition: fixed. `applyReconcileWithReader` now reports the collected scope passes, the post-commit warnings, and the MCP config notices before it rethrows. Scenarios: "Apply that an invalid GitHub base address stops reports the install it made before stopping" (`features/plugin/apply.feature`) and "An autoapply session that an invalid GitHub base address stops reports the install it made before stopping" (`features/plugin/autoapply.feature`); the MCP move is covered by a unit test.

Found by the phase 30 code review (round 2, WR-01), accepted open. When the
apply step throws mid-pass (GHB-03: an invalid
`PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`), `applyReconcileWithReader` discards
the outcomes it collected, so installs and enables that committed before the
throw get no row and no `/reload` trailer. Under autoapply, a one-time MCP
migration notice that committed before the throw is also lost, because the
read-only rerun finds nothing left to move. `/claude:plugin apply` behaves the
same today. Fix: report the collected scope passes (`notifyScopePasses`)
before rethrowing, and test an install plus an MCP move that commit before the
throw.

## ~~DBLEMIT-01: every load row prints twice in a new session~~ -- CLOSED

Closed 2026-12-09 by D-PFL-01. Pi 1.6.0 and later bind the extension once on an RPC `new_session`, so a load reports each row once, and the scenarios state one pass. SSDEDUP-01 still holds the removal of the hooks bridge's SessionStart dedupe.

Found in lifecycle-coverage phase 17 (notes line 151), still open at 0d04bfa6. Pi's RPC `new_session` binds the extension twice, so `resources_discover` runs twice and every row a load reports appears two times. The cucumber scenarios pin the doubled rows, for example the two identical `reconcile-applied-cascade` results in `features/plugin/reconcile.feature:132-140`. Since APL-03 a load prints the whole pending block whenever the configuration and the records differ, and the stale-declarer warning (STALE-DECLARER-01) prints in every session, so the user sees the duplicates often.

Decision: report it to Pi, add a dedupe in the extension, or accept it. Claude Code is not involved: the cause is in the Pi host.

Recommendation (triage, 2026-10-26): report the double load to Pi with a minimal reproduction (one extension that counts its `resources_discover` calls in a new RPC session). Do not add an extension-side dedupe first. A dedupe hides a host bug and needs state that lives across two bindings. When Pi fixes it, change the doubled rows in the scenarios.

Update (2026-10-31): Pi tracks the cause as [earendil-works/pi#10470](https://github.com/earendil-works/pi/issues/10470) (open). The hooks bridge now dedupes `SessionStart` only; the doubled load rows remain. See SSDEDUP-01.

## ~~IMPNAME-01: `import` fails `{duplicate name}` for a marketplace recorded under another name~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 6 (PR #286). Disposition: fixed. Import reuses the recorded source silently and each `p@<settings name>` fails as not added, as Claude Code does (D-PL6-17, D-PL6-18; D-PL6-02 and D-PL6-10 superseded).


Found in lifecycle-coverage phase 19 (notes line 169, deferred there). `planMarketplaceSourcesForRefs` in `orchestrators/import/marketplaces.ts:98-129` plans each marketplace by its settings name only. If the scope already records the same source under a different name, the add fails with `{duplicate name}`. No scenario covers it.

Decision: adopt the recorded name for the settings key, keep an alias from the settings name to the recorded name, or refuse with a clear remedy. Claude Code keys `extraKnownMarketplaces` by name, but its behavior for this case is not verified.

Scope when picked up: research upstream first with `.agents/skills/claude-code-compat-research` (what Claude Code does when a settings marketplace names a source it already knows under another name). Then decide, and add a scenario under `features/plugin/import.feature`.

## ~~IMPEXTRA-01: `import` adds an `extraKnownMarketplaces` entry only when an enabled plugin uses it~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 6 (PR #286). Disposition: fixed (D-PL6-01, D-PL6-08).


Found in lifecycle-coverage phase 13 (notes line 296). `planMarketplaceSourcesForRefs` (`orchestrators/import/marketplaces.ts:98-129`) walks the enabled plugin references only. An `extraKnownMarketplaces` entry that no enabled plugin references is never added.

Decision: add every listed marketplace, or only the referenced ones. Claude Code is believed to register every listed extra marketplace (it offers them when the user trusts the folder), but this is not verified.

Scope when picked up: research upstream first with `.agents/skills/claude-code-compat-research`. If upstream adds every entry, match it (the parity rule in AGENTS.md) and add an import scenario for an unreferenced entry. If it does not, record the finding here and close.

## ~~CLOSUREROW-01: a failed install closure gives no row to the members that resolved~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 3 (PR #283). Disposition: fixed for the walk, constraint and member-ledger routes (D-PL3-01 to D-PL3-03). The root-ledger, plan-step and mid-walk routes (D-PL3-15) moved to Phase 10 (CAS-08).


Found in lifecycle-coverage phase 3 review (IN-02, notes line 287). `03-REVIEW-FIX.md:25` left it to the orchestrator, and no decision recorded it. When one member of a dependency closure fails, the result lists the root and the failing member, but no row for the members that resolved. In `features/plugin/install-dependencies.feature:84-87` the rows are `app` and `base`, and `lib` has none. `:139-142` has no row for `mid`.

Decision: give each resolved member a row (for example `(failed) {dependency failed}`, or a skipped row), or record the omission as a decision. Claude Code's output for this case is not checked.

Recommendation (triage, 2026-10-26): give resolved closure members a row. INS-01 says the install reports each member, and today the user cannot tell from the result that `lib` was part of the plan. Check the upstream wording with `.agents/skills/claude-code-compat-research` before choosing the token, and add the rows to the two scenarios.

## ~~ENDEPS-01: the enable closure reads dependencies from the catalog, not from the installed plugin~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 2 (PR #282). Disposition: fixed (`60773ccf`). The enable closure reads an installed git plugin's copy (D-PL2-06, D-PL2-22, D-PL2-23).


Found in lifecycle-coverage phase 2 (notes line 293). The enable cascade gets each member's declarations through `readRecordDeclarations` (`orchestrators/plugin/dependency-index.ts:249-262`, called from `enable-disable.ts`). It reads the marketplace's current manifest and uses the installed copy only for a plugin the marketplace no longer lists (DLS-01). Claude Code reads the installed `plugin.json`. No scenario covers a catalog whose declarations differ from the installed copy. No divergence ID covers it.

Decision: match upstream, or record a divergence ID.

Recommendation (triage, 2026-10-26): match upstream. Read the declarations of an installed record from its installed copy, as DLS-D1 already does for a delisted plugin. Add an enable scenario where the marketplace changed a plugin's dependencies after the install. Check the effect on the other `readRecordDeclarations` callers (see STALE-DECLARER-01) before changing the shared reader.

## ~~CLONEGC-01: clone cleanup runs after the state lock is released~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-03). Disposition: fixed (D-PL7-05, D-PL7-13).


Lifecycle-coverage phase 26 review WR-03 (deferred, pre-existing, `26-REVIEW-FIX.md:34`, notes line 499). `uninstall`, the update swap, `marketplace remove`, and `apply` call `garbageCollectPluginClones` after the guard releases the lock (`orchestrators/plugin/uninstall.ts:1155`, `orchestrators/marketplace/remove.ts:1238`, `orchestrators/reconcile/apply.ts:1479`). The cleanup can delete a mirror that a locked `fetch`, `info --fetch`, or `install` is using, or a fresh copy between update's preflight and its swap.

Fix: run the clone cleanup under the lock. Add a unit test with a second operation that holds the lock while the cleanup runs.

## ~~TAGCOPY-01: a marketplace-tag-pinned update copies the marketplace git data without the lock~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-04). Disposition: fixed (D-PL7-06).


Lifecycle-coverage phase 26 review WR-05 (deferred, `26-REVIEW-FIX.md:39`, notes line 500). When `update` materializes a path plugin pinned to a marketplace tag, it copies the marketplace `.git` with no state lock held. A concurrent `marketplace update` can change that directory during the copy.

Fix: take the lock for the copy, or copy from a snapshot that no other command writes.

## ~~FETCHROW-01: `fetch` and `info --fetch` read their result row after the lock is released~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-05). Disposition: fixed (D-PL7-07).


Lifecycle-coverage phase 26 review WR-06 (deferred, `26-REVIEW-FIX.md:41`, notes line 501). `fetchOne` (`orchestrators/plugin/fetch.ts`) refreshes the mirror under `withExistingScopeLock`, then reads the mirror tree for its row after it releases the lock. Another command can change the mirror in between, so the row can show a revision other than the one fetched. Display only: nothing is written from that read.

Fix: read the row data inside the lock.

## ~~INTENTMS-01: two update intent marks in the same millisecond write the same stamp~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-06). Disposition: fixed (D-PL7-08).


Lifecycle-coverage phase 18 review WR-04 residual risk (`18-REVIEW-FIX.md:66`, notes line 492). The ST-9 concurrency check in `orchestrators/plugin/update-swap.ts` compares the record's `updatedAt` with the stamp the run read. Two processes that mark the same plugin inside one millisecond write the same `updatedAt`, so the check can miss the other run.

Fix: make the intent mark unique (for example a random token beside the timestamp) and compare that. Low probability.

## ~~AGIDX-01: a forced agents commit removes an index row the user named by hand~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 1 (PR #281). Disposition: fixed. A forced agents commit replaces only the rows its own staging produced (D-PL1-15).


Lifecycle-coverage phase 18 known gap (`18-01-SUMMARY.md:46`, MILESTONE-AUDIT tech debt, notes line 492). `commitPreparedAgents` with `force` (reinstall, RINST-01) replaces this plugin's preserved agent files and drops their rows from `agents-index.json`. A row that the user added by hand for a file inside the agents directory is removed with them.

Fix: drop only the rows the plugin's own staging produced, and add a unit case in `test/bridges/agents/stage.test.ts` with a hand-named row.

## ~~CASCREASON-01: the autoupdate cascade falls back to `{not in manifest}` for an unclassified error~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-02). Disposition: fixed (D-PL7-04, D-PL7-12).


Lifecycle-coverage milestone audit, tech debt (cross-phase integration check). `reasonsFromTypedError` in `orchestrators/plugin/update-flow.ts:777-810` maps the typed errors and errno codes, then returns `["not in manifest"]` for every other error. It also skips the git-host classification. The direct update path falls back to `{unreadable manifest}` instead. So in the autoupdate cascade the token can mean a real catalog drop or an unclassified crash, the same fault IMP-09 fixed for import (`orchestrators/import/execute.ts:219-224`). The audit found no concrete flow that reaches the fallback with a classifiable cause.

Fix: classify git-host failures the way the direct path does, and use the direct path's fallback (or a bare `(failed)` with the cause, as IMP-09 does). Unit-test the fallback arm.

## ~~ENTRYVER-01: `fetch`, completion, and `browse` show the marketplace entry version~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 7 (PR #287, GLK-07). Disposition: fixed for completion and `fetch`; `browse` already used `list`'s builders (D-PL7-09, D-PL7-15 to D-PL7-17).


Lifecycle-coverage milestone audit, tech debt. VER-01 and VER-02 give `install`, `list`, and `info` one version rule (the declared version, `plugin.json` before the marketplace entry, then `sha-<12hex>`). Three surfaces still print the entry's `version` field:

- `orchestrators/plugin/fetch.ts:440` and `:565` (the `fetch` rows);
- `orchestrators/edge-deps.ts:172` (tab completion data);
- `edge/browser/plugin-browser.ts:376` (the `browse` description).

So `fetch` and `browse` can show a version that `list` and `info` do not. Fix: route the three through the same version helper as `list`, and add a `fetch` scenario for a plugin whose `plugin.json` and entry disagree.

## LCHARN-01: cucumber harness hardening left by lifecycle-coverage

**Reviewed 2026-12-13** (backlog review). Partly covered. An unknown run token now throws (`features/lib/run-tokens.ts`), the clone step projects revision tokens, the clone reader asserts that `sources-staging/` is empty, and `features/plugin/list-filters.feature` exists. The "git credential child processes" part is moot (D-SG-27). Open: a network guard at the socket level, and `sources/` folders with no `.git`.

Small fixes to the step library and the harness under `features/`. None changes product behavior.

- Network guard (phase 1 WR-06, notes lines 41 and 369): nothing fails a scenario when Pi connects to a host other than 127.0.0.1. Only `PI_OFFLINE=1` (`test/e2e/_rpc.ts:190`), `--offline`, the GitHub base-URL override, and the NFR-5 lint rule limit it. A real guard needs a socket-wrapping preload through `NODE_OPTIONS` in `test/e2e/_rpc.ts` (shared with e2e), a report channel per scenario, and a plan for `git credential` child processes, which the preload does not cover. `01-VERIFICATION.md:205,211`.
- Phase 1 review IN-03..IN-06 (notes line 375): `features/lib/git-clones.ts:84-100` ("holds no git clones") ignores `sources-staging/` and `sources/` folders without `.git`; `features/step_definitions/plugin/installation.steps.ts:213-235` lists data directories with `isFile` only, so empty folders and symlinks are not seen; `features/lib/run-tokens.ts:58-69` passes an unknown run token through unexpanded instead of throwing; `.agents/skills/cucumber/rules/world-and-stand-ins.md:14` says the "serves … again" Given can follow a When, which `rules/features.md:41` forbids.
- The installation-record step projects no `{<repo> revision N}` tokens, so a git version cannot be stated through it, and `holds these git clones:` prints an empty revision for an unpinned mirror (`features/step_definitions/plugin/installation.steps.ts:202-210`, `:244`; notes line 401).
- The install-retry seed in `features/plugin/install-rollback.feature:37-54` uses two `When` steps (notes line 405).
- `features/plugin/list.feature:74-626` copies one 42-line fixture into 10 scenarios. Move them to `list-filters.feature` with a `Background:` (phase 9 WR-03, notes line 394).
- Flake: `test/edge/handlers/plugin/browse.test.ts:449` and `:511` wait a fixed 50 ms. One run failed under heavy load (notes line 425). Wait on the event instead.

## LCTEST-01: behavioral and unit test gaps left by lifecycle-coverage

**Reviewed 2026-12-13** (backlog review). Partly covered. Scenarios now exist for the joined range (`update-dependencies.feature`), the failure after the swap (`update.feature`), and the enable, list, fetch, and failed-add cases. The Device Flow and migration bullets are moot (D-SG-27, RMV-02). Open: the prune keep-dependency check reads only the record, and the apply mixed-edit, CR-04 tag closure, and MPA-01 cache cases were not found.

Each item is behavior that works today but that no scenario (or no unit case) proves. A regression in one of them passes every gate.

Cucumber scenarios:

- No scenario has a `, `-joined range on an `update` cause line. Only unit tests cover it (milestone audit, phase 25; notes lines 53 and 508). Add one to `features/plugin/update-dependencies.feature`.
- No post-swap update failure is exercised. The path is not rolled back by design (update-swap D-03, `rollback partial` plus the reinstall hint), and only `update-flow.test.ts` and `update-swap.test.ts` reach it (notes line 386).
- Already-enabled root plus a missing dependency (skipped, not refused, phase 2 D-09) has no scenario in `features/plugin/enable.feature` (notes line 389).
- No `list` scenario shows a `partially-upgradable` row (`orchestrators/plugin/list.messaging.ts:37`, notes line 396).
- The prune keep-dependency scenario (`features/plugin/prune.feature:84-101`) does not check that `claude-plugins.json` still declares the kept plugin (notes line 384).
- `apply` failed-install scenario (`features/plugin/apply.feature:134`) could also carry an uninstall and a disable in the same edit (REC-04, notes line 397).
- Bare `fetch` that continues after one failure has no scenario. Only the `@<marketplace>` form does (`features/plugin/fetch.feature:124`, notes line 399).
- `features/marketplace/usage-errors.feature` has no rows for the `rm` and `ls` aliases (notes line 407).
- The url-source invalid-JSON failed add (`features/marketplace/failed-add.feature:79-97`) has no record check and no retry (phase 15 WR-03, notes line 418).
- Autoapply at load uses stored credentials only, with no Device Flow (D-13). Unit tests only (notes line 546).
- The migration before a base-file set is unit-tested only, because the harness cannot record an installed plugin without `install` writing the base configuration (notes line 547).
- The dependency closure of a tag update that lands (CR-04) is unit-tested only, because the step library cannot give a tagged revision dependencies (notes line 554).
- Phase 29 review IN-03: the "nothing to change" `apply` scenario does not prove that `apply` writes nothing (`29-REVIEW-DISPOSITION.md`, notes line 537).

Unit tests:

- The import re-enable arm with `{rollback partial}` (`orchestrators/import/execute.ts:1197`) has no case. Only the root-install case exists (`test/orchestrators/import/execute.test.ts:1555`; phase 27 WR-02, notes line 56).
- Phase 21 WR-06 (notes line 69): the MPA-01 standalone skip test (`test/orchestrators/marketplace/add.test.ts:1274`) does not check the completion cache, and the project-scope tokens and the update raw-error cascade arm have no case.

## ~~LCCODE-01: dead, duplicated, and loosely typed code left by lifecycle-coverage~~ -- CLOSED

**CLOSED 2026-10-28** by the plugin-lifecycle milestone, Phases 4-6 and 11. Disposition: fixed. D-PL4-05, D-PL4-06, D-PL5-19, and D-PL6-06 close b2, b3, b6, and b7. `11-01-SUMMARY.md` closes the dead seams and optional outcome fields. `11-02-SUMMARY.md` shares the message builder and declarer filter. `11-03-SUMMARY.md` and `11-11-SUMMARY.md` consolidate ordinary held-lock fixtures. `11-04-SUMMARY.md`, `11-07-SUMMARY.md`, `11-08-SUMMARY.md`, and `11-10-SUMMARY.md` close the misplaced helper, prototype-read pin, stale comment, long literals, and test-only deferred-pin option.

Cleanups with no user-visible effect.

- Dead code: `createDelegatingRemovalOps` (`test/platform/removal-ops-fake.ts:179`, no importer) and `CheckoutOptions.force` (`platform/git.ts:109`, set only by `test/platform/git.test.ts:380`). Phase 26, notes line 503.
- Unread field: the `no-matching-tag` outcome's `range` (`orchestrators/plugin/install-cascade.ts:803-810` returns the declared range, and the probe's own `range` at `dependency-tag-probe.ts:66` and `release-tag.ts:112` is never read). Phase 27 IN-01.
- Undeclared field: the failed arm of `InstallMissingDependencyOutcome` (`orchestrators/plugin/install-flow.ts:2943-2952`) has no `rollbackPartials`, but the object is spread from `handleCaughtInstallFailure`, which sets it. Phase 27 IN-03.
- Optional fields that can drop a value without an error: `InstallPluginOutcome.version` is optional (`orchestrators/types.ts:722`, phase 13 WR-03), and `buildReconcilePendingNotification` defaults `recordedVersions` to an empty map (`orchestrators/reconcile/notify.ts:698`), so a new caller that omits it loses the `will uninstall` versions (milestone audit).
- Duplicates: the `marketplace-not-added` row builder (`orchestrators/plugin/list-flow.ts:803`, `plugin/info.ts:3150`, `marketplace/info.ts:141`); the two "enabled declarers" filters (`orchestrators/plugin/enable-disable.ts:1567-1574` inline, `withoutDisabledHolders` in `dependency-index.ts:387`, phase 23 IN-02); the lock-holding test helpers (`whileLockHeld` and `lockHeldCause` in `test/orchestrators/marketplace/{add,remove}.test.ts`, `holdStateLock` in `mcp-migration.test.ts`, inline `lockfile.lock` in 7 test files, phase 15 IN-01).
- `marketplace add`'s no-op returns `status: "added"` internally (`orchestrators/marketplace/add.ts:1091`, phase 21 IN-02). The standalone path discards it.
- The import enable outcome carries the companion facts twice, as `declaresAgents/Mcp/Workflows` and as `enableSignals` (`orchestrators/import/execute.ts:1185-1192`, phase 24 IN-03).
- `rejectUnknownFlag` lives in `edge/handlers/shared.ts:170`, but only plugin handlers call it (phase 14 IN-05).
- `test/orchestrators/marketplace/add.test.ts:3063` pins the `instanceof` prototype read count (`prototypeReads, 6`). A count-free double needs a design (phase 15 IN-04).
- The IMP-09 comment sits above the REC-06 test (`test/orchestrators/import/execute.test.ts:1552-1555`, phase 27 IN-04).
- Two template literals in `orchestrators/plugin/update-preflight.ts:795` and `:887` pass 100 columns (phase 25).

## ~~LCORCH-01: small orchestrator gaps left by lifecycle-coverage~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phases 1, 2, 5, 6 and 7. Disposition: every bullet fixed. b1 `marketplace add` classification (D-PL5-16 to D-PL5-18); b2 rollback-partial detail (D-PL6-03 to D-PL6-05, D-PL6-11 to D-PL6-13, D-PL6-20); b3 `update` MCP notices for dependencies (D-PL1-16); b4 reinstall regressions (D-PL1-17, D-PL1-18); b5 tag-ref reinstall offline (D-PL7-10); b6 installed-copy containment (D-PL2-12, D-PL2-17, D-PL2-23, D-PL2-24).


Each item changes what a user sees or what a command does in an edge case. None was judged worth its own entry.

- `marketplace add` outcome classification (phase 21): `unparseable` is both the malformed-manifest token (`narrowProbeError`, `orchestrators/marketplace/add.ts:316-321`) and the orchestrated catch-all (`add.ts:946-956`), so `apply` and `import` cannot tell a broken manifest from a crash (WR-05). `already added` checks state and configuration only, not that the clone still exists (`redeclareRecordedSource`, `add.ts:479-516`), so a deleted clone reads as added and is not repaired. `errorAddReason` (`add.ts:334-347`) maps ENOENT and ENOTDIR only, so EISDIR on a standalone add is a raw exception, while `list` and `info` say `unreadable` (`marketplace/shared.ts:866-869`).
- Rollback-partial detail (phase 27, deferred D-06, WR-01, WR-04): `import` shows `{rollback partial}` without install's per-phase child rows, and passes only a boolean `rolledBackPartial` (`orchestrators/import/execute.ts:1074`, `:1197`). In an import cascade a dependency's partial rollback stays `{dependency failed}` on the root, so the user is not told files may remain. Reconcile's failed-install row shows no rollback-partial token.
- `update` shows no MCP notices for the dependencies it installs (update-dependencies quick tasks, notes line 555).
- Reinstall regressions from the update/reinstall merge (phase 18): the reinstall outcome arms in `orchestrators/types.ts` lost `resourcesChanged`, and the completion cache is dropped twice per reinstall (`update-swap.ts:1632`, `reinstall-flow.ts:454`). User effect not verified.
- Reinstall of a tag ref refreshes over the network even with a warm mirror, because `resolveFetchedRefOffline` (`orchestrators/plugin/clone-cache.ts:519-535`) resolves only `refs/remotes/origin/<ref>` (phase 18 CR-02). NFR-5 allows it, since the plugin is not sha-pinned. It needs an offline tag-resolve helper.
- Installed-copy containment for a delisted plugin accepts the marketplace clone or `plugin-clones/` whatever the source kind, and follows symlinks (`orchestrators/plugin/dependency-declaration-read.ts:346-358`, phase 28 IN-03). An NFR-10 hardening.

## ~~LCDOC-01: docs and CHANGELOG gaps left by lifecycle-coverage~~ -- CLOSED

**CLOSED 2026-10-28** by the plugin-lifecycle milestone, Phase 11. Disposition: fixed and reconciled against the passing Phase 10 tree. `11-05-SUMMARY.md` records the Phase 1-9 reader docs, NFR-5 policy, architecture chokepoints, and D-PL11-01 through D-PL11-03. `11-12-SUMMARY.md` closes the six feature descriptions. Phase 10's CAS-08, MIM-05, and source-replacement corrections are recorded in CHANGELOG, the PRD, the output catalog, D-PL3-03, D-PL6-03, and D-PL6-19. `features/plugin/apply.feature` and `10-VERIFICATION.md` provide the tracked behavioral and final-gate evidence.

- `CHANGELOG.md` `[Unreleased]` (combined in `f6e1f13f`) does not tell users about these behavior changes (notes lines 320, 330, 338, 420):
  - install, enable, disable, update, reinstall, `marketplace add`, and `marketplace remove` now fail as `lock held` with the lock's cause (phase 15);
  - a surplus argument now reads `Too many arguments.` and an unknown flag `Unknown flag: "<flag>".` across `list`, `ls`, `pending`, `import`, `bootstrap`, `browse`, and `help`, and a failed `bootstrap` renders the `marketplace add` failed row (phase 14);
  - `list <marketplace>` fails as not added for an unknown marketplace, and `--scope` shows a block per scope (phase 9). Also check the phase 5, 10, and 13 product fixes.
- `list` docs lag the phase 9 behavior: `docs/prd/pi-claude-marketplace-prd.md:355` (PL-3) is unchanged, and `docs/output-catalog.md` has no `list <unknown marketplace>` state. `features/plugin/list.feature:627-652` pins the behavior.
- Stale comments and docs from before APL-D1 (phase 29 review IN-02): `orchestrators/reconcile/dependency-verdict.ts:37` says the walk "disables it on the next reload", and `docs/output-catalog.md:2557` describes a "Load-time install failed" state, but a load changes nothing now. The other deferred phase 29 info items (IN-01, IN-04, IN-05, IN-07, IN-08, IN-09 in `29-REVIEW-DISPOSITION.md`) were not re-checked. IN-07 and IN-09 may be superseded by APPLY1-D1.
- Phase 18 behaviors with no Key Decision row in `.planning/PROJECT.md`: `update --partial` records the plugin as not installable (consented partial), an occupied agent name fails before the intent mark, and the recovery hint `Run /claude:plugin reinstall <p>@<m> to repair it.` The hint and the order are documented in `docs/output-catalog.md:1932-1937`. Record IDs if the user wants them.
- Six feature files have a four-line description, where `.agents/skills/cucumber/rules/features.md:27` allows two or three: `features/plugin/{cross-scope-install,autoapply,git-source-update,reconcile,update-dependencies,update-rollback}.feature`.

## ~~PENDMOVE-01: `pending` lists a disable that `apply` does not make~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 2 (PR #282). Disposition: fixed. `pending` lists the moves and the install and no disable, and `apply` makes them in that order (D-PL2-01, D-PL2-02, D-PL2-03).


Found by quick task 261026-c06. A plugin's move waits on a moved dependency
whose new version needs a plugin MISS-01 installs. `pending` lists the plugin
as `(will disable)`, but `apply` moves it. The bug predates that quick task.
`pending` should show the move that `apply` makes.

## ~~MISSORDER-01: MISS-01 runs before the catalog moves in `apply`~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phase 2 (PR #282). Disposition: fixed. `apply` runs MISS-01 after the catalog moves (D-PL2-01, D-PL2-03).


Found by quick task 261026-c06. `apply` installs missing dependencies (MISS-01)
before it runs the catalog moves. A missing dependency that needs a version the
same `apply` moves to fails to install. Example: the new dependency needs
`ycore@^2`, but ycore is still at 1.0 when MISS-01 runs. The dependent is then
disabled with "Install …" until the next `apply`.

Needs a decision: run the moves before MISS-01, or repeat MISS-01 after the
moves. Related: APPLY1-01 (two `apply` runs for a co-released dependency).

## ~~UPDDEP-01: leftovers from the UPD-DEP-D1 dependency resolver reviews~~ -- CLOSED

**CLOSED 2026-10-28** by the plugin-lifecycle milestone, Phases 2-4 and 11. Disposition: b1-b3 and b6 fixed; b4-b5 closed by recorded upstream decisions; b7 fixed by the install-flow split. Evidence: D-PL4-01, D-PL3-11, D-PL2-06, D-PL4-02, D-PL4-03, D-PL4-04, D-PL4-08, and `11-13-SUMMARY.md`. The six owner suites are `test/orchestrators/plugin/install-flow.test.ts`, `test/orchestrators/plugin/install-flow-planning.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`, `test/orchestrators/plugin/install-flow-cascade-context.test.ts`, `test/orchestrators/plugin/install-flow-results.test.ts`, and `test/orchestrators/plugin/install-flow-dependency-ledger.test.ts`.

The four reviews of the update-dependency work (1daa12d0..fdb584a6) left these
open. None changes a result a user relies on.

- An unpinned git dependency installed fresh is resolved twice over the
  network, once by the plan's preview and once by the install. The second fetch
  can land a revision the plan never previewed. Fix: hand the previewed commit
  to the install run. NFR-5 allows the extra fetch.
- The offline refusal of an install that would move a git dependency gives no
  next step. A hint to run `update` on the dependency needs the source kind at
  the judge.
- The update preflight reads other installed plugins' ranges from the catalog
  version, not from the version installed. This predates UPD-DEP-D1 and is
  shared with `pending`.
- The plan previews dependencies that `apply` installs in its own later step,
  so one bad dependency refuses the root plugin before its moves land. Whether
  it should is a product choice.
- The resolver is a greedy search with permanent exclusions, not a complete
  solver: a conflict two moved dependencies cause together excludes a version
  from the first that still has one left. A solvable graph can be refused.
- Agent-target refusals still run in the update swap, after earlier moves have
  landed (documented in UPD-DEP-D1). The check needs the swap's staged files.
- `orchestrators/plugin/install-flow.ts` is about 3,700 lines. The planning
  ports use too many of its private helpers to move out cheaply.

## ~~PARITYGV-01: four small Claude Code differences left by the version parity work~~ -- CLOSED

**CLOSED 2026-10-27** by the plugin-lifecycle milestone, Phases 2 and 3 (PRs #282, #283). Disposition: b1 closed as decided (D-PL3-07); b2 fixed for cascade members (D-PL3-08, D-PL3-13); b3 fixed (D-PL3-09, D-PL3-10 reversed by quick 261027-8h9); b4 closed as decided (D-PL2-11).


Quick task 261026-dpt (ece42b45) kept these on purpose. Claude Code 2.1.310
evidence is in that task's SUMMARY.

- `list` marks git-source plugins upgradable (PL-5). Claude Code computes an
  available version only for relative-path and `claudeai` entries, so it shows
  no upgrade state for git sources.
- A refusal for a non-root cascade member names only the first declarer that
  reached it. Claude Code names every member that declared a range
  (`required by "a", "b"`). Fixing it changes the closure-member shape that
  many tests compare exactly.
- Claude Code truncates names and ranges at 120 characters in these refusal
  messages. This extension bounds ranges its own way.
- `apply` shows a failed row when MISS-01 refuses a missing dependency. Claude
  Code's `resolveMissingDependencies` only logs it. The row matches how `apply`
  reports every other change; changing it is a product decision.

## DECLREC-01: a path-source record keeps no dependency declarations of its own

Proposed by plugin-lifecycle Phase 2 (02-02, D-PL2-07). Record each install's
dependency declarations in `state.json`, so that path-source records keep
theirs. Then the load verdict and the uninstall guard can move to installed
declarations for full Claude Code parity (E2).

## ~~GITROOTDEPS-01: a cold-cache git install ignores its own `plugin.json` dependencies~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the body records the close of 2026-10-29, and the heading was left unmarked. Original report follows.

Proposed by plugin-lifecycle Phase 2 (02-02). The install cascade reads the
root from the warm clone cache only, before the root is cloned, so a git-source
plugin installed on a cold cache installs without the dependencies its own
`plugin.json` declares. Claude Code reads the installed manifest. Details:
`.planning/phases/02-apply-ordering-and-installed-declarations/deferred-items.md`.

**CLOSED 2026-10-29** by the plugin-lifecycle milestone. Disposition: fixed.
The install previews the requested plugin before the dependency walk and pins
the ledger to the previewed commit. The owner test and Cucumber scenario cover
a cold pinned git root whose marketplace entry declares no dependencies.

## PROTOSRC-01: `list` and `info` show `{unsupported source}` for a `__proto__` plugin

Deferred by plugin-lifecycle Phase 3 (03-02, CONTEXT Deferred Ideas).

## MOVEREFUSE-01: refusals that still come after a dependency move landed

Proposed by plugin-lifecycle Phase 4 (04-06). D-PL4-04 moved the agent-target
refusal before any move, but these still come after earlier moves land:

- A workflow target refuses (`Cannot replace workflow target with non-previous content`) in a move's swap.
- A disabled dependency that the plan re-enables runs the install ledger again, and its agents commit can refuse an occupied target.
- The plan previews fresh nodes only.

## AGTARGET-01: the agent-target rule has two copies

Proposed by plugin-lifecycle Phase 4 (review WR-03). `bridges/agents/target-check.ts`
repeats the agents commit's target rule from `stage.ts`
(`assertAgentCommitTargets`), and no test runs one fixture through both. Share
the predicate or add a parity test.

## MKTNAME-01: reserved-name rules not yet ported

Proposed by plugin-lifecycle Phase 5. D-PL5-27 and D-PL5-28 (quick tasks
261027-92u, 261027-a3p) ported every MKTNAME-01 rule but these:

- The plugin-id rule `K$` and the remaining schema rules: the `Claude Code cannot install plugins from a marketplace with this name` sentence (2.1.295+), the no-spaces message, the control and bidirectional-character message, and the path-separator and `..` rules.
- `marketplace list` quoting of look-alike and non-ASCII names.
- The commands D-PL5-28 divergence (g) leaves ungated: `pending`, `apply` planning, `plugin update` with its PUP-2 sync, `reinstall`, `fetch`, and completions.

## HOSTED-PUP-01: `plugin update` does not refresh a hosted catalog

Proposed by plugin-lifecycle Phase 5 (D-PL5-22). The PUP-2 marketplace sync in
`orchestrators/plugin/update-flow.ts` reads a hosted marketplace's stored copy.
Widening it changes the NFR-5 wording too.

## HOSTED-DNS-01: the hosted redirect check reads host text only

Proposed by plugin-lifecycle Phase 5 (D-PL5-31). A DNS name that resolves to a
loopback, link-local, or metadata address passes the cross-origin redirect
check, as in Claude Code. Closing it needs a pinned-address lookup, which the
`no-network-modules` rule (IL-4 / NFR-5) bans today.

## HOSTED-REL-02: hosted relative entries outside the resolver's wired surfaces

Proposed by plugin-lifecycle Phase 5 (quick 261027-ckr, D-PL5-32 divergences c and d):

- A load-time warning for an installed plugin whose hosted entry later names a relative path. Claude Code fails to load it.
- The surfaces left ungated: tab completion, the pending force-install preview, the installed row's upgradable hint in `plugin list`, and `plugin fetch`.

## FORCEREMOVE-01: `forceRemoveDeletedPlugins` is not honored

Proposed by plugin-lifecycle Phase 6 (06-06, quick 261027-9jj). Claude Code's
marketplace setting that removes plugins a marketplace delists is not ported
anywhere: `import` (D-PL6-19), reconcile, and `marketplace update` ignore it.

## GLKRES-01: git and lock residue left by plugin-lifecycle Phase 7

**Reviewed 2026-12-13** (backlog review). Partly covered. Bullet 5 is done: the failed row of apply's catalog move carries the cause (`orchestrators/reconcile/notify.ts`, #342). The fix that bullet 4 names is gone with `isomorphic-git` (D-SG-01). Bullets 4, 6, and 7 stand, and bullets 1 to 3 were not checked again.

Proposed by plugin-lifecycle Phase 7 (07-10).

- Candidate-clone window: update, reinstall, and converge create the candidate clone in preflight and record it only at finalize, so a locked GC from another process can delete it. Record the key in the intent mark, or hold one lock from copy to finalize.
- Unlocked install preview: `previewInstall` reaches the tag copy and the mirror refresh with no lock.
- Unlocked `sources/<name>` deletes and seeding: `marketplace/remove.ts` and `carried-marketplace-adds.ts` delete with no lock, and `seedSameRepoPluginMirrors` copies after the lock.
- A mirror first cloned for another plugin's branch ref holds no `refs/tags/<ref>`, so D-PL7-10's offline resolve misses there. `tags: true` would fix it.
- `apply`'s catalog-move row drops `outcome.cause` (`reconcile/notify.ts`), while the autoupdate row shows it.
- The `shared/notification-types.ts` comment that limits `network error` to marketplace refresh and add needs widening to plugin clone accesses.
- `bridges/skills/stage.ts` passes the raw `cp` error up, whose Node 26 message names a random `skills-staging/<uuid>` path. A `BridgeStagingError` wrapper would make the cause actionable.

## AUTOUP-02: background autoupdate leftovers

Proposed by plugin-lifecycle Phase 8 (08-04). Retry a marketplace that another
process held within one runtime, and show a waiting line while a command waits
on the gate. The tui scenarios for the pass are Phase 10's (XPH-01).

## MISSSTEP-01: the missing-dependency step drops some rows

Observed by quick task 261027-9oq, not changed:

- An invalid layer config gives no row from the add-time or autoupdate step (`read.invalidOutcomes` is dropped), while `apply` reports it.
- A GHB-03 from a plugin update inside the autoupdate cascade drops the rows of the updates before it, unlike D-PL2-21's step throw.
- The rows of the dependencies the step installed before it threw are lost (the WR-02 limit).

## STALESHA-01: enabling a legacy path record with a stale `resolvedSha`

**Reviewed 2026-12-13** (backlog review). The premise is partly out of date. A record of an older release no longer loads (GEN-01), and `reset` rebuilds it as declared. Nobody checked whether a current path can still write a path record with `resolvedSha`.

Observed by quick task 261027-cyg. Enabling such a record materializes it again
at its stale pin (GIT-01 `recordedSourcePin`), which fails for a marketplace
that is not a git checkout. An update repairs the record first (WR-01). A fix
would teach the enable ledger to drop a pin whose `resolvedSource` lies outside
`plugin-clones/`, the test D-PL2-23 uses.

## PKGDEP-02: no load-time package diagnostic, and `update` does not retry the package install

Proposed by plugin-lifecycle Phase 9. Claude Code 2.1.310 prints a load-time
"packages not installed" or "packages refused" diagnostic and retries the
package install of an up-to-date plugin on `update` (texts in 09-CONTEXT.md).
Seams: `orchestrators/reconcile/load.ts` and the up-to-date path of
`update-flow.ts`.

## PKGDEP-03: npm output is not redacted for secrets

Proposed by plugin-lifecycle Phase 9 (T-09-10), narrowed 2026-10-27. Claude
Code redacts secrets in npm output. The lockfile check it also named landed as
D-PL9-08 (reversed).

## PKGDEP-04: no closed-set row reason for a package install that did not happen

Proposed by plugin-lifecycle Phase 9 (D-PL9-14). The install, update, enable,
reconcile, and reinstall rows carry the note only (09-RESEARCH.md section 7).

## ~~PKGDEP-05: uninstall leaves the package step's node_modules in a kept clone~~ -- CLOSED

**CLOSED 2026-10-27** by quick task 261027-b8d (`b3320aa2`), plugin-lifecycle Phase 9. Disposition: fixed. Uninstall, `prune`, and apply's uninstall remove a marked node_modules the package step wrote (D-PL9-22).

Found by the Phase 9 review (WR-03): a kept clone's old node_modules made the
next install skip the package step.

## ~~SSDEDUP-01: remove the SessionStart dedupe once Pi fixes its double bind~~ -- CLOSED

Closed 2026-12-09, after D-PFL-01 raised the Pi floor to 1.8.0. Pi 1.6.0 closed pi#10470, so the hooks bridge no longer drops a repeated `session_start`. The dedupe is removed, its two cases in `test/bridges/hooks/event-router.test.ts` now expect a run for each `session_start`, and `features/plugin/session-start-hooks.feature` still passes.

Added 2026-10-31. Pi's RPC `new_session`, `switch_session`, `fork`, and `clone` bind extensions twice, so one registration sees the same `session_start` twice (spike 028; upstream [earendil-works/pi#10470](https://github.com/earendil-works/pi/issues/10470), open, still present in Pi 1.4.0). The cause is in `modes/rpc/rpc-mode.js`: each of those handlers calls `rebindSession()` after the runtime's own `setRebindSession` callback has already rebound. Interactive `/new` binds once.

The hooks bridge now drops a repeat of the last `session_start` with the same session id and reason in one registration (`bridges/hooks/event-router.ts`), so a plugin's `SessionStart` hook runs once per session, as in Claude Code. `features/plugin/session-start-hooks.feature` covers it.

Trigger: a Pi release that closes #10470. Users on an older Pi still need the dedupe, so delete it only when the `@earendil-works/pi-coding-agent` peer floor (now `>=1.0.0`) rises to that release. Then delete the dedupe and its two `SessionStart runs ...` cases in `test/bridges/hooks/event-router.test.ts`, keep the feature (it must still pass), and settle DBLEMIT-01's doubled rows.

## SKILLNAME-01: Claude Code's skill display name in Pi

**Reviewed 2026-12-13** (backlog review). Partly covered. A plugin skill takes its Pi name from its frontmatter `name` since 0.24.0 (#343). Open: Claude's `<plugin>:<name>` display form, for which Pi 1.9.1 has no display-name field.

Deferred by component-features Phase 2 (D-CF2-02). Claude Code shows a skill with a frontmatter `name` as `<plugin>:<name>` in its `/` menu and as `(<plugin>:<name>)` in the model's skill list. Pi has no display-name field, so Pi lists only `/skill:<plugin>-<folder>`. Trigger: Pi adds a skill display name or alias field (the D-CF2-10 report asks for one).

## SKILLALIAS-02: unprobed alias rules across plugins

Deferred by component-features Phase 2 (D-CF2-02, DC-25). Upstream's order for a bare alias that two plugins claim, and whether upstream matches slash names case-insensitively, were not probed. The alias table uses loader order (user root, then project root, then state order) and exact case. Probe Claude Code 2.1.316 or later before changing either.

## SKILLMODEL-01: arguments and context commands for model-invoked skills

**Note 2026-12-26** (parity-ledger). No event of Pi is needed. A `Skill` tool that this extension registers with `pi.registerTool` can start a skill with arguments and run its `!` commands. D-CPL-03 leaves that tool for later. The row is `skill.behavior.start-by-the-model`.

**Reviewed 2026-12-13** (backlog review). Partly covered. A skill file that the model reads itself gets its `${CLAUDE_*}` variables filled since 0.22.0 (D-CF1-03, `features/skill/model-reads.feature`). Open: arguments and `!` commands for such a skill.

Deferred by component-features Phase 1 and Phase 2 (D-CF1-03). When the model loads a skill on its own, Pi gives it the raw file, so arguments, `${CLAUDE_*}` variables, and `!` commands stay literal. Trigger: the tools that D-CPL-03 leaves for later are taken up.

**Note 2026-12-19** (runtime-gaps, D-RG7-01). Claude Code keeps the session's model when the model starts a skill with its `Skill` tool and ignores the skill's `model` (`docs/research/claude-skill-model.md`, section 1). So a skill tool on the model's path, such as the one this item may add, must not switch the model. Only a typed start switches it (D-RG7-01 to D-RG7-04).

**Final note 2026-12-23** (runtime-gaps, D-RG17-02). When the model reads a skill file itself, the `${CLAUDE_*}` variables, `effort`, `disallowed-tools`, `hooks` and `context: fork` apply. Arguments and `!` commands do not, and this entry keeps them. `model` is no difference, because Claude Code keeps the session's model too (D-RG7-01).

## ~~WFLNOTE-01: the workflow install note says the engine will refuse to load the script~~ -- CLOSED

**CLOSED 2026-12-26** (parity-ledger). The two notes in `extensions/pi-claude-marketplace/bridges/workflows/discover.ts` now end in "the engine will refuse to run it". The engine loads the script and refuses it when it runs. The row is `workflow.behavior.meta-that-breaks-a-rule`, which the maintainer decides under PLDG-09. Original report follows.

Reported by component-features Phase 7 (07-02, P7-DC-10). The workflow install note `workflow script "<file>" in "workflows" was installed but the engine will refuse to load it: ...` is inaccurate: the engine registers (loads) the command and refuses the script only when it runs. The text lives in `extensions/pi-claude-marketplace/bridges/workflows/discover.ts`; rewording it also touches `test/orchestrators/plugin/{install-flow-ledger,reinstall-flow,info}.test.ts`, `docs/output-catalog.md` (and its closed-set counters), and `features/workflow/refusals.feature` (the scenario "Installing a plugin installs a script the engine will refuse with a note, where Claude Code skips it at load").

## WFLPARITY-01: parity options for the workflow install-time dispositions

Deferred by component-features Phase 7.

- Parity option for D-CF7-04: skip the scripts the six warned checks name at install, as Claude Code 2.1.316 skips them at load, instead of installing them with a note. A product change in `domain/workflow-script.ts` and `bridges/workflows/discover.ts`, with fallout in non-Phase-7 orchestrator tests and `docs/output-catalog.md`; it would revisit WGATE-03.
- Parity option for D-CF7-03: admit nondeterministic or unparseable scripts and let the engine refuse them when they run, as Claude Code registers them and fails them at run.

## WFLENGINE-01: workflow engine requests

**Note 2026-12-26** (parity-ledger). The first request is not needed. The `tool_call` event comes before a run that the model starts, and a command of this extension can ask before a typed one. The rows are `workflow.behavior.approval-of-a-start-by-the-model` and `workflow.behavior.approval-of-a-typed-start`, and their requirement is PWFL-01.

Deferred by component-features Phase 7. Trigger: `@quintinshaw/pi-dynamic-workflows` ships either feature.

- Engine request for D-CF7-01: a pre-run hook (or approval option) in `@quintinshaw/pi-dynamic-workflows`. A host can ask before a saved workflow runs without it, so this request is only a wish.
- Engine request for D-CF7-02: a raw-string `args` mode for the slash path, so a script written for Claude Code receives the typed text as one string, or `undefined` when nothing is typed.
- Engine requests that parity-gaps Phase 8 depends on and did not draft (PRD section 8.4, D-PG8-17): an `agent()` call whose `agentType` names no agent throws, as Claude Code 2.1.323 does (the scenario "A workflow step that names an agent type the plugin does not install still runs, where Claude Code stops the step" fails on that day); `parallel()` and `pipeline()` return `null` for a failed thunk and never reject; `builtin:mcp` in `providerMiddlewareExtensions` works in subagents.
- [workflows] Ask the pi-dynamic-workflows engine to apply Pi project trust to `<project>/.pi/workflows/settings.json` (3.15.0 `src/workflow-settings.ts:122-134` reads it untrusted; a cloned repo can set `providerMiddlewareExtensions` and `inheritMainModel`). Source: 08-REVIEW.md CR-01, 08-SECURITY.md T-08-13 (closed: the maintainer accepted the risk 2026-11-16 and makes no engine request).

## WFLLIST-01: the workflow listing step assumes no engine built-in command name holds a colon

Noted by component-features Phase 7. The workflow listing step in `features/step_definitions/workflow/listing.steps.ts` assumes no engine built-in command name holds a colon (RESEARCH assumption A3, verified for the eleven built-ins of engine 3.15.0); a later engine that adds one breaks the whole-table comparison loudly.

## WFLHARNESS-01: harness follow-ups from the workflow code review

**Reviewed 2026-12-13** (backlog review). Partly out of date. IN-06 is gone: no workflow step reads `get_state`. IN-08 stands (`features/lib/field-rows.ts`). IN-10 was not checked.

Deferred by component-features Phase 7 (07-REVIEW.md). Both touch files that were frozen during the component phases.

- IN-08: the `lines` column of `the command reports these results:` still joins a diagnostic's lines with `", "` (`features/lib/field-rows.ts`), so each workflow install scenario states every note twice: once joined, and once per line in `the workflow install diagnostic reports these lines:`. Render a diagnostic's `lines` without the ambiguous join, then let the per-line step replace the column. The projection is shared by every feature that states a `lines` column, so the change rewrites tables across the whole suite.
- IN-06: the workflow notices step reads Pi's session id with a `get_state` RPC request inside a `Then`. Keep the session id of a recorded turn in the world (`features/support/world.ts`), so the step reads it from the turn.
- IN-10 (optional): give the world one compared marker for each part of a workflow run (the notices and the run outcome), so each step marks only its own part and the world fails when either part goes unstated.

## ~~MCPBG-01: a harness whose background subagents load the profile's companions~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: a real pi-subagents background child now calls a plugin MCP tool in a scenario, under both the `adapter` and the `builtin` profile: "A real background child runs its plugin tool hooks and completes" (`features/plugin/subagent-child.feature`, `@mcp`) and "Explicit background and MCP grants keep a child in the background" (`features/agent/frontmatter.feature`). The harness is `features/lib/real-subagent-child.ts`. Original report follows.

Added 2026-11-01 (component-features Phase 6, D-CF6-10). In the cucumber harness a pi-subagents background child (`async: true`) loads neither the profile Pi's `--extension` companions nor the scripted model, so no scenario can show an agent calling a plugin MCP tool in the background. MCP-07's working call is untested. Updated 2026-11-02: pi-subagents 0.84.0 also drops every bridged server in a background child (bug A, `directTools: "search"` rejected) and mismatches the cache key of a server that uses `${VAR:-default}` (bug B); patches are drafted in `.planning/upstream/pi-subagents-mcp-direct-tools.patch` for the user's review. Trigger: a pi-subagents release with both fixes, then a harness change that passes the profile's companions and model to the detached runner. When that release ships: raise the `pi-subagents` optional-peer floor in `package.json` (and the test-peer cache in `scripts/install-test-peers.mjs`) to it, re-run the D-CF6-10 scenario in `features/mcp-server/invocation.feature` (its pinned "Unresolved MCP direct-tool selectors" text comes from bug A and will change), and update `docs/mcp-compatibility.md`, which names both bugs. Keep `async: true` for MCP agents: the foreground refusal is pi-subagents design, not one of the bugs. Updated 2026-11-12 (parity-gaps, PG-AGENT-02, D-PG1-01, D-PG1-02): the release trigger is met; pi-subagents 0.87.0 has both fixes, the optional-peer range is `>=0.87.0`, and the suites run 0.88.0. The D-CF6-10 scenarios in `features/mcp-server/agent-grants.feature` are pinned to the 0.88.0 foreground results, and `docs/mcp-compatibility.md` no longer names the bugs as open. The remaining AGTASYNC-01 harness change must demonstrate a background child calling a plugin MCP tool. No live run of a background child on pi-subagents 0.88.0 is recorded. This entry remains open.

## ~~MCPSUB-01: file the pi-subagents foreground MCP gap report~~ -- CLOSED

**CLOSED 2026-11-02** by the user's decision (`.planning/milestones/component-features-DUBIOUS-CHOICES.md`, A.2). The foreground refusal is pi-subagents' documented design (docs/agents.md:553) and is accepted as a deviation; no gap report is filed. The two real pi-subagents bugs go upstream as the patches in `.planning/upstream/pi-subagents-mcp-direct-tools.patch` instead. MCPBG-01 tracks the later background-call proof.

Added 2026-11-01 (component-features Phase 6, D-CF6-10).

## MCPB-01: `.mcpb` and `.dxt` MCP bundles

Added 2026-11-01 (component-features Phase 6, D-CF6-01). Claude Code unpacks an `.mcpb` or `.dxt` bundle that `mcpServers` names and runs its server. pi-mcp-adapter has no bundle runner, so such a plugin is `(partially-available) {unsupported mcp}` when it has another supported component, and `(unavailable) {unsupported mcp}` when it has no supported component, for example when the bundle is its only component (D-NSC-01). `info` does not name the bundle. The original trigger was a bundle runner in pi-mcp-adapter.

**Out of date 2026-11-15** (parity-gaps Phase 11, 11-06). Claude Code has no bundle runner either. It unpacks the `.mcpb` or `.dxt` bundle into `mcpb/` under the plugins root and reads a normal server config from it (Claude Code plugins reference, "MCP bundle path", fetched 2026-11-15; `docs/research/parity-gaps/mcp.md` N17). So what blocks bundles is this project's own work: an unpack step and a translation of the bundle manifest, the bundle's `user_config` included. Trigger: a decision to do that work. It does not wait for pi-mcp-adapter. Until then D-CF6-01 stays the decision that this extension never reads a bundle.

## ~~MCPREF-01: an `mcpServers` path without `./`~~ -- CLOSED

**CLOSED 2026-12-27** by D-CPL5-08. A bare file name gives `{invalid manifest}`. See "A server reference without ./ makes the plugin unavailable" in `features/mcp-server/sources.feature`. Original report follows.

Added 2026-11-01 (component-features Phase 6, D-CF6-01 residual). A path such as `servers.json` still loads, where Claude Code 2.1.316 refuses the `plugin.json`. It was kept so plugins that install today keep installing. Trigger: a decision to follow upstream, which would make such plugins `(unavailable) {malformed mcp}`.

## ~~MCPMIG-01: the MCP move says the plugin no longer declares a skipped server~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. The move that printed the message is gone: release 0.24.0 no longer moves plugin MCP servers from `mcp.json` to `mcp-adapter.json` (RMV-03), and `features/mcp-server/legacy-move.feature` is replaced by `legacy-entries.feature`. Original report follows.

Added 2026-11-01 (component-features Phase 6, review WR-04, D-CF6-02). The AMIG-01 move reports `<server> (<plugin>) [<scope>] <plugin> no longer declares it.` for a server that the plugin still declares in a file source, but that the resolver skipped as malformed. Reconcile owns the message. Either report such a server under the existing `malformed mcp` reason, or word the line so it does not say the plugin dropped the server. The change is user-visible, so it needs a cucumber scenario, and it also changes the LM13 scenario of `features/mcp-server/legacy-move.feature` ("A load skips a malformed server, moves its valid sibling, and removes the skipped server's old entry"), whose comment names MCPMIG-01 and "Entries that the move removes" in `docs/mcp-compatibility.md`.

## MCPLINK-01: the link rule for MCP files

Added 2026-11-01 (component-features Phase 6, review WR-01 and WR-02). Waits for a user decision. The root `.mcp.json` follows links anywhere, which matches Claude Code (measured). An `mcpServers` reference refuses any link, even one inside the plugin root (MCPR-04, NFR-10), where Claude Code follows it. The options: keep both as documented; let references follow links that resolve inside the plugin root (parity, amends MCPR-04); or contain the root `.mcp.json` too, for example with the realpath boundary of D-PL2-17 and D-PL2-24 (a new divergence that needs its own license). Separately, the refusal note says `escapes plugin root` for a link inside the root. `locateReference` could check `error instanceof SymlinkRefusedError` and say that the path crosses a link.

## ~~MCPCANARY-01: re-run the live MCP adapter canary on pi-mcp-adapter 7.0.0~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. `test/live-uat/mcp-adapter-canary.mjs` was removed with #353, and no document names it. Original report follows.

Added 2026-11-01 (component-features Phase 6, D-CF6-04). `test/live-uat/mcp-adapter-canary.mjs` already pins pi-mcp-adapter 7.0.0, but its recorded result is the 2026-10-09 run on 5.2.0. Run it live on 7.0.0 and Pi 1.4.0, and add an "Observed result (<date>, pi-mcp-adapter 7.0.0, pi 1.4.0)" section to `test/live-uat/README.md` beside the 5.2.0 one. Then name the new run in `docs/mcp-compatibility.md`: the header's extra `/reload` after an upgrade, measured on 2026-10-09 on Pi 1.0.0, and the Further reading line that says the recorded result is from 5.2.0.

## ~~HOOKNEST-01: plugin hooks for an MCP call made through the `mcp` proxy~~ -- CLOSED

**CLOSED 2026-11-01** by component-features Phase 5 (D-CF5-12). The hooks scenarios measured it: the outer proxy call runs no hook, and the nested call fires each matching hook once under the tool's Claude Code name. `docs/hooks-compatibility.md` and `docs/mcp-compatibility.md` state the result.

Added 2026-11-01 (component-features Phase 6). Since pi-mcp-adapter 6.0, a call through the `mcp` proxy tool runs the real tool as a nested Pi tool call under its Claude Code name (measured on 7.0.0, Pi 1.4.0). No run has checked whether the hooks bridge fires a plugin's `PreToolUse` and `PostToolUse` matchers and `if` predicates for that nested call. Measure it with the hooks scenarios, then state the result in `docs/hooks-compatibility.md` (the two MCP matcher rows and the paragraph under "Tool name mapping") and in `docs/mcp-compatibility.md` "Hooks and agents".

## ~~AGTEXCL-01: per-tool MCP disallows beside an explicit `tools:` list~~ -- CLOSED

**CLOSED 2026-11-14** by parity-gaps Phase 7 (D-PG7-12, D-PG7-13; PG-AGENT-09, verified in 07-VERIFICATION.md). A per-tool MCP deny under a whole-server grant is written to `excludeTools` beside `tools`, and the ANAME-02 warning and the `excludeTools` version-floor warning are removed instead of reworded, because pi-subagents 0.87.0 and later apply `excludeTools` beside an explicit list.

Deferred by component-features Phase 4 (D-CF4-08). pi-subagents 0.62 and later apply `excludeTools` beside `tools`. Emit `excludeTools` beside an explicit `tools:` list for a per-tool MCP disallow, and reword the stale ANAME-02 warning `disallowedTools entry <tool> cannot narrow the whole-server grant <server> -- pi-subagents takes no excludeTools beside an explicit tools: list, so the agent keeps every tool of that server` (`bridges/agents/convert.ts`). The warning is user-visible, so the change needs a cucumber scenario. It touches MCP-07 (D-CF6-07, D-CF6-10).

## AGTMEM-01: an agent's `memory` field

Deferred by component-features Phase 4 (D-CF4-05). Map an agent's `memory` onto pi-subagents' `memory`. It needs a per-agent path and a `local` scope that pi-subagents lacks.

Narrowed 2026-12-23 (runtime-gaps, Phase 15, D-RG15-01, D-RG15-02) to `memory: local`. An agent with `memory: user` or `memory: project` now keeps its notes in Pi's folders, one folder for each agent. `features/agent/invocation.feature` runs such an agent in pi-subagents, and `features/agent/frontmatter.feature` states the generated file and the dropped field of a `local` agent. The path for each agent existed since pi-subagents 0.33.0. The `local` scope is still missing in 0.89.2, so `memory: local` stays a dropped field.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-local-agent-memory.md)):

> Add `scope: local` to an agent's `memory`, at `<project>/.pi/agent-memory-local/<path>`, with the checks of the other scopes and the main checkout for a linked worktree. An ignore file inside the folder keeps the notes out of version control. Give a message for a scope that pi-subagents does not know.

It would unblock `memory: local`.

Drafted only; nothing sent (D-RG-02).

**Final note 2026-12-23** (runtime-gaps, D-RG15-02). Only `memory: local` is open. It waits for the scope that the draft above asks of pi-subagents.

**Corrected 2026-12-26:** it need not wait. A path of the scope `user` that holds a key for the project gives the same folder (row `frontmatter.agent.memory.local`, PAGT-03).

## AGTSKILL-01: the cross-plugin skill preload fallback

Deferred by component-features Phase 4 (D-CF4-04 residual). Claude Code's third lookup for a preloaded skill is the first skill whose name ends in `:<entry>`, which can be a skill of another plugin. The bridge looks only in the agent's own plugin.

## ~~AGTCHILD-01: a `PI_SUBAGENT_CHILD` guard for the load-time reconcile~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: done by D-MB-12. `platform/subagent-child.ts` reads `PI_SUBAGENT_CHILD=1`, and the load skips autoapply in a background child (`orchestrators/reconcile/load.ts`). Scenarios are in `features/plugin/subagent-child.feature`. Original report follows.

Deferred by component-features Phase 4 (`04-PI-SUBAGENTS.md` Q5). When pi-claude-marketplace is installed as a Pi package, a pi-subagents background child loads it and runs the load-time reconcile, and `apply` when `autoapply` is on. Skip both in a child.

## ~~AGTASYNC-01: an `async: true` agent scenario~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: a real pi-subagents background child now calls a plugin MCP tool in a scenario, under both the `adapter` and the `builtin` profile: "A real background child runs its plugin tool hooks and completes" (`features/plugin/subagent-child.feature`, `@mcp`) and "Explicit background and MCP grants keep a child in the background" (`features/agent/frontmatter.feature`). The route is a real child with a loopback scripted provider, not the faux provider route that this entry proposed. Original report follows.

Deferred by component-features Phase 4 (D-CF4-10, AGT-04). The detached runner's `JITI_ALIAS` maps the bare `@earendil-works/pi-ai` to `./compat` by prefix, so the scripted model's `@earendil-works/pi-ai/providers/faux` import fails in a background child. Either import the faux provider in `features/lib/scripted-model/extension.ts` through a specifier that the alias table maps, or wait for pi-subagents to fix the alias (report item 2, AGTSUB-01). The shared call log also needs a way to order parent and child calls.

## AGTINFO-01: `info` lists source agents flat and case-sensitively

Deferred by component-features Phase 4 (D-CF4-01 residual). When `info` reads a plugin's components from its source (`composeResolvedComponents`, then `discoverComponentNames` and `nameFromEntry` in `orchestrators/plugin/info.ts`), a nested agent, an `.MD` agent, and a declared agent file are missing, although they install. Recursion, an any-case `.md` match, and a file branch would match D-CF4-01. The state-only view reads the recorded names and is not affected.

## AGTTOKEN-01: a `{pi-subagents dir}` run token

Deferred by component-features Phase 4 (D-CF4-09). A token in `features/lib/run-tokens.ts`, listed in the cucumber skill's run tokens, would let a scenario pin pi-subagents texts that name its folder, such as the untrusted default-scope run (`Unknown agent: ...`).

## AGTNAME-01: a user's own agent named like a bridged agent

Deferred by component-features Phase 4 (D-CF4-02 residual). pi-subagents allows `:` in user agent names, so a user's own agent can hold the name of a bridged one. Claude Code forbids `:` in non-plugin agent names. The case is not modeled.

## AGTSUB-01: file the pi-subagents report

Deferred by component-features Phase 4 (D-CF4-09, D-CF4-10). The report is drafted in `.planning/phases/04-agents/04-06-SUMMARY.md` ("pi-subagents report"): `list`, the doctor, and `/run` completions ignore project trust, and the background runner's `JITI_ALIAS` breaks deep `@earendil-works/pi-ai` imports. It was not filed, because a public post is the user's call. Trigger: the user decides to file it.

## ~~COMPSEV-01: install and reinstall disagree on a missing companion's severity~~ -- CLOSED

Closed 2026-11-03 (user decision): reinstall now raises a row with an unloaded declared companion to `warning`, as install, update and enable do (SEV-01), pinned by `features/plugin/reinstall.feature`.


Noted by component-features Phase 4 (D-CF4-11). Install reports a missing pi-subagents as `warning` (SEV-01 `companionSeverity`), and reinstall reports the same companion at `info` (`features/plugin/reinstall.feature`). Decide whether reinstall also warns.

## ~~CMDNAME-01: command frontmatter `name` aliases~~ -- CLOSED

Closed 2026-11-02 by db5622a (user decision A.1 item 2): commands answer to their frontmatter-name aliases as Claude Code does, pinned by `features/slash-command/aliases.feature`.


Deferred by component-features Phase 3 (03-CONTEXT E9, DUBIOUS-CHOICES P3-DC-07). Claude Code gives a plugin command with a frontmatter `name` the aliases `/<plugin>:<name>` and, for a name with no `:`, the bare `/<name>`, as it does for skills. The commands bridge stages only `/<plugin>:<file name>`. Resolving the aliases in `edge/command-invocation.ts`, as D-CF2-02 does for skills, would close the gap.

## CMDTAG-01: Claude Code's command tag block

Deferred by component-features Phase 3 (D-CF3-06, D-CF1-01 residual, P3-DC-08). Claude Code sends a typed command as a `<command-message>`, `<command-name>`, and `<command-args>` tag block followed by the substituted body. Pi sends only the body. Adding the block in the command invocation would match upstream's framing for the model.

## ~~CMDMODEL-01: commands for the model~~ -- CLOSED

Closed 2026-11-02 by cd3b5b1 (user decision A.1 item 4): the `run_plugin_command` tool lists the described commands and returns a command's filled body, pinned by `features/slash-command/model-runs.feature`.


Deferred by component-features Phase 3 (D-CF3-01, P3-DC-03). Claude Code lists a plugin command with a description in the model's skill list and lets the model run it through the Skill tool. Pi gives the model no access to prompt templates. Trigger: Pi adds model access to templates (gap 4 of the Pi gap report, appended to the D-CF2-10 draft).

## CMDINFO-01: `info` lists declared command files and map entries

Deferred by component-features Phase 3 (D-CF3-03, D-CF3-05 residuals). `discoverComponentNames` in `orchestrators/plugin/info.ts` reads declared command directories only, so a declared `.md` file and an object-map entry install but are not listed by `/claude:plugin info` of a plugin read from its source. The state-only view reads the recorded names and is not affected.

## ~~LEDGERPRUNE-01: restore ledger entries on a `prune` rollback~~ -- CLOSED

**CLOSED 2026-11-02 as moot** by the user's decision DC-41 (D-LOC-01): the user-folder project-install ledger was removed, and project skills, commands, and hooks are gated on Pi's project trust alone.

Deferred by component-features Phase 3 (D-CF3-07 residual, P3-DC-17 item 5). When a `prune` rolls back, `orchestrators/plugin/prune-rollback.ts` restores the staged skill and command files but not their entries in the user's project ledger, so a restored project skill or command aborts until its plugin is reinstalled. Hook entries (`hooks/<plugin>`) have the same gap.

## ~~CMDDIGEST-01: plugin-root scripts in the command digest~~ -- CLOSED

**CLOSED 2026-11-02 as moot** by the user's decision DC-41 (D-LOC-01): the user-folder project-install ledger was removed, and project skills, commands, and hooks are gated on Pi's project trust alone.

Deferred by component-features Phase 3 (D-CF3-07 residual, T-03-23). The project-command digest covers only the staged command file. A script under the plugin root that a `!` command runs is not covered, so a changed script still runs. The skills digest covers the whole staged skill directory but not the plugin root either (D-CF2-13 residual AR-02-05), and the hooks digest covers only the staged `hooks.json` (AR-05-06).

## CMDSKILLMD-01: a `SKILL.md` inside `commands/`

Deferred by component-features Phase 3 (03-CONTEXT E9). Claude Code loads a `SKILL.md` found inside `commands/` as a skill named after its folder. The commands walk has no `SKILL.md` rule, so `commands/x/SKILL.md` stages as the command `<plugin>:x:SKILL`.

## ~~LEDGERNAME-01: neutral names for the shared project-install ledger~~ -- CLOSED

**CLOSED 2026-11-02 as moot** by the user's decision DC-41 (D-LOC-01): the user-folder project-install ledger was removed, and project skills, commands, and hooks are gated on Pi's project trust alone.

Noted by component-features Phase 3 (Phase 2 follow-up) and the project-hook provenance check (DUBIOUS-CHOICES DC-36 item 1). Skills, commands, and hooks now share one ledger, but its names still say "skill": the file `skills.json` under `<agentDir>/pi-claude-marketplace/project-installs/<sha256>/`, `ProjectSkillLedgerError` and its text "The project skill ledger ...", `NODE_PROJECT_SKILL_LEDGER`, `provenProjectSkills`, the WR-04 outcome member `skillWarnings` in `orchestrators/marketplace/shared.ts`, the commands warning `could not remove the commands from the project skill ledger: ...`, and the step texts "the user's record of project skill installs ...". A neutral form: `project-installs.json`, `ProjectInstallLedgerError`, `NODE_PROJECT_INSTALL_LEDGER`, `provenProjectInstalls`, `ledgerWarnings`, "the user's record of project installs". A file rename needs a reader for both names. The warning texts are user-visible, so the change needs a cucumber scenario.

## SKILLCLASH-01: the skill-command clash check misses declared command files and map entries

**Reviewed 2026-12-13** (backlog review). Partly covered. `commandUpstreamNames` (`bridges/skills/skill-names.ts`) reads declared command files and map keys (D-CF3-03, D-CF3-05). Open: a cucumber scenario for that clash.

Noted by component-features Phase 3 (Phase 2 follow-up, D-CF3-03, D-CF3-05). `bridges/skills/skill-names.ts::commandUpstreamNames` reads each `componentPaths.commands` entry as a directory and does not read `componentPaths.commandMap`. So neither a declared command file nor an object-map key adds a name to the D-CF2-03 clash set. A skill with the same name as such a command is staged, and both names reach Pi, where Claude Code keeps the command and skips the skill. The fix changes what install stages, so it needs a cucumber scenario.

## ~~SKILLSTATE-01: the skill invocation saves a state migration~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. The state migration is gone (RMV-01), and `persistMigration` exists nowhere in the extension. Original report follows.

Noted by component-features Phase 3 (Phase 2 follow-up). `orchestrators/skill-invocation.ts` loads the state with a persisted migration to word its reinstall line, while `orchestrators/command-invocation.ts` reads a snapshot (`persistMigration: false`). Make the skills side read-only too, or record why it saves.

## ENTRYDECL-01: re-probe marketplace-entry `agents` and `workflows` declarations

Noted by component-features Phase 3 (D-CF3-04). The Claude Code 2.1.316 binary reads `commands/` unless `plugin.json` declares `commands`, and a marketplace entry's declaration adds to the folder. That corrected the entry half of D-CF1-06 for commands only. Probe `agents` and `workflows` the same way. If they behave alike, D-CF1-06's entry half is wrong for them too, and so is the CHANGELOG line "A declared `commands`, `agents`, or `workflows` path now replaces the conventional folder".

## REDACTCUT-01: path redaction cuts a warning short

Noted by component-features Phase 3 (03-08). When quoted text follows a quoted absolute path on one line, `shared/redact-absolute-paths.ts` replaces the rest of the line with `[redacted path]`. That cuts the commands walk's duplicate and subdirectory warnings short. The command map warnings avoid it by leaving out the plugin root.

## ~~HOOKDATA-01: the hook `CLAUDE_PLUGIN_DATA` differs from the skills and commands one~~ -- CLOSED

Closed 2026-11-03 (user decision): hooks now get the plugin's one data folder, `data/<marketplace>/<plugin>`, the folder the other components get and uninstall removes. Pinned by the hook features and `features/skill/model-reads.feature`, where a hook and a skill of the same plugin see the same path.


Noted by component-features Phase 3 (03-03). Hooks set `CLAUDE_PLUGIN_DATA` to `<dataRoot>/<pluginId>` (`bridges/hooks/hook-env.ts`; `features/hook/tool-use.feature` expects `{project dir}/.pi/pi-claude-marketplace/data/demo`). Skills and commands record `pluginDataDir(marketplace, plugin)`, which is `data/<marketplace>/<plugin>`. Claude Code gives a plugin one data folder. Decide which root is right and align the other.

## ~~PIAPITYPES-01: the unused `ThinkingLevel` and `InputSource` boundary types~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: `platform/pi-api.ts` no longer exports `ThinkingLevel` or `InputSource`. Original report follows.

Noted by component-features Phase 3. `platform/pi-api.ts` exports `ThinkingLevel` and `InputSource` under `fallow-ignore-next-line unused-type` markers that name the invocation handlers as their consumers, but neither handler imports them: `edge/command-invocation.ts` and `edge/skill-aliases.ts` call `pi.getThinkingLevel()` and compare `event.source` with literals. Either import the types there (and where the effort is mapped) and delete both markers, which keeps NFR-11's rule that Pi types come through the boundary, or delete the two exports, their markers, and their checks in `test/platform/pi-api.test.ts`.

## PIAPITURN-01: re-export `TurnEndEvent` from the Pi boundary

Noted by component-features Phase 5 (DUBIOUS-CHOICES P5-DC-23 item 5). `test/index.test.ts` imports `TurnEndEvent` straight from the Pi peer, because `platform/pi-api.ts` does not re-export it. A re-export alone fails `fallow dead-code` as an unused type, because the `turn_end` handler in `bridges/hooks/event-router.ts` types its event with the structural `FollowUpTurnEnd`. Re-export it when a production module names the type, for example that handler.

## ~~HOOKLAUNCH-01: SessionStart `resume` and `fork` for resumed and forked launches~~ -- CLOSED

**CLOSED 2026-11-15** by parity-gaps Phase 6 (D-PG6-14, D-PG6-15, D-PG6-17). A launch that continues a saved session sends `resume`, and a `--fork` launch sends `fork`.

Deferred by component-features Phase 5 (D-CF5-06). A Pi launch with `--continue`, `--resume`, `--session`, or `--fork` sends SessionStart `startup`, where Claude Code sends `resume` or `fork`. Detect them through the session header: `parentSession` means fork, existing entries mean resume. Its scenario needs a launcher change in the cucumber harness.

## HOOKHEAL-01: let reconcile restore dropped `clear`, `compact`, and `fork` hook groups

**Reviewed 2026-12-13** (backlog review). Likely moot, by inference only. A scope from before 0.24.0 is rebuilt by `reset`, which installs each plugin again (D-NBC-01, D-NBC-04), so an install that predates the session matcher change no longer exists. No test shows it.

Update 2026-11-15 (parity-gaps, Phase 6, D-PG6-21): an installed plugin whose `UserPromptExpansion` group was dropped at install gets it at its next `update` or `reinstall`; a load does not restore it.

Deferred by component-features Phase 5 (D-CF5-08). An install made before the session matcher change dropped these groups, and only `/claude:plugin reinstall` restores them. Add a growth move to `pending` and `apply` (the BFILL-01 planner) so reconcile heals such a plugin.

**Note 2026-12-23** (runtime-gaps, D-RG17-01). One command now repairs an earlier installation: `/claude:plugin reinstall` with no name, then `/reload`. It stages the hooks of every enabled plugin again, in both scopes, so it restores such groups too. It also deletes each plugin's data folder, and `disable`, then `enable`, repairs one plugin and keeps the folder. The scenario in `features/plugin/reinstall-earlier-installation.feature` shows it for two plugins that lack hooks, one in each scope, and a second scenario shows the way that keeps the data. The idea of this entry, a repair through `pending` and `apply`, stays open.

## HOOKENV-01: the remaining Claude Code hook variables

**Note 2026-12-26** (parity-ledger). Bash tool commands can get the three variables. An extension can change `event.input.command` at `tool_call`, and Pi's exported bash tool takes a `spawnHook` that sets them. The row is `hook.behavior.bash-tool-gets-the-session-variables`, and its requirement is PENF-02.

**Final note 2026-12-23** (runtime-gaps, D-RG1-03). Hook commands get `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID` and `CLAUDE_EFFORT`. What is missing is the same three variables for a Bash tool command. No Pi release is needed for them.

Update 2026-11-15 (parity-gaps, Phase 6, D-PG6-10): the stdin field `effort` is sent; the `CLAUDE_EFFORT` variable stays deferred.

Update 2026-12-14 (runtime-gaps, Phase 1, D-RG1-01, D-RG1-03): hook commands now get `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` on both lanes. `CLAUDE_CODE_SESSION_ATTENDED` stays unset by D-RG1-01, and an inherited value passes through. Still open: Bash tool commands get none of the three variables.

Deferred by component-features Phase 5 (D-CF5-16). Set `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_SESSION_ATTENDED`, `CLAUDE_PID`, and `CLAUDE_EFFORT` in the hook env as Claude Code does. `docs/env-vars.md` "Not delivered" lists two of them today.

## ~~HOOKMERGE-01: merge declared `hooks` fields as Claude Code does~~ -- CLOSED

**CLOSED 2026-12-14** by runtime-gaps Phase 2 (D-RG2-01 to D-RG2-03). A plugin's hooks are now one composed value: the groups of `hooks/hooks.json`, then each element of the `plugin.json` `hooks` field in manifest order (a path loads its file, an inline object adds its groups), and then the marketplace entry's inline object, which replaces each event it names. With no `plugin.json`, an entry that names an event gives the hooks alone. Install, update, reinstall, enable, and `info` read the same value, and `plugin info` names no source, as `claude plugin details` names none. A `strict: false` entry that declares components beside a `plugin.json` makes the plugin unavailable (D-RG2-03). Still open: the entry's path and array forms are not read and keep `{unsupported hooks}` (D-CF5-20, as D-RG2-01 narrows it), and the divergences that HOOKSRCLENIENT-01, HOOKBAREFILE-01, HOOKSRCSYMLINK-01, and ENTRYSTRICTTYPE-01 record. Original report follows.

Deferred by component-features Phase 5 (D-CF5-20). Merge a `plugin.json` `hooks` field (path, array, or inline object) with `hooks/hooks.json` per event, and apply a marketplace entry's inline `hooks` as upstream: an entry event replaces that event, and without `plugin.json` the entry replaces the whole config. Then drop the `{unsupported hooks}` report for these fields. Also decide whether `plugin info` names the declared field.

## ~~HOOKPAYLOAD-01: missing fields in the tool hook payloads~~ -- CLOSED

**CLOSED 2026-11-15** by parity-gaps Phase 6 (D-PG6-04 to D-PG6-07). The tool hooks receive `tool_use_id` on the three tool events, `duration_ms` on the result hooks, and `mcp_server` for a plugin MCP tool; `is_interrupt` shipped earlier (D-BG-401). Residual: HOOKMCPSERVERSCOPE-01.

Deferred by component-features Phase 5 (D-CF5-28, 05-09 addendum). Add `tool_use_id` and `mcp_server` to the tool stdin payloads, and `tool_use_id`, `is_interrupt`, and `duration_ms` to the PostToolUseFailure payload, as Claude Code sends them.

Update 2026-11-08 (behavioral-gaps Phase 4): `is_interrupt` shipped in the PostToolUseFailure payload, always `false` (D-BG-401); `tool_use_id`, `duration_ms`, and `mcp_server` stay deferred (D-BG-403).

## ~~HOOKOUTPUT-01: other `updatedToolOutput` shapes~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: done by D-PG2-05 and D-PG2-06. A valid PostToolUse `updatedToolOutput` is rendered back to Pi, and `updatedMCPToolOutput` is read for a recognized MCP tool when the modern field is absent (`bridges/hooks/wire-protocol.ts`, `docs/hooks-compatibility.md`). Original report follows.

Deferred by component-features Phase 5. A PostToolUse `updatedToolOutput` is read only in Pi's `content`-array form. Read it in the tool's own output shape too, and read `updatedMCPToolOutput`.

Update 2026-11-08 (behavioral-gaps Phase 4): this entry now concerns PostToolUse only; a PostToolUseFailure hook's `updatedToolOutput` is ignored, as in Claude Code (D-BG-405).

## HOOKPOSTSTOP-01: PostToolUse `continue: false`

Deferred by component-features Phase 5 (D-CF5-11). A PostToolUse or PostToolUseFailure `continue: false` only writes a debug line, because Pi's `tool_result` cannot end the turn without aborting it.

## HOOKERRNOTE-01: Claude Code's non-blocking hook error notice

Narrowed 2026-11-14 (parity-gaps, Phase 5, D-PG5-10/11) to the `SessionEnd` half below. A synchronous hook that ends as a non-blocking error now shows `<label> hook error: Failed with non-blocking status code: <line>` on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `SessionStart`, and `PreCompact`.

Noted by component-features Phase 5. Claude Code shows `<hook name> hook error` and `Failed with non-blocking status code: ...` for a hook that exits with a code other than 0 and 2. The bridge shows nothing. No decision covers it yet.

For SessionEnd, Claude Code 2.1.319 writes `SessionEnd hook [<command>] failed: <output>` to stderr for each failed hook with output after its bounded run. The bridge shows nothing for a non-blocking SessionEnd failure, and `features/hook/session-end.feature` states no notice for one (behavioral-gaps D-BG-603, P6-DC-04).

## ~~HOOKPROMPTSTOP-01: a UserPromptSubmit `continue: false` stops silently~~ -- CLOSED

**CLOSED 2026-11-14** by parity-gaps Phase 5 (D-PG5-13, fixed). A `UserPromptSubmit` `continue: false` now shows `Operation stopped by hook: <stopReason>`, or `Operation stopped by hook` with no reason, and the prompt still does not reach the model. The reason is shown to the user only (STOPREASONCONV-01).

Noted by component-features Phase 5. Claude Code shows `Operation stopped by hook: <reason>`. The bridge stops the prompt with no notice.

## ~~HOOKORIGPROMPT-01: the `Original prompt:` line of the blocked-prompt notice~~ -- CLOSED

status: resolved

**Resolved 2026-11-16** (maintainer decision). The `UserPromptSubmit` notice now ends with a blank line and `Original prompt: <prompt>` too, unless the hook's JSON sets `suppressOriginalPrompt` under its own `hookEventName` or the block comes from `onFailure: "block"`, as Claude Code 2.1.323 writes it (D-PG6-20, amending D-CF5-24). Original report follows.

Noted by component-features Phase 5 (D-CF5-24). Decide whether the blocked-prompt notice adds Claude Code's third line, `Original prompt: <prompt>`.

The `UserPromptExpansion` notice adds it since the maintainer review of 2026-11-16 (D-PG6-20), with `hookSpecificOutput.suppressOriginalPrompt`. The `UserPromptSubmit` notice still leaves it out.

## HOOKSTOPNOTE-01: a notice for a blocking Stop hook

Noted by component-features Phase 5. Decide whether a blocking Stop hook also shows Claude Code's `Stop hook blocking error from command: "<command>": <reason>` notice. Claude Code shows none for a Stop `additionalContext`.

## HOOKSEV-01: per-notice severity for `hook-notice`

Noted by component-features Phase 5 (D-CF5-24, P5-DC-22 item 4). The `hook-notice` kind has one severity, `info`. Claude Code draws the blocked prompt and the PreCompact block as warnings and the hook error in the error color. Decide whether the kind gets a severity per notice. That extends the closed notification vocabulary.

## ~~HOOKSTOPREASON-01: a Stop block with no `reason`~~ -- CLOSED

**CLOSED 2026-12-16** by commit 97824c9f. The runtime-gaps subagent-hooks probe (p11, p12 in `04-UPSTREAM-PROBE.md`) showed that Claude Code 2.1.347 sends `Stop hook feedback:\nBlocked by hook` for a `Stop` or `SubagentStop` block with no `reason`. The stop path now writes that text through `blockMessage`, and the scenario "A stop hook that blocks with no reason sends the default reason as stop hook feedback" in `features/hook/prompt-and-stop.feature` pins it. Original report follows.

Noted by component-features Phase 5 (D-CF5-25). A Stop `decision: "block"` with no `reason` re-enters with an empty `Stop hook feedback:\n` part. Claude Code calls `reason` required. Probe and align.

## HOOKJSONLINES-01: several JSON lines on hook stdout

Noted by component-features Phase 5. Stdout of several JSON lines, where the first line starts with `{` and the last ends with `}`, is a parse failure here. Claude Code reads it as plain text when no line sets a field. Probe and align.

## ~~HOOKSTOPCAP-01: the Stop re-entry cap and upstream's per-tool-call reset~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: done by D-PG2-11. `docs/hooks-compatibility.md` states the cap: eight blocks continue, the ninth is overridden once, and any native model tool call resets the count. Original report follows.

Noted by component-features Phase 5. Claude Code resets its 8-block Stop re-entry cap per tool call. Check the STOP-07 cap against it, and fix the "8-block cap ... identical" sentence in `docs/hooks-compatibility.md` if they differ.

## HOOKSCHEMAFAIL-01: `onFailure: "block"` and JSON that fails the output schema

Noted by component-features Phase 5 (D-CF5-18, low impact). JSON that parses but fails the event's output schema counts as success under `onFailure: "block"`. Claude Code counts it as a failure.

Updated 2026-11-02 (`209a4ba`): the user decided to match Claude Code 2.1.316's hook output handling fully. That change narrowed broken JSON to upstream's rule and kept a failed hook's JSON deny, but left this case open. The bridge has no output schema to check against: `bridges/hooks/wire-protocol.ts` reads the fields it knows and ignores the rest. Closing this item needs a per-event schema of upstream's hook output (top-level fields, each event's `hookSpecificOutput`, and what upstream rejects), a validator, and an `onFailure` check that runs it. That is larger than the output change, so it stays here.

Updated 2026-12-23 (runtime-gaps, Phase 14, D-RG14-03): an `mcp_tool` hook with `onFailure: "block"` checks the fields of its output (`hookOutputForm` in `domain/components/hooks/mcp-tool-answer.ts`), and this item stays open for command and HTTP hooks.

## ~~HOOKIFBLANK-01: a whitespace-only `if` on a tool-less event~~ -- CLOSED

**CLOSED 2026-12-30** Whitespace selects no call. The configuration feature covers a prompt with and without the condition.

Noted by component-features Phase 5 (D-CF5-23). A whitespace-only `if` on an event with no tool still compiles to match-all, so the hook runs. Claude Code skips only a non-empty `if`, so check what it does with whitespace before changing it.

## HOOKFOLLOWUP-01: follow-up prompt context edge cases

Deferred by component-features Phase 5 (DUBIOUS-CHOICES P5-DC-24, `05-REVIEW.md` iteration 3). A follow-up whose UserPromptSubmit hook is still running when the run ends, a follow-up queued after the last `turn_end`, a terminating tool batch, and `followUpMode: "all"` lose their hook context, with only a debug line. Suggested fix: check `ctx.isIdle()` in `queuePromptContext`, match `event.prompt` in `before_agent_start`, and send every matching queued follow-up.

## ~~HOOKBIGJSON-01: hook JSON over the stdout cap~~ -- CLOSED

Noted by component-features Phase 5 (DUBIOUS-CHOICES P5-DC-23 item 1). Hook JSON on stdout over the 1 MB EXEC-02 cap is not read, so a JSON deny that large on exit 0 fails open. Claude Code keeps all output.

Closed 2026-11-02 by `209a4ba` (user decision: match Claude Code 2.1.316). Both hook lanes now keep all of stdout and stderr with no size limit, so a JSON deny of any size decides. Security record: T-05-33, mitigated.

## HOOKREVIEW-01: the open info findings of the hooks code review

**Reviewed 2026-12-13** (backlog review). The review file moved to `.planning/milestones/component-features-phases/05-hooks/05-REVIEW.md`. IN-11 is closed (`209a4ba`). The other 11 findings were not checked again.

Deferred by component-features Phase 5 (DUBIOUS-CHOICES P5-DC-24). The 12 info findings of `.planning/phases/05-hooks/05-REVIEW.md` (iteration 3) are still open. Triage each into a fix or a recorded decision.

## PIEXPAND-01: drop the zero-width-space prefix once Pi can skip a transform's expansion

Added 2026-11-02 (component-features, user decision A.1 item 6). When the extension finishes a typed command or skill whose text starts with `/`, `edge/input-transform.ts` (`finishedTransform`) prefixes one U+200B so Pi does not expand the text a second time; the model receives that invisible character. The proper fix is in Pi: an `expandPromptTemplates: false` member on the `input` event's `transform` result. The project proposes no change to Pi (D-RG-02), so the drafted request is withdrawn. Its patch and notes stay as a record in `.planning/milestones/withdrawn-pi-requests/pi-input-transform-expand.*`. Trigger: a Pi release that ships the option by itself. Then raise the `@earendil-works/pi-coding-agent` peer floor to it, return `expandPromptTemplates: false` from `finishedTransform` instead of the prefix, drop the `{zero width space}` run token where it is no longer needed, and update the scenarios that pin the prefix (`features/slash-command/invocation.feature`, `features/skill/invocation.feature`).

## WFLOCAL-01: the workflow engine may stop reading a project's `.pi/workflows/saved/`

Recorded by the project locality decision (DC-41, D-LOC-01, which reverses WPTH-02). A project install now saves its workflow envelopes in `<cwd>/.pi/workflows/saved/`. pi-dynamic-workflows 3.15.0 reads that directory as a full source, after `~/.pi/workflows/projects/<key>/saved/` and before the user's `saved/`, with no warning. But since engine PR #19 (June 2026) the engine writes its own saves and runtime state under `~/.pi/workflows/projects/<key>/`, and its module header says so that projects do not collect `.pi/workflows` directories. A later engine release that drops the in-project source would hide every project install's workflows with no error. No engine patch was made (user's choice). Watch each engine release: `src/workflow-saved.ts::createWorkflowStorage` must keep the `legacy` source, and `features/workflow/storage.feature` runs a project workflow against the declared engine floor. If the source is dropped, decide with the user between asking upstream to keep it and an opt-in move to the engine's project directory.

## BEHAVGAP-01: behavioral test gaps after component-features

**Reviewed 2026-12-13** (backlog review). Partly covered. Item 1 is moot (D-SG-27). Item 3 is covered (`features/hook/async.feature`, `features/hook/stop-failure.feature`). Item 4 is moot (RMV-01, RMV-02; see `features/plugin/reset-upgrade.feature`). Item 5 is covered (see MCPBG-01). Item 6 is mostly covered (see LCTEST-01). Open: item 7 in part, and item 8 (AGTINFO-01).

Added 2026-11-03 (user request). Every `/claude:plugin` verb and every component kind has feature files, but these behaviors have no cucumber scenario or only a partial one. A regression in any of them passes every gate. Each item ships with a scenario that fails without the behavior.

No scenario at all:

1. GitHub sign-in (Device Flow) and credential prompts: the interactive sign-in that `install`, `apply` and `marketplace add` run for a private GitHub repo, and the rule that a load with `autoapply` on uses stored credentials only and never prompts (D-13). Unit tests only. Needs a stand-in for GitHub's device-code endpoints.
2. A plugin's `bin/` on `PATH` (PENV-01): at load each enabled plugin's `bin/` is appended to `PATH` and recorded in `PI_CLAUDE_MARKETPLACE_PATH`, and Pi's bash tool inherits it. Covered by `features/plugin/executables.feature` (parity-gaps, Phase 10): a bash call finds a plugin executable, a project plugin's executable is not found in a project the user marked "do not trust", and two plugins add one entry. Still no scenario: the entry leaving after uninstall and `/reload`.
3. Background hooks (`asyncRewake`) and the `StopFailure` event: both are supported and appear in no feature file.
4. Upgrades from old data: the first-load migration of old `state.json` and config formats is unit-tested only. Part of it needs a harness change first, because the harness cannot record an installed plugin without `install` writing the base config (LCTEST-01).
5. Background agent runs: an `async: true` agent, including one that calls a plugin MCP tool, and with it the working end-to-end proof of MCP-07. Blocked on the pi-subagents fixes on the user's fork (`acolomba/pi-subagents`, `fix/mcp-direct-tools-adapter-7`); see AGTASYNC-01 and MCPBG-01.

Partly covered:

6. The scenario items of LCTEST-01: a `, `-joined range on an `update` cause line, a post-swap update failure, `enable` of an already-enabled plugin with a missing dependency, a `partially-upgradable` row in `list`, the prune keep-dependency declaration check, an `apply` edit that mixes a failed install with an uninstall and a disable, bare `fetch` continuing after one failure, the `rm` and `ls` alias rows in `features/marketplace/usage-errors.feature`, and the url-source invalid-JSON failed add's record check and retry.
7. Hook edge cases deferred by the hooks phase: several JSON lines on stdout (HOOKJSONLINES-01), a Stop block with no reason (HOOKSTOPREASON-01), the per-tool-call reset of the Stop re-entry cap (HOOKSTOPCAP-01), prompt context on follow-up messages (HOOKFOLLOWUP-01), and Claude Code's non-blocking hook-error notice (HOOKERRNOTE-01). Most are also small behavior gaps, so each fix brings its scenario.
8. `info` of an agent read from the plugin source (AGTINFO-01): nested agents, `.MD` agents, and declared agent files are left out. The fix and its scenario go together.

Suggested order: 1-4 and 6 as one small milestone; 5 once the pi-subagents fixes merge upstream; 7 and 8 when the hooks and agents code next changes.

## CATCHNAME-01: catch clauses read `catch (error: unknown)`

Noted 2026-11-03 by the babysit-pr review of PR #295. `.agents/skills/typescript-style/rules/functions.md` says a catch reads `catch (error: unknown)`, but the extension still has about 270 `catch (err)` clauses against about 51 in the rule's form. The PR's review left them, because converting only the files one PR touches leaves the codebase half-converted. Convert every `catch (err)` under `extensions/` and `test/` in one change, keeping behavior; strict TypeScript already types the variable as `unknown`, so this is a rename plus the annotation.

## FSFAULT-01: inject the filesystem instead of faulting `fs/promises` in tests

Noted 2026-11-03 by the babysit-pr review of PR #295. Several orchestrator tests reach their filesystem-failure branches by loading `node:fs/promises` through `createRequire`, replacing methods such as `rm`, `rename`, `readFile` and `lstat` with `t.mock.method`, then calling `syncBuiltinESMExports()`. That replaces a module's exports, which `.agents/skills/typescript-unit-tests/rules/test-doubles.md` forbids ("inject the dependency instead"). Sites: `observeUninstallSchedule` in `test/orchestrators/plugin/uninstall.test.ts`, the WLIF-01 and CR-02 cases in `test/orchestrators/plugin/reinstall-flow.test.ts`, the skills-undo and workflows-cleanup cases in `test/orchestrators/plugin/install-outcome.test.ts`, and the `withFsPromiseFault` helper and WR-09 case in `test/orchestrators/plugin/info.test.ts`. Give the affected orchestrators an injected filesystem port (default to `node:fs/promises`), pass a failing double from the tests, and delete the export patching.

## TESTSHAPE-01: finish the large test files the PR #295 review did not converge

Noted 2026-11-03 by the babysit-pr review of PR #295. The review capped each file at three passes; these parts were left. `test/domain/plugin-resolver.test.ts` still checks fields inside `if (state === ...)` guards after a state assertion, uses `supported.includes(...)`, keeps overlapping "strict:" cases and decorative failure messages, and casts to `NodeJS.ErrnoException` (as does `defaultStatKind` in `domain/plugin-resolver.ts`). `test/orchestrators/plugin/list-flow.test.ts` runs several list-and-assert blocks inside about a dozen single cases (RSTA-07, LIST-01, RSTA-05); split them into sibling cases. `test/edge/register.test.ts` branches inside data-driven loops and repeats about 40 lines of cache warm-up across the rebuild-completion cases. `extensions/pi-claude-marketplace/domain/component-paths.ts` has an uncommented `as Record<string, unknown>` cast on `PluginEntry`.

## HOOKWARN-01: tell the user when an installed plugin's hooks are dropped

Noted 2026-11-03 by the babysit-pr review of PR #295. When the hooks bridge cannot hydrate a scope or a plugin (`loadState` fails, a path containment or brand check refuses, `hooks.json` cannot be read), `bridges/hooks/event-router.ts` logs it to the debug log only and the plugin's hooks, blocking guard hooks included, silently stop running. Decide with upstream evidence (`.agents/skills/claude-code-compat-research`) whether Claude Code reports a hook load failure, then send one warning per scope or plugin through `shared/notification-dispatch.ts`. The same question applies to an `if:` value that compiles to match-all because it failed to parse (D-61-02 keeps the fail-open; a typo such as `Bsh(rm *)` makes a guard fire on every call), and to hook context that `sendMessage` failed to deliver (`dispatch.ts`, `settle.ts`, `event-adapters.ts`).

## MCPPROXYDENY-01: PreToolUse deny hooks skip MCP calls the adapter keeps in its proxy

**Note 2026-12-26** (parity-ledger). `docs/hooks-compatibility.md` now says that such a call runs no hook, so a guard does not stop it. The fallback is not built. The row is `hook.event.PreToolUse`, and its limit waits under PLDG-07.

Noted 2026-11-03 by the babysit-pr review of PR #295. The hooks bridge skips the outer `mcp` proxy call and relies on the nested Pi call to fire hooks (D-CF5-12). pi-mcp-adapter keeps the call in the proxy, with no nested call, when `ctx.executeTool` is absent, the deferred registry is not live, the tool surface is frozen and the tool unregistered, the host deactivated the tool, or the tool's input schema is one the adapter cannot evaluate. A `PreToolUse` deny hook for that tool then never runs. D-CF5-12 records this limit. Add a fallback that fires the hooks on the outer call when no nested call was seen.

## PROMPTSHELL-01: bound and cancel the `!` commands of skills and commands

Noted 2026-11-03 by the babysit-pr review of PR #295. `platform/prompt-shell.ts` buffers each command's whole output, and `domain/context-injection.ts` splices it into the model text without checking the total against the `MAX_CHARACTERS` limit `substituteArguments` enforces (the "nothing is truncated" residual of D-CF1-02). `expandContextInjections` starts every command with `Promise.all` and leaves the others running when one fails; a shared `AbortController` would stop them. Neither caller passes an `AbortSignal`, so the user cannot cancel a slow command before the 120-second timeout. When the shell exits at once on SIGTERM, the `close` handler ignores it while stopping, so cancellation always takes the full kill grace and a late SIGKILL can reach a recycled process group. `expandContextInjections` also replaces patterns in text that already holds earlier outputs, so one command's output can absorb a later command's pattern (parity-compatible with Claude Code's first-occurrence rule; splice by offsets to make it robust). Check Claude Code's output cap before choosing one.

## TYPETIGHT-01: tighten the types the PR #295 review flagged

Noted 2026-11-03 by the babysit-pr review of PR #295. `CommandMapEntrySchema` (`domain/resolver-types.ts`) does not encode "exactly one of `source` or `content`" (add `Type.Never()` to the other arm). `thinkingLevel` is `string` in the invocation requests (`orchestrators/command-invocation.ts`, `skill-invocation.ts`), so an unknown Pi level maps to `"high"` without a compile error; key the effort mapping by Pi's thinking-level type in the orchestrator. `CommandInvocationRequest` and `SkillInvocationRequest` repeat seven fields and their invariants; extract a shared base. `ScopedLocations.formerWorkflowsSavedDir` is not tied to `scope` in the type. `DiscoveredAgent.namespace` has two spellings of "no namespace" (`undefined` and `[]`).

## AGENTNAME-01: a nested and a flat agent can map to the same file name

Noted 2026-11-03 by the babysit-pr review of PR #295. D-CF4-01 keeps `agents/review/security.md` (`demo:review:security`) and `agents/review-security.md` (`demo:review-security`) distinct, but `generatedAgentName` (`domain/name.ts`) joins namespace and name with `-`, so both become `pi-claude-marketplace-demo-review-security` and AG-12 keeps the first in `localeCompare` order with a warning. Claude Code loads both. Record the divergence as a decision next to D-CF4-01, or make the file name injective with a migration for existing marker and index names.

## MCPV2-01: register and unregister built-in MCP servers at once

Noted 2026-11-05 (mcp-builtin, MCPV2-01, D-MB-10). Under Pi's built-in MCP, the extension registers plugin MCP servers only at `session_start` and after the load reconcile. So a server that `install` or `enable` adds starts at the next start or `/reload`, and a server that `uninstall` or `disable` removes keeps running until then. The milestone deferred this because D-MB-10 settles on registration at session start. Candidate direction: call Pi's registration API from the install, uninstall, enable, and disable ledgers after the state commit, and keep the session-start pass as the reconciliation.

## MCPV2-02: map Claude deny rules to hidden built-in MCP tools

Noted 2026-11-05 (mcp-builtin, MCPV2-02). The extension does not map Claude deny rules for plugin MCP tools onto Pi's built-in MCP, so Pi exposes a denied tool like any other. The milestone kept deny rules out of its scope and named this a version 2 requirement. Candidate direction: at registration, map a Claude deny rule that names a plugin MCP tool or server to Pi's `toolExposure: "hidden"` for that tool or server.

## ~~MCPV2-03: let background pi-subagents children call plugin MCP tools under built-in MCP~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: a real pi-subagents background child now calls a plugin MCP tool in a scenario, under both the `adapter` and the `builtin` profile: "A real background child runs its plugin tool hooks and completes" (`features/plugin/subagent-child.feature`, `@mcp`) and "Explicit background and MCP grants keep a child in the background" (`features/agent/frontmatter.feature`). Original report follows.

Noted 2026-11-05 (mcp-builtin, MCPV2-03, MCPBG-01). At the time, no real background-child run showed a plugin MCP tool call under Pi's built-in MCP. The milestone deferred this because D-MB-12 forbids installation-state changes in a background child, while the registration path had not been checked for one. The proposed paths were child registration without a state write or passing the parent's registrations to the child. Updated 2026-11-12: the parent-only premise is out of date by `builtin-registration-step.ts`: a background child runs the same registration steps for its own session (D-MB-12), and the file has no `isSubagentChild` check. AGTASYNC-01 still needs a real background-child run to show the call.

## DENYPIN-01: re-pin the MCP variable deny-lists to Claude Code 2.1.318

Noted 2026-11-05 (mcp-builtin, P2-DC-22, D-MB-27, AVAR-05). The variable deny-lists of the MCP value substitution stay pinned to Claude Code 2.1.291. The milestone compared behavior with Claude Code 2.1.318 elsewhere, and kept the lists so that this milestone changes no released substitution. Candidate direction: read the 2.1.318 deny-lists with `.agents/skills/claude-code-compat-research`, update both lists and their tests, and record the change in the CHANGELOG.

## BLTNOTICE-01: a load notice for an overridden or refused built-in MCP registration

Noted 2026-11-05 (mcp-builtin, P2-DC-08, D-MB-19, BLT-04). When an `mcp.json` entry overrides a plugin server, or the extension refuses a built-in registration, only `info` reports it. The load prints nothing. The milestone deferred a notice because it needs a closed-set reason and catalog states. Candidate direction: if Claude Code reports the same case, add one warning row per overridden or refused server to the load report, with its catalog states.

## TOOLSEARCHOFF-01: a fallback when Pi's `tool_search` is turned off

Noted 2026-11-05 (mcp-builtin, 02-08 item 4 (d)). Plugin MCP tools under Pi's built-in MCP reach the model through Pi's `tool_search`. When a user turns `tool_search` off, the model cannot find those tools. The milestone deferred this because no requirement covers it. Candidate direction: detect at registration that `tool_search` is off and register the plugin tools with direct exposure, or document the requirement.

**Out of date 2026-11-15** (parity-gaps Phase 11, 11-06). With `tool_search` off, a `codemode` script can still call the plugin tools once the user turns `codemode` on. Pi reaches a tool with `deferred` exposure through `tool_search` or through `codemode`, and it turns `codemode` on by itself only for a server with `codemode` exposure. This extension registers plugin servers as deferred, so the user must turn `codemode` on, for example with `"defaultTools": ["+codemode"]`. Source: `docs/mcp.md` of the installed Pi 1.5.0. This is unmeasured: it was read in the docs, and no scenario calls a plugin tool from a `codemode` script. The candidate direction changes: the fallback question is now whether to register the plugin tools with direct exposure or to document that the user turns `codemode` on.

**Updated 2026-12-12** (upstream release review). Pi 1.9.0 (earendil-works/pi commit 41579bb07) lists the deferred plugin namespaces in the `codemode` section of the system prompt, so a model with `codemode` on can find the plugin tools without `tool_search`. `codemode` still has `defaultActive: false`, so the user must still turn it on, and the fallback question above is unchanged. Read in the commit, not run.

## BLTOWNER-01: tell another extension's same-name built-in registration apart in `info`

Noted 2026-11-05 (mcp-builtin, P2-DC-46, D-MB-29). When another extension registers a built-in MCP server under the name of a plugin server first, `info` cannot tell that registration from this extension's own. D-MB-29 records it as a gap. The fix needs this extension's own `extensionPath`, so it changes the parameter of the built-in status reader (`createBuiltinMcpStatusReader`), which this milestone froze. Candidate direction: pass the extension's path to the reader and compare it with the source of the registration.

Narrowed 2026-11-06 (quick 261106-m02): a registration Pi refuses now reads `not loaded` in `info`. Two cases stay open. A foreign registration whose config equals the plugin server's makes the sync attempt nothing, so no refusal is noted and `info` reads that server's state. And a changed config that Pi rejects while an older registration of this extension stays listed reads `not loaded` although the older server still runs (T-m02-05). The PR #303 review closed the second case: a refused re-registration now removes the older registration, so `not loaded` matches what runs. The first case stays open.

## ~~HOOKTOOLSEARCH-01: name Pi's `tool_search` as Claude Code's `ToolSearch` in hooks~~ -- CLOSED

**CLOSED 2026-12-30** ToolSearch now selects Pi’s built-in tool_search. The built-in MCP resource scenario covers it.

Noted 2026-11-05 (mcp-builtin, P5-DC-09, P5-DC-35, 05-CONTEXT deferred ideas). Hooks see Pi's `tool_search` tool under Pi's name, so a matcher written for Claude Code's `ToolSearch` does not fire. The milestone deferred this because Phase 5 covered MCP tool names only. Candidate direction: map the name in hook stdin and matchers, and change the `*` rows on `tool_search` in `features/hook/tool-use.feature`.

## HOOKDETAILS-01: recover the original MCP tool segment from `details.tool`

Noted 2026-11-05 (mcp-builtin, 05-CONTEXT deferred ideas). Under Pi's built-in MCP, the tool segment of a hook-facing name keeps Pi's change of `-` to `_`, because Pi does not report the original tool name. A tool result's `details.tool` holds it, but a PreToolUse event has no details, so the two events would disagree on the name. The milestone did not take this for that reason. Candidate direction: ask Pi to report the original tool name on the tool, then use it in both events.

## HOOKPROXYBOTH-01: skip only adapter-registered tools as proxy calls when both MCP implementations are loaded

Noted 2026-11-05 (mcp-builtin, T-05-07, P5-DC-15). When pi-mcp-adapter and Pi's built-in MCP are both loaded, a built-in tool whose name Pi cut inside the namespace, called with a string `tool` and no `action`, is still skipped as a proxy call, so its hooks do not run. The milestone deferred the hardening because the case needs both implementations loaded and a cut name. Candidate direction: skip only a tool that pi-mcp-adapter registered, never a tool whose `sourceInfo.path` is `builtin:mcp`.

## ~~HOOKMATCH-01: close the hook matcher parity gaps with Claude Code 2.1.318~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: done by D-PG2-10. A matcher of exact names splits on a comma or a pipe, and any other matcher compiles as an unanchored regex (`features/hook/matchers.feature`). Original report follows.

Noted 2026-11-05 (mcp-builtin, P5-DC-16). Claude Code 2.1.318 reads a matcher made only of `[a-zA-Z0-9_|, -]` as a list of exact names, with spaces and commas allowed, and any other matcher as an unanchored regex. This project accepts only `[A-Za-z0-9_|-]` and matches server prefixes with `startsWith`. The milestone deferred this because Phase 5 changed only the names that hooks see. Candidate direction: port the matcher rule of Claude Code, with scenarios for the list form and the regex form.

## HOOKNOIMPL-01: a scenario for the proxy hook rule with no MCP implementation

Noted 2026-11-05 (mcp-builtin, P5-DC-24, MHK-02). MHK-02's case with no MCP implementation loaded has unit tests only. A scenario needs a harness extension that registers a proxy-shaped tool while no MCP implementation is loaded, and that is a new stand-in. The milestone deferred it for that reason. Candidate direction: add the stand-in under `features/lib/` and an `@mcp` scenario in `features/hook/tool-use.feature`.

## PENDAPPLY-01: `apply` refuses a declared install that `pending` previews as a partial install

Noted 2026-11-05 (mcp-builtin, P3-DC-122). `pending` previews a declared install of a partially available plugin as `(will partially install)`, but `apply` refuses that install. The mismatch predates the milestone for every partially available kind. Phase 3 makes it reachable for an `sse` plugin under Pi's built-in MCP. Candidate direction: choose one behavior for both commands, from what Claude Code does with a declared plugin that installs only in part. The user's review on 2026-11-06 left it in BACKLOG.

## ~~GRANTLEGACY-01: exact translation of legacy agent grants under built-in MCP~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. A row that stores no grant forms is never translated (RMV-05, `bridges/agents/grant-rewrite.ts`). An agent of an earlier release is rebuilt by `/claude:plugin reset`. Original report follows.

Noted 2026-11-05 (mcp-builtin, P4-DC-06, P4-DC-30). An agent that an earlier release installed gets a textual translation of its MCP grants at the first built-in session. Two gaps remain. A per-tool `excludeTools` name longer than 64 characters stays in the pi-mcp-adapter form. A grant of a server that built-in MCP cannot run (`sse`) is translated instead of dropped with the staging warning. Candidate direction: compute Pi's hashed name for long names, and drop unsupported grants with the warning.

## GRANTWARN-01: a load warning when the grants step cannot rewrite an agent

Noted 2026-11-05 (mcp-builtin, P4-DC-09, P4-DC-32). When the session-start grants step cannot rewrite a generated agent (a user-edited file, a held lock, or a corrupt index row), it skips the agent and reports nothing. The milestone deferred a warning because it needs a closed-set reason and catalog states. Candidate direction: add one warning row per skipped agent to the load report.

## SWITCHNOTICE-01: a load notice for a plugin whose state changed because of an MCP switch

Noted 2026-11-05 (mcp-builtin, Phase 1 conditional (b), D-P3-14). When the user switches between pi-mcp-adapter and Pi's built-in MCP, a plugin can become partially available, or available again, and the load prints no notice. `list`, `info`, and `fetch` show the new state. D-P3-14 deferred the notice. Candidate direction: at load, compare the state of each plugin under the implementation of the previous session with its state under the current one, and print one row per change.

## STRICTINSTALL-01: make the built-in twin installs strict

Noted 2026-11-05 (mcp-builtin, 02-08 item 9, P2-DC-78). The built-in twin scenarios of `configuration.feature`, `invocation.feature`, `sources.feature`, `builtin-values.feature`, `builtin-direct.feature`, `builtin-trust.feature`, `project-scope.feature`, and the enable and update twins of `lifecycle.feature` install and enable with `which did not fail`. Phase 2 used that form because the MCP markers did not exist yet. Phase 3's markers have landed, so those installs can no longer warn and the strict form fits. Phase 6 did not change the scenarios because its plans own no such edit. Candidate direction: change each twin to the strict install step and run both profiles.

## COMPLIMPL-01: a completion scenario that reads the MCP implementation from Pi

Noted 2026-11-06 (mcp-builtin, `06-REVIEW.md` IN-01, D-P6-22). The step `the user requests plugin completions for {string}` calls the completion provider in the test process with the implementation of the scenario's profile (`features/lib/plugin-completions.ts`). So no scenario covers how the registered command reads the implementation from Pi at each lookup (`edge/register.ts`). Only `test/edge/register.test.ts` covers it. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: drive one built-in completion scenario through the completion provider that the profile Pi registers, or record the gap as a known limit.

## ~~STAMPTYPE-01: derive the completion cache stamp values from the MCP implementation type~~ -- CLOSED

**CLOSED 2026-12-15** (plugin-search, D-PS-14). The cache file no longer lists the implementation names. Its `stamp` is one text, and the implementation is a value inside it.

Noted 2026-11-06 (mcp-builtin, `06-REVIEW.md` IN-05, D-P6-22). The schema of the completion cache in `shared/completion-cache.ts` lists the stamp values `adapter`, `builtin`, and `none` itself. It does not derive them from `ActiveMcpImplementation`. If a fourth implementation is added, the schema rejects its stamp, and the compiler does not report it. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: add a compile-time check that the static type of the stamp schema equals `ActiveMcpImplementation`, or build both from one exported tuple.

## GRANTRUNARG-01: make the direct-swap grant test tell the run from the argument

Noted 2026-11-06 (mcp-builtin, `06-REVIEW.md` IN-06, MGRT-01, D-MB-03). In `test/orchestrators/plugin/update-swap.test.ts`, the direct-swap case for Pi's built-in MCP passes a built-in run and `mcpImplementation: "builtin"`. The two values agree, so the test cannot tell which one the swap reads. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: give the case a run that names another implementation, and keep `mcpImplementation: "builtin"`.

## ~~STAMPREQ-01: make the completion cache stamp option required~~ -- CLOSED

**CLOSED 2026-12-15** (plugin-search, D-PS-14). `GetPluginIndexOptions` is gone, and `PluginFactsRequest.mcpImplementation` is required.

Noted 2026-11-06 (mcp-builtin, `06-REVIEW.md` IN-07, P6-PLN-04). `GetPluginIndexOptions.mcpImplementation` in `shared/completion-cache.ts` is optional only so that test fixtures can read a file without a stamp. Every production caller passes it. A later caller that leaves it out still compiles, and its reads rebuild the file each time, because they never match the stamp that production writes. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: make the option required, and stamp the test seeds with `"none"`.

## EDGEDEPSCASES-01: restructure the `pluginRows` test cases

**Reviewed 2026-12-15** (plugin-search). Partly covered. `pluginRows` replaced `loadManifestForMarketplace`, and its cases are in one `describe("pluginRows")` in `test/orchestrators/edge-deps.test.ts`. Open: two labels chosen with a conditional in a loop body, and the title "with N verdict read(s)".

Noted 2026-11-06 (mcp-builtin, `06-REVIEW.md` IN-09). `test/orchestrators/edge-deps.test.ts` has four top-level `describe` blocks for `loadManifestForMarketplace`, and two of their loops choose a label with a conditional in the loop body. Both break `.agents/skills/typescript-unit-tests/rules/cases.md`. The title "with N verdict read(s)" counts debug lines, which equal the reads only for its legacy-record fixture. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: put the label in each data row, title each row by the lines it logs, and merge the four blocks into one.

## CONTAINCATCH-01: `isPluginRootContained` reads every error as an uncontained plugin root

Noted 2026-11-06 (mcp-builtin, UF-1, NFR-10, D-P6-23). `isPluginRootContained` in `orchestrators/mcp/recorded-servers.ts` catches every error and answers false. The legacy reader, the stored-servers path of `recordedMcpServers`, and the built-in registration step ask it before they read the servers of a record. So an error that is not a containment refusal, such as an unexpected file-system error, reads as a plugin root outside its clone root, and the debug line names that cause instead of the real one. The answer stays safe, because the caller then reads no file of the plugin. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: answer false only for a refusal of the containment check, and report any other error with its own message, while each caller still skips only that record.

## BLTREPEAT-01: a test that a second built-in registration pass changes nothing

Noted 2026-11-06 (mcp-builtin, D-MB-10, MSEL-02, BLT-06). The extension registers built-in MCP servers at `session_start` (`builtinRegistrationStep`) and again after the load reconcile (`resyncBuiltinRegistrations`), both in `orchestrators/mcp/builtin-registration-step.ts`. The sync skips a server whose listed config has the same JSON text, so the second pass is meant to change nothing. A config that Pi lists with its keys in another order registers again (MSEL-02). No test runs both passes against one registry and checks that the second pass registers and unregisters nothing. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: a unit test of the step that runs both passes over one recording registry with the same records, and asserts that the second pass makes no registry call.

## SUBCHILDVAR-01: the background-child check depends on the name `PI_SUBAGENT_CHILD`

**Reviewed 2026-12-13** (backlog review). The AMIG-01 move that this entry names is gone (RMV-03). The substance stands: no test reads the variable name from the installed pi-subagents.

Noted 2026-11-06 (mcp-builtin, MGRT-02, D-MB-12). `platform/subagent-child.ts` tells a pi-subagents background child by the variable `PI_SUBAGENT_CHILD=1`, which pi-subagents 0.84.0 sets. pi-subagents is a soft dependency that the extension never imports. If pi-subagents renames the variable, the check fails silently. A child then runs autoapply when it is on, the AMIG-01 MCP move, and the agent grants step, so it can change installation state. The user's review on 2026-11-06 left it in BACKLOG. Candidate direction: a test that reads the name from the pi-subagents floor that `scripts/install-test-peers.mjs` installs, or a request that pi-subagents export the name.

## ~~AGENTIDXFORM-01: let the agents-index row's type carry its grant-form invariant~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u95 (fixed). `loadAgentsIndex` now reads each row as `AgentsIndexRow`, whose type requires the stored form of the recorded implementation. A row whose pair does not match loads without both fields, adds no corruption, and writes one `mcp` debug line. `storedGrantForms` is the one constructor, and `saveAgentsIndex` takes only `AgentsIndexRow` rows. The schema file and `schemaVersion` 1 do not change. The rewrite lost its optional chaining, its absent-recorded-form check, and its stored-forms check in `isLegacyCandidate`. It keeps the guards for a row with no implementation, an implementation equal to the active one, an absent active form (AG-11), the AG-4 generated-block checks, containment (NFR-10), and the file read. The row-level `warnings` and `droppedTools` stay, because they are required on-disk fields of every row.

Noted 2026-11-06 (mcp-builtin, PR #303 type review). `persistence/agents-index-schema.ts` stores `mcpImplementation` and `mcpForms` as two independent optional fields, and the row-level `warnings` and `droppedTools` repeat the active form's. The type allows a row with an implementation but no forms, forms without an implementation, or forms without the active key; `bridges/agents/grant-rewrite.ts` guards each at run time. Deferred because reshaping it changes the saved index file. Candidate direction: one optional sub-object whose shape requires the active form.

## ~~LEGACYSRC-01: build a `LegacyServersSource` from one scoped record~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u96 (fixed). One constructor builds the source. The scope locations now agree with the marketplace record. The error is now `RecordedServersUnreadableError`, its message says `cannot read`, and callers narrow it with `instanceof`.

Noted 2026-11-06 (mcp-builtin, PR #303 type review). `LegacyServersSource` in `orchestrators/mcp/recorded-servers.ts` carries `marketplaceName` beside the marketplace record that already holds the name, a plugin name not tied to the record passed beside it, and scope locations with no scope. The containment check (UF-1, NFR-10) trusts that callers pair them correctly. `LegacyServersUnreadableError` is also used for stored servers, which are not legacy. Candidate direction: one constructor that takes the scope, the marketplace record and the plugin name, and a neutral error name.

## ~~STATUSLOOKUP-01: make `McpStatusLookup` a discriminated union~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u97 (fixed). `McpStatusLookup` is a union with one arm per implementation (`adapter`, `none`, `builtin`). `mcpStatusLookup` is its one production builder, and `info.ts` and `info-mcp-status.ts` use it.

Noted 2026-11-06 (mcp-builtin, PR #303 type review). `McpStatusLookup` in `platform/mcp-status.ts` lets `reader` and `implementation` disagree, and its `projectTrusted` and `cwd` mean something only for the built-in arm. Candidate direction: one arm per implementation, built by a single function that picks the reader from `McpStatusReaders`.

## ~~HOOKTOOLREAD-01: report a failed tool-list read in the hooks bridge~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u98 (fixed). A probe with a failed read of Pi's tools or commands keeps no answer, and the next proxy-shaped event probes again. The first failed read of a generation writes one `mcp` debug line. Nothing reaches the user.

Noted 2026-11-06 (mcp-builtin, PR #303 error-handling review). `bridges/hooks/mcp-tool-view.ts` falls back to Pi's tool name when `pi.getAllTools()` throws, so a matcher written with Claude Code's name for a built-in MCP tool does not fire, and the proxy rule caches the answer of a failed probe for the bridge generation. Pi 1.5.0 has no path that throws there, so the review left it. Candidate direction: do not cache a probe that failed, and report the failure once per generation.

## ~~GRANTFORMGAP-01: an agent whose other grant form maps to nothing keeps stale grants after a switch~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u95, as decided: keep the current behavior. pi-subagents 0.84.0 refuses to launch an agent whose `mcp:` selectors do not resolve, under both implementations, and it names them. AG-11 forbids an empty form. The two GRANTFORMGAP-01 cases in `test/bridges/agents/grant-rewrite.test.ts` pin this, and `bridges/agents/grant-forms.ts` (header point 3) gives the reason.

Noted 2026-11-06 (mcp-builtin, PR #303 error-handling review; waits for the user). When an agent's explicit `tools:` list maps to no tool under the inactive MCP implementation, `bridges/agents/grant-forms.ts` leaves that form out (the AG-11 rule), so the agent is never a rewrite candidate. After the user switches implementations, the agent file keeps the previous implementation's `mcp:` selectors and `excludeTools` names with no notice. Decide whether the empty form should be stored (so the switch removes the grants) or warned about.

## ~~IMPORTCAUSE-01: the import warning's cause repeats itself with an empty reason~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u99 (fixed). The import builds each warning cause once from the typed error, through one `narrowResolverReasons` call, on both the install and the enable path. A change to install's formatting cannot reach the warning now. No cucumber scenario ships, because the cause reaches no user surface. Two related defects went to NOTINSTALLMSG-01 and OUTCOMECAUSE-01.

Noted 2026-11-06 (PR #303 test review). An import whose plugin is not installable reports a warning `cause` of `Plugin "<name>" is not installable: \n\ncause: Plugin "<name>" is not installable: `, the not-installable message repeated with an empty reason list. The text predates mcp-builtin; `test/orchestrators/import/execute.test.ts` pins it. Candidate direction: build the cause from the narrowed reasons once.

## ~~REVIEWSUGG-01: PR #303 review suggestions left open~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261106-u94 (items 261106-u95 to 261106-u9c). Every part is settled.

- Types, `RecordedMcpServers` unreadable reason: fixed (u96). The arm carries `reason`.
- Types, `recorded` and `re-resolved`: left as one arm each. Both carry the same servers and bundle, no consumer branches on them, and the kind tells a test which read answered.
- Types, `McpDependency.runEvery`: fixed (u9b), a closed union `RunEvery`.
- Types, `toolNamePrefix`: fixed (u9b), `profileFor("adapter")` returns `AdapterMcpProfile`.
- Types, a `Record` reorders integer-like server names: left. Server order matches Claude Code 2.1.319, which merges by object spread.
- Types, `mcpServerNames` and `mcpGrantForms`: fixed (u95). Each form's servers come from the declared servers through its profile.
- Types, `HookTool.name` and `builtin:mcp`: fixed (u98). `claudeFormToolName` derives the name, and `BUILTIN_MCP_SOURCE_PATH` in `platform/pi-api.ts` is the one definition.
- Types, `SoftDepStatus` fields: fixed (u9b), now readonly.
- Types, `"none"` read as the adapter: fixed (u9b in the agent stage, u97 in the two status reads).
- Types, `mcpBundle`: left as `Literal(true)`. That is exactly the saved `state.json` form, and a boolean would let this release write `false`, which an earlier release refuses to load.
- Error handling, a server whose built-in config is `undefined`: left as `not loaded`. Only a variable that resolves to a leading `~` reaches it, and `not loaded` is the existing token for a server Pi does not list.
- Error handling, two servers folding to one name: fixed (u9a). One server is registered by declaration order, and each left-out server is logged and reads `not loaded` in `info`.
- Error handling, a failed unregister: left debug-only. The next sync retries it.
- Error handling, owners noted before the sync: fixed (u9a).
- Error handling, the probe, `mcp.json`, description, and rewrite-probe reads: fixed (u9b, u9a, u95). Each failure leaves one `mcp` debug line.
- Error handling, the unguarded built-in status lookup: fixed (u97). The server shows `status unknown`.
- Tests, `none` cases for apply's toggle and deferred-enable sites and for convergence: fixed (u9c).
- Tests, scenarios for the split `runEvery` marker and for `none` in update, reinstall, and completion: fixed (u9c).
- Performance, the completion snapshot per lookup: accepted as AR-06-02.

Noted 2026-11-06 (mcp-builtin, PR #303 toolkit review, all rated Suggestion). Types: `RecordedMcpServers` merges `recorded` and `re-resolved` and drops the unreadable reason; `McpDependency.runEvery` is an array for four states; `toolNamePrefix` cannot say the adapter always returns one; declaration order kept in a `Record` reorders integer-like server names; `mcpServerNames` and `mcpGrantForms` are coupled by convention; `HookTool.name` is derivable and `builtin:mcp` is defined twice; `SoftDepStatus` fields are mutable; `"none"` can be read as the adapter by a new consumer; `mcpBundle` is an optional literal. Error handling: a server whose built-in config is `undefined` reads a bare `not loaded`; two servers folding to one name overwrite silently; a failed unregister logs only to debug; owners are noted before the sync; probe, `mcp.json`, description and rewrite-probe reads swallow errors without a trace; the built-in status lookup is unguarded. Tests: apply's toggle and deferred-enable sites and convergence lack a `none` case; no scenario shows the split `runEvery` marker or `none` for update, reinstall and completion. Performance: tab completion takes a soft-dependency snapshot per lookup (accepted as AR-06-02).

## ~~NOTINSTALLMSG-01: the not-installable message can end in a bare `: `~~ -- CLOSED

**CLOSED 2026-11-07** by quick task 261107-36g (fixed). When the resolver writes no note, `requireInstallable` names the closed-set tokens of the unsupported kinds, so the message reads, for example, `Plugin "lib" is not installable: unsupported mcp`. The empty ending showed on the failed dependency rows of `install`, `update`, and `marketplace update`, on the `{dependency failed}` rows of `apply` and `import`, on the `enable` row, and in the refusal to move an installed dependency. Two scenarios in `features/plugin/install-dependencies.feature` pin it, and install, apply, and import now narrow a refused plugin through one builder.

Noted 2026-11-07 (mcp-builtin, from 261106-u99, S1). The `PluginShapeError` not-installable message ends in a bare `: ` when the resolver notes are empty and the signal is only in `unsupportedKinds`. A dependency row's cause chain can show it. Traced in code, not run. Candidate direction: when the notes are empty, build the reason text from `unsupportedKinds`, and add a unit case for a plugin that only `unsupportedKinds` marks not installable.

## OUTCOMECAUSE-01: the failed outcomes' `cause` strings are unread and repeat their head

Noted 2026-11-07 (mcp-builtin, from 261106-u99, S2). No production code now reads the `cause` strings of the failed install and enable outcomes. `formatOrchestratedCause` and `composeErrorWithCauseChain` put the head before a cause line that repeats it. Candidate direction: drop the `cause` strings from those outcomes and keep the typed error, or make the composers skip a cause line that equals the head.

## MIXEDREFUSAL-01: a refusal message names only the noted kind when another kind has no note

Noted 2026-11-07 (mcp-builtin, from quick 261107-36g). When a plugin has a resolver note for one kind and also an unsupported kind with no note, such as an output style plus hooks declared in the manifest, the not-installable message names only the noted kind (`contains outputStyles`). The row's reason list already shows both. Candidate direction: in `refusalReasons` (`domain/plugin-resolver.ts`), add the token of each unsupported kind that no note covers.

## LOCKFLIPSUBJECT-01: an unnamed autoupdate flip under a held lock reports `(unknown)`

Noted 2026-11-08 (behavioral-gaps Phase 15, P15-DC-02). An unnamed `marketplace autoupdate` or `noautoupdate` under a held state lock reports the `(unknown)` aggregate subject, which unit tests pin. It could name the recorded marketplaces, as an unnamed `marketplace update` does. The flip without `--scope`, which writes the project scope and then fails on a held user lock, has no scenario. Candidate direction: name the recorded marketplaces in the failed row, and add a scenario for the cross-scope flip.

## ~~STATEREAD-01: some commands report a newer `state.json` without `{unreadable}`~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: done by GEN-03. Every command except reset, help, and reload gives one `state-generation-refused` row for a scope of another generation (`features/plugin/state-generation-refusal.feature`). Original report follows.

Noted 2026-11-08 (behavioral-gaps Phase 7, P7-DC-03). A `state.json` from a newer schema gets `{unreadable}` from the load, `list`, `disable`, `pending`, and `apply`. `install` reports the plugin row failed with no reason, `update` reports `{unreadable manifest}`, and `uninstall` and `info` report an internal error whose cause is cut to `state.json at [path]`. All of them refuse and change nothing. Candidate direction: give those verbs' orchestrators the same `{unreadable}` row, and pin each with a scenario.

## ~~STATEVER-01: an old record with no plugins keeps its old schema version~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. There is no migration: `loadState` reads one generation only (GEN-01, RMV-01). Original report follows.

Noted 2026-11-08 (behavioral-gaps Phase 7, P7-DC-06). A schema 1 or 2 `state.json` with no plugin records keeps its old `schemaVersion` on disk, because `loadState` writes only when it fills a field. Candidate direction: write the current schema version whenever the migration ran, even with no field filled.

## BROWSESCOPE-01: the picker's install-scope screen differs from Claude Code's

Noted 2026-11-08 (behavioral-gaps Phase 12, D-BG-1202). Claude Code 2.1.319 asks `Install for you (user scope)`, `Install for all collaborators on this repository (project scope)`, and `Install for you, in this repo only (local scope)`, in that order, and marks none recommended. Pi's picker lists `Project local (Recommended)`, `Project`, and `User (global)`. Candidate direction: reorder the screen to user, project, project local, drop `(Recommended)`, and update the scope-screen rows that `features/plugin/browse.feature` pins (scenario C).

Narrowed 2026-11-09 (quick 261109-cpm, D-BG-1203): at the user's request, the picker no longer marks `Project local` as `(Recommended)`. It still lists `Project local`, `Project`, and `User (global)`, in that order. Two differences stay open: Claude Code's order (user, project, local) and its option wording. Candidate direction: reorder the screen to user, project, project local, and update the scope-screen rows that the `Choosing User (global) in the terminal picker ...` scenario of `features/plugin/browse.feature` pins.

## ~~DFLOWGAPS-01: Device Flow paths with no scenario~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. Device Flow was removed in 0.24.0 (D-SG-27). Original report follows.

Noted 2026-11-08 (behavioral-gaps Phase 11, P11-DC-04). Device Flow in print mode (`DeviceFlowUnavailableError`) has no scenario; a sign-in stand-in that fails its code request has no scenario; GitLab's Device Flow has no stand-in or scenario. Candidate direction: add a scenario for each, and a GitLab stand-in beside the GitHub one.

## ~~DFLOWREASON-01: a denied and an expired sign-in read the same~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. Device Flow was removed in 0.24.0 (D-SG-27). Original report follows.

Noted 2026-11-08 (behavioral-gaps Phase 11, P11-DC-02). A denied and an expired GitHub sign-in both show the bare `authentication required` row (GAUTH-05); the product's own reason texts reach only the debug log. Candidate direction: give each a user-facing reason, if the user wants to tell them apart.

## ~~CLOSEDLIST-01: `|` and `,` lists in the SessionStart, SessionEnd, PreCompact, and PostCompact matchers~~ -- CLOSED

**CLOSED 2026-11-09** by quick task 261109-cpk (fixed). A SessionStart, SessionEnd, PreCompact, or PostCompact matcher made only of letters, digits, `_`, `-`, spaces, `,`, and `|` is now a list of exact values separated by `|` or `,`, each value trimmed, as in Claude Code. The group is kept when one value is in the event's set, and it runs on any listed value. One reader, `closedSetMatcherValues` in `hook-events.ts`, serves these four events and StopFailure, whose narrow `|` grammar stays as D-BG-302 states. The scenarios "A list matcher selects the SessionStart and SessionEnd runs of a new session" and "A list matcher selects the PreCompact and PostCompact runs of a compaction", the Outline "Info on a plugin whose <event> matcher <matcher> lists no value Claude Code sends shows it partially available", and the `rate_limit, overloaded` row of the StopFailure drop Outline pin it.

Noted 2026-11-08 (behavioral-gaps Phase 3, P3-DC-02). Claude Code reads a matcher of these events as a list of exact values separated by `|` or `,`. The bridge compares the whole matcher with the event's closed set, so a list drops as `closed-set` and the plugin installs only with `--partial`. StopFailure has its own list reading (D-BG-302). The fix for these four events changes the shared `nonToolMatcherCondition` and `matcherFiresOnClosedSetValue`, which a behavioral-gaps hook stream may not reshape (P3-DC-02).

## HOOKPRECOMPACT-01: PreCompact output after /compact and as summary instructions

Deferred by behavioral-gaps Phase 5 (D-BG-508). Claude Code 2.1.319 uses a PreCompact hook's exit-0 stdout as instructions for the compaction summary, at most 10,000 characters per hook, and after `/compact` shows `PreCompact [<command>] completed successfully: <stdout>` or `PreCompact [<command>] failed: <message>` lines before the PostCompact lines. The bridge does neither. No stream of the behavioral-gaps milestone owns the PreCompact arm.

## SESSIONENDENV-01: `CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS` is not read

Noted 2026-11-08 (behavioral-gaps Phase 6, D-BG-605, P6-DC-02). Claude Code reads the variable as the SessionEnd budget and as the timeout of each SessionEnd hook that declares none. Since D-BG-604 a plugin's SessionEnd hooks get at most 1.5 s, and the user cannot raise that. A scenario needs a hook that runs longer than 1.5 s and a timed release, which the frozen fixtures do not offer.

## ~~RPCENDNOTICE-01: a startup session's SessionEnd notice can miss the RPC stream~~ -- CLOSED

Closed 2026-12-09. On Pi 1.8.0, the exit-2 scenario of `features/hook/session-end.feature` ran 57 times without its setup session and showed the notice each time: 40 runs at a load average of about 42 on 28 CPUs, and 17 runs at about 100. The one miss of 2026-11-08 was at about 115, on a Pi that still had the RPC double bind. The scenario no longer starts a setup session. If the notice misses again, reopen this item: the double bind was then not the cause.

Noted 2026-11-08 (behavioral-gaps Phase 6, P6-DC-23). A SessionEnd hook-error notice from the startup session of an RPC Pi can miss the RPC stream while Pi's double bind settles; related to the Pi 1.5.0 RPC double `session_start` item in Carried Forward.

Update (2026-12-09): Pi 1.6.0 removed the double bind, and the floor is now Pi 1.8.0 (D-PFL-01), so the suspected cause is gone. Nobody ran the exit-2 scenario of `features/hook/session-end.feature` without its setup session since then, so the item stays open until a run under load shows the notice is reliable.

## ~~PRUNECFG-01: a pruned disabled dependency keeps its `enabled: false` declaration~~ -- CLOSED

**CLOSED 2026-11-09** by quick task 261109-cpl (fixed, D-BG-1310). The sweep that `prune` and `uninstall --prune` share now deletes the `enabled: false` declaration of each dependency it removes, from both config files of the scope. An invalid config file refuses the command before any dependency is removed, and a failed write fails it. When a prune's state save fails, the prune rollback restores both files. The disabled-dependency scenario of `features/plugin/prune.feature` checks the config, and new scenarios cover the local config, `uninstall --prune`, and the invalid-file refusal. An enabled declaration of a pruned dependency still stays, and PRUNECFG-02 holds that question.

Noted 2026-11-08 (behavioral-gaps Phase 13, D-BG-1309, P13-DC-04). When `prune` or `uninstall --prune` removes a dependency that the user disabled, the scope's `claude-plugins.json` keeps that plugin's `enabled: false` declaration; Claude Code 2.1.319's prune removal deletes `enabledPlugins[id]` for each plugin it removes. No command result shows the entry (`pending` is empty, and a later install enables the plugin). The shared sweep `removeDependencyMember` in `orchestrators/plugin/uninstall.ts` never touches the config layers. Candidate direction: drop the declaration in the shared sweep, let the prune rollback and the uninstall path restore the config files on a failure (NFR-3), and add the config Then to the disabled-dependency scenario of `features/plugin/prune.feature`.

## PRUNECFG-02: a pruned dependency's enabled declaration stays, so the next load plans its install

Noted 2026-11-09 (quick 261109-cpl, D-BG-1310). The sweep of `prune` and `uninstall --prune` deletes only a removed dependency's `enabled: false` declaration. An enabled declaration stays: a `{}` entry written by hand, or the `enabled: true` that `enable <dependency>` writes over the entry of an earlier `disable`. With no record left, `pending` lists the plugin's install, and `apply` installs it again. Claude Code 2.1.319's `pruneOrphanedAutoDeps` deletes the `enabledPlugins` entry of each removed plugin, whatever its value. Candidate direction: decide whether an enabled declaration of a dependency is the user's request to install it (keep it, D-04-02) or a leftover (delete it, as Claude Code does).

## PLUGALIAS-01: the CLI's plugin aliases, `autoremove` among them

Noted 2026-11-08 (behavioral-gaps Phase 13, P13-DC-02). Claude Code's CLI names `autoremove` as an alias of `claude plugin prune` (2.1.319) and has the plugin aliases `i`, `remove`, and `rm`; the plugin subcommands of `/claude:plugin` have none of them, so `/claude:plugin autoremove` is an unknown subcommand. Prune is a CLI-only command upstream: the in-session `/plugin` has no prune. Candidate direction: decide whether the router takes the CLI's aliases (a router arm, usage, completions, and a usage-errors row for each) or record the divergence with a decision ID.

## PRUNEISLAND-01: prune keeps an island of dependencies that declare each other

Noted 2026-11-08 (behavioral-gaps Phase 13, P13-DC-03). Claude Code's orphan scan walks the dependencies of the plugins installed by name, so dependency plugins that only declare each other are orphans and its prune removes them. `pruneOrphans` (`domain/dependency-orphans.ts`) removes only a record that no remaining record declares, so such an island holds itself, as its PRUNE-03 comment documents and `test/domain/dependency-orphans.test.ts` pins. Install refuses a dependency cycle, so an island forms only when installed manifests change. Candidate direction: walk from the plugins installed by name, as upstream does, with a decision that amends PRUNE-03, or record the divergence.

## REDACTPOINTER-01: the path redaction cuts a multi-segment JSON pointer

Noted 2026-11-08 (behavioral-gaps Phase 8, P8-DC-05). `shared/redact-absolute-paths.ts` reads a JSON pointer with more than one segment in a schema-error cause, such as `/plugins/demo@fixtures/enabled`, as an absolute path and cuts it to `demo@fixtures/enabled`. Owner: the shared redaction and the invalid-config step of the read pass. Candidate direction: leave a JSON pointer that follows a schema-error prefix unredacted.

## AUTOAPPLYDEFAULTOFF-01: autoapply rewrites the config for a `defaultEnabled: false` plugin

Noted 2026-11-08 (behavioral-gaps Phase 8, P8-DC-08). With autoapply on, a load stamps `enabled: false` into `claude-plugins.json` for a declared `defaultEnabled: false` plugin and writes the file again in its own format. It is the one load-time config write once the file exists (D-102-02, DFEN-04). Owner: the install path. Candidate direction: decide whether that stamp should wait for an explicit command.

## ASYNCPRINT-01: Claude Code runs an `asyncRewake` hook synchronously in a non-interactive session without streaming input (`claude -p`)

Noted 2026-11-08 (behavioral-gaps Phase 2). Claude Code runs an `asyncRewake` hook synchronously in a non-interactive session without streaming input (`claude -p`); Pi's print and json modes still run it in the background, and no harness runs a prompt there.

## ASYNCSUMJSON-01: Claude Code takes a `rewakeSummary` from a JSON line on stdout for a plugin of an official marketplace

Noted 2026-11-08 (behavioral-gaps Phase 2). Claude Code takes a `rewakeSummary` from a JSON line on stdout for a plugin of an official marketplace; the bridge reads only the declared field.

## ASYNCMISSING-01: Claude Code reports an exit 2 from a hook whose script cannot be opened with its own message, once

Noted 2026-11-08 (behavioral-gaps Phase 2). Claude Code reports an exit 2 from a hook whose script cannot be opened with its own message, once; the bridge wakes the model with the interpreter's output.

## ASYNCPIDS-01: two live Pi processes in one scope share its PID table

Noted 2026-11-08 (behavioral-gaps Phase 2). two live Pi processes in one scope share its PID table; one's start reaps the other's live hook processes, and the last writer's rows win (user scope before this phase; now the project scope too).

## ASYNCMIDTURN-01: Claude Code may attach a finished plain async hook's answer at a tool boundary of a running turn

Noted 2026-11-08 (behavioral-gaps Phase 2). Claude Code may attach a finished plain async hook's answer at a tool boundary of a running turn; the bridge waits for the next prompt (Pi has no lane that does not continue the turn). Corrected 2026-12-26: Pi can add the answer to a running turn, and PHIO-11 plans it (row `hook.handler.command.async`).

## ASYNCSANITIZE-01: Claude Code collapses whitespace and caps the length of the summary, redacts some keys, and escapes a trailing `<` in the body

Noted 2026-11-08 (behavioral-gaps Phase 2). Claude Code collapses whitespace and caps the length of the summary, redacts some keys, and escapes a trailing `<` in the body; the bridge sends both as written.

## ASYNCRUNTIME-01: the `{"async": true}` first stdout line that turns a synchronous hook asynchronous at run time is not supported

Noted 2026-11-08 (behavioral-gaps Phase 2). the `{"async": true}` first stdout line that turns a synchronous hook asynchronous at run time is not supported.

## ASYNCNEWSESSION-01: a new session in a live Pi now stops the earlier session's project-scope async hooks, as the user-scope factory reap already did

Noted 2026-11-08 (behavioral-gaps Phase 2). a new session in a live Pi now stops the earlier session's project-scope async hooks, as the user-scope factory reap already did; Claude Code leaves them running. Keep, or reap only at load?

## ~~AMIGTRUST-01: should the load's AMIG-01 MCP move skip a project Pi does not trust?~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: moot. The load no longer moves or rewrites `mcp.json` entries (RMV-03, `features/mcp-server/legacy-entries.feature`). Original report follows.

Noted 2026-11-08 (behavioral-gaps, debug session `adapter-profile-parallel-flakes`). In a project Pi does not trust, the load's apply step covers the user scope only (D-LOC-01). But the read-only pass in `orchestrators/reconcile/load.ts` still covers the project scope, and its AMIG-01 MCP move (`migrateLegacyMcpEntries`, through `orchestrators/reconcile/read-pass.ts`) rewrites `<project>/.pi/mcp.json` and `<project>/.pi/mcp-adapter.json` with no trust check. `features/mcp-server/legacy-move.feature:206` depends on that. It runs in the run's shared Pi, which has no trust entry, so once the scenario writes `<project>/.pi/mcp.json` Pi decides the project is untrusted (RPC, `defaultProjectTrust: "ask"`, no UI), and the move still happens. That scenario was also the one that left the shared Pi distrusting the project for later scenarios, which `d04a5106` fixed in the harness. Claude Code loads no project-scope plugin before the workspace is trusted. Open question: should the move skip an untrusted project, as the apply step does? If it should, the scenario needs a trusted profile Pi, plus an untrusted twin that shows nothing moves.

## WORKERHOMEDIR-01: should the harness guard `os.homedir()` in cucumber worker threads?

Noted 2026-11-08 (behavioral-gaps, debug session `adapter-profile-parallel-flakes`). cucumber 13.3.0 runs `--parallel` workers as threads of one process (`lib/runtime/parallel/adapter.js`, `node:worker_threads`). `features/support/isolated-pi-home.ts` points a worker's `process.env.HOME` and `PI_CODING_AGENT_DIR` at the run's sandbox, and `os.tmpdir()` follows the worker's `TMPDIR`. But a probe showed that `os.homedir()` in a worker still returns the real home (`/home/acolomba`). So product code that a step runs in the worker, such as the plugin completion provider, would read or write the user's `~/.pi` if it read `os.homedir()` instead of `HOME` or `PI_CODING_AGENT_DIR`. No path in the scenarios that failed did. Open question: does any worker-side code path reach `os.homedir()`? If one does, should the harness fail a scenario that resolves the real home, or should `.agents/skills/cucumber/rules/world-and-stand-ins.md` say that only the variables are isolated?

## UNREADABLECOMPANIONS-01: should a scope whose installation record a load cannot read stop serving its MCP servers, agents, and saved workflows?

**Reviewed 2026-12-13** (backlog review). Partly covered. The agent grants step skips a scope of another generation (GEN-02, `orchestrators/mcp/agent-grants-step.ts`). Open: the companions still serve that scope's adapter servers, agents, and saved workflows.

Noted 2026-11-09 (behavioral-gaps, P7-DC-04, D-BG-705). When a load cannot read a scope's `state.json`, it stops offering that scope's skills and prompts. Hooks, the plugin `bin/` PATH entries, and the built-in MCP registrations already stop. Three kinds are still served, because their companions read their own files: the pi-mcp-adapter servers in `<scopeRoot>/mcp-adapter.json` (and the legacy `mcp.json`), the agents in `<scopeRoot>/agents/`, read by pi-subagents, and the saved workflows, read by the workflow engine. Claude Code loads none of a plugin's components when its registries cannot be read. Withdrawing these kinds needs a write, which a load must not make (APL-D1), to files a newer release may own. It could also need a Pi or companion hook that hides them at load. The agent grants step (`orchestrators/mcp/agent-grants-step.ts`) also never reads `state.json`, so at `session_start` it can still rewrite the generated agent files of such a scope. Open question: is there a way to withdraw them that writes nothing, such as a companion-side filter, or should the grants step at least skip a scope whose record it cannot read?

## AGTLONGNAME-01: pi-subagents names a granted adapter tool without the 64-character cut

Noted 2026-11-11 (parity-gaps, PG-MCP-02, D-PG1-10). Measured by `test/integration/agents-adapter-grant-conformance.test.ts` against pi-subagents 0.88.0: for `mcp:plugin_demo_warehouse_/list_every_table_in_the_warehouse_with_row_counts`, pi-subagents requires the uncut 77-character `mcp__plugin_demo_warehouse__list_every_table_in_the_warehouse_with_row_counts`, while pi-mcp-adapter 7.0.1 registers `mcp__plugin_demo_warehouse__list_every_table_in_the_war_17c0721b`. An agent whose `mcp:` grant covers that tool, including a whole-server grant, does not launch because the required name is absent from the child. `excludeTools` is unaffected; the bridge writes the registered name there. Trigger: a pi-subagents release that shortens the granted name as the adapter does. Then remove this gap from `docs/mcp-compatibility.md` and re-pin or delete the conformance test.

## ~~AGTAMBIENT-01: adopt the pi-subagents fix for ambient direct MCP tools in children~~ -- ADOPTED

Originally deferred by the user on 2026-11-12 (parity-gaps Phase 1,
PG-MCP-02): installed pi-subagents 0.88.0 suppressed all direct MCP tools for
unrestricted and exclusion-only children. The local fix passed real-child
controls. On 2026-11-13, published pi-subagents 0.88.1 was adopted for the
suite and local launcher. Six launch checks and three actual detached-child
controls pass; the two positive ambient checks fail on 0.88.0 with all four
explicit controls passing. The [quick-task summary](milestones/scope-isolation-quick/261113-8yn-adopt-pi-subagents-0-88-1-ambient-mcp-fi/261113-8yn-SUMMARY.md)
records the package and run evidence. PG-MCP-02 is complete after the merged-tree check. `npm run check` passed (exit 0) at `2db3b81a9cc97098bee6bc744d451aeab4fe9fad`, Node v26.13.0; log: `/tmp/subagents0881-root-check.log`. The
[retired seed](seeds/SEED-261112-81c-adopt-pi-subagents-ambient-mcp-fix.md)
has no release trigger. AGTLONGNAME-01 remains a separate explicit-grant
naming defect.

## HOOKRESULT-01: investigate and implement execution wrappers for full Claude-shaped hook results

**Note 2026-12-26** (parity-ledger). Claude Code joins stdout and stderr too: it puts both into `stdout`, and `stderr` holds at most a note of Claude Code itself. So the joined text of Pi is no loss, and the bridge can send it as `stdout`. The row is `hook.input.PostToolUse.tool_response`, and its requirement is PHIO-02.

Update 2026-11-15 (parity-gaps, Phase 6, D-PG6-06): execution timing is no longer missing from the result hooks' stdin (`duration_ms`). The item's other facts stay open.

**Status at 2026-11-13:** Open for the facts Phase 2 cannot observe during
execution. Phase 2 already translates available per-tool result fields and
accepted replacements, including MCP modern/legacy selection and downstream
redaction. This follow-up is limited to complete execution capture through
wrappers or an upstream Pi seam. See the [current contract](../docs/hooks-compatibility.md#current-tool-contract)
and [Phase 2 validation](phases/02-hook-payloads-matchers-and-stop-limit/02-VALIDATION.md).

Requested by the user on 2026-11-12 during parity-gaps Phase 2 discussion
(PG-HOOK-01). Phase 2 includes per-tool result translation using the data Pi
actually supplies, and the reverse mapping for hook result replacements. It must
document missing fields rather than invent values. This item carries the further
work to investigate and implement execution wrappers that capture the missing
facts needed for complete Claude-shaped results.

**Evidence:** Claude Code 2.1.322's output schemas and the official
[hooks reference](https://code.claude.com/docs/en/hooks.md#posttooluse-input),
read 2026-11-12; Pi 1.5.0's installed tool implementations and extension event
types. Pi combines shell stdout/stderr, as Claude Code does. Its Write result has no create/update
status or original content; Read and search events also omit some upstream
metadata. Pi does expose `structuredContent` on result events, so use that where
it contains the needed facts before adding instrumentation.

**Scope:** inventory the fields Phase 2 cannot supply; investigate wrappers or an
upstream Pi extension seam; then capture facts during the actual operation and
complete both result mappings. Preserve Pi's execution, cancellation, truncation,
file-mutation locking, and custom/remote tool behavior. Do not infer original
content by rereading a file after the operation, or report unmeasured
duration/count values. Send the joined shell output as `stdout`. Check tool override
compatibility before choosing a wrapper design.

**Acceptance:** behavioral tests run real tools and real command hooks, covering
new versus overwritten files, exact original content and edit patches, the
`stdout` of a shell command, and relevant truncation/image/search metadata. Hook replacements
must change the model-visible result without leaving stale structured data.
Run the complete `npm run check` gate. Update the documented limits only where
the recorded result proves the corresponding field.

**When to pick up:** the next hook-result fidelity task after Phase 2, or when Pi
adds the required structured results or an execution-interception seam. This is
implementation follow-up, not a decision to revisit whether translators belong
in Phase 2; the user already required them there.

## ASYNCLIFECYCLE-01: investigate intermittent hook exit, rewake and cleanup failures

Observed 2026-11-13 during parity-gaps Phase 2 wave 4 verification (WINDOWS
#114). The adapter suite reported an async hook exit code of 0 instead of 1.
That scenario passed unchanged alone. Whole-feature reruns instead reported
waiting hook processes after reload/restart, then a missing rewake. No assertion,
timeout or process cleanup rule was weakened.

The pre-wave commit `309a45559e9f086d76198acae906b038a4c9e1bc`, exported to an
isolated temporary snapshot with the same installed dependencies, also failed
the project-plugin reload cleanup scenario. That establishes a pre-existing
cleanup failure; the exit-code and rewake failures still need a root cause.
The snapshot used the normal eight-worker adapter runner, seed 853766:
17/18 scenarios and 275/276 steps passed. Logs from this session are
`/tmp/pg2-wave4-async-baseline.log`, `/tmp/pg2-wave4-async-feature.log` and
`/tmp/pg2-wave4-async-feature-isolated.log`.

The wave 6 executor's broad hook/skill run reproduced reload cleanup failure
at `features/hook/async.feature:342`: hook PID 2258111 was still present after
the wait (seed 367329, `/tmp/pg205-broad-final.log`). That run passed 72/74;
its other failure was a stale skill replacement fixture corrected separately.
Subsequent full adapter suites passed all 1,854 scenarios, including the
corrected combined-tree gate at `a01d79d6`.

**Cleanup/rewake cause fixed:** GSD debug captured a previous scenario's live
hook writing into the next scenario's reused harness. Cleanup read only script
PID files, missing a registered detached child before its script wrote that
file. Its old end record could satisfy a later name-only wait and consume the
later release marker. Commit `a01d79d6` reads both scopes' persisted PID tables,
checks ownership markers and kills registered groups before scanning script PIDs.
The new architecture regression failed without the fix and passed with it.
Historical seeds 793972, 853766 and 367329 each passed all 19 async scenarios;
the full gate passed all 1,854 adapter and 155 built-in scenarios and 359 pairs.
Evidence: `.planning/debug/resolved/async-hook-lifecycle.md` and
`/tmp/pg2-wave6-check-lifecycle-fixed.log`.

**Still open:** the earlier exit-code mismatch (0 instead of 1) lacks a process
snapshot and is not attributed to this fix. The possible startup-generation
window was not exercised in these failures; no product change was made for it.

**Next investigation:** preserve failed process state and hook lifecycle logs;
check scenario-order contamination and process identity/reaping before calling
this a load-related timeout. Reproduce with a fixed order, fix the proven cause,
and show the reproduction fails without that fix. Revisit during the remaining
hook-lane work and before milestone closeout. A later passing gate does not
resolve this item or waive the full-suite requirement.

## ASYNCRELOADTABLE-01: after a main-session `/reload`, the old load's late hook exits overwrite the new load's PID table

Noted 2026-11-14 (parity-gaps, Phase 3 code review WR-03, iteration 2). Present at `cab4a540`, before Phase 3; the Phase 3 child-only shutdown drain (CR-01 fix `0b49ad9e`) restores that base behavior. Each load builds its own hooks runtime with its own write queue, but all loads share one PID-table file per scope. A main-session shutdown leaves the old runtime's registry intact; the new load's reap kills the old hooks and rewrites the table, then each old hook's `close` runs the old runtime's `finalizeChild` (`bridges/hooks/async-rewake/registry.ts`), which writes its leftover snapshot over the shared table with no ordering against the new runtime's writes. A hook the new load started in that window can lose its row and be orphaned after a crash. The window is short on Linux unless a grandchild holds the hook's stdio open; elsewhere the reap skips live processes, so old hooks run to their 600 s timeout and the window lasts minutes. After D-PG5-17 (parity-gaps, Phase 5) a plain `async` hook has no timer, so outside Linux nothing stops one that never ends after a quit or a crash, and the window lasts as long as that hook runs (D-PG5-18). Suggested fix: in a main session, detach the old runtime's entries at shutdown without signalling them (clear the map, keep each timeout armed), so late exits write nothing; add a router test asserting no table write and no signal after a `reload` followed by `close`.

## ~~CHILDSESSIONID-01: should a child tool hook's session fields name the parent session?~~ -- CLOSED

**CLOSED 2026-11-15** by parity-gaps Phase 6 (decision 26, D-PG6-01 to D-PG6-03). A child's tool hooks name the session that launched it, and `agent_id` names the child. Residuals: CHILDBASHSESSION-01, NESTEDCHILDROOT-01.

Noted 2026-11-14 (parity-gaps, Phase 3 verification, PG-HOOK-07a unclassified row). In a pi-subagents child, a tool hook's `session_id`, `transcript_path` and `CLAUDE_CODE_SESSION_ID` name the child's own Pi session, so `session_id` equals `agent_id`. Claude Code appears to keep the main session in those fields: its 2.1.323 `SubagentStop` schema carries `agent_transcript_path` beside the base `transcript_path`; not confirmed for `PreToolUse`/`PostToolUse`. pi-subagents 0.88.1 sets `PI_SUBAGENT_PARENT_SESSION` in the runner environment of background children (`src/runs/background/async-execution.js:553-555`), so the parent id is reachable there; the parent's transcript path is not known to be. Carried to Phase 6 as decision 26 and success criterion 6; research the upstream contract first (`claude-code-compat-research`).

## WFCMDCOLLIDE-01: a bare workflow reference that shares its name with a plugin command still gets a slash

Noted 2026-11-14 (parity-gaps, Phase 4). A bare `plugin:wf` reference to a workflow whose installed name equals a command of the plugin still becomes `/plugin:wf`, because `names.commands` lists the command that staging later drops for the workflow (D-PG4-08 precedence; see `docs/workflows-compatibility.md` Naming).

## WFAGENTCONST-01: a workflow that passes an agent type through a constant gets no restriction note

Noted 2026-11-14 (parity-gaps, Phase 4). The PG-SEC-01 note reads only string-literal `agentType` values. claude-security's `scan.js` passes `claude-security:scan-loader` (`tools: Read`) and `claude-security:scan-researcher` through the minified constants `Ut` and `zt`, so those two agents get no note. An option is to follow a `const` whose initializer is a string literal.

## PRELOADSIBLING-01: a skill body an agent preloads keeps a dead sibling path

Noted 2026-11-14 (parity-gaps, Phase 4). `bridges/agents/skill-preload.ts` puts a skill's source body inside an agent without the D-PG4-07 sibling path rewrite, so a `../<sibling>/` path there stays dead. `domain/skill-sibling-paths.ts` is pure, so a fix can reuse it.

## STAGEDUPMARKER-01: check whether the second code-duplication marker in the skills and commands stage modules is inert

Noted 2026-11-14 (parity-gaps, Phase 4). The second `fallow-ignore-next-line code-duplication` marker in `bridges/skills/stage.ts` (above the staged `return`), and its pair in `bridges/commands/stage.ts`, appear to hide no clone group, both before and after the sibling rewrite. Delete both, run `npx fallow dupes`, and restore only if a group reappears.

## WFRESTRICTGATE-01: version-gate the workflow agent restriction note once the engine keeps the restriction

**Note 2026-12-26** (parity-ledger). From release 3.19.1 on, pi-dynamic-workflows keeps the `tools` list of an agent type for Pi's built-in tools, with no setting. It also keeps a `disallowedTools` list there. But this extension writes `excludeTools` in place of `disallowedTools`, and no release of the engine reads that key. The declared floor is 3.15.0, which needs the setting `builtin:codemode` to keep a list. What is left: write `disallowedTools` beside `excludeTools`, raise the floor to 3.19.1, and then remove the note. The row is `workflow.behavior.tool-list-of-the-agent-type`, and its requirement is PWFL-05.

Noted 2026-11-14 (parity-gaps, Phase 4). The PG-SEC-01 note says that the workflow engine may not keep the tools of an agent type. Version-gate or remove it when the declared floor of pi-dynamic-workflows keeps them for Pi's built-in tools (draft request: `.planning/upstream/pi-dynamic-workflows-agent-tool-restriction.md`, not filed).

## INFOAGENTESCAPE-01: `info` on a refused plugin lists agent file names from a folder outside the plugin root

Noted 2026-11-14 (parity-gaps, Phase 4). Found while adding the PG-SEC-01 note to `info`. For a refused plugin whose agents path escapes the plugin root, the lenient `agents:` line of `info` still lists file names from that outside folder (the escape case shows `agents: spy`). The new note's read is contained; the existing directory listing is not. Present before Phase 4. Apply `resolveContainedComponentPath` to the lenient listing of every component kind.

## SIBLINGPREFIX-01: a sibling skill link rewrite matches a folder-name prefix

Noted 2026-11-14 (parity-gaps, Phase 4 verification, PG-SKILL-04 unclassified edge). `domain/skill-sibling-paths.ts` rewrites `../b` when the next character is outside its token grammar, so `../b%20x/ref.md` becomes `../demo-b%20x/ref.md` (also `+`, `~`, `@`, non-ASCII letters). The path was dead before staging and stays dead, so no working link breaks, but the text changes where D-PG4-06 says it stays as written. Fix option: a next-character boundary check that still ends a path at a space, so prose like "see ../b for details" keeps working.

## WFNOTETRIGGER-01: should the workflow restriction note fire for an agent whose tools keep all four built-ins?

Noted 2026-11-14 (parity-gaps, Phase 4 review IN-05). After WR-05 the note names only built-ins among read, bash, edit and write that the agent's `tools` does not allow (plus `disallowedTools`). An agent whose `tools` keeps all four, or lists a scoped `Bash(spec)` read as full `Bash`, gets no note, though outside `builtin:codemode` the engine gives it unrestricted `bash`. A missing note is allowed by D-PG4-11; this narrows the trigger with no recorded decision. Maintainer question.

## STOPFOLLOWUPCTX-01: a follow-up typed while a Stop hook runs may lose its UserPromptSubmit context

Noted 2026-11-14 (parity-gaps, Phase 5 research, assumption A1; read from source, not run). When the `Stop` bucket does not continue, Pi reads a follow-up typed during the boundary with no `turn_end` between, so the follow-up's `UserPromptSubmit` context stays in the bridge's buffer (`bridges/hooks/event-adapters.ts`, the `turn_end` send) until the next prompt drops it. When the bucket continues, a `turn_end` fires first and the context goes out. A fix would send a queued follow-up's context from the boundary handler. First measure it: a `UserPromptSubmit` context hook, a slow `Stop` hook, and a follow-up sent while it runs. `docs/hooks-compatibility.md` states the edge as read from source.

## STOPASYNCANSWER-01: a Stop continuation does not read a plain async hook's answer

Noted 2026-11-14 (parity-gaps, Phase 5 research F4, A3, open question 7). A plain `async` hook's answer goes out with `deliverAs: "nextTurn"` (D-BG-205), which Pi adds only when a run starts. A `Stop` continuation is not a run start (D-PG5-07), so the answer reaches the model with the next user prompt instead of the continuation's model call (measured, M18). Before the change the re-entry run read it. Unknown whether Claude Code delivers it to the call after a `Stop` block (A3: read the query loop around `getAsyncHookResponseAttachments` in the binary, or run a sandboxed probe). A plain `sendMessage` with `triggerTurn: false` would reach the next model call of a running run; changing it amends D-BG-205.

## STOPMODECHECK-01: no committed check of a Stop continuation in json and print mode

Noted 2026-11-14 (parity-gaps, Phase 5). The cucumber harness drives Pi over RPC, and the terminal mode has the pty harness, so the committed `Stop` scenarios cover `rpc`. Research measured `json` and `print` mode on Pi 1.5.0 and 1.5.2 once (probes M1 to M20) and found them the same, but no committed test runs a `Stop` continuation in those modes. A Pi release that changes `agent_before_settle` in one of them would pass the suite.

## PRETOOLSTOPREASON-01: the reason the model receives for a PreToolUse `continue: false`

Noted 2026-11-14 (parity-gaps, Phase 5, research U5). The model receives `Operation stopped by hook` (`DEFAULT_STOP_REASON`, `bridges/hooks/event-adapters.ts`) for a `PreToolUse` stop. Claude Code 2.1.323 sends `Execution stopped by PreToolUse hook`, then `: <stopReason>` when a reason is set. Only the user notice changed in Phase 5 (D-PG5-13).

## STOPREASONCONV-01: keep a `stopReason` in the conversation

Noted 2026-11-14 (parity-gaps, Phase 5, deferred idea). The bridge shows a `continue: false` hook's `stopReason` to the user only (D-PG5-13) and adds nothing to the transcript, so the model never sees it. Claude Code keeps the reason in the conversation. Research the upstream message shape first (`claude-code-compat-research`).

## ASYNCPRINTEXIT-01: async hooks left running when a print or json run ends

Noted 2026-11-14 (parity-gaps, Phase 5, deferred idea). When a `print` or `json` mode run ends, the bridge leaves its `async` and `asyncRewake` hooks running. Claude Code stops them at `-p` teardown. After D-PG5-17 a plain `async` hook has no timer either, so outside Linux one that never ends keeps running (D-PG5-18, ASYNCRELOADTABLE-01).

## HOOKCHAINLIMITS-01: Claude Code's per-entry and per-dispatch hook output limits

Noted 2026-11-14 (parity-gaps, Phase 5, research U8; medium-high confidence). Claude Code 2.1.323 limits one entry to 100,000 characters and one dispatch to 200,000 characters (`BNt`), on top of the 10,000-character limit per context string that D-PG5-14 copies. Its callers are events of the hooks module chain (`tool.call`, `prompt.submit`, `prompt.mention`), a component kind this project does not bridge, so Phase 5 left them out. A hook can still write any amount to saved files (05-SECURITY AR-05-05). Revisit if the command-hook path is found to call `BNt`.

## HOOKTIMEDOUTEXIT2-01: a timed-out hook that exits 2 with a missing-file stderr passes as a noop

Noted 2026-11-14 (parity-gaps, Phase 5, 05-03 flagged assumption). A synchronous `Stop` or `UserPromptSubmit` hook that traps SIGTERM after its own timeout, then exits 2 with a missing-file stderr and no stdout, gets the missing-script noop from the wire protocol (D-PG5-08). `withoutTimeoutFailure` in `bridges/hooks/dispatch-exec.ts` then removes its failure, so the run passes as a plain noop and shows no notice. Before Phase 5 that run was an exit-2 block. With `onFailure: "block"` it still blocks as `timed out`. A run that a signal ended has `exitCode === null` and never reaches the rule. Decide whether this run keeps its block.

## HOOKTIMEOUTNOTE-01: a notice for a timed-out hook

Noted 2026-11-14 (parity-gaps, Phase 5, deferred idea). A synchronous hook that times out shows no notice (D-PG5-10). Claude Code reports a timeout as `hook_cancelled`, shown only for `UserPromptSubmit` (research U4). Research the upstream text before adding one.

## REWAKEMISSINGSCRIPT-01: Claude Code's missing-script rule in the asyncRewake lane

Noted 2026-11-14 (parity-gaps, Phase 5, research U2). The synchronous missing-script rule of D-PG5-08 does not apply in the `asyncRewake` lane, and the lane does not change (D-PG5-09). Claude Code 2.1.323 has a rule of its own there: an exit 2 whose output shows a script that cannot be opened still wakes the model once, with a `<hook> hook could not run: <script> cannot be opened ... This is a broken hook installation, not feedback on your work` text, and identical repeats are dropped. The bridge wakes the model on every such exit 2 with its usual rewake text (D-BG-201, D-BG-202).

## HOOKNOTICEBIDI-01: hook notices keep Unicode format characters

Noted 2026-11-14 (parity-gaps, Phase 5 security audit, advisory; present before Phase 5). `terminalSafeHookNotice` strips VT escapes and Cc controls but not Unicode format characters (Cf), such as the bidi overrides U+202A to U+202E and U+2066 to U+2069. A hook can change how its own notice reads after the bridge's label prefix, now also through the stderr line of a failure notice (D-PG5-11).

## ~~HOOKOUTLEAFLINK-01: no saveHookOutput owner case for a link at the file itself~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: the case exists: "NFR-10: refuses a saved file name that links to a file outside the data root" (`test/bridges/hooks/hook-output-files.test.ts`). Original report follows.

Noted 2026-11-14 (parity-gaps, Phase 5 security audit, residual). In the background lane the saved file's name holds the dispatch id, which the hook's environment carries as `PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH`, so a hook can predict it. The leaf lstat of `assertPathInside` refuses a link planted there (`test/shared/path-safety.test.ts`, the final-segment case), but no `test/bridges/hooks/hook-output-files.test.ts` case pins it for `saveHookOutput`. Add one.

## ~~HOOKOUTSWEEPDOC-01: the compatibility page does not state the limits of the saved-output sweep~~ -- CLOSED

**CLOSED 2026-12-13** by the backlog review: `docs/hooks-compatibility.md` now names the limits: only regular files named `hook-<id>-<source>.txt`, no link or sub-folder, and no untrusted project. Original report follows.

Noted 2026-11-14 (parity-gaps, Phase 5 security audit, residual). `docs/hooks-compatibility.md` says each load removes the files in `_shared/hook-output/` that are older than 30 days. The sweep removes only regular files named `hook-<id>-<source>.txt`, keeps links and sub-folders, and skips an untrusted project, whose old files stay until Pi trusts it again. Name these limits on the page.

## HOOKMCPSERVERSCOPE-01: `mcp_server` for an MCP tool of no plugin

Noted 2026-11-15 (parity-gaps, Phase 6, D-PG6-07). The bridge sends `mcp_server` only for a tool of a plugin's MCP server. For a server of the user's own Pi MCP config, Claude Code sends the config scope as `source`, and the bridge would need the Pi config scope of the server. Track only if the maintainer wants it.

## CHILDBASHSESSION-01: a child's Bash-tool `CLAUDE_CODE_SESSION_ID`

Noted 2026-11-15 (parity-gaps, Phase 6, research finding F12). In a pi-subagents child, `applySessionEnv` sets the child's own id in `process.env`, so the child's Bash tool sees its own session, while the child's hooks read the launching session's id (D-PG6-01). The maintainer decides whether the root id should also reach the child's `process.env`.

## NESTEDCHILDROOT-01: the root session of a nested pi-subagents child

Noted 2026-11-15 (parity-gaps, Phase 6, D-PG6-02). The bridge reads one hop, so a child of a child names the child that launched it. A child process could publish its resolved root pair in two variables of this extension for its own background children (06-RESEARCH.md Pattern 1). This conflicts with D-PG3-06 ("never process-global child state"), and the maintainer decides.

## EXPANSIONCMDNAME-01: a bridged command's `command_name` in `UserPromptExpansion`

Noted 2026-11-15 (parity-gaps, Phase 6, D-PG6-19). A bridged command's `command_name` is its Pi name, which differs from Claude Code's name for a command file named `<plugin>-…` (PG-CMD-09 covers the alias) and on Windows, where Pi joins with `.`.

Update 2026-11-15 (parity-gaps, Phase 11, D-PG11-01): install now stores Claude Code's name of a command in the staged command's record (`claudeName`), so a `UserPromptExpansion` hook could be given that name where it differs from the Pi name. D-PG6-19 is unchanged, and the change would amend it.

## EXPANSIONNAMETABLE-01: a typed line is not refused when the plugin name table cannot be loaded

Noted 2026-11-15 (parity-gaps, Phase 6, 06-12). When the plugin name table cannot be loaded, the expansion resolver answers from Pi's command list alone, so a `UserPromptExpansion` hook that names a skill by its Claude-form name does not run. The fail-closed rule may call for a refusal instead.

## EXPANSIONMCPPROMPT-01: `expansion_type` `mcp_prompt`

**Note 2026-12-26** (parity-ledger). pi-mcp-adapter registers a command for each prompt of a server, so there is a command to run the hook for. The rows are `hook.input.UserPromptExpansion.expansion_type`, whose limit waits for the maintainer under PLDG-09, and `mcp.behavior.prompts-as-commands` (PMCP-12).

Noted 2026-11-15 (parity-gaps, Phase 6, D-PG6-22). The bridge never sends `expansion_type` `mcp_prompt`, because it does not run the event for the commands that pi-mcp-adapter registers for MCP prompts. Pi's built-in MCP registers none.

## EXPANSIONFOLLOWUPCTX-01: a queued follow-up's expansion context never reaches the model

Noted 2026-11-15 (parity-gaps, Phase 6 review WR-03). The follow-up context entry keeps the typed slash line, while Pi queues the follow-up as its expanded text, so `takeFollowUpContext` never matches it, and a `UserPromptSubmit` and a `UserPromptExpansion` entry for one follow-up cannot both be taken. `docs/hooks-compatibility.md` states the loss. Sending the context at once, as a steer does, would put it on the running task's next model call, before the follow-up; a fix needs a Pi seam that names the queued text.

## MCPSERVERNAMEREAD-01: the hooks bridge does not guard a server-name read that throws

**Reviewed 2026-12-13** (backlog review). Partly covered. The doc half is done (`docs/hooks-compatibility.md`), and RMV-04 removed the second resolution. Open: `bridges/hooks/mcp-server-table.ts` still awaits `readNames` with no catch.

Noted 2026-11-15 (parity-gaps, Phase 6 re-review IN2-01). `mcpServerEntries` (`bridges/hooks/mcp-server-table.ts`) awaits the injected `readMcpServerNames` without a catch, inside the extension's startup hydrate. The production reader (`recordedMcpServerNames`) never throws, so this holds today; a later reader that throws would fail the load (NFR-2). The re-review also notes that the `mcp_server` row of `docs/hooks-compatibility.md` omits some cases where the field is left out (the plugin no longer in the manifest, an unavailable re-resolution, a root mismatch), where its `reinstall` remedy cannot help (IN2-02).

## TYPEDEXPANSIONDRIFT-01: the typed-line resolver copies the alias and command handlers' rules

Noted 2026-11-15 (parity-gaps, Phase 6 review IN-02). `orchestrators/typed-expansion.ts` copies the token pattern and the order in which `edge/skill-aliases.ts` and `edge/command-invocation.ts` take a line. Nothing ties the copies together, so a change to one handler can leave `UserPromptExpansion` hooks told a different command than the line expands to (T-06-27).

## AGTREPAIRSET-01: widen the frontmatter repair to Claude Code's full retry set

Noted 2026-11-14 (parity-gaps, Phase 7, D-PG7-02 residual). Amended 2026-12-23 (runtime-gaps, Phase 17, D-RG17-09): agents, skills, and commands now share one repair, `repairFrontmatter` in `shared/frontmatter-repair.ts`. It keeps the last copy of a repeated key. It quotes a one-line plain value that holds a colon, or that starts with `*`, `&`, `!`, `%`, `@`, or a backtick, and a value that starts with `[` or `{` when YAML refuses that value alone. It also quotes a value that starts with a quote mark and goes on after the closing one, such as `"file" [options]`, when YAML refuses it alone and it holds one of Claude Code's characters or a colon before a space. Blank lines and indented comment lines under a one-line value do not stop the repair.

What remains of Claude Code's retry, for all three kinds:

- It quotes a plain value that holds any of ``{}[]*&#!|>%@` `` anywhere. So a value that starts with `]`, `}`, `|`, or `>` and that YAML refuses is read there, and the block stays unreadable here. A `#` comment beside a refused value becomes text there, so `disallowed-tools: Read # Write` also limits `Write`. Here it stays a comment, unless the line holds a colon or starts with a refused character.
- It turns leading tabs into spaces, by the strings of the 2.1.323 binary. A run of 2.1.357 with a line indented by a tab applied no limit, so measure this before building it.
- Its YAML reader keeps the last copy of a repeated key in forms that the repair does not find: an explicit key (`? tools`), a key repeated inside a nested mapping, and a quoted key with an escape.

`"a" b`, a quoted word with plain text after it, stays unreadable in both programs, so it is not part of this item.

Two results of the text form of a list differ:

- A list in quote marks, such as `disallowed-tools: "[Read, Write, Bash]"`, limits every named tool here and only `Write` in Claude Code, because the first and last names keep a bracket there. The stricter reading stays, because a limit must not fail open (D-RG5-04).
- An agent's `tools: [*]` without quote marks, and `"[*]"`, grant every tool here. Claude Code 2.1.357 refuses to launch that agent, because the list names no tool.

An agent's `tools: [Read`, with no closing bracket, is text too, and it names no tool. So the install of its plugin is refused, as for each agent whose list maps to no tool (AG-11). Before D-RG17-09 the agent loaded with every tool.

## AGTWORKFLOWAMBIENT-01: a no-tools agent's child is offered the engine's workflow tools

Noted 2026-11-14 (parity-gaps, Phase 8, spike S5 row a1, T-08-17). A background pi-subagents child of a bridged agent with no `tools` list is offered the engine's `workflow` and `workflow_control` tools (pi-subagents 0.88.1, engine 3.15.0), where Claude Code gives a subagent neither; `disallowedTools: Workflow` does not remove them. Decide whether the converter should write `excludeTools: workflow, workflow_control` (or map a `Workflow` deny to them) for such an agent (D-PG8-14, 08-RESEARCH.md item 12).

## AGTWFDOCS-01: two documentation follow-ups from the Phase 8 review

**Reviewed 2026-12-13** (backlog review). Partly covered. IN3-01 is done: `docs/mcp-compatibility.md` calls the refused install a divergence and names AGENT-10. Open: IN3-02, where `docs/workflows-compatibility.md` still names `keywordTriggerEnabled` only.

Noted 2026-11-15 (parity-gaps, Phase 8, 08-REVIEW.md IN3-01 and IN3-02).

- IN3-01: `docs/mcp-compatibility.md` says AG-11 licenses refusing a plugin install that holds an agent with zero tools. AG-11's stated reason (pi-subagents could not express "no tools") no longer holds, and Claude Code refuses only that agent's launch, not the install. Reword it to say so and point at PRD decision 15 (AGENT-10), which proposes to skip such an agent, pending the maintainer's decision.
- IN3-02: `docs/workflows-compatibility.md` says a repository's `keywordTriggerEnabled` turns on workflows mode, which is already the engine's default. Name `keywordTriggerWord` (a repository can set the trigger to an ordinary word) and `defaultAgentTimeoutMs` (`null` removes the user's own timeout) instead.

## MCPSAMPLING-01: withhold sampling from plugin servers once pi-mcp-adapter has a per-server switch

Noted 2026-11-14 (parity-gaps, Phase 9, D-PG9-08). Trigger: a published pi-mcp-adapter release with a per-server sampling switch. The request is drafted in `.planning/upstream/pi-mcp-adapter-per-server-sampling.md`, and the maintainer has not filed it yet. Under 7.0.1 every plugin server gets `sampling: {}` whenever the global `settings.sampling` allows it. The work it unlocks: raise or gate the pi-mcp-adapter floor on that release, write the switch on every plugin entry as a recorded default, as the stdio `lifecycle` default is written, and drop the sampling divergence from `docs/mcp-compatibility.md`.

## ~~MCPOPENUI-01: write the `openUi: false` default once pi-subagents hashes `openUi`~~ -- CLOSED

Closed 2026-12-12 by the amendments of D-CPR-01 and D-PG9-07. pi-subagents 0.89.2 hashes `openUi: false` as pi-mcp-adapter 7.0.1 does (nicobailon/pi-subagents#3311), and the floor is now 0.89.2. So every stdio and remote plugin server entry gets `openUi: false`, and `docs/mcp-compatibility.md` no longer lists the UI-extension divergence. The test this entry cites, `test/integration/pi-subagents-child-identity.test.ts`, was removed by #332. The granted agents of `features/plugin/subagent-child.feature` and `features/agent/frontmatter.feature` now show that the agents launch with the default.

Noted 2026-11-14 (parity-gaps, Phase 9, D-PG9-07 amendment). Trigger: a pi-subagents release whose `computeMcpServerHash` includes `openUi`, as pi-mcp-adapter 7.0.1's `computeServerHash` does, and a floor raised to it. pi-subagents 0.88.1 omits it, so an entry with `openUi: false` makes background MCP grants fail (`test/integration/pi-subagents-child-identity.test.ts`). The upstream request is the maintainer's to file. The work it unlocks: write `openUi: false` on every plugin entry as a recorded default and drop the UI-extension divergence from `docs/mcp-compatibility.md`.

Confirmed by the maintainer review 2026-11-16: D-PG9-07 is locked, and the default waits for this trigger.

## PITRUSTPATHS-01: gate project plugins on a trust-requiring path once Pi lets an extension register one

Noted 2026-11-15 (parity-gaps, Phase 10, D-PG10-01). Trigger: a Pi release that by itself lets an extension register a trust-requiring path, or that emits `project_trust` for every project. The project proposes no change to Pi (D-RG-02), so the drafted request is withdrawn. It stays as a record in `.planning/milestones/withdrawn-pi-requests/pi-extension-trust-paths.md`. Under Pi 1.5.0 and 1.5.2, a project that holds only this extension's files is trusted without a prompt unless the user saved "Do not trust". The work it unlocks: register `.pi/claude-plugins.json`, `.pi/pi-claude-marketplace/`, and `.pi/mcp-adapter.json`, so that Pi asks before a project-scope plugin is used. That closes the gap D-PG10-01 accepts.

Added 2026-12-27 (parity-ledger, the security audit of the models of agents): the same gap reaches a folder above. When Pi starts in a folder below a repository, it asks no question and answers "trusted", and the subagent settings of the repository above count. The folder that a call names in `cwd` also gets the answer of the session. Such settings can choose only among the models that the user has a key for, and pi-subagents applies the same settings by itself.

## HOOKOPTFAIL-01: an option failure before a hook starts shows `Failed to run:`

Noted 2026-11-15 (parity-gaps, Phase 10, D-PG10-08). A hook that names an unset plugin option, or a shell-form hook that names `${user_config.`, fails before its process starts. The bridge records the `run` failure kind and shows `Failed to run: <message>` (D-PG5-11, `bridges/hooks/dispatch-exec.ts`, `hook-labels.ts`), and `features/hook/failures.feature` states that text. Claude Code 2.1.323, read in the binary on 2026-11-15 and not run: the hook runner's caller turns such a throw into status 1 with `spawnFailed` and the message as stderr (`BIN@312883290`). The result loop then shows `Failed with non-blocking status code: <message>` (`BIN@312955146`), and `H9n` decides whether a repeat start failure shows nothing (`BIN@312955093`). Confidence medium: a static read. Decide whether a failure before the start shows Claude Code's prefix and follows its repeat rule. Relates to HOOKERRNOTE-01.

Corrected 2026-12-26 (plugin-options): the premise about the prefix is wrong. Claude Code 2.1.358, run in a sandbox, prints `Failed to run: <message>` for both cases, as we do (`docs/research/claude-plugin-options.md`). Only the repeat rule of `H9n` is still open.

## REDACTHOOKPATH-01: a hook start-failure cause loses part of a plugin path

Noted 2026-11-15 (parity-gaps, Phase 10). `redactAbsolutePaths` reads `/hooks/x.sh` in `${CLAUDE_PLUGIN_ROOT}/hooks/x.sh` as an absolute path, so a hook start-failure cause shows `${CLAUDE_PLUGIN_ROOT}x.sh`. The shell-form option refusal quotes the command, but its 200-character cut drops the `Command:` part, so no scenario shows the bug. A shorter cause can. The redaction predates Phase 10. Fix option: do not read a path that directly follows a `${...}` reference as absolute, with a scenario that shows the full text.

## CMDSKILLNAME-01: a plugin command with the same name as a skill keeps the skill from staging

Noted 2026-11-15 (parity-gaps, Phase 10). A plugin with a command `opts` and a skill `opts` stages the command and not the skill. This predates Phase 10. Claude Code: the skills page says that when a skill and a file in `.claude/commands/` share a name, the skill runs (the table "Resolve skills that share a name", code.claude.com/docs/en/skills, fetched 2026-11-15). The table covers the `.claude/` locations, and the plugin case is inferred, not confirmed. Grep the binary for the plugin rule, then make the skill win if upstream does, with a scenario.

## MCPOPTFALLBACK-01: an option reference inside a `${NAME:-default}` default stays partly literal

Noted 2026-11-15 (parity-gaps, Phase 10, D-PG10-11). In an MCP field, `${FOO:-${user_config.x}}` is split: the option becomes its own segment, and the `${FOO:-` text and the closing `}` stay as written. Claude Code 2.1.323 fills the option first and then reads `${FOO:-value}` (read in the binary). Under pi-mcp-adapter the value is not in the entry, so that read cannot run, and Pi's built-in MCP does the same for one behavior. pi-mcp-adapter 7.0.1's `interpolateEnvVars` cannot nest a reference in a fallback, because its fallback pattern stops at the first `}`. A fix needs a design for each implementation.

## CMDNESTNAME-01: a frontmatter `name` on a nested command

Noted 2026-11-15 (parity-gaps, Phase 11, research Open Question 2). Unverified: Claude Code 2.1.323's command builder appears to replace only the last segment of a nested command's name with a frontmatter `name` (`Ft=e.slice(0,e.lastIndexOf(":")+1)`, then `` `${Ft}${ln}` ``). So `commands/build/web.md` with `name: x` in plugin `demo` would be `demo:build:x`, where this extension gives `demo:x` (`frontmatterNameAliases`). This is a reading of one fragment of the binary, `e` was not traced, and no session ran. Confirm it in the binary or with a probe before changing the alias.

## MENTIONDIR-01: attach a directory `@` mention as an `ls` listing

Noted 2026-11-16 (parity-gaps, Phase 11, D-PG11-06, deferred by the maintainer review 2026-11-16). A typed command or skill whose body mentions a directory, such as `@src/`, attaches nothing: the mention stays as text, and the invocation goes on with no notice. Claude Code 2.1.323 attaches a directory as the output of `ls`. The requirement named regular text files only, so the directory case was left out. `docs/skills-commands-compatibility.md` lists it as deferred. The work: attach the listing, as Claude Code does, with a scenario that fails without the change.

## ~~DIRGITTAG-01: no scenario installs a dependency from a tag of a local git marketplace~~ -- CLOSED

Closed 2026-11-23 by quick task 261123-gth (`87446bd`, `c09b30c`): the harness publishes a `git-folder` marketplace (the dir fixture in a git work tree with no `origin`), and `features/plugin/install-dependencies.feature` installs a constrained relative-path dependency from its `<plugin>--v<version>` tag, keyed `marketplace-name:tools`. Breaks B-D1 and B-D2 each failed the scenario in a Then. The original note follows.

Noted 2026-11-23 (integration-rescope, Phase 7, ITMIG-07). Claude Code also resolves a
relative-path dependency against the `<plugin>--v<version>` tags of a marketplace added from a
local folder that is a git repository, and the integration case that Phase 7 deleted used that
form. The cucumber harness publishes a marketplace as `dir`, `file`, `url`, `github`, or `hosted`,
but not as a dir source whose folder is a git work tree, so the tag scenarios of
`features/plugin/install-dependencies.feature` use a github marketplace. The product path is the
same: the tag probe and `materializeMarketplaceTagClone` read the record's `marketplaceRoot`. Only
the tag clone's key differs, because a folder with no `origin` keys it by `marketplace-name:<name>`
(`orchestrators/plugin/clone-cache.ts`). The work: a publication kind for a dir marketplace in a
git work tree in `features/lib/published-marketplace.ts`, and a scenario that installs a
constrained dependency from its tag.

## ~~HOOKLATESS-01: no SessionStart run for a plugin that loads after the session starts~~ -- CLOSED

Closed 2026-11-23 by quick task 261123-jdc (`962e8a5`, `efeb21e`, decision HOOKLATESS-D1): in print, json and rpc mode, a plugin that the load-time autoapply activates runs its SessionStart hooks once, with the session's first start source, as Claude Code 2.1.330's headless runner does (`.planning/research/HOOKLATESS-01-UPSTREAM.md`). The first prompt waits at most 10 s; a later answer reaches the next prompt. No run in tui, on `/reload`, after a command install, or in a new session. One Pi capability gap: a held answer lives in memory only. The original note follows.

Noted 2026-11-23 (integration-rescope, Phase 6.1, HKRL-01 research). A parity question for the maintainer. Claude Code 2.1.296 runs `SessionStart` in headless sessions for a plugin that loads after the session started (CHANGELOG 2.1.296; `.planning/phases/06.1-reload-keeps-sessionstart-context/06.1-UPSTREAM-EVIDENCE.md`), with the original start source and without `initialUserMessage`. The hooks bridge runs `SessionStart` only on Pi's `session_start` and on compaction and runs none on a `/reload` (D-CF5-03), so a plugin installed or enabled mid-session gets no `SessionStart` run until the next session. Decide whether to add a late run (and whether interactive sessions should get it too; upstream's interactive `/reload-plugins` does not run it).

## ~~HOOKASYNCRESUME-01: an async SessionStart answer may repeat on every resume~~ -- CLOSED

Closed 2026-11-23 by quick task 261123-gti (`c099652`, `146a28b`): an async SessionStart answer that the conversation already holds is not added again, as in Claude Code 2.1.295 (raw uncapped texts, nearest SessionStart context, same hook or a synchronous one). The three known gaps are in `docs/hooks-compatibility.md`. The original note follows.

Noted 2026-11-23 (integration-rescope, Phase 6.1, HKRL-02). An `async` SessionStart hook's answer (`claude-hook-async-response`, sent with `deliverAs: "nextTurn"` and no label, `extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts`) carries no `details` and no SessionStart label, so HKRL-02's duplicate removal does not see it, and it may repeat on every resume. Claude Code 2.1.295 fixed the same repeat upstream ("Fixed an async SessionStart hook's unchanged context being added to the conversation again on every resume"). The work: give the async answer the same `details` shape and apply the resume/fork duplicate removal to it, with a scenario that fails without the change.

## OUTSTYLE-01: plugin output styles

**Deferred 2026-12-31** by the maintainer (D-CPL16-02, PKND-01 and PKND-02). Keep styles unsupported. A mixed plugin needs `--partial` to install its supported components. A plugin with only styles remains unavailable. There is no style command, preference, prompt modification or adapter.

If revisited, compare [@alvinng89/pi-output-styles](https://www.npmjs.com/package/@alvinng89/pi-output-styles) and [pi-native-output-styles](https://pi.dev/packages/pi-native-output-styles) with Pi's own prompt API. Check plugin enable and disable, forced precedence, project trust and preservation of user files. Pi reserves the preamble. In Pi 1.11 a custom prompt also removes the default tool and rule sections, and splitting on the rendered tools tag depends on Pi's formatting.

**Note 2026-12-26** (parity-ledger). Pi has a documented way. A `before_agent_start` handler can change `systemPromptOptions`: `customPrompt` replaces Pi's coding instructions, and `sections` adds text beside them. So nothing has to search for a sentence of Pi. The rows are `manifest.plugin.outputStyles` and `frontmatter.style.keep-coding-instructions` (PKND-01), and `frontmatter.style.force-for-plugin` (PKND-02).

Noted 2026-12-14 (pi-code comparison, candidate PC-19; left out of the runtime-gaps milestone by the maintainer). `outputStyles` is a Claude Code component kind: Markdown files in a plugin's `output-styles/` folder, or the paths the manifest field names, each of which changes the system prompt. This extension counts the kind as unsupported (`domain/unsupported-components.ts`), so a plugin that ships one is `partially-available`. `docs/prd/parity-gaps-prd.md` put the kind out of scope before any research. D-CPL-02 brought it into scope.

What is known, read in source and not run:

- Pi's `before_agent_start` event carries the current system prompt, and a handler can return a changed one (`dist/core/extensions/types.d.ts` of Pi 1.9.1).
- `pi-code` runs output styles from that event. To replace Pi's coding instructions it searches the prompt for one fixed sentence of Pi's own text, so a Pi release that rewords the sentence turns a replace into an append with no error (`docs/competitive-analysis/pi-code-areas.md`, area 12). `systemPromptOptions.customPrompt` replaces the instructions without that search.
- `@anthara/pi-claude` lists output styles in its README. Its source is not public.
- In the 150 plugins of one Claude Code cache (2026-12-14), one plugin ships an output style.

Decisions to settle first:

- Which Pi seam changes the system prompt, and what "replace" means on Pi (`keep-coding-instructions`).
- Where the active style is stored for each scope, and which command chooses it. Claude Code has `/output-style` and the `outputStyle` setting.
- `force-for-plugin`: an install would change the session's prompt with no further act by the user, so the install report must say so.

Scope when picked up: research the upstream contract with `.agents/skills/claude-code-compat-research`, then install the styles as a component kind with the stage, commit, and unstage steps of the other kinds, and add a cucumber scenario for each rule.

## CCTOOLS-01: Pi tools for the Claude Code tools that Pi lacks

**Note 2026-12-26** (parity-ledger). `AskUserQuestion` is no loss for an agent, because Claude Code gives this tool to no subagent. The row is `agent.tool.AskUserQuestion`. It is proposed as not applicable, and the maintainer decides it under PLDG-09.

Noted 2026-12-14 (pi-code comparison; left out of the runtime-gaps milestone by the maintainer, who may take it up later). Claude Code plugins name tools that Pi does not have. Today each such name is dropped or never matches. This item is the work to register tools of our own and to use them for the coverage they unlock. The parity rule is parity with what Claude Code can do, not only with what the official plugins use.

What a missing tool costs today:

- **Agent grants:** `WebFetch`, `WebSearch`, `TodoWrite`, and `NotebookEdit` in an agent's `tools` are dropped, because Pi has no built-in tool for them (`docs/prd/parity-gaps-prd.md`, section 8.3). `AskUserQuestion` is dropped too, but no subagent of Claude Code gets it.
- **Hook matchers:** the hook table maps eight built-in tools (`domain/components/hook-tool-names.ts`). A hook whose matcher names `WebFetch`, `WebSearch`, `TodoWrite`, `NotebookEdit`, `AskUserQuestion`, `Skill`, or `ToolSearch` installs and never runs.
- **Skills on the model's path:** Claude Code's `Skill` tool expands a skill's arguments and context commands when the model starts it. Pi's skill path gives the model the raw file (SKILLMODEL-01). `pi-code` closes this with a `plugin_skill` tool (candidate PC-23).
- **`allowed-tools`, `disallowed-tools`, and skill or command bodies** that name one of these tools refer to nothing.

Candidate tools, each with its own decision:

- A skill tool that expands a plugin skill as the typed path does. It closes SKILLMODEL-01, and it changes how the model finds plugin skills, so weigh it against Pi's own skill listing.
- `TodoWrite`, and the task tools if the upstream contract ties them together. The parity-gaps PRD put the task tools out of scope as a rebuild of a subsystem.
- `WebFetch` and `WebSearch`. Each needs an NFR-5 decision row and a network caller that the rule pack admits.
- `AskUserQuestion`, on Pi's UI primitives, with a rule for a run that cannot ask.
- `NotebookEdit`.

Questions to settle first:

- Whether this extension registers the tools, or a companion extension does, as pi-subagents does for agents. A tool that every session sees changes sessions that use no plugin.
- Whether a tool is active always, or only while an installed plugin names it.
- The Claude Code name against Pi's naming: the tool's own name, and the name that hooks and grants see.

For each tool that lands: map it in both tool-name tables (the hook table and `TOOL_MAP` in `bridges/agents/convert.ts`), send the Claude-shaped `tool_input`, and add a scenario that fails without it. `pi-code` registers its own versions of these tools, and its `docs/` folder lists how each differs from Claude Code (`docs/competitive-analysis/pi-code.md`).

## ~~HOOKSRCLENIENT-01: keep a plugin usable when one hook source is malformed~~ -- CLOSED

**CLOSED 2026-12-30** The maintainer chose to retain refusal of malformed sources and entries under D-CPL6-02.

Noted 2026-12-14 (runtime-gaps, Phase 2, D-RG2-02). Claude Code 2.1.346 keeps a plugin `partly loaded` when one hook source is malformed: a named file that is missing, is not JSON, or lacks the `hooks` wrapper, or a path that leaves the plugin directory. It runs the hooks of the other sources. In an inline object, it ignores only the bad entry (a bad event value, an unknown event, an unknown hook type, or a matcher that is not a string) with a warning, and the plugin stays `enabled` (`docs/research/claude-hook-sources.md`, section 7). This extension makes such a plugin `unavailable {unsupported hooks}`, because corrupt data refuses the command, and an unknown inline event makes the plugin `partially-available`. A change would revisit D-RG2-02: it needs a way to report a partly loaded plugin that is still installable, which `info` does not show today.

**Measured 2026-12-23** (runtime-gaps, Claude Code 2.1.357). What one wrong hook entry does depends on its event ([the runs](../docs/research/claude-mcp-tool-hooks.md#a-wrong-entry-by-event)):

- On `PreToolUse`, `PermissionRequest` and `PreSkillShellCommand`, Claude Code does not load the plugin at all. None of its hooks runs, and its skills are gone.
- On every other event, Claude Code ignores that entry alone. The other hooks and the skills work. Here an entry that fails the hook schema, such as a `command` hook with no `command`, makes the whole plugin unavailable on every event. So this extension is stricter there.

Two of these wrong entries pass the hook schema here. One has a `timeout` that is not a number. The other is a `command` or `http` hook whose `onFailure` is an unknown word: Claude Code takes only `"continue"` and `"block"` there. This extension runs that second hook, and a failure of it blocks (D-RG17-13). On an `mcp_tool` hook, both programs read any other word as `"block"`.

## HOOKBAREFILE-01: refuse a `hooks/hooks.json` that is a bare event map

Noted 2026-12-14 (runtime-gaps, Phase 2, D-RG2-02). Claude Code 2.1.346 refuses a hooks file without the `hooks` wrapper, with ``Hook load failed: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both``, and the plugin is `partly loaded` (`docs/research/claude-hook-sources.md`, section 7). This extension still accepts a bare event map in `hooks/hooks.json` (`hooksCandidate` in `domain/components/hooks.ts`), and refuses it only in a file that a `plugin.json` path names. A change would revisit D-RG2-02. It can make an installed plugin unavailable, so it needs a migration note and a scenario.

## HOOKSRCSYMLINK-01: follow a symbolic link in a hooks path as Claude Code does

Noted 2026-12-14 (runtime-gaps, Phase 2, D-RG2-02). Claude Code 2.1.346 follows a symbolic link in a `plugin.json` hooks path. For a directory marketplace, its boundary is the marketplace directory, not the plugin root. For a git source, it keeps a link inside the plugin in its cache copy and leaves out a link that leaves the plugin (`docs/research/claude-hook-sources.md`, section 11). This extension refuses a hooks path with a link in any segment, also when the link points inside the plugin root, and the plugin is `unavailable` with `Path escapes plugin directory`. It needs the maintainer: following a link would relax D-14 (and the NFR-10 check of `assertPathInside`) for one component kind.

## HOOKSRCCASE-01: tell two spellings of one hooks file apart by file identity, not by path text

Noted 2026-12-15 (runtime-gaps, Phase 2, D-RG2-01, D-CF5-27). The hooks composer in `domain/hooks-composition.ts` decides that two `plugin.json` hooks paths name one file when their `path.resolve` strings are equal byte for byte, and it takes the D-CF5-27 skip of `hooks/hooks.json` by comparing the path as written. On a case-insensitive filesystem (the default on macOS and Windows), `./Extra.json` and `./extra.json` load one file twice, and `./Hooks/hooks.json` loads the standard file a second time. Its groups are then composed twice and listed twice on the `info` hooks line. The run-time dedupe (D-CF5-10) hides the doubled command handlers only. Claude Code decides "the same file" after it resolves the path (`.planning/milestones/runtime-gaps-phases/02-hook-sources/02-UPSTREAM-PROBE.md`, section 2). The fix compares a file identity, the `(dev, ino)` pair of `stat`, once containment has passed, for the loaded files and for the standard file; the lexical D-CF5-27 skip stays before containment, so a linked `hooks/hooks.json` keeps loading.

## ~~ENTRYSTRICTTYPE-01: refuse a marketplace entry whose `strict` is not a boolean~~ -- CLOSED

**CLOSED 2026-12-28** by D-CPL5-08. `entryFault` in `domain/components/plugin.ts` refuses such an entry with `malformed marketplace entry: strict: must be boolean`, and the other entries work. The outline "An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install" in `features/plugin/list.feature` pins it. Original report follows.

Noted 2026-12-14 (runtime-gaps, Phase 2, D-RG2-03). Claude Code 2.1.346 adds the marketplace and sets aside an entry whose `strict` is not a boolean, such as `"false"` or `0`. Its install fails with `This plugin's marketplace entry is invalid: strict: Invalid input: expected boolean, received string`, and `claude plugin validate` fails (`docs/research/claude-hook-sources.md`, section 11). This extension ignores such a value: `PLUGIN_ENTRY_SCHEMA` leaves `strict` out, so a bad value cannot make the whole `marketplace.json` invalid, and the resolver reads only the boolean `false`. A change would revisit D-RG2-03 and MM-2: it needs a per-entry refusal that leaves the other entries of the marketplace usable.

## HOOKSKIPIFMAP-01: the `skipIfMap` option of `parseHooksConfig` has no production caller

Noted 2026-12-15 (runtime-gaps, Phase 2, D-RG2-01). The `skipIfMap` option of `parseHooksConfig` in `domain/components/hooks.ts` skips the `if` predicate walk. Its only production caller was the entry-file module check in `domain/hooks-resolution.ts`, which the composed hooks removed, because no file that the entry names is read now. Tests in `test/domain/components/hooks.test.ts` still cover it, and fallow does not report an unused option. Remove the option and its test cases, or give it a caller.

## HOOKSTDLINKNOTE-01: `info` can quote the first characters of a file that `hooks/hooks.json` links to

Noted 2026-12-15 (runtime-gaps, Phase 2 security audit, D-RG2-01). The hooks composer in `domain/hooks-composition.ts` reads `hooks/hooks.json` through a symbolic link: its stat and read follow links, and only a `plugin.json` hooks path gets the `assertPathInside` walk at resolve time. The subtree walk that refuses a linked hooks file runs at stage time, which an unavailable plugin never reaches. Since the review fix that gives a malformed `hooks/hooks.json` a `note:` line on `info`, a plugin whose `hooks/hooks.json` links to a file that is not JSON makes `info` show the first characters of that file inside the JSON parser's message (`hooks.json is not valid JSON: Unexpected token 'S', "SECRETVALU"... is not valid JSON`). The install failure cause carried the same text before. Since D-CPL5-08 the rows of a refused install and of a skipped update show this line too. Decide whether the resolver refuses a linked standard file before it reads it (Claude Code follows the link, `HOOKSRCSYMLINK-01`), or whether the note leaves out the parser's quote of the file text.

## DISABLECAUSEPATH-01: redact absolute paths in the failed `disable` row and the transaction-failure rows

Noted 2026-12-15 (runtime-gaps, Phase 2 security audit). The failed `enable` row takes its cause through `installDisplayCause`, which runs `redactCauseChain`. The failed `disable` row and its typed result, and the transaction-failure row of both verbs in `orchestrators/plugin/enable-disable.ts`, still set `cause` with no path redaction. No path that a plugin author wrote reaches them, because the disable branch reads no hooks field and unstages by recorded names. A Node file system error (`EACCES: permission denied, unlink '<absolute path>'`), a `PathContainmentError`, a `SymlinkRefusedError`, or a workflow unstage reason can put an absolute path of the user's machine there. Route these rows through the same function, with a scenario. When that lands, give the function a name that does not say `install`.

## FORMESSAGESEP-01: `forMessage` does not escape the line and paragraph separators

Noted 2026-12-15 (runtime-gaps, Phase 2 security audit). `forMessage` in `domain/workflow-script.ts` escapes the Unicode categories Cc and Cf. U+2028 and U+2029 are in Zl and Zp, so a hook event name, a matcher, a hooks path, a skill path, or a workflow file name that holds one reaches a note unescaped. Whether that breaks a line depends on the terminal and on the reader of the JSON result. Add `\p{Zl}\p{Zp}` to the pattern and cover it in the function's own test. The function has callers in the workflow, skill, and hook code, so check each pinned text.

## HKMS-02: refresh the table of Claude Code model names when Claude Code adds a model

Noted 2026-12-15 (runtime-gaps, Phase 3, D-RG3-01). The `PostModelSwitch` matcher reads Claude Code's name of the new model from a closed table of 30 names, pinned to Claude Code 2.1.358 (D-CPL4-06; `CLAUDE_MODEL_NAMES` in `domain/components/hooks/claude-model-names.ts`). A Claude model that a later Claude Code adds has no name here, so a switch to it runs every `PostModelSwitch` hook, where Claude Code runs only the hooks whose matcher selects its name. The fold that derives a name from a Pi id comes from 289 probed ids, because the binary does not show the algorithm. When Claude Code adds a model name, probe the new ids as `docs/research/claude-model-switch-hooks.md` describes, add the names in their family order, and add each probed id to the appendix of that file and to the unit cases in `test/domain/components/hooks/claude-model-names.test.ts`.

## IMPORTHOOKREASON-01: import's install row carries no hook type or matcher mismatch

Noted 2026-12-15 (runtime-gaps, Phase 3, D-RG1-02, D-RG3-02). When `/claude:plugin import` installs a plugin that it did not have, its row (`installedRow` in `orchestrators/import/execute.ts`, through the `case "installed"` push of the install outcome) carries no `{hook type mismatch}` and no `{hook matcher mismatch}`. Import's enable row carries both, through `enableDegradation`, and so does the row of a standalone install. The install outcome that import receives does not pass the two signals on, and the row also carries no `{orphan rewake}`. `docs/hooks-compatibility.md` and D-RG1-02 name this as a known limit. The fix passes the install outcome's hook signals into the plugin row of import, as the enable row does, with a scenario that imports a plugin with a `prompt` hook on `SessionStart` and one with a `PostModelSwitch` matcher `opus`.

## HOOKMATCHRUN-01: hook matchers run with no time limit, and a matcher that throws fails the whole event

Noted 2026-12-15 (runtime-gaps, Phase 3, security audit T-03-27, D-RG3-01). At dispatch, the bridge tests each hook's regular-expression matcher on Pi's main thread with no time limit (`matcherFiresOnToolEvent` and `matcherFiresOnCommandName`, through `matchingHooks` in `bridges/hooks/dispatch.ts`). This covers the matchers of every event. A pattern that backtracks without end holds Pi there: the security audit measured 39 seconds for `(.*.*)*X` against `claude-sonnet-4`. A pattern that compiles but throws when it is first tested, such as a literal of about 50,000 characters ("Regular expression too large") or 30,000 back-references, makes the `matchingHooks` filter throw. What happens next depends on the event:

- A model switch to a named model: the run rejects. The `.catch` in `startSwitchRun` (`bridges/hooks/model-switch.ts`) writes one debug line, and no `PostModelSwitch` hook of that switch runs, from any plugin. A switch to a model with no name tests no matcher.
- `PreToolUse`: the `tool_call` handler rejects. Pi's `emitToolCall` does not catch it, so the agent loop turns it into an error result, and every tool call fails with the regular-expression error while the matcher is routed.
- `PostToolUse` and `PostToolUseFailure`: Pi's `emitToolResult` catches the rejection and reports an extension error. The result stays as it was, and no hook of that event runs for the call.

Install no longer fails on such a pattern (T-03-27), so a plugin can bring one in. The fix gives the shared match one bounded path that never throws: for example, the per-plugin `node:vm` run of `matchersMatchingNoModelName`, with a time limit and a catch for each pattern. A matcher whose test passes the limit or throws then counts as not matching, and the other hooks of the event still run. Add unit cases for each event kind with a pattern that never ends and one that throws, and a scenario in which a plugin with such a `PreToolUse` matcher leaves the tool calls of the session working.

Noted again 2026-12-16 (runtime-gaps, Phase 4, D-RG4-01, D-RG4-05). An `Agent` call now tests each regular-expression tool matcher against two names, `Agent` and `Task`, and the two subagent events test theirs against the agent name. So the unbounded test also runs at each subagent start and stop, and the fix covers those paths too.

Noted again 2026-12-28 (plugin-options, Phase 5, security audit T-05-72). A pattern is now tested against each `-` and `_` spelling of the name of an MCP tool that Pi's built-in MCP or a server in memory gives, up to about 96 names. That multiplies the time of a slow pattern.

## SAGAP-01: a capability ceiling keeps the hooks out of a foreground child, and the registry key is undocumented

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). A foreground child runs in the parent Pi process and loads no ambient extension, this one included. Until 2026-12-24, no plugin hook ran in it, and the main session only observed its `SubagentStart` and `SubagentStop`.

Built 2026-12-24 (D-FCH-01 to D-FCH-04): this extension puts its file `child-hooks.ts` into pi-subagents' registry of required child extensions, so the hooks run in the child itself, with start context, a `SubagentStop` block and the tool hooks. The earlier request for a child marker is not needed any more. Two things stay open:

- A child under a capability ceiling with `denyExtensions` cannot load the file, and pi-subagents refuses the launch while the file is registered. So this extension takes the file out, and the child runs no tool hook. The main session observes its start and its end. Only a program that embeds Pi, or another extension, can set such a ceiling.
- The registry is under the key `Symbol.for("pi-subagents.required-child-extensions.v1")` of `globalThis`. pi-subagents documents only its function, which this project cannot import, and that function takes one registration for each session. If a later release moves the registry, the hooks no longer run in these children, and the main session observes them. `test/integration/required-child-extension-conformance.test.ts` checks the shape, also in the weekly canary run.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-hook-lifecycle.md)):

> Could the registry of required child extensions get a documented and stable entry point that an extension can use without an import, and that takes the entries of more than one host for a session? And under a capability ceiling that denies extensions, could a host's required entry stay, or could the launch go on and report that the entry did not load?

It would make the way into these children safe against a change in pi-subagents, and it would let a guard run in a child under a ceiling.

Drafted only; nothing sent (D-RG-02).

The part of this entry about a skill's `disallowed-tools` moved to FGCHILDLIMIT-01.

## SAGAP-02: a workflow child's end carries no text or error, and not every end is reported

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). pi-subagents gives the parent no start or end event for each child of a workflow. The bridge starts an in-process child at the first live update that shows it running. A child that ends before any update shows it running starts at the first update that shows its end, just before its end event, when its `subagent_launch` call passed; under a tool allowlist without `subagent_launch` it runs neither event (SAGAP-07). The bridge ends an in-process child at the first live update of the workflow call that shows its end state. That update holds neither the child's final text nor its error, so the bridge reads both from the end of the child's session file, and a last line over 1 MiB gives no text. A started child whose end no update reports, and that has no matching entry in the workflow's result, gets neither `SubagentStop` nor `StopFailure`. A failed workflow's result lists no child.

Updated 2026-12-24 (D-FCH-04): a workflow child in Pi's own process now runs its own start and end, with its own text or error. So this request only serves a child that the main session still observes, such as one under a ceiling that denies extensions or one whose hooks could not start.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-child-lifecycle-events.md)):

> Workflow children pass `subagent_launch` before they start, and a live update of the workflow call shows when an in-process child ends. But that update holds neither the child's final output nor its error, and a child whose end no update shows has no end signal at all. Could pi-subagents emit one end event per workflow child with its session file, final output, and error?

It would unblock an end event for every observed workflow child, with `last_assistant_message` and the error, with no read of the child's session file.

Drafted only; nothing sent (D-RG-02).

## SAGAP-03: a workflow that a background child starts asks for no approval of its children

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). pi-subagents' runners do not register `subagent_launch`, so a workflow that a background child starts runs its children with no approval call. No `Agent` guard sees those children or can stop them.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-launch-approval.md)):

> Workflow children started by a background child skip the `subagent_launch` approval because runners do not register it. Could runners make the same approval call, so permission extensions see every child?

It would unblock an `Agent` guard for every workflow child, also in a runner.

Drafted only; nothing sent (D-RG-02).

## SAGAP-04: a delegation names no child session

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). A delegation through `prompt-template:subagent:request` makes no tool call. Its start event and its updates name no child session, so the main session runs neither subagent event for a foreground delegation child. Its background children run their own.

Updated 2026-12-24 (D-FCH-01, D-FCH-04): the child of a foreground delegation loads the hooks of the main session and runs its own two events, as long as an earlier `subagent` call, a fork, an agent check or the load offered them. This was read in the code and not run for another extension's delegation. So the request only serves a delegation child that does not run its own hooks.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-child-lifecycle-events.md)):

> `prompt-template:subagent:started` and its updates name no child session. Could they carry the agent name and the child's session file?

It would unblock `SubagentStart` and `SubagentStop` for a foreground delegation child whose own hooks do not run.

Drafted only; nothing sent (D-RG-02).

## SAGAP-05: a background launch names no child id

**Note 2026-12-26** (parity-ledger). The request is not needed for the id. The `tool_call` handler can add an id of this extension to `extensionBindings` of the launch, and the child and the `PostToolUse` hook then use it. pi-subagents 0.91.0 also reports the usage of a finished child. The rows are `hook.input.PostToolUse.tool_response.Agent.agentId` and `hook.input.PostToolUse.tool_response.Agent.usage`, and their requirement is PHIO-02.

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). The launch result and `subagent:async-started` carry the run id but not the child's session id, so the `tool_response` of a background `Agent` launch has no `agentId`, where Claude Code sends the id that its `SubagentStart` and `SubagentStop` also carry.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-child-lifecycle-events.md)):

> `subagent:async-started` and the launch result carry the run id but not the child's session id. Could they carry it, so a launch result can name the child?

It would give the response of a background launch an `agentId` without an id of our own.

Drafted only; nothing sent (D-RG-02).

## SAGAP-06: a foreground child moved to the background ends with no signal

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). When pi-subagents detaches a foreground child, the parent gets no end of it, so the child runs no `SubagentStop` and no `StopFailure`.

Corrected 2026-12-23 (runtime-gaps, Phase 17). pi-subagents 0.89.2 does have a signal for this end. When a detached single child ends, its code emits `subagent:foreground-complete` on `pi.events` with the run id, the agent, the end state, the session file and a summary text (`src/runs/foreground/subagent-executor.js`). The closed entry SAEVT-01 names the same event. The documents of pi-subagents do not, and this extension does not listen to it, so the child still runs no end event here. This was read in the code and not run. The first step is work of this project: listen to that event and run the child's end hooks. The request asks pi-subagents to document the event.

Updated 2026-12-24 (D-FCH-04): a child that runs its own hooks keeps them when it moves to the background, and it runs its own end there. The scenario "A waiting fork that the user detaches goes on under its limits and runs its own end hooks" in `features/skill/fork.feature` shows it for a fork. For another child it was read in the code and not run. So the event only matters for a child that the main session observes, and the first step above has little value now.

Updated 2026-12-25 (D-CPR-03): the documents of pi-subagents 0.91.0 name the event (`docs/observability.md`), so the first half of the request below is met.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-child-lifecycle-events.md)):

> When a foreground child that moved to the background ends, `subagent:foreground-complete` tells the parent, but no document names this event. Could it become part of the documented events, with the final text and the error in separate fields and the id of the tool call that started the child?

It would give the end event of an observed child that moves to the background a documented source.

Drafted only; nothing sent (D-RG-02).

## SAGAP-07: workflow children start with no approval call under a tool allowlist without `subagent_launch`

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-02, D-RG4-04). `approveWorkflowChildLaunch` (pi-subagents 0.89.2 `src/extension/subagent-launch-tool.js`) returns at once, with no tool call, when the session's tools do not hold `subagent_launch` or when a start has no tool call behind it. A tool allowlist that leaves `subagent_launch` out unregisters it, so no `Agent` guard sees a workflow, `tasks`, or `chain` child. The user's remedy is to list `subagent_launch` next to `subagent`. The same holds for a start from a schedule tick, an automatic resume, or RPC, which the allowlist remedy does not reach. A single child that RPC `spawn`, `/run`, `/prompt-workflow`, or a `prompt-template:subagent:request` delegation starts has no tool call either, so no `Agent` guard sees it. A single `subagent` call keeps its guard either way.

Updated 2026-12-24 (D-FCH-01): the guard on the start is still missing. But the child's own tool calls now run the plugin's hooks, in Pi's own process as in a runner, so a guard on `Bash` or `Write` sees them. The only children that escape it are those that run no hooks of their own.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-launch-approval.md)):

> When `subagent_launch` is not among the session's tools, or a start has no tool call behind it (a schedule tick, an automatic resume, or RPC), `approveWorkflowChildLaunch` approves every workflow child with no tool call, so no extension can see or refuse it. Could pi-subagents offer each such start to extensions in another way, for example as an approval event on `pi.events` that a handler can refuse or rewrite, as a `subagent_launch` handler can?

It would unblock an `Agent` guard for every workflow child, whatever the allowlist and whatever starts it.

Drafted only; nothing sent (D-RG-02).

## TUIQUIET-01: the background update scenario reads the git requests before the second one arrives

Noted 2026-12-16. Not from this milestone. The cucumber step "the tui session reports no notice" (`features/step_definitions/marketplace/background-update.steps.ts`) takes 2 seconds with no terminal output as the end of the background update. The next step, "the git host receives these requests:", reads the request list at once. On a busy machine, the second `ls-remote` request of the pass can come later. So "The background update of a private GitHub marketplace with no stored credential shows no notice and asks for nothing" failed once on 2026-12-16 with one request of two. It passed three times alone. The fix waits for the expected number of requests, or for the git host to settle, before it compares.

## ~~STOPFAILTYPE-01: an HTTP 400 gives `StopFailure` the type `invalid_request` where Claude Code gives `unknown`~~ -- CLOSED

Closed 2026-12-24 by D-RG17-14.

Noted 2026-12-16 (runtime-gaps, Phase 4, probes p14 to p17 in `04-UPSTREAM-PROBE.md`). Claude Code 2.1.347 gave `error: "unknown"` for an HTTP 400 with the body form of the Anthropic API and the message `probe stub error`, in a main session and in a subagent. `classifyStopFailure` (`bridges/hooks/payloads/stop-failure.ts`) gives `invalid_request` for every message that holds `400`, so a hook with the matcher `invalid_request` runs here and not there, and a hook with the matcher `unknown` the other way round. The difference is older than this milestone: D-88-02 set the table, and D-BG-304 pinned `Invalid request (400)`. The probe covers one message. Before a change, find in the Claude Code binary which 400 responses get `invalid_request`, then amend D-88-02 and D-BG-304.

## ~~WFBGCHILD-01: an in-process child of a background workflow runs no subagent event~~ -- CLOSED

**CLOSED 2026-12-16** by commit e704d23e (HEVT-07, D-RG4-04). The main session follows a background workflow call of pi-subagents' own tool through the run's `status.json`, read every half second by `bridges/hooks/workflow-status.ts`, and runs `SubagentStart` and `SubagentStop` or `StopFailure` once for each child that runs in pi's own process, as an observer. The hooks can run up to half a second after the child's start or end, and their outputs do not reach the child (SAGAP-01). The scenario "Each in-process child of a background workflow runs SubagentStart and then SubagentStop once" in `features/plugin/subagent-child.feature` pins the two events. Since 2026-12-24 such a child runs them itself, and the main session runs them only for a child without a mark (D-FCH-04). Original report follows.

Noted 2026-12-16 (runtime-gaps, Phase 4, D-RG4-04). A background workflow whose children run in pi's own process (`asyncByDefault` set to `false`, and a workflow call with `async: true`) runs neither `SubagentStart` nor `SubagentStop` for them. The bridge follows the live updates of the workflow call, and those stop at the call's result. This is our gap and not one of pi-subagents: 0.89.2 emits `subagent:child-status` with the child's key, agent, and run id when the child starts (`docs/observability.md`, `src/runs/foreground/subagent-executor.js`), and it keeps the end in the status file of the workflow run. The event is a hint that can repeat, and it reports no normal end, so the bridge would have to read the status file. The default setup is not affected: there the children run in runners and run their own events. The `Agent` guard sees these children.

## SKEFFCHILD-01: a child started during a skill's run does not get the skill's effort

**Note 2026-12-26** (parity-ledger). The main session can tell whether an agent sets an effort, because this extension writes the agent file. So the effort can reach the child. The row is `skill.behavior.effort-reaches-a-child`, and its requirement is PSKL-02.

Noted 2026-12-17 (runtime-gaps, Phase 5, ruling R11, D-RG5-07). This is our own open item, not a request to pi-subagents. In Claude Code 2.1.347, an `Agent` child that a skill starts runs at the skill's effort when the agent sets no effort of its own (probe run c7 in `docs/research/claude-skill-run-settings.md`). In Pi, no child gets the skill's effort: a background child, a foreground child, and a workflow child all run at their own level. The reason (R11): a child must take the skill's effort only when its agent sets none, and a child session does not show whether its thinking level came from its agent or from a default. The main session can answer that for each agent whose file this extension wrote. The limits of `disallowed-tools` do reach a background child (D-RG5-07). Candidate direction: pass the run's effort beside the limits, together with the fact that the agent sets no thinking level.

## FGCHILDHOOK-01: a child in Pi's own process has no plugin MCP tool

Noted 2026-12-17 (runtime-gaps, Phase 6, D-RG6-03, D-RG6-04). This is our own open item, not a request to pi-subagents.

The hooks part is built (2026-12-24, D-RG17-16, D-FCH-01 to D-FCH-05). A child that pi-subagents runs in Pi's own process, a waiting fork included, runs the plugin's tool hooks with its own identity, gets the context of `SubagentStart`, and goes on after a `SubagentStop` block.

What stays open is the plugin's MCP tools. Claude Code offers them in a forked skill. Here pi-mcp-adapter loads in no foreground child. Candidate direction for Pi's built-in MCP: `docs/agents.md` of pi-subagents 0.89.2 says that a foreground child gets the MCP servers that its required child extensions register. So `child-hooks.ts` could register the plugin's servers in the child. Nobody has tried it. It needs an answer to three questions: which servers the child's agent asked for, whether a second connection for each child is acceptable, and how the tool limits of a fork see these tools.

## FGCHILDLIMIT-01: a skill's `disallowed-tools` do not reach a subagent in Pi's own process that is no fork

Noted 2026-12-17 (runtime-gaps, Phase 5, D-RG5-07), an entry of its own since 2026-12-24. This is our own open item, not a request to pi-subagents. While a skill or command with `disallowed-tools` runs, the model can start a subagent. When that child runs in Pi's own process, as a foreground child or as an in-process child of a workflow, nothing judges its tool calls against the limits. The maintainer confirmed this state on 2026-12-24. An `Agent` or `Task` limit still refuses the call that starts the child. A background child gets the limits through `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, and a waiting fork's child judges them itself.

The entry that was proposed for this exists now: `child-hooks.ts` loads in each such child (D-FCH-01). It checks no limit. Candidate direction: the main session's offer also holds the limits of the open run, and the entry checks each call before the hooks and once more after them, as `fork-child.ts` does (D-FCH-03). A check that cannot read the limits must refuse the call (T-06-12), and the entry must still never end a launch.

## FGCHILDCOPY-01: a child whose agent lists this extension loads a second copy of all of it in Pi's own process

Noted 2026-12-24 (D-FCH-02). An agent file can name this package under `extensions`. A foreground child of that agent then loads a second copy of the whole extension in Pi's own process, where pi-subagents sets no child marker. So the copy takes itself for a main session. The following was read in the code and is older than the hooks of these children:

- It sets the session variables of Pi's process, such as `CLAUDE_SESSION_ID`, to the id of the child.
- It removes `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, the tool limits of the main session's open run, from the environment. A background child that starts later gets no limits.
- It takes the running async hooks of the main session for orphans of an earlier load and stops them. It can do this on Linux only.
- It can rewrite the MCP grants in the files of installed agents.

The variable for the models of agents is no part of this harm: each main session keeps its own model (limit (g) of D-CPL4-09).

D-FCH-02 only keeps the copy away from the hooks of other children, and the scenario "A subagent whose agent lists this extension leaves the hooks of the next subagent alone" in `features/hook/foreground-children.feature` proves it. The user's remedy is to take this extension out of the agent file, because the hooks run without it.

Candidate direction: when another load of this extension has an open session in the same process, a new load leaves the environment, the process tables and the agent files alone. The slot of the offer already shows such a session.

## FGCHILDRETRY-01: a retry of pi-subagents runs `SubagentStart` twice for one call

Noted 2026-12-24 (D-FCH-04, finding IN-01 of the code review). When the provider ends a foreground child's run after a compaction, pi-subagents 0.89.2 can start the child again on the same session file within one `subagent` call (`runSync` in `src/runs/foreground/execution.js`). The entry then loads again, and `forgetFormerLoad` in `bridges/hooks/child-lane.ts` drops the report of the first attempt. So the child runs `SubagentStart` a second time with the same `agent_id`. If the first attempt ended with an error, its `StopFailure` ran too. This was read in the code and not run. `docs/hooks-compatibility.md` names it.

The child cannot tell such a retry from a resume of the same session, where a second start is right. A fix needs a sign of the running tool call, for example from the main session, which knows the call.

**When to pick up:** when a user reports a hook that ran twice, or with the next change to the reports of the children.

## FGCHILDCOST-01: the cost of a foreground child's prompt hooks shows in no total that the user sees

Noted 2026-12-24 (D-FCH-02, D-RG12-03, finding IN-02 of the code review). A prompt hook records its usage in the session where it runs. In a foreground child that is the child's own session. pi-subagents adds up only the usage of the child's assistant messages. So neither the footer of the main session nor the result of the subagent holds this cost. This was read in the code and not run. `docs/hooks-compatibility.md` names it.

Candidate direction: record the usage in the main session, which already shows the notices of the child (`runtime.host` in `bridges/hooks/runtime.ts`). That changes D-RG12-03 and needs a decision, because the usage of a background child also stays in its own session.

## AGTWORKTREE-01: `isolation: worktree` of a plugin agent has no effect

Noted 2026-12-24 (runtime-gaps review, D-RG15-04). The maintainer keeps the field ignored for now and wants this examined later. Claude Code runs such an agent in a git worktree of its own, also when the project has uncommitted changes. pi-subagents ignores the field in an agent file, and a call with `worktree: true` is refused while the project has uncommitted changes.

What was found, in pi-subagents 0.89.2 and in the source of 0.91.0:

- The refusal is one `git status` check in `probeWorktreeSource` (`src/runs/shared/worktree.ts`). With the check off in a scratch copy of 0.89.2, `createWorktrees` started from the commit with untracked, modified and staged files. The child's patch held only the child's work and applied to the project, and the project's own changes stayed. This called the worktree functions directly. No real child ran.
- The check also refuses a call that names its own `baseRef`. It does prevent one surprise: a child that does not see the uncommitted changes and does not say so.
- `VISION.md` of pi-subagents refuses a second path to an outcome that one ordinary action already gives, and the refusal names that action: commit or stash. The best argument against it is that one memory note of an agent blocks that agent's next run. A search on 2026-12-24 found no issue that asks to relax the check. Their #3277 improved the message and kept the refusal.

Candidate directions:

1. Two separate changes to pi-subagents: first an option that starts with uncommitted changes and says so in the result, then a field in the agent file that also covers the children of a workflow. The [draft](upstream/pi-subagents-agent-worktree-default.md) asks for both. This extension can pass `baseRef` for Claude Code's base, the default branch of `origin`. One difference stays: pi-subagents returns a patch, and keeps the branch only when the child commits.
2. This extension makes the worktree and sets the child's `cwd` to it. That could match the branch and the base with no change to pi-subagents. It needs a decision about NFR-10, because it writes outside the allowed roots, and it needs its own cleanup. It misses the children of a workflow. Not probed.

Recommended on 2026-12-24: direction 1, with the field ignored until both changes ship. Nothing was sent (D-RG-02).

## SAGAP-08: an RPC spawn always wakes the model at its end

Noted 2026-12-17 (runtime-gaps, Phase 6, D-RG6-02). A background child that RPC `spawn` starts loads the whole extension, so its plugin hooks and plugin MCP tools work. But its end always sends pi-subagents' completion notice, which starts a model turn. No `spawn` option turns that off (research run full, pi-subagents 0.89.2 `src/runs/background/notify.js:792`). So a waiting fork cannot run in such a child, and it runs in a delegation child instead, which loads only the child entry (FGCHILDHOOK-01).

Updated 2026-12-24 (D-FCH-03): the plugin hooks now run in a delegation child too. What a runner child would add for a waiting fork is the plugin's MCP tools.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-background-wake.md)):

> An RPC `spawn` always ends with a completion notice that starts a turn of the parent's model. Could `spawn` take an option that delivers no notice, so that the caller waits for `subagent:async-complete` itself? An extension could then wait for a child that loads the ambient extensions.

It would unblock a waiting fork in a runner child, with the plugin's MCP tools, as Claude Code runs it.

Drafted only; nothing sent (D-RG-02).

## SAGAP-09: one runtime agent whose name collides with an agent file stops every launch

Noted 2026-12-17 (runtime-gaps, Phase 6, D-RG6-03). A runtime agent named like one of the user's agent files, such as `Explore`, made every later launch fail, a launch of `delegate` too: `Runtime agent 'Explore' collides with configured agent 'Explore' on name or alias 'Explore'.` The registration still answered `ok: true` (research run collide, answer R-Q6). So this extension gives each fork's agent a name of its own, Claude Code's name followed by `-fork-<id>` (the T-06-09 mitigation), and a user's override of the original agent does not apply to a fork.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-runtime-agent-collision.md)):

> When a runtime agent's name or alias collides with a configured agent, every later launch fails, also a launch of another agent. Could a collision fail only the launches of that name, or could the registration refuse the agent with a reason?

It would unblock the registration of `Explore` and `Plan` under their own names, so a child's prompt shows Claude Code's agent name.

Drafted only; nothing sent (D-RG-02).

## SAGAP-10: a `SubagentStop` hook that takes longer than one second loses its block

Noted 2026-12-24 (D-FCH-04). pi-subagents ends a child that does not settle within one second after its last answer (`FINAL_STOP_GRACE_MS` in 0.89.2, `src/runs/foreground/execution.js` and `src/runs/background/run-child-session.js`). Pi runs the `SubagentStop` hooks in this time. In a run of 2026-12-24, a hook that waited two seconds and then blocked lost its block, in a foreground child and in a background child. The child took no second turn, and pi-subagents reported a success. With a wait of a tenth of a second, the foreground child got the feedback and answered again ([evidence](../docs/research/claude-subagent-hooks.md#extensions-and-the-end-of-a-child)). In Claude Code the hook has its full timeout.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-hook-lifecycle.md)):

> pi-subagents aborts a child one second after its last answer, while a handler of `agent_before_settle` can still run and ask for another turn. Could the final step wait for the handlers of `agent_before_settle` before the one second starts?

It would unblock a `SubagentStop` hook of any length in both kinds of child, for example one that runs a test suite.

This project could also make a fix alone: run the `SubagentStop` hooks when the child's last message ends, before pi-subagents starts to count, and hand their answer to Pi at the settle. Nobody has tried it. It must not run the hooks for a message that is not the last one.

Drafted only; nothing sent (D-RG-02).

## SAGAP-11: a background run takes the text `{previous}` out of a single task

Noted 2026-12-26 (plugin-options, Phase 2, D-PO2-02). The background runner of pi-subagents replaces each `{previous}` in a task with the output of an earlier step (`src/runs/background/subagent-runner.js` in 0.91.0). It also does this for a run with one step, where that output is empty, so the text disappears. `{task}`, `{chain_dir}`, and `{outputs.x}` stay. A background fork of this extension therefore sends a text that gives `{previous}` after that pass (`orchestrators/fork/run-fork.ts`), and a scenario with a real child in `features/skill/fork.feature` checks it. A change of that pass breaks the workaround, and that scenario then fails.

Drafted request to pi-subagents ([draft](upstream/pi-subagents-previous-in-single-tasks.md)):

> The background runner replaces `{previous}` in the task of a run with one step too, and the text disappears, because there is no earlier output. Could a run with one step keep its task as it is?

It would unblock a background fork that sends its task unchanged.

Drafted only; nothing sent (D-RG-02).

## FORKPLACEHOLDER-01: a background fork could send a placeholder task that only this extension fills in

Noted 2026-12-17 (runtime-gaps, Phase 6, D-RG6-04). This is our own open item, not a request to pi-subagents. Today a background fork sends the skill's body as the child's task. When the whole extension does not load in the child, the child entry `fork-child.ts` refuses every tool call of a limited fork until the extension marks that it judges the child. Two cases still let a limited fork run with no limits: a capability ceiling of pi-subagents with `denyExtensions: true`, which removes every extension from the child, the entry included (T-06-42), and an entry file that fails to load, which pi-subagents skips with no error. Candidate direction: the fork sends a placeholder task, and only this extension in the child swaps in the skill's body. A child without the extension then never gets the body, so both cases close by construction. It was not built in this phase, and no lane for the swap was probed.

## ARGQUOTE-01: an unclosed quote on a command line is not reported

Noted 2026-12-15 (plugin-search, review of the decision log, P2-DC-46). The splitter that every `/claude:plugin` command shares (`edge/args.ts`) reads `'` and `"` as quotes and does not report a quote that is left open. So `search don't` searches for `dont`, and `search it's broken` searches for the one term `its broken`. The user gets "nothing matched" and no error. The same holds for every other command that takes free text. The work: a usage error for an unclosed quote, in all commands, with a scenario that fails without the change. Check first what Claude Code does with an unclosed quote in a `/plugin` argument.

## ATOMICTMP-01: a planted link at a temporary name sends an atomic write outside the scope

Noted 2026-12-16 (plugin-search, security audit of the status cache). `atomicWriteJson`, `atomicWriteText`, and the two rollback paths write through a temporary file whose name can be computed, and the open follows a link. `.planning/codebase/CONCERNS.md` has the cause, the files, and the fix ("The temporary name of an atomic write can be computed"). The status cache is fixed. The work: a random name opened with `wx` for the other files, with a test that plants links at the old names.

## ~~CATALOGCTRL-01: catalog text reaches the terminal with its control characters~~ -- CLOSED

**CLOSED 2026-12-28** by D-CPL5-05. The terminal and JSON output show catalog text on one plain line. The scenario "Pi's terminal shows author text with escape sequences and line breaks as one plain line" in `features/plugin/list.feature` keeps a fake installed row inside the description. Original report follows.

Noted 2026-12-15 (plugin-search, review of the decision log, P2-DC-16). `list`, `search`, `info`, and the browser print a plugin's name, description, and other catalog text as the catalog gives it. A catalog from a third party can hold terminal escape sequences, and they reach the terminal. The gap is older than `search`. The work: remove or show the C0, C1, and bidi control characters of every catalog string in one place before it is printed, for all commands, with a scenario for an escape sequence in a description.

## DISPLAYNAME-01: rows do not show a plugin's display name

Noted 2026-12-15 (plugin-search, D-PS-11). `search` matches a term against the `displayName` of a catalog entry, as the filter of Claude Code's `/plugin` panel does, but no row shows that name, so a plugin can match a term that its row does not hold. Claude Code 2.1.322 declares `displayName` in the plugin manifest as the "Human-readable name shown in UI" that "falls back to `name` when omitted", and its title function reads the manifest's `displayName` for a loaded plugin and the entry's own for any other (read from the 2.1.322 binary on 2026-12-15). On 2026-12-15, 15 of the 316 entries of `claude-plugins-official` had one. `search` reads the catalog entry only, so it does not match a display name that only the `plugin.json` of an installed plugin holds. The work: decide where `search`, `list`, `info`, and the browser show the display name, keep the row grammar (`<glyph> <name> [scope] (status) {reason}`) parseable, and decide whether a search also reads an installed plugin's own `displayName`.

## ~~ENTRYSTUB-01: one bad field in a catalog entry fails the whole catalog~~ -- CLOSED

**CLOSED 2026-12-28** by D-CPL5-08. `refuseFaultyEntries` in `domain/manifest.ts` puts a stub in the place of an entry with a field of a wrong type and drops one with no name. An installed plugin whose entry is refused keeps its dependencies: `dependency-index.ts` reads them from the installed copy, and from the entry when the copy has no `plugin.json`. The scenarios "An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install" in `features/plugin/list.feature` and "Pruning keeps the dependency of an installed plugin whose marketplace entry turned invalid" in `features/plugin/prune.feature` pin it. An item that is no object, or one whose `name` is no text, still refuses the catalog. Original report follows.

Noted 2026-12-15 (plugin-search, P5-DC-07). Claude Code 2.1.322 parses each catalog entry alone: an entry that has a name and does not parse becomes an entry with an unsupported source, an entry with no name is dropped, and the other entries load (`Hf` in the binary). This extension does that only for a `dependencies` value that does not parse (`domain/manifest.ts::normalizeDependencyEntries`). A `description`, `version`, `defaultEnabled`, or `name` of another type fails the catalog in every command, and a `displayName` that is not text is ignored. The work: set aside every entry that does not parse. Keep the dependencies of an installed plugin whose entry is set aside: in the first try for `displayName`, the dependents index read such a plugin as one with no dependencies, and prune removed a dependency in use (`dependency-index.ts`, `dependency-declaration-read.ts`; reproduced in the second code review of Phase 5).

## RECONUI-01: fine-grained reconciliation of installed plugins and configuration

Noted 2026-12-20 during the [plugin browser prototype](spikes/029-plugin-browser-terminal/README.md) review.

When a shared project configuration changes, let users review each difference
and decide whether to adopt it. For example, if a teammate removes a plugin,
offer to uninstall it or keep it in the project's Local configuration
(`.pi/claude-plugins.local.json`). Preserve the marketplace declaration if the
plugin needs it. Leave the shared configuration unchanged.

Distinguish deferring a change from keeping a local preference. A deferred
change stays pending. A saved local preference must survive the next Apply
and reload without prompting again. Cover additions, removals and enablement,
including dependencies and the effect of Autoapply. Decide how to handle
choices the current configuration format cannot express.

Today `apply` reconciles a whole scope or both scopes. Until the planner
and the command support these choices, Pending shows a read-only plan.

## ~~AAPINHERIT-01: support `on`, `off` and `inherit` in Autoapply~~ -- CLOSED

Closed 2026-12-31. [Phase 7](milestones/plugin-browser-tui-phases/07-pending-and-autoapply/07-VERIFICATION.md) verified the four Settings cells, the typed command, scoped writes and effective values.

Noted 2026-12-20 during the [Autoapply matrix review](sketches/MANIFEST.md) (TUI-S116).

Extend `/claude:plugin autoapply [on|off|inherit] [--scope user|project] [--local]`
so the browser can restore inheritance in any of the four configuration files.
Keep `on` and `off` as explicit boolean values. With `inherit`, remove only
the `autoapply` key from the selected file. If the key is already absent,
leave the file alone. With no value, continue to show the settings.

Report the effective value and its source using the existing precedence
and project trust rules. For example, if User Base is On and Project Local
is Off, clearing Project Local restores On when the other files inherit.
If all four files inherit, the default is Off.

## NESTEDROOT-01: a user root inside the project's extension root

Noted 2026-12-18 (scope-isolation, D-SI-01). The Pi agent folder can sit inside `<cwd>/.pi/pi-claude-marketplace/`, the project's extension root, for example through `PI_CODING_AGENT_DIR`. The two scope roots are then two folders and not one store, so the scope-roots check answers `distinct` and lets every command through, and a project `reset` deletes the extension root with the user scope inside it. Claude Code 2.1.352 does nothing here: it has no alias guard at all (`.planning/phases/01-identical-scope-roots/01-UPSTREAM.md`). The work: decide whether the check also refuses a user root inside the project's extension root, and test it with a nested agent folder.

## HOSTCHECK-01: checks that need another system or a real account

Noted 2026-12-22, from the open entries of `.planning/WINDOWS.md`, which are waived to this entry. Automated tests with stand-ins cover each behavior, so nothing here is a known defect. Each check was put off to the pull request of the system-git milestone (#342), which merged without a record that anyone ran it.

Windows, with Git for Windows:

- The git process module: the message for a missing git, the lookup rules, no credential window, no console window, and no process left after a helper hangs. Run the same check on macOS (WINDOWS #120).
- The neutral directory, `GIT_ALLOW_PROTOCOL`, and the lookup when a real path cannot be read (WINDOWS #121).
- Symbolic links in a copy of an old clone, where `core.symlinks` is unset (WINDOWS #122).
- A marketplace checkout or a plugin mirror that another process holds open (WINDOWS #124, #125).
- The SSH-first install of a GitHub plugin, the `ssh -G` check through git's own `sh`, and the retry over the other transport (WINDOWS #128).
- The install of a plugin with submodules, and the add of a marketplace with submodules (WINDOWS #147).

A real account or host:

- A private GitHub clone that `gh` or Git Credential Manager answers with no prompt, and the `gh auth login` remedy followed by a successful retry (WINDOWS #140, #141).
- The messages of a real OpenSSH for a changed host key and an unknown host key, compared with our remedies (WINDOWS #142).
- A marketplace on github.com pinned to a commit: add, update, and apply with a changed id (WINDOWS #145).
- A GitHub plugin with submodules on the same host and on another host, over SSH and HTTPS (WINDOWS #146).

Other:

- zizmor's online audits of the workflow files. The pre-commit hook and the Lint workflow run zizmor offline, because neither gives it a GitHub token (WINDOWS #117).
- A person who reads Spanish reads the text that system-git added to `README.es.md` (WINDOWS #149).

**When to pick up:** when a Windows or macOS machine is available, or when a user reports a problem in one of these areas.

## SSHDEBUGLINE-01: the "SSH configured for GitHub" debug line prints when no probe ran

Noted 2026-12-22, from WINDOWS #126 (system-git). `cloneOverGitHubTransports` in `orchestrators/github-transport.ts` picks the line from the clone note `via-ssh`. A GitHub URL that the user wrote in its ssh form has the same note and runs no probe, so the line claims a check that did not happen. Only the debug log shows it. The work: let the transport plan say that the probe chose SSH, and key the line on that.

## PARITYREVIEW-01: review items that parity-gaps left for the maintainer

Noted 2026-12-22, when the parity-gaps records moved to `STATE-ARCHIVE.md`, which holds the full text under "Closeouts and phase records". No other backlog entry carries these items. Check each against the current code before you act on it.

- `07/`: UF-07-02 (a deny rule is lost when an anchor sits on a repeated key), AR-07-04, the quoted-deny change `5d985107`, and the retry residual of D-PG7-02.
- `09/`: UF-09-01 (the scan for `CLAUDE_` variables takes quadratic time; low).
- `10/`: D-PG10-04 "Open /plugin manage" (IN-04), AR-10-01 and AR-10-02, the WR-01 residual, the fixture edit in `features/lib/mcp-configuration.ts`, and IN-01 to IN-08.
- `11/`: the CommonMark verification override and the 14 judgment-tier prohibitions, the WR-01 rule for a frontmatter `name` that is blank, a list, or a mapping, and IN-01 to IN-05, IN-08, IN-09, and IN-11.

## MCPTOOLHOOK-01: an MCP tool hook that times out does not stop the server's call

Noted 2026-12-23 (runtime-gaps, Phase 14, D-RG14-02). pi-mcp-adapter's event `pi-mcp-adapter:runtime-tool-call:v1` takes no cancel signal, and its handler passes `undefined` where `executeCall` takes one (7.0.1 `index.ts:1339`). So when a hook's `timeout` ends or the user stops the action, the extension stops waiting and the server goes on. Claude Code 2.1.348 sent the server `notifications/cancelled`.

**Corrected 2026-12-26:** no change of the adapter is needed. The relay of PHEV-14 stands between the extension and the server and can cancel the call (row `hook.behavior.mcp-tool-stops-at-the-timeout`).

Drafted request to pi-mcp-adapter (`.planning/upstream/pi-mcp-adapter-call-cancel.md`):

> A caller of `pi-mcp-adapter:runtime-tool-call:v1` cannot cancel its call. Could the request take an optional `signal` that the handler passes to `executeCall`?

It would unblock a cancelled server call at the timeout and when the user stops the action, as in Claude Code.

Drafted only; nothing sent (D-RG-02).

## MCPTOOLHOOK-02: a failed MCP tool hook cannot show the server's error text

Noted 2026-12-23 (runtime-gaps, Phase 14, D-RG14-03). When a tool answers with `isError`, pi-mcp-adapter gives the caller only `MCP tool call failed: tool_error` and drops the tool's content (7.0.1 `index.ts:1342-1343`). So the extension shows a fixed sentence where Claude Code 2.1.357 shows the server's text, as in `PostCompact [srv/act] failed: ERR`.

**Corrected 2026-12-26:** no change of the adapter is needed. The relay of PHEV-14 gets the server's text itself (row `hook.behavior.mcp-tool-error-text`).

Drafted request to pi-mcp-adapter (`.planning/upstream/pi-mcp-adapter-tool-error-text.md`):

> A failed answer of `pi-mcp-adapter:runtime-tool-call:v1` holds a code and no content. Could it carry the tool result that `executeCall` returned, in an optional `result` field?

It would unblock the server's own text in the failure notice, in the lines after `/compact` and in the debug log.

Drafted only; nothing sent (D-RG-02).

## MCPTOOLHOOK-03: an MCP tool hook waits for every other server at the adapter's first start

Noted 2026-12-23 (runtime-gaps, Phase 14, D-RG14-05). At its first start with no saved tool lists, pi-mcp-adapter connects every server before it serves a call (7.0.1 `init.ts:396-409`). With one hanging server, two calls to a healthy server failed after 30 seconds each, and the third worked (runs `ours-first` and `adapter-first` of `docs/research/claude-mcp-tool-hooks.md`). After `/new`, with saved tool lists, the call took 169 ms.

Drafted request to pi-mcp-adapter (`.planning/upstream/pi-mcp-adapter-calls-during-startup.md`):

> A call through `pi-mcp-adapter:runtime-tool-call:v1` waits until every startup server is done. Could a call that names its `server` wait for that server only?

It would unblock a hook on a healthy server while another server hangs, instead of a wait of up to 30 seconds for each call.

Drafted only; nothing sent (D-RG-02).

## MCPTOOLHOOK-04: MCP tool hooks do not run under Pi's built-in MCP

Noted 2026-12-23 (runtime-gaps, Phase 14, D-RG14-01). This is an open item of our own, and it has no request, because the project proposes no change to Pi (D-RG-02). Pi 1.9.1 gives an event handler no call that reaches an MCP tool. `executeTool` exists only in the context of a tool's own `execute`, `pi.getAllTools()` gives no function, and the built-in MCP has no event for a call (`docs/research/claude-mcp-tool-hooks.md`). So under the built-in MCP the extension reports an `mcp_tool` hook as unsupported, and a fresh install needs `--partial`. Under pi-mcp-adapter the same plugin supports the hook.

**When to pick up:** when a Pi release gives an event handler a tool call with a result.

**Corrected 2026-12-26:** it need not wait for Pi. The extension can send the call over a connection of its own (row `hook.type.mcp_tool.builtin-mcp`).

## MCPTOOLHOOK-05: the adapter key of a plugin server that cannot be read reaches the server

Noted 2026-12-23 (runtime-gaps, Phase 14, D-RG14-05). An MCP tool hook that names a plugin's server by pi-mcp-adapter's own key, such as `plugin_demo_guard_`, reads as not connected. That rule covers the keys in the table of enabled records (`hookMcpServerKey` in `bridges/hooks/mcp-server-table.ts`). An enabled plugin whose stored servers cannot be read has no entry there. If its server is still in `mcp-adapter.json`, the key passes as the name of a user's server, and the call reaches the server. Claude Code finds no server under such a name. Found by reading the code, with no test or scenario.

A pattern on `plugin_..._` closes the gap, but it can also refuse a server that the user named that way. A closer way is to read the entries that carry this extension's marker in `mcp-adapter.json`.

**When to pick up:** with the next change to the server table.

## AGTWARN-01: a direct install prints no dropped agent field

Noted 2026-12-23 (runtime-gaps, Phase 15, D-RG15-02 to D-RG15-04). A direct `install`, `update` or `reinstall` prints no `[<agent>] dropped fields: <names>` line, by D-PL1-02 and D-PL1-25: a note about an agent's conversion counts as hygiene there. `apply`, `reset`, `import` and a `marketplace update` with autoupdate on print it. The generated agent file always lists the names under `droppedFields:`. For a skill or command, the direct commands do print the dropped fields. So a user who installs an agent with `memory: local`, `maxTurns` or `isolation: worktree` by hand is not told that the field does nothing.

To print the line there would also print it for harmless fields such as `color`, which many agents set. So this needs a decision. One way is to print it only for the fields that change what an agent does.

**When to pick up:** with the next change to what an install prints, or when a user reports it.

## INTERRUPTHOOK-01: the `Interrupt` hook event does not run

Noted 2026-12-23 (runtime-gaps, Phase 17). Claude Code runs `Interrupt` hooks since 2.1.335, when an interrupt ends the turn of the main conversation. The hook only observes, and its output changes nothing. The [measured contract](../docs/research/claude-hooks-vs-pi-events.md#interrupt) names the input, the matcher and the handler types. This extension reports the event as unsupported.

Pi has no event of this name. When the user stops a run, its last assistant message ends as aborted, and that message could stand for the source `user`. No signal was found for the sources `session` and `system`. So a first version could run the hooks for `user` only and say so on the page for users.

**When to pick up:** when a plugin that people install uses the event, or with the next work on the end of a run.

## SKILLSHELLHOOK-01: the `PreSkillShellCommand` hook event does not run

Noted 2026-12-23 (runtime-gaps, Phase 17). Claude Code runs `PreSkillShellCommand` hooks since 2.1.332, once for each `!` command in a skill or command, before any of them runs. Such a hook can stop the command. It cannot change it. The [measured contract](../docs/research/claude-hooks-vs-pi-events.md#preskillshellcommand) has the input and what each answer does.

This extension runs these `!` commands itself, so Pi lacks nothing for this event. Today it reports the event as unsupported. A plugin that uses such a hook as a guard gets no guard here, and its `PreToolUse` hooks do not see these commands either, as in Claude Code.

**When to pick up:** with the next work on hook events, before `Interrupt`, because this event can stop a command.

## AGTSERVERDENY-01: an agent without a `tools` list keeps an MCP server that it denies

Noted 2026-12-23 (runtime-gaps, Phase 17, D-RG17-08). An agent can deny one whole server with `disallowedTools: mcp__<server>`. When the agent has no `tools` list, it keeps that server here, and the conversion prints the warning `disallowedTools entries with no Pi tool mapping (mcp__<server>) cannot narrow the default tool set -- ignored`. A deny of one tool of a plugin's server works, and so does the deny of every server with `mcp__*` (D-RG17-08).

The same agent also keeps a single tool that it denies, such as `mcp__srv__echo`, when `srv` is the user's own server and not one of the plugin's. The generated file then holds the same warning. This was read in `omittedToolMapping` of `bridges/agents/convert.ts`, and no scenario runs it.

Under Pi's built-in MCP, a pattern in the generated `excludeTools` list could take the server's tools away, as D-RG17-08 does for every server. Under pi-mcp-adapter, the agent could still reach the server through the shared gateway tool `mcp`, so a pattern is not enough there.

**When to pick up:** with the next change to how an agent's tool lists are converted.

## OWNSERVERLIMIT-01: a tool limit on one of the user's own MCP servers misses some calls

Noted 2026-12-23 (runtime-gaps, Phase 17, D-RG17-06). A skill or command can limit one MCP server with `disallowed-tools: mcp__srv`, or one tool of it with `mcp__srv__echo`. For a server that the user configured under pi-mcp-adapter, such a rule refuses a call of `mcp__srv__echo` and a proxy call that names no server. It misses these calls:

- The direct tool `srv_echo`, and `mcp__srv_echo` for a server with `"toolPrefix": "mcp"`.
- A call of the proxy tool `mcp` with `"server": "srv"`.
- A call of the namespace proxy `mcp__srv`.

The rule `mcp__*` refuses all of them (D-RG17-06), and a plugin's own servers are not affected. The [evidence page](../docs/research/claude-skill-run-settings.md#where-this-extension-departs) lists the difference.

There are two causes. `proxyPassesLimit` in `orchestrators/run-settings/mcp-limits.ts` compares the server of a proxy call with the key of a plugin's server, and that key ends in `_`. For a direct tool, Pi's tool list names the extension that registered it and not its server.

**When to pick up:** with the next change to the tool limits, or when a user reports a call that a limit missed.

## RUNFIELDALIAS-01: a YAML alias can change a skill's other run fields, and an agent file with lone carriage returns is not repaired

Noted 2026-12-24 (runtime-gaps, Phase 6 staging review, second pass, WR-01 and IN-03). Install compares the `disallowed-tools` and the `agent` of a staged skill with the author's (D-RG17-09). It does not compare the other fields that decide how a skill runs.

- Skills only: install writes the `name` line again. When that line holds a YAML anchor that another field uses, the other field gets another value. With `a: &x none`, `name: &x fork` and `context: *x`, the staged skill has `context: none`, so its body runs in the session and not in a fork, and install reports nothing. The same form can change `model` and `effort`, and turn `disable-model-invocation` or `user-invocable` around. The skill's own tool limits hold. A fix compares these fields as `assertLimitsAndAgent` does, and refuses the install when they differ.
- Agents: `repairFrontmatter` does not split a line at a lone carriage return. So an agent file with only such line ends and a value that YAML refuses loads with no `tools` and no `disallowedTools`, and install shows a note. A fix passes `withoutLoneCr(stripBom(text))` to the repair in `bridges/agents/frontmatter.ts`.

Both need a file that nobody writes by hand, and both are older than the milestone's last fixes. No published plugin with such a file is known.

## PKGWIN-01: the prebuilt package has not run on Windows or through a release

Noted 2026-12-26 (PR #393, D-BND-01, D-BND-02). The npm package now holds prebuilt bundles, mainly to make Pi start faster on Windows. Two things have no evidence yet:

- Nothing ran on Windows, neither the start times nor the features. The times in D-BND-01 come from Linux.
- The build and publish steps of `publish.yml` have not run. The `package` job of `ci.yml` builds the package and checks it with `npm pack --dry-run`, but it does not publish.

**When to pick up:** at the next release. Watch the publish job, then install the released package on Windows, start Pi, and run one command.

## ~~AGTADVERT-01: generated agents still carry `advertise: true`, which pi-subagents no longer reads~~ -- CLOSED

**CLOSED 2026-12-27** by D-CPL4-01. `bridges/agents/frontmatter.ts` no longer writes the field, and D-CF4-14 says so. Agent files of an earlier release keep it until `/claude:plugin reinstall` or an update writes them again, and it has no effect there. The scenarios of `features/agent/` that compare a whole agent file pin it.

Noted 2026-12-26 (D-CPR-03, moved here from the closed seed SEED-261212-hfz). pi-subagents 0.91 removed the prompt catalog of agents, so the `advertise: true` that `bridges/agents/frontmatter.ts` writes into each generated agent file (D-CF4-14) has no effect. The parent model finds a bridged agent only through `subagent_agents`. Open: drop the field and amend D-CF4-14, or keep it.

**When to pick up:** with the next change to the generated agent files.

## OPTENABLE-01: `/mcp-adapter enable` can start a server that is held back

Noted 2026-12-26 (plugin-options, D-PO1-05). Under pi-mcp-adapter 7.0.1, a user enables a server of a user-scope plugin with `/mcp-adapter enable`. The adapter writes `{"disabled": false}` into the project's `.pi/mcp-adapter.json`. That entry wins over the user scope's entry and has no marker of this extension. So a server whose option has no usable value starts in that project, with an empty text or with a home path that the adapter expands. This was read in the adapter's source and not run. Release 0.24 has the same gap for D-PG10-25. `docs/mcp-compatibility.md` names it. The maintainer chose to respect the project override in PR #399. Loading a user plugin leaves the project file alone. A scenario that runs the adapter's own command is still missing.

## OPTKEYCHAIN-01: use the operating system's credential store for sensitive plugin options

Requested 2026-12-28 (plugin-options, D-PO-01, D-PO4-01). Evaluate [cross-keychain](https://www.npmjs.com/package/cross-keychain) or a similar library for `userConfig` options marked `sensitive`. Check macOS Keychain, Windows Credential Manager and Linux Secret Service. Claude Code uses the Keychain on macOS and a file on Linux and Windows.

Decide how to migrate existing `claude-plugins.secrets.json` entries and when to allow file storage on headless systems. Distinguish an unavailable store from a locked store or a denied request. Verify that command hooks and the standalone MCP helper (`print-option.ts`) can read the same secrets without prompting. Keep secrets scoped to the user, plugin and marketplace source.

## SECRETSCMD-01: no command deletes the saved options and secrets of a plugin

Noted 2026-12-27 (plugin-options, user decision D-PO-05). An uninstall keeps a plugin's saved options and secrets, because another project can still use them. So they stay in `claude-plugins.json` and `claude-plugins.secrets.json` of the user scope until the user removes the entry by hand. The user asked for a separate command that deletes both the options and the secrets of a plugin, named `userconfig` or `config`, such as `/claude:plugin userconfig`. The work: settle the name, the form, and how it stands beside `configure`, whether it can delete one option or only all of a plugin, whether it lists the plugins that have saved secrets (names of options only, never a value), and what it says about a plugin that is still installed. It must also work for a plugin that is no longer installed. Claude Code has no such command: there the last uninstall deletes both (`docs/research/claude-plugin-options.md`, section E). The deletion code that D-PO-05 took out of the uninstall is in the git history (`orchestrators/plugin/option-delete.ts`).

## ~~OPTFORM-01: no form in the terminal sets a plugin's options~~ -- CLOSED

Closed 2026-12-29 (plugin-browser-tui, D-PBT-16 to D-PBT-18, OPTDLG-01 through OPTDLG-08). The terminal and the browser share one form. `features/plugin/configure.feature` covers marketplace selection, direct editing, invalid values, masking and unchanged fields. `features/plugin/install-options.feature` and `features/plugin/tui/configure.feature` cover a missing requirement, an optional-only install followed by a manual edit and cancellation. `features/plugin/enable.feature` covers the separate Enable rule. Pi still needs `/reload` to use changes to an enabled plugin. D-CPL19-01 also covers the form in `features/plugin/option-form.feature`. PCMD-05 tracks automatic reload. The proposals below record the original discussion.

Noted 2026-12-27 (plugin-options, user decision D-PO-08). In the terminal, Claude Code opens a form for a plugin's `userConfig` options. This extension has only `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE` and `install --config KEY=VALUE`, and `configure` with no value prints a list. The user moved the form out of plugin-options: the session that builds the plugin browser takes it after plugin-options is merged.

The requirements, as the user approved them for plugin-options:

- **OPTDLG-01**: In the terminal, `/claude:plugin configure <plugin>@<marketplace>` opens a form that shows the title, description, and current value of each option.
- **OPTDLG-02**: The form masks the input of a sensitive option and never shows a saved secret.
- **OPTDLG-03**: The form checks each value against its declared type, limits, and fixed choices, and it accepts no empty value for a required option.
- **OPTDLG-04**: In the terminal, the form opens on install when a required option has no default and no value, and on enable from the plugin browser when any option is not set.
- **OPTDLG-05**: A user can cancel the form. Cancel saves nothing, and the install or enable that opened it stays done.
- **OPTDLG-06**: The plugin browser has a Configure action for an installed plugin that declares options.

Evidence: `docs/research/claude-plugin-options-form.md` (Claude Code 2.1.358, run in a sandbox) says when the form opens, what it shows, its keys, its checks, and its texts. Its "Not verified" list names what was not seen.

What plugin-options leaves ready:

- `orchestrators/plugin/option-save.ts` judges and saves values, and secrets go into their own file. A form must save through it and not judge a value a second way.
- `domain/option-state.ts` says which options are set, and `orchestrators/plugin/option-list.ts` builds the list that `configure` prints.
- `ctx.ui.input` cannot mask its text, so the form needs a component of its own through `ctx.ui.custom`, which answers `undefined` in RPC mode.

Proposals from an autonomous discussion on 2026-12-27. The user has confirmed none of them:

- `configure` with pairs saves them and opens nothing. Claude Code opens the form there and ignores the pairs.
- The form also opens after a typed `enable`, as in Claude Code, and not only from the browser as OPTDLG-04 says.
- A dependency, `update`, `reinstall`, `import`, `apply`, `/reload`, and an install of several marked plugins open nothing.
- Every typed character of a secret is masked. Claude Code shows the last six.
- A saved secret shows as `(unchanged)`, and an empty row keeps it.
- A pasted value with a line end is refused, as `configure` does. Claude Code's form saves the first line with no message.
- The view follows the focus when the options do not fit on the screen. Claude Code's view does not.
- After a save from `configure` or from the browser, Pi reloads its resources by itself, as in Claude Code.
- `Configure options` stands after `Uninstall` in the browser's actions, and it is missing when the plugin declares no option.

## ~~HOOKDASHKEY-01: a hook misses the tools of the user's own MCP server when its name holds a `-`~~ -- CLOSED

Closed 2026-12-28 (plugin-options). The adapter supplies the full server key before the call.

Noted 2026-12-28 (plugin-options, Phase 5, code review and security audit). Older than that milestone. For a server that the user configures for pi-mcp-adapter, not a plugin's server, Pi can name a tool with `_` for each `-`: `mcp__my_server__create_issue` for the tool `create-issue` of `my-server`. A hook with Claude Code's full name, `mcp__my-server__create-issue`, does not match that name, so a hook that denies the tool does not run. A probe of the matching function confirms it. No run in a real Pi has. "Calls that a hook can miss" in `docs/hooks-compatibility.md` tells the user which matcher to write.

First, measure in Pi with pi-mcp-adapter when it gives the folded name. Then give the hooks the server's own key, as for a plugin's server.

## ~~HOOKODDNAME-01: a hook with the full name misses a plugin's MCP tool whose own name has unusual characters~~ -- CLOSED

Closed 2026-12-28 (plugin-options): a full name with a `_` for each such character now matches, a hook sees that name, and `test/integration/adapter-tool-name-conformance.test.ts` compares it with the naming functions of pi-mcp-adapter. `features/hook/mcp-reached-tools.feature` shows it in real Pi. One case stays: when the name is over 64 characters, the adapter's hash covers the tool's own name, and Claude Code's name with the `_` does not hold that name. So a full name misses such a tool, and a server prefix finds it. That case has its own item now, HOOKLONGNAME-01. "Calls that a hook can miss" in `docs/hooks-compatibility.md` says so. For a server without an entry, the check just before the call closes this case too (D-PO5-04).

Noted 2026-12-28 (plugin-options, planning of the documents). Under pi-mcp-adapter, a server of a plugin can have a tool whose own name holds a character such as `/`, a blank, or `:`, for example `get/it`. For a server with an entry in `mcp-adapter.json`, a hook whose `matcher` holds the full name does not match the name that such a tool gets in Pi, a short name too. A server prefix and a hook for every tool still match. "Tool name mapping" in `docs/hooks-compatibility.md` says that the full name matches. For a server without an entry, AR-05-13 case 3 of the milestone covers the same characters.

This comes from the naming functions of pi-mcp-adapter 7.0.1 and `toolLiteralNames`, not from a run in Pi. Measure it in Pi first. Then compare the names after the change that the adapter makes to them, or correct the sentence.

## ~~HOOKDIRECTENV-01: a hook with the full name misses a plugin's MCP tool while `MCP_DIRECT_TOOLS` names other tools~~ -- CLOSED

Closed 2026-12-28 (plugin-options). The check uses the reached tool even when MCP_DIRECT_TOOLS changes its name.

Noted 2026-12-28 (plugin-options, planning of the documents). When the variable `MCP_DIRECT_TOOLS` of pi-mcp-adapter names other servers or tools, the adapter registers a plugin's tool under another name. For a server with an entry in `mcp-adapter.json`, a hook with the full name then does not match. This is older than the milestone. A server without an entry is not concerned, because the check just before each call uses the tool's own name.

This comes from the naming functions of both packages and not from a run in Pi. Measure it in Pi first.

## ~~HOOKNOTICEMIX-01: no notice for a mixed matcher when an MCP request cannot be read~~ -- CLOSED

Closed 2026-12-28 (plugin-options). A mixed pattern now gets a notice if it can name an MCP tool. See AR-05-21 for the remaining limits.

Noted 2026-12-28 (plugin-options, verification). When pi-mcp-adapter sends an approval request of an unknown form, the user reads a notice that hooks may not have run. `canNameTool` in `bridges/hooks/unchecked-calls.ts` leaves the notice out for a matcher that also matches a native tool, such as `Write|.*delete.*`. No request of pi-mcp-adapter 7.0.1 has such a form, so today no user meets this.

## ~~HOOKLONGNAME-01: a hook with the full name misses a plugin's MCP tool with a long name and unusual characters~~ -- CLOSED

Closed 2026-12-28 (plugin-options). The check uses the original tool name before the adapter calls the server.

Noted 2026-12-28 (plugin-options), as the rest of HOOKODDNAME-01. pi-mcp-adapter ends a name of more than 64 characters with a hash, and the hash covers the tool's own name. When the own name holds a character such as `/`, a blank, or `:`, Claude Code's name with the `_` does not hold the own name. For a server with an entry in `mcp-adapter.json`, a hook with the full name then misses the tool. A server prefix of at most 55 characters finds it. For a server without an entry, the check just before the call closes this case. "Calls that a hook can miss" in `docs/hooks-compatibility.md` tells the user.

## ~~OPTCHILD-01: a child in Pi's own process uses a new option value before `/reload`~~ -- CLOSED

Closed 2026-12-28 (plugin-options). A child reuses the parent's options for the same install. See 05-GAP-A and D.

Noted 2026-12-28 (plugin-options, milestone audit). After `configure` and before `/reload`, the main session's hooks keep the old value, and the hooks of a child that starts in Pi's own process get the new one. `bridges/hooks/child-lane.ts` registers its own hooks bridge, which reads the saved values again. After a `/reload` both agree. A probe in Pi showed it. `docs/hooks-compatibility.md` says that a changed value reaches hooks at the next `/reload`.

Give the child the values of the main session, or correct the document. Add a scenario either way.

## ~~OPTFLOWTEST-01: flows with saved options that no scenario covers~~ -- CLOSED

Closed 2026-12-28 (plugin-options). Six flows now have scenarios. See 05-GAP-A and D.

Noted 2026-12-28 (plugin-options, milestone audit). Probes in Pi gave the right result for each, but no scenario keeps it so: a hook of a child in Pi's own process gets a secret; a background update of a plugin whose server runs without an entry; `apply` moves such a plugin to a newer catalog version; a fresh `import` of a plugin with a saved secret; a project install from a marketplace that only the user scope has; shared scope roots with records of the user scope. The first three help most.

## ~~SHAREDROOTPROJ-01: with shared scope roots, a plugin that is recorded as project scope runs no hooks~~ -- CLOSED

Closed 2026-12-28 (plugin-options). A shared store loads project records once and keeps their scope for option names. See 05-GAP-A and D.

Noted 2026-12-28 (plugin-options, milestone audit). Older than that milestone. Install a plugin with `--scope project`, then start Pi with `PI_CODING_AGENT_DIR` set to that project's `.pi` folder. The store is then read as the user scope, and `event-router.ts` leaves out a marketplace whose record names another scope. A probe in Pi showed that no hook runs. By the code, `recorded-servers.ts` refuses the plugin's MCP servers in the same way, so a server without an entry does not run. Each load warns about the shared roots, but does not say this. Separate roots avoid it.

## ~~TESTWAITTURNS-01: a unit test waits for turns of the event loop and can fail on a busy machine~~ -- CLOSED

Closed 2026-12-28 (plugin-options). The test waits for the condition and reports a timeout after ten seconds. See 05-GAP-D.

Noted 2026-12-28 (plugin-options, milestone audit). The test on T-05-25 in `test/orchestrators/mcp/runtime-servers.test.ts` counts 10,000 turns of the event loop in its `waitFor`. It failed once while other work loaded the machine and passed three times alone. Wait for the event itself.

## SHAREDROOTEMPTY-01: an enabled MCP server can start with an empty option in a shared store

Noted 2026-12-28 (plugin-options, 05-GAP-D). When the user and project roots share a store, a load leaves the adapter file untouched (D-SI-01). If an option loses its value, an existing entry stays enabled and the server gets empty text. Confirm this in Pi and check how to prevent the start without a write.

## ~~BAREPLUGINSRC-01: a catalog entry with a path that lacks `./` is cloned from GitHub~~ -- CLOSED

**CLOSED 2026-12-27** by D-CPL4-08. `parseEntrySource` in `domain/source.ts` reads the source of a catalog entry in every reader: a text is `.` or starts with `./`, and any other text is refused as `{unsupported source}` with no request to a git host. The scenarios "Installing a plugin whose source is a text without a leading ./ is refused and asks no git host", "The plugin list shows a plugin whose source lacks its leading ./ as unavailable beside the other plugins of the catalog", and "Updating a plugin whose entry now has a source without a leading ./ clones nothing and keeps the installed version" in `features/plugin/git-source.feature` pin it, and "Installing an entry whose source is a single dot installs the plugin at the root of the marketplace" in `features/skill/root-source-entries.feature` pins the dot. A bare word under `metadata.pluginRoot` stays refused until PMNF-04. Original report follows.

Noted 2026-12-26 (parity-ledger, Phase 2, second reading of the marketplace rows). The `source` of a plugin entry may be a text only when it is a relative path that starts with `./`. Claude Code refuses another text with `Invalid string: must start with "./"`. `parsePluginSource` in `domain/source.ts` reads `plugins/formatter` as the GitHub repository `plugins/formatter`, and `classifySourceSupport` in `domain/plugin-resolver.ts` accepts that kind. So an author who forgets the `./` makes the install clone a repository of somebody else. The parse was run, and such an install was not.

The fix refuses a text source of a plugin entry that is not a relative path. An object source `{"source": "github", "repo": "owner/repo"}` stays as it is, and so does `marketplace add owner/repo`.

**When to pick up:** before the next release, because it can bring in code that the author never chose.

## CHILDCOMPACT-01: a compaction inside a subagent runs no `PreCompact`, `PostCompact`, or `SessionStart` hook

Noted 2026-12-26 (parity-ledger, Phase 2, second reading of the hook events). Claude Code runs the three hooks when a subagent compacts its context, and since 2.1.323 it gives them `agent_id` and `agent_type`. Here `CHILD_EVENT_POLICY` in `bridges/hooks/event-router.ts` suppresses `PreCompact` and `PostCompact` in a child and turns `SessionStart` into `SubagentStart`, and the scenario "Child compaction runs no main-session hooks" of `features/plugin/subagent-child.feature` holds that. No recorded decision for it was found.

**When to pick up:** with the next change to the hooks of a subagent.

## ~~PATHRULE-01: a path rule misses files that the same rule of Claude Code matches~~ -- CLOSED

**CLOSED 2026-12-27** by D-CPL4-09. The path rules of `if` and of `disallowed-tools` match the files that Claude Code 2.1.358 matches, for each point below. In `features/hook/configuration.feature`, three scenarios pin the hooks: "An if path condition fires only on the tool that its rule names", "An if path condition selects a file with no folder between, and every file below a folder that it names", and "An if path condition reads its signs and letter case as Claude Code does". In `features/skill/run-tool-limits.feature`, "A path rule refuses a <call> that its pattern selects in Claude Code" and "A Read path rule refuses an edit and a write of its file with Claude Code's texts" pin the limits of a skill, and "A command whose Read rule names a file has a write of that file refused" in `features/slash-command/run-tool-limits.feature` those of a command. `Write(<path>)` in `disallowed-tools` stays on purpose. Open: `**/src/**` does not select a folder `src` that is or holds the working directory (`hook.behavior.if-folder-globs`, PLDG-07). Original report follows.

Noted 2026-12-26 (parity-ledger, Phase 2, second reading of the hook matchers). `bridges/hooks/if-field/glob.ts` serves the `if` rules of hooks and, through `compileIfPredicate` and `ifFires`, the path rules of `disallowed-tools`. A missed file fails open in both: the hook that guards it does not run, or the limited call runs. By the permissions page of Claude Code, the patterns follow gitignore.

- `**` needs at least one folder. `Write(**/*.key)` misses `server.key` in the project folder, and `Read(**/.env)` misses `.env`. `Write(*.key)` matches at every depth.
- A pattern that matches a folder does not hold for the files below it: `Edit(src)` misses `src/a.ts`, and `Read(./secrets/*)` misses `secrets/deep/a`.
- `?` and `[...]` are read as plain letters.
- In a `disallowed-tools` rule, `Read(secrets/**)` misses `a/secrets/b`. A deny rule of Claude Code matches that folder name at every depth.
- A `Read(<path>)` rule of `disallowed-tools` does not refuse an edit or a write of the file. A deny rule of Claude Code does.
- Claude Code matches no `Write(<path>)` rule. Here one works, which refuses more and not less.
- Open: whether `disallowed-tools` follows two more rules that the page gives for deny rules in settings. `src/**` matches a `src` at any depth, and a `Read` rule also blocks Edit and Write.

The judge of the limits was called with these paths. Claude Code was run for `**/src/**` only.

**When to pick up:** before the next release, because a guard of a plugin lets calls through.

## PIFEATURE-01: Claude Code features that Pi lacks

Put off by the maintainer on 2026-12-27 (D-CPL-06), who may look at it again later. The extension could build each of these with Pi's public API, and the hook events that report it would then run. The ledger rows are `deferred`. `phases/01-the-ledger-and-its-gate/01-GAP-REVIEW.md` of the milestone `parity-ledger` holds the way for the events.

| Feature | Events or fields that wait for it | Size |
| --- | --- | --- |
| A `cd` in a bash call that lasts for the next call | `CwdChanged` | small |
| An `/add-dir` command | `DirectoryAdded` | small |
| A reader for `@path` imports in instruction files | `InstructionsLoaded`, reason `include` | small |
| A loader for nested instruction files and path rules | `InstructionsLoaded`, reasons `nested_traversal` and `path_glob_match` | medium |
| An auto mode, where a model judges tool calls | `PermissionDenied` in the main session, `classifierContext` | medium |
| Permission rules | `permission_suggestions`, `updatedPermissions` | medium |
| Sessions that run in a worktree | `WorktreeRemove`, the tools `EnterWorktree` and `ExitWorktree` | medium |
| Background sessions with a view of their own | `Notification`, types `agent_needs_input` and `agent_completed` | not estimated |
| The wait for a usage limit to reset | `Notification`, types `quota_auto_resume_*` | not estimated |
| Agent teams | `TeammateIdle` | large |

## SLOTTRUST-01: with several open sessions in one process, a child can get the project trust of another session

Noted 2026-12-27 (parity-ledger, Phase 4, review of the models of agents). Found by reading, and confirmed the same day by a probe with the real handlers and stand-ins for Pi. Each `session_start` writes the function of `registerAgentStarts` (`edge/agent-model.ts`) into the one slot of `shared/agent-model-slot.ts`, with the project trust of that session. When session A is open and session B starts, the next child of A that runs in Pi's own process gets the trust of B. So an agent that this child starts can follow the `agentOverrides` in the settings of a project that A does not trust, or miss those of a project that A trusts. Only the model of that agent is affected, and only in a program that keeps several Pi sessions open in one process.

The rule of `shared/child-hooks-slot.ts`, where the first open session holds the slot, only turns the fault around: the children of B then get the trust of A. A full fix keeps one function for each open session and lets the child find the session that launched it. The entry `child-hooks.ts` registers its handlers while the child loads, before it has a session, so the choice must wait for the first call.

**When to pick up:** with the next change to one of the two slots.

## AGENTSTARTMODEL-01: give an agent its own model when a workflow, `/run`, or another extension starts it

Noted 2026-12-27 (parity-ledger, Phase 4, D-CPL-10). Trigger: a pi-subagents release that documents a way for an extension to set the model of a child that `/run`, a pi-subagents workflow, or another extension starts, or a release of `@quintinshaw/pi-dynamic-workflows` that documents one for the agent of a step. Either release is enough for its own starts. The maintainer accepted the limit until then and chose to wait, so no request goes to either project.

Today only a call of the tool `subagent` and a fork give a plugin's agent the model of its file. `/run`, a workflow of pi-subagents, and another extension use the model of the conversation or `subagents.defaultModel`. A step of the workflow engine uses the engine's `medium` model, else Pi's default model. Checked against pi-subagents 0.91.0 and pi-dynamic-workflows 3.15.0: `subagent_launch` takes no other model from a handler, and a listener on Pi's event bus can set the model of `/run` only when it is registered before pi-subagents, and nothing documents that event.

The work then: set the model there with the rule of D-CPL-08, take the limit out of `frontmatter.agent.model`, `agent.behavior.model-by-family`, `workflow.agent.model`, and `env.var.CLAUDE_CODE_SUBAGENT_MODEL` in the ledger, raise the floor of the companion, and correct `docs/agents-compatibility.md`, `docs/env-vars.md`, and `docs/workflows-compatibility.md`.

**When to pick up:** when the release notes of either companion name such a way. The skill `analyze-dependency-releases` reads them at each raise of a floor.

## PATHCLIMB-01: a declared path that leaves the plugin

Claude Code drops a path such as `./../b` without a warning and loads the rest of the plugin. Here an escaping path makes the plugin unavailable. A marketplace entry that uses the marketplace root as its source drops an escaping listed skill path and warns (D-CPL5-08, D-PG4-01). Keep the containment checks in either case.

**When to pick up:** when a plugin in use declares such a path.

## ~~ASYNCTIMEOUT-01: When Claude Code stops a hook that goes async on stdout~~ -- CLOSED

**CLOSED 2026-12-31** by maintainer review (D-CPL7-06). Pi accepts `asyncTimeout` without enforcing it, cancels the foreground timer at handoff and delivers late results. A stuck hook can keep running. Print shutdown remains a separate issue under ASYNCPRINTEXIT-01.

Claude Code 2.1.358 on Linux kept eight hooks alive for 185 seconds, past both their registered and command timeouts. Closing print stdin triggered SIGTERM. Two interactive hooks survived `/exit` and finished naturally. All eight hooks finished in a 75-second run spanning 19 turns.

In a separate run, the stub held the first response for 18 seconds. Six of eight registrations expired before the model returned `end_turn` (100 ms, two seconds and the 15-second default). All eight hooks were still alive at the CLI result, completed naturally at 22 seconds and supplied markers to the next model request at 25 seconds. A later independent cutoff remains unproven. See the [phase 7 probes](phases/07-hook-process-answers-and-notices/07-RESEARCH.md#first-line-async-lifetime).

## AGTTURNS-01: report partial results when an agent reaches maxTurns

Noted 2026-12-30 (parity-ledger, Phase 14, PAGT-01). A waiting skill fork explains when its agent still needs tools after the last allowed turn. For direct foreground and background agents and detached forks, pi-subagents 0.91.0 reports a generic abort. Keep the current enforcement while investigating. See the [child trials](phases/14-agent-fields-and-context/14-RESEARCH.md).

Investigate whether pi-subagents can return a distinct turn-limit reason and any partial output to the caller. If its current API cannot do that, consider adding native support in pi-subagents. Check all launch modes with a continuing tool loop, a normal answer on the last turn, a user cancellation and a provider error. Only the continuing loop should report a partial result due to the limit. Revisit the limits in `frontmatter.agent.maxTurns` and `skill.behavior.fork-that-reaches-the-turn-limit` once verified.

## AGTIDENT-01: expose the selected agent's identity to pi-subagents children

Noted 2026-12-30 (parity-ledger, Phase 14, CR-01). A user agent and a project agent can have the same name. The child receives the name and prompt, but the working directory alone cannot tell it which file pi-subagents selected. Keep the generated scope and file comment until the companion can supply that information directly.

Investigate whether pi-subagents can expose the selected scope and file identity to child extensions at launch. Consider contributing that support upstream. Before removing the comment, verify that foreground and background launches and skill forks still use the selected agent's settings in subdirectories, with colliding names, explicit scope selection and a file that shadows an installed agent. Check that previously generated agents still work.

## PLUGINJSON-01: Review command-level JSON output

2027-01-01 · D-CPL20-02. Compare Pi's existing JSON and RPC entries with the structured results a script would need from `--json` on install, update, uninstall, enable, disable, list, configure and marketplace add, list, update and remove. Check whether a separate flag would add information before introducing another output format.

## PLUGINSIZE-01: Show the size of installed plugin data

2027-01-01 · D-CPL20-09. Consider `list --data-size [plugin@marketplace]` for checking disk usage across plugins or for one installation. [Claude Code](https://code.claude.com/docs/en/plugins/cli-reference#plugin-list) uses the flag only with JSON output. Evaluate a terminal display independently of PLUGINJSON-01.

## WFWORKTREE-01: Investigate per-child workflow directories in pi-subagents

2027-01-01 · D-CPL13-03, PHEV-11. Investigate how pi-subagents can let a `WorktreeCreate` hook choose the directory for a workflow child. Direct local plugin agents already support this. The [launch trial](phases/13-model-message-and-worktree-hooks/13-WORKTREE-TRIAL.md) showed that pi-subagents 0.91.0 ignores a new `cwd` on `subagent_launch`. A symlink redirects project discovery and loses native tracking. This work is separate from AGTWORKTREE-01, which concerns when an agent requests isolation.

Recheck the [pi-subagents proposal](upstream/pi-subagents-worktree-create.md) against the installed release. Test a per-child callback after permission and placement checks and before git starts. Verify foreground and background tasks and scripts with a marker file in the chosen directory. A refusal must prevent launch, skipped children must never invoke the hook, and no answer must preserve native handling. Check that the companion leaves hook-owned directories intact.

For dynamic workflows, the [resume trial](phases/13-model-message-and-worktree-hooks/13-DYNAMIC-TRIAL.md) lost a callback stored in script arguments. Check the [engine proposal](upstream/pi-dynamic-workflows-worktree-create.md) for a host callback and persisted directory ownership. Verify that a resumed child reuses the original directory without another hook call. Both proposals are local drafts.

## PMCP-03: Deduplicate MCP servers across plugins and user configurations

Deferred from Phase 21 on 2027-01-02 under D-CPL21-13. Within a plugin the first matching URL or stdio launch wins. Separate sources can still start the same server and deliver a channel message twice.

Test both registration orders for two plugins and for a plugin plus a user configuration with both MCP clients. Keep a single connection for equivalent launches. When the winning source disappears, restore the other registration without rewriting the user's configuration. See the [Phase 21 evidence](phases/21-mcp-servers/21-VERIFICATION.md) and [channel guidance](../docs/mcp-compatibility.md#incoming-channel-messages).
