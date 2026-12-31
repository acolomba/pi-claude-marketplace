---
phase: "1"
slug: "the-ledger-and-its-gate"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 1 -- Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The gate reads files of the repository. It runs no code from them, uses no network, and handles no user data.

## Trust Boundaries

| Boundary | Description | Data Crossing |
| --- | --- | --- |
| Ledger text to the generated page | Text of a row goes into Markdown that GitHub renders | Reviewed text |
| Code tables, decisions, requirements and scenarios to the gate | The gate trusts what its readers take from them | Reviewed text and code |
| Changed files to the checks | A path that no list names is merged without a check | File names |
| Skill files to agents | Agents follow the skills as instructions | Reviewed text |

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-01 | Spoofing | `scripts/parity-evidence.mjs`, `readCodeTable` | high | mitigate | `readCodeTable` throws for a constant that is gone, computed, or empty (`scripts/parity-evidence.mjs`) | closed |
| T-01-02 | Tampering | `files` pattern of the `npm-check` hook and `build_inputs` in `ci.yml` | medium | mitigate | `parity/**` and `docs/parity/**` stand in both lists, `ci.yml` and `.pre-commit-config.yaml` | closed |
| T-01-03 | Tampering | `scripts/parity-pages.mjs` | low | mitigate | `literal`, `prose` and `renderTable` in `scripts/parity-pages.mjs` escape Markdown signs, `<` and pipes | closed |
| T-01-04 | Elevation of privilege | `readCodeTable` | low | mitigate | No script imports or runs a code file, a process, or a network module. Only `render-parity-ledger.mjs` writes | closed |
| T-01-05 | Repudiation | the first commit of the ledger | medium | mitigate | 01-01-SUMMARY.md holds the output of the hooks | closed |
| T-01-SC | Tampering | npm installs | high | mitigate | `package-lock.json` has no change since the start of the phase | closed |
| T-01-06 | Spoofing | `decisionProblem` | high | mitigate | `decisionProblem` accepts a closed list of wordings. 623 IDs accepted, 302 refused, 5 in two rows | closed |
| T-01-07 | Spoofing | `readScenarios`, `readDecisions`, `readRequirements` | high | mitigate | `atLeast` throws below the floor of each reader | closed |
| T-01-08 | Denial of service | the patterns over PROJECT.md (3.3 MB) | low | mitigate | Only the first and the last cell of a row meet a pattern. The gate takes about one second | closed |
| T-01-09 | Elevation of privilege | `readScenarios` | low | mitigate | `readScenarios` parses the files and runs no step | closed |
| T-01-10 | Repudiation | `SKIP` in `lint.yml`, and a merge of only the two planning files | low | accept | Accepted, R-01-01 | closed |
| T-01-11 | Repudiation | `rules/commands.md` and `STACK.md` | medium | mitigate | The header of `check-parity-ledger.mjs`, `rules/commands.md` and `STACK.md` say what a pass does not prove | closed |
| T-01-12 | Tampering | the rules in `committing/SKILL.md` | low | mitigate | Each command in the skills exists and was run. No rule offers a way around the gate | closed |

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
| --- | --- | --- | --- | --- |
| R-01-01 | T-01-10 | A merge of only the two planning files runs no gate in CI. The next run of the gate finds the fault (D-CPL1-07) | the plan, open to the maintainer's review | 2026-12-26 |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
| --- | --- | --- | --- | --- |
| 2026-12-26 | 13 | 13 | 0 | orchestrator, ASVS level 1, over the tree with the review fixes |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26
