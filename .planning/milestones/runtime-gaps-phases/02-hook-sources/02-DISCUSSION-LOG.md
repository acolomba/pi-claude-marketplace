# Phase 2: Hook Sources - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-14
**Phase:** 02-hook-sources
**Areas discussed:** A source that is refused, The strict conflict, What info shows

The maintainer asked for an autonomous run with no questions, and for a list of the questionable decisions in `tmp/runtime-gaps-questionable-decisions.md`. So the run answered each question below itself, by the parity rule (D-RG-01) and within Pi's feature set (D-RG-02). A probe of Claude Code 2.1.346 ran first (`02-UPSTREAM-PROBE.md`).

---

## A source that is refused

### A hook source that is malformed (a missing file, bad JSON, no wrapper, a path that leaves the plugin root)

| Option | Description | Selected |
|--------|-------------|----------|
| The plugin is `unavailable` | As a malformed `hooks/hooks.json` is today. One rule for all three sources. It follows the project's rule that corrupt data refuses the command. | ✓ |
| `partially-available`, and `--partial` installs the other sources | Nearer to Claude Code, which keeps the plugin `partly loaded` and runs the hooks of the other sources. A malformed standard file would then need the same change. | |
| Install, and name the failed source | What Claude Code does. The project has refused "install and warn" before. | |

**User's choice:** not asked. The run chose "The plugin is `unavailable`" (D-RG2-02).
**Notes:** Claude Code is more lenient here. The gap goes to BACKLOG `HOOKSRCLENIENT-01`.

### The entry's path or array form

| Option | Description | Selected |
|--------|-------------|----------|
| `partially-available` with `{unsupported hooks}`, as today | Claude Code calls the forms "not yet supported" and loads the rest. `--partial` installs the hooks of the other sources. | ✓ |
| `unavailable` | One rule for every refused source. It refuses a plugin that Claude Code loads. | |

**User's choice:** not asked. The run chose the first option. D-CF5-20 keeps this one case.

### A hooks file with no wrapper

| Option | Description | Selected |
|--------|-------------|----------|
| Refuse it only in a file that a path names | The letter of HSRC-02. A plugin that installs today still installs. | ✓ |
| Refuse it in `hooks/hooks.json` too | What Claude Code does. A plugin with a bare `hooks/hooks.json` that installs today would become `unavailable`. | |

**User's choice:** not asked. The run chose the first option. The gap goes to BACKLOG `HOOKBAREFILE-01`.

### A manifest path with no `./` prefix

| Option | Description | Selected |
|--------|-------------|----------|
| Accept it, as for every other component path | One path rule in the project. Claude Code refuses it at install. | ✓ |
| Refuse it for hooks | Parity for this field, and a second path rule. | |

**User's choice:** not asked. The run chose the first option, and the decision row records it.

---

## The strict conflict

### Which entry keys start the conflict

| Option | Description | Selected |
|--------|-------------|----------|
| Claude Code's set: `hooks`, `commands`, `agents`, `skills`, `outputStyles`, `themes` | One rule, as upstream. It also changes plugins that have no hooks. | ✓ |
| `hooks` only | Inside the letter of the phase. A plugin that Claude Code fails to load would still install when the key is `commands`. | |

**User's choice:** not asked. The run chose Claude Code's set (D-RG2-03).
**Notes:** The probe showed that the conflict needs no component in `plugin.json`. HSRC-04 and the roadmap criterion were reworded.

### The state of the plugin in the conflict

| Option | Description | Selected |
|--------|-------------|----------|
| `unavailable` | Claude Code shows `failed to load`, and no hook of any source runs. | ✓ |
| `partially-available` | The plugin's own components would install. Claude Code loads none. | |

**User's choice:** not asked. The run chose `unavailable`.

---

## What info shows

### The hooks of each source

| Option | Description | Selected |
|--------|-------------|----------|
| One `hooks:` line with the events of the composed value | As today, and as `claude plugin details` shows them. | ✓ |
| One line for each source | Shows where each hook comes from. Claude Code shows no source. | |

**User's choice:** not asked. The run chose one line.
**Notes:** HSRC-05 says that `info` shows the hooks of every source. The run reads this as: the composed set holds them all.

---

## Decided autonomously

[auto] [Compose] — Q: "Where does the composer live?" → Selected: "A new pure module in domain/, with injected reads" (reversible technical — decided autonomously: one module with one caller in the domain layer)
[auto] [Compose] — Q: "How does the parser take an inline object?" → Selected: "parseHooksConfig splits into a value parser and the text wrapper of today" (reversible technical — decided autonomously: the wrapper keeps every caller working)
[auto] [Compose] — Q: "Are duplicate handlers removed when the sources merge?" → Selected: "No. The run-time dedupe stays the only one" (reversible technical — decided autonomously: Claude Code removes none at load)
[auto] [Compose] — Q: "How is 'the same file' decided?" → Selected: "By the resolved real path that resolveContainedComponentPath returns" (reversible technical — decided autonomously: namesConventionFile does this today)
[auto] [Readers] — Q: "From which file do install and enable fill the router after the state commit?" → Selected: "From the staged copy" (reversible technical — decided autonomously: the load already reads it)
[auto] [Readers] — Q: "Does the installation record get a field for the sources?" → Selected: "No" (reversible technical — decided autonomously: nothing needs it, and a new field raises the generation)
[auto] [Display] — Q: "Does info name the source of a hook?" → Selected: "No. One hooks line with the events of the composed value" (reversible technical — decided autonomously: a line can be added later in one place)
[auto] [Records] — Q: "Where is the evidence file?" → Selected: "docs/research/claude-hook-sources.md" (reversible technical — decided autonomously: a file move)

## Claude's Discretion

- Module, type, and function names, and the file split.
- Which existing reason the conflict row and each malformed source row carry.
- Whether a file named twice also gets an `info` note.
- The exact text of each note.
- Whether `hooksConfigPath` stays as a signal.

## Deferred Ideas

- The heal for earlier `--partial` installs (HSRC-06, Phase 17).
- A plugin that stays usable with one malformed hook source (BACKLOG `HOOKSRCLENIENT-01`).
- The refusal of a bare event map in `hooks/hooks.json` (BACKLOG `HOOKBAREFILE-01`).
- The refusal of a manifest path with no `./` prefix.
- A line in `info` that names the source of each hook.
