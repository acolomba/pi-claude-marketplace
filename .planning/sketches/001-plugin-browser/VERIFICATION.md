# Sketch verification

Date: 2026-12-16. Branch: `features/tui-redesign`. No commit yet because the
sketch is awaiting a design choice. Production files are unchanged.

## Results

| Check | Result |
| --- | --- |
| Inline JavaScript parsed with `node:vm` | Passed, exit 0 |
| Visualization fragment static validator | Passed, exit 0 |
| Guided interaction flows | Passed, exit 0 |
| Inline options interaction flows | Passed, exit 0 |
| Uncaught browser errors | None in either variant |
| Horizontal overflow at 320, 480, 800, and 1024 CSS pixels | None in the installation screens of either variant |
| Install a plugin in both scopes | Passed, exit 0 |
| Escape during a running operation | Passed, exit 0; the browser closed and the operation completed |

The flow checks covered bootstrap visibility, empty setup, quoted search,
partial-install confirmation, user scope, local override, model mapping, the
equivalent command, persistent results, reload, retry, uninstall with data and
prune options, apply, fetch, Escape, tab navigation, and marketplace validation.
They exercised DOM state and keyboard events in headless Chromium. They did not
visually inspect the Codex in-app browser or prove production terminal behavior.

## Commands and environment

- `node /private/tmp/verify-plugin-mockup.mjs`: exit 0.
- `node /private/tmp/verify-plugin-mockup-extra.mjs`: exit 0.
- `python3 /Users/acolomba/.codex/plugins/cache/openai-curated-remote/visualize/1.1.0/skills/visualize/scripts/render.py .planning/sketches/001-plugin-browser/mockup.html --check`: exit 0.
- Node v26.15.0; repository-installed Playwright; cached Chromium headless shell
  build 1248 supplied explicitly. The default Playwright browser build was not
  installed. No browser download was required.
- The system sandbox blocked Chromium's local process registration. The same
  local-only checks passed with an approved sandbox escalation and a temporary
  browser profile. The checks executed no real plugin command.

The scripts are temporary verification aids, not additions to the production
test suite. The full repository gate and Pi terminal harness were not run:
this sketch changes no production build input and is not a release handoff.

## Choice-control revision

The first 2026-12-16 feedback revision replaced dropdowns with inline choices,
applied uniform square markers, preselected uninstall pruning, and used
Autoapply in settings and results. The follow-up below supersedes its uniform
marker convention and marketplace control.

`node /private/tmp/verify-plugin-choices.mjs` passed with exit 0 in both variants.
It covered the pruning default and opt-out command, exclusive scope and layer
selection, arrow keys, Space and Enter, focus retention, computed marker text
for every choice, Autoapply state per scope, filter controls, and filter-screen
widths of 320, 480, 800, and 1024 CSS pixels. No browser errors occurred. The
static validator also passed with exit 0.

The prior flow script initially timed out because selecting an already-selected
scenario radio does not reset the fixture. Its scenario helper now selects a
different scenario before resetting the same scenario. This is a test-driver
adaptation to radio behavior, not a change to the product controls.
After that adaptation, `node /private/tmp/verify-plugin-mockup.mjs` passed again
with exit 0 for both variants, including bootstrap, install, reload, retry,
uninstall, apply, fetch, keyboard navigation, and installation-screen widths.

## Marketplace list and distinct choice markers

The follow-up uses `(x)` / `( )` for exclusive choices and `[x]` / `[ ]` for
independent toggles, based on terminal `dialog` research recorded in `CHOICES.md`.
The marketplace filter is now a bounded searchable multiple-selection list.

`node /private/tmp/verify-plugin-market-list.mjs` passed with exit 0 in both
variants. It checked 31 rows, the bounded viewport, cursor movement without
selection, Space toggling, focus and scroll retention, Home/End and Page Down,
selections retained through matching and empty searches, OR matching of selected
marketplaces, Select all / Clear selection across hidden matches, Enter and
Escape, marketplace-detail browsing, empty setup and bootstrap, and no horizontal
overflow at 320, 480, 800, and 1024 CSS pixels. No browser errors occurred.

The choice-control checks were updated to assert round radio markers and square
checkbox markers. `node /private/tmp/verify-plugin-choices.mjs` passed with exit 0
in both variants, including pruning defaults, exclusive groups, keyboard focus,
Autoapply, and filter widths. These remain headless DOM interaction checks, not
visual inspection or proof of production terminal behavior.

## Temporary-message area

The initial revision placed temporary messages immediately above help and
collapsed the area when empty. It restarted a 10-second timer on interaction.
The correction below supersedes that behavior.

`node /private/tmp/verify-plugin-messages.mjs` passed with exit 0 in both variants,
using Playwright's controlled clock. Checks covered placement, empty collapse,
the 9,999/10,000 ms boundary, activity resets, navigation retention, focus and
input preservation, message replacement, progress, scenario reset, persistent
error records and reload notices, and widths of 320, 480, 800, and 1024 CSS pixels.
No browser errors occurred. The first run timed out on a test selector that
omitted the Changes tab's pending badge; using its stable tab identity fixed
the test without a product change.

`node /private/tmp/verify-plugin-mockup.mjs` also passed with exit 0 for both
variants after this revision. The static fragment validator passed with exit 0.
These are local prototype checks; production code and build inputs are unchanged.

### Interaction-dismissal correction

The user clarified that the next interaction should dismiss a temporary message
immediately. The 10-second timeout applies only when the user remains idle.
Keyboard, click, input, and wheel events now dismiss feedback, while pointer
movement alone does not. Dismissal runs before the action handler so a new
message produced by that action remains visible. Click dismissal waits for the
click event, avoiding a layout shift between pointer-down and activation.

The updated `node /private/tmp/verify-plugin-messages.mjs` passed with exit 0 for
both variants. It checked immediate dismissal by each interaction type, tab
activation, idle expiry at 10,000 ms, preservation of focus and input on expiry,
new-message timing, working status, durable errors and reload notices, scenario
reset, and narrow widths. No browser errors occurred. The fragment validator
also passed with exit 0.

## Result pagination

The result-limit control is removed. Search and Installed use a page size of ten
in the sketch, with no overall cap. Previous / Next, Page Up / Page Down, a page
count, and the shown result range provide navigation.

`node /private/tmp/verify-plugin-pagination.mjs` passed with exit 0 in both
variants. It reached all 34 sample results exactly once across four pages,
checked disabled boundaries, button and keyboard navigation, focus after paging,
returning from details, search/filter resets, isolation from marketplace-list
page keys, empty and single-page states, and widths of 320, 480, 800, and 1024 CSS
pixels. `node /private/tmp/verify-plugin-market-list.mjs` also passed with exit 0
for both variants. No browser errors occurred. Static fragment validation passed
with exit 0. Production terminal pagination remains to be implemented and tested.

## Terminal text logo

Both variants use the exact three-line logo from `LOGO.md`, positioned at the top
right behind the menu, with no layout reservation. The standalone π was removed.

`node /private/tmp/verify-plugin-logo.mjs` passed with exit 0 for both variants.
Checks covered exact text, light/dark colors, absolute positioning, stacking
order, opaque menu controls, pointer hit testing during overlap, menu removal,
logo persistence across renders, unchanged menu geometry with the logo hidden,
and widths of 320, 480, 800, and 1024 CSS pixels. No browser errors occurred.
Static fragment validation passed with exit 0. These DOM/style checks do not
verify font glyph appearance or production terminal redraw behavior. No SVG/PNG
assets or README files were changed by this revision.

### Geometry correction and visual inspection

The user supplied a screenshot showing missing octant glyphs. The HTML mockup
now uses inline SVG geometry with the same eight-column × three-row footprint.
The terminal font issue remains a production concern recorded in `LOGO.md`.

`node /private/tmp/verify-plugin-logo-geometry.mjs` passed with exit 0 in both
variants. Rasterizing the SVG and sampling every cell matched the exact approved
16 × 12 pattern in both themes. Layout, stacking, menu closure, and responsive
checks passed. No browser errors occurred.

Headless Chromium screenshots of the actual mockup were visually inspected:
`/private/tmp/plugin-logo-light.png`, `/private/tmp/plugin-logo-dark.png`,
`/private/tmp/plugin-logo-menu-overlap.png`, and
`/private/tmp/plugin-logo-menu-closed.png`. The frame is continuous and the eyes
are square cutouts. At 470 pixels wide, Messages visibly covers the lower part
of the logo; closing the menu restores the full image. No production terminal
font validation is implied by this visual inspection.

## Listing scopes and Messages history

Search, Installed, Marketplaces, Changes, and Messages now use All/Project/User
filters, with All selected initially and independent selections per view.
Pending declarations, activation changes, and message history carry real sample
scope values. Apply actions name their target and update only that scope.

`node /private/tmp/verify-plugin-scopes-history.mjs` passed with exit 0 in both
variants. It checked initial defaults, independent filters, mixed-scope pending
changes, applying each scope separately, installed and marketplace filtering,
message history, scoped retry/dismissal, and badge boundaries at 0, 1, 100, and
101 messages. No browser errors occurred.

The updated existing flow, temporary-message, and pagination checks also passed
with exit 0 in both variants. Static fragment validation passed with exit 0.
Changes remain within the sketch; production command behavior is unchanged.

## General list pagination

Data lists share a pagination helper, including Messages, Marketplaces, the
marketplace multi-selection list, and the pending/activation collections. Search
and Installed use the same helper. The Long history scenario supplies 105 entries.

`node /private/tmp/verify-plugin-lists.mjs` passed with exit 0 in both variants.
It reached every message and marketplace exactly once, checked keyboard and
button paging, preserved total counts and the 100+ badge, checked deletion of the
last page, scope-filter resets, page retention, multi-selection across pages and
searches, empty states, and widths of 320, 480, 800, and 1024 CSS pixels.

The updated `node /private/tmp/verify-plugin-pagination.mjs` and
`node /private/tmp/verify-plugin-scopes-history.mjs` also passed with exit 0 in
both variants. No browser errors occurred. Static fragment validation passed
with exit 0. The prior marketplace-scroll assertions are superseded by the
selector pagination assertions in `verify-plugin-lists.mjs`.

## Adaptive page capacity and interactive scrollbars

Page size now follows the measured space inside a simulated terminal viewport,
including wrapping and surrounding controls. Terminal rows offers 24/32/40-row
previews. Filters uses its own view. Long lists have right-edge scrollbars with
draggable thumbs, track clicks, and up/down page buttons.

`node /private/tmp/verify-plugin-adaptive-scrollbar.mjs` passed with exit 0 in both
variants. At an 800-pixel width, Long history fitted 3, 5, and 8 messages at 24,
32, and 40 rows. All 105 entries remained reachable exactly once. The checks
covered thumb dragging to the last page, track jumps, both arrow buttons,
keyboard navigation, focus retention on width changes, selector and marketplace
views at 24 rows, short/narrow fallback, and no internal or terminal vertical
overflow. Widths included 320, 480, 680, 800, and 1024 pixels. No browser errors
occurred. The earlier fixed-count pagination assertions are superseded.

`node /private/tmp/verify-plugin-mockup.mjs` also passed with exit 0 for both
variants after this revision. The rendered 32-row Messages view was visually
inspected in `/private/tmp/plugin-adaptive-scrollbar.png`. Production terminal
dimension handling and mouse events still require implementation and harness
coverage; these checks exercise the interactive HTML prototype.

### Single-row scrollbar arrows

The user corrected scrollbar arrow behavior. Lists now track a first-visible-row
offset. Scrollbar arrows and thumb arrow keys move one row; paging controls move
one visible page. Dragging operates at row granularity. The final viewport stays
full where possible, and off-boundary positions display their exact row range.

The updated `node /private/tmp/verify-plugin-adaptive-scrollbar.mjs` passed with
exit 0 in both variants. It explicitly compared adjacent visible-row arrays
after one arrow click, verified one-row keyboard movement, verified full-page
button and Page Up/Down movement from an unaligned row offset, and rechecked
dragging, bounds, all 105 entries, resizing, focus, and height fitting. No browser
errors occurred. Static validation passed with exit 0.
