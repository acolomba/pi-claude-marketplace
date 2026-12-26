---
phase: 01-saved-values-in-hooks-and-mcp-servers
fixed_at: 2026-12-26T17:26:36Z
review_path: .planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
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
