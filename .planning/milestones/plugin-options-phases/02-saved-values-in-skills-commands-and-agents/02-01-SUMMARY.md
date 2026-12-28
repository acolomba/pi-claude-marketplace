---
phase: 02-saved-values-in-skills-commands-and-agents
plan: 01
subsystem: plugin-options
tags: [userConfig, pluginConfigs, skills, commands, option-values, file-mentions]
requires:
  - "persistence/saved-options.ts: readSavedOptions"
  - "persistence/state-io.ts: recordedOptionsOf; domain/user-config.ts: refusalsOf, replaceUserConfigReferences"
  - "shared/option-remedies.ts: optionRemedies"
provides:
  - "domain/option-fill.ts: createOptionMarks, the one way a value goes into content text"
  - "orchestrators/content-options.ts: createContentOptions, which holds the values of the last load"
  - "orchestrators/content-fill.ts: renderTypedContent and isStartRefusal, shared by typed skills and typed commands"
  - "Typed skills, typed commands, and typed forks get the saved option values at their start"
affects: [model reads of skills, the skill and command tools, agent files, the stage, documentation]
actuals:
  tokens: 51500
  tasks: 3
  commits: 4
plan_head_before: 9f2f8139410299010e6a3f953a8198a2ec850aa3
plan_head_after: c063d237b8708393a0106b5695ed6ebbb4a6beca
tech-stack:
  added: []
  patterns:
    - "A random mark stands for a value until the last step that reads the text"
    - "The composition root builds the one options holder and passes its functions in"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/option-fill.ts
    - extensions/pi-claude-marketplace/orchestrators/content-options.ts
    - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
    - test/domain/option-fill.test.ts
    - test/orchestrators/content-options.test.ts
    - test/orchestrators/content-fill.test.ts
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/domain/context-injection.ts
    - extensions/pi-claude-marketplace/domain/file-mentions.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts
    - extensions/pi-claude-marketplace/shared/errors-bridges.ts
key-decisions:
  - "An undeclared option whose saved value is refused stops a start only when the text names it"
  - "A load drops the held values of a scope that it leaves out"
requirements-completed: []
coverage:
  - id: D1
    description: "A typed skill, a typed command, and the child of a typed fork show a saved value letter for letter, and no command in it runs"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/skill/options.feature#A typed skill gets a saved value letter for letter, and no command in it runs (D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/options.feature#A typed command gets a saved value letter for letter, and no command in it runs (D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/fork.feature#A typed skill that forks gives its child a saved value letter for letter (D-PO2-02)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The author's own command gets the raw value, and three forms of a value stop the start with a message that holds no value"
    requirement: OPTUSE-03
    verification:
      - kind: automated_ui
        ref: "features/skill/options.feature#A skill does not start when a value would put a command into the author's command (D-PO2-03)"
        status: pass
      - kind: unit
        ref: "test/domain/option-fill.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Content uses the values of the last load, and a reinstall takes the values of its moment"
    requirement: OPTUSE-05
    verification:
      - kind: automated_ui
        ref: "features/skill/options.feature#A typed skill keeps the value of the last load until the next reload (D-PO2-01)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/options.feature#A skill of a plugin that was reinstalled in this session gets the value of that moment (D-PO2-01)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/content-options.test.ts"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 01: Saved option values in typed skills and commands Summary

**A typed skill, a typed command, and the child of a typed fork show the saved value of a plugin option letter for letter, because the values replace random marks after the last step that runs or reads a command.**

## Performance

- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 34, all in the plan's `files_modified`

## Accomplishments

- One order of steps serves both typed starts: arguments, marks, `!` commands, values, then the mentioned files.
- An author's `!` command gets the raw value. A value with `$(`, a backtick, or a line end stops the start.
- A refused value, an unreadable store, and an unreadable install record stop a start that names an option. A text that names no option reads no record and no store.
- Content keeps the values of the last load. A plugin that was installed, reinstalled, updated, or enabled in the session gets the values of that moment.
- A saved value can name a file with `@`. The debug line of a skipped mention holds only a cause.

## Task Commits

1. **Task 1: Typed skills** - `fe6c0d0` (feat)
2. **Task 2: Typed commands and typed forks** - `36847fb` (feat)
3. **Task 3: The values of the last load, and mentioned files** - `7e364f8` (feat)
4. **Correction: remove a cache file that Task 3's commit added by mistake** - `c063d23` (chore)

## Names for the next plans

```ts
// domain/option-fill.ts
interface ContentOptions { plugin: string; options: ResolvedOptions } // plugin: <plugin>@<marketplace>
interface OptionMarks { mark; command; authored; fill }               // each (text: string) => string
const UNMARKED: OptionMarks;
function namesOption(text: string): boolean;
function createOptionMarks(content: ContentOptions, token: string): OptionMarks;

// orchestrators/content-options.ts
interface ContentItem { kind: "skills" | "prompts"; name: string; scope: Scope; cwd: string }
interface ContentOptionsHolder {
  load(cwd: string, projectLoads: boolean): Promise<void>;
  followAfter<Args extends readonly unknown[]>(
    run: (...args: Args) => Promise<void>): (...args: Args) => Promise<void>;
  optionsOf(item: ContentItem): Promise<ContentOptions>;
}
function createContentOptions(deps: { loadState; readSavedOptions }): ContentOptionsHolder;

// orchestrators/content-fill.ts
interface StagedFileReads { getAgentDir; readFile }
interface ContentStartDependencies extends StagedFileReads { host; runShell; mentions; optionsOf; token }
const STAGED_FILES: StagedFileReads;
function createContentStartDependencies(optionsOf): ContentStartDependencies;
interface TypedContent { authored: string; substituted: string; item: ContentItem; run: ShellRun }
function renderTypedContent(content, Pick<ContentStartDependencies, "optionsOf" | "token" | "mentions">): Promise<string>;
function isStartRefusal(error: unknown): error is Error;

// orchestrators/skill-invocation.ts and command-invocation.ts
invokeBridgedSkill(request, dependencies: ContentStartDependencies)   // no default
invokeStagedCommand(request, dependencies: ContentStartDependencies)  // no default
expandStagedCommand(request, toolName, dependencies: StagedFileReads = STAGED_FILES)
listModelCommands(...)                                                // default STAGED_FILES

// orchestrators/skill-hooks.ts
interface RecordedPlugin<Plugin> { marketplace: string; scope: Scope; pluginId: string; plugin: Plugin }
function recordedPlugins<Plugin>(state): readonly RecordedPlugin<Plugin>[];

// shared/errors-bridges.ts
RefusedPluginOptionError(key, reason, remedies = []); OptionInCommandError(key);
ContentOptionsUnavailableError(item, reason)

// other changed signatures
expandContextInjections(text, run, marks: CommandMarks)  // domain/context-injection.ts; { command, authored }
findFileMentions(body, fill)                             // domain/file-mentions.ts
appendMentionedFiles({ authored, fill, rendered, cwd }, reader)
assertInvocationSize(size: number): void                 // domain/argument-substitution.ts
sensitiveOptionText(key: string): string                 // shared/vars.ts
```

- `index.ts` makes `contentOptions` and `contentStart` before it registers any handler. A new reader takes `contentOptions.optionsOf` or `contentStart` and makes no second holder.
- Give `recordedPlugins` its type argument, as in `recordedPlugins<PluginInstallRecord>(state)`. Without it the incremental `npm run typecheck` read the plugin as `unknown` while `npx tsc --noEmit` passed.
- Until the stage stops writing the declared default into the file, a saved value reaches content only for an option without a default. A start by the model still shows the reference as written.

## Verification

Each scenario ran before its code, except where this list says otherwise.

| Scenario | Result without the change |
| --- | --- |
| skill, letter for letter | the model read `Note: ${user_config.note}` |
| skill, author's command | no call to the model, because the failed command stopped the start |
| skill, value would put a command in | the message was Bash's `bad substitution` for the raw reference |
| skill, value does not fit | disposition `started`, not `handled` |
| command, letter for letter | the model read `Note: ${user_config.note}` and then `ARGUMENTS: now` |
| typed reference | the model read `Echo: ${user_config.note}` |
| command, record does not parse | disposition `started`, not `handled` |
| failing command that holds a value | the message held the mark and the command's output |
| value of the last load | the second start showed `Team: blue`, not `Team: core` |
| value that mentions a file | the value was there, and no `<file ...>` block followed |
| guard: typed fork, run once without `fill` | the child read the mark |
| guard: reinstalled plugin, run once without `followAfter` and the `updatedAt` test | the skill showed `Team: core`, not `Team: blue` |

- The scenario for saved options that cannot be read did not show its own failure. It stopped first at an install text that I had written wrong. I corrected that text before the code, and the next run was after the code. Its sibling for the record failed with `started` through the same path.
- Closing run of the six feature files of the plan, adapter profile: 123 scenarios passed.
- Direct coverage of the 16 changed sources is full. The 747 unit tests of the changed test files passed.
- `npx tsc --noEmit`, `npm run typecheck`, `npm run fallow`, and `npm run check:features` passed. The commit hook was green for each of the three task commits. No check was skipped.
- The case of `test/index.test.ts` that counts the reads of Pi's trust is unchanged and passes.

## Deviations from Plan

- **Undeclared refused keys.** The plan said that an undeclared key is never refused. The code gives `refusedUndeclared`, so such a key stops a start only when the text names it, with the remedy for an undeclared option. The dispatch asked for this.
- **`names` in `registerSkillAliases`** has no default any more, as the dispatch asked.
- **`recordedPlugins`** returns the scope of the marketplace record, not the whole record, because no caller needs more and the wider generic did not infer.
- **`StagedFileReads`** is an extra exported type. Without it, fallow reports a private type in an exported signature.
- **`ContentOptionsUnavailableError.item`** holds what the plan calls the name, because `Error.name` is taken.
- **`load` after a failed variable step.** `load` runs in the same guarded step as `applyForLoad`, because a second read of `event.cwd` would change the count that the tests of the load pin. If that first step throws, `load` does not run, and each start reads the store at that moment.
- **All lines of a skipped mention changed**, not only the two that the plan names, because every one of them held the path.

**Impact on plan:** none on scope.

## Issues Encountered

- **A cache file was committed.** I ran ESLint by hand with `--cache`, which wrote `.eslintcache` to the repository root, and my commit script staged it with Task 3 (`7e364f8`). History must not be rewritten, so `c063d23` removes the file. It holds paths and hashes of the checkout and no option value. The squash of the pull request drops it.

## Questionable decisions

1. **The output of a failed command that holds a value is hidden.** The user sees the command as the author wrote it and no output. D-PO1-09 decides here. Claude Code may show the output; the probe did not run this case. The alternative is to search the output for the value, which misses a changed copy of it. Cost to change: one branch in `context-injection.ts`.
2. **A sensitive option in a failed command hides the output too.** The command got only the fixed text, so nothing secret could be in the output. The extension does not tell the two cases apart. Cost to change: one more member of `CommandMarks`.
3. **A reference to an unset option in an author's command stays as written.** Bash then reports `bad substitution`, and the start stops. The alternative is an empty text, which could change what the command does. No scenario pins this. Cost to change: small.
4. **A value over 131,072 bytes has no value in content either.** Content needs no environment variable, but one resolver serves every part of a plugin (D-PO1-03), so an option never works in a skill and fails in a hook. The alternative is a second limit for content. Cost to change: medium.
5. **The size limit counts UTF-16 code units,** as `substituteArguments` does, and a text without a reference gets no new check. Cost to change: one function.
6. **A start before the end of the first load reads the store at that moment** and keeps what it read. The alternative is to make the start wait. Cost to change: medium.
7. **A load drops the held values of a scope that it leaves out.** When Pi stops trusting a project, its old values go. The plan says that a load replaces the map and also that a scope that cannot be read keeps what is held; I read the second rule as one for a scope that the load does read. Cost to change: one line and one test.
8. **An interrupted command keeps its present message.** That message holds the author's text and no output, so it needed no change.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- OPTUSE-02, OPTUSE-03, and OPTUSE-05 are met for typed starts only. The other plans of this phase share them, so do not tick them off yet.
- The documents do not describe the new behavior yet.

## Self-Check: PASSED
