---
phase: "01"
slug: "search-index"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-14"
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The register was written at plan time, in the `<threat_model>` block of each plan. The security auditor checked each mitigation against the code at commit `39f980fd`. It looked for no new threats. All five plan summaries report no threat flag.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| npm registry to `node_modules` | A third-party package (MiniSearch) enters the runtime dependencies. | Package code |
| Catalog file to index | `marketplace.json` comes from a marketplace the user added, local or cloned. It is untrusted text. | Plugin names and descriptions |
| Marketplace name to file path | A recorded marketplace name becomes a file name under the scope's cache directory. | A name from `state.json`, which reset can read from an earlier generation |
| Index file to `open` | The cache file can be hand-edited, cut short, or left by another version. | The saved index and its entries |
| Query terms to index | A later phase passes terms the user typed. Any string is possible. | Search terms |
| Two Pi processes to one index file | Writers do not coordinate. Each reads what the other wrote. | The index file |
| Scope lock to index step | The index step must not lengthen the section that other Pi processes wait on. | None |
| Catalog to plugin directories | The catalog names plugin directories. The index must not follow them. | Plugin files |
| Reader error to callers | An error from the catalog reader can carry a path. | Absolute paths |
| Check script to the user's machine | The one-time check started a real Pi, which reads its home and agent directory from the environment. | The user's Pi state |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-SC | Tampering | `npm install minisearch` | high | mitigate | `package-lock.json` pins 7.2.0 with the audited integrity value. The package has no dependency and no install script. The phase's lock diff holds only the MiniSearch entry. | closed |
| T-01-01 | Tampering / Elevation | `ScopedLocations.searchIndexFile` | high | mitigate | `assertSafeName`, then `assertPathInside(cacheDir, …)` (NFR-10). Every store path goes through this getter. `locations.test.ts` pins both. | closed |
| T-01-02 | Tampering | symlink at `cache/` or `cache/search/` | medium | mitigate | A symlink at `cache/search/` is refused, and a test pins it. A symlink at `cache/` itself is not refused: the containment walk starts at the cache directory and does not check it. The two existing cache files in that directory have the same limit. | open — below high threshold (non-blocking) |
| T-01-03 | Tampering / Denial of service | corrupt or foreign index file | medium | mitigate | Two compiled typebox validators, an equal catalog path and stamp, a SHA-256 digest of the payload, and `loadJS` inside a `try`. Any mismatch rebuilds from the catalog. Thirteen test rows pin the rebuild cases. | closed |
| T-01-04 | Denial of service | `refresh` inside `settleAddedMarketplace` | medium | mitigate | `refresh` catches every error and logs under `search-index`. | closed |
| T-01-05 | Tampering | a hand-edited index whose stamp still matches | low | accept | See the Accepted Risks Log. The digest narrowed this risk after the plan was written. | closed |
| T-01-06 | Information disclosure | index file content | low | accept | See the Accepted Risks Log. | closed |
| T-01-07 | Denial of service | `endingsOf` on a hostile long word | medium | mitigate | A word over 64 code points is stored whole, and its plugin is always a candidate. A size-bound test pins the linear growth. | closed |
| T-01-08 | Denial of service | a catalog with thousands of plugins | low | accept | See the Accepted Risks Log. | closed |
| T-01-09 | Tampering (result integrity) | lone-surrogate and astral terms | low | mitigate | A query word that holds a lone surrogate is dropped, and every length counts code points. Contract rows prove the superset. | closed |
| T-01-10 | Tampering | two processes writing one index | low | mitigate | One atomic write holds the header and the payload. Each process trusts only an index stamped for the catalog it sees. | closed |
| T-01-11 | Information disclosure | process-wide memory shared by scopes and temporary homes | low | mitigate | Memory is keyed by the absolute index file path and checked against the catalog path. | closed |
| T-01-12 | Denial of service | a save that fails | low | mitigate | The save has its own `try` and logs. `open` still answers, and the memory copy serves later queries. | closed |
| T-01-13 | Denial of service | the scope lock during `plugin update` | medium | mitigate | The index step runs after the scope lock is released. The store takes no lock. | closed |
| T-01-14 | Denial of service | `marketplace update` and `plugin update` outcomes | medium | mitigate | `refresh` never rejects. The call-site tests run the real commands to completion. | closed |
| T-01-15 | Tampering (stale result) | a refresh that replaced the checkout with an unchanged catalog | low | accept | See the Accepted Risks Log. | closed |
| T-01-16 | Tampering / Denial of service | `drop` with a name from an earlier `state.json` | medium | mitigate | `drop` takes its path from `searchIndexFile` before any `rm` and catches the refusal. The `../escape` case pins it. | closed |
| T-01-17 | Information disclosure | plugin directories and `plugin.json` | medium | mitigate | The index reads only the catalog, through `loadMarketplaceManifest`, and keeps the name and the description. Two tests pin it. | closed |
| T-01-18 | Information disclosure | the reader's error object | low | accept | See the Accepted Risks Log. | closed |
| T-01-19 | Tampering (stale file) | a drop that races another process's rebuild | low | accept | See the Accepted Risks Log. | closed |
| T-01-20 | Tampering / Information disclosure | the real-Pi check touching the real `~/.pi/agent` | high | mitigate | The check ran in a temporary sandbox that `resolveRpcSandbox` validated, with a child environment of four variables. The modification time of the real `state.json` was the same before and after. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

### Open below the threshold: T-01-02

The plan promised that a symlink at `cache/` or at `cache/search/` is refused. Only the second half holds. With `<extensionRoot>/cache` linked to a directory outside the scope, `searchIndexFile` returns a path and the index is written outside the scope. The auditor confirmed this with a probe. Only someone who can already write the extension root can plant the link. `pluginCacheFile` and `marketplaceNamesCacheFile` have had the same limit since before this phase.

Nobody has accepted this risk yet. There are two ways to close it:

- Record it as an accepted risk, for the reason above.
- Start the containment walk at the extension root for the cache getters. This changes a shared pattern.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01-01 | T-01-05 | The index file sits in the user's own extension root, so whoever can edit it controls the scope. Since commit `ee84ffd8` an edited payload is rebuilt unless its digest is recomputed too. A wrong candidate set is filtered again by the text check of Phase 2 (SRCH-02). | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-01-02 | T-01-06 | The file holds only names and descriptions copied from a catalog the user added, under the same permissions as `state.json`. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-01-03 | T-01-08 | Catalog size has no cap in this phase. Phase 3 sets the time budget (SPD-02). | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-01-04 | T-01-15 | No index step runs, but the catalog file has a new modification time, so the next `open` rebuilds. The cost is one rebuild. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-01-05 | T-01-18 | Phase 1 shows no error to the user. `refresh` and `drop` log through the debug log, which redacts absolute paths. Phase 2 decides how a search reports an unreadable catalog (SRCH-08). | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-01-06 | T-01-19 | Another process can write the file again after a drop. A later `open` still checks the path, the stamp, and the digest, and a re-add rebuilds the file. An orphan file is never opened, and `reset` removes it. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |

*Accepted risks do not resurface in future audit runs.*

---

## Notes

- **Dependency range.** The integrity pin covers this repository's installs and CI. A user's install resolves `^7.2.0` fresh, like every other runtime dependency (D-PS-01).
- **Real-Pi check and the file format.** The one-time check under real Pi ran before commit `ee84ffd8` changed the file to two lines. It proved that Pi's loader resolves MiniSearch, which the format change does not touch. The cucumber scenarios of Phase 2 run the current format under real Pi.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-14 | 21 | 20 | 1 (medium, below the high threshold) | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-14 by the automated audit. The operator has not yet reviewed T-01-02 or the accepted risks.
