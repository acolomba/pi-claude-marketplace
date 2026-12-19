---
name: claude-tui-alignment
description: Compare the Pi plugin browser (`/claude:plugin browse` and its views) with Claude Code's real `/plugin` interface, and refine ours to match where Pi's own behavior allows. Drives both programs in disposable tmux sessions, reads their screens, takes pictures, maps every command to a UI route, and has the result reviewed. Use it when the user asks to align, compare, review, redesign, or polish the plugin TUI, asks how Claude Code's `/plugin` screen looks or behaves, or wants the TUI rechecked after a Claude Code release, even when they only say "the browser" or "the picker". For a question about a non-interactive `claude plugin` command, use claude-code-compat-research.
---

# Align the plugin TUI with Claude Code

The goal is a Pi plugin browser that a Claude Code user finds familiar, and that still keeps Pi's commands, scope model, supported components, and status glyphs. The work ends with changes and the evidence for them. A list of gaps is not a result.

This skill covers what is specific to this project: how to observe both programs, which Pi behavior must survive, and what the project has already decided. For general terminal interface judgment, such as layout, density, key bindings, and the 80 by 24 floor, use the `tui-design` skill when it is installed.

## Start a study

`scripts/study.sh` starts each program in a disposable home, in a session of a private tmux server. You then drive and read the session with tmux's own commands, so there is no API to learn.

```sh
study=.agents/skills/claude-tui-alignment/scripts/study.sh
$study start claude                           # Claude Code, sandboxed, session `claude`
$study start pi                               # this checkout's Pi, session `pi`
tmux -L tui-study send-keys -t claude -l '/plugin'
tmux -L tui-study send-keys -t claude Enter
tmux -L tui-study capture-pane -p -t claude   # the screen as text
$study shot claude tmp/tui-study/claude-discover-100x32.png
$study stop                                   # ends the sessions, removes the files
```

Read [the study procedure](references/study-procedure.md) before the first session. It has the keys, the mouse sequences, how to wait, how to resize, and what each kind of capture does and does not prove.

`start claude` runs the installed Claude Code inside Anthropic's sandbox-runtime, with no network, no view of your home directory, and a dummy API key. It starts nothing when the sandbox does not hold, and it has no unsandboxed mode. So a study never touches a real account or the user's plugins. Keep it that way: stop at a real sign-in or an unrelated permission request, and say what could not be observed.

The tooling works with whichever Claude Code is installed and assumes nothing about a version. What a version showed goes in [the observation log](references/upstream-observations.md), under that version.

## Observe before designing

Documentation and old screenshots cannot tell you how focus moves, what Escape does, or what the mouse reveals. Operate the real program and read the screen after each action that changes state.

1. Start `claude`. Record the version that `start` prints, the renderer that `/tui` reports, the date, the terminal size, and the fixture.
2. Compare the version with the newest entry of the observation log. For another version, observe again and add a section. For the same version, add what its section lacks. An old entry is evidence for its own version only.
3. Walk each root view, detail view, form, confirmation, message, and help page that the change touches. Test the mouse as well as the keys: a scrollbar can stay hidden until the pointer is over the list.
4. For the upstream contract behind a screen, such as what a command writes or which scopes exist, use the sibling [compatibility research skill](../claude-code-compat-research/SKILL.md), and read the current official documentation.

When a tool or a part of the isolation is missing, say exactly which, and continue with the work that does not need it. A static mockup is not a substitute for an interaction that you could not run.

Some tasks only ask what Claude Code or Pi does. Then this section is the whole job: observe, update the observation log, and report with the study identity, the claims with their evidence, the pictures, and what stays unverified. When you may not change files, put the log entry in the report.

## Know what must stay different

Read these before you propose navigation or controls:

- [The Pi differences inventory](references/pi-differences.md): statuses and glyphs, partial-install consent, the causes of partial support, runtime companions, scopes and layers, and lifecycle behavior. A Claude-like layout must not erase them.
- [The review criteria](references/review-criteria.md): what the project has already decided about names, focus, layout, pagination, and messages.

Both files separate project decisions from facts about Claude Code. New evidence updates the observation log. It does not undo an approved Pi difference.

The review criteria describe the browser that the project is working toward. The checkout in front of you can be at an earlier stage, with fewer views, so record what the running program shows, and treat a criterion that it does not meet yet as work to do.

## Map and refine the whole interface

Take every current command and option from the router, the flag catalog, the handlers, and the help. Map each to a UI route that is easy to find, with the command it emits, its scope, its configuration layer, and the way back. A command that only the help text mentions has no UI route yet. Keep intentional exceptions, such as pagination in place of a result limit.

Compare whole screens at the same size, in pictures and in text. A character grid hides color, weight, and glyph alignment, and a picture hides behavior, so use both. After a change to shared layout, check every root view, and not only the tab that the complaint named.

Keep the origin of each label: an existing Pi command, a label observed in Claude Code, an accepted project choice, or ordinary navigation. Prefer the established command name to a new synonym. Explain a Pi-specific option in the content of the screen, and do not invent a new operation name for it. Remove a control that does nothing in the current state. Do not add a screen whose only purpose is to rename or repeat what the last one showed.

When the navigation is not settled, an HTML sketch is a quick way to compare alternatives. It proves nothing about terminal layout or input, so move to the real terminal before you claim that an interaction works. Label fixture data as fixture data outside the depicted product, and never present a simulated install as a verified one.

Make routine choices inside the direction the user gave. Ask only when a missing decision blocks the work or would add a divergence from Claude Code that nobody approved. Record an approved behavior decision in the project's decision record, because the next study starts from the files and not from this conversation.

## Review, fix, and verify

Give a separate reviewer the candidate, the raw upstream evidence, the Pi differences, and the command map, without your conclusion. Ask them to run the flows themselves and to look at pictures. Ask for a finding on each of spacing, glyphs, scrollbar, logo, focus, terminology, and incomplete routes, because a general approval says nothing about any one of them.

Fix what they find, and have them check the changed paths again. Keep three things apart in the record: defects, intentional Pi differences, and upstream cases that nobody verified. A study on a local fixture says nothing about remote sources, sign-in, or rate limits, so do not report every flow as reviewed.

Run the checks that the repository's local-verification skill selects. A change to production command behavior needs a behavioral scenario. `npm run test:tui` replays the production browser journey in both themes. Tests do not establish that a screen looks right, and pictures do not establish that it behaves right.

Then stop the study with `study.sh stop`, unless the user asked for a session to stay open. Use [the evidence record](references/evidence-record.md) for the comparison and the handoff: what changed, the evidence, what stays unverified, and the approved divergences.
