# Independent removal, details, and search review

Reviewed on 2026-12-16 in the isolated `features/tui-terminal-prototype` worktree. This review covers the requested changes, not every plugin-browser flow or the production command integration.

## Evidence and method

The reviewer traced the prototype changes with CodeGraph and inspected the affected input, render, navigation, removal-plan, and execution paths. Pi behavior was checked against `orchestrators/plugin/uninstall.ts`, `orchestrators/plugin/shared.ts`, and `orchestrators/marketplace/remove.ts`, including their handlers, layer gates, cascade, and cleanup paths.

The reviewer independently controlled disposable prototype PTYs through the loopback harness API. Tests used 44×16 and 80×24 terminal grids. Reference search behavior was observed in a separate isolated Claude Code 2.1.348 PTY, reporting the fullscreen renderer. The reference used only the generated local marketplace, a dummy key, and network/credential isolation. This review inspected character grids and source; it does not establish pixel appearance in Ghostty. Browser visual verification belongs to the parent review.

Raw reference evidence: `/private/tmp/claude-search-escape/recording.json` and adjacent named snapshots. Candidate evidence: `/private/tmp/removal-details-review/`, including `new-doc44.json`, `new-doc-down44.json`, `new-doc-page44.json`, `new-doc-end44.json`, `new-doc80.json`, `shared-uninstall-review.json`, `other-layer-only-refusal.json`, `local-removal-review.json`, and the named search/marketplace snapshots. Temporary artifacts are diagnostic records, not repository dependencies.

## Findings addressed during review

1. Read-only Up/Down initially moved an invisible cursor, producing no visible movement until it reached the viewport edge. Changed to immediate one-line scrolling. Independently reproduced before the fix and verified after it.
2. Removal confirmation initially activated destructive removal on Enter immediately after entering the review. Changed to a fixed Cancel/Confirm footer with Cancel selected initially, matching the observed Claude marketplace confirmation default. Enter on the initial selection returned to options without removing anything; Left/Right and Tab selected the intended action.
3. Removal wording initially omitted dependency consequences. The revised text explains dependent disabling and conditional dependency retention. This is command-contract guidance, not evidence of a dependency simulator.
4. Successful marketplace removal initially returned to its stale detail page. The page still identified the removed User marketplace and counted the surviving Project installation as installed there. This was reported for correction; see the final recheck below.

## Directly observed outcomes

| Case | Outcome |
| --- | --- |
| Long plugin description, 44×16 | The summary exposes Read full details. All 21 wrapped detail lines are reachable. Down advances the viewport immediately; Page Down, Home, End, and Escape work. |
| Same details, 80×24 | All 13 wrapped lines fit; no detail text is lost. Returning preserves the selected Read full details action. |
| Read-only presentation | No list-selection chevron is shown on document lines. Scrolling and actions remain separate. |
| Compact removal review | Scope, configuration, consequences, affected names, paging, and fixed confirmation controls remain reachable at 44×16, including with a pending reload notice. |
| Successful active search | Escape clears the query and retains search focus. A second Escape returns to results. |
| No-match active search | Same clear-then-results behavior. |
| Filtered result-list focus | Escape closes the browser, matching the independently observed Claude behavior. |
| User plugin uninstall with a Project installation | Review identifies User/Base and other-scope retention. Removing User leaves the Project installation. |
| Plugin declared in both Project Base and Local | Removing Base removes only that declaration; installation and data remain, pruning is skipped. Repeating Base removal reports that Local must be selected. |
| Local uninstall review and cancel | Selecting Local identifies Project/Local and actual uninstall consequences. Escape returns without removing it. |
| Marketplace confirmation default | Enter on initial Cancel returns unchanged. Reopening starts with Cancel again. Right, Left, and Tab control the fixed actions. |
| User marketplace cascade with Project plugin installation | Confirming removes the User marketplace and its User plugin, leaving the Project plugin. The list contains 30 remaining marketplaces. |

## Contract limits and remaining coverage

Pi has exactly Project and User scopes. Base and Local are configuration layers within each scope; the prototype does not copy Claude's third local scope or its project uninstall “Disable for me” action.

Uninstall has Keep data and Prune options; marketplace removal has neither. The TUI defaults pruning on as requested, although the CLI flag defaults off. Pruning can remove disabled dependency declarations from both configuration files. Final marketplace removal also sweeps declarations from both files. Other-scope installations remain outside these removals.

The prototype fixture has no dependency installations and performs no real filesystem deletion. Dependency-only refusal/retention, unreadable configuration, partial cascade failures, retained marketplace clone/data behavior, and actual deletion are source-contract checks only. Shared Base/Local marketplace retention was reviewed in source, not reached through the default PTY fixture. These cases need dedicated fixtures and production behavioral tests when implementing the real browser. The review does not claim complete command integration or exhaustive upstream coverage.

## Final recheck

The stale-detail correction passed in a fresh PTY. With formatter installed in both scopes, the User marketplace detail correctly counted one installed plugin. Confirming User marketplace removal returned directly to Marketplaces, with no stale detail page, and the Project installation remained. Evidence: `final-market-count.json`, `final-market-return.json`, and `final-project-retained.json` in the candidate evidence directory.

No blocker remains in the requested prototype changes within the coverage above. The dependency and production-integration limits remain. All reviewer-created PTYs were stopped. The final prototype session `0664481c-09c3-4840-8b5d-1aafcf6631c1` exited with code 0; its recording is `final-recording.json`. The shared server was left running for the parent.
