---
phase: "11"
slug: "http-hooks"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-21"
---

# Phase 11 validation strategy

Run all tests in isolated homes with local fixtures. Use the repository's
isolated Pi preload for every unit test command below. Replace abbreviated
commands with the complete invocation from the test framework table.
Confirm each new scenario fails without the change and passes with it.
Allow about 25 minutes for a full check.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (built in) + cucumber-js under `features/` |
| Config file | `package.json` scripts; `scripts/cucumber.mjs` profiles `adapter`, `builtin` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`; one pair's coverage `npm run test:coverage:direct -- <path>`; one scenario `npx cucumber-js --profile <profile> --name '<scenario title>'` |
| Full suite command | `npm run check` |

## Requirement checks

| Req ID | Behavior | Test Type | Automated Command | At planning time |
|--------|----------|-----------|-------------------|-------------|
| HTYP-03 | POST of the JSON input; default headers; hook headers override; Content-Length dropped | unit | `node --import ... --test test/platform/http-hook-request.test.ts` | ❌ Wave 2 |
| HTYP-03 | answer table (empty, `{}`, decision JSON, non-JSON, non-2xx, refused, reset, timeout, abort) | unit | `--test test/bridges/hooks/http-exec.test.ts` | ❌ |
| HTYP-03 | `$VAR` fill, unlisted and credential names empty, intersection with `httpHookAllowedEnvVars`, CR/LF strip | unit | `--test test/bridges/hooks/http-headers.test.ts` (or http-exec) | ❌ |
| HTYP-03 | `onFailure: "block"` head names the safe URL; Stop ignores it | unit | `--test test/bridges/hooks/on-failure.test.ts` | ✅ (extend) |
| HTYP-03 | dedupe by url + if | unit | `--test test/bridges/hooks/handler-router.test.ts` | ✅ (extend) |
| HTYP-03 | a PreToolUse http hook denies a Bash call; a 500 shows a hook error and the call runs; `onFailure: "block"` blocks; a timeout with a held-open answer | cucumber | `npx cucumber-js --profile adapter --name '<title>'` | ❌ `features/hook/http.feature` |
| HTYP-03 | UserPromptSubmit context; PostToolUse block reason; Stop continuation (the measured events only) | cucumber | same | ❌ |
| HTYP-04 | literal and name rules, both sentences, embeddings, several addresses, ENOTFOUND | unit | `--test test/domain/components/hooks/http-address.test.ts` | ❌ |
| HTYP-04 | guarded lookup pins the connection; proxied request skips it; NO_PROXY direct runs it; loopback never proxied | unit (loopback servers) | `--test test/platform/http-hook-request.test.ts` | ❌ |
| HTYP-04 | allowlist rules (case, trailing dot, default port, `*`, no decode, query, `[]`, absent -> default constant) | unit | `--test test/domain/components/hooks/http-allowlist.test.ts` | ❌ |
| HTYP-04 | four-file reader: lists add up; any unreadable file -> blocks | unit | `--test test/persistence/config-merge.test.ts` | ✅ (extend) |
| HTYP-04 | config schema accepts the two keys; a wrong type is invalid; writers keep them | unit | `--test test/persistence/config-io.test.ts`, `config-write-back.test.ts` | ✅ (extend) |
| HTYP-04 | a refused URL (literal metadata) and an allowlist refusal name the reason; an unparsable config blocks | cucumber | `npx cucumber-js ... --name '<title>'` | ❌ |
| HTYP-04 | only `platform/http-hook-request.ts` imports `node:http`/`https`/`dns` | static | `npm run fallow` (rule pack) | ✅ (rule edit) |
| D-RG11-06 | a plugin with only http hooks installs without `--partial`; `info` lists hosts with no path or query | cucumber + unit | `--test test/orchestrators/plugin/info.test.ts`; scenario in `features/hook/handler-types.feature` or `http.feature` | ✅ (extend) / ❌ |
| D-RG11-04 | every shown URL redacted (userinfo, query) | unit | http-exec and hook-labels tests | ❌ / ✅ |

### Sampling Rate

- **Per task commit:** the touched pairs' owner tests and `npm run test:coverage:direct -- <path>`; the pre-commit hook runs `check:commit`.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green, including both cucumber profiles, before `/gsd-verify-work`.

## Test support to build

- [x] `features/lib/http-hook-server.ts`: loopback stand-in (arms: status, body, hold open, destroy; optional TLS with the run certificate), request log
- [x] `features/lib/hook-files.ts`: an `http` row form with `url`, `headers`, `allowedEnvVars`, `onFailure`, `timeout`
- [x] Step definitions for "the http hook server answers ..." and "the http hook server received ..." (`features/step_definitions/hook/`)
- [x] A test helper for an injected `dns.lookup` double (name -> address list) for the name-rule tests

## Sign-off

- [x] Each task maps to an automated check or a documented manual check.
- [x] All test support exists.
- [x] Each wave passes the combined check.
- [x] The phase meets HTYP-03 and HTYP-04.

## Offline behavior and hook sources

- Count requests at a local test server. Protected commands must send none,
  including when a command-only JSON session ends. A load without autoapply
  must send none, including a resume that triggers PostModelSwitch.
- Test plugin Notification separately from the skill event filter. Verify
  support, consent and dispatch for each source and the SessionStart exclusion.

## Validation audit

HTYP-03 has request, header, timeout, failure and response coverage in
`http-hook-request.test.ts`, `http-headers.test.ts`, `http-exec.test.ts`
and the HTTP feature files. HTYP-04 has import controls, address checks,
trusted settings, TLS, proxy and offline tests. All 16 summaries record
the task checks.

The audit found two gaps. At `272692d9`, the local server recorded no request
on a restored model switch and one on an explicit switch. The idle test
observed only the plugin's Notification request after loading a skill.
The session suite also covers repeated reload and shutdown after a turn.

The combined `npm run check` exited 0 at `07b993e8` on Node v26.15.1.
All 3,283 scenarios passed. Direct coverage produced 469 records.
The standard builtin profile filters by MCP tags. Focused HTTP runs used
a temporary profile copy without that filter, as recorded in the summaries.

## Final verification

The verifier found two additional gaps. A private literal and a name with a
private DNS answer now have distinct loopback-only scenarios at `aad50f29`.
A long URL keeps the refusal reason in the diagnostic at `ecab1085`.
The combined `npm run check` passed at `6d9fd61a` on Node v26.15.1 with
3,027 adapter and 259 builtin scenarios and 469 direct coverage records.
