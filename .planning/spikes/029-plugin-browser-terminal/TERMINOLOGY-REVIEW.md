# Terminology and navigation audit

Reviewed 2026-12-16. This is the terminal design fixture, not production command integration.

## Evidence

The audit compared every root, detail, options, confirmation, information, message,
and help screen with Pi's `edge/flag-catalog.ts`, plugin `info` implementation,
and the recorded Claude Code 2.1.348 flows in `FLOW-COVERAGE.md`.
The official [command reference](https://code.claude.com/docs/en/plugins/cli-reference.md)
and [installation guide](https://code.claude.com/docs/en/plugins/install.md)
were retrieved again on this date. Exact observed labels take precedence over
inferences from documentation. No new Claude probe was needed for these labels.

## Corrections

| Before | Now | Basis |
| --- | --- | --- |
| Info for components, plus Read full details | One complete, paginated Info view | Pi info includes metadata and components; remote Info remains network-free. |
| Read full details on marketplaces | Info | Pi marketplace info. |
| Review Uninstall / Review Remove marketplace | Uninstall / Remove marketplace, followed by the named confirmation | Existing verbs; retain the scope and data consequences and default Cancel. |
| Confirm removal | Uninstall or Remove | Name the operation performed by the button. |
| Refresh catalog(s) | Update marketplace(s) | Pi marketplace update and observed Claude Update marketplace. |
| Refresh source, Fetch and inspect, Fetch and refresh sources | Fetch | The existing fetch verb covers eligible missing and cached sources. Local and cached pinned sources still omit the action. |
| Add official marketplace | Bootstrap | Pi bootstrap; the form explains the official marketplace and User scope. |
| Automatic updates | Autoupdate | Pi nomenclature, parallel to Autoapply; inverse actions and mixed-state controls remain. |
| Review selected plugins | Selected plugins | This is a target list, not a new operation. |
| Preview only (dry run), Keep plugin data | Dry run, Keep data | Existing flag names. |
| Long labels burying Partial and Map model | Partial and Map model first, with explanations | Existing option names remain easy to find. |
| Import Claude configuration / Reset affected scopes | Import / Reset with scope qualifiers | Existing commands, retaining explicit scope differences. |
| Message then Read full message | Message text opens directly with recovery actions below | Remove an unnecessary intermediate reader. All text remains paginated. |
| Selectable reference prose | Read-only text | Help, fixed targets, component facts and empty-state explanations perform no action. |
| Tab controls on screens without controls | Hint only when controls exist | Do not advertise an inert shortcut. |
| Scope flag in Browse help | No scope flag for Browse | The command rejects arguments. |

The summary and action list no longer repeat the same Info link.

## Retained deliberately

Claude's recorded installed detail really uses Disable plugin and Update now;
these were not invented and remain. Filters, Actions, Back, Cancel and the user's
Browse, Messages and Changes tabs remain useful navigation vocabulary.

Pi retains two scopes, Base/Local configuration layers, status iconography,
partial support, default pruning in the uninstall form, All as the default read
scope, persistent browsing, explicit reload, and the accepted paging and message
behavior. The options screen remains because it exposes Pi's existing flags.
Removal confirmation retains the previously verified scope and data consequences.

## Verification

The focused prototype suite covers all labels' existing operation routes,
source eligibility, inverse controls, scopes, confirmation cancellation, paging,
logo placement, the combined Info view, and direct message reading and retry.
The new message flow also checks immediate arrow scrolling, complete long text,
and reaching Retry with the keyboard. Static reference rows have no mouse action.

A separate reviewer checked the changes in fresh PTYs at 44 by 16 and 80 by 24.
The parent inspected the combined Info view in the live browser terminal.
The initial review found invisible cursor movement through message text; that
was corrected before the final review. No production operations were performed.

Final result: all 40 focused checks passed. The isolated real-Pi overlay check
passed. The independent final review found no remaining blocker in the audited
flows, including long and short message navigation at both terminal sizes.
Fallow reported a passing changed-code audit; the prototype remains outside the
production build-input checks. Normal repository hooks passed.
