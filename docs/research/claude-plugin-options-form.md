# Claude Code plugin options form -- evidence

**Probed:** 2026-12-27, from 02:23 to 02:43 UTC, Claude Code 2.1.358 (`claude --version` prints `2.1.358 (Claude Code)`). The binary has 326460080 bytes and the sha256 `b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5`, the same binary as in `claude-plugin-options.md` (below: "the earlier probe"). **Used by:** BACKLOG OPTFORM-01. This file is evidence only. It proposes no form. The `OPTDLG` requirements that it names stand in that entry. **Method:** `.agents/skills/claude-tui-alignment` and `.agents/skills/claude-code-compat-research`. The tags are those of the earlier probe:

- `[docs]`: pages under `code.claude.com/docs/en/`, downloaded 2026-12-26. Line numbers are those of the downloaded `.md` files: `install` (`plugins/install`), `cli-reference`, `manifest`, `troubleshooting`, and `changelog`.
- `[binary-read]`: a text constant in the binary. It proves that the text exists, not when it appears.
- `[probe]`: an interactive session of the binary in tmux 3.4, read with `capture-pane`. Each session ran in its own user, mount, network, and process namespace: only a loopback interface, empty `/home`, `/root`, and `/tmp` except for the probe folder, a clean environment, a throwaway `HOME`, a dummy API key, and `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`. A connection test failed before the first start. Every secret is a dummy. No model turn was needed, so there was no stub.

Every statement without a tag is `[probe]`. Claude Code's texts have an em dash where this file shows `--`, because the repository's dash fixer replaces the em dash.

The plugins come from a `directory` marketplace named `mp`, so they load in place. The renderer that `/tui` reports was not recorded. In the text, "focus" is the row with the `❯` marker.

## Where the questions are answered

| Question                                     | Section |
| -------------------------------------------- | ------- |
| 1. When the form opens                       | A       |
| 2. What it shows                             | B       |
| 3. A sensitive option                        | C       |
| 4. Input and keys                            | D       |
| 5. Checks and error texts                    | E       |
| 6. Cancel                                    | F       |
| 7. After a save, and what the files hold     | G       |
| 8. The action in the plugin browser          | H       |
| 9. Narrow terminal, long texts, many options | I       |
| 10. Rows in `/config`                        | J       |

## A. When the form opens

No question such as "configure now?" ever came before the form. The form opens after the install or the enable is done. While the form of an enable was open, `settings.json` already had `"mixed@mp": true`. While the form of a project install was open, the project's `settings.json` already had the plugin.

| Action                                                                             | Form                                                                                    | Which options it lists                                        |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `/plugin configure <plugin>@mp`, enabled or disabled plugin                        | opens                                                                                   | all                                                           |
| `/plugin configure <plugin>`, the bare name                                        | opens                                                                                   | all                                                           |
| `/plugin configure <plugin>@mp a=1`                                                | opens; `a=1` has no effect                                                              | all                                                           |
| `/plugin configure` without a name                                                 | does not open; the Installed tab opens                                                  |                                                               |
| `/plugin configure` for a plugin with no options                                   | `Plugin "none@mp" has no options.`                                                      |                                                               |
| the same for one choice option whose only value is its default                     | `Plugin "one@mp" has no options.`                                                       |                                                               |
| the same for a plugin that is not installed                                        | `Plugin "nosuch@mp" isn't installed in this project`                                    |                                                               |
| "Configure options" in the plugin's details                                        | opens                                                                                   | all                                                           |
| `/plugin install`, no options                                                      | does not open                                                                           |                                                               |
| `/plugin install`, only optional options                                           | does not open                                                                           |                                                               |
| `/plugin install`, a required option with a default, no value                      | does not open                                                                           |                                                               |
| `/plugin install`, a required option with no default, no value                     | opens                                                                                   | all **unset** ones, optional ones and ones with a default too |
| `/plugin install`, the required option has a saved value                           | does not open, also when an optional one is unset                                       |                                                               |
| `/plugin install` of an installed plugin with an unset required option             | opens                                                                                   | the unset ones                                                |
| `/plugin install` of a plugin whose **dependency** has an unset required option    | does not open, and no text says so                                                      |                                                               |
| Discover, plugin details, each of the three install choices (user, project, local) | opens under the same rule as the typed install                                          | the unset ones                                                |
| Discover, plugins marked with Space, then `i`                                      | **does not open**, for one marked plugin or for two, also with an unset required option |                                                               |
| `/plugin enable <plugin>@mp`, or "Enable plugin" in the details                    | opens when **any** option is unset: an optional one, or one with a default              | the unset ones                                                |
| the same, every option set                                                         | does not open                                                                           |                                                               |
| Space on a row of the Installed tab                                                | does not open; the plugin is enabled                                                    |                                                               |
| "Update now" for a version that adds a required option                             | does not open: `✔ Updated upd.`                                                         |                                                               |
| `/reload-plugins` after that change, or a new session                              | does not open, and no text names the option                                             |                                                               |

"Unset" has the meaning of section A6 of the earlier probe. A saved `""` counts as unset: an enable listed `Greeting` and `Tags`, both saved as `""`. Two details differ from a simple rule:

- A required choice or boolean with no default opens the form on install, although the form then shows a value for it (section B).
- `/plugin enable one@mp` opened a form with the one choice, although `/plugin configure one@mp` says that the plugin has no options.

**A typed and a pasted `/plugin install` differ.** When the line was typed key by key, the plugin was installed at once, at user scope. When the same line reached the prompt in one block, as a paste does, the plugin's details with the install choices opened first. `[docs]` cli-reference:918 has the direct install for a line that the user types, from 2.1.339.

`[docs]` troubleshooting:1063 agrees with the install rule: the dialog opens "when an option marked `required` has no `default` value and isn't set yet".

### Texts before and after

| Route                                | Before the form                                                                    | After a save                                                         | After a cancel                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| typed install                        | the install result, see below                                                      | `✓ Configured reqreq. Plugin is now active.`                         | `✓ Already installed reqno.`                                                   |
| typed install of an installed plugin | `Plugin "mixed@mp" is already installed (scope: user) -- it loads in place from …` | not probed                                                           | `✓ Already installed mixed.`                                                   |
| install from Discover                | none                                                                               | `✓ Installed and configured reqno. Plugin is now active.`            | `✓ Installed reqreq. Plugin is now active.`                                    |
| enable, typed or from the details    | none                                                                               | `✔ Turned on and configured full. Applies when you close this menu.` | `Turned on the plugin, skipped its options. Applies when you close this menu.` |
| `configure`                          | none                                                                               | `Saved plugin options`                                               | `Kept plugin options`                                                          |
| "Configure options" in the details   | none                                                                               | not probed                                                           | `Kept plugin options`                                                          |

The typed install that opens the form, at 80 columns:

```text
❯ /plugin install reqno@mp
  ⎿  Successfully installed plugin: reqno@mp (scope: user)
     It comes from
     dir:<mp> and can
     run code on this computer, with access to your files and shell.
     Reloaded: 4 plugins · 4 skills · 6 agents · 0 hooks · 0 plugin MCP servers
     · 0 plugin LSP servers
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
  Plugins  Discover   Installed   Built-in   Marketplaces   Errors

  Configure reqno
  Plugin options

  ❯ Server URL*
    Note

    Save

  Where the server is

  ↑/↓ to move · enter to continue · esc to cancel
```

In the transcript, the form's own result stands under a second line `❯ /plugin install reqno@mp`.

## B. What the form shows

**All options stand on one screen, one row for each, with a `Save` row below.** There is no position such as "1 of 3". The rows are in the order of the manifest. The heading is `Configure <plugin>`, then `Plugin options`. The description of the focused option stands below the `Save` row. Only one description shows at a time.

The plugin `full` with nothing saved, at 80 columns. In this manifest `Greeting` has the default `hello`, `Depth` the default 3, `Debug` the default true, `Tone` the default `warm`. `Port` has `min: 1, max: 100`. `Server URL`, `Pick`, and `API token` are required and have no default. `API token` and `Pin` are sensitive, and `Tags` is `multiple`:

```text
  Plugins  Discover   Installed   Built-in   Marketplaces   Errors

  Configure full
  Plugin options

  ❯ Server URL*
    Greeting
    Depth
    Port
    Debug        true
    Quiet        false
    Tone         warm
    Pick         a
    Tags
    Work folder
    Key file
    API token*
    Pin

    Save

  Where the server is

  ↑/↓ to move · enter to continue · esc to cancel
```

The same plugin at 120 columns, with these hand-written saved values: `url` `"two\nlines"`, `greet` `5`, `depth` `"abc"`, `port` `500`, `debug` `"no"`, `tone` `"zz"`, `tags` `["a","b,c"]`, `dir` `""`. The layout is that of 80 columns:

```text
  Plugins  Discover   Installed   Built-in   Marketplaces   Errors

  Configure full
  Plugin options

  ❯ Server URL   two
                 lines
    Greeting     5
    Depth        abc
    Port         500
    Debug        false
    Quiet        false
    Tone         warm
    Pick         a
    Tags         a,b,c
    Work folder
    Key file
    API token*
    Pin

    Save

  Where the server is

  ↑/↓ to move · enter to continue · esc to cancel
```

| Part                                       | What it shows                                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Title                                      | in the first column, as wide as the longest title of the form                                                                     |
| Required mark                              | a red `*` directly after the title, **only while the row is empty**. It goes away with the first character, and for a saved value |
| Required choice or boolean                 | no mark, because the row is never empty                                                                                           |
| Type                                       | no hint for any type. `multiple`, `directory`, and `file` look like a string                                                      |
| Limits                                     | not shown before a value breaks them                                                                                              |
| Default of a string, number, or `multiple` | **not shown at all**: the row is empty, with no dimmed text and no note                                                           |
| Boolean                                    | `true` or `false`: the saved value, else the default, else `false`                                                                |
| Choice                                     | the saved value, else the default, else the first choice. A saved value outside the choices shows the default                     |
| `multiple` with a saved array              | the items joined with a comma: `["a","b,c"]` shows `a,b,c`                                                                        |
| Saved value of another type                | its text, for a string or a number                                                                                                |
| Current value                              | plain text in the row, with no label                                                                                              |

A focused boolean or choice has arrows, and the key hints change. The list of the choices does not show, only the current one:

```text
  ❯ Tone         ◀ warm ▶
```

```text
  Voice of replies

  ↑/↓ to move · ←/→ to change · enter to continue · esc to cancel
```

Colors: the heading is bold, the marker is light blue, the titles that have no focus, the description, and the key hints are gray, the `*` is red, and the text cursor is one inverse cell.

## C. A sensitive option

| Question                        | Answer                                                                                 |
| ------------------------------- | -------------------------------------------------------------------------------------- |
| Mask                            | `*`, one for each character, so **the length shows**                                   |
| While the row has the focus     | **the last six characters are readable**, the ones before them are `*`                 |
| Without the focus               | every character is `*`                                                                 |
| A saved secret                  | `(unchanged)`. The length does not show. The required `*` is missing                   |
| Empty input over a saved secret | keeps it. A deletion back to nothing shows `(unchanged)` again                         |
| Show the saved value            | no way seen                                                                            |
| Remove the saved value          | no way in the form                                                                     |
| Sensitive number                | masked like a text while typed, `(unchanged)` when saved                               |
| **Sensitive boolean**           | **not masked.** A saved `"true"` in the secrets file shows as `◀ true ▶` in a new form |

Typed letter by letter, with the focus on the row:

```text
  ❯ API token  abcdef
  ❯ API token  *bcdefg
  ❯ API token  **cdefgh
  ❯ API token  ****efghij
```

So a secret of six characters or fewer is fully readable while it is typed.

A pasted secret is masked in the same way. After a paste of two lines, the row without the focus showed one long line of `*`. The save kept only the first line, with no message.

The dummy secret was found in the secrets file only, not in another file of the throwaway home and not in the debug log.

`[docs]` install:420 has the same `(unchanged)` rule for the VS Code form: "Leave the field blank to keep the saved value."

## D. Input and keys

| Key                                                                  | What it does                                                                                                                        |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Down, Up                                                             | next and previous row, `Save` too. They stop at both ends. No check holds them back                                                 |
| Enter on a row that is not the last                                  | the next row, also from an empty required row or a refused value                                                                    |
| Enter on the **last option**, everything fits                        | **saves at once**. The `Save` row is not needed                                                                                     |
| Enter on the last option, something does not fit                     | nothing: the focus stays, and no text explains it, unless the row itself has the fault                                              |
| Enter on `Save`                                                      | saves, or does nothing when something does not fit (section E)                                                                      |
| Escape                                                               | cancels the whole form from any row (section F)                                                                                     |
| Left, Right on a boolean or choice                                   | previous and next value, round at both ends                                                                                         |
| Space, a letter, Tab, Shift+Tab on a boolean or choice               | nothing                                                                                                                             |
| Left, Right, Home, End, Control+A, Control+E, Control+Left in a text | move the cursor                                                                                                                     |
| Backspace, Delete                                                    | delete before and at the cursor                                                                                                     |
| Control+W, Control+U, Control+K                                      | delete the word before the cursor, to the start, and to the end. After the form, the prompt can show `ctrl+y to paste deleted text` |
| Page Up, Page Down                                                   | scroll the screen, not the focus (section I)                                                                                        |
| Control+C, once or twice                                             | the form stayed open                                                                                                                |
| Mouse click on a row or on `Save`                                    | nothing                                                                                                                             |

A text field takes accented letters. A paste of several lines makes the field several lines high, and all lines show. **The save keeps only the first line, with no message**: the pasted `line1`, `line2` was saved as `"line1"`.

What an empty row does at the save:

| Option                                     | A value is saved                                                 | No value is saved                  |
| ------------------------------------------ | ---------------------------------------------------------------- | ---------------------------------- |
| required string, with or without a default | `Enter` moves on, and the `*` comes back; the save was not tried | refused: `Save · Name is required` |
| required secret                            | keeps the secret                                                 | not probed alone                   |
| optional string or `multiple`              | saves `""`                                                       | nothing is saved                   |
| optional number                            | **the old value stays, with no message**                         | nothing is saved                   |
| optional secret                            | keeps the secret                                                 | nothing is saved                   |
| boolean or choice                          | the row is never empty                                           | the shown value is saved           |

A default is thus never filled into a text row, not even for a required option: `Name` is required with the default `bob`, starts empty, and must be typed.

## E. Checks

- A number is checked **while it is typed**. The refusal takes the place of the description, and it stays with the row when the focus leaves and comes back.
- A row without the focus shows no fault. A saved value that does not fit shows its fault as soon as the row has the focus.
- A required row that is empty shows no fault of its own.
- The `Save` row names the **first** fault in the order of the rows, and only while it has the focus. The line has the title only for an empty required option. For a number it does not say which row is meant.
- What was typed stays in every case. The focus does not jump to the fault.

| Case                                 | Text                                          |
| ------------------------------------ | --------------------------------------------- |
| not a number                         | `✘ It takes a number.`                        |
| outside `min` and `max`              | `✘ It takes a number between 1 and 100.`      |
| `Save` with an empty required option | `❯ Save · Server URL is required`             |
| `Save` with a refused number         | `❯ Save · It takes a number between 2 and 9.` |

```text
    API token    ********
  ❯ Pin          abc

    Save

  ✘ It takes a number.

  ↑/↓ to move · enter to continue · esc to cancel
```

```text
    API token    ********
    Pin          ***

  ❯ Save · Server URL is required



  ↑/↓ to move · enter to continue · esc to cancel
```

No refusal repeats the typed value. A path is not checked: `~/nope` and `rel/no such`, which do not exist, were saved as typed. Blanks around a value are dropped at the save: the typed `+7.` after a space was saved as the number 7.

## F. Cancel

- One Escape closes the form from any row, with no question, also when something was typed.
- **Nothing of the form is saved.** A text typed in the second row was not in `settings.json` afterwards.
- The install or the enable stays done. The plugin is on.
- After `configure`, an install, and "Configure options" in the details, the panel closes and the prompt has the focus. From the details, Escape does **not** go back to the details.
- After an enable, the panel stays open on the Installed tab, with the focus on the plugin and the text of section A.

```text
  ⌕ mixed

  Turned on the plugin, skipped its options. Applies when you close this menu.

  ❯ ✔ mixed                 Plugin  mp

  space to toggle · f to favorite · / to search · esc to close
```

No text after a cancel names the options that are still unset, not even a required one.

## G. After a save

| Route                        | Text                                                                 | Then                                                                                         |
| ---------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `configure`                  | `Saved plugin options`                                               | the panel closes, Claude Code runs `/reload-plugins` by itself, and the prompt has the focus |
| `configure`, nothing changed | `Kept plugin options`, the text of a cancel                          | no reload                                                                                    |
| install                      | the texts of section A                                               | the panel closes, and the prompt has the focus                                               |
| enable                       | `✔ Turned on and configured full. Applies when you close this menu.` | the Installed tab, with the focus on the plugin. The reload runs when the panel closes       |

```text
❯ /plugin configure full@mp
  ⎿  Saved plugin options

❯ /reload-plugins
  ⎿  Reloaded: 13 plugins · 13 skills · 6 agents · 0 hooks · 0 plugin MCP
     servers · 0 plugin LSP servers
```

The two files after the first save of `full`, where only `Server URL`, `Greeting`, `Depth`, `Port`, `Tone`, `API token`, and `Pin` were changed:

```json
{
  "pluginConfigs": {
    "full@mp": {
      "options": {
        "url": "line1",
        "greet": "zz",
        "depth": 12,
        "port": 50,
        "debug": true,
        "quiet": false,
        "tone": "neutral",
        "pick": "a"
      }
    }
  }
}
```

```json
{"pluginSecrets":{"full@mp":{"token":"sécretX-","pin":"7"}}}
```

- The types are those of section C of the earlier probe: a JSON number, `true` or `false`, a string, and a text for every secret, the number 7 and the boolean yes too.
- **Every boolean and choice of the form is saved, also when the user did not touch it**: a default that was only shown (`debug`), a `false` with no default (`quiet`), and the first choice (`pick`).
- An empty text row that had no value leaves no key, also when it has a default.
- A cleared optional string is saved as `""`, and a cleared number keeps its old value. This is table B4 of the earlier probe.
- `multiple`: a typed `x,y` is saved as the plain string `"x,y"`, not as an array. A saved array that was not touched stays an array. After one typed letter, `["a","b,c"]` became the string `"a,b,cx"`.
- A save writes the form's reading of a saved value that does not fit: `greet` `5` became `"5"`, `debug` `"no"` became `false`, `tone` `"zz"` became `"warm"`, and `url` `"two\nlines"` became `"two"`. The user had changed none of them.
- An undeclared key of the same plugin stays.
- The values of a project install are in the user's `settings.json`. The project file has `enabledPlugins` only, as in A7 of the earlier probe.

## H. In the plugin browser

The details of an installed plugin have the item `Configure options`, the sixth of seven. The first item reads `Enable plugin` for a disabled plugin, and the rest is the same:

```text
  ❯ Disable plugin
    Add to favorites
    Mark for update
    Update now
    Uninstall
    Configure options
    Back to plugin list
```

- The item is missing for a plugin with no options, and for a plugin whose only option is a choice with one value that is also the default. `[docs]` changelog:1606 adds "unless the plugin has command hooks".
- It is there for a disabled plugin.
- The list of the Installed tab has no key and no mark for options. Neither the list nor the details say that an option is unset.
- The details of a plugin that is not installed do not mention options before the install.
- `[docs]` install:310-311: `Configure options` is for `userConfig`. Another item, `Configure`, sets the options of a bundled `.mcpb` server. It was not probed.

## I. Narrow terminal, long texts, many options

30 options in 80 by 24. An arrow at the right end of the last or first visible row says that there is more:

```text
  Plugins  Discover   Installed   Built-in   Marketplaces   Errors

  Configure many
  Plugin options

  ❯ Option 01
    Option 02
    …
    Option 15
    Option 16                                                                  ↓
```

- **The screen does not follow the focus.** After 31 presses of Down, the rows 1 to 16 still showed, and no row had the marker. The `Save` row, the description, the refusal, and the key hints were below the screen.
- Page Down scrolls the screen, here to rows 7 to 25 with `↑` and `↓` at the right.
- The 13 options of `full` fit in 80 by 24 up to the `Save` row. The description and the key hints were cut off, with a `↓`.

Long texts at 80 columns:

```text
  Configure long
  Plugin options

  ❯ A very long title that goes on and on and does not fit into a
    terminal of forty columns at all*
    B


    Save

  This is a long description. This is a long description. This is a long
  description. This is a long description. This is a long description. This is
  a long description. This is a long description. This is a long description.
  This is a long description. This is a long description. This is a long
  description. This is a long description. It ends here.

  ↑/↓ to move · enter to continue · esc to cancel
```

- A long title, a long description, and a long value wrap at words. Nothing is cut with `…`. A line end in a description is kept.
- One long title makes the first column wide for every row, so a long value beside it wraps in a narrow column.
- At 40 columns the layout is the same. The titles wrap at about 22 characters, and the tabs take two lines.

```text
  Plugins  Discover   Installed
   Built-in   Marketplaces   Errors

  Configure long
  Plugin options

    A very long title that
    goes on and on and
    does not fit into a
    terminal of forty
    columns at all*
  ❯ B                     a value
                          that is
                          much longer
                          than the
                          …
```

## J. The rows in `/config`

Seen in short. Each option of an enabled plugin is one row, `<title> · <plugin>`, among the other settings, and the search finds it by title or plugin. Sensitive and `multiple` options have no row (`[docs]` manifest:450 says the same):

```text
    Server URL · full      two ›
    Greeting · full        5 ›
    Depth · full           4 ›
    Port · full            40 ›
    Debug · full           off
    Quiet · full           off
    Tone · full            warm ›
    Pick · full            a ›
    Work folder · full     ›
    Key file · full        ›
```

A boolean reads `on` or `off`. Enter on a choice opens a list with every choice and a `✔` at the current one:

```text
  Tone
  Voice of replies · full

      neutral
  ❯ ✔ warm
      formal

  ↑/↓ to navigate · enter to select · esc to go back
```

Enter on a text opens the form of section B with one option, saves it with Enter, and goes back to the rows:

```text
  Server URL
  Where the server is · full

  ❯ Server URL  two

    Save



  ↑/↓ to move · enter to continue · esc to cancel
```

## Not verified

- A save from "Configure options" in the details: the text and the place of the focus. Only its cancel was seen. The same for a save after `/plugin install` of an installed plugin.
- An install from the Marketplaces tab ("Browse plugins"), and `/plugin install` with a git address or `--marketplace`.
- A plugin that is copied into the cache. All plugins loaded in place, so "Update now" and `/reload-plugins` read the same folder. A background update was not probed.
- Tab and Shift+Tab in a text row, Shift+Enter, Control+J, and the mouse wheel.
- The refusal of an empty required number, an empty required secret, and a saved required text that was cleared.
- Whether "Configure options" is still there when every option is set.
- Whether an untouched sensitive boolean is saved as `"false"`.
- A save that fails, for example because `settings.json` or the secrets file cannot be written, or because the settings file is invalid. `[binary-read]` The texts `Couldn't save options:` and `Options not applied: couldn't read the saved options (` exist beside the texts of the panel.
- Values from `--settings` or managed settings in the form, and the macOS Keychain.
- The form of a bundled `.mcpb` server (`Configure`), of a channel, and of the VS Code extension.
- Whether a plugin with command hooks and one single-value choice shows `Configure options` (`[docs]` changelog:1606).
- A value over 64 KB, and control characters other than line ends and tabs.
- The other renderer of `/tui`, a terminal that is not tmux, and a light theme.
- How `/config` treats an empty or refused value, and when its change applies.

## Consequences for this project

Facts only: what parity would mean for each requirement.

- **OPTDLG-01**: `configure` opens one screen with every option: title, current value, and the description of the focused option. A default shows only for a boolean and a choice. `configure` with a bare name and for a disabled plugin works too.
- **OPTDLG-02**: Claude Code meets this only in part. It shows the last six typed characters of a focused secret, shows the length of what is typed, and shows the saved value of a sensitive boolean. A saved text or number secret is `(unchanged)`, and an empty row keeps it.
- **OPTDLG-03**: numbers and limits are checked while typing, and required options at the `Save` row. A choice and a boolean can hold no wrong value. A required option with a default must still be typed. Text after the first line end is dropped with no message.
- **OPTDLG-04**: install opens the form when a required option has no default and no value, typed and from the details in Discover, but not for plugins marked with Space, and not for a dependency. Enable opens it when any option is unset, typed and from the details, but not with Space in the list. In both cases the form lists only the unset options.
- **OPTDLG-05**: Escape saves nothing from any row and asks nothing. The install or enable stays done. The texts are `Kept plugin options`, `✓ Installed <plugin>. Plugin is now active.` or `✓ Already installed <plugin>.`, and `Turned on the plugin, skipped its options. …`.
- **OPTDLG-06**: the label is `Configure options`, after `Uninstall` and before `Back to plugin list`, for enabled and disabled plugins. It is missing when a plugin has no option to change.
