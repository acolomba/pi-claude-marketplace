# Competitive analysis: pi-codex-marketplace

- **Analysis date:** 2026-12-13.
- **Subject:** repository `SamWang32191/pi-codex-marketplace`, commit `d8ccf7d9fcf3595e06ca9056e2a3aaa1a3ebae33`, package `pi-codex-marketplace` v1.1.0 (first publish 2026-08-22, latest 2026-09-24), MIT.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the README, `docs/usage.md`, and the repository layout. The docs are in Traditional Chinese. No source was read, and nothing was run.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub stars read 2026-12-13.

## Summary

- This package registers Codex and Claude marketplaces in Pi and installs their plugins. It detects the marketplace format on `add`.
- It installs skills only. Commands, agents, hooks, and MCP servers are not part of it.
- It has one scope, a headless command-line tool beside the Pi command, and a list of excluded skills for each plugin.
- There has been no release since 2026-09-24. It was validated on Pi 0.87.

## What it does

| Topic           | Their handling                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| Formats         | Codex and Claude marketplaces, detected on `add`                                                         |
| Commands        | `add`, `list`, `install`, `update`, `enable`, `disable`, `remove`, `forget`, `skills`, `help`            |
| Sources         | A local folder, a GitHub URL, `owner/repo`, an SSH address                                               |
| Components      | Skills                                                                                                   |
| Scope           | Global only                                                                                              |
| Private repos   | It finds the machine's credential sources and asks for approval each time. Nothing is stored             |
| Headless tool   | `pi-codex-marketplace` runs the same ten subcommands from a shell, with an output and exit-code contract |
| Skill exclusion | `skills <plugin> exclude, include, only, reset` keeps chosen skills out of an installed plugin           |
| Platforms       | macOS and Linux. Windows is not supported                                                                |

`install` always installs the latest content, and a second `install` of the same plugin is an update.

## Compared with us

| Topic                       | pi-codex-marketplace         | Us                                                   |
| --------------------------- | ---------------------------- | ---------------------------------------------------- |
| Claude marketplaces         | Yes, skills only             | Yes, six component kinds                             |
| Codex marketplaces          | Yes                          | Out of scope                                         |
| Scopes                      | Global                       | User and project                                     |
| Use from a shell or CI      | A separate command-line tool | Pi's `print`, `json`, and `rpc` modes                |
| Skills left out of a plugin | Yes                          | No. Claude Code manages a plugin's skills as a whole |

## What we can learn from it

- **A headless tool with an exit-code contract.** Our commands run inside a Pi session, so there is no process to exit. A script reads our JSON entries instead.
- **Credential use by approval.** It names the credential source it found and asks before each use. We let git ask the user's own credential helpers and never prompt.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-08-22        |
| Latest publish             | 1.1.0, 2026-09-24 |
| npm downloads, 30 days     | 400               |
| npm downloads, last 7 days | 115               |
| GitHub stars               | 0                 |

## Limits of this review

- Docs only, read in translation.
- How it maps a Claude plugin's skills, and what it does with a plugin that has no skills, is not verified.
