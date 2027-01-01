---
phase: "16"
slug: "output-styles-and-the-main-agent"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-31"
---

# Phase 16 security

The auditor reviewed plugin input, trusted scope selection, prompt changes and the path from a tool request to dispatch. The original audit covered `06ab4de39`. The maintainer then declined the main-agent feature. The following rows describe the remaining controls after `431cb265b`.

| Threat | Control | Evidence |
| --- | --- | --- |
| 16-01a. Plugin paths or preferences escape their roots | Check style paths and use the locked user config writer | Style discovery and preference tests |
| 16-01b. Style removes unrelated instructions | Replace only the recognized coding preamble | Custom role and project context prompt tests |
| 16-02a. An excluded tool runs through MCP | The main-agent entry point is gone. Shared gateway denials still check ambiguous server names | MCP grants in both profiles and paired mcp-limits tests |
| 16-02b. A plugin changes the main session through its agent setting | Neither settings source selects an agent. Stored agent index metadata cannot activate a main agent | Two main-session regressions and startup mocks |
| 16-03. Budget changes unrelated prompt text | Restrict changes to listed plugin skills | Listing tests preserve other skills and text |
