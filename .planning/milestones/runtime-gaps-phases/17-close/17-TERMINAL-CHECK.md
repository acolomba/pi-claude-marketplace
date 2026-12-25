# The check on a real terminal screen

Checked on 2026-12-23. All six cases held, in two full runs with the same record.

A script typed into the real Pi of this repository (`node_modules`, Pi 1.9.1, Node 26.15.1) in a pseudo-terminal of 120 columns by 40 rows, in the dark theme. It read the screen through the terminal emulator of `features/lib/pi-tui.ts`. The home and the project were new folders. The model was the scripted one of `features/lib/scripted-model/`, and the hook server listened on the loopback address.

## What was typed and what the screen showed

The session started with the model `faux-1` and the level `medium`. The skill `demo-review` has `model: haiku` and `effort: high`, and `haiku` stands for `claude-haiku-5-5` here. The footer is the last row of the screen, and it ends with the model and the level.

| Case | What was done | What the screen showed |
| --- | --- | --- |
| During the skill | `/skill:demo-review`, and a Bash call of the skill that waits | The footer ended with `claude-haiku-5-5 • high` |
| Normal end | The Bash call ended, and the model answered `Reviewed one.` | The footer ended with `faux-1 • medium` |
| Escape | One Escape while the Bash call waited | `Command aborted`, `Operation aborted`, and a footer that ended with `faux-1 • medium` |
| Model error | The model call failed after 3 seconds | `Error: Invalid request (400)`, and a footer that ended with `faux-1 • medium` |
| Killed Pi | SIGKILL to Pi while the Bash call waited, a new start with `--continue`, then one prompt | The footer ended with `faux-1 • medium` after the start, and again after the answer `Still here.` |
| HTTP hook | A prompt whose model call asks for the Bash command `echo ran > marker` | `PreToolUse:Bash hook error: The change window is closed.` below the command. The server got one request, and the file `marker` did not exist |

Before each skill, the footer had to show the session's values. After it, the script waited for the skill's footer first and for the session's footer second, so an old screen could not pass.

The killed Pi left a session file whose last model and level were the skill's: `claude-haiku-5-5 • high`. The second start got no `--model` and no `--thinking`, so the session's values did not come from the command line.

The first start had these arguments, with the two extension paths shortened to their names:

```text
pi --offline --extension pi-claude-marketplace/index.ts --extension scripted-model/extension.ts
   --provider faux --model faux-1 --thinking medium
```

The second start had `--offline --continue` and the two extensions.

## Record

The script printed this block. `modelCalls` lists the model and the level of each call that the scripted model got, in order. The first five calls belong to the four starts of the skill, and the last three to the prompts after the kill.

```json
{
  "pi": "1.9.1",
  "node": "v26.15.1",
  "commit": "ccd0b3b306135404cd9d2d48f802099b951f352a",
  "start": "faux-1 • medium",
  "cases": {
    "end": {
      "during": "claude-haiku-5-5 • high",
      "after": "faux-1 • medium"
    },
    "escape": {
      "during": "claude-haiku-5-5 • high",
      "after": "faux-1 • medium"
    },
    "error": {
      "during": "claude-haiku-5-5 • high",
      "after": "faux-1 • medium"
    },
    "crash": {
      "during": "claude-haiku-5-5 • high",
      "saved": "claude-haiku-5-5 • high",
      "after": "faux-1 • medium",
      "next": "faux-1 • medium"
    },
    "http": {
      "requests": 1,
      "markerWritten": false,
      "refusal": "PreToolUse:Bash hook error: The change window is closed."
    }
  },
  "modelCalls": [
    "claude-haiku-5-5 • high",
    "claude-haiku-5-5 • high",
    "claude-haiku-5-5 • high",
    "claude-haiku-5-5 • high",
    "claude-haiku-5-5 • high",
    "faux-1 • medium",
    "faux-1 • medium",
    "faux-1 • medium"
  ]
}
```

## Pictures

The pictures are not committed.

- `during`: the box `[skill] demo-review`, below it the Bash command with its running time, then `Working` above the input line. The footer at the bottom right reads `claude-haiku-5-5 • high`.
- `crash`, after the second start: the conversation of the first Pi is back, with the reply `Reviewed one.`, the red box of the aborted command, `Error: Invalid request (400)`, and the last skill start. Its Bash command stands there with no result. Nothing is running, and the footer reads `faux-1 • medium`.
- `http`: a red box holds the command `echo ran > marker` and `PreToolUse:Bash hook error: The change window is closed.` The reply `The rule stopped it.` follows, and the footer reads `faux-1 • medium`.

## Differences from the documents

None. The screen agrees with `docs/skills-commands-compatibility.md` on the model and the level after each end of a run, and with `docs/hooks-compatibility.md` on a denied Bash call.

A run before these two did not finish. The script refused to kill Pi, because it looked for Pi's arguments in the process list and Pi changes its title there. The start, the normal end, Escape, and the model error held in that run too. The script now checks the process id from the terminal bridge and the working folder of the process.

## Not checked

- A real provider, a real account, and real network errors.
- The light theme, a terminal narrower than 120 columns, and a resize during a run.
- The time between the end of a run and the change of the footer. The script waited up to 60 seconds for each change, and the machine was busy.
- A `/model` choice during the skill, and a second skill in one run. `features/skill/run-model.feature` covers both over RPC.
- A switch to another session during the skill.
- A kill at another moment than during a tool call of the skill.
- The optional companion extensions, which were not loaded.
- What a person thinks of the colors and the wording. An agent read the pictures.
