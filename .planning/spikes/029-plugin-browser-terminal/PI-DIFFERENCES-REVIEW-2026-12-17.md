# Pi differences and command reachability review

Independent read-only review of the candidate, 2026-12-17. No production code or
candidate files were edited by this reviewer. Parent fixes and reviewer rechecks
are recorded separately below.

**Final outcome:** All 15 reproduced fixture defects below were repaired and
independently rechecked. The final combined prototype suite passed 66 tests.
Every canonical command and public option has a UI route or the explicit
pagination exception. Production effects and several richer fixture branches
remain outside this review; see Remaining prototype limits.

## Identity and evidence

- Worktree: `/Users/acolomba/.codex/worktrees/tui-terminal/pi-claude-marketplace`
- Branch: `features/tui-terminal-prototype`
- Initial candidate HEAD: `3bb36d59bff5a0489841f49e44cca36104d7b875`
- Initial working diff: only untracked decision scratchpad; parent edits continue.
- Candidate: `terminal.mjs`; existing verification: `verify.mjs`.
- Scope: direct model interactions, emitted commands, current source contracts.
  No new Claude/GUI/PTY sessions were created. Another reviewer owns visual and
  live upstream comparison. This document makes no new visual-parity claim.
- Read `claude-tui-alignment` and its Pi inventory, review criteria, and evidence
  record. Used CodeGraph before tracing candidate and production contracts.
- `node --test .planning/spikes/029-plugin-browser-terminal/verify.mjs`: 40 passed,
  0 failed, exit 0. This passes existing fixture tests, not production behavior.
- Independent reproduction: `/private/tmp/pi-difference-probe.mjs`, exit 0,
  records six observations listed below. It deliberately reports defects rather
  than asserting the current behavior is correct.

## Initial findings (historical; see final recheck below)

| ID | Priority | Reproduction and observed result | Required correction |
| --- | --- | --- | --- |
| PI-01 | High | Open Update for `{...formatter, partial:true}` with the original clean installation and Partial unchecked. Execute reports success and records partial=true without `--partial`. | Model current versus candidate support and gate newly introduced loss. Keep previously accepted loss and the implementation-specific no-new-loss rule distinct. |
| PI-02 | High | On the default mixed fixture, open Update all (User) and execute. It fails because the unrelated, uninstalled `language-tools` catalog row is blocked. | Build candidate targets from installed records and selected scope/marketplace before applying gates. Preserve per-target outcomes for a mixed bulk result. |
| PI-03 | Medium | Add a partially installed review-kit record, then select the Partial browse filter. The installed `◉` row is returned. | `--partial` selects not-installed partially available rows. Installed partial rows belong in Installed. Preserve OR between selected status buckets. |
| PI-04 | High | Insert project record, then user record for the same plugin. `pluginView(plugin)` returns Project because Map insertion order wins. | Resolve the defined User precedence, independent of insertion order, and retain explicit-scope access to both records. |
| PI-05 | High | Add `org/other` with Local selected. Emitted command includes `--local`, but the new marketplace has no layer metadata and `layers()` returns Base. | Preserve selected configuration layer; a subsequent Local removal must act on the declaration actually created. |
| PI-06 | High | Install the cold remote research-tools fixture. It reports success while the installation remains `remote:true`; no fetched support verdict is applied. | Materialize a representative resolved fixture before consent/success. Remote unknown support must be distinct from clean, partial and blocked results. |
| PI-07 | High | Info maps all partial plugins to hardcoded LSP loss; unavailable is generic; clean records claim all components supported. | Render actual structured reasons, unsupported kinds, dropped handlers/server features, missing option keys and separate companion requirements. |
| PI-08 | Medium | Marketplace autoupdate changes `market.auto` regardless of Base/Local; inverse action ignores layer. Autoapply treats absent value as false. | Preserve layered declarations, effective value/inheritance and recompute inverse action when scope/layer changes. |
| PI-09 | High | Prune/dry-run report success without preview/removal; reset deletes records instead of rebuilding declared state. Reset executes without a consequence confirmation. | Provide representative dependency/declared-state fixtures, truthful previews and Cancel-first destructive confirmation. Do not label these branches verified until exercised. |

PI-01, PI-03, PI-04 and PI-07 follow the explicit differences inventory and its
source anchors. PI-02/05/06 are directly observed model contradictions. PI-08/09
are source-observed simulation gaps. These findings describe the candidate;
they do not claim defects in the production commands.

The Partial label says it permits collisions. The skill explicitly warns against
inferring a general collision bypass from historical names/help text. Trace the
specific collision contract before retaining that promise; unsupported material
is omitted, and hard failures remain failures.

## Initial difference coverage (before fixes)

| Topic | Current route and evidence | Assessment before fixes |
| --- | --- | --- |
| Available, remote, partial, blocked, installed, disabled | Browse / Installed → plugin → Info; glyph helper | Basic identities present; hardcoded support claims and cold-remote install are incomplete. |
| Upgradable / partially-upgradable | No representative fixture or separate candidate-support projection | Missing; current clean install versus prospective loss cannot be reviewed. |
| Partial consent and unavailable refusal | Install/Update options; install partial gate; blocked gate | Install gate present; Update gate defective (PI-01). No-general-force semantics need accurate text. |
| Hooks/MCP/options/structural reasons | Info | Missing structured explanations and representative cases. |
| Runtime companions and MCP selection | No runtime/implementation fixture state | Missing pi-subagents, workflows engine, adapter/built-in/neither, support versus readiness/trust distinctions. |
| User/Project; Base/Local | Operation choices; installation Map; removal plan | Controls exist; User precedence and marketplace layer persistence fail (PI-04/05). |
| Independent marketplace/install ownership | Plugin rows carry one scope field; scoped installation Map | Cross-scope install exists, but registration/installation facts need explicit separation. |
| Inverse enable/autoupdate | Action recalculation through `operation()` | Scope-aware enablement exists; layer-aware state and marketplace autoupdate remain incomplete. |
| Removal with surviving declaration | Removal plan, scoped records and layer arrays | Representative tests exist. Actual dependency guard/prune effects still need fixtures. |
| Pending/Apply/Reload | Changes; scoped and both-scope commands; persistent reload notice | Reachable. Exact empty/combined scope outcomes are simplified. |
| Reset | Settings affected/one-scope options | Reachable but destructive fixture effect is misleading; no recovery rebuild or generation selection. |
| Bootstrap/Import | Browse/Marketplaces Bootstrap; Settings Import one/both | Routes present; import selection/skips/support and remote bootstrap not verified. |
| Status/marketplace filters | Browse → Filters | Selection and OR behavior present; partial bucket wrong. Marketplace identity keyed only by name needs duplicate-scope cases. |
| Generated artifacts/model mapping | Map model option | Flag reachable; Info does not show actual mapped artifact names or translation/runtime limits. |

## Initial command and flag reachability (before fixes)

This map checks controls and commands, not Help presence alone. All effects below
remain fixture-only; network, filesystem transactions and real Pi activation are
outside this candidate review.

| Command / option | Route | Remaining qualification |
| --- | --- | --- |
| browse / list / search | Browse, query and Filters; Installed; marketplace browse | Query uses real tokenizer/ranker. Pagination intentionally replaces result limit. Status classification remains PI-03. |
| info / --fetch | Plugin Info and eligible Fetch action | Local Info does not fetch. Its support content needs PI-07; remote fetch result needs PI-06. |
| install, --scope, --local, --partial, --map-model | Plugin Install / selected install → options | All controls emit flags. Support/consent and cross-scope visibility need the cases above. |
| update / fetch / reinstall, plugin / @market / all | Details, marketplace actions, Installed Actions | Both-scope plugin bulk route exists. Update must filter targets before compatibility gates. |
| enable / disable | Installed Space or plugin detail → options | Scope/layer emitted; layer-aware effective enablement not modeled. |
| uninstall, --keep-data, --prune | Plugin → Uninstall → options → removal preview | Prune defaults on; surviving-layer behavior tested. Dependency effects unverified. |
| prune, --dry-run | Installed Actions → Prune → options | Flag reachable but no meaningful candidates/effects shown. |
| pending / apply | Changes; Apply scope/all | Scoped and no-scope apply reachable; exact plan remains sample data. |
| reset, --keep-data | Settings → affected scopes / one scope | No-scope generation-based target choice and rebuild missing. |
| autoapply read/on/off, --local | Settings → Autoapply | Explicit setter available; inherited/effective and all-file read information missing. |
| import | Settings → one/both scopes | Selection and skip behavior not modeled. |
| marketplace add/remove/list/info/update | Marketplaces → details/add/actions | Add loses Local; no-scope all-marketplaces Update not reachable because form always supplies a specific scope. |
| marketplace autoupdate/noautoupdate | Detail inverse action; all-marketplaces action | Inverse labels per scope exist, but layers and no-scope both-scope bulk forms are missing. Production bare autoupdate loops Project and User. |
| bootstrap / reload / help | Bootstrap when official absent; Settings Reload; Help | Reachable, with current typed signatures/flag catalog in Help. |

## Recheck log

Pending parent fixes and independent recheck. Do not interpret the existing 40
passing tests as coverage of the failing cases recorded here.

### First recheck after fixes

Re-ran `/private/tmp/pi-difference-probe.mjs` and a new independent
`/private/tmp/pi-difference-recheck.mjs`. Confirmed: new partial Update requires
explicit consent; the Partial filter excludes installed partial rows; User wins
regardless of insertion order; Local marketplace add preserves its layer; cold
remote Install applies fetched support before installing. Restricting installed
records to formatter lets bulk Update succeed despite unrelated blocked catalog
entries. Autoapply effective source follows Project Local and falls back to User
Base when the project is untrusted.

`support.mjs` now supplies structured component, option, runtime companion,
MCP implementation and trust/readiness examples, structural failures, remote
post-fetch verdicts and clean versus partial update candidates. These are
explicitly synthetic examples, not the production resolver. The previous blanket
LSP explanation is replaced with per-example support content.

Three further defects reproduced and sent to the parent:

- **PI-10:** A plugin with Base=false, Local=true and effective enabled=true still
  offers Disable when Base is selected. Invert the selected layer's value.
- **PI-11:** Successful Prune removes an orphan but adds no persistent reload
  state. Dry run should not add it; a nonempty actual prune should.
- **PI-12:** Update the partially-upgradable fixture with Partial, then Update
  again without Partial. The second run silently clears the partial status:
  `candidatePartial:false` left after the first run takes precedence over the
  actual `partial:true`. Candidate fields must not survive as a fictitious clean
  candidate after applying the update. Also check stale catalog merging in bulk.

The second independent recheck confirmed PI-10 through PI-12 fixed. The selected
Base layer offers Enable even when Local overrides it to on; actual nonempty
Prune adds reload state; repeat manual Update of the now-partial installation
requires consent and does not silently clear its support state.

### Final independent recheck

The final combined `verify.mjs`, `alignment-verify.mjs`, and `support-verify.mjs`
run passed 66 tests, zero failures, exit 0. Independent direct interactions
confirmed these additional repairs:

Final command: `node --test --test-reporter=dot
.planning/spikes/029-plugin-browser-terminal/verify.mjs
.planning/spikes/029-plugin-browser-terminal/alignment-verify.mjs
.planning/spikes/029-plugin-browser-terminal/support-verify.mjs`.
Runtime: Node `v26.15.0`. These SHA-256 values identify the tested dirty-tree
revision before the subsequent selected-row styling adjustment (cyan name,
muted metadata). They do not identify the final styled revision:

| File | SHA-256 |
| --- | --- |
| terminal.mjs | `ae0618242f4511c9a31857a548f67d772187f5dd77edeb58970302c22badb9fc` |
| support.mjs | `501cb1186303c32d2d9427724a04927171ea8933c73b2e428c642cbe76a8a1bf` |
| verify.mjs | `3c3dd46255fdf88c67e838d6382a2f31bdaa64851978e841d196c6ed61c66975` |
| alignment-verify.mjs | `d0b906bee4809bef36f0d2bd1b8ef30c8e865b078b3e7eef5f73a1646ab04e2a` |
| support-verify.mjs | `1108f5edbb6070066673d6a61ba616e74487afd3d8258faeec6b2812a68a1a6f` |

- **PI-13, fixed:** A disabled, recorded-partial installation no longer loses its
  gate exemption when a clean catalog object with a partially upgradable candidate
  is merged. `recordedPartial` preserves the current record separately.
- **PI-14, fixed:** Removing Local from a Base=false / Local=true installation
  removes the Local enabled value and recomputes effective Base=false. Apply no
  longer preserves a phantom Local override in the retained declaration.
- **PI-15, fixed:** Marketplace removal initially removed an auto-installed
  formatter required by an explicit root in another marketplace, contradicting
  its retention promise. The remaining-root dependency closure now retains it
  in both the preview and executed fixture state. An independent assertion probe
  checked retained/removed membership and both surviving records after execution.

PI-01 through PI-12 are addressed for the exercised fixture cases. In particular,
current sources now distinguish catalog candidates from installed targets, model
remote fetch verdicts before consent, use User folding and layer-specific inverse
actions, show structured support/recovery information, and rebuild Reset from
separate declarations after a Cancel-first confirmation. The support fixtures
include unsupported-only content, malformed hooks, unset option keys, dropped
handlers, MCP bundles and implementation limitations, missing companions,
disconnection/project-trust warnings, and current versus candidate support.

No production engine, filesystem transaction, network operation, real artifact
activation, or native visual parity is verified by these fixture observations.

## Final route and option inventory

This inventory follows the current router and flag catalog, then checks actual
controls in `rootItems`, `items`, `controls`, `openOperation`, and `commandFor`.
Read screens often consume model data directly; their existence is not a claim
that this prototype invokes the production read command. Emitted mutation commands
are captured in Messages. Plugin mutations return to the browser; explicit Reload
closes the fixture.

| Canonical command | Reachable control | Scope, options, and qualification |
| --- | --- | --- |
| `browse` | Browser root | No command flags. Browse is the user's latest accepted name, superseding the earlier Search label. |
| `list` | Browse; Installed; marketplace Browse plugins | All/Project/User read filter; optional marketplace via selection. Status filters Installed, Available, Unavailable, Partial, Remote use union semantics. |
| `search` | Browse search field and Filters | Same scope/status filters. Actual tokenizer/ranker handles terms and quoted phrases. `--limit` intentionally has no control: all matches are height-paginated by user decision. |
| `info` | Plugin → Info | Scope comes from the selected/folded record; explicit scope browsing reaches the other record. Local-only read. |
| `info --fetch` | Remote plugin → Fetch | Eligible remote sources get scope selection and fetched compatibility before returning. |
| `install` | Plugin Install; selected plugins → Install; Install in another scope | User/Project and Base/Local independent; `--partial`, `--map-model`. Batch emits one valid install command per plugin. |
| `update` | Installed plugin Update now; marketplace Update plugins; Installed Actions | Plugin, `@marketplace`, or all; one-scope and no-scope both-scope bulk routes; Base/Local, `--partial`, `--map-model`. |
| `fetch` | Eligible plugin Fetch; marketplace Fetch plugins; Installed Actions | Plugin, `@marketplace`, or all; one/both scopes. Omitted when source cannot benefit; no invented write-layer option. |
| `reinstall` | Installed detail; marketplace Reinstall plugins; Installed Actions | Plugin, `@marketplace`, all; one/both scopes; Base/Local. Disabled records are skipped. |
| `enable`, `disable` | Installed Space; installed detail inverse action | User/Project, Base/Local; inverse action recalculates for selected layer. Space applies the default Base action for the selected record's scope. |
| `uninstall` | Installed detail → Uninstall → options → consequence review | User/Project, Base/Local, `--keep-data`, `--prune`; Prune starts checked by accepted browser policy. Cancel-first confirmation. |
| `prune` | Installed Actions → Prune unused dependencies | User/Project, `--dry-run`; fixture orphan preview/removal keeps explicit roots and dependencies held by disabled roots. |
| `pending` | Changes → Pending | All/Project/User read filter. Fixture desired/realized diff, not production planner output. |
| `apply` | Changes → Apply scope; Apply all pending changes | Scoped command, or no-scope when multiple scopes have pending work. The fixture rebuilds selected declarations and records Reload. |
| `reset` | Settings → affected scopes / one scope → options → review | No scope selects incompatible scopes, else both; explicit scope selects that scope. `--keep-data`; retained declarations rebuild; Cancel first. |
| `autoapply` read/on/off | Settings → Autoapply; Info | User/Project and Base/Local; own unset distinct from off. Info shows all four own values and effective source. Selected-layer read is visible in the main row; Info is a superset of scoped read. |
| `import` | Settings → Import / Import both scopes | One scope or no scope. Route and command verified; detailed import preview/results remain unmodeled. |
| `bootstrap` | Browse/Marketplaces when official marketplace is absent | Fixed User target, no scope/layer controls. Fixture catalog addition, not a network check. |
| `reload` | Changes when needed; Settings Reload now | No flags. Clears fixture reload state and closes the fixture. |
| `marketplace add` | Marketplaces → Add | Editable source, User/Project, Base/Local. Source string is quoted in captured command; source validation/network remain synthetic. |
| `marketplace remove` | Marketplace → Remove → review | Name, User/Project, Base/Local; final versus shared declaration consequences. No invented Keep data flag. |
| `marketplace list`, `marketplace info` | Marketplaces list; detail → Info | All/Project/User list filter; chosen row supplies name and scope for Info. |
| `marketplace update` | Detail → Update marketplace; marketplace Actions | Named or all; one-scope and no-scope both-scope routes. Catalog refresh itself remains unmodeled. |
| `marketplace autoupdate`, `marketplace noautoupdate` | Named inverse action; marketplace Actions → Autoupdate | Named uses selected Base/Local. Unnamed uses All configurations / Local only and one/both scopes, matching the source's distinct bulk semantics. Mixed states show both actions with affected configuration counts. |
| `help`, `marketplace help` | Settings Help or `?`; command reference | Current catalog/signatures visible, long prose paginated. This read route is documentation; operation controls are listed separately above. |

Router aliases `ls`, `market`, `marketplace ls`, and `marketplace rm` share their
canonical UI routes. They need no duplicate buttons. No additional public
install `--force` control is invented. `Partial` says unsupported components are
omitted; it does not promise a generic collision bypass.

## Remaining prototype limits

- Import marks pending work but does not yet demonstrate discovered Claude
  installations, selected imports, skipped items, or per-item failures.
- Marketplace Update emits the command and feedback without refreshing a fixture
  catalog. Bootstrap/Add do not validate real sources or credentials.
- Map model is reachable and emitted; generated artifact names and actual model
  mapping are not demonstrated. Keep data is previewed and emitted, without a
  physical data-directory model.
- MCP adapter/built-in/neither and companion readiness are separate examples.
  Changing active implementation and projecting one installation across it is
  not an interactive fixture transition. Dependency cascade MCP baseline/no-new-loss
  policy is source-researched below, not reproduced by this synthetic engine.
- Dependency operations, Apply, and Reset use representative in-memory graphs
  and declaration maps. They do not verify production recovery, provenance,
  transaction rollback, dependency versions, or real companion loading.
- Duplicate marketplace names across scopes and arbitrary unsupported-component
  combinations are not exhaustively exercised. Fixture examples are representative,
  not a complete resolver compatibility test matrix.

These are implementation/evidence limits, not authorization to change Pi's
production behavior. Before connecting the TUI to real handlers, use production
result/plan objects for support, dependency consequences, recovery and outcomes.

## Exact source rules for the fixes

The inventory's retention summary must not become a blanket permission for manual
Update. `update-flow.ts:435` supplies the user's explicit partial flag.
`update-preflight.ts:798` widens it only for a recorded disabled plugin whose
stored compatibility is not installable. At lines 588–595 the active MCP view
must pass the strict gate unless partial is allowed. The `dropsNothingNew` branch
at line 491 requires a baseline-reader port (dependency cascade only), MCP-only
losses, and no newly dropped kinds. A direct user Update does not provide that
port. Reinstall instead supplies `partial:true` (reinstall-flow.ts:436), and skips
disabled records. Marketplace autoupdate supplies partial automatically
(update-flow.ts:1004). Apply convergence receives the record-derived permission
(line 1045). Previously partial is therefore not, by itself, consent for an
ordinary manual Update.

Autoapply's read route shows all four own values with unset distinct from off,
plus the effective value and its source. Scope/Local filters affect the file
list, not effective-value calculation. Untrusted-project values are excluded
from the effective result (`autoapply-setting.ts:99`). A setter writes exactly
one file and does not run Apply.

Named marketplace autoupdate targets one selected layer and refuses when only
the other layer declares the marketplace. Unnamed without Local targets every
declaring layer whose effective/own value differs; unnamed with Local targets
only Local. No scope means both Project and User. Local unset inherits Base or
the named marketplace's default (`marketplace/autoupdate.ts:42–60`). A bulk
control must therefore say All configurations / Local only, not imply that
omitting Local restricts a bulk operation to Base.

Reset's explicit scope bypasses generation selection. Without scope it selects
incompatible-generation scopes, or both if that set is empty
(`reset/reset.ts:372`). Sweep order is Project then User; successful scopes
rebuild in User then Project order from declarations. A minimal faithful fixture
needs an incompatible-scope set and separate desired records. The preview should
name targets and data treatment, default to Cancel, and show rebuild outcomes plus
Reload, rather than making every installed plugin disappear.
