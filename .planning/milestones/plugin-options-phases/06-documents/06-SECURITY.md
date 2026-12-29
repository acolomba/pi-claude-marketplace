---
phase: "06"
slug: "documents"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-28"
---

# Phase 06 — Security

The phase changes documents only. The gsd-security-auditor compared them with the code at `84aecd24`.

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| the documents -> a user who saves a secret or writes a hook that blocks | the user acts on the text, so a wrong sentence can expose a secret or leave a call unguarded |

## Threat Register

| Threat ID | Category | Threat | Severity | Disposition | Evidence | Status |
|-----------|----------|--------|----------|-------------|----------|--------|
| T-06-01 | Information disclosure | A user shares the configs, and the secrets file stands beside them | high | mitigate | `README.md`, "Version control" and the warning of "Plugin options"; the same in `README.es.md` | closed |
| T-06-02 | Information disclosure | A token stands in `claude-plugins.json`, which the user shares | high | mitigate | `README.md`, the introduction, "Version control", and "Plugin options" | closed |
| T-06-03 | Information disclosure | A typed secret stays on the screen, in a shell's history, or in the session file | medium | mitigate | The warning links to "Where a typed secret can stay" in `docs/env-vars.md` | closed |
| T-06-04 | Elevation of privilege | A user relies on a hook to stop an MCP tool, and the hook misses the call | high | mitigate | `docs/hooks-compatibility.md`, "Calls that a hook can miss" | closed |
| T-06-05 | Information disclosure | A generated agent file holds an option value and gets committed | medium | mitigate | `README.md`, "Version control", for both scopes | closed |
| T-06-06 | Information disclosure | An example looks like a real token | low | mitigate | Only stand-ins | closed |
| T-06-07 | Spoofing | A statement about Claude Code that nobody measured | low | mitigate | The items in `docs/env-vars.md` say where each came from | closed |
| T-06-08 | Information disclosure | The old report of USRCFG-01 names a wrong store for secrets | low | mitigate | `.planning/BACKLOG.md`, USRCFG-01 | closed |
| T-06-09 | Information disclosure | The closed entry hides open work | medium | mitigate | `.planning/BACKLOG.md`, USRCFG-01 names SECRETSCMD-01 and OPTFORM-01 | closed |
| T-06-SC | Tampering | npm installs (both plans) | high | accept | AR-06-01 | closed |

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-06-01 | T-06-SC | The phase installs no package | The autonomous run | 2026-12-28 |

## Findings of the Audit

All four come from the source or from probes, not from a run in Pi. All are corrected in the documents.

| Finding | Severity | Correction |
|---------|----------|------------|
| pi-subagents sets `MCP_DIRECT_TOOLS=__none__` itself in some background children, so a hook misses calls through `mcp` there | medium | "Calls that a hook can miss" says so |
| `approveTools` does not ask when another extension answers first | low | the same section |
| The user's own server with a `-` in its name, also with `directTools` | low | the same section |
| Agent files of the user scope can hold values too | low | "Version control" in both README files |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-28 | 10 | 10 | 0 | gsd-security-auditor at `84aecd24` (ASVS L1, block_on high) |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-28 by the autonomous run
