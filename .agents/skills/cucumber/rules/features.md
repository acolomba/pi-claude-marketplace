# Feature files

Part of the `cucumber` skill: `.agents/skills/cucumber/SKILL.md`.

A feature file describes one user-visible capability from the outside. A reader who never opens a step definition must understand what each scenario proves. Where a feature file lives and how it is named is in `.agents/skills/cucumber/rules/layout.md`.

```gherkin
Feature: Orders checkout

  Checkout turns the lines a customer picked into a placed order.
  The scenarios run against a fake of the Acme payments API.

  Scenario: The placed order prices every line
    Given the order holds these lines:
      | item  | quantity | price |
      | apple | 2        | 2     |
      | pear  | 1        | 3     |
    When the customer places the order
    Then the order has these lines:
      | item  | quantity | subtotal |
      | apple | 2        | 4        |
      | pear  | 1        | 3        |
```

## Feature description

- Every feature has a description of two or three lines under the title.
- The description says what the feature protects and what the scenarios stand in for, such as a fake service in place of a vendor's.

## Scenarios

- Titles use sentence case and name the behavior. No `works`, `happy path`, `test`, or ticket and plan references.
- One scenario proves one behavior. A scenario that needs a second `When` to prove its point usually hides a second behavior; split it.
- A `Scenario Outline` is for three or more variants of one behavior. Its `<placeholder>` names say what each value is: `<quantity>`, not `<n>`.
- The three variants of an Outline count the rows of every `Examples:` block, tagged or not.

## Steps

- Steps are entirely lower case after the keyword, so one step never appears in two spellings. Quoted values keep their own case.
- Use `Given`, `When`, and `Then` only. Never `And` or `But`; repeat the keyword, so every step states its own role and moving a line never changes what it means.
- Order: every `Given` comes before the first `When`. After that, `When` and `Then` may alternate, and no `Given` follows a `When`: setup after an action belongs to a second behavior and a second scenario.
- `Given` states a precondition as a fact.
- A scenario whose behavior only one operating system has starts with a `Given` that names that system and the behavior, such as `pi runs on linux, where a load stops the hook processes of an earlier load`. Its step returns `"skipped"` on every other system, before anything starts, so the suite passes there and the scenario still runs on its own system. No tag marks such a scenario.
- `When` states one action by a named actor in the present tense.
- `Then` states an observable outcome in the present tense. Never `should`.
- Use the definite article for a specific thing and `these` to introduce a data table (`these <things>:`), so the step reads as continuing into the table below it.
- Be concise and use active verbs. Use the passive voice only when the actor is unknown.
- Steps name user-visible things only: commands the user types, results the user sees, files the user owns. They never name temporary paths, process handles, or implementation modules.

## Data tables

- Header cells name the fields of the thing they describe in lower-case words: `unit price` for `unitPrice`.
- A nested field drops a leading word that its parent already says: `cause.causeChain` is `cause chain`. So `source.kind` and `source.sourceKind` read the same, and a table cannot tell those two spellings apart. When two fields of one record read the same, the step fails rather than compare one of them.
- A table lists every row the outcome contains, not a sample. The step compares the whole set.
- A result with no rows has its own step, such as `the result lists no marketplaces`. A table with only a header row cannot be compared.
- Align the columns.

## Source kinds

A marketplace can be published as one of several source kinds: `dir`, `file`, `url`, and `github`. A behavior that several kinds share is one `Scenario Outline`:

- An untagged `Examples:` block holds the local kinds, `dir` and `file`. An `@url` block holds the url kind, and an `@github` block holds the github kind. `npm run check:features` fails on a row whose `source kind` does not belong in its block, and on a tagged block with no `source kind` column.
- The kind reaches the steps through a `<source kind>` column, and the source the user types reaches them through a `<source>` column.
- The source tags `@url` and `@github` appear only on `Examples:` blocks. A source tag on a feature or a scenario would also tag its local rows, so excluding that tag would drop them.
- The four MCP implementation tags, `@mcp`, `@adapter-only`, `@builtin-only`, and `@own-implementation`, can sit on a `Feature:`, a `Rule:`, a scenario, or an `Examples:` block. "MCP implementations" below says when a scenario carries one. No other tag exists.

```gherkin
  Scenario Outline: Adding a marketplace records it in the chosen scope
    Given the marketplace "tools" is published as a <source kind> source
    When the user runs "/claude:plugin marketplace add <source> --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source   |
      | tools | <source> |

    Examples:
      | source kind | source                                                    |
      | dir         | {home}/marketplaces/tools                                 |
      | file        | {home}/marketplaces/tools/.claude-plugin/marketplace.json |

    @url
    Examples:
      | source kind | source                            |
      | url         | https://{git host}/acme/tools.git |

    @github
    Examples:
      | source kind | source     |
      | github      | acme/tools |
```

`cucumber.json` excludes no source tag, so every row of every source kind runs. The url and github kinds share one stand-in, the run's https git host. The github kind reaches it through `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`. If a new source kind has no stand-in yet, `cucumber.json` excludes its tag, and the work that adds the stand-in removes the exclusion. Removing a tag turns on every row of that kind, with no edit to a feature file.

A behavior that only one kind has lives in a feature file of its own.

A marketplace can also be published as `hosted`: one `marketplace.json` that the git host serves at an https URL, such as `https://{git host}/acme/tools/marketplace.json`. Every later change to the manifest is served again. A hosted marketplace has no branch, no unreadable file, and no source to remove; to make it fail, arm the git host for it. Its scenarios live in feature files of their own and never in a source-kind Outline, and `npm run check:features` rejects `hosted` in the `source kind` column of any `Examples:` block.

A marketplace can also be published as `git-folder`: the files of the `dir` kind in a folder that is a git work tree with no remote. The user adds it by its path, as a `dir` source. Every later change to it is a new commit in the folder, and nothing is pushed. The step `the marketplace <name> tags its current commit <tag>` tags the folder's current commit, so a path-source dependency can install from a release tag of the folder itself (TAGS-01). A git-folder marketplace has no branch, no unreadable file, and no read-only directory, because git cannot commit those. Removing its source removes the folder. Its scenarios never sit in a source-kind Outline, and `npm run check:features` rejects `git-folder` in the `source kind` column of any `Examples:` block.

A plugin can also come from a git repository on the git host, as a `github`, `url`, or `git-subdir` source. These are the plugin's source kinds, not the marketplace's: any marketplace kind can offer them. An Outline over the plugin source kinds names its column `plugin source kind` and keeps its `Examples:` blocks untagged, because `npm run check:features` reads a `source kind` column, and the `@url` and `@github` tags, as the marketplace's.

## MCP implementations

A plugin's MCP servers run through one of two implementations: pi-mcp-adapter, or Pi's built-in MCP. `cucumber.json` has one profile for each, `adapter` and `builtin`, and each profile sets the world parameter `mcpImplementation` to its own name (DUAL-01). How a profile starts Pi is in `.agents/skills/cucumber/rules/world-and-stand-ins.md`.

An MCP scenario is a scenario with a step whose text has the word `mcp`, or with a doc string or a table cell that names `mcpServers` or `.mcp.json`. The steps of a `Background:` count too. So when a Background installs a plugin with MCP servers, every scenario of the file is an MCP scenario, and the tag goes on the `Feature:`. Every MCP scenario carries exactly one implementation tag, on the scenario or on a block around it:

- `@mcp`: the scenario expects the same result under both implementations.
- `@adapter-only`: the expectation holds only under pi-mcp-adapter.
- `@builtin-only`: the expectation holds only under Pi's built-in MCP.
- `@own-implementation`: the scenario chooses its own implementation, such as no implementation at all or a switch from one to the other.

A scenario that is not an MCP scenario carries no implementation tag.

The adapter profile runs every scenario except the `@builtin-only` ones (tag expression `not @builtin-only`). It is also the `default` profile, so `npx cucumber-js <file>` keeps working. The builtin profile runs the `@mcp` and `@builtin-only` scenarios except the `@adapter-only` ones (`(@mcp or @builtin-only) and not @adapter-only`). So an `@mcp` scenario runs under both profiles, an `@own-implementation` scenario runs once, under the adapter profile, and a scenario with no implementation tag also runs once, under the adapter profile.

- An `@mcp` scenario never names `pi-mcp-adapter` in its steps, its tables, or its doc strings. It reaches the active implementation through the MCP implementation steps of `world-and-stand-ins.md`.
- An `@adapter-only` or `@builtin-only` scenario names the requirement or decision ID that licenses the tag, in its title or in its feature description. An ID is an upper-case word, then hyphenated parts, then a number: `BLT-01`, `MREC-04`, `D-MB-07`, or `D-CF6-10`. A phase number is not an ID.
- A scenario whose expectation differs by implementation is a pair in one file: an `@adapter-only` scenario and a `@builtin-only` scenario, each with the expectation of its own implementation. The rows of a D-MB-07 marker are an example.

`npm run check:features` fails on an MCP scenario with no implementation tag, on any scenario with two, on an `@mcp` scenario that names `pi-mcp-adapter` in a step, a table cell, or a doc string, and on an `@adapter-only` or `@builtin-only` scenario that names no ID (DUAL-02). It reports each finding at the line of the scenario.

## Run tokens

A scenario cannot know where its sandbox lives or when it runs. It writes each run-specific value as a brace token (D-03):

- `{home}` is the home directory of the sandbox. A command expands it to the real path, and a result shows `{home}` wherever the real path appears.
- `{project dir}` is the project directory of the sandbox, where Pi runs. The root of the project scope is `{project dir}/.pi`. It expands and projects back the same way.
- `{agent dir}` is the Pi agent directory of the sandbox, which is the root of the user scope. It expands and projects back the same way.
- `{git host}` is the `127.0.0.1:<port>` address of the run's https git host. A command expands it to that address, and a result shows `{git host}` wherever that exact address appears.
- `{<repository> revision <n>}` is the version of the n-th revision, counted from 1, that a scenario published to a git plugin repository. For example, `{ghp revision 1}` is the version of the first revision of the repository `ghp`: the first 12 hex digits of its commit, which Claude Code records for a git plugin that declares no version. Commit dates change every run, so the commit does too. A version with more around it keeps the rest as written: a `git-subdir` plugin's `{mono revision 1}-3989e95a`, or a pinned plugin of the plugin directory's `1.0.0-{dirp revision 1}`. A command expands the token to the version, and a result shows the token wherever that version appears.
- `{<repository> commit <n>}` is the full 40-hex commit of the same revision. For example, `{ghp commit 2}` is the commit of the second revision of the repository `ghp`. A command expands the token to the commit, and a result shows the token wherever that commit appears.
- `{<marketplace> revision <tag>}` and `{<marketplace> commit <tag>}` stand for the commit that a scenario tagged `<tag>` in a `url`, `github`, or `git-folder` marketplace, through the step `the marketplace <name> tags its current commit <tag>`: the revision token for its first 12 hex digits, and the commit token for all 40. A path-source dependency that installs from a release tag of its marketplace records the version its plugin declares at the tag, a hyphen, and those 12 digits (TAGS-01, GV-01). For example, `1.0.0-{tools revision formatter--v1.0.0}` is the version of a dependency installed from the tag `formatter--v1.0.0` of the marketplace `tools`. A command expands each token, and a result shows it wherever its value appears. A result can show only one token for a value, so the step refuses a second tag on a commit that the scenario already tagged. It also refuses a token that another token already names, such as the tag `1` of the marketplace `tools` beside the first revision of a git repository `tools`, and publishing that revision after the tag is refused the same way.
- An error token, such as `{mcp-adapter.json read error}` or `{unreadable skill file copy error}`, is the message Node gives a file call that a `Given` set up to fail. Node majors word one errno differently, with or without the path, so the step makes the same call, checks its code and syscall, and records the message it gets. A result shows the token wherever that message appears, before any other token is projected. A result also shows the token where the message appears with each quoted path cut to its last segment, as import and apply redact a cause. Only `{read-only skill directory removal error}` also matches where each quoted path is any path that ends in that segment, because install shows that cause at a path where the step cannot make its call (D-PL6-16). Every other error token matches only its message and its cut form.
- `{dropped connection error}` is what the machine's git prints after `fatal: unable to access '<url>':` and a space when the git host drops the connection. The words come from the libcurl that git links and its TLS library, such as GnuTLS or OpenSSL, so they differ between git builds. `the git host drops the connection for <repository>` makes the same request with the machine's git and records the words, as a file call's step records Node's message. A result shows the token wherever those words appear, before any other token is projected, so a pin still proves that git's output is shown (D-SG-32) without naming one TLS library. A hosted catalog is read without git, so its arm records nothing.
- `{uuid}` is any lowercase RFC 4122 UUID in the text of a model call, such as the mission id that pi-subagents ends a subagent result with. The model-call steps project it. A cause chain entry projects it too, because git's output can name the staging folder of a clone, `Cloning into '<uuid>'...`, and that name is random on every run. A command never expands it. It does not prove that two ids are the same.
- `{clone key}` is the key of a plugin mirror's staging folder, `mirror-<12 hex>`, in a cause chain entry: git's output names the folder in its `Cloning into 'mirror-<key>'...` line. The key hashes the clone URL, and a url source's URL holds the git host's port, so the key changes on every run. Only a cause chain entry projects it, and a command never expands it.
- `{git output}` is git's own output in a cause chain entry, `git printed: {git output}` (D-SG-31). git words its messages differently from release to release, so a scenario never states what git printed, only that the extension showed it. An output that still holds an absolute path stays as written, so a missed redaction fails the pin (D-SG-35); a credential in it shows in the `leaks` column. A notice step that shows a cause chain on one line, `-> git printed: <output>`, reads it the same way. A command never expands it.
- `{tool call <n>}` is the id that Pi makes up for the n-th tool call of the last model turn, counted from 1 in call order. Only the stub MCP server's messages step projects it, where pi-mcp-adapter forwards the id in `_meta`.
- `{pi version}` is the version of the Pi that the harness starts, which Pi's built-in MCP client states in the `clientInfo` of its `initialize` request. Only the stub MCP server's messages step projects it, and only for that exact version, so a scenario passes on any Pi release.
- In the hooks runs step and the complete mcp inputs step, a tool use id reads as `{tool use <n>}`: the n-th distinct `tool_use_id` of the turn's runs, counted from 1 by first appearance. A pair of a native edit reads as `{tool use <n>}#<m>`, where m counts the pair from 1 (D-PG6-05, D-PG6-12). It differs from `{tool call <n>}`, which only the stub MCP server's messages step projects. A command never expands it.
- In the hooks runs step, a `transcript_path` that names the saved session file of the run's own session, `<agent dir>/sessions/--<project dir>--/<timestamp>_<session id>.jsonl`, reads as `{session file}` (D-PG6-12, D-PG6-16). Any other value stays as written. A command never expands it.
- In the hooks runs step and the complete mcp inputs step, a `duration_ms` that is a non-negative integer reads as `{milliseconds}`; it states no value, so no scenario asserts a timing. Any other value prints as its JSON text and fails the table (D-PG6-06, D-PG6-12). A command never expands it.
- `{zero width space}` stands for U+200B, which the extension puts before a finished input that starts with `/` so that Pi does not expand it again. Only the model-call steps of `features/step_definitions/model.steps.ts` project it, and a command never expands it.
- `{em dash}` stands for U+2014 in a hook notice or a rewake summary, because the dash hook rewrites that character in a feature file. Only the hook message steps of `features/step_definitions/hook/messages.steps.ts` project it, and a command never expands it.
- In the hooks runs step, a cell whose whole value is a session id reads as the session's ordinal: `first`, `second`, `third`, or `fourth`, counted by the order in which each session first appears across the runs. A session id inside a cell, such as the one in the `claude-env-<id>.env` file that `CLAUDE_ENV_FILE` names, reads as the same ordinal in its place (D-CF5-26). A command never expands an ordinal.
- The workflow notices step reduces each engine notice to `started`, `refused`, or `unavailable` and the command it names, keyed on the command and on the run ids of the turn's progress entries. It never states the engine's wording.
- `{scenario time}` in a `last updated at` cell matches any exact ISO timestamp between the start of the scenario and the check. Any other value stays as written, so a stale, future, or malformed time fails (D-05).
- `{newer schema version}` in a `found` cell is the generation after the one this release reads, the value that `the installation record of the {word} scope is rewritten with a schema version this release does not read` writes. That value changes whenever the generation is raised, so a scenario states the token, never the number. Any other value stays as written, such as a version that an earlier release wrote (GEN-02). A command never expands it.

A stated config text expands only `{home}`, `{project dir}`, and `{agent dir}`, because such a text can hold a reference in braces, such as `${CLAUDE_PLUGIN_ROOT}`. Six steps do this: `a config in scope <scope> and layer <layer>, with this text:`, `the user has edited the <file> file of the <scope> scope by hand to hold this <member> member:`, `the <file> file of the <scope> scope holds this text:`, `the <file> file of the <scope> scope holds this <member> member:`, `the user has written the secrets file of the <scope> scope by hand with the mode <mode> and this text:`, and `the secrets file of the <scope> scope has the mode <mode> and this text:`. So a saved option or secret of a plugin from a local marketplace has the key `demo@{home}/marketplaces/fixtures` (D-PO-06).

A token never uses `<...>`, because an Outline uses that form for its placeholders. A token never uses `~`, because the product prints `~` itself. An `Examples:` cell can hold a token: `| dir | {home}/marketplaces/tools |`. A stand-in whose address shows up in a command or a result gets its own token in the same way.

## Background

- A `Background:` holds `Given` steps only, and only those that every scenario in the file needs. Anything more moves part of a scenario's point out of the scenario.
