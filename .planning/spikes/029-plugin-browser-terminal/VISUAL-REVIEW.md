# Scrollbar visual review

Reviewed on 2026-12-16 by a separate visual reviewer using the captured images
in the parent conversation. The reviewer confirmed that the full side-by-side
image was available to inspect. This review is separate from the flow review,
whose child session could not access the browser.

The comparison rendered the saved Claude Code 2.1.348 fullscreen hover output
and the current prototype at 100×32, using xterm.js, Menlo 14px, and the same
terminal theme. The page was passive and had no connection to a terminal process.
The source recording is `claude-fullscreen-review.events.json`. This establishes
appearance in that renderer, not native Ghostty rendering.

## Findings and corrections

| Finding | Resolution |
| --- | --- |
| The cyan solid-block thumb was visibly much heavier than Claude's. | Replaced it with a default-foreground `┃` thumb, `│` track, and small `↑`/`↓` arrows. The reviewer confirmed that this corrected the oversized appearance. |
| Pi's thumb was longer in the comparison. | The datasets explain this: Pi displayed about 10 of 31 items, Claude 9 of 45. Keep proportional sizing. |
| Pi's scrollbar sat closer to the right edge. | Moved it from column 99 to column 97 in a 100-column terminal, matching the recorded reference. Updated mouse targets with it. |
| Pi's track and arrows were darker. | Matched the reference's recorded RGB value, `#A8A8A8`. The thumb retains the default foreground. |
| Pi emphasizes the entire selected identifier row; Claude emphasizes the name more selectively. | Recorded as a secondary difference for the next visual design pass. No selection-color change was made in this correction. |

The parent inspected another rendered comparison after the inset and gray
corrections. All 20 focused prototype checks and the real xterm keyboard/mouse
check passed, including one-row arrow clicks, thumb dragging, paging, and resize.
The full cell remains the scrollbar's mouse target.

The accepted Pi tabs, controls, logo, pagination, and persistent scrollbar remain.
Other themes, native font behavior, and the appearance of every operation screen
are outside this review. The temporary comparison server and copied assets were
removed after inspection.
