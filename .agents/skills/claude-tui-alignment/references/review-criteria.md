# Review criteria and project decisions

These criteria came from hands-on Claude/Pi TUI work. The Pi choices below are accepted design constraints, not claims about Claude. Check the current user instructions and repository decisions before carrying a choice into a later release. New evidence updates the upstream record; it does not erase an approved Pi difference.

## Command language and reachable flows

Use the existing command vocabulary. Browse is the browser entry, Info is the complete information view, and Autoapply and Autoupdate keep their command names. Use Update marketplace for `marketplace update` and Fetch for eligible `fetch` actions. Bootstrap remains available when the official marketplace is absent. Keep a short explanation of what an unfamiliar command does beside its options. Do not silently rename it to another operation.

An observed Claude label can be intentional. Check [the observation log](upstream-observations.md) before you treat a longer label as invented, and keep the evidence with its version. Ordinary navigation names such as Filters, Actions, Back, and Cancel do not need corresponding CLI verbs.

Map all commands and flags, including bulk targets, alternate scopes, configuration layers, import, pending/apply, reset, prune, and reload. The current command catalog is authoritative; this list is not a frozen substitute for it. Distinguish available UI routes from command help and from fixture-only simulations.

Prefer one complete Info view over separate component and full-detail readers. Opening a message shows its text and command immediately, with relevant recovery actions. A separate selection screen is justified by an actual choice, such as install options or a long marketplace filter, not by a label like Guided or Review.

## Pi-specific semantics

Use the [explicit Pi differences inventory](pi-differences.md) for status meanings, partial-install consent, support causes, soft dependencies, scope/layer precedence and lifecycle behavior. The points below are UI constraints, not a replacement for that inventory.

- Exactly two scopes: Project and User (SC-1). Base and Local select configuration files inside a scope; Local is not a third scope.
- Read/list/filter views offer All, Project, and User, with All initially selected. Preserve each view's filter and query independently. Writes use the actual command's target semantics; bulk commands without a scope can differ from one scoped command repeated twice.
- Plugin installation scope and marketplace registration scope are independent. Derive visible records and counts from the appropriate scope. Preserve other scopes when removing one record. Use the CLI's current scope notation, presently `[project]` and `[user]`, rather than guessing from memory or combining records.
- Keep Pi's partial support and soft-dependency behavior. Unsupported, unavailable, remote, disabled, and partially installed are different states. An information screen does not invent support for components it has not inspected.
- Info without fetch is network-free. Offer Fetch only for sources for which the operation does work. A missing source and a refreshable cached source can both be eligible; a local source or cached immutable pin is not automatically eligible. Trace the current command implementation before deciding.
- Keep the browser open after an operation. Escape remains available. Offer Reload inside the browser and show persistent activation state when needed. Do not copy Claude's automatic closing or reload behavior over Pi's recovery contract.
- Browser uninstall starts with Prune unused dependencies checked, per the user's design decision. This does not change the CLI's default. Preserve Keep data and the exact selected scope/layer. Confirmations name the action and consequences, default to Cancel, and do not expose a generic Confirm button for unrelated work.
- A declaration in the other configuration layer can retain the installation and its data. Marketplace removal can cascade within a scope. Derive this from the actual removal plan; do not simulate successful effects and call them verified.

## State, focus, and input

Show one inverse action for a known boolean state. Mixed bulk states can offer two explicit controls with affected counts. Recompute the action when the selected scope or layer changes. Do not offer Select all, Clear selection, Retry, Fetch, or Reload as inert actions when their preconditions are absent.

Use round `(x)` / `( )` markers for exclusive choices and square `[x]` / `[ ]` for independent toggles. A potentially long marketplace selection belongs in a searchable multiple-selection list, not an expanding row of radio buttons. The selected row, selected checkboxes, search focus, and viewport are separate. Keep checkbox clicks from unexpectedly opening details. Recheck mouse hit regions after wrapping or resizing.

Follow the Escape behavior that the installed Claude Code shows, with one recorded difference (TUI-S23): with a committed search and the focus on the list, Escape clears the search before it goes back or closes, where Claude Code closes at once. The observation log has the last recorded sequence for search, results, and the root view. Test both matching and empty results, plus details/back. Do not infer this from the Escape help label.

Read-only text has no selection chevron, action hitbox, or Enter-select hint. Arrows visibly scroll long documents immediately. In views with text and actions, make both the text and the actions reachable without invisible cursor stops. Short messages must not require one Down press per line of inert prose.

## Layout and visual detail

Compare complete screens at matching dimensions. Start with 80 by 24, add a normal wide size, and include the smallest supported grid. Exercise all tabs with long names, long descriptions, empty lists, many messages, notices, and pending reload. Also test theme and Unicode rendering when the change touches them. A capability unsupported by the real renderer needs a stated fallback, not a silent assumption.

Use consistent margins, spacing around search and controls, and alignment between names and descriptions. Include the search icon beside the search field. Plugin list descriptions occupy one line. Complete text remains reachable in Info. A shortened summary needs a visible truncation cue. Do not repeat the active tab as an unnecessary heading, repeat a search hint in both the field and footer, or show internal prototype jargon inside the product.

Preserve the established Pi logo and status glyphs. Read their current definitions rather than drawing replacements or using checkboxes as status icons. The current status set is `●` installed, `○` available, `◍` disabled, `◌` remote, `◉` partially installed, `⊖` partially available, and `⊘` unavailable/error. The bitmap logo occupies the top three header rows. Body content cannot obscure it; the top menu can overlap it when columns are tight, as the user allowed. Check every tab explicitly. A passing generic layout review is insufficient.

Use a thin terminal scrollbar. Compare glyph weight, color, position, track and thumb proportions to an actual rendered Claude capture. Account for item count and viewport size before judging thumb length. Test hover, arrows, track clicks, and thumb dragging separately. Scrollbar arrows advance one list entry, which can take more than one screen row; Page Up and Page Down handle paging. Do not infer that the scrollbar is absent from an idle reference capture, since Claude can reveal it only on hover.

## Pagination, messages, and feedback

Paginate lists generally, including marketplaces, multi-selection filters, and Messages. Derive capacity from terminal height, wrapped rows, controls, and footer; each page fits without terminal scrollback. Preserve the active row and useful viewport on resize and return. Reach every matching result; a result-limit option is unnecessary in the browser when all results are paginated.

Temporary messages occupy a consistent area near the bottom, above pagination and navigation help. Keep its row reserved when it is empty, so a result never moves the list (TUI-S28). Dismiss a success on the next interaction or after about ten seconds of idle time; interaction does not restart the timer. An error stays until its page changes or a new result replaces it. Keep operation progress until completion, message history, and reload state as separate concepts. The Messages tab count includes retained history, shows a number when nonempty, and uses `100+` only above 100.

## Review traps

Do not call a character-grid comparison a pixel review, a fixture installation a real production install, a recorded replay a live interaction, or a local-path probe a remote/authentication test. Do not mark every flow complete after visiting each tab. Keep a coverage table with unresolved branches and the exact reason.

When the reviewer finds a gap, fix it and rerun the affected observation. Check the shared layout across all roots after any common rendering change. Capture the final state rather than relying on images from before the fix.
