# Phase 2: Hook Sources - Upstream Probe

**Probed:** 2026-12-14, Claude Code 2.1.346 (the installed CLI).
**Method:** `.agents/skills/claude-code-compat-research`. The binary holds compiled bytecode, so no code fragment can be quoted. `[binary-read]` means a string constant in the binary. `[probe]` means a run in a sandbox: a throwaway `CLAUDE_CONFIG_DIR`, local marketplaces, no network, and `SessionStart` and `UserPromptSubmit` command hooks that each append a tag to a log. `[docs]` means the public pages under code.claude.com/docs.

Tags: F is `hooks/hooks.json`, M is an inline object in `plugin.json`, X is a file that the manifest names, A is an inline array element, E is the marketplace entry. SS is `SessionStart`, UPS is `UserPromptSubmit`.

## 1. The entry replaces, with a `plugin.json` present (`strict` unset or `true`)

- The entry is an override, per event, of the composed config (F plus every manifest element). For an event the entry names, the matchers of M, X, A, and F are all replaced. An event the entry does not name keeps every source.
- It is not a spread of the manifest `hooks` field: with manifest `hooks: "./extra.json"` or an array, the other events of the file survive.
- An entry `{"SessionStart": []}` clears that event. An entry `{}` changes nothing. An entry event that no other source declares is added.
- `[probe]` F{SS,UPS} + M{SS,UPS} + E{SS} ran `E:SS, F:UPS, M:UPS`.
- `[probe]` manifest path X{SS,UPS} + F{SS,UPS} + E{SS} ran `E:SS, F:UPS, X:UPS`.
- `[probe]` entry `SessionStart: []` ran only `F:UPS`.
- `[docs: plugins/manifest-reference]` "For `hooks`, the entry's matchers for an event replace the manifest's matchers for that same event, and events only the manifest declares keep theirs".

## 2. The standard file named by the manifest, and a file named twice

- A manifest that names `./hooks/hooks.json` (as a string or in an array) skips it in silence. The plugin stays `enabled`. Only a debug line records it.
- "The same file" is decided after the path and its symlinks resolve: `./hooks/../hooks/hooks.json` and a symlink `./link.json -> hooks/hooks.json` both count as the standard file.
- Another file named twice (literally, through a symlink, or as `./x/../extra.json`) loads once, and the plugin is `partly loaded`. The other elements and F still run.
- A second file with the same content at another path is not a duplicate.
- `[probe]` `[binary-read]` debug line: `Hooks file ./link.json in the manifest of plugin q2d names the standard hooks/hooks.json, which loads on its own; loaded once`.
- `[probe]` `[binary-read]` error: `Hook load failed: Duplicate hooks file detected: ./link2.json resolves to already-loaded file <root>/extra.json; manifest.hooks lists it more than once.`

## 3. One source fails

In every `partly loaded` row, F and the other array elements still ran. All rows are `[probe]`, and the message stems are also `[binary-read]`.

| Case | State upstream | Exact text |
|---|---|---|
| The named file is missing | partly loaded | `Path not found: <abs path> (hooks)` (type `path-not-found`) |
| The named file is not valid JSON | partly loaded | `Hook load failed: JSON Parse error: Expected '}'` (the engine's parse text) |
| The named file is a bare event map, or has no `hooks` key | partly loaded | ``Hook load failed: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both`` |
| The named file is a JSON array | partly loaded | `Hook load failed: Invalid input: expected object, received array` |
| `./../x.json` | partly loaded | `Path escapes plugin directory: ./../x.json (hooks)` |
| An absolute path, `../x.json`, or a path with no `./` prefix | install refused; when the manifest changes after install, `failed to load` and no hook runs | `Manifest validation failed: hooks.0: Invalid string: must start with "./" (in <plugin.json>)` |
| An inline element with a bad event value | `enabled`, debug WARN only | `Plugin q3f: hooks.0.SessionStart: must be an array of matchers; received a string; entry ignored` |
| An inline element with an unknown event | `enabled`, WARN only | `hooks.0.NotAnEvent: unknown hook event; entry ignored` |
| An inline element with an unknown hook type | `enabled`, WARN only | `hooks.0.SessionStart.0.hooks.0: Unknown hook type "bogus"; entry ignored` |
| An inline element with a matcher that is not a string | `enabled`, WARN only | `hooks.0.SessionStart.0: Invalid hook matcher (matcher: Invalid input: expected string, received number); entry ignored` |

- In the inline cases only the bad entry drops. Valid siblings in the same object still ran.
- A broken F (bad JSON or a bare map) beside inline manifest hooks gives `partly loaded` with the same texts, and the manifest hooks still ran.
- The run-time wrapper text has no `root:` prefix. That prefix is from `claude plugin validate` only.

## 4. Entry forms with a `plugin.json` present, and `strict: false`

- An entry path, an array of paths, or an array of inline objects gives the same error and the state `partly loaded`. The plugin's own hooks (F and M) still ran.
- `[probe]` `[binary-read]` `Hook load failed: hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.`
- `[binary-read]` a second string exists: `hooks: the array form is not yet supported in a marketplace entry (` ... `). Define hooks in...`. No probe produced it.
- With `strict: false` and a `plugin.json` present, the conflict fires when the entry declares any key of a fixed set, whatever `plugin.json` holds. A `plugin.json` with only a name, a version, and a description, and no F, still conflicts.
- Entry keys that started the conflict: `hooks`, `commands`, `agents`, `skills`, `outputStyles`, `themes`. Keys that did not: `mcpServers`, `lspServers`, `userConfig`, `workflows`. `syntaxHighlighting` is in the logged key set, but an entry `"syntaxHighlighting": "./syn"` did not conflict.
- In the conflict case the state is `failed to load`, and no hook from any source ran.
- `[probe]` list text: `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.`
- `[probe]` `[binary-read]` debug line: `Plugin sf-bare-hooks has both plugin.json and marketplace manifest entries for commands/agents/skills/hooks/outputStyles/themes/syntaxHighlighting. This is a conflict.`
- `[docs: plugins/marketplace-reference]` "With `strict: false`, an entry that declares any component field is a conflict".

## 5. No `plugin.json`

- With inline entry hooks that are not empty, only the entry's hooks ran. The hooks of F did not run, even for events the entry does not name.
- `strict` (unset, `true`, `false`) made no difference, and there was no conflict.
- F is still read: a broken F gives `partly loaded` with `Hook load failed: ...` while the entry hooks run.
- F loads and runs when the entry has no `hooks`, when the entry has `hooks: {}`, and when the entry uses the path or array form (the error, plus the hooks of F).
- `[probe]` F{SS,UPS} + E{SS} ran only E.
- `[probe]` entry `hooks: "./extra.json"` ran the hooks of F, with the "not yet supported" error.

## 6. Order and duplicates

- `claude plugin validate` lists the groups of F first, then the manifest elements in the order the manifest declares them. `[probe]` it listed `F1, F2, X1, A1, Y1, A2` for F [F1, F2] and manifest [x.json, A1, y.json, A2].
- The run-time order was not found: handlers run in parallel, and the logs follow completion order.
- No duplicate is removed at load: `Registered N hooks` counted every copy.
- At run time, identical command handlers of one plugin ran once.
- `[docs: hooks]` "its matching hooks run in parallel"; "If you define the same handler in more than one settings file, it runs once. A plugin's or skill's copy of the same handler stays separate."

## 7. Shapes

- An inline object in `plugin.json` is a bare event map only. A `{ "hooks": {...} }` wrapper there is read as an event named `hooks` and dropped (`Plugin q7a: hooks.hooks: unknown hook event; entry ignored`), with the plugin still `enabled`.
- A wrapper in the entry is refused at install: `This plugin's marketplace entry is invalid: hooks: Unrecognized field: hooks`.
- A named file may hold `description` and `modules` beside `hooks`. An unknown key is ignored with a warning (`hooks.json: unknown key "foo" ignored`), and the plugin stays `enabled`.
- `[docs]` "An inline object is the event map itself, with no wrapper."

## 8. Display

- No output names the source of a hook. `claude plugin details` prints the event names and a count of events (`Hooks (2)  SessionStart, UserPromptSubmit`).
- `claude plugin list` shows the state and the error texts. `--json` adds `errors` and `errorDetails` (`{type: 'hook-load-failed', plugin, path}`).

## What this changes in what the project held

1. The entry's replace of an event also removes the matchers of `hooks/hooks.json` for that event, not only those of `plugin.json`. An empty array clears the event.
2. With no `plugin.json` and entry hooks, the hooks of `hooks/hooks.json` do not run, but the file is still read and its errors count. The file's hooks do run when the entry `hooks` is `{}` or uses the path or array form.
3. The `strict: false` conflict needs no component in `plugin.json`. A `plugin.json` plus one entry key of the set is enough.
4. A manifest that names the standard file is silent, but any other file named twice is an error with the state `partly loaded`.
5. An absolute path, a `../` path, and a path with no `./` prefix never reach the hook loader. They fail the manifest validation.
6. Not found: the run-time order of the merged groups, and the value shape of `syntaxHighlighting` that starts the conflict.
