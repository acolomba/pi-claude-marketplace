---
phase: 05-secrets-in-mcp-servers
plan: 04
subsystem: plugin-options
tags: [secrets, MCP, pi-mcp-adapter, env, option sync, npm package]
requires:
  - "optionOwnerOf and SavedOptions.of(owner) from plan 05-01"
  - "The entry form of claude-plugins.secrets.json from plan 05-02"
  - "The replacement of secrets in the results of MCP tools from plan 05-03"
provides:
  - "print-option.ts: the program that prints the text of one env field for pi-mcp-adapter"
  - "A secret in env for a plugin's MCP server, under pi-mcp-adapter and under Pi's built-in MCP"
  - "An option sync that writes the command of a secret again before pi-mcp-adapter reads its file"
  - "print-option.cjs in the npm package, and the rule stdout-descriptor-chokepoint"
affects: [secrets for MCP servers, documentation]
actuals:
  tokens: 80323
  tasks: 4
  commits: 5
plan_head_before: 6868adf095ab847cb935f7913ca48578133f5151
plan_head_after: dc8b18ab54cebebdbd33962f0ddd93a1a21c1cbc
tech-stack:
  added: []
  patterns:
    - "A program that another process starts is a file of its own beside the entries. It gets one CommonJS bundle and no loader"
    - "The text of a manifest reaches a shell as base64url only"
key-files:
  created:
    - extensions/pi-claude-marketplace/print-option.ts
    - extensions/pi-claude-marketplace/domain/claude-variable-fill.ts
    - extensions/pi-claude-marketplace/domain/secret-field.ts
    - extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts
    - features/mcp-server/secrets.feature
    - features/step_definitions/mcp-server/secrets.steps.ts
  modified:
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/domain/option-stores.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/substitute.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - scripts/build-package.mjs
    - rule-packs/architecture.json
    - .fallowrc.json
    - .planning/PROJECT.md
key-decisions:
  - "Under pi-mcp-adapter, a server gets a secret of its env through a command that prints it (D-PO5-02)"
  - "The option sync replaces a value of env only when it is a command of ours, or an option variable that a stage would write as such a command"
requirements-completed: []
duration: 59min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 04: A Secret in the `env` of an MCP Server Summary

**A plugin's MCP server gets the saved secret that a value of its `env` names: through a command and the small program `print-option` under pi-mcp-adapter, and in memory under Pi's built-in MCP.**

## Accomplishments

- An entry of `mcp-adapter.json` holds `!<node> <program> <argument>` in the place of such a value. No secret stands in the entry, in the install record, or in a process variable of Pi.
- The program reads the user's two files, prints one text, and prints nothing on either stream when it fails.
- A server that names a secret in `command`, `args`, `url`, or `headers` still waits, with the reason `secret`. A server that names a required secret in `env` waits with the reason `unset` until the user saves it.
- The option sync brings a waiting entry its command after `configure` or `/reload`, takes the command away with the secret, and corrects the paths of Node and of the program. A new value of a secret changes no byte.
- The notice for unreadable saved values names the file that cannot be read.
- The npm package holds `print-option.cjs`, and no other file of the extension may call `writeSync`.

## Task Commits

1. **Task 1, first part: the parts that a small program can load alone** - `917a6e1b` (refactor)
2. **Task 1: the secret in `env`** - `3fde96c4` (feat)
3. **Task 2: the sync, and the text for unreadable files** - `00f2bc07` (fix)
4. **Task 3: the package and the rule** - `484cdda7` (build)
5. **Task 4: the decision and the documents** - `dc8b18ab` (docs)

## Failures seen before each change

`dummy-value-7` and `core-7` are dummy values of the scenarios.

| Scenario or test | Failure |
| --- | --- |
| A server gets the saved secret that its env names | both profiles: `the ... mcp implementation did not finish listing the tools of demo/tagged` |
| The entry of a server with a secret in its env holds a command | the same failure, adapter profile |
| A server is held back while the secrets file that its env needs cannot be read | the notice had `"reason":"secret"`, expected `"reason":"unreadable"` |
| A server of a plugin from another source with the same names gets no secret | the notice had `"reason":"secret"`, expected `"reason":"unset"` |
| A server that waits for a required secret starts with it after configure and a reload | the answer was `echo:ping`, expected `core-7:echo:ping` |
| An optional secret gives an empty text until the user saves it | the second answer was `echo:ping`, expected `core-7:echo:ping` |
| An entry whose command names another Node is written again when pi starts | `the adapter mcp implementation did not finish listing the tools of demo/tagged` |
| The packed npm package ... prints a secret | the build stopped: `bridges/mcp/secret-command.ts uses import.meta in an unknown way` |
| A changed secret reaches the server at the next reload | guard, passed before Task 2 |
| The model gets [secret] in the answer of a server that got the secret in its env | written after the code of Task 1. It proves that a secret which a server now has is replaced in that server's results |

Under Pi's built-in MCP, the scenarios of Task 2 passed before Task 2, because the sync changes the file of pi-mcp-adapter only.

The rule was proven with planted calls in `shared/child-output.ts`, which were taken out again. `npm run fallow` ended with exit code 1:

```text
● Policy violations (2)
  extensions/pi-claude-marketplace/shared/child-output.ts:2 writeSync banned by `architecture/stdout-descriptor-chokepoint`: IL-2 / D-PO5-02: ...
  extensions/pi-claude-marketplace/shared/child-output.ts:3 fs.writeSync banned by `architecture/stdout-descriptor-chokepoint`: IL-2 / D-PO5-02: ...
```

A second run found an import under another name (`w`) and a namespace import (`nodeFs.writeSync`) too.

## Verification

| Check | Result |
| --- | --- |
| `secrets.feature` with `saved-options.feature`, before the commit of Task 2 | adapter: 44 scenarios passed; builtin: 25 passed |
| `secrets.feature` with `tool-results.feature`, on the last commit | adapter: 14 scenarios passed; builtin: 11 passed |
| `saved-options.feature` with `builtin-options.feature` under the builtin profile, after Task 1 | passed |
| Unit tests of the plan's lists | passed |
| Direct coverage of the changed sources | 100% |
| Integration: `adapter-expansion-conformance`, `mcp-adapter-entry-conformance`, after Task 1 | 117 passed |
| `test/e2e/packaged-extension.test.ts` | passed |
| `npm run build:package`, with `print-option.cjs` and without `print-option.js` | passed |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`, 1139 architecture tests, on the last commit | passed |
| `grep` for the dummy secrets in `extensions` | no hit |
| The commit hook with `check:commit`, for each commit of a build input | passed |

## Deviations from Plan

**1. [Rule 3 - Blocking] The remedy text for two unreadable files needed `shared/option-remedies.ts`**
- **Found during:** Task 2
- **Issue:** `correctSavedOptions` took one file, and the notice can name two. The file and its test are not in the plan's list.
- **Fix:** `correctSavedFiles(files)` and `optionFileNames(files)` hold the words, and `correctSavedOptions(file)` calls the first one. No text for one file changed.
- **Commit:** `00f2bc07`

**2. [Rule 3 - Blocking] A program that runs at load cannot be imported by its test**
- **Found during:** Task 1
- **Issue:** the check of source and test pairs asks for a static import of the source. `test/print-option.test.ts` starts the program in a process of its own.
- **Fix:** the test has `import type {} from ".../print-option.ts"`, which Node removes.
- **Commit:** `3fde96c4`

**3. [Rule 2 - Missing check] A data folder that leads out of the scope**
- **Found during:** Task 2
- **Issue:** `pluginDataDir` throws for a link that leaves the scope (NFR-10), and the sync of every other plugin would then stop.
- **Fix:** the sync writes one debug line, judges that plugin's servers by the text of their entries, and changes no text.
- **Commit:** `00f2bc07`

**4. One more scenario:** the redaction proof in `secrets.feature`, which the launch notes asked for.

Four listed test files needed no change: `adapter-escape.test.ts`, `plugin-options.test.ts`, `plugin/info.test.ts`, and `secrets-io.test.ts`.

## Questionable decisions

1. **The program refuses an argument with a member that it does not know.**
   - What the user sees: nothing now. After a later change of the form, an old program and a new entry do not work together until the next `/reload`.
   - Why: a strict reader never prints a text from an argument that it only half understands.
   - Alternative: ignore unknown members.
   - Cost to change: a few lines in `domain/secret-field.ts`. A later form must still be able to read this one, or the sync no longer knows its own old commands.
2. **White space at the ends of a secret is cut under pi-mcp-adapter.**
   - What the user sees: a server gets the secret without a blank at its end. Under Pi's built-in MCP, the blank stays.
   - Why: pi-mcp-adapter trims each output, and nothing in an output can protect a blank.
   - Alternative: hold back a server whose field starts or ends with white space.
   - Cost to change: one more reason in the notice.
3. **When a record's servers cannot be read, a command counts as usable only for the plugin's own source.**
   - What the user sees: an entry whose command names another source of the same plugin is held back.
   - Why: D-PO-06, because the values of another source are not the plugin's.
   - Alternative: judge by the key alone.
   - Cost to change: one condition in `bridges/mcp/option-withhold.ts`.
4. **A command of ours under a name that the plugin does not declare stays as it is.**
   - What the user sees: a copy of a command that the user made in an entry keeps working, but nobody corrects its paths.
   - Why: the sync writes only values that a stage writes, so the user's own names stay.
   - Alternative: remove such a value.
   - Cost to change: small, in `withCurrentCommands`.
5. **The first save of an optional secret changes the entry of a project server.**
   - What the user sees: pi-mcp-adapter asks for the approval of the project server once more.
   - Why: an entry with no value holds a process variable, because a command that finds no secret would stop the server.
   - Alternative: write the command always, and let the program print an empty text for an optional secret.
   - Cost to change: the argument needs a mark for an optional key, and the sync gets simpler.
6. **The scenario titles "Saving a secret holds back the server that names it" and "An install holds a server back when the value of its option comes from the secrets file" stay.**
   - Their servers name the option in `args`, so the scenarios are true and only the titles are too wide. Plan 05-09 finds them by their titles and changes them.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-05-05 and T-05-06 stay accepted, as the plan says. T-05-SC: no package was installed.

## Notes for later plans

Final signatures:

```ts
// bridges/mcp/adapter-substitution.ts
adapterSubstitution(input: AdapterSubstitutionInput): {
  readonly substitution: McpSubstitutionContext;
  readonly encoder: McpFieldEncoder;
};
// input: scope, marketplace, plugin, pluginRoot, pluginData, cwd, env,
// options: OwnedOptions | undefined, servers

// bridges/mcp/secret-command.ts
secretFieldCommand(field: SecretField, host?: ShellHost): string;
secretFieldOf(value: unknown): SecretField | undefined;

// domain/claude-mcp-variables.ts
serverSecretsOf(
  options: Pick<ResolvedOptions, "values" | "mcpValues" | "sensitive">,
): ReadonlyMap<string, string>;
```

- `syncWithheldOptionServers` takes `cwd`, and `OwnerServerFacts` holds `pluginRoot` and `pluginData`. `pluginData` is `undefined` when the plugin's data folder is refused.
- `isServerSecret` did not change. `secret-values.ts` and `plugin-options.ts` still go through it.
- A server with a secret in another field than `env` keeps the reason `secret` and the text "this server cannot get a secret yet". When a later plan changes that, these places change too: `OPTION_BLOCKED_CAUSES` in `shared/notification-mcp.ts`, `docs/output-catalog.md`, and the two example warnings in `docs/mcp-compatibility.md`.
- The catalog names its blocks by their state now, so a new block changes no other sentence.
- A new program needs a line in `programs` of `scripts/build-package.mjs`, a zone in `.fallowrc.json`, and an `exclude` in the rule pack when it prints.
- `.planning/PROJECT.md` has no rows for D-PO5-01 and D-PO5-06, although code and documents name them. This plan names D-PO5-02 only.
- `.planning/codebase/` was not in this plan. ARCHITECTURE.md still says that no server can get a secret, and no file there names `print-option.ts`, the zone, the rule, or the program in the package.
- No scenario covers a secret at a fresh start of Pi when pi-mcp-adapter loads first. The command was not run on Windows or macOS.

## Self-Check: PASSED

The created files exist, the five commits are ancestors of HEAD, and every changed file is in the plan's list, except `shared/option-remedies.ts` and its test (deviation 1).
