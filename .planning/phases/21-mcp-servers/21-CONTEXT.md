# MCP servers

## Phase boundary

Only Phase 21 on features/gaps11. Phases 17 and 19 are present. Preserve both MCP implementations, trust checks, secrets, user overrides and offline reads.

## Decisions

D-CPL21-01 authorizes local and HTTPS bundles with the existing archive safeguards. D-CPL21-02 settles plugin permissions. See 21-RESEARCH.md for the dated evidence and limitations.

## Decided autonomously

Use a materialization callback in ResolveContext so read-only callers have no downloader. Reuse the checked ZIP writer and distinguish a bundle manifest from a plugin root. Test with loopback servers and scripted model calls under both profiles. These are internal boundaries that can change without a config migration.

## Deferred

No user-owned server interception or milestone closeout.

D-CPL21-04 leaves WebSocket transport and elicitation interception to the upstream clients. Keep MCP tool hooks in scope. Investigate dynamic headers without a relay.
