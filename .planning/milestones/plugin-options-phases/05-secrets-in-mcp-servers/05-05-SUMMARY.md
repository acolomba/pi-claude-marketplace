---
phase: 05-secrets-in-mcp-servers
plan: 05
subsystem: plugin-options
tags: [secrets, MCP, pi-mcp-adapter, headers, OAuth, notices]
requires:
  - "print-option, secretFieldCommand, and the sync of the commands from plan 05-04"
  - "The replacement of secrets in the results of MCP tools from plan 05-03"
provides:
  - "A secret in headers for a remote server, under pi-mcp-adapter and under Pi's built-in MCP"
  - "The OAuth setting of a server whose header gets a secret"
  - "Scenarios that prove who does not get the secret of a server"
  - "A notice for the reason secret with no advice, and no notice member resavable"
affects: [secrets for MCP servers, documentation]
actuals:
  tokens: 48442
  tasks: 3
  commits: 3
plan_head_before: 312baea65713fb8f9fac1252526738d6e0d46808
plan_head_after: 85b7c019122036d0a3d30c5994919d9bf464e11a
tech-stack:
  added: []
  patterns:
    - "A stand-in process writes its environment into a harness file, and one search of all files proves that a secret is not there"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/bridges/mcp/substitute.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts
    - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - features/mcp-server/secrets.feature
    - features/mcp-server/saved-options.feature
    - features/step_definitions/mcp-server/secrets.steps.ts
    - features/lib/mcp-stub-server.ts
    - test/integration/mcp-adapter-entry-conformance.test.ts
  deleted:
    - extensions/pi-claude-marketplace/orchestrators/file-secrets.ts
    - test/orchestrators/file-secrets.test.ts
key-decisions:
  - "A header that names a secret holds the command of print-option, as a value of env does (D-PO5-01, D-PO5-02)"
  - "D-PO1-05 stands for a sensitive option too: Claude Code fills a variable name inside a secret"
requirements-completed: []
duration: 45min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 05: A Secret in the `headers` of a Remote Server Summary

**A remote MCP server gets the saved secret that its `headers` name, through the `print-option` command under pi-mcp-adapter and in memory under Pi's built-in MCP. Scenarios prove that no other process has it in its environment.**

## Accomplishments

- `env` and `headers` get a secret. Only a server that names one in `command`, `args`, or `url` still has the reason `secret`.
- An entry with such a header holds a command and no secret. Its `auth: "oauth"` follows the saved secret at each `/reload`.
- One scenario searches the environment of another plugin's server, another plugin's hook, and the model's bash command. None has the secret.
- One scenario shows that a server that prints its secret and stops reaches the model as `[secret]`.
- The advice to save a value again is gone: the notice member `resavable`, `ResolvedOptions.fileSecrets`, and `orchestrators/file-secrets.ts`.
- The open question about `${VAR}` inside a sensitive value has an answer. See the evidence record below.

## Task Commits

1. **Task 1: the secret in `headers`** - `5a68aca0` (feat)
2. **Task 2: who does not get a secret** - `8530b871` (test)
3. **Task 3: the advice goes away** - `85b7c019` (refactor)

## Failures seen before each change

`dummy-value-7` and `core-7` are dummy values of the scenarios.

| Scenario | Failure |
| --- | --- |
| A remote server gets the saved secret that its header names | both profiles: the install step failed, because it gave the notice `option-blocked` for `web` with `"reason":"secret"` |
| A remote server uses OAuth only while the optional secret in its header is saved | adapter: the result of `configure` had one more notice with `"reason":"secret"` |
| While a server uses a secret, no other process has it in its environment | with the two sources of Task 1 set back: the install step failed. With the hook writing another file, and then without `STUB_ENVIRONMENT_FILE`: `ENOENT` for the file of the harness |
| A server that prints its secret and stops reaches the model without it | guard, passed at once |
| A variable name inside a secret is filled from Pi's environment | guard, passed at once |
| The two scenarios of `saved-options.feature` with a secret that only the file makes | the notice still had `"resavable":["title"]` and `"resavable":["region"]` |

Task 2 changed no production code.

## Verification

| Check | Result |
| --- | --- |
| Task 1: `secrets`, `options`, `configuration` under adapter | 61 scenarios passed |
| Task 1: `secrets`, `builtin-options`, `builtin-values` under builtin | 19 passed |
| Task 2: `secrets` with `tool-results` | adapter: 19 passed. builtin: 14 passed |
| Task 2: `mcp-adapter-entry-conformance` | 15 passed |
| Task 3: `saved-options` with `plugin/secrets` | adapter: 66 passed. builtin: 20 passed |
| Unit tests of the plan's lists | Task 1: 665 passed. Task 3: 1426 passed |
| Direct coverage of the sources that the plan names | 100% |
| On the last commit: `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`, 1135 architecture tests | passed |
| `grep` for the dummy secrets in `extensions`, and for the four removed names | no hit |
| The commit hook with `check:commit`, for each commit | passed |

Not run, as the launch notes say: the whole cucumber suite, `npm run check`, and `check:merge`.

## Deviations from Plan

**1. Three files outside `files_modified`**
- `features/step_definitions/plugin/secrets.steps.ts` has a new `When` for a hand edit of the secrets file, because only that module writes the file and a `Given` cannot follow a `When`.
- `bridges/mcp/secret-command.ts` and `bridges/mcp/adapter-substitution.ts` changed in comments only. The comments said that only `env` gets a secret.
- `domain/secret-field.ts` and its test are in the list and needed no change.

**2. The OAuth scenario failed at another step than the plan names.** It failed at the result of `configure`, before the comparison of the entry. The cause is the same.

**3. [Rule 1 - Bug, my own] The first commit of Task 1 stopped in the hook.** `fallow dupes` found two copies in the step files. The helpers `adapterEntry`, `decodedCommands`, and `writeSecretsText` replaced them.

**4. Tests that went with the advice.** The unit cases of `resavable` and of `fileSecrets` are deleted, because their subject is gone. The cases in `install-outcome`, `update-swap`, `option-save`, and `option-withhold` stay without the member. They still prove that a value in the secrets file alone makes an option a secret, and that a new save releases the server.

**5. More documents than the notice.** `docs/env-vars.md` and `docs/mcp-compatibility.md` said in several places that only `env` gets a secret. They now say `env` and `headers`.

## Questionable decisions

1. **A server that waits only because of the secrets file gets no advice, although a new save still releases it.**
   - What the user sees: the warning names the option and no next step. The documents no longer name the way out either.
   - Why: the plan says so, and the server gets the secret when plan 05-09 lands.
   - Alternative: keep the advice until then.
   - Cost to change: revert `85b7c019`.
2. **The sync leaves a header alone that the user replaced with a fixed text.**
   - What the user sees: when `auth` was left out and the user writes a fixed value into the header, `/reload` does not put `auth: "oauth"` back. `reinstall` does.
   - Why: the sync decides only about headers that name an option, by its variable or by our command. The plan words the test by the marker `authLeftOut`.
   - Alternative: decide by the marker alone.
   - Cost to change: one condition in `withOAuthSetting`.
3. **The scenario of the server that stops uses `mcp {"connect": ...}`.**
   - What the user sees: nothing.
   - Why: this is the call whose answer holds the server's own error text.
   - Alternative: call a tool of the server.
   - Cost to change: one step.
4. **A secret that a header cannot carry stops the connection.**
   - What the user sees: a value with characters outside Latin-1 gives a failed server, and no message of this extension says why.
   - Why: the plan accepts it. The behavior of Claude Code for such a value was not checked.
   - Alternative: a reason in the notice.
   - Cost to change: one more reason, for `headers` only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

No package was installed.

## Notes for later plans

- `isServerSecret` gives the same answers as before.
- The reason `secret` now means `command`, `args`, or `url` only. `optionBlockedRemedies` returns no remedy for it.
- `ResolvedOptions` has no `fileSecrets`. `sensitive` still holds each key whose value stands in the secrets file.
- The stub server reads `STUB_ENVIRONMENT_FILE` (writes its environment into a harness file) and `STUB_REFUSAL` (prints the text and stops). `.agents/skills/cucumber/rules/world-and-stand-ins.md` describes both.
- pi-mcp-adapter runs the command of a header once for each step of OAuth, so `print-option` can start more than once for one connection.
- `docs/mcp-compatibility.md`, `docs/env-vars.md`, and `docs/output-catalog.md` say that `command`, `args`, and `url` wait. Plan 05-09 or 05-13 must change that.
- OPTSEC-01 to OPTSEC-03 stay open, because `command`, `args`, and `url` still wait.

### Evidence record: a variable name inside a sensitive value (for plan 05-13)

- Question: does Claude Code fill `${NAME}` inside the saved value of a sensitive option, in `env` and `headers`?
- Answer: yes, by the same rule as for another option. D-PO1-05 stands, and there is no divergence. Confidence: high, measured.
- Version and date: `2.1.358 (Claude Code)`, 2026-12-27.
- Isolation: `unshare -rnmpf --mount-proc`, so the process had a loopback interface only and its own process list. Empty file systems covered `/home`, `/root`, `/run`, `/var`, `/tmp`, and `/etc/claude-code`. `env -i` gave a throwaway `HOME`, a dummy API key, and a base URL on a closed local port. No real credential or configuration was readable, and no model turn ran.
- Fixture: a plugin `demo` with the options `sec` (sensitive) and `plain`. A stdio server had both in `env`, and an http server had both in `headers`, with `Bearer ${user_config.sec}` for the first.
- Commands: `claude plugin marketplace add <folder>`, `claude plugin install demo@mp` with `--config 'sec=s-${PROBE_PART}-${PROBE_NOPE:-fb}'` and the same form for `plain` with `p-`, `claude mcp list`, and `claude mcp get plugin:demo:web`. `PROBE_PART` was `blue`. Each command ended with exit code 0.
- Result: the stdio server had `SEC=s-blue-fb` and `PLAIN=p-blue-fb`. Each request of the http server had `X-Sec: Bearer s-blue-fb` and `X-Plain: p-blue-fb`. `settings.json` held only `plain`.
- Note: the stdio server started only after the throwaway configuration marked the folder as trusted.

## Self-Check: PASSED

The three task commits are in the history, the changed files exist, the two deleted files are gone, and the worktree is clean.
