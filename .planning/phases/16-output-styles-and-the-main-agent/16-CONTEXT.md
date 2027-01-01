# Plugin Agents and Skill Listings

<domain>
PAGT-07 and PSKL-07. Phases 5 and 14 have shipped. Keep the shared queue at phase 6. Themes stay declined under D-CPL-02.
</domain>

<decisions>
- D-CPL16-01. The maintainer declined both the CLI option and plugin control of the main agent. Ignore the deprecated agent key and preserve ordinary subagents.
- D-CPL16-02. The maintainer deferred PKND-01 and PKND-02 to OUTSTYLE-01. Output styles remain unsupported.
- D-CPL16-03. Let Pi list skills. Preserve full descriptions without a marketplace budget or usage ranking.
- D-CPL16-04. The maintainer chose A for 5.2. Match exact names, wildcards and bare server rules through the adapter proxy.
</decisions>

See [evidence](16-RESEARCH.md) for confidence and unresolved cases.

## MCP compatibility findings, 2027-01-01

Claude Code 2.1.358 on Linux, [permission rules](https://code.claude.com/docs/en/permissions) and 28 isolated print-mode runs against local stdio MCP fixtures and a synthetic model. The replay procedure and captured inputs and results are in the local worktree under `tmp/gaps10-mcp-probes/`. The skill used `disallowed-tools`. Each server ran alone, then together with the other server. All exited successfully. The model stub recorded the offered tools and invoked none.

- Both `db/private__write` and `db__private/write` become `mcp__db__private__write`. An exact denial hides both in isolated runs and with both servers enabled. The adapter proxy receives separate server and tool inputs. Checking each possible split blocks both. Checking only the first split misses the second.
- In isolated runs, `mcp__db__private__*` hides both sets of private tools and `mcp__db__*` hides both servers' tools. Bare `mcp__db__private` hides the longer server alone and leaves the shorter server's tools visible. Bare `mcp__db` hides both servers' tools. These results have high confidence for the tested skill listings. With both servers present the description attached to duplicate names varied between runs. No stable winner or execution behavior is inferred.
- Before D-CPL16-04 the compiler and proxy check with test doubles for explicit disk-backed keys matched the exact denial. They missed the shorter server's private tools under the longer wildcard, and the longer server under the shorter wildcard and both bare rules. The maintainer chose to align these cases now. The gateway can receive the server separately, so a known server identifies a bare server rule even when its name contains a double underscore. Unknown targets retain the existing conservative checks.
