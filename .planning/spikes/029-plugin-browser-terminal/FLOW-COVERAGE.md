# Claude plugin TUI flow coverage

Independent follow-up, 2026-12-16. This is a broader inventory of observed flows,
not a claim that every Claude plugin flow or the complete Pi replacement was
verified. The earlier review was partial. This pass found substantive scope and
removal behavior that the earlier review did not cover.

The subsequent independent image review is recorded in `VISUAL-REVIEW.md`.
It inspected the actual captured pixels and led to the thin scrollbar, inset,
and contrast corrections. After both flow probes exited, the parent stopped
the research server and confirmed that its disposable Claude fixture was removed.
The prototype viewer was restarted separately from that research state.

## Evidence and method

Installed Claude Code: **2.1.348**. `/tui` reported `Current renderer: fullscreen`.
I controlled a fresh session through the isolated terminal harness, initially at
100×32 and then 80×24. The fixture contained 45 local skill-only plugins. Its
home, configuration, project, cache, and marketplace were disposable. Network
access and real credentials remained blocked throughout. I installed study-01
in project scope, study-02 and study-03 through bulk user-scope installation, and
later study-01 in local scope. All changes occurred inside the fixture.

Session: `216710d0-10a2-4ed9-b3c4-ab190ec55e33`.
The full input/output/resize recording is
`claude-216710d0-10a2-4ed9-b3c4-ab190ec55e33.json` in the harness artifact directory
`/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/plugin-terminal-study-APckay/`.
Named screen captures and another recording copy are in
`/private/tmp/claude-flow-coverage/`. The names below refer to those JSON captures.
The session exited with code 0, `/stop` saved the recording, and the temporary
helper was removed. The shared harness was left running for its owner to clean up.

This review inspected terminal character grids and the actions that produced
them. The passive browser comparison could not open in this child agent:
Computer returned `Browser is not available: iab`. Therefore this reviewer does
not claim a pixel-level comparison. The parent arranged a separate visual review.
No Ghostty observation or blocked-app workaround occurred.

Official documentation retrieved on 2026-12-16:

- [Index](https://code.claude.com/docs/llms.txt)
- [Install and manage plugins](https://code.claude.com/docs/en/plugins/install.md)
- [Plugin command reference](https://code.claude.com/docs/en/plugins/cli-reference.md)
- [Fullscreen rendering](https://code.claude.com/docs/en/fullscreen.md)

The install documentation describes scopes, component summaries, and activation
outcomes. The command reference distinguishes shell commands from the session
panel and explicitly says its option tables are not exhaustive. The fullscreen
reference documents mouse scrollbars and rendering-mode differences. Documentation
does not establish that every CLI option has a panel route.

## Status meanings

- **Observed pass:** I exercised the stated Claude flow and observed its result.
  This does not mean that the corresponding Pi implementation passed.
- **Observed difference:** Live evidence identifies a meaningful difference from
  the current Pi design or fixture.
- **Docs-only:** Documentation establishes the contract, but this flow was not
  executed in the probe.
- **Unverified:** The exact behavior remains untested, including alternate
  branches of a partly observed flow.
- **Inapplicable:** An upstream feature has no counterpart in the agreed Pi scope.
  Its UI can still provide useful design evidence.

## Flow matrix

| Flow | Status | Exact observation or boundary | Evidence |
| --- | --- | --- | --- |
| Open panel, five upstream tabs | Observed pass | Discover, Installed, Built-in, Marketplaces, Errors were all visited. Left/right switches tabs, including from some detail screens. | discover, builtin-list, marketplaces, errors |
| Discover long catalog | Observed pass | 45 local entries, cursor distinct from checkboxes, two-line entries and a more-items count. | discover |
| Search with no matches | Observed difference | Typing `/zz-no-result` showed explicit no-match text. Escape cleared the query and left search focus, The prototype now matches this behavior; the follow-up also verified successful and empty searches. | search-empty, search-clear |
| Search filters | Unverified | No separate upstream Filters control appeared in these screens. This does not prove none exists in every mode. Pi's status/marketplace/scope filters remain required. | discover |
| Available-plugin details | Observed pass | Name, marketplace, description, unknown-component notice, trust text, then three scope actions and Not now. | install-detail |
| Single project install | Observed difference | Choosing project scope installed study-01, closed the panel, and reported active now. Pi stays open and offers its own apply/reload semantics. | project-install-result |
| Bulk selection | Observed pass | Space selected study-02 and study-03 independently of the cursor. Footer changed to `i to install 2`. | bulk-selected |
| Bulk user install | Observed difference | `i` immediately installed both in User, closed the panel, and reported the count. Pi deliberately presents its additional options and keeps the browser open. | bulk-installed, installed-list |
| Single local install | Observed difference | Local choice installed study-01; subsequent detail explicitly showed Scope: local. Pi has exactly two scopes and must not introduce a third. | local-scope-installed, installed-local-detail |
| Standalone user-scope detail action | Observed pass | Name-only `/plugin install study-04` opened details. Selecting User installed the fixture, closed the panel, and reported active now. Installed detail confirmed Scope: user. | extra-user-install-detail, extra-user-installed, extra-user-detail |
| Already-installed catalog entry | Observed pass | Marketplace browse retained installed entries, showing a check and installed label instead of a selection checkbox. General Discover omitted the installed entries in this fixture. | market-browse, discover-after-install |
| Empty Installed | Observed pass | With no installed external plugins, the list offered All 11 built-in plugins. It was not an entirely blank panel. | installed-empty |
| Installed grouping and detail | Observed difference | List grouped Project and User, or Favorites. Detail showed status, scope, version, description, installed skill name, then actions. Pi currently emphasizes scope filters and row scope labels. | installed-detail, installed-list |
| Disable through detail | Observed difference | Returned to Installed with an off marker and feedback saying changes apply when closing the menu. | disable-detail |
| Enable through Space | Observed difference | Queued a will-turn-on marker and persistent apply-on-close footer. Pi must retain explicit reload state. | enable-space |
| Favorite shortcut | Inapplicable | `f` moved the fixture to Favorites. Details changed Add to favorites to Remove from favorites. No Pi favorite feature was requested. | favorite, installed-favorite-detail |
| Mark for update on local source | Observed difference | Action stayed in details with an inline error explaining that local plugins cannot be updated there and naming their source path. | mark-update |
| Update now on local source | Observed difference | Reported already at latest version, closed the panel, and automatically ran /reload-plugins. This differed from Mark for update. | update-local-error |
| Project uninstall confirmation | Observed difference | Explained shared settings versus local override. Default action was Disable for me, followed by Uninstall for everyone and No cancel. | uninstall-result |
| Project uninstall execution | Observed pass | Choosing Uninstall for everyone removed only the fixture project record, returned to Installed, and said it applies on menu close. | project-uninstalled |
| Disable-for-me uninstall alternative | Observed difference | On project study-05, choosing Disable for me returned to Installed, retained the Project row with an off marker, and reported a disable in .claude/settings.local.json that applies on close. Do not assume Pi --local has identical semantics. | extra-disable-me-confirm, extra-disabled-for-me |
| User/local uninstall variants | Observed difference | User study-04 and local study-01 uninstalled immediately from the detail action, without the project confirmation. Both returned to Installed with applies-on-close feedback. | extra-user-uninstall-confirm, extra-local-uninstalled |
| Marketplace source form and cancel | Observed pass | Source field documented GitHub, SSH, URL, and folder forms. Escape returned to management. | market-add-form, market-add-cancel |
| Add local marketplace | Observed pass | Re-entering the known fixture path after removal succeeded and opened its catalog. | market-readded |
| Duplicate local marketplace add | Observed pass | Submitting the same absolute fixture path reopened its catalog without an error. Returning to Marketplaces showed one tui-study row, not a duplicate. | extra-duplicate-error, extra-duplicate-list |
| Invalid local source and cancel | Observed pass | `./does-not-exist` stayed in the form with a path-does-not-exist error and retained the typed value. Escape returned to Marketplaces with the valid fixture intact. | extra-invalid-error, extra-invalid-cancel |
| Marketplace detail | Observed pass | Source wrapped across lines, available count, installed plugin names, Browse, Update marketplace with date, Remove. | market-detail |
| Marketplace browse/back | Observed pass | Opened a catalog under the marketplace name; Escape returned to its details. | market-browse, market-back |
| Refresh local marketplace | Observed pass | Stayed in details with Updated 1 marketplace feedback. | market-refresh |
| Marketplace automatic-update setting | Docs-only | The local fixture detail had no automatic-update action. Remote-source variants and their controls were not exercised. Do not claim that the setting is absent everywhere. | market-detail; install reference |
| Marketplace removal confirmation | Observed difference | Defaulted to No cancel; named two installed plugins and warned that their settings and saved data would also be deleted. | market-remove-confirm |
| Marketplace removal execution | Observed difference | Removed the fixture marketplace and its installed plugins, closed the panel, then auto-reloaded with zero plugins. Pi cascading and configuration-layer behavior were subsequently traced and added to the prototype review flow. | market-removed |
| Discover without local marketplaces | Observed pass | With the directory unavailable, said no plugins could be shown until it loaded. | discover-no-market |
| Errors with usable local data | Observed pass | Directory failure coexisted with a usable local marketplace. Errors exposed a selectable subject and recovery explanation. | discover, errors |
| Error resolve | Observed pass | Enter opened the affected directory's marketplace detail rather than a generic retry dialog. | error-resolve |
| Offline retry | Observed pass | Update marketplace failed under the enforced network sandbox and reported that one marketplace could not refresh. | error-retry |
| Directory disable recovery | Inapplicable | Built-in directory Turn off states installed plugins remain installed. It closed the panel and reloaded. This is distinct from removing a local marketplace. | directory-off |
| Errors empty after recovery | Observed pass | After disabling the unavailable directory, Errors displayed No plugin errors. | errors-cleared |
| Built-in inventory and details | Inapplicable | Eleven entries grouped by Interface, Commands, What Claude sees, Skills and agents, Background. Detail included default, ID, builtin scope, Disable/Favorite/Back. Toggle action was not executed. | builtin-list, builtin-detail |
| Adaptive compact list | Observed pass | At 80×24, six two-line catalog entries fit, and help was shortened. | resize-80x24 |
| Compact detail overflow | Observed difference | Metadata scrolled with Page Up/Down while action rows remained visible. The prototype now offers Read full details with bounded pagination and one-line arrow scrolling. | local-scope-detail, installed-local-detail, detail-scroll |
| Scrollbar hover, arrows, drag | Observed pass, earlier probe | Established in the earlier fullscreen evidence, not rerun during this flow pass. Glyphs and hover must not be inferred from an idle text capture. | ALIGNMENT-REVIEW.md; research skill evidence |
| Root exit and reload outcomes | Observed difference | Escape closes the root. Some actions returned to lists; installs and several marketplace actions closed and emitted reload summaries. Pi intentionally keeps the browser open. | panel-exit, project-install-result, market-removed |
| Remote/authenticated operations | Unverified | Network remained blocked. Downloads, auth prompts, rate limits, remote updates, official metadata/context-cost fields and successful directory recovery were not exercised. | Probe isolation |
| MCP setup, hooks, components beyond one skill | Docs-only / unverified | Installed fixture plugins had one skill only. Configure prompts, MCP credentials, server failures and rich component inventories need different fixtures. | Install reference |
| Partial batch failure and cancellation | Unverified | The local installs completed too quickly to establish cancellation, concurrent progress, or mixed success/failure behavior. | — |

## Concrete design follow-ups

1. **Implemented: scope-aware uninstall review.** The review names User or
   Project, Base or Local, saved-data effects, and pruning. A declaration shared
   by both configurations keeps the installation and skips pruning; selecting
   the wrong configuration refuses removal. Other-scope installations remain.
2. **Implemented: marketplace removal review.** The review names affected and
   retained fixture plugins, explains data deletion and final-declaration cleanup
   across both configuration files, and retains other-scope records. Conditional
   dependency retention is explained; the fixture has no dependency graph.
3. **Implemented: full detail content.** Read full details opens a read-only,
   paginated view. Arrows scroll one line, Page Up/Down changes the viewport, and
   Escape returns to the action menu. Long descriptions have an explicit link.
4. **Implemented: search Escape.** Fresh Claude 2.1.348 probes established that
   Escape clears a focused nonempty query and retains input focus. From an empty
   input it returns to the list; from the list it closes the panel, even when the
   query remains nonempty. The prototype follows this in its search fields.
5. **Represent pending effects and failures precisely.** Keep Pi's accepted
   persistent browser and explicit Reload. Model declared, applied, and active
   states, meaningful failure subjects, and operation-specific recovery. A generic
   completed toast is not enough to establish production parity.

Preserve all accepted Pi choices, including iconography, Search naming, Messages
history, two scopes, configuration layers, Partial, bootstrap, adaptive pagination,
and single-item scrollbar arrows. The parent corrected the scrollbar from a solid
bright block to thin neutral glyphs. This reviewer can confirm that the recorded
Claude grids use line-shaped glyphs, but cannot certify pixel weight or palette
from grids alone. A separate rendered-image review is needed for that judgment.

## Remaining limits

The follow-up closed the listed standalone-user-install, user/local-uninstall,
project-personal-disable, duplicate-add, and invalid-local-source gaps. Remote
behavior, all combinations of permissions and scopes, alternate component kinds,
and every upstream command were not exhaustively tested. No claim of
complete plugin-TUI coverage or production readiness is warranted. The new
scope-aware uninstall, cascading marketplace removal, and detail-overflow findings
show why the initial behavior checks could not substitute for a full flow review.


## Follow-up closing local-flow gaps

A second fresh terminal session, `7b917343-281e-47c0-87e1-ff482876e45d`, reused
only the same disposable fixture. It covered the additional local flows reflected
in the matrix above. The capture labels beginning `extra-` refer to this pass.
The misleading historical capture name `extra-duplicate-error` contains a
successful catalog reopening, not an error. Likewise `extra-user-uninstall-confirm`
contains the immediate uninstall result, because no confirmation appeared.

The second recording is
`claude-7b917343-281e-47c0-87e1-ff482876e45d.json` in the same artifact directory.
Its copy is `/private/tmp/claude-flow-coverage/extra-recording.json`. The process
exited with code 0, `/stop` preserved the recording, and its helper was removed.
No reviewer sessions remain. Fixture cleanup belongs to the parent harness owner.

The scope distinction is now directly observed across all three upstream install
scopes: Project uninstall offers shared removal versus personal disablement,
whereas User and Local uninstall execute immediately. The personal-disable branch
leaves the Project installation visible and reports a local configuration override.
This is UI evidence of the intended action, not a separate disk-state or cross-user
integration test. Pi's corresponding behavior still needs its own contract analysis.


## Verification of the requested fixes

The new behavior is covered by 27 prototype checks in `verify.mjs`, including
44×16, 80×24, long-description paging, active-search Escape, confirmation/cancel,
wrong-layer refusal, shared declarations, and removal confined to one scope.
The independent follow-up is in `REMOVAL-DETAILS-REVIEW.md`.

These are executable design fixtures. They do not mutate actual plugin data or
implement a dependency resolver. Production integration must obtain affected,
retained, dependent, and prunable records from the real operation plan; it must
not copy the fixture's simplified declaration model. Pending/apply/reload and
operation-specific failures remain separate work.
