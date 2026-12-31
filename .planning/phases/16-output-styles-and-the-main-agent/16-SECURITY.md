---
phase: "16"
slug: "output-styles-and-the-main-agent"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-31"
---

# Phase 16 security

The auditor reviewed plugin input, trusted scope selection, prompt changes and the path from a tool request to dispatch. The last review covered `06ab4de39`.

| Threat | Control | Evidence |
| --- | --- | --- |
| 16-01a. Plugin paths or preferences escape their roots | Check style paths and use the locked user config writer | Style discovery and preference tests |
| 16-01b. Style removes unrelated instructions | Replace only the recognized coding preamble | Custom role and project context prompt tests |
| 16-02a. An excluded tool runs through MCP | Check the live server identity and retain raw denies for gateway calls. Test each possible split in an ambiguous name | The original proxy and nested-name regressions failed before the fixes. The paired tests now cover both denials and an allowed sibling. Both dispatch checks use mcp-limits.ts. A literal wildcard cancels the deny list at staging |
| 16-02b. An older index loses child limits | Refuse explicit subagent access when the child policy is missing. New unrestricted grants store null | Legacy and current agent record tests |
| 16-03. Budget changes unrelated prompt text | Restrict changes to listed plugin skills | Listing tests preserve other skills and text |

## Remaining behavior

A plugin default can choose a model as well as instructions. Only enabled records from loaded scopes contribute. Project loading requires trust. Users can override the default at startup. Earlier records that lack permission detail may restrict calls until the plugin is updated or reinstalled.
