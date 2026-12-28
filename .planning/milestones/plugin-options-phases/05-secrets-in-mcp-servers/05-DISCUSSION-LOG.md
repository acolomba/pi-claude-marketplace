# Phase 5: Secrets in MCP Servers - Discussion Log

> **Audit trail only.** Decisions are in 05-CONTEXT.md.

**Date:** 2026-12-27
**Mode:** autonomous, after one answer of the maintainer.

| Area | Options | Choice |
|------|---------|--------|
| Routes under pi-mcp-adapter | memory only; a command for `env` and `headers`, and memory for the rest | the maintainer: "Use both routes" (D-PO-04) |
| What the command runs | `cat` of a file with the finished value (a second file with the secret); an own program that reads the secrets file | the own program |
| Key of a server in memory | the key of today; the key without the last `_` | the key of today |
| An agent that grants one tool of a server in memory | the server's proxy tool, which gives every tool; no grant and a warning | no grant and a warning |
| Secrets in tool results | leave them; replace known secrets in MCP results | replace them, from 8 characters on |
