---
phase: 05-secrets-in-mcp-servers
plan: 03
subsystem: plugin-options
tags: [secrets, MCP, tool_result, redaction, session file]
requires:
  - "optionOwnerOf and SavedOptions.of(owner) from plan 05-01"
provides:
  - "registerSecretResults: the tool_result handler that replaces known secrets in the results of MCP tools"
  - "createSecretValues: the secrets that a server of the session can hold, kept until the next load"
  - "redactSecrets and secretSpellings: the replacement in a value of any shape"
affects: [secrets for MCP servers, documentation]
actuals:
  tokens: 16782
  tasks: 2
  commits: 3
plan_head_before: 5304d750ece0c88d88534166ec2bbbdb9c486efd
plan_head_after: 615f8fceb11b391a163d0ddc364dde4d66055412
tech-stack:
  added: []
  patterns:
    - "A tool_result handler that changes content also returns details and structuredContent, because Pi drops the structured content otherwise"
key-files:
  created:
    - extensions/pi-claude-marketplace/shared/redact-secrets.ts
    - extensions/pi-claude-marketplace/orchestrators/secret-values.ts
    - extensions/pi-claude-marketplace/edge/secret-results.ts
    - features/mcp-server/tool-results.feature
    - features/step_definitions/mcp-server/tool-results.steps.ts
    - test/shared/redact-secrets.test.ts
    - test/orchestrators/secret-values.test.ts
    - test/edge/secret-results.test.ts
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
    - test/index.test.ts
    - test/orchestrators/run-settings/mcp-limits.test.ts
key-decisions:
  - "The handler of tool_result replaces each known secret of 8 or more characters, before the hooks bridge (D-PO5-06)"
requirements-completed: []
duration: 45min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 03: Secrets in the Results of MCP Tools Summary

**When the result of an MCP tool holds a saved secret, the model, a PostToolUse hook, and the session file get `[secret]` in its place, under pi-mcp-adapter and under Pi's built-in MCP.**

OPTSEC-02 and OPTST-04 stay open. No server gets a secret yet; later plans of this phase do that.

## Accomplishments

- One handler of `tool_result` registers before the hooks bridge. It replaces the secrets in `content`, `details`, and `structuredContent` together.
- The secrets of both scopes count, each by its plugin and the source of its marketplace. A secret that a call gave stays known until the extension loads again. The handler of `session_start` reads them once at the start.
- A secret is found as it is saved, without the white space at its ends, with each `${NAME}` filled, in a JSON text, and in an address. One with fewer than 8 characters stays.
- A tool that pi-mcp-adapter or Pi's built-in MCP registered counts under a name without `mcp__` too. Every other result stays as it is.

## Task Commits

1. **Task 1: the handler, the holder, and the replacement** - `09973987` (feat)
2. **Task 2: each form of a secret, and the secrets from before a change** - `9aa07258` (feat)
3. **After Task 2: a failed check of the project scope keeps the known secrets** - `615f8fce` (fix)

## Failures seen before each change

`dummy-value-7` is a dummy value of the scenarios.

| Scenario | What made it fail | Failure |
| --- | --- | --- |
| The model gets [secret] in the place of a secret | no handler, both profiles | the model got `dummy-value-7:echo:ping`, expected `[secret]:echo:ping` |
| A PostToolUse hook gets the replaced answer | no handler, both profiles | the hook's tool response held `dummy-value-7:echo:ping` in `content` and in `structuredContent` |
| An answer with the secret from before a configure is replaced too | the code of `09973987`, adapter profile; no handler, builtin profile | the model got `dummy-value-7:echo:ping`, expected `[secret]:echo:ping` |
| A secret of seven characters stays | guard | passed before the change |
| The result of the bash tool stays as it is | guard | passed before the change |

For the builtin profile, the registration in `index.ts` was taken out for one run after Task 2 and then put back.

## Verification

| Check | Result |
| --- | --- |
| `tool-results.feature` with `hook/mcp-tool-names.feature`, on the last commit | adapter: 14 scenarios passed; builtin: 11 passed |
| `tool-results.feature` with `plugin/install-options.feature` (not edited), on `9aa07258` | adapter: 45 scenarios passed; builtin: 8 passed |
| Unit tests and direct coverage of the new sources, `mcp-limits.ts`, and `index.ts` | passed |
| The order check of `registerSecretResults` before the hooks bridge | passed |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`, the architecture tests | passed; the commit hook ran them again for each commit |
| `grep` for the dummy secrets in `extensions` | no hit |
| `isServerSecret(` in `secret-values.ts` | one line |
| Files of the commits | only those of the plan |

## Deviations from Plan

**1. [Rule 1 - Bug] The holder could reject**
- **Found during:** the closing check of the must-haves
- **Issue:** The check whether the project scope counts stood outside the `try`. If it failed, the result would have kept its secrets.
- **Fix:** The check is part of the read of the project scope. When it fails, the user's secrets and the earlier ones still count.
- **Commit:** `615f8fce`

**2. The guard for a short secret uses `core-77` and not `core-7`.** `core-7` has six characters, and the title says seven.

**3. The search of the files uses the step that `secrets.steps.ts` has.** It lists the files that hold the secret, and no session file is among them. An extra step in `tool-results.steps.ts` reads the saved result in the session, so the scenario also proves that the replaced text is there.

**4. The hook scenario has one more column, `CLAUDE_PLUGIN_OPTION_TOKEN`.** The plugin's own command hook gets the secret in its environment (D-PO4-04), and the step compares each recorded variable.

**5. `isAdapterTool` takes only `getCommands` of Pi,** because it reads nothing else.

## Questionable decisions

Choices that this run made:

- **An unexpected failure of the handler leaves the result as it was.** The user sees the result with the secret, and one debug line names the kind of the error. The known causes are closed: the holder does not reject, the walk has a limit, and an address form that JavaScript refuses is left out. The alternative is to replace the whole result by a fixed text, which would lose a tool result for a fault of this extension. A change is a few lines in `edge/secret-results.ts`.
- **A list or an object below 200 levels becomes `[secret]` also when it holds no secret.** The plan sets this limit. A user can take the mark for a secret that is not there. The alternative is another word for this case. A change is one constant.
- **`Feature` carries the tag `@mcp`, not each scenario.** Every scenario of the file runs under both profiles. A scenario that does not need MCP must go into another file.

Assumptions that the plan flagged, still true for the code:

- A partial result that Pi shows while a tool runs passes no handler of `tool_result`. The screen can show a secret, and Pi does not save it. A change needs a hook of Pi for updates.
- A secret that the user saved and replaced again between two results is not known. `configure` could tell the holder about each value, at the cost of one more port.
- The holder does not know the secrets of a plugin that no scope records, because no server gets one.
- An extension of the user that loads before this one gets the text as the server gave it. Pi sets the order.
- The answer of a server to an `mcp_tool` hook is no tool result and stays, as the output of a command hook does (D-PO4-05).
- A secret that equals the name of a server or a tool changes that name in the details of a result.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. A child in Pi's own process does not load this handler. It has no plugin MCP server today (`FGCHILDHOOK-01` in `.planning/BACKLOG.md`), so no result there can hold a secret of a plugin's server.

## Notes for later plans

- `registerSecretResults(pi, secrets)` in `edge/secret-results.ts`; `createSecretValues({ loadState, readSavedOptions, projectScopeLoads, env })` in `orchestrators/secret-values.ts` gives `known(cwd, projectTrusted): Promise<ReadonlySet<string>>`; `secretSpellings(secrets)` and `redactSecrets(value, spellings)` in `shared/redact-secrets.ts` have no import.
- The holder asks `isServerSecret`. A plan that changes which option a server gets must keep that function's answer, or change the holder with it. A default of the manifest is no secret.
- The holder reads `readSavedOptions`, so the new form of the secrets file needs no change here.
- The holder is a local constant of the factory, `secretValues` in `index.ts`. A plan that gives servers their secrets can call `known` or pass the holder on.
- Work that registers plugin servers in a child of Pi's own process (`FGCHILDHOOK-01`) must bring this handler into that child too.
- Documents for plan 05-13: no document states the opposite. `docs/env-vars.md`, the paragraph that starts "No result, message, or debug line of this extension shows a secret", names the output of a hook as the only exception and says nothing about the answer of a server. `docs/mcp-compatibility.md` and the `PostToolUse` part of `docs/hooks-compatibility.md` do not mention the replacement. The documents should name the limits above: under 8 characters, partial results on the screen, other tools such as `bash`, and `mcp_tool` hooks.
- The code map (`.planning/codebase/ARCHITECTURE.md`) does not name the three new modules yet. Plan 05-02 owns that file in this wave.

## Self-Check: PASSED
