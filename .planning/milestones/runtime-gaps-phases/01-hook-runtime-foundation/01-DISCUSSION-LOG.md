# Phase 1: Hook Runtime Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-14
**Phase:** 01-hook-runtime-foundation
**Areas discussed:** Handler type admission, Hook variables

The maintainer asked for an autonomous run with no questions, and for a list of the questionable decisions in `tmp/runtime-gaps-questionable-decisions.md`. So the run answered each question below itself, by the parity rule (D-RG-01) and within Pi's feature set (D-RG-02).

---

## Handler type admission

### A hook whose type its event does not take in Claude Code

| Option | Description | Selected |
|--------|-------------|----------|
| Install as in Claude Code, and report | The plugin stays installable without `--partial`. The install row carries a new reason, and `info` names the hook. Claude Code does not run the hook either, so nothing is unsupported. | ✓ |
| Drop it as an unsupported handler | The plugin is `partially-available` with `{unsupported hooks}` and needs `--partial`, as today. One mechanism for every hook that does not run. | |
| Run nothing and report nothing | As Claude Code does at install. HTYP-01 forbids a hook that disappears in silence. | |

**User's choice:** not asked. The run chose "Install as in Claude Code, and report" (D-RG1-02).
**Notes:** Claude Code loads such a hook and never runs it. The house rule "an unsupported feature means a partial install" covers what Claude Code runs and Pi cannot. This case is different, so the `{orphan rewake}` pattern fits better.

### The reason on the install row

| Option | Description | Selected |
|--------|-------------|----------|
| `{hook type mismatch}` | Says what is wrong: the type of a hook does not fit its event. | ✓ |
| `{hooks never run}` | Plain, but it can read as "no hook of this plugin runs". | |
| `{inert hooks}` | Short. "Inert" is not a plain word. | |

**User's choice:** not asked. The run chose `{hook type mismatch}`.
**Notes:** the wording is the maintainer's to change.

### A message each time the event runs

| Option | Description | Selected |
|--------|-------------|----------|
| No message, one debug line at load | The install report and `info` already name the hook. | ✓ |
| A notice each time, as Claude Code's "Hook failed to run" line may be | The binary holds the line. Whether the user sees it in a normal session is not verified. | |

**User's choice:** not asked. The run chose "No message, one debug line at load".

### A handler of a known type that lacks a required field

| Option | Description | Selected |
|--------|-------------|----------|
| The hooks file is malformed | The plugin is `unavailable`, as a `command` handler with no `command` is today. Follows Claude Code's schema. | ✓ |
| Drop only that handler | The plugin is `partially-available`, as today for every handler that is not `command`. | |

**User's choice:** not asked. The run chose "The hooks file is malformed", after the phase research confirms the required fields.

---

## Hook variables

### An inherited `CLAUDE_CODE_SESSION_ATTENDED`

| Option | Description | Selected |
|--------|-------------|----------|
| Never set it, and leave an inherited value | As for every other inherited `CLAUDE_CODE_*` variable. | ✓ |
| Never set it, and remove an inherited value | Makes "no hook command sees it" true in every case. A new scrubbing rule for one variable. | |

**User's choice:** not asked. The run chose "Never set it, and leave an inherited value" (D-RG1-01), and reworded success criterion 4.

### The three variables for Bash tool commands

| Option | Description | Selected |
|--------|-------------|----------|
| Hook commands only, and a named Pi gap for Bash | HVAR-01 forbids `process.env`, which is the only environment of Pi's built-in bash tool. | ✓ |
| Put them on `process.env` | Bash tool commands get them, and so do MCP servers, git, and package installs. Claude Code does not give `CLAUDE_CODE_CHILD_SESSION` to MCP servers. | |
| Replace Pi's bash tool with one of our own | A tool of our own is out of this milestone. | |

**User's choice:** not asked. The run chose "Hook commands only, and a named Pi gap for Bash" (D-RG1-03).

---

## Decided autonomously

[auto] [Admission] — Q: "Where does the (event, type) table live?" → Selected: "A new module under domain/components/hooks/, beside partition.ts" (reversible technical — decided autonomously: one file, and only the partition and the timeout module read it)
[auto] [Admission] — Q: "What happens each time the event of a hook of the third result runs?" → Selected: "Nothing for the user, and one debug line when the hooks load" (reversible technical — decided autonomously: a notice can be added later in one place)
[auto] [Decision model] — Q: "Does this phase build the reader for an {ok, reason} answer?" → Selected: "No. It lands with the first executor that reads such an answer" (reversible technical — decided autonomously: a reader with no caller fails the dead-code gate)
[auto] [Decision model] — Q: "Does this phase build the shared abort helper?" → Selected: "No. The first phase that adds an executor that is not a process builds it" (reversible technical — decided autonomously: no caller exists in this phase)
[auto] [Decision model] — Q: "Is the JSON answer reader of command hooks exported now?" → Selected: "No. The phase that first needs it exports it" (reversible technical — decided autonomously: an export is one keyword)
[auto] [Timeouts] — Q: "Which default does a prompt or agent hook get on an event that has its own default?" → Selected: "The default of the event. Phases 12 and 13 check this" (reversible technical — decided autonomously: one line in the timeout module)
[auto] [Variables] — Q: "Which process id does CLAUDE_PID hold in a pi-subagents child?" → Selected: "The id of the child's own Pi process" (reversible technical — decided autonomously: one expression)
[auto] [Documents] — Q: "Do the compatibility rows for Interrupt, PreSkillShellCommand, PreModelSwitch, and the other Notification types land in this phase?" → Selected: "No. Phase 17 writes them" (reversible technical — decided autonomously: document rows only)
[auto] [Documents] — Q: "Where is the evidence file?" → Selected: "docs/research/claude-hook-handler-types.md" (reversible technical — decided autonomously: a file move)

## Claude's Discretion

- Module, type, and function names, and the file split of the router, the type table, and the timeout module.
- One record of specifications for each type, or separate tables.
- The exact text of the `info` line for a hook that Claude Code does not run on its event.

## Deferred Ideas

- The reader for an `{ok, reason}` answer and the cap of 12 running `prompt` or `agent` hooks (Phases 12 and 13).
- The shared abort helper (the first of Phases 11 to 14 that ships).
- The three variables for Bash tool commands (a named Pi gap, Phase 17 lists it).
- The rows for `Interrupt`, `PreSkillShellCommand`, `PreModelSwitch`, and the other `Notification` types (Phase 17).
- A notice each time the event of a mismatched hook runs (open until the upstream behavior is verified).
