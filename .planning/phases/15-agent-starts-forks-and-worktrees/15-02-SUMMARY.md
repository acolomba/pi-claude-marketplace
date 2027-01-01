---
phase: 15-agent-starts-forks-and-worktrees
plan: "02"
requirements-completed: []
---

# User MCP servers

The judge recognizes both the adapter's raw user server key and the key of a plugin. It checks ownership before refusing a short direct name. Exact names, bare servers and wildcard rules apply to gateway and namespace calls. No extra server connection or settings read is needed.

The direct tracer returned echo:ping before the change. Gateway and namespace calls reached the nested check instead of stopping at the proxy. All three regression cases now pass. Marbles passed all 177 owner tests with 100% direct coverage, 81 adapter scenarios in both run-tool-limits files and two builtin skill scenarios. Check the combined tree before handoff.

## Threat Flags

An adapter-owned name can denote both a direct tool and a namespace proxy. The judge refuses a matching direct tool even when its input includes a tool field. Tests cover foreign tools of the same name.
