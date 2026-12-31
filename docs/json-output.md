# JSON output

## Extract plugin rows

With this extension installed in Pi, run this command in Bash with `jq` available:

```bash
input_file=$(mktemp)
pi -p --mode json --no-session --offline "/claude:plugin list" </dev/null >"$input_file" || exit $?
```

The file contains JSONL: one JSON event per line. Select the invocation ID for this command before extracting its plugin rows:

<!-- example: select-invocation -->

```bash
invocation_id=$(jq -er -s '
  [.[] | select(.type == "entry_appended")
   | .entry | select(.type == "custom" and .customType == "claude-plugin")
   | .data | select(.origin.kind == "command") | .origin.invocationId]
  | unique
  | if length == 0 then "No command outcome received\n" | halt_error(1)
    elif length == 1 then .[0]
    else error("Expected one command invocation") end
' "$input_file") || exit $?
printf '%s\n' "$invocation_id"
```

<!-- example: extract-plugin-rows -->

```bash
jq -c -e -s --arg invocation "$invocation_id" '
  def outcome:
    .kind as $kind
    | ["cascade", "marketplace-info", "plugin-info", "marketplace-info-cascade",
       "plugin-info-cascade", "marketplace-not-added", "reconcile-pending-empty",
       "reconcile-applied-cascade", "prune-empty", "prune-committed-warning",
       "plugin-search", "usage-error", "usage-info", "autoapply-status",
       "plugin-options", "reload-started", "state-generation-refused",
       "scope-roots-refused", "internal-error"]
    | index($kind) != null;
  [.[] | select(.type == "entry_appended")
   | .entry | select(.type == "custom" and .customType == "claude-plugin")
   | .data | select(.origin.kind == "command" and .origin.invocationId == $invocation)]
  | if any(.[]; outcome) | not then
      "No command outcome received\n" | halt_error(1)
    elif any(.[]; .kind == "cascade") then
      [.[] | select(.kind == "cascade") | .marketplaces[].plugins[]]
    else "No plugin inventory received\n" | halt_error(1) end
' "$input_file"
```

A valid empty inventory prints this array and exits successfully:

```json
[]
```

For an installed plugin named `review` in marketplace `tools`, the extracted rows can look like this:

```json
[{ "status": "installed", "name": "review", "id": "review@tools", "reasons": [] }]
```

An absent command produces an error instead of an empty array. A command outcome without a `cascade` fails with `No plugin inventory received`. Row extraction does not decide whether the entire command succeeded. Keep the captured file for the severity and exit-policy examples, then remove it with `rm "$input_file"`.

## Read the event and payload

Pi wraps each notification in an `entry_appended` event. Its `entry` has `type: "custom"` and `customType: "claude-plugin"`. The extension payload is `entry.data`, which follows [the JSON schema](../schema/claude-plugin.schema.json). Other Pi events can appear in the same file.

The payload's `origin.kind` identifies `command`, `load`, or `hook` output. For a command, `origin.commandId` names the operation, such as `plugin list`. `origin.invocationId` identifies one run. Two runs of `plugin list` have the same command ID and different invocation IDs. For a file with several runs, set `invocation_id` to the run you need instead of using the single-run selector. The examples exclude load and hook entries.

Real CLI tests run on the installed Pi runtime and on the exact-floor fixture, with stdin closed. Both runs emit a command-origin `cascade` with `marketplaces: []` for an empty installation. The tests load the production extension in temporary directories without operator credentials. See [the runtime tests](../test/e2e/pi-json-output.test.ts).

## Prepare one command for the examples

Keep `input_file` and `invocation_id` from the opening example. Run this preparation in the same Bash shell before each task below, or once for an unchanged capture. It stores the selected payloads in `command_entries` and fails if no known command outcome arrived. Run it after the command finishes so that later errors are included.

<!-- example: prepare-command -->

```bash
command_entries=$(jq -c -s --arg invocation "$invocation_id" '
  def outcome:
    .kind as $kind
    | ["cascade", "marketplace-info", "plugin-info", "marketplace-info-cascade",
       "plugin-info-cascade", "marketplace-not-added", "reconcile-pending-empty",
       "reconcile-applied-cascade", "prune-empty", "prune-committed-warning",
       "plugin-search", "usage-error", "usage-info", "autoapply-status",
       "plugin-options", "reload-started", "state-generation-refused",
       "scope-roots-refused", "internal-error"]
    | index($kind) != null;
  [.[] | select(.type == "entry_appended")
   | .entry | select(.type == "custom" and .customType == "claude-plugin")
   | .data | select(.origin.kind == "command" and .origin.invocationId == $invocation)]
  | if any(.[]; outcome) then .
    else "No command outcome received\n" | halt_error(1) end
  | if all(.[];
      .schemaVersion == 1 and (.kind | type) == "string" and
      (.origin.commandId | type) == "string" and (.origin.commandId | length) > 0 and
      (.origin.invocationId | length) > 0 and
      (.severity == "info" or .severity == "warning" or .severity == "error") and
      (.needsReload | type) == "boolean") then .
    else "Unsupported command envelope\n" | halt_error(1) end
' "$input_file") || exit $?
```

An outcome reports a command result. The eighteen kinds in `outcome` above match the extension's command-outcome classifier. An empty `cascade` counts as an outcome. `diagnostic` and lifecycle-only kinds do not. Silence, unrelated events, or only diagnostics fail with exactly `No command outcome received`.

Unknown kinds remain in the selected data but cannot establish an outcome. Additional fields are preserved. An unfamiliar severity, a nonboolean `needsReload`, or an unsupported schema version fails with `Unsupported command envelope`. These checks cover the fields used here. They do not replace validation of the full payload against the schema.

## Calculate command severity

After preparation, calculate the maximum severity across all selected command entries. The order is `info` < `warning` < `error`. Prompts, diagnostics, and unknown kinds participate in this calculation when a known outcome also exists.

<!-- example: command-severity -->

```bash
printf '%s\n' "$command_entries" | jq -r '
  [.[].severity | {info: 0, warning: 1, error: 2}[.]] | max
  | ["info", "warning", "error"][.]
'
```

For an info outcome followed by an error, this prints `error`. Reversing those entries still prints `error`. An error from another invocation, a load event, or a hook does not change the selected command's severity.

## Set a script exit status

After preparation, use this example to display every selected payload and set an exit status. Info and warning outcomes succeed. Warnings remain visible in stdout with their severity and message fields. Any selected error makes the example exit with status 1 after printing the payloads.

<!-- example: command-exit-status -->

```bash
printf '%s\n' "$command_entries" | jq -c '
  .[],
  (if any(.[]; .severity == "error") then
     "Command reported an error\n" | halt_error(1)
   else empty end)
'
```

This is the example's policy. It does not change wire severity or Pi's process exit behavior. Check Pi's process status separately for CLI and runtime failures. A zero Pi exit status alone does not prove command success. Malformed JSON makes the preparation fail before the example runs.

## Detect reload needs

After preparation, combine every selected `needsReload` with boolean OR. This includes earlier successes if a later entry reports an error. A printed `false` is a valid answer, so this example does not use `jq -e`.

<!-- example: needs-reload -->

```bash
printf '%s\n' "$command_entries" | jq 'any(.[]; .needsReload)'
```

The output is the JSON boolean `true` or `false`. This example reports reload needs even for failed commands. Use the exit-status example to judge success. An RPC client that reads `true` sends `/claude:plugin reload`, because RPC has no `/reload` (RELOADCMD-D1).

## Keep partial results

One invocation can emit an installed plugin row and then an `internal-error`. For example, the exit-status example displays both payloads below in order, then prints `Command reported an error` to stderr and exits 1:

```jsonl
{"schemaVersion":1,"origin":{"kind":"command","commandId":"plugin install","invocationId":"run-1"},"kind":"cascade","severity":"info","needsReload":true,"marketplaces":[{"name":"tools","scope":"user","plugins":[{"status":"installed","name":"review","id":"review@tools","reasons":[]}]}]}
{"schemaVersion":1,"origin":{"kind":"command","commandId":"plugin install","invocationId":"run-1"},"kind":"internal-error","severity":"error","needsReload":true,"summary":"Later step failed.","cause":{"causeChain":["Later step failed."],"truncated":false}}
```

Completed changes remain. The severity example prints `error`, and the reload example prints `true`. An error does not promise rollback, and it does not erase earlier results. Keep the whole invocation when reporting failures.

## Schema reference

Author text appears on one plain line in JSON, as in the terminal. See [Text of an author](output-catalog.md#text-of-an-author).

The current `schemaVersion` is `1`. A new optional field, a new kind, or a new closed-set member keeps the same version. Removing or renaming a field, changing its type, or changing its meaning requires a version bump.

Removing a kind that no command emits any more keeps the same version. For example, the version stayed `1` when the extension removed the `device-flow-prompt` kind together with Device Flow (D-SG-27).

A closed set lists the currently supported values. Consumers must handle unfamiliar values conservatively even when the version stays the same. Preserve unknown fields and kinds when forwarding records. Do not treat an unfamiliar kind as proof of a command outcome. If a new severity or other value prevents a safe verdict, report an unsupported value instead of assuming success. The examples above follow this policy. The committed schema describes the current producer and rejects additional object properties. An older copy of that strict schema can therefore reject valid additive output from a newer producer.

The tables describe `entry.data`, outside Pi's event wrapper. Field paths are relative to the object named by the table. `[]` means an array of the linked object or primitive type. Requiredness applies when the containing object exists. A conditional field exists only in the branch described in its meaning. Optional fields are omitted when absent, rather than set to `null`.

### Common fields

Every kind includes these fields. The `internal-error` kind narrows origin and severity as stated below. The command verdict is the maximum severity over all entries with that command's `origin.invocationId`, excluding load, hook, and other invocation entries.

<!-- fields: common-fields -->

| Field path      | Type              | Presence | Meaning                                                                                                                                           |
| --------------- | ----------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion` | integer `1`       | required | Payload compatibility version.                                                                                                                    |
| `kind`          | string            | required | Payload kind from the thirty-one kind sections below.                                                                                             |
| `origin`        | [Origin](#origin) | required | Source of this notification.                                                                                                                      |
| `severity`      | string            | required | `info`, `warning`, or `error`, in increasing order.                                                                                               |
| `needsReload`   | boolean           | required | Whether completed changes need a reload: `/reload` in Pi's terminal, `/claude:plugin reload` over RPC. A one-shot run loads them at its next run. |

<!-- /fields -->

### Structured summary

The eleven structured kinds through `plugin-search` also permit this field. The producer includes it on warning and error payloads, and it can be empty. Raw kinds omit it. `internal-error` requires it.

<!-- fields: structured-summary -->

| Field path | Type   | Presence | Meaning                                                                          |
| ---------- | ------ | -------- | -------------------------------------------------------------------------------- |
| `summary`  | string | optional | Human-readable warning or error summary, separate from structured result fields. |

<!-- /fields -->

### Origin

<!-- fields: origin -->

| Field path     | Type            | Presence    | Meaning                                                                            |
| -------------- | --------------- | ----------- | ---------------------------------------------------------------------------------- |
| `kind`         | string          | required    | `command`, `load`, or `hook`.                                                      |
| `commandId`    | nonempty string | conditional | Required only for `command`. Names the operation, such as `plugin list`.           |
| `invocationId` | nonempty string | conditional | Required only for `command`. Identifies one invocation, including its nested work. |

<!-- /fields -->

Load and hook origins have only `kind`. Command IDs can repeat across runs. Invocation IDs keep their results separate, including overlapping commands.

A bridged plugin skill that stops when you invoke it reports a `usage-error` whose `origin.commandId` is `skill`. This happens when a `` !`command` `` fails, the invocation is too large, Bash is missing, or the skill file cannot be read. A project skill also stops when Pi no longer trusts the project. Nothing reaches the model (D-CF2-06).

A bridged plugin command that stops when you invoke it reports a `usage-error` whose `origin.commandId` is the command's name without its slash, such as `demo:greet`. This happens when a `` !`command` `` fails, the invocation is too large, Bash is missing, or the command file cannot be read. A project command also stops when Pi does not trust the project. Nothing reaches the model (D-CF3-06, D-LOC-01).

A load reports its pending changes as a `cascade` whose `origin.kind` is `load`, and its per-session warnings as a `reconcile-applied-cascade`. When a config turns `autoapply` on, the load runs `apply` instead and reports its changes as a `reconcile-applied-cascade` whose `origin.kind` is `load`. The apply covers the project scope only when Pi trusts the project. In a project that Pi does not trust, it covers the user scope, and the project scope gets the read-only pass, so its pending changes arrive as a `cascade` whose `origin.kind` is `load` (D-LOC-01). Such a load with nothing to change emits nothing. A background update changes the project scope only when Pi trusts the project (D-LOC-01), and reports the plugins it moved as one `background-update` whose `origin.kind` is `load`. Only a tui session runs the background update, so a json or rpc session never receives this entry; the kind stays in the schema (D-PL8-20).

### Command origin

`internal-error` uses the command branch of [Origin](#origin). Both identifiers are required.

<!-- fields: command-origin -->

<!-- use: origin -->

| Field path     | Type            | Presence | Meaning                                  |
| -------------- | --------------- | -------- | ---------------------------------------- |
| `commandId`    | nonempty string | required | Command operation as defined in Origin.  |
| `invocationId` | nonempty string | required | Command invocation as defined in Origin. |

<!-- /fields -->

### Payload kinds

Each section includes [Common fields](#common-fields). References to a body reuse its fields at the payload root. Cascaded info blocks contain only that body, without their own envelope.

#### cascade

Command results or inventory, including an empty `marketplaces` array.

<!-- fields: kind:cascade -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path          | Type                                      | Presence | Meaning                                                         |
| ------------------- | ----------------------------------------- | -------- | --------------------------------------------------------------- |
| `marketplaces`      | [Marketplace block](#marketplace-block)[] | required | Marketplace and plugin rows in model order.                     |
| `tally`             | [Tally](#tally)                           | optional | Counts for a plural result.                                     |
| `noOp`              | boolean `true`                            | optional | The command reports no work.                                    |
| `needsApply`        | boolean `true`                            | optional | `pending` lists changes that `/claude:plugin apply` would make. |
| `advisories`        | string[]                                  | optional | Advisory lines in caller order.                                 |
| `retainedWorkflows` | [Retained workflow](#retained-workflow)[] | optional | Workflow staging retained for recovery.                         |
| `unsetOptions`      | [Unset options](#unset-options)           | optional | Options of the installed plugin that are not set.               |

<!-- /fields -->

#### reconcile-applied-cascade

The changes `/claude:plugin apply` or an `autoapply` load made, or a load's per-session warnings. `needsReload` is true when a change needs a reload. It carries no `noOp`, advisories, or retained workflows. `/claude:plugin apply` (`origin.commandId` `plugin apply`) reports the changes it made with this kind, so the kind is a command outcome.

<!-- fields: kind:reconcile-applied-cascade -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path     | Type                                      | Presence | Meaning                                 |
| -------------- | ----------------------------------------- | -------- | --------------------------------------- |
| `marketplaces` | [Marketplace block](#marketplace-block)[] | required | Reconciled marketplace and plugin rows. |
| `tally`        | [Tally](#tally)                           | optional | Counts for a plural result.             |

<!-- /fields -->

#### marketplace-info

One marketplace. Adds the fields of [Marketplace info body](#marketplace-info-body) at the root.

<!-- fields: kind:marketplace-info -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

<!-- use: marketplace-info-body -->

<!-- /fields -->

#### plugin-info

One plugin. Adds the fields of [Plugin info body](#plugin-info-body) at the root.

<!-- fields: kind:plugin-info -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

<!-- use: plugin-info-body -->

<!-- /fields -->

#### marketplace-info-cascade

Information about multiple marketplaces.

<!-- fields: kind:marketplace-info-cascade -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path | Type                                              | Presence | Meaning                                                           |
| ---------- | ------------------------------------------------- | -------- | ----------------------------------------------------------------- |
| `blocks`   | [Marketplace info body](#marketplace-info-body)[] | required | At least one marketplace body, without per-block envelope fields. |

<!-- /fields -->

#### plugin-info-cascade

Information about multiple plugins.

<!-- fields: kind:plugin-info-cascade -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path | Type                                    | Presence | Meaning                                                      |
| ---------- | --------------------------------------- | -------- | ------------------------------------------------------------ |
| `blocks`   | [Plugin info body](#plugin-info-body)[] | required | At least one plugin body, without per-block envelope fields. |

<!-- /fields -->

#### marketplace-not-added

A requested marketplace is absent from the selected scope.

<!-- fields: kind:marketplace-not-added -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path | Type     | Presence | Meaning                                                       |
| ---------- | -------- | -------- | ------------------------------------------------------------- |
| `name`     | string   | required | Requested marketplace name.                                   |
| `scope`    | Scope    | optional | Selected scope when specified.                                |
| `reasons`  | Reason[] | required | Resolved not-added reason, including scope-specific variants. |

<!-- /fields -->

#### reconcile-pending-empty

No pending reconciliation changes. `pending` and `apply` both report it; `origin.commandId` names which. A `pending` report can carry retained staging information.

<!-- fields: kind:reconcile-pending-empty -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path          | Type                                      | Presence | Meaning                                 |
| ------------------- | ----------------------------------------- | -------- | --------------------------------------- |
| `advisories`        | string[]                                  | optional | Advisory lines in caller order.         |
| `retainedWorkflows` | [Retained workflow](#retained-workflow)[] | optional | Workflow staging retained for recovery. |

<!-- /fields -->

#### prune-empty

No orphaned dependencies to prune in the scope.

<!-- fields: kind:prune-empty -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path | Type  | Presence | Meaning                    |
| ---------- | ----- | -------- | -------------------------- |
| `scope`    | Scope | required | Scope of the orphan sweep. |

<!-- /fields -->

#### prune-committed-warning

A warning after the prune state save succeeded.

<!-- fields: kind:prune-committed-warning -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path | Type            | Presence | Meaning                            |
| ---------- | --------------- | -------- | ---------------------------------- |
| `scope`    | Scope           | required | Scope whose prune state was saved. |
| `cause`    | [Cause](#cause) | optional | Serialized warning cause.          |

<!-- /fields -->

#### plugin-search

The plugins whose name, display name, description, or marketplace name matched the search terms, best match first, and each catalog the search could not read. `/claude:plugin search` (`origin.commandId` `plugin search`) reports its result with this kind, so the kind is a command outcome.

<!-- fields: kind:plugin-search -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path     | Type                                      | Presence | Meaning                                                                                                                                                                                                                                             |
| -------------- | ----------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plugins`      | [Search row](#search-row)[]               | required | Matched plugins shown, best match first.                                                                                                                                                                                                            |
| `marketplaces` | [Marketplace block](#marketplace-block)[] | required | Catalogs that the search could not read.                                                                                                                                                                                                            |
| `tally`        | [Tally](#tally)                           | optional | Counts for the result.                                                                                                                                                                                                                              |
| `omitted`      | positive integer                          | optional | Matches that the limit left out of `plugins`. Present only when the list is cut; `tally.success.count` counts every match the search found. If a catalog changes while a search runs, the search shows the rows it has, and the count can be lower. |

<!-- /fields -->

#### usage-error

An invalid command or a mode refusal.

<!-- fields: kind:usage-error -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                             |
| ---------- | ------ | -------- | ----------------------------------- |
| `message`  | string | required | Error and remedy.                   |
| `usage`    | string | required | Usage help. The field can be empty. |

<!-- /fields -->

#### usage-info

Explicitly requested command help.

<!-- fields: kind:usage-info -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning     |
| ---------- | ------ | -------- | ----------- |
| `usage`    | string | required | Usage help. |

<!-- /fields -->

#### autoapply-status

`/claude:plugin autoapply [on|off|inherit] [--scope user|project] [--local]` reports the setting in effect and each listed file's own value. Severity is always `info`, and `needsReload` is always `false`.

Without a value, the command reads all four files. The flags filter the list without changing which file takes precedence. With a value, the command selects one file. It defaults to the user base file.

`off` stores `false`. Both `set.value` and the selected file's `value` are then `false`. `inherit` removes only the selected file's `autoapply` key. If the file or key is missing, the command leaves it alone. In either case, the result omits `set` and lists the selected file without a `value`.

For example, the project local file sets `autoapply` to `false` and the user base file sets it to `true`. No other file sets it. Running `/claude:plugin autoapply inherit --scope project --local` lets the user base file take effect. Running `/claude:plugin autoapply inherit` next clears that last setting. The default is off, so the second result omits `source`. Repeating either command immediately after its first run gives the same status with a new invocation ID.

```jsonl
{"schemaVersion":1,"origin":{"kind":"command","commandId":"plugin autoapply","invocationId":"run-1"},"kind":"autoapply-status","severity":"info","needsReload":false,"enabled":true,"source":{"scope":"user","file":"claude-plugins.json"},"files":[{"scope":"project","file":"claude-plugins.local.json"}]}
{"schemaVersion":1,"origin":{"kind":"command","commandId":"plugin autoapply","invocationId":"run-2"},"kind":"autoapply-status","severity":"info","needsReload":false,"enabled":false,"files":[{"scope":"user","file":"claude-plugins.json"}]}
```

<!-- fields: kind:autoapply-status -->

<!-- use: common-fields -->

| Field path | Type                                            | Presence | Meaning                                                                                                      |
| ---------- | ----------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `enabled`  | boolean                                         | required | Effective value. A load runs `/claude:plugin apply` when it is `true`.                                       |
| `source`   | [Autoapply config file](#autoapply-config-file) | optional | The file that determines `enabled`. Pi ignores untrusted project settings. The default has no source.        |
| `files`    | [Autoapply file value](#autoapply-file-value)[] | required | A read lists matching files in order from user base to project local. A change lists only the selected file. |
| `set`      | [Autoapply write](#autoapply-write)             | optional | Only `on` and `off` report the file and boolean value they wrote.                                            |

<!-- /fields -->

#### plugin-options

Without arguments, `/claude:plugin configure` returns a `plugins` array. With a plugin reference it returns that plugin's `plugin` and `lists` fields directly. Both forms omit saved values and defaults. Severity is `info` and `needsReload` is `false`. An unknown plugin gives a `cascade` with a failed row. See [Plugin options](env-vars.md#plugin-options).

<!-- fields: kind:plugin-options -->

<!-- use: common-fields -->

| Field path | Type                                          | Presence    | Meaning                                                                                            |
| ---------- | --------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------- |
| `plugin`   | string                                        | conditional | Only for one plugin. Its ID is `<plugin>@<marketplace>`.                                           |
| `lists`    | [Plugin option list](#plugin-option-list)[]   | conditional | Only for one plugin. Lists the project scope first.                                                |
| `plugins`  | [Plugin option group](#plugin-option-group)[] | conditional | Only for the overview. One group per installed plugin with options. Empty if none declare options. |

<!-- /fields -->

#### diagnostic

An out-of-band warning. It does not establish a command outcome.

<!-- fields: kind:diagnostic -->

<!-- use: common-fields -->

| Field path | Type     | Presence | Meaning                                  |
| ---------- | -------- | -------- | ---------------------------------------- |
| `header`   | string   | required | Diagnostic heading.                      |
| `lines`    | string[] | required | Diagnostic body lines in supplied order. |

<!-- /fields -->

#### async-rewake-summary

A plugin author's asynchronous hook summary.

<!-- fields: kind:async-rewake-summary -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                             |
| ---------- | ------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `text`     | string | required | The hook's declared `rewakeSummary`, or Claude Code's default `Stop hook feedback`. This is distinct from the envelope's `summary`. |

<!-- /fields -->

#### stop-override-cap

A Stop-hook override reached its re-entry limit.

<!-- fields: kind:stop-override-cap -->

<!-- use: common-fields -->

| Field path | Type                | Presence | Meaning                                  |
| ---------- | ------------------- | -------- | ---------------------------------------- |
| `pluginId` | string              | required | Plugin whose hook reached the cap.       |
| `cap`      | nonnegative integer | required | Re-entry cap that triggered the warning. |

<!-- /fields -->

#### reconcile-aborted

Load-time reconciliation stopped after a failure.

<!-- fields: kind:reconcile-aborted -->

<!-- use: common-fields -->

| Field path     | Type   | Presence | Meaning                   |
| -------------- | ------ | -------- | ------------------------- |
| `causeMessage` | string | required | Renderable cause message. |

<!-- /fields -->

#### plugin-path-skipped

A load pass could not refresh one scope's plugin PATH.

<!-- fields: kind:plugin-path-skipped -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                          |
| ---------- | ------ | -------- | ------------------------------------------------ |
| `scope`    | Scope  | required | Scope whose PATH refresh was skipped.            |
| `reason`   | string | required | Free-text reason, outside the closed Reason set. |

<!-- /fields -->

#### state-generation-skipped

A load skipped one scope, because this release does not read that scope's `state.json`. The text names `/claude:plugin reset --scope <scope>`, which rebuilds it. For the project scope, while the user scope is of another generation too, it names `/claude:plugin reset`, because a project reset reads the user scope. When `found` is not `none`, `1`, `2`, or `3`, a newer or unknown release wrote the file, and the text first says to move `state.json` aside. Its origin is `load`, severity is always `warning`, and `needsReload` is always `false`.

<!-- fields: kind:state-generation-skipped -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                              |
| ---------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `scope`    | Scope  | required | Scope the load skipped.                                                                                                              |
| `found`    | string | required | The `schemaVersion` the file holds, as decimal text: `none` when the file has no `schemaVersion`, `unknown` when it is not a number. |

<!-- /fields -->

#### scope-roots-shared

A read-only command or the load read the project scope as the user scope, or skipped it, because this project's `.pi` folder is the Pi agent folder, or may be. The text names `PI_CODING_AGENT_DIR` and this project's `.pi` folder, never a path, says that commands that change plugins are refused, and says to point the variable at a folder outside this project's `.pi` folder or to start Pi from another folder. Its origin is `command` for a read-only command and `load` for the load. Severity is always `warning`, and `needsReload` is always `false`. It is never a command's outcome: a command sends it before its own outcome.

<!-- fields: kind:scope-roots-shared -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                                                                                           |
| ---------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `relation` | string | required | `shared` when this project's `.pi` folder is the Pi agent folder, so the project scope is read as the user scope; `uncertain` when the extension could not tell, so it skipped the project scope. |

<!-- /fields -->

#### workflow-folder-shared

The load found that this project's `.pi/workflows` folder is your user workflow folder, or may be, and that project plugins already keep workflows there, so those workflows show in every project. The text names the plugins and the folders in words, never a path, and says to uninstall the plugins at project scope and install them at user scope. It does not name `PI_CODING_AGENT_DIR`. Each load sends it at most once, and only when Pi trusts the project and the project's and the user's scope folders are distinct. Its origin is `load`, severity is always `warning`, and `needsReload` is always `false`. It is never a command's outcome.

<!-- fields: kind:workflow-folder-shared -->

<!-- use: common-fields -->

| Field path | Type     | Presence | Meaning                                                                                                                          |
| ---------- | -------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `relation` | string   | required | `shared` when this project's `.pi/workflows` folder is your user workflow folder; `uncertain` when the extension could not tell. |
| `plugins`  | string[] | required | The enabled project plugins, as `<plugin>@<marketplace>`, that have workflows there.                                             |

<!-- /fields -->

#### mcp-config-notices

One section of facts about the MCP config files that a command or the load pass rewrote or left unchanged, or about MCP servers of a plugin that are held back, are not started, or do not get everything that you or the plugin set for them, or about agents of a plugin whose files could not be brought up to date. Severity is always `warning`, and `needsReload` is always `false`. One operation emits one entry for each section that has a notice, in this order: `comments-dropped`, `left-unchanged`, `override-kept`, `variables-missing`, `credentials-blanked`, `tool-rules-unenforced`, `ca-file-removed`, `entry-fields-dropped`, `server-name-taken`, `agent-grant-left-out`, `agent-not-updated`, `option-blocked`.

<!-- fields: kind:mcp-config-notices -->

<!-- use: common-fields -->

| Field path | Type                                      | Presence | Meaning                                                                  |
| ---------- | ----------------------------------------- | -------- | ------------------------------------------------------------------------ |
| `notices`  | [MCP config notice](#mcp-config-notice)[] | required | At least one notice, all of the section's kind, each distinct line once. |

<!-- /fields -->

#### background-update

The one notice of a background update, which runs after the first message of a session, when the update moved at least one plugin. Only a tui session runs the background update, so a json or rpc session never receives this entry; the kind stays in the schema (D-PL8-20). Its origin is `load`, severity is always `info`, and `needsReload` is always `true`. A background update that moved nothing emits nothing.

<!-- fields: kind:background-update -->

<!-- use: common-fields -->

| Field path    | Type                                                    | Presence | Meaning                                                                                                                            |
| ------------- | ------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `needsReload` | boolean                                                 | required | Always `true`.                                                                                                                     |
| `plugins`     | [Background update plugin](#background-update-plugin)[] | required | At least one row, one per updated install, in update order. A plugin updated in both scopes or from two marketplaces has two rows. |

<!-- /fields -->

#### hook-notice

One notice that a plugin's hook shows the user: a hook's `systemMessage` as `<Event>[:<Tool>] says: <text>`, a blocked prompt, a blocked compaction, a block on an event that cannot block, or an MCP call that no `PreToolUse` hook checked. Its origin is `hook`, severity is `error` for failures, `warning` for blocked prompts, compactions and Stop decisions, and `info` for system messages, and `needsReload` is always `false`. A hook's text never reaches the model. A notice with empty text emits nothing.

<!-- fields: kind:hook-notice -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                                                                                              |
| ---------- | ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`     | string | required | Notice text without terminal escapes or control characters other than line breaks and tabs, at most 2,000 characters before a `… (+N chars)` marker. This is distinct from the envelope's `summary`. |

<!-- /fields -->

#### reload-started

What `/claude:plugin reload` reports right before Pi reloads (RELOADCMD-D1). Pi makes the command's context stale once it reloads, so the command cannot report after the reload. Pi answers the RPC prompt once the reload is done, and a reload that fails after it started reaches the client as Pi's `extension_error`. Its origin is `command`, severity is always `info`, and `needsReload` is always `false`. A one-shot run and a busy session refuse the command with a `usage-error` instead.

<!-- fields: kind:reload-started -->

<!-- use: common-fields -->

<!-- /fields -->

#### state-generation-refused

A command refused because this release does not read one scope's `state.json`. The command changed nothing. The text names `/claude:plugin reset --scope <scope>`, which rebuilds it. For the project scope, while the user scope is of another generation too, it names `/claude:plugin reset`, because a project reset reads the user scope. When `found` is not `none`, `1`, `2`, or `3`, a newer or unknown release wrote the file, and the text first says to move `state.json` aside. Its origin is always `command`, severity is always `error`, and `needsReload` is always `false`. It is the command's outcome.

<!-- fields: kind:state-generation-refused -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                              |
| ---------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `scope`    | Scope  | required | Scope whose `state.json` this release does not read.                                                                                 |
| `found`    | string | required | The `schemaVersion` the file holds, as decimal text: `none` when the file has no `schemaVersion`, `unknown` when it is not a number. |

<!-- /fields -->

#### fork-result

The result of a skill or command that the user typed and that ran in a child (FMRUN-04, D-RG6-02). Only print mode (`pi -p`) emits this notice. In print mode Pi does not show a message from an extension and gives an extension no way to print, so the result goes out as a notice, as every notice does. Pi's print mode does not show notices either, so you cannot see this one. A json or rpc session never receives this entry. It receives the result as the `claude-fork-result` message of the session instead. The kind stays in the schema. Its origin is `command`, severity is always `info`, and `needsReload` is always `false`. It is not a command outcome.

<!-- fields: kind:fork-result -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                                                                                                  |
| ---------- | ------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`     | string | required | The typed name of the skill or command, such as `/skill:demo-fork`.                                                                                                                                      |
| `text`     | string | required | The result text without terminal escapes or control characters other than line breaks and tabs, at most 2,000 characters before a `… (+N chars)` marker. This is distinct from the envelope's `summary`. |

<!-- /fields -->

#### scope-roots-refused

A command refused because this project's `.pi` folder is the Pi agent folder, or may be, so the project scope and the user scope would share one store. The command changed nothing. The text names `PI_CODING_AGENT_DIR` and this project's `.pi` folder, never a path, and says to point the variable at a folder outside this project's `.pi` folder or to start Pi from another folder, then retry. Its origin is always `command`, severity is always `error`, and `needsReload` is always `false`. It is the command's outcome.

<!-- fields: kind:scope-roots-refused -->

<!-- use: common-fields -->

| Field path | Type   | Presence | Meaning                                                                                                                   |
| ---------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------- |
| `relation` | string | required | `shared` when this project's `.pi` folder is the Pi agent folder, `uncertain` when the extension could not tell if it is. |

<!-- /fields -->

#### internal-error

An unexpected command failure or a final outcome when ordinary delivery failed. Its origin is always `command`, severity is always `error`, and `summary` is required.

<!-- fields: kind:internal-error -->

<!-- use: common-fields -->

| Field path | Type                              | Presence | Meaning                   |
| ---------- | --------------------------------- | -------- | ------------------------- |
| `origin`   | [Command origin](#command-origin) | required | Command branch only.      |
| `summary`  | string                            | required | Redacted failure summary. |
| `cause`    | [Cause](#cause)                   | required | Redacted failure chain.   |

<!-- /fields -->

### Marketplace block

<!-- fields: marketplace-block -->

| Field path | Type                                        | Presence | Meaning                                                                  |
| ---------- | ------------------------------------------- | -------- | ------------------------------------------------------------------------ |
| `name`     | string                                      | required | Marketplace name.                                                        |
| `scope`    | Scope                                       | required | Marketplace scope.                                                       |
| `plugins`  | [Plugin row](#plugin-row)[]                 | required | Plugin rows in model order. An empty array is valid.                     |
| `status`   | MarketplaceStatus                           | optional | Result of the marketplace operation.                                     |
| `details`  | [Marketplace details](#marketplace-details) | optional | Autoupdate and last-update information.                                  |
| `reasons`  | Reason[]                                    | optional | Resolved marketplace reasons.                                            |
| `clone`    | [Clone note](#clone-note)                   | optional | Transport of the GitHub clone that the command ran for this marketplace. |

<!-- /fields -->

### Plugin row

<!-- fields: plugin-row -->

| Field path        | Type                                | Presence | Meaning                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------- | ----------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`          | PluginStatus                        | required | Plugin state or operation result.                                                                                                                                                                                                                                                                                                                                                                   |
| `name`            | string                              | required | Plugin name.                                                                                                                                                                                                                                                                                                                                                                                        |
| `id`              | string                              | required | Qualified address, `<name>@<marketplace>`. A dependency row named by its `<plugin>@<marketplace>` key keeps that key. The child row of a failed `marketplace add`, `marketplace remove`, `marketplace update`, or autoupdate stands for the marketplace, so its id is its name alone: the marketplace name, or, for a `marketplace add` that failed before it read one, the source after redaction. |
| `reasons`         | Reason[]                            | required | Resolved reasons, including soft-dependency markers. Empty means no reasons.                                                                                                                                                                                                                                                                                                                        |
| `version`         | string                              | optional | Plugin version. On a reinstalled, partially installed, or failed row that carries `from`, the version it moved to; an updated row carries `to` instead.                                                                                                                                                                                                                                             |
| `from`            | string                              | optional | Version before the move, on an update row or a pending catalog move, or on a reinstalled, partially installed, or failed row whose revision moved.                                                                                                                                                                                                                                                  |
| `to`              | string                              | optional | Version after an update, or the version a pending catalog move reaches.                                                                                                                                                                                                                                                                                                                             |
| `fromCommit`      | string                              | optional | Full commit before a move whose version did not change. Present exactly when the text form shows the short commits.                                                                                                                                                                                                                                                                                 |
| `toCommit`        | string                              | optional | Full commit after a move whose version did not change. Present exactly when the text form shows the short commits.                                                                                                                                                                                                                                                                                  |
| `scope`           | Scope                               | optional | Plugin installation scope.                                                                                                                                                                                                                                                                                                                                                                          |
| `displayName`     | string                              | optional | Display name from the catalog entry or, if absent, from `plugin.json`.                                                                                                                                                                                                                                                                                                                              |
| `description`     | string                              | optional | Description from the catalog entry or, if absent, from `plugin.json`.                                                                                                                                                                                                                                                                                                                               |
| `partial`         | boolean                             | optional | Whether only part of the plugin is supported.                                                                                                                                                                                                                                                                                                                                                       |
| `hint`            | RowHint                             | optional | Follow-up action hint.                                                                                                                                                                                                                                                                                                                                                                              |
| `cause`           | [Cause](#cause)                     | optional | Explains a failure, remedy, marketplace rename or removal, or why a plugin cannot be installed. Updated, reinstalled and partially installed rows can report constraints. A configured row can report a fault after the save. A successful row can say whose hooks stopped or why its hooks do not run. A prefix change warns about references, agent memory and MCP settings.                      |
| `leaks`           | string[]                            | optional | Paths left behind by failed cleanup, after redaction.                                                                                                                                                                                                                                                                                                                                               |
| `rollbackPartial` | [Rollback phase](#rollback-phase)[] | optional | Rollback phases that did not finish.                                                                                                                                                                                                                                                                                                                                                                |
| `componentNames`  | [Component names](#component-names) | optional | Old and new prefixes for a planned or completed change of component names.                                                                                                                                                                                                                                                                                                                          |
| `clone`           | [Clone note](#clone-note)           | optional | Transport of the GitHub clone that produced this row.                                                                                                                                                                                                                                                                                                                                               |

<!-- /fields -->

### Search row

A search row has every field of a [Plugin row](#plugin-row), plus `marketplace`. Its `scope` is always present, because no marketplace block names it.

<!-- fields: search-row -->

<!-- use: plugin-row -->

| Field path    | Type   | Presence | Meaning                                                                                                                         |
| ------------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `marketplace` | string | required | Name of the marketplace that lists the plugin.                                                                                  |
| `scope`       | Scope  | required | For an installed plugin, the scope it is installed in. For any other plugin, the scope of the marketplace record that lists it. |

<!-- /fields -->

### Marketplace details

<!-- fields: marketplace-details -->

| Field path      | Type    | Presence | Meaning                                    |
| --------------- | ------- | -------- | ------------------------------------------ |
| `autoupdate`    | boolean | required | Whether marketplace autoupdate is enabled. |
| `lastUpdatedAt` | string  | optional | Recorded last-update timestamp.            |

<!-- /fields -->

### Marketplace info body

<!-- fields: marketplace-info-body -->

| Field path            | Type                                        | Presence | Meaning                                          |
| --------------------- | ------------------------------------------- | -------- | ------------------------------------------------ |
| `name`                | string                                      | required | Marketplace name.                                |
| `scope`               | Scope                                       | required | Marketplace scope.                               |
| `details`             | [Marketplace details](#marketplace-details) | required | Marketplace settings and timestamp.              |
| `source`              | [Marketplace source](#marketplace-source)   | required | Source selected by `sourceKind`.                 |
| `description`         | string                                      | optional | Marketplace description.                         |
| `version`             | string                                      | optional | Version of the catalog.                          |
| `owner`               | [Marketplace owner](#marketplace-owner)     | optional | Who maintains the marketplace.                   |
| `allowedMarketplaces` | string[]                                    | optional | Marketplace names allowed for dependency edges.  |
| `leftOutEntries`      | integer                                     | optional | Number of catalog entries without a usable name. |

<!-- /fields -->

### Marketplace source

Each source has exactly one branch. Branch-specific fields are absent from the other branches.

<!-- fields: marketplace-source -->

| Field path   | Type   | Presence    | Meaning                                                            |
| ------------ | ------ | ----------- | ------------------------------------------------------------------ |
| `sourceKind` | string | required    | `github`, `url`, or `path`.                                        |
| `owner`      | string | conditional | Required for `github`. Repository owner.                           |
| `repo`       | string | conditional | Required for `github`. Repository name.                            |
| `ref`        | string | optional    | Git ref for `github` or `url`. Absent for `path`.                  |
| `url`        | string | conditional | Required for `url`. Repository URL.                                |
| `absPath`    | string | conditional | Required for `path`. Absolute source path, deliberately preserved. |

<!-- /fields -->

### Marketplace owner

<!-- fields: marketplace-owner -->

| Field path | Type   | Presence | Meaning                                                                |
| ---------- | ------ | -------- | ---------------------------------------------------------------------- |
| `name`     | string | required | Name of the owner.                                                     |
| `email`    | string | optional | Email address on one plain line.                                       |
| `url`      | string | optional | Web address. Only `http` or `https` with no user name and no password. |

<!-- /fields -->

### Plugin info body

<!-- fields: plugin-info-body -->

| Field path           | Type                                        | Presence | Meaning                                     |
| -------------------- | ------------------------------------------- | -------- | ------------------------------------------- |
| `marketplaceName`    | string                                      | required | Marketplace from which the plugin was read. |
| `marketplaceScope`   | Scope                                       | required | Scope of that marketplace record.           |
| `marketplaceDetails` | [Marketplace details](#marketplace-details) | required | Marketplace settings and timestamp.         |
| `plugin`             | [Plugin info row](#plugin-info-row)         | required | Resolved or unresolved plugin information.  |

<!-- /fields -->

### Plugin info row

<!-- fields: plugin-info-row -->

| Field path           | Type                                              | Presence    | Meaning                                                                                                                                                                                                                                                                    |
| -------------------- | ------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`             | PluginInfoStatus                                  | required    | Plugin information state.                                                                                                                                                                                                                                                  |
| `name`               | string                                            | required    | Plugin name.                                                                                                                                                                                                                                                               |
| `id`                 | string                                            | required    | Qualified address, `<name>@<marketplaceName>`. A failed `marketplace info` row stands for the marketplace, so its id is the marketplace name alone.                                                                                                                        |
| `reasons`            | Reason[]                                          | required    | Resolved reasons. Empty means no reasons.                                                                                                                                                                                                                                  |
| `version`            | string                                            | optional    | Plugin version.                                                                                                                                                                                                                                                            |
| `scope`              | Scope                                             | optional    | Plugin installation scope.                                                                                                                                                                                                                                                 |
| `description`        | string                                            | optional    | Plugin description.                                                                                                                                                                                                                                                        |
| `displayName`        | string                                            | optional    | Display name, even when it matches the plugin name.                                                                                                                                                                                                                        |
| `author`             | [Plugin author](#plugin-author)                   | optional    | Who wrote the plugin.                                                                                                                                                                                                                                                      |
| `homepage`           | string                                            | optional    | Plugin homepage.                                                                                                                                                                                                                                                           |
| `repository`         | string                                            | optional    | Source repository.                                                                                                                                                                                                                                                         |
| `license`            | string                                            | optional    | Plugin license.                                                                                                                                                                                                                                                            |
| `keywords`           | string[]                                          | optional    | Plugin keywords.                                                                                                                                                                                                                                                           |
| `category`           | string                                            | optional    | Category in the catalog.                                                                                                                                                                                                                                                   |
| `tags`               | string[]                                          | optional    | Tags in the catalog.                                                                                                                                                                                                                                                       |
| `notes`              | string[]                                          | optional    | Ordered advisory lines about marketplace renames or removals, component files and fields of `plugin.json` that have no effect.                                                                                                                                             |
| `dependencies`       | string[]                                          | optional    | Dependency addresses with any version or SHA constraints, sorted by dependency name.                                                                                                                                                                                       |
| `options`            | [Plugin option](#plugin-option)[]                 | optional    | The options that the plugin declares, in the order of its manifest, and whether each one is set. Absent for a plugin that declares none, and for a record whose options do not parse.                                                                                      |
| `clone`              | [Clone note](#clone-note)                         | optional    | Transport of the GitHub clone that `info --fetch` ran for this row's scope.                                                                                                                                                                                                |
| `componentsResolved` | boolean                                           | required    | Selects the resolved (`true`) or unresolved (`false`) branch.                                                                                                                                                                                                              |
| `componentPrefix`    | string                                            | optional    | Prefix of component names when `componentsResolved` is true and the prefix differs from the plugin name.                                                                                                                                                                   |
| `components`         | [Components](#components)                         | conditional | Required when `componentsResolved` is `true`. Absent when it is `false`.                                                                                                                                                                                                   |
| `requires`           | [Companion requirement](#companion-requirement)[] | optional    | Companions (extensions or MCP implementations) the resolved components need, sorted by name. The MCP entry names `mcp` (either implementation runs every server), `pi-mcp-adapter`, or `builtin mcp`. Absent when none is needed and when `componentsResolved` is `false`. |

<!-- /fields -->

### Plugin author

<!-- fields: plugin-author -->

| Field path | Type   | Presence | Meaning               |
| ---------- | ------ | -------- | --------------------- |
| `name`     | string | required | Author name.          |
| `email`    | string | optional | Author email address. |
| `url`      | string | optional | Author website.       |

<!-- /fields -->

### Components

Component names are sorted alphabetically. A missing component field means that no entries of that type are supplied.

<!-- fields: components -->

| Field path  | Type                        | Presence | Meaning                                            |
| ----------- | --------------------------- | -------- | -------------------------------------------------- |
| `agents`    | string[]                    | optional | Agent names.                                       |
| `commands`  | string[]                    | optional | Command names.                                     |
| `hooks`     | [Hook entry](#hook-entry)[] | optional | Hook events and matchers.                          |
| `mcp`       | [MCP server](#mcp-server)[] | optional | MCP servers, sorted by their Claude Code name.     |
| `skills`    | string[]                    | optional | Skill names.                                       |
| `workflows` | string[]                    | optional | Admitted workflow names in `<plugin>:<name>` form. |

<!-- /fields -->

### MCP server

A server that a partial install leaves out has `unsupportedFeature` and no state. A server that the plugin writes can have its state and its variable names.

<!-- fields: mcp-server -->

| Field path           | Type            | Presence | Meaning                                                                                                                                                                                                                                       |
| -------------------- | --------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`               | string          | required | Claude Code's name for the server, `plugin:<plugin>:<server>`, under every MCP implementation. `<plugin>` is the `name` in the plugin's `plugin.json`, or the name of the marketplace entry when the plugin has no `plugin.json` (D-CPL5-01). |
| `registeredName`     | string          | optional | Name the active MCP implementation registers the server under: `plugin_<plugin>_<server>_` under pi-mcp-adapter, `plugin_<plugin>_<server>` under Pi's built-in MCP. Absent with no active implementation.                                    |
| `unsupportedFeature` | string          | optional | Claude Code MCP feature that the active MCP implementation cannot run.                                                                                                                                                                        |
| `unsetVariables`     | string[]        | optional | Referenced environment variables that are not set. Names only.                                                                                                                                                                                |
| `withheldVariables`  | string[]        | optional | Credential variables written as empty values. Names only.                                                                                                                                                                                     |
| `status`             | McpServerStatus | optional | The active MCP implementation's last known state of a server that an install record lists.                                                                                                                                                    |

<!-- /fields -->

### Companion requirement

<!-- fields: companion-requirement -->

| Field path  | Type      | Presence | Meaning                                                                                                                                              |
| ----------- | --------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `companion` | Companion | required | Companion extension or MCP implementation that a component needs: `pi-subagents`, `pi-dynamic-workflows`, `mcp`, `pi-mcp-adapter`, or `builtin mcp`. |
| `missing`   | boolean   | required | Whether the companion was not loaded.                                                                                                                |

<!-- /fields -->

### Hook entry

The plain branch has `event` and an optional `matcher`. The lenient branch adds `kind` and `supported`.

<!-- fields: hook-entry -->

| Field path  | Type             | Presence    | Meaning                                                         |
| ----------- | ---------------- | ----------- | --------------------------------------------------------------- |
| `event`     | string           | required    | Hook event name.                                                |
| `matcher`   | string           | optional    | Hook matcher when specified.                                    |
| `kind`      | string `lenient` | conditional | Required in the lenient branch. Absent in the plain branch.     |
| `supported` | boolean          | conditional | Required in the lenient branch. Whether this hook is supported. |

<!-- /fields -->

### MCP config notice

`kind` selects the branch. Branch-specific fields are absent from the other branches. Notices name fields, variables, tools, and option keys, never their values.

<!-- fields: mcp-config-notice -->

| Field path    | Type     | Presence    | Meaning                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------- | -------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`        | string   | required    | McpConfigNoticeKind.                                                                                                                                                                                                                                                                                                                                                                                     |
| `scope`       | Scope    | required    | Scope of the config file, or of the plugin when the notice has no `file`.                                                                                                                                                                                                                                                                                                                                |
| `file`        | string   | conditional | `mcp-adapter.json`, or `mcp.json` for a `comments-dropped` notice from `reset`. Always absent in `agent-grant-left-out` and `agent-not-updated`. Absent in `variables-missing`, `credentials-blanked`, `tool-rules-unenforced`, and `option-blocked` for a server that has no entry in the file. Absent in `server-name-taken` when `holder` is `installation` or `other`. Required for the other kinds. |
| `plugin`      | string   | conditional | Required for every kind except `comments-dropped` and `left-unchanged`. Plugin that provides `server` or `agent`.                                                                                                                                                                                                                                                                                        |
| `server`      | string   | conditional | Required where `plugin` is, except for `agent-not-updated`. Name of the server in pi-mcp-adapter, which is the key of its entry when it has one. For `option-blocked`, the declared name of the server that is held back.                                                                                                                                                                                |
| `marketplace` | string   | conditional | Required for `option-blocked`: marketplace of `plugin`.                                                                                                                                                                                                                                                                                                                                                  |
| `fields`      | string[] | conditional | Required for `override-kept`, `tool-rules-unenforced`, and `entry-fields-dropped`. Field names, in their file order.                                                                                                                                                                                                                                                                                     |
| `names`       | string[] | conditional | Required for `variables-missing` and `credentials-blanked`: variable names. Required for `option-blocked`: option keys. Each in first-seen order.                                                                                                                                                                                                                                                        |
| `reason`      | string   | conditional | Required for `ca-file-removed`: McpCaFileRemovedReason, why the entry no longer holds the `caFile`. Required for `option-blocked`: McpOptionBlockedReason, why the server is held back.                                                                                                                                                                                                                  |
| `undeclared`  | string[] | optional    | For `option-blocked`: the keys of `names` that the plugin does not declare. Absent when there is none.                                                                                                                                                                                                                                                                                                   |
| `holder`      | string   | conditional | Required for `server-name-taken`: McpServerNameHolder, what uses the name.                                                                                                                                                                                                                                                                                                                               |
| `agent`       | string   | conditional | Required for `agent-grant-left-out` and `agent-not-updated`: name of the agent, such as `demo:runner`.                                                                                                                                                                                                                                                                                                   |
| `serverTool`  | string   | conditional | Required for `agent-grant-left-out`: the tool name that stands for all tools of `server` in the tools of an agent.                                                                                                                                                                                                                                                                                       |
| `tools`       | string[] | conditional | Required for `agent-grant-left-out`: the single tools of `server` that the agent's list names. Empty when the list grants the whole server and the agent denies a tool of it.                                                                                                                                                                                                                            |
| `starts`      | boolean  | conditional | Required for `agent-grant-left-out`: `false` when no tool of the agent's list is left, so pi-subagents refuses the agent.                                                                                                                                                                                                                                                                                |

<!-- /fields -->

### Background update plugin

<!-- fields: background-update-plugin -->

| Field path    | Type   | Presence | Meaning                              |
| ------------- | ------ | -------- | ------------------------------------ |
| `name`        | string | required | Plugin name, without `@marketplace`. |
| `marketplace` | string | required | Marketplace of the plugin.           |
| `scope`       | Scope  | required | Scope of the updated install.        |
| `fromVersion` | string | optional | Version the install moved from.      |
| `toVersion`   | string | required | Version the install moved to.        |

<!-- /fields -->

### Autoapply config file

<!-- fields: autoapply-config-file -->

| Field path | Type   | Presence | Meaning                                                              |
| ---------- | ------ | -------- | -------------------------------------------------------------------- |
| `scope`    | Scope  | required | Scope of the config file.                                            |
| `file`     | string | required | `claude-plugins.json` (base) or `claude-plugins.local.json` (local). |

<!-- /fields -->

### Autoapply file value

<!-- fields: autoapply-file-value -->

| Field path | Type    | Presence | Meaning                                                                 |
| ---------- | ------- | -------- | ----------------------------------------------------------------------- |
| `scope`    | Scope   | required | Scope of the config file.                                               |
| `file`     | string  | required | `claude-plugins.json` (base) or `claude-plugins.local.json` (local).    |
| `value`    | boolean | optional | The file's own `autoapply` value. Absent when the file does not set it. |

<!-- /fields -->

### Autoapply write

<!-- fields: autoapply-write -->

| Field path | Type    | Presence | Meaning                                                              |
| ---------- | ------- | -------- | -------------------------------------------------------------------- |
| `scope`    | Scope   | required | Scope of the config file the set wrote.                              |
| `file`     | string  | required | `claude-plugins.json` (base) or `claude-plugins.local.json` (local). |
| `value`    | boolean | required | The value the set wrote.                                             |

<!-- /fields -->

### Plugin option group

<!-- fields: plugin-option-group -->

| Field path | Type                                        | Presence | Meaning                                                           |
| ---------- | ------------------------------------------- | -------- | ----------------------------------------------------------------- |
| `plugin`   | string                                      | required | The plugin ID, `<plugin>@<marketplace>`.                          |
| `lists`    | [Plugin option list](#plugin-option-list)[] | required | Installations with the same source and declarations share a list. |

<!-- /fields -->

### Plugin option list

<!-- fields: plugin-option-list -->

| Field path | Type                              | Presence | Meaning                                                                                   |
| ---------- | --------------------------------- | -------- | ----------------------------------------------------------------------------------------- |
| `scopes`   | Scope[]                           | required | The scopes whose installation declares these options.                                     |
| `options`  | [Plugin option](#plugin-option)[] | required | The options in the order of the plugin's manifest. Empty for a plugin that declares none. |

<!-- /fields -->

### Plugin option

<!-- fields: plugin-option -->

| Field path  | Type    | Presence | Meaning                                                                                                                                                                                                                     |
| ----------- | ------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`       | string  | required | The key that `configure` takes.                                                                                                                                                                                             |
| `title`     | string  | required | The title as the plugin's author wrote it. It can be empty.                                                                                                                                                                 |
| `required`  | boolean | required | Whether the plugin marks the option as required.                                                                                                                                                                            |
| `sensitive` | boolean | required | Whether the plugin marks the option as sensitive. `configure` saves such an option in `claude-plugins.secrets.json`.                                                                                                        |
| `state`     | string  | required | `set`: the user saved a value that fits and is not empty. `not-set`: there is no such value, also when the option has a default. `not-usable`: the saved value does not fit. `unreadable`: the saved values cannot be read. |
| `reason`    | string  | optional | Why the saved value does not fit, or why the saved values cannot be read. Present only with `not-usable` and `unreadable`. It holds no value.                                                                               |

<!-- /fields -->

### Cause

Each hidden character except a line break appears as its Unicode code point.

<!-- fields: cause -->

| Field path   | Type     | Presence | Meaning                                                                                                                                                                                                                                                                                       |
| ------------ | -------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `causeChain` | string[] | required | The serialized cause, outermost first, with credentials and absolute paths redacted (D-SG-35). A git command failure yields up to three entries: its typed line, its remedy, and `git printed: <output>`. A `configure` row with refused options yields one entry for each reason (D-PO1-07). |
| `truncated`  | boolean  | required | Whether serialization stopped before the whole chain was included.                                                                                                                                                                                                                            |

<!-- /fields -->

### Rollback phase

<!-- fields: rollback-phase -->

| Field path | Type            | Presence | Meaning                                |
| ---------- | --------------- | -------- | -------------------------------------- |
| `phase`    | string          | required | Name of the incomplete rollback phase. |
| `cause`    | [Cause](#cause) | optional | Failure from that rollback phase.      |

<!-- /fields -->

### Clone note

A GitHub clone names the transport it used first. `retries` names each later attempt, in order. The text form shows the note as lines under its marketplace header or plugin row.

<!-- fields: clone-note -->

| Field path | Type          | Presence | Meaning                                                                                     |
| ---------- | ------------- | -------- | ------------------------------------------------------------------------------------------- |
| `note`     | CloneNoteKind | required | How the first attempt chose its transport.                                                  |
| `url`      | string        | required | URL of the first attempt, in github.com terms.                                              |
| `retries`  | string[]      | optional | URL of each later attempt, in order. Absent when one attempt ran.                           |
| `plugin`   | string        | optional | `<plugin>@<marketplace>` whose clone the note reports, when the row reports another plugin. |

<!-- /fields -->

### Component names

An `updated`, `reinstalled`, `installed` or `partially-installed` row includes this object only when the prefix changed. A `will update` row gives the planned prefixes from the installed record and the copy on disk. An update that changes only the prefix has equal `from` and `to` versions.

<!-- fields: component-names -->

| Field path | Type   | Presence | Meaning                                               |
| ---------- | ------ | -------- | ----------------------------------------------------- |
| `from`     | string | required | Previous component prefix without the trailing colon. |
| `to`       | string | required | New component prefix without the trailing colon.      |

<!-- /fields -->

### Tally

All counts are nonnegative integers. The failure and warning counts are always present when the tally exists.

<!-- fields: tally -->

| Field path | Type                            | Presence | Meaning                                |
| ---------- | ------------------------------- | -------- | -------------------------------------- |
| `label`    | string                          | required | Subject of the count, such as plugins. |
| `failures` | nonnegative integer             | required | Error rows.                            |
| `warnings` | nonnegative integer             | required | Warning rows.                          |
| `success`  | [Success tally](#success-tally) | optional | Successful operation count.            |

<!-- /fields -->

### Success tally

<!-- fields: success-tally -->

| Field path | Type                | Presence | Meaning                                                                                                                             |
| ---------- | ------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `count`    | nonnegative integer | required | Successful rows. In a `plugin-search` payload, it counts every match that the search found, also the matches that `omitted` counts. |
| `verb`     | string              | optional | Operation named by the successful count.                                                                                            |

<!-- /fields -->

### Unset options

Only `plugin install` gives these numbers, for the plugin that the user named. They also stand on the result for a plugin that is already installed: under its `failed` row, and under the `skipped` row of an install that only adds a declaration. An option is set when the user's `claude-plugins.json` or `claude-plugins.secrets.json` holds a value for it that fits and is not empty. A default alone sets no option. The same result says the numbers as a line in `advisories`.

<!-- fields: unset-options -->

| Field path | Type                | Presence | Meaning                                                                      |
| ---------- | ------------------- | -------- | ---------------------------------------------------------------------------- |
| `count`    | nonnegative integer | required | Declared options that are not set.                                           |
| `required` | nonnegative integer | required | Those of `count` that the plugin marks as required, also one with a default. |

<!-- /fields -->

### Retained workflow

<!-- fields: retained-workflow -->

| Field path      | Type                | Presence | Meaning                                      |
| --------------- | ------------------- | -------- | -------------------------------------------- |
| `name`          | string              | required | Name of the retained workflow staging entry. |
| `envelopeCount` | nonnegative integer | optional | Observed count of stored workflow envelopes. |

<!-- /fields -->

### Closed-set tokens

These are native wire values, including spaces and hyphens. They are not the labels produced by the text renderer. `Scope` is `user` or `project`.

`PluginStatus`: `installed`, `updated`, `reinstalled`, `uninstalled`, `available`, `unavailable`, `upgradable`, `failed`, `skipped`, `manual recovery`, `will install`, `will uninstall`, `will enable`, `will disable`, `will update`, `disabled`, `partially-installed`, `partially-upgradable`, `partially-available`, `remote`, `configured`.

`PluginInfoStatus`: `installed`, `available`, `remote`, `unavailable`, `partially-available`, `failed`, `partially-installed`, `disabled`.

`MarketplaceStatus`: `added`, `removed`, `updated`, `failed`, `autoupdate enabled`, `autoupdate disabled`, `skipped`, `will add`, `will remove`.

`RowHint`: `partial-install`, `partial-update`, `catalog-partial-update`, `stale-gate-update`, `enable`.

`CloneNoteKind`: `via-ssh` (`Cloning via SSH`), `via-https` (`Cloning via HTTPS`), `via-http` (`Cloning via HTTP`), `ssh-not-configured` (`SSH not configured, cloning via HTTPS`).

`Reason`: `up-to-date`, `not found`, `already installed`, `already added`, `not installed`, `not in manifest`, `invalid manifest`, `no longer installable`, `unsupported source`, `unsupported component`, `unsupported hooks`, `lsp`, `requires pi-subagents`, `requires pi-mcp-adapter`, `rollback partial`, `unreadable`, `unparseable`, `unreadable manifest`, `source mismatch`, `plugins remain`, `concurrently uninstalled`, `concurrently updated`, `stale clone`, `duplicate name`, `lock held`, `already autoupdate`, `already no autoupdate`, `already enabled`, `already disabled`, `permission denied`, `source missing`, `network unreachable`, `marketplace not added`, `marketplace not added to user scope`, `marketplace not added to project scope`, `orphan rewake`, `authentication required`, `dangling reference`, `malformed mcp`, `malformed skill`, `malformed command`, `installs disabled`, `marketplace in user scope`, `marketplace in project scope`, `data kept`, `no matching version`, `version conflict`, `constraint too complex`, `invalid version constraint`, `dependency marketplace not added`, `dependency cycle`, `dependency failed`, `dependency promoted`, `dependency pruned`, `dependency unsatisfied`, `dependency version unsatisfied`, `dependents unsatisfied`, `dependency current copy`, `dependency enabled`, `dependents remain`, `dependency installed`, `dependents constrain`, `cross-marketplace`, `stale workflow command`, `requires pi-dynamic-workflows`, `components now supported`, `unsupported mcp`, `marketplace in local layer only`, `marketplace in base layer only`, `plugin in local layer only`, `plugin in base layer only`, `already installed in base layer`, `already installed in local layer`, `still installed in base layer`, `still installed in local layer`, `disabled in local layer`, `enabled in local layer`, `network error`, `requires mcp`, `requires builtin mcp`, `git missing`, `hook type mismatch`, `hook matcher mismatch`, `workflow folder shared`, `workflow name taken`, `workflow kept`, `removed from marketplace`, `renamed`, `invalid options`, `requires config`.

`McpServerStatus`: `connected`, `cached, connects on first use`, `needs authentication`, `pending approval`, `disabled`, `not connected`, `failed`, `status unknown`, `not loaded`, `overridden by project scope`, `overridden by mcp.json`, `project not trusted`.

The `McpServerStatus` tokens depend on the MCP implementation that Pi runs. pi-mcp-adapter gives `connected`, `cached, connects on first use`, `needs authentication`, `pending approval`, `disabled`, `not connected`, `failed`, `status unknown`, `not loaded`, and `overridden by project scope`. Pi's built-in MCP gives `connected`, `disabled`, `not connected`, `not loaded`, `overridden by mcp.json`, `project not trusted`, and `overridden by project scope`. It also gives `status unknown` for a server whose state cannot be read, because Pi's MCP registry or tool list cannot be read. With no MCP implementation, every server has `status unknown`.

`Companion`: `pi-dynamic-workflows`, `pi-mcp-adapter`, `pi-subagents`, `mcp`, `builtin mcp`.

`McpConfigNoticeKind`: `comments-dropped`, `left-unchanged`, `override-kept`, `variables-missing`, `credentials-blanked`, `tool-rules-unenforced`, `ca-file-removed`, `entry-fields-dropped`, `server-name-taken`, `agent-grant-left-out`, `agent-not-updated`, `option-blocked`.

`McpCaFileRemovedReason`: `not-https`, `origin-changed`, `url-unresolved`, `entry-removed`.

`McpServerNameHolder`: `installation`, `user-file`, `project-file`, `other`.

`McpOptionBlockedReason`: `unreadable`, `refused`, `too-long`, `unset`, `home-path`.

## Limitations

Print mode uses Pi's silent `notify` behavior. Scripts that need plugin output must use `--mode json`. Plugin command severity does not determine Pi's process exit status. Pi can exit zero after a command reports an error. Independent CLI or runtime failures can still return nonzero. Check both the process status and the selected command's payloads.

In JSON and RPC mode, Pi streams the entries that `session_start` and `resources_discover` handlers append, before the output of the first command. RPC clients can also retrieve them with `get_entries`. To read one command's output, select its payloads by `origin`, as the examples above do.

RPC front-ends receive custom `claude-plugin` entries through the JSON strategy. They do not also receive the human `notify` text. Front-ends must render these entries.

A slash-command-only run does not create its initial session file until an assistant message exists. This applies even when persistence is enabled. The independent `--no-session` flag disables persistence altogether. An entry in session memory or the event stream therefore does not prove that Pi wrote a session file.

The [real-runtime tests](../test/e2e/pi-json-output.test.ts) run on the installed Pi and on the separate exact-floor fixture. Both runs check schema-valid command output, streamed startup entries, RPC retrieval, and slash-only persistence timing. These tests use fresh directories and no operator credentials.

Output delivery has four accepted limits:

- Each ordinary command append failure gets one direct recovery attempt on the same sink. Successful recovery permits later entries and a new recovery attempt for a later independent failure.
- The extension does not retry the business operation because output failed.
- Failed output does not undo completed changes or promise rollback. Earlier results and `needsReload` remain relevant.
- If the sink also rejects recovery, delivery closes. Sustained sink failure can leave no command outcome, even after work completed.

Invocation IDs correlate output for one command, including its nested work. They are not persistent user identifiers or cross-session tracking, and the extension sends no telemetry. If no known outcome arrives, the examples fail with `No command outcome received`. Prompts, diagnostics, silence, and a zero Pi exit status cannot establish success. Keep earlier payloads when a later failure arrives.
