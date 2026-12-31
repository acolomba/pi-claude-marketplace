---
sketch: 001
name: plugin-browser
question: "Put installation options on a separate screen or alongside plugin details?"
winner: null
tags: [navigation, terminal, scope, install]
---

# Plugin browser sketch

This is a local simulation for design review. Buttons change sample data only.
They do not execute commands, contact marketplaces, install plugins, or reload Pi.
Plugin names, versions, counts, descriptions, and compatibility details are sample
content, including the official-marketplace rows.

## Variants

- Guided opens a separate installation-options screen from plugin details.
- Inline options shows the same controls alongside plugin details. At narrow
  widths, the options move below the details.

Both variants share the six proposed tabs and operate independently. The inline
viewer supplies the variant selector. `mockup.html` is the canonical fragment.
The conversation receives an identical copy in its visualization directory.
Open `index.html` for a standalone preview with the variant controls.

For a local preview with the same viewer controls, run:

```sh
python3 /Users/acolomba/.codex/plugins/cache/openai-curated-remote/visualize/1.1.0/skills/visualize/scripts/render.py .planning/sketches/001-plugin-browser/mockup.html .planning/sketches/001-plugin-browser/index.html --force
```

## Try these flows

1. In Official missing, choose Add official marketplace. The action disappears
   after the catalog appears. Fresh setup demonstrates the empty state.
2. Open review-kit. Choose User or Project, then Base or Local override. Allow
   partial installation, optionally map models, and install. The result stays in
   the browser with the existing partial-install icon and a Reload now action.
3. Use Reload now. The simulation closes the browser and offers an explicit
   Open plugin browser action. It does not promise automatic reopening in Pi.
4. In Install failure, attempt an install. Open Messages and retry. No installation
   is added by the failed attempt.
5. In Pending configuration, open Changes and apply. The configuration change
   disappears, but the reload requirement remains until Reload now runs.
6. Open research-tools and fetch its source. Component information becomes
   available without an installation.
7. Choose Many marketplaces to try 31 entries in the marketplace filter. Search
   within the list, clear the selection, and select entries from several searches.
   Plugin results include any selected marketplace. Clearing all selections yields
   no results; Select all restores every marketplace, including hidden matches.
8. Choose Long history to page through 105 messages. The tab shows 100+ while
   each page shows only the messages that fit. Try the Terminal rows controls to
   compare 24, 32, and 40 rows. Drag the right-edge scrollbar or use its arrows.

The footer offers the equivalent last command. It is a learning aid, not a
command-entry requirement. Search accepts words and quoted phrases. Filters
expose scope, marketplace, and status. There is no overall result limit.
Listing scopes are All, Project, User, with All selected by default in each view.
Messages retains operation feedback and shows a count, capped visually at 100+.
See `SCOPES-AND-MESSAGES.md` for filtering, history, and action-target behavior.

Results have Previous / Next controls, a page count, and a visible result range.
Page Up / Page Down work from the plugin search, result rows, and paging controls.
Page capacity follows the available height and wrapped row sizes. Changing the
search or filters starts at page one; returning from details preserves the page.
Paging controls disappear for zero or one page. Many marketplaces demonstrates
34 plugin results across as many pages as the current terminal size requires.
The same paging pattern applies to other data lists, including Messages,
Marketplaces, and marketplace selection. Selections persist across pages.
Scrollbar arrows move one row at a time. Page Up/Down and Previous/Next move a
full visible page; dragging positions the viewport by row.
Filters opens a dedicated view to leave enough room for its controls and list.
The mockup's Terminal rows control simulates terminal height; width changes also
recalculate capacity. Production must use the real terminal dimensions.

## Keyboard

Click a control or use Tab to enter the mockup. Left and right switch tabs when
focus is outside a field. Up and down move through rows. Enter activates the
focused control. Slash focuses Search. Escape returns one screen, then closes
the browser. Native field keys remain available while editing. During a
simulated operation, Escape closes the browser without cancelling the operation.

## Design boundaries

The prototype demonstrates navigation and visible state transitions. It is not
the production command engine. The following work remains:

- Search ranking, disabled-status grouping, duplicate marketplace names across
  scopes, provenance, and configuration precedence need real resolver data.
- Bulk operations, import, reset, prune, and update have simplified simulations.
  They do not reproduce dependency resolution, filesystem effects, or every
  command outcome. Import's preview and apply sequence is a design proposal.
- The sample tracks pending declarations and activation changes per scope, with
  one plugin declaration in each. Production must use the real reconciliation
  semantics and handle multiple changes within each scope.
- The default installation scope in this sketch is Project. This is a review
  default, not a decision to change the command default.
- The HTML reflows at narrow widths. Production acceptance must use terminal
  columns and rows, including 80×24, resizing, clipped component details, and
  navigation during long operations.
- Search and detail reads must remain network-free. Fetch, bootstrap, update,
  and other allowed network actions must keep their existing contracts.
- New errors, confirmations, dependencies, collisions, unavailable plugins,
  and recovery from another extension generation need dedicated mockup flows.

The production implementation must call the existing operations and use the
existing notification transport. The simulation is not code to transplant into
the runtime. The existing cucumber harness must gain scenarios that fail on the
old browser for each new user-visible behavior.

## Verification

Static HTML validation and JavaScript parsing are required for this sketch.
Interaction checks exercise both variants, bootstrap visibility, search, partial
installation, both scope controls, local overrides, model mapping, reload,
failed-install retry, uninstall options, apply, fetch, Escape, tab navigation,
source validation, and widths of 320, 480, 800, and 1024 CSS pixels.
See `VERIFICATION.md` for the observed result.

## Choice controls and defaults

Exclusive choices use `(x)` and `( )`; independent toggles use `[x]` and `[ ]`.
Scope and configuration use exclusive groups, with Project before User and Base
before Local. The marketplace filter is a searchable multiple-selection list with
square selection markers and a separate cursor. There are no dropdowns.

Use arrow keys to change an exclusive choice. Use Space or Enter to select or
toggle the focused choice. These controls retain focus after their state changes.
The native HTML inputs supply keyboard and accessibility behavior, while their
visible marks reproduce terminal text.

In the marketplace list, arrows move the cursor without changing selections;
Space toggles the current row. Home/End and Page Up/Down navigate longer lists.
Enter finishes filtering; Escape closes the filters. Selections survive changes
to the marketplace search. The selector changes pages to keep the cursor visible.
See `CHOICES.md` for the terminal convention research and mockup limitations.

The uninstall form starts with Also prune unused dependencies selected. The
resulting command includes `--prune` unless the user turns this choice off.
This default is specific to the browser. The typed command contract is unchanged.
Settings and operation results use the name Autoapply.

## Temporary messages

Feedback appears immediately above the help footer in both variants. The area
collapses when empty. The latest message replaces the previous one and disappears
on the next keypress, input, click, or wheel interaction in that mockup. If the
user stays idle, it disappears after 10 seconds. Moving the pointer alone does
not dismiss it. Starting another operation shows Working until that operation
finishes. Try Add official marketplace, then switch tabs to dismiss its message;
repeat in a fresh scenario and stay idle to see the timeout instead.

Expiration changes only the message area, preserving focus and the current input.
Feedback remains in Messages after its temporary notice expires. Pending reload
notices remain until a reload. Scenario reset clears messages and their timers.

Production code and build inputs are unchanged. This checkpoint does not claim
the repository's full test gate or the real Pi terminal tests passed.
