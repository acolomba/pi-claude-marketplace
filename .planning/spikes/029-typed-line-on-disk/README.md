---
spike: 029
idea: plugin-options
name: typed-line-on-disk
type: standard
validates: "Given a secret typed on a /claude:plugin command line, when Pi 1.11.0 runs the line in terminal, print, json, and RPC mode, then Pi writes the line to no file"
verdict: VALIDATED
related: [030]
tags: [plugin-options, secrets, session-file, history, pi]
---

# Spike 029: Does Pi write a typed command line to disk?

## What This Validates

OPTCMD-06 lets a user type a sensitive option's value on the `install` and
`configure` command line, but only while Pi keeps a typed line in memory. The
user set that condition: if Pi writes typed lines to disk, the question goes
back to them before anything is built. This spike runs real Pi 1.11.0 and
searches every file that it wrote.

## Research

Read in `node_modules/@earendil-works/pi-coding-agent` 1.11.0 (`dist/`) and
`pi-tui` 1.11.0:

- `core/agent-session.js:1780-1789`: `prompt()` looks for an extension command
  before anything else. A line that names one runs the command and returns. No
  `input` handler of any extension sees the line, and no session entry is made.
- `core/agent-session.js:1876-1899`: a command that throws is reported through
  `emitError` with the command's name and the error's message, not with the
  typed arguments.
- `pi-tui dist/components/editor.js:255,323-335`: the editor's history is an
  array in memory with at most 100 entries. Nothing saves it. After a restart
  Pi fills it from the user messages of the session file, and a command line is
  not one of them.
- `modes/interactive/interactive-mode.js:2730`: the terminal trims a typed line
  before it looks at it.
- `core/crash-log.js:97-112`: a crash record holds the error's message and
  stack, not the typed line.

## How to Run

```bash
node .planning/spikes/029-typed-line-on-disk/driver.mjs tui
```

The other modes are `print`, `json`, `rpc`, `leading-space`, `not-loaded`, and
`during-a-run`. Each run makes a throwaway home, agent folder, project, and
`TMPDIR`, loads this repository's extension, the scripted model of the cucumber
harness, and `probe-extension.ts`, and types three lines that hold a dummy
secret between two normal prompts, so a session file exists. `probe-extension.ts`
registers the command `/probe` and logs what its handler and an `input` handler
get. The terminal run needs `tmux`.

## Results

| Run                                                                                      | Files searched | Files that hold the secret |
| ---------------------------------------------------------------------------------------- | -------------- | -------------------------- |
| `print` (`-p`)                                                                           | 632            | none                       |
| `json` (`--mode json`)                                                                   | 632            | none                       |
| `rpc` (`prompt`, and `steer` and `follow_up`, which Pi refuses for an extension command) | 632            | none                       |
| `tui` (with `/debug` after it)                                                           | 635            | none                       |
| `during-a-run` (typed while the model answers)                                           | 632            | none                       |
| `leading-space` (RPC `prompt` with a space before the slash)                             | 632            | the session file           |
| `not-loaded` (the extension that owns the command is not loaded)                         | 631            | the session file           |

In the terminal run, the Up key still showed the line, so the history is in
memory as the source says.

**Verdict: VALIDATED.** Pi keeps a line that runs an extension command in memory
only, in each of the four modes. The user's condition for OPTCMD-06 holds.

## Limits

- The last two rows are not command lines to Pi. Pi reads the text as a prompt,
  sends it to the model, and stores it, as it does with every prompt. Our
  extension's command never runs, so it cannot prevent this. In the terminal,
  Pi trims the line, so a leading space does no harm there. The documents
  should say it (OPTDOC-01).
- Pi writes what our own extension reports. In json and RPC mode, a notice goes
  into the session file through `pi.appendEntry`. So no message of ours may
  repeat a typed value, a refusal included.
- With `pi -p`, the line is an argument of the process: the shell's history can
  keep it, and other programs of the same user can read it while Pi runs.
  Claude Code's `--config` has the same limit.
- Another extension that wraps the terminal input (`ctx.ui.onTerminalInput`) can
  read each key. That is so for everything a user types.

## Investigation Trail

1. The first driver used fixed waits. With seven runs at once on a busy machine,
   Pi was not ready for the first line, and the terminal run joined two lines
   into one prompt, which Pi then stored. It looked like a leak and was none.
   The driver now waits for Pi's own signals (the answer to each RPC request,
   the text on the screen, the probe's log).
