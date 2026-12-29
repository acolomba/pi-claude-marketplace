# Phase 4: Secrets File and Lifecycle - Discussion Log

> **Audit trail only.** Decisions are in 04-CONTEXT.md.

**Date:** 2026-12-27
**Mode:** autonomous. No question went to the maintainer in this phase.

| Area | Options | Choice |
|------|---------|--------|
| Place of the secrets | inside the extension's folder (`reset` deletes it); in Pi's `auth.json` (Pi owns it); an own file beside `claude-plugins.json` | the own file |
| A broken secrets file at a save | replace it as Claude Code does; refuse | refuse (OPTST-05) |
| A sensitive value in `claude-plugins.json` | go on refusing it; use it as Claude Code does | use it, treated as a secret |
| Uninstall in a project, with other projects unknown | keep the values of every project uninstall; delete and say so | delete and say so, because OPTLIFE-01 asks for the deletion |
| `apply` after the user removed a plugin from the config | delete; keep | keep (OPTLIFE-02) |
