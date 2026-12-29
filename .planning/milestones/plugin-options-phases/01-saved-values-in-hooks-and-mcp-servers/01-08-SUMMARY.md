---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 08
subsystem: mcp
tags: [user-config, saved-options, pi-mcp-adapter, held-back-servers, notices]

requires:
  - "01-06: the option variables with the saved values, and adapterOptionValues"
  - "01-07: the rows about unusable values at a load"
provides:
  - "A server whose option has no usable value is written held back, recorded, and released at a later start or load"
  - "withHeldBackState(entry, heldBack): the one function that gives an entry the held-back state or takes it away"
  - "syncOptionServers(input, { env, keepCommentedFile }): the scope step, which judges each recorded server"
  - "mcpOptionBlock with the reasons unreadable, refused, unset, and home-path"
  - "withAdapterOptionValues(options, env) and serverOptionKeys(server)"
affects: [plan 09, plan 10, documentation of plugin options]

actuals:
  tokens: 46513
  tasks: 2
  commits: 2
plan_head_before: 1d6c4f753af0ad72daf7064f874509a0448349fa
plan_head_after: ee06dd74e94403b7f50e50036201921cdd0fec77

tech-stack:
  added: []
  patterns:
    - "The stage and the sync give an entry its held-back state through one function, so both write the same bytes"
    - "The stage, the sync, and the built-in registration judge a server with one function, mcpOptionBlock"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - schema/claude-plugin.schema.json
    - docs/output-catalog.md
    - docs/json-output.md
    - features/mcp-server/saved-options.feature
    - features/mcp-server/options.feature
    - features/mcp-server/lifecycle.feature

key-decisions:
  - "The home path is judged again at the start and at a load; the apply after a command stays open for plan 09"
  - "An entry that the record does not declare is judged by its text, also when it names an option that has no value"
  - "The notice keeps its summary, MCP server left out"

patterns-established:
  - "A held-back entry has disabled true and a withheld member in its marker; an entry without that member shows the user's own choice"

requirements-completed: [OPTUSE-04, OPTST-05]

coverage:
  - id: D1
    description: "A held-back server runs after its option gets a value and one reload, with no reinstall"
    requirement: "OPTUSE-04"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A held-back server runs after its option gets a value and pi reloads (D-PO1-05)"
        status: pass
      - kind: unit
        ref: "test/bridges/mcp/option-withhold.test.ts#D-PO1-05: a value that arrives or is lost gives the bytes that a stage with it or without it writes"
        status: pass
    human_judgment: false
  - id: D2
    description: "Exactly the servers that name an unusable option stay stopped, and the plugin's other server runs"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A reload holds back a server whose saved option value no longer fits, and the plugin's other server runs (D-PO1-05)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A reload holds back each server that names an option while the saved options cannot be read (D-PO1-05)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A home path that the user saves after the install holds the server back at the next reload"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A reload holds back a server whose option got a home path after the install (D-PG10-11, D-PO1-05)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The notice tells a refused value and unreadable saved values from an option with no value"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#An install whose saved option value does not fit holds the server back and names the option (D-PO1-05)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#An install while the saved options cannot be read holds the server back and says so (D-PO1-05)"
        status: pass
    human_judgment: false

duration: 65min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 08: Held-back MCP servers Summary

**A plugin MCP server whose option has no usable value now stands disabled in `mcp-adapter.json`, and the start or the next load releases it when the value arrives.**

## Performance

- **Duration:** about 65 min
- **Completed:** 2026-12-26
- **Tasks:** 2 of 2
- **Files changed:** 36

## Accomplishments

- The stage writes and records a blocked server like the others. Its entry has pi-mcp-adapter's own `"disabled": true` and the marker member `withheld`.
- The step at the start and at a load reads each recorded server and the saved values, and it judges each server on its own. It releases a server whose option got a value. It holds back a server whose value was lost, does not fit, cannot be read, or became a path under the user's home.
- The stage and the sync call one state function. A unit test compares the bytes in both directions, and another one finds no second write.
- The notice has the reasons `unreadable` and `refused` beside `unset` and `home-path`. For `unreadable` it names `claude-plugins.json`, because `configure` refuses such a file.

## Task Commits

1. **Task 1: a server without a value is written held back and comes back at the next reload**: `d6d574b`
2. **Task 2: the notice tells a refused value and an unreadable file from an option that is not set**: `ee06dd7`

## Verification

| Check | Result |
|-------|--------|
| New and changed scenarios, before the code | all failed: the server answered, the entry was missing, or the reason was `unset` |
| `options`, `lifecycle` under adapter | 62 scenarios passed |
| `saved-options` under adapter | 14 passed |
| `options`, `lifecycle` under builtin | 42 passed |
| `saved-options`, `builtin-options` under builtin | 16 passed |
| Regression files of the plan, adapter / builtin | 65 / 32 passed |
| Unit and architecture tests that the plan names | all passed |
| `npx tsc --noEmit`, `npm run fallow`, ESLint | exit 0 |
| Commit hook (`check:commit`) on both commits | passed |

## The home path after the install

The summary of plan 06 names a gap: a home path was judged only when a plugin was staged. This plan closes it at the start (user scope) and at a load (both scopes). The apply after a command is still open, because it is in `orchestrators/plugin-options.ts`, which belongs to plan 09. Until then, a server can start with a new home path between `/claude:plugin configure` and `/reload`, when pi-mcp-adapter starts it in that time.

I wrote a scenario for that case and saw it fail (the server ran with the new value). It is not in the feature file, because it stays red until plan 09. Its text is under "Next Phase Readiness".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A new setup step for the feature files**
- **Found during:** Task 1
- **Issue:** No step could write a `pluginConfigs` value that is not an object without replacing the whole config, and that lost the marketplace declaration.
- **Fix:** The step `the user has edited the {string} file of the {word} scope by hand to hold this {string} member:`
- **Files modified:** `features/step_definitions/config.steps.ts` (not in the plan's list)
- **Commit:** `d6d574b`

**2. [Rule 1 - Bug] A comment that was no longer true**
- **Found during:** Task 1
- **Issue:** A comment in `builtin-entry.ts` said that the stage leaves such a server out.
- **Files modified:** `extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts` (not in the plan's list, comment only)
- **Commit:** `d6d574b`

**3. The sync gets fewer facts than the plan lists**
- The plan names servers, scope, working directory, plugin root, data directory, environment, and options. The sync gets the servers, the options, the scope, and the environment, because the judgment reads nothing else.

**4. The catalog counts did not change**
- The contract test does not count the states of this notice, so its numbers stay 390 and 74,708. `mcp-config-notices.test.ts` locks the two new states.

**Total deviations:** 2 auto-fixed, 2 differences from the plan's text. No scope creep.

## Questionable decisions

1. **The text rule also holds back an entry that names an option with no value.**
   - What: when the record cannot be read or does not declare the entry's server, the entry's text decides. The plan's rule holds it back while any option has no usable value. I added: or while the entry names a variable that belongs to no option with a value.
   - Why: such a variable is never set, so the server would start with blank text.
   - Alternative: only the plan's rule.
   - Cost to change: one condition in `namesUnusableOption` and one test case.
2. **The text rule does not judge a home path.**
   - What: an entry whose server the record does not declare can still start with a home path.
   - Why: the text does not show reliably which field came from which option. This case needs an uncontained or damaged record.
   - Alternative: hold back every entry that names an option when the record cannot be read.
   - Cost to change: small, but servers with good values would stop too.
3. **The notice's summary stays `MCP server left out.`**
   - What: the line now says "is held back", but the summary and the catalog heading keep the old words.
   - Why: the plan says that the notice keeps its summary, and `docs/mcp-compatibility.md` links to the heading.
   - Alternative: "MCP server held back."
   - Cost to change: one string, the catalog, the tests, and the link.
4. **A stage with a blocked server can now fail where it passed before.**
   - What: a blocked server takes part in the collision check, and an unreadable `mcp-adapter.json` refuses the install also when every server is blocked.
   - Why: the plan puts the server into the check, and the server would collide as soon as it is released.
   - Alternative: check only at the release.
   - Cost to change: medium, because the release would need a way to refuse.
5. **An undeclared key keeps the reason `unset` while the saved values cannot be read.**
   - What: a server that names only a key that the manifest does not declare gives `unset`, although the user may have saved a value for it.
   - Why: only declared options are refused for the store.
   - Alternative: give `unreadable` for every key in that case.
   - Cost to change: one condition.
6. **The place of `disabled` can differ.**
   - What: an entry that had its own `disabled: false` gets that field back just before the marker, not at its old place.
   - Why: the marker keeps the value and not the position. It has no effect on pi-mcp-adapter.
   - Alternative: store the position.
   - Cost to change: a new marker member.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations of T-01-25 to T-01-28 are in place: an entry that the user disabled stays disabled, only entries with this extension's well-formed marker change, a root outside its clone root gives no declared servers, and the notice and the debug line name servers and option keys only. T-01-27 is open between a `configure` with a home path and the reload, as described above.

## Next Phase Readiness

For plan 09 (`orchestrators/plugin-options.ts`, `index.ts`, the step's earlier points):

- **Close the home path in the apply after a command.** In `stateVariables`, for each server of `recordedMcpServers`, call `mcpOptionBlock(config, declaredOptions(withAdapterOptionValues(options, env)))`. When the reason is `home-path` and the apply runs after a command, take the variables of those keys out of `variables` and put them into `leave`, so the server keeps its old value. At a start and at a load, set them as today: another server of the plugin can use the same value in `env`, and the sync holds back the one that must not run.
- Add this scenario to `features/mcp-server/saved-options.feature`. It fails today, because the server starts with the new value:

```gherkin
  @adapter-only
  Scenario: A server keeps the old option value until the reload when the new one is a home path (D-PG10-11, D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the user has reloaded pi
    Given the user has run "/claude:plugin configure demo@fixtures team=~/tools", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: core:echo:ping                                                  |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | core/demo       |
```

- A server of a project plugin can need a second `/reload`, because pi-mcp-adapter reads the project's file before the load writes it. The earlier points of plan 09 close this.
- `index.ts` still imports `withholdUserOptionServersAtStartup`. The step's other export is now `syncOptionServers(input, { env, keepCommentedFile })`.

For plan 10 (`bridges/mcp/option-withhold.ts`, `adapter-entry.ts`, `marker.ts`): the state function is `withHeldBackState`, and the sync's input is `{ scope, filePath, env, factsOf, keepCommentedFile }`. The `auth` field of a released remote entry is not handled here.

For the documentation: `docs/mcp-compatibility.md` (about lines 624, 716, and 758) still says that such a server is left out. That file was not mine to change.

## Self-Check: PASSED

- FOUND: `d6d574b`, `ee06dd7`
- FOUND: each file under `key-files`
