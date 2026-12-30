---
phase: 05-secrets-in-mcp-servers
plan: 10
subsystem: plugin-options
tags: [secrets, MCP, registration in memory, notifications, start order]
requires:
  - "The holder of the servers in memory from plans 05-07 and 05-09"
  - "The notice kind server-name-taken and its texts from an earlier plan of this phase"
provides:
  - "takenNameNotice, NameHolder, WantedServer: the rule that turns the holder of a name into a notice or into silence"
  - "A load that names each server without an entry that it could not start because its name is taken"
  - "server-name-taken names a file only when an entry of the user has the name"
  - "Eight scenarios on the start of a server in every order, state of trust, and kind of load"
affects: [info, documentation, closing checks of the phase]
actuals:
  tokens: 25553
  tasks: 2
  commits: 3
plan_head_before: 74673384ed41a487ca721bb4c49d43c6011640b0
plan_head_after: e42d9b6f49dc18e36ac6bff3ab2731c37b815630
tech-stack:
  added: []
  patterns:
    - "A pass over the servers returns the ones to register and, for each other one, who has its name. One pure function decides what the user hears"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts
    - test/orchestrators/mcp/taken-names.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - schema/claude-plugin.schema.json
    - features/mcp-server/secrets.feature
    - features/step_definitions/mcp-server/secrets.steps.ts
    - test/orchestrators/mcp/runtime-servers.test.ts
    - test/architecture/mcp-config-notices.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-mcp.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-wire.test.ts
    - docs/output-catalog.md
    - docs/mcp-compatibility.md
    - docs/json-output.md
key-decisions:
  - "A load names a server without an entry that did not start because its name is taken, except when the user turned it off or the project's server replaces it (D-PO5-03)"
  - "An entry whose key differs only in - and _ has the name of a server without an entry too, so that server does not start (D-PO5-03, ANAME-03)"
  - "The JSON of server-name-taken has a file only for the holders user-file and project-file (D-PO5-03)"
requirements-completed: []
duration: 36min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 10: A Server Whose Name Is Taken, and Every Way to Start Summary

**When a server that runs without an entry cannot start because something else has its name, the load now says so and names the way out. Scenarios prove that such a server starts in every order, state of trust, and kind of load.**

## What was built

| Step | Commit | What changed |
| --- | --- | --- |
| Before task 1, a decision of the orchestrator | `dd6aee17` | The JSON of `server-name-taken` has `file` only when an entry of the user has the name |
| 1. A load names a server whose name is taken | `ed3e7c53` | `taken-names.ts`, the notice in `afterLoad`, two scenarios, and the sentences in two documents |
| 2. The server starts in every order, state, and kind of load | `e42d9b6f` | Six scenarios and two steps. No production code changed |

The holder reports with one call, in the order of the install records, after the second try and before the calls that connect the servers. In a pi-subagents background child it writes one debug line with the names. A notice that cannot be shown gives one debug line, and the load goes on. `index.ts` did not change.

## Checks

| Check | Result |
| --- | --- |
| `test:cucumber:profile` adapter, `secrets.feature` and `project-scope.feature` | 36 scenarios passed. `secrets.feature` alone passed three more times |
| `test:cucumber:profile` builtin, the same files | 18 scenarios passed |
| Unit tests of `taken-names`, `runtime-servers`, and `mcp-config-notices` | 208 passed |
| Direct coverage of `taken-names.ts` and `runtime-servers.ts` | exit 0 |
| `mcp-runtime-register-conformance.test.ts` | 9 passed |
| `tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 each |
| `test/architecture/**/*.test.ts` | 1159 passed |
| `test/index.test.ts` | 116 passed |

Not run, as the plan says: `npm run check`, `npm run check:merge`, and a whole cucumber profile.

### The failure of each scenario without its rule

Each rule was taken out, the adapter profile ran `secrets.feature`, and the rule was put back.

| Scenario | Rule taken out | Step that failed |
| --- | --- | --- |
| A load names the server that an entry of the user keeps from starting | the report at the end of the load | `the session reports these results` |
| Of two servers whose names fold to one | the report at the end of the load | `the session reports these results`. This one also failed before the change |
| The first prompt after a start | the wait of the load for the calls that connect the servers | `the model call 1 is offered the tool "mcp__plugin_demo_tagged_"` |
| A server that lost its entry between two starts | the option sync at the start of the extension | `of all stub mcp servers these start` |
| A server with a secret in its env, pi-mcp-adapter first | `print-option.ts` prints the secret | `the last model call receives these messages` |
| A plugin that autoapply installs during a load | the pass after the load | the wait for the listing of the tools |
| A project that Pi does not trust | the question of trust (the holder read the project as trusted) | `of all stub mcp servers these start` |
| A server that the user turned off | the silence about an entry with `disabled` | `the session reports no results` |

The scenarios of task 2 prove what plans 05-07 to 05-09 built, so they passed on the present code.

## Deviations from Plan

**1. [Decision of the orchestrator] The JSON of `server-name-taken` has a `file` only for `user-file` and `project-file`.** Commit `dd6aee17`. It changed files outside `files_modified`: `shared/notification-types.ts`, `shared/notification-json.ts`, `shared/notification-wire.ts`, `shared/notification-mcp.ts`, `schema/claude-plugin.schema.json`, `docs/json-output.md`, `test/architecture/mcp-config-notices.test.ts`, `test/orchestrators/marketplace/shared.test.ts`, and `test/shared/notification-{json,mcp,resolve,wire}.test.ts`.

**2. [Rule 1 - Bug] The server's own entry counts before an entry with another spelling and before another server.** The plan looks at the project's file first. Then a server that runs from its own entry could be named as not started. The lookup now takes an exact key before a folded one, and the file of the server's own scope before the other one. A unit row covers it. Commit `ed3e7c53`.

**3. The second pass after `taken` is not what makes a server start when pi-mcp-adapter loads first.** The plan expected so. The sync at the start of the extension takes the entry out before the adapter reads its file for the session, and `session_start` registers the server. The second pass is needed at a reload: without it, the older scenario "A reload names the fields that no longer apply after the user wrote a secret by hand" fails.

**4. The names in the folded scenario are `a_b` and `b`, not `a-b` and `b`.** The harness waits for a tool under the name that an entry gives, which keeps each `-`. The tools of a server in memory have `_` there, so the wait never ended for `a-b`. The two names still fold to one.

**5. No conformance row was needed.** The harness can run `/mcp-adapter disable` and `enable` in real Pi, so the scenario uses the real command. The two integration files did not change.

**6. One scenario more than planned:** a secret in `env` at a start with pi-mcp-adapter first. It closes the gap that plan 05-04 named.

No file was deleted. No package was installed.

## Questionable decisions

- **Two cases of silence.** The user gets no notice for a server that an entry with `disabled` turns off, or that the project's server of the same plugin replaces. Why: in both cases the server does what the user asked, and `info` shows it. Alternative: a notice each time. Cost: a warning at each load that nobody can act on.
- **The silence also holds for an entry with `disabled` that has the name only in another spelling.** The server then does not start, and nothing says why. Alternative: a notice for this case. Cost: one more rule for a case that needs a hand-written key.
- **The notice repeats at each load** while the name stays taken. Why: a server that does not run is a present fault. Alternative: once per session. Cost: state that must be kept, and a user who missed it.
- **"Same plugin" means the name and the marketplace.** A plugin of the same name from another marketplace counts as another one, so the user gets the notice with `installation`.
- **A scope whose files cannot be read keeps its running server.** The project's server of the same name then gets the notice with `installation`, whose advice does not name the unreadable file. The load reports that file in its own row.
- **`/mcp-adapter enable` can write `{"disabled": false}` into the project's file,** when the user's file has `disabled: true`. The load then names the project's file as the holder. The advice is right, because the user must remove that entry.
- **The schema does not tie `file` to `holder`.** The type and the schema say that `file` is optional. Alternative: two forms of the notice. Cost: a larger schema that a reader must tell apart by two members.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Notes for later plans

- **New steps** in `secrets.steps.ts`: `the user removes the mcp server {string} from the mcp-adapter.json file of the {word} scope`, `of all stub mcp servers these start, one after the other:` (every start since the scenario began, a repeated one too), `the user turns the mcp server {string} {word} with the command of pi-mcp-adapter` (`off` or `on`), and `pi runs with the scripted model and the mcp implementation in an untrusted project`.
- **`Given pi runs with the scripted model` loads no pi-mcp-adapter,** also under the adapter profile. Pi's built-in MCP then starts the stub servers. A scenario on servers in memory must use `… and the mcp implementation`.
- **The wait for a listing does not work for a server in memory whose name has a `-`** (deviation 4). A scenario that needs one must first teach `hasStubTool` in `features/lib/mcp-implementation.ts` the folded name.
- **How long a load waited** for the servers in one run of `secrets.feature`: at most 15 ms without a server in memory, 110 ms to 210 ms for most loads with one, and 1 second at most. The limit is 10 seconds.
- **pi-mcp-adapter can accept a name at `session_start` and drop the server later,** when another MCP configuration file has an entry that it reads only then. It writes the name to Pi's error output, and the load gives no notice. This extension reads only the two `mcp-adapter.json` files. It was seen for an entry with only `disabled`, when the holder did not look for entries.
- **Two gaps that the plan accepts:** nothing reports an entry in the file of a project that Pi does not trust, which blocks the user's server there. For the second of two servers with one folded name, `info` shows the state of the first one.

## Self-Check: PASSED

The two created files exist, and the commits `dd6aee17`, `ed3e7c53`, and `e42d9b6f` are on the branch.
