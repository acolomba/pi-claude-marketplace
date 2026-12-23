---
phase: "01"
slug: "identical-scope-roots"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-18"
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| User command → scope roots | `/claude:plugin` commands that write into a scope root which may be the other scope's root | config, `state.json`, staged artifacts of both scopes |
| Environment → identity check | `PI_CODING_AGENT_DIR` and the cwd's `.pi` spelling, including links | folder paths (no secrets) |
| Load / session events → writers | writers that run without a command (autoapply, option hold-back, agent grants, background update, hooks hydrate/reap/sweep) | installation state of both scopes |
| Extension → user-visible output | refusal and warning texts, json payloads, LLM tool content | relation name only, never a path |
| Test harness → real home | cucumber sandbox agent-folder spellings | temp folders only |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-01 | Information disclosure | `scope-roots-refused` / `scope-roots-shared` texts and fields | low | mitigate | `relation` is the only field; closed wire union; fixed texts name the variable, never a path (`shared/notification-types.ts`, `notification-wire.ts`, `notification-grammar.ts`) | closed |
| T-01-02 | Repudiation | json-mode command outcome | medium | mitigate | `scope-roots-refused` counts as the outcome, `scope-roots-shared` never does (`shared/notification-dispatch.ts`); jq outcome lists in `docs/json-output.md` | closed |
| T-01-03 | Tampering / EoP | every writing `/claude:plugin` route through an aliased root | high | mitigate | `edge/scope-roots-gate.ts` wraps the generation gate (`edge/register.ts`); unknown ids denied by default; 23-command outline in `features/plugin/shared-scope-roots.feature`; LLM tools and completion read the user view | closed |
| T-01-04 | Tampering | identity that cannot be established | high | mitigate | dangling link, non-ENOENT errors and non-absolute input give `uncertain` (`platform/directory-identity.ts`); relation never throws (`persistence/scope-roots.ts`); a throwing probe refuses | closed |
| T-01-05 | Tampering | TOCTOU between the gate and a write | medium | accept | see Accepted Risks Log; `reset` rechecks under its lock (T-01-14) | closed |
| T-01-06 | Denial of service | probe file-system calls on every command | low | accept | see Accepted Risks Log | closed |
| T-01-07 | Information disclosure | warning line in LLM tool `content` | low | mitigate | content opens with the path-free `scopeRootsSharedText` (`edge/handlers/tools.ts`) | closed |
| T-01-08 | Tampering | status cache writes by reads of a shared store | low | accept | see Accepted Risks Log | closed |
| T-01-09 | Tampering / Info disclosure | agent-folder spelling the harness keeps | high | mitigate | `features/lib/pi-rpc.ts` `keepSpelling`: normalized spelling, resolved against the realpath cwd (relative spellings allowed since the WR-01 fix), nearest existing folder inside `realpath(tmpdir())` and outside the repository | closed |
| T-01-10 | Tampering | dangling `.pi` link | medium | mitigate | `uncertain` → refused; `features/plugin/scope-roots.feature` | closed |
| T-01-11 | Elevation of privilege | untrusted project whose `.pi` is the agent folder | high | mitigate | `projectLoads = trusted && distinct` (`index.ts`); load reads user-only with no apply and no MCP load step (`orchestrators/reconcile/load.ts`) | closed |
| T-01-12 | Tampering | writers at load time | high | mitigate | relation checked before each write: autoapply (`reconcile/load.ts`), option hold-back (`reconcile/option-withhold.ts`), agent grants (`mcp/agent-grants-step.ts`), background update (`marketplace/background-pass.ts`), hooks hydrate/reap/sweep (`bridges/hooks/event-router.ts`, WR-03) | closed |
| T-01-13 | DoS / Tampering | relation that cannot be computed at load time | medium | mitigate | never throws; `uncertain` takes the read-once, write-nothing branch; NFR-2 try/catch in `index.ts` and the hooks bridge | closed |
| T-01-14 | Tampering | reset sweep after the gate | high | mitigate | `recheckScopeRoots` before the first read/removal in both sweep paths (`orchestrators/reset/sweep.ts`); `roots-changed` → no rebuild (`reset.ts`, WR-02); `ScopeRootsChangedError` | closed |
| T-01-15 | Information disclosure | the recheck's failed row | low | mitigate | error message names no path; row cause passes `redactAbsolutePaths` | closed |
| T-01-16 | Elevation of privilege | user-first classification in invocation orchestrators | medium | mitigate | exact staged-path match, user root first; project trust check kept for distinct roots (`orchestrators/command-invocation.ts`, `skill-invocation.ts`) | closed |
| T-01-17 | Spoofing | event-time readers of a shared store | low | mitigate | every reader uses `projectScopeLoads = trusted && distinct` (`orchestrators/scope-roots.ts`) | closed |
| T-01-18 | Repudiation | D-SI-01 record and README guidance | low | mitigate | D-SI-01 on the NFR-2 and Scope model constraints and its decision row in `.planning/PROJECT.md`; same way out in both READMEs and the refusal text | closed |
| T-01-SC | Tampering | npm/pip/cargo installs | low | accept | no package added or changed in this phase | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01-01 | T-01-05 | The gate decides per command; a root that changes mid-command is the user's own act. `reset`, the one command that deletes a whole scope, rechecks under its lock. Residual: install, uninstall, apply, the background pass and an autoapply load check once and may run for minutes before they write (review IN-01); the reset loop sweeps the next scope after a `roots-changed` refusal, each sweep rechecking on its own (review IN-08). | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-18 |
| AR-01-02 | T-01-06 | About two realpath and two stat calls per command, no lock, no network. | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-18 |
| AR-01-03 | T-01-08 | Reads of a shared store may write the status cache once, as the user scope; the cache holds only rebuildable facts (D-PS-13) and no command's correctness depends on it. | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-18 |
| AR-01-04 | T-01-SC | No package installed or changed in this phase. | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-18 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-18 | 19 | 19 | 0 | gsd-security-auditor (ASVS 1, block_on high) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-18
