---
phase: 21-mcp-servers
verified: 2026-12-31T20:57:38Z
status: passed
score: 7/7 criteria met for the approved scope
scope_reviewed: 2027-01-02
---

# MCP server verification

| Criterion | Result | Evidence |
| --- | --- | --- |
| 1. Header helpers | Pass | headers.feature covers both clients. D-CPL21-05 sets the refresh point. |
| 2. Server forms | Pass with decisions | sources.feature and configuration.feature cover bundles, options and server fields. D-CPL21-04, D-CPL21-11 and D-CPL21-12 describe differences. |
| 3. Duplicate launches within one plugin | Pass with decision D-CPL21-13 | sources.feature covers the first matching launch within a plugin. The Claude Code trial also suppressed a plugin server matching a personal URL. Pi can still run both. |
| 4. Resource access | Pass with decision | resources.feature covers native tools. D-CPL21-10 documents missing mentions and skills. |
| 5. Timeouts, environment and permissions | Pass with decisions | configuration.feature, builtin-values.feature and lifecycle.feature cover client defaults, warnings and user edits. See D-CPL21-08 and D-CPL21-11. |
| 6. Hooks | Pass with decisions | D-CPL21-04 and D-CPL21-06 preserve existing adapter hooks. See 21-RESEARCH.md for the client API review. |
| 7. Server controls | Pass with decision | D-CPL21-07 and docs/mcp-compatibility.md describe disable controls and ignored settings. |

The original review on 2026-12-31 passed six of seven criteria. On 2027-01-02 the maintainer limited criterion 3 to the behavior verified within a plugin (D-CPL21-13). The [PMCP-03 backlog item](../../BACKLOG.md#pmcp-03-deduplicate-mcp-servers-across-plugins-and-user-configurations) tracks the remaining work across sources. The original test evidence below still applies. D-CPL21-09 through D-CPL21-11 record the other call, result and protocol differences.

## Gate evidence

Node v26.15.1. TEST_CONCURRENCY=4 npm run check:merge exited 0 after af17e663b. The subsequent ledger changes were checked again in the full run. On clean 13910eebde432c7685f637f727e3cf6aaacd0d0b the serialized npm run check exited 0. This includes static checks, parity validation, integration tests, 593 direct coverage records, 4,600 adapter scenarios (seed 598773) and 369 built-in scenarios (seed 35824). All 68,127 steps passed. The full run supersedes the interrupted focused resource run. No manual UAT is claimed.
