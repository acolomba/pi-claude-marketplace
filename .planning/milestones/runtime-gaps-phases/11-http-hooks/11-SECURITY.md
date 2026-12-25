---
phase: "11"
slug: "http-hooks"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-21"
---

# HTTP hook security review

The high severity threshold applies. The review covered 52 distinct planned
threats. It verified 50 mitigations and recorded two low risks accepted by
the plans pending maintainer review. The first review found one high risk
in T-11-33. The HTTP save error could include a private filesystem path in
model context. The independent review confirmed the fix at `07b993e8`.
The full check passed with 3,283 scenarios and 469 direct coverage records.

## Accepted risks

- AR-11-01 / T-11-13. D-RG11-04 R8 keeps ordinary paths in failure labels.
  A secret in the path can appear in an error. Avoid secrets in paths.
  The host inventory omits paths. Credentials and query strings are redacted.
- AR-11-02 / T-11-20. D-RG11-05 R3 delegates target resolution to the configured
  proxy on a proxied route. The local address check cannot inspect its result.
  Direct routes, including NO_PROXY matches, still enforce local checks.

## Planned safeguards

Each numbered row links the original plan to its check. T-11-SC appears in all 16 plans and is counted once.

| Threat | Plan | Severity | Action | Evidence |
|---|---|---|---|---|
| T-11-01 | 01 | high | mitigate | Policy recorded at cd27bcf4 before runtime support at 4df60343 |
| T-11-02 | 01 | medium | mitigate | AGENTS.md, PROJECT.md and HTYP-04 agree on the network rule |
| T-11-03 | 01 | medium | mitigate | docs/research/claude-http-hooks.md uses synthetic examples |
| T-11-04 | 02 | high | mitigate | http-address.ts and transport tests reject mixed answers |
| T-11-05 | 02 | high | mitigate | guardedLookup returns checked addresses to the socket |
| T-11-06 | 02 | high | mitigate | Transport tests observe no follow-up request on redirects |
| T-11-07 | 02 | high | mitigate | Request and executor tests cover bounded bodies and cancellation |
| T-11-08 | 02 | high | mitigate | architecture.json and Fallow import controls |
| T-11-09 | 03 | high | mitigate | Schema and handler-types.feature hide malformed URLs |
| T-11-10 | 03 | high | mitigate | config-io and config-write-back tests preserve both lists |
| T-11-11 | 04 | high | mitigate | hook-labels tests include extra slashes at def1cc0d |
| T-11-12 | 04 | high | mitigate | on-failure and http-exec tests include nonblocking events at e731f363 |
| T-11-13 | 04 | low | accept | AR-11-01 |
| T-11-14 | 05 | high | mitigate | http-sessions.feature checks untouched exit and repeated reload at 272692d9 |
| T-11-15 | 05 | high | mitigate | Model switch tests and the resume request count at 272692d9 |
| T-11-16 | 05 | medium | mitigate | runtime.test.ts checks session isolation |
| T-11-17 | 06 | high | mitigate | http-hook-request.test.ts covers direct, loopback and NO_PROXY |
| T-11-18 | 06 | high | mitigate | Host override and TLS identity tests at cc6d10ca |
| T-11-19 | 06 | high | mitigate | Pending CONNECT and response cancellation tests at cc6d10ca |
| T-11-20 | 06 | low | accept | AR-11-02 |
| T-11-21 | 07 | high | mitigate | config-merge.test.ts checks trusted scopes |
| T-11-22 | 07 | high | mitigate | Settings read tests include broken links at d97fdf79 and dispatch reuse |
| T-11-23 | 07 | high | mitigate | Authorization precedes headers and rejects port zero at d9319eb2 |
| T-11-24 | 07 | medium | mitigate | http-allowlist.test.ts checks large repeated wildcard input |
| T-11-25 | 08 | high | mitigate | event-adapters and dispatch tests verify safe labels |
| T-11-26 | 08 | high | mitigate | settle and subagent-start tests verify feedback |
| T-11-27 | 09 | high | mitigate | Local fixtures constrain endpoints and environment |
| T-11-28 | 09 | medium | mitigate | World release closes listeners and connections |
| T-11-29 | 10 | high | mitigate | http-headers.test.ts exercises both lists and credential denial |
| T-11-30 | 10 | high | mitigate | http-settings.feature checks line breaks and byte length |
| T-11-31 | 10 | high | mitigate | Deadline includes pending settings at 5bc70a8a and send guards at c14eddd4 |
| T-11-32 | 10 | high | mitigate | http-exec.test.ts checks invalid replies and ignores error bodies |
| T-11-33 | 10 | high | mitigate | Save failure redaction at 800e7830 with private path regression |
| T-11-34 | 11 | high | mitigate | Authorization at 4c30563a and reply policy at a228b0ce precede admission |
| T-11-35 | 11 | high | mitigate | dispatch.test.ts and http.feature check identity and ordering |
| T-11-36 | 11 | high | mitigate | http.feature asserts one matching request and none beforehand |
| T-11-37 | 12 | high | mitigate | http-info.feature checks normalized hosts without credentials |
| T-11-38 | 12 | high | mitigate | skill-hooks-resolution.test.ts checks eligible metadata |
| T-11-39 | 12 | medium | mitigate | http-info.feature verifies reinstall and recorded partial status |
| T-11-40 | 13 | high | mitigate | http-settings.feature guards nonlocal traffic and uses synthetic metadata |
| T-11-41 | 13 | high | mitigate | Trusted and untrusted runs compare the same declaration |
| T-11-42 | 13 | high | mitigate | http-settings.feature verifies full headers and diagnostics |
| T-11-43 | 14 | high | mitigate | http-answers.feature checks tool effects and failed verdicts |
| T-11-44 | 14 | high | mitigate | Redirect and failure cases assert safe output and the original request |
| T-11-45 | 14 | high | mitigate | Timeout and context cases verify closure and bounded previews |
| T-11-46 | 15 | high | mitigate | http-sessions.feature holds a listener through shutdown |
| T-11-47 | 15 | high | mitigate | Child identity and trusted project controls in http-sessions.feature |
| T-11-48 | 15 | medium | mitigate | Socket closure test permits five seconds for a 1.5 second budget |
| T-11-49 | 16 | high | mitigate | docs/hooks-compatibility.md and docs/env-vars.md document exposure |
| T-11-50 | 16 | medium | mitigate | 11-16-SUMMARY.md links behavioral evidence and pending decisions |
| T-11-51 | 09 | medium | mitigate | partition and hooks-resolution tests retain unsupported types |
| T-11-SC | All | high | mitigate | No dependency manifest or lockfile changes |
