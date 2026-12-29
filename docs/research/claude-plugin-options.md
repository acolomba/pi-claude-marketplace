# Claude Code plugin options -- evidence

This file records how Claude Code takes, stores, uses, and deletes the values of a plugin's `userConfig` options. The code in `extensions/pi-claude-marketplace/domain/option-values.ts`, `domain/user-config.ts`, `persistence/saved-options.ts`, `orchestrators/option-sync.ts`, and `orchestrators/plugin/configure.ts` follows it, with the divergences that the decisions D-PO1-01 to D-PO1-09 record.

## Source

- Claude Code version: 2.1.358, commit `f6d7097ae9a8`. The binary has 326460080 bytes and the sha256 `b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5`.
- Date probed: 2026-12-26.
- The method of `.agents/skills/claude-code-compat-research`. Each fact carries a tag:
  - `[docs]` is a page under `code.claude.com/docs/en/`, downloaded on 2026-12-26. Line numbers are those of the downloaded `.md` files: `cli-reference` (`plugins/cli-reference`), `components` (`plugins/components`), `manifest` (`plugins/manifest-reference`), `troubleshooting` (`plugins/troubleshooting`), `settings` (`settings-reference`), `errors`, `hooks`, `mcp`, `sub-agents`, and `changelog` (its newest entry is 2.1.358).
  - `[binary-read]` is a text constant in the binary. The binary holds no readable source, so a rule is never taken from it, only a text.
  - `[probe]` is a run of the binary in a sandbox: a network with loopback only, empty `/home` and `/root`, a clean environment, and a throwaway `HOME`. A run that needs a model turn used a dummy API key and a local stub that logs every request body: `claude -p "<prompt>" --output-format stream-json --verbose --include-hook-events --debug-file <file>`, or an interactive session in tmux. Hooks and stdio MCP servers were small scripts that log their arguments and their `CLAUDE_PLUGIN*` variables.
- Every statement without a tag in sections A to F is `[probe]`.
- Every secret in this file is a dummy.
- Claude Code's texts have an em dash where this file shows `--`, because the repository's dash fixer replaces the em dash.
- The interactive dialog (`/plugin configure` in the terminal) is in `claude-plugin-options-form.md`.
- Paths and names: `<home>` is the throwaway home, `<proj>` the project folder, and `<mp>` the marketplace folder (a `directory` source, so a plugin loads in place). `demo`, `ex`, and other names at `@mp` are probe plugins. In the tables, `<LF>` and `<CR>` stand for a line feed and a carriage return.

The sections:

- A: install with `--config`.
- B: `claude plugin configure`.
- C: storage.
- D: the use of a saved value in hooks, MCP servers, skills, commands, and agents, and when a changed value arrives.
- E: what uninstall, update, disable, and enable do to the values.
- F: other places.

## A. `claude plugin install <plugin>@<marketplace> --config KEY=VALUE`

A good run prints three lines on stdout and exits 0:

```text
Installing plugin "ex@mp"...✔ Successfully installed plugin: ex@mp (scope: user)
Configuration saved.
6 userConfig options not yet set -- run /plugin configure ex@mp in Claude Code, or pass --config KEY=VALUE.
```

A refused value does not stop the install. The refusal is on stdout too, and the exit code is still 0:

```text
Installing plugin "demo@mp"...✔ Successfully installed plugin: demo@mp (scope: user)
⚠ Installed, but --config not applied: --config num: "abc" is not a number
```

In that case nothing of the command is saved, and the "not yet set" line is missing.

`--help` describes the flag as: "Set a userConfig option declared in the plugin's manifest, or a bundled .mcpb server's own user_config field as `<server>.<key>=<value>` (a bare key works when only one bundled server declares it). Repeatable. Values are validated against the schema and stored via the same path as the interactive /plugin configure flow."

### A1. How a pair is read

Each item gives the arguments, an arrow, and the result:

- `str=a=b` → saves `"a=b"`: the split is at the first `=`
- `str` → refused: `--config expects KEY=VALUE, got "str". Use --config key=value (repeatable).`
- `=x` → refused, the same text with `got "=x"`
- `STR=x` (the option is `str`) → refused as undeclared: `--config key "STR" isn't declared in this plugin's userConfig. Known keys: str, str_req, … , tok_list.` Every declared key is listed, in manifest order, and a full stop ends the text
- `" str "=x` (blanks around the key) → refused as the undeclared key `" str "`: a key is not trimmed
- `str=a` and `str=b` → saves `"b"`. The last pair wins, with no message
- `list=a` and `list=b` (`multiple: true`) → saves the plain string `"b"`. The last pair wins here too. No array is built
- `list=a,b` (`multiple`) → saves the plain string `"a,b"`
- `list=["a","b"]` (`multiple`) → saves the plain string `["a","b"]`, not an array
- `"str= x "` → saves `"x"`: a value is trimmed, a no-break space and a BOM at its ends too. A tab or two blanks inside it stay
- `str=a<LF>b`, `str=a<CR><LF>b`, `str=a<CR>b` → saves `"a"`: the text from the first line end on is dropped with no message, for a secret too
- `str=<LF>a` → refused as empty
- `str=${user_config.num}`, `str=$ARGUMENTS` → saved as typed

So `--config` cannot save an array. An array gets into `settings.json` by a hand edit. (Whether the dialog writes one is not studied here.)

### A2. Conversion and checks

A value is trimmed first. Then:

**`number`**

Each item gives the typed text, an arrow, and what is saved:

- `3`, also with a blank on each side, `+3`, `3.`, `3.0`, `03` → `3`
- `007` → `7`
- `3.5`, `.5`, `0.1`, `3.10` → `3.5`, `0.5`, `0.1`, `3.1`
- `-3`, `-0` → `-3`, `0`
- `1e3`, `1E3`, `1e-3` → `1000`, `1000`, `0.001`
- `0x10`, `0b11`, `0o17` → `16`, `3`, `15`
- `9007199254740993` → `9007199254740992` (rounded, no message)
- `NaN`, `nan`, `Infinity`, `-Infinity`, `infinity`, `1e999`, `-0x10`, `0x`, `1e`, `1_000`, `1,5`, `1 000`, `3abc`, `abc`, `3n`, `٣`, `true`, `null`, `"3"` (typed with its quotes) → refused: `--config num: "NaN" is not a number`

Every row fits one rule: JavaScript's `Number()` of the trimmed text, and the result must be finite.

**`boolean`**

| Typed (any letter case)                                                                                            | Saved                                                                                |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `true`, `1`, `yes`, `on`                                                                                           | `true`                                                                               |
| `false`, `0`, `no`, `off`                                                                                          | `false`                                                                              |
| `y`, `n`, `t`, `f`, `01`, `1.0`, `2`, `-1`, `enabled`, `disabled`, `null`, `abc`, `"true"` (typed with its quotes) | refused: `--config bool: "y" is not a boolean (use true/false, 1/0, yes/no, on/off)` |

**`string` with `options`**: the trimmed value must equal one of the listed values, in the same letter case. `pick=c` and `pick=A` are refused: `--config validation failed: Pick must be one of: a, b`.

**`min` and `max`**: checked for a `number`. Both limits are allowed values. On a `string` they do nothing: they do not limit its length.

| Typed for `min: 1, max: 5` | Result                                                     |
| -------------------------- | ---------------------------------------------------------- |
| `1`, `5`                   | saved                                                      |
| `0`, `0.999`               | `--config validation failed: NumMinMax must be at least 1` |
| `6`, `5.5`                 | `--config validation failed: NumMinMax must be at most 5`  |

An option with only one limit gives the same texts.

**`directory` and `file`**: saved as typed, after the trim. The path is not checked (it need not exist, and a file is accepted for a `directory`), not made absolute, and `~` and `${HOME}` are not expanded.

**`multiple`**: the value is one text of the declared type. `num_list=3` saves `3`, `num_list=x` is refused as not a number, `bool_list=true` saves `true`, `dir_list=/x` saves `"/x"`.

**`sensitive`**: the same conversion and checks. The value is then stored as text in the secrets file (C2).

**A refusal repeats the typed value, also for a sensitive option**, when the conversion fails: `--config tok_num: "SECRET-DUMMY-2" is not a number`, `--config tok_bool: "maybe" is not a boolean (use true/false, 1/0, yes/no, on/off)`. A `validation failed` text does not repeat it. The conversion texts name the option by its key, and the `validation failed` texts name it by its title.

### A3. An empty value

`KEY=` and `KEY=` with only blanks are refused for every type, required or optional, with or without a default, sensitive or not:

```text
⚠ Installed, but --config not applied: --config str: value is empty. Omit the flag to leave "str" unset.
```

So `--config` can neither save an empty text nor remove a saved value.

### A4. Several pairs, one of them bad

All or nothing: one refused pair means that no pair of the command is saved, in the settings file or in the secrets file. The checks run in this order:

1. Each pair needs its `=`. The first pair without one is named.
2. Each key must be declared. Only the first undeclared key is named.
3. Each pair is converted, in the order typed. The first bad or empty value is named. A bad pair is refused even when a later pair of the same key would replace it (`num=abc` then `num=3`).
4. The limits and choices are checked for all pairs, and all faults are joined: `--config validation failed: NumMinMax must be at most 5; Pick must be one of: a, b; TokNum must be at most 5`.

### A5. No options, a dependency, and where options are declared

- No `userConfig`, or `userConfig: {}`: no "not yet set" line. With `--config a=1`: `⚠ Installed, but --config not applied: --config was given but plugin "none@mp" declares no userConfig options.`
- A key of a dependency is undeclared: `--config` reaches only the named plugin. The "not yet set" line counts only the named plugin's options. Nothing is said about the options of a dependency that the install brought in, not even about a required one.
- A plugin whose files do not load, already installed: `` ⚠ Installed, but --config not applied: --config was given but plugin "oneopt@mp" failed to load after install -- run `claude plugin list` to see why. ``
- **Only `plugin.json` counts when there is one.** The `userConfig` of the marketplace entry is ignored then, also when `plugin.json` has none or has `{}`: `--config` gives the "declares no userConfig options" text, and `configure` lists nothing. For a plugin with no `plugin.json`, the entry's `userConfig` is used in every place. Hooks and MCP servers written inside `plugin.json` are filled like those in their own files.
- An option declared under the key `__proto__` is silently absent. `constructor` is an ordinary key. Two keys that differ only in letter case are two options.

### A6. The result lines

The "not yet set" line has these forms, and it is missing when the count is 0:

```text
1 userConfig option not yet set -- run /plugin configure oneopt@mp in Claude Code, or pass --config KEY=VALUE.
1 userConfig option not yet set (1 required) -- run /plugin configure …
2 userConfig options not yet set -- run /plugin configure …
16 userConfig options not yet set (3 required) -- run /plugin configure …
```

**What counts as not yet set** (18 options in the manifest, 3 of them required, one value saved by hand for each row):

| Saved                                                                                                                                                                             | Count           | Listed by `configure` as |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------ |
| nothing                                                                                                                                                                           | 18 (3 required) | not set                  |
| a fitting value, `[]`, `["a",""]`, a plain string for a `multiple` option                                                                                                         | 17              | set                      |
| `""`                                                                                                                                                                              | 18              | not set                  |
| a value that does not fit: `5` or `["a"]` for a string, `"3"` or `"abc"` for a number, `9` with `max: 5`, `"true"` or `1` for a boolean, `"zz"` for a choice, `5` for a directory | 18              | **set**                  |
| a value for a required option, with or without a default                                                                                                                          | 17 (2 required) | set                      |
| a secret with any text that is not empty, also `"x"` for a number                                                                                                                 | 17              | set                      |
| a secret's value in `settings.json`                                                                                                                                               | 17              | set                      |
| an undeclared key                                                                                                                                                                 | 18              | not listed               |

So **an option with a declared default counts as not yet set**, and a required option with a default counts as required and not yet set. A value saved before the plugin was ever installed counts as set.

`--json` prints one line on stdout, exit 0:

```text
{"command":"install","outcome":"ok","plugin":"demo@mp","pluginId":"demo@mp","scope":"user","message":"Successfully installed plugin: demo@mp (scope: user)\n9 userConfig options not yet set (2 required) -- run /plugin configure demo@mp in Claude Code, or pass --config KEY=VALUE.","unsetOptionCount":9}
```

With `--config` the object also has `"configApplied":true`. After a refusal it has `"configApplied":false` and no `unsetOptionCount`, `outcome` stays `ok`, and `message` holds the `⚠ Installed, but --config not applied: …` line.

### A7. `--scope project` and `--scope local`

The project's `.claude/settings.json` (or `settings.local.json`) gets `enabledPlugins` only. **The values go to the user's `<home>/.claude/settings.json`, and the secrets to the user's secrets file**, as for user scope. The first line ends with `(scope: project)` or `(scope: local)`. A session in that project uses these values.

### A8. An installed plugin

Each item gives the command, an arrow, and what it does with options:

- `install` again with `--config` → `Installing plugin "mixed@mp"...✔ Plugin "mixed@mp" is already installed (scope: user) -- it loads in place from <mp>/plugins/mixed, so edits there take effect at the next session start or /reload-plugins`, then `Configuration saved.` The new values are merged with the saved ones. Exit 0
- `install` again without `--config` → the same first line, then the "not yet set" line
- `install` of a disabled plugin → enables it and saves the values
- `enable`, `disable`, `update`, `marketplace update` → print nothing about options, and keep every value and secret. An update that adds a required option says nothing about it

One value that does not fit does not block a later save of another option.

### A9. A manifest rule met on the way

An option with `options` needs a default among them or `required: true`. Otherwise the plugin does not install. Exit 1, on stderr: `✘ Failed to install plugin "demo@mp": Plugin temp_local_<n> has an invalid manifest file at <home>/.claude/plugins/cache/temp_local_<n>/.claude-plugin/plugin.json.`, a blank line, and `Validation errors: userConfig.pick_nodef.default: a field with options needs a default among them, or required: true`. Section F has the other manifest rules.

## B. `claude plugin configure <plugin>@<marketplace>`

The command line has no `KEY=VALUE` form. Its options are `--json`, `--values-stdin`, and `--help` (`[docs]` cli-reference:415-440, the same in `--help`).

### B1. The list

Exit 0, on stdout. In this plugin `depth` has the default 3, `mode` has the default `fast`, `tags` is `multiple`, and `note` was saved as `""`:

```text
Options for ex (ex@mp):
  ❯ url -- Server URL (required, set)
  ❯ depth -- Depth (optional, not set)
  ❯ tags -- Tags (optional, set)
  ❯ mode -- Mode (optional, not set)
  ❯ note -- Note (optional, not set)
  ❯ debug -- Debug (optional, not set)
  ❯ dir -- Work folder (optional, not set)
  ❯ token -- API token (required, sensitive, set)
  ❯ pin -- Pin (optional, sensitive, not set)

Set values with /plugin configure <plugin> in Claude Code, or pipe a JSON object to `claude plugin configure <plugin> --values-stdin`.
```

`<plugin>` in the last line is printed as it stands here. The order is that of the manifest. The list shows no value, no default, and no type. An option with a default and no saved value is `not set`. A value saved as `""` is `not set`.

`--json` prints an object with `pluginId`, `displayName`, `schema` (the declared options), `inputs`, `choices`, `configured`, and `unconfigured`:

- `inputs` holds one text for each option: the saved value; `""` for an unset string, number, directory, or file, also when a default is declared; `"true"` or `"false"` for a boolean, from the saved value, else the default, else `"false"`; the saved choice, else the default, else the first choice. A sensitive option is always `""` (`"false"` for a boolean).
- `choices` holds the values of each option with `options`, and `["true","false"]` for each boolean.
- `configured` is what the list calls `set`. `unconfigured` is what A6 counts, so an option whose saved value does not fit is in both.

### B2. Other plugins

Each item gives the case, an arrow, and the output:

- no `userConfig`, or `{}` → stdout `none (none@mp) has no options to set.`, exit 0. `--json` gives the object with empty members
- not installed, unknown marketplace, a bare name, another letter case, an empty name → stderr `` No installed plugin has the id "nosuch@mp". Use its full id (name@marketplace), as `claude plugin list` shows it. ``, exit 1. The same with `--json` or `--values-stdin`, and nothing on stdout
- no argument → stderr `error: missing required argument 'plugin'`, exit 1
- a disabled plugin → works like an enabled one, for the list and for a save
- a plugin installed in project or local scope only → found only when the command runs in that project's folder
- a plugin whose files do not load → the `No installed plugin has the id …` text

### B3. `--values-stdin`: what is accepted

The input is one JSON object, and **every value must be a JSON string**. Options that are left out keep their values. A good save prints `Configuration saved. Restart Claude Code to apply it.` on stdout and exits 0, also when the value was already saved.

The conversion is that of A2: `"3"`, `" 3 "`, and `"3.0"` save `3`, `"0x10"` saves `16`, `"1e3"` saves `1000`, `"yes"`, `"TRUE"`, and `" on "` save `true`, `" x "` saves `"x"`, `" b "` is the choice `b`, and a path is saved as typed. For a `multiple` option, `"a,b"` and the text of a JSON array are saved as plain strings. With a repeated JSON key, the last one wins.

Refusals go to stderr, exit 1, and save nothing:

Each item gives the input, an arrow, and the text on stderr:

- `{"num":"abc"}`, also `"NaN"`, `"Infinity"`, `"1e999"` → `Failed to save configuration: Num: It takes a number.`

- `{"num_mm":"9"}` or `{"num_mm":"abc"}` with `min: 1, max: 5` → `Failed to save configuration: NumMinMax: It takes a number between 1 and 5.`

- only `min: 2` / only `max: 9` → `… It takes a number between 2 and ∞.` / `… It takes a number between -∞ and 9.`

- `{"bool":"maybe"}` → `Failed to save configuration: Bool must be true or false (or 1/0, yes/no, on/off).`

- `{"str":"a\nb"}`, also `\r`, a line end at the end, and a secret → `Failed to save configuration: Str must be a single line.`

- `{"pick":"c"}` → `Failed to save configuration: Pick must be one of: a, b`

- `{"str_req":""}` for a required option that has a saved value → `Failed to save configuration: StrReq is required but not provided`

- `{"nokey":"x"}` → `Failed to save configuration: This plugin has no option "nokey". Known options: str, …, tok_list.`

- `{"nokey":"x","other":"y"}` → `Failed to save configuration: This plugin has no options "nokey", "other". Known options: …`

- a key for a plugin with no options → `Failed to save configuration: This plugin has no option "a".`

- a value of 65537 characters (65536 are accepted) → `Failed to save configuration: Str is too long (over 64 KB).`

- a value that is a number, `true`, `null`, an array, or an object; an empty input; `[]`; `"x"`; text that is not JSON; a BOM at the start → `The input on stdin isn't a JSON object of strings. Example: claude plugin configure <plugin> --values-stdin < values.json`

- more than 256 KB → `The input on stdin is over the 256 KB limit.`

- stdin is a terminal → `No option values were piped in. Example: claude plugin configure <plugin> --values-stdin < values.json`

- One bad value next to a good one saves nothing. Unknown keys are checked first and are all named. After that, only the first bad option is named.

- **No text of `configure` repeats the typed value.** All of them name the option by its title, except the text for an unknown key.

- `{}` gives `No configuration changes.` on stdout and exit 0.

With `--json`, a save prints `{"pluginId":…,"displayName":…,"saved":["str"],"unconfigured":[…]}`. A refusal prints `{"pluginId":…,"displayName":…,"refused":{"option":"num","message":"Num: It takes a number."}}` on stdout and the text above on stderr, exit 1. For an unknown key, `refused` has only `message`. For an input that is not a JSON object of strings, stdout stays empty.

### B4. An empty string in `--values-stdin`

| Option                                               | A value is saved                               | No value is saved                                 |
| ---------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------- |
| optional string, choice, `multiple`, directory, file | saves `""`                                     | `No configuration changes.`                       |
| optional number or boolean                           | `No configuration changes.`, the value stays   | `No configuration changes.`                       |
| required, of any type                                | refused: `StrReq is required but not provided` | the same refusal, also when a default is declared |
| optional secret                                      | `No configuration changes.`, the secret stays  | `No configuration changes.`                       |
| required secret                                      | `No configuration changes.`, the secret stays  | refused: `TokReq is required but not provided`    |

A text of blanks acts like `""`. A required option that is left out never stops a save of another option. An option with a saved `""` counts as not set, but the empty text is used (section D).

**No shell command removes a saved value.** `""` replaces a text option's value by an empty text. A number, a boolean, and a secret can only be replaced by another value. The key itself goes away by a hand edit or by an uninstall (section E).

## C. Storage

### C1. `settings.json`

Values that are not sensitive are in the user's `<home>/.claude/settings.json` (mode 644, two blanks of indent). This is the entry after `--config url=https://a.example --config depth=3.0 --config tags=a,b --config mode=full --config note=hi --config debug=yes --config dir='~/work' --config token=SECRET-DUMMY-1 --config pin=7`, and then `{"note":""}` through `--values-stdin`:

```json
{
  "pluginConfigs": {
    "ex@mp": {
      "options": {
        "url": "https://a.example",
        "depth": 3,
        "tags": "a,b",
        "mode": "full",
        "note": "",
        "debug": true,
        "dir": "~/work"
      }
    }
  }
}
```

A `string`, `directory`, or `file` is a JSON string, a `number` a JSON number, a `boolean` `true` or `false`. A `multiple` option is a plain string after `--config` or `--values-stdin`; an array of strings is accepted from a hand edit. `[docs]` settings:4595-4619: an option's value is "a string, number, Boolean, or array of strings", and an entry can also have `mcpServers` with the values of bundled servers.

A save keeps the other keys of the file, the other plugins, and the undeclared keys of the same plugin.

### C2. The secrets file

Where there is no keychain, secrets are in `<home>/.claude/.credentials.json`, mode 600:

```json
{"pluginSecrets":{"ex@mp":{"token":"SECRET-DUMMY-1","pin":"7"}}}
```

- Every secret is a text: the number 7 is `"7"`, the boolean yes is `"true"`.
- A plugin with only secrets set has no `pluginConfigs` entry. Nothing in `settings.json` says that a secret exists.
- A save keeps the file's other keys and other plugins, and sets mode 600 on a file that had 644.
- A save into a file that is not a JSON object (broken JSON, `[]`) replaces the whole file with a new one, with no message.
- When the file cannot be written (a folder in its place): `Failed to save configuration: Failed to save sensitive plugin options for demo@mp to secure storage`, exit 1, and the values that are not sensitive are not saved either.
- Secrets are written first. When the settings file then cannot be saved, the command fails, but the new secret stays saved.
- `[docs]` settings:4595-4619: on macOS the Keychain, and this file when the Keychain refuses the write.

### C3. Which settings files count

Proved with a hook that logs its environment, the same option set in every file:

| Files with a value                                                   | What the hook got                                                                 |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| user, project `.claude/settings.json`, `.claude/settings.local.json` | the user's value                                                                  |
| the same and `--settings <file>`                                     | the value of `--settings`. The merge is per option: the user's other options stay |
| only project and local                                               | nothing: no variable                                                              |
| only `--settings` (a file or inline JSON)                            | the value of `--settings`                                                         |

No text says that a project entry was ignored. `configure` reads the user file and `--settings`, not the project's files. `[docs]` settings:4619: project and local entries are ignored "because it substitutes these values into plugin hook, MCP, and LSP configurations, and a cloned repository must not be able to supply them". Managed settings also count `[docs]` settings:173, changelog:10667 (2.1.207).

### C4. A saved value that does not fit the schema

**A saved value is not checked again when it is used.** Hand edits of one option at a time:

| Saved value                                                                       | Hook variable and exec-form reference | MCP server                  | Skill content     | `configure`   |
| --------------------------------------------------------------------------------- | ------------------------------------- | --------------------------- | ----------------- | ------------- |
| string: `5`, `true`, `["a","b"]`                                                  | `5`, `true`, `a,b`                    | the same                    | the same          | set           |
| number: `"3"`, `"abc"`, `true`, `["a"]`                                           | the saved value as text               | the same                    | the same          | set           |
| number with `min: 1, max: 5`: `9`, `0`, `"3"`                                     | `9`, `0`, `3`                         | the same                    | the same          | set           |
| number with a default: `"abc"`                                                    | `abc`; the default is not used        | the same                    | the same          | set           |
| boolean: `"true"`, `1`, `"yes"`, `"abc"`                                          | the saved value as text               | the same                    | the same          | set           |
| choice with the default `a`: `"zz"`, `3`, `["a","zz"]`                            | `zz`, `3`, `a,zz`                     | **`a`, the default**        | `zz`, `3`, `a,zz` | set           |
| choice with the default `a`: `""`                                                 | empty text                            | **`a`, the default**        | empty text        | not set       |
| required choice with no default: `"zz"` or `""`                                   | the saved value                       | **the server is dropped**   | the saved value   | set / not set |
| `multiple`: `3`, `[]`, `["a",""]`                                                 | `3`, empty text, `a,`                 | the same                    | the same          | set           |
| directory: `5`                                                                    | `5`                                   | the same                    | the same          | set           |
| `""` for a string, number, or boolean, required or not, with or without a default | empty text                            | empty text; the server runs | empty text        | not set       |
| a key that the manifest does not declare                                          | **filled and exported**               | filled                      | filled            | not listed    |

Only the choice option has a line in the debug log: `[WARN] plugin option pick holds a value that is not one of a, b; it reads as unset`. Nothing else is said about any of these values, except that they count as not yet set (A6).

A value that the settings schema refuses is another case. `null`, an object, or an array with an item that is not a string makes the **whole user settings file** invalid, and so does a `pluginConfigs`, a plugin entry, or an `options` that is a string, an array, or `null`. It does not matter whose entry it is:

- Claude Code ignores every setting in the file. The plugins that it enables are off: no hook, no MCP server, no skill.
- With `-p` nothing is printed. The debug log has `[ERROR] Invalid setting skipped without dialog (automated session): <home>/.claude/settings.json: pluginConfigs.demo@mp: Invalid input`.
- An interactive start shows a dialog, `Settings Error`, with the path, `pluginConfigs.demo@mp: Invalid input`, `Files with errors are skipped entirely, not just the invalid settings.`, and the choices `Fix with Claude`, `Exit and fix manually`, and `Continue without these settings`.
- `claude plugin list` shows the plugin as `Status: ✘ disabled`, and `configure` says `No installed plugin has the id …`. `claude doctor` names the fault: `Invalid settings - <path of the file> › pluginConfigs.other@mp: Invalid input`.
- No session rewrites the file.

A save into such a file, with the plugin still enabled by the project's settings:

Each item gives the state of the user settings file, an arrow, and what `configure --values-stdin` does:

- this plugin's option is `null`, and the save sets that option → saved; the file is valid again, and the other values stay
- another plugin's entry is invalid → `Configuration saved. Restart Claude Code to apply it.`, exit 0. The value is in the file, but the file is still ignored, and nothing says so. `install --config` does say it: `⚠ <home>/.claude/settings.json does not load (its "pluginConfigs.other@mp" is not valid), so Claude Code ignores the whole file, including anything this command wrote there. Fix the file, then run this command again if its change is missing. If a newer Claude Code wrote the file, update Claude Code instead.`
- `pluginConfigs` or this plugin's `options` is a string → saved: the string is replaced by a new object
- this plugin's entry is an array → says `Configuration saved.`, but nothing is saved
- not JSON → `Failed to save configuration: Failed to save plugin options for demo@mp: Invalid JSON syntax in settings file at <home>/.claude/settings.json`, exit 1, the file is unchanged. `install --config` prints the same reason after `⚠ Installed, but --config not applied:`

Shapes that are ignored without a message: an entry `{}`, `options: {}`, an extra key beside `options`, an entry without `options` (`{"demo@mp":{"s":"v"}}`), and an id without its marketplace or in another letter case.

The secrets file, edited by hand:

| Content                                                                 | Effect                                                                       |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| broken JSON, an empty file, `[]`, `pluginSecrets` as a string or `null` | no secret is set; no message and no debug line                               |
| `5`, `true`, `null`, an array, an object as a value                     | the texts `5`, `true`, `null`, the items joined by commas, `[object Object]` |
| a number secret with a text that is no number or is out of its limits   | used as it is                                                                |
| `""`                                                                    | an empty text, listed as not set                                             |

### C5. An option whose `sensitive` flag changed after the save

| State                                                   | Hook               | MCP                | Content              | `configure`                     |
| ------------------------------------------------------- | ------------------ | ------------------ | -------------------- | ------------------------------- |
| now sensitive, the old value is in `settings.json` only | the old value      | the old value      | the placeholder text | set                             |
| now sensitive, a value in both files                    | the secrets file's | the secrets file's | the placeholder      | set                             |
| no longer sensitive, a value in the secrets file only   | the secrets file's | the secrets file's | the placeholder      | set, input `""`                 |
| no longer sensitive, a value in both files              | the secrets file's | the secrets file's | the placeholder      | set, input from `settings.json` |

So **a value in the secrets file always wins and is always treated as a secret, and a value in `settings.json` is used for a sensitive option too**. No message says so. A new save of that option repairs the state: it writes the value to the right file and removes the key from the other one. A save of another option changes neither file for this one.

## D. Use of a saved value

### D1. Hooks

Each item gives the saved value, an arrow, and the text of `CLAUDE_PLUGIN_OPTION_<KEY>` and of `${user_config.KEY}` in exec form:

- `"hello"` → `hello`

- `3.5`, `0` → `3.5`, `0`

- `true`, `false` → `true`, `false`

- `["a","b,c"]` → `a,b,c`: the items joined by a comma, nothing quoted or escaped

- `[]`, `""` → an empty text; the variable is there

- `"~/x"` for a directory → `~/x`

- a secret → the secret in plain text

- nothing, and no default → **no variable**; a reference refuses the hook

- nothing, and a declared default → **no variable**; a reference refuses the hook. A hook never gets the declared default

- `<KEY>` is the key in upper case: `camelCase` gives `CAMELCASE`. In a saved key that the manifest cannot declare, every character except ASCII letters, digits, and `_` becomes `_` first: `a-b` and `a.b` give `A_B`, `x y` gives `X_Y`. A reference such as `${user_config.a-b}` finds such a key too.

- When two saved keys give one variable (`ab`, `AB`), the hook gets the value of the one that is later in `settings.json`. When one of them is a secret, the hook gets the secret, in either letter case. The exec-form references stay apart.

- A hook gets the options of its own plugin only. The hooks of two plugins with a saved `val` each saw their own value, and the secret of a third plugin was in neither environment.

- A reference can stand inside a longer text (`pre-${user_config.KEY}-post`), and an argument can hold several.

Which hook fields are filled:

Each item gives the field, an arrow, and what happens to `${user_config.KEY}` in it:

- `command` in exec form (the hook has `args`) → filled
- each item of `args` → filled
- `command` in shell form → the hook is refused
- `matcher` (measured on `SessionStart` and `PreToolUse`), `if` → not filled: they are compared as written, so the hook does not run
- `statusMessage` → not filled: the reference is shown
- `url` and `headers` of an `http` hook → not filled: the request went to `/hook/$%7Buser_config.val%7D`, with `${user_config.val}` as the header's text
- `prompt` of a `prompt` hook → not filled: the model gets the reference as text
- `prompt` of an `agent` hook → not filled
- `input` of an `mcp_tool` hook → replaced by an empty text: `${…}` there reads the event's JSON, which has no `user_config`
- `server` of an `mcp_tool` hook → not filled: the hook fails with `MCP server '${user_config.srv}' not connected`, exit code 1, and does not block
- `tool` of an `mcp_tool` hook → not filled: the server is asked for a tool named `${user_config.tool}`

An `http` header with `$CLAUDE_PLUGIN_OPTION_VAL`, with that name in `allowedEnvVars`, gets an empty text: the option variables exist only in the process of a `command` hook. A prompt text with `$CLAUDE_PLUGIN_OPTION_VAL` keeps it as text.

A reference to an option with no saved value, or to an undeclared key, stops only that hook, before its process starts. The result is an error that does not block, also on `PreToolUse` (the tool ran). Its exit code is 1, and its text is:

```text
Failed to run: Plugin option "s_unset" isn't set. Open /plugin manage to configure it, or check that the plugin's userConfig schema declares "s_unset".
```

The debug log has `[ERROR] Hook failed to run (SessionStart:startup): Plugin option "s_unset" isn't set. …`. An interactive session shows the line `UserPromptSubmit hook failed` with the same text under it. The other hooks run.

A shell-form command with a reference is refused, whether a value is saved or not:

```text
Failed to run: Hook from plugin demo@mp references ${user_config.*} in a shell-form command. The substituted value would be re-parsed by the shell. Use exec form instead -- {"command": "<executable>", "args": ["${user_config.KEY}", ...]} -- or read $CLAUDE_PLUGIN_OPTION_<KEY> from the hook's environment. Command: <command>
```

A shell-form command that reads `$CLAUDE_PLUGIN_OPTION_S_SET` works.

A plugin that declares **no** `userConfig`: a saved `pluginConfigs` entry still reaches its hooks (variable and reference). With no entry, a reference gives the "isn't set" text.

Hooks in the frontmatter of a skill get no option at all: see D3.

### D2. MCP servers

The texts are those of D1. They are filled in `command`, `args`, `env`, `url`, and `headers`.

| Option                                | What the server gets                                                   |
| ------------------------------------- | ---------------------------------------------------------------------- |
| saved                                 | the value as text; a secret in plain text                              |
| not set, a default is declared        | **the default** (`["x","y"]` gives `x,y`), also for a sensitive option |
| not set, optional, no default         | **an empty text**                                                      |
| not set, required, no default         | the server is dropped                                                  |
| an undeclared key with no saved value | the server is dropped                                                  |

- The process of a stdio server has `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA`, but **no `CLAUDE_PLUGIN_OPTION_*` variable**.
- A dropped server is missing from the session's server list, from `/mcp`, and from `claude mcp list`. The plugin's other servers run. `claude plugin list` shows nothing. The debug log has `[ERROR] Plugin MCP server error - generic-error: Plugin option "need" isn't set. Open /plugin manage to configure it, or check that the plugin's userConfig schema declares "need".` The `/plugin` screen shows the same text under the plugin (`✘ demo  Plugin  1 error · mp`) and in its Errors tab. It was there after a `/reload-plugins`, but in only one of six sessions without one.
- `url` with an optional option that is not set, so an empty URL: the server stays in the list with the status `failed` and `URL is unset or invalid -- open /plugin manage and configure demo options`.
- `headersHelper` with a reference: the server fails with `headersHelper for MCP server 'helper' references ${user_config.*}. The substituted value would be passed to a shell; read the value inside the helper script instead (e.g. from an env var set in the server's "env" block).`
- A plugin that declares no `userConfig`: nothing is filled. The server gets the text `${user_config.val}`, also when a `pluginConfigs` entry holds that key. With `userConfig: {}` the pass runs, so a server with a reference is dropped.

**A saved value or a default is read a second time for `${VAR}`**, by the pass that fills environment variables:

Each item gives the saved value, an arrow, and what the server got:

- `${HOME}` → the user's home folder: the variable is expanded
- `${NOPE:-fallback}` → `fallback`
- `${NOPE}` (not set) → `${NOPE}` as text, with `[WARN] Missing environment variables in plugin MCP config: NOPE` in the debug log. The server still connects
- `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PROJECT_DIR}`, `${user_config.x}` → the text as saved
- `$HOME`, `$1`, `$ARGUMENTS` → the text as saved

**`claude mcp list` and `claude mcp get` print secrets.** The list shows the filled command line and URL (`… o_tok_set SECRET-DUMMY-1 …`, `http://127.0.0.1:18080/mcp/u?k=SECRET-DUMMY-1 (HTTP) - …`), and `get` also shows the filled headers (`X-Tok: Bearer SECRET-DUMMY-1`). Only the error part of a line is redacted (`?k=REDACTED`). `claude plugin list --json` prints the references, not the values, and the `/mcp` screen of a stdio server shows no command line. No debug log (161 files), no request to the model, and no session transcript held a dummy secret.

### D3. Skills, commands, and agents

The same for a typed skill, a typed command, a skill that the model starts, and a plugin agent's prompt:

| Option                                                 | Text in the content                                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| saved                                                  | the value as text, as in D1; `""` gives an empty text, also over a default                                 |
| not set, a default is declared                         | **the default**                                                                                            |
| not set, no default, required or not                   | the reference stays as it is: `${user_config.KEY}`                                                         |
| undeclared, nothing saved                              | the reference stays as it is                                                                               |
| sensitive: saved, not set, required, or with a default | `[sensitive option 'tok_set' not available in skill content]`, the same words in a command and in an agent |

`${user_config. s_set }` (blanks) and another letter case stay as they are. Nothing is logged for a reference that stays. A plugin that declares no `userConfig` keeps every reference, also when a `pluginConfigs` entry holds the key.

**What happens to a saved value that holds other syntax** (a skill and a command gave the same results):

Each item gives the text in the saved value, an arrow, and the result:

- `$ARGUMENTS`, `$1`, `$0`, `$ARGUMENTS[0]`, a named argument → plain text

- `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_EFFORT}` → plain text

- `$HOME`, `${HOME}`, `${user_config.x}`, `$&`, `$$` → plain text

- `` !`echo ran` `` → does not run, but **the text is changed**: `` \! `echo ran` ``

- `and !x` → `and \!x`: a `!` at the start or after a blank gets a backslash. `wow!` stays

- `` a!`b` `` → `` a! `b` ``: a blank goes between `!` and a backtick

- `@note.txt` at the start of a line or after a blank → **the file is attached** to the message, and the text stays. `F<@note.txt>` attaches nothing

- A declared default that holds `${HOME}`, `$ARGUMENTS`, and `` !`echo x` `` gave the same results as a saved value.

- A template that writes `@${user_config.KEY}` attaches the file that the value names.

- **A template's own shell command gets the value raw.** With `` !`echo got-${user_config.KEY}` `` in the skill, the value `x; echo injected` ran both commands, and `$HOME` was expanded by the shell. A value with `$(…)` or a line break stopped the skill with `Shell command permission check failed for pattern …`, and a value with a quote with `Shell command failed for pattern …`. A sensitive option puts its placeholder text into the command. The same holds for a shell block (three backticks and `!`).

- The shell commands of a skill do not have the `CLAUDE_PLUGIN_OPTION_*` variables.

**The order of the passes**, shown by typed arguments that hold each syntax: arguments, then `${CLAUDE_*}`, then `${user_config.*}`, then shell commands, then `@file`. So a reference or an `@file` in the arguments that the user types is filled too. A `` !`…` `` in the arguments does not run. An agent's prompt has only the `${CLAUDE_*}` and option passes, and a saved value goes into it unchanged (no backslash).

**No frontmatter field is filled.** Each was tested beside a literal value that worked:

- Skill and command: `name`, `description`, `when_to_use`, `argument-hint`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `disable-model-invocation`, `context`, `agent`. The `/` menu and the model's skill list show the reference as text.
- Agent: `description`, `tools`, `disallowedTools`, `model`, `skills`. (`initialPrompt` is ignored for a plugin's agent, `[docs]` sub-agents:317.)
- Hooks in a skill's frontmatter: the process gets `${user_config.v_plain}` as text and has no `CLAUDE_PLUGIN_OPTION_*` variable. The shell form is not refused; the shell reports `Bad substitution`.

A plugin's **workflow script** is not filled either: an agent of the workflow got `${user_config.val}` and `${CLAUDE_PLUGIN_ROOT}` as text.

### D4. When a changed value arrives

| Change during an open session                                                               | Hooks and content                        | MCP server                                                                             |
| ------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------- |
| a hand edit of either file, or `claude plugin configure` in another process, with no reload | the old values, also after several turns | the old process                                                                        |
| then `/reload-plugins` in an interactive session                                            | the new values and secrets               | **restarts with the new values**. A server that was dropped for a missing value starts |
| then `/reload-plugins` in a session without a terminal (`-p`, stream-json)                  | the new values                           | not touched until the next session. The same `[docs]` cli-reference:971, mcp:835       |
| a new session                                                                               | the new values                           | the new values                                                                         |

- The reload prints `Reloaded: 1 plugin · 1 skill · 7 agents · 3 hooks · 1 plugin MCP server · 0 plugin LSP servers`. Without a terminal it leaves out the MCP part.
- A reload while a required value is missing counts the dropped server as if it had loaded and reports no error in that line.
- An interactive start says nothing about options that are not set.

### D5. A declared default that does not fit its option

The manifest accepts these defaults (section F). MCP servers and content use them as they are, with no message. Hooks get no default at all.

| Declared default                     | Text in the MCP server and in the content                            |
| ------------------------------------ | -------------------------------------------------------------------- |
| `"7"` for a number, `7` for a string | `7`                                                                  |
| `"true"` for a boolean               | `true`                                                               |
| `["a","b"]` without `multiple`       | `a,b`                                                                |
| `"a"` with `multiple`                | `a`                                                                  |
| `9` with `max: 5`                    | `9`                                                                  |
| `0`, `false`                         | `0`, `false`                                                         |
| `""`, `[]`                           | an empty text. With `""`, a required option does not drop its server |
| `"${user_config.other}"`             | the text as declared                                                 |

## E. Lifecycle

| Action                                                                                | Saved options                                                                    | Secrets | Output                                                                                                                                            |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uninstall`, the last installation                                                    | deleted                                                                          | deleted | `✔ Successfully uninstalled plugin: demo (scope: user)`. No word about options                                                                    |
| `uninstall --keep-data`, the last installation                                        | deleted                                                                          | deleted | the same line. Only the data folder stays                                                                                                         |
| `uninstall`, still installed in another scope or another project                      | kept                                                                             | kept    | the same line, no word that they were kept                                                                                                        |
| the last of these is uninstalled later                                                | deleted                                                                          | deleted | the same line                                                                                                                                     |
| `uninstall` while another project's record remains, but that project's folder is gone | kept                                                                             | kept    | the same line                                                                                                                                     |
| `uninstall` of a scope where it is not installed                                      | kept                                                                             | kept    | stderr `✘ Failed to uninstall plugin "demo@mp": Plugin "demo@mp" is installed in user scope, not project. Use --scope user to uninstall.`, exit 1 |
| `uninstall --prune -y`, or `prune -y` later                                           | those of the removed dependency are deleted                                      | deleted | `Removed 1 auto-installed plugin: dep`                                                                                                            |
| `disable`, `enable`, `update`, `marketplace update`                                   | kept                                                                             | kept    | nothing about options                                                                                                                             |
| `marketplace remove`                                                                  | those of its plugins are deleted, also when another project still has the plugin | deleted | below                                                                                                                                             |
| `marketplace remove --scope project`, still declared in user scope                    | kept                                                                             | kept    | `✔ Successfully removed marketplace: mp (from project settings)`                                                                                  |

- An uninstall leaves `"pluginConfigs": {}` and `{}` in the secrets file when nothing else is there. It keeps the entries of other plugins and the file's other keys.
- An update that drops an option keeps the old value under its key. That value still reaches the hooks (C4). An update that changes an option's type keeps the old value, and it is used as it is.
- `marketplace remove` prints:

```text
✔ Successfully removed marketplace: mp
Also uninstalled 1 plugin from this marketplace:
  demo@mp
The removal also deletes their saved options, secrets and data where it can.
To use a plugin again, add the marketplace back and reinstall the plugin.
```

When a file cannot be read, the uninstall succeeds, leaves that file as it is, and says so (exit 0; `--json` adds `"optionsLeft":true`):

```text
✔ Successfully uninstalled plugin: demo (scope: user)
⚠ Saved secrets for "demo@mp" may not have been deleted.
To remove the secrets, make sure <home>/.claude/.credentials.json is readable and valid JSON, then reinstall the plugin and uninstall it again. If you don't trust the plugin or can't reinstall it, revoke the secrets with their provider instead.
```

```text
⚠ Saved options for "demo@mp" may not have been deleted.
To remove the options, make sure <home>/.claude/settings.json is valid and writable, then delete the plugin's entry under "pluginConfigs".
```

When Claude Code cannot read the plugin's install records, it uninstalls nothing and deletes nothing. Each text goes to stderr after `✘ Failed to uninstall plugin "demo@mp":`, exit 1:

Each item gives the content of `installed_plugins.json`, an arrow, and the text:

- a second record of the plugin that it cannot read (here `{"scope":"galaxy"}`) → `Plugin "demo@mp" was not uninstalled: installed_plugins.json holds a record under "demo@mp" that this version of Claude Code cannot read, so plugins cannot be changed from this version, and some may not load. Update Claude Code on this machine (claude update); or uninstall that plugin with the version of Claude Code that wrote the record; or, if neither helps, delete that record from <home>/.claude/plugins/installed_plugins.json by hand, then restart or run /reload-plugins.` With `--json`: `"failureCode":"install_records_unreadable"`
- an unknown format version → `Plugin "demo@mp" was not uninstalled: installed_plugins.json is in a format (version 99) that this version of Claude Code does not know, so plugins cannot be changed from this version, and some may not load. Update Claude Code on this machine (claude update), or change plugins with the version of Claude Code that wrote <home>/.claude/plugins/installed_plugins.json.`
- not JSON → `Plugin "demo@mp" is not installed in user scope. Use --scope to specify the correct scope.` With `--json`: `"failureCode":"not_installed_at_scope"`

`[docs]` cli-reference:189-203 says the same: options and secrets stay while the plugin is installed at another scope or in another project, and also when the list of installed plugins cannot be read back after the removal (`savedKept: "install_records_unreadable"`; not probed).

`claude plugin restore-set-aside <plugin>` is about a marketplace that an organization replaced by another of the same name (`[docs]` cli-reference:442-456). For any other plugin it prints `No options or secrets are set aside for demo@mp.`, exit 0.

## F. Other places

- `claude plugin list` says nothing about options. `--json` has `"hasUserConfig":true` for a plugin that declares at least one option. The member is missing for `{}` and for no `userConfig`. Its `mcpServers` keep `${user_config.KEY}` as written.
- `claude plugin details` says nothing about options. It counts a server that will be dropped.
- `[docs]` manifest:450: each option of an enabled plugin is a row in the `/config` screen, except sensitive and `multiple` ones. Not probed.
- `[docs]` troubleshooting:1063-1065: the dialog opens at `/plugin install` when a required option has no default and no value. `claude plugin install` in a shell never asks.
- `claude plugin validate` reports an undeclared key in an MCP configuration, and a reference in `headersHelper`. Exit 1: `mcpServers.a.args[1]: references ${user_config.mcpundeclared}, which plugin.json does not declare under "userConfig" (or in this server's "channels" entry), so on a fresh install it cannot resolve: the loader drops the server or passes the literal text through. Declare the option or fix the key.` It says nothing about an undeclared key in a hook, skill, command, or agent, or about a shell-form hook with a reference.

What `claude plugin validate` accepts as `userConfig`. Eight of the refused manifests were also installed: each install failed with the same text, as in A9.

Each item gives the manifest, an arrow, and the result:

- no `title` or no `description` → refused: `userConfig.k.title: Invalid input: expected string, received undefined`
- `title: ""` → accepted
- no `type`, or one that is not among the five → refused: `userConfig.k.type: Invalid option: expected one of "string"|"number"|"boolean"|"directory"|"file"`
- an unknown field → refused: `Unrecognized key: "hint"`
- a key with a dash, dot, blank, or letter outside ASCII, or a digit at its start → refused: `userConfig.a-b: Invalid key in record`
- a key that starts with `_`; two keys that give one variable (`ab`, `AB`) → accepted
- `options` on a number, on a `multiple`, or on a sensitive option → refused: `options is only for a field of type "string" that is neither multiple nor sensitive`
- `options: []` → refused: `options needs at least one value`
- `options` with neither a default nor `required: true` → refused: `a field with options needs a default among them, or required: true`
- a default outside `options` → refused: `default must be one of the options: a`
- `options` that repeat a value in any letter case, or hold an empty one → refused: `options cannot repeat a value (in any letter case)`, `An option cannot be empty`
- **a default of another type** (`"7"` for a number, `7` for a string, `"true"` for a boolean, an array without `multiple`, a string with `multiple`), or outside `min` and `max` → accepted
- `default: null` → refused: `Invalid input`
- `min` and `max` on a string, `min` above `max`, `multiple` on a number or boolean, a default on a sensitive option → accepted
- `required: "yes"`, `min: "1"` → refused
- `userConfig` as an array, a string, or `null`; an option that is not an object → refused
- `userConfig: {}` → accepted

When the behavior in this file came, `[docs]` changelog:

| Version     | Change                                                                                                                              | Line        |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 2.1.83      | plugins can declare `userConfig`                                                                                                    | 13891       |
| 2.1.119     | a reference to an optional option that is left blank no longer breaks an MCP server                                                 | 12888       |
| 2.1.207     | a reference in a shell-form hook, a monitor, or `headersHelper` is refused; project settings are no longer read for `pluginConfigs` | 10666-10667 |
| 2.1.281     | `claude plugin validate` reports undeclared references in MCP servers                                                               | 7505        |
| 2.1.285     | `claude plugin configure`, `--values-stdin`, and `<server>.<key>` in `--config`                                                     | 7021-7022   |
| 2.1.323     | `unsetOptionCount` in `install --json`                                                                                              | 4004        |
| **2.1.334** | `${user_config.KEY}` in a plugin's skills and agents uses the declared default                                                      | 2085        |
| 2.1.337     | options of a plugin that the organization blocks are refused                                                                        | 1435        |
| 2.1.353     | `install --config` on an installed plugin no longer says only that it is already installed                                          | 321         |

## Not verified

- The interactive dialog (also whether it saves an array or removes a value) and the rows in `/config`.
- Managed settings and the macOS Keychain: `[docs]` only. Windows was not probed.
- Bundled `.mcpb` servers and their `<server>.<key>` options, the channels' own `userConfig`, LSP servers, monitors, output styles, and `sse` and `ws` servers.
- An uninstall that stops with `settings_still_on` (`[docs]` cli-reference:189), an uninstall that ends with `savedKept: "install_records_unreadable"` (`[docs]` cli-reference:195-201), and `restore-set-aside` with something set aside.
- Whether the Bash tool's environment holds an option variable. The shell commands of a skill have none (D3).
- Whether a reload that adds a server is refused without `--force` when the prompt cache is in use (`[docs]` cli-reference:963). In the probe the server was added without `--force`.
- Why the `/plugin` screen shows the error of a dropped server only in some sessions (one of six without a reload).
- Two processes that save options at the same time.
- `[binary-read]` Three texts that no run printed, so it is not known when they appear: `: options do not fit plugin.json userConfig:` with `in user, --settings or managed settings (project settings are not read); every option is its default`, `Options not applied: couldn't read the saved options (`, and `Set by --settings for this session (pluginConfigs)`.
