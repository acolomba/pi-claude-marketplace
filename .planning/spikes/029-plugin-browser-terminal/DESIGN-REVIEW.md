# Independent terminal design review

Reviewed 2026-12-16 by a separate agent. This reviews the design fixture, not a
production implementation. The design is suitable for further interactive review;
it is not yet a complete behavioral replacement for the command surface.

## Evidence and boundaries

Claude Code **2.1.348** ran in the parent's isolated temporary home, with a dummy
API key, network denied, and 45 local fixture plugins. I controlled this real PTY
independently and installed only `study-01`, `study-02`, and `study-03` from that
fixture. The recorded stream is `claude-review.events.json`; the final screen is
`claude-review.screen.txt`. An independent prototype PTY was also used. CodeGraph
was consulted before examining Pi's router, flag catalog and operation handlers.

The supplied Computer plugin exposes no control tools in this session. These are
real terminal observations rendered through xterm.js, **not Ghostty observations**.
In this Claude mode, long plugin lists display counts above/below the viewport;
I did not observe a draggable right-hand scrollbar. Ghostty-specific scrolling,
mouse behavior and octant-font coverage remain unknown. The user's scrollbar
requirement remains valid without claiming it was verified upstream here.

Official references retrieved on this date:

- [Install and manage plugins](https://code.claude.com/docs/en/plugins/install.md)
- [Plugin command reference](https://code.claude.com/docs/en/plugins/cli-reference.md)
- [Plugin loading reference](https://code.claude.com/docs/en/plugins/loading.md)
- [Marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)
- [Troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md)

The docs corroborate detail-first installation, command versus panel entry
points, scope-sensitive records, and separate declared/fetched/loaded states.
They do not establish that every CLI feature appears in every interactive panel.

## Live findings

| Surface | Direct observation | Design consequence |
| --- | --- | --- |
| Navigation | Left/right changes tabs, including from installed details; Escape returns to a list. | Retain these keys; reserve left/right within a focused radio group. |
| Discovery | Checkbox selection is separate from the current-row cursor. Enter opens details. | Keep independent cursor and selection indicators. |
| Selected installation | After two selections, the footer offers `i` with the count. It installs immediately in user scope and closes. | Add `i` as a shortcut to our explicit options screen. Preserve the user's persistent browser and Pi options. |
| Marketplace browsing | Installed rows remain visible but have an installed status instead of install checkboxes. | Do not select installed or unavailable rows for installation. |
| Details | Status, marketplace, scope, version, description and components precede compact action rows. Initial focus is on an action. | Metadata must not be a no-op selectable item. Show support before install. |
| Installed actions | Disable, favorite, mark for update, update now, uninstall, back. | Disable/enable first; retain Pi actions. Favorites and built-in inventory are outside this rewrite's existing feature scope. |
| Space on Installed | Marks the fixture to turn off; panel stays open and explains when changes apply. | Match the shortcut, using Pi's explicit reload notice. |
| Marketplace details | Source, available count, installed names, last refresh; browse/update/remove. | Show these facts and separate catalog refresh from updating installed plugins. |
| Errors | An offline directory error remains visible alongside usable local data. Enter on the error opens its marketplace details. | Messages should retain subject and useful recovery routes, not just a generic Retry. |
| Long lists | Page Down changes focus and the visible window; more-item counts indicate overflow. | Page navigation must move visibly and keep the focused row on screen. |

Confidence is high for these local-fixture flows. Network-backed installs,
credentials, remote providers, update failures, and all upstream-only features
were not exercised.

## Findings addressed during the review

The parent received these findings immediately. A subsequent source read confirms
the following changes; this is source confirmation, not a claim that I reran the
parent's complete verification suite:

- Marketplace-wide update/fetch/reinstall now use `@marketplace` targets.
- Multi-install records explicit per-plugin commands rather than a targetless install.
- Fixture installations use independent `plugin@marketplace:scope` records.
- Retry retains and reruns an operation intent instead of reporting success alone.
- Installed Space toggles enablement. Selected install has an `i` shortcut.
- Already-installed and unavailable rows cannot join install selection.
- New operation defaults use user/base; installed or marketplace actions retain
  their specific record scope.
- Plugin and marketplace metadata are no longer the first no-op action, action
  menus use compact rows, and footer instructions vary by context.
- Apply-all, import-both and reset-affected routes are being added; command help
  now reads the real flag catalog.

## Remaining acceptance checks

These must remain explicit until the parent verifies the final source. They are
not all requirements to implement production orchestration inside this fixture.

1. **Preserve complete command meaning.** A form that always writes one explicit
   scope cannot represent every no-scope command. The table below identifies the
   relevant distinctions. Reset also needs a truthful preview of affected scopes;
   it is not an uninstall-all operation.
2. **Search semantics must match its explanation.** The reviewed implementation
   used a single substring test while Help described AND terms and quoted phrases.
   Use the existing parser/ranker or make the prototype's limitation explicit.
3. **Keep choice representations consistent.** Autoapply must use the agreed
   square toggle or round On/Off group, not an unlabeled cycling action.
4. **Complete the Help index.** Include list, info, bootstrap and reload and real
   positional signatures, not only flag descriptions. Aliases can link to the
   same canonical topic. Reload should be reachable even when no pending badge
   exists, since the command permits it.
5. **Model operation states before production sign-off.** Loading, cancellation,
   partial bulk failure, retry, empty prune previews, import selection, dependency
   effects, configuration inheritance and full component support need representative
   fixtures. Instant success cannot validate these flows.
6. **Separate facts from action targets.** A catalog's marketplace scope is not
   necessarily a plugin's installation scope. Show both when they differ; test a
   plugin installed in both scopes and duplicate marketplace names across scopes.
7. **Retain context on return.** Ensure filters, selection, cursor and page survive
   detail/back navigation and resizing. Search-marketplace filters must not silently
   hide Installed rows. No actions should leave the cursor on an invisible row.

## Pi command coverage audit

Source anchors: `edge/router.ts`, `edge/flag-catalog.ts`, the handlers under
`edge/handlers/plugin/`, and `orchestrators/plugin/prune.ts`.

| Command family | Required UI meaning |
| --- | --- |
| list / search | All/Project/User; five status filters; marketplace filter; search terms/phrases. Browser pagination replaces the requested limit control. |
| info / info --fetch | Local details versus explicit cache fetch. Remote unknown components must not appear as already inspected. |
| install / update | Scope, Base/Local, Partial and model mapping. Partial covers collisions as well as unsupported components. |
| update / fetch / reinstall | One plugin, `@marketplace`, or no positional target. Fetch has no Local/Partial/model options; reinstall has Local but no Partial/model options. |
| enable / disable | Qualified plugin, chosen scope and Base/Local layer. Installed Space is a shortcut to the same intent. |
| uninstall | Qualified plugin, scope, Local, keep-data and prune. Browser explicitly supplies the user-requested default `--prune`. |
| prune | No plugin target; optional scope and dry-run. Omitted scope defaults to **user**. Preview and execution must be distinguishable. |
| pending / apply | Read all by default. No-scope apply covers both scopes, project first; scoped apply only that scope. |
| reset | No-scope reset chooses incompatible-generation scopes, or both when neither is incompatible. Keep-data is independent; no Local flag. |
| import | Omitted scope selects project and user; explicit scope selects one. No Local flag. |
| autoapply | Bare form reads values with optional scope/Local filters. On/off writes user/base by default. A setter screen alone must not obscure effective versus declared values. |
| marketplace management | Add/remove and autoupdate/noautoupdate have Local; info/list/update do not. Optional marketplace name on refresh and automatic updates must have all-marketplace routes. |
| bootstrap / reload / help | Bootstrap is fixed official source/user scope. Reload has no arguments. Help includes search and marketplace topics. |

## Licensed differences and recommendation

Keep TUI-S01–TUI-S18: Search naming, Messages history and count, persistent browser,
reload action, bootstrap, two scopes, independent configuration layer, Partial,
original Pi status glyphs, default uninstall pruning, adaptive pages, and draggable
scrollbar. These are user-approved or Pi-specific. Do not add Claude's local scope,
built-in catalog, favorites or upstream-only command families just to copy its tabs.

Use Claude's compact navigation and information order around those differences:
stable tabs, searchable lists, one clear cursor, contextual footer, static metadata,
then immediate actions. Keep details and options separate at 80×24; this gives the
Pi-specific choices room without crowding the action list. The terminal prototype
is the right review surface; production parity still needs shared command intents
and behavioral scenarios against the real host.

## Parent resolution pass

After the review, the parent implemented and checked these changes:

- Installed details now start with Enable/Disable, followed by Update now,
  Reinstall and Uninstall. Metadata stays above the action list.
- Search uses the actual `tokenizeArgs`, `rankMatch` and `compareSearchHits` exports.
  Typed multi-term searches, quoted phrases and phrase-order rejection are tested.
- Autoapply uses `[x]` / `[ ]`. Help includes list, info, bootstrap and reload,
  positional signatures, and flags from the real catalog. Settings always offers Reload.
- Apply all, Import both and Reset affected expose their no-scope intents without
  inventing a third scope. Bulk update/fetch/reinstall have both-scope routes.
- A plugin can be installed independently in Project and User, then removed from
  one without affecting the other. Wrong-scope removal fails without mutation.
- Installed ignores Search's marketplace/status filters. Remote plugin details
  offer Fetch and inspect before displaying component details.
- Retry reruns the saved target and options; Messages can open the affected plugin
  or marketplace. Each command in a batch remains readable in message details.
- The native component ran as a custom overlay inside an isolated real Pi session.
  Fourteen focused checks and actual xterm keyboard/mouse checks passed.

Still open before production sign-off: acceptance items 5 and the duplicate-marketplace
part of 6; full reset/import/prune and configuration-inheritance semantics remain
fixture simplifications. The exact octant logo and Ghostty-specific behavior are
also unverified. The prototype does not claim a completed command implementation.

## Fullscreen follow-up

On 2026-12-16, the parent observed Claude Code 2.1.348 in a fresh isolated PTY.
The `/tui` response explicitly reported fullscreen rendering. The probe used
`serve.mjs`, its 45-plugin local fixture, a temporary home, and denied network
and real credential access. The recording is `claude-fullscreen-review.events.json`.
Claude enabled mouse modes 1000, 1002, 1003, and 1006. It exited with code 0.

This resolves the earlier scrollbar uncertainty for the terminal protocol:

- At 100×32, hover input `ESC[<35;96;20M` revealed a right scrollbar on Discover.
  The arrows were at column 97, rows 12 and 30.
- A down-arrow press/release at column 96, row 30 moved the first visible item
  and cursor from `study-01` to `study-02`. The adjacent cell was in its hit area.
- Page Down then moved focus to `study-10`, with `study-03` first visible.
- A thumb drag from column 97, row 15 to row 28 displayed `study-37` through
  `study-45`, with focus on `study-37`.
- Moving the pointer outside the list hid the scrollbar.
- Space, Enter, then Escape retained the checkbox and focus on `study-37`.
  Returning from details shifted the visible range to `study-30` through `study-37`.
- Resizing to 80×24 retained that selection and focus, displayed `study-34`
  through `study-37`, and shortened the footer help.

The [fullscreen documentation](https://code.claude.com/docs/en/fullscreen.md#use-the-mouse),
retrieved on the same date, corroborates hover visibility, track clicks, thumb
dragging, and one-row arrow movement. Confidence is high for the observed fixture
interactions. This probe used terminal tools and a headless character grid. It
did not use Computer, Ghostty, or browser automation. Ghostty font rendering and
operating-system mouse behavior remain unverified. Computer became available
after an app restart but explicitly denied access to Ghostty.
