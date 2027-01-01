# Independent Claude alignment review

Parent verification after the review: the restarted harness now clips `/screen`
to the advertised terminal width. A 100-to-44-column resize returned no offscreen
cells and retained the visible plugin list. All 20 focused checks, the existing
xterm keyboard/mouse check, and the real Pi overlay check passed. The isolated
Claude fixture was removed after all research sessions exited.

Reviewed 2026-12-16 against terminal prototype commit `b8378a219`, before the
parent's follow-up fixes. This review covers the design fixture, not production
behavior. The direction is sound, with four concrete interaction fixes below.
Production implementation still needs the operation-state scenarios listed here.

## Method and evidence

I read the accepted choices in `../../sketches/MANIFEST.md`, the prior
`DESIGN-REVIEW.md`, and the upstream research skill. CodeGraph supplied the current
prototype source and callers. I independently controlled a fresh prototype PTY
and Claude Code 2.1.348 through the loopback research harness, without Computer,
browser automation, or access to the user's running Ghostty session.

Claude used the existing disposable home, project, cache, and 45-plugin local
marketplace with network and real credentials blocked. Both independent sessions
exited with code 0 and were stopped through the harness. The server remains under
the parent's control. Raw recordings were saved in its printed artifact directory:

- `prototype-e1cc385f-eb31-4291-b931-d7c5a5f30b98.json`
- `claude-3e8127ce-96cb-46c6-8d19-60099a56cff9.json`

The parent's additional fullscreen captures establish hover, arrow, drag, paging,
and resize behavior. These are real terminal character-grid observations. They do
not establish Ghostty font appearance or operating-system pointer behavior.

Official sources retrieved on this date through the documentation index:

- [Documentation index](https://code.claude.com/docs/llms.txt)
- [Install and manage plugins](https://code.claude.com/docs/en/plugins/install.md)
- [Plugin command reference](https://code.claude.com/docs/en/plugins/cli-reference.md)
- [Fullscreen rendering](https://code.claude.com/docs/en/fullscreen.md)
- [Keyboard bindings](https://code.claude.com/docs/en/keybindings.md)

The installation reference supports description and component information before
scope actions. The command reference distinguishes session panels from shell
commands and warns that its tables do not enumerate every option. The fullscreen
reference documents hover scrollbars, dragging, track clicks, and single-row
arrows. The keyboard reference separates plugin and tab navigation contexts.

## Fix before the next design review

| Priority | Finding and evidence | Recommended change |
| --- | --- | --- |
| High | Radio clicks select the wrong value. On the initial 100×32 prototype, clicking the already-selected All label at cell (16,6) changed it to Project. `choice()` cycles values, and `render()` assigns the whole control line to that action. | Give each radio option its own hit target. Clicking All must select All, including when it is already selected. Keep arrow keys for stepping among choices. Cover inline root controls and wrapped operation choices. |
| High | Search text leaks across unrelated tabs. Search `/review`, Enter, then click Marketplaces at (25,2): the new view shows `Search: review` and `No matching items.` Claude Discover `/study-01`, Enter, then Right three times shows its marketplace list without that filter. | Store query text per view, as scope already is. Preserve each view's query on return. Marketplace Browse must deliberately set the intended plugin filter and avoid an unrelated old query hiding its plugins. |
| Medium | Plugin details omit the description. The prototype review-kit screen shows identifier, status and support summary, then actions. Claude study-01 details show `Local UI research fixture 1` before installation choices. | Display the description before actions, with bounded wrapping. Preserve component knowledge and Partial information. Do not turn metadata into a selectable no-op row. |
| Medium | Selected install loses its target identity on the form. Space then `i` opens an `Install` screen with scope, configuration and toggles, but no selected names or count. `header()` only handles a single subject's name, whereas batch subjects are arrays. | Show the selection count and a reviewable target list, including selections outside the current page/filter. Keep options separate from details at 80×24. The final action must identify the batch it will affect. |

All four findings have high confidence from live reproduction plus source. The
first and fourth are basic control/operation clarity issues. The second and third
also have direct upstream comparisons. They require no change to Pi's scope model
or accepted feature differences. The parent received them during the review.

## Keep the accepted differences

Keep Search, Installed, Marketplaces, Changes, Messages, and Settings. Keep the
browser open after operations, with explicit Reload. Keep bootstrap when the
official marketplace is absent, All/Project/User read filters, User/Project writes,
and the independent Base/Local configuration choice. Preserve Partial support,
original status glyphs and logo, default uninstall pruning, message history and
count, adaptive pages, and the bottom feedback area. These have user approval in
TUI-S01 through TUI-S22 or follow the Pi capability/scope decisions.

Do not import Claude's local scope, Built-in inventory, favorites, or unrelated
command families just to match its tab labels. Use Claude's compact information
order and navigation around Pi's existing command surface.

Claude reveals its scrollbar on hover and hides it when the pointer leaves. Our
always-visible scrollbar on overflowing lists meets the user's explicit scrollbar
requirement and makes the control discoverable without hover. Keep it for this
prototype and record that visibility difference. Its arrows must move one item,
while Page Up/Down moves a page, as the user specified. Do not remove pagination
or its range indicators to copy Claude's overflow counts.

Claude may reposition a viewport when returning from details. Preserve our exact
page on return as TUI-S12 requires. Focus, selection and viewport are separate
state. A change to one must not silently reset the others.

## Additional design observations

- The basic cursor, checkbox, Enter/details, Space/selection and contextual action
  order are recognizable. In the prototype, clicking a checkbox on the focused
  row currently opens details. The equivalent Claude mouse probe caused no visible
  change here, so this is an unresolved pointer-UX question, not a proven parity
  failure. If adding a checkbox hit target, make it toggle without opening details.
- The prototype editing header says Escape cancels, but `back()` merely stops
  editing and retains text. The footer already says Escape done. Use one truthful
  label, or implement restoration if cancellation is intended.
- Root help can describe list keys while a scope control has focus. Make the help
  depend on the focused control so arrow-key changes do not surprise the user.
- Form help says Enter confirm while Enter on a radio advances its value. Say
  Enter select, and name the final action explicitly. This is a nomenclature fix.
- Full command reachability remains necessary. Reusing the flag catalog for Help
  does not prove each flag has a working form route. Keep the command coverage
  table in `DESIGN-REVIEW.md` as the implementation checklist.

## Required before production sign-off

The current fixture cannot establish slow-operation behavior, cancellation, or
partial bulk failure. Add representative scenarios for those flows, retaining
successful items and offering Retry only for the failed ones. Keep progress in
the bottom area until completion, then apply the user's next-interaction or
10-second expiry rule to temporary results.

Also cover duplicate marketplace names across scopes, effective versus declared
Autoapply/configuration values, import selections, dependency-prune previews,
and reset reconstruction. The fixture currently treats reset as deleting installed
records and renders generic component facts, so it cannot validate the production
meaning of those operations. These are known model limitations, not reasons to
replace Pi semantics with Claude's.

Retest the four concrete fixes through the PTY at 80×24 and 100×32. Test direct
mouse targeting as well as keyboard input, batch targets across pages, per-tab
queries, and wrapping descriptions without losing actions or help. Preserve the
existing feedback, scrollbar, and scope checks. No production verdict is implied
by passing the fixture checks.

The new skill reference `references/interactive-terminal-research.md` accurately
describes the technique used here, including isolation, renderer recording,
mouse protocol, evidence limits, and cleanup. No correction was needed during
this review.

## Independent follow-up verification

After the parent applied the fixes, I launched fresh prototype PTYs and repeated
the interactions. This verification covers the changed fixture only. It is not a
production check or an assertion that all remaining scenarios above now pass.

| Check | Observed result |
| --- | --- |
| Direct radio targeting at 100×32 | Clicking All twice retained All. Clicking User, Project, then All selected exactly those values. |
| Wrapped radio targeting at 44×24 | The operation Scope group wrapped onto two lines. Clicking Project on the first line and User on the second selected the intended values. |
| Per-tab queries | Search retained `review` after a Marketplaces round trip. Marketplaces started with its own empty query. |
| Checkbox pointer interaction | Clicking the explicit checkbox checked review-kit and stayed in Search. Enter then opened details. |
| Description before actions | review-kit details displayed its description below the status/support facts and above Install. |
| Batch context | The operation header displayed the selection count and offered Review selected plugins. The final follow-up displayed `Install · 1 plugin` and `Install 1 plugin`. |
| Batch pagination | Eleven selected plugins, including items selected on another page, appeared in the review list. At 44×24, the first range was 1–5 of 11, and Page Down showed 6–10 of 11. Escape returned to the form with all eleven selections retained. |
| Truthful help | Editing showed Enter / Escape done. A focused choice showed Enter/Space next choice. |
| Deliberate marketplace browsing | After a prior Search query, Marketplace details → Browse plugins cleared that query and displayed the selected marketplace's catalog. Ordinary tab switches retained each query. |

The fresh source review found no additional functional regression in the changed
mouse-target or pagination paths. The parent also implemented explicit scope and
status reset for deliberate marketplace browsing. The live check above exercised
the query reset; it did not separately seed every scope/status combination.

During the narrow check, the running harness's headless decoder returned stale
cells beyond its advertised width. Only the first 44 columns were visible evidence.
The parent corrected `/screen` to clip those offscreen cells and will verify that
endpoint after restarting the server. This does not change the successful wrapped
radio interaction within the visible grid.

Both follow-up sessions exited and were stopped. Their saved recordings are:

- `prototype-5ae4a210-c575-4366-bb44-1d4b0db5fac6.json`
- `prototype-b69d745f-6789-4889-8cc2-081890a46f2c.json`

The last session recorded exit code 0. No implementation files were edited by
this reviewer. The shared server remained running for the parent. The four
concrete findings are addressed in the current fixture; the production-sign-off
limits above remain open.
