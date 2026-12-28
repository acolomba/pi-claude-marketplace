---
phase: 01-saved-values-in-hooks-and-mcp-servers
fixed_at: 2026-12-26T19:07:29Z
review_path: .planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-REVIEW.md
iteration: 3
findings_in_scope: 8
fixed: 7
skipped: 1
status: partial
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-26T17:26:36Z
**Source review:** `.planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-REVIEW.md`
**Iteration:** 1

**Summary:**

- Findings in scope: 8
- Fixed: 8. Seven change logic, so they have the status "fixed: requires human verification".
- Skipped: 0

## Fixed Issues

### CR-01: Two option values side by side can expand a variable of Pi's environment

**Status:** fixed: requires human verification
**Files modified:** `bridges/mcp/adapter-escape.ts`, its tests, `test/integration/adapter-expansion-conformance.test.ts`, `features/mcp-server/saved-options.feature`, `docs/env-vars.md`, `docs/mcp-compatibility.md`, `CHANGELOG.md`
**Commit:** `99710c3`
**Applied fix:** The split token stands before every reference that follows a reference, and before a lone `:` between two references. An option variable whose value ends in the start of a marker also gets the token at its end. So an entry that an earlier release wrote is safe without a reinstall. An integration test runs every three-part split of both markers through the installed pi-mcp-adapter.

### WR-01: A home path behind an option without text is not found

**Status:** fixed: requires human verification
**Files modified:** `domain/claude-mcp-variables.ts`, its test, `features/mcp-server/options.feature`, `docs/mcp-compatibility.md`
**Commit:** `6e0e0b9`
**Applied fix:** The home path check skips a leading option whose value is empty and judges the next one.

### WR-02: A value can be too long for an environment variable

**Status:** fixed: requires human verification
**Files modified:** `domain/option-values.ts`, `domain/user-config.ts`, `domain/claude-mcp-variables.ts`, `bridges/mcp/adapter-escape.ts`, `orchestrators/plugin-options.ts`, `orchestrators/mcp/builtin-registration-step.ts`, `shared/notification-{types,wire,mcp}.ts`, `schema/claude-plugin.schema.json`, tests, `features/hook/options.feature`, `features/mcp-server/saved-options.feature`, `docs/{env-vars,hooks-compatibility,json-output,mcp-compatibility,output-catalog}.md`
**Commit:** `473adb9`
**Applied fix:** An option whose text is over 131,072 bytes as a variable is refused with a reason. The name, the `=`, and the null byte count, and so does the text after the fill and the escape. The hook that names it does not start, the MCP server is held back or not registered, and the variable is never set. `mcpOptionBlock` stays the one judge and has the new reason `too-long`. `configure` keeps its limit of 65,536 characters.

### WR-03: The notice of a held-back server names a remedy that `configure` refuses

**Status:** fixed: requires human verification
**Files modified:** `shared/option-remedies.ts` (new), `bridges/mcp/option-blocked-notice.ts` (new), `bridges/mcp/{index,stage}.ts`, `domain/{option-values,user-config}.ts`, `orchestrators/reconcile/{delisted-plugins,option-withhold}.ts`, `shared/notification-{types,wire,json,mcp,resolve}.ts`, `schema/claude-plugin.schema.json`, tests, five feature files, `docs/{json-output,mcp-compatibility,output-catalog}.md`
**Commit:** `e44c54c`
**Applied fix:** `shared/option-remedies.ts` owns the remedy sentences, and the load warning and the notice both use it. The notice has the new fields `marketplace`, `sensitive`, and `undeclared`.

### WR-04: The step after each command removes the variable of an undeclared saved key

**Status:** fixed: requires human verification
**Files modified:** `orchestrators/plugin-options.ts`, its test, `features/mcp-server/saved-options.feature`
**Commit:** `46c81cc`
**Applied fix:** While pi-mcp-adapter holds the entries, the apply after a command also leaves the variable of each key that a recorded server names and that has no value.

### WR-05: A plugin's own server field can read another plugin's option value

**Status:** fixed: requires human verification
**Files modified:** `domain/claude-mcp-variables.ts`, `bridges/hooks/http-headers.ts`, tests, `features/mcp-server/saved-options.feature`, `features/hook/http-settings.feature`, `docs/{env-vars,mcp-compatibility}.md`, `CHANGELOG.md`
**Commit:** `3ac1125`
**Applied fix:** In both field classes and under both MCP implementations, a reference to a name with the owned prefix stays text, in any letter case, also with a default. The header of an HTTP hook had the same hole, because the plugin itself writes `allowedEnvVars`. It now gets an empty text.

Other ways to name the variable, each checked:

| Way | Result |
| --- | --- |
| `$env:NAME`, `{env:NAME}` | Were safe already. Conformance rows added. |
| `${NAME:-default}`, and a default that holds the name | Closed, rows added |
| A name completed by an option, or by two options | Was safe. Conformance rows added. |
| Another letter case | Closed, rows added |
| A field that holds a variable name, such as `bearerTokenEnv` | The closed field tables write no such field. |
| Command, prompt, agent, and MCP tool hooks | Our code fills no process variable there. A command inherits Pi's environment, as documented. |

### WR-06: `configure` changes the text of a string option when another scope declares another type

**Status:** fixed: requires human verification
**Files modified:** `orchestrators/plugin/configure.ts`, its test, `features/plugin/configure.feature`, `docs/env-vars.md`
**Commit:** `24f56ff`
**Applied fix:** The command saves the JSON value only when every record's option gives the same one, or when it reads as typed. Otherwise it saves the typed text. One unit test row had asserted the defect (typed `3.0`, saved `3`, with a text option in the project). The row now expects the typed text.

### IN-01: Wrong article in a comment

**Status:** fixed
**Files modified:** `orchestrators/mcp/builtin-registration-step.ts`
**Commit:** `7a3c6da`
**Applied fix:** "names an option".

## Verification

Every check ran in the isolated worktree of this fixer, not in the main checkout. The combined tree after the merge has no result yet.

- Each new scenario failed with the extension code from before its fix and passes with it.
- The commit hook (`check:commit`) passed for each commit.
- Final cucumber runs: the `adapter` profile passed 321 scenarios, and the `builtin` profile passed 192. They cover `features/mcp-server/`, `features/hook/{options,http-settings}.feature`, and `features/plugin/{options,configure}.feature`.
- The unit tests of every changed source, `adapter-expansion-conformance.test.ts`, `mcp-builtin-encoding-conformance.test.ts`, and `check:static` pass.
- Not run: `npm run check:merge` and the whole behavioral suite.

## Threat Flags

- CR-01 and WR-05 close two ways by which a plugin's server could get a value of Pi's environment. WR-05 also closes the header of HTTP hooks, which the review did not name.
- Every program that Pi starts still inherits the option variables in plain text. `docs/env-vars.md` says so. Decide on this before an option can hold a secret.
- An entry that an earlier command wrote with a reference to another plugin's option keeps it until the plugin is staged again.

## Questionable decisions

- **CR-01, a guard for every pair of references.** A guard for option pairs alone leaves pairs of defaults open, such as `${XA:-$env}:${XB:-NAME}`. So entries with adjacent references change at the next stage, and pi-mcp-adapter can ask again for approval of such a project server.
- **CR-01, OAuth.** A header other than `Authorization` with adjacent references now holds the split token, so its entry gets no `auth: "oauth"`.
- **WR-02, hooks and content.** The resolver refuses a default over the limit for skills, commands, and agents too, although their text needs no variable.
- **WR-02, limits that stay open.** The size of all variables together is not limited. A server field that joins several long options can still be too long, which stops only that server. A value that is too long only after the fill gives no row at a load.
- **WR-03, one changed word.** The shared sentence says "to save a new value" in place of "to save another value", because it now also stands for an option with no value.
- **WR-03, "only a new version of the plugin corrects this".** A value for an undeclared key, written into the file by hand, also reaches the server (D-PO1-02). The notice does not say so.
- **WR-06, a boolean as text.** With a boolean in one scope and a text in the other, the typed `yes` is saved as `"yes"`. The boolean option's hook then gets `yes` and not `true`.
- **WR-01, not covered.** A leading reference to an environment variable with an empty value, before an option with a home path, is still not found.

---

_Fixed: 2026-12-26T17:26:36Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

## Iteration 2

**Fixed at:** 2026-12-26T18:25:33Z
**Source review:** the part "Second review" of `.planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-REVIEW.md`
**Iteration:** 2

The first iteration had 8 findings, all fixed. The IDs below are those of the second review.

- Findings in scope: 5
- Fixed: 5. All change logic, so they have the status "fixed: requires human verification".
- Skipped: 0

### Fixed in iteration 2

#### CR-01: A withheld variable between two references switches the guard off

**Status:** fixed: requires human verification
**Files modified:** `bridges/mcp/adapter-escape.ts`, its test, `test/integration/adapter-expansion-conformance.test.ts`, `features/mcp-server/saved-options.feature`, `docs/mcp-compatibility.md`, `CHANGELOG.md`
**Commit:** `2d08547`
**Applied fix:** `mergedRuns` skips an empty text segment, so it separates no references. The conformance test has a bounded search over every three-part split of both markers, with ten texts that vanish between the parts, two names to steal (a withheld one and another plugin's option variable), and every field class. It runs 96,640 rows in about 6 seconds. The code of `f2fa7dc` expands 7,308 of them, and the fixed code none.

#### WR-02: Two options side by side in a header turn OAuth off

**Status:** fixed: requires human verification
**Files modified:** `bridges/mcp/{adapter-escape,substitute}.ts`, tests, `features/mcp-server/options.feature`, `docs/mcp-compatibility.md`
**Commit:** `2c14d5e`
**Applied fix:** The entry holds no split token after an option, because the option's variable ends in the token itself when its value ends in the start of a marker. An option with such a value at the write still gets a token in the entry. So the entry is also safe in a process whose variable an earlier version set. The search runs each row with both kinds of variable and finds nothing. Without the token in the entry, the earlier variables expand 3,670 rows.

#### WR-01: The home-path check misses an option behind an empty default

**Status:** fixed: requires human verification
**Files modified:** `domain/claude-mcp-variables.ts`, its callers in `bridges/mcp/`, `orchestrators/mcp/builtin-registration-step.ts`, `orchestrators/plugin-options.ts`, and `orchestrators/reconcile/option-withhold.ts`, tests, `features/mcp-server/options.feature`, `docs/mcp-compatibility.md`
**Commit:** `a21e905`
**Applied fix:** `mcpOptionBlock` judges the segments of `expandClaudeValue` with the environment that pi-mcp-adapter expands with. Every leading segment that is empty there is skipped. A variable with text stops the check, so such a server still runs. A conformance test compares the check with the adapter's own expansion. Pi's built-in MCP passes no environment, because its entry holds no reference and `builtinServerConfig` checks the whole text.

#### WR-03: The notice says that only a new version of the plugin corrects an undeclared key

**Status:** fixed: requires human verification
**Files modified:** `shared/{option-remedies,notification-mcp}.ts`, `domain/user-config.ts`, `orchestrators/reconcile/delisted-plugins.ts`, tests, `features/mcp-server/saved-options.feature`, `docs/{env-vars,mcp-compatibility,output-catalog}.md`
**Commit:** `43f938f`
**Applied fix:** The notice says that `configure` cannot save the key. With a saved value, it says to change or remove the value by hand in the user's `claude-plugins.json`. Without one, it says that a value can be written there. A saved value of an undeclared key that is too long for a variable is now refused with that reason. One unit test had asserted that such a value is dropped, and it now expects the refusal.

#### WR-04: `configure` reports success for a value that every part of the plugin refuses

**Status:** fixed: requires human verification
**Files modified:** `orchestrators/plugin/configure.ts`, `domain/user-config.ts`, tests, `features/plugin/configure.feature`, `features/step_definitions/command.steps.ts`, `docs/env-vars.md`, `01-CONTEXT.md` (D-PO1-02)
**Commit:** `6520953`
**Applied fix:** `configure` refuses a value that the option's hook variable cannot hold, with the sentence that the load gives. It uses the check of the resolver, so both accept the same values.

### Notes of iteration 1 that no longer hold

- CR-01 said that an entry of an earlier release is safe without a reinstall. This is true for two options side by side, and not for two defaults or user variables. Those entries are safe after an update or a reinstall.
- WR-02 said that `configure` keeps its limit of 65,536 characters. It now has the limit in bytes too.
- These questionable decisions are settled: "CR-01, OAuth" for a reference after an option, "WR-03, only a new version of the plugin corrects this", and "WR-01, not covered".

### Verification of iteration 2

Every check ran in the isolated worktree of this fixer, not in the main checkout. The combined tree after the merge has no result yet.

- Each new scenario failed before its fix and passes with it.
- The commit hook (`check:commit`) passed for each commit.
- Final cucumber runs: the `adapter` profile passed 326 scenarios, and the `builtin` profile passed 195. They cover `features/mcp-server/`, `features/hook/{options,http-settings}.feature`, and `features/plugin/{options,configure}.feature`.
- The reviewer's search over 880,667 values, run against this worktree after WR-02, gave 0 leaks and 0 changed values.
- The unit tests of every changed source, `adapter-expansion-conformance.test.ts`, and `mcp-builtin-encoding-conformance.test.ts` pass.
- Not run: `npm run check:merge` and the whole behavioral suite.

### Threat Flags of iteration 2

- CR-01 closes a way by which a plugin alone, with no option, could read a withheld variable or another plugin's option.
- An entry with two defaults or user variables around a withheld name keeps the hole until the plugin is updated or reinstalled. The changelog says so.
- One case is left after WR-02. A Pi process of an earlier version still runs, and its variable ends in the start of a marker, while another process writes the entry with a new value that does not. The entry then holds no token for that process until it reloads.

### Questionable decisions of iteration 2

- **WR-02, a colon after an option.** The rule also leaves out the token before a lone `:` after an option. The search covers this.
- **WR-01, a change of the environment.** The check knows the environment of the process that runs it. A variable that is empty at the next start of Pi, and has text at the check, leaves the server running until the next sync, which runs at each session start.
- **WR-03, a warning at the load.** An undeclared saved value that is too long for a variable now also gives the `{invalid options}` row at each load, and in `list` and `info`. Other unusable values of undeclared keys stay without a message, as D-PO1-02 says.
- **WR-04, the name that counts.** The limit uses the name of the hook variable, also for a plugin with MCP servers only. For a key of more than 24 characters, the name of the MCP variable is shorter. The resolver uses the hook name too, so a value that `configure` accepts is never refused at the load for its own length.

---

_Fixed: 2026-12-26T18:25:33Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_

## Iteration 3

**Fixed at:** 2026-12-26T19:07:29Z
**Source review:** the part "Third review" of `.planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-REVIEW.md`, and one finding of the security audit (T-01-26)
**Iteration:** 3

The frontmatter counts this iteration. The second one had 5 findings, all fixed. The IDs below are those of the third review.

- Findings in scope: 8, which is 7 of the review and T-01-26
- Fixed: 7. Four change logic, so they have the status "fixed: requires human verification".
- Skipped: 1 (IN-04), by decision

### Fixed in iteration 3

#### T-01-26: The load changes `mcp-adapter.json` of a project that Pi does not trust

**Status:** fixed: requires human verification
**Files modified:** `orchestrators/reconcile/load.ts`, its test, `features/mcp-server/saved-options.feature`, `docs/mcp-compatibility.md`
**Commit:** `8a1b9e5`
**Applied fix:** In a project that Pi does not trust, the load's read-only pass runs no MCP load step for the project scope. The rows and the warnings stay, and so does the trusted case. The scenario has a held-back server and a live one: without the fix, the load released the first and disabled the second. A typed `apply` keeps its rule and covers the project scope without the trust check. The document did not say this, and now it does.

#### CR-01: `update` does not give an installed plugin the security fixes

**Status:** fixed
**Files modified:** `CHANGELOG.md`, `docs/mcp-compatibility.md`
**Commit:** `ccbab62`
**Applied fix:** Both texts name `/claude:plugin reinstall --keep-data` once, then `/reload`, and say that an `update` with no new version is not enough. One changelog bullet serves the security fixes and the servers that 0.24.0 left out. The command form is the one of `edge/handlers/plugin/reinstall.ts`: with no argument it covers every installed plugin of both scopes. The other places that name an update or a reinstall are true or concern something else. The two wrong notes of iteration 2 in this report are corrected below.

#### WR-01 and IN-01: A refused undeclared key acts on declared options and on good servers

**Status:** fixed: requires human verification
**Files modified:** `domain/{user-config,claude-mcp-variables}.ts`, `bridges/hooks/{hook-env,spawn-helpers}.ts`, `orchestrators/plugin-options.ts`, `orchestrators/reconcile/delisted-plugins.ts`, tests, `features/hook/options.feature`, `docs/hooks-compatibility.md`, `.planning/PROJECT.md` and `01-CONTEXT.md` (D-PO1-04)
**Commit:** `e4648ee`
**Applied fix:** `ResolvedOptions` has a member of its own, `refusedUndeclared`. `refused` holds declared options only. The undeclared keys count for the row, for a server or a hook that names exactly that key, and for a hook variable that no declared option gives.

#### WR-02: OAuth does not come back after the option gets an ordinary value

**Status:** fixed: requires human verification
**Files modified:** `bridges/mcp/{adapter-escape,substitute}.ts`, `test/bridges/mcp/adapter-escape.test.ts`, `test/integration/adapter-expansion-conformance.test.ts`, `features/mcp-server/options.feature`, `docs/mcp-compatibility.md`
**Commit:** `2406c44`
**Applied fix:** The stage writes no split token after an option in any case, also not before plain text. The variable of the option carries it. So an entry does not depend on the values at the install. The scenario installs with a value that ends in `$`, saves an ordinary one, reloads, and finds `auth: "oauth"`.

The conformance search lost one setup, "variables of an earlier version", because this decision makes it untrue: such a variable has no ending token, and the entry no longer has one either. It gained one: an entry staged with plain values, read with the variables of changed values.

#### IN-02: "You can write a value by hand" for a key that already has one

**Status:** fixed
**Files modified:** `shared/option-remedies.ts`, tests, `docs/output-catalog.md`
**Commit:** `f27a9ce`
**Applied fix:** The text says "You can write or correct the value by hand in ...". No scenario pins it, because the features compare the data of the notice and not its text. Unit tests pin the text.

#### IN-03: An empty option before the plugin's own `~` still gives a home path

**Status:** fixed
**Files modified:** `docs/mcp-compatibility.md`
**Commit:** `f27a9ce`
**Applied fix:** The list names the fourth form, such as `${user_config.prefix}~/a`.

### Skipped in iteration 3

#### IN-04: A `~` option before other text is held back without need

**File:** `domain/claude-mcp-variables.ts` (`homePathOptionKeys`)
**Reason:** left by decision. It is the safe side, and it is older than these fixes.

### Notes of iteration 2 that no longer hold

- "Those entries are safe after an update or a reinstall": only a reinstall, or an update to a new version, writes the entry again.
- The threat flag "until the plugin is updated or reinstalled" has the same error.
- WR-02 of iteration 2 kept a token in the entry while an option's value ends in the start of a marker. There is none now. So its threat flag about an old Pi process covers more cases: see below.

### Verification of iteration 3

Every check ran in the isolated worktree of this fixer, not in the main checkout. The combined tree after the merge has no result yet.

- Each new scenario failed before its fix and passes with it.
- The commit hook (`check:commit`) passed for each commit that holds a build input.
- Final cucumber runs: the `adapter` profile passed 302 scenarios, and the `builtin` profile passed 195. They cover `features/mcp-server/`, `features/hook/options.feature`, and `features/plugin/{options,configure}.feature`.
- The reviewer's search over 589,584 values, run against this worktree after the last code change, gave 0 leaks and 0 changed values with the variables of the same moment, and the same after the options changed.
- The unit tests of every changed source, `adapter-expansion-conformance.test.ts`, and `mcp-builtin-encoding-conformance.test.ts` pass.
- Not run: `npm run check:merge` and the whole behavioral suite.

### Threat Flags of iteration 3

- T-01-26 closes a write to a project that Pi does not trust. No new surface was added.
- An entry of an earlier release keeps the hole until a reinstall (T-01-44, accepted by the orchestrator).
- A Pi process that still runs the earlier code, beside a new one, reads new entries with variables that lack the ending token. In the reviewer's search, 39,908 of 589,584 values then leak, against 0 before WR-02 of this iteration. It ends when that process loads the new code (T-01-45, accepted by the orchestrator).

### Questionable decisions of iteration 3

- **WR-01, two undeclared keys.** When a good and a refused undeclared key share one hook variable, there is still no variable, as D-PO1-04 says. The exception covers declared options only.
- **WR-01, the decision texts.** D-PO1-04 in `PROJECT.md` and `01-CONTEXT.md` got one clause for the exception. Neither file was named in the task.
- **T-01-26, a typed `apply`.** It holds back and releases entries of a project that Pi does not trust. This is documented now, not changed.
- **CR-01, disabled plugins.** The texts name the reinstall for all plugins. They do not say what it does for a disabled plugin, which was not measured.

---

_Fixed: 2026-12-26T19:07:29Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
