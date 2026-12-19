# Run a terminal study

A study runs Claude Code and Pi side by side, each in a session of a private tmux server. tmux is the terminal that both programs draw in. You send input and read the screen with tmux commands, VHS takes the pictures, and Anthropic's sandbox-runtime isolates Claude Code. `scripts/study.sh` only prepares the disposable homes and starts the sessions.

## What you need

- `tmux`, and for pictures `vhs` 2 or later
- `npm install` done in this checkout, for Pi
- An installed Claude Code. The study does not download it or sign in. Set `CLAUDE_BIN` when `claude` on `PATH` is not the one to study.
- `npx`, which fetches sandbox-runtime. On Linux the sandbox also needs `bubblewrap`, `socat`, and `ripgrep`.

## Start and stop

Run the script from the repository root:

```sh
study=.agents/skills/claude-tui-alignment/scripts/study.sh
$study start claude                  # prints the version, project, and marketplace
$study start pi --size 80x24         # 100x32 without --size
$study stop
```

`start` prints what it made. Keep the version line for the record. When tmux is too old for an option in `assets/tmux.conf`, `start` names the option and goes on without it, so record that too. Each program gets a new home, a project directory, and a local marketplace named `tui-study` with 45 small plugins, enough to make a list scroll. `--plugins N` changes the count.

For Claude Code, the marketplace is already added. For Pi, add it yourself, which is part of what you study:

```text
/claude:plugin marketplace add <marketplace path from start> --scope user
```

To start one program again, run its `start` again. That replaces its session and its files and leaves the other program alone.

`tmux -L tui-study list-sessions` tells you whether a study is already running. When one is, and it is not yours, set `TUI_STUDY_NAME` to another name. It names the tmux server and the directory under `TMPDIR`. Then use that name after `tmux -L`, or run `study.sh tmux ...`, which fills it in.

`stop` ends every session of the study and removes its files. Save what you want to keep first. Leave another researcher's study alone.

## Read the screen

```sh
tmux -L tui-study capture-pane -p -t claude       # text, one line per row
tmux -L tui-study capture-pane -p -e -t claude    # the same with color escapes
tmux -L tui-study display-message -p -t claude \
  'size=#{window_width}x#{window_height} cursor=#{cursor_x},#{cursor_y} mouse=#{mouse_any_flag}'
```

The cursor position counts from 0. `mouse` is 1 while the program asks for mouse reports.

Pi takes several seconds to draw its first screen. Wait for its input box before you type.

Input returns at once, before the program has drawn anything. So wait for text that only the next state shows, then read the whole screen:

```sh
until tmux -L tui-study capture-pane -p -t claude | grep -q 'Discover'; do sleep 0.3; done
```

Choose the text from what you see in this version. Bound the wait, and when it runs out, read the screen. Do not lengthen the wait until you know what the screen shows.

## Keys

```sh
tmux -L tui-study send-keys -t pi -l '/claude:plugin browse'   # -l: literal text
tmux -L tui-study send-keys -t pi Enter                        # a named key
```

Send text and Enter as two commands, and read the screen after the Enter. An open completion list can take the Enter, and then the command is not submitted until a second one. Whether it does depends on the program and on the list, so read the screen and do not count Enters.

tmux names the keys: `Enter`, `Escape`, `Tab`, `BTab`, `Space`, `BSpace`, `Up`, `Down`, `Left`, `Right`, `PPage`, `NPage`, `Home`, `End`, and `C-c` for Control with C. Send one input at a time, because each one changes what the next one means.

## Mouse

A program that takes mouse input asks the terminal for mouse reports. Check that `#{mouse_any_flag}` is 1 before you send one: a program that did not ask reads the report as typed keys, Escape among them. Send a report as literal text. Columns and rows count from 1. Take them from a capture made after the last resize or layout change.

| Action                       | Text after `tmux -L tui-study send-keys -t claude -l` |
| ---------------------------- | ----------------------------------------------------- |
| Move to column 70, row 12    | `$'\e[<35;70;12M'`                                    |
| Click at that cell           | `$'\e[<0;70;12M\e[<0;70;12m'`, press and release      |
| Drag to row 16 while pressed | `$'\e[<32;70;16M'`, then the release at the new cell  |
| Wheel up, wheel down         | `$'\e[<64;70;12M'`, `$'\e[<65;70;12M'`                |

Send the press and the release of a click in one command. A control can repeat while the button is down, so a press that waits for its release looks like a much larger action.

Test moving over a list, the arrows at the ends of a scrollbar, a click on its track, a drag of its thumb, and moving off the list, each as its own observation. A scrollbar that an idle capture does not show may appear when the pointer is over the list.

## Resize

```sh
tmux -L tui-study resize-window -t claude -x 80 -y 24
```

On Linux the sandbox hides the resize signal from Claude Code, so `start claude` runs a small loop beside it that checks the size and sends the signal. The new layout can take half a second longer there.

Compare the two programs at the same size. Start with 80 by 24, add a common wide size, and include the smallest size the candidate supports.

## Pictures

```sh
$study shot claude tmp/tui-study/claude-discover-80x24.png
$study shot pi tmp/tui-study/pi-browse-80x24.png
```

`shot` opens a VHS terminal of the session's size, attaches to the session read-only, and saves what that terminal draws. It writes the file you name, anywhere, and nothing else. Put the size and the state in the file name. `tmp/` is ignored by git, so pictures there do not reach a commit. A picture can show absolute paths that hold the user's name, so look before you share one. Look at the pictures: color, weight, glyph width, and alignment do not show in a text capture.

To let the user watch a session in their own terminal, with their own font, give them this command. It cannot send input:

```sh
tmux -L tui-study attach-session -r -t claude
```

To keep the raw output of a session for later, start `tmux -L tui-study pipe-pane -t claude 'cat >> tmp/tui-study/claude.ansi'` before the actions.

## Claude Code's first screens

`start` writes two settings files that skip the first-run screens. A release that ignores them shows those screens, and you go through them by hand. With the dummy key, Claude Code asks whether to use the API key from the environment: choose Yes. Trust only the generated project. Stop when it asks for a real sign-in or for a permission that the study does not need.

Send `/plugin` only when the ordinary prompt is ready. Run `/tui` and record the renderer that it reports. Do not record a renderer that you assume. When the answer to your question can depend on the renderer, as mouse behavior does, check the other renderer too.

The first tab shows a warning that the official directory cannot be reached. That is the sandbox working, and the local marketplace still loads.

## What each observation proves

- A text capture proves what is in each cell. It does not prove color or glyph shape.
- A picture proves what VHS draws at that size, with its font. It does not prove how the user's terminal draws the same cells, or how the operating system's pointer behaves.
- The program runs inside tmux, so it sees tmux as its terminal. Both programs do, so the comparison is fair, but neither result is proof for a terminal that behaves differently.
- A local marketplace proves nothing about remote sources, sign-in, downloads, or rate limits.

Write the kind of evidence beside each claim in the record.

## Finish

Leave each program the way a user would: exit the panel, then send the program's own quit command at the prompt, `/exit` in Claude Code and `/quit` in Pi. The pane stays after the program ends, so read how it ended:

```sh
tmux -L tui-study display-message -p -t claude 'exited=#{pane_dead} status=#{pane_dead_status}'
```

Then run `study.sh stop`. It removes the homes, the marketplaces, and the sessions. It does not remove pictures that you saved elsewhere.

## Isolation

The sandbox settings are in the file `sandbox.json` that `start claude` writes: no network domain is allowed, your home directory cannot be read, and writes are allowed only inside the study directory. Before Claude Code runs, the script checks from inside the sandbox that a file in your home cannot be read, that a file outside the study cannot be written, and that a network connection fails. The network check tries an internet address and a listener that the script starts and reaches outside the sandbox first, so a network that blocks the address cannot make it pass. When a check passes that must fail, the script stops and Claude Code does not start. So the `checked in the sandbox` line that `start claude` prints means that all three held. When sandbox-runtime itself cannot run, `start` says so and stops too. On a machine under heavy load its one-second lookup of `bash` can time out. Run `start` again when the machine is less busy.

On Linux the settings also let the sandbox read one file of sandbox-runtime itself, its `apply-seccomp` program, which `npx` keeps in your home directory. It is mounted read-only.

The launcher gives Claude Code none of your environment variables. It passes a fixed, short list, all pointing inside the study directory.

Pi is not sandboxed. It runs from this checkout through `scripts/pi.sh`, with a disposable home, `PI_OFFLINE=1`, and no model.

Do not point either program at a real home directory, and do not add a domain to the sandbox settings to make a flow work. Record the flow as not observed.
