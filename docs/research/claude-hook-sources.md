# Claude Code hook sources -- evidence

This report is from 2026-12-14. The parity ledger under `docs/parity/` holds the current state.

This file records where Claude Code reads the hooks of a plugin, in which order, and what it does when a source is wrong. The code in `extensions/pi-claude-marketplace/domain/hooks-composition.ts` and the `strict: false` check in `extensions/pi-claude-marketplace/domain/plugin-resolver.ts` follow it (HSRC-01 to HSRC-05, D-RG2-01 to D-RG2-03).

## Source

- Claude Code version: 2.1.346, the installed command-line tool.
- Date probed: 2026-12-14. A second probe ran the same day, after the first research. Section 11 holds the cases of the second probe.
- The method of `.agents/skills/claude-code-compat-research`. The binary holds its code as bytecode, so only its strings can be read.
- Each fact carries a tag:
  - `[binary-read]` is a string constant in the binary.
  - `[probe]` is a run in a sandbox: a throwaway `CLAUDE_CONFIG_DIR`, local marketplaces, and no network. `SessionStart` and `UserPromptSubmit` command hooks each add a tag to a log, so the log shows which hooks ran.
  - `[docs]` is a public page under `code.claude.com/docs`.
- Where Claude Code printed a path of the probe machine, this file shows a placeholder: `<plugin root>`, `<marketplace directory>`, `<plugin cache>`, or `<abs path>`.

The cases use short names for the sources:

| Name | Source                                                            |
| ---- | ----------------------------------------------------------------- |
| F    | `hooks/hooks.json`, the standard file                             |
| M    | an inline object in the `plugin.json` `hooks` field               |
| X, Y | a file that a path in the `plugin.json` `hooks` field names       |
| A    | an inline object that is an element of a `plugin.json` array      |
| E    | the `hooks` field of the plugin's entry in the `marketplace.json` |

`SS` is the `SessionStart` event, and `UPS` is the `UserPromptSubmit` event.

## 1. The order of the sources

- The `hooks` field of `plugin.json` takes a path, an inline object, or an array of either. Claude Code adds its hooks to those of `hooks/hooks.json`.
- For each event, the groups of F come first. Then come the groups of each element of the `plugin.json` field, in the order that the manifest declares them. `[probe]` For F `[F1, F2]` and the manifest list `[x.json, A1, y.json, A2]`, `claude plugin validate` listed `F1, F2, X1, A1, Y1, A2`.
- Claude Code removes no duplicate when it loads the sources. `[probe]` The line `Registered N hooks` counted every copy.
- When the hooks run, identical command handlers of one plugin run once. `[docs: hooks]` "If you define the same handler in more than one settings file, it runs once. A plugin's or skill's copy of the same handler stays separate."
- The order in which the merged groups run was not found. `[docs: hooks]` "its matching hooks run in parallel". The probe logs follow the order in which the hooks finish.

## 2. The marketplace entry, with a `plugin.json`

With a `plugin.json` present, and `strict` unset or `true` in the entry:

- The entry's inline object replaces events. For each event that the entry names, the groups of the entry replace the groups of F, M, X, and A. An event that the entry does not name keeps the groups of every source.
- It is not a spread over the manifest `hooks` field. With a manifest `hooks` that is a path or an array, the other events of that file stay.
- An entry `{"SessionStart": []}` clears that event. An entry `{}` changes nothing. An entry event that no other source declares is added.
- `[probe]` F{SS, UPS} + M{SS, UPS} + E{SS} ran `E:SS, F:UPS, M:UPS`.
- `[probe]` A manifest path X{SS, UPS} + F{SS, UPS} + E{SS} ran `E:SS, F:UPS, X:UPS`.
- `[probe]` An entry `SessionStart: []` ran only `F:UPS`.
- `[docs: plugins/manifest-reference]` "For `hooks`, the entry's matchers for an event replace the manifest's matchers for that same event, and events only the manifest declares keep theirs".

## 3. The marketplace entry, with no `plugin.json`

- When the entry's inline object names an event, only the hooks of the entry run. The hooks of F do not run, also for the events that the entry does not name.
- Claude Code still reads F. A broken F gives the state `partly loaded` with `Hook load failed: ...`, and the hooks of the entry run.
- The hooks of F load and run when the entry has no `hooks`, when the entry has `hooks: {}`, and when the entry uses the path or array form (with the error of section 8).
- `strict` (unset, `true`, or `false`) changes nothing here, and there is no conflict.
- `[probe]` F{SS, UPS} + E{SS} ran only E.
- `[probe]` An entry `hooks: "./extra.json"` ran the hooks of F, with the "not yet supported" error.

## 4. The shape of each source

- An inline object, in `plugin.json` or in the entry, is the event map itself. `[docs]` "An inline object is the event map itself, with no wrapper."
- `[probe]` A `{ "hooks": {...} }` wrapper in `plugin.json` is read as an event named `hooks` and dropped. The plugin stays `enabled`, and Claude Code writes `Plugin q7a: hooks.hooks: unknown hook event; entry ignored`.
- `[probe]` A wrapper in the entry fails the install: `This plugin's marketplace entry is invalid: hooks: Unrecognized field: hooks`.
- A file that a path names must hold the `hooks` wrapper. It can hold `description` and `modules` beside `hooks`. `[probe]` An unknown key is ignored with the warning `hooks.json: unknown key "foo" ignored`, and the plugin stays `enabled`.

## 5. The standard file named by the manifest, and a file named twice

- A manifest that names `./hooks/hooks.json`, as a string or in an array, skips it. The plugin stays `enabled`. Only a debug line records it.
- Claude Code decides "the same file" after the path and its symbolic links resolve. `./hooks/../hooks/hooks.json` and a link `./link.json -> hooks/hooks.json` both count as the standard file.
- `[probe]` `[binary-read]` The debug line: `Hooks file ./link.json in the manifest of plugin q2d names the standard hooks/hooks.json, which loads on its own; loaded once`.
- Another file that the manifest names twice loads once. The second name can be the same text, a link, or another spelling such as `./x/../extra.json`. The plugin is `partly loaded`, and the other elements and F still run.
- A second file with the same content at another path is not a duplicate.
- `[probe]` `[binary-read]` The error: `Hook load failed: Duplicate hooks file detected: ./link2.json resolves to already-loaded file <plugin root>/extra.json; manifest.hooks lists it more than once.`

## 6. The path rules

- A path that is absolute, a path that starts with `../`, and a path with no `./` prefix fail the manifest check. `[probe]` The install is refused with `Manifest validation failed: hooks.0: Invalid string: must start with "./" (in <plugin.json>)`. When the manifest changes after the install, the plugin is `failed to load`, and no hook runs.
- `[probe]` A path `./../x.json` passes the manifest check and leaves the plugin directory. The plugin is `partly loaded` with `Path escapes plugin directory: ./../x.json (hooks)`.

## 7. A source that fails

In every `partly loaded` row, F and the other elements of the array still ran. Each row is `[probe]`, and each message stem is also `[binary-read]`.

| Case                                                  | State upstream                | Exact text                                                                                                               |
| ----------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| The named file is missing                             | partly loaded                 | `Path not found: <abs path> (hooks)`, with the type `path-not-found`                                                     |
| The named file is not valid JSON                      | partly loaded                 | `Hook load failed: JSON Parse error: Expected '}'`, the parse text of the engine                                         |
| The named file is a bare event map, or has no `hooks` | partly loaded                 | `` Hook load failed: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both ``           |
| The named file is a JSON array                        | partly loaded                 | `Hook load failed: Invalid input: expected object, received array`                                                       |
| The path is `./../x.json`                             | partly loaded                 | `Path escapes plugin directory: ./../x.json (hooks)`                                                                     |
| An inline element with an event value of a bad type   | `enabled`, debug warning only | `Plugin q3f: hooks.0.SessionStart: must be an array of matchers; received a string; entry ignored`                       |
| An inline element with an unknown event               | `enabled`, warning only       | `hooks.0.NotAnEvent: unknown hook event; entry ignored`                                                                  |
| An inline element with an unknown hook type           | `enabled`, warning only       | `hooks.0.SessionStart.0.hooks.0: Unknown hook type "bogus"; entry ignored`                                               |
| An inline element with a matcher that is not a string | `enabled`, warning only       | `hooks.0.SessionStart.0: Invalid hook matcher (matcher: Invalid input: expected string, received number); entry ignored` |

- In the inline cases, only the bad entry drops. The valid entries of the same object still ran.
- A broken F (bad JSON or a bare event map) beside inline manifest hooks gives `partly loaded` with the same texts, and the manifest hooks still ran.
- The text has no `root:` prefix when the plugin loads. That prefix comes from `claude plugin validate` only.
- `claude plugin list` shows the state and the error texts. `--json` adds `errors` and `errorDetails` (`{type: 'hook-load-failed', plugin, path}`).

## 8. The entry's path and array forms

- With a `plugin.json` present, an entry path, an array of paths, and an array of inline objects each give the same error. The state is `partly loaded`, and the plugin's own hooks (F and M) still ran.
- `[probe]` `[binary-read]` The error: `Hook load failed: hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.`
- `[binary-read]` A second string exists: `hooks: the array form is not yet supported in a marketplace entry (` ... `). Define hooks in...`. No probe produced it.
- With no `plugin.json`, these forms also give the error, and the hooks of F run (section 3).

## 9. The `strict: false` conflict

- With a `plugin.json` present and `strict: false` in the entry, the plugin conflicts when the entry holds a key of a fixed set. What `plugin.json` holds does not matter. A `plugin.json` with only a name, a version, and a description, and no F, still conflicts.
- The keys that started the conflict: `hooks`, `commands`, `agents`, `skills`, `outputStyles`, and `themes`. The keys that did not: `mcpServers`, `lspServers`, `userConfig`, and `workflows`.
- `syntaxHighlighting` is in the key set of the debug line, but an entry `"syntaxHighlighting": "./syn"` did not conflict. The value of `syntaxHighlighting` that starts the conflict was not found.
- In the conflict, the state is `failed to load`, and no hook of any source ran.
- `[probe]` The text in `claude plugin list`: `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.`
- `[probe]` `[binary-read]` The debug line: `Plugin sf-bare-hooks has both plugin.json and marketplace manifest entries for commands/agents/skills/hooks/outputStyles/themes/syntaxHighlighting. This is a conflict.`
- `[docs: plugins/marketplace-reference]` "With `strict: false`, an entry that declares any component field is a conflict".
- With no `plugin.json`, `strict` changes nothing (section 3).

## 10. Display

- No output names the source of a hook. `claude plugin details` prints the event names and the number of events: `Hooks (2)  SessionStart, UserPromptSubmit`.

## 11. The second probe

Each line is `[probe]`.

- An empty component value starts the `strict: false` conflict. With a `plugin.json` present and `strict: false` in the entry, each of `"hooks": {}`, `"skills": []`, `"commands": []`, and `"agents": []` gave `failed to load` with the conflict text. No hook of any source ran. An entry with `strict: false` and no component key was `enabled`, and its `hooks/hooks.json` ran. The debug line: `Plugin q1h has both plugin.json and marketplace manifest entries for commands/agents/skills/hooks/outputStyles/themes/syntaxHighlighting. This is a conflict.`
- An entry `strict` that is not a boolean (`"false"` or `0`). Claude Code adds the marketplace and sets that one entry aside. The install fails with `This plugin's marketplace entry is invalid: strict: Invalid input: expected boolean, received string` (or `received number`). The debug line: `Stubbing unparseable marketplace plugin entry (q2s): strict: Invalid input: expected boolean, received string`. `claude plugin validate` fails with `plugins.0.strict: Invalid input: expected boolean, received string`. The value is never read as `true` or `false`. A plugin installed before the entry changed stays `enabled`. Claude Code ignores the entry's own fields, and the hooks of its `hooks/hooks.json` run.
- A named hooks file that is a symbolic link inside the plugin root loads and runs. The plugin is `enabled`.
- A link whose target is outside the marketplace directory, for a directory marketplace, gives `partly loaded`, and the other sources run. The text: `Path escapes plugin directory: ./link.json (hooks) -- it resolves to <marketplace directory>/outside/extra.json, outside the marketplace directory`. Claude Code prints an em dash where this file shows `--`.
- For a directory marketplace, the boundary is the marketplace directory, not the plugin root. Claude Code reads such a plugin in place. A link that leaves the plugin root and stays inside the marketplace directory loads with no error.
- Claude Code reads a git source from its cache copy. A link inside the plugin is kept as a link and runs. A link that leaves the plugin is left out of the copy, with an install note: `was installed without 1 link it can't keep, because the link leads outside the plugin or can't be checked`. The load then reports `Path not found: <plugin cache>/<name>/1.0.0/link-out.json (hooks)`, and the state is `partly loaded`.
- Two spellings of one file (`["./extra.json", "./sub/../extra.json"]`, or a link inside the plugin to the same file) load the file once. The state is `partly loaded` with `Hook load failed: Duplicate hooks file detected: ./sub/../extra.json resolves to already-loaded file <plugin root>/extra.json; manifest.hooks lists it more than once.`

## Not found upstream

- The order in which the merged groups run. The handlers run in parallel.
- The value of `syntaxHighlighting` that starts the `strict: false` conflict.

No scenario of this extension pins either of them.

## What this extension does

This extension composes the hooks of a plugin as sections 1 to 3 describe (D-RG2-01):

- For each event, it takes the groups of `hooks/hooks.json`, then the groups of each element of the `plugin.json` `hooks` field, in manifest order. A path loads its file, and an inline object adds its groups.
- The entry's inline object then replaces each event that it names. `[]` clears an event, and `{}` changes nothing.
- With no `plugin.json`, an entry that names an event gives the hooks alone. `hooks/hooks.json` is still read and checked.
- A manifest path that names `hooks/hooks.json` is skipped with the debug line of section 5 (D-CF5-27).
- A `strict: false` entry that holds one of the six keys of section 9 beside a `plugin.json`, whatever the value, makes the plugin `unavailable` with `{invalid manifest}`. `info` shows Claude Code's sentence as a note (D-RG2-03).

Install, update, and reinstall stage the composed value. `info` reads the same value.

## Where this extension departs

| Case                                                    | Claude Code                                                           | This extension                                                                                                                                            | Decision                                             |
| ------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| A hook source that fails (section 7)                    | `partly loaded`. The other sources run                                | The plugin is `unavailable {unsupported hooks}`. For a manifest source, `info` shows Claude Code's reason as the first note                               | D-RG2-02, BACKLOG `HOOKSRCLENIENT-01`                |
| An inline element with one bad entry (section 7)        | `enabled`. Only the bad entry drops                                   | A schema failure makes the plugin `unavailable`. An unknown event drops, and the plugin is `partially-available {unsupported hooks}`                      | D-RG2-02, BACKLOG `HOOKSRCLENIENT-01`                |
| A hooks path with a symbolic link in it (section 11)    | Follows the link. The boundary is the marketplace directory           | Refuses the path, also when the link points inside the plugin root. The plugin is `unavailable` with the reason `Path escapes plugin directory`           | D-RG2-02 (D-14, NFR-10), BACKLOG `HOOKSRCSYMLINK-01` |
| A path with no `./` prefix (section 6)                  | Refuses the install                                                   | Accepts it, as for the other component paths                                                                                                              | D-RG2-02                                             |
| An absolute path or a `../` path (section 6)            | Refuses the install with the manifest check text                      | Refuses the plugin with `Path escapes plugin directory: <path> (hooks)`                                                                                   | D-RG2-02                                             |
| `hooks/hooks.json` that is a bare event map (section 7) | `partly loaded` with the wrapper text                                 | Accepts it                                                                                                                                                | D-RG2-02, BACKLOG `HOOKBAREFILE-01`                  |
| A file that the manifest names twice (section 5)        | Loads it once. The plugin is `partly loaded` with the duplicate error | Loads it once. The plugin stays installable, and a debug line holds Claude Code's text                                                                    | D-RG2-01                                             |
| The entry's path and array forms (section 8)            | `partly loaded`. The plugin's own hooks run                           | The plugin is `partially-available {unsupported hooks}`. `--partial` installs it with the hooks of its other sources. `info` shows Claude Code's sentence | D-CF5-20, as D-RG2-01 narrows it                     |
| An entry `strict` that is not a boolean (section 11)    | Sets the entry aside and refuses its install                          | Ignores the value                                                                                                                                         | BACKLOG `ENTRYSTRICTTYPE-01`                         |
