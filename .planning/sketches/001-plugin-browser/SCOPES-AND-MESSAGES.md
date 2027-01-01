# Scope filters and Messages

Read/list/filter controls offer All, Project, User, with All selected initially.
Search, Installed, Marketplaces, Changes, and Messages each remember their own
selection. Choosing Project in Search does not change Installed's initial All.
These controls filter information; they do not change an operation's target.

Changes shows the actual scope on pending declarations and activation changes.
Each Apply action names its scope and changes only that scope. The Pending
configuration scenario starts with a project declaration. Import from Settings
can add the user declaration as well, allowing review and application separately.
Reload remains a Pi-wide action even when the view shows only one scope.

Install, uninstall, Settings, and other configuration writes retain explicit
Project/User targets and Base/Local configuration choices where applicable.
All is not a third writable scope.

Messages replaces Errors. It retains completed operation results, validation
messages, and download errors after the temporary message area disappears.
Working status is transient and does not create a history entry. New entries
appear first. Recoverable errors offer Retry; every entry offers Dismiss.

The tab has no count when empty, shows the exact number from 1 through 100, and
shows 100+ above 100. The count refers to all retained messages, regardless of
the selected scope filter. Dismissing temporary feedback does not remove history.
Retry removes the failed entry and records its outcome. Scenario reset clears
history. This is a local simulation; session-history persistence and production
message collection still require implementation design.

## Pagination

All data lists use the shared pagination behavior: Search, Installed,
Marketplaces, Messages, the marketplace multi-selection list, and the pending
and activation lists in Changes. The Changes fixture has at most two scope
groups, so its page controls remain hidden with the current sample data.

Previous / Next and Page Up / Page Down navigate pages. Empty and single-page
lists hide the controls. Changing a filter starts at page one. Returning from
details or another tab preserves that list's page when its filters are unchanged.
Deleting the only item on the last page moves back to the last valid page.

The sketch measures the available terminal height after the header, filters,
page controls, temporary messages, and footer. It measures wrapped entry heights
at the current width and fits as many complete entries as the space allows.
This replaces the initial ten/five-entry page sizes. The Terminal rows control
simulates 24, 32, or 40 rows; production must use the actual terminal dimensions.
Width changes and content changes also recalculate capacity. A focused entry
stays in the resized page where possible. Filters uses a separate view; if even
the minimum content cannot fit, a resize/close-filters prompt replaces that view.
Marketplace selections persist across pages and searches. Select all / Clear
selection still affect the entire collection, including other pages. Arrows,
Home, and End in the selector can move across page boundaries.

Long history opens Messages with 105 sample entries, with the page count adapting
to terminal size.
Messages stays newest first, and the tab indicator refers to the entire retained
history rather than the current page or scope filter.

Long lists have a right-edge scrollbar. Its thumb shows the viewport's position
in the full filtered collection. Dragging or clicking the track positions the
viewport by row. The up/down arrow buttons and a focused thumb's arrow keys move
exactly one row. Page Up/Down and Previous/Next move one visible page. Home/End
reach the start/end. The viewport remains height-bounded; row movement and
paging never push content below the footer.

The scrollbar exposes the first visible row and visible range through its
accessibility attributes. When a row offset falls between page boundaries, the
pager reports the exact row range instead of a misleading page number. At the
end, the viewport stays full where possible, so the final page may overlap the
preceding page rather than leave blank rows.
