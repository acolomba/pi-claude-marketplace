---
phase: "18"
slug: "marketplace-sources-and-plugin-folders"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Marketplace source security

## Trust boundaries

Repository paths enter a staged checkout. Settings can supply secrets and shell commands. An HTTPS server controls redirects and response bodies. Project settings can be shared with other users.

## Threat register

| ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-18-01 | Tampering | Checkout | High | Mitigate | domain/source validates paths and clone-shape checks containment before reading a custom catalog. Sparse trees cannot seed a full plugin mirror. | Closed |
| T-18-02 | Information disclosure | HTTP | High | Mitigate | hosted-manifest-fetch drops headers on an origin change, including return hops. The redirect test checks all four requests. Archive downloads check the original origin before reading credentials and strip headers permanently on a change of origin. | Closed |
| T-18-03 | Elevation of privilege | Helper | High | Mitigate | hosted-catalog checks project trust before cache lookup or execution. source-command scrubs the project environment. config-merge prevents another origin from inheriting a helper. | Closed |
| T-18-04 | Information disclosure | Secrets and output | High | Mitigate | Import replaces literals with a marker before planning. secrets-io uses the user lock and atomic writer, scoped by root and URL. The settings, transport and staged catalog readers suppress secret-bearing parse details. | Closed |

## Accepted risks log

The maintainer approved D-CPL18-03. A trusted helper runs with the user's permissions and may run during background refresh. Other teams with paths on the catalog origin may receive credentials when the catalog names a ZIP there.

## Security audit trail

The plan's four threats were checked against implementation and passing regression tests on 3543a38a0 on 2026-12-30. Four closed, none open.

Review follow-up on 6585e71a4 verified helper environment isolation and trust before cache reuse. The archive tests check different hosts and ports, entry precedence, blocked routing headers and permanent header removal across redirects. The local HTTPS registry received both expected marketplace headers without either marker appearing in output.

D-CPL18-05 prevents a local declaration from inheriting a base helper even when the catalog URLs match. Config merge tests cover identical and different URLs. All five phase decisions passed the decision check.
