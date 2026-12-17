# Observe the real Claude terminal interface

Use a real pseudoterminal (PTY) when the question concerns navigation, focus, selection, resizing, or mouse behavior. Apply the parent skill's isolation rules. Static documentation, command output, or a screenshot cannot establish interaction.

The maintained tooling is `scripts/tui-study/cli.mjs`. It reuses the Pi test bench and supplies an isolated Claude reference backend plus an optional trusted candidate entry. It is independent of any design prototype.

Follow [the study procedure](../../claude-tui-alignment/references/study-procedure.md) for prerequisites, startup, capabilities, keyboard/mouse input, bounded waits, recordings, passive browser replay, and cleanup. For complete interface design and review, use [the TUI alignment skill](../../claude-tui-alignment/SKILL.md).

Record the installed binary version and observed renderer. The backend obtains `--version` inside isolation. Run `/tui` in the live reference when supported and save the result rather than assuming fullscreen behavior from its version.

Claude Code 2.1.348, observed on 2026-12-16 with a local 45-plugin fixture, revealed its arrow-ended fullscreen scrollbar on hover. One down-arrow click advanced one row; Page Down moved a page; dragging reached the final entries; leaving the list hid the bar. At 80 by 24 it showed fewer rows and shorter help. These observations are historical evidence for that fixture and renderer, not guarantees for a later binary or every panel. Recheck them in a new study.

Inspect reference and candidate renders at matching sizes, font, and theme. Passing input tests does not establish visual similarity. A character grid does not establish native font or OS-pointer behavior. Passive replay establishes only appearance in the replay renderer and must remain disconnected from live input.

If Computer blocks an application, do not access it through a browser-hosted terminal. An independently permitted CLI probe must stay separate from that app and its state. Stop when isolation fails or real credentials are requested; keep the unsupported case explicit in the evidence record.
