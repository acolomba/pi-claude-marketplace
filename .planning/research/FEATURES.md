# Feature Research

**Domain:** Scope Isolation (`scope-isolation`)
**Researched:** 2026-12-17
**Confidence:** MEDIUM. The published scope contract and the installed peers support the behaviors below. No upstream policy for Pi path aliases is known.

## Feature Landscape

### What users expect

| Phase | User outcome | Complexity | Why it matters |
| --- | --- | --- | --- |
| 1 | A single installation never appears as two independent installations. | Medium | Two real installations can share an ID. Deduplicating by plugin ID would hide one. |
| 1 | A project update, uninstall, or reset cannot silently change a user installation. | High | One shared lock serializes operations but cannot identify which scope owns the data. |
| 1 | A user can see what collided and recover without losing existing records or files. | High | A retry, automatic apply, or reset could otherwise repeat the same operation on the same store. |
| 2 | A project workflow stays local even if its generated name is unique. | High | Running from home can expose the very first project workflow to every other project. |
| 2 | A second install cannot replace or claim an existing workflow. | High | Later update, uninstall, and reset must respect the existing owner's files. |
| 2 | Independent installations keep working with ordinary discovery and precedence. | Medium | Nested roots alone are normal at home. Plugins without workflows must keep working there. |

### Upstream and Pi behavior

[Claude Code's plugin commands](https://code.claude.com/docs/en/plugins/cli-reference.md)
distinguish the scope of each installation. An uninstall targets one scope.
If Claude Code cannot verify whether another installation remains, it
retains saved data. This supports protecting uncertain ownership. It leaves
the Pi-specific response to a shared directory open. SC-1 limits this
extension to user and project scopes.

Pi 1.9.1 places user settings in the agent directory, normally
`~/.pi/agent`, and project settings under `<cwd>/.pi`. Project trust gates
project settings. It cannot establish ownership of an aliased user store.

The workflow engine 3.15.0 checks the keyed project directory first, then
`<cwd>/.pi/workflows/saved`, then the user saved directory. It lists the
first match per name. D-LOC-01 uses the second location for project installs.
At home, with `PI_CODING_AGENT_DIR` unset, the last two paths both resolve to
`~/.pi/workflows/saved`. A file found as a project workflow at home can be
found as a user workflow elsewhere. The engine's label alone cannot prove
which scope installed it.

## Feature Dependencies and Open Choices

1. **Identical roots first.** Compare the actual directories, including
   symlink aliases. Discuss refusing ambiguous mutations versus offering a
   single explicit owner. Refusal needs recovery instructions. Selecting
   an owner needs evidence that existing data belongs to that scope.
2. **Shared workflow directory second.** Distinguish this case from identical
   roots. Discuss refusing a project workflow install versus finding another
   engine-supported location. The keyed project directory lives under the
   user's workflow home and would require revisiting D-LOC-01. Renaming
   files alone cannot prevent discovery from other projects.

## Regression Coverage

Use disposable homes. Exercise direct aliases and symlinks with a skills-only
plugin. For workflows, test both install orders, an initially empty directory,
`--partial`, updates, removal, and reset. Check saved bytes and records as
well as the engine's results from home and another project. Include distinct
roots as a control and existing data from before the change. Setting the
override to `~/.pi/agent` explicitly changes the engine's user saved path
even though Pi's agent directory stays the same.

## Sources

- [Claude Code plugin commands](https://code.claude.com/docs/en/plugins/cli-reference.md) and [loading rules](https://code.claude.com/docs/en/plugins/loading.md), retrieved 2026-12-17.
- `@earendil-works/pi-coding-agent@1.9.1`, `docs/configuration.md` and `dist/core/settings-manager.js`.
- `@quintinshaw/pi-dynamic-workflows@3.15.0`, `src/workflow-paths.ts`, `src/config.ts`, and `src/workflow-saved.ts` (`createWorkflowStorage`).
- [Project constraints](../PROJECT.md), SC-1, D-LOC-01, NFR-2, NFR-3, NFR-10. Offline Pi and workflow engine observations at `59fdfaca`, 2026-12-17.
