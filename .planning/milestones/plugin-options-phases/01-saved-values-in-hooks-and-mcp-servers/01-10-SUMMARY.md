---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 10
subsystem: mcp
tags: [user-config, saved-options, pi-mcp-adapter, oauth, held-back-servers]

requires:
  - "01-08: withHeldBackState, and the sync that judges each recorded server"
provides:
  - "oauthAnswer(headers, env): the one OAuth decision of an entry, for the stage and the sync"
  - "The marker member authLeftOut, and isAuthLeftOut(entry), which reads it"
  - "withCurrentOptionVariables(env, plugin, values): an environment with the option values of now and no earlier one"
  - "The step `the user has removed the field ... from the mcp server ...`"
affects: [documentation of plugin options, docs/mcp-compatibility.md]

actuals:
  tokens: 21628
  tasks: 2
  commits: 2
plan_head_before: 0e15352d59c13a51ce9f828b34f820db7c030638
plan_head_after: 52c424492730e515481831042dbc11aacaffea66

tech-stack:
  added: []
  patterns:
    - "A marker member tells this extension's change of a field from the user's"
    - "The stage and the sync read option values from one environment, without the variables that Pi's process still holds"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts
    - extensions/pi-claude-marketplace/bridges/mcp/marker.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - features/mcp-server/options.feature
    - features/step_definitions/mcp-server/lifecycle.steps.ts

key-decisions:
  - "The marker member authLeftOut says that this extension, and not the user, left auth out"
  - "The OAuth decision reads the option values of now, not a variable that Pi's process still holds"
  - "A header value of only spaces counts as empty, as in pi-mcp-adapter"

patterns-established:
  - "The sync changes auth only beside its own memory of that change, or when the entry holds the table's oauth"

requirements-completed: [OPTUSE-04, OPTST-05]

coverage:
  - id: D1
    description: "The OAuth setting of a remote server's entry follows the option value in its header after one reload"
    requirement: "OPTUSE-04"
    verification:
      - kind: e2e
        ref: "features/mcp-server/options.feature#A remote server's OAuth setting follows the option value in its header after a reload (D-PO1-06)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/options.feature#A remote server connects without OAuth after the option value in its header becomes empty and pi reloads (D-PO1-06)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A remote server's entry has the bytes of a fresh stage after a hold and after a release"
    requirement: "OPTST-05"
    verification:
      - kind: unit
        ref: "test/bridges/mcp/option-withhold.test.ts#D-PO1-06: a remote server's entry has the bytes of a fresh stage after it is held back and after it is released"
        status: pass
    human_judgment: false
  - id: D3
    description: "The user's own disabled, auth, and caFile stay while option values come and go"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/mcp-server/options.feature#A held-back server that the user enables is held back again, and it runs once its option has a value (D-PO1-05)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/options.feature#A server that the user disabled stays disabled when its option gets a value (D-PO1-05)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/options.feature#An OAuth setting that the user took out of an entry stays out when the option in its header gets another value (D-PO1-06)"
        status: pass
    human_judgment: true
    rationale: "The plan sets the verification of its prohibition to judgment. See the second questionable decision."

duration: 35min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 10: OAuth setting and user choices of an entry Summary

**A remote server's `auth` in `mcp-adapter.json` now follows the option value in its header after one reload, and a marker member keeps this extension's change of `auth` apart from the user's.**

## Performance

- **Duration:** about 35 min
- **Completed:** 2026-12-26
- **Tasks:** 2 of 2
- **Files changed:** 12

## Accomplishments

- An install with an empty option in a header writes no `auth`, and the marker holds `"authLeftOut": true`. When the option gets a text, one reload puts `"auth": "oauth"` back at its place and removes the member.
- When the option loses its text, one reload takes `auth` out. Before this change, pi-mcp-adapter refused to connect to that server.
- An `auth` that the user removed stays away, and one that the user set to another value stays.
- Three scenarios and a table of unit tests pin the user's choices about `disabled` through every order of disable, hold, enable, release, and restage.

## Task Commits

1. **Task 1: the OAuth setting of an entry follows the option values**: `5b2e84d`
2. **Task 2: the user's last choice about a server survives a hold**: `52c4244`

Task 1 was the tracer. Its scenarios and tests passed end to end, so the work went on.

## The scenarios without the change

The first scenario of Task 1 failed twice before the code was complete. Without any change it failed at the missing marker member. With only the stage changed, it failed after the reload, because the entry stayed without `auth`. The second scenario failed because pi-mcp-adapter answered "Missing environment credential in OAuth HTTP headers".

The three guards of Task 2 passed at once. Each one failed with a break that I put into `option-withhold.ts` and took back:

| Guard | Break | What failed |
|-------|-------|-------------|
| a held-back server that the user enables | the state function returned an entry with `withheld` as it was | the entry after the reload was not held back |
| a server that the user disabled | the release removed `disabled` from an entry with no `withheld` | the model saw the server without `disabled` |
| an `auth` that the user took out | the sync added `auth` with no regard to the member | the entry had `"auth": "oauth"` |

## Verification

| Check | Result |
|-------|--------|
| `options`, `lifecycle`, `saved-options`, `configuration`, `legacy-entries`, `project-scope` under adapter | 117 scenarios passed |
| `options` under builtin | 8 passed |
| All unit tests of `test/bridges/mcp/`, and the tests of the callers | passed |
| `test/integration/mcp-adapter-entry-conformance.test.ts` | 3 passed |
| Direct coverage of each changed source module | exit 0 |
| `npx tsc --noEmit`, `npm run fallow`, ESLint | exit 0 |
| Commit hook (`check:commit`) on both commits | passed |

The environment sets `SKIP=trufflehog`, so the hook left out its TruffleHog step.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The stage read an earlier option value from Pi's process**
- **Found during:** Task 1
- **Issue:** The stage put the current option variables on top of Pi's environment. An option that lost its value has no current variable, so the variable that Pi's process still held stood in for it. The entry kept `auth`, and a later load changed it. The same values gave different bytes.
- **Fix:** `withCurrentOptionVariables` removes every option variable from the environment and adds those of the current values. The stage and the sync use it.
- **Files modified:** `bridges/mcp/adapter-escape.ts`, `bridges/mcp/stage.ts`, and `test/bridges/mcp/adapter-escape.test.ts` (not in the plan's list; no other plan of the wave names them)
- **Commit:** `5b2e84d`

**2. [Rule 1 - Bug] A header value of only spaces kept OAuth on**
- **Found during:** Task 1
- **Issue:** pi-mcp-adapter refuses OAuth when a header is empty after the spaces at its ends are removed. The old rule trimmed only the written text and not the value of a variable, so an option with a value of two spaces stopped the server.
- **Fix:** The decision now fills the references first and then looks for an empty value.
- **Files modified:** `bridges/mcp/adapter-entry.ts`
- **Commit:** `5b2e84d`

### Differences from the plan's text

- Task 1 has a second scenario, for the option that loses its text. The plan lists that behavior but names only one scenario.
- `carrySource` and the state function needed no code change in Task 2. Only their comments changed.

**Total deviations:** 2 auto-fixed, 2 differences from the plan's text. No scope creep.

## Questionable decisions

1. **The marker member `authLeftOut`.**
   - What: the marker of an entry remembers that this extension left `auth` out.
   - Why: an entry without `auth` does not say who left it out. No decision names the member.
   - Alternative: decide `auth` from the plugin's declared server at each load. Then an `auth` that the user removed would come back.
   - Cost to change: high after a release, because entries on users' disks carry the member.
2. **A typed `"auth": "oauth"` counts as this extension's own.**
   - What: in an entry without the member, a load takes `"auth": "oauth"` out when the option in the header has no text. It comes back with the text.
   - Why: a value that the user typed looks the same as the table's, and pi-mcp-adapter refuses to connect with OAuth while the header is empty.
   - Alternative: record in every marker that the table wrote `auth`.
   - Cost to change: a second marker member and new bytes for every remote entry.
3. **An entry of release 0.24 with an empty option does not get `auth` back at a load.**
   - What: such an entry has no `auth` and no member, so a load leaves it alone. One `reinstall --keep-data` corrects it.
   - Why: nothing says who left `auth` out.
   - Alternative: add `auth` to each such entry once. That can undo the user's own removal.
   - Cost to change: small, but it needs a rule for entries without the member.
4. **A shell variable that holds only spaces now also takes `auth` out at an install or a restage.**
   - What: the fix for option values covers every reference in a header.
   - Why: pi-mcp-adapter treats both the same way, and one rule is simpler.
   - Alternative: apply the fix to option variables only.
   - Cost to change: one condition and one test row.
5. **The restage no longer sees an option variable of Pi's process when it checks a user's `caFile`.**
   - What: when the option in the address has no value, the address counts as unknown. The `caFile` stays while the address text is the same, and it goes with the notice `url-unresolved` when a new version changes that text.
   - Why: the `caFile` rule reads the same environment as the OAuth decision, and a fresh start of Pi gives the same answer.
   - Alternative: give the `caFile` rule the old environment.
   - Cost to change: one more parameter in `stampServers`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations of T-01-33 and T-01-34 are in place. The table of the unit tests covers each order of disable, hold, enable, and release, and a load adds or removes only `"oauth"`.

## Next Phase Readiness

- **When the user disables a held-back server, nothing in the file changes.** I saw this in a scenario: the server had a new value from `configure`, but no reload yet, so it was still held back. The adapter's disable then wrote nothing new, and the server ran after the reload. The plan accepts this. Plan 09 makes the time shorter, because `configure` then releases the server itself.
- **For the documentation:** `docs/mcp-compatibility.md`, section "OAuth beside headers" (about lines 309 to 330), says that the check happens at install time. It must say that a load repeats it for a header that names an option, and that an entry of release 0.24 needs one `reinstall --keep-data`. That file was not mine to change.
- **For the scenarios of the documentation:** the field order of an entry is `url`, `headers`, `httpTransport`, `auth`, and in the marker `authLeftOut` stands before `withheld`.

## Self-Check: PASSED

- FOUND: `5b2e84d`, `52c4244`
- FOUND: each file under `key-files`
