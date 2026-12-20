# Sketch manifest

## Design direction

Rewrite the plugin browser around Claude Code's tab, list, and detail navigation.
Keep Pi's command semantics, two scopes, configuration layers, compatibility
information, and status glyphs. Every command and option must eventually have
a navigable UI equivalent. Build and review interactive mockups before changing
the production TUI.

## Reference points

- Claude Code 2.1.346, observed interactively on 2026-12-16 with isolated fixtures.
- The existing `edge/router.ts` and `edge/flag-catalog.ts` command contracts.
- The status glyphs in `shared/notification-grammar.ts`.
- The real-terminal harness and `features/plugin/browse.feature`.

## Accepted choices

| ID | Choice | Basis |
| --- | --- | --- |
| TUI-S01 | Name the discovery tab Search. | User, 2026-12-16. |
| TUI-S02 | Keep the browser open after operations. Escape goes back and closes it at the root. | User, 2026-12-16. This deliberately differs from the observed Claude install flow. |
| TUI-S03 | Offer Reload now inside the browser, prominently when activation is pending. | User, 2026-12-16. Automatic reopening after reload remains unverified. |
| TUI-S04 | Offer bootstrap when the official marketplace is absent. | User, 2026-12-16. Marketplaces and Search provide the entry. |
| TUI-S05 | Start with Search, Installed, Marketplaces, Changes, Messages, and Settings. | The user approved proceeding with this structure. TUI-S15 replaces the original Errors tab with Messages. |
| TUI-S06 | Preselect pruning unused dependencies in the browser's uninstall form. Allow the user to turn it off. | User, 2026-12-16. The browser explicitly supplies `--prune`; this does not change the typed command's default. |
| TUI-S07 | Use inline `(x)` / `( )` for exclusive choices and `[x]` / `[ ]` for independent toggles. Scope and configuration are exclusive groups. | User correction, 2026-12-16, superseding uniform square markers. Terminal `dialog` uses round/square delimiters for this distinction. No dropdowns in the depicted product UI. |
| TUI-S08 | Use the command name Autoapply in the UI and its results. | User, 2026-12-16. |
| TUI-S09 | Keep variant names outside the depicted browser. Retain the Filters button. | User feedback and clarification, 2026-12-16. |
| TUI-S10 | Choose marketplace filters in a searchable, bounded multiple-selection list. Arrows move focus; Space toggles; searching preserves all selections. | User, 2026-12-16: a marketplace list can be long. Select all and Clear selection affect the full list; an empty selection yields no results. |
| TUI-S11 | Show temporary feedback at the bottom, immediately before help. Collapse the area when empty. Dismiss feedback on the next interaction, or after about 10 seconds if idle; new feedback replaces the previous message. | User correction, 2026-12-16: interaction dismisses the message rather than restarting its timer. Operation progress lasts until completion. Error records and reload notices remain persistent. |
| TUI-S12 | Remove the result-limit control. Make all matching results reachable with Previous / Next and Page Up / Page Down, with page and result-range indicators. | User, 2026-12-16. Returning from details preserves the page; search and filter changes start at page one. TUI-S17 replaces the initial fixed page sizes. |
| TUI-S13 | Replace the standalone π with the chosen 16 × 12 logo at the top right, with an eight-column × three-row footprint. Draw menus over it without reserving space or truncating menu text; restore exposed logo cells when menus move or close. Use SVG geometry in the HTML mockup so unsupported octant glyphs cannot break the image. | User request and screenshot correction relayed by the logo thread, 2026-12-16. Colors: `#D40000` light and `#FF5252` dark. Exact artwork and terminal glyph constraints are recorded in `001-plugin-browser/LOGO.md`. |
| TUI-S14 | Read/list/filter scope choices are All, Project, User, defaulting to All. Each view remembers its own selection. Configuration-writing actions target a specific scope. | User, 2026-12-16, explicitly including Installed and Changes. Applies to Search, Installed, Marketplaces, Changes, and Messages; Settings retains its configuration target. |
| TUI-S15 | Rename Errors to Messages. Show a numeric indicator when nonempty, with `100+` only above 100. Keep message history after temporary feedback disappears. | User, 2026-12-16. The prototype retains operation results and validation/download errors, with Retry on recoverable errors and Dismiss on each entry. The indicator counts all retained messages, independent of the scope filter. |
| TUI-S16 | Paginate data lists generally, including Messages, marketplaces, and marketplace selection. Use the same Previous / Next and Page Up / Page Down behavior, preserving filters and selections across pages. | User, 2026-12-16. Empty/single-page lists omit paging controls; filtered lists start on page one. Removing the last item on a page returns to the last valid page. The Messages badge counts the full history. |
| TUI-S17 | Derive page capacity from available terminal height and rendered row heights, including wrapped text and surrounding controls. Recalculate on resize, preserving the focused item where possible. | User, 2026-12-16. The prototype offers 24/32/40 terminal-row previews. Filters use a dedicated view so the controls fit short terminals. An undersized view offers a resize/close-filters prompt instead of scrolling or clipping. |
| TUI-S18 | Long lists have a right-edge scrollbar with a draggable thumb and up/down arrow buttons. Arrows move one row; Page Up/Down and Previous/Next move one visible page. Dragging and track clicks position the viewport by row. | User correction, 2026-12-16. Thumb arrow keys also move one row; Home/End reach the bounds. The scrollbar disappears when all entries fit. |

These are sketch records. They do not amend the runtime contract or claim that
implementation is complete.

## Sketches

| # | Name | Design question | Winner | Tags |
| --- | --- | --- | --- | --- |
| 001 | Plugin browser | Put installation options on a separate screen or alongside plugin details? | Pending user feedback | navigation, terminal, scope, install |

## Next design questions

1. How should selections and bulk operations work across marketplaces and scopes?
2. How should component-level support, collisions, and soft dependencies appear?
3. How should long operations, partial failures, recovery, and reload behave in Pi?

## Terminal prototype follow-up

- TUI-S19: Remove “Use a local path to avoid a download.” (user, 2026-12-16).
- TUI-S20: Use a real terminal for the next review. The native component is in
  `../spikes/029-plugin-browser-terminal/`; xterm.js displays its real PTY output.
- TUI-S21: Use User/Base for new writes, retaining the scope of an installed record
  for its actions. This follows typed-command defaults and the current Claude
  observation; the user authorized autonomous decisions, 2026-12-16.
- TUI-S22: Use the separate options screen for the terminal prototype. The
  independent review favors it at 80×24. Keep the HTML alternatives as design history.

Decisions of 2026-12-19, from the `tui-design` review and the independent
alignment review of the terminal prototype. Each one differs from Claude Code
2.1.353 or amends an earlier choice, and the user approved each one on that date.

- TUI-S23: Escape clears a committed search before it goes back or closes. Claude
  Code closes at once when the list has the focus. This replaces the earlier choice
  to follow Claude Code here.
- TUI-S24: Left and Right switch tabs only on a root page. On a nested page they
  change a radio choice or do nothing, where Claude Code leaves the page. Tab and
  Shift+Tab follow the same rule.
- TUI-S25: Browse lists only the plugins a user can add: available, partially
  available and remote. Filters shows those three statuses selected, and its
  Installed and Unavailable boxes show the other rows, without a checkbox. A
  checkbox means only "selected for install".
- TUI-S26: A plugin row shows the status word of the `list` command after the name,
  beside the glyph. Below 80 columns the word is dropped.
- TUI-S27: An empty list names what is empty and the next action.
- TUI-S28: The feedback row is always reserved, and an error stays until its page
  changes or a new result replaces it. This amends TUI-S11.
- TUI-S29: The count row has no Previous and Next, and lists do not end with Back,
  Cancel or Done. Escape, Page Up, Page Down and the scrollbar do that work. This
  amends TUI-S12 and TUI-S16.
- TUI-S30: The minimum size is 60 columns by 20 rows. Below 80 columns the tab row
  shows the current tab and its position, where Claude Code wraps the row. The logo
  shows whole or not at all. This amends TUI-S13.
- TUI-S31: Space on a row of Installed enables or disables the plugin at once, as
  TUI-S02 implies. Claude Code marks the row and applies the change when the menu
  closes. Space writes the configuration that decides the state: Local where the
  record is declared there, because Local overrides Base, and Base otherwise. The
  Enable or Disable form opens on the same configuration (amended in the review
  cycle of 2026-12-19, after a plugin that only Local declared could not be
  disabled).
- TUI-S32: The Scope choice and the buttons sit above the search field, and the
  arrow keys never reach them: on a list the arrows belong to the list. Each
  control has a Ctrl key, shown on the control in caret form: Ctrl+S next scope,
  Ctrl+F Filters, Ctrl+B Bootstrap, Ctrl+A Actions, Ctrl+N Add marketplace, and
  Ctrl+L Clear messages. A key works from the list and from the search field,
  and only where its control is shown. Reload is Ctrl+R. So every letter starts
  a search, `f` included. Up from the first list row still reaches the search
  field, as in Claude Code, and nothing above it. With no marketplace the first
  control is marked and Enter runs it. Claude Code has no such row. The user
  chose Ctrl+F, Ctrl+B and Ctrl+S and asked for the same on every such control,
  after rejecting an arrow path into the row. The other three letters are the
  agent's choice.

Decisions of the review cycle that the user asked for on 2026-12-19: repeated
reviews by separate agents, each followed by fixes. The user asked the agent to
record a decision for each choice, so that a later review does not reverse it.
Unless a line names the user, the choice is the agent's, made under the rule
that Claude Code's behaviour is the default.

- TUI-S33: The first tab is named Browse. Search is the action and the command.
  The user renamed it before this cycle. This amends TUI-S01 and TUI-S05.
- TUI-S34: On a list with a search field, every character that can be typed
  starts a new search, digits included, as in Claude Code. So no digit key
  switches tabs: Left, Right, Tab and the pointer do. The keys that keep their
  meaning on a list are Space, `/`, `?`, and `i` while plugins are selected. A
  typed character and `/` start a new search, and Up from the first row edits
  the last one. This removes the digit keys of the first design review, which
  had no ID.
- TUI-S35: A selection adds no control above the list. The footer reads
  `i install N`, as in Claude Code. A selection survives a tab switch, and a
  second click on the focused row opens it. Claude Code does neither.
- TUI-S36: A result says what it did and to what, in the past tense, as in
  Claude Code: `Installed review-kit.`, `Added marketplace tools.`
- TUI-S37: A form shows only when it has a choice or a warning. An action whose
  form would only name its one scope runs from the page that names it. A
  plugin's page and a marketplace's page are titled with the name, and show one
  field on each row when the rows are free.
- TUI-S38: A confirmation keeps Cancel and its action on one row, one blank row
  under its text, with Cancel first and marked. Claude Code lists them as two
  rows. This row is a choice, so TUI-S29 does not remove it.
- TUI-S39: A list stops at its first and last row. Claude Code wraps on
  Marketplaces and stops on Discover. Page Down at the end moves to the last
  row, as in Claude Code.
- TUI-S40: A control or an action shows only where it can change something.
  Where a row must keep its place so that the cursor does not move, as Select
  all and Clear in Filters do, the row that would change nothing is dim and the
  cursor skips it. A row that only opens a page is not such a control:
  `Browse plugins (0)` stays, as in Claude Code. A list with nothing in it has
  no Scope choice and no search field.
- TUI-S41: The count row shows a range on a list of data and on any page that
  does not fit. A form or a menu whose rows all show has none. Paging keys show
  in the footer only where there is more than one page.
- TUI-S42: The `❯` marks the one place that has the keyboard. While the search
  field has it, the field has the marker and no list row does. Claude Code keeps
  the marker on the first row. The cursor never rests on text while a row that
  does something is on screen.
- TUI-S43: A key is written in caret form on a control or a button
  (`Filters ^F`, `Reload now ^R`) and as `Ctrl+F` in a sentence, in the footer
  and in Help. Help says that `^S` is Ctrl+S.
- TUI-S44: Clearing the message history asks first, in the form of TUI-S38. The
  page of Bootstrap stays, because it says what it downloads.
- TUI-S45: Amends TUI-S35. A selection is kept across tabs and across operations
  that do not install it. A plugin leaves the selection when an install installs
  it. On a marketplace's page the count and the `i` key cover only the checked
  plugins of that marketplace, so a page never shows a count that it cannot
  explain.
- TUI-S46: The cursor follows the item, not the index. When the list changes
  under it (Bootstrap, an install in another scope, a filter change, a cleared
  search), the cursor stays on the same plugin or marketplace. When that item is
  gone, the row that took its place has the cursor (TUI-S16). After an add, the
  new marketplace has it.
- TUI-S47: Amends TUI-S24. In an empty search field on a root page, Left and
  Right switch tabs, as in Claude Code. With text in the field they move the
  caret.
- TUI-S48: Amends TUI-S36. A result says what is true now, not only what was
  written. A value written to Base that Local overrides is an error row that
  names the override. The same holds for Autoapply, and for a removal from
  one configuration while the other still declares the record. For example,
  `formatter stays installed: Local still declares it.` A failure names its
  plugins and points only to a row that the page has.
- TUI-S49: The footer names the one thing that a key does on the current row:
  `Space disable` on an enabled plugin, `Space deselect` on a checked row.
- TUI-S50: Amends TUI-S40. A removal form offers only the configurations that
  declare the record, and names a single one as text, as it does for Scope.
- TUI-S51: Settles TUI-S37 against TUI-S50. TUI-S50 covers every form on an
  existing record: Enable, Disable, Update, Reinstall, Autoupdate and the
  removals offer only the configurations that declare the record, because the
  commands refuse the others (LAYER-02, LAYER-04). When the scope and the
  configuration are both fixed and the form has no option, TUI-S37 wins: the
  form does not show. The action runs from its row, and a removal goes straight
  to its question, which names the scope and the configuration.
- TUI-S52: A result has its own mark: `✓` for a success, `⊘` for an error. The
  status glyphs (`●`, `○`, `◍` and the others) mark only the state of a plugin.
- TUI-S53: TUI-S46 covers the Scope choice too: one rule for every control that
  filters a list. Claude Code moves to the first row when its Ctrl+S filter
  changes. The difference is deliberate, because a scope change here often keeps
  the plugin on screen.
- TUI-S54: Escape leaves the Add marketplace form at once, with text in the
  source field or without, as in Claude Code.
- TUI-S55: The install form opens on its action when no plugin of it needs
  Partial, as Claude Code's page opens on its install action. With a plugin that
  needs Partial it opens on its first choice.
- TUI-S56: Amends TUI-S48. The row of a result follows the command's own outcome
  (`docs/output-catalog.md`). A refusal is an error and changes nothing: Enable
  in Base while Local disables the plugin, or an install into a configuration
  that already has it. An outcome that the command reports as done is a success
  that names what still holds: Autoapply under an override, a marketplace that
  the other configuration still declares, a plugin declared in a second
  configuration. An uninstall that leaves the plugin installed is an error row
  that names the configuration to uninstall from.
- TUI-S57: The reload notice shows only when something that runs has changed: a
  plugin installed, removed, updated, enabled or disabled. A marketplace record
  alone, added or removed, asks for none, and neither does a declaration.
- TUI-S58: A form offers only what its command accepts. A plugin of a marketplace
  that only Project scope records installs into Project scope alone (CMP-4), so
  the form shows that scope as text and the page offers no User install. A
  disabled plugin's page offers no Reinstall (ENBL-05). The Enable or Disable
  form takes its verb from the plugin's state, never from the chosen
  configuration.
- TUI-S59: A configuration that declares a record holds a value for it. So a
  marketplace or a plugin can be declared in both configurations of a scope, the
  second declaration reads `Declared ... in Local.`, and a page shows the
  configurations after the scope when Local is one of them.
- TUI-S60: A bulk operation does what it can and names what it left out in the
  same result, with the success mark: `Updated 1 plugin. Needs Partial:
tool-11.` Only an operation on one named plugin is refused as a whole.
- TUI-S61: A result that does not fit its row takes one row of the list while it
  shows. It never takes more than two rows, and `See Messages.` goes first
  (round 5).
- TUI-S62: Extends TUI-S56. A result that the command reports as nothing to do
  has the success mark, and its form closes: no target for a bulk action, a
  reinstall or an update of a disabled plugin, a reset of an empty scope. Only a
  refusal has the error mark.
- TUI-S63: Extends TUI-S58 and TUI-S60. An install offers Base only where Base
  declares the marketplace (FIX-03). A selection installs what it can, keeps the
  rest selected, and names them. The Autoupdate form of a marketplace takes its
  verb from the value that holds, as the plugin form does, and its result names
  that value when Local overrides what Base took.
- TUI-S64: A form that names no plugin chooses between `All` and `Local only`,
  because its command covers both configurations or Local alone. `Base` and
  `Local` are the choice only where a command writes to one configuration.
- TUI-S65: Amends TUI-S59, whose first sentence was wrong. The two configurations
  of a scope merge field by field (LAYER-09): a configuration can declare a
  record and set no value, and the record then takes the other configuration's
  value, or the default. So a result names an override only where Local sets
  the other value, and a refusal applies only there. The rest of TUI-S59
  stands: both configurations may declare one record, and a page shows them.
- TUI-S66: A form never changes a choice that the user made. Where one scope
  leaves a single configuration, the form shows it as text and returns to the
  user's choice when both are offered again.
- TUI-S67: A reinstall takes the version that the marketplace offers now, as its
  command does, and its result names the two versions when they differ.
- TUI-S68: Refines TUI-S31 under TUI-S65. The configuration that decides a
  value is Local where Local sets one, or where Local alone declares the
  record, and Base otherwise. Space on Installed and the Enable, Disable and
  Autoupdate forms start there. A bulk flip with `All` writes Base, and Local
  only where the value that applies still differs.
- TUI-S69: A configuration that declares a plugin declares its marketplace too
  (LAYER-06). An uninstall that leaves the plugin installed changes only the
  declaration: what runs stays, and a different remaining value waits in
  Changes.
- TUI-S70: Extends TUI-S55 to the Update form of one plugin: it opens on
  `Update` when no Partial is needed.
- TUI-S71: A result stays on the page of its action, and the page shows the
  new state. Only the removal of the page's own subject returns to the list.
  Claude Code returns to the list after `Disable plugin` and closes the panel
  after `Update now`. Here a page has more actions that follow one another
  (Fetch, Install, Update, Reinstall, Disable), and Pi keeps the browser open.
  An agent chose this, 2026-12-20; the user has not confirmed it.
- TUI-S72: Extends TUI-S68. A flip writes a value only where it changes the
  value that applies there: its own, the other configuration's, or the default.
  A marketplace record that an install adds starts with the default. Only an
  install writes a declaration; an update or a reinstall leaves Changes as it
  was.
- TUI-S73: A question lists what it removes and what it keeps directly under
  its first rows. After an install from a plugin's page the cursor rests on
  `Info`, so that a second Enter changes nothing.
- TUI-S74: A page keeps the record that it showed, also when a form on it chose
  the other scope, and the cursor stays on its action. A result names the scope
  when both scopes hold a record of that name. A value that no configuration
  sets is the command's default for that name.
- TUI-S75: Enter does nothing on a page that only reads; Escape goes back. The
  footer of a radio row names Enter beside Space.
- TUI-S76: Amends TUI-S74 under TUI-S21. A form on a record acts on that
  record: it shows the record's scope as text and offers no other scope. The
  other scope's record has its own row and page. Every result of an operation
  names the scope when both scopes hold a record of that name. A form for one
  scope that names no record opens on Project when only Project holds what it
  works on.
- TUI-S77: Extends TUI-S76. Every list under a marketplace's page shows the
  records of that marketplace's scope. A result names the configuration when
  the record has both, and the marketplace when it covers one marketplace's
  plugins.
- TUI-S78: Refines TUI-S21 for a selection. Its form opens on the scope of the
  list that it came from when that list belongs to one marketplace, else on
  User, or on Project when User holds every selected plugin. An install names
  its scope in the result when the list that it came from shows the other
  scope. The results that name a configuration (TUI-S77) are those of Enable,
  Disable, Autoupdate, a declaration and a removal: the commands that write
  one.
- TUI-S79: A narrow row has one cut: the marketplace's name where that leaves
  the plugin's name whole, else the plugin's name. The footer counts checked
  rows that the list does not show.
- TUI-S80: Amends TUI-S63. A plugin that an install finds unavailable leaves
  the selection, because its row has no checkbox any more, and the result
  names it. The result is a failure only when nothing was installed. A plugin
  that needs Partial stays selected, as before.
- TUI-S81: The pointer acts on the release, on the target that took the press
  (see TUI-S83 for the Claude Code exception). The scrollbar acts on the press.
  After a refused add, the source field keeps the keyboard.
- TUI-S82: Extends TUI-S78. An install of several rows names its scope when a
  row of the selection shows the other scope. A marketplace declared in one
  configuration names its scope when both scopes record the name.
- TUI-S83: A click must start and end on the same control. A checkbox and its
  row are different controls, as are two choices on one row. A drag, a wheel
  event, a key or a resize cancels a pending click. This prevents a release
  from accepting a cancelled question. Claude Code 2.1.353 can switch tabs on
  a release over a different tab when there was no motion report.
- TUI-S84: Extends TUI-S80 and TUI-S82. A successful inspection that finds an
  unavailable plugin removes it from all open selections, including when the
  inspection starts from Info or a plugin page. A failed download leaves the
  selection alone. The install result accounts for the original rows, even
  when only one installs or the rest all need Partial.
- TUI-S85: A refused add returns both the cursor and the keyboard to Source,
  even from the Add button. Editing clears an empty-field prompt once the
  field has text. A source conflict stays until the next result or page.
- TUI-S86: Below 60 columns or 20 rows the resize prompt accepts only Escape
  and Ctrl+C, which close the browser. Resizing back restores the page.
  Search and Source scroll horizontally to keep the caret in sight. Arrows
  and deletion keys act on whole characters, including combined ones.
- TUI-S87: A committed search with no matches still shows the install key
  and the number of hidden selections. Omit the search hint, then the
  movement hint, if the full footer would be cut. Update and Reinstall
  help use Local to select plugins. Neither operation writes a config file.
- TUI-S88: The standalone browser needs interactive input and output. On
  Unix, Ctrl+Z releases the terminal and resuming restores the browser.
  Pi owns its own job control. Ignore key releases and secondary mouse
  buttons. These inputs must never activate the current action.
- TUI-S89: The meaning of `--partial` depends on the command. It filters
  List and Search and permits omitted components on Install and Update.
  Home, Page Up, Up and a click all return the keyboard to Source, so a
  leading slash starts an absolute path there.
- TUI-S90: The fixture derives a marketplace name from its source. When it
  cannot, keep the source editable and report the failure. A real add reads
  the catalog. The fixture does not claim to have checked the filesystem.
- TUI-S91: Messages retries a marketplace add with its original Source,
  scope and configuration. If it fails again, the Add form puts the cursor
  in Source. Once that configuration declares the same source, the old
  failure no longer offers Retry.
- TUI-S92: Ctrl+W cuts the previous word, Ctrl+U cuts to the start and
  Ctrl+K cuts to the end of a field. Consecutive cuts combine in reading
  order. Ctrl+Y pastes at the caret in any text field of this browser
  session. It does nothing on a list row. The system clipboard is untouched.
- TUI-S93: In an active field, Ctrl+A/E go to the start/end and Ctrl+B/F
  move one character unless a visible control owns the key (TUI-S32).
  Alt+B/F and modified arrows move by word. Alt+Backspace and Alt+D cut
  back or forward by word. These keys stop at punctuation, including path
  separators. In Source, Alt+Delete cuts to the end (see TUI-S98 for
  search). Ctrl+Delete removes one character. Cuts share the Ctrl+Y
  buffer (TUI-S92).
- TUI-S94: The ten most recent cuts belong to the browser session.
  Immediately after Ctrl+Y or another Alt+Y, Alt+Y replaces just that
  paste with the previous cut, wrapping around. Ctrl+Y always pastes
  the latest cut. Shift does not select text on movement or deletion.
  Ctrl+Backspace, when distinct from Backspace, cuts like Alt+Backspace.
- TUI-S95: Double Ctrl+D closes panels across Claude Code, including
  Help. Leave this shortcut to the host. The prototype closes with
  Ctrl+C or with Escape at the root after clearing search.
- TUI-S96: Home and End in fields accept the tmux sequences as well as
  the application and cursor key forms. A pointer report that leaves the
  same field, text and caret intact does not break a cut sequence or
  Alt+Y cycling. Moving focus to another field or control does.
- TUI-S97: For Home and End sent as CSI 1~/4~ or 7~/8~, accept Shift,
  Alt or both. Ctrl alone does nothing. When Ctrl comes with Shift or Alt,
  follow Discover in search fields (move the caret) and Add marketplace
  in Source (leave it alone), as observed in Claude Code 2.1.353.
- TUI-S98: Extend TUI-S97 to the H and F forms of Home and End. Narrow
  TUI-S93 to the field originally observed. With Alt, Delete cuts to
  the end in Source. In searches, Delete removes one character even
  with Alt, as in Discover. Ctrl+K cuts to the end in every field.
- TUI-S99: Each batch keeps its own install options while an individual
  plugin is open. On return, keep those choices wherever the remaining
  plugins allow them, including the preferred configuration (TUI-S66).
- TUI-S100: Resizing or returning to a marketplace keeps the same action.
  If the full source now fits and Info disappears, focus Browse plugins.
- TUI-S101: Browse filters by marketplace name. A name recorded in both
  scopes has one checkbox labelled with both scopes. Search checks both
  sources. With no matching name, Enter returns to the status filters.
- TUI-S102: Keep the three-row header and logo, omit the decorative line,
  and give each fixture a short description instead of repeating the
  marketplace from the row above.
- TUI-S103: Removing the last marketplace of a name retires its catalog,
  checked rows and retries that require the missing plugins. While another
  scope holds the name, keep its catalog and eligible selections.
- TUI-S104: On Marketplaces, Add and Bootstrap reveal the resulting
  row. Clear only the query or scope filter that hides it. Only a new
  name starts checked in Browse. Another declaration keeps the choice.
- TUI-S105: Keep focus by action when Help or a message wraps differently,
  including after going back. A scope change keeps the current message
  or Changes action when it remains visible.
- TUI-S106: Bootstrap is available only while the official marketplace
  is absent, including through Retry. An install retries the remaining
  eligible plugins in the original scope and configuration. No remaining
  work means no Retry.
- TUI-S107: A retry of Uninstall, Remove marketplace or Reset presents
  a fresh confirmation with Cancel selected. The list of affected plugins
  can change after the original failure. A removed declaration cannot be
  removed again.
- TUI-S108: Messages keeps the text of the original result. Open plugin
  reads the current catalog. Retry rechecks the target configuration
  and skips resolved enablement and autoupdate changes. A confirmed
  Reset from Retry returns to Messages.
- TUI-S109: Applying pending changes reconciles declarations and
  enablement without reverting versions or components of existing
  installations. A new installation records its marketplace in its scope.
- TUI-S110: Shorten a long marketplace name before its scope or the
  configuration on its detail page. Info gives the full name, scope,
  configuration when Local is present, and source.
- TUI-S111: Strip trailing line endings from a bracketed paste. Embedded
  control characters cannot submit a field. If inspection finds that a
  plugin is unavailable, replace the single-plugin install choices with
  Info and retain the error.
- TUI-S112: A new install in a scope with a pending declaration preserves
  that declaration. Record both configurations for the plugin and its
  marketplace when the install chose the other configuration.
- TUI-S113: When the last record leaves a searchable tab, clear its
  query with the field. A scope or filter that hides all matches keeps
  the query and field available.
- TUI-S114 (superseded by TUI-S115): In the prototype, show each pending change directly below
  Apply. Start with all changes checked. Space or a checkbox click
  toggles one change. Apply skips unchecked changes and scopes hidden
  by the filter. Browse keeps its own install selection. Selective
  Apply within a scope remains a prototype experiment.
- TUI-S115: Rename Changes to Pending. Show the plan directly as a
  read-only list. When the selected scope or scopes have work to do,
  put one Apply action immediately before the list and focus it on
  entry. Apply the full plan for those scopes. Keep Reload available
  independently. Individual decisions are deferred to RECONUI-01 in
  the [backlog](../BACKLOG.md#reconui-01-fine-grained-reconciliation-of-installed-plugins-and-configuration).
- TUI-S116: In Settings, Autoapply shows User and Project rows with
  Base and Local columns. Each cell can inherit or explicitly set On
  or Off. Show the effective value and its source below the matrix.
  Inherit removes the key in the prototype. The CLI can only set On
  or Off. The precedence and trust rules remain unchanged.
- TUI-S117: Settings has one Import menu. Offer direct actions for
  all scopes, Project and User, with all scopes first. Enter runs the
  highlighted action. Escape goes back without importing. All scopes
  omits `--scope` and preserves each item's Claude Code scope.
- TUI-S118: Extend TUI-S117 to Reset and bulk actions. Give each command
  one entry. Where both scopes are supported, list All, Project, User
  in that order and open on All. Scope filters use the same order and
  keep the per-tab memory from TUI-S14. Reset previews the actual targets
  and the effect on saved data, with Cancel selected. All follows the
  unscoped reset command. It rebuilds the scopes that need recovery,
  or both if neither does. Messages records the scopes affected.
- TUI-S119: Show Info inline on the single-plugin install form, including
  a single checked plugin. Show the offered version and its compatibility
  in the chosen scope. Keep the trust warning and choices visible while
  Page Up, Page Down and the mouse wheel scroll Info. Preserve the focus
  rule from TUI-S55. Under TUI-S111, show a failed inspection immediately.

The separate agent's live observations, documentation references, coverage audit
and recommendations are in `../spikes/029-plugin-browser-terminal/DESIGN-REVIEW.md`.
