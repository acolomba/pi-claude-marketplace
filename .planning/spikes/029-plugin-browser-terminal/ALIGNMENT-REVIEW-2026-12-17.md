# Independent TUI alignment review — 2026-12-17

Reviewer: separate `tui_alignment_review` agent. Applied `claude-tui-alignment/SKILL.md`, all four references (including `pi-differences.md`), and `claude-code-compat-research`. Read-only implementation review; the parent and its implementation workers made the fixes. This report is not production acceptance and does not claim every upstream flow was exercised.

## Study identity

- Worktree: `/Users/acolomba/.codex/worktrees/tui-terminal/pi-claude-marketplace`; branch `features/tui-terminal-prototype`.
- Starting candidate: `3bb36d59bff5a0489841f49e44cca36104d7b875`; merge base with main: `59fdfaca047170570741fefdc2b55276d73438d1`.
- Initial tree had only the existing untracked decision scratchpad. Rechecks include the parent's concurrent changes to `terminal.mjs`, `verify.mjs`, and new `support.mjs`; they are identified below as revised candidate, not as the starting SHA.
- Darwin 27.3.0; Node v26.15.0; installed Pi 1.9.1; isolated Claude **2.1.348**. Claude `/tui` returned **fullscreen** (saved `claude-renderer.json`).
- Independent server: `node scripts/tui-study/cli.mjs --candidate <absolute terminal.mjs> --artifacts /private/tmp/alignment-review-20261217`, URL `http://127.0.0.1:54821`. The user's preview on 51913 was not used or stopped.
- Claude fixture: fresh 45-plugin local marketplace under temporary `tui-study-session-aYa1EQ`, separate home/project/cache, scrubbed environment and dummy key. Harness requires and probes macOS sandbox restrictions before launch. Network and real credential access denied; successful session startup is evidence the harness accepted its isolation probe, not an independent audit of the sandbox implementation.
- Candidate is trusted local fixture code in a disposable HOME, not OS-sandboxed. Candidate operations mutate synthetic records, not real Pi installations.
- Grids: 44×16, 80×24, 100×32. Visuals: passive JSON replay through the maintained xterm.js viewer, Menlo 14, background `#16181c`, Playwright Chromium revision 1259. Installed the checkout's required Chromium revision after its initial launch reported the missing headless shell.
- Evidence root: `/private/tmp/alignment-review-20261217/`. Raw screens, recording envelopes, paired PNGs, and `matrix.json` retained locally. No native Ghostty interaction or appearance claim.

## Findings and fixes

| Priority | Starting-candidate finding and reproduction | Parent fix / independent recheck |
| --- | --- | --- |
| High | Installed → Actions → Update all included uninstalled unavailable catalog entries. Direct `openOperation('update', undefined, true); execute()` failed on language-tools instead of updating installed records. | Target installed records before update gating. Revised bulk Update with explicit Partial consent succeeds; installation count remains five. A newly degrading installed candidate can legitimately require consent. |
| High | Browse Partial filter included an installed partial record after installing review-kit. CLI partial filter means not-installed partially available. | Revised Partial filter excludes the installed review-kit; other status filters retain union semantics. |
| High | Info reduced support to generic Skills/Commands or LSP/Agents; unavailable rows lacked a reason. Missing runtime companions, unset options, and current-versus-candidate degradation had no presentation. | `support.mjs` adds synthetic cases and specific Info content. All nine status categories inspected. Thirteen independent consent/refusal/runtime cases passed; details below. |
| Medium | Changes exposed generic Apply rows but no actual pending plan. Explicit User filter still offered cross-scope Apply all. | Pending now opens a read-only named plan. Fresh 44×16 PTY showed `[project] Install formatter@marketplace-01`. Apply changes the fixture records and creates reload state; User filter omits Apply all. |
| Medium | Reset's “Preview” wording led only to an options screen and immediate execution. | Named Reset confirmation now lists target scopes, rebuild records, declaration retention, data handling and reload. Default Enter cancels; verified at 44×16 with visible fixed footer. |
| Medium | Help reference descriptions silently truncated at 44×16. “Long lists” lost `drag thumb`; status legend lost its tail. Paging could not reach the omitted text. | Read-only descriptions flatten into fully wrapped lines. Fresh PTY reached both omitted tails on the next page; actions remain reachable after prose. |
| Low | Detail metadata, support, description and Install were packed together despite ample height. List summary could touch scrollbar. | Added blank before actions at normal height and summary spacing. Independently inspected revised rendered PNGs; compact detail still fits. |
| Low | Browse showed Space-select help on installed/unavailable rows that could not be selected; absent version defaulted to invented `1.0.0`. | Fixed: independent 44×16/80×24/100×32 checks confirm no Space-select hint on installed/unavailable rows and Version: unknown for absent remote metadata. |

One proposed finding was withdrawn: requiring fresh Partial consent for a manual Update of an already-partial enabled plugin is the actual Pi manual-update contract. Parent's independent Pi reviewer traced `update-flow.ts` and `update-preflight.ts`; disabled-partial widening and dependency-cascade no-new-loss handling are separate paths. This review does not generalize the cascade rule to manual Update.

## Visual and interaction evidence

Initial paired PNGs: `claude-browse80.png` / `candidate-browse80.png`, `claude-detail80.png` / `candidate-detail80.png`. Revised candidate PNGs: `fixed-detail80.png`, `fixed-info44.png`, `fixed-reset-confirm44.png`. These were actually opened and visually inspected, not inferred from grids.

- **Spacing:** two-column margin, search glyph, blank lines around search, and two-line plugin entries are recognizably aligned. Revised detail action separation improves grouping. Claude places its panel below conversation content; candidate fills the viewport. Absolute top rows therefore differ intentionally.
- **Glyphs:** candidate preserves Pi `● ○ ◍ ◌ ◉ ⊖ ⊘`, instead of copying Claude installed checkmarks. Exclusive choices use round markers; independent selection uses square markers. Unsupported and runtime-requirement messages remain distinct.
- **Logo:** top three rows; full at 100 columns, sometimes partly covered by the menu at 80, and narrow-menu overlap at 44. The user explicitly allowed menu overlap. In the 57-view geometry matrix no body content occupied the logo rows.
- **Scrollbar:** thin `┃` thumb, `│` track, arrows, neutral gray and right inset visually match the reference's weight. Thumb proportions reflect different item counts. Claude hides it until hover; candidate always displays it for overflow, an accepted design choice. At 100×32 the reference arrow moved the first visible item from study-02 to study-03, and dragging the visible thumb to the bottom displayed study-37 through study-45. Earlier 80-column attempts missed the active hit region and are not counted as successful arrow/drag tests.
- **Focus:** reference distinguishes cursor and checked rows; Enter on checked discovery rows still opens details, whereas `i` installs selected plugins. Candidate exposes a visible Install selected control and options, required for its scope/layer/Partial choices. The final candidate highlights the plugin name and mutes marketplace/scope, preserving Pi status glyphs. The retained final Browse PNG was refreshed after this correction and independently inspected.
- **Search:** matching and no-match reference search Escape clear text while retaining input focus; the next Escape returns results. Candidate retains this behavior and per-tab queries. Search field uses `⌕`. Candidate text-edit caret movement/Home/End parity was not exhaustively tested.
- **Overflow:** a 57-view matrix covers six roots plus plugin/market details, filters, install, both removals, add, bulk, autoupdate, autoapply, help, command help and long message at all three sizes. No screen exceeded its terminal height; minimum body start was row 5 (one-based). This geometry result alone did not detect the Help content loss; the separate paging probe did.
- **Messages/footer:** history is a separate Pi surface. Long body reader, pagination, named recovery actions and fixed confirmation actions remain reachable. Notice placement is above pagination/help. No pixel claim is made for light theme or octant-font rendering in this review.

## Current Pi command and option routes

All candidate commands below are fixture simulations. Source inspection establishes command construction and available routes; it does not prove disk/network effects. `flag-catalog.ts` was the option inventory, with handlers consulted for scope semantics.

| Command / meaningful option | Candidate route and scope/layer choices | Evidence / limitation |
| --- | --- | --- |
| browse | Root Browse | Actual PTY all sizes; accepted name differs from Claude Discover. |
| list / search; installed, available, unavailable, partial, remote | Browse search + Filters + All/Project/User | List/search use ranked terms; status union inspected; installed partial exclusion rechecked. Pagination intentionally replaces `--limit`. |
| info; info --fetch | Plugin → Info; eligible Fetch | Complete reader observed in PTY; cold compatibility stays unknown. Fetch synthetic inspection can reveal partial or hard refusal. |
| install; --partial; --map-model; --local; --scope | Plugin → Install; checked rows → Install selected; Project/User and Base/Local | Partial on/off and remote/blocked cases directly exercised. Map-model command construction inspected; generated files not verified. |
| update; plugin / @market / bulk; --partial; --map-model; --local | Installed detail Update now; marketplace Update plugins; Actions one/both scopes | Installed-target bug corrected. Clean-current/degrading-candidate distinction rendered. Manual consent behavior preserved; real update/version downloads unverified. |
| reinstall; plugin / @market / bulk; --local | Installed detail, marketplace and bulk Actions | Route/options inspected; actual artifact rebuild unverified. |
| fetch; plugin / @market / bulk | Eligible plugin Fetch, marketplace Fetch plugins, bulk Fetch | Missing and mutable git sources eligible; local and immutable warm sources omitted. Source inspection and prior focused checks retained; real clone/cache I/O unverified. |
| enable / disable; --local | Installed Space toggle or detail inverse action → form | Boolean state and scope/layer route inspected; actual dependency/runtime disable cascades not established by fixture. |
| uninstall; --keep-data; --prune; --local | Installed → Uninstall → named Cancel-default confirmation | Scope/layer consequences are explicit. Browser prune defaults on by user choice. Other-layer retention and other-scope protection are modeled; real file/data removal unverified. |
| prune; --dry-run | Installed → Actions → Prune | Named route and flags; parent added dependency fixture behavior. Real dependency graph correctness is outside this review. |
| pending | Changes → Pending, All/Project/User | Newly implemented reader and specific fixture plan observed; no write occurs in reader. |
| apply | Changes → scoped Apply / All under All | Fixture state reconciliation independently exercised; reload persists. Does not prove real engine reconcile. |
| reset; --keep-data | Settings affected scopes / one scope → options → Reset confirmation | Scrollable consequences, visible scopes and Cancel default observed at44×16. Real recovery failures unverified. |
| autoapply [on/off]; --local | Settings → Autoapply → Scope/Configuration checkbox | Parent added effective-source display. Layer/precedence semantics source-reviewed separately; no actual load event here. |
| import; scope or both | Settings Import / Import both scopes | Reachable and constructs correct scope form; synthetic pending state does not verify source settings mapping, skips or imports. |
| bootstrap | Browse/Marketplaces when official absent | Explicit User-only operation, matching handler which rejects --scope. Real official download not performed. |
| reload | Settings Reload now; pending reload control | Candidate closes and logs reload request. Production Pi reload is not established by this fixture. |
| marketplace add; --local | Marketplaces → Add → Source + scope/layer | Form and source editing inspected. Revised local declaration ownership verified directly. Remote URLs/auth and catalog validation not verified. |
| marketplace list / info | Marketplaces root / detail Info | Scoped ownership, source and autoupdate visible; read-only paging. |
| marketplace update; one/all | Detail Update marketplace / Actions Update all | Canonical label; scoped form. Real catalog refresh unverified. |
| marketplace remove; --local | Detail Remove marketplace → options → consequences | Named Cancel-default confirmation; cascade explanation, data deletion and other-scope retention retained. Real dependency retention not proved. |
| marketplace autoupdate / noautoupdate; --local | Detail inverse action / bulk Autoupdate | Scoped/layered choices; mixed states can expose both counted actions by explicit user decision. |
| help / command help | Settings Help or `?`, then command | Complete read-only text paging rechecked; help is not substituted for a missing operation route. |

## Pi differences coverage

| Inventory topic | Evidence and result | Remaining limit |
| --- | --- | --- |
| Nine statuses | Revised fixture yields available, remote, partially available, unavailable, installed, disabled, partially installed, upgradable, partially upgradable; glyph/status views inspected. | Not a production resolver test; all component/status combinations are not enumerated. |
| Partial and hard gates | 13 independent install cases: partial/options refuse without consent and succeed with it; unsupported-only and malformed refuse even with consent; cold sources reveal partial/invalid outcomes. | Collision, transaction and dependency-cascade paths not executed. |
| Concrete support causes | Info names lspServers-only failure, malformed hooks command, unset workspace/apiToken, per-handler dropped prompt, SSE implementation limit, MCP bundle and WebSocket limits. | Synthetic causes, not parsed source artifacts. Every closed unsupported-kind case not exercised. |
| Soft dependencies | Missing pi-subagents and workflow companion do not block install; `{requires …}` remains separate from unsupported. | No companion installation or runtime invocation. |
| MCP implementation/readiness | Builtin SSE loss, adapter SSE supported/disconnected, neither active, and project trust warning rendered independently. | No real MCP session, implementation switch or approval lifecycle. |
| Scopes/layers/ownership | Exactly Project/User; Base/Local separate; read filters All; scope brackets; local marketplace declaration retained in revised model. Cross-scope plan and removal text inspected. | Real precedence and all layer cascades require production integration tests. |
| Desired/active/reload | Pending names planned work; Apply updates synthetic installation records and reload state; Reset preserves declared inputs in model. | Actual materialization, crash recovery and restart-free recovery untested. |
| Dependency/prune/data | Consequences visible; user-requested prune default retained; Keep data independent. | Fixture does not establish production data containment or dependency correctness. |
| Import/bootstrap/network | Explicit routes and labels; remote Info remains read-only before Fetch. | Import source mapping and live network/auth flows remain unverified. |

## Fresh upstream coverage and limits

Official sources discovered from the [documentation index](https://code.claude.com/docs/llms.txt), retrieved 2026-12-17: [Plugin commands](https://code.claude.com/docs/en/plugins/cli-reference.md), [Install and manage](https://code.claude.com/docs/en/plugins/install.md), and [Troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md). Documentation identifies terminal plugin entry points and scope options. It also describes Update now and marketplace autoupdate; documentation is not evidence those branches were executed here.

| Flow | Status | Exact fresh observation / limit |
| --- | --- | --- |
| Discover/search/details/back | observed | Actual local45 catalog; matching study-45 and no-match searches; Escape clearing; details/back preserves checked rows. |
| Selection and bulk install | observed | Space checked study-02/03; Enter opened study-03 details; Back retained checks; `i` installed both and closed the panel. |
| Single User install | observed | User action installed study-01 and closed panel with active notice. |
| Project/Local install variants | observed choices; execution unverified | Both choices appeared in detail. They were not installed in this pass. Pi excludes Local scope under SC-1. |
| Installed and disable | observed | Details offered Disable plugin, Favorites, Mark for update, Update now, Uninstall, Back. Disable returned list with applies-on-close notice; reopening hid disabled item behind Show disabled. |
| Enable, Update now, standalone uninstall | unverified execution | Controls/labels observed; execution not repeated in this pass. Prior reports are historical evidence, not fresh coverage. |
| Marketplaces/add | observed form | Add first row, source formats visible; canceled. Duplicate/invalid add branches not repeated. |
| Marketplace update | observed | Local marketplace refreshed with Updated 1 marketplace notice, stayed in detail. |
| Marketplace remove | observed confirmation/cancel | Named installed plugin and saved-data deletion; No,cancel default; Escape restored focused Remove action. Commit not executed. |
| Errors/recovery | observed error presentation | Denied built-in directory network displayed error and guidance to reopen/update/turn off. Actual successful remote recovery blocked by sandbox. |
| Scrollbar/resize | observed | Hover reveals thin bar;100-column one-item arrow and drag to37–45. At44×16 network warning leaves no usable list viewport; do not impose that failure on Pi. |
| Built-in/Favorites/Mark for update | observed upstream-only surfaces | Pi has no corresponding command in this extension; do not invent them merely to copy tabs/actions. |
| Autoupdate | documentation-only for this pass | Local reference marketplace menu omitted this action; its absence does not establish a universal upstream rule. |
| Remote downloads/auth/managed policy/component execution | unverified | Deliberately blocked or unavailable in local offline fixture. |

## Final recheck and cleanup

Final revised candidate passed the reported defect rechecks. At 44×16, 80×24 and 100×32, installed/unavailable rows omit inert Space-select hints and absent remote versions read unknown. Fresh final PTY capture shows the summary/scrollbar gap and grouped detail actions. The last name-only selection-color correction was captured from another fresh candidate and independently viewed.

Retained paired evidence: [Browse comparison and detail pairs](evidence-2026-12-17/README.md), with [exact input events, dimensions, renderer and final source SHA-256 hashes](evidence-2026-12-17/metadata.json). The four PNGs are deliberately small evidence selections; raw recordings and extra screens remain temporary under `/private/tmp/alignment-review-20261217/` and `/private/tmp/alignment-review-20261217-final/`.

Independent verification comprised the 57-view geometry matrix, 13 consent/runtime/refusal cases, specific pending/apply/filter/metadata assertions, actual PTY navigation and passive rendered-image inspection. Parent reports its 66 regression checks pass; this reviewer did not rerun that whole suite or production `npm run check`. No production source was edited by this reviewer.

Owned Claude session `895285da-fb25-4395-9bcb-e1735b8739ff` exited via `/exit` with `exitCode: 0`; all candidate sessions exited with code 0 and were stopped. The main reviewer server on 54821 and final candidate-only server on 55692 were stopped; temporary helper scripts removed. Recordings remain. The user's preview on 51913 was left alone. No complete production rewrite or all-upstream-flows approval is implied by this report.
